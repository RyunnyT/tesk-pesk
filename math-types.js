/* 수학 문제 유형 판별 + 쌍둥이 문제 (2026-12-23)
   · 두 저장소에 같은 파일이 있다: tesk/math-types.js 와 hero-hunt/math-types.js. 고칠 때는 둘 다(tests/math-types.test.cjs 가 비교한다).
   · 유형은 문제 글로 알아낸다. 그래서 예전에 쌓인 학습 기록(문제 글·단원만 있음)에도 그대로 쓸 수 있다.
   · 쌍둥이 문제 = 같은 단원·같은 유형이고 수만 다른 문제. 문제 은행(quiz-bank.js, window.QUIZ)이 만든 것 가운데 유형이 같은 것을 고른다.
   · 유형 열쇠: "학년-학기-단원|유형" (예: "5-1-5|frac-add-diff") */
(function(root, factory){
  if(typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.MathTypes = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function(root){
'use strict';
const bank = () => root.QUIZ || null;

/* "5-1 5단원 분수의 덧셈과 뺄셈" → "5-1-5" */
function unitKey(u){ const m = /^(\d)-(\d) (\d+)단원/.exec(String(u || '')); return m ? m[1] + '-' + m[2] + '-' + m[3] : ''; }

/* 수 하나: 자연수 w · 소수 d · 분수 f(진분수·가분수) · 대분수 m */
function num(s){
  s = String(s).trim().replace(/,/g, '');
  let m;
  if(/^\d+$/.test(s)) return {k: 'w', v: +s, len: s.length};
  if(/^\d+\.\d+$/.test(s)) return {k: 'd', v: +s};
  if((m = /^(\d+)\/(\d+)$/.exec(s))) return {k: 'f', v: m[1] / m[2], n: +m[1], den: +m[2]};
  if((m = /^(\d+) (\d+)\/(\d+)$/.exec(s))) return {k: 'm', v: +m[1] + m[2] / m[3], n: +m[2], den: +m[3]};
  return null;
}
const N = '(\\d[\\d,]*(?:\\.\\d+)?(?:\\/\\d+)?(?: \\d+\\/\\d+)?)';
const re = (t, f) => new RegExp(t.replace(/N/g, N), f);
/* 계산식과 그 이야기 문제(문제 은행 wordProblem 의 문장)에서 [수, 연산, 수] 꺼내기 */
const EXPR = [
  [re('^계산해 보세요\\.\\s*N ([+×÷\\-−]) N$'), m => [m[1], m[2] === '−' ? '-' : m[2], m[3]]],
  [re('책이 N권 있었습니다\\. 새 책 N권'), m => [m[1], '+', m[2]]],
  [re('물이 N ?L 있었습니다\\. 물 N ?L'), m => [m[1], '+', m[2]]],
  [re('색종이 N장 중 N장'), m => [m[1], '-', m[2]]],
  [re('길이가 N ?m인 리본에서 N ?m'), m => [m[1], '-', m[2]]],
  [re('한 상자에 연필이 N자루씩 들어 있습니다\\.\\s*N상자'), m => [m[1], '×', m[2]]],
  [re('한 병에 주스가 N ?L씩 들어 있습니다\\.\\s*N병'), m => [m[1], '×', m[2]]],
  [re('가로가 N ?m, 세로가 N ?m인 직사각형 모양의 텃밭'), m => [m[1], '×', m[2]]],
  [re('구슬 N개를 N명에게'), m => [m[1], '÷', m[2]]],
  [re('주스 N ?L를 N명이'), m => [m[1], '÷', m[2]]],
  [re('빨간 끈의 길이는 N ?m이고 파란 끈의 길이는 N ?m'), m => [m[1], '÷', m[2]]]
];
const digits = n => ['', '한', '두', '세', '네'][n] ? '(' + ['', '한', '두', '세', '네'][n] + ' 자리 수)' : '(큰 수)';
/* 자리마다 받아올림·받아내림이 있나 */
function carry(a, b, sub){
  let c = 0;
  while(a > 0 || b > 0){
    const x = a % 10, y = b % 10;
    if(sub ? x - c < y : x + y + c > 9) return true;
    a = Math.floor(a / 10); b = Math.floor(b / 10);
  }
  return false;
}
const isF = x => x.k === 'f' || x.k === 'm';
function calcType(A, op, B, unit){
  const a = num(A), b = num(B);
  if(!a || !b) return null;
  // 소수 단원은 수가 우연히 자연수로 떨어져도 소수 계산으로 본다
  if(/^(4-2-3|5-2-4|6-1-3|6-2-2)$/.test(unit) && a.k === 'w' && b.k === 'w') a.k = 'd';
  if(op === '+' || op === '-'){
    const p = op === '+', w = p ? '덧셈' : '뺄셈', id = p ? 'add' : 'sub';
    if(isF(a) || isF(b) || unit === '4-2-1' || unit === '5-1-5'){
      if(isF(a) && isF(b) && a.den !== b.den) return ['frac-' + id + '-diff', '분모가 다른 분수의 ' + w];
      if(!isF(a) || !isF(b)) return ['frac-' + id + '-whole', p ? '자연수와 분수의 덧셈' : !isF(a) ? '자연수에서 분수 빼기' : '분수에서 자연수 빼기'];
      if(a.k === 'f' && b.k === 'f') return ['frac-' + id + '-same', '분모가 같은 진분수의 ' + w];
      return ['frac-' + id + '-mixed', '분모가 같은 대분수의 ' + w];
    }
    if(a.k === 'd' || b.k === 'd') return ['dec-' + id, '소수의 ' + w];
    const c = carry(a.v, b.v, !p);
    return [(p ? 'add' : 'sub') + (c ? '-carry' : ''), (p ? '받아올림이 ' : '받아내림이 ') + (c ? '있는 ' : '없는 ') + w];
  }
  if(op === '×'){
    if(isF(a) || isF(b)) return isF(a) && isF(b) ? ['frac-mul', '분수 × 분수'] : ['frac-mul-whole', isF(a) ? '분수 × 자연수' : '자연수 × 분수'];
    if(a.k === 'd' || b.k === 'd') return ['dec-mul', a.k === 'd' && b.k === 'd' ? '소수 × 소수' : '소수 × 자연수'];
    if(a.len === 1 && b.len === 1) return ['mul-table', '곱셈구구'];
    return ['mul-' + a.len + 'x' + b.len, digits(a.len) + ' × ' + digits(b.len)];
  }
  if(isF(a) || isF(b)) return isF(b) ? ['frac-div', isF(a) ? '분수 ÷ 분수' : '자연수 ÷ 분수'] : ['frac-div-whole', '분수 ÷ 자연수'];
  if(a.k === 'd' || b.k === 'd') return b.k === 'd' ? ['dec-div', '소수 ÷ 소수'] : ['dec-div-whole', '소수 ÷ 자연수'];
  if(b.v <= 9 && a.v / b.v <= 9) return ['div-table', '곱셈구구로 나누기'];
  return ['div-' + a.len + 'x' + b.len, digits(a.len) + ' ÷ ' + digits(b.len)];
}
/* 글로 묻는 유형: [유형, 이름, 알아보는 글]. 위에서부터 먼저 맞는 것 */
const TEXT = [
  ['mix-add-mul', '덧셈과 곱셈이 섞인 식', /^계산해 보세요\.\s*\d+ \+ \d+ × \d+$|낱개 연필이/],
  ['mix-paren', '괄호가 있는 식', /^계산해 보세요\.\s*\d+ × \(\d+ \+ \d+\)$|오전 체험에/],
  ['mix-div', '나눗셈·곱셈·덧셈이 섞인 식', /^계산해 보세요\.\s*\d+ ÷ \d+ \+ \d+ × \d+$|꽃 \d+송이를/],
  ['mix-etc', '여러 연산이 섞인 식', /^계산해 보세요\.\s*[\d\s+\-−×÷()]+$/],
  ['div-rest', '나눗셈의 나머지 구하기', /나머지를 구하세요/],
  ['div-quot', '나눗셈의 몫 구하기', /÷.*몫을 구하세요/],
  ['big-place', '큰 수의 자릿값', /자리 숫자는 무엇/],
  ['big-times', '10배·100배 하기', /의 \d+배는 얼마/],
  ['seq', '규칙을 찾아 몇 번째 수 구하기', /규칙을 찾아 \d+번째/],
  ['pair-rule', '표에서 두 수 사이의 규칙 찾기', /○와 △ 사이의 규칙/],
  ['ang-line', '한 직선을 이루는 각', /한 직선을 이루는/],
  ['ang-iso', '이등변삼각형의 밑각', /이등변삼각형의 꼭지각/],
  ['tri-kind', '각으로 삼각형 알아보기', /인 삼각형에 대한 설명/],
  ['ang-tri', '삼각형의 나머지 한 각', /삼각형의 두 각이/],
  ['ang-quad', '사각형의 나머지 한 각', /사각형의 세 각이/],
  ['ang-read', '각도기로 각 재기', /각도기로 잰/],
  ['para-ang', '평행사변형의 이웃한 각', /평행사변형의 한 각이/],
  ['quad-prop', '여러 가지 사각형의 성질', /(사변형|사각형|사다리꼴|마름모)에 항상 알맞은/],
  ['diag', '대각선 알기', /대각선에 대한 설명/],
  ['poly-side', '정다각형의 변', /한 변의 길이가 \d+cm입니다|모든 변의 길이의 합/],
  ['poly-name', '정다각형의 이름', /같은 도형의 이름은/],
  ['shape-angle', '도형에서 직각 찾기', /직각은 모두 몇 개/],
  ['shape-side', '도형의 변의 수', /변[은이] 모두 몇 개/],
  ['len-conv', '길이 단위 바꾸기', /(cm|km) \d+ ?(mm|m)[는은] 몇/],
  ['time-conv', '시간 단위 바꾸기', /분 \d+초[는은] 몇 초/],
  ['kg-conv', '무게 단위 바꾸기', /kg \d+ ?g ?[은는] 몇/],
  ['l-conv', '들이 단위 바꾸기', /L \d+ ?mL ?[은는] 몇/],
  ['gauge', '눈금 읽기', /눈금을 읽어/],
  ['frac-part', '전체에 대한 부분을 분수로 나타내기', /전체를 똑같이/],
  ['dec-tenth', '1/10이 몇 개인 소수', /1\/10 ?이 \d+개/],
  ['frac-of', '전체의 분수만큼 구하기', /\d+개의 \d+\/\d+[은는]/],
  ['frac-cmp', '분수의 크기 비교', /가장 큰 분수/],
  ['frac-imp', '대분수를 가분수로 바꾸기', /가분수로 나타내/],
  ['table-max', '표에서 가장 많은 것 찾기', /표를 보고[\s\S]*가장 많은/],
  ['table-sum', '표에서 전체 수 구하기', /표를 보고[\s\S]*모두 몇 명/],
  ['graph', '막대그래프 읽기', /막대그래프(에서|.*차)/],
  ['mean', '평균 구하기', /평균을 구하세요/],
  ['prob', '일이 일어날 가능성', /가능성을 수로/],
  ['divisors', '약수의 개수', /약수는 모두 몇 개/],
  ['gcd', '최대공약수 구하기', /최대공약수를 구하/],
  ['lcm', '최소공배수 구하기', /최소공배수를 구하/],
  ['frac-red', '기약분수로 나타내기(약분)', /기약분수로 나타내/],
  ['frac-com', '통분할 때 공통분모 찾기', /공통분모로/],
  ['box-edge', '직육면체의 모서리 길이의 합', /모든 모서리 ?의? ?길이의 합/],
  ['box-area', '직육면체의 겉넓이', /직육면체의 겉넓이/],
  ['box-vol', '직육면체의 부피', /직육면체의 부피/],
  ['circle-area', '원의 넓이', /원의 넓이는/],
  ['circle-len', '원의 둘레(원주)', /원의 둘레는/],
  ['circle-dia', '반지름으로 지름 구하기', /원의 지름은/],
  ['circle-rad', '지름으로 반지름 구하기', /원의 반지름은/],
  ['area-rect', '직사각형의 넓이', /직사각형의 넓이/],
  ['peri-rect', '직사각형의 둘레', /직사각형의 둘레/],
  ['area-grid', '모눈 위 도형의 넓이', /색칠한 도형의 넓이/],
  ['area-para', '평행사변형의 넓이', /평행사변형의 넓이/],
  ['area-trap', '사다리꼴의 넓이', /사다리꼴의 넓이/],
  ['area-rhom', '마름모의 넓이', /마름모의 넓이/],
  ['area-tri', '삼각형의 넓이', /삼각형의 넓이/],
  ['round', '올림·버림·반올림', /(올림|버림)하여/],
  ['range', '수의 범위(이상·이하·초과·미만)', /수의 범위에/],
  ['cong-ang', '합동인 도형의 대응각', /합동.*각(이|은)|합동[\s\S]*표시한 각/],
  ['cong-side', '합동인 도형의 대응변', /합동.*변(이|은)|합동[\s\S]*표시한 변/],
  ['sym-axis', '선대칭도형의 대칭축', /대칭축은/],
  ['box-count', '직육면체의 면·모서리·꼭짓점', /직육면체/],
  ['prism-face', '각기둥·각뿔의 면의 수', /각(기둥|뿔)의 면은/],
  ['prism-edge', '각기둥·각뿔의 모서리의 수', /각(기둥|뿔)의 모서리는/],
  ['prism-vert', '각기둥·각뿔의 꼭짓점의 수', /각(기둥|뿔)의 꼭짓점은/],
  ['round-face', '원기둥·원뿔·구의 면', /(원기둥|원뿔|구)의 (밑면|옆면)/],
  ['ratio-simple', '가장 간단한 자연수의 비', /간단한 자연수의 비/],
  ['percent', '백분율로 구하기', /%는 얼마/],
  ['prop', '비례식에서 □ 구하기', /비례식/],
  ['prop-div', '비례배분', /나눌 때, (앞|뒤)의 몫/]
];
const LABEL = {};
TEXT.forEach(([id, l]) => { LABEL[id] = l; });

/* 문제 글 → {key, unit, id, label}. 모르는 글이면 null */
function classify(q, u){
  const t = String(q || '').replace(/\r/g, '').trim(), unit = unitKey(u);
  if(!t) return null;
  let hit = null;
  for(const [r, f] of EXPR){ const m = r.exec(t); if(m){ hit = calcType(...f(m), unit); break; } }
  if(!hit){ const x = TEXT.find(r => r[2].test(t)); hit = x && [x[0], x[1]]; }
  return hit ? {key: unit + '|' + hit[0], unit, id: hit[0], label: hit[1]} : null;
}

/* 만들 수 있는 유형 표: {열쇠: 이름} + 유형마다 나오는 단원. 문제 은행에서 뽑아 한 번만 만든다 */
let table = null;
function types(){
  if(table) return table;
  const Q = bank();
  if(!Q) return {label: {}, units: {}};
  const t = {label: {}, units: {}};
  Q.curriculum().forEach(s => s.units.forEach(x => {
    if(!x.supported) return;
    for(let i = 0; i < 90; i++){
      const q = Q.makeQuestion({grade: s.grade, term: s.term, unitNos: [x.no], tier: 1 + i % 3, seed: 'types:' + i, contextMode: 'plain', responseMode: 'choice'}), c = q && classify(q.q, q.unit);
      if(!c || t.label[c.key]) continue;
      t.label[c.key] = c.label;
      (t.units[c.id] = t.units[c.id] || []).push(c.unit);
    }
  }));
  return (table = t);
}
/* 열쇠 → {unit, id, label, unitLabel}. 이름은 문제 은행에서 찾는다 */
function info(key){
  const [unit, id] = String(key).split('|'), T = types(), p = unit.split('-').map(Number), Q = bank();
  const sem = Q && Q.curriculum().find(s => s.grade === p[0] && s.term === p[1]), un = sem && sem.units.find(x => x.no === p[2]);
  return {key, unit, id, label: T.label[key] || LABEL[id] || (T.units[id] || []).map(u => T.label[u + '|' + id])[0] || '그 밖의 문제', unitLabel: un ? unit.slice(0, 3) + ' ' + un.name : unit};
}
/* 쌍둥이 문제 만들기. opt = {count, avoid:[문제 글], seed, tier, word}
   같은 단원에서 먼저 만들고, 그 단원이 못 만드는 유형(그림 문제)은 같은 유형을 내는 다른 단원에서 빌린다. 다른 유형으로 대신하지 않는다 */
function twins(key, opt){
  opt = opt || {};
  const Q = bank(), [unit, id] = String(key).split('|'), out = [];
  if(!Q || !id) return out;
  const T = types(), units = [unit, ...(T.units[id] || []).filter(u => u !== unit)].filter(u => T.label[u + '|' + id]).slice(0, 2);
  const seen = new Set((opt.avoid || []).map(norm)), want = opt.count || 3, seed = opt.seed == null ? Math.random() : opt.seed;
  for(const u of units){
    const [g, t, no] = u.split('-').map(Number);
    for(let i = 0; i < 260 && out.length < want; i++){
      const q = Q.makeQuestion({grade: g, term: t, unitNos: [no], tier: opt.tier || 1 + i % 3, seed: seed + ':' + key + ':' + i, contextMode: opt.word ? 'word' : 'plain', responseMode: 'choice'}), c = q && classify(q.q, q.unit);
      // 「가장 큰 분수는?」은 문제 글이 늘 같고 보기가 문제이므로 보기까지 견준다
      const me = q && norm(id === 'frac-cmp' ? q.q + [...q.options].sort().join() : q.q);
      if(!c || c.id !== id || seen.has(me)) continue;
      seen.add(me);
      out.push(q);
    }
    if(out.length) break;
  }
  return out;
}
const norm = s => String(s).replace(/\s+/g, ' ').trim();

/* 풀이 기록에서 유형별 결과. rows = [{q, u, ok}] 오래된 것부터.
   s = 마지막에 이어서 맞힌 수. 틀린 뒤 두 번 이어 맞히면 다시 익힌 것으로 본다(need 가 거짓) */
function tally(rows){
  const out = {};
  (rows || []).forEach(r => {
    const c = classify(r.q, r.u);
    if(!c || !c.unit) return;
    const x = out[c.key] || (out[c.key] = {n: 0, ok: 0, s: 0});
    x.n++;
    if(r.ok){ x.ok++; x.s++; } else x.s = 0;
  });
  return out;
}
const need = x => !!x && x.n > x.ok && x.s < 2;

return {unitKey, classify, types, info, twins, tally, need};
});
