/* 과정평가 계산: 평가 항목·체크 기록·통지표 문장. 화면과 저장을 모르는 순수 함수이고 AI를 쓰지 않습니다.
   항목 item  {id, year, sem, subj, unit, standard, element, method, when, levels:[{k,label,text}], phrases:[{id,btn,text}], seq, u, del}
     · levels 는 잘하는 단계부터 적는다(0번이 가장 높음). text 는 그 단계만 눌렀을 때 쓸 통지표 문장이다.
   회차 round {id, itemId, date, u, del, marks:{번호:{l, p:[문장 id], nm, u}}}   l:'x' = 결석, l:'' = 아직 안 함
   u 는 고친 시각(ISO). 두 기기의 기록은 낱개마다 u 가 늦은 쪽을 남긴다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./record-check.js'));
 else root.EvalCore=factory(root.RecordCheck);
})(typeof window!=='undefined'?window:globalThis,function(RecordCheck){
'use strict';
const ABSENT='x';
const DEFAULT_LEVELS=[{k:'h',label:'잘함'},{k:'m',label:'보통'},{k:'l',label:'노력 필요'}];
const MAX_LEVELS=5;
const str=(v,n)=>String(v??'').replace(/[ \t\u00a0\u3000]+/g,' ').trim().slice(0,n||400);
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ── 한글 ── */
const SB=0xAC00,isH=c=>c>='가'&&c<='힣';
const jong=c=>isH(c)?(c.charCodeAt(0)-SB)%28:-1;
const withJong=(c,j)=>String.fromCharCode(c.charCodeAt(0)-jong(c)+j);
const J={ㄴ:4,ㄹ:8,ㄻ:10,ㅁ:16,ㅂ:17,ㅆ:20};
/* 받침에 맞는 조사. 숫자·영문처럼 받침을 모르면 '을(를)' 꼴을 그대로 쓴다 */
function josa(word,a,b){const c=String(word||'').trim().slice(-1);return isH(c)?word+(jong(c)>0?a:b):word+a+'('+b+')';}
// 'ㄹ' 받침 동사는 '만든다→만듦'처럼 ㄹ이 살아난다
const L_STEM=/(만드|흔드|이끄|베푸|거드|힘드|떠드|푸|노|여|드)$/;
const D_IRREG={듣:'들',걷:'걸',묻:'물',싣:'실',닫:'닫',깨닫:'깨달'};
const B_REG=/[좁입잡뽑씹접업꼽집]$/;
const plain=c=>jong(c)===0;
/* 어간 끝 글자에 명사형 ㅁ/음을 붙인다 */
function nominal(stem){
 const c=stem.slice(-1),j=jong(c),head=stem.slice(0,-1);
 if(j<0)return stem+'함';
 if(j===0)return head+withJong(c,J.ㅁ);
 if(j===J.ㄹ)return head+withJong(c,J.ㄻ);
 return stem+'음';
}
/* 문장 끝을 통지표 문체(명사형)로 바꾼다: "계산할 수 있다." → "계산함", "정확하게 설명한다" → "정확하게 설명함" */
function toNoun(sentence,opts){
 let t=String(sentence??'').replace(/\s+/g,' ').trim().replace(/[.。]+$/,'').trim();
 if(!t)return '';
 const last=t.slice(-1);
 if(isH(last)&&(jong(last)===J.ㅁ||jong(last)===J.ㄻ))return t;                    // 이미 '~함', '~음', '만듦'
 let m;
 // ~ㄹ 수 있다 → 한 일로 적는다
 if((m=t.match(/^(.*[가-힣]) 수 있(?:다|습니다|음)$/))&&jong(m[1].slice(-1))===J.ㄹ&&!(opts&&opts.keepCan)){
  const s=m[1],c=s.slice(-1),head=s.slice(0,-1);
  if(c==='을'){const h=head.slice(-1);return jong(h)>0?nominalConsonant(head):s+' 수 있음';}
  const open=withJong(c,0);
  if(/(^|\s)알$/.test(s))return head+withJong(c,J.ㄻ);
  if(L_STEM.test(head+open)&&!/(쓰|크)$/.test(head+open))return head+withJong(c,J.ㄻ);
  if(c==='울'&&/(도울|쉬울)$/.test(s))return head+'움';
  return head+withJong(c,J.ㅁ);
 }
 if(/하기$/.test(t))return t.slice(0,-1).replace(/하$/,'함');
 if((m=t.match(/^(.*)습니다$/)))return nominalConsonant(m[1]);
 if((m=t.match(/^(.*[가-힣])니다$/))&&jong(m[1].slice(-1))===J.ㅂ){const c=m[1].slice(-1),open=m[1].slice(0,-1)+withJong(c,0);return L_STEM.test(open)?open.slice(0,-1)+withJong(c,J.ㄻ):open.slice(0,-1)+withJong(c,J.ㅁ);}
 if(!/다$/.test(t))return t;                                                       // 명사로 끝난 말은 그대로
 const body=t.slice(0,-1),c=body.slice(-1),j=jong(c);
 if(j<0)return t;
 if(c==='는'&&body.length>1&&jong(body.slice(-2,-1))>0)return nominalConsonant(body.slice(0,-1),true);
 if(j===J.ㄴ){const open=body.slice(0,-1)+withJong(c,0);
  return L_STEM.test(open)||/(^|\s)(아|부)$/.test(open)?open.slice(0,-1)+withJong(c,J.ㄻ):open.slice(0,-1)+withJong(c,J.ㅁ);}
 if(plain(c)||j===J.ㄹ)return nominal(body);
 return nominalConsonant(body);
}
function nominalConsonant(stem,verb){
 const c=stem.slice(-1),j=jong(c),head=stem.slice(0,-1);
 if(verb){
  if(/깨닫$/.test(stem))return stem.slice(0,-2)+'깨달음';
  if(D_IRREG[c]&&!(c==='묻'&&/파묻$/.test(stem)))return head+D_IRREG[c]+'음';
  if(/(돕|눕|굽|줍)$/.test(stem))return head+withJong(c,0)+'움';
  if(/(짓|잇|긋|붓)$/.test(stem))return head+withJong(c,0)+'음';
 }
 if(j===J.ㅂ&&!B_REG.test(c)&&!/(돕|눕|굽|줍)$/.test(stem))return head+withJong(c,0)+'움';
 return stem+'음';
}
/* 화면·저장용으로 다듬은 통지표 문장: 명사형 + 마침표. 여러 문장이면 문장마다 */
function toSentence(text){
 return String(text??'').split(/(?<=[.!?。])\s+|\n+/).map(s=>toNoun(s)).filter(Boolean).map(s=>s+'.').join(' ');
}
/* 평가 요소에서 단계별 기본 문장. 선생님이 고쳐 쓰는 초안이다 */
function defaultText(element,pos,count){
 const e=str(element,200).replace(/[.。]+$/,'');
 if(!e)return '';
 const rank=count<=1?0:pos/(count-1);                                               // 0 = 가장 높음, 1 = 가장 낮음
 let n=e;
 const can=e.match(/(다|있음)$/)?toNoun(e):'';
 if(can&&can!==e){return rank===0?can+'.':rank<1?'대체로 '+can+'.':'도움을 받아 '+can+'.';}
 if(/하기$/.test(e))n=e.slice(0,-2);
 const obj=josa(n,'을','를');
 if(/기$/.test(e))return rank===0?obj+' 스스로 정확하게 함.':rank<1?obj+' 대체로 바르게 함.':'도움을 받아 '+obj+' 익혀 가고 있음.';
 return rank===0?n+'에서 우수한 모습을 보임.':rank<1?n+'에서 기본을 갖춘 모습을 보임.':'도움을 받으며 '+obj+' 익혀 가고 있음.';
}

