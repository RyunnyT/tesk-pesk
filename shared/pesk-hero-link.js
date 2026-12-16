/* ════════ Pesk ↔ 「내가 용사일까?」 아이템 1대1 연결 (게임 통합 4단계, 2026-12-10) ════════
   선생님 결정:
   · 학급 화폐(코인·상점 재고)와는 연결하지 않는다. 여기서는 아이템 id 만 바꾼다.
   · Pesk → 용사: 학생이 가진 무기·윗옷·모자·방과 데리고 다니는 펫을 용사 안에서 그대로 쓴다.
       무기는 직업 상관없이, 윗옷은 가장 비슷한 용사 옷 그림으로, 아래옷·신발은 옷의 막기·하트로,
       모자는 장신구로, 방은 그 방을 닮은 마이룸 가구로, 펫은 동료처럼.
   · 용사 → Pesk: 짝이 있는 용사 장비는 Pesk 옷장에 그냥 들어가고(아바타 아이템은 원래 환불·판매가 안 됨),
       짝이 없는 용사 전용 장비는 마이룸 「⚔️ 용사 장비함」에 그림으로만 모인다.
   짝 표는 이 파일 한 곳에만 둔다. 용사 쪽(hero-hunt/src/67-pesk-link.js)은 Pesk 가 넘겨준 꾸러미만 읽는다.
   순수한 계산만 있다(화면·서버 모름) → tests/pesk-hero-link.test.cjs */
