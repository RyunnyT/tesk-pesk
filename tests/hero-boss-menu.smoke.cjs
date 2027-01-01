// 용사의 「🗿 우리 반 보스」: 어디서나 보이는 단추 · ☰ 메뉴 · Pesk 홈 카드로 바로 열기 · 한 판을 끝내면 반 체력이 준다. 옆 폴더 hero-hunt 의 dist 와 정적 서버(8765)가 있어야 한다.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const DIST=path.join(__dirname,'..','..','hero-hunt','dist','hero-game.html'),out=path.join(__dirname,'..','output','hero-boss-menu');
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
  const game=async()=>{await p.waitForSelector('#hero-overlay iframe[src*="hero.html"]',{state:'attached'});
   const g=await p.locator('#hero-overlay iframe').elementHandle().then(e=>e.contentFrame());
   await g.waitForFunction(()=>typeof cbPanel==='function'&&typeof HD!=='undefined'&&HD.ready,null,{timeout:40000});return g;};
  // 이야기 대화가 모두 끝날 때까지 넘긴다
  const quiet=()=>g.evaluate(async()=>{let q=0;for(let i=0;i<400&&q<14;i++){if(dl){q=0;nextDlg();}else q++;await new Promise(r=>setTimeout(r,dl?15:100));}const d=document.getElementById('dlg');d.hidden=true;busy=false;hud();});
  const boss=v=>p.evaluate(v=>_applyBossCfg(v),v),cfg={enabled:true,roundId:'b1',name:'얼음 수호자',character:'crystal',maxHp:1000,entryNeed:0,note:'금요일까지 함께!'};
  const cfg1=Object.assign({},cfg,{deadline:await p.evaluate(()=>{const d=new Date(Date.now()+3*864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})});
  docs[root+'pesk-class-boss']={value:cfg1};
  /* 보스가 없을 때: 단추는 보이고 안내가 나온다 */
  await p.evaluate(()=>openHero());let g=await game();
  await g.evaluate(()=>{document.querySelectorAll('.titlebox').forEach(e=>e.remove());Object.assign(save,{job:'warrior',trained:1,name:'하늘',lv:8,mp:20});dl=null;document.getElementById('dlg').hidden=true;busy=false;loadMap('t1',MAPS.t1.spawn[0],MAPS.t1.spawn[1],true);for(let i=0;dl&&i<60;i++)nextDlg();busy=false;store();hud();});
  await g.evaluate(()=>cbInfo(true));const btn=g.locator('#cbb');
  await quiet();
  await btn.click();await g.getByText('아직 보스가 없어요. 선생님이 곧 보내요.').waitFor();await p.screenshot({path:out+'/none.png'});
  await g.evaluate(()=>{hClose();store();});
  /* 아직 직업을 안 고른 아이: 단추가 보이고, 무엇을 먼저 해야 하는지 알려 준다 */
  await boss(cfg1);await g.evaluate(()=>{save.job=null;return cbInfo(true);});assert.equal(await btn.isVisible(),true);await btn.click();await g.getByText('먼저 직업을 골라야 싸울 수 있어요.').waitFor();await p.screenshot({path:out+'/nojob.png'});await g.evaluate(()=>{hClose();save.job='warrior';});
  /* 선생님이 보스 메뉴를 끄면 단추도 없다 */
  await p.evaluate(()=>_applyFeatures({heroBeta:true,boss:false}));await g.evaluate(()=>cbInfo(true));assert.equal(await btn.isVisible(),false);
  await p.evaluate(()=>_applyFeatures({heroBeta:true}));
  /* 보스를 내면: 마을·길·마이룸 어디서나 + ☰ 메뉴 */
  await boss(cfg1);await g.evaluate(()=>cbInfo(true));
  const go=async(id)=>{await g.evaluate(id=>{const s=MAPS[id].spawn||[6,11];busy=false;loadMap(id,s[0],s[1],true);for(let i=0;dl&&i<60;i++)nextDlg();document.getElementById('dlg').hidden=true;dl=null;busy=false;hud();},id);await quiet();};
  for(const id of ['t1','r1','home']){await go(id);assert.equal(await btn.isVisible(),true,id+' 에서 단추가 보임');await p.screenshot({path:out+'/btn-'+id+'.png'});}
  await go('r1');await btn.click();await g.getByRole('button',{name:'📋 의뢰 하러 가기'}).waitFor();await p.screenshot({path:out+'/locked.png'});
  await g.getByRole('button',{name:'📋 의뢰 하러 가기'}).click();await g.getByText('오늘의 의뢰',{exact:false}).first().waitFor();await g.evaluate(()=>hClose());
  await g.evaluate(()=>{const b=document.getElementById('menub')||[...document.querySelectorAll('button')].find(b=>/^☰/.test(b.textContent.trim()));b.click();});
  await g.locator('[data-m58="boss"]').waitFor();await p.screenshot({path:out+'/menu.png'});await g.locator('[data-m58="boss"]').click();await g.locator('.cbinfo').waitFor();
  assert.match(await g.locator('.cbinfo').innerText(),/3일/);
  await g.evaluate(()=>{hClose();store();});await p.evaluate(()=>closeHero());await p.waitForFunction(()=>!document.getElementById('hero-overlay'));
  /* Pesk 홈 카드 → 이어하기를 누르지 않아도 보스 화면이 바로 */
  await p.evaluate(()=>{showTab('home');renderDashboard();document.getElementById('morning-overlay')?.remove();});await p.waitForTimeout(400);await p.screenshot({path:out+'/pesk-home.png'});
  await p.getByText('우리 반 보스에게 도전하기').first().click();g=await game();
  await g.locator('.cbinfo').waitFor({timeout:20000});assert.equal(await g.locator('.titlebox').count(),0);
  await g.evaluate(()=>{hClose();const q=dqToday().list[0];q.n=q.goal;store();hud();});
  await g.locator('#cbb').click();await g.getByRole('button',{name:'⚔️ 도전하기'}).waitFor();await p.waitForTimeout(300);await p.screenshot({path:out+'/ready.png'});await g.getByRole('button',{name:'⚔️ 도전하기'}).click();
  const fight=stop=>g.evaluate(async stop=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),q=s=>document.querySelector('#dqp '+s);
   for(let i=0;i<4000;i++){const S=save.cb;if(S&&S.n>=stop&&!q('[data-a=next]'))break;
    if(document.getElementById('readq')){const n=document.querySelector('#readq .srnav button, #readq .srq button');if(n&&!n.disabled)n.click();await w(30);continue;}
    const nx=q('[data-a=next]');if(nx){if(!nx.disabled)nx.click();await w(20);continue;}
    if(q('[data-c]')&&S.cur){q('[data-c="'+S.cur.ch.indexOf(S.cur.a)+'"]').click();await w(20);continue;}
    if(q('[data-g]')){q('[data-g="1"]').click();await w(10);continue;}
    const k=[...document.querySelectorAll('#dqp [data-k]:not(:disabled)')];if(k.length){k[0].click();await w(150);continue;}await w(30);}
   return {n:save.cb.n,ok:save.cb.ok,dmg:save.cb.dmg};},stop);
  /* 도중에 나갔다 와도 이어서 */
  await fight(2);await g.evaluate(()=>{hClose();hud();});await g.locator('#cbb').click();await g.getByRole('button',{name:'⚔️ 이어서 싸우기'}).click();
  const r=await fight(6);assert.equal(r.n,6);assert.equal(r.ok,6);await g.getByText('오늘 우리 반',{exact:false}).first().waitFor({timeout:15000});await p.screenshot({path:out+'/end.png'});
  const bossDmg=Object.entries(docs).filter(([k])=>/quiz/.test(k)).map(([,v])=>JSON.stringify(v)).filter(s=>s.includes('"dmg":'+r.dmg));assert.ok(bossDmg.length,'서버의 반 기록에 피해가 더해짐');
  assert.equal(await p.evaluate(()=>bossNow().hp),1000-r.dmg);
  await g.evaluate(()=>hClose());assert.match(await g.locator('#cbb').innerText(),/✔/);await g.locator('#cbb').click();await g.getByText('오늘 도전을 마쳤어요!').waitFor();
  assert.match(await g.locator('.cbinfo').innerText(),new RegExp('1명[\\s\\S]*'+r.dmg));await p.screenshot({path:out+'/used.png'});
  assert.deepEqual(errors,[]);
  console.log('PASS: 보스 단추(마을·길·마이룸·메뉴), 홈 카드 바로 열기, 이어서 싸우기, 반 체력 감소 '+r.dmg);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
