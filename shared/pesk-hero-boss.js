/* 🗿 우리 반 보스 ↔ 「내가 용사일까?」 (2026-12-23) — 용사에서 싸운 결과를 반 보스에 한 번만 더한다.
   · 보스·체력·마감·보상은 그대로 pesk-class-boss, 피해는 각자 자기 기록의 boss.dmg 에만(반 체력 = 최대 체력 − 합). 보안 규칙은 바꾸지 않는다.
   · 하루 한 번: 참여일(boss.days)에 그날이 이미 있으면 다시 더하지 않는다 → 인터넷이 끊겨 두 번 보내도, 두 기기에서 해도 한 번.
   · 보스가 쓰러진 뒤에도 쓰러진 날(killDay) 안에 싸운 결과는 받는다(2026-12-28 선생님 결정) — 늦게 싸운 아이도 함께한 것으로. 보상은 PeskBossQuest.lateJoin.
   · 끊겼다가 나중에 온 결과도 싸운 날이 마감 안이면 더한다.
   피해 규칙은 ../hero-hunt/src/73-classboss.js 의 CB 와 같아야 한다. */
(function(root){
'use strict';
const RULE = {base: 12, miss: 4, lv: 0.05, max: 3, attacks: 6};
const lvMul = lv => 1 + RULE.lv * (Math.max(1, Math.min(30, Number(lv) || 1)) - 1);
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
/* 그 레벨에서 나올 수 있는 가장 큰 피해(6번 모두 정답·최대 배수) */
const maxDamage = lv => Math.ceil(RULE.base * lvMul(lv) * RULE.max) * RULE.attacks;

/* 한 번의 도전을 내 기록에 더한다. 반환 {record, status: 'added' | 'dup' | 'expired'} */
function apply(RPG, cfg, state, record, at, today, killDay){
  const rec = RPG.normalizeBossRec(record && record.boss);
  if(!at || !isDay(at.day) || (today && at.day > today) || !cfg.enabled || !cfg.roundId || at.round !== cfg.roundId) return {record, status: 'expired'};
  // 쓰러졌는데 아직 정산 전(undefined)이면 받는다 → 같은 저장에서 함께 정산된다
  if(state.cleared && killDay !== undefined && !(at.day <= killDay)) return {record, status: 'expired'};
  if(cfg.deadline && at.day > cfg.deadline) return {record, status: 'expired'};
  const base = RPG.bossRollRound(rec, cfg.roundId);
  if(base.days.includes(at.day)) return {record, status: 'dup'};
  const dmg = Math.max(1, Math.min(maxDamage(at.lv), Math.round(Number(at.dmg) || 0)));
  return {status: 'added', dmg, record: Object.assign({}, record, {boss: Object.assign({}, base, {dmg: base.dmg + dmg, days: [...base.days, at.day].sort(), day: at.day > base.day ? at.day : base.day, pending: null})})};
}
/* 게임에 넘길 보스 정보 */
function info(RPG, state, progress, num, today, killDay){
  if(!state || !state.on) return {on: false};
  const c = state.cfg, mine = RPG.normalizeBossRec((progress[num] || progress[String(num)] || {}).boss), same = mine.roundId === c.roundId;
  let joinedToday = 0;
  Object.keys(progress).forEach(k => { const r = RPG.normalizeBossRec(progress[k] && progress[k].boss); if(r.roundId === c.roundId && r.days.includes(today)) joinedToday++; });
  return {on: true, round: c.roundId, name: c.name, character: c.character, note: c.note, deadline: c.deadline, maxHp: state.maxHp, hp: state.hp,
    cleared: state.cleared, killDay: state.cleared ? (killDay === undefined ? today : killDay) : '', failed: state.failed, joined: state.joined, today: joinedToday, usedDays: same ? mine.days.slice(-10) : [], myDmg: same ? mine.dmg : 0};
}
/* 추천 체력: 학생 n명, 평균 레벨 lv, 학교 가는 날 days 일. 열 명 중 여덟 명이 참여하고 네 문제 중 세 문제를 맞힌다고 본다.
   한 번 도전 = 맞힌 4.5번 × 12 × 평균 배수 1.7(약점·크게·스킬) + 틀린 1.5번 × 4 ≈ 98 (레벨 1) */
function suggestHp(n, lv, days){
  const v = Math.max(1, n) * 0.8 * 98 * lvMul(lv) * Math.max(1, days || 5);
  return Math.max(500, Math.min(200000, Math.round(v / 500) * 500));
}
const API = {RULE, apply, info, suggestHp, maxDamage, lvMul};
if(typeof module === 'object' && module.exports) module.exports = API;
root.PeskHeroBoss = API;
})(typeof window !== 'undefined' ? window : globalThis);