/* ── 항목 ── */
function semOf(date){const d=date instanceof Date?date:new Date(String(date||'')+'T00:00:00');const m=(isNaN(d)?new Date():d).getMonth()+1;return m>=3&&m<=8?1:2;}
/* '4월 2주', '9~10월', '1학기' 같은 시기에서 학기를 읽는다. 못 읽으면 0 */
function semFromWhen(when){
 const s=String(when||''),t=s.match(/([12])\s*학기/);if(t)return Number(t[1]);
 const m=s.match(/(\d{1,2})\s*(?:~|-|∼|–)?\s*\d{0,2}\s*월/)||s.match(/^\s*(\d{1,2})\s*[./]/);if(!m)return 0;
 const n=Number(m[1]);return n>=1&&n<=12?(n>=3&&n<=8?1:2):0;
}
function normalizeItem(raw,base){
 const r=raw||{},b=base||{};
 const src=Array.isArray(r.levels)&&r.levels.length?r.levels:DEFAULT_LEVELS;
 const element=str(r.element,300),used=new Set();
 const levels=src.slice(0,MAX_LEVELS).map((l,i,a)=>{
  let k=str(l.k,12);if(!k||k===ABSENT||used.has(k))k='v'+i+(used.has('v'+i)?uid(''):'');used.add(k);
  const text=str(l.text,500);
  return {k,label:str(l.label,20)||(i+1)+'단계',text:text?toSentence(text):defaultText(element,i,a.length)};
 });
 const phrases=(Array.isArray(r.phrases)?r.phrases:[]).map(p=>({id:str(p.id,30)||uid('p'),btn:str(p.btn||p.text,40),text:toSentence(p.text||p.btn)})).filter(p=>p.btn&&p.text);
 return {id:str(r.id,40)||uid('i'),year:Number(r.year||b.year)||RecordCheck.schoolYear(),sem:Number(r.sem)===2||Number(r.sem)===1?Number(r.sem):(semFromWhen(r.when)||Number(b.sem)||1),
  subj:str(r.subj,30)||'기타',unit:str(r.unit,120),standard:str(r.standard,400),element,method:str(r.method,80),when:str(r.when,40),
  levels,phrases,seq:Number(r.seq)||0,...(r.del?{del:true}:{}),u:r.u||new Date().toISOString()};
}
const itemTitle=i=>i?(i.element||i.unit||i.standard||'이름 없는 항목'):'';
/* 같은 항목을 두 번 넣지 않으려고 비교하는 열쇠 */
const itemKey=i=>[i.year,i.sem,i.subj,i.unit,i.element].map(x=>String(x||'').replace(/[\s.,·]/g,'')).join('|');
/* 작년 항목을 올해로: 체크 기록은 가져오지 않는다 */
function copyItems(items,from,to){
 const have=new Set(items.filter(i=>!i.del&&i.year===to).map(itemKey)),u=new Date().toISOString();
 return items.filter(i=>!i.del&&i.year===from).map(i=>normalizeItem({...i,id:'',year:to,u,levels:i.levels.map(l=>({...l})),phrases:i.phrases.map(p=>({...p}))})).filter(i=>!have.has(itemKey(i)));
}

