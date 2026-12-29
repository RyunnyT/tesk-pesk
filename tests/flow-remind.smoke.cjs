// 흐름도 2단계 화면 시험: 첫 화면 알림 → 올해 사업 → 작년 글로 초안 → 했어요·미루기 → 바뀐 학교 일정 → 바쁜 주. 자료는 모두 지어낸 것이고 저장은 미리보기 안에서만 된다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/flow-remind';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errs=[],out=[];
 try{
 await page.clock.setFixedTime(new Date('2027-04-13T10:00:00'));page.setDefaultTimeout(8000);page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():(out.push(r.request().url()+(r.request().postData()||'')),r.abort()));
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskFlow&&window.TeskClass&&window.TeskUI&&typeof goPage==='function'&&document.querySelectorAll('.attention-row').length>0,null,{timeout:30000});
 const ev=(fn,a)=>f.evaluate(fn,a),txt=s=>f.locator(s).innerText(),ok=n=>console.log('PASS',n),shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),rows=()=>ev(()=>Object.fromEntries(TeskWork.api.rows('flow-2027').map(r=>[r.id,r]))),wide=async n=>assert.ok(await ev(()=>document.documentElement.scrollWidth<=innerWidth+1),n+' 넘침');
 // 알릴 것이 없으면 첫 화면에 아무것도 더하지 않는다
 assert.doesNotMatch(await txt('#home-day'),/시작할 일|빠진 일|바쁜 주/);
 await ev(async()=>{const A=TeskWork.api,i=(w,kind,old,what='',m={})=>({k:'i',w,kind,year:2026,old,what,line:'근거 문장',...m}),w=(name,g,topics)=>({k:'w',name,g,topics}),s=(date,what,kind='event',m={})=>({k:'s',cal:1,year:2027,date,what,kind,...m});
  A.put('flow-2027','flow',{w1:w('체육대회','duty','체육대회운영'),w2:w('학교폭력 예방교육','all','학교폭력예방교육'),w3:w('학교체육 활성화','duty','학교체육활성화'),w4:w('과학의 날','duty','과학의날'),
   e1:i('w1','event','2026-05-08'),d1:i('w1','draft','2026-04-16','체육대회 운영 계획',{doc:'dd1'}),d2:i('w1','draft','2026-04-28','체육대회 물품 품의'),d3:i('w1','draft','2026-05-13','체육대회 결과 보고'),
   t1:i('w2','train','2026-04-15'),u1:i('w3','due','2026-04-17','활성화 계획',{gov:1}),z1:i('w4','draft','2026-03-20','과학의 날 계획'),x1:i('w4','draft','2026-04-17','과학의 날 결과'),
   s1:s('2027-04-14','진단평가','exam'),s2:s('2027-04-20','독서 행사'),s3:s('2027-04-28','소방 대피 훈련'),s4:s('2027-05-07','체육대회'),s5:s('2027-03-02','개학식','open'),s6:s('2027-07-23','여름방학식','vac')},2027);
  await TeskWork.files().keepHere('dd1',{meta:{name:'2026학년도 체육대회 운영 계획(최종).hwp',type:'계획서',w:'체육대회',in:[2027],d:{...FlowCore.readDoc({name:'2026학년도 체육대회 운영 계획(최종).hwp',modified:'2026-04-16',text:'2026학년도 체육대회 운영 계획\n가. 일시: 2026. 5. 8.(금)\n2026. 4. 16.',tables:[]}),head:'',same:''}},text:'2026학년도 체육대회 운영 계획\n1. 목적: 건강한 몸\n가. 일시: 2026. 5. 8.(금) 09:00~12:00\n나. 준비 도움: '+students[0].name+' 학생\n다. 장소: 운동장',file:null});renderHome();});
 // 1) 첫 화면
 let t=await txt('#home-day');assert.match(t,/시작할 일/);assert.match(t,/작년에는 체육대회 22일 전에 올렸어요\. 이번 주에 올릴 때예요\(4월 15일\(목\)\)/);assert.match(t,/2개 더/);
 const more=f.locator('#home-day section[data-g="빠진 일은 없나요"]');assert.match(await more.innerText(),/표시가 없는 일 1개/);await more.locator('summary').click();assert.match(await more.innerText(),/과학의 날 계획/);assert.match(t,/바쁜 주[\s\S]*4월 둘째 주\(4월 12일~16일\)에 할 일이 4개/);await shot('1-home');await wide('첫 화면');
 // 했어요, 올해는 없어요, 미루기: 바로 사라지고 저장된다
 await more.locator('[data-fn-did$="|z1"]').click();assert.equal(await more.count(),0);assert.equal((await rows()).z1.did,'2027-04-13');
 const sec=f.locator('#home-day section[data-g="시작할 일"]'),item=n=>sec.locator('ul>li',{hasText:n});await sec.locator('summary').click();assert.match(await sec.innerText(),/학교체육 활성화[\s\S]*새 공문/);
 await item('학교폭력 예방교육').locator('[data-fn-nap]').click();assert.equal(await item('학교폭력 예방교육').count(),0);assert.equal((await rows()).w2.nap,'2027-04-20');
 assert.equal(await sec.locator('[data-fn-skip]').count(),0,'첫 화면에는 단추를 적게 둔다');ok('첫 화면에서 알리고, 했어요·미루기·안 함이 남는다');
 // 2) 이름을 누르면 흐름도의 그 일정으로
 await item('체육대회').locator('[data-fn-open]').click();assert.equal(await ev(()=>TeskFlow.ui.open),'d1');assert.match(await txt('.fl-side'),/체육대회 운영 계획/);assert.match(await txt('.fn-now'),/이번에 시작할 일/);assert.match(await f.locator('.fl-row.done').first().textContent(),/과학의 날 계획[\s\S]*✓ 했어요/);await shot('2-flow');
 await f.locator('.fn-now [data-fn-skip$="|w4"]').click();assert.equal((await rows()).w4.skip,1);assert.equal(await f.locator('.fn-now [data-fn-skip$="|w4"]').count(),0);
 await f.locator('.fl-side [data-fn-did]').click();assert.match(await f.locator('.fl-row.on').innerText(),/✓ 했어요/);await f.locator('.fl-side [data-fn-did]').click();assert.equal((await rows()).d1.did,undefined);ok('흐름도에서 보고 표시하기');
 // 3) 올해 사업으로: 날짜와 할 일, 두 번 만들지 않는다
 await f.locator('.fn-now [data-fn-start$="|w1"]').click();let job=await ev(()=>TeskWork.api.jobs().find(j=>j.flow==='w1'));assert.equal(job.due,'2027-05-07');assert.deepEqual(job.tasks.filter(x=>x.fl).map(x=>x.due),['2027-04-15','2027-04-27','2027-05-07','2027-05-12']);
 assert.equal(await f.inputValue('[data-j=title]'),'체육대회');assert.match(await txt('#wk-body'),/작년 문서[\s\S]*체육대회 운영 계획\(최종\)\.hwp/);await shot('3-job');
 await ev(()=>goPage('home'));t=await txt('#home-day');assert.doesNotMatch(t,/22일 전에 올렸어요/,'사업을 시작하면 사업의 마감이 알린다');assert.match(t,/업무 마감[\s\S]*체육대회 · 체육대회 운영 계획 올리기/);
 // 4) 흐름도 날짜를 바꾸면 사업의 할 일도 따라간다
 await ev(()=>TeskFlow.NOTICE.fnOpen('2027|e1'));await f.fill('.fl-side [data-fl-i=set]','2027-05-14');await f.locator('.fl-side [data-fl-i=set]').blur();await f.waitForFunction(()=>TeskWork.api.jobs().find(j=>j.flow==='w1').due==='2027-05-14');
 job=await ev(()=>TeskWork.api.jobs().find(j=>j.flow==='w1'));assert.equal(job.tasks.find(x=>x.fl==='d1').due,'2027-04-22');assert.match(await f.locator('.fl-side').innerText(),/사업 열기/);await f.locator('.fl-side [data-fn-start]').click();assert.equal(await ev(()=>TeskWork.api.jobs().filter(j=>j.flow==='w1').length),1);ok('올해 사업으로 잇기');
 // 5) 작년 글로 올해 초안: 이름은 가리고 날짜는 확인할 곳으로. 밖으로 나가지 않는다
 await f.locator('[data-fl-carry]').click();await f.waitForFunction(()=>document.querySelector('#pl-result')?.textContent.includes('확인 필요'));t=await txt('#pl-result');assert.match(t,/2027학년도 체육대회 운영 계획/);assert.match(t,/\[확인 필요: 작년 2026\. 5\. 8\.\(금\)\]/);assert.match(t,/○○○ 학생/);assert.ok(!t.includes(await ev(()=>students[0].name)));
 assert.match(await f.inputValue('#pl-title'),/^2027학년도 체육대회 운영 계획$/);assert.equal(await ev(()=>TeskDocs.jobId()),job.id);await f.locator('#pl-result').scrollIntoViewIfNeeded();await shot('4-draft');ok('작년 글을 올해 초안으로');
 // 6) 월중 행사계획을 넣으면 바뀐 것만 알린다
 await ev(()=>TeskWork.show('flow'));await f.click('.fl-head [data-fl-panel=in]');
 const csv='2027학년도 4월 월중 행사계획\n4월 14일(수) 진단평가\n4월 21일(수) 독서 행사\n4월 23일(금) 학부모 공개수업\n4월 2일(금) 식목일 행사\n4월 30일(금) 현장체험학습(5학년)';
 await f.setInputFiles('.fl-panel [data-fl-up][accept]',{name:'2027학년도 4월 월중 행사계획.txt',mimeType:'text/plain',buffer:Buffer.from(csv)});await f.waitForSelector('[data-fl-put]');assert.match(await txt('.fl-imp'),/학교 일정을 지도에 넣을까요/);assert.equal(await f.locator('[data-fl-won]').count(),0,'업무를 다시 고르지 않는다');
 await f.click('[data-fl-put]');await f.waitForSelector('.fn-chg');t=await txt('.fn-chg');assert.match(t,/「독서 행사」 4월 20일\(화\) → 4월 21일\(수\)/);assert.match(t,/새로 생김: 「학부모 공개수업」/);assert.match(t,/표에서 빠짐: 「소방 대피 훈련」/);assert.doesNotMatch(t,/진단평가|개학식|여름방학식/);await shot('5-changed');
 assert.ok(await ev(()=>TeskFlow.data(2027).school.some(s=>s.title==='여름방학식')),'다른 달의 일정은 그대로');await ev(()=>goPage('home'));assert.match(await txt('#home-day'),/학교 일정이 바뀌었어요/);
 await ev(()=>TeskWork.show('flow'));await f.locator('.fn-chg [data-fn-back]').click();assert.ok(await ev(()=>TeskFlow.data(2027).school.some(s=>s.title==='소방 대피 훈련')),'빠진 일정을 다시 넣는다');await ev(()=>goPage('home'));
 await f.locator('#home-day [data-fn-seen]').click();assert.doesNotMatch(await txt('#home-day'),/학교 일정이 바뀌었어요/);ok('바뀐 학교 일정만 알리기');
 // 7) 겹친 날, 업무 목록에서 다시 켜기, 좁은 화면
 await ev(()=>{TeskWork.api.put('flow-2027','flow',{t9:{k:'i',w:'w2',kind:'train',year:2027,set:'2027-04-30',what:'예방교육 2차',ok:1}},2027);TeskFlow.NOTICE.fnOpen('2027|t9');});assert.match(await txt('.fl-side'),/같은 날 학교 일정이 있어요: 현장체험학습/);
 await f.locator('.fl-side [data-fl-open=""]').click();await f.click('.fl-tab[data-fl-panel=works]');await f.locator('[data-fl-wid=w4] [data-fl-w=skip]').click();assert.equal((await rows()).w4.skip,undefined);
 for(const [w,h] of [[768,1024],[390,844]]){await page.setViewportSize({width:w,height:h});await ev(()=>goPage('home'));await wide(w+' 첫 화면');await shot('6-'+w+'-home');await ev(()=>TeskWork.show('flow'));await wide(w+' 흐름도');await shot('6-'+w+'-flow');}
 ok('겹친 날과 좁은 화면');
 assert.ok(!out.some(x=>/체육대회|확인 필요/.test(decodeURIComponent(x))),'밖으로 보내지 않는다');assert.deepEqual(errs,[]);console.log('통과');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
