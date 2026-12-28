// 교사 화면(예시 학급 미리보기): 모험 설정이 없고, 보스는 용사를 켠 반에서만 열린다고 안내하며, 옛 목표 조건은 걸린 상품에서만 보이고 풀 수 있다.
// 정적 서버(127.0.0.1:8765)가 떠 있어야 한다. 실제 학급은 읽거나 바꾸지 않는다.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'||/fonts\.|cdn.jsdelivr/.test(r.request().url())?r.continue():r.abort());
    await page.goto('http://127.0.0.1:8765/_teacher_ui_preview.html');
    const f=await page.locator('iframe').elementHandle().then(x=>x.contentFrame());
    await f.waitForFunction(()=>window.TeskUI&&document.querySelectorAll('.attention-row').length>=2);
    fs.mkdirSync('output/no-adventure',{recursive:true});
    const shot=n=>page.screenshot({path:'output/no-adventure/teacher-'+n+'.png'});
    // 학생 메뉴 스위치
    assert.equal(await f.evaluate(()=>document.querySelectorAll('[data-feat="hunt"]').length),0);
    // 상품 추가 창에는 목표 조건이 없다
    await f.evaluate(()=>{goPage('economy');openModal('modal-add-shop');});
    assert.equal(await f.locator('#shop-goal').count(),0);await page.waitForTimeout(400);await shot('add-shop');
    await f.evaluate(()=>closeModal('modal-add-shop'));
    // 수정 창: 옛 조건이 걸린 상품에서만 보이고, 끄면 풀린다
    const [plain,old]=await f.evaluate(()=>{shopItems.push({id:'n1',name:'일반',price:10,stock:5},{id:'n2',name:'옛 조건 상품',price:10,stock:5,requireGoal:true});return [shopItems.length-2,shopItems.length-1];});
    await f.evaluate(i=>editShopItem(i),plain);assert.equal(await f.locator('#edit-shop-goal-box').isVisible(),false);await f.evaluate(()=>closeModal('modal-edit-shop'));
    await f.evaluate(i=>editShopItem(i),old);assert.equal(await f.locator('#edit-shop-goal-box').isVisible(),true);await page.waitForTimeout(400);await shot('edit-shop');
    await f.locator('#edit-shop-goal').uncheck();await f.evaluate(()=>saveEditShopItem());
    assert.equal(await f.evaluate(i=>!!shopItems[i].requireGoal,old),false);
    // 보스 화면
    const boss=async hero=>{await f.evaluate(h=>{saveLocal('pesk-features',{heroBeta:h});goPage('adventure');showFileTab('adv','boss');renderBoss();},hero);await page.waitForTimeout(300);return f.locator('#boss-panel').innerText();};
    assert.match(await boss(false),/지금은 학생이 보스에 도전할 수 없어요/);await shot('boss-off');
    assert.doesNotMatch(await boss(true),/지금은 학생이 보스에 도전할 수 없어요/);await shot('boss-on');
    const seen=await f.locator('#boss-panel').innerText();assert.doesNotMatch(seen,/모험|공격권/);
    await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);
    assert.equal(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'휴대폰 가로 넘침');await shot('boss-mobile');
    assert.deepEqual(errors,[]);console.log('teacher-no-adventure smoke ok');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
