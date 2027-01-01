// 학급 운영 화면 시험: 오늘 한 장 → 날짜순 기록 → 한 주 돌아보기 → 학기말 정리 → 학급경영계획. 예시 학급의 지어낸 기록만 쓴다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8798,OUT='output/class';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1180,height:900}}),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():/jszip/i.test(r.request().url())?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(require.resolve('jszip/dist/jszip.min.js'))}):r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskClass&&window.TeskUI&&typeof goPage==='function',null,{timeout:40000});
 page.setDefaultTimeout(8000);const shot=(n,o={})=>page.screenshot({path:`${OUT}/${n}.png`,...o}),toast=t=>f.waitForFunction(x=>document.body.innerText.includes(x),t,{timeout:8000}),txt=s=>f.locator(s).innerText(),val=s=>f.inputValue(s);
 await f.waitForFunction(()=>_peskUnsubs.length>0,null,{timeout:30000});await page.waitForTimeout(300);   // 미리보기의 빈 서버 자료가 온 뒤에 넣는다
 // 지어낸 기록 넣기: 35일치 숙제 체크(5번은 이번 주에 안 함), 관찰, 과정평가, 설문, 사업
 await f.evaluate(()=>{
  const t=TeskWork.api.today(),add=WorkCore.add,y=WorkCore.schoolYear(t),sem=EvalCore.semOf(t),nm=n=>students.find(s=>s.num===n).name;
  checklistItems=[{id:'hw',title:'숙제',active:true}];checklistRecords={};
  for(let i=1;i<35;i++){const d=add(t,-i);checklistRecords[d]={hw:Object.fromEntries(students.filter(s=>s.num!==7&&!(s.num===5&&i<7)).map(s=>[s.num,{checked:true}]))};}
  save('tesk-checklist-items',checklistItems);save('pesk-checklists',checklistRecords);
  save('tesk-observations',[{id:'o1',date:add(t,-2),text:nm(1)+'이 '+nm(2)+'에게 학용품을 나누어 줌',types:['positive'],outcome:'',students:[{num:1,role:'involved'},{num:2,role:'involved'}]},{id:'o2',date:add(t,-20),text:nm(1)+'이 '+nm(3)+'과 말다툼함',types:['verbal'],outcome:'resolved',students:[{num:1,role:'involved'},{num:3,role:'involved'}]}]);TeskObservations.reload();
  const mk=(id,when,element)=>EvalCore.normalizeItem({id,year:y,sem,subj:'수학',element,when,levels:[{k:'h',label:'잘함'},{k:'l',label:'노력 필요'}],phrases:[{id:'p1',btn:'설명함',text:'풀이 과정을 설명함.'}]});
  const m=Number(t.slice(5,7));TeskEvals.store().put('items-'+y,{kind:'items',year:y,entries:{a:mk('a','','분수의 덧셈'),b:mk('b',m+'월','도형의 넓이')}});
  TeskEvals.store().put('round-1',{kind:'round',year:y,meta:{id:'round-1',itemId:'a',date:add(t,-1)},entries:Object.fromEntries(students.filter(s=>s.num<=20).map(s=>[s.num,{l:'h',p:s.num===1?['p1']:[],nm:s.name}]))});
  TeskEvals.store().put('text-1',{kind:'text',year:y,meta:{sem,subj:'수학'},entries:{1:{t:'분수의 덧셈을 정확히 계산함.',nm:nm(1)}}});
  window.getFriendSurveyRows=()=>students.slice(0,12).map((s,i)=>({reflection:{belonging:i%2?2:3,leftOut:i%3?2:4,voice:4}}));
  TeskWork.api.saveJob('j1',{...WorkCore.newJob({title:'학부모 상담주간',today:t}),tasks:[{id:'t1',t:'안내장 보내기',due:t,done:''},{id:'t2',t:'시간표 짜기',due:add(t,30),done:''},{id:'t3',t:'자료 정리',due:add(t,-2),done:''}]});
  counselRecords=[{id:'c1',studentNum:4,studentName:nm(4),type:'교우관계',content:'친구와 지내는 이야기',date:add(t,-9),reviewDate:t,state:'followup',schemaVersion:2}];
  goPage('home');});
 // 1) 오늘 한 장
 await f.waitForSelector('#home-day:visible');let D=await txt('#home-day');console.log(D.replace(/\n+/g,' | ').slice(0,900));
 assert.match(D,/학급 회의/);assert.match(D,/2일 지남[\s\S]*자료 정리[\s\S]*오늘[\s\S]*안내장 보내기/);assert.match(D,/그 뒤 마감 1건/);assert.match(D,/하다 만 평가[\s\S]*분수의 덧셈/);assert.match(D,/이번에 할 평가[\s\S]*도형의 넓이/);assert.match(D,/숙제/);assert.match(D,/다시 보기로/);assert.match(D,/생활 체크: 지난 4주 100% → 이번 주 0%/);
 assert.doesNotMatch(await txt('#home-attention'),/업무 마감|약속한 재확인/,'같은 것을 두 번 보이지 않는다');await shot('1-day');
 await f.click('[data-cl-form1]');await f.selectOption('.cl-meet [name=num]','6');await f.selectOption('.cl-meet [name=who]','보호자');await f.fill('.cl-meet [name=time]','15:30');await f.click('.cl-meet .btn-primary');await toast('상담 약속을 적었어요');assert.match(await txt('#home-day'),/보호자 상담[\s\S]*15:30/);
 assert.equal(await f.evaluate(()=>JSON.stringify(calEvents).includes('15:30')),false,'학생이 읽는 달력에는 적지 않는다');await f.click('[data-cl-done]');await f.waitForFunction(()=>!/15:30/.test(document.getElementById('home-day').innerText));
 await f.locator('#home-day [data-cl-eval]').first().click();await f.waitForSelector('#page-evals.active');assert.match(await txt('#evals-host'),/분수의 덧셈/);
 // 2) 학생 한 명: 날짜순 기록
 await f.evaluate(()=>openStudentFromSearch(1));await f.waitForSelector('#cl-timeline');const L=await txt('#cl-timeline');assert.match(L,/수학 · 분수의 덧셈[\s\S]*잘함 · 설명함[\s\S]*도움·긍정[\s\S]*학용품/);assert.doesNotMatch(L,/생활 체크/);await f.locator('#cl-timeline').scrollIntoViewIfNeeded();await shot('2-line');
 await f.click('[data-cl-kind=observe]');assert.equal(await f.locator('.cl-line li').count(),2);await f.click('[data-cl-kind=""]');
 // 3) 한 주 돌아보기: 바로 한 줄 적기
 await f.click('[data-ftab=all]');await f.click('[data-rep-sub=week]');const W=await txt('#cl-week');assert.match(W,/기록이 없는 학생 22명/);assert.doesNotMatch(W,/생활 체크|글쓰기/);await shot('3-week');await f.locator('[data-cl-note]').first().click();await f.fill('[data-cl-form=note] input','모둠 의견을 정리함');await page.keyboard.press('Enter');await toast('기록에 적었어요');assert.match(await txt('#cl-week'),/기록이 없는 학생 21명/);
 // 4) 학기말 정리와 상담 자료: 다른 학생 이름은 가린다
 await f.click('[data-ftab=finish]');assert.match(await txt('.cl-sum'),/1\/24명\s*과목 문장 끝/);await shot('4-finish');await f.locator('[data-cl-meet="1"]').click();await f.waitForSelector('.pm-sheet');const M=await f.evaluate(()=>[...document.querySelectorAll('.pm-sheet textarea')].map(t=>t.value).join('\n'));console.log(M);
 assert.match(M,/친구에게 학용품/);assert.match(M,/분수의 덧셈을 정확히 계산함/);assert.match(M,/친구와 말다툼/);for(const n of await f.evaluate(()=>students.filter(s=>s.num!==1).map(s=>s.name)))assert.ok(!M.includes(n),n);
 await shot('5-meet');const [dl]=await Promise.all([page.waitForEvent('download'),f.click('.wk-sheet [data-dl]')]);assert.match(dl.suggestedFilename(),/학부모상담자료\.hwpx$/);await page.keyboard.press('Escape');assert.equal(await f.locator('.wk-sheet').count(),0);
 // 5) 학급경영계획: 목표 권하기 → 견주기 → 초안
 await f.evaluate(()=>TeskWork.show('plan'));await f.click('[data-cl-gsug]');assert.equal(await f.locator('.cl-goal').count(),3);await f.fill('[data-cl-about]','함께 자라는 우리');await f.locator('[data-cl-about]').blur();assert.match(await txt('#cl-plan'),/처음 [\d.]+점[\s\S]*지금 [\d.]+점/);
 await f.evaluate(()=>{window.getFriendSurveyRows=()=>students.slice(0,12).map(()=>({reflection:{belonging:4,leftOut:1,voice:4}}));TeskWork.show('plan');});assert.match(await txt('#cl-plan'),/이룸/);await shot('6-plan');
 await f.click('[data-cl-plan]');await f.waitForFunction(()=>/학급경영계획/.test(document.getElementById('pl-result').textContent));const P=await txt('#pl-result');assert.equal(await val('#pl-kind'),'klass');assert.match(P,/급훈: 함께 자라는 우리/);assert.match(P,/학부모 상담주간/);assert.doesNotMatch(P,/undefined|null|NaN/);assert.equal(await f.evaluate(t=>students.some(s=>t.includes(s.name)),P),false,'계획에 학생 이름이 없다');await shot('7-draft');
 await f.evaluate(()=>TeskWork.show('plan'));await f.click('[data-cl-result]');await f.locator('button',{hasText:'새로 채우기'}).click();await f.waitForFunction(()=>/학급경영 결과/.test(document.getElementById('pl-result').textContent));
 // 6) 학생을 지우면 약속도 지운다. 학생이 없는 새 학급에서는 숨는다
 await f.evaluate(()=>TeskClass.removeStudent(6));assert.equal(await f.evaluate(()=>TeskWork.api.rows('class-'+WorkCore.schoolYear(TeskWork.api.today())).some(x=>x.kind==='meet')),false);
 for(const [w,hh,k] of [[768,1024,'tablet'],[390,844,'phone']]){await page.setViewportSize({width:w,height:hh});for(const t of ['home','week','finish','plan','one']){
  await f.evaluate(t=>{if(t==='home')goPage('home');else if(t==='plan')TeskWork.show('plan');else{goPage('report');showFileTab('rep',t);}},t);if(t==='one')await f.locator('#cl-timeline').scrollIntoViewIfNeeded();await page.waitForTimeout(150);
  const over=await f.evaluate(q=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll(q)].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1&&!e.closest('.cl-scroll,.file-tabs');}).slice(0,3).map(e=>e.className||e.tagName);},t==='home'?'#home-day *':t==='one'?'#cl-timeline *':'#cl-'+t+' *');await shot('8-'+k+'-'+t);assert.deepEqual(over,[],k+' '+t+' 넘침');}}
 await f.evaluate(()=>{students=[];goPage('home');});assert.equal(await f.locator('#home-day').isVisible(),false);
 assert.deepEqual(errs,[]);await b.close();console.log('통과');
})().catch(e=>{console.error(e);process.exit(1);});
