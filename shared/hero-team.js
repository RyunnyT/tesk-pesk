/* 🧭 모둠 원정 (2026-12-28) — 선생님이 나눈 모둠이 한 주에 세 문(수학·영어·지문)을 함께 연다. 게임 화면은 ../hero-hunt/src/78-team.js.
   · 모둠은 pesk-features.heroTeams [{n:'1모둠', m:[번호…]}] · 내 개수는 내 기록의 exped {w: 월요일, math, eng, read} — 반 요약에도 실린다.
   · 문 하나에 필요한 정답 = 사람 수 × 10, 한 사람이 한 문에 보탤 수 있는 것은 20개까지(한 명만으로는 못 연다. 두 명부터 열린다).
   · 합칠 때는 같은 주면 큰 값만 남긴다 → 두 번 보내도, 두 기기에서 해도 늘지 않고 줄지도 않는다. */
(function(root){
'use strict';
const RULE = {per: 10, cap: 20, min: 5, maxDay: 400};
const KEYS = ['math', 'eng', 'read'];
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
function weekOf(day){
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
const count = v => Math.max(0, Math.min(RULE.maxDay, Math.floor(Number(v) || 0)));
function normalize(e){
  const v = e && typeof e === 'object' ? e : {}, out = {w: isDay(v.w) ? v.w : ''};
  KEYS.forEach(k => { out[k] = out.w ? count(v[k]) : 0; });
  return out;
}
/* 내 기록에 합치기. 이번 주 것이 아니면 바꾸지 않는다 */
function merge(record, mine, today){
  const m = normalize(mine), w = weekOf(today), old = normalize(record && record.exped);
  if(m.w !== w) return record;
  const next = {w};
  KEYS.forEach(k => { next[k] = Math.max(m[k], old.w === w ? old[k] : 0); });
  if(old.w === w && KEYS.every(k => next[k] === old[k])) return record;
  return Object.assign({}, record, {exped: next});
}
/* 모둠 목록 다듬기: 한 학생은 한 모둠에만, 두 명 이상인 모둠만 */
function teams(list){
  const seen = new Set();
  return (Array.isArray(list) ? list : []).slice(0, 12).map((t, i) => ({
    n: String((t && t.n) || (i + 1) + '모둠').slice(0, 12),
    m: (Array.isArray(t && t.m) ? t.m : []).map(Number).filter(x => Number.isInteger(x) && x > 0 && !seen.has(x) && seen.add(x)),
  })).filter(t => t.m.length >= 2);
}
function status(team, progress, today, num, mine){
  const w = weekOf(today), need = team.m.length * RULE.per, gate = {math: 0, eng: 0, read: 0};
  let my = 0, joined = 0;
  team.m.forEach(id => {
    const r = progress && (progress[id] || progress[String(id)]);
    let e = normalize(r && r.exped);
    if(e.w !== w) e = {w, math: 0, eng: 0, read: 0};
    if(id === Number(num)) e = normalize(merge({exped: e}, mine, today).exped);
    const sum = KEYS.reduce((a, k) => a + e[k], 0);
    KEYS.forEach(k => { gate[k] += Math.min(RULE.cap, e[k]); });
    if(sum) joined++;
    if(id === Number(num)) my = sum;
  });
  return {on: true, w, name: team.n, size: team.m.length, need, cap: RULE.cap, min: RULE.min, gate, joined, done: KEYS.every(k => gate[k] >= need), enough: my >= RULE.min};
}
function info(features, progress, num, today, mine){
  if(!features || features.heroBeta !== true) return {on: false};
  const t = teams(features.heroTeams).find(x => x.m.includes(Number(num)));
  return t ? status(t, progress, today, num, mine) : {on: false};
}
/* 학생들을 size 명쯤씩 섞어 나누기. 남는 사람은 앞 모둠부터 한 명씩 더 */
function split(nums, size, rnd){
  const a = nums.map(Number).slice(), r = rnd || Math.random;
  for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const n = Math.max(1, Math.floor(a.length / Math.max(2, size))), out = Array.from({length: n}, (_, i) => ({n: (i + 1) + '모둠', m: []}));
  a.forEach((x, i) => out[i % n].m.push(x));
  out.forEach(t => t.m.sort((x, y) => x - y));
  return out;
}
const API = {RULE, KEYS, weekOf, normalize, merge, teams, status, info, split};
if(typeof module === 'object' && module.exports) module.exports = API;
root.HeroTeam = API;
})(typeof window !== 'undefined' ? window : globalThis);
