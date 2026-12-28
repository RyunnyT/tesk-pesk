const test = require('node:test'), assert = require('node:assert/strict');
const G = require('../shared/hero-gold.js');

test('메소 1,000은 금화 800이 되고, 되돌리는 길은 없다', () => {
  assert.equal(G.quote(1000), 800); assert.equal(G.quote(10), 8);
  assert.equal(Object.keys(G).some(k => /back|refund|toMeso|sell/i.test(k)), false);
});
test('메소가 빠지는 만큼만 누적 금화가 는다', () => {
  const a = G.exchange(1234, null, 1000, 'a', 1);
  assert.deepEqual([a.points, a.m, a.g, a.rec.m, a.rec.g, a.rec.n], [234, 1000, 800, 1000, 800, 1]);
  const b = G.exchange(a.points, a.rec, 230, 'b', 2);
  assert.deepEqual([b.points, b.rec.m, b.rec.g, b.rec.n], [4, 1230, 984, 2]);
});
test('같은 요청이 두 번 와도 한 번만 바꾼다', () => {
  const a = G.exchange(1000, null, 500, 'x', 1), b = G.exchange(a.points, a.rec, 500, 'x', 2);
  assert.equal(b.again, true); assert.equal(b.points, 500); assert.equal(b.rec.g, 400);
});
test('가진 것보다 많거나, 0·음수·끝수 있는 양은 거절한다', () => {
  assert.throws(() => G.exchange(100, null, 110, 'a'), /INSUFFICIENT_BALANCE:100/);
  for (const m of [0, -100, 15, 5, 10.5, NaN, '많이', Infinity]) assert.throws(() => G.exchange(1000, null, m, 'a'), /BAD_AMOUNT/, String(m));
  assert.equal(G.most(1239), 1230); assert.equal(G.most(-5), 0);
});
test('기록 줄은 20개까지만 남고 누적은 그대로다', () => {
  let p = 10000, r = null;
  for (let i = 0; i < 30; i++) { const x = G.exchange(p, r, 100, 'k' + i, i); p = x.points; r = x.rec; }
  assert.equal(r.log.length, 20); assert.equal(r.m, 3000); assert.equal(r.g, 2400); assert.equal(p, 7000);
});
test('용사를 켠 반에서만, 선생님이 끄지 않았을 때만 열린다', () => {
  assert.equal(G.isOn({}), false); assert.equal(G.isOn({ heroBeta: true }), true); assert.equal(G.isOn({ heroBeta: true, heroGold: false }), false);
});
test('선생님 목록은 바꾼 학생만 많이 바꾼 순서로', () => {
  const L = G.classList({ 1: { heroGold: { m: 100, g: 80, n: 1, log: [{ at: 5 }] } }, 2: { heroGold: { m: 300, g: 240, n: 2 } }, 3: {} }, [{ num: 1, name: '가' }, { num: 2, name: '나' }, { num: 3, name: '다' }]);
  assert.deepEqual(L.map(x => [x.num, x.m, x.at]), [[2, 300, 0], [1, 100, 5]]);
});
