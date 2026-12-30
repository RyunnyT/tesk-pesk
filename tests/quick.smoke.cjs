// 빠른 기록 화면 시험: 어느 화면에서든 학생을 고르고 관찰, 포인트, 상담 약속을 남긴다. 저장은 미리보기 안에서만 된다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/quick';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errs=[];
 try{
 page.setDefaultTimeout(8000);page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskQuick&&window.TeskUI&&typeof goPage==='function'&&document.querySelectorAll('.attention-row').length>0,null,{timeout:30000});
 const ev=(fn,a)=>f.evaluate(fn,a),ok=n=>console.log('PASS',n),kid=n=>f.click(`[data-qk-kid="${n}"]`),notes=n=>ev(n=>(records[n]?.notes||[]).map(x=>({text:x.text,date:x.date,tags:x.areaTags})),n),pts=n=>ev(n=>Number(students.find(s=>Number(s.num)===n).points),n),gone=()=>f.waitForSelector('.qk',{state:'detached'});
 // 서버의 학생 목록을 미리보기 안에서 흉내 낸다. _fail 이면 끊긴 것처럼
 await ev(()=>{const d={};window._fsRunTxn=async(_,fn)=>{if(window._fail)throw new Error('offline');const w=[];const v=await fn({get:async()=>({exists:()=>true,data:()=>structuredClone(d.s||{value:students})}),set:(r,v)=>w.push(v)});for(const v of w)if(Array.isArray(v.value)&&v.value[0]?.num!=null)d.s=structuredClone(v);return v;};});
 // 1) 관찰 한 줄: 두 학생에게 한 번에, 쓸 곳은 저절로
 await ev(()=>goPage('economy'));const n3=(await notes(3)).length,n7=(await notes(7)).length;await f.click('.top-act >> nth=0');await f.waitForSelector('.qk');assert.equal(await ev(()=>document.activeElement.dataset.qk),'q');
 await f.click('.qk [type=submit]');assert.equal(await f.locator('.qk').count(),1,'학생을 고르지 않으면 적지 않는다');
 await f.fill('[data-qk=q]','3 7');await f.press('[data-qk=q]','Enter');assert.equal(await f.locator('.qk-kids [aria-pressed=true]').count(),2);await f.fill('.qk textarea','친구들의 의견을 끝까지 듣고 두 의견을 합친 규칙을 제안함');assert.match(await f.innerText('#qk-area'),/행동특성[\s\S]*갈등 관리/);await page.screenshot({path:OUT+'/1-note.png'});
 await f.press('.qk textarea','Control+Enter');await gone();let l=await notes(3);assert.equal(l.length,n3+1);assert.match(l.at(-1).text,/합친 규칙/);assert.ok(l.at(-1).tags.length);assert.equal((await notes(7)).length,n7+1);assert.equal(await ev(()=>document.querySelector('.page.active').id),'page-economy','보던 화면에 그대로 있다');
 // 첫소리와 번호로 찾기
 await page.keyboard.press('Alt+q');await f.waitForSelector('.qk');const who=await ev(()=>{const s=students.find(s=>Number(s.num)===5);return {name:s.name,first:[...s.name].map(c=>'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((c.charCodeAt(0)-0xAC00)/588)]).join('')};});await f.fill('[data-qk=q]',who.first);assert.ok((await f.innerText('.qk-kids')).includes(who.name));
 await f.fill('[data-qk=q]','1');await f.press('[data-qk=q]','Enter');assert.deepEqual(await ev(()=>[...document.querySelectorAll('.qk-kids [aria-pressed=true]')].map(b=>b.dataset.qkKid)),['1'],'1은 1번이다');
 // 적다가 닫아도 글이 남는다
 await f.fill('.qk textarea','적다 만 글');await page.keyboard.press('Escape');await gone();await f.click('.top-act >> nth=0');assert.equal(await f.inputValue('.qk textarea'),'적다 만 글');await f.fill('.qk textarea','');ok('관찰 한 줄');
 // 2) 포인트: 자주 주는 것 고르기, 되돌리기
 await f.click('[data-qk-none]');await f.click('[data-qk-tab=point]');await kid(2);await kid(4);const p=[await pts(2),await pts(4),await pts(5)];await f.click('[data-qk-pre] >> nth=0');const amt=Number(await f.inputValue('[data-qk=amount]'));assert.match(await f.innerText('.qk [type=submit]'),/2명에게 \+/);await ev(()=>{_fail=true;});await f.click('[data-qk-more]');await f.waitForFunction(()=>!document.querySelector('[data-qk-more]').disabled);assert.equal(await f.inputValue('[data-qk=amount]'),String(amt),'주지 못했으면 적은 것이 그대로 남는다');assert.equal(await pts(2),p[0]);await ev(()=>{_fail=false;});
 await f.click('[data-qk-more]');await f.waitForSelector('[data-qk-undo]');
 assert.deepEqual([await pts(2),await pts(4),await pts(5)],[p[0]+amt,p[1]+amt,p[2]]);assert.equal(await f.locator('.qk-kids [aria-pressed=true]').count(),0,'적고 하나 더는 학생을 비운다');await f.click('[data-qk-undo]');await f.waitForSelector('[data-qk-undo]',{state:'detached'});assert.deepEqual([await pts(2),await pts(4)],p.slice(0,2));
 await kid(2);await f.fill('[data-qk=amount]','1.5');await f.fill('[data-qk=reason]','시험');await f.click('.qk [type=submit]');assert.equal(await f.locator('.qk').count(),1);assert.equal(await pts(2),p[0],'소수는 주지 않는다');ok('포인트와 되돌리기');
 // 3) 상담 약속 → 첫 화면
 await f.click('[data-qk-tab=meet]');await f.fill('[data-qk=time]','15:30');await f.fill('[data-qk=memo]','전화로');await f.selectOption('[data-qk=who]','보호자');await page.screenshot({path:OUT+'/2-meet.png'});await f.click('.qk [type=submit]');await gone();await ev(()=>goPage('home'));assert.match(await f.innerText('#home-day'),/15:30[\s\S]*보호자|보호자[\s\S]*15:30/);ok('상담 약속');
 // 4) 학생 기록을 보던 중이면 그 학생이 골라져 있고, 적으면 바로 보인다
 await ev(()=>openStudentRecord(6));await f.waitForSelector('#note-text-inp');await f.fill('#note-text-inp','쓰던 기록');await ev(()=>TeskQuick.open({tab:'note'}));assert.deepEqual(await ev(()=>[...document.querySelectorAll('.qk-kids [aria-pressed=true]')].map(b=>b.dataset.qkKid)),['6']);await f.fill('.qk textarea','화분에 물을 꾸준히 줌');await f.click('.qk [type=submit]');await gone();assert.match(await f.innerText('#cl-timeline'),/화분에 물을/);assert.equal(await f.inputValue('#note-text-inp'),'쓰던 기록','적던 글을 지우지 않는다');ok('학생 기록에서');
 for(const [w,h] of [[768,1024],[390,844]]){await page.setViewportSize({width:w,height:h});await f.click('.top-act >> nth=0');assert.ok(await ev(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.qk').getBoundingClientRect().right<=innerWidth+1),w+' 넘침');await page.screenshot({path:`${OUT}/3-${w}.png`});await page.keyboard.press('Escape');await gone();}
 assert.deepEqual(errs,[]);console.log('통과');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