(function (root) {
  'use strict';

  // Pesk 무기 → 용사 무기 종류. sp = 특별 무기(제작·한정) → 한 단계 높게
  const WEAPON = {
    w_sword: { kind: 'sword' }, w_dagger: { kind: 'dagger' }, w_axe: { kind: 'axe' },
    w_mace: { kind: 'hammer' }, w_spear: { kind: 'spear' }, w_staff: { kind: 'staff' },
    w_crystal: { kind: 'crystal' },
    w_sword_flame: { kind: 'sword', sp: 1 }, w_sword_frost: { kind: 'sword', sp: 1 },
    w_staff_arcane: { kind: 'staff', sp: 1 }, w_axe_gold: { kind: 'axe', sp: 1 },
    w_crystal_rose: { kind: 'crystal', sp: 1 }, w_spear_storm: { kind: 'spear', sp: 1 },
    w_staff_wisdom: { kind: 'staff', sp: 1 }, w_sword_brave: { kind: 'sword', sp: 1 }
  };
  // 용사 무기 그림(손에 든 모습·아이콘)으로 쓸 것: 종류마다 하나
  const KIND_ICON = {
    sword: 'w_knight_1', spear: 'w_knight_2', hammer: 'w_warrior_2', axe: 'w_warrior_1',
    staff: 'w_mage_1', crystal: 'w_mage_2', dagger: 'w_archer_0', bow: 'w_archer_1'
  };
  // Pesk 윗옷 → 용사 옷 그림(겉모습)
  const TOP_LOOK = {
    t_long: 'o_travel', t_short: 'o_stripe', t_formal: 'o_royal', t_vest: 'o_hunter',
    t_tabard: 'o_royal', t_leather: 'o_hunter', t_chain: 'o_guard', t_plate: 'o_hero',
    t_legion: 'o_guard', t_overall: 'o_harvest', t_apron: 'o_harvest', t_trench: 'o_travel',
    t_plate_rise: 'o_hero', t_blouse_white: 'o_flower', t_blouse_pink: 'o_flower',
    t_blouse_sky: 'o_flower', t_blouse_lav: 'o_flower', t_blouse_rose: 'o_flower'
  };
  // Pesk 모자 → 용사 장신구. 능력은 모자 무리마다, 세기는 Pesk 공격력(1~6)에 따라
  const HAT_GROUP = {
    a_crown: 'crown', a_tiara: 'crown', a_crown_gold: 'crown', a_crown_rose: 'crown', a_tiara_ice: 'crown',
    a_barbuta: 'helm', a_viking: 'helm', a_kettle: 'helm', a_horned: 'helm', a_barbuta_dark: 'helm',
    a_horned_flame: 'helm', a_barbuta_brave: 'helm',
    a_hood: 'hood', a_hood_emerald: 'hood', a_hood_scholar: 'hood',
    a_bandana: 'light', a_cap: 'light'
  };
  const HAT_ICON = { crown: 'c_crown', helm: 'c_badge', hood: 'c_scarf', light: 'c_ribbon' };
  function hatBonus(group, pw) {
    pw = Math.max(1, Math.min(6, Number(pw) || 1));
    if (group === 'crown') return { exp: 3 * pw, gold: 3 * pw };
    if (group === 'helm') return pw >= 5 ? { def: 2 * pw, hp: 1 } : { def: 2 * pw };
    if (group === 'hood') return { dust: 5 * pw, exp: 2 * pw };
    return { crit: 2 * pw };
  }
  // Pesk 방 → 그 방을 닮은 용사 마이룸 가구(그림 이름은 용사 assets/hd/props)
  const ROOM_ART = {
    r_class: 'board', r_sunset: 'floorlamp', r_forest: 'plant', r_ocean: 'fishtank',
    r_sakura: 'tree-garden', r_snow: 'tree-dream', r_space: 'telescope', r_neon: 'starlamp',
    r_library: 'shelf', r_collector: 'trophy'
  };

  // 용사 장비 → Pesk 아이템(짝). 여기 없는 용사 장비는 「용사 장비함」으로 간다.
  const HERO_TO_PESK = {
    w_knight_0: 'w_sword', w_knight_1: 'w_sword', w_knight_2: 'w_spear', w_knight_3: 'w_sword_frost',
    w_knight_4: 'w_mace', w_knight_5: 'w_spear_storm', w_knight_6: 'w_sword_brave',
    w_warrior_0: 'w_axe', w_warrior_1: 'w_axe', w_warrior_2: 'w_mace', w_warrior_3: 'w_axe',
    w_warrior_4: 'w_mace', w_warrior_5: 'w_axe', w_warrior_6: 'w_axe_gold',
    w_mage_0: 'w_staff', w_mage_1: 'w_staff', w_mage_2: 'w_crystal', w_mage_3: 'w_staff',
    w_mage_4: 'w_crystal_rose', w_mage_5: 'w_staff_wisdom', w_mage_6: 'w_staff_arcane',
    w_archer_0: 'w_dagger', w_archer_2: 'w_dagger',
    o_travel: 't_trench', o_stripe: 't_short', o_royal: 't_tabard', o_hunter: 't_leather',
    o_guard: 't_chain', o_hero: 't_plate', o_harvest: 't_overall', o_flower: 't_blouse_pink',
    c_crown: 'a_crown'
  };

  const PET_TIERS = ['common', 'rare', 'unique', 'legend'];
  // Pesk 펫 → 용사의 PixelLab 펫 그림(assets/hd/pets, 슬라임은 몬스터 그림) + 색 바꾸기
  const PET_SP = {
    p_chick: ['chick', ''], p_chick_g: ['chick', 'gold'], p_cat: ['cat', ''], p_cat_bk: ['cat', 'black'],
    p_dog: ['dog', ''], p_rabbit: ['rabbit', ''], p_slime: ['slime', ''], p_slime_p: ['slime', 'pink'], p_slime_r: ['slime', 'rainbow']
  };
  const GEAR_MAX = 80;

  /* ── Pesk → 용사: 꾸러미 만들기 ──
     av: Pesk 아바타 기록 {owned, equipped, pets}
     o.nameOf(cat, id) → 이름, o.powerOf(cat, id) → Pesk 공격력(숫자), o.pet → {id, n, tier, lv, stage} 또는 null */
  function buildPayload(av, o) {
    av = av || {}; o = o || {};
    const eq = av.equipped || {};
    const has = new Set(Array.isArray(av.owned) ? av.owned : []);
    ['weapon', 'top', 'bottom', 'shoes', 'hat', 'room'].forEach(c => { if (eq[c]) has.add(eq[c]); });
    const nm = (c, id) => String((o.nameOf && o.nameOf(c, id)) || id);
    const pw = (c, id) => Math.max(0, Number(o.powerOf && o.powerOf(c, id)) || 0);
    const items = [];
    Array.from(has).sort().forEach(id => {
      if (WEAPON[id]) {
        const w = WEAPON[id];
        items.push({ pid: id, s: 'w', n: nm('weapon', id), kind: w.kind, sp: w.sp ? 1 : 0, icon: KIND_ICON[w.kind] });
      } else if (TOP_LOOK[id]) {
        items.push({ pid: id, s: 'o', n: nm('top', id), look: TOP_LOOK[id], pw: pw('top', id), icon: TOP_LOOK[id] });
      } else if (HAT_GROUP[id]) {
        const g = HAT_GROUP[id];
        items.push({ pid: id, s: 'c', n: nm('hat', id), b: hatBonus(g, pw('hat', id)), icon: HAT_ICON[g] });
      } else if (ROOM_ART[id]) {
        items.push({ pid: id, s: 'd', n: nm('room', id), art: ROOM_ART[id] });
      }
    });
    // 아래옷·신발: 입고 있는 것의 공격력 합 → 용사에서 Pesk 옷을 입었을 때 막기·하트
    const low = (eq.bottom ? pw('bottom', eq.bottom) : 0) + (eq.shoes ? pw('shoes', eq.shoes) : 0);
    const bonus = { def: Math.min(10, low), hp: low >= 5 ? 1 : 0 };
    let pet = null;
    if (o.pet && o.pet.id && PET_SP[o.pet.id]) {
      const p = o.pet;
      pet = {
        id: String(p.id), sp: PET_SP[p.id][0], tint: PET_SP[p.id][1], n: String(p.n || '펫').slice(0, 8),
        tier: PET_TIERS.includes(p.tier) ? p.tier : 'common',
        lv: Math.max(1, Math.min(99, Number(p.lv) || 1)),
        stage: Math.max(1, Math.min(4, Number(p.stage) || 1))
      };
    }
    return {
      v: 1, at: Date.now(), items, bonus, pet,
      eqW: WEAPON[eq.weapon] ? eq.weapon : null,
      eqO: TOP_LOOK[eq.top] ? eq.top : null
    };
  }

  /* ── 용사 → Pesk ──
     list: 용사가 저장해 둔 장비 목록 [[id, 이름, 등급, 칸, 그림], ...] (67-pesk-link.js 의 save.pkOut.list)
     owned: Pesk 에서 이미 가진 id 들, known(id) → Pesk 카탈로그에 그 아이템이 있는가
     돌려줌: add = Pesk 옷장에 새로 넣을 id, gear = 용사 장비함 목록(짝 없는 것) [{id, n, g, s, p}]
     (Firestore 는 배열 안의 배열을 못 담아서 장비함은 객체 목록으로 둔다) */
  function fromHero(list, owned, known) {
    const have = new Set(Array.isArray(owned) ? owned : []);
    const add = [], gear = [], seen = {};
    (Array.isArray(list) ? list : []).forEach(r => {
      if (!Array.isArray(r) || typeof r[0] !== 'string') return;
      const id = r[0];
      if (/^pk_/.test(id)) return;            // Pesk 에서 들어간 것은 되돌리지 않는다
      const pid = HERO_TO_PESK[id];
      if (pid && (!known || known(pid))) {
        if (!have.has(pid) && !add.includes(pid)) add.push(pid);
        return;
      }
      const g = Math.max(0, Math.min(3, Number(r[2]) || 0));
      if (seen[id] != null) { if (g > gear[seen[id]].g) gear[seen[id]].g = g; return; }
      seen[id] = gear.length;
      gear.push({ id, n: String(r[1] || id).slice(0, 30), g, s: String(r[3] || ''), p: String(r[4] || '').slice(0, 60) });
    });
    gear.sort((a, b) => b.g - a.g || a.s.localeCompare(b.s) || a.id.localeCompare(b.id));
    return { add, gear: gear.slice(0, GEAR_MAX) };
  }
  // 장비함 목록이 바뀌었는가(서버에 쓸지 정할 때)
  function sameGear(a, b) {
    return JSON.stringify(Array.isArray(a) ? a : []) === JSON.stringify(Array.isArray(b) ? b : []);
  }

  /* 용사 기록 → Pesk 조각. fr = 용사가 내보낸 누적값 {s:맞힌 문제, r:되찾은 기억, b:쓰러뜨린 보스},
     seen = 지금까지 이미 준 조각 {know, grit, brave}. 맞힌 문제 10개 = 📖1, 되찾은 기억 1개 = 🔁1, 보스 1마리 = 🔥3.
     한 번에 종류마다 FRAG_STEP 까지만 주고 남은 것은 다음에 준다. 용사를 새로 시작해 누적값이 줄면 다시 넘을 때까지 안 준다. */
  const FRAG_RATE = { know: ['s', 10, 1], grit: ['r', 1, 1], brave: ['b', 1, 3] };
  const FRAG_STEP = 30;
  const nn = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);
  function fragsFromHero(fr, seen) {
    const f = fr && typeof fr === 'object' ? fr : {}, sv = seen && typeof seen === 'object' ? seen : {};
    const gain = {}, next = {};
    let any = false;
    Object.keys(FRAG_RATE).forEach((k) => {
      const [src, per, mul] = FRAG_RATE[k];
      const owed = Math.floor(Math.min(1e6, nn(f[src])) / per) * mul, had = nn(sv[k]);
      const g = Math.max(0, Math.min(FRAG_STEP, owed - had));
      next[k] = had + g;
      if (g) { gain[k] = g; any = true; }
    });
    return { gain: any ? gain : null, seen: next };
  }

  const api = { PET_SP, FRAG_RATE, FRAG_STEP, fragsFromHero, WEAPON, KIND_ICON, TOP_LOOK, HAT_GROUP, ROOM_ART, HERO_TO_PESK, GEAR_MAX, hatBonus, buildPayload, fromHero, sameGear };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PeskHeroLink = api;
})(typeof window !== 'undefined' ? window : globalThis);
