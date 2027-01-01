// 공문에서 결과보고서까지 화면 시험. 예시 학급이고, AI 답은 시험용 글로 바꿔치기한다(밖으로 보내지 않음).
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),{hwp,para}=require('./hwp-fixture.cjs'),W=require('../shared/work-core.js'),F=require('../shared/doc-flow.js');
const PORT=process.env.PORT||8798,OUT='output/docs';fs.mkdirSync(OUT,{recursive:true});
const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-'),D1=W.add(day,3),D2=W.add(day,10),TRIP=W.add(day,20),K=F.korean,Y=W.schoolYear(day);
const LETTER=['제주시교육지원청','수신  수신자 참조',`제목  ${Y}학년도 현장체험학습 운영 계획 제출 안내`,`1. 관련: 초등교육과-100(${K(W.add(day,-20)).replace(/\(.\)$/,'')})`,'2. 현장체험학습 운영 계획을 다음과 같이 제출하여 주시기 바랍니다.',`  가. 제출기한: ${K(D1)} 16:00까지`,'  나. 제출방법: K-에듀파인 공문으로 붙임 서식을 작성하여 제출',`  다. 담당자 연수 신청: ${K(D2)}까지 누리집에서 신청`,'붙임  계획 서식 1부.  끝.',`시행 초등교육과-5678 (${K(W.add(day,-2)).replace(/\(.\)$/,'')})`];
const LAST=`${Y-1}학년도 현장체험학습 운영 계획\n1. 추진 근거\n2. 목적\n3. 운영 개요\n  가. 일시: ${Y-1}. 5. 16.(${'일월화수목금토'[new Date(Y-1,4,16).getDay()]})\n  나. 문의: 064-123-4567\n4. 소요 예산: 금1,300,000원\n끝.`+'\n안전하게 다녀온다.'.repeat(8);
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1180,height:900}}),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():/jszip/i.test(r.request().url())?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(require.resolve('jszip/dist/jszip.min.js'))}):r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskDocs&&window.TeskUI&&typeof goPage==='function',null,{timeout:30000});
 page.setDefaultTimeout(8000);const shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),toast=t=>f.waitForFunction(x=>document.body.innerText.includes(x),t,{timeout:8000}),body=()=>f.locator('#wk-body').innerText(),txt=s=>f.locator(s).innerText(),val=s=>f.inputValue(s);
 // 작년 계획서를 보관함에
 await f.evaluate(()=>TeskWork.show('files'));await f.setInputFiles('[data-wk-up]',{name:`${Y-1} 현장체험학습 운영 계획.txt`,mimeType:'text/plain',buffer:Buffer.from(LAST)});await f.waitForSelector('[data-wk-put]');await f.click('[data-wk-put]');await toast('문서 1개를 넣었어요');
 // 1) 공문(옛 한글 파일) 올리기
 await f.click('[data-wk-tab=jobs]');await f.setInputFiles('[data-dc-up]',{name:'공문.hwp',mimeType:'application/x-hwp',buffer:hwp(Buffer.concat(LETTER.map(l=>para(0,l))))});await f.waitForSelector('.dc-letter');
 assert.equal(await val('[data-dc-l=title]'),'현장체험학습 운영 계획');assert.deepEqual(await f.locator('[data-dc-r=date]').evaluateAll(l=>l.map(x=>x.value)),[D1,D2]);assert.match(await txt('.dc-letter'),/제출기한: .*까지/);assert.match(await txt('.dc-letter'),/K-에듀파인/);await shot('1-letter');
 await f.fill('[data-dc-l=title]','현장체험학습');await f.locator('[data-dc-r=on]').nth(1).uncheck();await f.click('[data-dc-apply]');await toast('할 일 1개를 넣었어요');
 assert.equal(await val("[data-dc-i=rel]"),`제주시교육지원청 초등교육과-5678(${K(W.add(day,-2)).replace(/\(.\)$/,'')})`);assert.equal(await val('[data-j=due]'),D1);assert.match(await body(),/공문\.hwp/);
 // 첫 화면과 달력
 await f.evaluate(()=>goPage('home'));assert.match(await txt('#home-day'),/업무 마감[\s\S]*현장체험학습 · 제출 마감/);if(D1.slice(0,7)===day.slice(0,7)){await f.evaluate(()=>{const d=document.getElementById('cal-events').closest('details');if(d)d.open=true;});assert.match(await txt('#cal-events'),/현장체험학습 · 제출 마감/);assert.equal(await f.evaluate(()=>JSON.stringify(calEvents).includes('제출 마감')),false,'학급 달력 자료에는 복사하지 않는다');await f.locator('#cal-events button',{hasText:'열기'}).first().click();}else await f.evaluate(()=>TeskWork.openJob(TeskWork.api.jobs()[0].id));
 // 2) 사업 정보 → 계획서. 작년 계획서가 틀로 골라져 있다
 const info=async(k,v)=>{await f.fill(`[data-dc-i=${k}]`,v);await f.locator(`[data-dc-i=${k}]`).blur();};
 await info('when',K(TRIP).replace(/\(.\)$/,'')+' 09:00~15:00');assert.equal(await val('[data-dc-i=when]'),K(TRIP)+' 09:00~15:00');await info('n','24명');assert.equal(await val('[data-dc-i=n]'),'24');await shot('2-job');
 await f.click('[data-bg-forjob]');await f.fill('[data-bg-p=amount]','1200000');await f.locator('[data-bg-p=amount]').blur();await f.click('[data-wk-tab=jobs]');await f.locator('[data-wk-job]').first().click();
 await f.click('[data-dc-make=plan]');await f.waitForSelector('#ai-tp1:visible');assert.equal(await val('#pl-kind'),'trip');assert.equal(await val('#pl-title'),`${Y}학년도 현장체험학습 운영 계획`);assert.match(await val('#pl-content'),/인원: 24명[\s\S]*예산: 현장체험학습 1,200,000원/);
 assert.match(await f.locator('[data-df=style] option:checked').innerText(),/현장체험학습 운영 계획/);await shot('3-plan');
 const PLAN=`${Y}학년도 현장체험학습 운영 계획\n1. 추진 근거: 초등교육과-5678\n2. 운영 개요\n  가. 일시: ${K(TRIP)} 09:00~15:00\n  나. 장소: 한라수목원\n  다. 대상: 5학년 1반 학생 24명\n  라. 준비물: 도시락, 물\n3. 소요 예산: 금1,300,000원\n끝.`;
 await f.evaluate(t=>{window.callTeachAI=async p=>{window._p=typeof p==='string'?p:JSON.stringify(p);return t;};},PLAN);await f.click('#pl-btn');await toast('지난 문서의 「1,300,000원」이 남아 있어요');
 const P=await f.evaluate(()=>window._p);assert.match(P,/따라 쓸 문서/);assert.match(P,/\[전화번호\]/);assert.doesNotMatch(P,/064-123/);
 await f.evaluate(()=>{const r=document.getElementById('pl-result');TeskAssist.showResult('pl-result',r.textContent.replace('1,300,000','1,200,000'),{lint:[]});});
 await f.click('[data-df-save]');await toast('장소, 대상, 준비물도 사업 정보에 옮겼어요');await shot('4-saved');
 // 3) 품의와 안내장에 그대로 이어진다
 await f.click('[data-df-back]');assert.match(await txt('.dc-make'),/✓ 계획서/);await f.click('[data-dc-make=pumi]');await f.waitForSelector('#ai-tp2:visible');assert.match(await val('#pm-related'),/현장체험학습 운영 계획\(/);assert.equal(await val('#pm-budget'),'현장체험학습');assert.equal(await f.locator('#pm-pot option:checked').innerText(),'현장체험학습');
 await f.evaluate(()=>_applyParsedItems([{name:'버스',qty:1,unit:'대',price:900000}]));await f.click('[data-pm-save]');await toast('300,000원 남았어요');
 await f.click('[data-df-back]');await f.click('[data-dc-make=letter]');await f.waitForSelector('#ai-tp3:visible');assert.match(await val('#lt-content'),/장소: 한라수목원[\s\S]*준비물: 도시락, 물/);
 // 날짜가 다른 안내장을 넣으면 알린다
 await f.evaluate(t=>{TeskAssist.showResult('lt-result',t,{lint:[]});},`현장체험학습 안내\n○ 일시: ${K(W.add(TRIP,1))}\n○ 장소: 한라수목원\n○ 대상: 5학년 1반 24명`);await f.click('[data-df-save]');await toast('사업의 문서에 넣었어요');await f.click('[data-df-back]');
 assert.match(await txt('#dc-check'),/날짜이 달라요|날짜가 달라요/);await f.locator('#dc-check').scrollIntoViewIfNeeded();await shot('5-check');
 // 4) 산 돈을 적고 결과보고서. 돈은 장부와 같다
 await f.click('[data-wk-tab=budget]');await f.locator('.bg-pot [data-bg-open]').first().click();await f.click('[data-bg-buy]');await f.fill('[name=pay0]','880000');await f.click('[data-wk-form=bgEdit] .btn-primary');await toast('장부를 고쳤어요');
 await f.click('[data-wk-tab=jobs]');await f.locator('[data-wk-job]').first().click();await f.locator('[data-t=done]').first().check();await f.click('[data-dc-make=report]');await f.waitForFunction(()=>/결과 보고/.test(document.getElementById('pl-result').textContent));
 const R=await txt('#pl-result');assert.equal(await val('#pl-kind'),'report');assert.match(R,/집행액: 금880,000원/);assert.match(R,/집행 잔액: 금320,000원/);assert.match(R,/장소: 한라수목원/);assert.match(R,/붙임/);assert.equal(await txt('#pl-out-title'),'📋 생성된 결과보고서');await shot('6-report');
 await f.click('[data-df-save]');await f.locator('button',{hasText:/^넣기$/}).click();await toast('사업의 문서에 넣었어요');await f.click('[data-df-back]');assert.doesNotMatch(await txt('#dc-check'),/쓴 돈/);
 // 넣은 글은 한글 파일로 받는다
 await f.locator('.wk-files .ev-link',{hasText:'결과 보고'}).first().click();const [dl]=await Promise.all([page.waitForEvent('download'),f.click('[data-dl]')]);assert.match(dl.suggestedFilename(),/결과 보고\.hwpx$/);await page.keyboard.press('Escape');
 await f.click('[data-dc-make=minutes]');await f.waitForFunction(()=>document.getElementById('pl-kind').value==='minutes');assert.match(await val('#pl-content'),/참석자/);
 await f.click('[data-df-back]');await f.click('[data-dc-make=plan]');await f.locator('button',{hasText:'새로 채우기'}).click();await f.waitForFunction(()=>document.getElementById('pl-kind').value==='trip');   // 넣지 않은 글이 있으면 묻는다
 // 5) 사업을 안 쓰는 선생님: 붙여 넣기, 양식 탭에서는 줄이 숨는다
 await f.evaluate(()=>switchAiTab(4));assert.equal(await f.locator('#doc-flow').isVisible(),false);await f.evaluate(()=>TeskWork.show('jobs'));await f.click('[data-dc-paste]');await f.fill('[data-wk-form=dcPaste] textarea',LETTER.join('\n'));await f.click('[data-wk-form=dcPaste] .btn-primary');await f.waitForSelector('.dc-letter');assert.notEqual(await val('[data-dc-l=jobId]'),'','같은 사업을 먼저 고른다');
 for(const [w,hh,k] of [[768,1024,'tablet'],[390,844,'phone']]){await page.setViewportSize({width:w,height:hh});for(const t of ['letter','job','bar']){
  if(t==='letter'&&k==='phone'){await f.evaluate(()=>TeskWork.show('jobs'));await f.click('[data-dc-paste]');await f.fill('[data-wk-form=dcPaste] textarea',LETTER.join('\n'));await f.click('[data-wk-form=dcPaste] .btn-primary');}
  if(t==='job'){await f.evaluate(()=>TeskWork.openJob(TeskWork.api.jobs()[0].id));await f.locator('.dc-info').scrollIntoViewIfNeeded();}if(t==='bar')await f.evaluate(()=>{goPage('ai-assist');switchAiTab(1);document.getElementById('doc-flow').scrollIntoView();});
  await page.waitForTimeout(150);const over=await f.evaluate(q=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll(q)].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1;}).slice(0,3).map(e=>e.className||e.tagName);},t==='bar'?'#doc-flow *,#ai-tp1 *':'#work-host *');await shot('7-'+k+'-'+t);assert.deepEqual(over,[],k+' '+t+' 넘침');}}
 assert.deepEqual(errs,[]);await b.close();console.log('통과');
})().catch(e=>{console.error(e);process.exit(1);});
