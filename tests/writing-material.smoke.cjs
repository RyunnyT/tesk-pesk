// 신문 읽고 쓰기 · 딜레마 글쓰기: 교사가 올리기 → 학생이 쓰기 → 반 선택 보기. 가상 학급, 바깥 연결 없음.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const PORT=process.env.PORT||8765,BASE='http://127.0.0.1:'+PORT,OUT='output/writing-material';
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[],ok=m=>console.log('PASS '+m);
 try{
  /* ── 교사 화면 ── */
  const tc=await browser.newContext({viewport:{width:1366,height:1000},reducedMotion:'reduce'}),tp=await tc.newPage();tp.setDefaultTimeout(8000);tp.on('pageerror',e=>errors.push('교사: '+e.message));
  await tp.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await tp.goto(BASE+'/_teacher_ui_preview.html');const f=await (await tp.waitForSelector('iframe')).contentFrame();
  await f.waitForFunction(()=>window.TeskWritingTopic&&peskWritingsAll.length>0);
  await f.evaluate(()=>{window._writingSettingsOpen=true;goPage('writing');});
  const topic=()=>f.evaluate(()=>writingTopicCfg()),toast=()=>f.locator('#toast').innerText(),publish=()=>f.evaluate(()=>saveWritingTopic(true));
  const box=f.locator('#wm-box'),card=()=>f.locator('.wm-card').innerText(),pub=f.locator('#wm-publish');
  // 주제: 갈래를 고르고 하나 누르면 카드 하나로 보인다. 칸은 「고치기」를 눌러야 열린다
  await f.locator('[data-wm-type=""]').click();assert.equal(await f.locator('.wm-item').count(),10);assert.equal(await box.locator('textarea').count(),0);await tp.screenshot({path:OUT+'/teacher-topic.png',fullPage:true});
  await f.locator('[data-wm-kind=story]').click();await f.locator('.wm-item').first().click();assert.match(await card(),/생각 열기/);assert.equal(await box.locator('[data-wm]').count(),0,'고른 뒤에는 칸이 없다');
  await f.locator('[data-wm-go=edit]').click();assert.equal(await box.locator('[data-wm]').count(),2);await f.locator('[data-wm=title]').fill('');await publish();assert.match(await toast(),/주제를 적어/);
  await f.locator('[data-wm=title]').fill('내가 만든 "상상"');await f.locator('[data-wm-go=done]').click();await pub.click();assert.equal((await topic()).title,'내가 만든 "상상"');assert.match(await box.innerText(),/올라가 있어요/);assert.equal(await pub.count(),0);
  ok('교사: 주제 — 고르기, 고치기, 올리기');

  // 신문: 주소 하나로. 구글 답을 흉내 내어 요청 모양과 「읽었는지」까지 본다
  await f.locator('[data-wm-type="news"]').click();
  await f.locator('[data-wm=url]').fill('javascript:alert(1)');await f.locator('[data-wm-go=url]').click();assert.match(await toast(),/주소/);
  await f.evaluate(()=>{localStorage.setItem('tesk-api-key','test-key');localStorage.setItem('tesk-api-provider','gemini-helium');window.ensureAiNotice=async()=>{};window.asked=[];
   window.answer={status:'PAYWALL',body:{readable:false}};
   window._fetchJsonWithRetry=async(url,o)=>{asked.push({url,body:JSON.parse(o.body)});return {candidates:[{finishReason:'STOP',content:{parts:[{text:'```json\n'+JSON.stringify(answer.body)+'\n```'}]},urlContextMetadata:{urlMetadata:[{urlRetrievalStatus:'URL_RETRIEVAL_STATUS_'+answer.status}]}}]};};});
  await f.locator('[data-wm=url]').fill('news.example.com/a?id=1');await f.locator('[data-wm-go=url]').click();
  await f.waitForFunction(()=>/돈을 내야/.test(document.getElementById('toast').textContent));assert.equal(await f.locator('[data-wm=article]').isVisible(),true,'못 읽으면 붙여 넣기 칸이 열린다');assert.equal(await f.locator('.wm-card').count(),0);
  // 읽지 못했다는데 그럴듯한 요약이 와도 쓰지 않는다
  await f.evaluate(()=>{answer={status:'ERROR',body:{readable:true,headline:'지어낸 제목',summary:'지어낸 요약이에요.',question:'?'}};});await f.locator('[data-wm-go=url]').click();await f.waitForFunction(()=>/읽지 못했어요/.test(document.getElementById('toast').textContent));assert.equal(await f.locator('.wm-card').count(),0);
  await f.evaluate(()=>{answer={status:'SUCCESS',body:{readable:true,headline:'학교 앞 길, 차 없는 거리로 바뀐다',source:'가상일보 12월 1일',summary:'가상시가 학교 앞 길을 차 없는 거리로 바꾸기로 했어요. 공사는 3월에 시작해요.',question:'차 없는 거리, 나는 어떻게 생각하나요?'}};});
  await f.locator('[data-wm=url]').press('Enter');await f.waitForSelector('.wm-card');
  const sentAi=await f.evaluate(()=>asked.at(-1));assert.deepEqual(sentAi.body.tools,[{url_context:{}}]);assert.match(sentAi.url,/gemini-helium:generateContent/);assert.match(JSON.stringify(sentAi.body.contents),/https:\/\/news\.example\.com\/a\?id=1/);
  assert.match(await card(),/공사는 3월/);assert.match(await card(),/나는 어떻게 생각하나요/);assert.equal(await f.locator('.wm-card a').getAttribute('href'),'https://news.example.com/a?id=1');assert.match(await pub.innerText(),/읽고 확인했어요/);
  await tp.screenshot({path:OUT+'/teacher-news.png',fullPage:true});
  // 임시 저장은 지금 학생에게 보이는 주제를 바꾸지 않는다
  await f.evaluate(()=>saveWritingTopic(false));let kept=await topic();assert.equal(kept.title,'내가 만든 "상상"');assert.equal(kept.active,true);assert.equal(kept.draft.material.checked,false);assert.match(await toast(),/아직 안 보여요/);
  await pub.click();const news=await topic();assert.equal(news.active,true);assert.equal(news.draft,null);assert.equal(news.material.checked,true);assert.equal(news.title,'차 없는 거리, 나는 어떻게 생각하나요?');
  ok('교사: 신문 — 주소만 넣어 요약, 못 읽으면 붙여 넣기, 지어낸 요약 버리기, 임시 저장');
  // 붙여 넣기: 기사에 없는 수를 알려 준다. 붙여 넣은 글은 저장하지 않는다
  await f.locator('[data-wm-go=again]').click();await f.locator('.wm-ai summary').click();await f.locator('[data-wm=article]').fill('가상시는 학교 앞 도로를 차 없는 거리로 바꾸기로 했다고 1일 밝혔다. 공사는 3월에 시작한다. 가게 주인들은 손님이 줄까 걱정한다고 말했다. 학부모들은 아이들이 안전해진다며 반겼다.');
  await f.evaluate(()=>{answer={status:'SUCCESS',body:{headline:'새 제목',summary:'공사는 3월에 시작해요. 길이는 700미터예요.',question:'어떻게 생각하나요?'}};});
  await f.locator('[data-wm-go=ai]').click();await f.waitForSelector('.wm-card');assert.match(await f.locator('.wm-note').innerText(),/찾지 못한 수: 700/);assert.equal(await f.evaluate(()=>asked.at(-1).body.tools),undefined);
  await f.evaluate(()=>saveWritingTopic(false));assert.equal(JSON.stringify(await topic()).includes('밝혔다'),false,'붙여 넣은 기사는 저장하지 않는다');
  // 새 글이 와도, 다른 종류를 보고 와도 적던 것이 남는다
  await f.locator('[data-wm-go=edit]').click();await f.locator('[data-wm=summary]').fill('내가 고친 요약');await f.evaluate(()=>onTeacherWritings([...peskWritingsAll]));assert.equal(await f.locator('[data-wm=summary]').inputValue(),'내가 고친 요약');
  await f.evaluate(()=>{document.activeElement.blur();onTeacherWritings([...peskWritingsAll]);});assert.equal(await f.locator('[data-wm=summary]').inputValue(),'내가 고친 요약');
  await f.locator('[data-wm-type="dilemma"]').click();await f.locator('[data-wm-type="news"]').click();assert.equal(await f.locator('[data-wm=summary]').inputValue(),'내가 고친 요약');
  ok('교사: 신문 — 붙여 넣기, 없는 수 알림, 적던 글 남기기');

  // 딜레마: 이야기 고르기 → 올리기, 두 번
  await f.locator('[data-wm-type="dilemma"]').click();assert.equal(await f.locator('[data-wm-area]').count(),10);assert.equal(await f.locator('.wm-item').count(),6);await tp.screenshot({path:OUT+'/teacher-dilemma-pick.png',fullPage:true});
  // AI 로 새로 만들기: 모자라면 버리고, 되면 카드로
  await f.evaluate(()=>{answer={status:'SUCCESS',body:{title:'반쪽 이야기',story:'이야기',choices:['같다','같다']}};});await f.locator('[data-wm=idea]').fill('모둠 활동');await f.locator('[data-wm-go=make]').click();await f.waitForFunction(()=>/다 만들지 못했어요/.test(document.getElementById('toast').textContent));assert.equal(await f.locator('[data-wm=idea]').inputValue(),'모둠 활동');
  await f.evaluate(()=>{answer={status:'SUCCESS',body:{title:'새 이야기',story:'모둠에서 의견이 갈렸어요.',choices:['내 뜻을 말한다','친구 뜻을 따른다']}};});await f.locator('[data-wm-go=make]').click();await f.waitForSelector('.wm-card');assert.match(await card(),/의견이 갈렸어요/);assert.match(await f.locator('.wm-note').innerText(),/읽어 보고/);
  await f.locator('[data-wm-go=again]').click();await f.locator('[data-wm-area=honest]').click();
  await f.locator('[data-wm-pick=homework]').click();assert.match(await card(),/나만 아는 친구의 숙제[\s\S]*내가 생각한 다른 방법/);assert.equal(await box.locator('[data-wm]').count(),0,'주제 칸이 또 나오지 않는다');assert.equal(await f.evaluate(()=>document.activeElement.id),'wm-publish');
  await tp.screenshot({path:OUT+'/teacher-dilemma.png',fullPage:true});await pub.click();const dilemma=await topic();
  assert.equal(dilemma.title,'나만 아는 친구의 숙제');assert.equal(dilemma.material.type,'dilemma');assert.equal(dilemma.history[0].material.type,'news');assert.match(await f.locator('#wm-tally').innerText(),/아직 낸 글이 없어요/);
  await f.locator('.wm-old summary').click();await f.locator('[data-wm-old="0"]').click();assert.match(await card(),/공사는 3월/);
  // 새로 고르는 중에 내려도 고른 것은 남는다
  await f.evaluate(()=>{window.openAppConfirmModal=async()=>true;return hideWritingTopic();});assert.equal((await topic()).active,false);assert.match(await card(),/공사는 3월/);assert.match(await box.innerText(),/자유 글쓰기/);
  ok('교사: 딜레마 — 영역, 새로 만들기, 두 번에 올리기, 지난 주제, 내리기');

  /* ── 학생 화면 ── */
  const root='classrooms/test/data/',docs={'classCodes/123456':{roomId:'test'},'classrooms/test/info/meta':{className:'테스트 학급'},
   [root+'tesk-accounts']:{value:{1:{id:'test',pw:'pass',accountUid:'student1',sessionVersion:1,mustChangePassword:false,studentNum:1,roomId:'test'}}},
   [root+'tesk-students']:{value:[{num:1,name:'테스트 학생',points:0}]},[root+'tesk-settings']:{value:{className:'테스트 학급'}},[root+'pesk-writings']:{value:[]},[root+'pesk-writing-topic']:{value:news}};
  const sc=await browser.newContext({viewport:{width:820,height:1180},serviceWorkers:'block',reducedMotion:'reduce'}),dialogs=[];
  await sc.exposeBinding('__fakeDb',async(_,op,key,value)=>{
   if(op==='get')return docs[key]??null;
   if(op==='list')return Object.entries(docs).filter(([k])=>k.startsWith(key+'/')&&!k.slice(key.length+1).includes('/')).map(([k,v])=>({id:k.split('/').at(-1),value:v}));
   if(op==='commit')for(const [k,v]of value)docs[k]=v;
  });
  await sc.addInitScript(()=>{
   const ref=(base,...parts)=>{const p=[base?.path,...(parts.length?parts:[crypto.randomUUID()])].filter(Boolean).join('/');return {path:p,id:p.split('/').at(-1)};},snap=(r,v)=>({id:r.id,exists:()=>v!==null,data:()=>v});
   window._db={};window._fbReady=true;window._auth={currentUser:{uid:'fake'}};window._signOut=async()=>{};window._fsDoc=ref;window._fsCollection=ref;
   window._fsGetDoc=async r=>snap(r,await __fakeDb('get',r.path));window._fsGetDocs=async r=>({docs:(await __fakeDb('list',r.path)).map(d=>({id:d.id,data:()=>d.value}))});
   window._fsSetDoc=async(r,v)=>__fakeDb('commit',null,[[r.path,v]]);window._fsRunTxn=async(_,fn)=>{const w=[];const v=await fn({get:_fsGetDoc,set:(r,v)=>w.push([r.path,v])});await __fakeDb('commit',null,w);return v;};window._fsOnSnapshot=()=>()=>{};
  });
  await sc.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname!=='127.0.0.1')return r.abort();
   if(u.pathname.endsWith('.html'))return r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(process.cwd(),u.pathname.slice(1)),'utf8').replace(/<script type="module">[\s\S]*?<\/script>/g,'')});return r.continue();});
  const p=await sc.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push('학생: '+e.message));p.on('dialog',async d=>{dialogs.push(d.message());await d.accept();});
  await p.goto(BASE+'/landing.html');for(let i=0;i<6;i++)await p.locator('#d'+i).fill(String(i+1));await p.locator('#code-btn').click();
  await p.locator('#login-id').fill('test');await p.locator('#login-pw').fill('pass');await p.locator('#login-btn').click();
  await p.waitForURL('**/pesk.html');await p.waitForFunction(()=>document.querySelector('#panel-writing')&&getMyStudent());
  await p.getByRole('button',{name:'지금 글쓰기 하러 가기 →'}).click();   // 아침 인사 창
  const setTopic=t=>p.evaluate(t=>{_applyWritingTopic(t);showTab('writing');document.getElementById('panel-writing').innerHTML=buildWritingPanel();},t),
   items=()=>Object.entries(docs).filter(([k])=>/\/items\/[^/]+$/.test(k)).map(([,v])=>v.value||v),
   warned=async(re,key)=>{const d=p.locator('.pesk-dialog');assert.match(await d.innerText(),re);await d.locator('button').click();assert.equal(await p.evaluate(()=>document.activeElement?.dataset.wg),key,'알림을 닫으면 빈 칸으로 간다');},
   submit=async n=>{await p.locator('#writing-form-wrap .pesk-btn.primary').click();if(n)await p.waitForFunction(t=>document.querySelector('#pesk-notice')?.textContent.includes(t),n);};
  await setTopic({...news,material:{...news.material,checked:false}});assert.equal(await p.locator('.wm-read p').count(),0,'확인하지 않은 요약은 안 보인다');
  await setTopic(news);const shown=await p.locator('.w-topic').innerText();assert.match(shown,/차 없는 거리로 바뀐다/);assert.match(shown,/공사는 3월/);
  const link=p.locator('.wm-read a').first();assert.equal(await link.getAttribute('href'),'https://news.example.com/a?id=1');assert.match(await link.getAttribute('rel'),/noopener/);
  await p.locator('.w-topic-go').click();assert.equal(await p.locator('#writing-form-wrap .wm-read').count(),1,'읽을거리가 글쓰기 칸 위에 같이 보인다');assert.equal(await p.locator('#writing-form-wrap textarea[data-wg]').count(),3);
  await p.locator('[data-wg=what]').fill('학교 앞 길에 차가 못 다니게 된다.');await submit();await warned(/누구에게 어떤 영향이 있나/,'effect');assert.equal(items().length,0);
  // 화면을 새로 열어도 쓰던 칸이 남는다
  await p.evaluate(()=>loadWritingDraft());await p.evaluate(()=>{document.getElementById('panel-writing').innerHTML=buildWritingPanel();});assert.equal(await p.locator('[data-wg=what]').inputValue(),'학교 앞 길에 차가 못 다니게 된다.');
  await p.locator('[data-wg=effect]').fill('학생은 안전해지고 가게는 걱정한다.');await p.locator('[data-wg=think]').fill('찬성한다. 안전이 먼저이기 때문이다.');await p.screenshot({path:OUT+'/student-news.png',fullPage:true});
  await submit('제출됐어요');let all=items();assert.equal(all.length,1);assert.equal(all[0].topic,news.title);assert.match(all[0].content,/^\[무슨 일인가\]\n학교 앞/);
  const allowed=['id','studentNum','studentName','accountUid','title','content','date','submittedAt','updatedAt','status','feedback','feedbackDate','readAt','topic'];
  assert.deepEqual(Object.keys(all[0]).filter(k=>!allowed.includes(k)),[],'저장 규칙에 있는 칸만 쓴다');
  ok('학생: 신문 — 읽을거리와 칸 함께 보기, 빈 칸 알림, 쓰던 글 남기기, 제출');

  await setTopic(dilemma);assert.match(await p.locator('.w-topic').innerText(),/숙제를 베껴서/);await p.locator('.w-topic-go').click();
  assert.equal(await p.locator('[data-wg=after]').count(),0,'처음 쓸 때는 이야기한 뒤 칸이 없다');await submit();await warned(/내 선택/,'pick');
  // 다른 방법을 고르면 적는 칸이 나오고, 비우면 알려 준다. 다시 바꾸면 사라진다
  assert.equal(await p.locator('[data-wg=way]').isVisible(),false);await p.locator('.wg-pick',{hasText:'내가 생각한 다른 방법'}).click();assert.equal(await p.locator('[data-wg=way]').isVisible(),true);await submit();await warned(/다른 방법/,'way');await p.screenshot({path:OUT+'/student-other.png',fullPage:true});
  await p.locator('.wg-pick',{hasText:'친구의 비밀을 지켜 준다'}).click();await p.locator('[data-wg=why]').fill('친구와의 믿음이 중요하다.');await p.locator('[data-wg=other]').fill('정직이 중요하다고 생각했을 것이다.');
  await p.screenshot({path:OUT+'/student-dilemma.png',fullPage:true});await submit('제출됐어요');all=items();assert.equal(all.length,2);
  await p.waitForFunction(()=>document.querySelector('.w-topic-go')?.textContent.includes('이야기한 뒤'));
  await p.locator('.w-topic-go').click();assert.equal(await p.locator('.wg-fixed').innerText(),'친구의 비밀을 지켜 준다');assert.equal(await p.locator('[data-wg=pick]').count(),0,'처음 고른 것은 바꾸지 못한다');
  assert.equal(await p.locator('.wg-pick',{hasText:'생각이 바뀌었어요'}).count(),2);
  await p.locator('.wg-pick',{hasText:'생각이 바뀌었어요'}).first().click();await submit();await warned(/이야기한 뒤/,'after');
  await p.locator('[data-wg=after]').fill('선생님을 속이는 일이라는 말을 듣고 바뀌었다.');await p.screenshot({path:OUT+'/student-after.png',fullPage:true});await submit();
  await p.waitForFunction(()=>document.querySelector('.w-topic-go')?.textContent.includes('고쳐 쓰기'));
  all=items().filter(w=>w.topic===dilemma.title);assert.equal(all.length,1,'새 글이 아니라 같은 글을 고친다');assert.match(all[0].content,/\[이야기한 뒤\] 생각이 바뀌었어요 → 선생님께 사실대로 말한다/);
  await p.setViewportSize({width:390,height:844});await p.locator('.w-topic-go').click();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:OUT+'/student-phone.png',fullPage:true});
  ok('학생: 딜레마 — 하나 고르기, 이야기한 뒤 생각 덧붙이기, 휴대전화 폭');
  // 주제만 있는 글은 예전처럼 한 칸
  await p.evaluate(()=>{writingDraft={title:'',content:'',open:false,editId:''};saveWritingDraft();});await setTopic({active:true,title:'가을 산책',guide:'본 것을 써요',updatedAt:'x'});
  assert.equal(await p.locator('.wm-read').count(),0);await p.locator('.w-topic-go').click();assert.equal(await p.locator('#w-content-inp').count(),1);assert.equal(await p.locator('[data-wg]').count(),0);
  ok('학생: 주제만 있는 글쓰기는 그대로');

  /* ── 다시 교사: 몇 대 몇 ── */
  const mine=all[0];
  await f.evaluate(w=>{const make=(n,pick)=>({...w,id:'t'+n,studentNum:n,studentName:students.find(s=>s.num===n).name,content:WritingMaterial.compose('dilemma',{pick,way:pick===WritingMaterial.OTHER?'셋이 함께 말한다':'',why:'가',other:'나'})}),c=WritingDilemmas.DILEMMAS.find(d=>d.id==='homework').choices;
   onTeacherWritings([...peskWritingsAll,{...w,id:'t1',studentNum:1},make(2,c[0]),make(3,c[0]),make(4,c[1]),make(5,WritingMaterial.OTHER)]);goPage('writing');},mine);
  const bars=f.locator('#wm-tally .wm-bar b');assert.deepEqual(await bars.allInnerTexts(),['2명','2명','1명','3명','1명','1명']);await f.locator('#wm-tally details summary').click();
  assert.match(await f.locator('#wm-tally').innerText(),/셋이 함께 말한다[\s\S]*생각이 바뀐 학생/);await f.locator('#wm-tally').scrollIntoViewIfNeeded();await tp.screenshot({path:OUT+'/teacher-tally.png',fullPage:true});
  const ctx=await f.evaluate(t=>writingRubricCtx({topic:t}),dilemma.title);assert.match(ctx.topic.desc,/상황: 가장 친한 친구/);
  await f.evaluate(()=>openPeskWritingFeedback('t1'));assert.match(await f.locator('#writing-content').innerText(),/이야기한 뒤/);
  await tp.setViewportSize({width:390,height:844});await f.evaluate(()=>{writingDetailId=null;renderWriting();});assert.ok(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await tp.screenshot({path:OUT+'/teacher-phone.png'});
  ok('교사: 반 선택 몇 대 몇, 바뀐 학생, AI 첨삭에 상황 이야기 전달, 휴대전화 폭');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