/* ── 체크 ── marks 는 바꾸지 않고 새로 만든다 */
const at=()=>new Date().toISOString();
const blankMark=()=>({l:'',p:[]});
const isBlank=m=>!m||m.del||(!m.l&&!(m.p||[]).length);
function putMark(marks,num,mark,name,u){return {...marks,[num]:{l:mark.l||'',p:[...(mark.p||[])],nm:name||mark.nm||'',u:u||at()}};}
/* 같은 단계를 다시 누르면 지워진다. 결석이면 문장도 지운다 */
function setLevel(marks,num,level,name,u){
 const m=isBlank(marks[num])?blankMark():marks[num],next=m.l===level?'':level;
 return putMark(marks,num,{l:next,p:next===ABSENT?[]:m.p},name,u);
}
function togglePhrase(marks,num,id,name,u){
 const m=isBlank(marks[num])?blankMark():marks[num],p=m.p||[];
 return putMark(marks,num,{l:m.l===ABSENT?'':m.l,p:p.includes(id)?p.filter(x=>x!==id):[...p,id]},name,u);
}
/* 단계를 아직 안 누른 학생만 채운다(결석과 이미 누른 학생은 그대로) */
function fillRest(marks,roster,level,u){
 let next=marks,count=0;const t=u||at();
 (roster||[]).forEach(s=>{const m=marks[s.num];if(m&&!m.del&&m.l)return;next=putMark(next,s.num,{l:level,p:isBlank(m)?[]:m.p},s.name,t);count++;});
 return {marks:next,count};
}
function tally(item,round,roster){
 const out={total:(roster||[]).length,done:0,absent:0,none:0,by:{},phrased:0};
 (item?.levels||[]).forEach(l=>{out.by[l.k]=0;});
 (roster||[]).forEach(s=>{const m=round?.marks?.[s.num];
  if(isBlank(m)||!sameChild(m,s)){out.none++;return;}
  if(m.l===ABSENT){out.absent++;return;}
  out.done++;if(m.l in out.by)out.by[m.l]++;if((m.p||[]).length)out.phrased++;});
 return out;
}
/* 번호가 다른 학생에게 넘어갔으면(전학·번호 바뀜) 그 기록은 쓰지 않는다 */
function sameChild(mark,student){return !mark?.nm||!student?.name||mark.nm===student.name;}

