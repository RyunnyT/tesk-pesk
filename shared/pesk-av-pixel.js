/* 🧍 마이룸 캐릭터를 PixelLab 그림으로 (2026-12-10 선생님 「캐릭터까지 PixelLab」)
   - 그림: av-pixel/<id>.png (68×68, 앞모습). 맨몸 _base.png 위에 PixelLab 이 알려 준 순서로 겹친다.
     만드는 법: hero-hunt/tools/pixellab/run_pesk.mjs → --get → tools/pixellab/pesk_av_copy.py
   - 사용량을 아끼려고 색만 다른 아이템은 따로 그리지 않고, 비슷한 그림(ALIAS)에 색을 입힌다.
     avatar-extras.js 의 파생 아이템(불꽃 검 등)은 그 파일의 base·tint 를 그대로 따른다.
   - 표정·성별은 이 그림에 없다(맨몸 얼굴 하나). 그림이 하나라도 안 불러지면 예전 LPC 그림을 쓴다. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PeskAvPixel = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const DIR = 'av-pixel/';
  // PixelLab 이 그린 것 (specs_pesk.mjs 와 같음) + 맨몸을 만들 때 나온 기본 옷
  const DRAWN = ['w_sword', 'w_dagger', 'w_axe', 'w_mace', 'w_spear', 'w_staff', 'w_crystal',
    'a_bandana', 'a_hood', 'a_cap', 'a_crown', 'a_tiara', 'a_barbuta', 'a_viking', 'a_kettle', 'a_horned',
    't_long', 't_formal', 't_vest', 't_tabard', 't_leather', 't_chain', 't_plate', 't_legion', 't_overall', 't_apron', 't_trench', 't_blouse_white', 't_short',
    'l_pants', 'l_skirt', 'l_legging', 'l_plate', 'l_legion', 'l_skirt_belle', 'l_shorts',
    'e_boot', 'e_sandal', 'e_slipper', 'e_plate', 'e_shoe',
    'h_bob', 'h_long', 'h_afro', 'h_curly', 'h_buzz', 'h_pony', 'h_spiked', 'h_messy', 'h_bangs'];
  // 따로 그리지 않은 것 → [그린 그림, 입힐 색(없으면 그대로)]
  const ALIAS = {
    h_half: ['h_long', ''], h_straight: ['h_long', ''], h_bedhead: ['h_messy', ''],
    e_fold: ['e_boot', '#8a5a34'], e_rim: ['e_boot', '#5a4636'],
    l_hose: ['l_legging', '#6a4a8a'], l_formal: ['l_pants', '#2f3a5a'],
    l_skirt_plain: ['l_skirt', ''], l_skirt_straight: ['l_skirt', '#3a4a6a'], l_skirt_slit: ['l_skirt', '#8a3a4a'], l_skirt_over: ['l_skirt', '#d08ab0'],
    t_blouse_pink: ['t_blouse_white', '#f2a0c0'], t_blouse_sky: ['t_blouse_white', '#8cc8f0'],
    t_blouse_lav: ['t_blouse_white', '#b9a0e8'], t_blouse_rose: ['t_blouse_white', '#e0607a'],
  };
  // 겹치는 순서 (PixelLab outfit.json draw_order: bottoms, shoes, top, hands, hair, head)
  const ORDER = ['bottom', 'shoes', 'top', 'weapon', 'hair', 'hat'];
  // 머리를 덮는 모자(PixelLab covers_hair, av-pixel/_meta.json) — 쓰면 머리를 그리지 않는다
  const COVERS = ['a_bandana', 'a_barbuta', 'a_cap', 'a_hood', 'a_horned', 'a_kettle', 'a_viking'];
  const IMG = {};
  let state = 'idle', failed = 0;

  function resolve(id) {
    if (!id) return null;
    const ex = typeof window !== 'undefined' && window.AV_EXTRA && window.AV_EXTRA[id];
    if (ex) {
      const b = String(ex.base || '').split('/').pop();
      const r = resolve(b);
      return r ? { src: r.src, tint: ex.tint || r.tint } : null;
    }
    if (DRAWN.includes(id)) return { src: id, tint: '' };
    if (ALIAS[id]) return { src: ALIAS[id][0], tint: ALIAS[id][1] };
    return null;
  }
  function preload() {
    if (state !== 'idle') return Promise.resolve(state === 'ready');
    state = 'loading';
    preloadPets();
    const ids = ['_base'].concat(DRAWN);
    return Promise.all(ids.map((id) => new Promise((res) => {
      const im = new Image();
      im.onload = () => { IMG[id] = im; res(); };
      im.onerror = () => { failed++; res(); };
      im.src = DIR + id + '.png?v=1';
    }))).then(() => { state = failed ? 'failed' : 'ready'; return state === 'ready'; });
  }
  const ready = () => state === 'ready';
  /* eq → PNG dataURL (68×68). tint: 사용자 염색(AV_TINT_COLOR) 이 아이템 색보다 먼저 */
  function draw(eq) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 68;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(IMG._base, 0, 0);
    const hat = resolve(eq.hat), noHair = !!(hat && COVERS.includes(hat.src));
    ORDER.forEach((c) => {
      if (c === 'hair' && noHair) return;
      const r = resolve(eq[c]);
      if (!r || !IMG[r.src]) return;
      const user = window.AV_TINT_COLOR ? window.AV_TINT_COLOR(c, eq[c + 'Color']) : null;
      const tint = user || (r.tint ? { id: r.tint, color: r.tint } : null);
      const tc = tint && window.AV_TINT_CANVAS ? window.AV_TINT_CANVAS('px:' + r.src, IMG[r.src], tint) : null;
      ctx.drawImage(tc || IMG[r.src], 0, 0);
    });
    return cv.toDataURL('image/png');
  }
  /* 🐾 펫: 용사 게임의 PixelLab 펫 그림(av-pixel/pet-<종>.png, 48×48). 색이 다른 펫은 색을 입힌다.
     PixelLab 그림은 단계별 그림이 없어서, 자라는 단계는 크기로 보여 준다(1단계 작게 → 3·4단계 크게). */
  const PET = { p_chick: ['chick', ''], p_chick_g: ['chick', 'gold'], p_cat: ['cat', ''], p_cat_bk: ['cat', 'black'], p_dog: ['dog', ''],
    p_rabbit: ['rabbit', ''], p_slime: ['slime', ''], p_slime_p: ['slime', 'pink'], p_slime_r: ['slime', 'rainbow'] };
  const PET_TINT = { black: { id: 'pk-black', color: '#3a3a4a', mul: 0.75 }, pink: { id: 'pk-pink', color: '#ff7ab8', scr: 0.15 },
    rainbow: { id: 'pk-rainbow', color: '#9d7bff', scr: 0.25 }, gold: { id: 'pk-gold', color: '#e8a317', mul: 0.3, scr: 0.12 } };
  const PET_SCALE = [0, 0.62, 0.8, 0.94, 1];
  const PIMG = {}, PCACHE = {};
  let pstate = 'idle';
  function preloadPets() {
    if (pstate !== 'idle') return Promise.resolve(pstate === 'ready');
    pstate = 'loading';
    const sps = [...new Set(Object.values(PET).map((x) => x[0]))];
    let bad = 0;
    return Promise.all(sps.map((sp) => new Promise((res) => {
      const im = new Image();
      im.onload = () => { PIMG[sp] = im; res(); };
      im.onerror = () => { bad++; res(); };
      im.src = DIR + 'pet-' + sp + '.png?v=1';
    }))).then(() => { pstate = bad ? 'failed' : 'ready'; return pstate === 'ready'; });
  }
  /* 펫 그림 dataURL (128×128). 그림이 아직 없거나 모르는 펫이면 null → 예전 그림을 쓴다 */
  function petImg(id, stage) {
    const p = PET[id];
    if (!p || pstate !== 'ready' || !PIMG[p[0]]) return null;
    const st = Math.min(4, Math.max(1, stage || 1)), k = id + '|' + st;
    if (PCACHE[k]) return PCACHE[k];
    let src = PIMG[p[0]];
    if (p[1] && window.AV_TINT_CANVAS) src = window.AV_TINT_CANVAS('pet:' + p[0], src, PET_TINT[p[1]]) || src;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const sz = Math.round(48 * 2.6 * PET_SCALE[st] / 2) * 2;   // 정수 배율에 가깝게
    ctx.drawImage(src, (128 - sz) / 2, 128 - sz - 2, sz, sz);
    return (PCACHE[k] = cv.toDataURL('image/png'));
  }

  return { PET, preloadPets, petImg, DRAWN, ALIAS, ORDER, COVERS, resolve, preload, ready, draw };
});
