/* 선생님 화면: 학생 메뉴 켜짐·꺼짐 + 「용사 학습 → 우리 반 보스」 (2027-01-01 다시 짬).
   · 켜고 끄는 값은 pesk-features 하나. 어느 화면에서 눌러도 누른 것만 바꾼다(다른 화면의 오래된 표시가 덮어쓰지 않게).
   · 보스 설정은 pesk-class-boss 에 선생님만 쓴다. 체력은 저장하지 않고 학생 기록의 피해를 더해 구한다.
   · 보스 화면은 맨 위 한 장에 지금 상태, 아래 세 칸(참여 · 바꾸기 · 보상)은 한 번씩만. 같은 내용을 두 곳에 두지 않는다. */

/* ── 학생 메뉴 켜짐·꺼짐 ── */
const PESK_STRIPS_T = {adventure:'오늘의 지문 · 주간 퀘스트', shop:'매점', counsel:'상담 신청', challenge:'챌린지', hero:'내가 용사일까?'};
function peskFlagsT(){ return load('pesk-features', {}) || {}; }
function peskShownT(id){ const f = peskFlagsT(); return id === 'hero' ? f.heroBeta === true : id === 'boss' ? f.heroBeta === true && f.boss !== false : f[id] !== false; }
function setPeskMenuT(id, on){
  const next = Object.assign({}, peskFlagsT());
  if(id === 'hero'){ if(on) next.heroBeta = true; else delete next.heroBeta; }
  else if(on){ delete next[id]; if(id === 'boss') next.heroBeta = true; }   // 보스는 용사 안에서 잡으므로 함께 켠다
  else next[id] = false;
  savePeskFlagsT(next);
  const name = id === 'boss' ? '우리 반 보스' : PESK_STRIPS_T[id] || id;
  showToast((on ? '✅ ' : '🔒 ') + name + ': ' + (on ? '아이들 화면에 바로 보여요' : '아이들 화면에서 숨겼어요'));
  addActivity('📱 Pesk 메뉴 ' + name + ' ' + (on ? '켜기' : '끄기'));
}
function savePeskFlagsT(next){
  save('pesk-features', next);
  renderPeskFeaturesT(); renderPeskStripsT();
  if(document.getElementById('boss-panel')?.offsetParent) renderBoss();
}
function peskSwitchT(id, on, label){
  return '<button type="button" class="pk-sw" role="switch" aria-checked="' + on + '" aria-label="' + label + ' 학생 화면에 보이기" onclick="setPeskMenuT(\'' + id + '\',' + !on + ')"><i></i><b>' + (on ? '켜짐' : '꺼짐') + '</b></button>';
}
/* 각 화면 위의 한 줄. 이 메뉴가 지금 아이들에게 보이는지 */
function renderPeskStripsT(){
  document.querySelectorAll('[data-pesk-strip]').forEach(el => {
    const id = el.dataset.peskStrip, on = peskShownT(id), name = PESK_STRIPS_T[id];
    el.className = 'pk-strip' + (on ? '' : ' off');
    el.innerHTML = peskSwitchT(id, on, name) + '<span>' + (on ? '아이들 화면에 「' + name + '」가 보여요' : '<b>아이들 화면에 「' + name + '」가 안 보여요.</b> 쓰려면 켜 주세요') + '</span>';
  });
}

