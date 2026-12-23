// 🗡️ 「내가 용사일까?」 학습 기록 분석 검사: node tests/hero-analytics.test.cjs
const test = require('node:test'), assert = require('node:assert/strict');
const H = require('../shared/hero-analytics.js');
const NOW = Date.parse('2026-12-10T09:00:00+09:00');
const D = n => H.ymd(NOW - n * 864e5);
const rows = (u, d, n, okN, t, k) => Array.from({length: n}, (_, i) => ({d, p: 2, u, k: k || 'math', ok: i < okN ? 1 : 0, t: t == null ? 6 : t, re: 0, q: u + '-' + d + '-' + i, a: String(i)}));

test('요약: 단원·종류·날짜·월·빠른 답·난이도·진행', () => {
  const log = {recent: [...rows('분수', D(1), 4, 3), ...rows('글 읽기', D(2), 2, 2, 20, 'read'), ...rows('분수', D(1), 2, 0, 1)],
    agg: {x: {d: D(200), p: 1, u: '약수', k: 'math', n: 10, ok: 5, t: 60}},
    miss: {'1/2+1/3': {a: '5/6', u: '분수', n: 3, fix: 0}, '고친 문제': {a: '1', u: '분수', n: 5, fix: 1}}};
  const data = {rows: [{m: 'hunt', tr: 0, ok: 1, t: 4}, {m: 'hunt', tr: 2, ok: 0, t: 9}, {m: 'boss', bs: 3, ok: 1, t: 30}, {m: 'forge', ok: 1}]};
  const s = H.summary(log, {lv: 6, solved: 40, name: '별이', job: 'mage', round: 2}, data, NOW);
  assert.equal(s.n, 18); assert.equal(s.ok, 10);
  assert.deepEqual([s.units['분수'].n, s.units['분수'].ok], [6, 3]);
  assert.equal(s.kinds.read.n, 2);
  assert.equal(s.days[D(200)], undefined, '120일 넘은 날은 날짜 칸에 없음');
  assert.equal(s.months[D(200).slice(0, 7)].n, 10, '월 칸에는 남음');
  assert.deepEqual(s.fast, {n: 2, ok: 0});
  assert.equal(s.tiers['2'].n, 1); assert.equal(s.boss['3'].ok, 1);
  assert.equal(s.miss.length, 1, '다시 맞힌 문제는 빠짐');
  // 진도는 12부 기준: 장면 기록이 없으면 옛 2부 → 3부
  assert.equal(s.part, 3); assert.equal(s.lv, 6); assert.equal(s.nick, '별이');
  assert.ok(JSON.stringify(s).length < 20000, '요약은 작게');
});

test('주 시작(월요일)과 최근 2주 비교', () => {
  assert.equal(H.weekOf('2026-12-10'), '2026-12-07');
  assert.equal(H.weekOf('2026-12-07'), '2026-12-07');
  const days = {};
  days[D(3)] = {n: 10, ok: 4}; days[D(20)] = {n: 10, ok: 9};
  const t = H.trend({days}, NOW);
  assert.equal(t.rate, 40); assert.equal(t.prevRate, 90); assert.equal(t.diff, -50);
  const w = H.weeks(days, NOW, 4);
  assert.equal(w.length, 4); assert.equal(w[3].week, '2026-12-07');
});

test('도움 신호: 정답률 낮음·최근 떨어짐·한동안 안 함·너무 빨리 답함', () => {
  const days = {}; days[D(10)] = {n: 12, ok: 3}; days[D(20)] = {n: 12, ok: 12};
  const f = H.flags({n: 30, ok: 12, last: D(10), days, fast: {n: 12, ok: 2}}, NOW).map(x => x.id);
  assert.deepEqual(f.sort(), ['drop', 'guess', 'idle', 'low']);
  assert.deepEqual(H.flags({n: 30, ok: 27, last: D(0), days: {}, fast: {n: 0, ok: 0}}, NOW), []);
});

