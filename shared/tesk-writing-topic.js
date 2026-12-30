/* 글쓰기 주제 카드 (교사 화면): 주제 · 신문 · 딜레마를 고르고 → 확인하고 → 올린다. 우리 반 선택도 여기서 그린다.
   고른 것은 한 카드로 보이고, 「고치기」를 눌렀을 때만 칸이 열린다.
   계산과 글 모양은 shared/writing-material.js, 이야기 모음은 writing-dilemmas.js 와 writing-topics.js, 저장은 saveWritingTopic 이 맡는다. */
(function(root){
'use strict';
const M=root.WritingMaterial,W=root.WritingDilemmas,T=root.WritingTopics,$=id=>document.getElementById(id),h=v=>root.escHtml(String(v??''));
/* st: 지금 고른 것 {type,title,guide,mat}. view: pick(고르기) · card(보기) · edit(고치기). article 은 붙여 넣은 기사, idea 는 새 이야기 한 줄 (둘 다 저장하지 않는다) */
let st=null,view='pick',stamp=null,area='friend',kind='argue',article='',idea='',busy='',note='',paste=false,see='';
const kept={};
const blank=type=>({type,title:'',guide:'',mat:type==='news'?{type,headline:'',source:'',url:'',summary:'',checked:false}:type==='dilemma'?{type,story:'',choices:['','']}:null});
function open(src){
 const m=src?.material,type=M.PARTS[m?.type]?m.type:'';st=blank(type);st.title=String(src?.title||'');st.guide=String(src?.guide||'');
 if(type)st.mat={...st.mat,...m,choices:[...(m.choices||['',''])]};
 view=st.title.trim()||type?'card':'pick';article='';note='';paste=false;
}
/* 저장된 주제가 바뀌었을 때만 새로 읽는다. 그 밖에는 적던 것을 그대로 둔다 */
function sync(){const c=root.writingTopicCfg();if(!st||stamp!==c.updatedAt){stamp=c.updatedAt;open(c.draft||c);}return c;}
const keep=at=>{stamp=at;};
/* 저장할 모양. 올릴 때는 선생님이 읽고 확인한 것이므로 요약에 확인 표시를 한다 */
function value(publish){
 sync();const material=M.normalize(st.mat);if(material?.type==='news')material.checked=!!publish&&!!material.summary;
 let title=st.title.trim().slice(0,60);if(!title&&material?.type==='news'&&material.headline)title=('기사 읽고 쓰기: '+material.headline).slice(0,60);
 return {title,guide:st.guide.trim().slice(0,300),material};
}
/* 학생에게 올리기 전에 빠진 것. 없으면 '' */
function problem(){const v=value(true);return M.problem(st.mat&&{...st.mat,checked:v.material?.checked})||(v.title?'':st.type==='dilemma'?'이야기 제목을 적어 주세요':'주제를 적어 주세요');}
const live=c=>{const v=value(true);return !!(c.active&&c.title.trim()&&v.title===c.title&&v.guide===c.guide&&JSON.stringify(v.material)===JSON.stringify(c.material));};

const field=(k,label,val,o={})=>`<label class="wm-field${o.half?' half':''}"><span>${label}</span>${o.rows?`<textarea class="form-input" data-wm="${k}" rows="${o.rows}" maxlength="${o.max}" placeholder="${h(o.ph||'')}">${h(val)}</textarea>`:`<input class="form-input" data-wm="${k}" value="${h(val)}" maxlength="${o.max}" placeholder="${h(o.ph||'')}"${o.type?` type="${o.type}"`:''}>`}</label>`;
const btn=(go,label,cls='btn-secondary')=>`<button type="button" class="btn btn-sm ${cls}" data-wm-go="${go}"${busy?' disabled':''}>${label}</button>`;
const chips=(name,list,on,label)=>`<div class="re-filter" role="group" aria-label="${label}">${list.map(a=>`<button type="button" data-wm-${name}="${a.key}" aria-pressed="${a.key===on}">${h(a.label)}</button>`).join('')}</div>`;
const rows=(list,sub)=>{const used=root._usedTopicTitles();return `<div class="wm-list">${list.map(x=>`<button type="button" class="wm-item" data-wm-pick="${x.id}"><b>${h(x.title)}${used.has(x.title)?'<em>쓴 주제</em>':''}</b><small>${h(sub(x))}</small></button>`).join('')}</div>`;};

/* ── 고르기 ── */
function pickHtml(){
 if(st.type==='dilemma')return chips('area',W.AREAS,area,'딜레마 영역')+rows(W.list(area),d=>d.choices.join(' / '))
  +`<div class="wm-make"><input class="form-input" data-wm="idea" value="${h(idea)}" maxlength="200" aria-label="새 이야기에 넣고 싶은 것" placeholder="바라는 이야기 (안 적어도 돼요) 예) 모둠 활동에서 의견이 갈린 일">${btn('make',busy==='make'?'만드는 중…':'AI로 새로 만들기')}${btn('self','직접 쓰기')}${btn('dice','아무거나')}</div>`;
 if(st.type==='news')return `<div class="wm-make"><input class="form-input" data-wm="url" type="url" value="${h(st.mat.url)}" maxlength="${M.MAX.url}" aria-label="기사 주소" placeholder="기사 주소를 붙여 넣어 주세요">${btn('url',busy==='url'?'기사를 읽는 중…':'기사 읽어 오기','btn-primary')}</div>
  <details class="wm-ai" data-wm-paste${paste?' open':''}><summary>주소로 안 되면 기사 글 붙여 넣기</summary>
  <textarea class="form-input" data-wm="article" rows="6" maxlength="${M.MAX.article}" placeholder="기사 글을 붙여 넣어 주세요. 붙여 넣은 글은 저장하지 않고 학생에게 보이지 않아요." aria-label="기사 글">${h(article)}</textarea>
  ${btn('ai',busy==='ai'?'요약하는 중…':'요약 만들기')} ${btn('self','직접 쓰기')}</details>`;
 return chips('kind',T.KINDS,kind,'글의 갈래')+rows(T.list({kind}),t=>t.ask[0])+`<div class="wm-make">${btn('self','직접 쓰기')}${btn('dice','아무거나')}</div>`;
}
/* ── 고른 것 보기 ── */
function cardHtml(){
 const m=st.mat,title=st.title.trim();
 if(m?.type==='dilemma')return `<h4>${h(title||'제목이 없어요')}</h4><p>${h(m.story)}</p><ol class="wm-two"><li>${h(m.choices[0])}</li><li>${h(m.choices[1])}</li><li class="free">${h(M.OTHER)} <small>학생이 스스로 적어요</small></li></ol>${st.guide.trim()?`<p class="wm-guide">${h(st.guide)}</p>`:''}`;
 if(m?.type==='news'){const url=M.safeUrl(m.url);return `<h4>${h(m.headline||'기사 제목이 없어요')}</h4><small>${h(m.source)}${url?` <a href="${h(url)}" target="_blank" rel="noopener noreferrer">기사 열기 ↗</a>`:''}</small><p>${h(m.summary)}</p><p class="wm-guide"><b>글쓰기 주제</b> ${h(value().title)}${st.guide.trim()?'\n'+h(st.guide):''}</p>`;}
 return `<h4>${h(title)}</h4>${st.guide.trim()?`<p>${h(st.guide)}</p>`:''}`;
}
/* ── 고치기 ── */
function editHtml(){
 const m=st.mat,extra=st.guide.trim()&&m?field('guide','안내',st.guide,{rows:3,max:300}):'';
 if(m?.type==='dilemma')return field('title','이야기 제목',st.title,{max:60,ph:'예) 나만 아는 친구의 숙제'})+field('story','상황 이야기',m.story,{rows:6,max:M.MAX.story,ph:'어느 쪽을 골라도 까닭이 있는 상황을 짧은 이야기로 적어 주세요.'})
  +`<div class="wm-grid">${field('c0','고를 것 ①',m.choices[0],{max:M.MAX.choice,half:1})}${field('c1','고를 것 ②',m.choices[1],{max:M.MAX.choice,half:1})}</div>${extra}`;
 if(m?.type==='news')return field('headline','기사 제목',m.headline,{max:M.MAX.headline,ph:'예) 학교 앞 길, 차 없는 거리로 바뀐다'})
  +`<div class="wm-grid">${field('source','신문 이름과 날짜',m.source,{max:M.MAX.source,half:1,ph:'예) ○○신문 12월 1일'})}${field('url','기사 주소',m.url,{max:M.MAX.url,half:1,type:'url',ph:'https://'})}</div>`
  +field('summary','학생이 읽을 요약',m.summary,{rows:7,max:M.MAX.summary,ph:'우리 반이 읽기 쉬운 말로 짧게 적어 주세요. 5~7문장이 알맞아요.'})+field('title','글쓰기 주제',st.title,{max:60,ph:'비워 두면 기사 제목으로 만들어요'})+extra;
 return field('title','글쓰기 주제',st.title,{max:60,ph:'예) 가장 기억에 남는 여름방학 하루'})+field('guide','안내 (안 적어도 돼요)',st.guide,{rows:7,max:300,ph:'예) 언제, 어디서, 누구와 있었는지 넣어 8줄 이상 써 봅시다.'});
}
function boxHtml(){
 const c=sync(),on=c.active&&c.title.trim(),up=view!=='pick'&&live(c),again={news:'다른 기사',dilemma:'다른 이야기'}[st.type]||'다른 주제',hist=c.history.filter(x=>x?.title);
 const sent=on?(peskWritingsAll||[]).filter(w=>!w.deleted&&String(w.topic||'').trim()===c.title.trim()).length:0;
 return `<div class="wm-now${on?' on':''}">${on?`<span>지금 학생 화면: <b>${h(c.title)}</b> · ${sent}명 냄</span><button type="button" class="btn btn-sm btn-secondary" onclick="hideWritingTopic()">내리기</button>`:'<span>지금은 자유 글쓰기예요. 주제를 올려도 학생은 다른 글을 쓸 수 있어요.</span>'}</div>
 <div class="ev-seg wm-seg" role="group" aria-label="글쓰기 종류">${M.TYPES.map(t=>`<button type="button" data-wm-type="${t.key}" aria-pressed="${st.type===t.key}"${busy?' disabled':''}>${h(t.label)}</button>`).join('')}</div>
 ${view==='pick'?pickHtml():`${note?`<p class="wm-note" role="status">${h(note)}</p>`:''}<div class="wm-body">${view==='edit'?editHtml():`<div class="wm-card">${cardHtml()}</div>`}<div class="wm-acts">${view==='edit'?btn('done','다 고쳤어요'):btn('edit','고치기')}${btn('again',again)}</div></div>
 <div class="wm-send">${up?'<b role="status">✓ 학생 화면에 올라가 있어요</b>':`<button type="button" class="btn btn-primary" id="wm-publish" onclick="saveWritingTopic(true)">${st.type==='news'&&st.mat.summary.trim()?'읽고 확인했어요 · 학생에게 올리기':'학생에게 올리기'}</button><button type="button" class="btn btn-secondary" onclick="saveWritingTopic(false)">임시 저장</button>`}</div>`}
 ${hist.length?`<details class="wm-old"><summary>지난 주제 ${hist.length}개</summary><div>${c.history.map((x,i)=>x?.title?`<button type="button" class="btn btn-sm btn-secondary" data-wm-old="${i}">${h(M.TYPES.find(t=>t.key&&t.key===x.material?.type)?.label||'주제')} · ${h(x.title)}</button>`:'').join('')}</div></details>`:''}`;
}
/* 카드는 renderWriting 이 통째로 다시 그리므로 이벤트는 문서 하나에만 건다 */
const html=()=>`<div id="wm-box">${boxHtml()}</div>`;
function draw(focus){const box=$('wm-box');if(!box)return;box.innerHTML=boxHtml();if(focus)box.querySelector(focus)?.focus();}
function refresh(){const box=$('wm-tally');if(box)box.outerHTML=tallyHtml()||'';}

function choose(x){
 if(st.type==='dilemma')st={type:'dilemma',title:x.title,guide:'',mat:{type:'dilemma',story:x.story,choices:[...x.choices]}};
 else st={type:'',title:x.title,guide:T.guide(x),mat:null};
 view='card';note='';draw('#wm-publish');
}
const grade=()=>root.RecordCheck.gradeFromClassName(settings?.className);
/* AI 를 부르는 동안 다른 것을 골랐으면 결과를 버린다 */
async function ask(name,run){if(busy)return;const me=st;busy=name;draw();let focus='';try{const put=await run();if(st===me&&put){put();focus='#wm-publish';}}catch(e){if(st===me)root.showToast(e.message||'하지 못했어요');}finally{busy='';draw(focus);}}
function putNews(r,msg){return ()=>{
 const m=st.mat,cut=(v,n)=>String(v||'').trim().slice(0,n);m.summary=cut(r.summary,M.MAX.summary);
 if(!m.headline.trim())m.headline=cut(r.headline,M.MAX.headline);if(!m.source.trim())m.source=cut(r.source,M.MAX.source);if(!st.title.trim())st.title=cut(r.question,60);
 view='card';note=msg;
};}
const SHAPE='{"headline":"","source":"","summary":"","question":""}';
function readUrl(){
 const url=M.safeUrl(st.mat.url);if(!url)return root.showToast('기사 주소를 다시 확인해 주세요');
 const cannot=why=>{paste=true;return new Error(why+' 아래에 기사 글을 붙여 넣어 주세요.');},creds=root._getApiCreds();
 if(creds.key&&root.AiRequest.kindOf(creds.provider)!=='gemini'){const e=cannot('지금 고른 AI는 주소를 열지 못해요.');draw('[data-wm=article]');return root.showToast(e.message);}
 st.mat.url=url;
 return ask('url',async()=>{
  const meta={};let r;try{r=await root.callTeachAIJson(M.newsUrlPrompt(url,grade()),{maxTokens:4000,urlContext:true,meta},'{"readable":true,'+SHAPE.slice(1));}catch(e){paste=true;throw e;}
  if(creds.key&&meta.urlState!=='ok')throw cannot(meta.urlState==='paywall'?'돈을 내야 볼 수 있는 기사예요.':'이 주소의 기사를 읽지 못했어요.');
  if(r?.readable===false||!String(r?.summary||'').trim())throw cannot('기사 글을 찾지 못했어요.');
  return putNews(r,'AI가 기사를 읽고 줄인 글이에요. 「기사 열기」로 견주어 보고 올려 주세요.');
 });
}
function summarize(){
 const text=article.trim();if(text.length<80)return root.showToast('기사 글을 조금 더 붙여 넣어 주세요');
 return ask('ai',async()=>{
  const r=await root.callTeachAIJson(M.newsPrompt(text,grade()),{maxTokens:2500},SHAPE),summary=String(r?.summary||'').trim();if(!summary)throw new Error('요약이 비어 있어요. 다시 눌러 주세요.');
  const odd=M.strangeNumbers(summary,text);return putNews(r,'AI가 줄인 글이에요. 기사와 견주어 보고 올려 주세요.'+(odd.length?` 기사에서 찾지 못한 수: ${odd.join(', ')}`:''));
 });
}
function make(){
 return ask('make',async()=>{
  const r=await root.callTeachAIJson(W.prompt(area,grade(),idea),{maxTokens:2500,temperature:0.7},'{"title":"","story":"","choices":["",""]}'),mat=M.normalize({type:'dilemma',story:r?.story,choices:r?.choices}),title=String(r?.title||'').trim().slice(0,60);
  if(!title||M.problem(mat))throw new Error('이야기를 다 만들지 못했어요. 다시 눌러 주세요.');
  return ()=>{st.title=title;st.guide='';st.mat=mat;view='card';note='AI가 만든 이야기예요. 우리 반에 알맞은지 읽어 보고 올려 주세요.';};
 });
}
const GO={url:readUrl,ai:summarize,make,
 self:()=>{const url=st.mat?.url;st=blank(st.type);if(url)st.mat.url=url;view='edit';note='';draw(st.type==='news'?'[data-wm=headline]':'[data-wm=title]');},
 dice:()=>{const used=[...root._usedTopicTitles(),st.title],x=st.type==='dilemma'?W.pick('',used):T.pick({},used);if(!x)return;if(x.area)area=x.area;else kind=x.kind;choose(x);},
 edit:()=>{view='edit';draw(st.type==='news'?'[data-wm=summary]':'[data-wm=title]');},
 done:()=>{view='card';draw('#wm-publish');},
 again:()=>{const t=st.type;st=blank(t);view='pick';note='';article='';paste=false;draw(`[data-wm-type="${t}"]`);}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('#wm-box button');if(!b||!st)return;const d=b.dataset;
 if('wmType' in d){if(st.type===d.wmType)return;kept[st.type]={st,view,note};const k=kept[d.wmType];({st,view,note}=k||{st:blank(d.wmType),view:'pick',note:''});return draw(`[data-wm-type="${d.wmType}"]`);}
 if(d.wmArea){area=d.wmArea;return draw(`[data-wm-area="${area}"]`);}
 if(d.wmKind){kind=d.wmKind;return draw(`[data-wm-kind="${kind}"]`);}
 if(d.wmPick){const x=(st.type==='dilemma'?W.DILEMMAS:T.TOPICS).find(x=>x.id===d.wmPick);return x&&choose(x);}
 if(d.wmOld){const x=root.writingTopicCfg().history[Number(d.wmOld)];if(x){open(x);draw('#wm-publish');}return;}
 GO[d.wmGo]?.();
});
document.addEventListener('input',e=>{
 const k=e.target.dataset?.wm,v=e.target.value;if(!k||!st||!e.target.closest('#wm-box'))return;
 if(k==='article')article=v;else if(k==='idea')idea=v;else if(k==='title'||k==='guide')st[k]=v;else if(k==='c0'||k==='c1')st.mat.choices[Number(k[1])]=v;else st.mat[k]=v;
});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;const k=e.target.dataset?.wm;if(view==='pick'&&(k==='url'||k==='idea')){e.preventDefault();GO[k==='url'?'url':'make']();}});
document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-wm-paste]'))paste=e.target.open;},true);
document.addEventListener('change',e=>{if(e.target.matches?.('[data-wm-see]')){see=e.target.value;refresh();}});

