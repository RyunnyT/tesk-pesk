// 메소 → 용사 금화(1,000 → 800)와 모둠 원정이 Pesk·게임·Tesk 사이에서 끝까지 이어지는지. 옆 폴더 hero-hunt 의 dist 와 정적 서버(8765)가 있어야 한다.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const DIST=path.join(__dirname,'..','..','hero-hunt','dist','hero-game.html'),out=path.join(__dirname,'..','output','hero-exchange');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[];
 try{
  const root='classrooms/test/data/',docs={
   [root+'tesk-accounts']:{value:{1:{id:'test',pw:'pass',accountUid:'student1',sessionVersion:1,mustChangePassword:false,studentNum:1,roomId:'test'}}},
   [root+'tesk-students']:{value:[{num:1,name:'하늘',points:1500},{num:2,name:'바다',points:70},{num:3,name:'구름',points:0}]},
   [root+'tesk-settings']:{value:{className:'테스트 학급',currencyName:'메소',currencyIcon:'🪙'}},[root+'pesk-writings']:{value:[]},
   [root+'pesk-features']:{value:{heroBeta:true,heroTeams:[{n:'별모둠',m:[1,2,3]}]}},
   [root+'pesk-avatars']:{value:{1:{equipped:{hat:'h1'},owned:['h1'],spent:30},2:{owned:['x']}}},
  };
  let cut=0; // 저장은 됐는데 답이 끊기는 상황
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1100,height:760}});
  await context.exposeBinding('__fakeDb',async(_,op,key,value)=>{
   if(op==='get')return docs[key]??null;
   if(op==='list')return Object.entries(docs).filter(([k])=>k.startsWith(key+'/')&&!k.slice(key.length+1).includes('/')).map(([k,v])=>({id:k.split('/').at(-1),value:v}));
   if(op==='commit'){for(const [k,v]of value)docs[k]=v;if(cut-->0)throw new Error('unavailable');}
  });
  await context.addInitScript(()=>{
   if(window.top!==window)return;
   const ref=(base,...parts)=>{const path=[base?.path,...(parts.length?parts:[crypto.randomUUID()])].filter(Boolean).join('/');return {path,id:path.split('/').at(-1)};};
   const snap=(r,v)=>({id:r.id,exists:()=>v!==null,data:()=>v});
   window._db={};window._fbReady=true;window._auth={currentUser:{uid:'fake'}};window._signOut=async()=>{};
   window._fsDoc=ref;window._fsCollection=ref;window._fsQuery=r=>r;window._fsWhere=()=>null;
   window._fsGetDoc=async r=>snap(r,await __fakeDb('get',r.path));
   window._fsGetDocs=async r=>({docs:(await __fakeDb('list',r.path)).map(d=>({id:d.id,data:()=>d.value}))});
   window._fsSetDoc=async(r,v)=>__fakeDb('commit',null,[[r.path,v]]);
   window._fsRunTxn=async(_,fn)=>{const w=[];const v=await fn({get:_fsGetDoc,set:(r,v)=>w.push([r.path,v])});await __fakeDb('commit',null,w);return v;};
   window._fsOnSnapshot=(r,cb)=>{if(r.path.endsWith('/pesk-features'))window.__featSnap=cb;return()=>{};};
   Object.entries({'pesk-room-id':'test','pesk-student-num':'1','pesk-student-name':'하늘','pesk-account-uid':'student1','pesk-session-version':'1','pesk-login-id':'test','pesk-class-name':'테스트 학급'}).forEach(([k,v])=>localStorage.setItem(k,v));
   window.confirm=()=>true;window.alert=()=>{};
  });
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();
   if(u.pathname==='/hero.html')return route.fulfill({path:DIST,contentType:'text/html; charset=utf-8'});
   if(u.pathname==='/pesk.html')return route.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(process.cwd(),'pesk.html'),'utf8').replace(/<script type="module">[\s\S]*?<\/script>/g,'')});
   return route.continue();
  });
  const p=await context.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message+' '+String(e.stack).split('\n')[1]));
  await p.goto('http://127.0.0.1:8765/pesk.html');
  await p.waitForFunction(()=>typeof getMyStudent==='function'&&getMyStudent()&&window.__featSnap);
  await p.evaluate(v=>{_applyFeatures(v);},docs[root+'pesk-features'].value);
  await p.waitForFunction(()=>Number(getMyStudent().points)===1500);
  const openGame=async()=>{
   await p.evaluate(()=>openHero());await p.waitForSelector('#hero-overlay iframe[src*="hero.html"]',{state:'attached'});
   const g=await p.locator('#hero-overlay iframe').elementHandle().then(e=>e.contentFrame());
   await g.waitForFunction(()=>typeof gdPanel==='function'&&typeof HD!=='undefined'&&HD.ready,null,{timeout:40000});
   await g.evaluate(()=>{document.querySelectorAll('.titlebox').forEach(e=>e.remove());save.job=save.job||'warrior';save.trained=1;save.name=save.name||'하늘';dl=null;document.getElementById('dlg').hidden=true;busy=false;});
   return g;
  };
  let g=await openGame();await g.waitForFunction(()=>window.parent.heroGoldInfo().name==='메소');
  const g0=await g.evaluate(()=>save.gold);
  /* 1. 1,000 → 800, 저장된 뒤 답이 끊겨도 한 번만 */
  await g.evaluate(()=>gdPanel('',1000));assert.equal(await g.locator('.gdg').innerText(),'800');
  cut=1;await g.locator('#dqp .go').click();await g.locator('#dqp .go').click();
  await g.waitForFunction(()=>/못했어요/.test(document.querySelector('#dqp .cbt').textContent));
  assert.equal(docs[root+'tesk-students'].value[0].points,500,'서버에서는 이미 빠졌다');
  await g.evaluate(()=>{const b=document.querySelector('#dqp');if(!b)gdPanel('',1000);});
  assert.equal(await g.locator('.gdm').innerText(),'1,000','같은 금액 그대로');
  await g.evaluate(()=>{const b=document.querySelector('#dqp .go');b.disabled=false;b.dataset.ask=1;b.click();});
  await g.waitForFunction(v=>save.gold===v+800,g0);
  assert.equal(docs[root+'tesk-students'].value[0].points,500,'두 번 빠지지 않는다');
  await p.screenshot({path:path.join(out,'bought.png')});
  const av=docs[root+'pesk-avatars'].value;assert.equal(av[1].heroGold.g,800);assert.equal(av[1].heroGold.m,1000);assert.deepEqual(av[1].owned,['h1'],'옷장은 그대로');assert.deepEqual(av[2],{owned:['x']},'친구 것은 그대로');
  assert.equal(await p.evaluate(()=>Number(getMyStudent().points)),500);
  // 모자라면 안 바뀐다 · 10 단위만
  assert.deepEqual(await p.evaluate(async()=>[(await heroGoldBuy(9990,'a1')).ok,(await heroGoldBuy(15,'a2')).ok,(await heroGoldBuy(-100,'a3')).ok]),[false,false,false]);
  assert.equal(docs[root+'tesk-students'].value[0].points,500);
  /* 2. 산 금화로 물건 사기, 닫았다 열어도 그대로 */
  await g.evaluate(()=>{hClose();starBuy('guard');store();});assert.deepEqual(await g.evaluate(()=>[save.guardN,save.gold]),[1,g0+550]);
  await p.evaluate(()=>closeHero());await p.waitForTimeout(500);g=await openGame();await p.waitForTimeout(2600);
  assert.deepEqual(await g.evaluate(()=>[save.guardN,save.gold,save.pkGold]),[1,g0+550,800]);
  /* 3. 모둠 원정 */
  await g.evaluate(()=>{for(let i=0;i<7;i++)hdAdd({m:'hunt',sj:'math',ok:true,q:'1+1',a:'2',u:'수학'});});
  await g.evaluate(()=>tmInfo(false));await g.evaluate(()=>tmPanel());await g.waitForFunction(()=>/방금 새로/.test(document.querySelector('#dqp').textContent));
  const sum=docs[root+'pesk-quiz-summary'].value[1];assert.equal(sum.exped.math,7);assert.match(await g.locator('#dqp').innerText(),/별모둠[\s\S]*7\/30/);
  await g.evaluate(()=>tmInfo(true));assert.equal(docs[root+'pesk-quiz-summary'].value[1].exped.math,7,'다시 보내도 그대로');
  await p.screenshot({path:path.join(out,'team.png')});
  /* 4. 선생님이 끄면 */
  await p.evaluate(()=>_applyFeatures({heroBeta:true,heroGold:false}));
  assert.equal(await p.evaluate(async()=>(await heroGoldBuy(10,'z')).ok),false);
  assert.equal(await g.evaluate(()=>{hClose();openPanel('shop');return document.querySelectorAll('[data-gdx]').length;}),0);
  assert.deepEqual(errors,[]);
  /* 5. Tesk: 모둠 나누기 · 이번 주 원정 · 누가 바꿨나 */
  const tc=await browser.newContext({viewport:{width:1180,height:900}});await tc.route('**/*',r=>['127.0.0.1','fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  const t=await tc.newPage();t.setDefaultTimeout(15000);t.on('pageerror',e=>errors.push('T '+e.message+' '+String(e.stack).split('\n')[1]));await t.goto('http://127.0.0.1:8765/_teacher_ui_preview.html');
  const f=await t.locator('iframe').elementHandle().then(e=>e.contentFrame());await f.waitForFunction(()=>window.TeskUI&&window.HeroTeam&&window.HeroGold&&document.querySelectorAll('.attention-row').length>0);
  await f.evaluate(()=>{window.confirm=()=>true;save('pesk-features',{heroBeta:true,heroPart:2});_heroGradeT=5;goPage('adventure');showFileTab('adv','units');});
  await f.locator('#hero-teams-t button',{hasText:'섞어서 나누기'}).click();
  const feat=await f.evaluate(()=>load('pesk-features',{}));const n=await f.evaluate(()=>_heroTeamNumsT().length);
  assert.equal(feat.heroPart,2);assert.equal(feat.heroTeams.flatMap(x=>x.m).length,n);
  await f.evaluate(()=>{_heroTeamProgT={};const w=HeroTeam.weekOf(new Date().toLocaleDateString('sv-SE')),t=load('pesk-features',{}).heroTeams[0];t.m.forEach(x=>{_heroTeamProgT[x]={exped:{w,math:15,eng:4,read:0}};});renderHeroTeamsT();});
  assert.match(await f.locator('#hero-teams-t table').innerText(),/열림/);
  await f.locator('#hero-teams-t').scrollIntoViewIfNeeded();await t.screenshot({path:path.join(out,'teams-teacher.png')});
  // 다른 메뉴를 바꿔도 모둠이 남고, 한 명을 옮길 수 있다
  await f.evaluate(()=>{renderPeskFeaturesT();const b=document.querySelector('[data-feat-hero-gold]');b.checked=false;savePeskFeaturesT(b);});
  let v=await f.evaluate(()=>load('pesk-features',{}));assert.equal(v.heroGold,false);assert.equal(v.heroTeams.length,feat.heroTeams.length);
  const one=feat.heroTeams[0].m[0];await f.evaluate(o=>{document.querySelector('#hero-teams-t details').open=true;const s=document.querySelector('[data-hero-team="'+o+'"]');s.value='0';pickHeroTeamT();},one);
  v=await f.evaluate(()=>load('pesk-features',{}));assert.ok(!v.heroTeams.some(x=>x.m.includes(one)));
  await t.setViewportSize({width:390,height:844});assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'가로 넘침');
  assert.deepEqual(errors,[]);console.log('PASS hero exchange');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
