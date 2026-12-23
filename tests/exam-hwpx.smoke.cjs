// 시험지 분석기 HWPX 읽기와 학생별 맞춤 연습. 먼저 저장소 루트에서 python -m http.server 8765 를 켜 둔다.
const {chromium}=require('playwright'),JSZip=require('jszip'),assert=require('node:assert/strict');
const p=(body,pr='0')=>`<hp:p id="0" paraPrIDRef="${pr}" styleIDRef="0"><hp:run charPrIDRef="0">${body}</hp:run></hp:p>`;
const t=s=>`<hp:t>${s}</hp:t>`,eq=s=>`<hp:equation><hp:pos treatAsChar="1"/><hp:shapeComment>수식입니다.</hp:shapeComment><hp:script>${s}</hp:script></hp:equation>`;
const cell=body=>`<hp:tc><hp:subList>${body}</hp:subList><hp:cellAddr colAddr="0" rowAddr="0"/></hp:tc>`;
const section='<?xml version="1.0" encoding="UTF-8"?><hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph">'
 +p('<hp:secPr outlineShapeIDRef="1"/><hp:ctrl><hp:header><hp:subList>'+p(t('머리말 글'))+'</hp:subList></hp:header></hp:ctrl>'+t('5학년 수학 단원평가'))
 +p(t('다음을 계산하세요. ')+eq('2 {1} over {3} + {1} over {2}'),'1')
 +p(t('크기를 비교하세요.<hp:lineBreak/>① 0.5')+'<hp:tbl><hp:pos treatAsChar="0"/><hp:tr>'+cell(p(t('가')))+cell(p(t('3 &lt; 5')))+'</hp:tr></hp:tbl>','1')
 +p('','1')
 +p('<hp:pic><hp:pos treatAsChar="0"/><hp:shapeComment>그림입니다.</hp:shapeComment></hp:pic>'+t('넓이를 구하세요.')+'<hp:rect><hp:pos treatAsChar="0"/><hp:drawText><hp:subList>'+p(t('글상자 조건'))+'</hp:subList></hp:drawText></hp:rect>','1')
 +p('<hp:ctrl><hp:endNote number="4"><hp:subList>'+p('<hp:ctrl><hp:autoNum num="4" numType="ENDNOTE"/></hp:ctrl>'+t('정답 12'))+'</hp:subList></hp:endNote></hp:ctrl>'+t('약수를 쓰세요.'))
 +p('<hp:ctrl><hp:fieldBegin type="CLICK_HERE"><hp:subList>'+p(t('메모'))+'</hp:subList></hp:fieldBegin></hp:ctrl>'+t('누름틀 글')+'<hp:ctrl><hp:fieldEnd/></hp:ctrl>')
 +'</hs:sec>';