/* ── 우리 반 선택 ── 지금 주제와 지난 딜레마 */
function tallyHtml(){
 const c=root.writingTopicCfg(),all=[c,...c.history].filter(x=>x.title&&M.forStudent(x.material)?.type==='dilemma').filter((x,i,l)=>l.findIndex(y=>y.title===x.title)===i);if(!all.length)return '';
 const now=all.find(x=>x.title===see)||all[0],m=M.forStudent(now.material),labels=[...m.choices,M.OTHER],kids=students,r=M.tally(peskWritingsAll,now.title,m.choices,kids),name=n=>h(kids.find(s=>Number(s.num)===n)?.name||n+'번'),
  mine=(peskWritingsAll||[]).filter(w=>w&&!w.deleted&&String(w.topic||'').trim()===now.title),way=n=>{const w=mine.filter(w=>Number(w.studentNum)===n).sort((a,b)=>String(b.submittedAt||'').localeCompare(String(a.submittedAt||'')))[0];return M.parse(w?.content)?.answers.way||'';},
  sum=r.counts.reduce((a,l)=>a+l.length,0),talked=r.moved.length>0||mine.some(w=>M.parse(w.content)?.answers.move),third=r.counts[2].length+r.after[2].length>0,
  bars=g=>labels.map((t,i)=>i===2&&!third?'':`<div class="wm-bar c${i}"><span>${h(t)}</span><i style="width:${sum?Math.round(g[i].length/sum*100):0}%"></i><b>${g[i].length}명</b></div>`).join('');
 return `<section id="wm-tally" class="card wm-tally"><div class="wm-tally-head"><h3>우리 반 선택</h3>${all.length>1?`<select class="form-select" data-wm-see aria-label="지난 딜레마 고르기">${all.map(x=>`<option${x.title===now.title?' selected':''}>${h(x.title)}</option>`).join('')}</select>`:`<span>${h(now.title)}</span>`}</div>
 ${sum?`${talked?'<h4>처음 고른 것</h4>':''}${bars(r.counts)}${talked?`<h4>이야기한 뒤</h4>${bars(r.after)}`:''}`:'<p class="wm-help">아직 낸 글이 없어요. 학생이 글을 내면 몇 대 몇인지 여기에 보여요.</p>'}
 ${sum||r.missing.length?`<details><summary>이름 보기</summary><dl>${m.choices.map((t,i)=>`<dt>${h(t)}</dt><dd>${r.counts[i].map(name).join(', ')||'없음'}</dd>`).join('')}${r.counts[2].length?`<dt>${h(M.OTHER)}</dt>${r.counts[2].map(n=>`<dd>${name(n)}: ${h(way(n)||'적지 않음')}</dd>`).join('')}`:''}${r.moved.length?`<dt>생각이 바뀐 학생</dt><dd>${r.moved.map(x=>`${name(x.num)} (${h(labels[x.from])} → ${h(labels[x.to])})`).join(', ')}</dd>`:''}${r.other.length?`<dt>글에서 고른 것을 찾지 못한 학생</dt><dd>${r.other.map(name).join(', ')}</dd>`:''}<dt>아직 안 낸 학생</dt><dd>${r.missing.map(name).join(', ')||'없음'}</dd></dl></details>`:''}</section>`;
}
root.TeskWritingTopic={html,value,problem,keep,draw,refresh,tallyHtml};
})(window);
