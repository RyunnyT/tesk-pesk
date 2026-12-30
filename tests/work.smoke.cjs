// 업무 화면 시험: 업무 폴더 → 알림 → 사업 → 한 줄 실적 → 찾기 → 자기실적평가서. 예시 학급이라 실제 자료에는 쓰지 않는다.
// 인자로 실제 파일 경로를 주면 그 파일로도 해 본다(저장소에 넣지 않음).
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../shared/work-core.js'),{hwp,table,para}=require('./hwp-fixture.cjs');
const PORT=process.env.PORT||8798,OUT='output/work';fs.mkdirSync(OUT,{recursive:true});
const now=new Date(),day=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0'),last=W.add((Number(day.slice(0,4))-1)+(day.slice(5)==='02-29'?'-02-28':day.slice(4)),5),tag=last.replace(/-/g,'');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1180,height:820}}),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskWork&&window.TeskUI&&typeof goPage==='function',null,{timeout:30000});
 page.setDefaultTimeout(8000);const shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),toast=t=>f.waitForFunction(x=>document.body.innerText.includes(x),t,{timeout:8000}),go=async t=>{if(t==='self'){await f.click('[data-wk-tab=yearly][role=tab]');return f.click('[data-yr-go=self]');}return f.click(`[data-wk-tab=${t}][role=tab]`);};
 await f.evaluate(()=>goPage('work'));assert.match(await f.locator('#wk-body').innerText(),/사업이 아직 없어요/);
 // 1) 업무 폴더: 브라우저 안의 진짜 폴더 손잡이로 흉내 낸다
 const T=[['평가요소','평가 내용','세부 기준','배점','실적내용','평정점'],['학습지도','1) 주당 수업시간','24시간 이상','10','20시간','9'],['학습지도','1) 주당 수업시간','18이상 23시간 이하','9','20시간','9'],['업무','업무 곤란도','그 외 업무','19','체육','19'],['업무','업무 곤란도','교무','25','체육','19']].flatMap((r,i)=>r.map((c,j)=>[i,j,c]));
 const files={[`${tag} 정량평가 자기실적평가서.hwp`]:hwp(table(T)).toString('base64'),[`${tag} 정성평가 자기실적평가서.txt`]:Buffer.from('4. 평가자 기초 자료\n○ 연간 연수 이수 실적: 121시간 이수\n○ 담임 여부: O\n가. 학습지도\n○ 학습지도 추진 목표\n- 독서 교육 강화\n○ 학습지도 추진 실적\n- 아침 독서 활동').toString('base64'),
  [`${tag} 학예회 운영 계획.txt`]:Buffer.from('학예회 운영 계획\n버스와 무대 준비').toString('base64'),'분수 학습지.txt':Buffer.from('분수').toString('base64'),'사진.jpg':'AAAA'};
 await f.evaluate(async files=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('2025 업무',{create:true});for await(const n of d.keys())await d.removeEntry(n,{recursive:true});
  const sub=await d.getDirectoryHandle('행사',{create:true});for(const [n,v] of Object.entries(files)){const h=await (/학예회/.test(n)?sub:d).getFileHandle(n,{create:true}),w=await h.createWritable();await w.write(Uint8Array.from(atob(v),c=>c.charCodeAt(0)));await w.close();}
  window.showDirectoryPicker=async()=>d;},files);
 await go('files');await f.click('[data-wk-scan=""]');await f.waitForSelector('.wk-srow');assert.equal(await f.locator('.wk-srow').count(),4,'사진은 빼고 네 개');
 assert.equal(await f.locator('.wk-srow',{hasText:'학습지'}).locator('[data-s=on]').isChecked(),false,'수업 자료는 빼 둔다');assert.ok((await f.locator('.wk-srow [data-s=year]').first().boundingBox()).width>60,'연도가 보인다');await shot('1-scan');
 await f.click('[data-wk-put]');await toast('문서 3개를 넣었어요');await f.click('[data-wk-scan=""]');await f.waitForSelector('.wk-srow');assert.equal(await f.locator('.wk-srow').count(),1,'다시 살펴보면 안 넣은 것만');await f.click('[data-wk-stop]');
 // 2) 첫 화면 알림
 await f.evaluate(()=>goPage('home'));await f.waitForFunction(()=>/작년 이맘때 한 일/.test(document.getElementById('home-attention').innerText));console.log('첫 화면:',(await f.locator('#home-attention .attention-row',{hasText:'작년 이맘때'}).innerText()).replace(/\n/g,' '));await shot('2-home');
 await f.locator('#home-attention .attention-row',{hasText:'작년 이맘때'}).click();assert.equal(await f.locator('.wk-alert').count(),2);await shot('3-alerts');
 // 3) 올해 사업으로 시작 → 할 일 → 마침
 await f.locator('.wk-alert',{hasText:'학예회'}).locator('[data-wk-start]').click();await f.waitForSelector('[data-wk-edit]');assert.match(await f.locator('[data-wk-edit]').innerText(),/지난번에 쓴 비슷한 문서/);assert.equal(await f.inputValue('[data-j=title]'),'학예회 운영 계획');
 await f.fill('[data-wk-form=task] input','무대 꾸미기');await f.click('[data-wk-form=task] button');await f.locator('[data-t=due]').first().fill(W.add(day,2));await f.locator('[data-t=due]').first().blur();
 await f.fill('[data-j=result]','학예회 운영(1부 합창, 2부 연극)');await f.locator('[data-j=result]').blur();await shot('4-job');
 await f.evaluate(()=>goPage('home'));await f.waitForFunction(()=>/업무 마감/.test(document.getElementById('home-day').innerText));assert.match(await f.locator('#home-day').innerText(),/2일 남음[\s\S]*무대 꾸미기/);
 await f.evaluate(()=>goPage('work'));await f.locator('.wk-task [data-t=done]').first().check();await f.setInputFiles('[data-wk-up]',{name:'올해 학예회 안내.txt',mimeType:'text/plain',buffer:Buffer.from('안내')});await toast('문서 1개를 넣었어요');
 await go('jobs');await f.locator('.ev-item',{hasText:'학예회'}).locator('[data-wk-job]').click();assert.match(await f.locator('.wk-files').first().innerText(),/올해 학예회 안내/);await f.click('[data-wk-done]');await toast('일을 마쳤어요');assert.equal(await f.locator('.wk-alert').count(),1);
 // 4) 한 줄 실적
 await go('logs');await f.fill('[data-wk-log]','AI 활용 수업 연수 15시간');assert.match(await f.locator('#wk-logp').innerText(),/연수.*15시간/);await f.click('[data-wk-form=log] button');
 await f.fill('[data-wk-log]','동료장학 수업 공개');await f.click('[data-wk-form=log] button');assert.match(await f.locator('.ev-note').innerText(),/연수 15시간 · 수업공개 1회/);
 await f.locator('.ev-item',{hasText:'연수'}).locator('[data-wk-editlog]').click();await f.fill('[name=hours]','30');await f.click('[data-wk-form=editlog] .btn-primary');assert.match(await f.locator('.ev-note').innerText(),/30시간/);await shot('5-logs');
 // 5) 찾기와 보기, 원본 받기
 await go('files');await f.fill('[name=q]','버스');await f.click('[data-wk-form=find] button');assert.equal(await f.locator('.wk-file').count(),1);await f.locator('[data-wk-view]').first().click();assert.match(await f.locator('#wk-view pre').innerText(),/버스와 무대/);await shot('6-view');
 const [dl]=await Promise.all([page.waitForEvent('download'),f.click('#wk-view [data-dl]')]);assert.match(fs.readFileSync(await dl.path(),'utf8'),/학예회 운영 계획/);await page.keyboard.press('Escape');assert.equal(await f.locator('#wk-view').count(),0);await f.click('[data-wk-clearq]');
 // 6) 자기실적평가서
 await go('jobs');await f.locator('.wk-alert').locator('[data-wk-start]').click();await toast('줄을 넣었어요');const body=await f.locator('#wk-body').innerText();assert.match(body,/정량평가/);
 const lines=()=>f.locator('.wk-line').evaluateAll(l=>l.map(x=>(x.classList.contains('old')?'작년 ':'올해 ')+x.querySelector('textarea').value));console.log(await lines());
 assert.ok((await lines()).includes('올해 학예회 운영(1부 합창, 2부 연극)'));assert.ok((await lines()).includes('올해 AI 활용 수업 연수 이수(30시간)'));assert.ok((await lines()).includes('작년 독서 교육 강화'));
 await f.locator('.wk-line.old',{has:f.locator('[data-wk-keep]')}).first().locator('[data-wk-keep]').click();assert.ok((await lines()).includes('올해 독서 교육 강화'));
 await f.locator('.wk-line.old [data-wk-delline]').first().click();const n=(await lines()).length;await f.click('[data-wk-self]');await toast('새로 넣을 기록이 없어요');assert.equal((await lines()).length,n,'뺀 문장은 다시 생기지 않는다');
 await f.locator('[data-wk-pick]').first().click();assert.match(await f.locator('#wk-body').innerText(),/10점 · 1개 더 골라 주세요/);
 await f.evaluate(()=>{window._cp='';navigator.clipboard.writeText=async t=>{window._cp=t;};});await f.click('[data-wk-copyall]');const cp=await f.evaluate(()=>window._cp);assert.match(cp,/가\. 학습지도\n○ 학습지도 추진 목표\n- 독서 교육 강화/);assert.match(cp,/연간 연수 이수 실적: 30시간 이수/);assert.doesNotMatch(cp,/담임 여부/);
 await page.screenshot({path:OUT+'/7-self.png'});
 // 7) 좁은 화면에서 넘치지 않는지
 for(const [w,hh,k] of [[768,1024,'tablet'],[390,844,'phone']]){await page.setViewportSize({width:w,height:hh});for(const t of ['jobs','logs','files','self','scan','job']){
   if(t==='scan'){await go('files');await f.click('[data-wk-scan=""]');await f.waitForSelector('.wk-srow');}else if(t==='job'){await go('jobs');await f.locator('[data-wk-job]').first().click();}else await go(t);await page.waitForTimeout(150);
   const over=await f.evaluate(()=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll('#work-host *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1;}).slice(0,3).map(e=>e.className||e.tagName);});await shot('8-'+k+'-'+t);assert.deepEqual(over,[],k+' '+t+' 넘침');if(t==='files')assert.ok((await f.locator('.wk-file').first().boundingBox()).height<170,k+' 문서 카드가 비어 보이지 않는다');if(t==='scan')await f.click('[data-wk-stop]');}}
 console.log('저장 안내:',await f.locator('#wk-status').innerText());
 // 8) 실제 파일
 if(process.argv.length>2){await page.setViewportSize({width:1180,height:820});await go('files');await f.setInputFiles('.ev-actions [data-wk-up]',process.argv.slice(2));await f.waitForSelector('.wk-srow');console.log('실제 파일:',await f.locator('.wk-srow').count());await shot('9-real-scan');
  await f.click('[data-wk-put]');await toast('개를 넣었어요');await go('jobs');console.log('실제 알림:',(await f.locator('.wk-alert').allInnerTexts()).map(x=>x.replace(/\n/g,' ')).join('\n  '));await shot('9-real-alerts');}
 assert.deepEqual(errs,[]);await b.close();console.log('통과');
})().catch(e=>{console.error(e);process.exit(1);});