/* ── 두 기기 기록 합치기 ── 낱개(entry)마다 늦게 고친 쪽 */
function mergeEntries(a,b){
 const out={...(a||{})};
 Object.entries(b||{}).forEach(([k,v])=>{const o=out[k];if(!o||String(v?.u||'')>=String(o?.u||''))out[k]=v;});
 return out;
}

/* ── 통지표 문장 ── */
/* 한 학생의 한 항목: 날짜순 기록과 문장. 기록이 없으면 null */
function itemEvidence(item,rounds,student){
 const hist=(rounds||[]).filter(r=>r&&!r.del&&r.itemId===item.id).sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.id).localeCompare(String(b.id)))
  .map(r=>({r,m:r.marks?.[student.num]})).filter(x=>!isBlank(x.m)&&x.m.l!==ABSENT&&sameChild(x.m,student));
 if(!hist.length)return null;
 const last=hist[hist.length-1],rank=k=>item.levels.findIndex(l=>l.k===k);
 const byId=new Map(item.phrases.map(p=>[p.id,p]));
 const phrases=(last.m.p||[]).map(id=>byId.get(id)).filter(Boolean);
 const level=item.levels[rank(last.m.l)]||null;
 const graded=hist.filter(x=>rank(x.m.l)>=0),first=graded[0];
 const grew=graded.length>1&&graded[graded.length-1]===last&&rank(first.m.l)>rank(last.m.l);
 if(!phrases.length&&!level)return null;
 let text=phrases.length?phrases.map(p=>p.text).join(' '):level.text;
 if(!text)return null;
 if(grew){
  const wasLowest=rank(first.m.l)===item.levels.length-1,topic=topicOf(item);
  // 뒤 문장에 같은 말이 또 나오면 앞에서는 줄인다
  const said=topic&&text.replace(/\s/g,'').includes(topic.replace(/\s/g,''));
  text=(wasLowest?'처음에는 '+(topic&&!said?josa(topic,'을','를')+' ':'')+'어려워하였으나 점차 나아져 ':'점차 나아져 ')+text;
 }
 return {itemId:item.id,title:itemTitle(item),text,plain:!phrases.length,grew,level:level?.label||'',rank:level?rank(last.m.l):-1,
  dates:hist.map(x=>x.r.date),roundId:last.r.id,phrases:phrases.map(p=>p.btn)};
}
function topicOf(item){
 let t=str(item.element,120).replace(/[.。]+$/,'');
 if(!t||t.length>40||/(다|함|음|임|됨)$/.test(t))t=str(item.unit,60);
 return t.replace(/^\d+[.)]\s*/,'').replace(/하기$/,'');
}
/* opts: {max: 한 과목에 넣을 항목 수, skipLow: 가장 낮은 단계만 눌린 항목 빼기} */
function compose(items,rounds,student,opts){
 const o=opts||{},max=Math.max(1,Number(o.max)||4);
 const list=(items||[]).filter(i=>!i.del).slice().sort(byOrder),all=[];
 list.forEach((item,order)=>{const e=itemEvidence(item,rounds,student);if(!e)return;
  if(o.skipLow&&e.plain&&!e.grew&&item.levels.length>1&&e.rank===item.levels.length-1)return;
  all.push({...e,order});});
 // 자리가 모자라면 구체적인 문장 → 성장한 항목 → 높은 단계 순으로 고르고, 적는 차례는 평가한 순서대로
 const score=e=>(e.plain?0:4)+(e.grew?2:0)+(e.rank===0?1:0);
 const chosen=all.slice().sort((a,b)=>score(b)-score(a)||a.order-b.order).slice(0,max).sort((a,b)=>a.order-b.order);
 const seen=new Set(),parts=chosen.filter(e=>{const k=e.text.replace(/[\s.,]/g,'');if(seen.has(k))return false;seen.add(k);return true;});
 return {text:parts.map(p=>p.text).join(' '),parts,total:list.length,checked:all.length,left:all.length-chosen.length,
  plainOnly:parts.length>0&&parts.every(p=>p.plain&&!p.grew)};
}
const byOrder=(a,b)=>(a.sem-b.sem)||(a.seq-b.seq)||String(a.id).localeCompare(String(b.id));
/* 문장을 만든 뒤 기록이 바뀌었는지 알아보는 지문 */
function signature(result){return (result?.parts||[]).map(p=>p.roundId+':'+p.text).join('|');}

