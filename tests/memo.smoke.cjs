// 알림장: 교사가 적어 보내기 → 학생 첫 화면에서 「챙겼어요」 → 교사 첫 화면에 아직인 학생. 가상 학급, 바깥 연결 없음.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const PORT=process.env.PORT||8765,BASE='http://127.0.0.1:'+PORT,OUT='output/memo',D='classrooms/test/data/',DONE=D+'pesk-quiz-progress/students/memo-done',MEMO=D+'pesk-memo',NOW='2027-04-13T09:00:00';
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[],ok=m=>console.log('PASS '+m);
 try{
  const acc=n=>({id:'test'+n,pw:'pass',accountUid:'student'+n,sessionVersion:1,mustChangePassword:false,studentNum:n,roomId:'test'}),kids=[{num:1,name:'하늘',points:0},{num:2,name:'다온',points:0},{num:3,name:'가람',points:0}];
  const docs={'classCodes/123456':{roomId:'test'},'classrooms/test/info/meta':{className:'테스트 학급'},[D+'tesk-accounts']:{value:{1:acc(1)}},[D+'tesk-students']:{value:kids},[D+'tesk-settings']:{value:{className:'테스트 학급'}},[D+'pesk-writings']:{value:[]}};
  let fail=false;const reads=[],merge=(a,b)=>{const o={...a};for(const [k,v] of Object.entries(b))o[k]=v&&typeof v==='object'&&!Array.isArray(v)?merge(o[k]||{},v):v;return o;};
  const fake=async(_,op,key,value)=>{
   if(op==='get'){reads.push(key);return docs[key]??null;}
   if(op==='list')return Object.entries(docs).filter(([k])=>k.startsWith(key+'/')&&!k.slice(key.length+1).includes('/')).map(([k,v])=>({id:k.split('/').at(-1),value:v}));
   if(fail)throw Error('offline');if(op==='merge')docs[key]=merge(docs[key]||{},value);
   if(op==='commit')for(const [k,v]of value)if(v===null)delete docs[k];else docs[k]=v;
  };
  const api=()=>{
   const ref=(base,...parts)=>{const p=[base?.path,...(parts.length?parts:[crypto.randomUUID()])].filter(Boolean).join('/');return {path:p,id:p.split('/').at(-1)};},snap=(r,v)=>({id:r.id,exists:()=>v!==null,data:()=>v});
   window._db={};window._fsDoc=ref;window._fsCollection=ref;window._fsGetDoc=async r=>snap(r,await __fakeDb('get',r.path));window._fsGetDocs=async r=>({docs:(await __fakeDb('list',r.path)).map(d=>({id:d.id,data:()=>d.value}))});
   window._fsSetDoc=async(r,v,o)=>__fakeDb(o?.merge?'merge':'commit',r.path,o?.merge?v:[[r.path,v]]);
   window._fsRunTxn=async(_,fn)=>{const w=[];const v=await fn({get:window._fsGetDoc,set:(r,v)=>w.push([r.path,v]),delete:r=>w.push([r.path,null])});await __fakeDb('commit',null,JSON.parse(JSON.stringify(w)));return v;};
  };
  const until=async(fn,m)=>{for(let i=0;i<60;i++){if(await fn())return;await new Promise(r=>setTimeout(r,100));}assert.fail(m);};
  /* ── 교사 ── */
  const tc=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'});await tc.exposeBinding('__fakeDb',fake);const tp=await tc.newPage();await tp.clock.setFixedTime(new Date(NOW));tp.setDefaultTimeout(8000);tp.on('pageerror',e=>errors.push('교사: '+e.message));
  await tp.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await tp.goto(BASE+'/_teacher_ui_preview.html');
  const f=await (await tp.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskMemo&&document.querySelectorAll('.attention-row').length>0);await f.evaluate(api);
  await f.evaluate(k=>{const doc=_fsDoc;_fsDoc=(b,...p)=>doc(b,...p.map((x,i)=>i===1&&p[0]==='classrooms'?'test':x));window._fbReady=true;students=k;goPage('home');return TeskMemo.pull(true);},kids);
  const day=()=>f.locator('#home-day section[data-g="알림장"]');await until(async()=>/보이는 알림장이 없어요/.test(await day().innerText()),'빈 알림장');await day().locator('[data-memo-open]').click();await f.waitForSelector('.mm');
  assert.equal(await f.inputValue('[data-mm=due]'),'2027-04-14','다음 학교 가는 날');await f.click('.mm-send .btn');assert.equal(docs[MEMO],undefined,'빈 알림장은 보내지 않는다');
  await f.fill('[data-mm=hw]','- 수학 익힘 32쪽\n- 독서록 <b>쓰기</b>');await f.fill('[data-mm=bring]','색종이');await f.fill('[data-mm=note]','내일은 4교시 뒤에 집에 가요');
  fail=true;await f.click('.mm-send .btn');await until(async()=>await f.locator('.mm-send .btn').isEnabled(),'다시 누를 수 있다');assert.equal(await f.inputValue('[data-mm=bring]'),'색종이','보내지 못하면 적은 글이 남는다');fail=false;
  await f.click('.mm-send .btn');await until(()=>docs[MEMO]?.value.items.length===4,'네 개를 보낸다');assert.doesNotMatch(JSON.stringify(docs[MEMO]),/하늘|다온/);await until(async()=>await f.inputValue('[data-mm=hw]')==='','보낸 뒤 칸을 비운다');assert.equal(await f.locator('.mm b b').count(),0,'글은 글로만 보인다');await tp.screenshot({path:OUT+'/1-teacher.png'});await tp.keyboard.press('Escape');ok('교사: 적어 보내기');
  /* ── 학생 ── */
  const sc=await browser.newContext({viewport:{width:820,height:1180},serviceWorkers:'block',reducedMotion:'reduce'});await sc.exposeBinding('__fakeDb',fake);
  await sc.addInitScript(api);await sc.addInitScript(()=>{window._fbReady=true;window._auth={currentUser:{uid:'fake'}};window._signOut=async()=>{};window._fsOnSnapshot=()=>()=>{};});
  await sc.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname!=='127.0.0.1')return r.abort();
   if(u.pathname.endsWith('.html'))return r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(process.cwd(),u.pathname.slice(1)),'utf8').replace(/<script type="module">[\s\S]*?<\/script>/g,'')});return r.continue();});
  const p=await sc.newPage();await p.clock.setFixedTime(new Date(NOW));p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push('학생: '+e.message));
  await p.goto(BASE+'/landing.html');for(let i=0;i<6;i++)await p.locator('#d'+i).fill(String(i+1));await p.locator('#code-btn').click();await p.locator('#login-id').fill('test1');await p.locator('#login-pw').fill('pass');await p.locator('#login-btn').click();
  await p.waitForURL('**/pesk.html');await p.waitForFunction(()=>document.querySelector('#panel-home')&&getMyStudent());const go=p.getByRole('button',{name:'지금 글쓰기 하러 가기 →'});await go.waitFor({timeout:4000}).then(()=>go.click()).catch(()=>{});await p.waitForFunction(()=>!document.getElementById('morning-overlay')?.offsetParent);await p.evaluate(()=>showTab('home'));
  const sync=()=>p.evaluate(v=>PeskMemo.apply(v),docs[MEMO]?.value||null),row=t=>p.locator('.pm-row',{hasText:t}),n0=reads.filter(k=>k===DONE).length;
  await p.evaluate(()=>PeskMemo.apply(null));assert.equal(await p.locator('.pm').count(),0);assert.equal(reads.filter(k=>k===DONE).length,n0,'알림장이 없으면 챙김 표시도 읽지 않는다');
  await sync();await p.waitForSelector('.pm');assert.match(await p.innerText('.pm'),/알림장[\s\S]*3개 남았어요[\s\S]*내일까지[\s\S]*독서록 <b>쓰기<\/b>[\s\S]*색종이[\s\S]*4교시/);assert.equal(await row('4교시').locator('button').count(),0,'알릴 말에는 누를 것이 없다');await p.screenshot({path:OUT+'/2-student.png'});
  fail=true;await row('색종이').locator('button').click();await until(async()=>/저장하지 못했어요/.test(await p.locator('#pesk-notice').innerText().catch(()=>'')),'못 했다고 알린다');assert.equal(await row('색종이').locator('button').getAttribute('aria-pressed'),'false','저장이 안 되면 챙긴 것으로 보이지 않는다');fail=false;
  for(const t of ['색종이','수학 익힘'])await row(t).locator('button').click();await until(async()=>/1개 남았어요/.test(await p.innerText('.pm')),'하나 남는다');const id=docs[MEMO].value.items.find(i=>i.t==='색종이').id;assert.deepEqual(docs[DONE].value[id],{1:true});
  await row('수학 익힘').locator('button').click();await until(async()=>/2개 남았어요/.test(await p.innerText('.pm')),'잘못 누르면 되돌린다');await p.setViewportSize({width:375,height:760});await p.screenshot({path:OUT+'/3-phone.png'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));ok('학생: 첫 화면에서 보고 누르기');
  /* ── 다시 교사 ── */
  docs[DONE].value[id][2]=true;await f.evaluate(()=>TeskMemo.pull(true));await until(async()=>/색종이 2\/3명/.test((await day().innerText()).replace(/\s+/g,' ')),'챙긴 수');await day().locator('[data-memo-open]').click();await f.locator(`[data-mm-d="${id}"] summary`).click();assert.equal(await f.locator(`[data-mm-mark="${id}|3"]`).getAttribute('aria-pressed'),'false');
  await f.click(`[data-mm-mark="${id}|3"]`);await until(()=>docs[DONE].value[id][3]===true,'대신 표시');assert.equal(docs[DONE].value[id][1],true,'다른 학생의 표시는 그대로');await tp.screenshot({path:OUT+'/4-teacher-status.png'});
  await f.locator('.mm li',{hasText:'4교시'}).locator('[data-mm-del]').click();await until(()=>docs[MEMO].value.items.length===3,'지우기');await tp.keyboard.press('Escape');
  // 마감 날 아침: 아직인 학생 이름이 첫 화면에 바로 보인다
  await tp.clock.setFixedTime(new Date('2027-04-14T08:40:00'));await f.evaluate(()=>TeskMemo.pull(true));await until(async()=>/오늘까지[\s\S]*독서록[\s\S]*아직: 하늘, 다온, 가람/.test(await day().innerText()),'오늘까지');await day().scrollIntoViewIfNeeded();await tp.screenshot({path:OUT+'/5-morning.png'});
  await f.evaluate(()=>TeskMemo.removeStudent(1));assert.equal(docs[DONE].value[id][1],undefined);assert.equal(docs[DONE].value[id][2],true);
  // 마감이 지나면 학생 화면에서 저절로 사라진다
  await p.clock.setFixedTime(new Date('2027-04-15T08:00:00'));await sync();assert.equal(await p.locator('.pm').count(),0);
  for(const [w,h] of [[390,844]]){await tp.setViewportSize({width:w,height:h});await f.evaluate(()=>TeskMemo.open());assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await tp.screenshot({path:OUT+'/6-phone.png'});}
  ok('교사: 아직인 학생, 대신 표시, 지우기');assert.deepEqual(errors,[]);console.log('통과');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
