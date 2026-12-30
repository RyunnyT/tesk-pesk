// 업무의 「매년 하는 일」: 한 화면에서 보고, 어느 일이나 [쓰기]로 양식에 채운다. 흐름도의 「이건 하셨나요?」와 답이 같다. 지어낸 기록만 쓴다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/yearly';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errs=[];
 try{
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(8000);
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskYearly&&window.TeskWork&&_peskUnsubs.length>0,null,{timeout:40000});
 const ev=(fn,a)=>f.evaluate(fn,a),ok=n=>console.log('PASS',n),shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),body=()=>f.locator('#wk-body').innerText(),row=n=>f.locator('.yr-row',{hasText:n});
 const y=await ev(()=>RecordCheck.schoolYear()),day=await ev(()=>TeskWork.api.today());
 await ev(async y=>{await TeskWork.api.addFile({name:'자기실적평가서.hwp',text:'작년 글',date:(y-1)+'-12-19',type:'자기실적평가'});TeskWork.show('yearly');},y);
 // 1) 탭 일곱 개, 묶음 셋
 assert.deepEqual((await f.locator('#work-host [data-wk-tab][role=tab]').allInnerTexts()).map(x=>x.replace(/^\S+\s/,'')),['사업함','매년 하는 일','문서 쓰기','문서 보관함','예산','흐름도','한 줄 실적']);
 assert.deepEqual((await f.locator('.yr h3').allInnerTexts()).map(x=>x.split(/\s\d/)[0].trim()),['우리 학교 양식','실적과 평가','담임이 하는 일']);assert.equal(await f.locator('.yr-row').count(),15);assert.doesNotMatch(await body(),/꼭 듣는|연수|이수증|서류 올리기|공적조서 올리기/);assert.equal(await row('학교폭력 예방 기여교원').locator('[data-yr-go]').innerText(),await row('자기실적평가서').locator('[data-yr-go]').innerText());assert.match(await row('자기실적평가서').innerText(),/작년 12월 19일 · 문서 1개/);await shot('1-list');ok('한 화면에 모인다');
 // 2) 공개한 날을 적으면 한 줄 실적이 된다
 await row('수업 공개').locator('.yr-name').click();await shot('2-open');await f.click('[data-wk-form=yrLog] button');assert.match(await row('수업 공개').innerText(),/했어요/);assert.match(await body(),/5가지 중 1가지/);assert.deepEqual(await ev(y=>TeskWork.api.logs(y).map(l=>l.kind),y),['수업공개']);ok('공개한 날이 한 줄 실적으로');
 // 3) 흐름도와 답이 같다
 await row('교원평가').locator('.yr-name').click();await row('교원평가').locator('[data-yr-set$="|na"]').click();assert.match(await row('교원평가').innerText(),/해당 없음/);
 assert.equal(await ev(y=>TeskWork.api.rows('flow-'+y).find(r=>r.id==='d-rate').a,y),'na');await ev(y=>{TeskWork.api.put('flow-'+y,'flow',{'d-parent':{k:'d',a:'done'}},y);TeskWork.api.render();},y);assert.match(await row('학부모 상담').innerText(),/했어요/);ok('흐름도와 같은 답');
 // 4) 양식이 없으면 양식을 한 번 올리는 자리가 나온다
 await row('유공교원').locator('[data-yr-go]').click();await f.waitForSelector('#ff-host .ff-none');assert.match(await f.locator('#ff-host').innerText(),/유공교원 표창 쓰기[\s\S]*한 번만/);assert.equal(await f.locator('#ff-btn').isDisabled(),true);await f.click('[data-ff-back]');assert.match(await body(),/우리 학교 양식/);ok('쓰기는 양식으로 이어진다');
 // 5) 쓰기 화면으로 갔다가 돌아온다
 await row('자기실적평가서').locator('[data-yr-go]').click();assert.match(await body(),/올해 초안 만들기/);assert.equal(await f.locator('#work-host [role=tab][aria-selected=true]').innerText(),'📌 매년 하는 일');await shot('3-self');await f.click('.ev-top [data-wk-tab=yearly]');
 await row('학급경영계획').locator('[data-yr-go]').click();assert.match(await body(),/학급 운영 목표/);await f.click('.ev-top [data-wk-tab=yearly]');
 await row('통지표').locator('[data-yr-go]').click();assert.ok(await ev(()=>document.getElementById('page-report').classList.contains('active')));await ev(()=>TeskWork.show('yearly'));ok('쓰는 화면으로 잇기');
 // 6) 더하고 빼기
 await f.fill('[data-wk-form=yrAdd] input','과학의 날 행사');await f.click('[data-wk-form=yrAdd] button');assert.equal(await row('과학의 날 행사').count(),1);await row('과학의 날 행사').locator('.yr-name').click();await row('과학의 날 행사').locator('[data-yr-set$="|done"]').click();assert.match(await row('과학의 날 행사').innerText(),/✓ 했어요/);
 if(!await row('교원평가').locator('[data-yr-off]').count())await row('교원평가').locator('.yr-name').click();await row('교원평가').locator('[data-yr-off]').click();assert.equal(await row('교원평가').count(),0);await f.click('[data-yr-on]');assert.equal(await row('교원평가').count(),1);ok('더하고 빼기');
 await page.setViewportSize({width:390,height:840});await page.waitForTimeout(200);await row('유공교원').locator('.yr-name').click();await shot('4-small');assert.deepEqual(await ev(()=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll('#work-host *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1;}).map(e=>e.className).slice(0,3);}),[]);ok('작은 화면');
 assert.deepEqual(errs,[]);console.log('통과');
 }catch(e){console.error(e);await page.screenshot({path:OUT+'/fail.png'});process.exitCode=1;}finally{await b.close();}
})();
