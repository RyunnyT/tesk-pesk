// 신문 읽고 쓰기 · 딜레마 글쓰기: 교사가 올리기 → 학생이 쓰기 → 반 선택 보기. 가상 학급, 바깥 연결 없음.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const PORT=process.env.PORT||8765,BASE='http://127.0.0.1:'+PORT,OUT='output/writing-material';
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[],ok=m=>console.log('PASS '+m);
 try{
  /* ── 교사 화면 ── */
  const tc=await browser.newContext({viewport:{width:1366,height:1000},reducedMotion:'reduce'}),tp=await tc.newPage();tp.setDefaultTimeout(8000);tp.on('pageerror',e=>errors.push('교사: '+e.message));
  await tp.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await tp.goto(BASE+'/_teacher_ui_preview.html');const f=await (await tp.waitForSelector('iframe')).contentFrame();
  await f.waitForFunction(()=>window.TeskWritingTopic&&peskWritingsAll.length>0);
  await f.evaluate(()=>{window._writingSettingsOpen=true;goPage('writing');});
  const topic=()=>f.evaluate(()=>writingTopicCfg()),toast=()=>f.locator('#toast').innerText(),publish=()=>f.evaluate(()=>saveWritingTopic(true));
  await f.locator('[data-wm-type="news"]').click();
  assert.equal(await f.locator('#wt-bank').isVisible(),false);
  await publish();assert.match(await toast(),/기사 제목/);
  await f.locator('[data-wm=headline]').fill('학교 앞 길, 차 없는 거리로 바뀐다');await f.locator('[data-wm=source]').fill('가상일보 12월 1일');
  await f.locator('[data-wm=url]').fill('javascript:alert(1)');await publish();assert.match(await toast(),/주소/);
  await f.locator('[data-wm=url]').fill('https://news.example.com/a?id=1');
  // AI 초안: 기사에 없는 수를 알려 주고, 확인 전에는 올릴 수 없다
  await f.evaluate(()=>{window.asked=[];callTeachAIJson=async p=>{asked.push(p);return {headline:'새 제목',summary:'가상시가 학교 앞 길을 차 없는 거리로 바꾸기로 했어요. 공사는 3월에 시작해요. 길이는 700미터예요.\n차 없는 거리: 차가 다니지 못하는 길',question:'차 없는 거리, 나는 어떻게 생각하나요?'};};});
  await f.locator('.wm-ai summary').click();await f.locator('[data-wm=article]').fill('가상시는 학교 앞 도로를 차 없는 거리로 바꾸기로 했다고 1일 밝혔다. 공사는 3월에 시작한다. 가게 주인들은 손님이 줄까 걱정한다고 말했다. 학부모들은 아이들이 안전해진다며 반겼다.');
  await f.locator('[data-wm-go=ai]').click();await f.waitForFunction(()=>document.querySelector('[data-wm=summary]').value.includes('700미터'));
  assert.match(await f.locator('.wm-note').innerText(),/찾지 못한 수: 700/);assert.equal(await f.locator('[data-wm=headline]').inputValue(),'학교 앞 길, 차 없는 거리로 바뀐다');assert.equal(await f.locator('#wt-title').inputValue(),'차 없는 거리, 나는 어떻게 생각하나요?');
  await publish();assert.match(await toast(),/확인했어요/);assert.equal((await topic()).active,false);
  await f.locator('[data-wm=summary]').fill('가상시가 학교 앞 길을 차 없는 거리로 바꾸기로 했어요. 공사는 3월에 시작해요. 가게 주인들은 손님이 줄까 걱정하고, 학부모들은 아이들이 안전해진다며 반겼어요.');
  await f.locator('[data-wm=checked]').check();await tp.screenshot({path:OUT+'/teacher-news.png',fullPage:true});
  await publish();const news=await topic();
  assert.equal(news.active,true);assert.equal(news.material.type,'news');assert.equal(news.material.checked,true);assert.equal(JSON.stringify(news).includes('밝혔다'),false,'붙여 넣은 기사는 저장하지 않는다');
  ok('교사: 신문 — 빠진 것 알림, AI 초안, 확인한 요약만 올리기');
  // 요약을 고치면 체크가 풀린다. 새 글이 와도 적던 것이 남는다
  await f.locator('[data-wm=summary]').press('Control+End');await f.locator('[data-wm=summary]').pressSequentially(' 더');assert.equal(await f.locator('[data-wm=checked]').isChecked(),false);
  await f.locator('#wt-title').fill('적는 중인 제목');await f.evaluate(()=>onTeacherWritings([...peskWritingsAll]));assert.equal(await f.locator('#wt-title').inputValue(),'적는 중인 제목');
  await f.evaluate(()=>{document.activeElement.blur();onTeacherWritings([...peskWritingsAll]);});assert.equal(await f.locator('#wt-title').inputValue(),'적는 중인 제목');assert.match(await f.locator('[data-wm=summary]').inputValue(),/ 더$/);
  ok('교사: 적는 중에 새 글이 와도 적던 글이 남음');
  await f.locator('[data-wm-type="dilemma"]').click();assert.equal(await f.locator('[data-wm-pick]').count(),10);
  await f.locator('[data-wm-pick=homework]').click();assert.equal(await f.locator('#wt-title').inputValue(),'나만 아는 친구의 숙제');
  await tp.screenshot({path:OUT+'/teacher-dilemma.png',fullPage:true});await publish();const dilemma=await topic();
  assert.equal(dilemma.material.type,'dilemma');assert.equal(dilemma.history[0].material.type,'news');assert.match(await f.locator('#wm-tally').innerText(),/아직 낸 글이 없어요/);
  ok('교사: 딜레마 — 준비된 이야기 고르기, 지난 주제에 신문 남음');

  /* ── 학생 화면 ── */
  const root='classrooms/test/data/',docs={'classCodes/123456':{roomId:'test'},'classrooms/test/info/meta':{className:'테스트 학급'},
   [root+'tesk-accounts']:{value:{1:{id:'test',pw:'pass',accountUid:'student1',sessionVersion:1,mustChangePassword:false,studentNum:1,roomId:'test'}}},
   [root+'tesk-students']:{value:[{num:1,name:'테스트 학생',points:0}]},[root+'tesk-settings']:{value:{className:'테스트 학급'}},[root+'pesk-writings']:{value:[]},[root+'pesk-writing-topic']:{value:news}};
  const sc=await browser.newContext({viewport:{width:820,height:1180},serviceWorkers:'block',reducedMotion:'reduce'}),dialogs=[];
  await sc.exposeBinding('__fakeDb',async(_,op,key,value)=>{
   if(op==='get')return docs[key]??null;
   if(op==='list')return Object.entries(docs).filter(([k])=>k.startsWith(key+'/')&&!k.slice(key.length+1).includes('/')).map(([k,v])=>({id:k.split('/').at(-1),value:v}));
   if(op==='commit')for(const [k,v]of value)docs[k]=v;
  });
  await sc.addInitScript(()=>{
   const ref=(base,...parts)=>{const p=[base?.path,...(parts.length?parts:[crypto.randomUUID()])].filter(Boolean).join('/');return {path:p,id:p.split('/').at(-1)};},snap=(r,v)=>({id:r.id,exists:()=>v!==null,data:()=>v});
   window._db={};window._fbReady=true;window._auth={currentUser:{uid:'fake'}};window._signOut=async()=>{};window._fsDoc=ref;window._fsCollection=ref;
   window._fsGetDoc=async r=>snap(r,await __fakeDb('get',r.path));window._fsGetDocs=async r=>({docs:(await __fakeDb('list',r.path)).map(d=>({id:d.id,data:()=>d.value}))});
   window._fsSetDoc=async(r,v)=>__fakeDb('commit',null,[[r.path,v]]);window._fsRunTxn=async(_,fn)=>{const w=[];const v=await fn({get:_fsGetDoc,set:(r,v)=>w.push([r.path,v])});await __fakeDb('commit',null,w);return v;};window._fsOnSnapshot=()=>()=>{};
  });
  await sc.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname!=='127.0.0.1')return r.abort();
   if(u.pathname.endsWith('.html'))return r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(process.cwd(),u.pathname.slice(1)),'utf8').replace(/<script type="module">[\s\S]*?<\/script>/g,'')});return r.continue();});
  const p=await sc.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push('학생: '+e.message));p.on('dialog',async d=>{dialogs.push(d.message());await d.accept();});
  await p.goto(BASE+'/landing.html');for(let i=0;i<6;i++)await p.locator('#d'+i).fill(String(i+1));await p.locator('#code-btn').click();
  await p.locator('#login-id').fill('test');await p.locator('#login-pw').fill('pass');await p.locator('#login-btn').click();
  await p.waitForURL('**/pesk.html');await p.waitForFunction(()=>document.querySelector('#panel-writing')&&getMyStudent());
  await p.getByRole('button',{name:'지금 글쓰기 하러 가기 →'}).click();   // 아침 인사 창
  const setTopic=t=>p.evaluate(t=>{_applyWritingTopic(t);showTab('writing');document.getElementById('panel-writing').innerHTML=buildWritingPanel();},t),
   items=()=>Object.entries(docs).filter(([k])=>/\/items\/[^/]+$/.test(k)).map(([,v])=>v.value||v),
   warned=async(re,key)=>{const d=p.locator('.pesk-dialog');assert.match(await d.innerText(),re);await d.locator('button').click();assert.equal(await p.evaluate(()=>document.activeElement?.dataset.wg),key,'알림을 닫으면 빈 칸으로 간다');},
   submit=async n=>{await p.locator('#writing-form-wrap .pesk-btn.primary').click();if(n)await p.waitForFunction(t=>document.querySelector('#pesk-notice')?.textContent.includes(t),n);};
  await setTopic({...news,material:{...news.material,checked:false}});assert.equal(await p.locator('.wm-read p').count(),0,'확인하지 않은 요약은 안 보인다');
  await setTopic(news);const card=await p.locator('.w-topic').innerText();assert.match(card,/차 없는 거리로 바뀐다/);assert.match(card,/공사는 3월/);
  const link=p.locator('.wm-read a').first();assert.equal(await link.getAttribute('href'),'https://news.example.com/a?id=1');assert.match(await link.getAttribute('rel'),/noopener/);
  await p.locator('.w-topic-go').click();assert.equal(await p.locator('#writing-form-wrap .wm-read').count(),1,'읽을거리가 글쓰기 칸 위에 같이 보인다');assert.equal(await p.locator('#writing-form-wrap textarea[data-wg]').count(),3);
  await p.locator('[data-wg=what]').fill('학교 앞 길에 차가 못 다니게 된다.');await submit();await warned(/누구에게 어떤 영향이 있나/,'effect');assert.equal(items().length,0);
  // 화면을 새로 열어도 쓰던 칸이 남는다
  await p.evaluate(()=>loadWritingDraft());await p.evaluate(()=>{document.getElementById('panel-writing').innerHTML=buildWritingPanel();});assert.equal(await p.locator('[data-wg=what]').inputValue(),'학교 앞 길에 차가 못 다니게 된다.');
  await p.locator('[data-wg=effect]').fill('학생은 안전해지고 가게는 걱정한다.');await p.locator('[data-wg=think]').fill('찬성한다. 안전이 먼저이기 때문이다.');await p.screenshot({path:OUT+'/student-news.png',fullPage:true});
  await submit('제출됐어요');let all=items();assert.equal(all.length,1);assert.equal(all[0].topic,news.title);assert.match(all[0].content,/^\[무슨 일인가\]\n학교 앞/);
  const allowed=['id','studentNum','studentName','accountUid','title','content','date','submittedAt','updatedAt','status','feedback','feedbackDate','readAt','topic'];
  assert.deepEqual(Object.keys(all[0]).filter(k=>!allowed.includes(k)),[],'저장 규칙에 있는 칸만 쓴다');
  ok('학생: 신문 — 읽을거리와 칸 함께 보기, 빈 칸 알림, 쓰던 글 남기기, 제출');

  await setTopic(dilemma);assert.match(await p.locator('.w-topic').innerText(),/숙제를 베껴서/);await p.locator('.w-topic-go').click();
  assert.equal(await p.locator('[data-wg=after]').count(),0,'처음 쓸 때는 이야기한 뒤 칸이 없다');await submit();await warned(/내 선택/,'pick');
  await p.locator('.wg-pick',{hasText:'친구의 비밀을 지켜 준다'}).click();await p.locator('[data-wg=why]').fill('친구와의 믿음이 중요하다.');await p.locator('[data-wg=other]').fill('정직이 중요하다고 생각했을 것이다.');
  await p.screenshot({path:OUT+'/student-dilemma.png',fullPage:true});await submit('제출됐어요');all=items();assert.equal(all.length,2);
  await p.waitForFunction(()=>document.querySelector('.w-topic-go')?.textContent.includes('이야기한 뒤'));
  await p.locator('.w-topic-go').click();assert.equal(await p.locator('.wg-fixed').innerText(),'친구의 비밀을 지켜 준다');assert.equal(await p.locator('[data-wg=pick]').count(),0,'처음 고른 것은 바꾸지 못한다');
  await p.locator('.wg-pick',{hasText:'생각이 바뀌었어요'}).click();await submit();await warned(/이야기한 뒤/,'after');
  await p.locator('[data-wg=after]').fill('선생님을 속이는 일이라는 말을 듣고 바뀌었다.');await p.screenshot({path:OUT+'/student-after.png',fullPage:true});await submit();
  await p.waitForFunction(()=>document.querySelector('.w-topic-go')?.textContent.includes('고쳐 쓰기'));
  all=items().filter(w=>w.topic===dilemma.title);assert.equal(all.length,1,'새 글이 아니라 같은 글을 고친다');assert.match(all[0].content,/\[이야기한 뒤\] 생각이 바뀌었어요 → 선생님께 사실대로 말한다/);
  await p.setViewportSize({width:390,height:844});await p.locator('.w-topic-go').click();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:OUT+'/student-phone.png',fullPage:true});
  ok('학생: 딜레마 — 하나 고르기, 이야기한 뒤 생각 덧붙이기, 휴대전화 폭');
  // 주제만 있는 글은 예전처럼 한 칸
  await p.evaluate(()=>{writingDraft={title:'',content:'',open:false,editId:''};saveWritingDraft();});await setTopic({active:true,title:'가을 산책',guide:'본 것을 써요',updatedAt:'x'});
  assert.equal(await p.locator('.wm-read').count(),0);await p.locator('.w-topic-go').click();assert.equal(await p.locator('#w-content-inp').count(),1);assert.equal(await p.locator('[data-wg]').count(),0);
  ok('학생: 주제만 있는 글쓰기는 그대로');

  /* ── 다시 교사: 몇 대 몇 ── */
  const mine=all[0];
  await f.evaluate(w=>{const make=(n,pick)=>({...w,id:'t'+n,studentNum:n,studentName:students.find(s=>s.num===n).name,content:WritingMaterial.compose('dilemma',{pick,why:'가',other:'나'})}),c=WritingMaterial.DILEMMAS[0].choices;
   onTeacherWritings([...peskWritingsAll,{...w,id:'t1',studentNum:1},make(2,c[0]),make(3,c[0]),make(4,c[1])]);goPage('writing');},mine);
  const bars=f.locator('#wm-tally .wm-bar b');assert.deepEqual(await bars.allInnerTexts(),['2명','2명','3명','1명']);await f.locator('#wm-tally details summary').click();
  assert.match(await f.locator('#wm-tally').innerText(),/생각이 바뀐 학생/);await f.locator('#wm-tally').scrollIntoViewIfNeeded();await tp.screenshot({path:OUT+'/teacher-tally.png',fullPage:true});
  const ctx=await f.evaluate(t=>writingRubricCtx({topic:t}),dilemma.title);assert.match(ctx.topic.desc,/상황: 가장 친한 친구/);
  await f.evaluate(()=>openPeskWritingFeedback('t1'));assert.match(await f.locator('#writing-content').innerText(),/이야기한 뒤/);
  await tp.setViewportSize({width:390,height:844});await f.evaluate(()=>{writingDetailId=null;renderWriting();});assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await tp.screenshot({path:OUT+'/teacher-phone.png'});
  ok('교사: 반 선택 몇 대 몇, 바뀐 학생, AI 첨삭에 상황 이야기 전달, 휴대전화 폭');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
