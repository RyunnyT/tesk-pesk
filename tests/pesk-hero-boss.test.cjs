// 🗿 용사에서 잡는 우리 반 보스: node tests/pesk-hero-boss.test.cjs
const test = require('node:test'), assert = require('node:assert/strict');
global.window = global;
const M = require('../rpg-monsters.js'), RPG = M && M.bossState ? M : global.RPG;
const B = require('../shared/pesk-hero-boss.js'), P = require('../shared/pesk-progression.js');
const PG = P.pickQuests ? P : global.PeskProgress;
const D = '2026-12-23', cfg = (o) => RPG.normalizeBoss(Object.assign({enabled: true, roundId: 'b1', maxHp: 3000, tiered: true}, o));
const at = (o) => Object.assign({id: 'b1|' + D, round: 'b1', day: D, dmg: 90, lv: 5}, o);
const run = (c, all, num, a, today) => B.apply(RPG, c, RPG.bossState(c, all, [], today || D), all[num] || {}, a, today || D);

test('서른 명이 한 번씩 때리면 반 체력이 그만큼 줄고, 같은 결과를 또 보내도 한 번만', () => {
  const c = cfg(), all = {};
  for(let n = 1; n <= 30; n++) all[n] = run(c, all, n, at()).record;
  assert.equal(RPG.bossState(c, all, [], D).hp, 300);
  const again = run(c, all, 7, at({dmg: 500}));
  assert.equal(again.status, 'dup'); assert.equal(again.record.boss.dmg, 90);
});
test('끊겼다가 다음 날 온 결과: 어제·오늘 모두 참여일로', () => {
  const c = cfg(), all = {};
  all[1] = run(c, all, 1, at({day: '2026-12-22'})).record;
  all[1] = run(c, all, 1, at()).record;
  assert.deepEqual(all[1].boss.days, ['2026-12-22', D]); assert.equal(all[1].boss.dmg, 180); assert.equal(all[1].boss.day, D);
});
test('마감: 마감날 싸운 것은 늦게 와도 더하고, 지난 뒤 싸운 것·지난 판·미래 날짜는 버린다', () => {
  const c = cfg({deadline: '2026-12-22'});
  assert.equal(run(c, {}, 1, at({day: '2026-12-22'})).status, 'added');
  assert.equal(run(c, {}, 1, at()).status, 'expired');
  assert.equal(run(cfg(), {}, 1, at({round: 'old'})).status, 'expired');
  assert.equal(run(cfg(), {}, 1, at({day: '2027-01-01'})).status, 'expired');
});
test('터무니없는 피해는 그 레벨의 최대까지만, 판이 바뀌면 0부터(지난 판 참여일은 남김)', () => {
  assert.equal(run(cfg(), {}, 1, at({dmg: 99999, lv: 1})).record.boss.dmg, B.maxDamage(1));
  assert.equal(B.maxDamage(1), 216);
  const all = {1: {xp: 5, boss: {roundId: 'b0', dmg: 700, days: ['2026-12-01', '2026-12-02']}}}, r = run(cfg(), all, 1, at()).record;
  assert.equal(r.boss.dmg, 90); assert.equal(r.boss.prevDays, 2); assert.equal(r.xp, 5);
});
test('게임에 주는 정보와 추천 체력', () => {
  const c = cfg(), all = {}; all[1] = run(c, all, 1, at()).record; all[2] = run(c, all, 2, at({day: '2026-12-22'})).record;
  const i = B.info(RPG, RPG.bossState(c, all, [], D), all, 1, D);
  assert.equal(i.today, 1); assert.equal(i.joined, 2); assert.equal(i.hp, 2820); assert.deepEqual(i.usedDays, [D]);
  assert.deepEqual(B.info(RPG, null, {}, 1, D), {on: false});
  assert.ok(B.suggestHp(30, 10, 5) > B.suggestHp(30, 1, 5)); assert.equal(B.suggestHp(30, 10, 5), 17000);
});
test('모험을 닫은 반: 모험으로만 할 수 있는 주간 퀘스트는 나오지 않는다', () => {
  for(let n = 1; n <= 30; n++){
    const q = PG.pickQuests({pinned: ['adv_days']}, '2026-12-21', String(n), {literacy: true, boss: true, noHunt: true}).map(x => x.id);
    assert.ok(q.length === 3 && !q.some(x => ['unit', 'revenge', 'adv_days', 'acc_days'].includes(x)));
  }
});
