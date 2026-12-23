// 교사 화면 「용사 학습」: 모험이 빠졌는지, 분석 다섯 탭·쌍둥이 문제·학습지·학년 저장·보스·마이룸 잠금. 문제 은행의 진짜 문제로 가짜 학급 기록을 만든다.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const BASE=process.env.TESK_BASE||'http://127.0.0.1:8765',out=path.join(__dirname,'..','output','hero-analysis');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[];
 try{
  const ctx=await browser.newContext({viewport:{width:1280,height:900}});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname===new URL(BASE).hostname||/fonts\.|cdn\.jsdelivr/.test(u.hostname)?r.continue():r.abort();});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(BASE+'/_teacher_ui_preview.html');
  const f=await p.locator('iframe').elementHandle().then(e=>e.contentFrame());
  await f.waitForFunction(()=>window.TeskUI&&window.TeskHeroAnalysis&&document.querySelectorAll('.attention-row').length>0);
  await f.evaluate(()=>{
   const D=window.testDocs=new Map(),P=r=>typeof r==='string'?r:r.path,g0=_fsGetDoc;
   window._fsGetDoc=async r=>D.has(P(r))?{exists:()=>true,data:()=>structuredClone(D.get(P(r)))}:g0(r);
   window._fsSetDoc=async(r,b)=>{D.set(P(r),structuredClone(b));};
   window._fsGetDocs=async c=>{const docs=[...D.keys()].filter(k=>k.startsWith(P(c)+'/')).map(k=>({id:k.slice(P(c).length+1),data:()=>structuredClone(D.get(k)),exists:()=>true}));return{docs,forEach:x=>docs.forEach(x),empty:!docs.length};};
   let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,now=Date.now(),day=n=>HeroAnalytics.ymd(now-n*864e5);
   const U=[[5,1,2,.75],[5,1,4,.8],[5,1,5,.5],[5,1,6,.65],[5,2,4,.85]];
   students.forEach(s=>{
    if(s.num===24)return;
    const skill=rnd()*.35-.15,recent=[],rows=[],miss={};
    for(let d=70;d>=(s.num===9?12:0);d--){if(rnd()<.6)continue;for(let k=0;k<4;k++){
     if(rnd()<.2){recent.push({d:day(d),p:3,u:'글 읽기',k:'read',ok:rnd()<.8?1:0,t:22,re:0,q:'[글 읽기] 중심 생각은?',a:'가'});continue;}
     const [g,t,no,b]=U[Math.floor(rnd()*U.length)],q=QUIZ.makeQuestion({grade:g,term:t,unitNos:[no],tier:2,seed:s.num+':'+d+':'+k,contextMode:rnd()<.3?'word':'plain',responseMode:'choice'}),ok=rnd()<Math.min(.97,b+skill-(s.num===7&&d<14?.4:0))?1:0;
     const e={d:day(d),p:3,u:q.unit,k:'math',ok,t:6+Math.floor(rnd()*20),re:0,q:q.q,a:q.answer};recent.push(e);rows.push({ts:day(d),d:day(d),m:'hunt',tr:1+Math.floor(rnd()*3),u:q.unit,ok,t:e.t,q:q.q,a:q.answer});
     if(!ok)miss[q.q]={a:q.answer,u:q.unit,n:1,last:day(d),fix:0};
    }}
    const log={v:1,recent:recent.slice(-300),agg:{},miss},data={v:1,rows,agg:{}},save={lv:5,solved:50,name:'용사'+s.num,job:'mage'};
    const at=k=>'classrooms/'+TESK_ROOM+'/data/'+k+'/students/'+s.num;
    D.set(at('hero-log'),{json:JSON.stringify(log),rev:1,sum:HeroAnalytics.summary(log,save,data,now)});D.set(at('hero-data'),{json:JSON.stringify(data),rev:1});
   });
   D.set('classrooms/'+TESK_ROOM+'/data/pesk-quiz-config',{value:{grade:4,term:2,dailyCoinCap:77,lockLevels:{hat:4},mathUnits:[1]}});
   window.aiCalls=[];window.callTeachAI=async pr=>{aiCalls.push(pr);const ids=[...pr.user.matchAll(/"id": "([^"]+)"/g)].map(m=>m[1]),pick=x=>ids.find(i=>i.startsWith(x))||ids[0];
    return JSON.stringify({version:1,overview:[{evidenceIds:['meta.'+(ids[0].slice(5))],text:'분수 단원을 더 다뤄 보세요.'},{evidenceIds:[ids[0]],text:'정답률이 3.7%예요.'}],focus:[{evidenceIds:[pick('type.')],text:'다음 수학 시간에 이 유형을 짝과 함께 풀어 보세요.'}],students:ids.includes('student.3')?[{evidenceIds:['student.3'],text:'학생 03 과 짧게 이야기해 보세요.'}]:[],next:[],limits:[]});};
  });
  // 모험은 메뉴·홈·설정 어디에도 없다
  assert.equal(await f.locator('.nav-item[data-page="adventure"]').innerText().then(t=>t.trim()),'용사 학습');
  assert.equal(await f.locator('.quick-actions-card').innerText().then(t=>/모험/.test(t)),false);
  await f.locator('.nav-item[data-page="adventure"]').click();
  await f.locator('.ha-tile').first().waitFor();
  assert.equal(await f.locator('#page-adventure').innerText().then(t=>/모험|출제 범위|주간 퀘스트/.test(t)),false);
  assert.deepEqual(await f.locator('#page-adventure .file-tab').allInnerTexts(),['📊 학습 분석','⚔️ 학년 · 단원','🗿 우리 반 보스']);
  const shot=n=>f.locator('#page-adventure').screenshot({path:path.join(out,n+'.png')});
  const tab=k=>f.locator(`[data-tab="${k}"]`).click();
  // 단원별 → 단원 열기 → 유형 → 쌍둥이
  const unit=f.locator('.ha-unit').first();await unit.locator('> summary').click();
  assert.match(await unit.innerText(),/60%보다 낮은 학생/);await shot('1-class');
  await unit.locator('[data-type]').first().click();
  assert.equal(await f.locator('.ha-twin li').count(),3);assert.equal(await f.locator('.ha-unit').first().evaluate(e=>e.open),true,'다시 그려도 열린 채');
  // 쌍둥이 탭
  await tab('types');assert.ok(await f.locator('[data-act="sheet-all"]').evaluate(e=>e.offsetHeight)<60,'교사 화면 스타일과 겹치지 않음');await f.locator('.ha-type [data-type]').first().click();
  const same=await f.evaluate(()=>{const t=TeskHeroAnalysis._state.twin;return t.qs.every(q=>MathTypes.classify(q.q,q.unit).id===t.key.split('|')[1]);});assert.equal(same,true);
  await f.locator('#ha-n').selectOption('5');assert.equal(await f.locator('.ha-twin li').count(),5);await shot('2-types');
  const pop=async(sel,n)=>{const [w]=await Promise.all([ctx.waitForEvent('page'),f.locator(sel).first().click()]);w.on('pageerror',e=>errors.push(e.message));await w.waitForLoadState();await w.setViewportSize({width:820,height:1160});await w.screenshot({path:path.join(out,n+'.png')});return w;};
  let w=await pop('[data-act="sheet-all"]','3-sheet');
  const kids=await f.evaluate(()=>TeskHeroAnalysis._state.rep.students.filter(s=>s.played&&s.types.length).length);
  assert.equal(await w.locator('.sheet').count(),kids+1);
  assert.equal(await w.locator('.sheet:not(.ans) li').count(),await w.locator('.sheet.ans li').count(),'문제 수 = 정답 수');await w.locator('.ans').screenshot({path:path.join(out,'3-answers.png')});await w.close();
  w=await pop('[data-act="print"]','3-print');assert.match(await w.locator('body').innerText(),/반에서 틀린 유형/);await w.close();
  // 학생별: 키보드로 카드 열기
  await tab('students');await shot('4-students');await f.locator('#ha-sort').selectOption('rate');
  const rates=await f.locator('table.ha-stack tbody tr td:nth-child(3) b').allInnerTexts();assert.deepEqual(rates.map(parseFloat),rates.map(parseFloat).sort((a,b)=>a-b));
  await f.locator('table [data-stu="7"]').focus();await p.keyboard.press('Enter');
  await f.locator('[data-act="back"]').waitFor();await f.locator('h3',{hasText:'7번'}).waitFor();await f.locator('[data-act="sheet-one"]').waitFor();await shot('5-card');
  assert.match(await f.locator('.ha-flags').innerText(),/최근 떨어짐/);
  // 기간별
  await tab('time');await f.locator('#ha-weeks').selectOption('16');await shot('6-time');
  assert.match(await f.locator('#ha-body').innerText(),/최근 2주 정답률은/);await f.locator('#ha-who').selectOption('7');assert.match(await f.locator('.ha-say').innerText(),/내려갔어요/);
  // AI: 가명, 근거, 지어낸 숫자 버리기, 다시 불러와도 남기
  await tab('ai');await f.locator('[data-act="ai-class"]').click();await f.locator('.ha-ai').waitFor();const ai=await f.locator('.ha-ai').innerText();await shot('7-ai');
  assert.match(ai,/이서준\(3번\)과 짧게/);assert.match(ai,/근거: 5-/);assert.doesNotMatch(ai,/3\.7%/);assert.match(ai,/1개는 뺐어요/);
  assert.equal(await f.evaluate(()=>/이서준|용사3/.test(JSON.stringify(aiCalls))),false,'이름을 보내지 않음');
  await f.locator('[data-act="reload"]').click();await f.locator('.ha-ai').waitFor();
  // 휴대폰: 옆으로 넘치지 않고 막대가 보인다
  await p.setViewportSize({width:390,height:844});
  for(const k of ['class','types','students','time','ai']){await tab(k);assert.equal(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,k);await p.screenshot({path:path.join(out,'m-'+k+'.png')});}
  await tab('class');assert.ok(await f.locator('.ha-track').first().evaluate(e=>e.getBoundingClientRect().width)>200);
  await tab('students');await f.locator('table [data-stu="7"]').click();await f.locator('[data-act="sheet-one"]').waitFor();await p.screenshot({path:path.join(out,'m-card.png')});
  await p.setViewportSize({width:1280,height:900});
  // 학년·단원: 학년만 바꾸고 다른 설정은 지키기
  await f.evaluate(()=>showFileTab('adv','units'));await f.locator('#hero-grade-t').waitFor();assert.equal(await f.locator('#hero-grade-t').inputValue(),'4');
  await f.locator('#hero-grade-t').selectOption('5');await f.locator('[data-hero-unit="5-1-5"]').waitFor();await shot('8-units');
  const cfg=()=>f.evaluate(()=>testDocs.get('classrooms/'+TESK_ROOM+'/data/pesk-quiz-config').value);
  let c=await cfg();assert.equal(c.grade,5);assert.equal(c.term,2);assert.equal(c.dailyCoinCap,77);assert.deepEqual(c.mathUnits,[]);
  await f.evaluate(()=>showFileTab('adv','boss'));await f.locator('#boss-name').waitFor();await shot('9-boss');
  // 마이룸 잠금
  await f.evaluate(()=>showEconTab('myroom'));await f.waitForFunction(()=>!document.getElementById('qz-locks-save').disabled);
  assert.equal(await f.locator('#qz-lock-hat').inputValue(),'4');await f.locator('#qz-lock-hat').fill('6');await f.locator('#qz-locks-save').press('Enter');
  await f.waitForFunction(()=>testDocs.get('classrooms/'+TESK_ROOM+'/data/pesk-quiz-config').value.lockLevels.hat===6);c=await cfg();assert.equal(c.grade,5);assert.equal(c.lockLevels.pet,5);
  assert.deepEqual(errors,[]);console.log('hero-analysis OK');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
