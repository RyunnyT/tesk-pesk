// 학생 관찰: 다섯 지문으로 날짜마다 적기, 지우기, 반 전체 판, 학부모 상담 자료. 예시 학급의 지어낸 기록만 쓴다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/watch';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'}),errs=[];
 try{
 page.on('pageerror',e=>errs.push(e.message));page.setDefaultTimeout(8000);
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():/jszip/i.test(r.request().url())?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(require.resolve('jszip/dist/jszip.min.js'))}):r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskWatch&&window.TeskClass&&typeof goPage==='function',null,{timeout:40000});await f.waitForFunction(()=>_peskUnsubs.length>0,null,{timeout:30000});await page.waitForTimeout(300);
 const ev=(fn,a)=>f.evaluate(fn,a),shot=n=>page.screenshot({path:`${OUT}/${n}.png`,timeout:20000}),ok=n=>console.log('PASS',n),box=f.locator('#tw-box'),txt=()=>box.innerText();
 await ev(()=>{const t=TeskWork.api.today(),ago=n=>WorkCore.add(t,-n);window.T=t;window.saved=[];
  _fsSetDoc=async(r,v,o)=>{if(!/peer-support/.test(r.path))return;saved.push({path:r.path,v,o});if(window.broken)throw new Error('끊김');};
  _fsGetDocs=async r=>({docs:/peer-support\/watch/.test(r.path)?[{id:'1',data:()=>({studentNum:1,days:{[ago(40)]:{'peer.mate':2,'teen.home':1}}})},{id:'2',data:()=>({studentNum:2,days:{[ago(20)]:{'peer.mate':4},[ago(1)]:{'peer.mate':1}}})}]:[]});
  save('tesk-observations',[{id:'o1',date:ago(2),text:students[0].name+'이 '+students[2].name+'과 말다툼함',types:['verbal'],students:[{num:1,role:'involved'},{num:3,role:'involved'}]}]);TeskObservations.reload();
  records={1:{year:WorkCore.schoolYear(t),name:students[0].name,fields:{},notes:[{id:'n1',date:ago(3),areaTags:['comprehensive'],text:students[1].name+'에게 먼저 다가가 도와줌'}]}};save('tesk-records',records);openStudentRecord(1);});
 // 1) 글쓰기와 생활 체크는 학생 기록에 없다. 친구 관계와 관찰이 먼저 보인다
 await f.waitForFunction(()=>document.querySelectorAll('#tw-box .tw-list li').length===11);const all=await f.locator('#page-report').innerText();assert.doesNotMatch(all,/글쓰기|생활 체크/);
 assert.ok(all.indexOf('👫 친구 관계')<all.indexOf('👀 관찰')&&all.indexOf('👀 관찰')<all.indexOf('살펴볼 점'));assert.match(await txt(),/어울리고 싶어 하지만/);await shot('1-one');ok('자리와 뺀 것');
 // 2) 지문 다섯 개, 오늘 날짜로 적기, 지난 기록, 다시 누르면 지우기
 await box.locator('[data-tw-open="peer.mate"]').click();assert.equal(await box.locator('.tw-say button').count(),5);assert.match(await box.locator('.tw-past').innerText(),/어울리고 싶어 하지만/);await box.scrollIntoViewIfNeeded();await shot('2-open');
 await box.locator('[data-tw-set="peer.mate:4"]').click();await f.waitForFunction(()=>saved.length===1);
 assert.deepEqual(await ev(()=>[saved[0].path.endsWith('peer-support/watch/entries/1'),saved[0].v.days[T],saved[0].o.merge]),[true,{'peer.mate':4},true]);assert.equal(await box.locator('[data-tw-set="peer.mate:4"]').getAttribute('aria-pressed'),'true');assert.match(await f.locator('#cl-timeline').innerText(),/관찰 항목[\s\S]*어울리는 친구: 늘 함께하는/);
 await box.locator('[data-tw-set="peer.mate:4"]').click();await f.waitForFunction(()=>saved.length===2);assert.equal(await ev(()=>saved[1].v.days[T]['peer.mate']),0);assert.equal(await ev(()=>!!TeskWatch.daysOf(1)[T]),false);await box.locator('[data-tw-set="peer.mate:4"]').click();ok('적기와 지우기');
 // 3) 지난 날짜로 적기, 사춘기, 알림, 저장 실패면 되돌린다
 await box.locator('[data-tw-area=teen]').click();assert.equal(await box.locator('.tw-list li').count(),11);const past=await ev(()=>WorkCore.add(T,-3));await box.locator('[data-tw-date]').fill(past);await box.locator('[data-tw-open="teen.self"]').click();await box.locator('[data-tw-set="teen.self:1"]').click();
 assert.match(await box.locator('.tw-warn').innerText(),/Wee클래스/);assert.equal(await ev(d=>TeskWatch.daysOf(1)[d]['teen.self'],past),1);await shot('3-teen');
 await ev(()=>{window.broken=true;});await box.locator('[data-tw-set="teen.self:5"]').click();await f.waitForFunction(d=>TeskWatch.daysOf(1)[d]['teen.self']===1,past);await f.waitForFunction(()=>/저장하지 못했어요/.test(document.body.innerText));await ev(()=>{window.broken=false;});
 await ev(()=>openStudentRecord(2));assert.equal(await box.locator('[data-tw-date]').inputValue(),await ev(()=>T),'다른 학생으로 가면 오늘로 돌아온다');await ev(()=>openStudentRecord(1));ok('날짜, 사춘기, 되돌리기');
 // 4) 학부모 상담 자료
 await box.locator('[data-tw-meet]').click();const sheet=f.locator('.pm-sheet');await sheet.waitFor();assert.match(await sheet.locator('.pm-mine').innerText(),/집에 가기 싫다는 말/);
 const part=k=>sheet.locator(`[data-part=${k}] textarea`).inputValue();assert.match(await part('good'),/친구에게 먼저 다가가/);assert.match(await part('peer'),/어울리는 친구[\s\S]*친구와 말다툼/);assert.match(await part('teen'),/나를 보는 마음/);assert.doesNotMatch(await part('teen'),/집에 가기/);
 for(const k of ['good','peer','teen','ask','home'])for(const n of await ev(()=>students.slice(1).map(s=>s.name)))assert.ok(!(await part(k)).includes(n),k+n);
 assert.equal(await sheet.locator('[data-part=study] input').isChecked(),false);await sheet.locator('[data-part=peer] textarea').fill('친구와 잘 지내요');await sheet.locator('[data-part=teen] input').uncheck();await ev(()=>{navigator.clipboard.writeText=async t=>{window.copied=t;};});await sheet.locator('[data-cp]').click();
 const t=await ev(()=>copied);assert.match(t,/2\. 친구 관계\n  - 친구와 잘 지내요\n\n3\. 부모님께 여쭐 것/);assert.doesNotMatch(t,/사춘기에 보이는|확인 필요/);await sheet.locator('[data-part=teen] input').check();await shot('4-parent');
 const [dl]=await Promise.all([page.waitForEvent('download'),sheet.locator('[data-dl]').click()]);assert.match(dl.suggestedFilename(),/학부모상담자료\.hwpx$/);
 await sheet.locator('[data-log]').click();assert.equal(await f.inputValue('#counsel-type'),'학부모 상담');assert.match(await f.inputValue('#counsel-text-input'),/부모님 말씀/);assert.equal(await f.inputValue('#counsel-student'),'1');await shot('5-log');await ev(()=>closeModal('modal-new-counsel'));ok('학부모 상담 자료');
 // 5) 반 전체 표, 이번 주 챙길 아이, 반 전체 판
 await ev(()=>{goPage('report');showFileTab('rep','all');});const tb=f.locator('#report-content');assert.doesNotMatch(await tb.innerText(),/글쓰기|생활/);assert.match(await tb.locator('[data-report-row="2"]').innerText(),/살펴볼 것 1/);await tb.locator('[data-report-filter=watch]').click();assert.equal(await tb.locator('[data-report-row]').count(),2);await shot('6-all');await tb.locator('[data-report-filter=all]').click();
 await ev(()=>showFileTab('rep','week'));assert.match(await f.locator('#cl-week').innerText(),/어울리는 친구: 늘 함께하는[\s\S]*→ 거의 혼자/);
 await ev(()=>{showFileTab('rep','friends');});await f.getByRole('button',{name:'내가 본 모습'}).click();assert.equal(await f.locator('[data-tf-quick^="3:"]').count(),5);await shot('7-look');await f.selectOption('[data-tw-item]','teen.sleep');assert.equal(await f.locator('.tw-five').count(),24);
 const n=await ev(()=>saved.length);await f.locator('[data-tw-board="3:2"]').click();await f.waitForFunction(k=>saved.length===k+1,n);assert.equal(await f.locator('[data-tw-board="3:2"]').getAttribute('aria-pressed'),'true');await shot('8-board');ok('반 전체');
 // 6) 백업과 되살리기, 작은 화면
 const bk=await ev(async()=>{const a=await TeskWatch.exportAll();await TeskWatch.restoreAll(a);return [Object.keys(a),saved.at(-1).path.endsWith('/2'),saved.at(-1).o];});assert.deepEqual(bk,[['1','2'],true,undefined].map(x=>x===undefined?null:x).map((x,i)=>i===2?bk[2]:x));
 for(const [w,h] of [[768,1024],[390,844]]){await page.setViewportSize({width:w,height:h});for(const t of ['one','all','friends']){await ev(t=>{goPage('report');showFileTab('rep',t);},t);await page.waitForTimeout(150);assert.ok(await ev(()=>document.documentElement.scrollWidth<=innerWidth+1),w+t);if(t==='one')await box.scrollIntoViewIfNeeded();if(w===390)await shot(`9-${w}-${t}`);}
  await ev(()=>{openStudentRecord(1);return TeskClass.meeting(1);});assert.ok(await ev(()=>{const r=document.querySelector('.pm-sheet').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;}));if(w===390)await shot(`9-${w}-parent`);await page.keyboard.press('Escape');}ok('백업과 작은 화면');
 assert.deepEqual(errs,[]);console.log('통과');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
