// 화면 정리 1단계: 달력이 맨 위, 학생 표 하나, 학급 경제 탭 4개, 넓은 체크 표, 마이룸 메뉴 없음. 저장되지 않는 미리보기로 확인한다.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const BASE=process.env.TESK_BASE||'http://127.0.0.1:8765',out=path.join(__dirname,'..','output','screen-tidy');
const HOSTS=[new URL(BASE).hostname,'fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net'];
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[];
 try{
  const ctx=await browser.newContext({viewport:{width:1280,height:800}});
  await ctx.route('**/*',r=>HOSTS.includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(BASE+'/_teacher_ui_preview.html');
  const f=await page.locator('iframe').elementHandle().then(e=>e.contentFrame());
  await f.waitForFunction(()=>window.TeskUI&&document.querySelectorAll('.attention-row').length>0);
  const shot=n=>page.screenshot({path:path.join(out,n+'.png')}),vis=s=>f.locator(s).isVisible(),box=s=>f.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,h:innerHeight};},s);

  // ── 첫 화면: 내리지 않아도 이번 달 달력이 다 보인다 ──
  let b=await box('#cal-grid');assert.ok(b.bottom<=b.h,'달력이 첫 화면에 다 들어온다 '+JSON.stringify(b));
  assert.ok((await box('.home-top')).top<(await box('.home-work-grid')).top);
  assert.equal(await f.locator('.cal-day').count(),await f.evaluate(()=>new Date(new Date().getFullYear(),new Date().getMonth()+1,0).getDate()));
  assert.equal(await vis('#cal-today'),false);
  // 날짜를 누르면 그날 일정이 보이고, 적고 지울 수 있다
  await f.locator('.cal-day.today').click();await f.locator('#cal-ev-title').fill('현장체험학습');await f.locator('#modal-cal-event .btn-primary').click();
  assert.match(await f.locator('.cal-day.today').getAttribute('aria-label'),/현장체험학습/);assert.match(await f.locator('#cal-month-sum').innerText(),/일정 \d+개/);
  await f.locator('.cal-day.today').click();assert.match(await f.locator('#cal-day-list').innerText(),/현장체험학습/);await shot('1-day');
  const n0=await f.locator('#cal-day-list li').count();await f.locator('#cal-day-list li',{hasText:'현장체험학습'}).locator('.del').click();assert.equal(await f.locator('#cal-day-list li').count(),n0-1);
  await f.evaluate(()=>closeModal('modal-cal-event'));
  await f.locator('[aria-label="다음 달"]').click();assert.equal(await vis('#cal-today'),true);await f.locator('#cal-today').click();assert.equal(await f.locator('.cal-day.today').count(),1);
  assert.equal(await f.locator('.home-recent').evaluate(e=>e.open),false);await shot('1-home');

  // ── 포인트: 첫 화면에서 한 번 누르면 학생을 고를 수 있다 ──
  await f.locator('.home-head .btn-primary').click();b=await box('#point-presets');assert.ok(b.bottom<=b.h,'지급 버튼까지 한 화면 '+JSON.stringify(b));
  assert.match(await f.locator('#econ-line').innerText(),/^우리 반 돈 17,340 .*고르게 나뉘어/);
  assert.equal(await f.locator('.economy-tabs .file-tab').count(),4);assert.equal(await vis('#econ-subs'),false);

  // ── 학급 경제: 작은 탭은 고른 묶음 것만, 예전 이름으로도 열린다 ──
  const subs=()=>f.locator('#econ-subs [role=tab]:visible').allInnerTexts();
  await f.locator('#econ-group-store').click();assert.deepEqual(await subs(),['상점과 승인','경매']);assert.equal(await vis('#econ-panel-shop'),true);
  await f.locator('#econ-group-work').click();assert.deepEqual(await subs(),['직업과 월급','예금','주식','세금']);
  await f.locator('#econ-tab-tax').click();assert.equal(await vis('#econ-panel-tax'),true);
  await f.locator('#econ-group-check').click();assert.deepEqual(await subs(),['거래 기록','학생 자산과 회수','경제 리포트','자세한 숫자']);
  await f.locator('#econ-tab-stats').click();assert.match(await f.locator('#econ-indicators').innerText(),/지니계수/);assert.doesNotMatch(await f.locator('#econ-indicators').innerText(),/주식 평가액/);await shot('2-stats');
  await f.locator('#econ-group-work').click();assert.equal(await vis('#econ-panel-tax'),true,'마지막에 본 화면을 기억한다');
  // 안 쓰는 것 숨기기 → 다시 켜기
  await f.locator('#econ-hide-btn').click();await f.locator('#econ-hide-box label',{hasText:'주식'}).click();await f.locator('#econ-hide-box label',{hasText:'세금'}).click();
  assert.deepEqual(await subs(),['직업과 월급','예금']);assert.match(await f.locator('#econ-hide-btn').innerText(),/숨긴 것 2개/);assert.deepEqual(await f.evaluate(()=>[...settings.econHide].sort()),['stock','tax']);
  await f.evaluate(()=>showEconTab('stock'));assert.equal(await vis('#econ-panel-stock'),true,'숨겨도 다른 화면에서 부르면 열린다');
  await f.locator('#econ-hide-box label',{hasText:'주식'}).click();await f.locator('#econ-hide-box label',{hasText:'세금'}).click();assert.equal((await subs()).length,4);
  assert.deepEqual(await f.evaluate(()=>{delete settings.econHide;save('pesk-features',{stock:false});const a=econHidden();save('pesk-features',{});return a;}),['bank','stock'],'학생 메뉴에서 은행을 끈 반');

  // ── 마이룸: 메뉴는 없고, 가격은 가게 안에 접혀 있다 ──
  assert.equal(await f.locator('[data-page="myroom"]').count(),0);assert.equal(await f.locator('#page-myroom').count(),0);
  await f.evaluate(()=>goPage('economy'));await f.locator('#econ-group-store').click();assert.equal(await vis('#mr-cat-prices'),false);
  await f.locator('#econ-panel-myroom>summary').click();await f.waitForSelector('#mrp-cat-hat');assert.equal(await vis('#mr-petjob'),true);
  await f.evaluate(()=>goPage('home'));await f.locator('.menu-search-trigger').click();await f.getByRole('searchbox').fill('마이룸');await f.getByRole('searchbox').press('Enter');
  assert.equal(await f.locator('.page.active').getAttribute('id'),'page-economy');assert.equal(await vis('#mr-cat-prices'),true);await shot('3-room');

  // ── 학생 관리: 표 하나에 명단과 계정, 비밀번호가 보인다 ──
  await f.evaluate(()=>{accounts[1]={id:'hana01',pw:'star77',pwChanged:true};accounts[2]={id:'dool02',pw:'moon88',mustChangePassword:true};goPage('students');});
  assert.equal(await f.locator('#page-students table').count(),1);assert.equal(await f.locator('#student-table tbody tr').count(),24);
  const row=n=>f.locator('#student-table tbody tr').nth(n);
  assert.match(await row(0).innerText(),/학생이 바꿈/);assert.match(await row(1).innerText(),/처음 비밀번호/);assert.match(await row(2).innerText(),/계정 없음/);
  assert.equal(await f.locator('#acc-pw-1').inputValue(),'star77');await row(0).locator('.stu-eye').click();assert.equal(await f.locator('#acc-pw-1').getAttribute('type'),'text');
  await row(0).locator('details summary').click();assert.deepEqual(await row(0).locator('details button').allInnerTexts(),['비밀번호 초기화','계정 삭제','학생 삭제']);
  // 적는 중에 다시 그려져도 글자가 남는다
  await f.locator('#acc-id-3').fill('sejun');await f.evaluate(()=>renderStudents());assert.equal(await f.locator('#acc-id-3').inputValue(),'sejun');assert.equal(await f.evaluate(()=>document.activeElement.id),'acc-id-3');
  await shot('4-students');
  await f.locator('[data-ftab="seats"]').click();await f.waitForFunction(()=>document.querySelector('#life-seat-host')?.children.length>0);assert.equal(await vis('#student-table'),false);await shot('4-seats');
  await f.evaluate(()=>openSeatChart());assert.equal(await vis('#life-seat-host'),true);

  // ── 체크리스트: 반 전체가 보이고 항목 고치기는 접혀 있다 ──
  await f.evaluate(()=>goPage('checklist'));assert.equal(await f.locator('.ck-cell').count(),24);assert.equal(await f.locator('.ck-tables table').count(),2);
  b=await f.evaluate(()=>document.querySelector('.ck-tables').getBoundingClientRect().height);assert.ok(b<640,'체크 표 높이 '+b);
  assert.equal(await vis('#checklist-new-title'),false);await f.locator('#ck-edit>summary').click();
  await f.locator('#checklist-new-title').fill('우유 정리');await f.locator('#checklist-new-title').press('Enter');assert.equal(await f.locator('.ck-item').count(),2);assert.equal(await f.locator('.ck-cell').count(),48);assert.equal(await vis('#checklist-new-title'),true,'항목을 더해도 접히지 않는다');
  await f.locator('.ck-item').nth(1).locator('button').nth(1).click();assert.equal(await f.locator('.ck-cell').count(),24);await shot('5-check');

  // ── 휴대폰과 태블릿에서 옆으로 넘치지 않는다 ──
  for(const w of [820,390]){await page.setViewportSize({width:w,height:844});for(const go of ["goPage('home')","goPage('points')","showEconGroup('store')","showEconGroup('check')","goPage('students')","goPage('checklist')"]){await f.evaluate(go);await page.waitForTimeout(120);assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),w+' '+go);}}
  await f.evaluate(()=>goPage('home'));await shot('6-phone');
  const ids=await f.locator('[id]').evaluateAll(a=>a.map(n=>n.id).filter((id,i,l)=>l.indexOf(id)!==i));assert.deepEqual(ids,[]);
  assert.deepEqual(errors,[]);console.log('PASS screen tidy');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
