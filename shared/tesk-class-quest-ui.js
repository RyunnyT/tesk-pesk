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
  document.getElementById('shop-boss-reward').checked=true;
  classRewardFormToggle('shop');
  openModal('modal-add-shop');
}
let classQuestRenderVersion = 0;
async function renderClassQuestInventoryT(){
  const box = document.getElementById('class-quest-inventory');
  if(!box) return;
  const version = ++classQuestRenderVersion;
  if(!window._db || !window._fsGetDoc){box.textContent='';return;}
  box.textContent = '';
  try{
    const snap = await window._fsGetDoc(window._fsDoc(window._db,'classrooms',TESK_ROOM,'data','pesk-purchases'));
    if(version !== classQuestRenderVersion) return;
    const rows = (snap.exists() ? snap.data().value || [] : []).filter(p => p.scope === 'class' && p.source === 'boss_quest').reverse();
    const wait = rows.filter(p => !(p.status === 'used_all' || p.status === 'used' || Number(p.usedQty || 0) >= 1)).length;
    if(wait) box.closest('details').open = true;   // 아직 안 해 준 활동이 있으면 펼쳐서 보인다
    box.innerHTML = (rows.length ? '<h4>🏅 지금까지 받은 활동</h4>' : '')
      + (rows.length ? rows.map(p => {
        const done = p.status === 'used_all' || p.status === 'used' || Number(p.usedQty || 0) >= 1;
        return '<div class="form-field-card"><b>'+escHtml(p.icon || '🎁')+' '+escHtml(p.itemName)+'</b>'
          + '<p class="insight-help">'+escHtml(p.bossName || '보스')+' 처치 · '+escHtml(p.date || '')+' · 학급 전체 1회</p>'
          + (done ? '<span>✅ 제공 완료</span>' : '<button class="btn btn-sm btn-primary" data-class-reward="'+escHtml(p.id)+'">제공 완료로 표시</button>')+'</div>';
      }).join('') : '');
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
