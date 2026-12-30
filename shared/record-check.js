/* 초등 생활기록부 영역 정의와 문장 점검: 학년군별 교과, 기재요령상 적을 수 없는 내용, 학생 간 반복 문장,
   AI 전송 전 이름 가리기, 누가 기록 영역 추천을 로컬 규칙으로 처리합니다. AI를 쓰지 않습니다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.RecordCheck=factory();
})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';

 // 학년도: 3월에 시작해 이듬해 2월에 끝납니다.
 /* 날짜를 주지 않으면 「이 반의 올해」. 3월 전에 만든 새 반은 새 학년도, 다시 열어 본 지난 반은 그 반의 학년도 (classYear 는 교사 앱이 채운다) */
 function schoolYear(date){
  if(date===undefined&&api.classYear){const c=api.classYear()||{};if(c.only)return c.only;return Math.max(schoolYear(new Date()),c.from||0);}
  const d=date instanceof Date?date:new Date(date||Date.now());
  return d.getMonth()+1>=3?d.getFullYear():d.getFullYear()-1;
 }

 // ── 학년군별 기재 영역 (2022 개정 교육과정) ──
 // 2026학년도 초등 기재요령 150쪽: 초등은 특기사항과 종합의견에 정해진 글자 수가 없다. limitChars 는 AI에 알려 주고 화면에 보이는 「권하는 길이」일 뿐 막지 않는다.
 const SUBJ='교과학습발달상황 (성취수준 및 특기사항)';
 const AREAS={
  cea_auto_club:{group:'creative',groupLabel:'창의적 체험활동상황',label:'자율·자치 + 동아리 활동 특기사항',short:'자율·동아리',note:'자율·자치+동아리',limitChars:500,limitBytes:1500,full:true,
   placeholder:'자율·자치활동과 동아리활동의 특기사항을 통합하여 작성합니다.\n예) 학급 자치회의에서 발의한 안건이 채택되어 학급 규칙을 개선하는 데 기여함. 코딩 동아리에서 ...'},
  cea_career:{group:'creative',groupLabel:'창의적 체험활동상황',label:'진로활동 특기사항',short:'진로',note:'진로활동',limitChars:700,limitBytes:2100,full:true,
   placeholder:'진로 탐색·체험·계획 관련 활동을 작성합니다.\n예) 직업체험학습에서 다양한 직업의 가치를 탐색하고 자신의 진로를 ...'},
  subj_korean:{label:'국어',placeholder:'국어 교과의 성취기준 도달도, 학습 참여 태도, 변화·성장 정도를 기재합니다.'},
  subj_social:{label:'사회'},
  subj_moral:{label:'도덕'},
  subj_math:{label:'수학'},
  subj_science:{label:'과학'},
  subj_practical:{label:'실과'},
  subj_pe:{label:'체육'},
  subj_music:{label:'음악'},
  subj_art:{label:'미술'},
  subj_english:{label:'영어'},
  subj_integ_right:{label:'바른 생활',short:'바른생활'},
  subj_integ_wise:{label:'슬기로운 생활',short:'슬기로운'},
  subj_integ_joy:{label:'즐거운 생활',short:'즐거운'},
  subj_autonomy:{label:'학교자율시간',short:'자율시간'},
  comprehensive:{group:'overall',groupLabel:'행동특성 및 종합의견',label:'행동특성 및 종합의견',short:'행발',note:'행동특성/종합의견',limitChars:500,limitBytes:1500,full:true,
   placeholder:'학생의 인성·태도·사회성·자기주도성 등을 누가관찰 기록을 토대로 종합하여 작성합니다.\n예) 친구의 의견을 경청하고 자신의 생각을 논리적으로 전달하는 의사소통 능력이 뛰어남. ...'},
 };
 const BANDS={
  '1-2':{label:'1~2학년',subjects:['subj_korean','subj_math','subj_integ_right','subj_integ_wise','subj_integ_joy']},
  '3-4':{label:'3~4학년',subjects:['subj_korean','subj_social','subj_moral','subj_math','subj_science','subj_pe','subj_music','subj_art','subj_english','subj_autonomy']},
  '5-6':{label:'5~6학년',subjects:['subj_korean','subj_social','subj_moral','subj_math','subj_science','subj_practical','subj_pe','subj_music','subj_art','subj_english','subj_autonomy']},
 };
 function gradeBand(grade){
  const g=Number(grade);
  return g===1||g===2?'1-2':g===3||g===4?'3-4':'5-6';
 }
 // 학급 이름("4학년 2반")에서 학년을 읽습니다. 못 읽으면 null.
 function gradeFromClassName(name){
  const m=String(name||'').match(/([1-6])\s*학년/);
  return m?Number(m[1]):null;
 }
 function recordFields(band){
  const b=BANDS[band]?band:'5-6';
  const keys=['cea_auto_club','cea_career',...BANDS[b].subjects,'comprehensive'];
  return keys.map(key=>{
   const a=AREAS[key];
   return {group:a.group||'subject',groupLabel:a.groupLabel||SUBJ,key,label:a.label,short:a.short||a.label,note:a.note||a.label,
    limitChars:a.limitChars||500,limitBytes:a.limitBytes||1500,full:!!a.full,...(a.placeholder?{placeholder:a.placeholder}:{})};
  });
 }

 // ── 학생 간 반복 문장 ──
 // 다른 학생 기록에 같은 문장이 있으면 알려 줍니다. 공백·문장부호 차이는 무시하고 12자 이상 문장만 봅니다.
 const MIN_SENTENCE=12;
 function sentences(text){
  return String(text||'').split(/(?<=[.!?。])\s+|\n+/).map(s=>s.trim()).filter(Boolean);
 }
 function normSentence(s){ return String(s||'').replace(/[\s.,!?·'"“”‘’()~\-]/g,''); }
 function buildSentenceIndex(entries){
  const index=new Map();
  (entries||[]).forEach(({num,key,text})=>sentences(text).forEach(s=>{
   const n=normSentence(s);
   if(n.length<MIN_SENTENCE)return;
   if(!index.has(n))index.set(n,[]);
   index.get(n).push({num:String(num),key});
  }));
  return index;
 }
 // 이 학생(num)의 문장 중 다른 학생에게도 있는 것: [{sentence, nums}]
 function findRepeats(text,num,index){
  const out=[],seen=new Set();
  sentences(text).forEach(s=>{
   const n=normSentence(s);
   if(n.length<MIN_SENTENCE||seen.has(n))return;
   seen.add(n);
   const others=[...new Set((index.get(n)||[]).map(e=>e.num).filter(x=>x!==String(num)))];
   if(others.length)out.push({sentence:s,nums:others});
  });
  return out;
 }

 // ── AI 전송 전 이름 가리기 ──
 // 성+이름 전체와, 이름 뒤에 호칭·조사가 붙은 형태("하늘이는", "하늘아")를 ○○로 바꿉니다.
 const MASK='○○';
 function maskName(text,name){
  let t=String(text??'');
  const n=String(name||'').trim();
  if(n.length<2)return t;
  const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  t=t.split(n).join(MASK);
  const given=n.length>=3?n.slice(1):'';
  if(given)t=t.replace(new RegExp(esc(given)+'(?=(이는|이가|이를|이의|이도|이와|이랑|이한테|이에게|이네|이도|아|야|는|가|를|의|도|와|랑|한테|에게|씨)(?![가-힣]))','g'),MASK);
  return t;
 }

 // ── 누가 기록 영역 추천 ──
 const AREA_KEYWORDS={
  cea_auto_club:['자치','학급회의','학급 회의','회의','동아리','임원','회장','반장','1인 1역','1인1역','봉사','캠페인','학급 행사'],
  cea_career:['진로','직업','장래','꿈','직업체험','롤모델'],
  subj_korean:['국어','토론','발표','글쓰기','독서','읽기','받아쓰기','낭독','시 쓰기','일기','맞춤법','이야기','독후감','토의'],
  subj_social:['사회','지도','역사','지역','문화재','민주','인권','촌락','도시','경제 활동','옛날'],
  subj_moral:['도덕','예절','정직','존중','인성'],
  subj_math:['수학','분수','소수','곱셈','나눗셈','덧셈','뺄셈','도형','측정','그래프','연산','계산','넓이','비율','구구단','시계'],
  subj_science:['과학','실험','탐구','식물','동물','전기','자석','날씨','화산','태양','현미경','관찰 일지'],
  subj_practical:['실과','요리','바느질','코딩','소프트웨어','목공','가꾸기','생활 도구'],
  subj_pe:['체육','달리기','줄넘기','피구','축구','농구','수영','운동','체조','경기','뜀틀','스포츠'],
  subj_music:['음악','리코더','노래','합창','악기','연주','리듬','가창','단소','우쿨렐레','계이름'],
  subj_art:['미술','그림','그리기','만들기','색칠','조소','판화','디자인','작품','감상'],
  subj_english:['영어','알파벳','English','파닉스','영어 노래'],
  subj_integ_right:['바른 생활','바른생활','습관','안전','정리정돈','정리 정돈','약속','인사'],
  subj_integ_wise:['슬기로운 생활','슬기로운생활','탐색','관찰','우리 동네','계절','봄','여름','가을','겨울'],
  subj_integ_joy:['즐거운 생활','즐거운생활','놀이','노래','그리기','만들기','표현','율동'],
  subj_autonomy:['학교자율시간','자율시간'],
  comprehensive:['친구','배려','도움','도와','책임','성실','협력','갈등','사과','양보','경청','칭찬','인내'],
 };
 function suggestAreas(text,allowedKeys){
  const t=String(text||'');
  if(!t.trim())return [];
  const allowed=new Set(allowedKeys||Object.keys(AREA_KEYWORDS));
  return Object.keys(AREA_KEYWORDS).filter(k=>allowed.has(k)&&AREA_KEYWORDS[k].some(w=>t.includes(w)));
 }

 // level: error = 기재 금지 사항, warn = 확인이 필요한 표현
 const RULES=[
  {code:'award',level:'error',label:'수상 실적',hint:'초등 학생부에는 수상 실적을 적지 않아요.',
   // '수상 안전', '수상한 인물', '특수상황', '관찰 대상을 받침대에'는 상이 아니다
   re:/(최우수상|우수상|장려상|입상(?!\s*조각)|대회\s*수상|(?<![가-힣])수상(?!\s*(안전|스포츠|레저|가옥|활동|교통|생활|구조|식물|쩍|하게)|한\s*(인물|사람|점|행동|물건|그림자|소리|발자국|기운|이웃|상자|편지|가방))|표창|(대상|금상|은상|동상)을?\s*(받(?!침|쳐|치)|차지))/},
  {code:'outside-contest',level:'error',label:'교외 대회',hint:'교외 대회 참여와 결과는 적을 수 없어요.',
   re:/교외[^.\n]{0,15}(대회|경시|경진|공모전)/},
  {code:'contest',level:'warn',label:'대회 언급',hint:'교외 대회라면 적을 수 없어요. 교내 활동이면 과정 중심으로 써 주세요.',
   re:/(경시\s*대회|경진\s*대회|올림피아드|공모전)/},
  {code:'lang-test',level:'error',label:'공인어학시험',hint:'어학시험 응시 사실과 성적은 적을 수 없어요.',
   re:/(토익|토플|텝스|토셀|TOEIC|TOEFL|TEPS|TOSEL|HSK|JLPT|JPT|DELF|DELE)/i},
  {code:'certificate',level:'error',label:'자격·인증 시험',hint:'자격증과 인증시험 결과는 적을 수 없어요.',
   re:/(자격증|인증서|능력\s*검정|검정\s*시험|급수\s*(시험|취득)|\d+\s*급\s*(취득|합격))/},
  {code:'private-ed',level:'error',label:'사교육',hint:'학원·과외 등 사교육 내용은 적을 수 없어요.',
   // 수업 시간의 '학습지'는 사교육이 아니다. 구독·방문 학습지만 잡는다
   re:/((?<!대)학원|과외|방문\s*학습지|학습지\s*(회사|구독|선생님|교사)|사교육|인강|인터넷\s*강의|태권도장|공부방|교습소)/},
  {code:'after-school',level:'warn',label:'방과후학교',hint:'방과후학교 수강 내용은 적지 않아요.',
   re:/방과\s*후\s*(학교|수업|교실|강좌)/},
  {code:'publication',level:'error',label:'논문·출간·특허',hint:'논문, 도서 출간, 특허 실적은 적을 수 없어요.',
   // 책이나 신문이 출판되는 과정을 배운 것은 실적이 아니다
   re:/(논문|특허|(책|시집|동화책|동화집|도서|소설|전자책)[을를]?\s*출[간판](?!\s*(하는|되는|의)?\s*(과정|단계|순서)))/},
  {code:'overseas',level:'warn',label:'해외 활동',hint:'해외 연수·봉사 같은 해외 활동 실적은 적을 수 없어요.',
   re:/(어학\s*연수|해외\s*(연수|봉사|캠프|체험|활동)|유학)/},
  {code:'parent-status',level:'error',label:'부모의 사회·경제적 지위',hint:'부모 직업이나 지위를 짐작할 수 있는 내용은 적을 수 없어요.',
   re:/((아버지|어머니|아버님|어머님|부모님|엄마|아빠)[^.\n]{0,12}(직업|직장|회사|의사|변호사|교수|판사|검사|사장|대표|공무원)|(직업|직장|회사|의사|변호사|교수|판사|검사|사장|대표|공무원)[^.\n]{0,4}(아버지|어머니|아버님|어머님|부모님|엄마|아빠))/},
  {code:'family',level:'warn',label:'가정 사정',hint:'학생의 가정 형편이나 가족 관계를 드러내는 내용이면 지워 주세요. 수업에서 다룬 내용이면 그대로 두어도 돼요.',
   re:/(이혼|재혼|별거|한부모|조손|다문화\s*(가정|가족|학생)|기초\s*생활\s*수급|차상위|보육원|위탁\s*가정|가정\s*(폭력|형편|불화)|아동\s*학대|부부\s*싸움)/},
  {code:'health',level:'warn',label:'건강·진단 정보',hint:'병명, 진단, 장애, 치료 같은 민감한 정보는 적지 말고 지원한 행동과 변화만 써 주세요.',
   re:/((?<![A-Za-z])ADHD(?![A-Za-z])|주의력\s*결핍|자폐|우울증|불안\s*장애|틱\s*(장애|증상)|난독증|경계선\s*지능|정신과|(지적|발달|언어|학습|정서|행동|지체|청각|시각)\s*장애(?!\s*(이해|인식|체험|인))|진단을?\s*받|약을?\s*(복용|먹))/i},
  {code:'violence-case',level:'warn',label:'학교폭력 사안',hint:'학교폭력 사안과 조치는 특기사항에 풀어 쓰지 않아요. 학교 업무 담당자와 기재 절차를 확인해 주세요.',
   re:/(학폭|학교\s*폭력[^.\n]{0,8}(사안|가해|피해|심의|신고|조치)(?!\s*(예방|대처|방지)))/},
  {code:'stigma',level:'warn',label:'부정적·낙인 표현',hint:'성격을 단정하는 말 대신 실제 행동, 지도한 내용, 나아진 점을 써 주세요.',
   re:/(산만|게으[르름른]|나태|불성실|이기적|폭력적|공격적|문제아|말썽|버릇\s*없|예의\s*(가\s*)?없|무례|고집이\s*세|의지가\s*(약|없|부족))/},
  {code:'gifted',level:'warn',label:'영재교육',hint:'영재교육기관 이수 내용은 특기사항에 적을 수 있는지 기재요령을 먼저 확인해 주세요.',
   re:/영재\s*(교육|학급|학교|원(?![가-힣]))/},
  {code:'online-channel',level:'warn',label:'개인 방송·채널',hint:'학교 밖 개인 채널 운영이나 구독자 수는 적지 않아요.',
   re:/(유튜브|틱톡|인스타(그램)?)\s*(채널|계정|방송)|개인\s*방송|구독자/},
  {code:'institution',level:'warn',label:'특정 기관명',hint:'특정 대학·기관·상호명은 적지 않아요.',
   re:/[가-힣A-Za-z]{1,12}(대학교|대학병원|연구소|재단|학원)(?![가-힣])/},
  {code:'parent-word',level:'warn',label:'엄마·아빠',hint:'부모님, 어머님처럼 바꿔 주세요.',
   re:/(엄마|아빠)/},
  {code:'ranking',level:'warn',label:'서열 표현',hint:'등수나 순위 대신 성장과 과정을 적어 주세요.',
   re:/(\d+\s*(등|위)(?![가-힣])|\d+\s*등(을|이|으로|은)(?![가-힣])|\d+\s*위(를|가|로|는)(?![가-힣])|반에서\s*(가장|제일)|전교\s*\d)/},
  {code:'ending',level:'warn',label:'서술형 종결',hint:'"~함", "~음"처럼 명사형으로 끝내 주세요.',
   re:/(습니다|합니다|입니다|했다|하였다|였다|이다|한다|된다|있다|없다)(?=\s*[.!?]|\s*$)/m},
  {code:'english',level:'warn',label:'영문 표기',hint:'영문은 불가피한 경우에만 써 주세요.',
   re:/(?<![A-Za-z])(?!ADHD(?![A-Za-z]))[A-Za-z]{2,}/,skip:o=>o.fieldKey==='subj_english'},
  {code:'mask',level:'warn',label:'가린 이름 표시',hint:'AI에 보낼 때 가린 이름(○○)이 남아 있어요. 이름 없이 문장을 고쳐 주세요.',
   re:/○○/},
  {code:'symbol',level:'warn',label:'특수문자·기호',hint:'이모지와 마크다운 기호는 NEIS에 옮기기 전에 지워 주세요.',
   re:/([\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|[#*`~]|^\s*[-•▶■◆]\s)/mu},
 ];

 function nameRule(name){
  const n=String(name||'').trim();
  if(n.length<2)return null;
  const given=n.length>=3?n.slice(1):'';
  const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const parts=[esc(n)];
  if(given)parts.push(esc(given)+'(이는|이가|이를|이의|이도|이와)');
  return {code:'student-name',level:'warn',label:'학생 이름',hint:'학생 이름이나 호칭 없이 써 주세요.',re:new RegExp('('+parts.join('|')+')')};
 }

 function lint(text,opts){
  const t=String(text||'');
  const o=opts||{};
  if(!t.trim())return [];
  const rules=RULES.slice();
  const nr=nameRule(o.studentName);
  if(nr)rules.push(nr);
  const out=[];
  for(const r of rules){
   if(r.skip&&r.skip(o))continue;
   const m=t.match(r.re);
   if(m)out.push({code:r.code,level:r.level,label:r.label,hint:r.hint,match:m[0].trim()});
  }
  return out.sort((a,b)=>(a.level==='error'?0:1)-(b.level==='error'?0:1));
 }

 // ── 다른 학생 기록과 비슷한 문장 ── 어절 3개 묶음이 많이 겹치면(자카드 유사도) 알려 준다. 같은 문장(findRepeats)보다 넓게 본다.
 function shingles(s){const w=normSentence(s).length?String(s).replace(/[.,!?·'"“”‘’()~\-]/g,' ').split(/\s+/).filter(Boolean):[];const out=new Set();for(let i=0;i+3<=w.length;i++)out.add(w.slice(i,i+3).join(' '));return out;}
 function findSimilar(text,num,entries,opts){
  const th=(opts&&opts.threshold)||0.5,out=[],mine=sentences(text).filter(s=>normSentence(s).length>=MIN_SENTENCE);
  const others=(entries||[]).filter(e=>String(e.num)!==String(num)).flatMap(e=>sentences(e.text).filter(s=>normSentence(s).length>=MIN_SENTENCE).map(s=>({num:String(e.num),s,sh:shingles(s)})));
  for(const s of mine){const a=shingles(s);if(a.size<2)continue;
   for(const o of others){if(normSentence(o.s)===normSentence(s))continue;let n=0;a.forEach(x=>{if(o.sh.has(x))n++;});const score=n/(a.size+o.sh.size-n);
    if(score>=th){out.push({sentence:s,otherNum:o.num,otherSentence:o.s,score:Math.round(score*100)/100});break;}}}
  return out;
 }
 // 문장 끝 두 어절("태도가 돋보임") 가운데 반에서 자주 쓴 것 — AI에 "피할 맺음말"로 넘긴다
 function commonEndings(texts,limit){
  const count=new Map();
  (texts||[]).forEach(t=>sentences(t).forEach(s=>{const w=s.replace(/[.!?。]+$/,'').trim().split(/\s+/);if(w.length<3)return;const e=w.slice(-2).join(' ');count.set(e,(count.get(e)||0)+1);}));
  return [...count.entries()].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,limit||15).map(([e])=>e);
 }
 // NEIS 바이트: 한글 3, 줄바꿈 2, 그 밖 1
 function neisBytes(str){let b=0;for(const ch of String(str||'')){b+=ch==='\n'||ch==='\r'?2:ch.charCodeAt(0)>127?3:1;}return b;}
 const api={classYear:null,schoolYear,lint,RULES,findSimilar,commonEndings,neisBytes,BANDS,gradeBand,gradeFromClassName,recordFields,
  sentences,buildSentenceIndex,findRepeats,MASK,maskName,suggestAreas};
 return api;
});
