/* 생활기록부 근거: 학생 글·관찰 메모·평가를 근거 카드로 모으고, AI가 쓴 문장마다 어떤 근거에서 나왔는지 확인합니다.
   화면 값을 읽지 않는 순수 함수라 Node 테스트에서도 씁니다. AI를 쓰지 않습니다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./record-check.js'),require('./safety-signals.js'));
 else root.RecordEvidence=factory(root.RecordCheck,root.SafetySignals);
})(typeof window!=='undefined'?window:globalThis,function(RecordCheck,SafetySignals){
'use strict';
const KIND={writing:'글',note:'관찰',exam:'평가',pick:'고른 모습'};
const MAX_WRITINGS=40,WRITING_BUDGET=16000;

// 기본으로 빼 두는 내용. 교사가 직접 체크하면 넣을 수 있다.
const SENSITIVE=[
 {label:'갈등·지도 내용',kinds:['note'],re:/\[관찰·[^\]]*(신체 다툼|언어·놀림|경계 침범|따돌림)|조치:|때리|때렸|때려|욕설|욕을|놀리|놀렸|따돌|싸움|싸웠|다툼|다퉜|밀쳤|괴롭/},
 {label:'가정 이야기',kinds:['writing','note'],re:/이혼|재혼|별거|한부모|조손|기초\s*생활|보육원|위탁\s*가정|가정\s*(폭력|형편|불화)|아동\s*학대|부부\s*싸움|(엄마|아빠|부모님)[^.!?\n]{0,12}(싸우|싸웠|헤어|돌아가)/},
 {label:'건강 이야기',kinds:['writing','note'],re:/ADHD|자폐|우울|정신과|난독|(지적|발달|언어|학습|정서|행동)\s*장애|진단을?\s*받|약을?\s*(복용|먹)|병원에\s*(입원|다니)/i},
 {label:'학교폭력 사안',kinds:['writing','note'],re:/학폭|학교\s*폭력[^.\n]{0,8}(사안|가해|피해|신고|조치)/}
];
function sensitivity(kind,text){
 if(SafetySignals&&SafetySignals.scan(text).length)return '걱정되는 표현';
 return (SENSITIVE.find(s=>s.kinds.includes(kind)&&s.re.test(text))||{}).label||'';
}

/* 긴 글은 처음과 끝을 함께 남긴다 (앞부분만 보면 끝맺음과 배운 점이 빠진다) */
function clip(text,max){
 const t=String(text||'').trim();
 if(t.length<=max)return t;
 const head=Math.ceil(max*.6);
 return t.slice(0,head).trimEnd()+' …(가운데 줄임)… '+t.slice(t.length-(max-head)).trimStart();
}
/* 글이 아주 많으면 한 시기에 몰리지 않게 고르게 뽑는다. 처음 글과 마지막 글은 꼭 들어간다. */
function spread(list,max){
 if(list.length<=max)return list.slice();
 return Array.from({length:max},(_,i)=>list[Math.round(i*(list.length-1)/(max-1))]);
}
function isoDate(v){const m=String(v||'').match(/(\d{4})\D{1,3}(\d{1,2})\D{1,3}(\d{1,2})/);return m?m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'):'';}

/* input={writings:[{id,title,content,dateKey|date}],notes:[{id,date,areaTags,text}],exams:[{examId,date,subject,examName,score,took}]}
   opts={fields,year,picks:{uid:boolean}} → 날짜순 [{uid,kind,id,date,title,text,areas,sensitive,on}] */
function collect(input,opts){
 const o=opts||{},fields=o.fields||[],allowed=new Set(fields.map(f=>f.key)),picks=o.picks||{},out=[],used=new Set();
 const inYear=d=>!o.year||!d||(d>=o.year+'-03-01'&&d<(o.year+1)+'-03-01');
 const add=(kind,id,date,title,text,areas)=>{
  text=String(text||'').trim();
  if(!text||!inYear(date))return;
  let uid=kind+':'+(id||date+'-'+title),n=2;while(used.has(uid))uid=kind+':'+(id||date+'-'+title)+'#'+(n++);used.add(uid);
  const sensitive=sensitivity(kind,title+'\n'+text);
  const base=kind!=='writing'&&!sensitive;   // 학생 글은 선생님이 「이 글 쓰기」를 누른 것만 읽는다(2026-12-30 선생님 결정)
  out.push({uid,kind,id:id||'',date,title,text,areas:areas.filter(a=>allowed.has(a)),sensitive,base,on:typeof picks[uid]==='boolean'?picks[uid]:base});
 };
 (input.writings||[]).forEach(w=>{
  const body=(w.title||'')+' '+(w.content||'');
  add('writing',w.id,isoDate(w.dateKey)||isoDate(w.date),w.title||'제목 없음',w.content,['subj_korean','comprehensive',...(/진로|장래|직업|되고\s*싶|나의\s*꿈|내\s*꿈/.test(body)?['cea_career']:[])]);
 });
 (input.notes||[]).forEach(n=>{
  const tags=(n.areaTags||[]).filter(a=>allowed.has(a)),found=RecordCheck.suggestAreas(n.text,[...allowed]),guess=tags.length?tags:found.filter((k,i)=>i===0||k==='comprehensive');  // 태그가 없으면 가장 먼저 맞는 영역 하나로 좁힌다
  add('note',n.id,isoDate(n.date),String(n.text||'').replace(/^\[[^\]]*\]\s*/,'').slice(0,24),n.text,guess.length?guess:['comprehensive']);
 });
 (input.exams||[]).filter(e=>e.took!==false).forEach(e=>{
  const f=fields.find(x=>x.group==='subject'&&x.label===String(e.subject||'').trim());
  if(f)add('exam',e.examId,isoDate(e.date),e.examName||e.subject,`${e.subject} 평가 「${e.examName||''}」에 참여함 (결과 ${e.score}점)`,[f.key]);
 });
 (input.phrases||[]).forEach(p=>add('pick',p.id,isoDate(p.date),p.title,p.text,[p.field]));   // 특성·활동 단추에서 선생님이 고른 모습(record-phrases.js)
 return out.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
}

