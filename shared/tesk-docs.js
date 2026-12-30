/* 공문에서 결과보고서까지의 화면: 공문 올려 사업 만들기, 사업 정보, 문서 만들기, 내기 전 검사(업무 화면) + 「문서 쓰기」 위의 사업 줄.
   계산 = doc-flow.js. 저장은 tesk-work.js 의 사업(info 칸)과 문서 보관함을 그대로 쓴다. */
(function(root){
'use strict';
const F=root.DocFlow,W=root.WorkCore,A=()=>root.TeskWork.api,h=v=>escHtml(String(v??'')),$=id=>document.getElementById(id);
const PLAN_KINDS={plan:'계획서',trip:'현장체험학습 계획',report:'결과보고서',settle:'정산서',minutes:'회의록',klass:'학급경영계획'},RESULT=['gm-result','pl-result','pm-result','lt-result'];
const D={jobId:'',style:{},saved:{},letter:null,paste:false,kept:{}};   // kept: 탭마다 사업에 넣어 둔 글. 그대로면 새로 채울 때 묻지 않는다
const job=id=>A().jobs().find(j=>j.id===id),yearOf=j=>W.schoolYear(j.doneAt||j.due||j.created||A().today());
const tabNo=()=>typeof _aiAssistTab==='number'?_aiAssistTab:0,planKind=()=>$('pl-kind')?.value||'plan',kindNow=()=>['gongmun',planKind(),'pumi','letter'][tabNo()]||'';
const docsOf=j=>A().allFiles().filter(f=>f.jobId===j.id),money=j=>root.TeskBudget?.forJob(j)||[];
const resultText=()=>{const t=$(RESULT[tabNo()])?.textContent||'';return root.TeskAssist?.isPlaceholder(t)?'':t.trim();};

/* ── 받은 공문 ── */
function letterBar(){
 return `<div class="ev-actions dc-in"><label class="btn btn-secondary ev-file">📄 공문 올려 사업 만들기<input type="file" multiple accept=".hwp,.hwpx,.pdf,.txt,.docx" data-dc-up aria-label="받은 공문 올리기"></label><button type="button" class="ev-link" data-dc-paste="${D.paste?'':'1'}">${D.paste?'붙여 넣기 닫기':'공문 글 붙여 넣기'}</button></div>
 ${D.paste?`<form class="ev-edit" data-wk-form="dcPaste"><label class="wk-l">받은 공문의 글<textarea name="t" rows="6" required placeholder="K-에듀파인에서 공문 본문을 복사해 붙여 넣어 주세요."></textarea></label><div class="ev-foot"><button class="btn btn-primary">공문 읽기</button></div></form>`:''}`;
}
async function readFiles(list,jobId=''){
 const got=[];showToast('공문을 읽는 중이에요…');
 for(const f of list){try{const r=await root.WorkFiles.read(f);got.push({name:f.name,text:r.text||'',file:f});}catch(e){got.push({name:f.name,text:'',file:f});}}
 // 본문은 수신·시행이 있는 파일, 없으면 글이 있는 첫 파일. 나머지는 붙임으로 함께 넣는다
 const main=got.find(g=>/수신/.test(g.text)&&/시행/.test(g.text))||got.find(g=>g.text.trim());
 if(!main)return showToast('글을 읽을 수 없는 파일이에요. 공문의 글을 복사해 붙여 넣어 주세요.');
 review(main,got.filter(g=>g!==main),jobId);
}
function review(main,rest=[],jobId=''){
 const r=F.readLetter(main.text,A().today()),t=A().today(),same=A().jobs().find(j=>!j.doneAt&&W.sameWork(j.topic,W.topicOf(r.short)));
 D.letter={main,rest,r,title:r.short.slice(0,60),jobId:jobId||same?.id||'',rows:[...r.dues.map(x=>({...x,kind:'기한'})),...r.events.map(x=>({...x,kind:'일정'}))].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({...x,on:x.date>=t}))};
 D.paste=false;A().ui.tab='jobs';A().ui.jobId='';A().render();document.querySelector('#work-host .dc-letter')?.scrollIntoView({block:'nearest'});
}
function letterHtml(){
 const L=D.letter,r=L.r,open=A().jobs().filter(j=>!j.doneAt||j.id===L.jobId),t=A().today();
 return `<section class="ev-edit dc-letter"><h3>「${h(r.title||L.main.name)}」</h3><p class="wk-dim">${[r.from,r.docNo&&r.docNo+(r.docDate?', '+F.korean(r.docDate):''),r.who&&'대상: '+r.who].filter(Boolean).map(h).join(' · ')||'문서 번호를 찾지 못했어요. 사업 정보에 직접 적을 수 있어요.'}</p>
 ${r.wrong.map(w=>`<p class="ev-note warn">공문의 요일이 달력과 달라요. ${h(F.korean(w.iso))}인데 「${h(w.said)}」요일로 적혀 있어요. 날짜를 확인해 주세요.</p>`).join('')}
 <div class="ev-grid"><label>넣을 곳<select data-dc-l="jobId"><option value="">새 사업 만들기</option>${open.map(j=>`<option value="${h(j.id)}" ${j.id===L.jobId?'selected':''}>${h(j.title)}</option>`).join('')}</select></label>${L.jobId?'':`<label class="wide">사업 이름<input data-dc-l="title" value="${h(L.title)}" maxlength="60"></label>`}</div>
 <h4>기한과 일정 ${L.rows.length||''}</h4>${L.rows.length?L.rows.map((x,i)=>`<div class="dc-row"><input type="checkbox" data-dc-r="on" data-i="${i}" ${x.on?'checked':''} aria-label="${h(x.what)} 넣기"><input type="date" data-dc-r="date" data-i="${i}" value="${h(x.date)}" aria-label="날짜"><input data-dc-r="what" data-i="${i}" value="${h(x.what)}" maxlength="80" aria-label="할 일"><blockquote><em>${x.kind}</em>${x.date<t?' <strong>지난 날짜</strong>':''} ${h(x.line)}</blockquote></div>`).join(''):'<p class="wk-dim">날짜가 적힌 기한을 찾지 못했어요. 공문을 다시 확인하고 사업에서 할 일을 직접 더해 주세요.</p>'}
 ${r.asks.length?`<h4>제출할 것</h4><ul class="dc-ask">${r.asks.map(a=>`<li>${h(a)}</li>`).join('')}</ul>`:''}${r.attach.length?`<h4>붙임</h4><ul class="dc-ask">${r.attach.map(a=>`<li>${h(a)}</li>`).join('')}</ul>`:''}${L.rest.length?`<p class="wk-dim">함께 올린 파일 ${L.rest.length}개도 사업의 문서에 넣어요: ${L.rest.map(x=>h(x.name)).join(', ')}</p>`:''}
 <p class="wk-dim">글에서 날짜를 골라낸 것이라 빠진 것이 있을 수 있어요. 원문과 견주어 봐 주세요.</p>
 <div class="ev-foot"><button type="button" class="btn btn-secondary" data-dc-cancel>취소</button><button type="button" class="btn btn-primary" data-dc-apply>확인했어요, 사업에 넣기</button></div></section>`;
}
async function apply(){
 const L=D.letter,r=L.r,rows=L.rows.filter(x=>x.on&&x.date&&x.what.trim()),old=L.jobId&&job(L.jobId),id=old?old.id:W.uid('j');if(!old&&!L.title.trim())return showToast('사업 이름을 적어 주세요.');
 const base=old?{...old}:W.newJob({title:L.title,today:A().today()});delete base.id;delete base.u;
 const tasks=[...(base.tasks||[])];rows.forEach(x=>{if(!tasks.some(t=>t.due===x.date&&t.t===x.what.trim()))tasks.push({id:W.uid('t'),t:x.what.trim()+(x.time?' ('+x.time+')':''),due:x.date,done:'',src:x.line.slice(0,300)});});
 const due=rows.filter(x=>x.kind==='기한').map(x=>x.date).sort().pop()||'',memo=[base.memo,...r.asks.filter(a=>!String(base.memo||'').includes(a)).map(a=>'제출: '+a)].filter(Boolean).join('\n');
 A().saveJob(id,{...base,tasks,due:base.due||due,memo,info:{...(base.info||{}),rel:base.info?.rel||r.rel}});
 D.letter=null;for(const x of [L.main,...L.rest])await A().addFile({name:x.name,text:x.text,file:x.file,type:x===L.main?'공문':'',date:x===L.main?r.docDate||A().today():A().today(),jobId:id});
 A().openJob(id);showToast(rows.length?`할 일 ${rows.length}개를 넣었어요. 첫 화면과 달력에도 보여요.`:'사업에 공문을 넣었어요.');
}

/* ── 사업 안: 정보, 문서 만들기, 검사 ── */
function checkHtml(j){
 const docs=docsOf(j).map(f=>({name:f.name.replace(/\.\w+$/,''),type:f.type,text:A().text(f.id)})),bad=F.compare({docs,info:j.info||{},money:money(j),near:j.created}),n=docs.filter(d=>d.text&&!/공문|회의록/.test(d.type)).length;
 return bad.length?`<div class="ev-note warn"><b>내기 전에 볼 것 ${bad.length}</b><ul>${bad.map(x=>`<li>${h(x.what)}${/[날자]짜$|소$/.test(x.what)?'가':'이'} 달라요. ${h(x.a[0])}: <b>${h(x.a[1])}</b> / ${h(x.b[0])}: <b>${h(x.b[1])}</b></li>`).join('')}</ul></div>`:n>1?'<p class="ev-note">문서끼리 날짜, 장소, 인원, 금액을 견주었고 다른 곳을 찾지 못했어요.</p>':'';
}
function jobBox(j){
 const info=j.info||{},have=docsOf(j),made=k=>have.some(f=>f.made===k||k==='plan'&&f.made==='trip');
 return `<h4>사업 정보 <small>한 번 적으면 모든 문서에 들어가요.</small></h4><div class="ev-grid dc-info">${F.INFO.map(([k,l,p])=>`<label class="${/goal|rel|when/.test(k)?'wide':''}">${l}<input data-dc-i="${k}" value="${h(info[k])}" placeholder="${h(p)}" maxlength="200" ${k==='n'?'inputmode="numeric"':''}></label>`).join('')}</div>
 <h4>문서 만들기</h4><div class="ev-actions dc-make">${F.KINDS.map(([k,l])=>`<button type="button" class="btn btn-sm btn-secondary" data-dc-make="${k}">${made(k)?'✓ ':''}${l}</button>`).join('')}</div><div id="dc-check">${checkHtml(j)}</div>`;
}
const fileExtra=f=>f.type!=='공문'&&A().text(f.id)?`<button type="button" class="ev-link" data-dc-from="${h(f.id)}">정보 가져오기</button>`:'';

/* ── 「문서 쓰기」로 이어 쓰기 ── */
function setKind(){
 const k=planKind(),name=PLAN_KINDS[k],btn=$('pl-btn');if(!btn)return;
 $('pl-in-title').textContent='📋 '+name+' 입력';$('pl-out-title').textContent='📋 생성된 '+name;$('pl-title-label').textContent=name+' 제목 ';if(!btn.disabled)btn.textContent='✨ '+name+' 생성하기';
 $('pl-title').placeholder={plan:'예) 2026 AI교육 선도학교 운영 계획서',trip:'예) 2026학년도 5학년 현장체험학습 운영 계획',report:'예) 2026학년도 독서교육 결과 보고',settle:'예) 2026학년도 현장체험학습 정산서',minutes:'예) 2026학년도 5월 학년 협의회 회의록',klass:'예) 2026학년도 5학년 1반 학급경영계획'}[k];
 $('pl-content').placeholder={plan:'예) 운영 기간: 2026.3.~2026.12.\n대상: 5학년 1반 학생 26명\n목적: AI 리터러시 향상\n세부 내용: ...',trip:'예) 일시: 2026. 5. 15. 09:00~15:00\n장소: 한라수목원\n대상: 5학년 1반 학생 24명\n이동: 전세버스 1대',report:'예) 한 일, 잘된 점, 고칠 점, 쓴 돈을 적어 주세요.',settle:'예) 배정액, 집행 내역, 남은 돈을 적어 주세요.',minutes:'예) 회의 일시, 장소, 참석자, 안건, 나눈 이야기와 정한 것',klass:'예) 학급 실태, 운영 목표, 매주 하는 활동, 상담 계획, 월별 계획'}[k];
}
const setVal=(id,v)=>{const e=$(id);if(e)e.value=v;};
const filled=t=>{if(resultText()&&resultText()===D.kept[t])return false;const f=root.TeskAssist.TABS[t].fields.filter(x=>x!=='pm-type'&&x!=='pl-kind'&&x!=='lt-school');return f.some(x=>$(x)?.value.trim())||!!resultText()||t===2&&root._pmItemsData().length>0;};
function put(kind,j){
 const list=docsOf(j),plan=list.filter(f=>/계획|체험/.test(f.type)).sort((a,b)=>b.date.localeCompare(a.date))[0],cash=money(j),year=yearOf(j);
 const v=F.fill(kind,{job:j,info:j.info||{},year,money:cash,planName:plan?plan.name.replace(/\.\w+$/,'')+'('+F.korean(plan.date).replace(/\(.\)$/,'')+')':''}),t=tabNo();
 if(t===2){root.clearPmForm();if(cash[0]?.id)root.TeskBudget.setPot(cash[0].id);}else root.TeskAssist.TABS[t].fields.forEach(f=>f!=='lt-school'&&setVal(f,f==='pl-kind'?'plan':''));
 if(t===0){$('gm-rel-list').innerHTML='';$('gm-att-list').innerHTML='';(v.rels.length?v.rels:['']).forEach(x=>{root.addGmRel();[...document.querySelectorAll('.gm-rel-input')].pop().value=x;});root.addGmAtt();}
 Object.entries(v).forEach(([k,x])=>k!=='rels'&&setVal(k,x));root.clearAiResult(RESULT[t]);
 if(kind==='report'||kind==='settle'){
  const docs=list.filter(f=>f.type!=='공문'&&!['report','settle'].includes(f.made)).map(f=>W.titleOf(f.name)).slice(0,6),text=kind==='report'?F.report({job:j,info:j.info||{},year,money:cash,docs}):F.settleText({job:j,info:j.info||{},year,money:cash});
  setVal('pl-title',text.split('\n')[0]);setVal('pl-content',text.split('\n').slice(2).join('\n'));root.TeskAssist.showResult('pl-result',text,{ref:false,lint:[]});
 }
}
async function make(kind,jobId){
 const j=job(jobId);if(!j)return;const t=F.KINDS.find(k=>k[0]===kind)[2];
 root.goPage('ai-assist');root.switchAiTab(t);
 if(filled(t)&&!await openAppConfirmModal({title:'새로 쓰기',message:'이 칸에 쓰던 글이 있어요. 지우고 「'+j.title+'」 내용으로 채울까요?',submitText:'새로 채우기'}))return;
 D.jobId=jobId;put(kind,j);D.saved={};D.style[t]=root.TeskForms.defaultValue(kindNow())?undefined:bestStyle(j)?.id||'';setKind();root.TeskAssist.saveSoon();root.TeskBudget?.pumiBox();bar(true);
 const wait=money(j).flatMap(p=>p.rows).filter(r=>r.st==='req').length;
 showToast(kind==='report'||kind==='settle'?(wait?`기록과 장부로 초안을 썼어요. 아직 안 산 품의 ${wait}건은 쓴 돈에서 뺐어요.`:'기록과 장부로 초안을 썼어요. 노란 곳을 채워 주세요.'):'사업 정보를 채웠어요. 빠진 것을 더하고 만들어 주세요.');
}

/* 다른 화면이 만든 초안을 문서 쓰기에 연다 (학급경영계획, 흐름도의 작년 글). jobId 를 주면 그 사업의 문서로 이어 쓴다 */
async function draft(kind,text,{jobId='',title='',msg='기록으로 초안을 썼어요. [확인 필요]를 채워 주세요.'}={}){
 const t={gongmun:0,letter:3}[kind]??1,F1=[['gm-title','gm-content'],['pl-title','pl-content'],[],['lt-title','lt-content']][t];root.goPage('ai-assist');root.switchAiTab(t);
 if(filled(t)&&!await openAppConfirmModal({title:'새로 쓰기',message:'이 칸에 쓰던 글이 있어요. 지우고 새 초안을 넣을까요?',submitText:'새로 채우기'}))return;
 root.TeskAssist.TABS[t].fields.forEach(f=>!/^(lt-school|pl-kind)$/.test(f)&&setVal(f,''));
 D.jobId=job(jobId)?jobId:'';D.saved={};D.style[t]=undefined;if(t===1)$('pl-kind').value=kind;setKind();setVal(F1[0],title||text.split('\n')[0]);if(!title)setVal(F1[1],text.split('\n').slice(2).join('\n'));
 root.TeskAssist.showResult(RESULT[[0,1,2,3][t]],text,{ref:false,lint:[]});root.TeskAssist.saveSoon();bar(true);showToast(msg);
}

/* 따라 쓸 지난 문서 */
const FIT={gongmun:/공문/,plan:/계획|학급경영|장학/,trip:/현장체험학습|계획서/,report:/결과보고/,settle:/예산/,minutes:/회의록/,klass:/학급경영/,pumi:/예산/,letter:/가정통신문/};
function styles(){
 const re=FIT[kindNow()],j=job(D.jobId);if(!re)return [];
 const near=f=>j?W.alike(f.topic,j.topic)+(j.refs?.includes(f.id)||j.from&&f.jobId===j.from?1:0):0;
 return A().allFiles().filter(f=>re.test(f.type)&&A().text(f.id).length>80&&!(f.made&&f.jobId===D.jobId)).map(f=>({...f,near:near(f)})).sort((a,b)=>b.near-a.near||String(b.date).localeCompare(a.date)).slice(0,40);
}
const bestStyle=j=>{const s=styles()[0];return s&&s.near>=.55&&s.jobId!==j.id?s:null;};
/* 지금 탭에서 고른 양식: 우리 학교 양식(form:…)이나 지난 문서. 고르지 않았으면 우리 학교 양식을 쓴다 */
const formValue=()=>{const t=tabNo();if(t>3)return '';const v=D.style[t];return v===undefined?root.TeskForms.defaultValue(kindNow()):v;};
const styleFile=()=>A().allFiles().find(f=>f.id===formValue());
function style(){
 try{const f=tabNo()<4&&styleFile();return f?F.styleText(aiMasker().mask(A().text(f.id))):'';}catch(_e){return '';}
}
/* AI 결과에 지난 문서의 날짜나 금액이 옮겨 왔는지 */
function lint(text,input){
 const f=tabNo()<4&&styleFile();if(!f)return [];
 return F.leftovers(text,A().text(f.id),{...input,today:A().today()}).slice(0,5).map(x=>({code:'old-value',level:'error',message:'지난 문서의 「'+x+'」이 남아 있어요.',match:x}));
}
function bar(force){
 const box=$('doc-flow');if(!box||!root.TeskWork)return;const t=tabNo();
 if(!A().ready()||t>3){box.hidden=true;return;}
 const jobs=A().jobs().filter(j=>!j.doneAt||j.id===D.jobId),list=styles(),j=job(D.jobId),text=resultText(),k=kindNow(),v=formValue(),e=root.TeskForms.entry(v),mine=!!root.TeskForms.defaultValue(k),filledIn=root.TeskForms.has(RESULT[t]);box.hidden=false;
 const sig=JSON.stringify([t,planKind(),D.jobId,v,mine,filledIn,root.TeskForms.busy(),jobs.map(x=>x.id+x.title),list.map(f=>f.id),!!text,D.saved[kindNow()]]);if(!force&&box.dataset.sig===sig)return;box.dataset.sig=sig;
 box.innerHTML=`${jobs.length?`<label>📁 사업<select data-df="job"><option value="">고르지 않음</option>${jobs.map(x=>`<option value="${h(x.id)}" ${x.id===D.jobId?'selected':''}>${h(x.title)}</option>`).join('')}</select></label>`:''}
 ${j?`<button type="button" class="btn btn-sm btn-secondary" data-df-fill>사업 정보로 채우기</button>${text?`<button type="button" class="btn btn-sm btn-primary" data-df-save>${D.saved[kindNow()]?'사업의 문서 고치기':'만든 글을 사업에 넣기'}</button>`:''}<button type="button" class="ev-link" data-df-back>사업으로 가기</button>`:''}
 ${mine||list.length?`<label>📐 양식<select data-df="style">${root.TeskForms.options(k,v,list)}</select></label>`:'<b>📐 양식</b>'}${root.TeskForms.upLabel(k,mine)}${text&&e&&!filledIn?`<button type="button" class="btn btn-sm btn-primary" id="df-pour" data-df-pour>이 글을 양식에 채우기</button>`:''}
 <small>${e?(e.mine?'내용만 적으면 이 양식 그대로 나와요.':'AI가 이 문서의 모양을 따라요.')+' 학생 이름과 전화번호는 가리고 보내요.':v?'원본 파일이 없는 문서라 글의 틀과 말투만 따라요. 학생 이름과 전화번호는 가리고 보내요.':mine?'지금은 양식을 쓰지 않아요.':'우리 학교 문서를 한 번만 올려 두면 1년 내내 그 모양 그대로 나와요.'}</small>`;
}
/* 이미 있는 글(기록으로 쓴 초안, 결과보고서)을 양식에 옮겨 담는다 */
async function pour(){
 const t=tabNo(),k=kindNow(),title=$(['gm-title','pl-title','pm-title','lt-title'][t])?.value.trim()||'';
 await root.TeskForms.write(RESULT[t],'df-pour',{kind:k,value:formValue(),request:(title?'제목: '+title+'\n':'')+resultText(),title,scope:['gongmun','plan','pumi','letter'][t]});bar(true);
}
async function saveDoc(){
 const j=job(D.jobId),text=resultText(),k=kindNow();if(!j||!text)return;
 const n=root.TeskAssist.checkCount(text);if(n&&!await openAppConfirmModal({title:'아직 채울 곳이 있어요',message:`[확인 필요]가 ${n}곳 남아 있어요. 그래도 사업에 넣을까요? 나중에 고쳐서 다시 넣을 수 있어요.`,submitText:'넣기'}))return;
 const name=(text.split('\n').map(s=>s.trim()).find(s=>s.length>3&&!/^[━─=]+$/.test(s))||j.title).slice(0,60),same=D.saved[k]||docsOf(j).find(f=>f.made===k&&f.name.replace(/\.hwpx?$/,'')===name)?.id;
 const form=root.TeskForms.has(RESULT[tabNo()])?await root.TeskForms.toFile(RESULT[tabNo()]).catch(e=>{console.warn('양식 파일을 만들지 못했어요',e);return null;}):null,fname=form?name+form.name.slice(form.name.lastIndexOf('.')):name;
 D.saved[k]=await A().addFile({id:same,name:fname,text,...(form?{file:new File([form],fname,{type:form.type})}:{}),type:F.TYPE_OF[k],date:A().today(),jobId:j.id,made:k});
 D.kept[tabNo()]=text;let added=[];if(/plan|trip|letter/.test(k)){const r=F.fillEmpty(j.info||{},F.infoFrom(text));added=r.added;if(added.length)A().editJob(j.id,{info:r.info});}
 bar(true);showToast(added.length?`사업에 넣었어요. ${added.join(', ')}도 사업 정보에 옮겼어요.`:'사업의 문서에 넣었어요.');
}
function bindBar(){
 const box=$('doc-flow');if(!box||box.dataset.on)return;box.dataset.on='1';
 box.addEventListener('change',async e=>{const x=e.target;if('fmUp' in x.dataset){const l=[...x.files],k=x.dataset.fmUp,t=tabNo();x.value='';if(l.length){const g=await root.TeskForms.addAll(l.slice(0,1),k);if(g[0]){D.style[t]=undefined;bar(true);}}return;}const d=x.dataset.df;if(d==='job'){D.jobId=e.target.value;D.saved={};}else if(d==='style')D.style[tabNo()]=e.target.value;bar(true);});
 box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if('dfFill' in d){const k=kindNow();make(k==='trip'?'plan':k,D.jobId);}else if('dfSave' in d)saveDoc();else if('dfPour' in d)pour();else if('dfBack' in d)A().openJob(D.jobId);});
 $('pl-kind').addEventListener('change',()=>{setKind();D.style[1]=undefined;bar(true);});
 RESULT.forEach(id=>new MutationObserver(()=>bar()).observe($(id),{childList:true,characterData:true,subtree:true}));
}
const onTab=()=>{if(!$('doc-flow'))return;setKind();bar();root.TeskForms.onTab();};

