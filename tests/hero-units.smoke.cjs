// 용사 사냥터 단원: Tesk 에서 고르기 → pesk-features → Pesk 가 #hu= 로 넘김 → 게임에서 그 단원만 열림. (옆 폴더 hero-hunt 의 dist 가 있어야 한다)
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const BASE=process.env.TESK_BASE||'http://127.0.0.1:8765',out=path.join(__dirname,'..','output','hero-units'),DIST=path.join(__dirname,'..','..','hero-hunt','dist','hero-game.html');
const HOSTS=[new URL(BASE).hostname,'fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net'];
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[];
 try{
  const open=async()=>{const ctx=await browser.newContext({viewport:{width:1180,height:820}});
   await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.pathname==='/hero.html'?r.fulfill({path:DIST,contentType:'text/html; charset=utf-8'}):HOSTS.includes(u.hostname)?r.continue():r.abort();});
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));return p;};
  /* 1. Tesk */
  const t=await open();await t.goto(BASE+'/_teacher_ui_preview.html');
  const f=await t.locator('iframe').elementHandle().then(e=>e.contentFrame());
  await f.waitForFunction(()=>window.TeskUI&&document.querySelectorAll('.attention-row').length>0);
  const feats=()=>f.evaluate(()=>load('pesk-features',{}));
  await f.evaluate(()=>{save('pesk-features',{heroBeta:true,heroPart:3,shop:false});_heroGradeT=5;goPage('adventure');showFileTab('adv','units');});
  await f.waitForSelector('#hero-units-t [data-hero-unit]',{state:'attached'});
  assert.match(await f.locator('#hero-units-now').textContent(),/이야기 진도/);
  await f.locator('[data-hero-unit="5-2-4"]').click();await f.locator('[data-hero-unit="5-2-5"]').click();
  assert.deepEqual(await feats(),{heroBeta:true,heroPart:3,shop:false,heroUnits:['5-2-4','5-2-5']});
  // 다른 메뉴를 바꿔도 단원이 남는다
  await f.evaluate(()=>{renderPeskFeaturesT();const b=document.querySelector('[data-feat="counsel"]');b.checked=false;savePeskFeaturesT(b);});
  const saved=await feats();assert.deepEqual(saved.heroUnits,['5-2-4','5-2-5']);assert.equal(saved.counsel,false);
  await f.evaluate(()=>scrollTo(0,0));await t.screenshot({path:path.join(out,'teacher.png')});
  await t.setViewportSize({width:390,height:844});assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'가로 넘침');
  // 학년이 바뀌면 예전 학년 단원은 고른 것으로 치지 않고, 문제 없는 단원은 고를 수 없다
  await f.evaluate(()=>{_heroGradeT=6;return renderHeroUnitsT();});
  assert.match(await f.locator('#hero-units-now').textContent(),/이야기 진도/);assert.equal(await f.locator('#hero-units-t .off').count(),2);
  await f.evaluate(()=>{_heroGradeT=5;return renderHeroUnitsT();});
  /* 2. Pesk → 게임 */
  const p=await open();await p.goto(BASE+'/pesk.html');await p.waitForFunction(()=>typeof openHero==='function');
  await p.evaluate(v=>{myStudentNum=1;window._db=null;_applyFeatures(v);openHero();},saved);
  await p.waitForSelector('#hero-overlay iframe[src*="hero.html"]',{state:'attached'});
  const src=await p.locator('#hero-overlay iframe').getAttribute('src');assert.ok(src.endsWith('&part=3#hu=2-4,2-5'),src);
  const g=await p.locator('#hero-overlay iframe').elementHandle().then(e=>e.contentFrame());
  await g.waitForFunction(()=>typeof lkRun==='function'&&[...document.querySelectorAll('button')].some(b=>/모험 시작/.test(b.textContent)),null,{timeout:30000});
  const units=()=>g.evaluate(()=>({open:huntOpenUnits().map(u=>u.key),one:huntOpenUnit().key}));
  assert.deepEqual(await units(),{open:['5-2-4','5-2-5'],one:'5-2-5'});
  await g.evaluate(()=>{const n=document.getElementById('tname');if(n)n.value='하늘';[...document.querySelectorAll('button')].find(b=>/모험 시작/.test(b.textContent)).click();});
  await p.waitForTimeout(1200);for(let i=0;i<14;i++){await p.keyboard.press('Space');await p.waitForTimeout(120);}
  await g.evaluate(()=>{busy=false;huntPanel();});
  assert.equal(await g.locator('#huntp .hcard').count(),2);assert.match(await g.locator('#huntp .hlock').innerText(),/선생님이 열어/);
  await p.screenshot({path:path.join(out,'game.png')});
  // 문제가 정말 그 단원에서 나온다
  const qs=await g.evaluate(()=>{HUNT.on=true;const s=new Set();for(let i=0;i<30;i++){const q=studyQ?studyQ(2):null;if(q)s.add(q.src?q.src.t+'-'+q.src.no:q.unit);}HUNT.on=false;return [...s];});
  assert.equal(qs.length,1);assert.ok(['2-4','2-5'].includes(qs[0]),String(qs));
  assert.ok(await g.evaluate(()=>{for(let i=0;i<20;i++)if(!cbMathQ(false))return false;return true;}),'반 보스 문제');
  // 노는 중에 바꾸면 새로 고치지 않고 바로 바뀐다
  await g.evaluate(()=>{window.__alive=1;});
  await p.evaluate(v=>{_applyFeatures(v);heroUnitsPush();},{heroBeta:true,heroPart:3,heroUnits:['5-1-2','4-1-1']});
  await g.waitForFunction(()=>document.querySelectorAll('#huntp .hcard').length===1);
  assert.deepEqual(await units(),{open:['5-1-2'],one:'5-1-2'});assert.equal(await g.evaluate(()=>window.__alive),1);
  // 비우면 이야기 진도로
  await p.evaluate(()=>{_applyFeatures({heroBeta:true,heroPart:3});heroUnitsPush();});
  await g.waitForFunction(()=>huntOpenUnits()[0].key==='5-1-1');
  assert.deepEqual(errors,[]);console.log('PASS hero units');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
