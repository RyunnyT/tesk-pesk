// 학생 기록 화면 시험: 한 학생의 기록과 문장이 한 화면에 있고, 같은 문장을 두 번 쓰지 않는다. 예시 학급의 지어낸 기록만 쓴다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),JSZip=require('jszip');
const PORT=process.env.PORT||8765,OUT='output/student-record';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errs=[];
 try{
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(8000);
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():/jszip/i.test(r.request().url())?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(require.resolve('jszip/dist/jszip.min.js'))}):r.abort());
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskClass&&window.TeskUI&&typeof goPage==='function',null,{timeout:40000});
 await f.waitForFunction(()=>_peskUnsubs.length>0,null,{timeout:30000});await page.waitForTimeout(300);
 const shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),txt=s=>f.locator(s).innerText(),val=s=>f.inputValue(s),ev=(fn,a)=>f.evaluate(fn,a),ok=n=>console.log('PASS',n);
 const confirm=async()=>f.locator('#app-form-submit').click();
 await ev(()=>{
  const t=TeskWork.api.today(),add=WorkCore.add,y=WorkCore.schoolYear(t),sem=EvalCore.semOf(t),nm=n=>students.find(s=>s.num===n).name;
  records={1:{year:y,name:nm(1),fields:{comprehensive:'맡은 일을 끝까지 함.',subj_math:'예전 수학 글임.',subj_music:'예전 음악 글임.'},notes:[
   {id:'a1',date:add(t,-5),areaTags:['subj_math'],text:'분수를 친구에게 설명함',createdAt:1},{id:'a2',date:add(t,-3),areaTags:['comprehensive'],text:'넘어진 친구를 일으켜 줌',createdAt:2}]}};save('tesk-records',records);
  counselRecords=[{id:'c1',studentNum:1,studentName:nm(1),type:'교우관계',content:'비밀상담내용',date:add(t,-9),schemaVersion:2}];
  friendData=[{studentNum:1,studentName:nm(1),roundId:'round-1',aspire:[2]}];
  const mk=(id,subj,element)=>EvalCore.normalizeItem({id,year:y,sem,subj,element,when:'',levels:[{k:'h',label:'잘함'},{k:'l',label:'노력 필요'}],phrases:[{id:'p1',btn:'설명함',text:'풀이 과정을 설명함.'}]});
  TeskEvals.store().put('items-'+y,{kind:'items',year:y,entries:{a:mk('a','수학','분수의 덧셈'),b:mk('b','국어','인물의 마음')}});
  TeskEvals.store().put('round-1',{kind:'round',year:y,meta:{id:'round-1',itemId:'a',date:add(t,-1)},entries:Object.fromEntries(students.filter(s=>s.num<=20).map(s=>[s.num,{l:'h',p:['p1'],nm:s.name}]))});
 });

 // 1) 옛 메뉴 이름으로 와도 새 자리로 간다
 for(const [old,tab] of [['records','one'],['friends','friends']]){await ev(x=>goPage(x),old);assert.equal(await ev(k=>repTabOpen(k),tab),true,old);}
 await ev(()=>goPage('ai-assist'));assert.equal(await f.locator('#page-work.active #work-write').isVisible(),true);
 assert.deepEqual(await ev(()=>[...document.querySelectorAll('.sidebar .nav-item[data-page]')].map(n=>n.dataset.page)),['home','students','checklist','links','economy','adventure','writing','exam','literacy','evals','counsel','report','work','workspace']);
 assert.equal(await ev(()=>['page-records','page-friends','page-ai-assist'].filter(i=>document.getElementById(i)).length),0);ok('옛 메뉴 이름과 새 메뉴 14개');

 // 2) 한 화면에 기록과 문장이 함께 있다
 await ev(()=>openStudentRecord(1));
 const line=await txt('#cl-timeline');for(const w of ['분수를 친구에게 설명함','넘어진 친구를 일으켜 줌','수학 · 분수의 덧셈','교우관계'])assert.ok(line.includes(w),w);
 assert.match(await txt('#sr-head'),/1\. /);assert.equal(await val('#rf-comprehensive'),'맡은 일을 끝까지 함.');
 assert.equal(await f.locator('.record-textarea').count(),3);assert.equal(await f.locator('#report-detail').isVisible()&&await f.locator('#record-subjects').isVisible(),true);await shot('1-one');ok('기록과 문장이 한 화면');

 // 3) 기록 적기 → 고치기(옛 과목 표시는 남는다) → 지우기
 await f.fill('#note-text-inp','  ');await f.click('#note-add-btn');assert.equal(await ev(()=>records[1].notes.length),2);
 await f.fill('#note-text-inp','학급 회의에서 친구 의견을 끝까지 들음');await f.waitForFunction(()=>document.querySelector('.note-input-tag[value=cea_auto_club]').checked);await f.click('#note-add-btn');
 assert.equal(await val('#note-text-inp'),'');assert.match(await txt('#cl-timeline'),/학급 회의에서 친구 의견을/);assert.match(await txt('#record-notes-panel'),/2개/);
 await f.locator('#cl-timeline .ev-link',{hasText:'수학'}).last().click();
 if(await f.locator('#page-evals.active').count()){await ev(()=>openStudentRecord(1));await ev(()=>editNote('a1'));}
 assert.equal(await val('#note-text-inp'),'분수를 친구에게 설명함');await f.fill('#note-text-inp','분수를 친구에게 그림으로 설명함');await f.click('#note-add-btn');
 assert.deepEqual(await ev(()=>{const n=records[1].notes.find(x=>x.id==='a1');return [n.text,n.areaTags];}),['분수를 친구에게 그림으로 설명함',['subj_math']]);
 const last=await ev(()=>records[1].notes.at(-1).id);await ev(id=>editNote(id),last);await f.locator('#record-notes-panel .danger').click();await confirm();await f.waitForFunction(()=>records[1].notes.length===2);
 assert.doesNotMatch(await txt('#cl-timeline'),/학급 회의에서 친구 의견을/);ok('기록 적기, 고치기, 지우기');

 // 4) 과목 문장은 과정평가 문장 하나뿐이다. 여기서 고치면 과정평가도 바뀐다
 const sub=f.locator('#record-subjects');assert.match(await sub.innerText(),/체크한 기록이 없는 과목: 국어/);
 await sub.locator('[data-es-make="수학"]').click();const made=await sub.locator('[data-es-text="수학"]').inputValue();assert.match(made,/풀이 과정을 설명함/);
 await sub.locator('[data-es-text="수학"]').fill('분수의 덧셈을 그림으로 설명함.');await sub.locator('[data-es-text="수학"]').blur();
 const saved=()=>ev(()=>TeskEvals.store().list('text').map(d=>[d.meta.subj,d.entries[1]?.t,d.entries[1]?.src]));
 assert.deepEqual(await saved(),[['수학','분수의 덧셈을 그림으로 설명함.','edit']]);assert.deepEqual(await ev(()=>TeskEvals.api.sentences(1)),[{subj:'수학',text:'분수의 덧셈을 그림으로 설명함.'}]);
 await ev(()=>TeskEvals.api.go('text','a'));await f.waitForFunction(()=>[...document.querySelectorAll('#evals-host textarea')].some(t=>t.value==='분수의 덧셈을 그림으로 설명함.'));
 // 예전에 쓴 과목 글은 지우지 않고, 원하면 과목 문장으로 옮긴다. 되돌릴 수도 있다
 await ev(()=>openStudentRecord(1));await sub.locator('[data-subj="수학"] summary').click();assert.match(await sub.locator('[data-subj="수학"]').innerText(),/예전 수학 글임/);
 await sub.locator('[data-es-old="수학"]').click();assert.equal(await sub.locator('[data-es-text="수학"]').inputValue(),'예전 수학 글임.');assert.equal(await ev(()=>records[1].fields.subj_math),'예전 수학 글임.');
 await sub.locator('[data-es-prev="수학"]').click();assert.equal(await sub.locator('[data-es-text="수학"]').inputValue(),'분수의 덧셈을 그림으로 설명함.');
 assert.match(await sub.innerText(),/예전에 쓴 과목 글[\s\S]*음악/);await sub.scrollIntoViewIfNeeded();await shot('2-subjects');ok('과목 문장은 한 곳, 예전 글은 그대로');

 // 5) 복사·받기에 과목 문장이 한 번만 들어간다
 const plain=await ev(()=>_buildRecordPlainText(1));assert.equal(plain.split('▶ 수학').length,2);assert.match(plain,/분수의 덧셈을 그림으로/);assert.doesNotMatch(plain,/예전 수학 글임/);assert.match(plain,/예전 음악 글임/);
 const [dl]=await Promise.all([page.waitForEvent('download'),ev(()=>{exportClassRecordsXlsx();})]);const sheet=await (await JSZip.loadAsync(fs.readFileSync(await dl.path()))).file('xl/worksheets/sheet1.xml').async('string');
 for(const w of ['맡은 일을 끝까지 함.','분수의 덧셈을 그림으로 설명함.','예전 음악 글임.'])assert.ok(sheet.includes(w),w);ok('엑셀과 한글로 받기');

 // 6) AI 초안: 관찰이 있어야 행동특성을 쓰고, 상담·친구관계는 보내지 않는다
 await ev(()=>{settings.aiNotice={version:1,at:'2026-12-29'};window._p='';window._json=callTeachAIJson;callTeachAIJson=async p=>{window._p=p;return {comprehensive:[{text:'넘어진 친구를 도움.',refs:['E1','E2','E3','E4']}],subj_math:[{text:'과목 문장임.',refs:['E1','E2']}]};};});
 await f.click('#record-draft-btn');await f.waitForFunction(()=>records[1]?.aiDraft);const prompt=await ev(()=>window._p);
 assert.match(prompt,/넘어진 친구를/);assert.doesNotMatch(prompt,/비밀상담내용|교우관계|수학 영역/);assert.deepEqual(await ev(()=>Object.keys(records[1].aiDraft.values)),['comprehensive']);
 assert.equal(await val('#rf-comprehensive'),'맡은 일을 끝까지 함.','확인 전에는 문장을 바꾸지 않는다');await f.locator('.record-draft-review').scrollIntoViewIfNeeded();await shot('3-draft');
 assert.equal(await ev(async()=>{window._p='';records[2]={year:RecordCheck.schoolYear(),name:students[1].name,fields:{},notes:[]};return (await TeskInsights.generateRecordsBatch([2],false))[0].status;}),'skip','관찰이 없으면 AI 를 부르지 않는다');assert.equal(await ev(()=>window._p),'');
 await ev(()=>{callTeachAIJson=window._json;});ok('AI 초안 규칙');

 // 7) 비우기는 세 영역만. 적은 기록과 예전 과목 글, 과목 문장은 남는다
 await f.locator('.sr-write .sr-more summary').click();await f.locator('.sr-write .sr-more button',{hasText:'문장'}).last().click();await confirm();await f.waitForFunction(()=>!records[1].fields.comprehensive);
 assert.deepEqual(await ev(()=>[records[1].fields.subj_math,records[1].notes.length,TeskEvals.api.sentences(1).length]),['예전 수학 글임.',2,1]);
 await ev(()=>toggleRecordHistory(true));await f.locator('#record-history-panel button').first().click();await confirm();await f.waitForFunction(()=>records[1].fields.comprehensive==='맡은 일을 끝까지 함.');ok('비우기와 되돌리기');

 // 8) 앞뒤 학생으로 넘기기, 반 전체 표, 학기말 정리
 await f.locator('.sr-step').last().click();assert.match(await txt('#sr-head h2'),/^2\./);await f.locator('.sr-step').first().click();assert.match(await txt('#sr-head h2'),/^1\./);
 await f.click('[data-ftab=all]');assert.equal(await f.locator('[data-report-row]').count(),24);await shot('4-all');await f.locator('[data-report-row="4"]').focus();await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await f.waitForFunction(()=>repTabOpen('one')&&Number(selectedRecordStudent)===5);
 await f.click('[data-ftab=finish]');assert.match(await txt('#cl-finish'),/과목 문장 끝/);const row=f.locator('.cl-table tbody tr').first();assert.match(await row.innerText(),/1\/2/);assert.equal(await row.locator('.cl-cell').first().innerText(),'◐');
 await f.check('[data-cl-open]');assert.equal(await f.locator('.cl-table tbody tr').count(),24);await shot('5-finish');await f.locator('[data-cl-rec="1:comprehensive"]').click();assert.equal(await ev(()=>document.activeElement.id),'rf-comprehensive');ok('넘기기, 반 전체, 학기말 정리');

 // 9) 기간 고르기는 「2026. 1. 2.」 모양의 글 날짜도 거른다
 await ev(()=>{writings=[{id:'w9',studentNum:1,studentName:students[0].name,title:'아주 옛 글',content:'옛날 글',date:'2026. 1. 2.'}];openStudentRecord(1);});assert.match(await txt('#report-detail'),/글쓰기 2편/);
 await f.selectOption('#report-period','d28');assert.match(await txt('#report-detail'),/글쓰기 1편/);await f.selectOption('#report-period','all');ok('기간 고르기');
 // 9-1) 글쓰기는 한 줄, 날짜순 기록에는 없고, 「이 글 쓰기」를 누른 글만 AI가 읽는다
 const now=await ev(()=>TeskWork.api.today());
 await ev(d=>{writings.push({id:'w10',studentNum:1,studentName:students[0].name,title:'나의 꿈',content:'나는 수의사가 되어 다친 동물을 돕고 싶다.',date:d});openStudentRecord(1);},now);
 assert.doesNotMatch(await txt('#cl-timeline'),/글쓰기|나의 꿈/);assert.match(await txt('#rp-writing summary >> nth=0'),/글쓰기 \d편[\s\S]*최근 「/);assert.equal(await f.getByText('✏️ 글쓰기').count(),1);
 assert.equal(await ev(()=>collectStudentSignals(1).fullCtx.join().includes('수의사')||JSON.stringify(buildReportOpinionInput(students[0])).includes('수의사')||TeskInsights.evidenceOf(1).some(i=>i.kind==='writing'&&i.on)),false);
 await f.locator('#rp-writing > summary').click();await f.locator('#rp-writing li',{hasText:'나의 꿈'}).getByRole('button',{name:'이 글 쓰기'}).click();
 assert.equal(await f.locator('#rp-writing li',{hasText:'나의 꿈'}).getByRole('button',{name:'✓ 쓰는 글'}).count(),1);await f.locator('#rp-writing').scrollIntoViewIfNeeded();await shot('6-writing');
 assert.equal(await ev(()=>collectStudentSignals(1).fullCtx.join().includes('수의사')&&JSON.stringify(buildReportOpinionInput(students[0])).includes('수의사')&&records[1].evidencePicks['writing:w10']),true);
 await f.locator('#rp-writing li',{hasText:'나의 꿈'}).getByRole('button',{name:'✓ 쓰는 글'}).click();assert.equal(await ev(()=>!!records[1].evidencePicks),false);ok('글쓰기 한 줄과 고른 글');

 // 10) 문서 쓰기: 쓰던 글이 다른 탭을 다녀와도 남고, 작은 화면에서 넘치지 않는다
 await ev(()=>{goPage('ai-assist');switchAiTab(0);});await f.fill('#gm-title','쓰던 제목');await ev(()=>TeskWork.show('jobs'));assert.equal(await f.locator('#work-write').isVisible(),false);await ev(()=>TeskWork.write());assert.equal(await val('#gm-title'),'쓰던 제목');await shot('6-write');
 for(const [w,h] of [[768,1024],[390,844]]){await page.setViewportSize({width:w,height:h});for(const t of ['one','all','observe','friends','week','finish','write','plan']){
  await ev(t=>{if(t==='write'||t==='plan')TeskWork.show(t);else{_setFileTab('rep',t);goPage('report');}},t);await page.waitForTimeout(150);
  assert.ok(await ev(()=>document.documentElement.scrollWidth<=innerWidth+1),w+' '+t+' 넘침');await shot('7-'+w+'-'+t);}}
 ok('문서 쓰기와 작은 화면');
 await ev(()=>{students=[];_setFileTab('rep','one');goPage('report');});assert.equal(await f.locator('#sr-body').isVisible(),false);
 assert.deepEqual(errs,[]);console.log('통과');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
