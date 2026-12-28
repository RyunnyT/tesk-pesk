/* 평가계획서 읽기: 표(칸 배열)에서 과목·단원·성취기준·평가 요소·단계별 기준을 찾아 평가 항목 초안으로 바꿉니다.
   표 모양이 학교마다 달라 머리글 낱말로 칸을 찾고, 못 찾으면 빈 목록을 돌려줍니다(그때는 화면이 AI 읽기를 권합니다).
   grid 는 [[칸 글자,…],…] 이고, 합친 칸은 같은 글자가 되풀이되어 있어야 합니다. AI를 쓰지 않는 순수 함수입니다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./eval-core.js'));
 else root.EvalPlan=factory(root.EvalCore);
})(typeof window!=='undefined'?window:globalThis,function(Core){
'use strict';
const sq=v=>String(v??'').replace(/[\s·･‧․ㆍ,.()[\]〔〕/◎○△●▲☆★]/g,'');
const line=v=>String(v??'').replace(/\s+/g,' ').trim();
// 칸 앞의 글머리표(▪, •, ○, -)를 떼고, 여러 개면 쉼표로 잇는다
const item=v=>line(String(v??'').trim().replace(/([^,.\s])\s*\n\s*(?=[▪▫■□◾◼•‣∙○●◦◆◇▶▷❖※])/g,'$1,\n').replace(/(^|\n)\s*[▪▫■□◾◼•‣∙·○●◦◆◇▶▷❖※\-–]+\s*/g,'$1'));
/* 단계 이름 → 높은 순서. 세 단계·네 단계·다섯 단계를 모두 받는다 */
const LEVEL_ORDER=['매우잘함','아주잘함','매우우수','탁월','상','A','잘함','우수','도달','중','보통','B','부분도달','기본','하','노력요함','노력필요','노력','향상필요','미도달','미흡','기초','C'];
const MARK={'◎':'상','○':'중','△':'하'};
const levelWord=v=>{const m=MARK[String(v??'').trim()];if(m)return m;const s=sq(v).replace(/(수준|단계|등급)$/,'');return LEVEL_ORDER.includes(s)?s:'';};
/* 머리글 → 칸 뜻. 앞의 것부터 맞춰 본다 */
const HEADS=[
 ['subj',/^(교과|과목|교과목|교과명|과목명|영역교과)$/],
 ['standard',/성취기준/],
 ['element',/(평가요소|평가내용|평가과제|평가주제|수행과제|평가목표|평가활동)/],
 ['criteria',/(평가기준|채점기준|수준별기준|성취수준|평가척도|기준내용)/],
 ['method',/(평가방법|평가유형|방법)/],
 ['when',/(평가시기|시기|평가월|월주|실시)/],
 ['unit',/(단원|대단원|영역|주제)/],
];
function headOf(v){const s=sq(v);if(!s||s.length>14)return '';for(const [k,re] of HEADS)if(re.test(s))return k;return '';}
/* 머리글 줄: 뜻을 아는 칸이 셋 이상(평가 요소·성취기준 가운데 하나는 꼭) */
function findHeader(grid){
 for(let r=0;r<Math.min(grid.length,12);r++){
  const cols={},levels=[];
  const take=row=>(row||[]).forEach((v,c)=>{const l=levelWord(v);if(l){if(!levels.some(x=>x.c===c))levels.push({c,label:line(v)});return;}const h=headOf(v);if(h&&cols[h]==null&&!Object.values(cols).includes(c))cols[h]=c;});
  take(grid[r]);
  if(cols.element==null&&cols.standard==null)continue;
  // 머리글이 두 줄일 때(평가 기준 아래에 상·중·하)
  let end=r;const next=grid[r+1]||[];
  if(!levels.length&&next.filter(levelWord).length>=2&&next.some((v,c)=>levelWord(v)&&c!==cols.criteria||levelWord(v)&&headOf(grid[r][c])==='criteria')&&next.filter(v=>levelWord(v)).length===new Set(next.filter(levelWord).map(levelWord)).size){take(next);end=r+1;}
  if(Object.keys(cols).length+(levels.length?1:0)>=3||cols.criteria!=null||(levels.length>=2&&Object.keys(cols).length>=1))return {row:end,cols,levels};
 }
 return null;
}
const rank=l=>LEVEL_ORDER.indexOf(levelWord(l));
const sortLevels=list=>list.slice().sort((a,b)=>rank(a.label)-rank(b.label));
/* '상: … 중: … 하: …' 처럼 한 칸에 몰아 적은 기준 */
function splitCriteria(text){
 const t=String(text||'').replace(/\r/g,''),re=/(?:^|[\n\s(〔[])[(〔[]?\s*(매우\s?잘함|아주\s?잘함|잘함|보통|노력\s?요함|노력\s?필요|상|중|하)\s*[)〕\]]?\s*[:：\-–·.]\s*/g;
 const hits=[...t.matchAll(re)];if(hits.length<2)return [];
 const out=hits.map((m,i)=>({label:line(m[1]),text:line(t.slice(m.index+m[0].length,hits[i+1]?.index??t.length))})).filter(x=>x.text);
 return new Set(out.map(x=>levelWord(x.label))).size===out.length&&out.length>=2?sortLevels(out):[];
}
const LABEL={상:'잘함',중:'보통',하:'노력 필요',A:'잘함',B:'보통',C:'노력 필요'};
const toLevels=list=>sortLevels(list).slice(0,Core.MAX_LEVELS).map((l,i)=>({k:list.length===3?['h','m','l'][i]:'v'+i,label:LABEL[levelWord(l.label)]||line(l.label),text:item(l.text)}));
const SUBJ=['국어','사회','도덕','수학','과학','실과','체육','음악','미술','영어','창의적 체험활동','바른 생활','슬기로운 생활','즐거운 생활','학교자율시간'];
function subjectIn(text){const s=sq(text).replace(/^통합교과/,'');return SUBJ.find(x=>s===sq(x)||s.startsWith(sq(x)+'과')||s.startsWith(sq(x)+'교과'))||'';}
/* 성취기준 번호 [6국03-05] 의 과목 글자. 1~2학년군의 바·슬·즐도 받는다 */
const CODE={국:'국어',사:'사회',도:'도덕',수:'수학',과:'과학',실:'실과',체:'체육',음:'음악',미:'미술',영:'영어',바:'바른 생활',슬:'슬기로운 생활',즐:'즐거운 생활'};
function subjectFromCode(text){const m=String(text||'').match(/\[\s*\d\s*([가-힣])\s*\d{2}\s*[-–]\s*\d{2}/);return m?CODE[m[1]]||'':'';}
/* 표 앞에 따로 있는 작은 표("1 | 국어")에서 과목 찾기 */
function subjectFromSmall(rows){if(rows.length>3||rows.flat().length>12)return '';for(const v of rows.flat()){const s=subjectIn(String(v).replace(/^[\s\d.)Ⅰ-Ⅹ]+/,''));if(s)return s;}return '';}
/* 표 위 제목에서 과목 찾기: "5학년 1학기 수학과 평가계획" */
function subjectFromTitle(text){const lines=String(text||'').split('\n').reverse();for(const l of lines){const s=subjectInLine(l);if(s)return s;}return '';}   // 표에 가까운 줄부터
function subjectInLine(text){const t=String(text||'').slice(0,300);let best='',at=Infinity;SUBJ.forEach(s=>{const m=t.match(new RegExp('(^|[^가-힣])'+s.replace(' ','\\s?')+'(과|교과|\\s|$|[^가-힣])'));if(m&&m.index<at){at=m.index;best=s;}});return best;}
function fromGrid(grid,ctx){
 const g=(grid||[]).map(r=>Array.from(r||[],v=>String(v??''))),h=findHeader(g);if(!h)return [];
 const {cols,levels}=h,cell=(r,k)=>cols[k]==null?'':line(r[cols[k]]),out=[];
 // 세로 배치: '상/중/하'가 칸에 적혀 있고 그 옆 칸이 기준
 let vcol=-1;
 if(!levels.length){const width=Math.max(...g.map(r=>r.length));for(let c=0;c<width;c++){const n=g.slice(h.row+1).filter(r=>levelWord(r[c])).length;if(n>=2&&n>=(g.length-h.row-1)*0.5){vcol=c;break;}}}
 let cur=null;
 const push=()=>{if(cur){const lv=cur._lv;delete cur._lv;if(lv.length>=2)cur.levels=toLevels(lv);out.push(cur);cur=null;}};
 for(const row of g.slice(h.row+1)){
  if(row.filter((v,c)=>headOf(v)&&Object.values(cols).includes(c)).length>=3)continue;       // 쪽마다 되풀이된 머리글
  if(new Set(row.map(line).filter(Boolean)).size<2)continue;                                  // 한 줄을 모두 합친 칸(범례, 안내)
  const element=cell(row,'element'),standard=cell(row,'standard'),unit=cell(row,'unit');
  if(!element&&!standard)continue;
  const key=[cell(row,'subj'),unit,standard,element].join('|');
  if(vcol>=0){
   const label=line(row[vcol]),at=cols.criteria,text=item(at!=null&&at!==vcol&&!levelWord(row[at])?row[at]:row.slice(vcol+1).find(v=>line(v)&&!levelWord(v)));
   if(cur&&cur._key===key){if(levelWord(label))cur._lv.push({label,text});continue;}
   push();
   cur={_key:key,_lv:levelWord(label)?[{label,text}]:[]};
  }else{
   if(cur&&cur._key===key){                                                                   // 합친 칸 때문에 되풀이된 줄
    if(!levels.length)continue;
   }
   push();cur={_key:key,_lv:levels.map(l=>({label:l.label,text:line(row[l.c])})).filter(l=>l.text)};
   if(!cur._lv.length&&cols.criteria!=null)cur._lv=splitCriteria(row[cols.criteria]);
  }
  Object.assign(cur,{subj:subjectIn(cell(row,'subj'))||cell(row,'subj')||subjectFromCode(standard)||ctx?.subj||'',unit:item(unit),standard,element:item(row[cols.element])||shortStandard(standard),method:cell(row,'method'),when:cell(row,'when')});
 }
 push();
 return out.map(({_key,...i})=>i);
}
/* 평가 요소 칸이 없으면 성취기준에서 코드([6수01-05])를 떼고 쓴다 */
function shortStandard(s){return line(s).replace(/^\s*[\[(〔]?\s*\d[가-힣]{1,4}\d{2}-\d{2}\s*[\])〕]?\s*/,'');}
/* 여러 표를 한꺼번에. tables: [{title, rows}] */
function fromTables(tables,ctx){
 const out=[],seen=new Set();let lastSubj='',grade=0;
 (tables||[]).forEach(t=>{
  const g=[...String(t.title||'').matchAll(/([1-6])\s*학년(?!도)/g)].pop();if(g)grade=Number(g[1]);
  const small=subjectFromSmall(t.rows);if(small){lastSubj=small;return;}
  const subj=subjectFromTitle(t.title)||lastSubj||ctx?.subj||'';if(subj)lastSubj=subj;
  const near=line(String(t.title||'').split('\n').pop()),unit=near.length<=30&&!subjectFromTitle(near)?near:'';   // 단원 칸이 없으면 표 바로 위 제목
  fromGrid(t.rows,{subj}).forEach(i=>{if(!i.unit&&unit)i.unit=unit;const k=[i.subj,i.unit,i.standard,i.element].map(sq).join('|')+'|'+grade;if(seen.has(k))return;seen.add(k);out.push(grade?{...i,grade}:i);});
 });
 return out;
}
/* 엑셀·한글에서 표를 복사해 붙여 넣은 글(탭으로 나뉜 줄) */
function gridFromText(text){
 const rows=String(text||'').replace(/\r/g,'').split('\n').filter(l=>l.trim()).map(l=>l.split('\t'));
 return rows.filter(r=>r.length>=3).length>=2?rows:[];
}
function aiPrompt(text,ctx){
 return `다음은 초등학교 교사가 올린 평가계획서에서 뽑은 글입니다. 표가 풀려서 칸의 순서가 섞여 있을 수 있습니다.
평가 항목을 하나씩 나누어 정리하세요.

[지킬 것]
- 문서에 있는 내용만 옮깁니다. 없는 칸은 빈 문자열로 둡니다. 지어내지 않습니다.
- element 는 평가 요소(무엇을 할 수 있는지)입니다. 문서의 표현을 그대로 씁니다.
- levels 는 높은 단계부터 적습니다. 단계별 기준이 없으면 빈 배열로 둡니다.
- subj 는 국어, 수학처럼 과목 이름만 적습니다.${ctx?.subj?' 문서에 과목이 없으면 "'+ctx.subj+'"로 적습니다.':''}
- 표지, 결재란, 유의 사항은 항목이 아닙니다.

[출력]
JSON 객체 하나만 출력하세요.
{"items":[{"subj":"수학","unit":"5. 분수의 덧셈과 뺄셈","standard":"[6수01-05] …","element":"…","method":"서술형","when":"4월","levels":[{"label":"잘함","text":"…"},{"label":"보통","text":"…"},{"label":"노력 필요","text":"…"}]}]}

[평가계획서]
${text}`;
}
/* AI 답에서 원문에 없는 항목은 버린다: 평가 요소 낱말의 절반 넘게 원문에 있어야 한다 */
function readAi(raw,source){
 const src=sq(source),list=Array.isArray(raw)?raw:Array.isArray(raw?.items)?raw.items:[];let dropped=0;
 const items=list.map(x=>{
  const element=line(x?.element)||shortStandard(x?.standard);if(!element)return null;
  const words=element.match(/[가-힣A-Za-z0-9]{2,}/g)||[],hit=words.filter(w=>src.includes(w)).length;
  if(!words.length||hit/words.length<0.5){dropped++;return null;}
  const levels=(Array.isArray(x.levels)?x.levels:[]).map(l=>({label:line(l?.label),text:line(l?.text)})).filter(l=>l.label&&l.text);
  return {subj:subjectIn(x.subj)||line(x.subj),unit:line(x.unit),standard:line(x.standard),element,method:line(x.method),when:line(x.when),
   ...(levels.length>=2?{levels:levels.every(l=>levelWord(l.label))?toLevels(levels):levels.slice(0,Core.MAX_LEVELS).map((l,i)=>({k:'v'+i,...l}))}:{})};
 }).filter(Boolean);
 return {items,dropped};
}
return {fromGrid,fromTables,gridFromText,findHeader,splitCriteria,subjectFromTitle,shortStandard,levelWord,aiPrompt,readAi};
});
