const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
    const html=fs.readFileSync(path.join(__dirname,'../pesk.html'),'utf8');
    await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1">'+[...html.matchAll(/<style>[\s\S]*?<\/style>/g)].map(m=>m[0]).join('')+'<div style="padding:16px" id="counsel-sub-survey"></div>');
    await page.addScriptTag({path:path.join(__dirname,'../shared/peer-survey.js')});await page.addScriptTag({path:path.join(__dirname,'../shared/peer-survey-form.js')});
    await page.evaluate(()=>{
      Object.assign(window,{roomId:'test',myStudentNum:1,myStudentName:'하늘',myAccountUid:'u1',mySurvey:null,allSurveys:{},activeSurveyRoundId:'round-1',activeSurveyRoundLabel:'1회차',students:[{num:1,name:'하늘'},{num:2,name:'다온'},{num:3,name:'가람'}],escHtml:PeerSurvey.escape,ensureActiveStudentSession:async()=>true,_db:{},_fsDoc:()=>({})});
      window.surveyDB={activeRoundId:'r2',rounds:{r2:{label:'2회차'}},value:{1:{studentNum:1,accountUid:'u1',aspire:[3]}}};
      window._fsRunTxn=async(db,fn)=>fn({get:async()=>({exists:()=>true,data:()=>structuredClone(surveyDB)}),set:(r,data)=>{surveyDB=structuredClone(data);}});
    });
    await page.addScriptTag({content:html.slice(html.indexOf('const SURVEY_CATS ='),html.indexOf('/* ⚠️ 학생 화면에서 사회연결망 분석'))});
    await page.evaluate(()=>applyPeerSurveyDoc(surveyDB,true));
    fs.mkdirSync('output/peer-survey',{recursive:true});
    const P=page.locator('#counsel-sub-survey'),tap=(sec,name)=>P.locator(`[data-ps-sec=${sec}]`).getByRole('button',{name,exact:true}).click(),go=name=>P.getByRole('button',{name,exact:true}).click();
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
    assert.match(await P.innerText(),/2회차 친구 관계 조사/);
    await tap('aspire','다온');await P.locator('[data-ps-why=aspire]').fill('웃긴 이야기를 잘해요');await page.screenshot({path:'output/peer-survey/student-1.png',fullPage:true});assert.ok(await fits());await go('다음');
    await P.getByRole('button',{name:'다온 조금 가까워요'}).click();await tap('discomfort','가람');await tap('discomfort','놀이나 모둠에서 빼놓았어요');await tap('discomfort','자주');await tap('discomfort','선생님과 따로 이야기하고 싶어요');
    await page.screenshot({path:'output/peer-survey/student-2.png',fullPage:true});assert.ok(await fits());await go('다음');
    const q=k=>P.locator(`[data-ps-scale^="${k}:"]`);
    await q('belonging').nth(1).click();await q('repair').nth(4).click();await q('friendHelp').nth(0).click();await q('adultHelp').nth(3).click();await q('leftOut').nth(2).click();
    await tap('self','함께하고 싶었지만 참여하기 어려웠어요');await tap('self','선생님과 따로 이야기하고 싶어요');
    await P.locator('[data-ps-text=hardMoment]').fill('모둠 활동에서 의견을 말하기 어려웠어요.');
    // 앞뒤로 오가도 적은 답이 남는다
    await go('이전');assert.equal(await P.locator('[data-ps-pick="discomfort:3"]').getAttribute('aria-pressed'),'true');await go('다음');
    assert.equal(await q('belonging').nth(1).getAttribute('aria-pressed'),'true');assert.match(await P.locator('[data-ps-text=hardMoment]').inputValue(),/모둠 활동/);
    await page.screenshot({path:'output/peer-survey/student-3.png',fullPage:true});assert.ok(await fits());await go('선생님께 내기');
    await P.getByText('잘 냈어요').waitFor();assert.doesNotMatch(await P.innerText(),/불편|가람/);
    await go('답 고치기');assert.equal(await P.locator('[data-ps-pick="aspire:2"]').getAttribute('aria-pressed'),'true');await tap('aspire','가람');await go('다음');await go('다음');await go('고친 답 내기');await P.getByText('잘 냈어요').waitFor();
    const saved=await page.evaluate(()=>surveyDB.value['r2:1']);assert.deepEqual(saved.aspire,[2,3]);assert.equal(saved.reflection.belonging,2);
    assert.equal(saved.schemaVersion,5);assert.deepEqual(saved.distance,{2:4});assert.deepEqual(saved.reflection.notApplicable,['repair']);assert.equal(saved.reflection.adultHelp,4);assert.equal(saved.why.aspire,'웃긴 이야기를 잘해요');assert.equal(saved.trouble[3].often,'자주');
    await page.evaluate(()=>applyPeerSurveyDoc({...surveyDB,activeRoundId:'r3',rounds:{...surveyDB.rounds,r3:{label:'3회차'}}},true));
    assert.match(await P.innerText(),/3회차/);assert.equal(await P.locator('[aria-pressed=true]').count(),0);
    console.log('PASS student mobile: round, submit, edit, reflection persistence and new round');

    await page.setViewportSize({width:1440,height:1000});
    await page.goto('http://127.0.0.1:8765/_teacher_ui_preview.html');
    const frame=await page.locator('iframe').elementHandle().then(e=>e.contentFrame());
    await frame.waitForFunction(()=>window.TeskInsights&&window.PeerTeacher);
    await frame.evaluate(saved=>{
      students=[{num:1,name:'하늘'},{num:2,name:'다온'},{num:3,name:'가람'}];friendData=[];friendRoundView='r2';activePeskSurveyRoundId='r2';peskSurveyRounds={r2:{label:'2회차'}};peskSurveyAll={'r2:1':saved};goPage('friends');
    },saved);
    await frame.locator('g[data-tf-kid="1"]').click();
    const detail=frame.locator('.tf-two');assert.match(await detail.innerText(),/선생님과 따로 이야기/);
    await page.screenshot({path:'output/peer-survey/teacher-insights.png'});
    assert.match(await frame.evaluate(()=>_friendStudentDetailText(1,'r2')),/모둠 활동/);
    assert.deepEqual(errors,[]);
    console.log('PASS teacher: reflection evidence, support request, interpretation, AI input');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
