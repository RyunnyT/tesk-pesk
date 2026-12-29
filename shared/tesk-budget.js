/* 예산 장부 화면: 업무 화면의 「예산」 탭과, 「문서 쓰기」 품의 화면의 「장부에 올리기」.
   계산 = budget-core.js. 저장은 tesk-work.js 의 자리(users/{선생님}/work/budget-<학년도>)를 그대로 쓴다. */
(function(root){
'use strict';
const B=root.BudgetCore,W=root.WorkCore,A=()=>root.TeskWork.api,h=v=>escHtml(String(v??''));
const ui={open:'',edit:'',buy:false,picked:new Set(),pot:'',saved:'',wish:[]};
const thisYear=()=>W.schoolYear(A().today()),year=()=>A().ui.year||thisYear(),doc=y=>'budget-'+y;
const all=(k,y=year())=>A().rows(doc(y)).filter(r=>r.k===k).sort((a,b)=>(a.n||0)-(b.n||0));
const pots=y=>all('b',y).map(p=>({...p,year:y??year()})),spends=y=>all('s',y),wishes=()=>all('w',thisYear()).filter(w=>!w.sid);
const put=(e,y=year())=>A().put(doc(y),'budget',e,y),strip=o=>{const {id,u,year:_y,...v}=o;return v;};
const next=(y=year())=>A().rows(doc(y)).reduce((m,r)=>Math.max(m,r.n||0),0)+1;
const pot=(id,y)=>pots(y).find(p=>p.id===id),spend=(id,y)=>spends(y).find(s=>s.id===id);
const saveSpend=(id,s,y=year())=>put({[id]:B.settleSpend(strip(s))},y);
const money=v=>B.int(v).toLocaleString('ko-KR'),mday=d=>d?Number(d.slice(5,7))+'/'+Number(d.slice(8,10)):'';
const ST={req:'아직 안 삼',done:'샀음',stop:'취소함'};
const alerts=()=>B.alerts({pots:pots(thisYear()),spends:spends(thisYear()),today:A().today()});

/* ── 예산 목록 ── */
function bar(l){
 const w=n=>l.amount>0?Math.max(0,Math.min(100,n/l.amount*100)):0,paid=w(l.paid),wait=Math.min(100-paid,w(l.wait));
 return `<div class="bg-bar${l.over?' over':''}" role="img" aria-label="쓴 돈 ${l.rate}%"><i style="width:${paid}%"></i><i class="wait" style="width:${wait}%"></i></div>`;
}
const nums=l=>`<dl class="bg-nums"><div><dt>배정액</dt><dd>${B.won(l.amount)}</dd></div><div><dt>품의한 돈</dt><dd>${B.won(l.req)}</dd></div><div><dt>쓴 돈</dt><dd>${B.won(l.paid)}</dd></div><div class="${l.over?'over':'free'}"><dt>${l.over?'넘은 돈':'쓸 수 있는 돈'}</dt><dd>${B.won(Math.abs(l.free))}</dd></div></dl>${l.wait?`<p class="wk-dim">아직 안 산 품의 ${B.won(l.wait)}은 쓸 수 있는 돈에서 미리 뺐어요.</p>`:''}`;
const potCard=p=>{const l=B.ledger(p,spends());return `<article class="ev-edit bg-pot"><header><h3>${h(p.name)}${p.subj?` <small>${h(p.subj)}</small>`:''}</h3><button type="button" class="btn btn-sm btn-secondary" data-bg-open="${h(p.id)}">장부 열기</button></header>${bar(l)}${nums(l)}${!l.amount?`<p class="ev-note warn">배정액을 적어 주세요.${p.prev?' 지난해에는 '+B.won(p.prev)+'이었어요.':''}</p>`:''}</article>`;};
function html(){
 const p=ui.open&&pot(ui.open);if(p)return potHtml(p);
 const list=pots(),now=year()===thisYear(),al=now?alerts():[],last=pots(year()-1),copy=B.copyPots(last,list);
 return `${al.length?`<section class="wk-alerts"><h3>먼저 볼 것</h3>${al.map(a=>`<div class="wk-alert"><div><b>${h(a.text)}</b></div><span><button type="button" class="btn btn-sm btn-secondary" data-bg-open="${h(a.bid)}">장부 열기</button></span></div>`).join('')}</section>`:''}
 ${list.map(potCard).join('')}${list.length?`<div class="ev-actions"><button type="button" class="btn btn-secondary" data-bg-xlsx="">정산표 엑셀로 받기</button></div>`:`<div class="ev-empty"><b>${year()}학년도 예산이 아직 없어요</b><p>예산 이름과 배정액을 적으면 장부가 생겨요. 예: 학급운영비 300,000원</p></div>`}
 <form class="wk-new bg-new" data-wk-form="bgPot"><input name="name" placeholder="예산 이름 (예: 학급운영비)" aria-label="예산 이름" maxlength="40" required><input name="amount" data-bg-won inputmode="numeric" placeholder="배정액" aria-label="배정액(원)"><button class="btn btn-primary">예산 만들기</button></form>
 ${copy.length?`<p class="wk-dim">지난해 예산 ${copy.length}개가 있어요. <button type="button" class="ev-link" data-bg-copy="">이름만 가져오기</button></p>`:''}
 ${now?wishHtml():''}`;
}

/* ── 살 물건 ── */
function wishHtml(){
 const list=wishes(),on=list.filter(w=>ui.picked.has(w.id)),real=on.reduce((s,w)=>s+w.qty*w.price,0),up=on.reduce((s,w)=>s+w.qty*B.ceilPrice(w.price),0);
 return `<h3 class="wk-h">살 물건 ${list.length||''}</h3><form class="wk-new" data-wk-form="bgWish"><input name="t" placeholder="예: 색연필 12색 5개 3,500원" aria-label="살 물건" maxlength="120" required autocomplete="off"><button class="btn btn-secondary">더하기</button></form>
 ${list.length?`<div class="ev-edit">${list.map(w=>`<div class="bg-wish"><input type="checkbox" data-bg-pick="${h(w.id)}" ${ui.picked.has(w.id)?'checked':''} aria-label="${h(w.name)} 고르기"><input data-bg-w="name" data-id="${h(w.id)}" value="${h(w.name)}" aria-label="이름" maxlength="80"><label><input data-bg-w="qty" data-id="${h(w.id)}" value="${w.qty}" inputmode="numeric" aria-label="수량"> ${h(w.unit)}</label><label><input data-bg-w="price" data-bg-won data-id="${h(w.id)}" value="${money(w.price)}" inputmode="numeric" aria-label="한 개 값(원)"> 원</label><button type="button" class="ev-x" data-bg-delwish="${h(w.id)}" aria-label="${h(w.name)} 빼기">✕</button></div>`).join('')}
 <div class="ev-foot"><span class="bg-sum">${on.length?`${on.length}개 · 물건값 ${B.won(real)}${up!==real?` · 단가를 올리면 품의 ${B.won(up)}`:''}`:'품의할 물건을 골라 주세요'}</span><button type="button" class="btn btn-primary" data-bg-topumi="" ${on.length?'':'disabled'}>고른 것으로 품의 쓰기</button></div></div>`:'<p class="wk-dim">필요한 물건을 생각날 때마다 적어 두었다가 한 번에 품의로 만들어요.</p>'}`;
}
async function toPumi(){
 const list=wishes().filter(w=>ui.picked.has(w.id));if(!list.length)return;
 root.goPage('ai-assist');root.switchAiTab(2);
 const has=document.getElementById('pm-title').value.trim()||root._pmItemsData().length;
 if(has&&!await openAppConfirmModal({title:'새 품의 쓰기',message:'품의 화면에 쓰던 내용이 있어요. 지우고 고른 물건으로 새로 쓸까요?',submitText:'새로 쓰기'}))return;
 root.clearPmForm();root.clearAiResult('pm-result');ui.saved='';ui.wish=list.map(w=>w.id);
 root._applyParsedItems(list.map(w=>({name:w.name,spec:w.spec,unit:w.unit,qty:w.qty,price:w.price})));
 document.getElementById('pm-title').value='학급 물품 구입('+list[0].name+(list.length>1?' 외 '+(list.length-1)+'종':'')+')';
 pumiBox();document.getElementById('pm-purpose').focus();showToast('물건을 옮겼어요. 용도와 예산을 정해 주세요.');
}

/* ── 예산 하나의 장부 ── */
function potHtml(p){
 const l=B.ledger(p,spends()),list=spends().filter(s=>s.bid===p.id).sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.n||0)-(a.n||0)),js=A().jobs();
 return `<button type="button" class="ev-link" data-bg-open="">← 예산 목록</button>
 <div class="ev-edit bg-pot"><div class="ev-grid"><label>예산 이름<input data-bg-p="name" value="${h(p.name)}" maxlength="40"></label><label>배정액(원)<input data-bg-p="amount" data-bg-won inputmode="numeric" value="${money(p.amount)}"></label><label>예산 과목<input data-bg-p="subj" value="${h(p.subj)}" maxlength="40" placeholder="예: 학급운영비"></label><label>쓸 수 있는 마지막 날<input type="date" data-bg-p="due" value="${h(p.due)}"></label><label>사업<select data-bg-p="jobId"><option value="">정하지 않음</option>${js.map(j=>`<option value="${h(j.id)}" ${j.id===p.jobId?'selected':''}>${h(j.title)}</option>`).join('')}</select></label></div>
 ${bar(l)}${nums(l)}</div>
 <h3 class="wk-h">품의와 쓴 돈 ${list.length||''}</h3>
 <form class="wk-new bg-new" data-wk-form="bgSpend"><input name="title" placeholder="품의 제목" aria-label="품의 제목" maxlength="100" required><input name="req" data-bg-won inputmode="numeric" placeholder="품의 금액" aria-label="품의 금액(원)" required><button class="btn btn-secondary">직접 적기</button></form>
 ${list.length?list.map(s=>ui.edit===s.id?editHtml(s):spendHtml(s)).join(''):'<p class="wk-dim">「문서 쓰기」의 품의 화면에서 「장부에 올리기」를 누르면 품목까지 들어와요. 에듀파인에 바로 쓴 품의는 여기에 직접 적어 주세요.</p>'}
 <div class="ev-actions"><button type="button" class="btn btn-secondary" data-bg-xlsx="${h(p.id)}">이 예산 정산표 받기</button><button type="button" class="ev-link danger" data-bg-delpot="${h(p.id)}">예산 지우기</button></div>`;
}
function spendHtml(s){
 const req=B.reqOf(s),paid=B.paidOf(s),diff=paid-req;
 return `<div class="ev-item bg-${s.st}"><div><b>${h(s.title)}</b><small><em class="bg-st">${ST[s.st]}</em> · 품의 ${h(mday(s.date))} ${B.won(req)}${s.st==='done'?` · 산 날 ${h(mday(s.paidAt))} <strong>${B.won(paid)}</strong>${diff?` (${diff<0?B.won(-diff)+' 덜 씀':B.won(diff)+' 더 씀'})`:''}`:''}${s.items?.length?` · 품목 ${s.items.length}개`:''}</small></div><span>${s.st==='req'?`<button type="button" class="btn btn-sm btn-primary" data-bg-buy="${h(s.id)}">샀어요</button>`:''}<button type="button" class="btn btn-sm btn-secondary" data-bg-edit="${h(s.id)}">고치기</button></span></div>`;
}
function editHtml(s){
 const pay=ui.buy||s.st==='done',it=s.items||[],num=(name,v,label)=>`<input name="${name}" data-bg-won data-bg-calc inputmode="numeric" value="${v}" aria-label="${h(label)}">`;
 return `<form class="ev-edit bg-edit" data-wk-form="bgEdit" data-id="${h(s.id)}"><h3>${ui.buy?'실제로 쓴 돈을 적어 주세요':'품의 고치기'}</h3><div class="ev-grid"><label class="wide">품의 제목<input name="title" value="${h(s.title)}" maxlength="100" required></label><label>품의한 날<input type="date" name="date" value="${h(s.date)}" required></label>${pay?`<label>산 날<input type="date" name="paidAt" value="${h(s.paidAt||A().today())}" required></label>`:''}<label>예산<select name="bid">${pots().map(p=>`<option value="${h(p.id)}" ${p.id===s.bid?'selected':''}>${h(p.name)}</option>`).join('')}</select></label></div>
 ${it.length?`<div class="bg-items" role="table" aria-label="품목"><div role="row" class="bg-ih"><span role="columnheader">품목</span><span role="columnheader">수량</span><span role="columnheader">품의한 돈</span>${pay?'<span role="columnheader">쓴 돈</span>':''}</div>${it.map((i,n)=>`<div role="row"><span role="cell">${h(i.name)}${i.spec?` <small>${h(i.spec)}</small>`:''}</span><span role="cell">${h(i.qty)}${h(i.unit)}</span><span role="cell">${num('req'+n,money(i.req),i.name+' 품의한 돈')}</span>${pay?`<span role="cell">${num('pay'+n,money(B.guessPay(i)),i.name+' 쓴 돈')}</span>`:''}</div>`).join('')}</div>${pay?`<label class="bg-extra">배송비(+) 할인(−) ${num('extra',money(s.extra),'배송비와 할인')} 원</label>`:''}`
  :`<div class="ev-grid"><label>품의한 돈${num('req',money(s.req),'품의한 돈')}</label>${pay?`<label>쓴 돈${num('paid',money(s.st==='done'?s.paid:s.req),'쓴 돈')}</label>`:''}</div>`}
 <p class="ev-note" data-bg-total role="status"></p>
 <div class="ev-foot"><button type="button" class="ev-link danger" data-bg-del="${h(s.id)}">지우기</button>${s.st==='stop'?`<button type="button" class="ev-link" data-bg-st="${h(s.id)}|req">다시 살리기</button>`:`<button type="button" class="ev-link" data-bg-st="${h(s.id)}|stop">품의 취소</button>`}${s.st==='done'?`<button type="button" class="ev-link" data-bg-st="${h(s.id)}|req">아직 안 삼으로</button>`:''}<button type="button" class="btn btn-secondary" data-bg-edit="">닫기</button><button class="btn btn-primary">${ui.buy?'쓴 돈 적기':'저장'}</button></div></form>`;
}
/* 고치는 칸에 적힌 대로의 품의 */
function fromForm(s,d,pay){
 const it=(s.items||[]).map((i,n)=>({...i,req:B.int(d['req'+n]),pay:pay?B.int(d['pay'+n]):i.pay??null}));
 return {...s,title:d.title.trim(),date:d.date,bid:d.bid,items:it,req:it.length?0:B.int(d.req),...(pay?{st:'done',paidAt:d.paidAt,extra:it.length?B.int(d.extra):0,paid:it.length?0:B.int(d.paid)}:{})};
}
const editing=f=>{const s=spend(f.dataset.id);return s&&fromForm(s,Object.fromEntries(new FormData(f)),ui.buy||s.st==='done');};
function drawTotal(){
 const f=document.querySelector('[data-wk-form=bgEdit]'),el=f?.querySelector('[data-bg-total]'),s=f&&editing(f);if(!s||!el)return;
 const p=pot(s.bid),l=p&&B.ledger(p,[...spends().filter(x=>x.id!==s.id),s]);
 el.innerHTML=`품의 <b>${B.won(B.reqOf(s))}</b>${s.st==='done'?` · 쓴 돈 <b>${B.won(B.paidOf(s))}</b>`:''}${l?` · 저장하면 「${h(p.name)}」에서 ${l.over?`<b>${B.won(-l.free)} 넘어요</b>`:`쓸 수 있는 돈 ${B.won(l.free)}`}`:''}`;el.classList.toggle('warn',!!l?.over);
}
async function excel(id){
 const p=id?pots().filter(x=>x.id===id):pots(),s=id?spends().filter(x=>x.bid===id):spends(),t=B.settle({pots:p,spends:s}),bad=B.verify({pots:p,spends:s},t);
 if(bad.length&&!await openAppConfirmModal({title:'합계가 맞지 않아요',message:bad.slice(0,5).join('\n')+'\n\n그래도 받을까요? 먼저 장부를 고치는 것이 좋아요.',submitText:'그래도 받기',danger:true}))return;
 try{const blob=await TeskXlsx.build([{name:'정산표',numbers:true,headers:t.head,widths:[16,12,12,30,24,16,8,8,14,14,12],rows:[...t.rows,t.foot]},{name:'예산별 합계',numbers:true,headers:t.sumHead,widths:[18,18,14,14,14,16,16,12],rows:[...t.sums,t.sumFoot]}]);
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(id?p[0].name.replace(/[\\/:*?"<>|]/g,' ')+'_':'')+'정산표_'+year()+'학년도.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);showToast(bad.length?'합계가 맞지 않는 채로 받았어요.':'정산표를 만들었어요. 장부와 합계가 같아요.');
 }catch(e){showToast('⚠️ 엑셀을 만들지 못했어요: '+e.message);}
}

/* ── 「문서 쓰기」의 품의 화면 ── */
function pumiBox(){
 const box=document.getElementById('pm-ledger');if(!box||!root.TeskWork)return;
 if(!A().ready())return;
 const y=thisYear(),list=pots(y),items=root._pmItemsData(),req=items.reduce((s,i)=>s+i.sum,0),title=document.getElementById('pm-title').value.trim();
 if(!title&&!items.length){ui.saved='';ui.wish=[];}
 if(!list.some(p=>p.id===ui.pot))ui.pot='';
 const old=ui.saved&&spend(ui.saved,y);if(ui.saved&&!old)ui.saved='';
 const p=pot(ui.pot,y),l=p&&B.ledger(p,spends(y).filter(s=>s.id!==ui.saved)),after=l&&l.free-req,locked=old&&old.st!=='req';
 const sig=JSON.stringify([list.map(x=>[x.id,x.name]),ui.pot,req,!!title,items.length,ui.saved,old?.st,old&&B.reqOf(old),after]);if(box.dataset.sig===sig)return;box.dataset.sig=sig;
 box.innerHTML=!list.length?`<b>📒 예산 장부</b><p>예산을 만들어 두면 이 품의를 장부에 올리고 남은 돈을 볼 수 있어요. <button type="button" class="ev-link" data-pm-go>예산 만들기</button></p>`
 :`<label><b>📒 장부에 올릴 예산</b><select id="pm-pot"><option value="">고르기</option>${list.map(x=>`<option value="${h(x.id)}" ${x.id===ui.pot?'selected':''}>${h(x.name)}</option>`).join('')}</select></label>
 ${p?`<p class="${after<0?'over':''}" role="status">쓸 수 있는 돈 ${B.won(l.free)}${items.length?` − 이 품의 ${B.won(req)} = <strong>${after<0?B.won(-after)+' 넘어요':B.won(after)+' 남아요'}</strong>`:''}</p>`:''}
 ${old?`<p class="ok" role="status">✓ 장부에 올렸어요 (${B.won(B.reqOf(old))})${locked?` · 「${ST[old.st]}」이라 여기서는 고치지 않아요.`:B.reqOf(old)!==req||old.title!==title||old.bid!==ui.pot?' · 그 뒤에 고친 것이 있어요.':''} <button type="button" class="ev-link" data-pm-go>장부 보기</button></p>`:''}
 <div><button type="button" class="btn btn-sm btn-primary" data-pm-save ${p&&title&&items.length&&!locked?'':'disabled'}>${old&&!locked?'장부 고치기':'장부에 올리기'}</button>${old?'<button type="button" class="ev-link" data-pm-new>새 품의로 올리기</button>':''}${p&&!(title&&items.length)?'<small>제목과 품목을 적으면 올릴 수 있어요.</small>':''}</div>`;
}
async function savePumi(fresh){
 const y=thisYear(),items=root._pmItemsData(),title=document.getElementById('pm-title').value.trim(),p=pot(ui.pot,y);if(!p||!title||!items.length)return showToast('예산, 제목, 품목을 먼저 정해 주세요.');
 const req=items.reduce((s,i)=>s+i.sum,0),text=document.getElementById('pm-result')?.textContent||'',said=B.saidTotal(text);
 if(said!=null&&said!==req&&!await openAppConfirmModal({title:'품의서와 금액이 달라요',message:`만들어진 품의서에는 ${B.won(said)}, 품목 합계는 ${B.won(req)}이에요.\n품목 합계로 장부에 올릴까요? 품의서도 다시 만들어 주세요.`,submitText:'품목 합계로 올리기'}))return;
 let id=fresh?'':ui.saved;const old=id&&spend(id,y);
 if(!old){const same=spends(y).find(s=>s.title===title&&s.st!=='stop');if(same&&!await openAppConfirmModal({title:'같은 제목의 품의가 있어요',message:`${same.date}에 올린 「${title}」(${B.won(B.reqOf(same))})이 장부에 있어요.\n다른 품의라면 새로 올려 주세요.`,submitText:'새로 올리기'}))return;id=W.uid('s');}
 saveSpend(id,{k:'s',date:A().today(),st:'req',paidAt:'',extra:0,jobId:root.TeskDocs?.jobId()||p.jobId||'',n:next(y),...(old||{}),bid:p.id,title,type:document.getElementById('pm-type').value,items:B.fromPumi(items)},y);
 if(ui.wish.length){const w={};all('w',y).filter(x=>ui.wish.includes(x.id)).forEach(x=>{w[x.id]={...strip(x),sid:id};});put(w,y);ui.wish.forEach(x=>ui.picked.delete(x));ui.wish=[];}
 ui.saved=id;pumiBox();const l=B.ledger(p,spends(y));showToast(l.over?`⚠️ 장부에 올렸어요. 「${p.name}」 예산을 ${B.won(-l.free)} 넘었어요.`:`「${p.name}」 장부에 올렸어요. ${B.won(l.free)} 남았어요.`);
}
function bindPumi(){
 const box=document.getElementById('pm-ledger');if(!box||box.dataset.on)return;box.dataset.on='1';
 box.addEventListener('change',e=>{if(e.target.id!=='pm-pot')return;const before=pot(ui.pot,thisYear());ui.pot=e.target.value;const p=pot(ui.pot,thisYear()),el=document.getElementById('pm-budget');if(p&&el&&(!el.value.trim()||before&&el.value.trim()===(before.subj||before.name)))el.value=p.subj||p.name;root.TeskAssist?.saveSoon();pumiBox();});
 box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if('pmSave' in d)savePumi(false);else if('pmNew' in d)savePumi(true);else if('pmGo' in d){const id=ui.saved&&ui.pot||'';root.TeskWork.show('budget');if(id)CLICK.bgOpen(id);}});
 document.getElementById('pm-title').addEventListener('input',pumiBox);
}
const onAssist=()=>{bindPumi();pumiBox();};

/* ── 사업 화면 안의 예산 ── */
function jobBox(j){
 const y=W.schoolYear(j.doneAt||j.due||j.created||A().today()),mine=pots(y).filter(p=>p.jobId===j.id),out=spends(y).filter(s=>s.jobId===j.id&&s.st!=='stop'&&!mine.some(p=>p.id===s.bid));
 return `<h4>이 사업의 예산</h4>${mine.map(p=>{const l=B.ledger(p,spends(y));return `<p class="bg-job"><button type="button" class="ev-link" data-bg-goto="${h(p.id)}|${y}">${h(p.name)}</button> 배정 ${B.won(l.amount)} · 쓴 돈 ${B.won(l.paid)} · ${l.over?`<b>${B.won(-l.free)} 넘음</b>`:`쓸 수 있는 돈 ${B.won(l.free)}`}</p>`;}).join('')}${out.map(s=>`<p class="bg-job"><button type="button" class="ev-link" data-bg-goto="${h(s.bid)}|${y}">${h(s.title)}</button> ${ST[s.st]} · ${B.won(s.st==='done'?B.paidOf(s):B.reqOf(s))}</p>`).join('')}${mine.length||out.length?'':`<p class="wk-dim">아직 없어요. <button type="button" class="ev-link" data-bg-forjob="${h(j.id)}">이 사업의 예산 만들기</button></p>`}`;
}

/* 사업의 돈. 다른 예산에서 이 사업에 쓴 것은 그 예산의 배정액을 넣지 않는다 */
function forJob(j){
 const y=W.schoolYear(j.doneAt||j.due||j.created||A().today()),live=spends(y).filter(s=>s.st!=='stop'),row=s=>({title:s.title,date:s.st==='done'?s.paidAt:s.date,req:B.reqOf(s),paid:s.st==='done'?B.paidOf(s):0,st:s.st});
 const mine=pots(y).filter(p=>p.jobId===j.id),pack=(p,list,amount)=>({id:p.id,name:p.name,subj:p.subj,amount,paid:list.reduce((n,s)=>n+(s.st==='done'?B.paidOf(s):0),0),rows:list.map(row)});
 const out=mine.map(p=>pack(p,live.filter(s=>s.bid===p.id),p.amount));
 pots(y).filter(p=>p.jobId!==j.id).forEach(p=>{const l=live.filter(s=>s.bid===p.id&&s.jobId===j.id);if(l.length)out.push(pack(p,l,0));});return out;
}
const redraw=()=>{A().render();drawTotal();};
const CLICK={
 bgOpen:v=>{ui.open=v;ui.edit='';ui.buy=false;redraw();},
 bgGoto:v=>{const [id,y]=v.split('|');A().ui.year=Number(y);A().ui.tab='budget';ui.open=id;ui.edit='';redraw();},
 bgForjob:v=>{const j=A().jobs().find(x=>x.id===v);if(!j)return;const y=thisYear(),id=W.uid('b');put({[id]:{k:'b',name:j.title,subj:'',amount:0,due:'',jobId:v,n:next(y)}},y);CLICK.bgGoto(id+'|'+y);showToast('예산을 만들었어요. 배정액을 적어 주세요.');},
 bgCopy:()=>{const e={};let n=next();B.copyPots(pots(year()-1),pots()).forEach(p=>{e[W.uid('b')]={...p,n:n++};});put(e);redraw();showToast('이름만 가져왔어요. 올해 배정액을 적어 주세요.');},
 bgXlsx:v=>excel(v),bgTopumi:()=>toPumi(),
 bgDelwish:v=>{put({[v]:{del:true,k:'w'}},thisYear());ui.picked.delete(v);redraw();},
 bgBuy:v=>{ui.edit=v;ui.buy=true;redraw();document.querySelector('[data-wk-form=bgEdit] [name^=pa]')?.focus();},
 bgEdit:v=>{ui.edit=v;ui.buy=false;redraw();},
 bgSt:v=>{const [id,st]=v.split('|'),s=spend(id);saveSpend(id,{...s,st,...(st==='req'?{paidAt:''}:{})});ui.edit='';redraw();showToast(st==='stop'?'취소했어요. 이 품의는 합계에서 빠져요.':'아직 안 산 품의로 바꿨어요.');},
 bgDel:async v=>{const s=spend(v);if(!s||!await openAppConfirmModal({title:'품의 지우기',message:`「${s.title}」을 장부에서 지울까요? 되돌릴 수 없어요.\n사지 않게 된 것이라면 「품의 취소」를 눌러 기록을 남기는 것이 좋아요.`,submitText:'지우기',danger:true}))return;put({[v]:{del:true,k:'s'}});ui.edit='';if(ui.saved===v)ui.saved='';redraw();},
 bgDelpot:async v=>{const p=pot(v),n=spends().filter(s=>s.bid===v).length;if(n)return showToast(`품의 ${n}건이 있어 지울 수 없어요. 품의를 먼저 옮기거나 지워 주세요.`);if(!await openAppConfirmModal({title:'예산 지우기',message:`「${p.name}」 예산을 지울까요?`,submitText:'지우기',danger:true}))return;put({[v]:{del:true,k:'b'}});ui.open='';redraw();}
};
const FORM={
 bgPot:d=>{const id=W.uid('b');put({[id]:{k:'b',name:d.name.trim(),subj:'',amount:Math.max(0,B.int(d.amount)),due:'',jobId:'',n:next()}});redraw();showToast('예산을 만들었어요.');},
 bgWish:d=>{const y=thisYear(),w=B.parseItem(d.t);if(!w.name)return showToast('물건 이름을 적어 주세요.');const id=W.uid('w');put({[id]:{k:'w',...w,sid:'',n:next(y)}},y);ui.picked.add(id);redraw();document.querySelector('[data-wk-form=bgWish] input')?.focus();},
 bgSpend:d=>{const p=pot(ui.open),id=W.uid('s'),req=B.int(d.req);if(req<=0)return showToast('품의 금액을 적어 주세요.');const t=A().today();saveSpend(id,{k:'s',bid:p.id,title:d.title.trim(),date:t,type:'',items:[],req,paid:0,extra:0,st:'req',paidAt:'',jobId:p.jobId||'',n:next()});redraw();const l=B.ledger(p,spends());showToast(l.over?`⚠️ 「${p.name}」 예산을 ${B.won(-l.free)} 넘었어요.`:'장부에 적었어요.');},
 bgEdit:(d,f)=>{
  const s=editing(f);if(!s)return;if(s.items.some(i=>i.req<0||i.pay<0)||B.reqOf(s)<0||B.paidOf(s)<0)return showToast('금액은 0원보다 작을 수 없어요. 할인은 「배송비 할인」 칸에 적어 주세요.');
  if(s.st==='done'&&s.paidAt<s.date)return showToast('산 날이 품의한 날보다 빨라요. 날짜를 확인해 주세요.');
  saveSpend(f.dataset.id,s);ui.edit='';ui.buy=false;redraw();const l=B.ledger(pot(s.bid),spends());showToast(l.over?`⚠️ 「${pot(s.bid).name}」 예산을 ${B.won(-l.free)} 넘었어요.`:'장부를 고쳤어요.');}
};
function change(x){
 const d=x.dataset,v=x.value;
 if('bgPick' in d){x.checked?ui.picked.add(d.bgPick):ui.picked.delete(d.bgPick);redraw();return true;}
 if(d.bgW){const w=wishes().find(y=>y.id===d.id);if(w&&!(d.bgW==='name'&&!v.trim()))put({[d.id]:{...strip(w),[d.bgW]:d.bgW==='name'?v.trim():Math.max(d.bgW==='qty'?1:0,B.int(v))}},thisYear());redraw();return true;}
 if(d.bgP){const p=pot(ui.open);if(p&&!(d.bgP==='name'&&!v.trim()))put({[p.id]:{...strip(p),[d.bgP]:d.bgP==='amount'?Math.max(0,B.int(v)):v.trim()}});redraw();return true;}
 if('bgWon' in d&&v.trim()!=='')x.value=money(v);
 if(x.closest('[data-wk-form=bgEdit]')){drawTotal();return true;}
 return 'bgWon' in d;
}
const input=x=>{if('bgCalc' in x.dataset)drawTotal();};
function homeRow(){
 const a=alerts();return a.length?{page:'work',tab:'budget',icon:'bank',title:'예산 확인',desc:a.slice(0,2).map(x=>x.text).join(' ')+(a.length>2?' 외 '+(a.length-2)+'건':''),count:a.length}:null;
}
root.TeskBudget={forJob,setPot:id=>{ui.pot=id;ui.saved='';},html,jobBox,homeRow,pumiBox,onAssist,drawTotal,CLICK,FORM,change,input,reset:()=>{ui.open='';ui.edit='';ui.buy=false;}};
})(window);
