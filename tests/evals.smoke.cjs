// 과정평가 화면 시험: 평가계획서(HWPX) → 체크 → 통지표 문장. 예시 학급이라 실제 학급에는 아무것도 쓰지 않는다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),JSZip=require('jszip');
const PORT=process.env.PORT||8799,OUT='output/evals';fs.mkdirSync(OUT,{recursive:true});
async function plan(){
 const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
 const p=s=>`<hp:p><hp:run><hp:t>${esc(s)}</hp:t></hp:run></hp:p>`;
 const c=(r,col,t,rs=1,cs=1)=>`<hp:tc><hp:subList>${t.split('\n').map(p).join('')}</hp:subList><hp:cellAddr colAddr="${col}" rowAddr="${r}"/><hp:cellSpan colSpan="${cs}" rowSpan="${rs}"/></hp:tc>`;
 const rows=[c(0,0,'교과',2)+c(0,1,'단원',2)+c(0,2,'성취기준',2)+c(0,3,'평가 요소',2)+c(0,4,'평가 기준',1,3)+c(0,7,'평가 시기',2),c(1,4,'상')+c(1,5,'중')+c(1,6,'하'),
  c(2,0,'수학',2)+c(2,1,'5. 분수의 덧셈과 뺄셈',2)+c(2,2,'[6수01-05] 분모가 다른 분수의 덧셈과 뺄셈을 할 수 있다.',2)+c(2,3,'분모가 다른 분수의 덧셈하기')+c(2,4,'분모가 다른 분수의 덧셈을\n정확하게 계산할 수 있다.')+c(2,5,'분모가 다른 분수의 덧셈을 대체로 계산할 수 있다.')+c(2,6,'도움을 받아 분모를 같게 만들 수 있다.')+c(2,7,'9월'),
  c(3,3,'계산 과정을 설명하기')+c(3,4,'계산 과정을 알맞은 말로 설명한다.')+c(3,5,'계산 과정을 간단히 설명한다.')+c(3,6,'계산 과정을 설명하는 데 도움이 필요하다.')+c(3,7,'10월'),
  c(4,0,'국어')+c(4,1,'2. 작품을 감상해요')+c(4,2,'[6국05-01] 작품을 읽고 느낌을 나눈다.')+c(4,3,'시를 읽고 느낌 표현하기')+c(4,4,'느낌을 생생하게 표현한다.')+c(4,5,'느낌을 표현한다.')+c(4,6,'느낌을 짧게 표현한다.')+c(4,7,'9월')];
 const z=new JSZip();z.file('mimetype','application/hwp+zip');z.file('Contents/header.xml','<head/>');
 z.file('Contents/section0.xml',`<hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph">${p('5학년 2학기 평가계획')}<hp:p><hp:run><hp:tbl>${rows.map(r=>'<hp:tr>'+r+'</hp:tr>').join('')}</hp:tbl></hp:run></hp:p></hs:sec>`);
 return z.generateAsync({type:'nodebuffer'});
}
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1180,height:820}}),errs=[];
 page.on('pageerror',e=>errs.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();if(u.startsWith('http://127.0.0.1:'+PORT)||u.startsWith('data:')||u.startsWith('blob:')||u.startsWith('about:'))return r.continue();
  if(/jszip/.test(u))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(require.resolve('jszip/dist/jszip.min.js'))});return r.abort();});
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();
 await f.waitForFunction(()=>window.TeskEvals&&window.TeskUI&&typeof goPage==='function',null,{timeout:30000});
 const shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),toast=t=>f.waitForFunction(x=>document.body.innerText.includes(x),t,{timeout:5000});
 await f.evaluate(()=>goPage('evals'));await f.click('[data-ev-goto=items]');
 // 1) 평가계획서
 await f.setInputFiles('[data-ev-file]',{name:'평가계획.hwpx',mimeType:'application/octet-stream',buffer:await plan()});
 await f.waitForSelector('.ev-imp');assert.equal(await f.locator('.ev-imp').count(),3);
 assert.equal(await f.locator('.ev-imp').nth(1).locator('[data-i=unit]').inputValue(),'5. 분수의 덧셈과 뺄셈');await shot('1-plan');
 await f.click('[data-ev-impok]');await toast('평가 항목 3개를 넣었어요');
 // 옛 HWP: 인자로 준 실제 파일(저장소에 넣지 않음)이나 시험용 파일
 const {hwp,table}=require('./hwp-fixture.cjs'),real=process.argv[2],T=[[0,0,'단원'],[0,1,'성취기준'],[0,2,'평가 요소'],[0,3,'상'],[0,4,'중'],[0,5,'하'],[1,0,'1. 단원'],[1,1,'[6과01-01] 기준'],[1,2,'실험하기'],[1,3,'잘한다.'],[1,4,'한다.'],[1,5,'돕는다.']];
 await f.setInputFiles('[data-ev-file]',real?real:{name:'계획.hwp',mimeType:'application/octet-stream',buffer:hwp(table(T))});
 await f.waitForSelector('.ev-imp');const found=await f.locator('.ev-imp').count();console.log('HWP 에서 찾은 항목:',found);assert.ok(found>=1);await shot(real?'9-real-hwp':'1-hwp');
 if(real){const g=await f.locator('[data-ev-grade]').allInnerTexts();console.log('학년',g.join(' '),'| 과목',(await f.locator('.ev-group h3').allInnerTexts()).join(' / '));await f.locator('.ev-imp summary').first().click();await shot('9-real-open');}
 await f.click('[data-ev-impx]');
 // 2) 문장 버튼
 await f.locator('.ev-group',{hasText:'수학'}).locator('[data-ev-edit]').first().click();
 for(const [x,y] of [['통분을 스스로 함','분모가 다른 분수를 스스로 통분하여 정확하게 계산한다'],['과정을 설명함','계산 과정을 친구에게 차근차근 설명할 수 있다.']]){await f.click('[data-ev-addp]');await f.locator('[data-p][data-k=btn]').last().fill(x);await f.locator('[data-p][data-k=text]').last().fill(y);}
 await f.locator('[data-ev-star]').first().click();await shot('2-edit');await f.click('.ev-foot [type=submit]');await toast('평가 항목을 저장했어요');
 // 3) 체크
 await f.locator('.ev-group',{hasText:'수학'}).locator('[data-ev-check]').first().click();
 const t0=Date.now();
 const fillM={click:async()=>{await f.locator('[data-ev-brush^="l:"]').nth(1).click();await f.click('[data-ev-fill]');}};await f.click('[data-ev-num="1"]');await f.click('[data-ev-num="2"]');
 await f.locator('[data-ev-brush^="p:"]').first().click();await f.click('[data-ev-num="1"]');
 await f.locator('[data-ev-brush^="l:"]').nth(2).click();await f.click('[data-ev-num="3"]');await f.click('[data-ev-brush="l:x"]');await f.click('[data-ev-num="4"]');
 await f.click('[data-ev-num="5"]');await f.click('[data-ev-undo]');assert.match(await f.locator('[data-ev-num="5"]').innerText(),/·/);
 await fillM.click();await toast('20명을 「보통」');
 assert.match(await f.locator('.ev-count').innerText(),/23명 체크 · 결석 1 · 미평가 0/);assert.match(await f.locator('[data-ev-num="4"]').innerText(),/결석/);
 console.log('한 반 체크에 걸린 시간(자동 누르기):',Date.now()-t0,'ms');await shot('3-check');
 assert.equal(await f.locator('[data-ev-fill]').count(),0);await f.click('[data-ev-undo]');assert.match(await f.locator('.ev-count').innerText(),/미평가 20/);await fillM.click();
 await f.click('[data-ev-detail="1"]');assert.match(await f.locator('.ev-prev').innerText(),/스스로 통분하여 정확하게 계산함\./);await shot('4-one');await page.keyboard.press('Escape');assert.equal(await f.locator('.ev-sheet').count(),0);
 // 두 번째 회차: 나아진 학생
 await f.evaluate(()=>{const s=TeskEvals.store(),r=s.list('round')[0];s.put(r.id,{meta:{date:'2026-09-10'}});});
 await f.evaluate(()=>TeskEvals.render());await f.selectOption('[data-ev-round]','new');await f.locator('[data-ev-brush^="l:"]').first().click();await f.click('[data-ev-num="3"]');
 await f.evaluate(()=>{save('tesk-seats',{rows:4,cols:6,grid:[...Array(24)].map((_,i)=>i===5?null:24-i)});});await f.click('[data-ev-layout=seat]');await shot('5-seat');assert.ok(await f.locator('.ev-tiles.seat .ev-tile').count()>=20);
 // 4) 문장
 await f.click('[data-ev-tab=text]');await f.click('[data-ev-make]');await toast('23명 문장을 만들었어요');
 const val=n=>f.locator(`[data-ev-text="${n}"]`).inputValue();
 console.log('1번:',await val(1));console.log('2번:',await val(2));console.log('3번:',await val(3));console.log('6번:',await val(6));
 assert.equal(await val(1),'분모가 다른 분수를 스스로 통분하여 정확하게 계산함.');assert.match(await val(3),/^처음에는 .*어려워하였으나 점차 나아져/);assert.equal(await f.locator('[data-ev-text="4"]').count(),0,'결석만 있는 학생은 문장이 없다');
 await shot('6-text');
 await f.fill('[data-ev-text="2"]','덧셈을 척척 계산함.');await f.locator('[data-ev-text="2"]').blur();await f.click('[data-ev-make]');await toast('고친 1명은 그대로');assert.equal(await val(2),'덧셈을 척척 계산함.');
 const [dl]=await Promise.all([page.waitForEvent('download'),f.click('[data-ev-xlsx]')]);const x=await JSZip.loadAsync(fs.readFileSync(await dl.path()));
 const xml=(await Promise.all(Object.keys(x.files).filter(n=>/sheet1|shared/i.test(n)).map(n=>x.file(n).async('string')))).join('');assert.match(xml,/덧셈을 척척 계산함/);
 // 5) 학생 이름이 바뀐 경우, 지우기, 백업, 이 기기에만 저장 안내
 await f.evaluate(()=>{students.find(s=>s.num===1).name='김하온';TeskEvals.render();});assert.match(await f.locator('.ev-note.warn').innerText(),/김하늘/);assert.equal(await f.locator('[data-ev-text="1"]').count(),0);
 await f.click('[data-ev-same]');assert.equal(await val(1),'분모가 다른 분수를 스스로 통분하여 정확하게 계산함.');
 console.log('저장 안내:',await f.locator('#ev-status').innerText());
 const backup=await f.evaluate(async()=>{const d=await TeskEvals.exportAll();return Object.keys(d);});assert.ok(backup.some(k=>k.startsWith('items-'))&&backup.includes('bank'));
 // 6) 좁은 화면
 for(const [w,hh,n] of [[768,1024,'tablet'],[390,844,'phone']]){await page.setViewportSize({width:w,height:hh});
  for(const tab of ['check','items','text']){await f.click(`[data-ev-tab=${tab}]`);if(tab==='check')await f.click('[data-ev-layout=num]');await page.waitForTimeout(150);
   const over=await f.evaluate(()=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll('#evals-host *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1;}).slice(0,3).map(e=>e.className||e.tagName);});
   assert.deepEqual(over,[],n+' '+tab+' 넘침');
   if(tab==='check'){await f.locator('.ev-tile').last().scrollIntoViewIfNeeded();await page.waitForTimeout(150);
    const at=await f.evaluate(()=>{const b=document.querySelector('.ev-brush'),r=b.getBoundingClientRect(),q=b.querySelector('button').getBoundingClientRect(),e=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);return {top:Math.round(r.top),h:Math.round(r.height),hit:!!e&&b.contains(e)};});console.log(n,'고르는 칸',at);await shot('8-'+n+'-scroll');assert.ok(at.hit,'내려도 고르는 칸을 누를 수 있어야 한다');}await shot(`7-${n}-${tab}`);}}
 assert.deepEqual(errs,[]);await b.close();console.log('통과');
})().catch(e=>{console.error(e);process.exit(1);});
