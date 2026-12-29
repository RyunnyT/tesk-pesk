// 내 연습 문제: 교사가 확인해 보내기 → 학생이 풀고 바로 채점 → 결과가 시험지 분석기로 돌아오기. 가상 학급, 바깥 연결 없음.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const PORT=process.env.PORT||8765,BASE='http://127.0.0.1:'+PORT,OUT='output/practice',D='classrooms/test/data/',RESULT=D+'pesk-quiz-progress/students/practice-1';
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[],ok=m=>console.log('PASS '+m);
 try{
  const docs={'classCodes/123456':{roomId:'test'},'classrooms/test/info/meta':{className:'테스트 학급'},[D+'tesk-accounts']:{value:{1:{id:'test',pw:'pass',accountUid:'student1',sessionVersion:1,mustChangePassword:false,studentNum:1,roomId:'test'}}},
   [D+'tesk-students']:{value:[{num:1,name:'하늘',points:0},{num:2,name:'다온',points:0},{num:3,name:'가람',points:0}]},[D+'tesk-settings']:{value:{className:'테스트 학급'}},[D+'pesk-writings']:{value:[]}};
  let failSave=false;const reads=[];
  const fake=async(_,op,key,value)=>{
   if(op==='get'){reads.push(key);return docs[key]??null;}
   if(op==='list')return Object.entries(docs).filter(([k])=>k.startsWith(key+'/')&&!k.slice(key.length+1).includes('/')).map(([k,v])=>({id:k.split('/').at(-1),value:v}));
   if(op==='commit'){if(failSave)throw Error('offline');for(const [k,v]of value)if(v===null)delete docs[k];else docs[k]=v;}
  };
  const api=()=>{
   const ref=(base,...parts)=>{const p=[base?.path,...(parts.length?parts:[crypto.randomUUID()])].filter(Boolean).join('/');return {path:p,id:p.split('/').at(-1)};},snap=(r,v)=>({id:r.id,exists:()=>v!==null,data:()=>v});
   window._db={};window._fsDoc=ref;window._fsCollection=ref;window._fsGetDoc=async r=>snap(r,await __fakeDb('get',r.path));window._fsGetDocs=async r=>({docs:(await __fakeDb('list',r.path)).map(d=>({id:d.id,data:()=>d.value}))});
   window._fsSetDoc=async(r,v)=>__fakeDb('commit',null,[[r.path,v]]);
   window._fsRunTxn=async(_,fn)=>{const w=[];const v=await fn({get:window._fsGetDoc,set:(r,v)=>w.push([r.path,v]),delete:r=>w.push([r.path,null])});await __fakeDb('commit',null,JSON.parse(JSON.stringify(w)));return v;};
  };
  /* ── 교사 ── */
  const tc=await browser.newContext({viewport:{width:1366,height:1000},reducedMotion:'reduce'});await tc.exposeBinding('__fakeDb',fake);const tp=await tc.newPage();tp.setDefaultTimeout(8000);tp.on('pageerror',e=>errors.push('교사: '+e.message));
  await tp.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await tp.goto(BASE+'/_teacher_ui_preview.html');
  const f=await (await tp.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeachingUI&&document.querySelectorAll('.attention-row').length>0);await f.evaluate(api);
  await f.evaluate(()=>{const doc=_fsDoc;_fsDoc=(b,...p)=>doc(b,...p.map((x,i)=>i===1&&p[0]==='classrooms'?'test':x));});   // 미리보기 학급의 저장을 시험 학급으로
  await f.evaluate(()=>{students=[{num:1,name:'하늘'},{num:2,name:'다온'},{num:3,name:'가람'}];
   const C=TeachingCore,q=(no,text,answer,skill)=>({no,text,answer,skill,confirmed:true}),t=(no,k,question,answer)=>({id:no+'-0-'+k,sourceNo:no,round:0,question,answer,explanation:'풀이 '+no+k,reviewed:false});
   const ex={id:'exam1',name:'5학년 수학 단원평가',subject:'수학',date:'2026-12-20',totalQ:4,schemaVersion:2,paperText:'',questions:[q(1,'36÷4','9','나눗셈'),q(2,'가장 큰 수 고르기','②','소수'),q(3,'까닭 쓰기','길이가 같다','도형'),q(4,'1/2+1/4','3/4','분수')],
    results:[C.examResult({num:1,name:'하늘',totalQ:4,wrongRaw:'1, 2, 3'}),C.examResult({num:2,name:'다온',totalQ:4,wrongRaw:'1'}),C.examResult({num:3,name:'가람',totalQ:4,wrongRaw:'0'})],
    personalTwins:[t(1,1,'48 ÷ 6 은 얼마입니까?','8'),t(1,2,'넓이가 42 cm²이고 가로가 6 cm인 직사각형의 세로는 몇 cm입니까?','7 cm'),t(2,1,'가장 큰 수는 어느 것입니까?\n① 0.5\n② 0.07\n③ 0.35\n④ 0.6','④'),t(2,2,'0.5보다 작은 수를 모두 고르세요.\n① 0.45\n② 0.7\n③ 0.09','①, ③'),t(3,1,'정사각형이 마름모인 까닭을 쓰세요. <img src=x onerror=alert(1)>','네 변의 길이가 같기 때문이다'),t(3,2,'확인하지 않은 문제','답')]};
   examResults=[ex];_fsSetDoc(_fsDoc(_db,'classrooms','test','data','tesk-exams'),{value:[ex]});examDetailId='exam1';goPage('exam');renderExam();});
  const box=f.locator('#teach-programs'),toast=()=>f.locator('#toast').innerText(),live=()=>docs[D+'tesk-exams'].value[0],until=async(fn,m)=>{for(let i=0;i<60;i++){if(await fn())return;await tp.waitForTimeout(100);}assert.fail(m);};
  assert.equal(await f.locator('[data-teach=practice-send]').count(),0,'확인한 문제가 없으면 보내기 단추가 없다');
  await f.locator('#teach-review summary').click();assert.equal(await f.locator('[data-review]').count(),6);assert.match(await f.locator('[data-review="2-0-1"]').innerText(),/고르기 · 바로 채점/);assert.match(await f.locator('[data-review="3-0-1"]').innerText(),/선생님이 확인/);assert.equal(await f.locator('#teach-review img').count(),0);
  for(const id of ['1-0-1','1-0-2','2-0-1','2-0-2','3-0-1'])await f.locator('[data-review="'+id+'"] [data-review-ok]').check();
  assert.equal(await f.locator('[data-twin="1-0-1"] [data-twin-reviewed]').isChecked(),true,'같은 문제의 확인 표시는 같이 움직인다');
  await f.locator('[data-teach=review-save]').click();await f.locator('[data-teach=practice-send]').waitFor();assert.equal(docs[D+'pesk-practice'],undefined,'보내기 전에는 학생에게 가지 않는다');
  assert.match(await f.locator('.teach-practice').innerText(),/5개를 2명이/);await box.screenshot({path:OUT+'/teacher-review.png'});await f.locator('#teach-review summary').click();
  await f.locator('[data-teach=practice-send]').click();await until(()=>live().practiceAt,'보낸 때가 남는다');
  let sheet=docs[D+'pesk-practice'].value.sheets[0];assert.equal(sheet.kids[1].length,5);assert.equal(sheet.kids[2].length,2);assert.equal(sheet.kids[3],undefined);assert.doesNotMatch(JSON.stringify(sheet),/하늘|다온|확인하지 않은 문제/);
  ok('교사: 한꺼번에 확인, 확인한 문제만, 틀린 학생에게만, 이름 없이 보내기');

  /* ── 학생 ── */
  const sc=await browser.newContext({viewport:{width:820,height:1180},serviceWorkers:'block',reducedMotion:'reduce'});await sc.exposeBinding('__fakeDb',fake);
  await sc.addInitScript(api);await sc.addInitScript(()=>{window._fbReady=true;window._auth={currentUser:{uid:'fake'}};window._signOut=async()=>{};window._fsOnSnapshot=()=>()=>{};});
  await sc.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname!=='127.0.0.1')return r.abort();
   if(u.pathname.endsWith('.html'))return r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(process.cwd(),u.pathname.slice(1)),'utf8').replace(/<script type="module">[\s\S]*?<\/script>/g,'')});return r.continue();});
  const p=await sc.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push('학생: '+e.message));
  await p.goto(BASE+'/landing.html');for(let i=0;i<6;i++)await p.locator('#d'+i).fill(String(i+1));await p.locator('#code-btn').click();
  await p.locator('#login-id').fill('test');await p.locator('#login-pw').fill('pass');await p.locator('#login-btn').click();
  await p.waitForURL('**/pesk.html');await p.waitForFunction(()=>document.querySelector('#panel-practice')&&getMyStudent());await p.getByRole('button',{name:'지금 글쓰기 하러 가기 →'}).click();
  const sync=()=>p.evaluate(v=>PeskPractice.apply(v),docs[D+'pesk-practice']?.value||null),item=n=>p.locator('#panel-practice [data-pp-item]').nth(n),mine=()=>Object.values(docs[RESULT].value.sheets.exam1),
   warned=async re=>{const d=p.locator('.pesk-dialog');assert.match(await d.innerText(),re);await d.locator('button').click();},go=n=>item(n).locator('[data-pp-go]').click();
  await p.evaluate(()=>showTab('home'));assert.equal(await p.locator('#more-tab-practice').evaluate(e=>e.style.display),'none');assert.equal(reads.filter(k=>k===RESULT).length,0,'받은 문제가 없으면 기록도 읽지 않는다');
  await sync();await p.locator('.today-card',{hasText:'내 연습 문제 5개'}).click();assert.equal(await p.locator('#panel-practice').isVisible(),true);assert.equal(await p.locator('[data-pp-item]').count(),5);
  await p.screenshot({path:OUT+'/student-start.png',fullPage:true});
  await go(0);await warned(/답을 적어/);await item(0).locator('input').fill('모름');await go(0);await warned(/숫자로/);assert.equal(docs[RESULT],undefined);
  // 저장에 실패하면 맞았는지 보이지 않고 답을 낸 것으로 치지 않는다
  failSave=true;await item(0).locator('input').fill('9');await go(0);await warned(/저장하지 못했어요/);assert.equal(await item(0).locator('.pp-badge').count(),0);assert.equal(await item(0).locator('input').inputValue(),'9');failSave=false;
  await item(1).locator('input').fill('7cm');   // 다른 칸에 적던 답은 남는다
  await item(0).locator('input').press('Enter');await item(0).locator('.pp-badge.again').waitFor();assert.doesNotMatch(await item(0).innerText(),/정답/,'한 번 틀렸을 때는 정답을 보이지 않는다');assert.equal(await item(1).locator('input').inputValue(),'7cm');
  await item(0).locator('input').fill('8');await go(0);await item(0).locator('.pp-badge.ok').waitFor();assert.match(await item(0).innerText(),/9 → 8/);assert.match(await item(0).innerText(),/풀이 11/);
  await go(1);await item(1).locator('.pp-badge.ok').waitFor();
  assert.equal(await item(2).locator('input[type=radio]').count(),4);await item(2).locator('label',{hasText:'0.5'}).click();await go(2);await item(2).locator('.pp-badge.again').waitFor();await item(2).locator('label',{hasText:'0.35'}).click();await go(2);await item(2).locator('.pp-badge.retry').waitFor();assert.match(await item(2).innerText(),/정답 ④/);
  assert.equal(await item(3).locator('input[type=checkbox]').count(),3);await item(3).locator('label',{hasText:'0.45'}).click();await go(3);await warned(/2개를 골라/);await item(3).locator('label',{hasText:'0.09'}).click();await go(3);await item(3).locator('.pp-badge.ok').waitFor();
  assert.equal(await item(4).locator('img').count(),0);await item(4).locator('textarea').fill('변이 다 똑같아서');await go(4);await item(4).locator('.pp-badge.wait').waitFor();
  await p.screenshot({path:OUT+'/student-done.png',fullPage:true});assert.match(await p.locator('.pp-sum').innerText(),/모두 풀었어요/);
  assert.deepEqual(mine().map(a=>[a.v,a.s]),[[['9','8'],'ok'],[['7cm'],'ok'],[['①','③'],'retry'],[['①, ③'],'ok'],[['변이 다 똑같아서'],'wait']]);
  await p.evaluate(()=>showTab('home'));assert.equal(await p.locator('.today-card',{hasText:'내 연습 문제'}).count(),0,'다 풀면 할 일에서 빠진다');
  await p.setViewportSize({width:390,height:844});await p.evaluate(()=>showTab('practice'));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:OUT+'/student-phone.png'});
  ok('학생: 바로 채점, 한 번 더, 저장 실패, 여러 개 고르기, 글 답은 선생님에게, 휴대전화 폭');

  /* ── 다시 교사 ── */
  await f.locator('[data-teach=practice-pull]').click();await until(()=>live().programs?.[1]?.answers,'결과가 시험에 저장된다');await f.locator('.teach-mastery').waitFor();
  assert.deepEqual(live().programs[1].results,{'1-0-1':'ok','1-0-2':'ok','2-0-1':'retry','2-0-2':'ok'});
  const table=await f.locator('.teach-mastery').innerText();assert.match(table,/1번.*익힘/s);assert.match(table,/2번.*다시 연습/s);assert.match(table,/3번.*답 확인하기/s);assert.match(table,/2\. 다온[\s\S]*아직/);
  assert.match(await f.locator('[data-twin="1-0-1"]').innerText(),/학생 답 9 → 8 두 번째에 맞음/);assert.match(await f.locator('[data-twin="3-0-1"] .teach-student-answer').innerText(),/변이 다 똑같아서/);
  await box.screenshot({path:OUT+'/teacher-result.png'});
  // 글 답을 다시 풀라고 하면 학생 화면에 바로 나온다
  await f.locator('[data-twin="3-0-1"] select').selectOption('retry');await f.locator('[data-teach=program-save]').click();await until(()=>docs[D+'pesk-practice'].value.sheets[0].marks[1],'표시가 학생에게 간다');
  await f.locator('[data-teach=practice-pull]').click();await tp.waitForTimeout(300);assert.equal(live().programs[1].results['3-0-1'],'retry','다시 가져와도 선생님이 정한 결과가 남는다');
  await sync();await p.waitForFunction(()=>PeskPractice.left()===1);assert.match(await item(4).innerText(),/한 번 더 풀어 보라고/);await item(4).locator('textarea').fill('네 변의 길이가 같기 때문이다.');await go(4);await item(4).locator('.pp-badge.ok').waitFor();
  await f.locator('[data-teach=practice-pull]').click();await until(()=>live().programs[1].results['3-0-1']==='ok','새 답이 돌아온다');
  ok('교사: 누가 익혔는지, 학생 답 보기, 다시 풀게 하기, 새 답 받기');
  // 적는 중에 결과가 와도 적던 것이 남는다
  await f.locator('.teach-program-students [data-program-num="2"]').click();await f.locator('#teach-program-panel [data-twin-result]').first().selectOption('ok');docs[D+'pesk-quiz-progress/students/practice-2']={value:{uid:'u2',sheets:{exam1:{[sheet.kids[2][1]]:{v:['7'],s:'ok',at:'2026-12-29T01:00:00.000Z'}}}}};
  await f.locator('[data-teach=practice-pull]').click();await tp.waitForTimeout(200);assert.match(await toast(),/먼저 저장/);assert.equal(await f.locator('#teach-program-panel [data-twin-result]').first().inputValue(),'ok');
  await f.locator('[data-teach=program-save]').click();await until(()=>live().programs?.[2]?.results['1-0-1']==='ok','저장');await f.locator('[data-teach=practice-pull]').click();await until(()=>live().programs[2].results['1-0-2']==='ok','저장한 뒤 가져온다');
  assert.equal(live().programs[2].results['1-0-1'],'ok');assert.deepEqual(docs[D+'pesk-practice'].value.sheets[0].kids[2].length,1,'종이로 맞은 문제는 학생 화면에서 빠진다');
  // 문항을 고치면 그 문제가 학생 화면에서도 사라진다 → 거두기 → 학생 지우기
  await f.locator('#teach-question-editor summary').click();await f.locator('[data-question="2"] [data-q=text]').fill('고친 원문');await f.locator('[data-teach=questions]').click();await until(()=>docs[D+'pesk-practice'].value.sheets[0].kids[1].length===3,'고친 문항의 문제는 빠진다');
  await f.evaluate(()=>TeachingUI.removePracticeStudent(2));assert.equal(docs[D+'pesk-quiz-progress/students/practice-2'],undefined);assert.equal(docs[D+'pesk-practice'].value.sheets[0].kids[2],undefined);assert.ok(docs[D+'pesk-practice'].value.sheets[0].kids[1]);
  await f.locator('[data-teach=practice-stop]').click();await until(()=>!live().practiceAt,'거두기');assert.deepEqual(docs[D+'pesk-practice'].value.sheets,[]);assert.ok(live().programs[1].answers['1-0-1'],'푼 결과는 남는다');
  await sync();await p.waitForFunction(()=>document.querySelector('#panel-practice .empty-state'));assert.equal(await p.locator('#more-tab-practice').evaluate(e=>e.style.display),'none');
  await tp.setViewportSize({width:390,height:844});assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  ok('교사: 적는 중 지킴, 고친 문항 빼기, 학생 지우기, 거두기');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
