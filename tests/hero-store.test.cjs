// 🗡️ 「내가 용사일까?」(베타) 서버 저장 검사: node tests/hero-store.test.cjs
// 가짜 서버(규칙: rev 는 처음 1, 그 뒤 정확히 1씩)로 열기·올리기·두 기기 충돌·합치기를 본다.
const test = require('node:test'), assert = require('node:assert/strict');
require('../shared/hero-analytics.js');
globalThis.HeroAnalytics = require('../shared/hero-analytics.js');
require('../shared/pesk-hero-store.js');
const S = globalThis.PeskHeroStore;
const NOW = Date.parse('2026-12-10T09:00:00+09:00');

function memStorage(init){
  const m = new Map(Object.entries(init || {}));
  return {getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m};
}
function fakeServer(){
  const docs = new Map();
  const api = {
    _db: {},
    _fsDoc: (_db, ...p) => p.join('/'),
    _fsCollection: (_db, ...p) => p.join('/'),
    _fsGetDoc: async path => ({exists: () => docs.has(path), data: () => docs.get(path)}),
    _fsSetDoc: async (path, body) => {
      const cur = docs.get(path);
      if(!cur ? body.rev !== 1 : body.rev !== cur.rev + 1) throw new Error('PERMISSION_DENIED');
      docs.set(path, JSON.parse(JSON.stringify(body)));
    },
    _fsGetDocs: async col => ({docs: [...docs.keys()].filter(k => k.startsWith(col + '/')).map(k => ({id: k.slice(col.length + 1), data: () => docs.get(k)}))}),
    _fsDeleteDoc: async path => { docs.delete(path); }
  };
  return {api, docs};
}
const gameSave = solved => JSON.stringify({solved, lv: 3, name: '별이', job: 'mage'});
const gameLog = rows => JSON.stringify({v: 1, recent: rows, agg: {}, miss: {}});
const row = (d, ok, q) => ({d, p: 1, u: '분수의 덧셈', k: 'math', ok, t: 6, re: 0, q: q || 'q-' + d + '-' + ok, a: '3'});

test('처음 연결: 기기에만 있던 진행·기록이 세 문서로 올라가고 요약이 붙는다', async () => {
  const {api, docs} = fakeServer();
  const ls = memStorage({'hero-v1@r-1': gameSave(5), 'hero-log@r-1': gameLog([row('2026-12-09', 1), row('2026-12-09', 0)]),
    'hero-data@r-1': JSON.stringify({v: 1, rows: [{ts: '2026-12-09 10:00:00', d: '2026-12-09', m: 'hunt', tr: 1, u: '분수의 덧셈', ok: 1, t: 5}], agg: {}})});
  const st = S.create(api, 'r', 1, {prof: 'r-1', storage: ls, now: () => NOW});
  assert.equal((await st.prepare()).from, 'local');
  assert.equal(await st.flush(false), 'saved');
  const log = docs.get('classrooms/r/data/hero-log/students/1');
  assert.equal(log.rev, 1);
  assert.equal(log.sum.n, 2); assert.equal(log.sum.ok, 1); assert.equal(log.sum.nick, '별이');
  assert.deepEqual(log.sum.tiers['1'], {n: 1, ok: 1, t: 5});
  assert.ok(docs.get('classrooms/r/data/hero-data/students/1'));
  assert.equal(docs.get('classrooms/r/data/hero-save/students/1').solved, 5);
  assert.equal(await st.flush(false), 'same', '바뀐 게 없으면 다시 올리지 않음');
});

test('다른 기기에서 열면 서버 진행을 받아 온다', async () => {
  const {api} = fakeServer();
  const a = memStorage({'hero-v1@r-1': gameSave(7), 'hero-log@r-1': gameLog([row('2026-12-09', 1)])});
  await S.create(api, 'r', 1, {prof: 'r-1', storage: a, now: () => NOW}).flush(true);
  const b = memStorage();
  const pick = await S.create(api, 'r', 1, {prof: 'r-1', storage: b, now: () => NOW}).prepare();
  assert.equal(pick.from, 'server');
  assert.equal(JSON.parse(b.getItem('hero-v1@r-1')).solved, 7);
});

test('두 기기에서 따로 했으면: 더 많이 맞힌 진행 + 학습 기록은 합침', async () => {
  const {api} = fakeServer();
  const a = memStorage({'hero-v1@r-1': gameSave(3), 'hero-log@r-1': gameLog([row('2026-12-08', 1)])});
  const sa = S.create(api, 'r', 1, {prof: 'r-1', storage: a, now: () => NOW});
  await sa.prepare(); await sa.flush(false);
  const b = memStorage();
  const sb = S.create(api, 'r', 1, {prof: 'r-1', storage: b, now: () => NOW});
  await sb.prepare();
  // B 에서 더 하고 올림
  b.setItem('hero-v1@r-1', gameSave(9)); b.setItem('hero-log@r-1', gameLog([row('2026-12-08', 1), row('2026-12-09', 0)]));
  assert.equal(await sb.flush(false), 'saved');
  // A 도 따로 더 함 → 올리면 충돌
  a.setItem('hero-v1@r-1', gameSave(4)); a.setItem('hero-log@r-1', gameLog([row('2026-12-08', 1), row('2026-12-10', 1)]));
  let conflict = null;
  const sa2 = S.create(api, 'r', 1, {prof: 'r-1', storage: a, now: () => NOW, onConflict: c => { conflict = c; }});
  assert.equal(await sa2.flush(false), 'conflict');
  assert.ok(conflict);
  // 다시 열면 고르기: 서버(9개)가 이김, 기록은 세 줄로 합쳐짐
  const pick = await S.create(api, 'r', 1, {prof: 'r-1', storage: a, now: () => NOW}).prepare();
  assert.equal(pick.from, 'server'); assert.match(pick.note, /9개/);
  assert.equal(JSON.parse(a.getItem('hero-log@r-1')).recent.length, 3);
});

test('문제 기록이 너무 크면 서버 사본만 줄인다', () => {
  const rows = Array.from({length: 1500}, (_, i) => ({ts: '2026-12-01 10:' + String(i).padStart(4, '0'), d: '2026-12-01', m: 'hunt', u: '단원', ok: i % 2, t: 4,
    q: '아주 긴 문제 글 '.repeat(40) + i}));
  const data = {v: 1, rows, agg: {}};
  const c = S.compactData(data, NOW);
  assert.ok(new TextEncoder().encode(JSON.stringify(c)).length <= S.MAX_BYTES);
  assert.equal(data.rows.length, 1500, '기기 원본은 그대로');
  const folded = Object.values(c.agg).reduce((s, g) => s + g.n, 0);
  assert.equal(c.rows.length + folded, 1500, '줄인 줄은 합계로 남는다');
});

test('선생님: 반 요약 읽기·학생 원본 읽기·지우기', async () => {
  const {api} = fakeServer();
  for(const n of [1, 2]){
    const ls = memStorage({['hero-v1@r-' + n]: gameSave(n), ['hero-log@r-' + n]: gameLog([row('2026-12-09', 1)])});
    await S.create(api, 'r', n, {prof: 'r-' + n, storage: ls, now: () => NOW}).flush(true);
  }
  const cls = await S.loadClass(api, 'r');
  assert.deepEqual(Object.keys(cls).sort(), ['1', '2']);
  assert.equal(cls['1'].n, 1);
  const one = await S.loadStudent(api, 'r', 2);
  assert.equal(one.log.recent.length, 1); assert.equal(one.data, null);
  assert.equal(await S.eraseClass(api, 'r'), 4);
});
