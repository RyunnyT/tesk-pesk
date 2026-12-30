/* 친구 관계 한눈에: 지도와 살펴볼 아이, 아이 한 명, 내가 본 모습, 모둠 추천, 우리 반 분석 하나 (모두 지어낸 자료) */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const PORT=process.env.PORT||8765,out='output/friends';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  const p=await b.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'}),errors=[];p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await p.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
  const f=await p.locator('iframe').elementHandle().then(x=>x.contentFrame());await f.waitForFunction(()=>window.TeskFriends&&window.TeskNotes&&peskWritingsAll.length>=5);
  await f.evaluate(()=>{
   const S=PeerSurvey,names='가온 나래 다솜 라온 마루 바다 사랑 아람 자람 차오 하늘 하람 보라 새봄 이든 지유 도담 미르 소담 여울 은솔 한결 예솔 푸름'.split(' ');
   students=names.map((name,i)=>({num:i+1,name}));window.saved=[];_fsSetDoc=async(r,v)=>{if(v?.scores)saved.push(v);};_fsGetDocs=async()=>({docs:[{id:'3',data:()=>({studentNum:3,scores:{'cooperation.0':4},note:'잘 도움',updatedAt:'2026-09-01'})}]});
   const G=[[1,2,3,4,5],[6,7,8,9],[10,11,12],[13,14,15,16],[17,18,19]];
   const mk=(id,late)=>{const o={};students.forEach(({num:n})=>{if(late&&(n===23||n===24))return;const g=G.find(x=>x.includes(n))||[],m=g.filter(x=>x!==n);
     const r={studentNum:n,roundId:id,schemaVersion:5,nominationLimits:S.LIMITS,play:m.slice(0,4),study:[m[0],(n*7)%24+1].filter(x=>x&&x!==n),support:m.slice(0,2),leader:[n%3?1:13].filter(x=>x!==n),aspire:[],discomfort:[],why:{},trouble:{},distance:{},reflection:{belonging:3,voice:3,friendHelp:3,adultHelp:4,boundaries:3,repair:3,leftOut:1}};
     students.forEach(s=>{if(s.num!==n)r.distance[s.num]=m.includes(s.num)?5:3;});o[id+':'+n]=r;});return o;};
   const now=mk('r2',true),was=mk('r1',false),R=n=>now['r2:'+n];
   was['r1:11'].reflection.leftOut=4;was['r1:11'].reflection.voice=1;was['r1:11'].play=[12];
   Object.assign(R(20),{play:[13],study:[],support:[],aspire:[21]});R(20).reflection={belonging:1,leftOut:4,request:'선생님과 따로 이야기하고 싶어요',hardMoment:'쉬는 시간에 같이 놀 친구가 없어요'};Object.assign(R(21),{play:[22],study:[],support:[],aspire:[20]});Object.assign(R(22),{play:[21],study:[],support:[21]});
   R(2).reflection.leftOut=4;R(2).why={play:'웃긴 이야기를 잘해요'};
   Object.assign(R(6),{discomfort:[13],trouble:{13:{what:[S.TROUBLE[4]],often:'가끔',help:S.HELP[1],note:'축구할 때'}}});Object.assign(R(13),{discomfort:[6],trouble:{6:{what:[S.TROUBLE[4]],often:'한 번',help:'',note:''}}});
   [7,8,10,14].forEach(n=>R(n).discomfort.push(17));Object.assign(R(17),{discomfort:[1],trouble:{1:{what:[S.TROUBLE[2]],often:'자주',help:S.HELP[4],note:''}}});
   peskSurveyAll={...was,...now};friendData=[];peskSurveyRounds={r1:{id:'r1',label:'3월 말',createdAt:'2026-03-28'},r2:{id:'r2',label:'12월 초',createdAt:'2026-12-02',status:'active'}};activePeskSurveyRoundId='r2';friendRoundView='active';
   records={11:{notes:[{id:'n1',date:'2026-12-10',text:'모둠 활동에서 친구의 말을 끝까지 듣고 함께 완성함',areaTags:['행동특성 및 종합의견'],createdAt:1}]}};
   TeskObservations.put({date:new Date().toLocaleDateString('sv-SE'),text:'점심시간에 놀이 차례로 다툼',students:[{num:10,role:'involved'},{num:14,role:'involved'}],types:['play'],action:''});
   goPage('friends');
  });
  const L=f.locator('#friends-content'),shot=n=>p.screenshot({path:`${out}/${n}.png`}),fits=()=>f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  await f.waitForFunction(()=>PeerRelationsUI.ratingOf(3));
  /* 1 첫 화면 */
  assert.equal(await L.locator('.tf-map .tf-n').count(),24);const text=await L.innerText();
  for(const re of [/우리 반 지도/,/친한 무리/,/먼저 확인해 주세요/,/관심이 필요한 아이/,/도움을 바라는 아이/,/불편한 사이/,/놀이 규칙·약속/,/22 \/ 24명/,/스스로는 혼자라고 느낀다/])assert.match(text,re);assert.doesNotMatch(text,/거부형|소외형|인기형/);
  assert.match(await L.locator('.tf-card.amber').innerText(),/여울/);assert.equal(await L.locator('.tf-circles div').count(),5);
  const size=await f.evaluate(()=>({h:document.getElementById('friends-content').offsetHeight,b:document.querySelectorAll('#friends-content button:not(.tf-kid)').length}));console.log('첫 화면 높이',size.h,'단추',size.b);assert.ok(size.h<1800);assert.ok(await fits());await shot('1-class');
  await L.locator('.tf-map g[data-tf-kid="1"]').hover();assert.ok(await L.locator('.tf-map line.on').count()>3);
  /* 2 아이 한 명 */
  await L.locator('.tf-card.amber').getByRole('button',{name:'여울'}).click();const kid=await L.innerText();for(const re of [/20\. 여울/,/지금 모습/,/같이 놀 친구가 없어요/,/은솔\s*서로/,/지난 조사와 달라진 점/])assert.match(kid,re);await shot('2-kid');
  await L.locator('.tf-more summary').first().click();await L.locator('#friend-focus-detail .pr-table').waitFor();assert.ok(await L.locator('form.pr-rating').count());
  await f.evaluate(()=>TeskFriends.go(11));assert.match(await L.locator('.tf-change').innerText(),/혼자 남는 일이 줄었어요/);assert.match(await L.innerText(),/끝까지 듣고 함께 완성함/);
  await f.evaluate(()=>TeskFriends.go(13));assert.match(await L.locator('.tf-card.red').innerText(),/친구가 이 아이에 대해 답한 것[\s\S]*축구할 때/);
  await L.getByRole('button',{name:'← 우리 반'}).click();assert.equal(await L.locator('.tf-map').count(),1);
  /* 3 내가 본 모습: 예전 12문항 답은 그대로 */
  await L.getByRole('button',{name:'내가 본 모습'}).click();await L.locator('[data-tf-quick="3:good"]').click();await L.locator('[data-tf-quick="5:help"]').click();await f.waitForFunction(()=>saved.length===2);
  const sv=await f.evaluate(()=>saved);assert.equal(sv[0].quick,'good');assert.equal(sv[0].scores['cooperation.0'],4);assert.equal(sv[0].note,'잘 도움');assert.equal(sv[0].quickLog.length,1);assert.equal(await L.locator('[data-tf-quick="5:help"]').getAttribute('aria-pressed'),'true');await shot('3-look');
  await L.locator('[data-tf-quick="5:help"]').click();await f.waitForFunction(()=>saved.length===3);assert.equal(await f.evaluate(()=>saved[2].quick),undefined);
  /* 4 모둠 추천 → 수업 도구 */
  await L.getByRole('button',{name:'모둠 추천'}).click();await L.getByRole('button',{name:'모둠 짜기'}).click();assert.equal(await L.locator('.tf-teams section').count(),6);
  const gs=await f.evaluate(()=>TeskFriends.state().team.groups),at=n=>gs.findIndex(g=>g.includes(n));assert.equal(gs.flat().length,24);[[6,13],[1,17],[10,14]].forEach(([a,b])=>assert.notEqual(at(a),at(b)));assert.equal(await L.locator('.tf-teams .bad').count(),0);assert.match(await L.locator('.tf-teams').innerText(),/곁에/);await shot('4-team');
  await L.locator(`[data-tf-swap="${gs[0][0]}"]`).click();await L.locator(`[data-tf-swap="${gs[1][0]}"]`).click();assert.ok((await f.evaluate(()=>TeskFriends.state().team.groups))[1].includes(gs[0][0]));
  await L.getByRole('button',{name:'수업 도구에서 크게 보기'}).click();await f.locator('.ct-groups').waitFor();assert.equal(await f.locator('.ct-groups section').count(),6);assert.doesNotMatch(await f.locator('.ct').innerText(),/불편|곁에/);await f.evaluate(()=>TeskTools.close());
  /* 5 우리 반 분석은 하나, 이름은 가려서 보낸다 */
  await f.evaluate(()=>{window.asked=[];callTeachAI=async q=>{asked.push(q);const id=/"id": "(voice\.\d+)"/.exec(q)[1];return JSON.stringify({summary:{text:'서로 고른 무리가 여럿이에요.',evidenceIds:['class.groups']},patterns:[{text:'무리 사이가 이어져 있지 않아요.',evidenceIds:['class.groups']}],voices:[{text:'쉬는 시간에 함께 놀 친구를 바라요.',evidenceIds:[id]}],students:[{student:'학생 20',text:'쉬는 시간에 먼저 말을 걸어 주세요.',evidenceIds:[id]}],classroom:[{action:'쉬는 시간 놀이를 함께 정해요.',evidenceIds:[id]}],watch:[]});};});
  await L.getByRole('button',{name:'우리 반 분석'}).click();assert.equal(await f.locator('#su-class').count(),1);assert.equal(await f.evaluate(()=>asked.length),0);await L.getByRole('button',{name:'분석하기'}).click();await L.locator('.su-summary').waitFor();
  const q=await f.evaluate(()=>asked[0]);assert.doesNotMatch(q,/여울|은솔|가온/);assert.match(q,/같이 놀 친구가 없어요/);assert.match(q,/억지 화해/);assert.match(await f.locator('#su-class').innerText(),/여울[\s\S]*쉬는 시간/);await shot('5-ai');
  await L.getByRole('button',{name:'대답 모아 보기'}).click();assert.equal(await L.locator('.tf-ans').count(),7);await shot('6-answers');
  /* 6 예전 조사로 바꿔 보기, 답이 없는 조사, 휴대폰 */
  await L.locator('[data-tf-round]').selectOption('r1');assert.match(await L.innerText(),/24 \/ 24명[\s\S]*12월 초/);
  await f.evaluate(()=>{peskSurveyRounds.r3={id:'r3',label:'새 조사',createdAt:'2026-12-20'};activePeskSurveyRoundId='r3';friendRoundView='r3';TeskFriends.go(0);});assert.match(await L.innerText(),/0 \/ 24명/);assert.match(await L.innerText(),/다섯 명 이상 답하면/);
  await f.evaluate(()=>{activePeskSurveyRoundId='r2';friendRoundView='r2';});await p.setViewportSize({width:390,height:844});await f.evaluate(()=>TeskFriends.go(0));await p.waitForTimeout(150);assert.ok(await fits());await shot('7-phone');await L.locator('.tf-side').scrollIntoViewIfNeeded();await shot('8-phone-list');await f.evaluate(()=>TeskFriends.go(20));assert.ok(await fits());await shot('9-phone-kid');
  assert.deepEqual(errors,[]);console.log('friends smoke ok');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
