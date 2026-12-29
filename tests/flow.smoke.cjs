// 1년 흐름도 화면 시험: 압축 파일·폴더·엑셀 넣기 → 확인 → 지도 → 빼기·확정·고치기·직접 적기 → 업무 분류 → 인쇄 → 좁은 화면. 자료는 모두 지어낸 것이다(flow-fixture.cjs).
// 저장소 맨 위에서 python -m http.server 8765 를 켠 뒤 PORT=8765 node tests/flow.smoke.cjs. 엣지가 없으면 기본 크로미움으로 연다.
const {chromium}=require('playwright'),fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),JSZip=require('jszip'),{hwp,table,para}=require('./hwp-fixture.cjs'),{DOCS,CAL_LAST,CAL_NEXT}=require('./flow-fixture.cjs');
const PORT=process.env.PORT||8765,OUT='output/flow',SECRET='이글은서버로가면안돼요';fs.mkdirSync(OUT,{recursive:true});
const doc=(text,rows)=>hwp(Buffer.concat([...text.split('\n').map(l=>para(0,l)),...(rows?[table(rows.flatMap((r,i)=>r.map((c,j)=>[i,j,c])))]:[])]));
/* 한글 윈도우가 만드는 것과 같은 압축 파일: 이름은 CP949, 시각은 그 컴퓨터의 시각 */
const CP=new Map();{const d=new TextDecoder('euc-kr');for(let a=0xB0;a<0xC9;a++)for(let b=0xA1;b<0xFF;b++)CP.set(d.decode(Uint8Array.of(a,b)),[a,b]);}
const cp949=s=>Buffer.from([...s].flatMap(c=>c.charCodeAt(0)<128?[c.charCodeAt(0)]:CP.get(c)));
function zip(files){
 const L=[],D=[];let at=0;
 for(const [name,body,date] of files){const n=cp949(name),[y,m,d]=date.split('-').map(Number),h=Buffer.alloc(26);h.writeUInt16LE(20,0);h.writeUInt16LE(10<<11,6);h.writeUInt16LE((y-1980)<<9|m<<5|d,8);h.writeUInt32LE(zlib.crc32(body),10);h.writeUInt32LE(body.length,14);h.writeUInt32LE(body.length,18);h.writeUInt16LE(n.length,22);
  L.push(Buffer.from('PK\x03\x04','latin1'),h,n,body);const t=Buffer.alloc(14);t.writeUInt32LE(at,10);D.push(Buffer.from('PK\x01\x02\x14\x00','latin1'),h,t,n);at+=30+n.length+body.length;}
 const dir=Buffer.concat(D),e=Buffer.alloc(22);e.write('PK\x05\x06','latin1');e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(dir.length,12);e.writeUInt32LE(at,16);return Buffer.concat([...L,dir,e]);
}
async function xlsx({title,rows}){const z=new JSZip(),col=i=>String.fromCharCode(65+i);z.file('xl/workbook.xml',`<workbook><sheets><sheet name="${title}" sheetId="1" r:id="rId1"/></sheets></workbook>`);z.file('xl/_rels/workbook.xml.rels','<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>');z.file('xl/sharedStrings.xml','<sst/>');
 z.file('xl/worksheets/sheet1.xml',`<worksheet><sheetData>${rows.map((r,i)=>`<row r="${i+1}">${r.map((c,j)=>c?`<c r="${col(j)}${i+1}" t="inlineStr"><is><t>${c}</t></is></c>`:'').join('')}</row>`).join('')}</sheetData></worksheet>`);return z.generateAsync({type:'nodebuffer'});}
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}).catch(()=>chromium.launch({headless:true})),ctx=await b.newContext({viewport:{width:1180,height:820},reducedMotion:'reduce'}),page=await ctx.newPage(),errs=[],sent=[];
 await page.clock.setFixedTime(new Date('2027-01-05T10:00:00'));page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await ctx.route('**/*',r=>/^(http:\/\/(127|localhost)|data|blob|about)/.test(r.request().url())?r.continue():(sent.push(r.request().url()+' '+(r.request().postData()||'')),r.abort()));
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);
 const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskWork&&window.TeskFlow&&window.TeskUI&&typeof goPage==='function',null,{timeout:30000});
 page.setDefaultTimeout(8000);const shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),toast=t=>f.waitForFunction(x=>document.body.innerText.includes(x),t,{timeout:20000}),body=()=>f.locator('#wk-body').innerText();
 const rowOf=t=>f.locator('.fl-row',{hasText:t}),store=()=>f.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^tesk-work:/.test(k))o[k.split(':').pop()]=JSON.parse(localStorage.getItem(k));}return o;}),rows=async(d,k)=>Object.entries((await store())[d]?.entries||{}).filter(([,v])=>v.k===k&&!v.del).map(([id,v])=>({id,...v}));
 const panel=async k=>{if(await f.locator(`.fl-tab[data-fl-panel="${k}"]`).count())await f.click(`.fl-tab[data-fl-panel="${k}"]`);};
 await f.evaluate(()=>goPage('work'));await f.click('[data-wk-tab=flow]');assert.equal(await f.inputValue('[data-fl-year]'),'2027','1월에는 다음 학년도를 준비한다');assert.match(await body(),/2027학년도 흐름도가 아직 없어요/);await shot('1-empty');
 // 1) 압축 파일: 옛 글자표 이름, 앞 판, 학생 개인 문서, 명단에 있는 이름
 await f.click('.ev-empty [data-fl-panel=in]');assert.match(await body(),/이 컴퓨터에만/);await shot('2-in');
 const list=DOCS.map(d=>[d.path.replace(/\.pdf$/,'.hwp'),doc(d.text+(d.name.includes('최종')?'\n라. 준비물 신청: 김하늘·박 다온 학생 010-1234-5678 확인, 최가온 학생, 4. 24.(금)까지 신청\n'+SECRET:'')),d.modified]);
 list.push(['작년 업무/'+CAL_LAST.name,doc(CAL_LAST.text,CAL_LAST.tables[0].rows),'2026-03-03'],['작년 업무/읽지 못하는 문서.pdf',Buffer.from('그림'),'2026-05-01'],['작년 업무/사진.jpg',Buffer.from('AAAA'),'2026-05-08']);
 await f.setInputFiles('.fl-panel [data-fl-up][accept]',{name:'작년 업무.zip',mimeType:'application/zip',buffer:zip(list)});await f.waitForSelector('[data-fl-who]',{timeout:30000});let t=await body();
 // 올해 학년과 맡은 업무를 고르면 넣어 둔 문서에서 추천한다
 assert.match(t,/2027학년도에 맡은 일을 골라 주세요/);assert.match(t,/체육·스포츠클럽 문서 \d/,'문서에 나온 업무를 먼저 보인다');
 await f.click('[data-fl-grade="4"]');t=await body();assert.match(t,/4학년이 하는 일[\s\S]*학생 건강검진[\s\S]*생존수영[\s\S]*학교마다 달라요/);assert.doesNotMatch(t,/중학교 배정/);
 await f.click('[data-fl-duty=sport]');assert.equal(await f.getAttribute('[data-fl-duty=sport]','aria-pressed'),'true');await f.fill('[data-wk-form=flOwn] input','우리 학교 텃밭');await f.click('[data-wk-form=flOwn] button');assert.match(await body(),/우리 학교 텃밭/);await shot('2b-who');
 await f.click('[data-fl-who]');await f.waitForSelector('[data-fl-put]');t=await body();
 assert.match(t,/맡은 일: 4학년 담임, 체육·스포츠클럽, 우리 학교 텃밭/);assert.match(t,/4학년이 하는 일 가운데 고른 문서에 없는 것: [\s\S]*학생 건강검진/);
 const won=n=>f.evaluate(n=>[...document.querySelectorAll('.fl-iw')].filter(e=>e.querySelector('[data-fl-rn]').value.includes(n)).map(e=>[e.querySelector('[data-fl-won]').checked,!!e.closest('.fl-rest')]),n);
 assert.deepEqual(await won('체육대회'),[[true,false]],'맡은 업무는 추천해 켜 둔다');assert.deepEqual(await won('50주년'),[[false,true]],'한 해만 한 일은 추천하지 않는다');assert.ok((await won('자기실적'))[0][0],'교사라면 해마다 하는 일은 켜 둔다');
 await f.locator('.fl-iw',{has:f.locator('input[value="체육대회"]')}).locator('[data-fl-won]').click();assert.deepEqual(await won('체육대회'),[[false,false]],'업무째 뺀다');
 await page.screenshot({path:OUT+'/2c-pick.png'});await f.click('[data-fl-all="1"]');assert.ok((await won('')).every(x=>x[0]));t=await body();
 assert.match(t,/지도에 넣을 업무를 골라 주세요/);assert.match(t,/2026학년도 학사일정표\.hwp/,'옛 글자표로 적힌 이름도 읽는다');await f.locator('.fl-off summary').first().click();t=await body();assert.match(t,/체육대회 운영 계획\(초안\)\.hwp[\s\S]*앞 판이라 뺐어요/);assert.match(t,/학교폭력 사안 조사 보고서[\s\S]*개인의 일이 담긴 문서/);assert.match(t,/글을 읽지 못한 파일 1개/);assert.doesNotMatch(t,/사진\.jpg/);
 await page.screenshot({path:OUT+'/3-review.png'});console.log(t.split('\n').slice(0,8).join(' / '));
 await f.click('[data-fl-put]');await toast('지도에 넣었어요');await shot('4-ask');
 // 2) 지도: 같은 주 같은 요일, 행사에 맞춘 기안, 쉬는 날 알림
 const D=()=>f.evaluate(()=>{const d=TeskFlow.data();return d.mine.map(r=>({id:r.id,date:r.date,name:r.name,title:r.title,kind:r.item.kind,ok:r.ok,g:r.g,line:r.item.line,rest:r.rest?.why||'',why:r.why,rule:r.rule,dup:!!r.dup,hid:r.item.hid}));});
 let m=await D();const ev=m.find(r=>r.name.includes('체육대회')&&r.kind==='event'&&r.date.slice(5,7)==='05'&&!/점검|협의/.test(r.title)),dr=m.find(r=>r.name.includes('체육대회')&&r.kind==='draft'&&r.rule==='anchor');
 assert.equal(ev.date,'2027-05-07');assert.equal(dr.date,'2027-04-15');assert.match(m.find(r=>/협의회/.test(r.title)).rest,/부처님/);
 // 3) 저장한 것: 글 전체와 원본, 문서 이름은 없다. 근거 문장의 이름과 전화번호는 가려진다
 let raw=JSON.stringify(await store());assert.ok(!raw.includes(SECRET),'문서 전체 글은 저장 자리에 없다');assert.ok(!/김하늘|박 ?다온|최가온|010-1234/.test(raw),'명단의 이름과 전화번호를 가린다');assert.match(raw,/준비물 신청: ○○○/);assert.ok(!raw.includes('.hwp'),'문서 이름도 올리지 않는다');assert.ok(!/사안 개요|사안 조사/.test(raw));
 const idb=await f.evaluate(()=>new Promise((ok,no)=>{const q=indexedDB.open('tesk-work');q.onerror=()=>no(q.error);q.onsuccess=()=>{const s=q.result.objectStoreNames[0],k=q.result.transaction(s).objectStore(s).getAllKeys();k.onsuccess=()=>ok(k.result.map(String));};}));
 assert.ok(idb.some(k=>k.includes('|hereText|')));assert.ok(!idb.some(k=>/\|(up|text|file)\|/.test(k)),'서버에 올릴 줄에 세우지 않는다');
 // 4) 확인해 주세요: 고른 묶음을 기억한다
 const ask=await f.locator('.fl-panel .fl-ask').count();console.log('확인할 업무',ask);if(ask){const name=await f.locator('.fl-ask b').first().innerText();await f.locator('.fl-ask').first().locator('[data-fl-group$="|once"]').click();await toast('올해만 한 일');assert.ok(Object.values((await store())['flow-rules'].entries).some(r=>r.g==='once'));assert.equal((await D()).find(r=>r.name===name)?.g??'once','once');}
 if(await f.locator('.fl-panel').count())await f.locator('.fl-tab[aria-expanded=true]').click();
 // 5) 올해 학사일정표(엑셀)를 따로 넣는다
 await f.click('.fl-head [data-fl-panel=in]');await f.setInputFiles('.fl-panel [data-fl-up][accept]',{name:CAL_NEXT.name,mimeType:'application/octet-stream',buffer:await xlsx(CAL_NEXT.tables[0])});await f.waitForSelector('[data-fl-put]');assert.equal(await f.inputValue('[data-fl-cy]'),'2027');assert.equal((await won('체육대회')).length,0,'행사계획표만 넣으면 업무를 다시 고르지 않는다');assert.match(await body(),/학교 일정을 지도에 넣을까요/);assert.match(await body(),/1학기 개학 3\/2/);await f.click('[data-fl-put]');await toast('지도에 넣었어요');
 const cals=await rows('flow-2027','m');assert.deepEqual(cals.map(c=>c.y).sort(),[2026,2027]);assert.equal(cals.find(c=>c.y===2027).open1,'2027-03-02');if(await f.locator('.fl-panel').count())await f.locator('.fl-tab[aria-expanded=true]').click();
 await f.click('[data-fl-month="2027-05"]');await page.waitForTimeout(500);await shot('5-map');t=await body();assert.match(t,/부처님/);assert.match(t,/5월[\s\S]*체육대회/);{const hs=await f.evaluate(()=>[...document.querySelectorAll('.fl-row')].map(e=>e.querySelector('b')?.innerText.trim()).filter(x=>x==='어린이날').length);assert.equal(hs,1,'공휴일은 한 번만 보인다');}
 // 6) 근거 문장, 확정, 날짜 고치기: 기안이 따라 움직인다
 await f.click(`[data-fl-open="${ev.id}"]`);assert.match(await f.locator('.fl-side').innerText(),/근거 · 2026년 5월 8일\(금\)[\s\S]*일시: 2026\. 5\. 8/);await shot('6-detail');
 await f.click('[data-fl-ok="1"]');await toast('확정했어요');assert.equal(await f.locator(`.fl-row.on .ok`).innerText(),'확정');await f.fill('[data-fl-i=set]','2027-05-14');await f.locator('[data-fl-i=set]').blur();await toast('5월 14일(금)로 바꿨어요');m=await D();assert.equal(m.find(r=>r.id===ev.id).date,'2027-05-14');assert.equal(m.find(r=>r.id===dr.id).date,'2027-04-22','행사 22일 전 기안도 따라간다');
 await f.click('.fl-side [data-fl-to=""]');await toast('옮겨 본 날로');assert.equal((await D()).find(r=>r.id===dr.id).date,'2027-04-15');
 await f.click('.fl-side [data-fl-doc]');await f.waitForSelector('#wk-view pre');assert.match(await f.locator('#wk-view pre').innerText(),new RegExp(SECRET),'이 컴퓨터에서는 글을 다시 본다');await page.keyboard.press('Escape');
 // 쉬는 날에 걸린 일정: 앞뒤 평일 권하기
 const meet=m.find(r=>/협의회/.test(r.title));await f.click(`[data-fl-open="${meet.id}"]`);assert.match(await f.locator('.fl-side').innerText(),/부처님[\s\S]*5월 12일\(수\)로[\s\S]*5월 14일\(금\)로/);await shot('7-holiday');await f.click('.fl-side [data-fl-to="2027-05-14"]');await toast('5월 14일(금)로');
 // 7) 빼기와 되돌리기, 다시 넣어도 살아나지 않는다
 const n=(await D()).length;await f.click(`[data-fl-hide="${dr.id}"]`);await toast('지도에서 뺐어요');assert.equal(await f.locator(`[data-fl-open="${dr.id}"]`).count(),0);
 await f.click('.fl-head [data-fl-panel=in]');await f.setInputFiles('.fl-panel [data-fl-up][accept]',{name:'다시.zip',mimeType:'application/zip',buffer:zip(list.map(([p,x,d])=>[p.replace(/\.hwp$/,' 사본.hwp'),x,d]))});await f.waitForSelector('[data-fl-put]',{timeout:30000});await f.click('[data-fl-put]');await toast('그대로 두었어요');assert.equal((await D()).length,n,'두 번 넣어도 늘지 않는다');assert.equal((await D()).find(r=>r.id===dr.id).hid,1);
 if(await f.locator('.fl-panel').count())await f.locator('.fl-tab[aria-expanded=true]').click();await panel('hid');await f.click(`[data-fl-back="${dr.id}"]`);await toast('되돌렸어요');await panel('hid');assert.equal(await f.locator(`[data-fl-open="${dr.id}"]`).count(),1);
 // 8) 업무 이름 고치기, 올해 맡지 않은 업무
 await panel('works');const w=f.locator('.fl-w',{has:f.locator('input[value*="스포츠클럽"]')}).first();await w.locator('[data-fl-w=name]').fill('스포츠클럽 리그');await w.locator('[data-fl-w=name]').blur();await toast('이름을 고쳤어요');await shot('8-works');
 const club=(await D()).filter(r=>r.name==='스포츠클럽 리그');assert.ok(club.length);assert.ok(Object.values((await store())['flow-rules'].entries).some(r=>r.name==='스포츠클럽 리그'));
 const off=f.locator('.fl-w',{has:f.locator('input[value="스포츠클럽 리그"]')}).locator('[data-fl-w=off]');if(await off.count()){await off.uncheck();assert.match(await body(),/올해 맡지 않은 업무 \d+개/);await f.locator('.fl-w',{has:f.locator('input[value="스포츠클럽 리그"]')}).locator('[data-fl-w=off]').check();}await panel('works');
 // 9) 직접 적기
 await f.click('.fl-head [data-fl-panel=add]');await f.fill('[data-wk-form=flAdd] [name=date]','2027-06-09');await f.fill('[name=what]','육상 대표 선발');await f.fill('[data-wk-form=flAdd] [name=work]','스포츠클럽 리그');await shot('9-add');await f.click('[data-wk-form=flAdd] .btn-primary');await toast('지도에 넣었어요');const own=(await D()).find(r=>r.title==='육상 대표 선발');assert.equal(own.date,'2027-06-09');assert.equal(own.name,'스포츠클럽 리그');assert.ok(own.ok);
 // 10) 이건 하셨나요?
 await panel('miss');t=await body();assert.match(t,/최종 기준은 학교 공문/);assert.doesNotMatch(t,/안 하셨|하지 않으셨/);assert.match(t,/학생 건강검진[\s\S]*4학년이 하는 일/);assert.match(t,/2027학년도에 4학년 담임을 맡아요/);await shot('10-missing');
 const q=f.locator('.fl-panel .fl-ask'),c=await q.count(),first=await q.first().locator('b').innerText();await q.first().locator('[data-fl-did$="|na"]').click();assert.match(await body(),/올해 해당 없음/);await f.locator('.fl-panel .fl-ask').first().locator('[data-fl-did$="|off"]').click();await toast('목록에서 뺐어요');assert.equal(await q.count(),c-1);console.log('「이건 하셨나요?」',c,'개, 첫 줄:',first);await panel('miss');
 // 11) 쉬는 날 더하기
 await panel('days');assert.equal(await f.inputValue('[data-fl-m="2027|open1"]'),'2027-03-02');await f.fill('[data-wk-form=flDay] [name=date]','2027-05-07');await f.click('[data-wk-form=flDay] button');await toast('쉬는 날로 적었어요');assert.match((await D()).find(r=>r.id===ev.id).rest,/재량휴업일/);await shot('11-days');await f.locator('[data-fl-delday]').first().click();await panel('days');
 // 12) 보기와 거르기
 await f.click('[data-fl-layer=mine]');assert.equal(await f.locator('.fl-row.school').count(),0);await f.click('[data-fl-layer=school]');assert.equal(await f.locator('.fl-row.mine').count(),0);assert.ok(await f.locator('.fl-row.school').count()>5);await shot('12-school');await f.click('[data-fl-layer=both]');
 await f.selectOption('[data-fl-f=group]','duty');assert.ok(await f.locator('.fl-row.mine').count()>0);assert.equal(await f.locator('.fl-row.hol').count(),0);await f.selectOption('[data-fl-f=group]','');
 // 13) 인쇄
 const [pop]=await Promise.all([ctx.waitForEvent('page'),f.click('[data-fl-print]')]);await pop.waitForLoadState();const pt=await pop.locator('body').innerText();assert.match(pt,/2027학년도 업무 흐름도/);assert.match(pt,/2027년 5월[\s\S]*체육대회/);await pop.setViewportSize({width:800,height:1100});await pop.screenshot({path:OUT+'/13-print.png',fullPage:true});await pop.close();
 // 14) 폴더 넣기: 브라우저 안의 진짜 폴더로 흉내 낸다
 await f.evaluate(async x=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('더 넣기',{create:true}),h=await d.getFileHandle('20260911 과학의 날 운영 계획.hwp',{create:true}),w=await h.createWritable();await w.write(Uint8Array.from(atob(x),c=>c.charCodeAt(0)));await w.close();window.showDirectoryPicker=async()=>d;},doc('과학의 날 운영 계획\n일시: 2026. 9. 18.(금) 10:00\n2026. 9. 11.').toString('base64'));
 await f.click('.fl-head [data-fl-panel=in]');if(await f.locator('[data-fl-folder]').count()){await f.click('[data-fl-folder]');await f.waitForSelector('[data-fl-put]');assert.match(await body(),/새 문서가 든 업무 1개/);assert.match(await f.locator('[data-fl-rn]').first().inputValue(),/과학의 날/,'새 문서를 맨 위에 보인다');assert.equal((await won('과학의 날'))[0][0],false,'맡지 않은 업무는 꺼 둔다');await f.locator('[data-fl-won]').first().click();await f.click('[data-fl-put]');await toast('지도에 넣었어요');assert.equal((await D()).find(r=>/과학의 날/.test(r.name)&&r.kind==='event').date,'2027-09-17');}else console.log('폴더 고르기는 이 브라우저에 없어 못 해 봄');
 if(await f.locator('.fl-panel').count())await f.locator('.fl-tab[aria-expanded=true],.fl-head [aria-expanded=true]').first().click();
 // 14b) 맡은 일을 바꾸면 다시 추천하고, 고르지 않은 업무는 지우지 않고 숨긴다
 {const all=(await D()).length,sports=(await D()).find(r=>r.name==='체육대회').name;await f.click('.fl-head [data-fl-pick]');await f.waitForSelector('[data-fl-who]');assert.equal(await f.getAttribute('[data-fl-grade="4"]','aria-pressed'),'true','전에 고른 것을 기억한다');assert.equal(await f.getAttribute('[data-fl-duty=sport]','aria-pressed'),'true');
  await f.click('[data-fl-duty=sport]');await f.click('[data-fl-grade="0"]');await f.click('[data-fl-who]');await f.waitForSelector('[data-fl-put]');assert.equal((await won(sports))[0][0],false);await shot('14b-repick');await f.click('[data-fl-put]');await toast('맡지 않은 업무');
  assert.equal((await D()).length,all,'일정은 지우지 않는다');assert.equal(await rowOf('체육대회 결과').count(),0);const works=await rows('flow-2027','w');assert.equal(works.find(w=>w.name===sports).off,1);
  await f.click('.fl-head [data-fl-pick]');await f.waitForSelector('[data-fl-who]');await f.click('[data-fl-duty=sport]');await f.click('[data-fl-grade="4"]');await f.click('[data-fl-who]');await f.click('[data-fl-all="1"]');await f.click('[data-fl-put]');await f.waitForSelector('.fl-map');assert.ok(!(await rows('flow-2027','w')).find(w=>w.name===sports).off,'다시 고르면 되살아난다');assert.equal((await D()).length,all);
  const opt=(await store())['flow-2027'].entries.opt;assert.equal(opt.grade,4);assert.match(opt.duty,/sport/);if(await f.locator('.fl-panel').count())await f.locator('.fl-tab[aria-expanded=true]').first().click();}
 // 15) 태블릿과 휴대폰: 넘치지 않는지
 for(const [width,height,k] of [[1180,820,'wide'],[768,1024,'tablet'],[390,844,'phone']]){await page.setViewportSize({width,height});
  for(const s of ['map','detail','ask','miss','works','days','hid','in','add','who','pick']){
   if(s==='who')await f.click('.fl-head [data-fl-pick]');else if(s==='pick')await f.click('[data-fl-who]');else if(s==='detail'){if(k==='phone')await f.click('[data-fl-month="2027-05"]');await f.click(`[data-fl-open="${ev.id}"]`);}else if(s==='in'||s==='add')await f.click(`.fl-head [data-fl-panel=${s}]`);else if(s!=='map'){if(!await f.locator(`.fl-tab[data-fl-panel=${s}]`).count())continue;await panel(s);}
   await page.waitForTimeout(120);const over=await f.evaluate(()=>{const v=document.documentElement.clientWidth;return [...document.querySelectorAll('#work-host *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1&&!e.closest('.file-tabs');}).slice(0,3).map(e=>e.className||e.tagName);});await shot('15-'+k+'-'+s);assert.deepEqual(over,[],k+' '+s+' 넘침');
   if(s==='who')await page.waitForTimeout(0);else if(s==='pick')await f.click('[data-fl-stop]');else if(s==='detail')await f.click('.fl-side .ev-nav');else if(s!=='map')await f.locator('.fl-tab[aria-expanded=true],.fl-head [aria-expanded=true]').first().click();}}
 // 16) 이 컴퓨터에 둔 문서 지우기: 지도는 그대로
 const keepN=(await D()).length;await panel('works');await f.click('[data-fl-wipe]');await toast('이 컴퓨터에서 문서를 지웠어요');assert.equal(await f.evaluate(async()=>(await TeskWork.files().listHere()).size),0);assert.equal((await D()).length,keepN);
 raw=JSON.stringify(await store());console.log('저장 크기',Math.round(raw.length/1024)+'KB');assert.ok(!raw.includes(SECRET)&&!sent.some(s=>s.includes(SECRET)),'끝까지 글이 밖으로 나가지 않는다');
 assert.deepEqual(errs,[]);await b.close();console.log('통과');
})().catch(e=>{console.error(e);process.exit(1);});
