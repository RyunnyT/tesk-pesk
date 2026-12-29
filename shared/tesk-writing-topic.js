/* 글쓰기 주제의 읽을거리 (교사 화면): 신문 읽고 쓰기, 딜레마 글쓰기, 우리 반 선택.
   계산과 글 모양은 shared/writing-material.js, 저장은 글쓰기 주제 카드의 saveWritingTopic 이 맡는다. */
(function(root){
'use strict';
const M=root.WritingMaterial,$=id=>document.getElementById(id),h=v=>root.escHtml(String(v??''));
/* 지금 칸에 적는 중인 읽을거리. ai 는 AI 가 만든 요약, article 은 붙여 넣은 기사 (이 기기에서만 쓰고 저장하지 않는다) */
let cur=null,article='',busy=false,note='',see='';
const blank=type=>type==='news'?{type,headline:'',source:'',url:'',summary:'',checked:false}:type==='dilemma'?{type,story:'',choices:['','']}:null;
let stamp=null;
/* 저장된 주제가 바뀌었을 때만 새로 읽는다. 그 밖에는 적던 제목과 안내를 그대로 둔다 */
function form(c){
 const t=$('wt-title'),same=stamp===c.updatedAt&&t;read();
 if(!same){stamp=c.updatedAt;start(c.material);}
 return same?{title:t.value,guide:$('wt-guide')?.value||''}:c;
}
function refresh(){const box=$('wm-tally');if(box)box.outerHTML=tallyHtml()||'';}
function start(raw){cur=raw&&M.PARTS[raw.type]?{...blank(raw.type),...raw,choices:[...(raw.choices||['',''])]}:null;article='';note='';}
function value(){read();if(!cur)return null;const n=M.normalize(cur);return n.type==='news'&&!n.summary?{...n,checked:false}:n;}
const problem=()=>{read();return M.problem(cur);};
function read(){
 if(!cur||!$('wm-box'))return;
 $('wm-box').querySelectorAll('[data-wm]').forEach(e=>{const k=e.dataset.wm;if(k==='c0'||k==='c1')cur.choices[Number(k[1])]=e.value;else if(k==='article')article=e.value;else if(k==='checked')cur.checked=e.checked;else cur[k]=e.value;});
}
const field=(k,label,val,o={})=>`<label class="wm-field${o.half?' half':''}"><span>${label}</span>${o.rows?`<textarea class="form-input" data-wm="${k}" rows="${o.rows}" maxlength="${o.max}" placeholder="${h(o.ph||'')}">${h(val)}</textarea>`:`<input class="form-input" data-wm="${k}" value="${h(val)}" maxlength="${o.max}" placeholder="${h(o.ph||'')}"${o.type?` type="${o.type}"`:''}>`}</label>`;
function newsHtml(){
 return `<p class="wm-help">학생 화면에 기사 요약이 뜨고, 아래에 「무슨 일인가 → 누구에게 어떤 영향이 있나 → 내 생각과 까닭」 칸이 나와요.</p>
 <div class="wm-grid">${field('headline','기사 제목',cur.headline,{max:M.MAX.headline,ph:'예) 학교 앞 길, 차 없는 거리로 바뀐다'})}
 ${field('source','신문 이름과 날짜',cur.source,{max:M.MAX.source,half:1,ph:'예) ○○신문 12월 1일'})}${field('url','기사 주소',cur.url,{max:M.MAX.url,half:1,type:'url',ph:'https://'})}</div>
 <details class="wm-ai"${article||busy?' open':''}><summary>기사를 붙여 넣고 AI로 요약 초안 만들기</summary>
 <textarea class="form-input" data-wm="article" rows="6" maxlength="${M.MAX.article}" placeholder="기사 글을 붙여 넣어 주세요. 붙여 넣은 글은 저장하지 않고 학생에게 보이지 않아요." aria-label="기사 글">${h(article)}</textarea>
 <button type="button" class="btn btn-sm btn-secondary" data-wm-go="ai"${busy?' disabled':''}>${busy?'요약하는 중…':'요약 초안 만들기'}</button></details>
 ${field('summary','학생이 읽을 요약',cur.summary,{rows:7,max:M.MAX.summary,ph:'기사를 우리 반이 읽기 쉬운 말로 짧게 적어 주세요. 5~7문장이 알맞아요.'})}
 ${note?`<p class="wm-note" role="status">${h(note)}</p>`:''}
 <label class="wm-check"><input type="checkbox" data-wm="checked"${cur.checked?' checked':''}> 기사와 견주어 확인했어요 <small>체크한 요약만 학생에게 보여요</small></label>`;
}
function dilemmaHtml(){
 const used=root._usedTopicTitles();
 return `<p class="wm-help">학생은 이야기를 읽고 하나를 고른 뒤 까닭과 반대쪽 마음을 써요. 친구들과 이야기한 뒤에는 생각이 바뀌었는지도 적어요.</p>
 <details class="wm-bank"${cur.story?'':' open'}><summary>준비된 이야기 ${M.DILEMMAS.length}개에서 고르기</summary><ul>${M.DILEMMAS.map(d=>`<li><div><b>${h(d.title)}</b>${used.has(d.title)?'<em>쓴 주제</em>':''}<small>${h(d.choices[0])} · ${h(d.choices[1])}</small></div><button type="button" class="btn btn-sm btn-secondary" data-wm-pick="${d.id}" aria-label="${h(d.title)} 고르기">고르기</button></li>`).join('')}</ul></details>
 ${field('story','상황 이야기',cur.story,{rows:6,max:M.MAX.story,ph:'어느 쪽을 골라도 까닭이 있는 상황을 짧은 이야기로 적어 주세요.'})}
 <div class="wm-grid">${field('c0','고를 것 ①',cur.choices[0],{max:M.MAX.choice,half:1})}${field('c1','고를 것 ②',cur.choices[1],{max:M.MAX.choice,half:1})}</div>`;
}
const boxHtml=()=>`<div class="ev-seg wm-seg" role="group" aria-label="글쓰기 종류">${M.TYPES.map(t=>`<button type="button" data-wm-type="${t.key}" aria-pressed="${(cur?.type||'')===t.key}">${h(t.label)}</button>`).join('')}</div>${cur?`<div class="wm-body">${cur.type==='news'?newsHtml():dilemmaHtml()}</div>`:''}`;
/* 주제 카드 안의 읽을거리 칸. html 은 renderWriting 이 통째로 다시 그리므로 이벤트는 문서 하나에만 건다 */
const html=()=>`<div id="wm-box">${boxHtml()}</div>`;
function draw(focus){const box=$('wm-box');if(!box)return;box.innerHTML=boxHtml();const bank=$('wt-bank'),g=$('wt-guide');if(bank)bank.hidden=!!cur;if(g)g.rows=cur?3:7;if(focus)box.querySelector(focus)?.focus();}
function fill(title,guide){const t=$('wt-title'),g=$('wt-guide');if(t)t.value=title;if(g&&guide!=null)g.value=guide;}
async function summarize(){
 read();const text=article.trim();if(text.length<80)return root.showToast('기사 글을 조금 더 붙여 넣어 주세요');if(busy)return;
 if(cur.summary.trim()&&!await root.openAppConfirmModal({title:'요약 다시 만들기',message:'지금 적힌 요약을 AI 초안으로 바꿀까요?',submitText:'바꾸기'}))return;
 const me=cur;busy=true;note='';draw();
 try{
  const r=await root.callTeachAIJson(M.newsPrompt(text,root.RecordCheck.gradeFromClassName(settings?.className)),{maxTokens:2500},'{"headline":"","summary":"","question":""}');
  const summary=String(r?.summary||'').trim();if(!summary)throw new Error('요약이 비어 있어요.');
  if(cur!==me)return;read();
  Object.assign(cur,{summary:summary.slice(0,M.MAX.summary),checked:false});if(!cur.headline.trim()&&r.headline)cur.headline=String(r.headline).trim().slice(0,M.MAX.headline);
  const odd=M.strangeNumbers(summary,text);note='AI가 만든 초안이에요. 기사와 견주어 보고 고친 뒤 「확인했어요」에 체크해 주세요.'+(odd.length?` 기사에서 찾지 못한 수: ${odd.join(', ')}`:'');
  if(!$('wt-title')?.value.trim()&&r.question)fill(String(r.question).trim().slice(0,60));
 }catch(e){root.showToast('요약하지 못했어요: '+e.message);}
 finally{busy=false;draw();}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-wm-type],[data-wm-pick],[data-wm-go],[data-wm-see]');if(!b)return;
 if('wmType' in b.dataset){const t=b.dataset.wmType;if((cur?.type||'')===t)return;read();cur=t?blank(t):null;note='';return draw(`[data-wm-type="${t}"]`);}
 if(b.dataset.wmPick){const d=M.DILEMMAS.find(x=>x.id===b.dataset.wmPick);cur={type:'dilemma',story:d.story,choices:[...d.choices]};fill(d.title,'');draw('[data-wm=story]');return root.showToast('이야기를 넣었어요. 고친 뒤 「학생에게 올리기」를 눌러 주세요');}
 if(b.dataset.wmGo==='ai')summarize();
});
document.addEventListener('change',e=>{if(e.target.matches?.('[data-wm-see]')){see=e.target.value;const box=$('wm-tally');if(box)box.outerHTML=tallyHtml();}});
/* 요약을 고치면 다시 확인받는다 */
document.addEventListener('input',e=>{if(e.target.dataset?.wm!=='summary'||!cur?.checked)return;cur.checked=false;const c=document.querySelector('[data-wm=checked]');if(c)c.checked=false;});

