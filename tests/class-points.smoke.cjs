// 포인트 번호판과 생활 체크리스트 한 번에 완료. 미리보기 화면에 메모리 저장소를 끼워 확인한다.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const BASE=process.env.TESK_BASE||'http://127.0.0.1:8765',out=path.join(__dirname,'..','output','class-points');
const HOSTS=[new URL(BASE).hostname,'fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net'];
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[];
 try{
  const ctx=await browser.newContext({viewport:{width:1366,height:768}});
  await ctx.route('**/*',r=>HOSTS.includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(BASE+'/_teacher_ui_preview.html');
  const f=await page.locator('iframe').elementHandle().then(e=>e.contentFrame());
  await f.waitForFunction(()=>window.TeskUI&&document.querySelectorAll('.attention-row').length>0);
  await f.evaluate(()=>{
   const mem={'tesk-students':JSON.parse(JSON.stringify(students))};window._logs=[];window._retry=true;window._fail=false;
   const copy=v=>JSON.parse(JSON.stringify(v));
   window._fsRunTxn=async(_,fn)=>{if(window._fail)throw new Error('offline');
    const run=async()=>{const w={};await fn({get:async r=>({exists:()=>r.id in mem,data:()=>({value:copy(mem[r.id])})}),set:(r,v)=>{w[r.id]=copy(v.value);}});return w;};
    if(window._retry)await run();            // 저장이 겹쳐 처음부터 다시 도는 경우
    Object.assign(mem,await run());};
   window.pushTeacherEconLogs=async l=>{window._logs.push(...l);};
   goPage('points');
  });
  const pts=n=>f.evaluate(n=>Number(students.find(s=>s.num===n).points),n),tile=n=>f.locator(`.pb-tile[data-num="${n}"]`),toast=()=>f.locator('#toast-msg').innerText();
  assert.equal(await f.locator('.pb-tile').count(),24);
  // 한 화면에 번호판과 지급 버튼이 함께 보인다
  const size=await f.evaluate(()=>({board:document.querySelector('.point-board').getBoundingClientRect().height,page:document.documentElement.scrollHeight}));
  assert.ok(size.board<620,'번호판 높이 '+size.board);console.log('SIZE',size);
  // 고르지 않으면 줄 수 없고, 함수가 직접 불려도 전체 지급이 되지 않는다
  assert.equal(await f.locator('.pb-presets button').first().isDisabled(),true);
  const b1=await pts(1),b2=await pts(2),b3=await pts(3);
  await f.evaluate(()=>applyQuickPointPreset(quickPointPresets[0].id));assert.equal(await pts(1),b1);
  await tile(1).click();await tile(3).click();
  assert.equal(await tile(1).getAttribute('aria-pressed'),'true');assert.match(await f.locator('#point-picked').innerText(),/^2명/);
  await page.screenshot({path:path.join(out,'picked.png')});
  await f.locator('.pb-presets button').first().click();await f.waitForSelector('#point-undo button');
  assert.deepEqual([await pts(1),await pts(2),await pts(3)],[b1+10,b2,b3+10]);
  assert.equal(await f.evaluate(()=>_logs.length),2,'다시 시도해도 기록은 한 번만');
  assert.match(await f.locator('#point-picked').innerText(),/골라 주세요/);
  await f.locator('#point-undo button').click();await f.waitForFunction(()=>!document.querySelector('#point-undo button'));
  assert.deepEqual([await pts(1),await pts(3)],[b1,b3]);assert.match(await f.evaluate(()=>_logs.at(-1).detail),/^지급 취소/);
  // 직접 주기: 내용이 없으면 멈추고, 저장에 실패하면 고른 학생과 입력이 남는다
  await tile(2).click();await f.locator('#point-direct-amount').fill('-5');await f.locator('.pb-direct button').click();assert.equal(await pts(2),b2);
  await f.locator('#point-direct-reason').fill('물건 파손');
  await f.evaluate(()=>{window._fail=true;});await f.locator('.pb-direct button').click();await page.waitForTimeout(200);
  assert.equal(await pts(2),b2);assert.equal(await f.locator('#point-direct-reason').inputValue(),'물건 파손');assert.equal(await tile(2).getAttribute('aria-pressed'),'true');
  await f.evaluate(()=>{window._fail=false;});await f.locator('.pb-direct button').click();await f.waitForSelector('#point-undo button');assert.equal(await pts(2),b2-5);
  assert.equal(await f.locator('#point-direct-reason').inputValue(),'');
  // 학생 찾기
  await f.locator('#econ-name-find').fill('이서준');await page.waitForTimeout(150);assert.equal(await f.locator('.pb-tile:visible').count(),1);await f.locator('#econ-name-find').fill('');
  // 체크리스트: 모두 완료 → 한 명 풀기 → 완료한 학생을 고른 채로 포인트 화면
  await f.evaluate(()=>{goPage('checklist');});
  await f.locator('.ck-cell').first().click();assert.equal(await f.locator('.ck-cell').first().getAttribute('aria-pressed'),'true');
  const first=await f.evaluate(()=>checklistDay(_todayISO()).morning[1].checkedAt);
  await f.locator('.ck-head button').first().click();
  await f.getByRole('button',{name:'모두 완료',exact:true}).last().click();
  await f.waitForFunction(()=>document.querySelectorAll('.ck-cell[aria-pressed=true]').length===24);
  assert.equal(await f.evaluate(()=>checklistDay(_todayISO()).morning[1].checkedAt),first,'먼저 한 체크는 그대로');
  await f.locator('.ck-cell').nth(4).click();
  await page.screenshot({path:path.join(out,'checklist.png')});
  await f.locator('.ck-head button').nth(1).click();
  assert.match(await f.locator('#point-picked').innerText(),/^23명/);assert.equal(await tile(5).getAttribute('aria-pressed'),'false');
  assert.equal(await f.locator('#point-direct-reason').inputValue(),'아침활동');
  for(const w of [820,390]){await page.setViewportSize({width:w,height:844});await page.waitForTimeout(200);assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),w+' 가로 넘침');}
  await f.locator('.point-board').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'mobile.png')});
  assert.deepEqual(errors,[]);console.log('PASS class points');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
