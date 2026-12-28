/* 🪙 메소 → 용사 게임 금화 (2026-12-28 선생님 결정)
   · 메소 1,000 → 금화 800. 반대(금화 → 메소)는 없다: 되돌리는 함수를 만들지 않는다.
   · 영수증은 누적값 하나: 아바타 기록의 heroGold = {m 지금까지 낸 메소, g 지금까지 받은 금화, n 번수, log 최근 20줄}.
     메소를 빼는 것과 g 를 늘리는 것은 한 거래(트랜잭션)로 묶는다(pesk.html heroGoldBuy).
     게임은 자기 저장의 pkGold(이미 받은 누적 금화)와 g 의 차이만 금화에 더한다(hero-hunt/src/75-gold.js).
     그래서 인터넷이 끊기거나 다른 기기에서 이어 해도 메소만 빠지거나 금화가 두 번 들어오지 않는다.
   순수한 계산만 있다(화면·서버 모름) → tests/hero-gold.test.cjs */
(function (root) {
  'use strict';
  const RATE = 80, STEP = 10, LOG_MAX = 20;
  const int = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

  /* 메소 m 을 내면 받는 금화. 10 단위로만 바꿔서 끝수가 생기지 않는다 */
  function quote(m) { return Math.floor(int(m) * RATE / 100); }
  /* 바꿀 수 있는 가장 큰 메소 */
  function most(points) { return Math.floor(int(points) / STEP) * STEP; }
  /* 용사를 켠 반에서 기본으로 켜져 있고, 선생님이 끌 수 있다 */
  function isOn(features) { const f = features || {}; return f.heroBeta === true && f.heroGold !== false; }
  function read(rec) {
    const r = rec && typeof rec === 'object' ? rec : {};
    return { m: int(r.m), g: int(r.g), n: int(r.n), log: Array.isArray(r.log) ? r.log.slice(-LOG_MAX) : [] };
  }
  /* 한 번 바꾸기. points = 서버의 메소, rec = 서버의 heroGold. id 가 이미 적혀 있으면 다시 빼지 않는다 */
  function exchange(points, rec, amount, id, at) {
    const r = read(rec), have = Math.max(0, Math.floor(Number(points) || 0)), m = Number(amount);
    if (id && r.log.some(x => x.id === id)) return { points: have, rec: r, m: 0, g: 0, again: true };
    if (!Number.isInteger(m) || m < STEP || m % STEP) throw new Error('BAD_AMOUNT');
    if (m > have) throw new Error('INSUFFICIENT_BALANCE:' + have);
    const g = quote(m);
    return {
      points: have - m, m, g,
      rec: { m: r.m + m, g: r.g + g, n: r.n + 1, log: r.log.concat({ id: String(id || ''), at: Number(at) || 0, m, g }).slice(-LOG_MAX) }
    };
  }
  /* 선생님 화면: 반 전체가 바꾼 양, 많이 바꾼 순서 */
  function classList(avatars, students) {
    const all = avatars || {};
    return (students || []).map(s => {
      const r = read((all[s.num] || all[String(s.num)] || {}).heroGold), last = r.log[r.log.length - 1];
      return { num: s.num, name: s.name || '', m: r.m, g: r.g, n: r.n, at: last ? last.at : 0 };
    }).filter(x => x.n).sort((a, b) => b.m - a.m || a.num - b.num);
  }

  const api = { RATE, STEP, quote, most, isOn, read, exchange, classList };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HeroGold = api;
})(typeof window !== 'undefined' ? window : globalThis);
