// 선생님 「우리 반 보스」 화면과 학생 메뉴 켜짐·꺼짐: 지금 상태가 맨 위 한 장에 보이고, 같은 내용이 두 번 나오지 않는다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/boss-screen';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:950},reducedMotion:'reduce'}),errs=[];
 try{
 page.on('pageerror',e=>errs.push(e.message));page.setDefaultTimeout(8000);
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskUI&&document.querySelectorAll('.attention-row').length>=2,null,{timeout:40000});
 const ev=(fn,a)=>f.evaluate(fn,a),ok=n=>console.log('PASS',n),shot=(n,o)=>page.screenshot({path:`${OUT}/${n}.png`,...o}),txt=s=>f.locator(s).first().innerText(),flags=()=>ev(()=>load('pesk-features',{}));
 await ev(()=>{window._fsRunTxn=null;});   // 미리보기는 서버 저장을 일부러 막는다. 보상 정산은 class-quest 시험이 본다
 const day=n=>ev(n=>new Date(Date.now()+n*864e5).toLocaleDateString('sv-SE'),n),boss=()=>ev(()=>{goPage('adventure');showFileTab('adv','boss');});
 // 선생님 반에서 있었던 일 그대로: 보스는 냈는데 메뉴가 꺼져 있고 체력이 너무 크다
 const d5=await day(5);await ev(d=>{saveLocal('pesk-features',{heroBeta:true,adventure:false,boss:false,heroUnits:['5-1-1']});saveLocal('pesk-class-boss',{enabled:true,roundId:'r1',name:'얼음 수호자',character:'crystal',maxHp:100000,deadline:d,tiered:true,tierMid:3,tierTop:5,rewardTitle:'얼음을 넘은 반',rewardXp:50});goPage('home');renderHome();},d5);
 await f.locator('.attention-row',{hasText:'보스가 아이들에게 안 보여요'}).click();assert.match(await txt('.bs-now'),/보스를 냈지만 아이들에게 안 보여요[\s\S]*꺼짐/);await shot('1-off');ok('홈에서 알려 주고 보스 화면으로 이어진다');
 await f.locator('.bs-show .pk-sw').click();assert.match(await txt('.bs-now'),/지금 잡을 수 있어요[\s\S]*켜짐/);assert.deepEqual(await flags(),{heroBeta:true,adventure:false,heroUnits:['5-1-1']});await shot('2-on');ok('스위치로 바로 켠다. 다른 설정은 그대로');
 const seen=await txt('#boss-panel');for(const w of ['얼음 수호자','남은 체력','함께한 아이'])assert.equal(seen.split(w).length-1,1,w+' 는 한 번만');assert.doesNotMatch(seen,/모험|공격권|소급|무임승차/);assert.equal(await f.locator('.bs-box[open]').count(),0);
 // 체력을 알맞게
 await f.locator('.bs-warn button').click();await f.locator('#modal-app-form').getByRole('button',{name:'바꾸기'}).first().click();await f.waitForFunction(()=>bossCfgT().maxHp<30000);assert.equal(await f.locator('.bs-warn').count(),0);assert.equal(await ev(()=>bossCfgT().roundId),'r1');ok('못 잡는 체력을 알려 주고 바꿔 준다');
 // 참여한 아이는 표 하나로
 await ev(()=>{const t=bossTodayT();qzProgress={1:{boss:{roundId:'r1',dmg:120,days:[t]}},2:{boss:{roundId:'r1',dmg:80,days:[t]}}};renderBoss();});await f.locator('[data-k=kids] summary').click();const kids=await txt('[data-k=kids]');assert.match(kids,/2 \/ 24명[\s\S]*김하늘[\s\S]*1일[\s\S]*120[\s\S]*칭호[\s\S]*아직 안 한 아이 22명/);assert.equal((await txt('#boss-panel')).split('김하늘').length-1,1);await shot('3-kids');ok('참여한 아이');
 // 바꾸기: 접힌 보상 값은 지워지지 않는다
 await f.locator('[data-k=edit] summary').click();await f.fill('#boss-name','얼음 대장');await shot('4-edit',{fullPage:true});await f.locator('[data-k=edit]').getByRole('button',{name:'저장',exact:true}).click();await f.waitForFunction(()=>bossCfgT().name==='얼음 대장');let c=await ev(()=>bossCfgT());assert.deepEqual([c.roundId,c.rewardTitle,c.rewardXp,c.tiered,c.tierMid],['r1','얼음을 넘은 반',50,true,3]);ok('바꾸기');
 await f.locator('[data-k=gift] summary').click();await shot('5-gift',{fullPage:true});await f.fill('#boss-reward-xp','70');await f.getByRole('button',{name:'보상 저장'}).click();await f.waitForFunction(()=>bossCfgT().rewardXp===70);ok('보상');
 // 기간이 끝난 보스: 새로 내거나 마감만 늘린다
 const past=await day(-1);await ev(d=>{saveLocal('pesk-class-boss',{...bossCfgT(),deadline:d});renderBoss(true);},past);assert.match(await txt('.bs-now'),/기간 안에 못 잡았어요/);await shot('6-failed');await f.getByRole('button',{name:'🗿 새 보스 내기'}).click();assert.equal(await ev(()=>bossCfgT().roundId),'r1','지난 날짜로는 못 낸다');
 await f.fill('#boss-deadline',d5);await f.getByRole('button',{name:'이 보스의 마감만 늘리기'}).click();await f.waitForFunction(d=>bossCfgT().deadline===d,d5);assert.equal(await ev(()=>bossCfgT().roundId),'r1');
 await ev(d=>{saveLocal('pesk-class-boss',{...bossCfgT(),deadline:d});renderBoss(true);},past);await f.fill('#boss-deadline','');await f.getByRole('button',{name:'🗿 새 보스 내기'}).click();await f.waitForFunction(()=>bossCfgT().roundId!=='r1');assert.match(await txt('.bs-now'),/함께한 아이\s*0명/);ok('기간이 끝났을 때');
 await f.locator('[data-k=edit] summary').click();await f.getByRole('button',{name:'보스 내리기'}).click();await f.waitForFunction(()=>!bossCfgT().enabled);assert.match(await txt('.bs-now'),/지금은 낸 보스가 없어요/);assert.equal(await f.locator('[data-k=edit][open]').count(),1);await shot('7-none');ok('보스가 없을 때');
 // 다른 화면에도 켜짐·꺼짐이 보인다
 await ev(()=>goPage('literacy'));assert.match(await txt('#page-literacy [data-pesk-strip]'),/꺼짐[\s\S]*안 보여요/);await shot('8-literacy');await f.locator('#page-literacy .pk-sw').click();assert.match(await txt('#page-literacy [data-pesk-strip]'),/켜짐/);assert.deepEqual(await flags(),{heroBeta:true,heroUnits:['5-1-1']});
 // 설정: 꺼진 메뉴를 위에 모아 알려 주고, 누른 것만 바뀐다
 await ev(()=>goPage('workspace'));assert.match(await txt('#pesk-features-panel .pk-sum'),/모든 메뉴가 켜져/);await f.locator('[data-feat=counsel]').uncheck();assert.match(await txt('#pesk-features-panel .pk-sum'),/꺼진 메뉴 1개: 💬 상담/);await ev(()=>saveLocal('pesk-features',{...load('pesk-features',{}),boss:false}));await f.locator('[data-feat=counsel]').check();assert.equal((await flags()).boss,false,'다른 곳에서 바꾼 값은 덮어쓰지 않는다');
 assert.match(await txt('#pesk-features-panel .pk-sum'),/🗿 보스/);await f.locator('#pesk-features-panel').scrollIntoViewIfNeeded();await shot('9-settings',{fullPage:true});ok('설정');
 await ev(d=>saveLocal('pesk-class-boss',{...bossCfgT(),enabled:true,roundId:'r2',maxHp:100000,deadline:d}),d5);
 for(const [w,h,k] of [[768,1024,'tablet'],[390,844,'phone']]){await page.setViewportSize({width:w,height:h});await boss();await ev(()=>{renderBoss(true);document.querySelectorAll('.bs-box').forEach(d=>d.open=true);});await page.waitForTimeout(250);await shot('10-'+k);
  for(const p of ['boss','workspace','literacy']){if(p!=='boss')await ev(p=>goPage(p),p);assert.deepEqual(await ev(()=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll('#boss-panel *,#pesk-features-panel *,[data-pesk-strip] *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1&&!e.closest('.bs-tw');}).map(e=>e.className||e.tagName).slice(0,4);}),[],k+p);}
  if(k==='phone')await shot('11-phone-literacy');}ok('작은 화면');
 assert.deepEqual(errs,[]);console.log('통과');
 }catch(e){console.error(e);console.error(errs);await page.screenshot({path:OUT+'/fail.png'});process.exitCode=1;}finally{await b.close();}
})();