/* ── AI로 다듬기 ── 학생 이름은 보내지 않는다. 번호표(학생 03)와 문장만 보낸다 */
const alias=n=>'학생 '+String(n).padStart(2,'0');
function polishPrompt(subj,rows){
 return `당신은 초등학교 생활통지표를 다듬는 담임교사입니다.
아래 각 학생의 문장들은 교사가 수업 중에 확인한 사실입니다. 과목은 "${subj}"입니다.

[할 일]
학생마다 문장들을 자연스럽게 이어 한 문단으로 다듬으세요.

[지킬 것]
- 주어진 문장에 있는 사실만 씁니다. 새로운 활동, 성격, 칭찬, 수치, 결과를 더하지 않습니다.
- 내용을 빼지 않습니다. 잘함과 어려움의 정도를 바꾸지 않습니다.
- 모든 문장은 "~함.", "~음.", "~임."처럼 명사형으로 끝냅니다.
- 학생 이름, 번호, "이 학생은" 같은 주어를 쓰지 않습니다.
- 학생끼리 같은 문장이 되풀이되면 뜻을 바꾸지 않고 어순과 표현만 다르게 합니다.
- 원래 길이보다 많이 길어지지 않게 합니다.

[자료]
${rows.map(r=>alias(r.num)+': '+r.text).join('\n')}

[출력]
JSON 객체 하나만 출력하세요. {"items":[{"student":"${alias(rows[0]?.num||1)}","text":"다듬은 문단"}]}`;
}
const stems=t=>new Set((String(t||'').match(/[가-힣]{2,}/g)||[]).map(w=>w.slice(0,2)));
/* AI 답 검사: 근거가 없는 문장, 새 숫자, 명사형이 아닌 끝, 지나치게 늘어난 글은 버리고 원래 문장을 쓴다 */
function acceptPolish(source,text){
 const t=String(text||'').replace(/\s+/g,' ').trim();
 if(!t)return {ok:false,why:'답이 비어 있음'};
 if(t.length>source.length*1.4+40)return {ok:false,why:'원래보다 너무 길어짐'};
 if(t.length<source.length*0.5)return {ok:false,why:'내용이 빠짐'};
 const nums=new Set(source.match(/\d+/g)||[]);if((t.match(/\d+/g)||[]).some(n=>!nums.has(n)))return {ok:false,why:'없던 숫자가 생김'};
 const src=stems(source),list=RecordCheck.sentences(t);
 for(const s of list){
  const last=s.replace(/[.!?。\s]+$/,'').slice(-1);
  if(!(isH(last)&&(jong(last)===J.ㅁ||jong(last)===J.ㄻ)))return {ok:false,why:'문장 끝이 통지표 문체가 아님'};
  const mine=[...stems(s)];if(mine.length&&mine.filter(w=>src.has(w)).length/mine.length<0.4)return {ok:false,why:'기록에 없는 내용이 섞임'};
 }
 return {ok:true,text:t};
}
function readPolish(raw,rows){
 const list=Array.isArray(raw)?raw:Array.isArray(raw?.items)?raw.items:[],by=new Map();
 list.forEach(x=>{const n=Number(String(x?.student??x?.num??'').match(/\d+/)?.[0]);if(n)by.set(n,x.text);});
 return rows.map(r=>{const a=by.has(Number(r.num))?acceptPolish(r.text,by.get(Number(r.num))):{ok:false,why:'답이 없음'};return {num:r.num,...a};});
}
return {ABSENT,DEFAULT_LEVELS,MAX_LEVELS,josa,toNoun,toSentence,defaultText,semOf,semFromWhen,normalizeItem,itemTitle,itemKey,copyItems,
 setLevel,togglePhrase,fillRest,putMark,isBlank,tally,sameChild,mergeEntries,itemEvidence,topicOf,compose,byOrder,signature,alias,polishPrompt,acceptPolish,readPolish,uid};
});
