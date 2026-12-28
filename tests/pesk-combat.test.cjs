const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const G=require('../rpg-monsters.js'),R=require('../quiz-rating.js'),C=require('../shared/pesk-combat.js');
const ticket=(extra={})=>({id:'attack1',monsterId:'m_mush',bossRound:'',weaponStyle:'sword',petSkill:'',baseDamage:12,expMultiplier:1,...extra});
const prepare=(game=G.newGameState(),extra={})=>C.prepare(game,{correct:true,target:game.monsterId,day:'2026-09-09',ticket:ticket(),...extra},G).game;
const resolve=(game,extra={})=>C.resolve(game,{ticketId:'attack1',automatic:false,position:.7,...extra},G,R);
test('legacy and English questions always have finite base damage',()=>{
  for(const difficulty of [undefined,null,NaN,Infinity])assert.equal(G.damageFor(1100,difficulty,R.expectedScore),12);
});
test('three weapons and their premium skins map to supported controls',()=>{
  assert.equal(C.weaponFor('w_sword_flame').id,'sword');assert.equal(C.weaponFor('w_staff_arcane').id,'staff');
  assert.equal(C.weaponFor('w_axe_gold').id,'axe');assert.equal(C.weaponFor(null,'staff').id,'staff');
});
test('timing never reduces earned damage; easy attack skips bonus',()=>{
  for(const w of Object.values(C.WEAPONS))for(const p of [0,.2,.6,1,NaN]){
    const hit=C.timing(w,p,false,false);assert.ok(hit.multiplier>=1 && hit.multiplier<=1.15);
    assert.equal(C.timing(w,p,true,true).multiplier,1);
  }
});
test('hold meter has bounded positions and a wider focus window',()=>{
  for(const w of Object.values(C.WEAPONS))for(const t of [-1,0,500,1500,5000])assert.ok(C.power(t,w)>=0&&C.power(t,w)<=1);
  assert.equal(C.timing(C.WEAPONS.sword,.42,false,false).strong,false);
  assert.equal(C.timing(C.WEAPONS.sword,.42,true,false).strong,true);
});
test('correct answer creates a resumable attack, not immediate damage',()=>{
  const g=prepare();assert.equal(g.hp,36);assert.equal(g.petCharge,1);
  assert.deepEqual(G.normalizeGame(JSON.parse(JSON.stringify(g))).pendingAttack,{...ticket(),power:10});
  assert.throws(()=>prepare(g),/ATTACK_PENDING/);
});
test('one attack is consumed exactly once and cannot repeat rewards',()=>{
  const hit=resolve(prepare());assert.equal(hit.damage,14);assert.equal(hit.game.hp,22);
  assert.equal(hit.game.pendingAttack,null);assert.throws(()=>resolve(hit.game),/ATTACK_ALREADY_USED/);
});
test('defeat gives experience once and leaves a visible defeated monster',()=>{
  const game=G.newGameState();game.hp=5;const hit=resolve(prepare(game));
  assert.equal(hit.game.hp,0);assert.equal(hit.game.kills.m_mush,1);assert.equal(hit.exp,18);
  assert.throws(()=>resolve(hit.game),/ATTACK_ALREADY_USED/);
});
test('pet skills require three charges and have different roles',()=>{
  let g=prepare({...G.newGameState(),petCharge:2},{ticket:ticket({petSkill:'attack'})});
  let hit=resolve(g,{usePet:true});assert.equal(hit.damage,17);assert.equal(hit.game.petCharge,0);
  g=prepare({...G.newGameState(),petCharge:2},{ticket:ticket({petSkill:'guard'})});
  hit=resolve(g,{usePet:true});assert.equal(hit.game.petShield,true);
  const wrong=C.prepare(hit.game,{correct:false,target:'m_mush',day:'2026-09-09'},G);
  assert.equal(wrong.guarded,true);assert.equal(wrong.game.petShield,false);assert.equal(wrong.game.hp,hit.game.hp);
  g=prepare(G.newGameState(),{ticket:ticket({petSkill:'attack'})});
  hit=resolve(g,{usePet:true});assert.equal(hit.skill,'');assert.equal(hit.game.petCharge,1);
});
test('passive legendary guard is limited to three a day and resets next day',()=>{
  let game={...G.newGameState(),hp:10};
  for(let i=0;i<3;i++){const out=C.prepare(game,{correct:false,target:'m_mush',day:'2026-09-09',passiveGuard:true},G);assert.equal(out.guarded,true);game=out.game;}
  const out=C.prepare(game,{correct:false,target:'m_mush',day:'2026-09-09',passiveGuard:true},G);assert.equal(out.guarded,false);
  assert.equal(C.prepare(out.game,{correct:false,target:'m_mush',day:'2026-09-10',passiveGuard:true},G).guarded,true);
});
test('boss title tags survive normalization including the round ID',()=>{
  const tag='b123456789:함께 골렘을 물리친 우리 반';assert.equal(G.normalizeBossRec({titles:[tag]}).titles[0],tag);
});

