// 평가계획서 읽기 (shared/eval-plan.js) — 학교마다 다른 표 모양
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../shared/eval-plan.js');
test('가로 배치: 상·중·하가 칸으로 나뉜 표(머리글 두 줄, 합친 칸)',()=>{
  const items=P.fromGrid([
    ['교과','단원','성취기준','평가 요소','평가 기준','평가 기준','평가 기준','평가 방법','시기'],
    ['교과','단원','성취기준','평가 요소','상','중','하','평가 방법','시기'],
    ['수학','5. 분수의 덧셈과 뺄셈','[6수01-05] 분모가 다른 분수의 덧셈을 할 수 있다.','분모가 다른 분수의 덧셈하기','정확하게 계산하고 설명할 수 있다.','계산할 수 있다.','도움을 받아 계산할 수 있다.','서술형','4월'],
    ['국어','2. 작품 감상','[6국05-01] …','시를 읽고 느낌 표현하기','느낌을 생생하게 표현한다.','느낌을 표현한다.','느낌을 표현하는 데 어려움이 있다.','관찰','9월']]);
  assert.equal(items.length,2);
  assert.deepEqual([items[0].subj,items[0].unit,items[0].element,items[0].method,items[0].when],['수학','5. 분수의 덧셈과 뺄셈','분모가 다른 분수의 덧셈하기','서술형','4월']);
  assert.deepEqual(items[0].levels.map(l=>[l.k,l.label,l.text]),[['h','잘함','정확하게 계산하고 설명할 수 있다.'],['m','보통','계산할 수 있다.'],['l','노력 필요','도움을 받아 계산할 수 있다.']]);
});
test('세로 배치: 항목마다 상·중·하 세 줄',()=>{
  const row=(l,t)=>['4월','1. 자연수의 혼합 계산','혼합 계산의 순서 알기',l,t,'지필'];
  const items=P.fromTables([{title:'5학년 1학기 수학과 평가계획',rows:[['시기','단원명','평가내용','평가기준','평가기준','평가방법'],row('잘함','순서를 알고 정확히 계산한다.'),row('보통','대체로 계산한다.'),row('노력요함','순서를 헷갈려 한다.'),
    ['5월','2. 약수와 배수','약수 구하기','잘함','가','관찰'],['5월','2. 약수와 배수','약수 구하기','보통','나','관찰'],['5월','2. 약수와 배수','약수 구하기','노력요함','다','관찰']]}]);
  assert.equal(items.length,2);assert.equal(items[0].subj,'수학');assert.deepEqual(items[0].levels.map(l=>l.label),['잘함','보통','노력요함']);assert.equal(items[1].levels[2].text,'다');
});
test('기준이 한 칸에 몰려 있는 표, 네 단계 표',()=>{
  const a=P.fromGrid([['과목','영역','평가요소','평가기준','평가시기'],['과학','생물','현미경으로 관찰하기','상: 바르게 다루어 관찰한다.\n중: 관찰한다.\n하: 도움을 받아 관찰한다.','6월']]);
  assert.deepEqual(a[0].levels.map(l=>l.text),['바르게 다루어 관찰한다.','관찰한다.','도움을 받아 관찰한다.']);
  const b=P.fromGrid([['교과','단원','평가내용','매우잘함','잘함','보통','노력요함'],['체육','도전','뜀틀 넘기','가','나','다','라']]);
  assert.deepEqual(b[0].levels.map(l=>l.label),['매우잘함','잘함','보통','노력요함']);
});
test('기준도 요소도 없는 표는 성취기준에서 코드를 떼고 쓴다. 상관없는 표는 읽지 않는다',()=>{
  const a=P.fromGrid([['교과','단원','성취기준','평가방법'],['사회','우리 국토','[6사01-01] 우리나라의 위치를 설명한다.','서술']]);
  assert.equal(a[0].element,'우리나라의 위치를 설명한다.');assert.equal(a[0].levels,undefined);
  assert.deepEqual(P.fromGrid([['결재','담임','교감','교장'],['','','','']]),[]);
  assert.deepEqual(P.fromTables([{title:'',rows:[['이름','번호','주소'],['a','1','b']]}]),[]);
});
test('쪽마다 되풀이된 머리글과 같은 항목은 한 번만',()=>{
  const h=['교과','단원','평가 요소','시기'],r=['음악','가락','리듬 치기','3월'];
  assert.equal(P.fromTables([{title:'',rows:[h,r,h,r]},{title:'',rows:[h,r]}]).length,1);
});
test('붙여 넣은 표(탭)와 AI 답',()=>{
  assert.equal(P.fromGrid(P.gridFromText('교과\t단원\t평가 요소\t시기\n미술\t표현\t색의 느낌 나타내기\t5월')).length,1);
  assert.deepEqual(P.gridFromText('그냥 글\n두 줄'),[]);
  const src='수학 분수의 덧셈 평가 요소 분모가 다른 분수의 덧셈하기 잘함 정확히 계산한다 보통 계산한다';
  const r=P.readAi({items:[{subj:'수학과',element:'분모가 다른 분수의 덧셈하기',levels:[{label:'보통',text:'계산한다'},{label:'잘함',text:'정확히 계산한다'}]},{subj:'국어',element:'토론에서 근거 들어 주장하기'}]},src);
  assert.equal(r.items.length,1);assert.equal(r.dropped,1);assert.equal(r.items[0].subj,'수학');assert.deepEqual(r.items[0].levels.map(l=>l.label),['잘함','보통']);
});
test('성취기준 번호로 과목 찾기, ◎○△ 단계, 전 학년이 한 파일에 든 계획서',()=>{
  const a=P.fromTables([{title:'5학년 창의적체험활동 과정 중심 평가 계획',rows:[['영역','평 가  내  용','평가\n시기','평가 기준','배점'],['자율','맡은 일을 하는가?','수시','역할을 잘 안다.','◎'],['자율','맡은 일을 하는가?','수시','역할을 안다.','○'],['자율','맡은 일을 하는가?','수시','도움이 필요하다.','△'],['잘함(◎) 보통(○)','잘함(◎) 보통(○)','잘함(◎) 보통(○)','잘함(◎) 보통(○)','잘함(◎) 보통(○)']]}]);
  assert.equal(a.length,1);assert.deepEqual([a[0].subj,a[0].levels.map(l=>l.text)],['창의적 체험활동',['역할을 잘 안다.','역할을 안다.','도움이 필요하다.']]);
  const t=(g,c)=>({title:g+'학년 1학기 교수학습 및 평가계획',rows:[['단원명','성취기준','평가 요소','매우잘함','잘함','향상필요'],['1. 단원',c+' 기준','활동하기','가','나','다']]});
  const b=P.fromTables([t(3,'[4과01-01]'),t(5,'[6과01-01]')]);assert.deepEqual(b.map(i=>[i.grade,i.subj,i.levels.map(l=>l.label).join()]),[[3,'과학','매우잘함,잘함,향상필요'],[5,'과학','매우잘함,잘함,향상필요']]);
});
