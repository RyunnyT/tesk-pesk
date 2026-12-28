// 학생 앱 실제 화면: 모험이 없어졌는지, 📖 지문이 제 탭에서 열리고 학습 XP를 주는지, 용사를 켠 반·안 켠 반의 메뉴를 PC·휴대폰 크기로 본다.
// 정적 서버(127.0.0.1:8765)가 떠 있어야 한다. 외부 요청은 모두 막는다.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../shared/literacy-core.js'),TODAY=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const SHEET=L.fromAi({title:'세종대왕이 만든 한글',paragraphs:[
 '우리가 매일 쓰는 한글은 누가 만들었을까? 옛날에는 우리말을 적을 글자가 없어서 사람들은 한자를 빌려 썼어. 한자는 배우기 어려워서 대부분의 백성은 글을 몰랐지.',
 '세종대왕은 글을 몰라 억울한 일을 당하는 백성을 안타깝게 여겼어. 그래서 누구나 쉽게 배울 수 있는 글자를 만들고 훈민정음이라고 이름 붙였어.',
 '자음은 소리를 낼 때 혀나 입술 같은 발음 기관의 모양을 본떠 만들었어. 모음은 하늘, 땅, 사람의 모양을 본떠 만들었지.',
 '세종대왕은 1446년에 훈민정음을 널리 알렸어. 이것을 반포라고 해. 우리는 10월 9일을 한글날로 정해 기념하고 있어.'],
 glossary:[{term:'훈민정음',meaning:'백성을 가르치는 바른 소리'},{term:'반포',meaning:'세상에 널리 알림'}],
 map:{center:'한글',branches:[{label:'만든 까닭',text:'글을 모르는 {{백성}}을 위해',evidence:2},{label:'자음',text:'{{발음 기관}}의 모양을 본뜸',evidence:3},{label:'모음',text:'하늘, 땅, {{사람}}의 모양',evidence:3},{label:'반포',text:'1446년에 널리 알림',sub:'10월 9일 한글날',evidence:4}]},
 final_quiz:{text:"'ㅁ'은 무엇을 본떴을까?",choices:['하늘','사람','입','한자'],answer:3,evidence:3,explain:'자음은 발음 기관'},essay_suggestion:'왜 쉬운 글자가 필요했을까?'},{seed:'x'}).sheet;
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),errors=[];
  const root='classrooms/test/data/',docs={
   [root+'tesk-accounts']:{value:{1:{id:'test',pw:'pass',accountUid:'student1',sessionVersion:1,mustChangePassword:false,studentNum:1,roomId:'test'}}},
   [root+'tesk-students']:{value:[{num:1,name:'테스트 학생',points:5000}]},
   [root+'tesk-settings']:{value:{className:'테스트 학급'}},[root+'pesk-writings']:{value:[]},
   [root+'pesk-features']:{value:{hunt:true}},
   [root+'pesk-todo-schedule']:{value:{weekly:{literacy:[0,1,2,3,4,5,6]}}},
   [root+'pesk-class-boss']:{value:{enabled:true,roundId:'r1',name:'돌골렘',maxHp:300}},
   [root+'tesk-shop']:{value:[{id:'s1',name:'연필',icon:'✏️',price:10,stock:5},{id:'s2',name:'자리 고르기',icon:'🪑',price:10,stock:5,requireGoal:true},{id:'s3',name:'스티커',icon:'⭐',price:40,stock:5,payWith:'xp'}]},
   [root+'pesk-literacy']:{value:{cfg:{},sheets:{[TODAY]:{status:'approved',subject:'사회',topic:'한글',sheet:SHEET}}}}
  };
  await context.exposeBinding('__fakeDb',async(_,op,key,value)=>{
   if(op==='get')return docs[key]??null;
   if(op==='list')return Object.entries(docs).filter(([k])=>k.startsWith(key+'/')&&!k.slice(key.length+1).includes('/')).map(([k,v])=>({id:k.split('/').at(-1),value:v}));
   if(op==='commit'){for(const [k,v]of value)docs[k]=v;return;}
  });
  await context.addInitScript(()=>{
   const ref=(base,...parts)=>{const path=[base?.path,...(parts.length?parts:[crypto.randomUUID()])].filter(Boolean).join('/');return {path,id:path.split('/').at(-1)};};
   const snap=(r,v)=>({id:r.id,exists:()=>v!==null,data:()=>v});
   window._db={};window._fbReady=true;window._auth={currentUser:{uid:'fake'}};window._signOut=async()=>{};
   window._fsDoc=ref;window._fsCollection=ref;window._fsQuery=(r)=>r;window._fsWhere=()=>null;
   window._fsGetDoc=async r=>snap(r,await __fakeDb('get',r.path));
   window._fsGetDocs=async r=>({docs:(await __fakeDb('list',r.path)).map(d=>({id:d.id,data:()=>d.value}))});
   window._fsSetDoc=async(r,v)=>__fakeDb('commit',null,[[r.path,v]]);
   window._fsRunTxn=async(_,fn)=>{const writes=[];const v=await fn({get:_fsGetDoc,set:(r,v)=>writes.push([r.path,v])});await __fakeDb('commit',null,writes);return v;};
   // pesk-features 구독만 붙잡아 두고 테스트에서 직접 흘려보낸다
   window._fsOnSnapshot=(r,cb)=>{if(r.path.endsWith('/pesk-features'))window.__featSnap=cb;return()=>{};};
   Object.entries({'pesk-room-id':'test','pesk-student-num':'1','pesk-student-name':'테스트 학생','pesk-account-uid':'student1','pesk-session-version':'1','pesk-login-id':'test','pesk-class-name':'테스트 학급'}).forEach(([k,v])=>localStorage.setItem(k,v));
   window.confirm=()=>true;window.alert=m=>{(window.__alerts=window.__alerts||[]).push(m);};
  });
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();
   if(u.pathname.endsWith('.html')){
    const html=fs.readFileSync(path.join(process.cwd(),u.pathname.slice(1)),'utf8').replace(/<script type="module">[\s\S]*?<\/script>/g,'');
    return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
   }
   return route.continue();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/pesk.html');
  await page.waitForFunction(()=>typeof getMyStudent==='function'&&getMyStudent()&&document.getElementById('panel-shop')&&window.__featSnap);
  await page.addStyleTag({content:'#morning-overlay{display:none!important}'});
  const shown=id=>page.evaluate(id=>{const el=document.getElementById(id);return !!el&&el.style.display!=='none';},id);
  const panel=()=>page.evaluate(()=>['home','adventure','shop','myroom','writing','counsel','stock','checklist','challenge'].find(t=>document.getElementById('panel-'+t)?.style.display!=='none'));
  const OUT=path.join('output','no-adventure');fs.mkdirSync(OUT,{recursive:true});
  const shot=async n=>{for(const [k,w,h] of [['mobile',390,844],['pc',1280,900]]){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(150);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,n+' '+k+' 가로 넘침');await page.screenshot({path:path.join(OUT,n+'-'+k+'.png')});}await page.setViewportSize({width:390,height:844});};
  const text=()=>page.evaluate(()=>document.body.innerText);
  const noAdv=async w=>assert.doesNotMatch(await text(),/모험 학습|⚔️ 모험|모험하러|공격권|사냥(?!꾼)/,w+'에 모험 글자');
  // 용사를 켜지 않은 반: 저장된 hunt 설정이 있어도 모험·보스가 없다
  for(const id of ['tab-boss','bottom-tab-boss','panel-boss'])assert.equal(await page.evaluate(id=>!!document.getElementById(id),id),false,id+' 없음');
  assert.equal(await page.locator('#bottom-tab-adventure').innerText().then(t=>t.replace(/\s+/g,' ')),'📖 지문');
  assert.equal(await shown('more-tab-hero'),false);await noAdv('오늘');await shot('home');
  await page.evaluate(()=>showTab('boss'));assert.equal(await panel(),'home');
  // 지문: 처음에 3개 맞히고 고쳐서 완료 → XP 60, 공격권 없음
  await page.locator('#bottom-tab-adventure').click();assert.equal(await panel(),'adventure');await noAdv('지문 목록');await shot('lit-list');
  await page.evaluate(d=>openLiteracy(d),TODAY);
  const ans=await page.evaluate(d=>{const s=litDoc.sheets[d].sheet;return {b:LiteracyCore.blanksOf(s).map(b=>b.answer),c:s.final_quiz.answer};},TODAY);
  await page.evaluate(a=>{litView.answers={blanks:[a.b[0],a.b[1],'틀림'],choice:a.c};renderLiteracyPanel();},ans);
  await page.locator('#lit-check').click();await page.waitForFunction(()=>!litBusy&&litView.marks);
  assert.equal(await page.evaluate(()=>qzXp()),60);
  await page.evaluate(a=>{litView.answers={blanks:a.b,choice:a.c};renderLiteracyPanel();},ans);
  await page.locator('#lit-check').click();await page.waitForFunction(d=>!litBusy&&litRec(d)?.done,TODAY);
  assert.equal(await page.evaluate(()=>qzXp()),60);assert.match(await page.locator('#panel-adventure').innerText(),/학습 XP\s*🎓 \+60/);await noAdv('지문 완료');
  await page.waitForTimeout(700);await page.evaluate(()=>document.querySelector('.lit-reward').scrollIntoView());await page.screenshot({path:path.join(OUT,'lit-done-mobile.png')});
  await page.getByRole('button',{name:'📖 지문 목록 보기'}).click();assert.equal(await panel(),'adventure');
  // 마이룸: 레벨 안내가 지문으로 이어지고, 쓰이지 않는 공격력 표시가 없다
  await page.evaluate(()=>{showTab('myroom');avShowRoomTab('store');avShowCat('pet');});await noAdv('상점');
  assert.match(await page.locator('.av-lock-note').innerText(),/오늘의 지문을 풀면 학습 레벨이 올라요/);assert.equal(await page.locator('#panel-myroom .av-item-atk').count(),0);await shot('store');
  await page.evaluate(()=>avShowRoomTab('me'));await noAdv('내 방');await shot('room');
  await page.evaluate(()=>avShowRoomTab('dex'));await noAdv('도감');await shot('dex');
  // 매점: 일반·XP 상품은 살 수 있고 옛 목표 상품은 잠김, 용사가 꺼진 반에는 보스 카드가 없다
  await page.evaluate(()=>showTab('shop'));await noAdv('매점');assert.equal(await page.locator('#panel-shop button:has-text("구매"):enabled').count(),2);
  assert.match(await page.locator('#panel-shop').innerText(),/🤝 목표 미달/);assert.doesNotMatch(await page.locator('#panel-shop').innerText(),/보스 무찌르기/);await shot('shop');
  // 용사를 켠 반: 보스는 용사로
  await page.evaluate(()=>{window.__hero=0;openHero=()=>{__hero++;};__featSnap({exists:()=>true,data:()=>({value:{heroBeta:true}})});});
  assert.equal(await shown('more-tab-hero'),true);await page.evaluate(()=>showTab('shop'));assert.match(await page.locator('#panel-shop').innerText(),/보스 무찌르기/);
  await page.getByRole('button',{name:'⚔️ 보스 잡으러 가기'}).click();assert.equal(await page.evaluate(()=>__hero),1);
  await page.evaluate(()=>showTab('home'));assert.match(await page.locator('#panel-home').innerText(),/우리 반 보스에게 도전하기/);await noAdv('용사 켠 반');await shot('home-hero');
  // 지문을 안 쓰는 반: 지문 탭이 없고 아이템은 레벨로 잠기지 않는다
  await page.evaluate(()=>{_applyTodoSchedule({weekly:{literacy:[]}});_applyLiteracy({});__featSnap({exists:()=>true,data:()=>({value:{}})});});
  assert.equal(await shown('bottom-tab-adventure'),false);assert.equal(await shown('tab-adventure'),false);
  await page.evaluate(()=>{showTab('myroom');avShowRoomTab('store');avShowCat('pet');});assert.equal(await page.locator('.av-lock-note').count(),0);await shot('no-lit');
  assert.deepEqual(errors,[]);
  console.log('no-adventure smoke ok');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