const CLICK={
 dcPaste:v=>{D.paste=!!v;A().render();document.querySelector('[data-wk-form=dcPaste] textarea')?.focus();},dcCancel:()=>{D.letter=null;A().render();},dcApply:()=>apply(),
 dcMake:v=>make(v,A().ui.jobId),
 dcFrom:v=>{const j=job(A().ui.jobId),r=F.fillEmpty(j.info||{},F.infoFrom(A().text(v)));if(!r.added.length)return showToast('새로 가져올 것이 없어요. 이미 적은 칸은 바꾸지 않아요.');A().editJob(j.id,{info:r.info});A().render();showToast(r.added.join(', ')+'을 사업 정보로 가져왔어요.');}
};
const FORM={dcPaste:d=>review({name:'붙여 넣은 공문 '+A().today(),text:d.t,file:null})};
function change(x){
 const d=x.dataset;
 if('dcUp' in d){const l=[...x.files];x.value='';if(l.length)readFiles(l);return true;}
 if(d.dcL){D.letter[d.dcL]=x.value;if(d.dcL==='jobId')A().render();return true;}
 if(d.dcR){D.letter.rows[d.i][d.dcR]=x.type==='checkbox'?x.checked:x.value;return true;}
 if(d.dcI){const j=job(A().ui.jobId);let v=x.value.trim();if(d.dcI==='n')v=v.replace(/\D/g,'');if(d.dcI==='when')v=withDay(v);x.value=v;A().editJob(j.id,{info:{...(j.info||{}),[d.dcI]:v}});$('dc-check').innerHTML=checkHtml(job(j.id));return true;}
 return false;
}
/* 일시에 요일을 붙이거나 바로잡는다 */
function withDay(v){let s=v;F.dates(v,A().today()).reverse().forEach(d=>{const tail=s.slice(d.at,d.end),time=tail.match(/\s*(?:(?:오전|오후)?\s*\d{1,2}시.*|\d{1,2}:\d\d)$/);s=s.slice(0,d.at)+F.korean(d.iso)+(time?' '+time[0].trim():/^\S/.test(s.slice(d.end))&&!/^[~∼)]/.test(s.slice(d.end))?' ':'')+s.slice(d.end);});return s;}
root.TeskDocs={draft,letterBar,letterHtml,hasLetter:()=>!!D.letter,jobBox,fileExtra,CLICK,FORM,change,input:()=>{},reset:()=>{D.letter=null;D.paste=false;},onAssist:()=>{bindBar();onTab();},onTab,style,lint,formValue,jobId:()=>job(D.jobId)?D.jobId:'',
 planKind,planName:()=>PLAN_KINDS[planKind()]};
})(window);
