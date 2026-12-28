/* Shared boss quest settlement. Reward stock is separate from normal shop sales. */
(function(root, factory){
  if(typeof module === 'object' && module.exports) module.exports = factory(require('../rpg-monsters.js'));
  else root.PeskBossQuest = factory(root.RPG);
})(typeof window !== 'undefined' ? window : globalThis, function(RPG){
  'use strict';
  const GOAL_ID = '__boss__';
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);
  function rewards(items){
    const seen = new Set();
    return (Array.isArray(items) ? items : []).filter(item => {
      if(!item || item.bossReward !== true || !item.id || seen.has(String(item.id))) return false;
      seen.add(String(item.id)); return true;
    });
  }
  function awardId(round, item){
    return 'class-boss:' + [round, item].map(x => encodeURIComponent(String(x))).join(':');
  }
  function plan(cfg, progress, items, purchases, at = new Date().toISOString()){
    const all = {...(progress || {})}, buys = (Array.isArray(purchases) ? purchases : []).slice();
    const state = RPG.bossState(cfg, all, []);
    const result = {all, buys, changed:false, granted:0, participants:[], tiers:{}};
    if(!state.on || !state.cleared) return result;
    const round = state.cfg.roundId, ledger = all.__classBossQuest || {}, rounds = ledger.rounds || {};
    if(own(rounds, round)) return result;
    const entries = [];
    for(const item of rewards(items)){
      const id = awardId(round, item.id);
      entries.push({id:String(item.id), name:String(item.name || '공동 보상'), icon:String(item.icon || '🎁')});
      if(buys.some(p => p.id === id)) continue;
      buys.push({id, scope:'class', studentNum:0, studentName:'우리 반 공동 보상', accountUid:'',
        itemId:String(item.id), itemName:String(item.name || '공동 보상'), icon:String(item.icon || '🎁'),
        price:0, paidWith:'reward', source:'boss_quest', bossRound:round,
        bossName:state.cfg.name, date:new Date(at).toLocaleDateString('ko-KR', {timeZone:'Asia/Seoul'}),
        createdAt:at, status:'pending', qty:1});
      result.granted++;
    }
    // Freeze eligibility and rewards in the same transaction as the final attack.
    // A later login, a new round, or changing settings cannot replay this grant.
    const personalItem=(Array.isArray(items)?items:[]).find(item=>item && !item.bossReward && String(item.id)===state.cfg.rewardItemId);
    for(const [key,record] of Object.entries(all)){
      if(!/^\d+$/.test(key) || Number(key)<=0) continue;
      const boss=RPG.normalizeBossRec(record?.boss);
      // 참여일 단계: 1 칭호만 · 2 칭호+XP+개인 상품 · 3 여기에 추가 XP (예전 판은 참여자 모두 2)
      const tier=RPG.bossTier(record?.boss, state.cfg);
      if(boss.roundId!==round || tier<=0) continue;
      result.participants.push(Number(key));
      result.tiers[key]=tier;
      const tag=round+':'+state.cfg.rewardTitle;
      if(state.cfg.rewardTitle && !boss.titles.includes(tag)) boss.titles.push(tag);
      const xp=Number(record.xp);
      const gainXp=(tier>=2?state.cfg.rewardXp:0)+(tier>=3?state.cfg.rewardXpBonus:0);
      if(gainXp || state.cfg.rewardTitle) all[key]={...record, boss:{...(record.boss||{}),...boss},
        xp:(Number.isFinite(xp)?Math.max(0,xp):0)+gainXp};
      if(personalItem && tier>=2){
        const id='personal-boss:'+ [round,key,personalItem.id].map(x=>encodeURIComponent(String(x))).join(':');
        if(!buys.some(p=>p.id===id)){
          buys.push({id,scope:'student',studentNum:Number(key),studentName:String(record.studentName||key+'번'),accountUid:String(record.accountUid||''),
            itemId:String(personalItem.id),itemName:String(personalItem.name||'보스 참여 보상'),icon:String(personalItem.icon||'🎁'),
            price:0,paidWith:'reward',source:'boss_quest',bossRound:round,bossName:state.cfg.name,
            date:new Date(at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'}),createdAt:at,status:'pending',qty:state.cfg.rewardItemQty});
          result.granted++;
        }
      }
    }
    // Keep old ledgers final: this schema upgrade does not retroactively pay old rounds.
    all.__classBossQuest = {...ledger, rounds:{...rounds, [round]:{at, items:entries, bossName:state.cfg.name,
      participants:result.participants,tiers:result.tiers,tiered:state.cfg.tiered,rewardXp:state.cfg.rewardXp,rewardXpBonus:state.cfg.rewardXpBonus,rewardTitle:state.cfg.rewardTitle,
      personalItem:personalItem?{id:String(personalItem.id),name:String(personalItem.name),qty:state.cfg.rewardItemQty}:null}}};
    result.changed = true;
    return result;
  }
  /* 쓰러진 날(한국 날짜). 예전 정산(참여자 명단이 없는 판)은 '' — 나중 참여를 받지 않는다 */
  function killDay(done){
    const t = done && Array.isArray(done.participants) ? new Date(done.at) : null;
    return t && !isNaN(t) ? t.toLocaleDateString('en-CA', {timeZone:'Asia/Seoul'}) : '';
  }
  /* 정산이 끝난 뒤, 쓰러진 날 안에 싸운 결과가 늦게 온 학생 한 명에게 보상을 준다.
     보상은 정산 때 굳힌 것(done) 그대로, 이미 받은 단계보다 오른 만큼만 → 여러 번 불러도 한 번.
     반환 null(줄 것 없음) 또는 {record, buys, granted, ledger} */
  function lateJoin(cfgRaw, ledger, num, record, items, purchases, at = new Date().toISOString()){
    const cfg = RPG.normalizeBoss(cfgRaw), round = cfg.roundId, done = ((ledger || {}).rounds || {})[round], key = String(num);
    if(!killDay(done)) return null;
    const had = Number((done.tiers || {})[key]) || (done.participants.map(Number).includes(Number(num)) ? 2 : 0);
    const tier = RPG.bossTier(record && record.boss, {...cfg, tiered:!!done.tiered});
    if(tier <= had) return null;
    const boss = RPG.normalizeBossRec(record.boss), tag = round + ':' + done.rewardTitle, xp = Number(record.xp);
    if(done.rewardTitle && !boss.titles.includes(tag)) boss.titles.push(tag);
    const gain = (had < 2 && tier >= 2 ? Number(done.rewardXp) || 0 : 0) + (had < 3 && tier >= 3 ? Number(done.rewardXpBonus) || 0 : 0);
    const buys = (Array.isArray(purchases) ? purchases : []).slice(), item = done.personalItem;
    let granted = 0;
    if(item && had < 2 && tier >= 2){
      const id = 'personal-boss:' + [round,key,item.id].map(x => encodeURIComponent(String(x))).join(':');
      if(!buys.some(p => p.id === id)){
        const shop = (Array.isArray(items) ? items : []).find(x => x && String(x.id) === String(item.id));
        buys.push({id,scope:'student',studentNum:Number(num),studentName:String(record.studentName||key+'번'),accountUid:String(record.accountUid||''),
          itemId:String(item.id),itemName:String(item.name||'보스 참여 보상'),icon:String((shop && shop.icon)||'🎁'),
          price:0,paidWith:'reward',source:'boss_quest',bossRound:round,bossName:done.bossName,
          date:new Date(at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'}),createdAt:at,status:'pending',qty:item.qty});
        granted = 1;
      }
    }
    const participants = done.participants.map(Number).includes(Number(num)) ? done.participants : [...done.participants, Number(num)].sort((a, b) => a - b);
    return {granted, buys, record:{...record, boss:{...(record.boss||{}),...boss}, xp:(Number.isFinite(xp)?Math.max(0,xp):0)+gain},
      ledger:{...ledger, rounds:{...ledger.rounds, [round]:{...done, participants, tiers:{...(done.tiers||{}), [key]:tier}}}}};
  }
  function complete(purchases, id, at = new Date().toISOString()){
    const rows = (purchases || []).map(p => ({...p}));
    const row = rows.find(p => p.id === id && p.scope === 'class' && p.source === 'boss_quest');
    if(!row) throw new Error('공동 보상을 찾을 수 없어요.');
    if(row.status === 'used_all' || row.status === 'used' || Number(row.usedQty || 0) >= 1)
      throw new Error('이미 제공 완료한 공동 보상이에요.');
    Object.assign(row, {usedQty:1, status:'used_all', completedAt:at, completedBy:'teacher'});
    return rows;
  }
  /* 학생별 문서(PeskQuizStore) 트랜잭션 안에서 정산한다.
     ctx.all 은 반 요약 + (있으면) 내 전체 기록. 보상을 받는 참여자는 전체 기록을 따로 읽어 와서 고친다.
     쓰기는 하지 않는다 — 부르는 쪽이 store.save(ctx, out.records, {summary:true, ledger:out.ledger}) 로 저장한다. */
  async function settleInTxn(store, ctx, cfg, items, purchases, at = new Date().toISOString()){
    const state = RPG.bossState(cfg, ctx.all, []);
    if(!state.on || !state.cleared) return null;
    const rounds = (ctx.all.__classBossQuest || {}).rounds || {};
    if(own(rounds, state.cfg.roundId)) return null;
    const map = {...ctx.all};
    for(const [k, rec] of Object.entries(ctx.all)){
      if(!/^\d+$/.test(k) || Number(k) <= 0 || (ctx.num != null && Number(k) === Number(ctx.num))) continue;
      if(RPG.bossTier(rec && rec.boss, state.cfg) <= 0) continue;
      map[k] = await store.loadFull(ctx, k);
    }
    const result = plan(cfg, map, items, purchases, at);
    if(!result.changed) return null;
    const records = {};
    result.participants.forEach(k => { records[k] = result.all[k]; });
    return {result, records, ledger: result.all.__classBossQuest};
  }
  async function settle({db, ref, runTransaction, store, num = null}){
    let output;
    if(store) await runTransaction(db, async txn => {
      const ctx = await store.open(txn, num, {cls:true});
      const snaps = await Promise.all(['pesk-class-boss','tesk-shop','pesk-purchases'].map(key => txn.get(ref(key))));
      const [cfgRaw, items, buys] = snaps.map(s => s.exists() ? s.data().value : undefined);
      const at = new Date().toISOString();
      const out = await settleInTxn(store, ctx, cfgRaw, items, buys, at);
      output = out ? out.result : {all:ctx.all, buys:Array.isArray(buys) ? buys : [], changed:false, granted:0, participants:[], tiers:{}};
      output.cfg = RPG.normalizeBoss(cfgRaw);
      if(out){
        const summary = store.save(ctx, out.records, {summary:true, ledger:out.ledger});
        if(out.result.granted) txn.set(ref('pesk-purchases'), {value:out.result.buys, updatedAt:at});
        // 화면용: 반 요약 + 내 전체 기록
        output.all = {...summary};
        if(num != null) output.all[num] = out.records[num] || ctx.mine;
      }
    });
    else await runTransaction(db, async txn => {
      const keys = ['pesk-class-boss','pesk-quiz-progress','tesk-shop','pesk-purchases'];
      const snaps = await Promise.all(keys.map(key => txn.get(ref(key))));
      const values = snaps.map(s => s.exists() ? s.data().value : undefined);
      const at = new Date().toISOString();
      output = plan(values[0], values[1], values[2], values[3], at);
      output.cfg = RPG.normalizeBoss(values[0]);
      if(output.changed){
        txn.set(ref('pesk-quiz-progress'), {value:output.all, updatedAt:at});
        if(output.granted) txn.set(ref('pesk-purchases'), {value:output.buys, updatedAt:at});
      }
    });
    return output;
  }
  return {GOAL_ID, rewards, awardId, plan, killDay, lateJoin, complete, settle, settleInTxn};
});