/* ── 우리 반 선택 ── 지금 주제와 지난 딜레마 */
function tallyHtml(){
 const c=root.writingTopicCfg(),all=[c,...c.history].filter(x=>x.title&&M.forStudent(x.material)?.type==='dilemma').filter((x,i,l)=>l.findIndex(y=>y.title===x.title)===i);if(!all.length)return '';
 const now=all.find(x=>x.title===see)||all[0],m=M.forStudent(now.material),kids=students,r=M.tally(peskWritingsAll,now.title,m.choices,kids),name=n=>h(kids.find(s=>Number(s.num)===n)?.name||n+'번'),
  sum=r.counts[0].length+r.counts[1].length,talked=r.moved.length>0||(peskWritingsAll||[]).some(w=>String(w.topic||'').trim()===now.title&&M.parse(w.content)?.answers.move),
  bars=(g)=>m.choices.map((t,i)=>`<div class="wm-bar c${i}"><span>${h(t)}</span><i style="width:${sum?Math.round(g[i].length/sum*100):0}%"></i><b>${g[i].length}명</b></div>`).join('');
 return `<section id="wm-tally" class="card wm-tally"><div class="wm-tally-head"><h3>우리 반 선택</h3>${all.length>1?`<select class="form-select" data-wm-see aria-label="지난 딜레마 고르기">${all.map(x=>`<option${x.title===now.title?' selected':''}>${h(x.title)}</option>`).join('')}</select>`:`<span>${h(now.title)}</span>`}</div>
 ${sum?`${talked?'<h4>처음 고른 것</h4>':''}${bars(r.counts)}${talked?`<h4>이야기한 뒤</h4>${bars(r.after)}`:''}`:'<p class="wm-help">아직 낸 글이 없어요. 학생이 글을 내면 몇 대 몇인지 여기에 보여요.</p>'}
 ${sum||r.missing.length?`<details><summary>이름 보기</summary><dl>${m.choices.map((t,i)=>`<dt>${h(t)}</dt><dd>${r.counts[i].map(name).join(', ')||'없음'}</dd>`).join('')}${r.moved.length?`<dt>생각이 바뀐 학생</dt><dd>${r.moved.map(x=>`${name(x.num)} (${h(m.choices[x.from])} → ${h(m.choices[x.to])})`).join(', ')}</dd>`:''}${r.other.length?`<dt>글에서 고른 것을 찾지 못한 학생</dt><dd>${r.other.map(name).join(', ')}</dd>`:''}<dt>아직 안 낸 학생</dt><dd>${r.missing.map(name).join(', ')||'없음'}</dd></dl></details>`:''}</section>`;
}
root.TeskWritingTopic={start,form,refresh,html,value,problem,draw,tallyHtml,active:()=>!!cur};
})(window);