test('diagnostic stays within the configured type pool',()=>{
  const st=R.newDiagnostic('test',1100,['MIX-01']);while(!st.done){const q=R.diagnosticNext(st);assert.equal(q.typeCode,'MIX-01');R.diagnosticAnswer(st,true);}assert.equal(st.history.length,10);
});
test('regions open by total kills and the picker only uses open regions',()=>{
  const g=G.newGameState();assert.deepEqual(G.unlockedRegions(g).map(r=>r.id),['field']);
  for(let i=0;i<50;i++)assert.equal(G.randomMonster('m_mush',Math.random,g).region,'field');
  g.kills={m_mush:8};assert.deepEqual(G.unlockedRegions(g).map(r=>r.id),['field','cave']);assert.deepEqual(G.nextRegionInfo(g).remain,12);
  assert.ok(G.MONSTERS.every(m=>m.pattern));
});
test('legacy boss-targeted adventure records return to a real monster',()=>{
  const g=G.normalizeGame({monsterId:'__boss__',hp:0,pendingAttack:{id:'old',monsterId:'__boss__',bossRound:'round1',baseDamage:12}});
  assert.equal(g.monsterId,'m_mush');assert.equal(g.hp,36);assert.equal(g.pendingAttack.monsterId,'__boss__');
  assert.equal(G.randomMonster('m_mush',()=>0).id,'m_worm');assert.equal(G.randomMonster('m_mush',()=>0.9999).id,'m_dragon');
});
test('equipped item power adds up and multiplies the real damage (1% per point, capped)',()=>{
  const full=C.powerOf({weapon:'w_axe_gold',top:'t_plate',bottom:'l_plate',shoes:'e_plate',hat:'a_horned_flame',pet:'p_chick_g'},'legend');
  assert.equal(full.total,51);assert.equal(full.bonusPct,41);assert.equal(full.parts.length,6);
  assert.equal(C.powerOf({}).total,10,'bare hands keep the base power');
  assert.equal(C.itemPower('weapon','w_new_unknown'),6,'new items fall back to the slot default');
  assert.equal(C.itemPower('face','f_smile'),0,'faces and hair never add power');
  assert.equal(C.itemPower('pet','p_dog','rare'),5);
  assert.equal(C.powerMultiplier(999),1.5);assert.equal(C.powerMultiplier(undefined),1);
  const plain=resolve(prepare()).damage;
  const strong=C.resolve({...prepare(),pendingAttack:{...prepare().pendingAttack,power:40}},{ticketId:'attack1',automatic:false,position:.7},G,R).damage;
  assert.equal(plain,14);assert.equal(strong,18,'12 x 1.15 strong hit x 1.30 power');
});
test('old tickets without power keep their previous damage and power survives saving',()=>{
  const g=prepare();assert.equal(G.normalizeGame({...g,pendingAttack:{...g.pendingAttack}}).pendingAttack.power,10);
  assert.equal(G.normalizeGame({...g,pendingAttack:{...g.pendingAttack,power:33}}).pendingAttack.power,33);
  assert.equal(G.normalizeGame({...g,pendingAttack:{...g.pendingAttack,power:500}}).pendingAttack.power,60);
  assert.equal(resolve(prepare()).damage,14);
});

/* ── 🗺️ 월드맵 · 단원 보스 (지도 화면은 보류 — 규칙만 rpg-monsters.js 에 남겨 둔다) ── */
test('world map: teacher-opened units only, stages open in order, boss clears the unit',()=>{
  const prev=globalThis.QUIZ,box={};vm.createContext(box);box.window=box;vm.runInContext(fs.readFileSync(path.join(__dirname,'../quiz-bank.js'),'utf8'),box);globalThis.QUIZ=box.QUIZ;
  try{
    const g=G.newGameState();
    let map=G.worldMap({subject:'math',grade:5,term:1,openUnits:[2,3],game:g});
    // 문제은행 샌드박스에서 만든 배열이라 일반 배열로 옮겨서 비교한다
    assert.equal(map.islands.length,6);assert.deepEqual([...map.islands.filter(i=>i.open).map(i=>i.no)],[2,3]);
    assert.equal(G.mapFrontier(map),'st|m|5-1|2|0');
    const ids=[...map.islands[1].stages.map(s=>s.id)];assert.deepEqual([...map.islands[1].stages.map(s=>s.unlocked)],[true,false,false,false]);
    assert.deepEqual(ids.map(id=>G.monsterById(id).hp),G.STAGE_HP);assert.equal(G.monsterById(ids[3]).unitBoss,true);assert.match(G.monsterById(ids[3]).name,/약수와 배수 수호자/);
    g.kills={[ids[0]]:1,[ids[1]]:1,[ids[2]]:1};map=G.worldMap({subject:'math',grade:5,term:1,openUnits:[2,3],game:g});
    assert.equal(G.stageCanEnter(map,ids[3]),true);assert.equal(map.islands[1].cleared,false);
    g.kills[ids[3]]=1;map=G.worldMap({subject:'math',grade:5,term:1,openUnits:[2,3],game:g});assert.equal(map.islands[1].cleared,true);assert.equal(map.clearedCount,1);
    assert.equal(G.mapFrontier(map),'st|m|5-1|3|0');assert.equal(G.nextStageId(ids[2]),ids[3]);assert.equal(G.nextStageId(ids[3]),null);
    assert.equal(G.stageCanEnter(map,'st|m|5-1|4|0'),false,'closed unit');
    const all=G.worldMap({subject:'math',grade:5,term:1,openUnits:[],game:g});assert.ok(all.islands.every(i=>i.open),'no selection opens every unit');
    const eng=G.worldMap({subject:'english',grade:3,game:g});assert.ok(eng.islands.length>=4&&eng.islands.every(i=>i.open));
    assert.equal(G.parseStage('st|m|5|1|0'),null);assert.equal(G.parseStage('st|e|5-1|1|0'),null);assert.equal(G.parseStage('st|m|5-1|1|4'),null);
    const n=G.normalizeGame({monsterId:ids[1],hp:20,kills:{[ids[0]]:2,bogus:1},stageHp:{[ids[0]]:999,nope:3}});
    assert.equal(n.monsterId,ids[1]);assert.equal(n.hp,20);assert.deepEqual(n.kills,{[ids[0]]:2});assert.deepEqual(n.stageHp,{[ids[0]]:40});
  }finally{if(prev===undefined)delete globalThis.QUIZ;else globalThis.QUIZ=prev;}
});