/* 행동특성은 교사 관찰이 있어야 쓴다. 학생이 글에 스스로 쓴 말은 관찰을 뒷받침할 때만 쓰고, 그것만으로 성격을 판단하지 않는다.
   supports = 근거로 붙일 수 있는가, leads = 이것만으로 문장을 쓸 수 있는가 */
const NOTE_LED=new Set(['comprehensive']);
const supports=(item,key)=>item.areas.includes(key)&&(!NOTE_LED.has(key)||item.kind!=='exam');
const leads=(item,key)=>supports(item,key)&&(!NOTE_LED.has(key)||item.kind==='note'||item.kind==='pick');
/* 영역마다 근거가 몇 개인지: [{key,label,count,writing,note,exam}]. 문장을 쓸 수 없는 영역은 count 가 0 */
function coverage(items,fields){
 return (fields||[]).map(f=>{
  const mine=items.filter(i=>i.on&&supports(i,f.key)),n=k=>mine.filter(i=>i.kind===k).length;
  return {key:f.key,label:f.short||f.label,count:mine.some(i=>leads(i,f.key))?mine.length:0,writing:n('writing'),note:n('note'),exam:n('exam'),pick:n('pick')};
 });
}
/* AI에 보낼 근거: 켠 것만 번호(E1…)를 붙인다. 이름 가리기는 부르는 쪽에서 mask 로 넘긴다. */
function pack(items,mask){
 const m=mask||(s=>s),on=items.filter(i=>i.on);
 const keep=new Set(spread(on.filter(i=>i.kind==='writing'),MAX_WRITINGS)),max=Math.max(350,Math.min(1200,Math.floor(WRITING_BUDGET/Math.max(1,keep.size))));
 return on.filter(i=>i.kind!=='writing'||keep.has(i)).map((i,n)=>({ref:'E'+(n+1),item:i,text:m((i.kind==='writing'?i.title+' — ':'')+clip(i.text,i.kind==='writing'?max:700))}));
}

/* 문장의 낱말이 근거에 하나도 없으면 weak 로 표시한다. 앞 두 글자만 비교해 조사·어미 차이를 넘긴다. */
const COMMON=new Set(['자신','생각','활동','모습','태도','능력','노력','표현','내용','과정','다양','구체','꾸준','적극','스스','친구','자료','이해','바탕','통해','대한','드러','보임','뛰어','돋보']);
const stems=t=>new Set((String(t||'').match(/[가-힣]{2,}/g)||[]).map(w=>w.slice(0,2)).filter(w=>!COMMON.has(w)));
function weakMatch(sentence,texts){const src=stems(texts.join(' '));return ![...stems(sentence)].some(w=>src.has(w));}

/* AI 응답 {"subj_korean":[{"text":"…","refs":["E1"]}]} → {sentences:{key:[{text,on,weak,sources:[{uid,kind,date,title}]}]},values,dropped}
   근거 번호가 없거나 그 영역에 쓸 수 없는 근거뿐인 문장, 관찰 없이 학생 글만 붙인 행동특성 문장은 버린다. */
function normalize(raw,packed,fields){
 const byRef=new Map(packed.map(p=>[p.ref,p])),sentences={},values={};let dropped=0;
 (fields||[]).forEach(f=>{
  const list=Array.isArray(raw?.[f.key])?raw[f.key]:[],seen=new Set(),out=[];
  if(typeof raw?.[f.key]==='string'&&raw[f.key].trim())dropped++;
  list.forEach(x=>{
   const text=String(x?.text||'').replace(/\s*[\[(]?\bE\d+(?:\s*,\s*E\d+)*\b[\])]?/g,'').replace(/\s+/g,' ').trim();
   if(!text)return;
   const hits=[...new Set((Array.isArray(x.refs)?x.refs:[x.refs]).map(r=>String(r||'').trim().toUpperCase()))].map(r=>byRef.get(r)).filter(p=>p&&supports(p.item,f.key));
   if(!hits.some(p=>leads(p.item,f.key))||seen.has(text)){dropped++;return;}
   seen.add(text);
   out.push({text,on:true,weak:weakMatch(text,hits.map(p=>p.text)),sources:hits.map(({item})=>({uid:item.uid,kind:item.kind,date:item.date,title:item.title}))});
  });
  if(out.length){sentences[f.key]=out;values[f.key]=join(out);}
 });
 return {sentences,values,dropped};
}
const join=list=>(list||[]).filter(s=>s.on&&String(s.text||'').trim()).map(s=>s.text.trim()).join(' ');
return {KIND,collect,coverage,pack,normalize,join,clip,spread,sensitivity,supports,leads};
});
