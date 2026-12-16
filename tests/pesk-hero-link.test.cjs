// 🔗 Pesk ↔ 용사 아이템 1대1 연결 검사: node tests/pesk-hero-link.test.cjs
// 짝 표가 양쪽 카탈로그에 실제로 있는 id 만 쓰는지, 꾸러미·되돌리기가 맞는지 본다.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), vm = require('node:vm');
const L = require('../shared/pesk-hero-link.js');

// Pesk 아바타 카탈로그
global.window = global;
require('../avatar-sprites.js');
try { require('../avatar-extras.js'); } catch (e) {}
try { require('../avatar-female.js'); } catch (e) {}
const M = global.AV_MANIFEST;
const peskIds = new Set(Object.values(M).flat().map(i => i.id));

// 용사 아이템 표(옆 폴더 hero-hunt 가 있을 때만)
const heroItems = path.join(__dirname, '..', '..', 'hero-hunt', 'src', '04b-items.js');
let HERO = null;
if (fs.existsSync(heroItems)) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(heroItems, 'utf8') + '\nthis.ITEMS = ITEMS;', ctx);
  HERO = ctx.ITEMS;
}

test('Pesk 쪽 id 는 모두 Pesk 카탈로그에 있다', () => {
  const ids = [...Object.keys(L.WEAPON), ...Object.keys(L.TOP_LOOK), ...Object.keys(L.HAT_GROUP), ...Object.keys(L.ROOM_ART), ...Object.values(L.HERO_TO_PESK)];
  ids.forEach(id => assert.ok(peskIds.has(id), id + ' 이(가) Pesk 에 없어요'));
});
test('Pesk 무기·윗옷·모자·방은 하나도 빠지지 않고 짝이 있다', () => {
  M.weapon.forEach(i => assert.ok(L.WEAPON[i.id], i.id));
  M.top.forEach(i => assert.ok(L.TOP_LOOK[i.id], i.id));
  M.hat.forEach(i => assert.ok(L.HAT_GROUP[i.id], i.id));
  M.room.forEach(i => assert.ok(L.ROOM_ART[i.id], i.id));
});
test('용사 쪽 id 는 모두 용사 아이템 표에 있다', { skip: !HERO && 'hero-hunt 폴더 없음' }, () => {
  Object.keys(L.HERO_TO_PESK).forEach(id => assert.ok(HERO[id], id));
  Object.values(L.TOP_LOOK).forEach(id => assert.equal(HERO[id].s, 'o', id));
  Object.values(L.KIND_ICON).forEach(id => assert.equal(HERO[id].s, 'w', id));
  // 종류 그림은 정말 그 종류 무기
  Object.entries(L.KIND_ICON).forEach(([k, id]) => assert.equal(HERO[id].kind, k));
  const arts = new Set(Object.values(HERO).filter(d => d.s === 'd').map(d => d.art));
  Object.values(L.ROOM_ART).forEach(a => assert.ok(arts.has(a), a));
});
test('짝은 서로 어긋나지 않는다: 용사 옷 → Pesk 윗옷 → 같은 용사 옷 그림', () => {
  Object.entries(L.HERO_TO_PESK).filter(([h]) => /^o_/.test(h)).forEach(([h, p]) => assert.equal(L.TOP_LOOK[p], h));
  Object.entries(L.HERO_TO_PESK).filter(([h]) => /^w_/.test(h)).forEach(([h, p]) => {
    if (HERO) assert.equal(L.WEAPON[p].kind, HERO[h].kind, h + '→' + p);
  });
});
test('꾸러미: 가진 것 + 입은 것, 아래옷·신발 막기, 펫', () => {
  const av = { owned: ['w_sword_flame', 't_leather', 'a_crown', 'r_forest', 'l_plate', 'p_cat'],
    equipped: { weapon: 'w_sword_flame', top: 't_leather', bottom: 'l_plate', shoes: 'e_boot', pet: 'p_cat', hat: null } };
  const P = L.buildPayload(av, {
    nameOf: (c, id) => ({ w_sword_flame: '불꽃 검' })[id] || id,
    powerOf: (c, id) => ({ l_plate: 3, e_boot: 2, a_crown: 2, t_leather: 3 })[id] || 1,
    pet: { id: 'p_cat_bk', n: '나비', tier: 'rare', lv: 7, stage: 2 }
  });
  assert.deepEqual(P.items.map(i => i.pid), ['a_crown', 'r_forest', 't_leather', 'w_sword_flame']);
  const w = P.items.find(i => i.pid === 'w_sword_flame');
  assert.deepEqual([w.s, w.n, w.kind, w.sp, w.icon], ['w', '불꽃 검', 'sword', 1, 'w_knight_1']);
  assert.equal(P.items.find(i => i.pid === 't_leather').look, 'o_hunter');
  assert.deepEqual(P.items.find(i => i.pid === 'a_crown').b, { exp: 6, gold: 6 });
  assert.equal(P.items.find(i => i.pid === 'r_forest').art, 'plant');
  assert.deepEqual(P.bonus, { def: 5, hp: 1 });
  assert.equal(P.pet.n, '나비'); assert.equal(P.pet.tier, 'rare');
  assert.deepEqual([P.pet.sp, P.pet.tint], ['cat', 'black']);
  M.pet.forEach(i => assert.ok(L.PET_SP[i.id], i.id + ' 펫 짝 없음'));
  if (HERO) { const pets = fs.readdirSync(path.join(__dirname, '..', '..', 'hero-hunt', 'assets', 'hd', 'pets')); Object.values(L.PET_SP).forEach(([sp]) => assert.ok(sp === 'slime' || pets.includes(sp + '.png'), sp)); }
  assert.equal(P.eqW, 'w_sword_flame'); assert.equal(P.eqO, 't_leather');
  // 코인·상점 정보는 꾸러미에 없다
  assert.ok(!('points' in P) && !('spent' in P));
});
test('용사 → Pesk: 짝은 옷장, 짝 없는 것은 장비함(등급 높은 것으로 한 번만), Pesk 에서 온 것은 무시', () => {
  const list = [
    ['w_knight_1', '강철 검', 0, 'w', 'icons/w_knight_1.png'],
    ['o_guard', '수호자의 갑옷', 2, 'o', 'icons/o_guard.png'],
    ['w_archer_1', '짧은 활', 0, 'w', 'icons/w_archer_1.png'],
    ['w_archer_1', '짧은 활', 2, 'w', 'icons/w_archer_1.png'],
    ['u_garen', '가렌의 대검', 2, 'w', 'misc/w-garen.png'],
    ['pk_w_sword', '롱소드 (Pesk)', 0, 'w', ''],
    ['c_crown', '작은 왕관', 1, 'c', 'icons/c_crown.png']
  ];
  const r = L.fromHero(list, ['w_sword'], id => peskIds.has(id));
  assert.deepEqual(r.add, ['t_chain', 'a_crown']);
  assert.deepEqual(r.gear.map(g => [g.id, g.g, g.s, g.p]), [['u_garen', 2, 'w', 'misc/w-garen.png'], ['w_archer_1', 2, 'w', 'icons/w_archer_1.png']]);
  assert.ok(r.gear.every(g => !Object.values(g).some(Array.isArray)), '배열 안 배열 없음');
  assert.equal(L.fromHero(null, null).add.length, 0);
  assert.ok(L.sameGear(r.gear, JSON.parse(JSON.stringify(r.gear))));
});

test('용사 기록 → 조각: 누적값 차이만, 한 번에 30까지, 줄어들면 안 줌', () => {
  const L = require('../shared/pesk-hero-link.js');
  let r = L.fragsFromHero({ s: 47, r: 3, b: 2 }, null);
  assert.deepStrictEqual(r.gain, { know: 4, grit: 3, brave: 6 });
  assert.deepStrictEqual(r.seen, { know: 4, grit: 3, brave: 6 });
  assert.strictEqual(L.fragsFromHero({ s: 49, r: 3, b: 2 }, r.seen).gain, null);
  r = L.fragsFromHero({ s: 60, r: 3, b: 2 }, r.seen);
  assert.deepStrictEqual(r.gain, { know: 2 });
  assert.strictEqual(L.fragsFromHero({ s: 5, r: 0, b: 0 }, r.seen).gain, null);
  const big = L.fragsFromHero({ s: 10000, r: 0, b: 0 }, {});
  assert.strictEqual(big.gain.know, 30);
  assert.strictEqual(L.fragsFromHero({ s: 10000 }, big.seen).gain.know, 30);
  assert.strictEqual(L.fragsFromHero({ s: 'x', r: -4, b: null }, {}).gain, null);
});
