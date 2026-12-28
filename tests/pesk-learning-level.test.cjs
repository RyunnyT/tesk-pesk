// 모험을 뺀 뒤(2026-12-28): 학습 레벨은 지문·보스로 오르고, 옛 목표 조건 상품은 잠기고, 모험은 어떤 설정으로도 열리지 않는다.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const fixture=require('./economy-fixture.cjs'),L=require('../shared/literacy-core.js'),T=require('../shared/todo-schedule.js');
const html=fs.readFileSync(path.join(__dirname,'../pesk.html'),'utf8');
const sheet=()=>({date:'',status:'approved',sheet:{}});
function lit(f){
  Object.assign(f.c,{LiteracyCore:L,TodoSchedule:T});
  f.docs['pesk-literacy']={cfg:{},sheets:{[f.date]:sheet()}};
  f.run('litDoc={cfg:LiteracyCore.normalizeCfg({}),sheets:{"'+f.date+'":{date:"'+f.date+'"}}}');
}
test('지문 첫 채점은 맞힌 문항마다 학습 XP 20을 한 번만 주고, 학습 기록은 그대로 둔다',async()=>{
  const f=fixture();lit(f);
  const out=await f.c.litCommit(f.date,'first',{score:3});assert.equal(out.xp,60);
  let r=f.rec(1);assert.equal(r.xp,60);assert.equal(r.literacy[f.date].xp,60);assert.equal(r.literacy[f.date].first,3);
  assert.equal(r.goalClaims.keep,true);assert.equal(r.boss.dmg,10);assert.equal((r.game.huntEnergy||[]).length,0,'공격권은 더 쌓이지 않는다');
  await f.c.litCommit(f.date,'first',{score:4});assert.equal(f.rec(1).xp,60,'두 번째 채점은 XP를 주지 않는다');
  await f.c.litCommit(f.date,'done',{});r=f.rec(1);assert.equal(r.xp,60);assert.ok(r.literacy[f.date].coin>0);
  assert.equal(f.docs['tesk-students'][0].points,r.literacy[f.date].coin);
});
test('저장에 실패하면 XP가 생기지 않는다',async()=>{
  const f=fixture();lit(f);f.fail();await assert.rejects(f.c.litCommit(f.date,'first',{score:4}));assert.equal(f.rec(1).xp,0);
});
test('아이템 잠금: 레벨이 오를 길이 있는 반만 잠그고, 지문도 용사도 없는 반은 풀어 둔다',()=>{
  const f=fixture();Object.assign(f.c,{LiteracyCore:L});f.run('todoSchedule={weekly:{literacy:[]}};peskFeatures={}');
  assert.equal(f.c.qzRequiredLevel('pet'),1);assert.equal(f.c.qzUnlocked('hat',{minLevel:12}),true);
  f.run('peskFeatures={heroBeta:true}');assert.equal(f.c.qzRequiredLevel('pet'),5);assert.equal(f.c.qzUnlocked('pet'),false);assert.match(f.c.qzXpHow(),/보스/);
  f.run('peskFeatures={}');lit(f);assert.equal(f.c.qzRequiredLevel('hat',{minLevel:12}),12);assert.match(f.c.qzXpHow(),/지문/);
  f.run('myQuiz.xp=1000');assert.equal(f.c.qzUnlocked('pet'),true);
});
test('옛 공동 목표 조건 상품은 저절로 풀려 팔리지 않는다',()=>{
  const f=fixture();assert.equal(f.c.qzShopGoalState({requireGoal:true}).ok,false);assert.equal(f.c.qzShopGoalState({}).ok,true);
});
test('보스는 용사를 켠 반에서만 도전 카드가 보인다',()=>{
  const f=fixture();f.run('peskFeatures={}');assert.equal(f.c.bossPlayable(),false);assert.equal(f.c.buildClassBossQuestCard(),'');
  f.run('peskFeatures={heroBeta:true,boss:false}');assert.equal(f.c.bossPlayable(),false);
  f.run('peskFeatures={heroBeta:true}');assert.match(f.c.buildClassBossQuestCard(),/보스 잡으러 가기/);
});
test('학생 화면에 모험으로 가는 길이 없고, 지운 함수를 부르는 곳도 없다',()=>{
  for(const w of ['openAdventure','buildRpgPanel','rpgAnswer','qzCommit','rpgBusy','rpgStopShooter','PeskShooter','advMode','QRATE'])
    for(const file of ['pesk.html','shared/pesk-class-quest-ui.js','shared/pesk-econ-ui.js'])
      assert.ok(!fs.readFileSync(path.join(__dirname,'..',file),'utf8').includes(w),file+': '+w);
  assert.doesNotMatch(html,/⚔️ 모험<|모험 학습|모험 공격권/);
  const sw=fs.readFileSync(path.join(__dirname,'../pesk-service-worker.js'),'utf8');
  for(const m of sw.matchAll(/'\.\/([^'?]+)(\?[^']*)?'/g)){
    assert.ok(fs.existsSync(path.join(__dirname,'..',m[1])),m[1]+' 파일 있음');
    if(m[2]&&html.includes(m[1]))assert.ok(html.includes(m[1]+m[2]),m[1]+m[2]+' 버전이 학생 화면과 같음');
  }
});
