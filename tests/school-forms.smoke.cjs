// 우리 학교 양식: 한 번 올려 두면 문서 쓰기와 「매년 하는 일」이 그 모양 그대로 한글 파일로 나온다. 양식과 AI 답은 모두 지어낸 것이다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),JSZip=require('jszip'),{hwp,para,table}=require('./hwp-fixture.cjs'),H=require('../shared/hwp-form.js'),F=require('../shared/form-core.js');
const PORT=process.env.PORT||8765,OUT='output/school-forms';fs.mkdirSync(OUT,{recursive:true});
const buf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length),file=(name,buffer)=>({name,mimeType:'application/octet-stream',buffer});
const PLAN=hwp(Buffer.concat([para(0,'2025학년도 봄 나들이 운영 계획'),para(0,'1. 목적'),para(0,'  가. 자연을 살펴본다.'),para(0,'2. 개요'),para(0,'  가. 일시: 2025. 4. 18.(금)'),para(0,'  나. 문의: 064-123-4567'),table([[0,0,'시간'],[0,1,'활동'],[1,0,'09:00'],[1,1,'출발']]),para(0,'지어낸초등학교')]));
const POINT=hwp(Buffer.concat([para(0,'학교폭력 예방 기여교원 가산점 신청서'),table([[0,0,'성명'],[0,1,''],[1,0,'소속'],[1,1,''],[2,0,'추진 실적'],[2,1,'']])]));
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:950},reducedMotion:'reduce',acceptDownloads:true}),errs=[];
 try{
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(8000);
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():r.abort());
 // 미리보기는 다시 열 때마다 저장을 비우므로, 쓰던 저장을 넣어 다시 연다
 let kept={};await page.route('**/_teacher_ui_preview.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync('_teacher_ui_preview.html','utf8').replace("localStorage.setItem('tesk-school-code'",()=>'Object.entries('+JSON.stringify(kept).replace(/</g,'\\u003c')+").forEach(([k,v])=>localStorage.setItem(k,v));localStorage.setItem('tesk-school-code'")}));
 const load=async()=>{await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskForms&&window.TeskWork&&_peskUnsubs.length>0,null,{timeout:40000});return f;};
 let f=await load();const ev=(fn,a)=>f.evaluate(fn,a),ok=n=>console.log('PASS',n),shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),txt=s=>f.locator(s).innerText(),toast=t=>f.waitForFunction(x=>document.body.innerText.includes(x),t);
 const answer=()=>ev(()=>{window.callTeachAIJson=async p=>{window._p=p;return window._a(p);};});
 const down=async s=>{const [d]=await Promise.all([page.waitForEvent('download'),f.click(s)]);return {name:d.suggestedFilename(),data:fs.readFileSync(await d.path())};};
 await answer();
 // 1) 3월에 한 번: 매년 하는 일 맨 위에서 올린다
 await ev(()=>TeskWork.show('yearly'));assert.match(await txt('.fm-setup'),/0\/5[\s\S]*공문서[\s\S]*계획서[\s\S]*결과보고서[\s\S]*품의서[\s\S]*가정통신문/);
 const base=await ev(()=>TESK_BASE_HWPX_B64),z=await JSZip.loadAsync(base,{base64:true});let x=await z.file('Contents/section0.xml').async('string');
 const P=t=>`<hp:p id="1" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="0"><hp:t>${t}</hp:t></hp:run></hp:p>`;x=x.replace('</hs:sec>',['가정통신문','지어낸초 제2025-7호','1. 일시: 2025. 5. 2.(금)','지어낸초등학교장'].map(P).join('')+'</hs:sec>');z.file('Contents/section0.xml',x);z.file('BinData/a.bin',Buffer.from([1,2,3]));
 const LETTER=await z.generateAsync({type:'nodebuffer'});
 await f.setInputFiles('.fm-setup [multiple]',[file('2025 봄 나들이 운영 계획.hwp',PLAN),file('가정통신문 양식.hwpx',LETTER),file('학교폭력 예방 기여교원 가산점 신청서.hwp',POINT)]);await toast('양식 3개를 넣었어요');
 assert.match(await txt('.fm-setup'),/2\/5/);await f.click('[data-fm-open=plan]');assert.match(await txt('.fm-setup .yr-more'),/번호 1\. → 가\.[\s\S]*표 1개/);await shot('1-setup');ok('이름으로 갈래를 알아내고 무엇을 배웠는지 보여 준다');
 // 2) 계획서: 양식이 저절로 골라져 있고, 내용만 쓰면 한글 파일로 나온다
 await ev(()=>{goPage('ai-assist');switchAiTab(1);});assert.match(await txt('#doc-flow'),/이 양식 그대로 나와요/);assert.match(await f.locator('[data-df=style] option:checked').innerText(),/봄 나들이/);
 await ev(()=>{window._a=p=>{const id=s=>p.match(new RegExp('\\[(p\\d+)\\] [^\\n|]*'+s))[1],t=p.match(/<표 (t\d+)>/)[1];return {set:[[id('봄 나들이'),'2026학년도 가을 나들이 운영 계획'],[id('일시'),'  가. 일시: 2026. 10. 16.(월)'],[id('문의'),'  나. 문의: [확인 필요: 연락처]']],add:[{after:id('자연을'),like:id('자연을'),text:'  나. 함께 걷는다.'}],rows:[{table:t,after:1,cells:['12:00','점심']}]};};});
 await f.fill('#pl-title','2026학년도 가을 나들이 운영 계획');await f.fill('#pl-content','2026. 10. 16. 숲길 걷기');await f.click('#pl-btn');await f.waitForSelector('#pl-result-doc .fd-paper');
 const pr=await ev(()=>window._p);assert.match(pr,/나\. 문의: \[연락처1\]/,'전화번호는 가린다');assert.doesNotMatch(pr,/064-123/);assert.match(await txt('.fd-paper'),/나\. 함께 걷는다/);assert.match(await txt('#pl-result-doc .fd-paper'),/2026\. 10\. 16\.\(금\)/,'요일은 달력에 맞춘다');
 assert.match(await txt('#pl-result-doc .fd-head'),/채울 곳 1/);await shot('2-plan');await f.click('#pl-result-doc [data-fd-next=need]');await page.keyboard.press('Control+A');await page.keyboard.type('  나. 문의: 교무실');assert.doesNotMatch(await txt('#pl-result-doc .fd-head'),/채울 곳/);
 let d=await down('[data-hwpx=pl-result]');assert.equal(d.name,'2026학년도 가을 나들이 운영 계획.hwp');assert.equal(F.text(H.open(buf(d.data)).tree),'2026학년도 가을 나들이 운영 계획\n1. 목적\n  가. 자연을 살펴본다.\n  나. 함께 걷는다.\n2. 개요\n  가. 일시: 2026. 10. 16.(금)\n  나. 문의: 교무실\n시간 | 활동\n09:00 | 출발\n12:00 | 점심\n지어낸초등학교');ok('계획서가 양식 그대로 한글(HWP)로');
 // 표 줄 지우기, 다듬기
 await f.locator('#pl-result-doc td .fd-p',{hasText:'12:00'}).click();await f.click('#pl-result-doc [data-fd-t=rdel]');assert.doesNotMatch(await txt('#pl-result-doc .fd-paper'),/점심/);
 await ev(()=>{window._a=p=>({set:[[p.match(/\[(\w+)\][^\n]*함께 걷는다/)[1],'  나. 함께 천천히 걷는다.']]});});await f.fill('#pl-refine-inp','둘째 목적을 고쳐 줘');await f.click('#pl-refine-btn');await f.waitForFunction(()=>/천천히/.test(document.querySelector('#pl-result-doc').innerText));assert.match(await ev(()=>window._p),/이미 다 쓴 글/);ok('고치기');
 // 3) 가정통신문은 HWPX 로 올렸으니 HWPX 로
 await ev(()=>{switchAiTab(3);window._a=p=>({set:[[p.match(/\[(p\d+)\] 1\. 일시/)[1],'1. 일시: 2026. 5. 1.(금)']]});});await f.fill('#lt-title','운동회 안내');await f.fill('#lt-content','2026. 5. 1. 운동회');await f.click('#lt-btn');await f.waitForSelector('#lt-result-doc .fd-paper');
 assert.match(await txt('#lt-result-doc .fd-head'),/지난 값 그대로 1/);await f.click('#lt-result-doc [data-fd-ok]');assert.match(await txt('#lt-result-doc .fd-head'),/채울 곳이 없어요/);
 d=await down('[data-hwpx=lt-result]');assert.equal(d.name,'운동회 안내.hwpx');fs.writeFileSync(OUT+'/letter.hwpx',d.data);const o=await JSZip.loadAsync(d.data),ox=await o.file('Contents/section0.xml').async('string');assert.match(ox,/2026\. 5\. 1\.\(금\)/);assert.match(ox,/지어낸초등학교장/);assert.deepEqual([...await o.file('BinData/a.bin').async('nodebuffer')],[1,2,3]);assert.deepEqual(await o.file('Contents/header.xml').async('string'),await z.file('Contents/header.xml').async('string'));ok('가정통신문이 양식 그대로 HWPX로');
 // 양식이 없는 탭은 올리는 단추가 나오고, 보통 글로도 쓸 수 있다
 await ev(()=>switchAiTab(0));assert.match(await txt('#doc-flow'),/우리 학교 공문서 양식 올리기/);await ev(()=>{window.callTeachAI=async()=>'제목  시험 공문\n1. 알려 드립니다.  끝.';});await f.fill('#gm-title','시험 공문');await f.fill('#gm-content','알림');await f.click('#gm-btn');await f.waitForFunction(()=>/알려 드립니다/.test(document.getElementById('gm-result').textContent));
 await f.setInputFiles('#doc-flow [data-fm-up]',file('우리 학교 공문.hwp',hwp(Buffer.concat([para(0,'제목  지난 공문'),para(0,'1. 지난 내용입니다.  끝.')]))));await f.waitForSelector('[data-df-pour]');await ev(()=>{window._a=p=>({set:[[p.match(/\[(p\d+)\] 제목/)[1],'제목  시험 공문'],[p.match(/\[(p\d+)\] 1\. 지난/)[1],'1. 알려 드립니다.  끝.']]});});await f.click('[data-df-pour]');await f.waitForSelector('#gm-result-doc .fd-paper');assert.match(await ev(()=>window._p),/1\. 알려 드립니다/);ok('이미 쓴 글을 양식에 옮겨 담기');
 // 4) 매년 하는 일: 짧게 쓰면 신청서가 채워지고 「했어요」가 된다
 await ev(()=>{TeskWork.api.saveLog('g1',{date:TeskWork.api.today(),kind:'실적',sec:'생활지도',hours:0,count:0,text:'학교폭력 예방 캠페인 운영'});TeskWork.show('yearly');});await f.locator('.yr-row',{hasText:'기여교원'}).locator('[data-yr-go]').click();await f.waitForFunction(()=>/성명, 소속, 추진 실적/.test(document.getElementById('ff-asks')?.innerText||''));
 await f.click('[data-ff-logs]');assert.match(await f.inputValue('#ff-info'),/캠페인 운영/);await ev(()=>{window._a=p=>{const m=[...p.matchAll(/\[(p\d+)\] (성명|소속|추진 실적) \| \[(p\d+)\] \(빈칸\)/g)];return {set:[[m[0][1],'이름 바꿈'],[m[0][3],'윤가온'],[m[1][3],'지어낸초'],[m[2][3],'학교폭력 예방 캠페인을 운영함.']]};};});
 await f.click('#ff-btn');await f.waitForSelector('#ff-result-doc .fd-paper');assert.match(await txt('#ff-result-doc'),/성명[\s\S]*윤가온/,'칸 이름은 바뀌지 않는다');await shot('3-point');
 d=await down('#ai-tp4 [data-hwpx=ff-result]');assert.match(d.name,/가산점\.hwp$/);assert.match(F.text(H.open(buf(d.data)).tree),/성명 \| 윤가온\n소속 \| 지어낸초\n추진 실적 \| 학교폭력 예방 캠페인을 운영함\./);
 await f.click('[data-ff-save]');await toast('「했어요」로 표시했어요');await f.click('[data-ff-back]');assert.match(await f.locator('.yr-row',{hasText:'기여교원'}).innerText(),/했어요/);ok('신청서를 짧게 써서 채우기');
 // 5) 다시 열어도 양식과 쓰던 문서가 남아 있다. 새 학년도에는 한 번만 묻는다
 kept=await ev(()=>{TeskAssist.saveNow();return Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>/^tesk-(work|ai-drafts|form-draft)/.test(k)).map(k=>[k,localStorage.getItem(k)]));});f=await load();await answer();await ev(()=>{goPage('ai-assist');switchAiTab(1);});await f.waitForSelector('#pl-result-doc .fd-paper');assert.match(await txt('#pl-result-doc'),/천천히 걷는다/);
 await ev(()=>{const A=TeskWork.api,e={};A.rows('forms').forEach(({id,u,...v})=>{e[id]={...v,year:v.year-1};});A.put('forms','forms',e,0);TeskWork.show('yearly');});assert.match(await txt('.fm-setup'),/작년에 올린 양식을 그대로 쓰고 있어요/);await f.click('[data-fm-keep]');assert.doesNotMatch(await txt('.fm-setup'),/작년에 올린 양식을/);ok('양식은 1년 내내, 새 학년도에도 이어진다');
 // AI가 못 하면 쓰던 문서는 그대로다
 await ev(()=>{goPage('ai-assist');switchAiTab(1);window._a=()=>{throw new Error('지금은 AI가 바빠요');};});const was=await txt('#pl-result-doc .fd-paper');await f.click('#pl-btn');await toast('지금은 AI가 바빠요');assert.equal(await txt('#pl-result-doc .fd-paper'),was);ok('AI가 실패해도 그대로');
 for(const [w,hh,k] of [[768,1024,'tablet'],[390,844,'phone']]){await page.setViewportSize({width:w,height:hh});for(const t of [1,4,'y']){await ev(t=>{if(t==='y')TeskWork.show('yearly');else{goPage('ai-assist');switchAiTab(t);}},t);await page.waitForTimeout(200);if(t!=='y')await f.locator('#ai-tp'+t).scrollIntoViewIfNeeded();await shot(`4-${k}-${t}`);
  assert.deepEqual(await ev(()=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll('#work-host *,#doc-flow *,#ai-tp1 *,#ai-tp4 *')].filter(e=>{if(e.closest('.fd-tw'))return false;const r=e.getBoundingClientRect();return r.width&&r.right>v+1;}).map(e=>e.className||e.tagName).slice(0,3);}),[],k+t);}}ok('작은 화면');
 assert.deepEqual(errs,[]);console.log('통과');
 }catch(e){console.error(e);console.error(errs);await page.screenshot({path:OUT+'/fail.png'});process.exitCode=1;}finally{await b.close();}
})();