const header='<?xml version="1.0"?><hh:head xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head"><hh:numbering id="1" start="0"><hh:paraHead start="1" level="1" numFormat="DIGIT">^1.</hh:paraHead></hh:numbering><hh:paraPr id="0"><hh:heading type="NONE" idRef="0" level="0"/></hh:paraPr><hh:paraPr id="1"><hh:heading type="NUMBER" idRef="1" level="0"/></hh:paraPr></hh:head>';
async function hwpx(sec){const z=new JSZip();z.file('mimetype','application/hwp+zip',{compression:'STORE'});z.file('Contents/header.xml',header);z.file('Contents/section0.xml',sec);return z.generateAsync({type:'nodebuffer'});}
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const page=await browser.newPage({viewport:{width:1400,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('http://127.0.0.1:8765/_teacher_ui_preview.html');await page.frameLocator('iframe').locator('.attention-row').first().waitFor();
 const frame=await page.locator('iframe').elementHandle().then(e=>e.contentFrame());await frame.waitForFunction(()=>!!window.TeachingUI&&!!window.TeskHwpx,{},{polling:100});
 const eqs=await frame.evaluate(()=>['{1} over {2}','2{1}over{3}','3 times 4 div 2','LEFT ( x+1 RIGHT ) over 2','x^{2}+sqrt{16}','90 DEG','box{~~} = 7','{a+b} over {c}','{{{'].map(TeskHwpx.equationText));
 assert.deepEqual(eqs,['1/2','2 1/3','3 × 4 ÷ 2','(x + 1)/2','x^2 + √16','90°','□ = 7','(a + b)/c','']);
 await frame.evaluate(()=>{students=[{num:1,name:'하늘'}];examResults=[];window.mockDocs={};_db={};_fsDoc=(b,...a)=>a.join('/');
  _fsRunTxn=async(_,fn)=>fn({get:async k=>({exists:()=>k in mockDocs,data:()=>structuredClone(mockDocs[k])}),set:(k,v)=>{mockDocs[k]=structuredClone(v);}});goPage('exam');openExamModal();});
 const status=frame.locator('#exam-pdf-status'),file=frame.locator('#exam-pdf-file'),settled=()=>frame.waitForFunction(()=>/^[✅⚠]/.test(document.getElementById('exam-pdf-status').textContent));
 await file.setInputFiles({name:'옛날.hwp',mimeType:'application/octet-stream',buffer:Buffer.from('x')});await settled();assert.match(await status.innerText(),/HWPX로 저장/);
 await file.setInputFiles({name:'깨짐.hwpx',mimeType:'application/hwp+zip',buffer:Buffer.from('broken')});await settled();assert.match(await status.innerText(),/⚠/);
 await file.setInputFiles({name:'수학.HWPX',mimeType:'application/hwp+zip',buffer:await hwpx(section)});await settled();
 assert.match(await status.innerText(),/수식 1개.*표 1개.*그림 1개.*1~2번/);await page.screenshot({path:'output/exam-hwpx.png'});
 await frame.locator('#exam-name').fill('수학');await frame.locator('#exam-total').fill('4');await frame.locator('#exam-score-1').fill('80');
 await frame.evaluate(()=>submitExam());await frame.locator('#teach-question-editor').waitFor();
 const text=await frame.evaluate(()=>examResults[0].paperText);
 assert.equal(text,['5학년 수학 단원평가','1. 다음을 계산하세요. 2 1/3 + 1/2','2. 크기를 비교하세요.','① 0.5','가 | 3 < 5','4. 넓이를 구하세요.','[그림]','글상자 조건','4) 약수를 쓰세요.','[미주 4] 정답 12','누름틀 글'].join('\n'));
 await frame.locator('#teach-question-editor summary').click();
 await frame.evaluate(()=>{callTeachAI=async()=>JSON.stringify({questions:[{no:1,text:'다음을 계산하세요. 2 1/3 + 1/2',answer:'2 5/6',skill:'분수의 덧셈'},{no:2,text:'크기를 비교하세요. ① 0.5 가 3 < 5',answer:'①',skill:'소수'}]});});
 await frame.locator('[data-teach="extract"]').click();await frame.waitForFunction(()=>document.querySelector('[data-question="2"] [data-q="skill"]').value==='소수');
 assert.equal(await frame.locator('[data-question="1"] [data-q="text"]').inputValue(),'다음을 계산하세요. 2 1/3 + 1/2');
 // 학생별 맞춤 연습: 틀린 번호 입력 → 문제 만들기(문항별 1회) → 검토 → 인쇄 → 다시 연습
 const live=()=>frame.evaluate(()=>structuredClone(examResults[0])),panel=frame.locator('#teach-program-panel');
 for(const n of ['1','2'])await frame.locator('[data-question="'+n+'"] [data-q="confirmed"]').check();
 await frame.locator('[data-teach="questions"]').click();await frame.waitForFunction(()=>examResults[0].questions.filter(q=>q.confirmed).length===2);
 assert.match(await panel.innerText(),/틀린 번호를 입력/);await frame.locator('#teach-program-wrongs').fill('1, 2, 4');await frame.locator('[data-teach="program-wrongs"]').click();
 await frame.waitForFunction(()=>examResults[0].results[0].wrongKnown);assert.equal((await live()).results[0].score,80,'입력한 점수는 그대로');assert.match(await panel.innerText(),/4번은 아직 원문을 확인하지/);
 await frame.evaluate(()=>{window.prompts=[];callTeachAI=async pr=>{prompts.push(pr);const d=JSON.parse(pr.split('INPUT_JSON\n')[1]);return JSON.stringify({items:d.questions.flatMap(q=>[1,2].map(k=>({sourceNo:q.no,question:q.no+'번 쌍둥이 '+(q.used.length+k)+' <b>',answer:'답'+k,explanation:'풀이'+k})))});};
  window.printed='';window.open=()=>({closed:true,document:{write:h=>{printed=h;},close(){}}});});
 await frame.locator('[data-teach="program-make"]').click();await frame.waitForFunction(()=>examResults[0].personalTwins?.length===4);
 assert.equal(await frame.evaluate(()=>prompts.length),1);assert.equal(await frame.evaluate(()=>prompts[0].includes('하늘')),false,'학생 이름은 보내지 않는다');
 await frame.locator('[data-teach="program-print"]').click();assert.equal(await frame.evaluate(()=>printed),'','확인 전에는 인쇄하지 않는다');
 for(const c of await panel.locator('[data-twin-reviewed]').all())await c.check();
 await panel.locator('[data-twin="1-0-1"] select').selectOption('retry');await panel.locator('[data-twin="1-0-2"] select').selectOption('ok');
 await frame.locator('[data-teach="program-save"]').click();await frame.waitForFunction(()=>examResults[0].programs?.[1]?.results['1-0-1']==='retry');
 await frame.locator('#teach-programs').screenshot({path:'output/exam-programs.png'});
 await frame.locator('[data-teach="program-print"]').click();const sheet=await frame.evaluate(()=>printed);assert.match(sheet,/1번 하늘/);assert.match(sheet,/&lt;b&gt;/);assert.doesNotMatch(sheet,/1번 쌍둥이 2/,'맞은 문제는 뺀다');assert.ok(!sheet.split('교사용 정답')[0].includes('풀이1'),'학생 장에 풀이가 없다');
 await frame.locator('[data-teach="program-make"]').click();await frame.waitForFunction(()=>examResults[0].personalTwins.length===6);assert.match(await panel.innerText(),/1번 쌍둥이 4/);
 await page.setViewportSize({width:390,height:844});assert.ok(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'좁은 화면 넘침');await frame.locator('#teach-programs').screenshot({path:'output/exam-programs-mobile.png'});
 if(process.argv[2]){const r=await frame.evaluate(async b=>{const bin=Uint8Array.from(atob(b),c=>c.charCodeAt(0));const a=await TeskHwpx.readText(bin),o=await TeskHwpx.open(bin);const flat=s=>s.replace(/[\s|]/g,'');return {len:a.text.length,old:flat(o.text).length,now:flat(a.text).length,missing:o.fields.filter(f=>flat(f.text)&&!flat(a.text).includes(flat(f.text))).length,tables:a.tables,eq:a.equations,img:a.images,head:a.text.slice(0,500)};},require('fs').readFileSync(process.argv[2]).toString('base64'));console.log(r);}
 assert.deepEqual(errors,[]);console.log('exam hwpx smoke: ok');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
