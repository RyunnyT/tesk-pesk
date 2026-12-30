const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),PORT=process.env.PORT||8765;
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1365,height:1000},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await page.goto('http://127.0.0.1:'+PORT+'/_teacher_ui_preview.html');
  const f=await page.locator('iframe').elementHandle().then(x=>x.contentFrame());
  await f.waitForFunction(()=>window.TeskWritingReview&&window.TeskFriends&&peskWritingsAll.length>=5);
  await f.evaluate(()=>{
   peskWritingsAll=[{...peskWritingsAll[0],readAt:'2026-09-01',feedback:'지난 피드백',revision:2,needsRevisionReview:true}];
   writingStore=()=>({update:async(id,fn)=>fn({...peskWritingsAll.find(w=>w.id===id)}),history:async()=>[]});
   writingDetailId=null;writingViewMode='pesk';writingPendingOnly=true;goPage('writing');
  });
  assert.equal(await f.getByRole('button',{name:'✓ 수정된 글 확인',exact:true}).count(),1);
  await f.evaluate(()=>openPeskWritingFeedback(peskWritingsAll[0].id));
  await f.getByRole('button',{name:'✓ 수정된 글 확인',exact:true}).click();
  assert.equal(await f.evaluate(()=>peskWritingsAll[0].needsRevisionReview),false);
  assert.equal(await f.locator('.wr-row').count(),0);
  await f.evaluate(()=>{
   peskWritingsAll[0].needsRevisionReview=true;peskWritingsAll[0].revision=3;renderWriting();
   openPeskWritingFeedback(peskWritingsAll[0].id);
   peskWritingsAll[0].content+=' 다시 수정';peskWritingsAll[0].revision=4;
  });
  await f.getByRole('button',{name:'✓ 수정된 글 확인',exact:true}).click();
  assert.equal(await f.evaluate(()=>peskWritingsAll[0].needsRevisionReview),true);
  assert.match(await f.locator('#toast').innerText(),/최신 글/);
  await f.evaluate(()=>{
   students=[{num:1,name:'하늘'},{num:2,name:'다온'},{num:3,name:'가람'}];friendData=[];friendRoundView='r2';activePeskSurveyRoundId='r2';
   peskSurveyRounds={r2:{label:'가을 회차',createdAt:'2026-09-19'},empty:{label:'빈 회차'}};
   const row=(n,play)=>({studentNum:n,roundId:'r2',schemaVersion:3,timeframe:'최근 2주',nominationLimits:{play:3},play,study:[],support:[],reflection:{belonging:2,request:'선생님과 따로 이야기하고 싶어요',hardMoment:'<img src=x onerror=alert(1)>'}});
   peskSurveyAll={a:row(1,[2]),b:row(2,[1])};
   _fsDoc=(_, ...parts)=>parts.join('/');_fsCollection=_fsDoc;_fsGetDocs=async()=>({docs:[]});
   window.reply={summary:{text:'서로 고른 친구가 있어요.',evidenceIds:['self.belonging']},patterns:[],voices:[{text:'어려운 때를 글로 알려 주었어요.',evidenceIds:['voice.0']}],students:[],classroom:[{action:'원하는 아이와 따로 이야기해요.',evidenceIds:['class.request']}],watch:[]};
   window.calls=0;callTeachAI=async()=>{calls++;return new Promise(resolve=>window.finish=()=>resolve(JSON.stringify(reply)));};
   goPage('friends');
  });
  // 우리 반 분석은 한 곳. 옛 분석 칸은 남아 있지 않다
  assert.equal(await f.locator('#peer-class-ai,#peer-class-portfolio').count(),0);assert.equal(await f.locator('#friends-content img').count(),0);
  await f.locator('[data-tf-panel=ai]').click();const gen=f.locator('[data-su-class-gen]'),paper=f.locator('#su-class .su-paper');assert.equal(await f.evaluate(()=>calls),0);
  await gen.click();assert.equal(await gen.isDisabled(),true);
  await f.evaluate(async()=>{await TeskUnderstanding.generateClass(analyzeFriends());finish();});await paper.waitFor();assert.equal(await f.evaluate(()=>calls),1);
  assert.match(await paper.innerText(),/아이들이 쓴 글에서/);assert.equal(await f.locator('#su-class img').count(),0);
  await f.evaluate(()=>{window.printed='';window.open=()=>({document:{write:s=>printed=s,close(){}}});document.querySelector('[data-su-class-print]').click();});assert.match(await f.evaluate(()=>printed),/친구 관계 분석/);
  // 답이 바뀌면 옛 결과를 숨기고 알린다. 만드는 사이에 바뀐 것도 같다
  await f.evaluate(()=>{peskSurveyAll.a.reflection.belonging=4;renderFriends();});assert.equal(await paper.count(),0);assert.match(await f.locator('#su-class').innerText(),/바뀌었어요/);
  await gen.click();await f.evaluate(()=>{peskSurveyAll.b.reflection.belonging=4;finish();});await f.waitForFunction(()=>!document.querySelector('[data-su-class-gen]').disabled);
  assert.equal(await paper.count(),0);assert.match(await f.locator('#su-class').innerText(),/바뀌었어요/);
  // 잘못된 답은 받지 않고, 다시 하면 된다
  await f.evaluate(()=>{callTeachAI=async()=>'{"bad":true}';});await gen.click();await f.waitForFunction(()=>!document.querySelector('[data-su-class-gen]').disabled);assert.match(await f.locator('#toast').innerText(),/만들지 못했어요/);assert.equal(await paper.count(),0);
  await f.evaluate(()=>{callTeachAI=async()=>JSON.stringify(reply);});await gen.click();await paper.waitFor();
  fs.mkdirSync('output/peer-class',{recursive:true});await page.screenshot({path:'output/peer-class/desktop.png'});
  await page.setViewportSize({width:390,height:844});assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:'output/peer-class/mobile.png'});
  await f.evaluate(()=>selectFriendRound('empty'));assert.equal(await gen.isDisabled(),true);
  assert.deepEqual(errors,[]);console.log('PASS: revision confirmation, unseen edit guard, one class analysis, duplicate guard, stale results/requests, failure/retry, print, mobile, empty round');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
