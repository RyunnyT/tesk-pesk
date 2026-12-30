/* 「학생 기록 → 학기말」 아이마다 달라진 점: 조사와 선생님 기록을 처음과 나중으로 견주고, 행동특성 문장 후보를 보여 준다.
   계산 = growth-core.js(기록), peer-map.js(조사). 새로 저장하는 곳은 없다. 고른 문장은 그 학생의 행동특성 칸에 들어간다. */
(function(root){
'use strict';
const G=root.GrowthCore,N=root.NoteCore,P=root.RecordPhrases,h=v=>escHtml(String(v??'')),$=id=>document.getElementById(id);
const roster=()=>students.slice().sort((a,b)=>Number(a.num)-Number(b.num)),nameOf=n=>students.find(s=>Number(s.num)===Number(n))?.name||n+'번';
const recs=()=>students.map(s=>({num:Number(s.num),rec:records[Number(s.num)]})).filter(r=>r.rec);
let now=0,busy=0,open=true;const made=new Map();
const from=()=>RecordCheck.schoolYear()+'-03-01';
/* 이번 학년도 첫 조사와 마지막 조사 */
function surveys(){
 const l=(root.TeskFriends?.history()||[]).filter(r=>r.at<'0002'||r.at>=from());if(l.length<2)return {count:l.length};
 const a=root.TeskFriends.data(l[0].id),b=root.TeskFriends.data(l[l.length-1].id);return {count:l.length,a,b};
}
function growth(num,sv){
 const row=d=>d.rows.find(r=>Number(r.studentNum)===num);
 const survey=sv.b?{from:sv.a.label,to:sv.b.label,...root.PeerMap.change(num,{res:sv.b.res,row:row(sv.b)},{res:sv.a.res,row:row(sv.a)},nameOf)}:null;
 return {...G.read({entries:root.TeskNotes.entries({num}).filter(e=>e.nums.includes(num)),quickLog:root.PeerRelationsUI.ratingOf(num)?.quickLog,survey,from:from()}),survey};
}
const evHtml=x=>x.ev.length?`<small>${x.ev.map(e=>`${h(G.md(e.date))} ${h(e.text)}`).join('<br>')}</small>`:x.when?`<small>${h(x.when)}</small>`:'';
const list=(t,l,cls,none)=>`<section class="gr-box ${cls}"><h4>${t}</h4>${l.length?`<ul>${l.map(x=>`<li><em class="${x.src}">${x.src==='survey'?'조사':'선생님 기록'}</em>${h(x.text)}${evHtml(x)}</li>`).join('')}</ul>`:`<p>${none}</p>`}</section>`;
function kidHtml(num,sv){
 const g=growth(num,sv),rec=root._ensureRecord(num),s=students.find(x=>Number(x.num)===num),taken=P.takenBy(recs(),num),names=students.map(x=>x.name),cur=rec.fields[N.COMP]||'';
 const c=G.sentences(g,{names,self:s?.name,taken,traits:P.groups('t',own()),acts:[],max:6}),ai=(made.get(num)||[]).filter(t=>!taken.has(P.norm(t))),has=t=>P.norm(cur).includes(P.norm(t));
 const btn=(t,note,why)=>`<button type="button" class="ph-s" data-gr-put="${h(t)}" data-note="${h(note||'')}" aria-pressed="${has(t)}">${h(t)}${why?`<small>${h(why)}</small>`:''}${has(t)?'<em>✓ 넣었어요 · 누르면 빼요</em>':''}</button>`,mine=c.filter(x=>x.kind==='own'),bank=c.filter(x=>x.kind==='bank');
 return `<div class="gr-head"><h3>${num}. ${h(s?.name)}</h3><button type="button" class="ev-link" data-gr-rec="${num}">학생 한 명 보기</button><button type="button" class="ev-link" data-gr-friend="${num}">친구 관계 보기</button></div>
 <div class="gr-two">${list('좋아진 점',g.up,'up','아직 처음과 견줄 만한 것이 없어요.')}${list('더 볼 점',g.down,'down','눈에 띄게 어려워진 점이 없어요.')}</div>
 ${g.steady.length?`<section class="gr-box"><h4>꾸준히 본 모습</h4><ul>${g.steady.map(x=>`<li><b>${h(x.name)}</b> ${x.count}번${evHtml(x)}</li>`).join('')}</ul></section>`:''}
 ${(g.survey?.note||[]).map(t=>`<p class="gr-dim">${h(t)}</p>`).join('')}
 <section class="gr-box gr-say"><h4>행동특성 문장 후보</h4><p class="gr-dim">선생님이 적은 기록에서만 만들어요. 조사에서 아이가 답한 것과 친구 이름은 넣지 않아요. 누르면 행동특성 칸에 들어가요.</p>
 ${ai.length?`<h5>기록을 이어서 만든 문장 <small>AI가 썼어요. 사실과 맞는지 읽어 주세요.</small></h5>${ai.map(t=>btn(t)).join('')}`:''}
 ${mine.length?`<h5>적은 그대로</h5>${mine.map(x=>btn(x.t,x.note,x.from)).join('')}`:''}${bank.length?`<h5>같은 모습의 예문 <small>장면이 다르면 고쳐 써 주세요.</small></h5>${bank.map(x=>btn(x.t,x.note,x.from+' · '+G.md(x.date)+' 기록')).join('')}`:''}
 ${c.length||ai.length?'':'<p>아직 문장으로 쓸 기록이 없어요. 본 것을 한 줄 적어 두면 여기에 문장이 나와요.</p>'}
 <div class="ev-actions">${G.source(g)?`<button type="button" class="btn btn-sm btn-secondary" data-gr-ai ${busy?'disabled':''}>${busy===num?'만드는 중…':ai.length?'5개 더 만들기':'기록을 이어서 문장 5개 만들기'}</button>`:''}<button type="button" class="btn btn-sm btn-secondary" data-gr-note="${num}">기록 적기</button></div></section>`;
}
const own=()=>{try{return root.TeskWork.api.rows('phrases');}catch(_e){return [];}};
function render(){
 const box=$('gr-panel');if(!box)return;if(!students.length){box.innerHTML='';return;}
 const sv=surveys();if(!students.some(s=>Number(s.num)===now))now=Number(roster()[0].num);
 const mark=roster().map(s=>{const g=growth(Number(s.num),sv);return {num:Number(s.num),name:s.name,up:g.up.length,down:g.down.length};});
 box.innerHTML=`<details class="ev-edit gr" ${open?'open':''}><summary><h3>아이마다 달라진 점</h3></summary>
 <p class="gr-dim">${sv.b?`친구 관계 조사 「${h(sv.a.label)}」과 「${h(sv.b.label)}」, 그 사이에 선생님이 적은 기록을 견주었어요.`:`친구 관계 조사는 ${sv.count?'한 번만 했어요':'아직 없어요'}. 두 번째 조사를 하면 조사에서 달라진 점도 함께 보여요. 지금은 선생님 기록만 견주었어요.`}</p>
 <div class="gr-kids" role="group" aria-label="학생 고르기">${mark.map(m=>`<button type="button" data-gr-kid="${m.num}" aria-pressed="${m.num===now}">${h(m.name)}${m.up?`<i class="up" aria-label="좋아진 점 ${m.up}개">${m.up}</i>`:''}${m.down?`<i class="down" aria-label="더 볼 점 ${m.down}개">${m.down}</i>`:''}</button>`).join('')}</div>
 <div class="gr-legend"><span><i class="up">1</i> 좋아진 점</span><span><i class="down">1</i> 더 볼 점</span></div>
 <div id="gr-kid">${kidHtml(now,sv)}</div></details>`;
 box.querySelector('details').ontoggle=e=>{open=e.target.open;};
}
async function make(){
 if(busy)return;const num=now;busy=num;render();
 try{
  const s=students.find(x=>Number(x.num)===num),m=aiMasker(num,{selfAlias:RecordCheck.MASK}),had=made.get(num)||[],names=students.map(x=>x.name).filter(x=>x?.length>1),g=growth(num,{});
  const used=recs().flatMap(x=>P.textsOf(x.rec)).filter(t=>!names.some(n=>t.includes(n)));
  const raw=await callTeachAIJson(N.prompt({gradeText:_recordGradeInfo().text,area:N.COMP,many:true,text:m.mask(G.source(g)),traits:g.steady.map(x=>({g:x.name,v:x.count+'번 적음'})),existing:[...used.slice(-20),...had],count:5}),{maxTokens:6000,temperature:0.6,privacy:m},'문자열 5개로 된 JSON 배열');
  const r=P.accept(raw,[...recs().flatMap(x=>P.textsOf(x.rec)),...had]);made.set(num,[...had,...r.list]);showToast(r.list.length?`${s?.name||''} 학생 문장 ${r.list.length}개를 만들었어요.`:'쓸 수 있는 문장이 오지 않았어요. 한 번 더 눌러 주세요.');
 }catch(e){showToast('문장을 만들지 못했어요: '+e.message);}finally{busy=0;if(repTabOpen('finish'))render();}
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('#gr-panel button');if(!b)return;const d=b.dataset;
 if(d.grKid){now=Number(d.grKid);render();return document.querySelector(`[data-gr-kid="${now}"]`)?.focus({preventScroll:true});}
 if(d.grPut){root.TeskPhrases.insert(now,N.COMP,d.grPut,'n:'+(d.note||'growth'));root.TeskClass?.show('finish');render();return [...document.querySelectorAll('[data-gr-put]')].find(x=>x.dataset.grPut===d.grPut)?.focus({preventScroll:true});}
 if('grAi' in d)return make();
 if(d.grRec)return root.openStudentRecord(Number(d.grRec));if(d.grFriend)return root.TeskFriends.open(Number(d.grFriend));
 if(d.grNote)return root.TeskQuick.open({tab:'note',nums:[Number(d.grNote)]});
});
function show(){render();root.PeerRelationsUI?.loadRatings()?.then(()=>{if(repTabOpen('finish')&&!$('gr-panel')?.contains(document.activeElement))render();});}
root.TeskGrowth={show,render,pick:n=>{now=Number(n);render();}};
})(window);