test('반 전체: 약한 단원·자주 틀린 문제(여러 학생)·도움이 필요한 학생', () => {
  const mk = (okFrac, lastAgo) => H.summary({recent: [...rows('분수', D(lastAgo), 20, Math.round(20 * okFrac)), ...rows('도형', D(lastAgo), 10, 9)], agg: {},
    miss: {'1/2+1/3': {a: '5/6', u: '분수', n: 2, fix: 0}}}, {lv: 3}, null, NOW);
  const rep = H.classReport({1: mk(0.3, 1), 2: mk(0.5, 1), 3: mk(0.9, 9)}, [{num: 1, name: '김하나'}, {num: 2, name: '이두리'}, {num: 3, name: '박세찬'}, {num: 4, name: '최네모'}], NOW);
  assert.equal(rep.total, 4); assert.equal(rep.played, 3);
  assert.equal(rep.weakUnits[0].u, '분수');
  assert.equal(rep.weakUnits[0].kids, 3);
  assert.ok(!rep.weakUnits.some(u => u.u === '도형'));
  assert.equal(rep.miss[0].kids, 3);
  assert.equal(rep.help[0].num, '1');
  assert.ok(rep.help.find(s => s.num === '3').flags.some(f => f.id === 'idle'));
  assert.equal(rep.students.find(s => s.num === '4').played, false);
});

test('학생 카드: 강한/약한 단원과 최근 틀린 문제', () => {
  const log = {recent: [...rows('분수', D(1), 10, 3), ...rows('도형', D(1), 10, 9)], agg: {}, miss: {}};
  const r = H.studentReport(H.summary(log, null, null, NOW), log, null, NOW);
  assert.equal(r.weak[0].u, '분수'); assert.equal(r.strong[0].u, '도형');
  assert.equal(r.wrong.length, 8);
});

test('AI: 가명만 보내고, 근거 없는 항목·진단 표현은 버린다', () => {
  const s1 = H.summary({recent: rows('분수', D(1), 20, 5), agg: {}, miss: {}}, {name: '김하나별명'}, null, NOW);
  const rep = H.classReport({3: s1}, [{num: 3, name: '김하나'}], NOW);
  const packet = H.AI.classPacket(rep), text = JSON.stringify(H.AI.prompt(packet));
  assert.ok(!text.includes('김하나'), '이름·게임 별명은 보내지 않음');
  assert.ok(text.includes('학생 03'));
  const out = H.AI.validate(JSON.stringify({version: 1,
    overview: [{evidenceIds: ['meta.class'], text: '분수 단원을 어려워해요.'}],
    focus: [{evidenceIds: ['없는근거'], text: '근거 없음'}, {evidenceIds: ['unit.1'], text: '분수를 다시 다뤄요.'}],
    students: [{evidenceIds: ['student.3'], text: '학생 03 은 ADHD 같아요.'}, {evidenceIds: ['student.3'], text: '학생 03 과 먼저 이야기해 보세요.'}],
    next: [], limits: []}), packet);
  assert.equal(out.focus.length, 1); assert.equal(out.students.length, 1); assert.equal(out.dropped, 2);
  assert.equal(out.limits.length, 1, '한계는 늘 하나 이상');
  assert.equal(H.AI.named(out.students[0].text, [{num: 3, name: '김하나'}]), '김하나(3번)과 먼저 이야기해 보세요.');
  assert.equal(H.AI.named('어려워하는 학생 03명, 학생 03 은 다시', [{num: 3, name: '김하나'}]), '어려워하는 학생 03명, 김하나(3번)은 다시', '인원수는 이름으로 바꾸지 않음');
  const sp = H.AI.prompt(H.AI.studentPacket(H.studentReport(s1, null, null, NOW)));
  assert.match(sp.system, /focus 3, next 3, limits 2/);
});

test('요약: 진도는 읽은 이야기 장면의 부 번호(12부)', () => {
  const s = H.summary({recent: [{d: '2026-12-22', p: 4, u: 'x', k: 'eng', ok: 1, t: 0}], agg: {}}, {lv: 13, sr: {'s1-1': {ok: 3}, 's8-2': {ok: 2}}}, null);
  assert.equal(s.part, 8);
});
