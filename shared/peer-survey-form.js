/* 학생 앱의 친구 관계 조사: 세 화면(함께하고 싶은 친구 → 마음거리와 불편한 일 → 내 마음). 저장은 pesk.html 이 한다.
   고를 수 있는 수를 넉넉히 둔다(적게 고르게 하면 결과가 흔들린다는 연구가 있다). 불편한 일은 가운데서 묻고 좋았던 일로 끝낸다. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./peer-survey.js'));
  else root.PeerSurveyForm=factory(root.PeerSurvey);
})(typeof window!=='undefined'?window:globalThis,function(S){
  'use strict';
  const h=S.escape,L=S.LIMITS;
  const CATS=[
    {key:'play',emoji:'🎮',label:'함께 놀고 싶은 친구',color:'#15803d',bg:'#f0fdf4',max:L.play,q:'쉬는 시간이나 점심시간에 편하게 어울리는 친구는 누구인가요?'},
    {key:'study',emoji:'📚',label:'함께 공부하고 싶은 친구',color:'#1d4ed8',bg:'#eef4ff',max:L.study,q:'모둠 활동을 할 때 서로 도우며 잘할 수 있는 친구는 누구인가요?'},
    {key:'support',emoji:'💛',label:'고민을 말할 수 있는 친구',color:'#b45309',bg:'#fffbeb',max:L.support,q:'속상할 때 믿고 이야기할 수 있는 친구는 누구인가요?'},
    {key:'leader',emoji:'⭐',label:'잘 이끌어 주는 친구',color:'#6d28d9',bg:'#f5f3ff',max:L.leader,q:'친구들의 의견을 잘 듣고 함께 이끌어 가는 친구는 누구인가요?'},
    {key:'aspire',emoji:'🤝',label:'더 친해지고 싶은 친구',color:'#0369a1',bg:'#e0f2fe',max:L.aspire,q:'아직 많이 친하지는 않지만 더 친해지고 싶은 친구가 있나요?'},
    {key:'discomfort',emoji:'🌧️',label:'불편한 일이 있었던 친구',color:'#b91c1c',bg:'#fef2f2',max:L.discomfort,q:'요즘 함께 지내면서 불편한 일이 있었던 친구가 있나요? 없으면 그냥 넘어가요.'}
  ];
  const STEPS=['함께하고 싶은 친구','마음거리와 불편한 일','내 마음과 하고 싶은 말'];
  const NA=['friendHelp','boundaries','repair'];   // 겪지 않았을 수도 있는 일에만 「그런 일이 없었어요」
  const DIST=['아주 멀어요','조금 멀어요','보통이에요','조금 가까워요','아주 가까워요'];
  const blank=()=>({step:0,picks:S.emptyPicks(),why:{},trouble:{},distance:{},reflection:{}});
  const from=r=>({step:0,picks:Object.fromEntries(S.keys.map(k=>[k,(r?.[k]||[]).map(Number)])),...S.details(r),distance:{...(r?.distance||{})},reflection:S.reflection(r?.reflection)});
  const btn=(attr,on,text,label)=>`<button type="button" class="ps-b" ${attr} aria-pressed="${!!on}"${label?` aria-label="${h(label)}"`:''}>${h(text)}</button>`;

  function catHtml(c,k){
    const cat=CATS.find(x=>x.key===k),picks=c.draft.picks[k]||[];
    return `<section class="survey-cat-section" data-ps-sec="${k}" style="--c:${cat.color};--b:${cat.bg}"><h4>${cat.emoji} ${cat.label}<span>${picks.length?picks.length+'명':''}</span></h4><p>${cat.q} <small>${cat.max}명까지</small></p>
      <div class="ps-chips">${c.friends.map(s=>btn(`data-ps-pick="${k}:${Number(s.num)}"`,picks.includes(Number(s.num)),s.name)).join('')}</div>
      ${k==='discomfort'?picks.map(n=>troubleHtml(c,n)).join(''):picks.length?`<label class="ps-why">왜 골랐나요? <small>안 써도 돼요</small><input data-ps-why="${k}" maxlength="80" value="${h(c.draft.why[k]||'')}" placeholder="예: 내 말을 끝까지 들어 줘요"></label>`:''}</section>`;
  }
  function troubleHtml(c,n){
    const t=c.draft.trouble[n]||{},name=c.friends.find(s=>Number(s.num)===Number(n))?.name||'';
    return `<div class="ps-trouble"><b>${h(name)}</b><p>어떤 일이 있었나요? <small>여러 개 골라도 돼요</small></p><div class="ps-chips">${S.TROUBLE.map((v,i)=>btn(`data-ps-what="${n}:${i}"`,(t.what||[]).includes(v),v)).join('')}</div>
      <p>얼마나 자주 있었나요?</p><div class="ps-chips">${S.OFTEN.map((v,i)=>btn(`data-ps-often="${n}:${i}"`,t.often===v,v)).join('')}</div>
      <p>어떻게 도와주면 좋을까요?</p><div class="ps-chips">${S.HELP.map((v,i)=>btn(`data-ps-help="${n}:${i}"`,t.help===v,v)).join('')}</div>
      <label class="ps-why">더 하고 싶은 말 <small>안 써도 돼요</small><input data-ps-note="${n}" maxlength="120" value="${h(t.note||'')}"></label></div>`;
  }
  function distHtml(c){
    const d=c.draft.distance,done=c.friends.filter(s=>d[s.num]).length;
    return `<section class="survey-cat-section" data-ps-sec="dist" style="--c:#4338ca;--b:#eef2ff"><h4>💞 마음거리<span>${done}/${c.friends.length}</span></h4><p>이 친구와 나의 마음은 얼마나 가까운가요? 잘 모르는 친구는 비워 둬요.</p><div class="ps-ends"><span>1 아주 멀어요</span><span>5 아주 가까워요</span></div>
      ${c.friends.map(s=>`<div class="ps-dist"><b>${h(s.name)}</b>${DIST.map((l,i)=>btn(`data-ps-dist="${Number(s.num)}:${i+1}"`,Number(d[s.num])===i+1,String(i+1),s.name+' '+l)).join('')}</div>`).join('')}</section>`;
  }
  function selfHtml(c){
    const r=S.reflection(c.draft.reflection);
    return `<section class="survey-cat-section" data-ps-sec="self" style="--c:#0f766e;--b:#f0fdfa"><h4>🙂 우리 반에서 내 마음</h4><p>요즘 2주를 떠올려 보세요. 답하기 어려우면 넘어가도 돼요.</p>
      ${S.scales.filter(q=>!q.legacy).map(q=>`<div class="ps-q" role="group" aria-label="${h(q.label)}"><p>${h(q.label)}</p><div class="ps-chips">${S.SHORT.map((v,i)=>btn(`data-ps-scale="${q.key}:${i+1}"`,r[q.key]===i+1,v)).join('')}${NA.includes(q.key)?btn(`data-ps-scale="${q.key}:na"`,r.notApplicable.includes(q.key),'그런 일이 없었어요'):''}</div></div>`).join('')}
      ${r.leftOut>=2||r.solitude?`<div class="ps-q" role="group" aria-label="혼자 있었던 까닭"><p>혼자 있었을 때는 어땠나요?</p><div class="ps-chips">${S.solitude.map((v,i)=>btn(`data-ps-alone="${i}"`,r.solitude===v,v)).join('')}</div></div>`:''}
      <div class="ps-q" role="group" aria-label="바라는 도움"><p>선생님이 어떻게 도와주면 좋을까요?</p><div class="ps-chips">${S.requests.map((v,i)=>btn(`data-ps-request="${i}"`,r.request===v,v)).join('')}</div></div></section>`;
  }
  function textHtml(c){
    const r=S.reflection(c.draft.reflection);
    return `<section class="survey-cat-section" data-ps-sec="text" style="--c:#0f766e;--b:#f0fdfa"><h4>✏️ 하고 싶은 말</h4><p>쓰고 싶은 것만 써요.</p>${['hardMoment','nextStep','goodMoment'].map(k=>S.texts.find(q=>q.key===k)).map(q=>`<label class="ps-why">${h(q.label)}<textarea data-ps-text="${q.key}" maxlength="500" rows="3">${h(r[q.key])}</textarea></label>`).join('')}</section>`;
  }
  const SEC={dist:distHtml,self:selfHtml,text:textHtml};
  const sec=(c,k)=>SEC[k]?SEC[k](c):catHtml(c,k);
  /* c = {friends, draft, roundLabel, editing} */
  function html(c){
    const n=c.draft.step,parts=n===0?['play','study','support','leader','aspire']:n===1?['dist','discomfort']:['self','text'];
    return `<div class="ps" onclick="surveyEvent(event)" oninput="surveyEvent(event)"><h3>${h(c.roundLabel)} 친구 관계 조사</h3>
      <ol class="ps-steps">${STEPS.map((t,i)=>`<li ${i===n?'aria-current="step"':''} class="${i<n?'done':''}"><b>${i+1}</b>${t}</li>`).join('')}</ol>
      <p class="ps-lead">${n===0?'정답은 없어요. 떠오르는 친구가 없으면 고르지 않아도 돼요. <b>내 답은 선생님만 봐요.</b> 친구와 서로 묻거나 보여 주지 않고 혼자 답해요.':n===1?'누가 나쁘다고 적는 곳이 아니에요. 선생님이 도울 수 있게 알려 주는 곳이에요. 지금 바로 도움이 필요하면 <b>선생님께 바로 말해 주세요.</b>':'마지막이에요. 내 마음을 들려주세요.'}</p>
      ${parts.map(k=>sec(c,k)).join('')}
      <div class="ps-foot">${n?'<button type="button" class="pesk-btn secondary" data-ps-go="-1">이전</button>':''}${n<2?'<button type="button" class="pesk-btn primary" data-ps-go="1">다음</button>':`<button type="button" class="pesk-btn primary" data-ps-submit>${c.editing?'고친 답 내기':'선생님께 내기'}</button>`}</div></div>`;
  }
  /* 누르거나 적은 것을 draft 에 담는다. 다시 그릴 묶음 이름을 돌려주고, 화면을 옮기면 'step', 내기면 'submit' */
  function apply(draft,d,value){
    const at=k=>{const [a,b]=String(d[k]).split(':');return [a,b];},one=(o,k,v)=>{if(o[k]===v)delete o[k];else o[k]=v;};
    const t=n=>draft.trouble[n]||(draft.trouble[n]={what:[],often:'',help:'',note:''});
    if('psWhy' in d){draft.why[d.psWhy]=value;return '';}
    if('psNote' in d){t(d.psNote).note=value;return '';}
    if('psText' in d){draft.reflection[d.psText]=value;return '';}
    if(value!==undefined)return '';
    if('psPick' in d){const [k,x]=at('psPick'),n=Number(x),l=draft.picks[k],i=l.indexOf(n);if(i>=0){l.splice(i,1);if(k==='discomfort')delete draft.trouble[n];}else if(l.length<CATS.find(c=>c.key===k).max)l.push(n);else return 'full';return k;}
    if('psWhat' in d){const [n,i]=at('psWhat'),v=S.TROUBLE[i],l=t(n).what,j=l.indexOf(v);j>=0?l.splice(j,1):l.push(v);return 'discomfort';}
    if('psOften' in d){const [n,i]=at('psOften'),o=t(n);o.often=o.often===S.OFTEN[i]?'':S.OFTEN[i];return 'discomfort';}
    if('psHelp' in d){const [n,i]=at('psHelp'),o=t(n);o.help=o.help===S.HELP[i]?'':S.HELP[i];return 'discomfort';}
    if('psDist' in d){const [n,v]=at('psDist');one(draft.distance,n,Number(v));return 'dist';}
    const r=draft.reflection;
    if('psScale' in d){const [k,v]=at('psScale'),na=new Set(r.notApplicable||[]);if(v==='na'){na.has(k)?na.delete(k):na.add(k);r[k]=null;}else{na.delete(k);r[k]=r[k]===Number(v)?null:Number(v);}r.notApplicable=[...na];if(k==='leftOut'&&!(r.leftOut>=2))r.solitude='';return 'self';}
    if('psAlone' in d){const v=S.solitude[d.psAlone];r.solitude=r.solitude===v?'':v;return 'self';}
    if('psRequest' in d){const v=S.requests[d.psRequest];r.request=r.request===v?'':v;return 'self';}
    if('psGo' in d){draft.step=Math.max(0,Math.min(2,draft.step+Number(d.psGo)));return 'step';}
    if('psSubmit' in d)return 'submit';
    return '';
  }
  /* 낼 답: 명단에 있는 친구만, 정한 수까지 */
  function record(draft,nums){
    const ok=new Set(nums.map(Number)),picks=Object.fromEntries(CATS.map(c=>[c.key,[...new Set((draft.picks[c.key]||[]).map(Number))].filter(n=>ok.has(n)).slice(0,c.max)]));
    const distance={};Object.entries(draft.distance).forEach(([k,v])=>{const n=Number(k),x=Number(v);if(ok.has(n)&&Number.isInteger(x)&&x>=1&&x<=5)distance[n]=x;});
    return {...picks,...S.details({...picks,why:draft.why,trouble:draft.trouble}),distance,reflection:S.reflection(draft.reflection)};
  }
  return {CATS,STEPS,blank,from,html,sec,apply,record};
});
