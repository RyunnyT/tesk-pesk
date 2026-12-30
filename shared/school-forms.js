/* 우리 학교 양식: 한 번 올려 두면 문서 쓰기(공문서·계획서·품의·가정통신문)와 「매년 하는 일」이 그 모양 그대로 나온다.
   양식 목록 = users/{선생님}/work/forms 의 한 줄씩 {k:'f',kind,name,size,year,at,def,learn}, 파일은 업무 문서와 같은 자리(work-files.js)에 둔다.
   kind = gongmun|plan|trip|report|settle|minutes|klass|pumi|letter|y-<매년 하는 일>|etc.  학년도가 바뀌어도 그대로 쓰고 「올해도 이 양식을 쓸까요?」만 묻는다.
   계산 = form-core.js, 파일 = hwp-form.js·hwpx-form.js */
(function(root){
'use strict';
const F=root.FormCore,W=root.WorkCore,A=()=>root.TeskWork.api,files=()=>root.TeskWork.files(),h=v=>escHtml(String(v??'')),$=id=>document.getElementById(id);
const MAIN=['gongmun','plan','report','pumi','letter'],MORE=['trip','settle','minutes','klass'],LIKE={trip:'plan',klass:'plan'},NAME={...F.NAMES,etc:'그 밖의 양식'},DRAFT='tesk-form-draft',MAX=8*1024*1024;
const S={},cache=new Map(),noFile=new Set(),ui={all:false,busy:'',focus:null},fill={yid:'',name:'',value:'',text:''};   // S: 결과 자리마다 {value,name,kind,model,tree,input,ok}
const slotOf={gongmun:'gm-result',pumi:'pm-result',letter:'lt-result'},slot=k=>slotOf[k]||'pl-result',year=()=>W.schoolYear(A().today());
const yname=id=>root.FlowCore.taskOf(id)?.name||A().rows('flow-rules').find(r=>r.id===id)?.name||'',nameOf=k=>k.startsWith('y-')?yname(k.slice(2)):NAME[k]||k,kindOf=yid=>yid==='klass'?'klass':'y-'+yid;
/* ── 목록 ── */
const all=()=>A().rows('forms').filter(r=>r.k==='f').sort((a,b)=>(b.def?1:0)-(a.def?1:0)||String(b.at).localeCompare(a.at)),of=k=>all().filter(r=>r.kind===k),def=k=>of(k)[0]||(LIKE[k]?of(LIKE[k])[0]:null)||null;
const put=e=>A().put('forms','forms',e,0),strip=({id,u,...v})=>v,hwp=n=>/\.hwpx?$/i.test(n||''),base=n=>String(n||'').replace(/\.\w+$/,'');
const defaultValue=k=>{const f=def(k);return f?'form:'+f.id:'';};
function entry(v){if(!v)return null;if(v.startsWith('form:')){const f=all().find(x=>x.id===v.slice(5));return f?{id:f.id,name:f.name,path:'',mine:true,kind:f.kind,learn:f.learn}:null;}const f=A().allFiles().find(x=>x.id===v);return f&&hwp(f.name)&&!noFile.has(f.id)?{id:f.id,name:f.name,path:f.path||''}:null;}
const learnText=l=>l?[l.levels?.length&&'번호 '+l.levels.join(' → '),l.end&&'끝맺음 '+l.end,l.tables&&'표 '+l.tables+'개',l.empty>1&&'빈칸 '+l.empty+'곳'].filter(Boolean).join(' · '):'';
/* 파일 → 양식. 이름의 끝말이 아니라 파일의 첫 글자로 가린다(이름만 바꿔 저장한 파일이 있다) */
async function openModel(file){
 const b=await file.arrayBuffer(),u=new Uint8Array(b,0,Math.min(4,b.byteLength));
 if(u[0]===0x50&&u[1]===0x4B)return root.HwpxForm.open(file);if(u[0]===0xD0&&u[1]===0xCF)return root.HwpForm.open(b);if(hwp(file.name))throw new Error('아주 옛날 한글 파일이에요. 한글에서 열어 다시 저장한 뒤 올려 주세요.');
 const {text}=await root.TeskForm.read(file),tree=text.replace(/\r/g,'').split('\n').slice(0,3000).map((t,i)=>({t:'p',id:'p'+i,src:'p'+i,text:t,auto:false,objs:0,fix:false,kids:[]}));if(!text.trim())throw new Error('글자를 읽을 수 없는 파일이에요. 한글 파일로 올려 주세요.');return {kind:'text',tree};
}
async function load(v){
 const e=entry(v);if(!e)return null;if(cache.has(e.id))return cache.get(e.id);let f=await files().fileHere(e.id).catch(()=>null);if(!f){f=await files().original(e.id,e);if(f&&e.mine)files().holdFile(e.id,f).catch(()=>{});}if(!f)return null;const m=await openModel(f);cache.set(e.id,m);return m;
}
const GUESS=[['letter',/가정통신|안내장|안내문/],['pumi',/품의|지출결의/],['settle',/정산/],['report',/결과\s*보고|결과보고서/],['minutes',/회의록|협의록/],['trip',/현장\s*체험|수련활동|수학여행/],['klass',/학급\s*경영/]];
function guess(name,text=''){const y=root.FlowCore.YEARLY.find(x=>!x.edu&&!['record','parent','klass','open'].includes(x.id)&&x.re.test(name.replace(/\s/g,'')));if(y)return 'y-'+y.id;const g=GUESS.find(x=>x[1].test(name));if(g)return g[0];if(/계획/.test(name))return 'plan';if(/공문|기안|시행문/.test(name)||/수신/.test(text.slice(0,400))&&/(시행|협조자|결재)/.test(text))return 'gongmun';return (GUESS.find(x=>x[1].test(text.slice(0,200)))||['etc'])[0];}
async function add(kind,file){
 const m=await openModel(file),text=F.text(m.tree),k=kind||guess(file.name,text),id=W.uid('form'),old=of(k);if(file.size>MAX&&!/\.hwpx$/i.test(file.name))throw new Error('양식 파일은 8MB까지 둘 수 있어요. 사진을 빼고 올려 주세요.');
 const r=await files().keep(id,{name:file.name,text,file,raw:file.size<=MAX});if(!r?.kept)throw new Error('양식 파일은 8MB까지 둘 수 있어요. 사진을 빼고 올려 주세요.');
 await files().holdFile(id,file).catch(()=>{});cache.set(id,m);const e={[id]:{k:'f',kind:k,name:file.name,size:file.size,year:year(),at:new Date().toISOString(),def:true,learn:F.learn(m.tree)}};old.filter(x=>x.def).forEach(x=>{e[x.id]={...strip(x),def:false};});put(e);return {id,kind:k,value:'form:'+id,model:m};
}
async function addAll(list,kind=''){
 const got=[],bad=[];ui.busy=kind||'all';redraw();showToast('양식을 읽는 중이에요…');for(const f of list){try{got.push(await add(kind,f));}catch(e){console.warn('양식을 넣지 못했어요',e);bad.push(f.name+': '+e.message);}}
 ui.busy='';redraw();showToast(bad.length?'⚠️ '+bad[0]:got.some(g=>g.model.kind==='text')?'글만 읽을 수 있는 파일(PDF, TXT)이에요. 표와 글꼴까지 그대로 나오게 하려면 한글 파일로 올려 주세요.':kind?`${nameOf(kind)} 양식을 넣었어요. 이제 내용만 쓰면 이 모양으로 나와요.`:`양식 ${got.length}개를 넣었어요. ${[...new Set(got.map(g=>nameOf(g.kind)))].join(', ')}`);return got;
}
const redraw=()=>{if(A().ui.tab==='write'){root.TeskDocs?.onTab();}else if(A().ui.tab==='yearly')A().render();};
const KINDS=()=>[...MAIN,...MORE,...['self','point','award','rate','open','curri'].map(x=>'y-'+x),'etc'];
/* ── 「매년 하는 일」 맨 위: 3월에 한 번 올리는 자리 ── */
function rowHtml(k){
 const l=of(k),f=l[0],open=ui.open===k;
 return `<div class="yr-row"><div class="yr-line"><span class="yr-st ${f?'done':''}">${f?'✓ 있어요':'아직'}</span><button type="button" class="yr-name" data-fm-open="${k}" aria-expanded="${open}"><b>${h(nameOf(k))}</b><small>${f?h(f.name)+(f.year<year()?' · '+f.year+'학년도에 올림':''):LIKE[k]&&def(k)?'계획서 양식을 함께 써요':'우리 학교에서 쓰는 것을 하나 올려 주세요'}</small></button><label class="btn btn-sm ${f?'btn-secondary':'btn-primary'} ev-file">${ui.busy===k?'읽는 중…':f?'바꾸기':'올리기'}<input type="file" accept=".hwp,.hwpx,.pdf,.txt" data-fm-up="${k}" aria-label="${h(nameOf(k))} 양식 올리기" ${ui.busy?'disabled':''}></label></div>
 ${open?`<div class="yr-more">${f?`<p><b>이렇게 배웠어요</b> ${h(learnText(f.learn)||'글의 모양')}${f.learn?.heads?.length?'<br>항목: '+h(f.learn.heads.slice(0,8).join(', ')):''}</p>${l.map((x,i)=>`<p>${i?`${h(x.name)} <button type="button" class="ev-link" data-fm-def="${x.id}">이것을 쓰기</button>`:`<b>${h(x.name)}</b>`} <select data-fm-kind="${x.id}" aria-label="어디에 쓰는 양식인지">${KINDS().map(n=>`<option value="${h(n)}" ${n===x.kind?'selected':''}>${h(nameOf(n))}</option>`).join('')}</select> <button type="button" class="ev-link" data-fm-del="${x.id}">빼기</button></p>`).join('')}`:'<p>다 쓴 지난 문서를 올려도 돼요. 글꼴, 표, 번호 매기는 방법은 그대로 두고 내용만 새로 써요. 한글 파일(HWP, HWPX)이면 원본 모양 그대로 나와요.</p>'}</div>`:''}</div>`;
}
function setupHtml(){
 const have=MAIN.filter(k=>of(k).length),old=all().filter(f=>f.year<year()),full=have.length===MAIN.length&&!ui.all,more=ui.all||MORE.some(k=>of(k).length);
 return `<section class="ev-edit fm-setup"><h3>우리 학교 양식 <small>${have.length}/${MAIN.length}</small></h3><p class="yr-say">3월에 한 번만 올려 두면 1년 내내 이 모양 그대로 나와요. 문서를 쓸 때는 내용만 적으면 돼요.</p>
 ${old.length?`<p class="ev-note">작년에 올린 양식을 그대로 쓰고 있어요. 학교를 옮기셨으면 「바꾸기」로 새 양식을 올려 주세요. <button type="button" class="btn btn-sm btn-secondary" data-fm-keep>올해도 이대로 쓰기</button></p>`:''}
 ${full?`<p class="yr-say">✓ ${MAIN.map(k=>h(nameOf(k))).join(', ')} 양식이 모두 있어요.</p>`:MAIN.map(rowHtml).join('')}${!full&&more?MORE.map(rowHtml).join(''):''}${of('etc').length&&!full?rowHtml('etc'):''}
 <div class="ev-actions"><label class="btn btn-sm btn-secondary ev-file">${ui.busy==='all'?'읽는 중…':'여러 개 한꺼번에 올리기'}<input type="file" multiple accept=".hwp,.hwpx,.pdf,.txt" data-fm-up="" ${ui.busy?'disabled':''}></label><button type="button" class="ev-link" data-fm-all="${ui.all?'':'1'}">${ui.all?'줄여 보기':full?'양식 보기와 바꾸기':'정산서, 회의록 등 더 보기'}</button></div></section>`;
}
/* ── 문서 쓰기의 「양식」 고르기 ── past = 지난 문서(tesk-docs.js) */
function options(k,v,past=[]){
 const mine=[...of(k),...(LIKE[k]?of(LIKE[k]):[])],opt=(val,t)=>`<option value="${h(val)}" ${val===v?'selected':''}>${h(t)}</option>`;
 return opt('','양식 없이 쓰기')+(mine.length?`<optgroup label="우리 학교 양식">${mine.map(f=>opt('form:'+f.id,f.name)).join('')}</optgroup>`:'')+(past.length?`<optgroup label="지난 문서 따라 쓰기">${past.map(f=>opt(f.id,(f.date&&!f.name.includes(f.date.slice(0,4))?f.date.slice(0,4)+' ':'')+f.name)).join('')}</optgroup>`:'');
}
const upLabel=(k,has)=>`<label class="btn btn-sm ${has?'btn-secondary':'btn-primary'} ev-file">${ui.busy===k?'읽는 중…':has?'양식 바꾸기':'우리 학교 '+h(nameOf(k))+' 양식 올리기'}<input type="file" accept=".hwp,.hwpx,.pdf,.txt" data-fm-up="${k}" ${ui.busy?'disabled':''}></label>`;
/* ── AI로 채우기 ── */
function requestOf(kind,i){
 const L=[],push=(k,v)=>{if(v&&String(v).trim())L.push(k+': '+String(v).trim());};push('제목',i.title);push('관련 문서',(i.rels||[]).join(' / ')||i.related);push('내용',i.content);push('세부 내용',i.detail);push('용도',i.purpose);push('예산 과목',i.budget);push('더 적을 것',i.extra);push('붙임',(i.atts||[]).join(' / '));
 if(i.items?.length){L.push('품목 (이름 | 규격 | 수량 | 단위 | 단가 | 금액)');i.items.forEach(x=>L.push([x.name,x.spec||'-',x.qty,x.unit||'',(x.ceiledPrice||x.price||0).toLocaleString()+'원',(x.sum||0).toLocaleString()+'원'].join(' | ')));const t=i.items.reduce((s,x)=>s+(Number(x.sum)||0),0);L.push('합계: '+t.toLocaleString()+'원 (금'+root._numToKorean(t)+'원)');}
 if(i.school)push('학교',i.school);return L.join('\n');
}
async function ask(s,{request,refine=false}){
 const ctx=root._schoolDocContext(),m0=root.aiMasker(),H=F.hider(),m={mask:t=>H.hide(m0.mask(t)),unmask:t=>H.show(m0.unmask(t))},out=F.outline(s.tree);if(out.length>70000)throw new Error('양식이 너무 길어요. 쓸 부분만 남긴 파일로 올려 주세요.');
 const p=F.prompt({name:nameOf(s.kind)||s.name,tree:s.tree,request:m.mask(request),mask:t=>m.mask(t),dates:root.DocPrompts.dates(request,ctx.today),ctx,refine}),ops=await root.callTeachAIJson(p,{maxTokens:24000,temperature:.2,allowPartial:false,continueOnLength:false,includeReference:refine?false:s.scope},F.SHAPE);
 const r=F.apply(s.tree,F.mapText(ops,t=>root.DocLint.fixWeekdays(m.unmask(t)).text),{keepLabels:!refine});if(JSON.stringify(r.tree)===JSON.stringify(s.tree))throw new Error(refine?'바뀐 곳이 없어요. 어디를 어떻게 고칠지 조금 더 적어 주세요.':'AI가 양식을 채우지 못했어요. 다시 눌러 주세요.');
 s.tree=r.tree;s.input+='\n'+request;
}
const btnBusy=(id,on,t)=>{const b=$(id);if(!b)return;if(on){b.dataset.t=b.textContent;b.disabled=true;b.textContent=t;}else{b.disabled=false;if(b.dataset.t)b.textContent=b.dataset.t;}};
/* 결과 자리(id)에 양식을 채운다. 원본을 찾지 못하면 false (글만 따라 쓰는 길로) */
async function write(id,btn,{kind,value,request,title,scope}){
 btnBusy(btn,true,'⏳ 양식에 맞춰 쓰는 중…');wait(id,true);
 try{const e=entry(value),m=await load(value);if(!m){noFile.add(e?.id);showToast('이 문서의 원본 파일을 찾지 못해 글의 틀만 따라 써요.');return false;}
  const s={value,name:base(e.name),kind,model:m,tree:JSON.parse(JSON.stringify(m.tree)),input:'',title:title||'',scope:scope||'form',ok:{}};await ask(s,{request});S[id]=s;show(id);
  const n=notes(s);showToast(n.length?`양식에 채웠어요. 색으로 표시한 ${n.length}곳을 봐 주세요.`:'양식에 채웠어요. 읽어 보고 한글 파일로 받으세요.');return true;
 }catch(err){console.warn('양식 채우기',err);showToast('❌ '+err.message);return true;}finally{btnBusy(btn,false);wait(id,false);}
}
function wait(id,on){const v=$(id+'-doc'),pre=$(id);if(on&&v)v.classList.add('wait');else v?.classList.remove('wait');pre?.setAttribute('aria-busy',on);if(!on)pre?.removeAttribute('aria-busy');}
/* 문서 쓰기 네 탭에서: 지금 고른 양식이 있으면 양식으로 쓴다 */
const using=kind=>{const v=root.TeskDocs?.formValue?.();return v&&entry(v)&&slot(kind)?v:'';};
async function run(kind,btn){const real=kind==='plan'?root.TeskDocs.planKind():kind,v=using(real);if(!v)return false;const i=root._docLintInput(kind);return write(slot(real),btn,{kind:real,value:v,request:requestOf(kind,i),title:i.title,scope:kind});}
async function refine(id,inp,btn){
 const s=S[id],t=$(inp)?.value.trim();if(!s)return false;if(!t){showToast('어떻게 고칠지 적어 주세요.');return true;}btnBusy(btn,true,'⏳ 고치는 중…');
 try{await ask(s,{request:t,refine:true});$(inp).value='';show(id);showToast('고쳤어요.');}catch(e){showToast('❌ '+e.message);}finally{btnBusy(btn,false);}return true;
}
/* ── 문서 모양 그대로 보기 ── */
const notes=s=>F.check(s.tree,s.model.tree,s.input).filter(x=>!s.ok[x.id]);
function docHtml(s){
 const bad=new Map(notes(s).map(x=>[x.id,x.why])),old=new Map(F.paras(s.model.tree).map(x=>[x.p.id,x.p.text])),p=x=>`<p class="fd-p ${bad.get(x.id)||''}${old.get(x.id)!==x.text?' new':''}${x.auto?' auto':''}" data-fd="${h(x.id)}" contenteditable="true" role="textbox" aria-label="줄 고치기" spellcheck="false">${h(x.text)}</p>`;
 const kid=k=>k.t==='box'?`<div class="fd-box">${list(k.blocks)}</div>`:`<div class="fd-tw"><table>${Array.from({length:k.rows},(_,r)=>`<tr>${k.cells.filter(c=>c.r===r).sort((a,b)=>a.c-b.c).map(c=>`<td rowspan="${c.rs}" colspan="${c.cs}">${list(c.blocks)}</td>`).join('')}</tr>`).join('')}</table></div>`;
 const list=l=>l.map(x=>(x.text.trim()||!x.kids?.length&&!x.objs?p(x):'')+(x.objs?'<span class="fd-img">🖼 그림이나 도형 자리</span>':'')+(x.kids||[]).map(kid).join('')).join('');return list(s.tree);
}
function headHtml(s){const n=notes(s),a=n.filter(x=>x.why==='need').length,b=n.length-a;return `<span class="fd-name">📐 ${h(s.name)}</span>${a?`<button type="button" class="fd-chip need" data-fd-next="need">채울 곳 ${a}</button>`:''}${b?`<button type="button" class="fd-chip old" data-fd-next="old">지난 값 그대로 ${b}</button><button type="button" class="ev-link" data-fd-ok>모두 맞아요</button>`:''}${n.length?'':'<span class="fd-ok">✓ 채울 곳이 없어요</span>'}`;}
function show(id){
 const s=S[id],pre=$(id);if(!s||!pre)return;let v=$(id+'-doc');
 if(!v){v=document.createElement('div');v.id=id+'-doc';v.className='fd';pre.before(v);bindDoc(v,id);}
 v.hidden=false;pre.style.display='none';
 v.innerHTML=`<div class="fd-head" role="status">${headHtml(s)}</div><div class="fd-tools" role="group" aria-label="줄 고치기"><button type="button" data-fd-t="add">줄 더하기</button><button type="button" data-fd-t="del">줄 지우기</button><button type="button" data-fd-t="radd">표 줄 더하기</button><button type="button" data-fd-t="rdel">표 줄 지우기</button></div><div class="fd-paper">${docHtml(s)}</div>`;
 sync(id);
}
function sync(id){const s=S[id],t=F.text(s.tree);root.TeskAssist.showResult(id,t,{form:true,lint:[]});const m=$(id+'-meta');if(m)m.hidden=true;label(id,true);try{const d=JSON.parse(localStorage.getItem(DRAFT)||'{}');d[id]={value:s.value,name:s.name,kind:s.kind,title:s.title,scope:s.scope,tree:s.tree,input:s.input.slice(0,8000),ok:s.ok,...(id==='ff-result'?{yid:fill.yid,yname:fill.name,text:fill.text}:{})};localStorage.setItem(DRAFT,JSON.stringify(d));}catch(_e){}}
const label=(id,on)=>document.querySelectorAll(`[data-hwpx="${id}"]`).forEach(b=>{b.textContent=on&&S[id]?.model.kind==='hwp'?'⬇ 한글(HWP)':'⬇ HWPX';});
function drop(id,keep){if(!S[id]&&!$(id+'-doc'))return;delete S[id];const v=$(id+'-doc');if(v){v.hidden=true;v.innerHTML='';}const pre=$(id);if(pre&&id!=='ff-result')pre.style.display='';label(id,false);if(!keep)try{const d=JSON.parse(localStorage.getItem(DRAFT)||'{}');delete d[id];localStorage.setItem(DRAFT,JSON.stringify(d));}catch(_e){}}
let timer=0;const later=id=>{clearTimeout(timer);timer=setTimeout(()=>{if(S[id])sync(id);},500);};
const find=(s,pid)=>F.paras(s.tree).find(x=>x.p.id===pid);
function bindDoc(v,id){
 v.addEventListener('focusin',e=>{const p=e.target.closest('[data-fd]');if(p)ui.focus={id,p:p.dataset.fd};});
 v.addEventListener('input',e=>{const el=e.target.closest('[data-fd]'),s=S[id];if(!el||!s)return;const x=find(s,el.dataset.fd);if(!x)return;x.p.text=el.innerText.replace(/\u00a0/g,' ').replace(/\n$/,'');s.ok[x.p.id]=1;if(!/\[확인\s*필요/.test(x.p.text))el.classList.remove('need','old');else delete s.ok[x.p.id];el.classList.add('new');v.querySelector('.fd-head').innerHTML=headHtml(s);later(id);});
 v.addEventListener('paste',e=>{const el=e.target.closest('[data-fd]');if(!el)return;e.preventDefault();document.execCommand('insertText',false,(e.clipboardData||root.clipboardData).getData('text/plain'));});
 v.addEventListener('mousedown',e=>{if(e.target.closest('[data-fd-t]'))e.preventDefault();});
 v.addEventListener('click',e=>{const b=e.target.closest('button'),s=S[id];if(!b||!s)return;
  if('fdOk' in b.dataset){notes(s).filter(x=>x.why==='old').forEach(x=>{s.ok[x.id]=1;});return show(id);}
  if(b.dataset.fdNext){const n=notes(s).filter(x=>x.why===b.dataset.fdNext),i=n.findIndex(x=>x.id===ui.focus?.p),t=n[(i+1)%n.length],el=t&&v.querySelector(`[data-fd="${t.id}"]`);if(el){el.scrollIntoView({block:'center'});el.focus({preventScroll:true});}return;}
  const act=b.dataset.fdT;if(!act)return;const at=ui.focus?.id===id&&find(s,ui.focus.p);if(!at)return showToast('먼저 고칠 줄을 눌러 주세요.');
  if(act[0]==='r'){if(!at.table)return showToast('표 안의 줄을 눌러 주세요.');if(act==='radd'?!F.addRow(at.table,at.cell.r+at.cell.rs-1,[]):!F.delRow(at.table,at.cell.r))return showToast('칸이 합쳐진 줄이라 여기서는 바꿀 수 없어요. 한글에서 고쳐 주세요.');}
  else if(act==='add')s.tree=F.apply(s.tree,{add:[{after:at.p.id,like:at.p.id,text:''}]}).tree;else s.tree=F.apply(s.tree,{del:[at.p.id]},{keepLabels:false}).tree;
  const top=v.querySelector('.fd-paper').scrollTop;show(id);v.querySelector('.fd-paper').scrollTop=top;});
}
/* ── 내려받기, 넣기 ── */
const clean=t=>String(t||'').replace(/[\\/:*?"<>|\r\n]/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
async function toFile(id){const s=S[id];if(!s)return null;const T=F.normalize(s.tree,s.model.tree),k=s.model.kind,b=k==='hwp'?await root.HwpForm.build(s.model,T):k==='hwpx'?await root.HwpxForm.build(s.model,T):await root._createPlainHwpxBlob(F.text(T),s.title||s.name),name=(clean(s.title)||clean(fill.name&&id==='ff-result'?fill.name:s.name)||'문서')+(k==='hwp'?'.hwp':'.hwpx');return new File([b],name,{type:k==='hwp'?'application/x-hwp':'application/hwp+zip'});}
async function download(id){
 if(!S[id])return false;try{const f=await toFile(id),u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);const n=notes(S[id]).filter(x=>x.why==='need').length;showToast(n?`한글 파일로 받았어요. 채울 곳이 ${n}곳 남아 있어요.`:'한글 파일로 받았어요.');}catch(e){console.warn(e);showToast('❌ '+e.message);}return true;
}
/* ── 다섯째 탭 「양식 채우기」 ── 「매년 하는 일」의 쓰기도 여기로 온다 */
const pastOf=yid=>yid?root.TeskYearly.files(yid).filter(f=>hwp(f.name)&&!noFile.has(f.id)):[],forms4=()=>fill.yid?of(kindOf(fill.yid)):all();
function openFor(yid,{text='',name=''}={}){
 if(fill.yid!==yid||text){drop('ff-result');fill.text=text;}fill.yid=yid;fill.name=name||nameOf(kindOf(yid));const f=of(kindOf(yid))[0],p=pastOf(yid)[0];fill.value=f?'form:'+f.id:p?p.id:'';root.goPage('ai-assist');root.switchAiTab(4);draw4();
}
/* 빈 양식이 묻는 것: 빈칸 옆이나 위의 이름 */
function asks(m){if(!m)return [];const out=[];F.paras(m.tree).forEach(x=>{if(!x.p.text.trim()&&!x.p.objs&&!x.p.kids?.length){const l=F.labelOf(x).replace(/\s+/g,' ').trim();if(l&&!out.includes(l))out.push(l);}else{const q=x.p.text.trim().match(/^([^:：]{2,14})\s*[:：]\s*[_\s]*$/);if(q&&!out.includes(q[1].trim()))out.push(q[1].trim());}});return out.slice(0,24);}
let turn=0;
async function draw4(){
 const box=$('ff-host');if(!box||_aiAssistTab!==4)return;const mine=forms4(),past=pastOf(fill.yid),has=mine.length||past.length;if(fill.value&&!entry(fill.value))fill.value='';if(!fill.value&&mine.length)fill.value='form:'+mine[0].id;
 const group=l=>{const m=new Map();l.forEach(f=>m.set(f.kind,[...(m.get(f.kind)||[]),f]));return [...m].map(([k,v])=>`<optgroup label="${h(nameOf(k))}">${v.map(f=>`<option value="form:${f.id}" ${fill.value==='form:'+f.id?'selected':''}>${h(f.name)}</option>`).join('')}</optgroup>`).join('');},k=fill.yid?kindOf(fill.yid):'etc',e=entry(fill.value);
 box.innerHTML=`${fill.yid?`<div class="ff-top"><button type="button" class="btn btn-sm btn-secondary" data-ff-back>← 매년 하는 일</button><button type="button" class="ev-link" data-ff-free>다른 양식 채우기</button></div>`:''}<h3 class="ff-h">${fill.yid?h(fill.name)+' 쓰기':'양식 채우기'}</h3>
 ${has?`<label class="ff-l">양식<select id="ff-form">${group(mine)}${past.length?`<optgroup label="지난 문서">${past.map(f=>`<option value="${h(f.id)}" ${f.id===fill.value?'selected':''}>${h(f.name)}</option>`).join('')}</optgroup>`:''}</select></label>`:`<div class="ff-none"><b>양식을 한 번만 올려 주세요.</b><p>학교에서 받은 빈 양식이나 작년에 낸 문서면 돼요. 올려 두면 다음부터는 내용만 쓰면 돼요.</p></div>`}
 <label class="btn btn-sm ${has?'btn-secondary':'btn-primary'} ev-file">${ui.busy===k?'읽는 중…':has?'다른 양식 올리기':'양식 올리기'}<input type="file" accept=".hwp,.hwpx,.pdf,.txt" id="ff-file" data-ff-up="${k}" ${ui.busy?'disabled':''}></label>${e&&learnText(e.learn)?`<p class="ff-say">${h(learnText(e.learn))}</p>`:''}
 <div class="ff-l"><label for="ff-info">내용을 짧게 적어 주세요</label><div id="ff-asks"></div><textarea id="ff-info" class="form-input" rows="9" placeholder="예) 2026. 4. 10. 학교폭력 예방 캠페인 운영, 6월 또래 상담 동아리 지도 10회\n문장이 아니어도 돼요. 양식에 맞는 글로 다듬어 드려요.">${h(fill.text)}</textarea></div>
 <div class="ev-actions"><button type="button" class="btn btn-primary" id="ff-btn" data-ff-run ${has?'':'disabled'}>✨ 양식에 채우기</button><button type="button" class="btn btn-secondary" data-ff-logs>올해 한 줄 실적 넣기</button>${has?'<button type="button" class="ev-link" data-ff-hand>AI 없이 직접 채우기</button>':''}</div>`;
 const t=++turn;if(fill.value)try{const m=await load(fill.value),l=asks(m);if(t!==turn||!$('ff-asks'))return;$('ff-asks').innerHTML=l.length?`<p class="ff-say">이 양식이 묻는 것: ${h(l.join(', '))} <button type="button" class="ev-link" data-ff-asks="${h(l.join('\n'))}">칸 이름 넣기</button></p>`:'';if(!m)$('ff-asks').innerHTML='<p class="ff-say">이 문서의 원본 파일이 없어요. 양식을 올려 주세요.</p>';}catch(err){if($('ff-asks'))$('ff-asks').innerHTML=`<p class="ff-say">${h(err.message)}</p>`;}
}
async function save4(){
 const s=S['ff-result'];if(!s)return showToast('먼저 양식에 채워 주세요.');const n=notes(s).filter(x=>x.why==='need').length;if(n&&!await openAppConfirmModal({title:'아직 채울 곳이 있어요',message:`[확인 필요]가 ${n}곳 남아 있어요. 그래도 보관함에 넣을까요?`,submitText:'넣기'}))return;
 try{const f=await toFile('ff-result'),text=F.text(s.tree);s.saved=await A().addFile({id:s.saved,name:f.name,text,file:f,date:A().today(),yid:fill.yid});showToast(fill.yid?'보관함에 넣었어요. 매년 하는 일에도 「했어요」로 표시했어요.':'보관함에 넣었어요.');}catch(e){showToast('❌ '+e.message);}
}
function bind4(){
 const p=$('ai-tp4');if(!p||p.dataset.on)return;p.dataset.on='1';
 p.addEventListener('change',async e=>{const x=e.target;if(x.id==='ff-form'){fill.value=x.value;drop('ff-result');draw4();}else if('ffUp' in x.dataset){const l=[...x.files],k=x.dataset.ffUp;x.value='';if(!l.length)return;const g=await addAll(l.slice(0,1),k);if(g[0]){fill.value=g[0].value;drop('ff-result');draw4();}}});
 p.addEventListener('input',e=>{if(e.target.id==='ff-info')fill.text=e.target.value;});
 p.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,ta=$('ff-info'),put=t=>{ta.value=(ta.value.trim()?ta.value.trim()+'\n':'')+t;fill.text=ta.value;ta.focus();};
  if('ffBack' in d)root.TeskWork.show('yearly');else if('ffFree' in d){fill.yid='';fill.name='';fill.value='';fill.text='';drop('ff-result');draw4();}else if('ffAsks' in d)put(d.ffAsks.split('\n').map(x=>x+': ').join('\n'));
  else if('ffLogs' in d){const re=fill.yid==='point'?/학교폭력|학폭|생활지도|생활교육|상담|또래|인성/:null,l=A().logs(year()).filter(x=>!re||re.test(x.text)).sort((a,b)=>a.date.localeCompare(b.date));l.length?put(l.map(x=>`${root.DocFlow.korean(x.date)} ${x.text}${x.hours?' '+x.hours+'시간':''}`).join('\n')):showToast(re?'학교폭력 예방과 이어지는 한 줄 실적이 아직 없어요.':'올해 적은 한 줄 실적이 아직 없어요.');}
  else if('ffHand' in d)load(fill.value).then(m=>{if(!m)return showToast('이 문서의 원본 파일이 없어요. 양식을 올려 주세요.');S['ff-result']={value:fill.value,name:base(entry(fill.value).name),kind:fill.yid?kindOf(fill.yid):'etc',model:m,tree:JSON.parse(JSON.stringify(m.tree)),input:'',title:fill.name?`${year()}학년도 ${fill.name}`:'',scope:'form',ok:{}};show('ff-result');}).catch(e=>showToast('❌ '+e.message));
  else if('ffSave' in d)save4();else if('ffRun' in d){const t=ta.value.trim();if(!t)return showToast('내용을 짧게 적어 주세요.');if(!fill.value)return showToast('양식을 먼저 올려 주세요.');write('ff-result','ff-btn',{kind:fill.yid?kindOf(fill.yid):entry(fill.value)?.kind||'etc',value:fill.value,request:t,title:fill.name?`${year()}학년도 ${fill.name}`:'',scope:'form'}).then(ok=>{if(!ok)showToast('이 문서의 원본 파일이 없어요. 양식을 올려 주세요.');});}});
}
/* 쓰던 것 되살리기: 양식 파일을 다시 열고 고친 글을 얹는다 */
async function restore(){
 let d={};try{d=JSON.parse(localStorage.getItem(DRAFT)||'{}');}catch(_e){}
 for(const [id,x] of Object.entries(d)){if(S[id])continue;if(id!=='ff-result'&&($(id)?.textContent||'').trim()!==F.text(x.tree)){continue;}try{const m=await load(x.value);if(!m||S[id])continue;S[id]={...x,model:m,input:x.input||'',ok:x.ok||{}};if(id==='ff-result'&&!fill.yid&&!fill.text){fill.yid=x.yid||'';fill.name=x.yname||'';fill.text=x.text||'';fill.value=x.value;draw4();}show(id);}catch(e){console.warn('쓰던 양식을 되살리지 못했어요',e);}}
}
const onTab=()=>{bind4();draw4();if(!ui.restored&&A().ready()){ui.restored=true;setTimeout(()=>restore(),0);}};
/* 업무 화면(매년 하는 일)의 누르기 */
const CLICK={
 fmOpen:v=>{ui.open=ui.open===v?'':v;A().render();},fmAll:v=>{ui.all=!!v;A().render();},
 fmKeep:()=>{const e={};all().filter(f=>f.year<year()).forEach(f=>{e[f.id]={...strip(f),year:year()};});put(e);A().render();showToast('올해도 이 양식으로 쓸게요.');},
 fmDef:v=>{const f=all().find(x=>x.id===v),e={};of(f.kind).forEach(x=>{e[x.id]={...strip(x),def:x.id===v};});put(e);A().render();showToast('이제 「'+f.name+'」 모양으로 써요.');},
 fmDel:async v=>{const f=all().find(x=>x.id===v);if(!f||!await openAppConfirmModal({title:'양식 빼기',message:'「'+f.name+'」 양식을 뺄까요? 컴퓨터에 있는 원본 파일은 그대로 있어요.',submitText:'빼기',danger:true}))return;put({[v]:{del:true}});cache.delete(v);const n=of(f.kind)[0];if(n&&!n.def)put({[n.id]:{...strip(n),def:true}});A().render();Promise.all([files().removeHere(v),files().remove(v)]).catch(e=>console.warn('서버의 양식을 지우지 못했어요',e));}
};
function change(x){if(x.dataset.fmKind){const f=all().find(y=>y.id===x.dataset.fmKind),k=x.value,e={[f.id]:{...strip(f),kind:k,def:true}};of(k).forEach(y=>{e[y.id]={...strip(y),def:false};});put(e);ui.open='';A().render();showToast(`「${nameOf(k)}」 양식으로 옮겼어요.`);return true;}if(!('fmUp' in x.dataset))return false;const l=[...x.files],k=x.dataset.fmUp;x.value='';if(l.length)addAll(k?l.slice(0,1):l,k);return true;}
root.TeskForms={busy:()=>ui.busy,setupHtml,options,upLabel,defaultValue,entry,learnText,add,addAll,run,write,refine,download,toFile,drop,has:id=>!!S[id],openFor,onTab,formOf:yid=>of(kindOf(yid))[0]||null,kindOf,CLICK,FORM:{},change,input:()=>{},reset:()=>{ui.open='';ui.all=false;},state:S,nameOf,all};
})(window);