/* ── 우리 반 보스 ── */
function bossTodayT(){ return new Date().toLocaleDateString('sv-SE'); }
function bossCfgT(){
  return window.RPG ? window.RPG.normalizeBoss(load('pesk-class-boss', null)) : {enabled:false, roundId:''};
}
function bossStateT(){ return window.RPG ? window.RPG.bossState(bossCfgT(), qzProgress, students) : null; }
function heroBossOnT(){ return peskShownT('boss'); }
/* 지금 어떤 상태인가: none 없음 · on 잡는 중 · cleared 쓰러뜨림 · failed 기간 끝 */
function bossPhaseT(st){ return !st || !st.on ? 'none' : st.cleared ? 'cleared' : st.failed ? 'failed' : 'on'; }
function bossDayT(v){ const m = String(v || '').match(/^\d{4}-(\d{2})-(\d{2})$/); return m ? Number(m[1]) + '월 ' + Number(m[2]) + '일' : ''; }
/* 오늘부터 마감까지 학교 가는 날(월~금). 마감이 없으면 5일로 본다 */
function bossSchoolDaysT(deadline){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(deadline || '')) return 5;
  let n = 0;
  for(let t = Date.parse(bossTodayT()), e = Date.parse(deadline); t <= e && n < 60; t += 864e5){ const w = new Date(t).getUTCDay(); if(w && w < 6) n++; }
  return Math.max(1, n);
}
/* 레벨 30 아이들이 마감까지 날마다 해도 못 잡는 체력인가(서버를 읽지 않는 넉넉한 어림) */
function bossTooBigT(st, c){
  if(!window.PeskHeroBoss || bossPhaseT(st) !== 'on' || !students.length || st.daysLeft == null) return false;
  return st.hp > window.PeskHeroBoss.suggestHp(students.length, 30, st.daysLeft + 1);
}
async function bossFitHpT(deadline){
  let lv = 1, known = 0;
  try{
    const all = Object.values(await window.PeskHeroStore.loadClass(window, TESK_ROOM)).map(x => Number(x.lv) || 0).filter(x => x > 0);
    known = all.length; if(known) lv = all.reduce((a, b) => a + b, 0) / known;
  }catch(e){ console.warn('용사 레벨을 읽지 못함', e); }
  const days = bossSchoolDaysT(deadline);
  return {days, hp: window.PeskHeroBoss.suggestHp(students.length, lv, days), why: students.length + '명 · 학교 가는 날 ' + days + '일 · ' + (known ? '용사 평균 레벨 ' + lv.toFixed(1) : '용사 레벨 1') + ' 기준'};
}
async function suggestBossHpT(btn){
  const el = document.getElementById('boss-hp');
  if(!el || !window.PeskHeroBoss) return;
  btn.disabled = true;
  const r = await bossFitHpT(document.getElementById('boss-deadline')?.value);
  el.value = r.hp; btn.disabled = false;
  const why = document.getElementById('boss-hp-why'); if(why) why.textContent = r.why + '이에요. 아래 단추를 눌러야 저장돼요.';
}
async function fixBossHpT(btn){
  btn.disabled = true;
  const c = bossCfgT(), st = bossStateT(), r = await bossFitHpT(c.deadline), hp = st.total + r.hp;
  btn.disabled = false;
  if(!await openAppConfirmModal({title:'보스 체력 바꾸기', message:'체력을 ' + c.maxHp.toLocaleString() + '에서 ' + hp.toLocaleString() + '(으)로 바꿀까요? ' + r.why + '이에요. 아이들이 넣은 피해는 그대로 남아요.', submitText:'바꾸기'})) return;
  save('pesk-class-boss', Object.assign({}, bossCfgT(), {maxHp: hp, updatedAt: new Date().toISOString()}));
  showToast('보스 체력을 ' + hp.toLocaleString() + '(으)로 바꿨어요');
  renderBoss(true);
}
function chooseBossCharacter(id){
  const c = window.PeskBosses.find(id);
  document.getElementById('boss-character').value = c.id; document.getElementById('boss-icon').value = c.icon; document.getElementById('boss-name').value = c.name;
  document.querySelectorAll('[data-boss]').forEach(el => { const on = el.dataset.boss === id; el.classList.toggle('selected', on); el.setAttribute('aria-pressed', String(on)); });
}
/* fresh: 저장한 설정으로 칸을 다시 채운다. 아니면 선생님이 펼쳐 둔 칸은 펼친 채로 */
function renderBoss(fresh){
  const box = document.getElementById('boss-panel');
  if(!box) return;
  if(!window.RPG){ box.textContent = '보스 계산 파일을 불러오지 못했어요. 새로고침해 주세요.'; return; }
  const c = bossCfgT(), st = bossStateT(), ph = bossPhaseT(st), shown = peskShownT('boss'), was = {};
  if(fresh !== true) box.querySelectorAll('details[data-k]').forEach(d => { was[d.dataset.k] = d.open; });
  const same = box.dataset.ph === ph;   // 상태가 바뀌면(새 보스, 처치) 펼침을 처음으로
  const open = (k, d) => (same && k in was ? was[k] : d) ? ' open' : '';
  box.dataset.ph = ph;
  const today = bossTodayT(), rows = ph === 'none' ? [] : window.RPG.bossRanking(c, qzProgress, students, 999).rows, came = rows.filter(r => r.dmg > 0 || r.days > 0), not = rows.filter(r => !(r.dmg > 0 || r.days > 0));
  const nowN = students.filter(s => { const r = window.RPG.normalizeBossRec((qzProgress[s.num] || {}).boss); return r.roundId === c.roundId && r.days.includes(today); }).length;
  const head = ph === 'none' ? ['', '지금은 낸 보스가 없어요', shown ? '아래에서 그림을 고르고 「새 보스 내기」를 누르면 바로 나와요.' : '보스를 내도 꺼져 있으면 아이들에게 안 보여요.']
    : ph === 'cleared' ? ['good', '🎉 우리 반이 물리쳤어요!', '아래에서 새 보스를 낼 수 있어요.']
    : ph === 'failed' ? ['warn', '⏰ 기간 안에 못 잡았어요', '아이들은 더 도전할 수 없어요. 새 보스를 내거나 마감을 늘려 주세요.']
    : shown ? ['good', '지금 잡을 수 있어요', '아이들은 Pesk 첫 화면의 노란 카드나 용사의 「🗿 우리 반 보스」로 들어가요. 하루 한 번이에요.']
    : ['warn', '보스를 냈지만 아이들에게 안 보여요', '「아이들 화면」 스위치를 켜면 바로 보여요.'];
  const stat = (k, v, s) => '<div><span>' + k + '</span><b>' + v + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</div>';
  const pic = ph === 'none' ? '<div class="bs-pic none">🗿</div>' : '<div class="bs-pic"><img src="' + window.PeskBosses.url(c.character) + '" alt=""></div>';
  box.innerHTML = '<section class="bs-now ' + head[0] + '">' + pic
    + '<div class="bs-main"><div class="bs-top"><div><h3>' + (ph === 'none' ? '우리 반 보스' : escHtml(c.name)) + '</h3><p class="bs-state" role="status">' + head[1] + '</p></div>'
    + '<div class="bs-show"><span>아이들 화면</span>' + peskSwitchT('boss', shown, '우리 반 보스') + '</div></div>'
    + '<p class="bs-tip">' + head[2] + (!shown && !peskShownT('hero') ? ' 「내가 용사일까?」도 함께 켜져요.' : '') + '</p>'
    + (ph === 'none' ? '' : '<div class="bs-bar" role="img" aria-label="남은 체력 ' + st.pct + '%"><i style="width:' + st.pct + '%"></i></div><div class="bs-stats">'
      + stat('남은 체력', st.remainText, '전체 ' + st.maxHp.toLocaleString())
      + stat('함께한 아이', st.joined + '명', '전체 ' + students.length + '명')
      + stat('오늘 한 아이', nowN + '명', '')
      + stat('마감', bossDayT(c.deadline) || '없음', ph === 'failed' ? '지났어요' : st.daysLeft == null ? '' : st.daysLeft ? st.daysLeft + '일 남음' : '오늘까지') + '</div>')
    + (bossTooBigT(st, c) ? '<div class="bs-warn"><span><b>이 체력은 마감까지 못 잡아요.</b> 모두가 날마다 해도 모자라요.</span><button type="button" class="btn btn-sm btn-primary" onclick="fixBossHpT(this)">알맞은 체력으로 바꾸기</button></div>' : '')
    + '</div></section>'
    + (ph === 'none' ? '' : '<details class="bs-box" data-k="kids"' + open('kids', false) + '><summary>👥 누가 함께했나 <span>' + came.length + ' / ' + rows.length + '명</span></summary>' + bossKidsT(c, came, not) + '</details>')
    + '<details class="bs-box" data-k="edit"' + open('edit', ph !== 'on') + '><summary>' + (ph === 'on' ? '✏️ 보스 바꾸기 <span>이름 · 체력 · 마감</span>' : '🗿 새 보스 내기') + '</summary>' + bossEditT(c, ph) + '</details>'
    + '<details class="bs-box" data-k="gift"' + open('gift', false) + '><summary>🎁 보상 <span>' + bossGiftLineT(c) + '</span></summary>' + bossGiftT(c, ph) + '</details>';
  renderClassQuestInventoryT();
}
function bossKidsT(c, came, not){
  const gift = ['', '칭호', '기본 보상', '추가 보상'];
  return (came.length ? '<div class="bs-tw"><table class="student-table"><thead><tr><th>이름</th><th>한 날</th><th>피해</th>' + (c.tiered ? '<th>받을 보상</th>' : '') + '</tr></thead><tbody>'
      + came.map(r => '<tr><td>' + r.num + '. ' + escHtml(r.name) + '</td><td>' + r.days + '일</td><td>' + r.dmg.toLocaleString() + '</td>' + (c.tiered ? '<td>' + (gift[r.tier] || '') + '</td>' : '') + '</tr>').join('') + '</tbody></table></div>' : '')
    + (not.length ? '<p class="bs-not"><b>아직 안 한 아이 ' + not.length + '명</b><br>' + not.map(r => escHtml(r.name)).join(', ') + '</p>' : '<p class="bs-not"><b>모두 함께했어요!</b></p>');
}
function bossEditT(c, ph){
  return '<div class="boss-character-grid">' + window.PeskBosses.PICK.map(x => '<button type="button" class="boss-character' + (x.id === c.character ? ' selected' : '') + '" aria-pressed="' + (x.id === c.character) + '" data-boss="' + x.id + '" onclick="chooseBossCharacter(\'' + x.id + '\')"><img src="' + window.PeskBosses.url(x.id) + '" alt="" style="image-rendering:pixelated"><span>' + x.name + '</span></button>').join('') + '</div>'
    + '<input type="hidden" id="boss-icon" value="' + escHtml(c.icon) + '"><input type="hidden" id="boss-character" value="' + escHtml(c.character) + '">'
    + '<div class="qz-row"><label class="qz-field"><span>이름</span><input class="form-input" id="boss-name" maxlength="20" value="' + escHtml(c.name) + '" placeholder="예: 돌골렘"></label>'
    + '<label class="qz-field"><span>마감 (없어도 돼요)</span><input class="form-input" type="date" id="boss-deadline" value="' + escHtml(c.deadline) + '"></label>'
    + '<label class="qz-field"><span>체력</span><input class="form-input" type="number" min="100" step="100" id="boss-hp" value="' + c.maxHp + '"></label>'
    + '<div class="qz-field"><span>&nbsp;</span><button type="button" class="btn btn-secondary" onclick="suggestBossHpT(this)">알맞은 체력 넣기</button></div></div>'
    + '<p class="bs-hint" id="boss-hp-why" role="status">우리 반 인원과 마감에 맞춰 체력을 계산해 드려요.</p>'
    + '<label class="qz-field"><span>아이들에게 한마디</span><input class="form-input" id="boss-note" maxlength="60" value="' + escHtml(c.note) + '" placeholder="예: 금요일까지 다 같이 잡아봐요!"></label>'
    + '<div class="bs-act">' + (ph === 'on' ? '<button class="btn btn-primary" onclick="saveBoss(true)">저장</button><button class="btn btn-secondary" onclick="saveBoss(false)">보스 내리기</button><button class="btn btn-secondary bs-red" onclick="resetBoss()">처음부터 다시</button>'
      : '<button class="btn btn-primary" onclick="saveBoss(true,true)">🗿 새 보스 내기</button>' + (ph === 'failed' ? '<button class="btn btn-secondary" onclick="saveBoss(true)">이 보스의 마감만 늘리기</button>' : '')) + '</div>';
}
function bossGiftLineT(c){
  const item = shopItems.find(x => x.id === c.rewardItemId), all = window.PeskBossQuest.rewards(shopItems);
  const list = [c.rewardTitle ? '칭호' : '', c.rewardXp ? 'XP ' + c.rewardXp : '', item ? item.name : '', ...all.map(x => x.name)].filter(Boolean);
  return list.length ? escHtml(list.slice(0, 4).join(' · ')) : '아직 정하지 않았어요';
}
function bossGiftT(c, ph){
  const items = shopItems.filter(x => !x.bossReward && x.id), all = window.PeskBossQuest.rewards(shopItems), tier = c.tiered || !c.roundId || !c.enabled;
  const num = (id, label, v, min, max) => '<label class="qz-field"><span>' + label + '</span><input class="form-input" id="' + id + '" type="number" min="' + min + '" max="' + max + '" value="' + v + '"></label>';
  return '<h4>👤 함께한 아이마다</h4><div class="qz-row"><label class="qz-field"><span>칭호</span><input class="form-input" id="boss-title" maxlength="20" value="' + escHtml(c.rewardTitle) + '" placeholder="예: 골렘을 넘은 반"></label>'
    + num('boss-reward-xp', '학습 XP', c.rewardXp, 0, 100000)
    + '<label class="qz-field"><span>상품</span><select class="form-input" id="boss-reward-item"><option value="">안 줌</option>' + items.map(x => '<option value="' + escHtml(x.id) + '"' + (x.id === c.rewardItemId ? ' selected' : '') + '>' + escHtml(x.name) + '</option>').join('') + '</select></label>'
    + num('boss-reward-qty', '상품 개수', c.rewardItemQty, 1, 20) + '</div>'
    + '<label class="bs-check"><input type="checkbox" id="boss-tiered"' + (tier ? ' checked' : '') + ' onchange="document.getElementById(\'bs-tier\').hidden=!this.checked"> 많이 참여한 아이에게 더 주기</label>'
    + '<div id="bs-tier"' + (tier ? '' : ' hidden') + '><div class="qz-row">' + num('boss-tier-mid', '며칠부터 XP와 상품', c.tierMid, 1, 30) + num('boss-tier-top', '며칠부터 추가 XP', c.tierTop, 2, 31) + num('boss-reward-xp-bonus', '추가 XP', c.rewardXpBonus, 0, 100000) + '</div><p class="bs-hint">그보다 적게 한 아이는 칭호만 받아요.</p></div>'
    + (ph === 'on' ? '<div class="bs-act"><button class="btn btn-primary" onclick="saveBoss(true)">보상 저장</button></div>' : '<p class="bs-hint">「새 보스 내기」를 누를 때 함께 저장돼요.</p>')
    + '<h4>🤝 우리 반 모두에게</h4><p class="bs-hint">' + (all.length ? all.map(x => escHtml(x.icon || '🎁') + ' ' + escHtml(x.name)).join(' · ') : '체육 시간 1회, 영화 보기처럼 함께 누릴 활동을 정할 수 있어요.') + '</p>'
    + '<div class="bs-act"><button class="btn btn-secondary" onclick="openClassRewardFormT()">+ 활동 더하기</button>' + (all.length ? '<button class="btn btn-secondary" onclick="goPage(\'economy\');showEconTab(\'shop\')">가게에서 고치기</button>' : '') + '</div>'
    + '<div id="class-quest-inventory"></div>';
}
function _bossForm(){
  const el = id => document.getElementById(id), c = bossCfgT();
  const num = (id, d, lo, hi) => { const n = parseInt(el(id)?.value, 10); return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : d)); };
  const txt = (id, d, was) => String((el(id) ? el(id).value : was) ?? '').trim() || d;
  const mid = num('boss-tier-mid', c.tierMid, 1, 30);
  return {
    name: txt('boss-name', '우리 반 보스', c.name).slice(0, 20), icon: txt('boss-icon', '🗿', c.icon).slice(0, 4), character: txt('boss-character', 'golem', c.character),
    maxHp: num('boss-hp', c.maxHp, 100, 1e9), deadline: txt('boss-deadline', '', c.deadline), note: txt('boss-note', '', c.note).slice(0, 60),
    rewardTitle: txt('boss-title', '', c.rewardTitle).slice(0, 20), rewardXp: num('boss-reward-xp', c.rewardXp, 0, 100000),
    rewardItemId: txt('boss-reward-item', '', c.rewardItemId), rewardItemQty: num('boss-reward-qty', c.rewardItemQty, 1, 20),
    tiered: el('boss-tiered') ? !!el('boss-tiered').checked : c.tiered, tierMid: mid, tierTop: Math.max(mid + 1, num('boss-tier-top', c.tierTop, 1, 31)),
    rewardXpBonus: num('boss-reward-xp-bonus', c.rewardXpBonus, 0, 100000)
  };
}
/* enable=false 내리기. isNew 이거나 꺼져 있었거나 이미 깼으면 새 판(피해 0부터) */
async function saveBoss(enable, isNew){
  const f = _bossForm();
  if(enable && f.deadline && f.deadline < bossTodayT()) return showToast('마감이 지난 날짜예요. 오늘이나 그 뒤로 골라 주세요.');
  try{ await settleClassBossT(); }catch(e){ showToast('공동 보상 저장을 확인하지 못했어요. 연결된 뒤 다시 눌러 주세요.'); return; }
  const c = bossCfgT(), st = bossStateT(), fresh = !!isNew || !c.roundId || !c.enabled || !!(st && st.cleared);
  save('pesk-class-boss', Object.assign({}, c, f, {enabled: !!enable, roundId: enable && fresh ? 'b' + Date.now().toString(36) : c.roundId, updatedAt: new Date().toISOString()}));
  showToast(!enable ? '보스를 내렸어요' : !fresh ? '저장했어요' : heroBossOnT() ? '🗿 새 보스를 냈어요! 아이들 화면에 바로 보여요' : '🗿 새 보스를 냈어요. 아이들에게 보이게 하려면 스위치를 켜 주세요');
  if(enable && fresh) addActivity('🗿 우리 반 보스: ' + f.name + ' (체력 ' + f.maxHp.toLocaleString() + ')');
  renderBoss(true);
}
async function resetBoss(){
  if(!await openAppConfirmModal({title:'처음부터 다시', message:'체력을 가득 채우고 처음부터 다시 시작할까요? 이번 보스에 아이들이 넣은 피해와 참여한 날이 0이 돼요.', submitText:'처음부터', danger:true})) return;
  return saveBoss(true, true);
}
/* 홈 「먼저 확인해 주세요」: 보스를 냈는데 아이들에게 안 보일 때 */
function buildBossRowsT(){
  const c = bossCfgT();
  if(!c.enabled || !c.roundId || peskShownT('boss') || (c.deadline && c.deadline < bossTodayT())) return [];
  return [{page:'adventure', icon:'settings', title:'보스가 아이들에게 안 보여요', desc:'보스를 냈지만 학생 메뉴가 꺼져 있어요. 눌러서 켜 주세요.', count:null, go:"goPage('adventure');showFileTab('adv','boss')"}];
}
