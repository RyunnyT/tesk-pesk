(function(root){
 'use strict';
 const C=root.TeachingCore,P=root.PracticeCore,E=C.escape;
 const busy=new Set();let examInputs={},counselFilter='all',counselQuery='',counselDraft=null;
 const dateInput=value=>{const d=String(value||'').match(/^(\d{4})[-.年]\s*(\d{1,2})[-.月]\s*(\d{1,2})/);return d?d[1]+'-'+d[2].padStart(2,'0')+'-'+d[3].padStart(2,'0'):'';};
 const localDate=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
 const states={planned:'예정',active:'진행 중',followup:'다시 확인',closed:'마무리'};
 const field=(label,id,value='',type='text')=>'<label>'+E(label)+'<input id="'+id+'" type="'+type+'" value="'+E(value)+'"></label>';
 const area=(label,id,value='',rows=3)=>'<label>'+E(label)+'<textarea id="'+id+'" rows="'+rows+'">'+E(value)+'</textarea></label>';
 const button=(label,action,cls='btn-secondary')=>'<button class="btn btn-sm '+cls+'" data-teach="'+action+'">'+E(label)+'</button>';
 function bind(box,actions){box.querySelectorAll('[data-teach]').forEach(b=>b.onclick=()=>actions[b.dataset.teach]?.(b));}
 async function run(key,btn,fn){if(busy.has(key))return;busy.add(key);if(btn)btn.disabled=true;try{await fn();}catch(e){showToast('완료하지 못했어요: '+e.message);}finally{busy.delete(key);if(btn?.isConnected)btn.disabled=false;}}
 // 같은 기록이면 필드 순서가 달라도 같다고 본다 (서버·로컬 사본의 키 순서는 보장되지 않는다)
 const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a<b?-1:a>b?1:0)):x);
 async function persist(key,id,next,expected){
  if(!root._db||!root._fsRunTxn)throw Error('서버 연결 후 다시 저장해주세요. 입력은 유지됩니다.');
  const room=TESK_ROOM,ref=root._fsDoc(root._db,'classrooms',room,'data',key);let saved,written='';
  await root._fsRunTxn(root._db,async txn=>{const snap=await txn.get(ref),rows=snap.exists()?(snap.data().value||[]):[];if(!Array.isArray(rows))throw Error('저장 자료 형식을 확인해주세요.');const old=rows.find(r=>r.id===id);
   if(expected!==undefined&&(!old||stable(old)!==stable(JSON.parse(expected))))throw Error('다른 곳에서 기록이 바뀌었습니다. 최신 기록을 연 뒤 다시 저장해주세요.');
   if(expected===undefined&&old)throw Error('이미 저장된 기록입니다. 목록에서 확인해주세요.');
   const stamp=new Date().toISOString(),value=next===null?null:{...next,id,updatedAt:stamp};saved=[...rows.filter(r=>r.id!==id),...(value?[value]:[])];txn.set(ref,{value:saved,updatedAt:stamp});written=stamp;
  });root.noteServerVersion?.(key,written);if(room!==TESK_ROOM)throw Error('저장은 완료됐지만 학급이 바뀌었습니다. 해당 학급에서 확인해주세요.');saveLocal(key,saved);return saved;
 }
 function print(title,html){const w=root.open('','_blank');if(!w)return showToast('팝업을 허용해주세요.');w.document.write('<!doctype html><html lang="ko"><meta charset="utf-8"><title>'+E(title)+'</title><style>body{font:14px/1.7 "Malgun Gothic",sans-serif;margin:24px;color:#182c23}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccd8d0;padding:8px;text-align:left}article{break-inside:avoid;border-bottom:1px solid #ddd;padding:16px 0}pre{white-space:pre-wrap;font:inherit}button,input,textarea{display:none}@page{margin:16mm}</style><h1>'+E(title)+'</h1>'+html+'</html>');w.document.close();setTimeout(()=>{if(!w.closed)w.print();},250);}
 function reviewResult(r){return r.entryState==='missing'?'미입력':r.entryState==='absent'?'미응시':r.took===false?'미응시 / 미입력':r.score==null?'미입력':r.score+'점';}
 const oldOpenExam=openExamModal;
 openExamModal=function(){examInputs={};oldOpenExam();const status=document.getElementById('exam-pdf-status');if(status)status.textContent='텍스트가 있는 PDF/HWPX를 읽습니다. 스캔 이미지의 글자가 추출되지 않으면 문항을 직접 입력해주세요.';};
 // 시험지는 고르는 즉시 읽어서, 점수를 다 입력한 뒤에야 못 읽는다는 걸 알게 되는 일이 없게 한다
 let paper={file:null,job:null};
 async function readPaper(file){
  const name=file.name.toLowerCase();
  if(name.endsWith('.hwpx')){await TeskForm.ensureZip();const r=await TeskHwpx.readText(file);if(!r.text.trim())throw Error('글자가 없는 HWPX입니다. 그림으로 된 시험지는 문항을 직접 입력해주세요.');return r;}
  if(name.endsWith('.hwp'))throw Error('HWP 파일은 읽을 수 없어요. 한글에서 [다른 이름으로 저장] → HWPX로 저장해 올려주세요.');
  if(!name.endsWith('.pdf'))throw Error('HWPX 또는 PDF 파일만 올릴 수 있어요.');
  const text=await _extractPdfText(file);if(!text.trim())throw Error('시험지에서 글자를 읽지 못했어요. 텍스트 PDF/HWPX를 사용하거나 첨부를 해제하고 문항을 직접 입력해주세요.');return {text};
 }
 function paperOf(file){if(paper.file!==file){paper={file,job:readPaper(file)};paper.job.catch(()=>{});}return paper.job;}
 _onExamPaperFileChange=async function(input){
  const file=input?.files?.[0],label=document.getElementById('exam-pdf-label'),status=document.getElementById('exam-pdf-status');
  label.textContent=file?file.name:'파일을 선택하세요 (PDF/HWPX)';if(!file){status.textContent='시험지는 선택사항이에요. 올리면 문항 초안을 정리할 수 있어요.';return;}
  status.textContent='시험지를 읽고 있어요…';let message;
  try{const r=await paperOf(file),n=C.countQuestions(r.text),extra=[r.equations&&'수식 '+r.equations+'개',r.tables&&'표 '+r.tables+'개',r.images&&'그림 '+r.images+'개(그림 속 내용은 읽지 못해요)'].filter(Boolean);
   message='✅ '+r.text.length.toLocaleString()+'자를 읽었어요.'+(extra.length?' '+extra.join(' · ')+'.':'')+(n>1?' 문항 번호는 1~'+n+'번까지 보여요. 총 문항 수를 확인해주세요.':'')+(r.text.length>60000?' 너무 길어 앞부분 60,000자만 저장해요.':'');
  }catch(e){message='⚠️ '+e.message;}
  if(input.files?.[0]===file)status.textContent=message;
 };
 renderExamStudentInputs=function(){
  const wrap=document.getElementById('exam-student-inputs');if(!wrap)return;
  wrap.querySelectorAll('[data-exam-row]').forEach(row=>{const n=row.dataset.examRow;examInputs[n]={score:row.querySelector('[data-score]').value,wrong:row.querySelector('[data-wrong]').value,absent:row.querySelector('[data-absent]').checked};});
  wrap.innerHTML='<p>점수만 입력해도 저장할 수 있어요. 오답이 없으면 <b>0</b>, 아직 모르면 빈칸으로 남겨주세요. 점수를 비우고 오답만 입력하면 모든 문항의 배점이 같다고 보고 계산합니다.</p>'+getSelectedExamStudents().map(s=>{const d=examInputs[s.num]||{};return '<div class="teach-exam-input" data-exam-row="'+s.num+'"><b>'+E(s.num+'. '+s.name)+'</b><input data-score id="exam-score-'+s.num+'" type="number" min="0" max="100" step="any" aria-label="'+E(s.name)+' 점수" placeholder="점수" value="'+E(d.score||'')+'"><input data-wrong id="exam-wrong-'+s.num+'" aria-label="'+E(s.name)+' 오답 번호" placeholder="오답: 3, 7 / 없으면 0" value="'+E(d.wrong||'')+'"><label><input data-absent type="checkbox" '+(d.absent?'checked':'')+'> 미응시</label></div>';}).join('');
 };
 submitExam=async function(){const btn=document.querySelector('#modal-new-exam .modal-footer .btn-primary')||document.querySelector('#modal-new-exam .modal-footer button:last-child');await run('exam-add',btn,async()=>{
  const name=document.getElementById('exam-name').value.trim(),totalQ=Number(document.getElementById('exam-total').value),date=document.getElementById('exam-date').value;
  let subject=document.getElementById('exam-subject').value;if(subject==='__custom__')subject=document.getElementById('exam-subject-custom').value.trim();if(!name||!subject)throw Error('시험 이름과 과목을 입력해주세요.');
  const roster=getSelectedExamStudents();if(!roster.length)throw Error('학생을 선택해주세요.');
  const results=roster.map(s=>C.examResult({num:s.num,name:s.name,totalQ,scoreRaw:document.getElementById('exam-score-'+s.num).value,wrongRaw:document.getElementById('exam-wrong-'+s.num).value,absent:document.querySelector('[data-exam-row="'+s.num+'"] [data-absent]').checked}));
  const file=document.getElementById('exam-pdf-file').files[0];let paperText='';if(file)paperText=(await paperOf(file)).text;
  const ex={id:uid(),name,subject,totalQ,date,results,schemaVersion:2,questions:[],paperText:paperText.slice(0,60000),paperName:file?.name||'',paperType:file?.name.toLowerCase().endsWith('.hwpx')?'hwpx':'pdf'};
  const sum=C.examSummary(ex);ex.avgScore=sum.average;ex.wrongFreq=sum.questions.filter(q=>q.wrong).sort((a,b)=>b.wrong-a.wrong).map(q=>({no:q.no,count:q.wrong}));
  examResults=await persist('tesk-exams',ex.id,ex);closeModal('modal-new-exam');examDetailId=ex.id;renderExam();showToast('시험을 저장했어요. 문항별 원문과 학습 내용을 확인해주세요.');
 });};
 renderExam=function(){if(examDetailId)return renderExamDetail(examDetailId);const el=document.getElementById('exam-content');el.classList.add('teach-ui');el.innerHTML='<div class="card"><div class="teach-head"><h3>시험과 다음 학습</h3>'+button('시험 추가','new','btn-primary')+'</div><p>결과 입력 → 문항 확인 → 보충 학습 → 재확인 순서로 살펴보세요.</p>'+examResults.slice().reverse().map(ex=>{const s=C.examSummary(ex);return '<button class="teach-list" data-id="'+E(ex.id)+'"><b>'+E(ex.name)+'</b><span>'+E(ex.subject)+' · '+E(ex.date)+' · 점수 입력 '+s.scored+'명 · 평균 '+(s.average??'미산출')+'</span></button>';}).join('')+(!examResults.length?'<p>아직 등록한 시험이 없어요.</p>':'')+'</div>';bind(el,{new:()=>openExamModal()});el.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{examDetailId=b.dataset.id;renderExam();});};
 function examTable(ex){const s=C.examSummary(ex);return '<div class="teach-scroll"><table><thead><tr><th>학생</th><th>결과</th><th>확인된 오답</th><th>문항에서 확인할 학습 내용</th></tr></thead><tbody>'+s.rows.map(r=>'<tr><th>'+E(r.name)+'</th><td>'+E(reviewResult(r))+(r.scoreSource==='equal-weight'?'<small>동일 배점 가정</small>':'')+'</td><td>'+(!r.took?'—':r.wrongKnown?(r.wrongs.length?r.wrongs.map(n=>n+'번').join(', '):'오답 없음'):'미입력')+'</td><td>'+E(r.wrongKnown?[...new Set((r.wrongs||[]).map(n=>(ex.questions||[]).find(q=>q.no===n&&q.confirmed)?.skill).filter(Boolean))].join(' · ')||'문항별 확인 필요':'문항별 결과 입력 필요')+'</td></tr>').join('')+'</tbody></table></div>';}
 function examMatrix(ex){const s=C.examSummary(ex);return '<details><summary>학생 × 문항 한눈에 보기</summary><p>정답·오답은 문항별 결과를 입력한 학생만 표시합니다.</p><div class="teach-scroll"><table><tr><th>학생</th>'+s.questions.map(q=>'<th>'+q.no+'번</th>').join('')+'</tr>'+s.rows.map(r=>'<tr><th>'+E(r.name)+'</th>'+s.questions.map(q=>'<td>'+(!r.took||!r.wrongKnown?'미확인':r.wrongs.includes(q.no)?'오답':'정답')+'</td>').join('')+'</tr>').join('')+'</table></div></details>';}
 function questionEditor(ex){return '<details id="teach-question-editor"><summary>문항 원문·정답·학습 내용 확인 ('+(ex.questions||[]).filter(q=>q.confirmed).length+'/'+ex.totalQ+')</summary><p>AI 정리는 초안입니다. 시험지와 대조한 문항만 ‘확인’을 선택해주세요.</p>'+button('첨부 본문으로 문항 초안 정리','extract')+'<div class="teach-scroll"><table><thead><tr><th>번호</th><th>문항 원문</th><th>정답</th><th>학습 내용</th><th>교사 확인</th></tr></thead><tbody>'+Array.from({length:ex.totalQ},(_,i)=>{const q=(ex.questions||[]).find(q=>q.no===i+1)||{};return '<tr data-question="'+(i+1)+'"><th>'+(i+1)+'</th><td><textarea data-q="text" rows="2" aria-label="'+(i+1)+'번 원문">'+E(q.text||'')+'</textarea></td><td><input data-q="answer" aria-label="'+(i+1)+'번 정답" value="'+E(q.answer||'')+'"></td><td><input data-q="skill" aria-label="'+(i+1)+'번 학습 내용" value="'+E(q.skill||'')+'"></td><td><input data-q="confirmed" type="checkbox" aria-label="'+(i+1)+'번 확인" '+(q.confirmed?'checked':'')+'></td></tr>';}).join('')+'</tbody></table></div>'+button('문항 확인 내용 저장','questions','btn-primary')+'</details>';}
 function readQuestions(ex){return C.questions([...document.querySelectorAll('[data-question]')].map(tr=>({no:Number(tr.dataset.question),...Object.fromEntries([...tr.querySelectorAll('[data-q]')].map(el=>[el.dataset.q,el.type==='checkbox'?el.checked:el.value]))})),ex.totalQ);}
 async function saveExam(ex,patch){const next={...ex,...patch};examResults=await persist('tesk-exams',ex.id,next,JSON.stringify(ex));
  // 학생 화면에 보낸 시험이면 확인한 문제와 결과가 바뀐 만큼 학생 화면도 바꾼다
  if(next.practiceAt&&!P.sameSheet(sheetOf(ex),sheetOf(next)))try{await putPractice(ex.id,sheetOf(next));}catch(e){showToast('저장했지만 학생 화면은 바꾸지 못했어요. 「다시 보내기」를 눌러 주세요. '+e.message);}
  renderExamDetail(ex.id);}
 /* ── 학생 화면의 「내 연습 문제」 ── 계산과 저장 모양은 shared/practice-core.js */
 const sheetOf=ex=>P.buildSheet(ex,n=>C.studentProgram(ex,n),new Date().toISOString());
 const dataRef=(...p)=>root._fsDoc(root._db,'classrooms',TESK_ROOM,'data',...p);
 async function putPractice(id,sheet){
  if(!root._db||!root._fsRunTxn)throw Error('서버 연결 후 다시 눌러 주세요.');const ref=dataRef(P.KEY);
  await root._fsRunTxn(root._db,async txn=>{const snap=await txn.get(ref),old=snap.exists()?snap.data().value:null;txn.set(ref,{value:P.putSheet(old,id,sheet),updatedAt:new Date().toISOString()});});
 }
 async function sendPractice(ex){
  if(document.getElementById('teach-question-editor')?.dataset.dirty==='true'||programDirty())throw Error('바꾼 내용을 먼저 저장해주세요.');
  const sheet=sheetOf(ex);if(!sheet)throw Error('보낼 문제가 없어요. 문제와 정답을 보고 「확인함」에 체크해 저장해주세요.');
  await putPractice(ex.id,sheet);if(!ex.practiceAt)pulled.set(ex.id,Date.now());/* 막 보냈으니 가져올 결과가 없다 */await saveExam(ex,{practiceAt:sheet.at});const n=Object.keys(sheet.kids).length;
  showToast(n+'명의 「내 연습 문제」로 보냈어요.');addActivity('시험 연습 문제를 '+n+'명에게 보냄: '+ex.name);
 }
 /* 푼 결과 가져오기. 학생마다 문서가 하나라 틀린 문항이 있는 학생 수만큼만 읽는다 */
 const pulled=new Map();
 async function pullPractice(id){
  if(!root._db||!root._fsGetDoc)throw Error('서버 연결 후 다시 눌러 주세요.');
  const room=TESK_ROOM,ex=examResults.find(e=>e.id===id),nums=Object.keys(sheetOf(ex)?.kids||{}),snaps=await Promise.all(nums.map(n=>root._fsGetDoc(dataRef(...P.RESULT,P.docId(n)))));
  if(room!==TESK_ROOM)return;const answers=Object.fromEntries(nums.map((n,i)=>[n,snaps[i].exists()?snaps[i].data().value?.sheets?.[id]:null])),now=examResults.find(e=>e.id===id),programs=now&&P.merge(now,answers);
  pulled.set(id,Date.now());if(!programs)return;
  // 고치는 중이면 적던 것을 지우지 않는다. 저장하면 화면이 다시 그려지면서 가져온다
  const open=examDetailId===id&&document.getElementById('teach-programs');
  if(open&&(programDirty()||document.getElementById('teach-question-editor')?.dataset.dirty==='true')){pulled.delete(id);return showToast('학생이 푼 결과가 새로 왔어요. 바꾼 내용을 저장하면 보여요.');}
  examResults=await persist('tesk-exams',id,{...now,programs},JSON.stringify(now));if(open)renderExamDetail(id);
 }
 /* 학생을 지울 때: 푼 결과와 받은 문제를 함께 지운다 */
 async function removePracticeStudent(num){
  const ref=dataRef(P.KEY);
  await root._fsRunTxn(root._db,async txn=>{
   const snap=await txn.get(ref),old=snap.exists()?snap.data().value:null;txn.delete(dataRef(...P.RESULT,P.docId(num)));
   if(!old?.sheets?.some(s=>s.kids?.[num]||s.marks?.[num]))return;
   const sheets=old.sheets.map(s=>{const kids={...s.kids},marks={...s.marks};delete kids[num];delete marks[num];return {...s,kids,marks};});txn.set(ref,{value:{...old,sheets},updatedAt:new Date().toISOString()});
  });
 }
 /* ── 학생별 맞춤 연습: 틀린 문항 확인 → 같은 유형 쌍둥이 문제 → 검토·인쇄 → 풀이 결과 ── */
 let programPick={ex:'',num:null};
 function programCard(ex){
  if(programPick.ex!==ex.id)programPick={ex:ex.id,num:null};
  const all=(ex.results||[]).map(r=>C.studentProgram(ex,r.num)),withWrong=all.filter(p=>p.items.length);
  if(!all.some(p=>p.row.num===programPick.num))programPick.num=(withWrong[0]||all[0])?.row.num??null;
  const badge=p=>!p.row.took?'미응시·미입력':!p.row.wrongKnown?'오답 번호 미입력':!p.items.length?'오답 없음':'오답 '+p.items.length+' · 문제 '+p.twins.length+(p.ok?' · 맞음 '+p.ok:'')+(p.retry?' · 다시 '+p.retry:'');
  return '<div class="card" id="teach-programs"><div class="teach-head"><h3>학생별 맞춤 연습</h3><div>'+button('모든 학생 문제 만들기','program-all','btn-primary')+button('모든 학생 연습지 인쇄','program-print-all')+'</div></div><p>학생을 고르면 틀린 문항과, 같은 유형의 쌍둥이 문제를 볼 수 있어요. 같은 문항을 틀린 학생은 같은 문제를 받습니다. AI에는 문항만 보내고 학생 이름은 보내지 않아요.</p>'
   +practiceBox(ex,withWrong)+reviewBox(ex)+'<div class="teach-program-students">'+all.map(p=>'<button type="button" data-program-num="'+p.row.num+'" aria-pressed="'+(p.row.num===programPick.num)+'"><b>'+E(p.row.num+'. '+p.row.name)+'</b><small>'+badge(p)+'</small></button>').join('')+'</div>'+(programPick.num==null?'':programPanel(ex,programPick.num))+'</div>';
 }
 const twinItem=t=>({q:t.question,a:t.answer});
 const MASTERY={ok:['익힘','●'],retry:['다시 연습','▲'],wait:['답 확인하기','？'],doing:['푸는 중','…'],none:['아직','–'],no:['문제 없음','·']};
 /* 보내기와 누가 익혔는지 */
 function practiceBox(ex,list){
  if(!(ex.personalTwins||[]).length)return '';
  const sheet=sheetOf(ex),kids=Object.keys(sheet?.kids||{}).length,sent=ex.practiceAt;
  if(!sent)return '<div class="teach-practice"><div><b>학생 화면으로 보내기</b><p>'+(sheet?'확인한 문제 '+sheet.items.length+'개를 '+kids+'명이 받아요. 학생은 「내 연습 문제」에서 풀고, 결과는 여기로 돌아와요.':'문제와 정답을 보고 「확인함」에 체크해 저장하면 학생 화면으로 보낼 수 있어요.')+'</p></div>'+(sheet?button('학생 화면에 보내기','practice-send','btn-primary'):'')+'</div>';
  const rows=list.map(p=>({p,cells:p.items.map(i=>[i.no,P.mastery(i,ex.programs?.[p.row.num]||{})])})).filter(r=>r.cells.some(c=>c[1]!=='no')),of=(r,k)=>r.cells.some(c=>c[1]===k);
  const done=rows.filter(r=>r.cells.every(c=>c[1]==='ok'||c[1]==='no')).length,sum=[['익힌 학생',done],['다시 연습할 학생',rows.filter(r=>of(r,'retry')).length],['답을 확인할 학생',rows.filter(r=>of(r,'wait')).length],['아직 안 푼 학생',rows.filter(r=>r.cells.every(c=>c[1]==='none'||c[1]==='no')).length]];
  return '<div class="teach-practice sent"><div><b>학생 화면에 보냈어요</b><p>'+E(new Date(sent).toLocaleString('ko-KR',{month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}))+' · '+kids+'명이 받았어요. 확인 표시나 결과를 바꾸고 저장하면 학생 화면도 바뀌어요.</p></div><div>'+button('푼 결과 가져오기','practice-pull')+button('다시 보내기','practice-send')+button('거두기','practice-stop')+'</div>'
   +'<div class="teach-stats">'+sum.map(([l,n])=>'<span>'+l+' <b>'+n+'명</b></span>').join('')+'</div>'
   +(rows.length?'<div class="teach-scroll"><table class="teach-mastery"><thead><tr><th>학생</th><th>틀린 문항을 익혔나요?</th></tr></thead><tbody>'+rows.map(r=>'<tr><th><button type="button" data-program-num="'+r.p.row.num+'">'+E(r.p.row.num+'. '+r.p.row.name)+'</button></th><td>'+r.cells.map(([no,k])=>'<span class="tm-'+k+'">'+no+'번 <b><i aria-hidden="true">'+MASTERY[k][1]+'</i> '+MASTERY[k][0]+'</b></span>').join('')+'</td></tr>').join('')+'</tbody></table></div>':'')+'</div>';
 }
 /* 반 전체 문제를 한 번에 확인한다. 같은 문제를 여러 학생이 받으므로 한 번만 보면 된다 */
 let reviewOpen=false;
 function reviewBox(ex){
  const all=ex.personalTwins||[];if(!all.length)return '';const left=all.filter(t=>!t.reviewed).length;
  return '<details id="teach-review"'+(reviewOpen?' open':'')+'><summary>만든 문제 한꺼번에 확인하기 <b>'+(left?'남은 문제 '+left+'개':'모두 확인했어요')+'</b></summary>'+all.map(t=>'<div class="teach-program-twin" data-review="'+E(t.id)+'"><small>시험 '+t.sourceNo+'번과 닮은 문제 · '+P.KIND_LABEL[P.shape(twinItem(t)).kind]+'</small><pre>'+E(t.question)+'</pre><pre class="teach-answer"><b>정답 '+E(t.answer)+'</b>\n'+E(t.explanation)+'</pre><label><input type="checkbox" data-review-ok '+(t.reviewed?'checked':'')+'> 문제·정답 확인함</label></div>').join('')+'<div class="teach-head teach-left">'+button('모두 체크','review-all')+button('확인한 것 저장','review-save','btn-primary')+'</div></details>';
 }
 function answerLine(ex,num,t){
  const a=ex.programs?.[num]?.answers?.[t.id];if(!a)return '';const tail={ok:a.v.length>1?'두 번째에 맞음':'한 번에 맞음',again:'한 번 틀림, 한 번 더 풀 수 있어요',retry:'두 번 틀림',wait:'선생님이 확인해 주세요'}[a.s];
  return '<p class="teach-student-answer'+(a.s==='wait'&&!ex.programs[num].results?.[t.id]?' wait':'')+'">학생 답 <b>'+E(a.v.join(' → '))+'</b> <small>'+tail+'</small></p>';
 }
 function programPanel(ex,num){
  const p=C.studentProgram(ex,num),r=p.row,waiting=p.items.filter(i=>!i.ready).map(i=>i.no+'번');
  const wrongs=r.wrongKnown?(r.wrongs.length?r.wrongs.join(', '):'0'):'';
  const twin=t=>'<div class="teach-program-twin" data-twin="'+E(t.id)+'"><pre>'+E(t.question)+'</pre>'+answerLine(ex,num,t)+'<details><summary>정답·풀이</summary><pre>'+E(t.answer+'\n'+t.explanation)+'</pre></details><div class="teach-head teach-left"><label><input type="checkbox" data-twin-reviewed '+(t.reviewed?'checked':'')+'> 문제·정답 확인함</label><label>풀이 결과 <select data-twin-result aria-label="풀이 결과">'+[['','아직'],['ok','맞음'],['retry','다시 연습']].map(([v,l])=>'<option value="'+v+'" '+((p.results[t.id]||'')===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label></div></div>';
  return '<div id="teach-program-panel"><h4>'+E(r.num+'. '+r.name)+' · '+E(reviewResult(r))+'</h4><div class="teach-head teach-left"><label>틀린 문항 번호<input id="teach-program-wrongs" placeholder="예: 3, 7 / 없으면 0" value="'+E(wrongs)+'"></label>'+button('틀린 번호 저장','program-wrongs')+'</div>'
   +(waiting.length?'<p class="teach-notice">'+waiting.join(', ')+'은 아직 원문을 확인하지 않아 문제를 만들 수 없어요. 위의 ‘문항 원문·정답·학습 내용 확인’에서 확인을 선택하고 저장해주세요.</p>':'')
   +(!r.wrongKnown?'<p>틀린 번호를 입력하면 이 학생의 연습을 만들 수 있어요.</p>':!p.items.length?'<p>틀린 문항이 없어요.</p>':p.items.map(i=>'<article><h4>'+i.no+'번'+(i.ready?' · '+E(i.q.skill):' · 원문 확인 필요')+'</h4>'+(i.q?.text?'<details><summary>틀린 문항 원문</summary><pre>'+E(i.q.text)+'</pre>'+(i.q.answer?'<p>정답: '+E(i.q.answer)+'</p>':'')+'</details>':'')+(i.twins.length?i.twins.map(twin).join(''):i.ready?'<p>아직 쌍둥이 문제가 없어요.</p>':'')+(i.need&&i.twins.length?'<p class="teach-notice">다시 연습할 문제가 있어요. 문제를 만들면 새 쌍둥이 문제가 이어서 나옵니다.</p>':'')+'</article>').join(''))
   +(p.items.length?'<div>'+(p.items.some(i=>i.need)?button('이 학생 문제 만들기','program-make','btn-primary'):'')+(p.twins.length?button('확인·결과 저장','program-save','btn-primary')+button('이 학생 연습지 인쇄','program-print'):'')+'</div>':'')+'</div>';
 }
 function programDirty(){return document.getElementById('teach-programs')?.dataset.dirty==='true';}
 async function makeTwins(ex,nums,btn){
  if(document.getElementById('teach-question-editor')?.dataset.dirty==='true')throw Error('수정한 문항 내용을 먼저 저장해주세요.');
  if(programDirty())throw Error('확인·결과를 먼저 저장해주세요.');
  const need=[...new Set(nums.flatMap(n=>C.studentProgram(ex,n).items.filter(i=>i.need).map(i=>i.no)))].sort((a,b)=>a-b);
  if(!need.length)throw Error('새로 만들 문항이 없어요. 틀린 번호와 문항 원문 확인 상태를 살펴봐주세요.');
  const label=btn?.textContent;let now=ex,made=0;
  // 묶음마다 저장해서 도중에 끊겨도 만든 문제는 남긴다
  try{for(let i=0;i<need.length;i+=4){
   if(btn)btn.textContent='만드는 중 '+i+'/'+need.length+'문항';
   const qs=need.slice(i,i+4).map(no=>now.questions.find(q=>q.no===no));
   const raw=await callTeachAI(C.personalTwinPrompt(now,qs),{temperature:0.3,maxTokens:7000,allowPartial:false,continueOnLength:false});
   examResults=await persist('tesk-exams',now.id,{...now,personalTwins:[...(now.personalTwins||[]),...C.validatePersonalTwins(raw,qs,now)]},JSON.stringify(now));
   now=examResults.find(e=>e.id===ex.id);made+=qs.length;
  }}catch(e){throw made?Error(made+'문항은 저장했고 나머지는 만들지 못했어요. '+e.message):e;}
  finally{if(btn?.isConnected)btn.textContent=label;if(made&&examDetailId===ex.id)renderExamDetail(ex.id);}
  showToast(made+'문항의 쌍둥이 문제를 만들었어요. 문제와 정답을 확인해주세요.');
 }
 function collectProgram(ex,num){
  const results=Object.fromEntries([...document.querySelectorAll('#teach-program-panel [data-twin]')].map(row=>[row.dataset.twin,row.querySelector('[data-twin-result]').value]).filter(([,v])=>v));
  const on=new Map([...document.querySelectorAll('#teach-review [data-review]')].map(r=>[r.dataset.review,r.querySelector('[data-review-ok]').checked]));
  return {personalTwins:ex.personalTwins.map(t=>on.has(t.id)?{...t,reviewed:on.get(t.id)}:t),programs:{...(ex.programs||{}),[num]:{...(ex.programs?.[num]||{}),results}}};
 }
 function saveWrongs(ex,num){
  const old=ex.results.find(r=>r.num===num),results=ex.results.map(r=>r!==old?r:C.examResult({num:r.num,name:r.name,totalQ:ex.totalQ,scoreRaw:r.score!=null&&r.took!==false&&r.scoreSource!=='equal-weight'?r.score:'',wrongRaw:document.getElementById('teach-program-wrongs').value}));
  const next={...ex,results},sum=C.examSummary(next);
  return saveExam(ex,{results,avgScore:sum.average,wrongFreq:sum.questions.filter(q=>q.wrong).sort((a,b)=>b.wrong-a.wrong).map(q=>({no:q.no,count:q.wrong}))});
 }
 function printPrograms(ex,nums){
  if(programDirty())return showToast('확인·결과를 먼저 저장해주세요.');
  const list=nums.map(n=>C.studentProgram(ex,n)).map(p=>({p,open:p.reviewed.filter(t=>p.results[t.id]!=='ok')})).filter(x=>x.open.length);
  if(!list.length)return showToast('인쇄할 문제가 없어요. 문제와 정답을 확인하고 저장하면 인쇄할 수 있어요. 이미 맞은 문제는 빠집니다.');
  const page=(html,i)=>'<section'+(i?' style="break-before:page"':'')+'>'+html+'</section>';
  // 학생 장에는 정답을 넣지 않고, 교사용 정답은 맨 뒤 따로
  print(ex.name+' 맞춤 연습',list.map(({p,open},i)=>page('<h2>'+E(p.row.num+'번 '+p.row.name)+'</h2>'+open.map((t,k)=>'<article><b>'+(k+1)+'. </b><small>(시험 '+t.sourceNo+'번 유형)</small><pre>'+E(t.question)+'</pre><p style="margin-top:60px">답:</p></article>').join(''),i)).join('')+page('<h2>교사용 정답·풀이</h2>'+list.map(({p,open})=>'<h3>'+E(p.row.num+'번 '+p.row.name)+'</h3>'+open.map((t,k)=>'<article><b>'+(k+1)+'. '+E(t.answer)+'</b><pre>'+E(t.explanation)+'</pre></article>').join('')).join(''),1));
 }
 function bindPrograms(el,ex){
  const box=el.querySelector('#teach-programs'),num=programPick.num,every=(ex.results||[]).map(r=>r.num);
  box.addEventListener('change',e=>{if(e.target.matches('[data-twin-reviewed],[data-twin-result],[data-review-ok]'))box.dataset.dirty='true';
   // 같은 문제의 확인 표시는 두 곳이 같이 움직인다
   const row=e.target.closest('[data-twin],[data-review]'),id=row?.dataset.twin||row?.dataset.review;if(id&&e.target.type==='checkbox')box.querySelectorAll('[data-twin="'+CSS.escape(id)+'"] [data-twin-reviewed],[data-review="'+CSS.escape(id)+'"] [data-review-ok]').forEach(c=>c.checked=e.target.checked);});
  box.querySelector('#teach-review')?.addEventListener('toggle',e=>{reviewOpen=e.target.open;});
  box.querySelectorAll('[data-program-num]').forEach(b=>b.onclick=()=>{if(programDirty()||el.querySelector('#teach-question-editor').dataset.dirty==='true')return showToast('수정한 내용을 먼저 저장해주세요.');programPick.num=Number(b.dataset.programNum);const jump=!!b.closest('.teach-mastery');renderExamDetail(ex.id);document.querySelector('.teach-program-students [data-program-num="'+programPick.num+'"]')?.focus({preventScroll:jump});if(jump)document.getElementById('teach-program-panel')?.scrollIntoView({block:'center'});});
  const editorSaved=()=>{if(el.querySelector('#teach-question-editor').dataset.dirty==='true')throw Error('수정한 문항 내용을 먼저 저장해주세요.');};
  return {'practice-send':b=>run('exam-save',b,()=>sendPractice(ex)),'practice-pull':b=>run('exam-pull',b,async()=>{if(programDirty())throw Error('바꾼 내용을 먼저 저장해주세요.');await pullPractice(ex.id);showToast('학생이 푼 결과를 가져왔어요.');}),'practice-stop':b=>run('exam-save',b,async()=>{if(programDirty())throw Error('바꾼 내용을 먼저 저장해주세요.');await putPractice(ex.id,null);await saveExam(ex,{practiceAt:''});showToast('학생 화면에서 거두었어요. 푼 결과는 그대로 남아 있어요.');}),'review-all':()=>box.querySelectorAll('[data-review-ok]').forEach(c=>{if(!c.checked)c.click();}),'review-save':b=>run('exam-save',b,async()=>{editorSaved();await saveExam(ex,collectProgram(ex,num));showToast('확인한 문제를 저장했어요.');}),'program-all':b=>run('exam-ai',b,()=>makeTwins(ex,every,b)),'program-make':b=>run('exam-ai',b,()=>makeTwins(ex,[num],b)),'program-save':b=>run('exam-save',b,async()=>{editorSaved();await saveExam(ex,collectProgram(ex,num));}),'program-wrongs':b=>run('exam-save',b,async()=>{editorSaved();if(programDirty())throw Error('확인·결과를 먼저 저장해주세요.');await saveWrongs(ex,num);}),'program-print':()=>printPrograms(ex,[num]),'program-print-all':()=>printPrograms(ex,every)};
 }
 renderExamDetail=function(id){const ex=examResults.find(e=>e.id===id);if(!ex){examDetailId=null;return renderExam();}const s=C.examSummary(ex),el=document.getElementById('exam-content');el.classList.add('teach-ui');
  el.innerHTML='<div class="teach-head">'+button('목록으로','back')+button('결과 인쇄 / PDF','print')+'</div><div class="card"><h3>'+E(ex.name)+'</h3><p>'+E(ex.subject)+' · '+E(ex.date)+'</p><div class="teach-stats"><span>점수 입력 <b>'+s.scored+'명</b></span><span>평균 <b>'+(s.average==null?'미산출':s.average+'점')+'</b></span><span>문항별 결과 확인 <b>'+s.known+'명</b></span></div><p>미응시·미입력은 평균에서 제외합니다. 점수만으로 오답 원인이나 학생 수준을 정하지 않습니다.</p>'+questionEditor(ex)+'</div><div class="card"><h3>학급 문항별 결과</h3><div class="teach-scroll"><table><tr><th>문항</th><th>학습 내용</th><th>오답 / 결과 확인 학생</th></tr>'+s.questions.map(q=>'<tr><td>'+q.no+'번</td><td>'+E(q.skill||'문항 확인 필요')+'</td><td>'+(q.known?q.wrong+' / '+q.known+'명':'자료 없음')+'</td></tr>').join('')+'</table></div></div><div class="card"><h3>학생별 결과</h3>'+examMatrix(ex)+examTable(ex)+'</div>'+programCard(ex)+'<div class="card"><h3>반 전체 보충 문제와 재확인</h3><p>오답이 있는 문항 중 교사가 원문·정답·학습 내용을 확인한 문항을 최대 10개 사용합니다.</p>'+button('확인한 문항으로 보충 문제 만들기','twins','btn-primary')+'<div id="teach-twins">'+(ex.twinDraft||[]).map(q=>'<article><h4>원래 '+q.sourceNo+'번 연습</h4><pre>'+E(q.question)+'</pre><details><summary>정답·풀이</summary><pre>'+E(q.answer+'\n'+q.explanation)+'</pre></details></article>').join('')+'</div>'+((ex.twinDraft||[]).length?'<label><input id="teach-twin-reviewed" type="checkbox" '+(ex.twinReviewed?'checked':'')+'> 문제·정답·풀이를 직접 확인했습니다.</label>'+button('검토 상태 저장','review')+button('검토한 문제 인쇄','print-twins'):'')+area('보충 지도 후 재확인 기록 (날짜·학생·달라진 풀이)','teach-exam-follow',ex.followUp||'')+button('재확인 기록 저장','follow','btn-primary')+'</div>';
  const editor=el.querySelector('#teach-question-editor');editor.addEventListener('input',()=>editor.dataset.dirty='true');
  // 보낸 시험을 열면 학생이 푼 결과를 알아서 가져온다 (1분에 한 번까지)
  if(ex.practiceAt&&root._db&&Date.now()-(pulled.get(id)||0)>60000){pulled.set(id,Date.now());pullPractice(id).catch(e=>console.warn('연습 결과를 가져오지 못함',e));}
  const actions={...bindPrograms(el,ex),back:()=>{examDetailId=null;renderExam();},print:()=>print(ex.name,examTable(ex)),questions:b=>run('exam-save',b,()=>{const questions=readQuestions(ex);return saveExam(ex,{questions,...C.keepPersonalTwins(ex,questions),twinDraft:[],twinReviewed:false});}),follow:b=>run('exam-save',b,()=>saveExam(ex,{followUp:document.getElementById('teach-exam-follow').value})),review:b=>run('exam-save',b,()=>saveExam(ex,{twinReviewed:document.getElementById('teach-twin-reviewed').checked})),'print-twins':()=>{if(!ex.twinReviewed)return showToast('문제·정답·풀이를 확인하고 검토 상태를 저장해주세요.');print(ex.name+' 보충 문제',(ex.twinDraft||[]).map(q=>'<article><h3>'+q.sourceNo+'번 연습</h3><pre>'+E(q.question)+'</pre></article>').join('')+'<div style="break-before:page"><h2>교사용 정답·풀이</h2>'+(ex.twinDraft||[]).map(q=>'<article><b>'+q.sourceNo+'번</b><pre>'+E(q.answer+'\n'+q.explanation)+'</pre></article>').join('')+'</div>');},twins:b=>run('exam-ai',b,async()=>{if(editor.dataset.dirty==='true')throw Error('수정한 문항 내용을 먼저 저장해주세요.');const qs=(ex.questions||[]).filter(q=>q.confirmed&&s.questions.some(x=>x.no===q.no&&x.wrong>0)).slice(0,10);if(!qs.length)throw Error('오답 결과와 확인한 원문이 있는 문항이 필요합니다.');const r=await callTeachAI(C.twinPrompt(ex,qs),{temperature:0.15,maxTokens:7000,allowPartial:false,continueOnLength:false});await saveExam(ex,{twinDraft:C.validateTwins(r,qs),twinReviewed:false});}),extract:b=>run('exam-extract',b,async()=>{if(!ex.paperText?.trim())throw Error('읽어온 시험지 본문이 없습니다. 원문을 직접 입력해주세요.');const before=JSON.stringify(readQuestions(ex)),raw=await callTeachAI(C.instructions+'\n시험 본문에서 번호별 원문을 그대로 추출하고 정답·학습 내용을 초안으로 작성하세요. 읽을 수 없는 문항은 생략하세요. 본문의 [그림]은 읽지 못한 그림 자리이고, [미주 n]은 그 번호 문항의 정답·풀이일 수 있으니 정답 초안에 참고하되 원문에는 넣지 마세요. 출력 {"questions":[{"no":1,"text":"본문의 연속된 원문","answer":"정답 초안","skill":"학습 내용 초안"}]}\nINPUT_JSON\n'+JSON.stringify({totalQ:ex.totalQ,text:ex.paperText}),{temperature:0.1,maxTokens:9000,allowPartial:false,continueOnLength:false});if(before!==JSON.stringify(readQuestions(ex)))throw Error('입력 중 문항이 바뀌었습니다. 다시 실행해주세요.');const qs=C.questions(C.parse(raw).questions.map(q=>({...q,confirmed:false})),ex.totalQ);/* 띄어쓰기·표 칸 구분·그림 표시는 AI가 빼고 옮겨도 같은 원문으로 본다 */const flat=t=>t.replace(/\[그림\]|[\s|]/g,''),source=flat(ex.paperText);for(const q of qs){if(!flat(q.text)||!source.includes(flat(q.text)))throw Error(q.no+'번 인용을 본문에서 확인할 수 없습니다.');}for(const q of qs){const tr=el.querySelector('[data-question="'+q.no+'"]');if(tr.querySelector('[data-q="confirmed"]').checked)continue;for(const k of ['text','answer','skill'])tr.querySelector('[data-q="'+k+'"]').value=q[k];}showToast('초안을 채웠어요. 시험지와 대조한 뒤 확인·저장해주세요.');})};bind(el,actions);
 };
 const feedbackDrafts=new Map();
 generateWritingFeedbackOnlyAI=async function(w){const m=aiMasker(w.studentNum),mw=maskWriting(w,m);/* 이름을 가린 글로 묻고 인용도 가린 글에서 확인한다 */const r=m.unmaskDeep(C.validateWriting(await callTeachAI(C.writingPrompt(mw),{temperature:0.15,maxTokens:2000,allowPartial:false,continueOnLength:false,privacy:m}),mw));feedbackDrafts.set(C.signature(w),r);return r.feedback;};
 const originalWritingDetail=renderPeskWritingDetail;
 renderPeskWritingDetail=function(id){originalWritingDetail(id);const w=peskWritingsAll.find(x=>x.id===id),el=document.getElementById('writing-content');if(!w)return;el.classList.add('teach-ui');const form=document.getElementById('pesk-feedback-form-'+id);if(!form)return;
  form.dataset.basis=C.signature(w);
  const context=w.teachingContext||{},panel=document.createElement('div');panel.className='card teach-writing-coach';panel.innerHTML='<h3>읽기 → 한 가지 고치기 → 다시 확인</h3>'+(w.needsRevisionReview?'<p class="teach-notice">학생이 고쳐 썼어요. 기존 피드백과 평가는 이전 글을 기준으로 했으므로 새 글을 확인해주세요.</p>':'')+'<details><summary>이번 글의 지도 기준</summary><div class="teach-grid">'+field('학년 (선택)','teach-writing-grade',context.grade||'')+field('글을 읽을 사람 (선택)','teach-writing-audience',context.audience||'')+'</div>'+area('실제 과제와 수업에서 배운 기준','teach-writing-task',context.task||'')+'</details>'+area('이번에 고쳐 볼 한 가지 (학생에게 전달)','teach-writing-goal',w.learningGoal||'',2)+'<div id="teach-writing-evidence"></div>'+button('이전 글과 비교하기','history')+'<div id="teach-writing-history"></div><p>AI가 작성한 제안은 선생님이 확인한 뒤 피드백 전송 버튼으로 전달합니다.</p>';
  form.before(panel);bind(panel,{history:b=>run('writing-history',b,async()=>{const entries=await writingStore().history(id);if(document.getElementById('pesk-feedback-form-'+id)?.dataset.basis!==C.signature(w))return;const out=document.getElementById('teach-writing-history');out.innerHTML=entries.length?'<label>비교할 이전 글<select id="teach-writing-version">'+entries.map((r,i)=>'<option value="'+i+'">'+r.revision+'차 · '+E(r.archivedAt||'')+'</option>').join('')+'</select></label><div id="teach-writing-compare"></div>':'<p>업데이트 이후 고쳐 쓴 기록부터 비교할 수 있어요.</p>';if(!entries.length)return;const draw=()=>{const old=entries[Number(document.getElementById('teach-writing-version').value)];document.getElementById('teach-writing-compare').innerHTML='<div class="teach-grid"><div><h4>'+old.revision+'차 글</h4><pre>'+E(old.content)+'</pre><b>당시 피드백</b><p>'+E(old.feedback||'없음')+'</p></div><div><h4>현재 글 · '+(w.revision||1)+'차</h4><pre>'+E(w.content)+'</pre></div></div>';};document.getElementById('teach-writing-version').onchange=draw;draw();})});
  const original=[...el.querySelectorAll(':scope > .card')].find(card=>card.textContent.includes('학생 작성 내용'));
  if(original){original.classList.add('teach-original');const layout=document.createElement('div');layout.className='teach-writing-layout';original.before(layout);const side=document.createElement('div');layout.append(original,side);side.append(panel,form);}
 };
 generateWritingFeedbackAI=async function(id){const w=peskWritingsAll.find(x=>x.id===id),btn=document.getElementById('ai-writing-fb-btn');if(!w)return;await run('writing-ai',btn,async()=>{const sig=C.signature(w),context={grade:document.getElementById('teach-writing-grade').value,audience:document.getElementById('teach-writing-audience').value,task:document.getElementById('teach-writing-task').value};const text=await generateWritingFeedbackOnlyAI({...w,teachingContext:context});const live=peskWritingsAll.find(x=>x.id===id);if(!live||C.signature(live)!==sig||document.getElementById('pesk-feedback-form-'+id)?.dataset.basis!==sig)throw Error('분석 중 글이 바뀌었어요. 최신 글로 다시 실행해주세요.');if(JSON.stringify(context)!==JSON.stringify({grade:document.getElementById('teach-writing-grade').value,audience:document.getElementById('teach-writing-audience').value,task:document.getElementById('teach-writing-task').value}))throw Error('지도 기준이 바뀌었어요. 다시 실행해주세요.');const r=feedbackDrafts.get(sig);document.getElementById('pesk-fb-text').value=text;document.getElementById('teach-writing-goal').value=r.nextStep;document.getElementById('teach-writing-evidence').innerHTML='<blockquote>'+E(r.quote)+'</blockquote><p><b>잘한 점:</b> '+E(r.strength)+'</p><p><b>물어볼 질문:</b> '+E(r.question)+'</p>';const p=document.querySelector('.teach-original p');if(p){const i=w.content.indexOf(r.quote);p.innerHTML=E(w.content.slice(0,i))+'<mark>'+E(r.quote)+'</mark>'+E(w.content.slice(i+r.quote.length));}showToast('원문에 있는 인용을 확인했어요. 제안을 검토한 뒤 전달해주세요.');});};
 submitPeskFeedback=async function(id){const form=document.getElementById('pesk-feedback-form-'+id);if(!form)return;const feedback=document.getElementById('pesk-fb-text').value.trim(),goal=document.getElementById('teach-writing-goal').value.trim(),basis=form.dataset.basis;if(!feedback)return showToast('피드백을 입력해주세요.');const context={grade:document.getElementById('teach-writing-grade').value,audience:document.getElementById('teach-writing-audience').value,task:document.getElementById('teach-writing-task').value};await run('writing-feedback',form.querySelector('.btn-primary'),async()=>{const saved=await writingStore().update(id,current=>{if(C.signature(current)!==basis)throw Error('학생이 글을 수정했어요. 최신 글을 확인하고 피드백을 다시 보내주세요.');return {...current,feedback,learningGoal:goal,teachingContext:context,feedbackDate:today(),feedbackBasisRevision:current.revision||1,needsRevisionReview:false,status:'reviewed'};});applyPeskWritingEntry(saved);showToast('피드백을 전달했어요.');renderPeskWritingDetail(id);});};
 const oldSubmitWriting=submitWriting;
 submitWriting=async function(){await run('direct-writing',document.querySelector('#modal-new-writing .btn-purple'),async()=>{try{await oldSubmitWriting();}finally{const b=document.querySelector('#modal-new-writing .btn-purple');if(b){b.disabled=false;b.textContent='AI 피드백 등록';}}});};
 // COUNSEL
 // 흐름: 학생의 상담 신청 → 먼저 [읽음 처리] 또는 [상담 진행]을 고른다.
 //       진행한 상담은 상세 화면에서 [결과 누적 입력] 또는 [AI로 분석하기]를 고른다.
 let counselStudentNum=null,counselPanel='';   // 종합 보고서에서 특정 학생으로 들어온 경우 / 상세 화면에서 연 단계
 function counselState(r){return states[r.state]?r.state:'active';}
 const studentMatch=r=>counselStudentNum==null||Number(r.studentNum)===Number(counselStudentNum);
 function counselMatches(r){return studentMatch(r)&&(counselFilter==='all'||counselState(r)===counselFilter)&&(r.studentName+' '+r.studentNum+' '+r.type).includes(counselQuery);}
 const sessionsOf=r=>C.counselSessions(r);
 function requestCard(r,read){
  const urg=window.SafetySignals?SafetySignals.urgencyOf(r):0,flag=window.safetyFor?safetyFor('request',r.id):null;
  return '<article class="teach-request'+(urg===2||flag?' urgent':'')+'"><b>'+E(r.studentName)+'</b> · '+E(r.date)+(urg===2?' · <b style="color:#dc2626">많이 급해요</b>':urg===1?' · <b style="color:#b45309">조금 급해요</b>':'')+(read?' · <small>읽음 '+E(r.readAt||'')+'</small>':'')+'<p>'+E(String(r.reason||r.message||'').replace(/\s*\[(?:많이|조금) 급해요\]\s*$/,''))+'</p>'+(flag?safetyBannerHtml(flag):'')+'<div class="teach-head teach-left">'
   +(read?'':'<button class="btn btn-sm btn-secondary" data-request-read="'+E(r.id)+'">읽음 처리</button>')
   +(r.status==='accepted'
     ?(counselRecords.some(c=>c.id===r.counselId)?'<button class="btn btn-sm btn-primary" data-request-open="'+E(r.counselId)+'">상담 기록 열기</button>':'')
     :'<button class="btn btn-sm btn-primary" data-request-start="'+E(r.id)+'">상담 진행</button>')
   +'<button class="btn btn-sm btn-secondary" data-request-delete="'+E(r.id)+'">삭제</button></div></article>';
 }
 async function deleteRequest(id,btn){const req=counselRequests.find(r=>r.id===id);if(!req)return;
  if(!await openAppConfirmModal({title:'상담 신청 삭제',message:(req.studentName||'')+' 학생의 상담 신청을 목록에서 지울까요?',submitText:'삭제',danger:true}))return;
  await run('counsel-request-delete',btn,async()=>{counselRequests=await persist('tesk-counsel-requests',req.id,null,JSON.stringify(req));renderCounsel();showToast('상담 신청을 지웠어요.');});}
 async function markRequestRead(id,btn){await run('counsel-request-read',btn,async()=>{const req=counselRequests.find(r=>r.id===id);if(!req)return;
  counselRequests=await persist('tesk-counsel-requests',req.id,{...req,status:'read',readAt:localDate()},JSON.stringify(req));renderCounsel();showToast('읽음 처리했어요. 필요하면 나중에 [상담 진행]을 누를 수 있어요.');});}
 async function startCounselFromRequest(id,btn){await run('counsel-request-start',btn,async()=>{const req=counselRequests.find(r=>r.id===id);if(!req)return;
  const s=students.find(x=>Number(x.num)===Number(req.studentNum));const cid=uid();
  const record=C.counsel({id:cid,studentNum:req.studentNum,studentName:s?.name||req.studentName,requestId:req.id,date:localDate(),type:req.topic||'학생 신청 상담',state:'active',voice:req.reason||req.message||'(상담 신청)',sessions:[]});
  counselRecords=await persist('tesk-counsels',cid,record);
  try{counselRequests=await persist('tesk-counsel-requests',req.id,{...req,status:'accepted',counselId:cid},JSON.stringify(req));}catch(e){showToast('상담은 시작했지만 신청 상태는 갱신하지 못했어요.');}
  counselDetailId=cid;counselPanel='';renderCounsel();showToast('상담을 시작했어요. 결과를 누적 입력하거나 AI로 분석할 수 있어요.');});}
 renderCounsel=function(){if(counselDetailId)return renderCounselDetail(counselDetailId);const el=document.getElementById('counsel-content');el.classList.add('teach-ui');
  const rank=r=>(window.safetyFor&&safetyFor('request',r.id)?10:0)+(window.SafetySignals?SafetySignals.urgencyOf(r):0);
  const pending=counselRequests.filter(r=>r.status==='pending'&&studentMatch(r)).sort((a,b)=>rank(b)-rank(a)),read=counselRequests.filter(r=>r.status==='read'&&studentMatch(r)),accepted=counselRequests.filter(r=>r.status==='accepted'&&studentMatch(r));
  const who=counselStudentNum!=null?(students.find(s=>Number(s.num)===Number(counselStudentNum))?.name||counselStudentNum+'번'):'';
  el.innerHTML=(window.safetyListHtml?safetyListHtml():'')+'<div class="card"><div class="teach-head"><h3>상담과 다음 약속</h3><span>'+('Notification' in window&&Notification.permission!=='granted'?'<button class="btn btn-sm btn-secondary" onclick="enableCounselNotice()">🔔 긴급 알림 켜기</button> ':'')+button('상담 기록 작성','new','btn-primary')+'</span></div><p>학생의 말과 교사 관찰을 구분하고, 함께 정한 지원을 다시 확인합니다. 감정만으로 위험 등급을 정하지 않습니다.</p>'
   +(who?'<p class="teach-filter-chip"><b>'+E(who)+'</b> 학생의 상담만 보는 중 '+button('전체 보기','all-students')+'</p>':'')
   +'<div class="teach-stats">'+Object.entries(states).map(([k,v])=>'<span>'+v+' <b>'+counselRecords.filter(r=>studentMatch(r)&&counselState(r)===k).length+'건</b></span>').join('')+'</div>'
   +'<h4>새 상담 신청 '+pending.length+'건</h4><p class="teach-hint">먼저 <b>읽음 처리</b>(확인만)할지, <b>상담 진행</b>할지 골라 주세요.</p>'+(pending.map(r=>requestCard(r,false)).join('')||'<p>대기 중인 상담 신청이 없어요.</p>')
   +(read.length?'<details class="teach-read-requests"><summary>읽음 처리한 신청 '+read.length+'건</summary>'+read.slice().reverse().map(r=>requestCard(r,true)).join('')+'</details>':'')
   +(accepted.length?'<details class="teach-read-requests"><summary>상담으로 진행한 신청 '+accepted.length+'건 · 필요 없으면 지워 주세요</summary>'+accepted.slice().reverse().map(r=>requestCard(r,true)).join('')+'</details>':'')
   +'</div><div class="card"><div class="teach-grid">'+field('학생 이름·번호·유형 검색','teach-counsel-search',counselQuery)+'<label>진행 상태<select id="teach-counsel-filter"><option value="all">전체</option>'+Object.entries(states).map(([k,v])=>'<option value="'+k+'" '+(k===counselFilter?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div><div id="teach-counsel-list"></div></div>';
  const draw=()=>{document.getElementById('teach-counsel-list').innerHTML=counselRecords.filter(counselMatches).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(r=>{const n=sessionsOf(r).length;return '<button class="teach-list" data-record="'+E(r.id)+'"><b>'+E(r.studentName)+' · '+E(states[counselState(r)])+(n?' · 누적 '+n+'회':'')+'</b><span>'+E(r.date+' · '+r.type)+' · '+E((r.voice||r.content||'').slice(0,80))+'</span>'+(r.reviewDate?'<small>재확인 '+E(r.reviewDate)+(r.reviewDate<=localDate()&&counselState(r)!=='closed'?' · 약속 확인':'')+'</small>':'')+'</button>';}).join('')||'<p>조건에 맞는 상담 기록이 없습니다.</p>';el.querySelectorAll('[data-record]').forEach(b=>b.onclick=()=>{counselDetailId=b.dataset.record;counselPanel='';renderCounsel();});};
  bind(el,{new:()=>openCounselModal(counselStudentNum!=null?{studentNum:counselStudentNum}:{}),'all-students':()=>{counselStudentNum=null;renderCounsel();}});
  el.querySelectorAll('[data-request-read]').forEach(b=>b.onclick=()=>markRequestRead(b.dataset.requestRead,b));
  el.querySelectorAll('[data-request-start]').forEach(b=>b.onclick=()=>startCounselFromRequest(b.dataset.requestStart,b));
  el.querySelectorAll('[data-request-delete]').forEach(b=>b.onclick=()=>deleteRequest(b.dataset.requestDelete,b));
  el.querySelectorAll('[data-request-open]').forEach(b=>b.onclick=()=>{counselDetailId=b.dataset.requestOpen;counselPanel='';renderCounsel();});
  document.getElementById('teach-counsel-search').oninput=e=>{counselQuery=e.target.value;draw();};document.getElementById('teach-counsel-filter').onchange=e=>{counselFilter=e.target.value;draw();};draw();updateCounselBadge();};
 openCounselModal=function(raw={}){const record=typeof raw==='object'?raw:{},date=dateInput(record.date)||localDate();counselDraft={...record};const modal=document.querySelector('#modal-new-counsel .modal-body');modal.classList.add('teach-ui');modal.innerHTML='<div class="teach-grid"><label>학생<select id="counsel-student">'+students.map(s=>'<option value="'+s.num+'" '+(Number(record.studentNum)===Number(s.num)?'selected':'')+'>'+E(s.num+'. '+s.name)+'</option>').join('')+'</select></label>'+field('상담 날짜','teach-counsel-date',date,'date')+'</div><div class="teach-grid">'+field('상담 유형','counsel-type',record.type||'학교생활')+'<label>진행 상태<select id="teach-counsel-state">'+Object.entries(states).map(([k,v])=>'<option value="'+k+'" '+(counselState(record)===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'+field('학생이 표현한 감정 (선택)','teach-counsel-mood',record.mood||'')+area('학생이 한 말 · 직접 들은 표현','teach-counsel-voice',record.voice||'')+area('교사가 관찰한 사실 · 언제 어디서 어떤 일이 있었나요?','counsel-text-input',record.content||'')+area('학생이 원하는 도움','teach-counsel-need',record.need||'')+area('함께 정한 지원 계획','counsel-plan',record.plan||'')+field('다시 확인할 날짜','teach-counsel-review',record.reviewDate||'','date')+area('재확인 결과 · 학생이 경험한 변화','teach-counsel-outcome',record.outcome||'')+'<p>입력한 기록은 교사 전용으로 저장합니다. AI 준비 버튼을 누르기 전에는 AI에 보내지 않습니다.</p>';openModal('modal-new-counsel');};
 submitCounsel=async function(){const btn=document.querySelector('#modal-new-counsel .modal-footer button:last-child');await run('counsel-save',btn,async()=>{const s=students.find(s=>s.num===Number(document.getElementById('counsel-student').value));if(!s)throw Error('학생을 선택해주세요.');const id=counselDraft.id||uid(),record=C.counsel({...counselDraft,id,studentNum:s.num,studentName:s.name,date:document.getElementById('teach-counsel-date').value,type:document.getElementById('counsel-type').value,state:document.getElementById('teach-counsel-state').value,mood:document.getElementById('teach-counsel-mood').value,voice:document.getElementById('teach-counsel-voice').value,content:document.getElementById('counsel-text-input').value,need:document.getElementById('teach-counsel-need').value,plan:document.getElementById('counsel-plan').value,reviewDate:document.getElementById('teach-counsel-review').value,outcome:document.getElementById('teach-counsel-outcome').value});const previous=counselRecords.find(r=>r.id===id);if(previous){record.history=[...(previous.history||[]),Object.fromEntries(['date','content','voice','need','plan','outcome','state','reviewDate','updatedAt'].filter(k=>previous[k]!=null).map(k=>[k,previous[k]]))].slice(-12);}
  counselRecords=await persist('tesk-counsels',id,record,previous?JSON.stringify(counselDraft):undefined);
  if(record.requestId){try{const request=counselRequests.find(r=>r.id===record.requestId);if(request&&request.status!=='accepted')counselRequests=await persist('tesk-counsel-requests',request.id,{...request,status:'accepted',counselId:id},JSON.stringify(request));}catch(e){showToast('상담은 저장됐지만 신청 상태는 갱신하지 못했어요.');}}
  closeModal('modal-new-counsel');counselDetailId=id;counselPanel='';renderCounsel();showToast('상담과 다음 약속을 저장했어요.');
 });};
 // ── 상담 AI: 준비(할 일·발문) / 누적 기록 분석. 결과는 확인 후 [누적 기록에 저장]하면 기록에 쌓인다 ──
 const AI_KIND={parent:{title:'👪 학부모 상담 준비',rows:[['기록 근거','quote'],['처음 건넬 말','opening'],['전할 관찰 사실','share'],['가정에 여쭐 질문','ask'],['함께 해 볼 일','together'],['피할 표현','avoid']]},prep:{title:'🧭 상담 준비 · 할 일과 발문',rows:[['기록 근거','quote'],['교사가 할 일','todo'],['처음 건넬 말','opening'],['이야기를 듣는 발문','questions'],['마무리 질문','closing'],['피할 말·행동','avoid']]},
  review:{title:'📈 누적 기록 분석',rows:[['기록 근거','quote'],['지난 상담과 달라진 점','change'],['이어지는 약속·남은 과제','kept'],['교사가 할 일','todo'],['다음 상담 발문','questions'],['다음에 확인할 점','nextFocus']]}};
 function aiResultHtml(kind,result){return AI_KIND[kind].rows.map(([label,k])=>{const v=result[k];return '<div class="teach-ai-row"><b>'+label+'</b>'+(Array.isArray(v)?'<ul>'+v.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul>':'<p>'+E(v)+'</p>')+'</div>';}).join('');}
 function aiNotesHtml(r){const notes=Array.isArray(r.aiNotes)?r.aiNotes:[];if(!notes.length)return '';
  return '<details class="card teach-ai-notes" open><summary>AI 분석 기록 '+notes.length+'회 · 선생님이 저장한 것만</summary>'+notes.slice().reverse().map(n=>'<article><div class="teach-head teach-left"><b>'+E(AI_KIND[n.kind]?.title||'AI 분석')+' · '+E(n.date||'')+(n.sessions?' · 누적 '+n.sessions+'회 기준':'')+(n.ai?' · '+E(aiStampText(n.ai)):'')+'</b><button class="btn btn-sm btn-secondary" data-ai-note-delete="'+E(n.id)+'">삭제</button></div>'+(AI_KIND[n.kind]?aiResultHtml(n.kind,n.result||{}):'')+'</article>').join('')+'</details>';}
 async function runCounselAI(btn,r,kind){const id=r.id;await run('counsel-ai',btn,async()=>{const sig=JSON.stringify(r);
  const m=aiMasker(r.studentNum),mr=maskCounsel(r,m);   // 기록 속 이름(다른 학생 포함)을 가려서 보낸다
  const raw=await callTeachAI(kind==='prep'?C.counselPrepPrompt(mr):kind==='parent'?C.counselParentPrompt(mr):C.counselReviewPrompt(mr),{temperature:0.1,maxTokens:2400,allowPartial:false,continueOnLength:false,privacy:m});
  const result=m.unmaskDeep(kind==='prep'?C.validateCounselPrep(raw,mr):kind==='parent'?C.validateCounselParent(raw,mr):C.validateCounselReview(raw,mr));
  if(counselDetailId!==id||JSON.stringify(counselRecords.find(c=>c.id===id))!==sig)throw Error('상담 기록이 바뀌었습니다. 다시 실행해주세요.');
  const box=document.getElementById('teach-counsel-ai');
  box.innerHTML='<div class="teach-ai-result"><h4>'+AI_KIND[kind].title+'</h4><p class="teach-hint">기록을 인용한 참고 제안입니다. 학생과 확인하며 쓰고, 필요한 것만 저장하세요.</p>'+aiResultHtml(kind,result)+'<div class="teach-head teach-left">'+button('💾 누적 기록에 저장','ai-save','btn-primary')+button('닫기','ai-close')+'</div></div>';
  bind(box,{'ai-close':()=>{box.innerHTML='';},'ai-save':b=>run('counsel-ai-save',b,async()=>{const live=counselRecords.find(c=>c.id===id);if(!live)throw Error('상담 기록을 찾지 못했어요.');
   const note={id:uid(),kind,date:localDate(),at:new Date().toISOString(),sessions:sessionsOf(live).length,result,ai:aiStamp('counsel-'+kind)};
   counselRecords=await persist('tesk-counsels',id,{...live,aiNotes:[...(Array.isArray(live.aiNotes)?live.aiNotes:[]),note].slice(-20)},JSON.stringify(live));
   counselPanel='';renderCounselDetail(id);showToast('AI 분석을 누적 기록에 저장했어요.');})});
 });}
 async function deleteAINote(id,noteId,btn){const live=counselRecords.find(c=>c.id===id);if(!live)return;
  if(!await openAppConfirmModal({title:'AI 분석 기록 삭제',message:'이 AI 분석 기록을 지울까요? 상담 결과는 그대로 남아요.',submitText:'삭제',danger:true}))return;
  await run('counsel-ai-note-delete',btn,async()=>{counselRecords=await persist('tesk-counsels',id,{...live,aiNotes:(live.aiNotes||[]).filter(n=>n.id!==noteId)},JSON.stringify(live));renderCounselDetail(id);});}
 renderCounselDetail=function(id){const r=counselRecords.find(c=>c.id===id);if(!r){counselDetailId=null;return renderCounsel();}const el=document.getElementById('counsel-content');el.classList.add('teach-ui');const labels=[['학생이 한 말','voice'],['교사가 관찰한 사실','content'],['학생이 원하는 도움','need'],['함께 정한 지원','plan'],['재확인 결과','outcome']];const sessions=sessionsOf(r);
  const sessionForm='<div class="teach-grid">'+field('상담한 날짜','teach-session-date',localDate(),'date')+'<label>진행 상태<select id="teach-session-state">'+Object.entries(states).map(([k,v])=>'<option value="'+k+'" '+(counselState(r)===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'+area('이번 상담 내용 · 결과 (학생의 말, 관찰, 변화)','teach-session-note','',4)+area('다음 약속 · 다음에 확인할 것 (선택)','teach-session-next','',2)+field('다음에 다시 확인할 날짜 (선택)','teach-session-review',r.reviewDate||'','date')+'<div class="teach-head">'+button('누적 결과 저장','session-save','btn-primary')+button('취소','panel-close')+'</div>';
  el.innerHTML='<div class="teach-head teach-left">'+button('목록으로','back')+button('기록 전체 수정','edit')+button('기록 인쇄','print')+button('기록 삭제','delete')+'</div>'
   +'<div class="card teach-next-step"><h3>'+E(r.studentName)+' · '+E(states[counselState(r)])+(sessions.length?' · 누적 '+sessions.length+'회':'')+'</h3><p>다음에 할 일을 골라 주세요.</p><div class="teach-head teach-left">'+button('📝 상담 결과 누적 입력','session','btn-primary')+button('🧭 상담 준비 AI · 할 일과 발문','prep','btn-purple')+button('👪 학부모 상담 준비 AI','parent','btn-purple')+button('📈 누적 기록 AI 분석'+(sessions.length?'':' (결과 입력 후)'),'ai','btn-purple')+'</div>'
   +'<div id="teach-counsel-panel">'+(counselPanel==='session'?sessionForm:'')+'</div><div id="teach-counsel-ai"></div></div>'
   +aiNotesHtml(r)
   +'<div class="card"><h4>누적 상담 결과 '+sessions.length+'회</h4>'+(sessions.slice().reverse().map((x,i)=>'<article><b>'+(sessions.length-i)+'회차 · '+E(x.date||'')+(x.state?' · '+E(states[x.state]||''):'')+'</b><pre>'+E(x.note)+'</pre>'+(x.next?'<p>다음 약속: '+E(x.next)+'</p>':'')+'</article>').join('')||'<p>아직 누적한 결과가 없어요. [상담 결과 누적 입력]으로 상담할 때마다 기록해 두세요.</p>')+'</div>'
   +'<div class="card"><p>'+E(r.date+' · '+r.type)+(r.mood?' · 학생이 표현한 감정: '+E(r.mood):'')+'</p>'+(r.schemaVersion!==2?'<p>이전 기록입니다. 당시 자동으로 붙인 위험 등급은 현재 상담 판단에 사용하지 않습니다.</p>':'')+(r.reviewDate?'<p>다시 확인할 날짜: '+E(r.reviewDate)+'</p>':'')+labels.map(([label,k])=>r[k]?'<h4>'+label+'</h4><pre>'+E(r[k])+'</pre>':'').join('')+'<p class="teach-hint">AI 분석은 이 기록의 학생 발언·관찰·원하는 도움·지원·재확인 내용과 최근 누적 결과만 보냅니다. 이름·감정 항목과 다른 상담 기록은 보내지 않습니다. 다만 자유서술에 적힌 이름은 포함될 수 있으니 내용을 먼저 확인해주세요.</p></div>'
   +'<details class="card"><summary>이 기록의 수정 이력 · 최근 '+(r.history||[]).length+'회</summary>'+(r.history||[]).slice().reverse().map(h=>'<article><b>'+E(h.date)+' · '+E(states[h.state]||'이전 기록')+'</b>'+labels.map(([label,k])=>h[k]?'<p>'+label+': '+E(h[k])+'</p>':'').join('')+'</article>').join('')+'</details><div class="card"><h3>이 학생의 다른 상담</h3>'+(counselRecords.filter(x=>x.id!==id&&Number(x.studentNum)===Number(r.studentNum)).sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>'<button class="teach-list" data-timeline="'+E(x.id)+'">'+E(x.date+' · '+x.type)+' · '+E(states[counselState(x)])+'</button>').join('')||'<p>다른 상담 기록이 없어요.</p>')+'</div>';
  bind(el,{delete:async b=>{if(await openAppConfirmModal({title:'상담 기록 삭제',message:'이 상담 기록과 수정 이력을 삭제할까요? 되돌릴 수 없습니다.',submitText:'삭제',danger:true}))await run('counsel-delete',b,async()=>{counselRecords=await persist('tesk-counsels',id,null,JSON.stringify(r));
    const req=counselRequests.find(q=>q.id===r.requestId||q.counselId===id);if(req){try{counselRequests=await persist('tesk-counsel-requests',req.id,null,JSON.stringify(req));}catch(e){showToast('상담 기록은 지웠지만 신청은 남아 있어요. 신청 목록에서 지워 주세요.');}}
    counselDetailId=null;renderCounsel();});},back:()=>{counselDetailId=null;counselPanel='';renderCounsel();},edit:()=>openCounselModal(r),print:()=>print(r.studentName+' 상담 기록',labels.map(([label,k])=>'<h3>'+label+'</h3><pre>'+E(r[k]||'기록 없음')+'</pre>').join('')+'<h3>누적 상담 결과</h3>'+(sessions.map((x,i)=>'<p><b>'+(i+1)+'회차 '+E(x.date||'')+'</b></p><pre>'+E(x.note)+(x.next?'\n다음 약속: '+E(x.next):'')+'</pre>').join('')||'<pre>기록 없음</pre>')),
   session:()=>{counselPanel='session';renderCounselDetail(id);document.getElementById('teach-session-note')?.focus();},
   'panel-close':()=>{counselPanel='';renderCounselDetail(id);},
   'session-save':b=>run('counsel-session',b,async()=>{const live=counselRecords.find(c=>c.id===id);if(!live)throw Error('상담 기록을 찾지 못했어요.');const note=document.getElementById('teach-session-note').value.trim();if(!note)throw Error('이번 상담 내용이나 결과를 입력해주세요.');
    const date=document.getElementById('teach-session-date').value||localDate(),state=document.getElementById('teach-session-state').value,nextText=document.getElementById('teach-session-next').value.trim(),review=document.getElementById('teach-session-review').value;
    const next=C.counsel({...live,state,reviewDate:review||'',sessions:[...sessionsOf(live),{id:uid(),date,note,next:nextText,state,at:new Date().toISOString()}]});
    counselRecords=await persist('tesk-counsels',id,next,JSON.stringify(live));counselPanel='';renderCounselDetail(id);showToast('상담 결과를 누적했어요. ('+sessionsOf(next).length+'회차)');}),
   prep:b=>runCounselAI(b,r,'prep'),
   parent:b=>runCounselAI(b,r,'parent'),
   ai:b=>{if(!sessions.length)return showToast('상담 결과를 먼저 누적 입력해 주세요. 그 기록을 바탕으로 분석해요.');runCounselAI(b,r,'review');}});
  el.querySelectorAll('[data-ai-note-delete]').forEach(b=>b.onclick=()=>deleteAINote(id,b.dataset.aiNoteDelete,b));el.querySelectorAll('[data-timeline]').forEach(b=>b.onclick=()=>{counselDetailId=b.dataset.timeline;counselPanel='';renderCounsel();});
 };
 // 종합 보고서 등에서 특정 학생의 상담으로 바로 연다. 상담 기록이 있으면 가장 최근 기록, 신청만 있으면 그 학생의 신청 목록.
 root.openStudentCounsel=function(num,recordId){const n=Number(num);const recs=counselRecords.filter(c=>Number(c.studentNum)===n).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const target=recordId?recs.find(c=>c.id===recordId):recs[0];counselStudentNum=n;counselFilter='all';counselQuery='';counselPanel='';counselDetailId=target?target.id:null;goPage('counsel');};
 // 사이드바·홈에서 들어올 때는 보고서에서 걸어 둔 학생 필터와 열린 기록을 푼다.
 root.resetCounselView=function(){counselStudentNum=null;counselPanel='';counselDetailId=null;};
 root.studentCounselSummary=function(num){const n=Number(num);return {records:counselRecords.filter(c=>Number(c.studentNum)===n).length,requests:counselRequests.filter(r=>Number(r.studentNum)===n&&['pending','read'].includes(r.status)).length};};
 // Portfolio summary is shared across the three workspaces.
 function learningOverview(){return '<details class="card teach-overview"><summary>학생별 글쓰기·시험·상담 한눈에</summary><p>현재 자료의 처리 상태입니다. 학생의 능력이나 위험 등급을 나타내지 않습니다.</p><div class="teach-scroll"><table><tr><th>학생</th><th>글쓰기</th><th>시험</th><th>상담</th></tr>'+students.slice().sort((a,b)=>a.num-b.num).map(s=>{const ws=peskWritingsAll.filter(w=>Number(w.studentNum)===Number(s.num)),ex=examResults.slice().reverse().find(e=>e.results.some(r=>Number(r.num)===Number(s.num))),r=ex?.results.find(r=>Number(r.num)===Number(s.num)),cs=counselRecords.filter(c=>Number(c.studentNum)===Number(s.num));return '<tr><th>'+E(s.name)+'</th><td>'+ws.length+'편 · 고쳐 쓴 글 확인 '+ws.filter(w=>w.needsRevisionReview).length+'편</td><td>'+E(ex?ex.name+' · '+reviewResult(r):'자료 없음')+'</td><td>진행 중 '+cs.filter(c=>counselState(c)!=='closed').length+'건</td></tr>';}).join('')+'</table></div></details>';}
 const wrapPage=(fn,id)=>function(...args){const result=fn(...args),el=document.getElementById(id);if(el&&!el.querySelector('.teach-overview'))el.insertAdjacentHTML('beforeend',learningOverview());return result;};
 renderExam=wrapPage(renderExam,'exam-content');renderWriting=wrapPage(renderWriting,'writing-content');
 root.TeachingUI={persist,saveExam,removePracticeStudent};
})(window);
