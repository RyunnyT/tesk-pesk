/* Shared survey schema and observation prompts. No clinical scoring. */
(function(root){
  'use strict';
  const keys=['study','play','support','leader','aspire','discomfort'];
  const scales=[
    {key:'belonging',label:'나는 우리 반의 한 사람으로 받아들여진다고 느껴요.'},
    {key:'voice',label:'친구들과 의견이 달라도 내 생각을 편하게 말할 수 있어요.'},
    {key:'help',label:'어려운 일이 생기면 도움을 요청할 친구나 어른이 있어요.',legacy:true},
    {key:'friendHelp',label:'어려운 일이 생기면 도움을 요청할 친구가 있어요.'},
    {key:'adultHelp',label:'학교에서 어려운 일이 생기면 편하게 찾아갈 어른이 있어요.'},
    {key:'boundaries',label:'내가 싫다고 말하면 친구가 내 뜻을 존중해 줘요.'},
    {key:'repair',label:'친구와 다툰 뒤 서로 이야기하며 풀 수 있어요.'},
    {key:'leftOut',label:'함께하고 싶은데 끼지 못하거나 혼자 남는 일이 있어요.'}
  ];
  const frequency=['전혀 없었어요','가끔 있었어요','자주 있었어요','거의 늘 그랬어요'];
  const solitude=['혼자 있고 싶어서 혼자 있었어요','함께하고 싶었지만 참여하기 어려웠어요','두 가지 경우가 모두 있었어요','혼자 있었던 일이 없어요'];
  const SHORT=['전혀','가끔','자주','거의 늘'];
  const contexts=['쉬는 시간','모둠 활동','점심시간','체육·놀이','온라인 대화','기타'];
  const requests=['지금은 괜찮아요','선생님과 따로 이야기하고 싶어요','친구와 대화할 때 도와주세요','새 친구와 활동할 기회가 필요해요'];
  const texts=[
    {key:'goodMoment',label:'친구와 함께해서 좋았던 일이나 고마웠던 일은 무엇인가요?'},
    {key:'hardMoment',label:'친구들과 지내면서 어려웠던 일이 있었나요? 어떻게 되면 좋겠나요?'},
    {key:'nextStep',label:'앞으로 친구들과 어떻게 지내고 싶나요?'}
  ];
  /* 고를 수 있는 수. 2026-12-30 까지는 3·3·2·2·2·2 였다 (기록마다 nominationLimits 에 적혀 있다) */
  const LIMITS={study:5,play:5,support:5,leader:5,aspire:5,discomfort:3};
  const TROUBLE=['놀리거나 나쁜 말을 했어요','놀이나 모둠에서 빼놓았어요','때리거나 밀었어요','내 물건을 함부로 썼어요','놀이 규칙이나 약속 때문에 다퉜어요','온라인에서 기분 나쁜 일이 있었어요','그냥 서먹해요'];
  const OFTEN=['한 번','가끔','자주','거의 날마다'];
  const HELP=['지금은 괜찮아요','선생님이 지켜봐 주세요','선생님과 따로 이야기하고 싶어요','친구와 이야기할 때 도와주세요','당분간 떨어져 있고 싶어요'];
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function emptyPicks(){return Object.fromEntries(keys.map(k=>[k,[]]));}
  function reflection(raw={}){
    raw=raw&&typeof raw==='object'?raw:{};
    const out={};
    scales.forEach(q=>{out[q.key]=Number.isInteger(raw[q.key])&&raw[q.key]>=1&&raw[q.key]<=4?raw[q.key]:null;});
    out.notApplicable=scales.filter(q=>Array.isArray(raw.notApplicable)&&raw.notApplicable.includes(q.key)).map(q=>q.key);
    out.notApplicable.forEach(key=>{out[key]=null;});
    out.solitude=solitude.includes(raw.solitude)?raw.solitude:'';
    out.contexts=contexts.filter(c=>Array.isArray(raw.contexts)&&raw.contexts.includes(c));
    out.request=requests.includes(raw.request)?raw.request:'';
    texts.forEach(q=>{out[q.key]=typeof raw[q.key]==='string'?raw[q.key].trim().slice(0,500):'';});
    return out;
  }
  /* 「왜?」 한 줄과 불편한 일. 예전 답에는 없다. 고른 친구 것만 남긴다 */
  function details(raw){
    const why={},trouble={},str=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
    keys.forEach(k=>{const v=str(raw?.why?.[k],80);if(v&&k!=='discomfort'&&(raw[k]||[]).length)why[k]=v;});
    (Array.isArray(raw?.discomfort)?raw.discomfort:[]).map(Number).forEach(n=>{const t=raw?.trouble?.[n];if(!t||typeof t!=='object')return;
      const o={what:TROUBLE.filter(x=>Array.isArray(t.what)&&t.what.includes(x)),often:OFTEN.includes(t.often)?t.often:'',help:HELP.includes(t.help)?t.help:'',note:str(t.note,120)};
      if(o.what.length||o.often||o.help||o.note)trouble[n]=o;});
    return {why,trouble};
  }
  const troubleText=t=>[t.what.join(', '),t.often,t.note&&'“'+t.note+'”',t.help&&t.help!==HELP[0]&&'바라는 도움: '+t.help].filter(Boolean).join(' · ');
  /* 먼저 살펴야 하는 일인가: 몸을 다치게 하거나 빼놓는 일이 되풀이되거나, 거의 날마다 있는 일 */
  const urgent=t=>t.often===OFTEN[3]||(t.often===OFTEN[2]&&[TROUBLE[0],TROUBLE[1],TROUBLE[2],TROUBLE[5]].some(x=>t.what.includes(x)))||(t.what.includes(TROUBLE[2])&&t.often!==OFTEN[0]&&!!t.often);
  function hasReflection(raw){const r=reflection(raw);return scales.some(q=>r[q.key]!=null)||r.notApplicable.length>0||!!r.solitude||r.contexts.length>0||!!r.request||texts.some(q=>r[q.key]);}
  function current(doc={},num,uid){
    const roundId=doc.activeRoundId||'round-1', roundLabel=doc.rounds?.[roundId]?.label||(roundId==='round-1'?'1회차':'현재 회차');
    const data=doc.value||{};
    const own=r=>r&&Number(r.studentNum??num)===Number(num)&&(!r.accountUid||(!!uid&&r.accountUid===uid));
    const explicit=data[roundId+':'+num];
    const legacy=data[String(num)];
    let response=own(explicit)&&(!explicit.roundId||explicit.roundId===roundId)?explicit:null;
    // Unversioned records belong to the original round only, never the newly opened one.
    if(!response&&own(legacy)&&(legacy.roundId===roundId||(!legacy.roundId&&roundId==='round-1')))response=legacy;
    return {roundId,roundLabel,response};
  }
  function evidence(raw){
    if(!hasReflection(raw))return '심층 문항 응답 없음 (기존 설문 또는 선택하지 않음)';
    const r=reflection(raw);
    return [...scales.filter(q=>!q.legacy||r[q.key]!=null).map(q=>`${q.label} ${r.notApplicable.includes(q.key)?'그런 상황이 없었어요':r[q.key]==null?'미응답':frequency[r[q.key]-1]}`),...(r.solitude?[`혼자 있었던 이유: ${r.solitude}`]:[]),...(r.contexts.length?[`도움이 필요한 상황: ${r.contexts.join(', ')}`]:[]), ...texts.map(q=>`${q.label} ${r[q.key]||'미응답'}`),`원하는 도움: ${r.request||'미응답'}`].join('\n');
  }
  function interpret(raw,stat){
    const r=reflection(raw),lines=[];
    if(!hasReflection(raw))return ['심층 문항 자료가 없어 학생이 느끼는 소속감이나 관계 만족도를 판단할 수 없습니다.'];
    if(r.request&&r.request!==requests[0])lines.push('학생의 도움 요청: '+r.request+'. 먼저 개별적으로 원하는 방식과 시기를 확인하세요.');
    if(r.belonging!=null&&r.belonging<=2)lines.push('받아들여진다고 느끼는 경험이 적다고 답했습니다. 편안했던 시간과 함께하고 싶었던 활동을 따로 물어보세요.');
    if(r.leftOut>=3)lines.push('함께하지 못한 경험이 잦다고 답했습니다. 혼자 있고 싶었던 때와 참여하고 싶었지만 어려웠던 때를 구분해 들어보세요.');
    if(r.help!=null&&r.help<=2)lines.push('도움을 요청할 대상이 충분한지 확인하고, 학생이 편하게 찾을 수 있는 어른을 함께 정하세요.');
    if(r.friendHelp!=null&&r.friendHelp<=2)lines.push('도움을 요청할 친구가 충분한지 확인하세요. “어떤 도움을 누구에게 부탁하면 편할까?”');
    if(r.adultHelp!=null&&r.adultHelp<=2)lines.push('학교에서 편하게 찾아갈 어른과 도움을 요청하는 방법을 학생과 함께 정하세요.');
    if(r.boundaries!=null&&r.boundaries<=2)lines.push('거절 의사가 존중되지 않았던 구체적인 상황을 개별적으로 듣고 반복 여부와 안전을 확인하세요.');
    if(r.solitude===solitude[0])lines.push('혼자 있는 시간을 원했다고 답했습니다. 혼자 있다는 이유만으로 관계 지원이 필요하다고 단정하지 마세요.');
    if(r.solitude===solitude[1]||r.solitude===solitude[2])lines.push('함께하고 싶지만 참여하기 어려웠던 경험을 답했습니다. 원하는 활동과 참여 방식을 먼저 물어보세요.');
    if(r.voice!=null&&r.voice<=2)lines.push('의견을 말하기 어려운 상황을 확인하고, 짝 대화나 순서대로 말하기처럼 부담이 작은 참여 방법을 마련하세요.');
    if(r.repair!=null&&r.repair<=2)lines.push('갈등 뒤 풀어가는 과정에 도움이 필요한지 확인하세요. 바로 화해를 요구하기보다 각자의 이야기를 먼저 들으세요.');
    if(stat?.posIn>0&&(r.belonging<=2&&r.belonging!=null||r.leftOut>=3))lines.push('또래의 긍정 지명과 학생의 체감이 다릅니다. 지명 수가 있다는 이유로 어려움을 지나치지 마세요.');
    if(stat?.submitted&&stat.posIn===0&&r.belonging>=3)lines.push('긍정 지명은 없지만 소속감은 있다고 답했습니다. 다른 반 관계와 응답 범위를 확인하고 고립으로 단정하지 마세요.');
    if(!lines.length)lines.push('현재 답변에서 구체적인 지원 필요성을 단정하기 어렵습니다. 편안했던 관계 경험과 유지하고 싶은 활동을 확인하세요.');
    lines.push('다음 면담: “그때 어떤 일이 있었니?”, “어떻게 달라지면 좋겠니?” → 작은 활동 한 가지를 함께 정하고 2주 뒤 같은 상황을 확인하세요.');
    return lines;
  }
  const api={keys,scales,frequency,SHORT,solitude,contexts,requests,texts,LIMITS,TROUBLE,OFTEN,HELP,emptyPicks,reflection,hasReflection,details,troubleText,urgent,current,evidence,interpret,escape};
  root.PeerSurvey=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
