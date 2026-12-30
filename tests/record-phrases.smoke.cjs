// 특성 단추와 활동 단추: 누르면 문장이 들어가고, 다른 아이에게 쓴 문장은 빠지고, 여러 명에게 넣어도 모두 다르다. 지어낸 학급과 진도표만 쓴다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/record-phrases';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errs=[];
 try{
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(8000);
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskClass&&window.TeskPhrases&&window.TeskWork&&typeof goPage==='function',null,{timeout:40000});
 await f.waitForFunction(()=>_peskUnsubs.length>0,null,{timeout:30000});await page.waitForTimeout(300);
 const shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),ev=(fn,a)=>f.evaluate(fn,a),ok=n=>console.log('PASS',n),val=k=>f.inputValue('#rf-'+k),box=k=>f.locator(`[data-ph="${k}"]`),press=(k,n)=>box(k).getByRole('button',{name:n,exact:false}).first().click();
 await ev(()=>{records={};save('tesk-records',records);openStudentRecord(1);settings.aiNotice={version:1,at:'2026-12-29'};});
 const n=await ev(()=>students.length);

 // 1) 특성 → 본 모습 → 문장. 다시 누르면 빠진다
 const C='comprehensive',A='cea_auto_club';
 assert.equal(await box(C).locator('[data-ph-g]').count(),15);await press(C,'배려');assert.equal(await box(C).locator('[data-ph-v]').count(),5);await press(C,'양보함');
 assert.equal(await box(C).locator('.ph-s').count(),5);const t=await box(C).locator('.ph-s').first().innerText();await box(C).locator('.ph-s').first().click();
 assert.equal(await val(C),t);assert.match(await box(C).locator('.ph-s').first().innerText(),/넣었어요/);await box(C).scrollIntoViewIfNeeded();await shot('1-trait');
 await box(C).locator('.ph-s').first().click();assert.equal(await val(C),'');assert.equal(await ev(()=>!!records[1].picks),false);await box(C).locator('.ph-s').first().click();ok('누르면 들어가고 다시 누르면 빠진다');

 // 2) 다른 아이에게는 안 보이고, 고쳐 쓴 뒤에도 안 보인다. 지우면 돌아온다
 const seen=()=>box(C).locator('.ph-s').evaluateAll(l=>l.map(x=>x.dataset.phS));
 await ev(()=>openStudentRecord(2));assert.ok(!(await seen()).includes(t));assert.match(await box(C).innerText(),/다른 아이에게 쓴 문장 1개/);await shot('2-other');
 await ev(x=>{records[1].fields.comprehensive=x.replace('먼저 하고 싶어 하는','빨리 하고 싶은');openStudentRecord(2);},t);assert.ok(!(await seen()).includes(t));
 await ev(()=>{records[1].fields.comprehensive='';openStudentRecord(2);});assert.ok((await seen()).includes(t));await ev(x=>{records[1].fields.comprehensive=x;openStudentRecord(1);},t);ok('다른 아이에게 쓴 문장은 빠진다');

 // 3) 초안의 근거: 문장 없이 모습만 표시해도 읽는다. 학생 기록은 이름을 가려 보낸다
 await press(C,'성실');await press(C,'꼼꼼함');await box(C).locator('[data-ph-mark]').check();
 assert.match(await f.locator('#record-context-preview').innerText(),/고른 모습 2/);
 const p=await ev(async()=>{const o=callTeachAIJson;let q='';callTeachAIJson=async x=>{q=x;return {comprehensive:[{text:'다 쓴 글을 꼼꼼하게 다시 살핌.',refs:['E1','E2']}]};};await TeskInsights.generateRecords(false);callTeachAIJson=o;const d=records[1].aiDraft;delete records[1].aiDraft;return {q,d:d?.values};});
 assert.match(p.q,/\[고른 모습\][\s\S]*성실 · 꼼꼼함/);assert.equal(p.d.comprehensive,'다 쓴 글을 꼼꼼하게 다시 살핌.');ok('누른 특성으로 초안 만들기');

 // 4) 직접 적은 모습과 새 문장: 비슷한 것과 쓸 수 없는 것은 빼고 저장한다
 await ev(()=>openStudentRecord(1));await box(C).locator('[data-ph-view]').click();await f.fill('#app-form-field-v','자리를 바꿔 줌');await f.click('#app-form-submit');await f.waitForFunction(()=>document.querySelector('[data-ph-v="자리를 바꿔 줌"]'));
 assert.match(await box(C).innerText(),/남은 문장이 없어요/);
 await ev(()=>{window._o=callTeachAIJson;window._q='';callTeachAIJson=async x=>{window._q=x;return ['눈이 나쁜 친구를 위해 앞자리를 먼저 내어 주고 뒤로 옮겨 앉음.','창가 자리를 좋아하는 짝과 한 주씩 번갈아 앉자고 말함.','교외 대회에서 금상을 받아 모두에게 알림.','창가 자리를 좋아하는 짝과 한 주씩 번갈아 앉자고 말함.'];};});
 await box(C).locator('[data-ph-new]').click();await f.waitForFunction(()=>document.querySelectorAll('[data-ph="comprehensive"] .ph-s').length===2);
 assert.doesNotMatch(await ev(()=>window._q),new RegExp(await ev(()=>students.map(s=>s.name).join('|'))));assert.equal(await ev(()=>TeskWork.api.rows('phrases').filter(r=>r.k==='s').length),2);ok('직접 적은 모습과 새 문장');

 // 5) 활동 고르기: 진도표 글에서 이름과 날짜를 찾아 켠다
 assert.equal(await box(A).locator('[data-ph-g]').count(),18);assert.equal(await box('cea_career').locator('[data-ph-g]').count(),2);
 await box(A).locator('[data-ph-set]').click();const sh=f.locator('.ph-sheet');await sh.locator('[data-at=plan]').click();await sh.locator('[data-paste]').fill('5월 14일\t자율: 화재 대피 훈련\n9월 10일\t자율: 지진 대피 훈련, 감자 캐기\n국어 4. 이야기');await sh.locator('[data-find]').click();
 assert.equal(await sh.locator('.ph-found li').count(),3);assert.equal(await sh.locator('.ph-found input:checked').count(),2);await sh.locator('.ph-found').scrollIntoViewIfNeeded();await shot('3-plan');await sh.locator('[data-add]').click();
 await sh.locator('[data-at=list]').click();await sh.locator('[data-on="학급 회의"]').check();await sh.evaluate(e=>e.scrollTop=0);await shot('4-acts');await page.keyboard.press('Escape');assert.equal(await sh.count(),0);
 const y=await ev(()=>RecordCheck.schoolYear());assert.deepEqual(await ev(()=>TeskWork.api.rows('acts-'+RecordCheck.schoolYear()).filter(a=>a.on).map(a=>[a.name,a.date||'']).sort()),[['지진 대피',y+'-09-10'],['학급 회의',''],['화재 예방',y+'-05-14']].sort());
 assert.match(await box(A).innerText(),/화재 예방 5\/14[\s\S]*지진 대피 9\/10[\s\S]*학급 회의/);assert.equal(await box(A).locator('[data-ph-g]').count(),3);ok('진도표에서 활동 찾기');

 // 6) 여러 명에게 넣기: 결석한 아이는 빼고, 모두 다른 문장. 모자라면 알린다
 await press(A,'화재 예방');await press(A,'대피하기');await box(A).locator('[data-ph-many]').click();
 assert.match(await sh.innerText(),new RegExp(`문장이 ${n-5}개 모자라요`));assert.match(await sh.locator('[data-do]').innerText(),/^5명/);
 await sh.locator('[data-in="3"]').uncheck();await sh.locator('[data-spread]').click();assert.doesNotMatch(await sh.innerText(),/모자라요/);await shot('5-many');
 await sh.locator('[data-do]').click();const got=await ev(()=>students.map(s=>[Number(s.num),records[s.num]?.fields?.cea_auto_club||'']));
 assert.equal(got.find(x=>x[0]===3)[1],'');const used=got.filter(x=>x[1]).map(x=>x[1]);assert.equal(used.length,n-1);assert.equal(new Set(used).size,n-1);
 assert.equal(await ev(()=>{const o=recordOverview();return o.repeats;}),0);await ev(()=>openStudentRecord(3));await box(A).locator('[data-ph-g]').first().waitFor();assert.match(await box(A).innerText(),/결석한 학생으로/);ok('온 반에 넣어도 문장이 모두 다르다');

 // 7) 없는 활동은 이름만 적으면 문장을 만들어 저장한다
 await ev(()=>{callTeachAIJson=async()=>[{view:'심고 가꾸기',sentences:['감자밭의 흙을 북돋우며 줄기가 쓰러지지 않게 돌봄.','싹이 난 날을 적어 두고 키가 자란 만큼 막대에 표시함.']},{view:'거두기',sentences:['호미로 흙을 살살 걷어 내며 감자가 다치지 않게 캠.']}];});
 await box(A).locator('[data-ph-set]').click();await sh.locator('[data-at=own]').click();await sh.locator('.ph-new [name=n]').fill('감자 심기');await sh.locator('.ph-new button').click();await f.waitForFunction(()=>TeskWork.api.rows('phrases').some(r=>r.g==='a:감자 심기'&&r.k==='s'));await page.keyboard.press('Escape');
 assert.match(await box(A).innerText(),/감자 심기[\s\S]*심고 가꾸기[\s\S]*거두기/);await ev(()=>{callTeachAIJson=window._o;});ok('직접 적은 활동');

 // 8) 작은 화면에서 넘치지 않는다
 await page.setViewportSize({width:390,height:840});await page.waitForTimeout(200);await box(A).scrollIntoViewIfNeeded();assert.ok(await ev(()=>{const e=document.querySelector('[data-ph="cea_auto_club"]');return e.scrollWidth<=e.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1;}));await shot('6-small');
 await press(A,'지진 대피');await press(A,'원리 알기');await box(A).locator('[data-ph-many]').click();await shot('7-small-many');assert.ok(await sh.evaluate(e=>e.scrollWidth<=e.clientWidth+1));ok('작은 화면');
 assert.deepEqual(errs,[]);console.log('통과');
 }catch(e){console.error(e);await page.screenshot({path:OUT+'/fail.png'});process.exitCode=1;}finally{await b.close();}
})();
