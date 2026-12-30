// AI 새 버전(헬륨)으로 옮기기 · 무료 한도에 걸리면 다음 모델로 · 답한 모델 이름 표시. 외부 요청은 모두 가짜다. 정적 서버(8765)가 있어야 한다.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 const p=await b.newPage({viewport:{width:1440,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'||/fonts\.|cdn.jsdelivr/.test(r.request().url())?r.continue():r.abort());
 await p.goto('http://127.0.0.1:8765/_teacher_ui_preview.html');
 const f=await p.locator('iframe').elementHandle().then(x=>x.contentFrame());await f.waitForFunction(()=>window.TeskUI&&document.querySelectorAll('.attention-row').length>=2);
 await f.evaluate(()=>{window._calls=[];window._mode={};window._toasts=[];const t0=showToast;showToast=m=>{_toasts.push(m);return t0(m);};const real=window.fetch;
  window.fetch=async(u,o={})=>{u=String(u);if(!u.startsWith('https://generativelanguage'))return real(u,o);
   const m=u.match(/models\/([^:]+):/)[1];_calls.push({m,body:JSON.parse(o.body)});const x=_mode[m];
   const j=(s,b)=>new Response(JSON.stringify(b),{status:s,headers:{'content-type':'application/json'}});
   if(x==='day')return j(429,{error:{message:'You exceeded your current quota',status:'RESOURCE_EXHAUSTED',details:[{violations:[{quotaId:'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]}]}});
   if(x==='key')return j(400,{error:{message:'API key not valid'}});
   return j(200,{candidates:[{content:{parts:[{text:m+' 답'}]},finishReason:'STOP'}]});};
  settings.aiNotice={version:1,at:'2026-11-17'};['tesk-ai-upgrade','tesk-ai-blocked'].forEach(k=>localStorage.removeItem(k));localStorage.setItem('tesk-api-provider','gemini-3.6-flash');localStorage.setItem('tesk-api-key','fake-key-for-smoke');});
 // 1. 옛 기본값은 한 번만 헬륨으로
 assert.equal(await f.evaluate(()=>callTeachAI('안녕')),'gemini-helium 답');await p.waitForTimeout(50);
 assert.ok((await f.evaluate(()=>_toasts)).some(t=>/Gemini Helium/.test(t)));
 assert.equal((await f.evaluate(()=>_calls[0].body.generationConfig)).temperature,undefined);
 // 2. 오늘 횟수가 차면 다음 모델로, 그다음부터는 헬륨을 건너뛴다. 사진도 같다
 await f.evaluate(()=>{_calls=[];_mode={'gemini-helium':'day'};});
 assert.equal(await f.evaluate(()=>callTeachAI('하나')),'gemini-4-hydrogen 답');assert.equal(await f.evaluate(()=>callTeachAI('둘')),'gemini-4-hydrogen 답');
 assert.equal(await f.evaluate(()=>callTeachAIVision('사진','data:image/png;base64,AAAA','image/png')),'gemini-4-hydrogen 답');
 assert.deepEqual(await f.evaluate(()=>_calls.map(c=>c.m)),['gemini-helium','gemini-4-hydrogen','gemini-4-hydrogen','gemini-4-hydrogen']);
 assert.equal(await f.evaluate(()=>_calls.at(-1).body.contents[0].parts[1].inlineData.mimeType),'image/png');
 assert.match(await f.evaluate(()=>aiStampText(aiStamp('x'))),/Gemini 4 Hydrogen/);
 await f.evaluate(()=>openSettings());await f.waitForTimeout(300);assert.match(await f.locator('#settings-ai-model-note').innerText(),/오늘 무료 횟수를 다 쓴 버전: Gemini Helium/);
 assert.equal(await f.locator('#settings-api-provider').inputValue(),'gemini-helium');await f.locator('#settings-api-provider').scrollIntoViewIfNeeded();
 fs.mkdirSync('output/ai-models',{recursive:true});await p.screenshot({path:'output/ai-models/settings.png'});await f.evaluate(()=>closeModal('modal-settings'));
 // 3. 모두 차면 쉬운 말로, 키가 틀리면 넘어가지 않는다
 await f.evaluate(()=>{AiModels.FREE_ORDER.forEach(m=>_mode[m]='day');});
 assert.match(await f.evaluate(()=>callTeachAI('셋').catch(e=>e.message)),/무료 횟수를 모두 썼어요/);
 await f.evaluate(()=>{localStorage.removeItem('tesk-ai-blocked');_mode={'gemini-helium':'key'};_calls=[];});
 assert.match(await f.evaluate(()=>callTeachAI('넷').catch(e=>e.message)),/API key/);assert.equal(await f.evaluate(()=>_calls.length),1);
 // 4. 선생님이 다시 고른 옛 버전은 그대로 둔다
 await f.evaluate(()=>{_mode={};localStorage.setItem('tesk-api-provider','gemini-3.6-flash');});assert.equal(await f.evaluate(()=>callTeachAI('다섯')),'gemini-3.6-flash 답');
 assert.deepEqual(errors,[]);console.log('PASS: 헬륨으로 한 번 옮기기, 한도에 걸리면 다음 무료 모델, 답한 모델 표시');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
