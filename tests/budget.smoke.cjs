// 예산 장부 화면 시험: 예산 → 살 물건 → 품의 → 장부 → 쓴 돈 → 넘은 예산 알림 → 정산표. 예시 학급이라 실제 자료에는 쓰지 않는다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),JSZip=require('jszip');
const PORT=process.env.PORT||8798,OUT='output/budget';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1180,height:900}}),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():/jszip/i.test(r.request().url())?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(require.resolve('jszip/dist/jszip.min.js'))}):r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskBudget&&window.TeskUI&&typeof goPage==='function',null,{timeout:30000});
 page.setDefaultTimeout(8000);const shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),toast=t=>f.waitForFunction(x=>document.body.innerText.includes(x),t,{timeout:8000}),body=()=>f.locator('#wk-body').innerText(),pm=()=>f.locator('#pm-ledger').innerText();
 // 품의 화면은 예산이 없어도 그대로 쓸 수 있다
 await f.evaluate(()=>{goPage('ai-assist');switchAiTab(2);});assert.match(await pm(),/예산을 만들어 두면/);await f.click('[data-pm-go]');assert.match(await body(),/예산이 아직 없어요/);
 // 1) 예산 만들기
 await f.fill('[data-wk-form=bgPot] [name=name]','학급운영비');await f.fill('[data-wk-form=bgPot] [name=amount]','300000');await f.locator('[data-wk-form=bgPot] [name=amount]').blur();assert.equal(await f.inputValue('[data-wk-form=bgPot] [name=amount]'),'300,000');
 await f.click('[data-wk-form=bgPot] button');assert.match(await body(),/쓸 수 있는 돈\s*300,000원/);
 // 2) 살 물건 → 품의
 for(const t of ['색연필 12색 5개 3,500원','피구공 3개 12,500원']){await f.fill('[data-wk-form=bgWish] input',t);await f.click('[data-wk-form=bgWish] button');}
 assert.match(await f.locator('.bg-sum').innerText(),/2개 · 물건값 55,000원 · 단가를 올리면 품의 77,500원/);await shot('1-list');
 await f.click('[data-bg-topumi]');await f.waitForFunction(()=>document.getElementById('page-work').classList.contains('active')&&!document.getElementById('work-write').hidden);assert.equal(await f.inputValue('#pm-title'),'학급 물품 구입(색연필 12색 외 1종)');
 assert.equal(await f.locator('[data-pm-save]').isDisabled(),true,'예산을 고르기 전');await f.selectOption('#pm-pot',{label:'학급운영비'});assert.equal(await f.inputValue('#pm-budget'),'학급운영비');
 assert.match(await pm(),/쓸 수 있는 돈 300,000원 − 이 품의 77,500원 = 222,500원 남아요/);assert.equal((await f.locator('#pm-total').innerText()).replace(/\s/g,''),'77,500원');
 for(const c of ['name','qty','price'])assert.ok((await f.locator('.pm-it-'+c).first().boundingBox()).width>(c==='name'?150:36),'품의 품목 칸이 보인다: '+c);
 await f.click('[data-pm-save]');await toast('장부에 올렸어요. 222,500원 남았어요');await f.locator('#pm-ledger').scrollIntoViewIfNeeded();await shot('2-pumi');
 // 품목을 고치면 알려 주고, 같은 품의를 고친다
 await f.locator('.pm-it-qty').nth(1).fill('4');assert.match(await pm(),/그 뒤에 고친 것이 있어요/);await f.click('[data-pm-save]');await f.waitForFunction(()=>!/그 뒤에 고친/.test(document.getElementById('pm-ledger').innerText));
 await f.evaluate(()=>TeskAssist.showResult('pm-result','다. 소요예산: 금50,000원'));await f.locator('.pm-it-qty').nth(1).fill('3');await f.click('[data-pm-save]');await toast('품의서와 금액이 달라요');await f.locator('button',{hasText:'품목 합계로 올리기'}).click();await f.waitForFunction(()=>/77,500원\)/.test(document.getElementById('pm-ledger').innerText)&&!/그 뒤에/.test(document.getElementById('pm-ledger').innerText));
 await f.click('[data-pm-go]');assert.equal(await f.locator('.bg-req').count(),1,'고쳐도 품의는 하나');
 // 3) 샀어요: 올리기 전 값이 먼저 들어 있다
 await f.click('[data-bg-buy]');assert.deepEqual(await f.locator('[name^=pay]').evaluateAll(l=>l.map(x=>x.value)),['17,500','37,500']);await f.fill('[name=extra]','3000');assert.match(await f.locator('[data-bg-total]').innerText(),/품의 77,500원 · 쓴 돈 58,000원 .*242,000원/);await shot('3-buy');
 await f.click('[data-wk-form=bgEdit] .btn-primary');await toast('장부를 고쳤어요');assert.match(await body(),/쓴 돈\s*58,000원/);assert.match(await body(),/19,500원 덜 씀/);
 // 4) 직접 적기, 예산 넘음, 첫 화면
 await f.fill('[data-wk-form=bgSpend] [name=title]','학년말 간식');await f.fill('[data-wk-form=bgSpend] [name=req]','250,000');await f.click('[data-wk-form=bgSpend] button');await toast('예산을 8,000원 넘었어요');assert.match(await body(),/넘은 돈\s*8,000원/);await shot('4-over');
 await f.evaluate(()=>goPage('home'));const row=f.locator('#home-attention .attention-row',{hasText:'예산 확인'});await row.waitFor();assert.match(await row.innerText(),/8,000원 넘었어요/);await row.click();assert.match(await f.locator('.wk-alerts').innerText(),/먼저 볼 것/);
 await f.locator('.bg-pot [data-bg-open]').click();await f.locator('.bg-req [data-bg-edit]').click();await f.fill('[data-wk-form=bgEdit] [name=req]','200000');await f.click('[data-wk-form=bgEdit] .btn-primary');await toast('장부를 고쳤어요');assert.match(await body(),/쓸 수 있는 돈\s*42,000원/);
 // 취소하면 합계에서 빠지고 기록은 남는다
 await f.fill('[data-wk-form=bgSpend] [name=title]','안 사기로 한 것');await f.fill('[data-wk-form=bgSpend] [name=req]','10000');await f.click('[data-wk-form=bgSpend] button');await f.locator('.ev-item',{hasText:'안 사기로'}).locator('[data-bg-edit]').click();await f.locator('[data-bg-st$="|stop"]').click();assert.match(await body(),/쓸 수 있는 돈\s*42,000원/);assert.equal(await f.locator('.bg-stop').count(),1);
 await f.click('[data-bg-delpot]');await toast('지울 수 없어요');
 // 5) 정산표
 const [dl]=await Promise.all([page.waitForEvent('download'),f.locator('[data-bg-xlsx]').first().click()]),zip=await JSZip.loadAsync(fs.readFileSync(await dl.path())),s1=await zip.file('xl/worksheets/sheet1.xml').async('string');console.log(dl.suggestedFilename());
 const cells=[...s1.matchAll(/<c r="([A-Z]+)(\d+)"[^>]*>(?:<v>(-?\d+)<\/v>|<is><t[^>]*>([^<]*)<\/t><\/is>)<\/c>/g)].map(m=>({c:m[1],r:+m[2],v:m[3]!=null?+m[3]:m[4]})),end=Math.max(...cells.map(x=>x.r)),col=c=>cells.filter(x=>x.c===c&&x.r>1&&x.r<end&&typeof x.v==='number').reduce((a,x)=>a+x.v,0),foot=c=>cells.find(x=>x.r===end&&x.c===c).v;
 assert.equal(foot('I'),277500);assert.equal(foot('J'),58000);assert.equal(col('I'),277500);assert.equal(col('J'),58000);assert.doesNotMatch(s1,/안 사기로/);
 // 6) 사업에 붙은 예산
 await f.click('[data-wk-tab=jobs]');await f.fill('[data-wk-form=job] input','현장체험학습');await f.click('[data-wk-form=job] button');await f.click('[data-bg-forjob]');assert.equal(await f.inputValue('[data-bg-p=name]'),'현장체험학습');await f.fill('[data-bg-p=amount]','1200000');await f.locator('[data-bg-p=amount]').blur();
 await f.click('[data-wk-tab=jobs]');await f.locator('.ev-item',{hasText:'현장체험학습'}).locator('[data-wk-job]').click();assert.match(await body(),/배정 1,200,000원/);
 await f.click('[data-wk-tab=budget]');assert.equal(await f.locator('.bg-pot').count(),2);await f.fill('[data-wk-form=bgWish] input','도화지 2묶음 만원');await f.click('[data-wk-form=bgWish] button');await shot('5-two');
 // 7) 좁은 화면
 for(const [w,hh,k] of [[768,1024,'tablet'],[390,844,'phone']]){await page.setViewportSize({width:w,height:hh});for(const t of ['list','pot','buy','pumi']){
  if(t==='pumi')await f.evaluate(()=>{goPage('ai-assist');switchAiTab(2);document.getElementById('pm-item-table').scrollIntoView();});
  else{await f.evaluate(()=>TeskWork.show('budget'));await f.evaluate(()=>TeskBudget.reset());await f.click('[data-wk-tab=budget]');if(t!=='list')await f.locator('.bg-pot [data-bg-open]').first().click();if(t==='buy'){await f.locator('.bg-done [data-bg-edit]').click();await f.locator('.bg-edit').scrollIntoViewIfNeeded();}}
  await page.waitForTimeout(150);const over=await f.evaluate(q=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll(q)].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1;}).slice(0,3).map(e=>e.className||e.tagName);},t==='pumi'?'#pm-ledger *,#pm-item-table *':'#work-host *');await shot('6-'+k+'-'+t);assert.deepEqual(over,[],k+' '+t+' 넘침');}}
 assert.deepEqual(errs,[]);await b.close();console.log('통과');
})().catch(e=>{console.error(e);process.exit(1);});
