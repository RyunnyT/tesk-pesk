// 달력에서 학생 기록을 적고, 학생 기록에서 문장으로 바꾼다. 기록은 한 곳에만 있어서 한쪽에서 고치면 양쪽이 바뀐다. 지어낸 학급만 쓴다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/calendar-notes';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errs=[];
 try{
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(8000);
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskNotes&&window.TeskClass&&window.TeskWork&&typeof goPage==='function',null,{timeout:40000});
 await f.waitForFunction(()=>_peskUnsubs.length>0,null,{timeout:30000});await page.waitForTimeout(300);
 const shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),ev=(fn,a)=>f.evaluate(fn,a),ok=n=>console.log('PASS',n),pane=f.locator('#cal-note-pane');
 await ev(()=>{records={};save('tesk-records',records);save('tesk-observations',[]);TeskObservations.reload();calEvents={};['가람','나래','다솔','라온','마루','바다'].forEach((n,i)=>{if(students[i])students[i].name=['김','이','박','최','정','한'][i]+n;});goPage('home');renderCalendar();settings.aiNotice={version:1,at:'2026-12-29'};});
 const day=await ev(()=>_todayISO()),cell=f.locator(`.cal-day.today`);

 // 1) 달력에서 적기: 이름을 적으면 그 아이가 골라지고, 칸과 예문이 나온다
 await cell.click();assert.equal(await f.locator('#cal-event-pane').isVisible(),true);await f.click('[data-cal-tab=note]');assert.equal(await f.locator('#cal-event-pane').isVisible(),false);
 await pane.locator('textarea').fill('가람이가 학급 회의에서 의견이 갈리자 두 의견을 합쳐 보자고 함');
 assert.deepEqual(await pane.locator('[data-nc-kid][aria-pressed=true]').allInnerTexts().then(l=>l.map(t=>t.replace(/\s+/g,''))),['1김가람']);
 assert.deepEqual(await pane.locator('[data-nc-area][aria-pressed=true]').allInnerTexts(),['행동특성','자율·동아리']);
 const hint=await pane.locator('#nc-hint').innerText();assert.match(hint,/갈등 관리 · 해결 방법을 찾음/);assert.match(hint,/“친구가 학급 회의에서/);await shot('1-calendar');
 await pane.locator('[data-nc-kid="2"]').click();await f.click('#cal-note-save');
 assert.deepEqual(await ev(()=>[1,2].map(n=>[records[n].notes.length,records[n].notes[0].areaTags])),[[1,['comprehensive','cea_auto_club']],[1,['comprehensive','cea_auto_club']]]);
 assert.match(await pane.locator('.nc-list').innerText(),/김가람, 이나래/);assert.equal(await pane.locator('.nc-list li').count(),1);await shot('2-saved');
 await f.click('#modal-cal-event .modal-footer .btn-secondary');assert.match(await cell.innerText(),/기록 1/);assert.doesNotMatch(await cell.innerText(),/가람/);assert.match(await f.locator('#cal-month-sum').textContent(),/학생 기록 1개/);await shot('3-month');ok('달력에서 적고, 칸에는 수만 보인다');

 // 2) 학생 기록에서 고치면 달력도 바뀐다. 달력에서 고치면 함께 적은 아이 것도 바뀐다
 await ev(()=>openStudentRecord(1));assert.match(await f.locator('#cl-timeline').innerText(),/두 의견을 합쳐/);
 await ev(()=>editNote(records[1].notes[0].id));await f.fill('#note-text-inp','학급 회의에서 두 의견을 합쳐 보자고 말함');await f.click('#note-add-btn');
 assert.deepEqual(await ev(d=>TeskNotes.entries({date:d}).map(e=>[e.nums,e.text.slice(0,12)]),day),[[[1],'학급 회의에서 두 의견'],[[2],'가람이가 학급 회의에서']].map(x=>x));
 await ev(d=>{const e=TeskNotes.entries({date:d,num:2})[0];TeskNotes.openDay(d,e.key);},day);await pane.locator('textarea').fill('학급 회의에서 친구 의견에 살을 붙임');await pane.locator('[data-nc-kid="3"]').click();await f.click('#cal-note-save');
 assert.deepEqual(await ev(()=>[records[2].notes[0].text,records[3].notes[0].text]),['학급 회의에서 친구 의견에 살을 붙임','학급 회의에서 친구 의견에 살을 붙임']);
 await ev(d=>TeskNotes.openDay(d,TeskNotes.entries({date:d,num:3})[0].key),day);await pane.locator('[data-nc-del]').click();await f.click('#app-form-submit');await f.waitForFunction(()=>!records[2].notes.length&&!records[3].notes.length);assert.equal(await ev(()=>records[1].notes.length),1);ok('한쪽에서 고치면 양쪽이 바뀐다');

 // 3) 다툼은 친구 사이 일로 적히고, 학생부 문장으로는 쓰지 않는다
 await pane.locator('textarea').fill('쉬는 시간에 마루가 바다의 등을 때림');assert.equal(await pane.locator('[data-nc-obs]').getAttribute('aria-pressed'),'true');await pane.locator('[data-nc=action]').fill('따로 이야기함');await shot('4-between');await f.click('#cal-note-save');
 assert.deepEqual(await ev(()=>TeskObservations.all().map(e=>[e.students.map(s=>s.num),e.types,e.action])),[[[5,6],['physical'],'따로 이야기함']]);assert.match(await pane.locator('.nc-list').innerText(),/신체 다툼/);
 await ev(d=>TeskNotes.openDay(d,TeskNotes.entries({date:d,num:5})[0].key),day);await pane.locator('textarea').fill('쉬는 시간에 마루가 바다의 등을 때렸다가 사과함');await f.click('#cal-note-save');assert.equal(await ev(()=>TeskObservations.all().length),1);assert.match(await ev(()=>records[6].notes[0].text),/사과함/);
 // 빠른 기록도 같은 곳에 적힌다
 await f.click('#modal-cal-event .modal-close');await ev(()=>TeskQuick.open({tab:'note',nums:[4]}));await f.fill('.qk textarea','넘어진 친구를 일으켜 보건실에 데려다줌');assert.match(await f.locator('#qk-area').innerText(),/배려 · 친구를 도와줌/);await shot('5-quick');await f.click('.qk [type=submit]');
 assert.equal(await ev(d=>TeskNotes.entries({date:d,num:4})[0].text,day),'넘어진 친구를 일으켜 보건실에 데려다줌');ok('친구 사이 일과 빠른 기록');

 // 4) 한 줄을 문장으로: 적은 그대로, 예문, AI. 누르면 들어가고 다시 누르면 빠진다
 await ev(()=>openStudentRecord(4));await f.click('#cl-timeline [data-ns-open]');const box=f.locator('.ns-box');assert.match(await box.innerText(),/적은 그대로[\s\S]*넘어진 친구를 일으켜 보건실에 데려다줌\.[\s\S]*비슷한 모습의 예문/);await box.scrollIntoViewIfNeeded();await shot('6-sentence');
 await box.locator('[data-ns-put]').first().click();assert.equal(await f.inputValue('#rf-comprehensive'),'넘어진 친구를 일으켜 보건실에 데려다줌.');await box.locator('[data-ns-put]').first().click();assert.equal(await f.inputValue('#rf-comprehensive'),'');await box.locator('[data-ns-put]').first().click();
 const p=await ev(async()=>{const o=callTeachAIJson;let q='';callTeachAIJson=async x=>{q=x;return ['넘어진 친구를 보고 곧바로 다가가 일으켜 주고 보건실까지 함께 걸어감.','다친 친구를 혼자 두지 않고 보건실에 데려다주며 끝까지 곁을 지킴.'];};document.querySelector('[data-ns-ai]').click();await new Promise(r=>setTimeout(r,300));callTeachAIJson=o;return q;});
 assert.match(p,/넘어진 친구를 일으켜/);assert.doesNotMatch(p,/최라온/);assert.match(await box.innerText(),/이 기록으로 만든 문장[\s\S]*곁을 지킴/);
 await ev(()=>openStudentRecord(5));await f.locator('#cl-timeline').waitFor();assert.equal(await f.locator('#cl-timeline [data-ns-open]').count(),0,'다툼 기록에는 문장 단추가 없다');
 // 학생 기록에서 적으면 문장 후보가 바로 열린다
 await f.fill('#note-text-inp','리코더 연습을 매일 함');await f.click('#note-add-btn');assert.match(await f.locator('.ns-box').innerText(),/성실 · 꾸준히 노력함/);ok('한 줄을 문장으로');

 // 5) 활동 표: 세 갈래, 시간은 적은 것만 더한다. 동아리는 이름이 앞에 붙는다
 const A=f.locator('[data-ph=cea_auto_club]'),sh=f.locator('.ph-sheet');await A.locator('[data-ph-set]').click();
 assert.deepEqual(await sh.locator('.at-cols h4').allInnerTexts(),['자율·자치','동아리','진로']);
 await sh.locator('[data-at=own]').click();await sh.locator('[name=c]').selectOption('club');await sh.locator('[name=n]').fill('보드게임반');await sh.locator('[name=h]').fill('8');await sh.locator('.ph-new button').click();
 await sh.locator('[data-at=plan]').click();await sh.locator('[data-paste]').fill('5월 14일\t자율: 화재 대피 훈련 2시간\n9월 10일\t자율: 지진 대피 훈련\n10월 2일\t진로: 직업 체험 3시간');await sh.locator('[data-find]').click();await sh.locator('[data-add]').click();
 assert.deepEqual(await sh.locator('.at-cols h4').allInnerTexts().then(l=>l.map(t=>t.replace(/\s+/g,' '))),['자율·자치 2시간','동아리 8시간','진로 3시간']);assert.doesNotMatch(await sh.innerText(),/모자라|부족/);await sh.evaluate(e=>e.scrollTop=0);await shot('7-acts');await page.keyboard.press('Escape');
 await A.locator('[data-ph-g][aria-pressed=true]',{hasText:'보드게임반'}).waitFor();await A.locator('[data-ph-v]').first().click();const t=await A.locator('.ph-s').first().innerText();await A.locator('.ph-s').first().click();assert.equal(await f.inputValue('#rf-cea_auto_club'),'(보드게임반) '+t);
 await A.locator('.ph-s').nth(1).click();assert.equal((await f.inputValue('#rf-cea_auto_club')).split('(보드게임반)').length,2,'이름은 한 번만');await A.locator('.ph-s').first().click();assert.match(await f.inputValue('#rf-cea_auto_club'),/^\(보드게임반\) /);
 await A.locator('.ph-s').first().click();await ev(()=>openStudentRecord(6));assert.ok(!(await A.locator('.ph-s').allInnerTexts()).includes(t),'다른 아이가 쓴 동아리 문장은 빠진다');ok('활동 표와 동아리 이름');

 // 6) 글자 수는 막지 않는다
 await f.fill('#rf-comprehensive','맡은 일을 끝까지 해냄. '.repeat(60));const c=await f.locator('#rf-counter-comprehensive').innerText();assert.match(c,/권하는 길이 500자 안팎/);assert.doesNotMatch(c,/바이트/);
 await ev(()=>{goPage('report');showFileTab('rep','finish');});assert.doesNotMatch(await f.locator('#cl-finish').innerText(),/분량/);ok('글자 수는 권하는 길이로만');

 // 7) 작은 화면
 await page.setViewportSize({width:390,height:844});await ev(d=>{goPage('home');openCalEventForDate(d,'note');},day);await page.waitForTimeout(200);await shot('8-small');assert.ok(await ev(()=>{const m=document.querySelector('#modal-cal-event .modal');return m.scrollWidth<=m.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1;}));ok('작은 화면');
 assert.deepEqual(errs,[]);console.log('통과');
 }catch(e){console.error(e);console.error(errs);await page.screenshot({path:OUT+'/fail.png'});process.exitCode=1;}finally{await b.close();}
})();
