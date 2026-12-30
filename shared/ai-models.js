/* 교사가 고를 수 있는 AI 모델 목록 — 설정 화면·첫 설정 마법사·평가 도구가 함께 쓴다.
   모델 이름은 각 제공사 문서에서 확인했다 (Google 2026-12-30 · 나머지 2026-11-17):
   - Google: 무료 등급에서 가장 좋은 것은 gemini-helium(2026-12-18 나옴), 그다음 gemini-4-hydrogen. FREE_ORDER 순서로 한도에 걸리면 넘어간다
   - Google: gemini-2.0-flash·2.0-flash-lite 는 서비스 종료, 2.5-flash·2.5-pro 는 지원 중단(2026-12-01부터 새 모델로 자동 연결)
   - OpenAI: gpt-4o·gpt-4o-mini 는 지원 중단(2027-01-14 종료)
   - Anthropic: 현재 세대는 Claude Opus 5.5 · Sonnet 5.5 · Haiku 5.5
   목록에서 뺀 모델을 저장해 둔 교사는 RETIRED 표에 따라 가까운 모델로 옮긴다. 이름을 바꿀 때는 이 파일만 고친다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.AiModels=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const version='2026-12-30.1';
const CHECKED='2026-12-30';
// tier: 추천 · 가벼움 · 고성능.  paidOnly: 무료 키로는 쓸 수 없거나 비용이 큰 모델
const MODELS=[
  {id:'gemini-helium',        provider:'gemini', label:'Gemini Helium',         icon:'🌟', tier:'추천',   hint:'무료 가운데 가장 좋음'},
  {id:'gemini-4-hydrogen',    provider:'gemini', label:'Gemini 4 Hydrogen',     icon:'✨', tier:'무료',   hint:'헬륨 바로 앞 버전'},
  {id:'gemini-3.8-flash',     provider:'gemini', label:'Gemini 3.8 Flash',      icon:'✨', tier:'지난 버전', hint:'Google 지난 버전'},
  {id:'gemini-3.6-flash',     provider:'gemini', label:'Gemini 3.6 Flash',      icon:'✨', tier:'지난 버전', hint:'Google 지난 버전'},
  {id:'gemini-3.5-flash-lite',provider:'gemini', label:'Gemini 3.5 Flash-Lite', icon:'🪶', tier:'가벼움', hint:'가장 빠르고 저렴'},
  {id:'claude-sonnet-5-5',    provider:'claude', label:'Claude Sonnet 5.5',     icon:'🤖', tier:'추천',   hint:'Anthropic 균형형 모델'},
  {id:'claude-opus-5-5',      provider:'claude', label:'Claude Opus 5.5',       icon:'🌟', tier:'고성능', hint:'가장 꼼꼼함 · 비용 높음'},
  {id:'claude-haiku-5-5',     provider:'claude', label:'Claude Haiku 5.5',      icon:'⚡', tier:'가벼움', hint:'빠르고 저렴'},
  {id:'gpt-6.1-sol',          provider:'gpt',    label:'GPT-6.1 Sol',           icon:'🧠', tier:'추천',   hint:'OpenAI 균형형 모델'},
  {id:'gpt-6-luna',           provider:'gpt',    label:'GPT-6 Luna',            icon:'💡', tier:'가벼움', hint:'OpenAI 저비용 모델'}
];
const DEFAULT='gemini-helium';
/* 무료 한도는 모델마다 따로 센다. 고른 모델이 막히면 이 순서로 넘어간다 */
const FREE_ORDER=['gemini-helium','gemini-4-hydrogen','gemini-3.8-flash','gemini-3.6-flash','gemini-3.5-flash-lite'];
/* 새 버전이 나왔을 때 한 번만 옮긴다(옮긴 뒤 선생님이 다시 고르면 그대로 둔다). 가벼운 모델을 고른 선생님은 옮기지 않는다 */
const UPGRADE={id:'helium-2026-12',from:['gemini-3.6-flash','gemini-3.8-flash'],to:'gemini-helium'};
const RETIRED={
  'gemini-1.5-pro':'gemini-helium','gemini-1.5-flash':'gemini-helium',
  'gemini-2.0-flash':'gemini-helium','gemini-2.0-flash-lite':'gemini-3.5-flash-lite',
  'gemini-2.5-flash':'gemini-helium','gemini-2.5-pro':'gemini-helium','gemini-2.5-flash-lite':'gemini-3.5-flash-lite',
  'claude-haiku-4-5-20251001':'claude-haiku-5-5','claude-haiku-4-5':'claude-haiku-5-5','claude-sonnet-4-6':'claude-sonnet-5-5',
  'claude-sonnet-5':'claude-sonnet-5-5','claude-opus-5':'claude-opus-5-5',
  'gpt-4o':'gpt-6.1-sol','gpt-4o-mini':'gpt-6-luna'
};
const GROUPS=[['gemini','Google Gemini'],['claude','Anthropic Claude'],['gpt','OpenAI GPT']];
function resolve(id){ const x=String(id||''); return RETIRED[x]||(MODELS.some(m=>m.id===x)?x:(x?x:DEFAULT)); }
function upgrade(id,seen){ const x=resolve(id); return seen!==UPGRADE.id&&UPGRADE.from.includes(x)?UPGRADE.to:x; }
/* 고른 모델 → 남은 무료 모델 순서. Google 이 아니면 그 모델 하나 */
function chain(id){ return String(id).startsWith('gemini')?[id,...FREE_ORDER.filter(x=>x!==id)]:[id]; }
/* 실패를 보고 넘어갈지 정한다: day 오늘 횟수 끝 · minute 잠깐 몰림 · busy 서버가 바쁨 · gone 쓸 수 없는 모델 · '' 넘어가도 소용없음(키가 틀림 등) */
function limitKind(status,payload){
  const t=JSON.stringify(payload||{});
  if(status===429)return /PerDay|per[ _-]?day|daily|quota_exceeded|limit: 0\b/i.test(t)?'day':'minute';
  if(status===404)return 'gone';
  if(status>=500)return 'busy';
  return '';
}
/* 다음 태평양 시각 자정(무료 횟수가 다시 채워지는 때). 한국 시각으로 겨울 오후 5시, 여름 오후 4시 */
function nextReset(now){
  const p={};new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hourCycle:'h23',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(new Date(now)).forEach(x=>{p[x.type]=Number(x.value);});
  return now+(86400-(p.hour*3600+p.minute*60+p.second))*1000;
}
function blockUntil(kind,now){ return kind==='day'||kind==='gone'?nextReset(now):now+60000; }
function label(id){ const m=info(id); return m?m.label:String(id||''); }
function info(id){ return MODELS.find(m=>m.id===id)||null; }
function optionsHtml(selected){
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  return GROUPS.map(([p,label])=>'<optgroup label="'+label+'">'+MODELS.filter(m=>m.provider===p).map(m=>
    '<option value="'+m.id+'"'+(m.id===selected?' selected':'')+'>'+m.icon+' '+esc(m.label)+' ('+m.tier+')</option>').join('')+'</optgroup>').join('');
}
return {version,CHECKED,MODELS,DEFAULT,FREE_ORDER,UPGRADE,RETIRED,GROUPS,resolve,upgrade,chain,limitKind,nextReset,blockUntil,label,info,optionsHtml};
});
