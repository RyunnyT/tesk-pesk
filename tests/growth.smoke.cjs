/* 학생 기록 탭 4개, 「적은 기록」 모두 보기, 학기말 「아이마다 달라진 점」과 문장 후보 (모두 지어낸 자료) */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const PORT=process.env.PORT||8765,out='output/growth';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'}),errors=[];p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await p.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
  const f=await p.locator('iframe').elementHandle().then(x=>x.contentFrame());await f.waitForFunction(()=>window.TeskGrowth&&window.TeskFriends&&peskWritingsAll.length>=5);
  await f.evaluate(()=>{
   students='가온 나래 다솜 라온 마루 바다 사랑 아람'.split(' ').map((name,i)=>({num:i+1,name}));const Y=RecordCheck.schoolYear(),d=x=>Y+'-'+x;window.Y=Y;
   _fsSetDoc=async()=>{};_fsGetDocs=async()=>({docs:[{id:'1',data:()=>({studentNum:1,scores:{},quick:'good',quickLog:[{d:d('04-02'),v:'help'},{d:d('11-28'),v:'good'}]})}]});
   const row=(r,n,play,ref={})=>({studentNum:n,roundId:r,schemaVersion:5,nominationLimits:PeerSurvey.LIMITS,play,study:[],support:[],leader:[],aspire:[],discomfort:[],distance:{},reflection:{belonging:3,voice:3,...ref}});
   peskSurveyAll={};friendData=[];[['r1',{leftOut:4,hardMoment:'나래랑 놀고 싶어요'}],['r2',{leftOut:1}]].forEach(([r,x])=>students.forEach(({num:n})=>{const ring=[n%8+1];peskSurveyAll[r+':'+n]=row(r,n,n===1?(r==='r1'?[]:[2]):n===2?[1,3]:ring,n===1?x:{leftOut:1});}));
   peskSurveyRounds={r1:{id:'r1',label:'3월 말',createdAt:d('03-28')},r2:{id:'r2',label:'12월 초',createdAt:d('12-02'),status:'active'}};activePeskSurveyRoundId='r2';friendRoundView='active';
   records={};const T=TeskNotes,w=(num,date,text)=>T.write({...T.blank(),nums:new Set([num]),text,date:d(date)});
   w(1,'04-10','나래를 밀침');w(1,'05-08','나래를 놀림');w(1,'09-15','가온이가 나래를 도와 청소를 끝까지 함');w(1,'11-20','모둠 활동에서 친구의 말을 끝까지 듣고 함께 완성함');w(2,'10-02','준비물을 나누어 씀');
   goPage('report');showFileTab('rep','one');
  });
  const shot=n=>p.screenshot({path:`${out}/${n}.png`}),fits=()=>f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),txt=s=>f.locator(s).innerText();
  /* 탭은 4개. 옛 이름으로 불러도 그 자리로 간다 */
  assert.equal(await f.locator('[data-ftabs=rep] .file-tab').count(),4);assert.equal(await f.locator('#rep-sub').isVisible(),false);
  await f.evaluate(()=>openStudentRecord(1));assert.match(await txt('#report-detail'),/친구 관계[\s\S]*지금 모습[\s\S]*나래/);await shot('1-one');
  await f.click('[data-ftab=all]');assert.equal(await f.locator('#rep-sub').isVisible(),true);await f.click('[data-rep-sub=observe]');assert.equal(await f.locator('[data-ftab=all]').getAttribute('aria-selected'),'true');
  assert.equal(await f.locator('#obs-panel .nt-card').count(),3);assert.equal(await f.locator('#obs-panel .obs-card:not(.nt-card)').count(),2);await shot('2-notes');
  await f.locator('#obs-panel [data-nt-edit]').first().click();await f.locator('#cal-note-pane textarea').waitFor();assert.match(await f.locator('#cal-note-pane textarea').inputValue(),/함께 완성함/);await p.keyboard.press('Escape');
  await f.evaluate(()=>{document.querySelectorAll('.modal-bg.open,.modal-bg.active').forEach(m=>closeModal(m.id));_setFileTab('rep','week');goPage('report');});assert.equal(await f.locator('[data-rep-sub=week]').getAttribute('aria-pressed'),'true');assert.match(await txt('#cl-week'),/기록이 없는 학생/);
  await f.click('[data-ftab=friends]');await f.click('[data-ftab=all]');assert.equal(await f.evaluate(()=>repTabOpen('week')),true);
  /* 학기말 */
  await f.click('[data-ftab=finish]');await f.waitForFunction(()=>/도움 필요/.test(document.querySelector('#gr-kid')?.innerText||''));
  const g=await txt('#gr-kid'),up=await txt('#gr-kid .up');for(const re of [/「도움 필요」에서 「잘 지냄」으로/,/2번에서 0번으로/,/서로 고른 친구가 새로 생겼어요: 나래/,/혼자 남는 일이 줄었어요/])assert.match(up,re);assert.match(g,/꾸준히|문장 후보/);
  const say=await f.locator('[data-gr-put]').evaluateAll(l=>l.map(x=>x.dataset.grPut));assert.ok(say.length>=5,say.length+'개');say.forEach(t=>assert.doesNotMatch(t,/가온|나래|밀침|놀림|혼자 남|서로 고른/));await shot('3-finish');
  await f.locator('[data-gr-put]').first().click();assert.equal(await f.evaluate(()=>records[1].fields.comprehensive),say[0]);assert.equal(await f.locator('[data-gr-put]').first().getAttribute('aria-pressed'),'true');
  await f.click('[data-gr-kid="2"]');assert.ok(!(await f.locator('[data-gr-put]').evaluateAll(l=>l.map(x=>x.dataset.grPut))).includes(say[0]));
  /* AI에는 선생님 기록만, 이름은 가려서 */
  await f.click('[data-gr-kid="1"]');await f.evaluate(()=>{window.asked=[];callTeachAIJson=async q=>{asked.push(q);return ['학기 초보다 친구의 말을 차분히 듣고 맡은 청소를 끝까지 마무리하는 모습이 늘어남.'];};});await f.click('[data-gr-ai]');await f.getByText('기록을 이어서 만든 문장').waitFor();
  const q=await f.evaluate(()=>asked[0]);assert.doesNotMatch(q,/가온|나래|밀침|놀고 싶|서로 고른|혼자 남/);assert.match(q,/날짜 순서대로/);
  await f.evaluate(()=>{delete peskSurveyAll['r1:1'];for(const k of Object.keys(peskSurveyAll))if(k.startsWith('r1'))delete peskSurveyAll[k];TeskGrowth.render();});assert.match(await txt('#gr-panel'),/한 번만 했어요/);
  await p.setViewportSize({width:390,height:844});assert.ok(await fits());await f.locator('#gr-kid').scrollIntoViewIfNeeded();await shot('4-phone');await f.evaluate(()=>showFileTab('rep','observe'));assert.ok(await fits());await shot('5-phone-notes');await f.evaluate(()=>openStudentRecord(1));assert.ok(await fits());
  assert.deepEqual(errors,[]);console.log('growth smoke ok');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
