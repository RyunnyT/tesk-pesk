// 수업 도구 화면 시험: 발표 뽑기, 타이머(가짜 시계), 모둠 나누기, 빠른 기록으로 잇기. 이 컴퓨터에만 기억한다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/tools';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'}),errs=[],out=[];
 try{
 page.setDefaultTimeout(8000);page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());page.on('request',r=>{if(!/^(http:\/\/127|data|blob|about)/.test(r.url()))out.push((r.postData()||'').slice(0,200));});
 await page.clock.install({time:new Date('2027-04-13T10:00:00')});await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);const f=await (await page.waitForSelector('iframe')).contentFrame();await page.clock.runFor(3000);await f.waitForFunction(()=>window.TeskTools&&window.TeskUI&&document.querySelectorAll('.attention-row').length>0,null,{timeout:30000});
 const ev=(fn,a)=>f.evaluate(fn,a),ok=n=>console.log('PASS',n),names=()=>f.locator('#ct-names b').allInnerTexts(),fit=async n=>assert.ok(await ev(()=>{const c=document.querySelector('.ct');return document.documentElement.scrollWidth<=innerWidth+1&&c.scrollWidth<=c.clientWidth+1&&c.querySelector('main').scrollWidth<=c.querySelector('main').clientWidth+1;}),n+' 넘침');
 // 1) 뽑기: 모두 한 번씩. 없는 학생은 빠진다. 닫았다 열어도 이어진다
 await f.click('.top-act >> nth=1');await f.click('.ct-out summary');const gone=await ev(()=>students[0].name);await f.click('[data-ct-out="1"]');const seen=[];for(let i=0;i<12;i++){await f.click('[data-ct-pick]');seen.push(...await names());}
 await page.keyboard.press('Escape');assert.equal(await f.locator('.ct').count(),0);await f.click('.top-act >> nth=1');for(let i=0;i<11;i++){await f.click('[data-ct-pick]');seen.push(...await names());}
 assert.equal(seen.length,23);assert.equal(new Set(seen).size,23,'모두 한 번씩');assert.ok(!seen.includes(gone));assert.match(await f.innerText('.ct-set'),/모두 한 번씩 뽑혔어요/);await f.click('[data-ct-step="count|1"]');await f.click('[data-ct-step="count|1"]');await f.click('[data-ct-pick]');assert.equal(new Set(await names()).size,3);await page.screenshot({path:OUT+'/1-pick.png'});await fit('뽑기');
 // 뽑힌 학생에게 포인트 주기: 빠른 기록에 그 학생들이 골라져 있다
 const got=await names();await f.click('[data-ct-point]');await f.waitForSelector('.qk');assert.deepEqual((await f.locator('.qk-kids [aria-pressed=true]').allInnerTexts()).map(t=>t.replace(/^\d+\s*/,'').trim()).sort(),[...got].sort());assert.equal(await f.getAttribute('[data-qk-tab=point]','aria-pressed'),'true');await page.keyboard.press('Escape');ok('발표 뽑기');
 // 2) 타이머: 닫아도 가고, 다시 열면 이어지고, 끝나면 알린다
 await ev(()=>TeskTools.open('time'));await f.click('[data-ct-min="3"]');assert.equal(await f.innerText('#ct-clock'),'03:00');await f.click('[data-ct-run]');await page.clock.runFor(60500);assert.equal(await f.innerText('#ct-clock'),'02:00');await f.click('[data-ct-more="60"]');assert.equal(await f.innerText('#ct-clock'),'03:00');await f.click('[data-ct-run]');const held=await f.innerText('#ct-clock');assert.match(held,/03:00|02:5\d/);await page.clock.runFor(20000);assert.equal(await f.innerText('#ct-clock'),held,'멈춰 있다');await f.click('[data-ct-run]');
 await page.keyboard.press('Escape');await page.clock.runFor(30000);assert.match(await f.innerText('#ct-pill'),/02:(30|2\d)/);await page.screenshot({path:OUT+'/2-pill.png'});await f.click('#ct-pill');assert.equal(await f.locator('#ct-pill').count(),0);await page.clock.runFor(145000);assert.ok(await f.locator('#ct-clock.soon').count());await page.clock.runFor(8000);assert.equal(await f.innerText('#ct-clock'),'00:00');assert.equal(await f.innerText('[data-ct-run]'),'다시 시작');await page.screenshot({path:OUT+'/3-over.png'});
 await f.click('[data-ct-min="1"]');await f.click('[data-ct-run]');await page.keyboard.press('Escape');await page.clock.runFor(62000);assert.match(await f.innerText('#toast'),/시간이 다 됐어요/);ok('타이머');
 // 3) 모둠: 떨어뜨리기로 정한 짝은 다른 모둠, 화면에 까닭을 적지 않는다. 두 학생 바꾸기
 await ev(()=>{localStorage.setItem('tesk-seats',JSON.stringify({apart:[[2,3],[4,5]]}));TeskTools.open('group');});const G=()=>ev(()=>[...document.querySelectorAll('.ct-groups section')].map(s=>[...s.querySelectorAll('button')].map(b=>Number(b.dataset.ctSwap))));
 const near=await ev(()=>(load('tesk-seats',{}).apart||[]).length);assert.equal(near,2);for(let i=0;i<8;i++){await f.click('[data-ct-group]');const g=await G();assert.equal(g.length,6);assert.equal(g.flat().length,23);for(const [a,c] of [[2,3],[4,5]])assert.ok(!g.some(x=>x.includes(a)&&x.includes(c)));}
 assert.doesNotMatch(await f.innerText('.ct'),/떨어|떼어/);const g=await G(),a=g[0][0],c=g[1][0];await f.click(`[data-ct-swap="${a}"]`);await f.click(`[data-ct-swap="${c}"]`);const s=await G();assert.ok(s[0].includes(c)&&s[1].includes(a));await page.screenshot({path:OUT+'/4-group.png'});await f.click('[data-ct-mode=size]');await f.click('[data-ct-group]');assert.deepEqual((await G()).map(x=>x.length).sort(),[3,4,4,4,4,4]);
 // 날이 바뀌면 없는 학생 표시는 지워진다
 await page.keyboard.press('Escape');await page.clock.fastForward(86400000);await ev(()=>TeskTools.open('group'));assert.doesNotMatch(await f.innerText('.ct-out summary'),/1명/);ok('모둠 나누기');
 for(const [w,h] of [[768,1024],[390,844]]){await page.setViewportSize({width:w,height:h});for(const t of ['pick','time','group']){await ev(t=>TeskTools.open(t),t);await fit(w+' '+t);}await page.screenshot({path:`${OUT}/5-${w}.png`});}
 assert.ok(!out.some(x=>/모둠|done/.test(x)));assert.deepEqual(errs,[]);console.log('통과');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
