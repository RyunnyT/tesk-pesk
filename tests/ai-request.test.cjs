// AI 요청 본문(shared/ai-request.js), 모델 목록(shared/ai-models.js), 붙여 넣은 답 정리(shared/tesk-ai-manual.js)
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../shared/ai-request.js'),M=require('../shared/ai-models.js'),Manual=require('../shared/tesk-ai-manual.js');
const body=r=>JSON.parse(r.body);

test('지침과 자료를 나눠 보낸다 (제공사별 자리)',()=>{
  const p={system:'지침',user:'자료'};
  const g=body(R.build('gemini-3.6-flash','k',p,{maxTokens:100,temperature:0.1}));
  assert.equal(g.systemInstruction.parts[0].text,'지침');assert.equal(g.contents[0].parts[0].text,'자료');
  const c=body(R.build('claude-sonnet-5-5','k',p,{maxTokens:100}));
  assert.equal(c.system,'지침');assert.equal(c.messages[0].content,'자료');
  const o=body(R.build('gpt-6.1-sol','k',p,{maxTokens:100}));
  assert.deepEqual(o.messages.map(m=>m.role),['system','user']);
  // 문자열이면 예전처럼 한 메시지
  assert.equal(body(R.build('claude-opus-5-5','k','하나',{maxTokens:10})).messages[0].content,'하나');
  assert.equal(R.textOf(p),'지침\n\n자료');
});
test('Claude: 현재 세대는 temperature 를 보내지 않고 effort 를 쓴다, 거절되면 다른 모델로 다시 돌린다',()=>{
  for(const m of ['claude-opus-5-5','claude-sonnet-5-5','claude-haiku-5-5','claude-fable-5-2','claude-opus-4-8','claude-sonnet-5']){
    const b=body(R.build(m,'k','x',{maxTokens:100,temperature:0.2}));
    assert.equal('temperature' in b,false,m);assert.equal(b.output_config.effort,'medium',m);
  }
  const old=body(R.build('claude-haiku-4-5','k','x',{maxTokens:100,temperature:0.2}));
  assert.equal(old.temperature,0.2);assert.equal('output_config' in old,false);
  const r=R.build('claude-opus-5-5','k','x',{maxTokens:100});
  assert.equal(r.headers['anthropic-beta'],'server-side-fallback-2026-07-01');assert.equal(body(r).fallbacks,'default');
  assert.equal('anthropic-beta' in R.build('claude-haiku-5-5','k','x',{maxTokens:100}).headers,false);
  assert.equal(r.headers['anthropic-dangerous-direct-browser-access'],'true');
});
test('OpenAI: max_completion_tokens, temperature 는 gpt-4o 계열만, JSON 요청이면 response_format',()=>{
  const n=body(R.build('gpt-6.1-sol','k','x',{maxTokens:300,temperature:0.2,json:true}));
  assert.equal(n.max_completion_tokens,300);assert.equal('max_tokens' in n,false);assert.equal('temperature' in n,false);
  assert.deepEqual(n.response_format,{type:'json_object'});
  assert.equal(body(R.build('gpt-4o','k','x',{maxTokens:300,temperature:0.2})).temperature,0.2);
});
test('응답 읽기: 끊김·거절·Gemini 생각 부분 제외',()=>{
  assert.deepEqual(R.read('gemini-3.6-flash',{candidates:[{content:{parts:[{text:'생각',thought:true},{text:'답'}]},finishReason:'MAX_TOKENS'}]}),{text:'답',truncated:true,refused:false,urlState:''});
  assert.equal(R.read('claude-opus-5-5',{content:[{type:'fallback'},{type:'text',text:'a'}],stop_reason:'refusal'}).refused,true);
  assert.equal(R.read('gpt-6-luna',{choices:[{message:{content:'b'},finish_reason:'length'}]}).truncated,true);
});
test('모델 목록: 없어진 모델 설정은 가까운 현재 모델로 옮긴다',()=>{
  for(const [from,to] of [['gemini-2.0-flash','gemini-helium'],['gemini-2.5-pro','gemini-helium'],['claude-sonnet-5','claude-sonnet-5-5'],['gpt-4o-mini','gpt-6-luna']])assert.equal(M.resolve(from),to);
  for(const m of M.MODELS)assert.equal(M.resolve(m.id),m.id);
  assert.ok(M.MODELS.some(m=>m.id===M.DEFAULT));
  for(const to of Object.values(M.RETIRED))assert.ok(M.MODELS.some(m=>m.id===to),'옮길 곳이 목록에 있어야 함: '+to);
  assert.match(M.optionsHtml('claude-opus-5-5'),/value="claude-opus-5-5" selected/);
});
test('붙여 넣은 채팅 답에서 JSON 꺼내기',()=>{
  assert.equal(Manual.pickJson('네, 결과입니다.\n```json\n{"a":1}\n```\n더 필요하면 말씀해 주세요',true),'{"a":1}');
  assert.equal(Manual.pickJson('결과: {"a":[1,2]} 입니다',true),'{"a":[1,2]}');
  assert.equal(Manual.pickJson('{"a":1}',true),'{"a":1}');
  assert.equal(Manual.pickJson('공문 본문 {예시}',false),'공문 본문 {예시}');
  assert.equal(Manual.pickJson('JSON이 아닌 답',true),'JSON이 아닌 답');
});
test('Gemini 헬륨: temperature 를 빼고 생각 분량과 넉넉한 출력 한도를 보낸다',()=>{
  const g=body(R.build('gemini-helium','k','x',{maxTokens:R.maxTokens('gemini-helium',2000),temperature:0.2,json:true})).generationConfig;
  assert.equal('temperature' in g,false);assert.equal(g.maxOutputTokens,65536);assert.deepEqual(g.thinkingConfig,{thinkingLevel:'MEDIUM'});assert.equal(g.responseMimeType,'application/json');
  const old=body(R.build('gemini-3.5-flash-lite','k','x',{maxTokens:100,temperature:0.2})).generationConfig;
  assert.equal(old.temperature,0.2);assert.equal('thinkingConfig' in old,false);
  for(const m of ['gemini-3.6-flash','gemini-3.8-flash','gemini-4-hydrogen'])assert.equal(R.geminiTakesTemperature(m),false,m);
  for(const m of ['gemini-2.5-flash','gemini-3-flash-preview','gemini-3.1-flash-lite'])assert.equal(R.geminiTakesTemperature(m),true,m);
});
test('새 버전으로 한 번만 옮기고, 한도에 걸리면 다음 무료 모델로 넘어간다',()=>{
  assert.equal(M.DEFAULT,'gemini-helium');
  assert.equal(M.upgrade('gemini-3.6-flash',''),'gemini-helium');assert.equal(M.upgrade('gemini-3.6-flash',M.UPGRADE.id),'gemini-3.6-flash');
  assert.equal(M.upgrade('gemini-3.5-flash-lite',''),'gemini-3.5-flash-lite');assert.equal(M.upgrade('claude-opus-5-5',''),'claude-opus-5-5');
  assert.deepEqual(M.chain('gemini-3.8-flash').slice(0,3),['gemini-3.8-flash','gemini-helium','gemini-4-hydrogen']);assert.deepEqual(M.chain('claude-opus-5-5'),['claude-opus-5-5']);
  for(const m of M.FREE_ORDER)assert.ok(M.info(m),m);
  assert.equal(M.limitKind(429,{error:{details:[{violations:[{quotaId:'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]}]}}),'day');
  assert.equal(M.limitKind(429,{error:{message:'per minute'}}),'minute');assert.equal(M.limitKind(503,{}),'busy');assert.equal(M.limitKind(404,{}),'gone');
  assert.equal(M.limitKind(400,{error:{message:'API key not valid'}}),'');assert.equal(M.limitKind(403,{}),'');
  assert.equal(new Date(M.nextReset(Date.parse('2026-12-30T03:00:00Z'))).toISOString(),'2026-12-30T08:00:00.000Z','겨울: 한국 오후 5시');
  assert.equal(new Date(M.nextReset(Date.parse('2026-07-01T06:59:00Z'))).toISOString(),'2026-07-01T07:00:00.000Z','여름: 한국 오후 4시');
});
test('주소 읽기: 제미나이에만 도구를 붙이고, 읽었는지 알려 준다',()=>{
 const b=JSON.parse(R.build('gemini-helium','k','https://a.kr',{maxTokens:100,json:true,urlContext:true}).body);assert.deepEqual(b.tools,[{url_context:{}}]);assert.equal(b.generationConfig.responseMimeType,undefined);
 assert.equal(JSON.parse(R.build('gemini-helium','k','글',{maxTokens:100}).body).tools,undefined);
 const got=(...s)=>R.read('gemini-helium',{candidates:[{content:{parts:[{text:'x'}]},...(s.length?{urlContextMetadata:{urlMetadata:s.map(x=>({urlRetrievalStatus:'URL_RETRIEVAL_STATUS_'+x}))}}:{})}]}).urlState;
 assert.equal(got(),'');assert.equal(got('SUCCESS'),'ok');assert.equal(got('PAYWALL'),'paywall');assert.equal(got('ERROR'),'fail');assert.equal(got('ERROR','SUCCESS'),'ok');
});
