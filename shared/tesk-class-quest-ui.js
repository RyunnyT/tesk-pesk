/* Teacher setup and completion of class-wide activity rewards. */
function classRewardFormToggle(prefix){
  const on = !!document.getElementById(prefix+'-boss-reward')?.checked;
  ['price','stock','pay','goal'].forEach(key => {
    const input = document.getElementById(prefix+'-'+key);
    if(input){ input.disabled = on; input.closest('.form-group')?.classList.toggle('class-reward-unused', on); }
  });
  const goal = document.getElementById(prefix+'-goal-target');
  if(goal) goal.disabled = on;
}
function openClassRewardFormT(){
  document.getElementById('shop-name').value='체육 시간 1회';
  document.getElementById('shop-icon').value='⚽';
  document.getElementById('shop-price').value='0';
  document.getElementById('shop-stock').value='1';
  document.getElementById('shop-pay').value='coin';
  document.getElementById('shop-goal').checked=false;
  document.getElementById('shop-boss-reward').checked=true;
  classRewardFormToggle('shop');onShopGoalToggle('shop');
  openModal('modal-add-shop');
}
function classBossRewardSummaryT(){
  const selected = window.PeskBossQuest.rewards(shopItems);
  return '<div class="form-editor-summary"><b>🎁 학급 공동 활동 보상</b><p style="margin:8px 0">'
    + (selected.length ? selected.map(x => escHtml(x.icon || '🎁')+' '+escHtml(x.name)).join(' · ') : '아직 지정한 보상이 없어요. 상점에서 예: 체육 시간 1회, 영화 감상 시간을 추가하세요.')
    + '</p><p>보스 한 판을 무찌르면 지정한 활동이 각각 1회 열려요. 우리 반이 함께 사용하며, 코인·XP·판매 재고는 차감하지 않아요.</p>'
    + '<p class="insight-help">보스 처치 순간의 보상 설정이 적용됩니다. 이미 획득한 보상은 이후 상점 수정과 관계없이 유지됩니다.</p>'
    + '<button class="btn btn-sm btn-primary" onclick="openClassRewardFormT()">+ 공동 활동 보상 추가</button> '
    + '<button class="btn btn-sm btn-secondary" onclick="goPage(\'economy\');showEconTab(\'shop\')">상점에서 보상 관리</button></div>';
}
function bossPersonalRewardFormT(c){
  const items=shopItems.filter(x=>!x.bossReward && x.id);
  const tierOn = c.tiered || !c.roundId || !c.enabled;
  return '<div class="form-editor-summary"><b>👤 보스 참여 학생 개인 보상</b><p class="insight-help">보스를 쓰러뜨리면 이번 판에 <b>참여한 날 수</b>에 따라 자동 지급해요. 보스가 쓰러진 날 안에 싸운 학생은 늦게 싸웠어도 참여로 인정돼요. 하루 한 번 도전해서 피해를 주면 1일이에요. 접속 중이지 않은 참여자도 받습니다.</p>'
    + '<label class="qz-switch" style="margin:4px 0 8px;"><input type="checkbox" id="boss-tiered"'+(tierOn?' checked':'')+'> 🔥 참여일 단계 보상 사용 (무임승차 방지)</label>'
    + '<div class="qz-row">'
    + '<label class="qz-field"><span>기본 보상 기준 (참여일)</span><input class="form-input" id="boss-tier-mid" type="number" min="1" max="30" value="'+c.tierMid+'"><small>미만이면 칭호만</small></label>'
    + '<label class="qz-field"><span>추가 보상 기준 (참여일)</span><input class="form-input" id="boss-tier-top" type="number" min="2" max="31" value="'+c.tierTop+'"></label>'
    + '<label class="qz-field"><span>추가 보상 XP</span><input class="form-input" id="boss-reward-xp-bonus" type="number" min="0" max="100000" value="'+c.rewardXpBonus+'"></label></div>'
    + (c.roundId && c.enabled && !c.tiered ? '<p class="insight-help" style="color:var(--gold);">지금 진행 중인 판은 예전 규칙(피해를 1이라도 주면 모두 같은 보상)이에요. 체크하고 저장하면 이번 판부터 단계 보상이 되지만, 참여일은 업데이트 이후 도전한 날부터 세요.</p>' : '')
    + '<div class="qz-row">'
    + '<label class="qz-field"><span>참여자마다 학습 XP</span><input class="form-input" id="boss-reward-xp" type="number" min="0" max="100000" value="'+c.rewardXp+'"></label>'
    + '<label class="qz-field"><span>참여자마다 개인 상품</span><select class="form-input" id="boss-reward-item"><option value="">지급 안 함</option>'+items.map(x=>'<option value="'+escHtml(x.id)+'" '+(x.id===c.rewardItemId?'selected':'')+'>'+escHtml(x.name)+'</option>').join('')+'</select></label>'
    + '<label class="qz-field"><span>개인 상품 수량</span><input class="form-input" id="boss-reward-qty" type="number" min="1" max="20" value="'+c.rewardItemQty+'"></label></div>'
    + '<p class="insight-help">단계 보상을 쓰면: 참여 1일 이상 → 칭호 · 기본 기준 이상 → 칭호 + XP + 개인 상품 · 추가 기준 이상 → 여기에 추가 XP. 개인 상품은 내 보관함에 지급되며 판매 재고나 학생 잔액은 차감하지 않아요. 전체 활동 보상은 별도로 지정하세요.</p>'
    + (qzActiveGoalsT().some(g=>g.enabled&&g.rewardXp>0)?'<button type="button" class="btn btn-sm btn-secondary" onclick="importLegacyGoalXpT()">이전 목표의 XP 보상 가져오기</button>':'')+'</div>';
}
function importLegacyGoalXpT(){
  const total=qzActiveGoalsT().filter(g=>g.enabled).reduce((sum,g)=>sum+Number(g.rewardXp||0),0);
  document.getElementById('boss-reward-xp').value=Math.min(100000,total);
  showToast('이전 목표의 XP를 가져왔어요. 보스 설정 저장을 누르면 적용됩니다.');
}
let classQuestRenderVersion = 0;
async function renderClassQuestInventoryT(){
  const box = document.getElementById('class-quest-inventory');
  if(!box) return;
  const version = ++classQuestRenderVersion;
  if(!window._db || !window._fsGetDoc){box.textContent='학급 연결 후 획득한 공동 보상이 표시됩니다.';return;}
  box.textContent = '공동 보상을 불러오는 중…';
  try{
    const snap = await window._fsGetDoc(window._fsDoc(window._db,'classrooms',TESK_ROOM,'data','pesk-purchases'));
    if(version !== classQuestRenderVersion) return;
    const rows = (snap.exists() ? snap.data().value || [] : []).filter(p => p.scope === 'class' && p.source === 'boss_quest').reverse();
    box.innerHTML = '<h3 style="font-size:14px;margin:16px 0 10px">우리 반이 획득한 공동 보상</h3>'
      + (rows.length ? rows.map(p => {
        const done = p.status === 'used_all' || p.status === 'used' || Number(p.usedQty || 0) >= 1;
        return '<div class="form-field-card"><b>'+escHtml(p.icon || '🎁')+' '+escHtml(p.itemName)+'</b>'
          + '<p class="insight-help">'+escHtml(p.bossName || '보스')+' 처치 · '+escHtml(p.date || '')+' · 학급 전체 1회</p>'
          + (done ? '<span>✅ 제공 완료</span>' : '<button class="btn btn-sm btn-primary" data-class-reward="'+escHtml(p.id)+'">제공 완료로 표시</button>')+'</div>';
      }).join('') : '<p class="insight-help">아직 획득한 공동 보상이 없어요. 보스를 처치하면 여기에 표시됩니다.</p>');
    box.querySelectorAll('[data-class-reward]').forEach(button => button.addEventListener('click', () => completeClassRewardT(button.dataset.classReward)));
  }catch(e){box.textContent='공동 보상을 불러오지 못했어요. 우리 반 보스 화면을 다시 열어 주세요.';}
}
async function completeClassRewardT(id){
  if(!await openAppConfirmModal({title:'공동 보상 제공 완료',message:'우리 반과 이 활동을 진행했나요? 완료하면 모든 학생에게 제공 완료로 표시됩니다.',submitText:'제공 완료'})) return;
  try{
    const ref = window._fsDoc(window._db,'classrooms',TESK_ROOM,'data','pesk-purchases');
    await window._fsRunTxn(window._db, async txn => {
      const snap = await txn.get(ref);
      const rows = window.PeskBossQuest.complete(snap.exists() ? snap.data().value || [] : [], id);
      txn.set(ref, {value:rows, updatedAt:new Date().toISOString()});
    });
    showToast('우리 반 공동 활동을 제공 완료로 표시했어요.');
    await renderClassQuestInventoryT();
  }catch(e){showToast(e.message || '저장하지 못했어요. 다시 시도해주세요.');}
}
async function settleClassBossT(){
  if(!window._db || !window._fsRunTxn) return;
  const store = quizStoreT();
  const out = await window.PeskBossQuest.settle({db:window._db, store,
    ref:key => window._fsDoc(window._db,'classrooms',TESK_ROOM,'data',key),runTransaction:window._fsRunTxn});
  qzProgress = out.changed ? await store.loadAllFull() : qzProgress;   // 교사 화면은 전체 기록을 쓴다
}
