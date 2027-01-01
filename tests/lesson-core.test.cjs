// 수업 제안: 묶음 고르기, 답 다듬기, 진도표에 넣기, 유튜브 고르기. 자료는 모두 지어낸 것이다.
const test=require('node:test'),assert=require('node:assert/strict'),L=require('../shared/lesson-core.js'),R=require('../shared/ai-request.js');
const row=(u,t,n=1,days=[],more={})=>({u,t,p:'',n,days,...more}),strip=l=>l.map(({days,...x})=>x);
const soc=[row('1. 국토','독도 알아보기',1,['2026-09-01'],{p:'8',b:'평가',x:[{k:'dok',s:'',a:1},{k:'mor',s:'',a:2}]}),row('1. 국토','지형 살펴보기',2,['2026-09-03','2026-09-08'],{p:'10'}),row('1. 국토','기후 살펴보기',2,['2026-09-10','2026-09-15'],{p:'12',x:[{k:'s6',s:'자연재난',a:0}]}),row('2. 인권','인권 알아보기',1,['2026-09-17'])];
const art=[row('지도 그리기','그림지도 그리기',2,['2026-09-04']),row('색','색의 느낌',1,['2026-09-11'])];
const plan=(steps,more={})=>({kind:'프로젝트',title:'우리 땅 안내서',why:'',steps,keep:'',check:'',ready:'',tip:'',find:[],...more});
test('단원과 기간으로 차시를 고른다',()=>{
 assert.deepEqual(L.units(soc).map(g=>[g.u,g.n,g.from,g.to]),[['1. 국토',5,'2026-09-01','2026-09-15'],['2. 인권',1,'2026-09-17','2026-09-17']]);
 assert.equal(L.pickUnit({s:'사회',sem:2,u:'1. 국토',rows:soc,today:'2026-09-05'}).length,2,'지난 차시는 뺀다');assert.equal(L.pickUnit({s:'사회',sem:2,u:'1. 국토',rows:soc,today:'2026-12-01'}).length,3,'다 지났으면 통째로');
 assert.equal(L.pickUnit({s:'사회',sem:2,u:'1. 국토',rows:strip(soc),today:'2026-09-05'}).length,3,'날짜가 없어도 된다');
 const span=L.pickSpan({by:{사회:soc,미술:art},sem:2,from:'2026-09-02',to:'2026-09-10'});assert.deepEqual(span.map(x=>x.t).sort(),['그림지도 그리기','기후 살펴보기','지형 살펴보기']);
 assert.deepEqual(L.soon([{s:'사회',rows:soc},{s:'미술',rows:art}],2,'2026-09-01','2026-09-28').map(g=>g.u),['1. 국토'],'한 차시짜리는 빼고');
});
const ref=L.pickUnit({s:'사회',sem:2,u:'1. 국토',rows:soc,today:''});
test('물을 말에 진도와 바라는 점이 들어간다',()=>{
 const p=L.prompt({grade:5,ref,wish:'밖에서',events:['체험학습'],had:['옛 제안']});assert.match(p.user,/1\|사회\|1\. 국토\|독도 알아보기\|1\n2\|사회/);assert.match(p.user,/밖에서[\s\S]*옛 제안/);assert.match(p.system,/압축/);assert.match(L.prompt({grade:5,ref,many:true}).system,/여러 과목을 실제로 엮은/);
});
test('답을 다듬고, 쓸 수 없는 안은 버린다',()=>{
 const o=L.read({plans:[{kind:'압축',title:'두 시간에 끝내기',why:'빠르다',steps:[{name:'한눈에 보기',how:'지도를 편다',no:[1,2,2,99,'x'],h:{사회:2,엉뚱:3}},{name:'기후 놀이',no:[3]},{how:''}],find:['국토',''],ready:['지도','풀']},{title:'차시 없는 안',steps:[{name:'가',no:[]}]},{title:''},null]},ref);
 assert.equal(o.length,1);assert.deepEqual(o[0].steps.map(s=>[s.no,s.h]),[[[1,2],{사회:2}],[[3],{사회:2}]],'시간이 없으면 원래 시간');assert.equal(o[0].ready,'지도, 풀');assert.deepEqual(o[0].find,['국토']);
 assert.deepEqual(L.read({plans:[{title:'숫자로',steps:[{name:'가',no:[1],h:3}]}]},ref)[0].steps[0].h,{사회:3});for(const bad of [null,'글',{},{plans:'x'}])assert.deepEqual(L.read(bad,ref),[]);
});
test('빠뜨린 차시와 달라진 시간을 알려 준다',()=>{
 const f=L.facts(plan([{name:'가',how:'',no:[1,2],h:{사회:2}}]),ref);assert.deepEqual([f.was,f.now,f.miss.map(x=>x.t)],[3,2,['기후 살펴보기']]);
});
test('진도표에 넣으면 범교과와 비고가 남고 다른 차시는 그대로다',()=>{
 const lists={사회:[[],strip(soc)],미술:[[],strip(art)]},was=structuredClone(lists),p=plan([{name:'안내서 만들기',how:'',no:[1,2,3],h:{사회:2}},{name:'발표하기',how:'',no:[3],h:{사회:1}}]),o=L.apply(lists,ref,p).lists;
 assert.deepEqual(lists,was,'받은 목록은 바꾸지 않는다');assert.deepEqual(Object.keys(o),['사회']);assert.deepEqual(o.사회[1].map(x=>[x.t,x.n]),[['안내서 만들기',2],['발표하기',1],['인권 알아보기',1]]);
 const a=o.사회[1][0];assert.equal(a.u,'1. 국토');assert.equal(a.b,'◈우리 땅 안내서 평가');assert.deepEqual(a.x.map(v=>v.k),['dok','s6']);assert.equal(a.p,'8 ~ 12');assert.ok(!o.사회[1][1].x,'같은 범교과를 두 번 세지 않는다');
 // 단계가 차시보다 많아도 뒤 단원 앞에 이어진다
 const many=L.apply(lists,ref,plan([1,2,3,4,5].map(n=>({name:'단계'+n,how:'',no:[Math.min(n,3)],h:{사회:1}})))).lists.사회[1];assert.deepEqual(many.map(x=>x.t),['단계1','단계2','단계3','단계4','단계5','인권 알아보기']);
 // 빠뜨린 차시는 남는다
 assert.ok(L.apply(lists,ref,plan([{name:'가',how:'',no:[1],h:{사회:1}}])).lists.사회[1].some(x=>x.t==='기후 살펴보기'));
 // 그사이 진도표가 바뀌면 넣지 않는다
 assert.equal(L.apply({사회:[[],strip(soc).slice(1)]},ref,p),null);
});
test('여러 과목 안은 과목마다 자기 시간만 바꾼다',()=>{
 const r2=L.pickSpan({by:{사회:soc,미술:art},sem:2,from:'2026-09-02',to:'2026-09-10'}),n=t=>r2.findIndex(x=>x.t===t)+1,lists={사회:[[],strip(soc)],미술:[[],strip(art)]};
 const p=plan([{name:'조사',how:'',no:[n('지형 살펴보기')],h:{사회:2}},{name:'그리기',how:'',no:[n('그림지도 그리기'),n('기후 살펴보기')],h:{미술:2,사회:1}}]),o=L.apply(lists,r2,p).lists;
 assert.deepEqual(o.사회[1].map(x=>[x.t,x.n]),[['독도 알아보기',1],['조사',2],['그리기',1],['인권 알아보기',1]]);assert.deepEqual(o.미술[1].map(x=>x.t),['그리기','색의 느낌']);
 assert.deepEqual(L.facts(p,r2).subs.map(x=>[x.s,x.was,x.now]).sort(),[['미술',2,2],['사회',4,3]]);
 // 시간을 쓰지 않는 과목의 차시 번호만 적혀 있으면 그 차시를 지우지 않는다
 const q=plan([{name:'그리기만',how:'',no:[1,2,3],h:{미술:2}}]);assert.deepEqual(Object.keys(L.apply(lists,r2,q).lists),['미술']);
});
const item=(id,o={})=>({id,snippet:{title:'영상 '+id,channelTitle:'채널',description:'설명',liveBroadcastContent:'none',...o.snippet},contentDetails:{duration:'PT5M10S',...o.cd},status:{privacyStatus:'public',embeddable:true,...o.st}});
test('유튜브: 안전한 검색, 공개되고 알맞은 길이만',()=>{
 const u=new URL(L.searchUrl('국토 & 지형'));assert.equal(u.searchParams.get('safeSearch'),'strict');assert.equal(u.searchParams.get('q'),'국토 & 지형');assert.ok(!/key=/.test(u.search),'열쇠는 주소에 넣지 않는다');
 assert.deepEqual(L.idsOf({items:[{id:{videoId:'aaaaaaaaaaa'}},{id:{videoId:'"><img'}},{id:{}},null]}),['aaaaaaaaaaa']);
 const j={items:[item('b'),item('a'),item('c',{cd:{duration:'PT1H2M'}}),item('d',{st:{privacyStatus:'unlisted'}}),item('e',{cd:{duration:'PT20S'}}),item('f',{snippet:{liveBroadcastContent:'live'}}),item('g',{cd:{contentRating:{ytRating:'ytAgeRestricted'}}})]};
 assert.deepEqual(L.videos(['a','b','a','c','d','e','f','g','없음'],j).map(v=>[v.id,v.sec]),[['a',310],['b',310]]);assert.deepEqual(L.readPick([2,9,2,1],['x','y']),['y','x']);assert.deepEqual(L.readPick('없음',['x']),[]);
});
test('영상을 본 답은 모양이 맞을 때만 믿는다',()=>{
 const v={sec:310};assert.deepEqual(L.readCheck({fit:2,sum:'지형을 보여 준다',use:'처음에',from:'0:30',to:'2:00',care:''},v),{fit:2,sum:'지형을 보여 준다',use:'처음에',care:'',a:30,b:120});
 assert.equal(L.readCheck({fit:1,sum:'가',from:'4:00',to:'9:00'},v).a,undefined,'영상보다 긴 때는 버린다');for(const bad of [null,{},{fit:5,sum:'가'},{fit:2,sum:''}])assert.equal(L.readCheck(bad,v),null);
 assert.match(L.ytError(403,{error:{errors:[{reason:'quotaExceeded'}]}}),/내일/);assert.match(L.ytError(400,{error:{errors:[{reason:'badRequest'}],details:[{reason:'API_KEY_INVALID'}]}}),/맞지 않아요/);assert.match(L.ytError(403,{error:{errors:[{reason:'accessNotConfigured'}]}}),/켜 주세요/);assert.match(L.ytError(500,null),/잠시 뒤/);
});
test('제미나이 요청에 영상 주소를 함께 담는다',()=>{
 const b=JSON.parse(R.build('gemini-helium','k','봐 줘',{maxTokens:100,videos:['https://www.youtube.com/watch?v=aaaaaaaaaaa']}).body);assert.deepEqual(b.contents[0].parts,[{text:'봐 줘'},{file_data:{file_uri:'https://www.youtube.com/watch?v=aaaaaaaaaaa'}}]);
 assert.equal(JSON.parse(R.build('gemini-helium','k','글',{maxTokens:100}).body).contents[0].parts.length,1);
});
test('한글 파일에 단계와 영상이 들어간다',()=>{
 const d=L.doc(plan([{name:'가',how:'나',no:[1,2],h:{사회:2}}],{keep:'꼭',vids:[{id:'aaaaaaaaaaa',title:'좋은 영상',sec:65,fit:2},{id:'bbbbbbbbbbb',title:'맞지 않는 영상',sec:65,fit:0}]}),ref,{grade:5,place:'사회 1. 국토'}),s=JSON.stringify(d);assert.match(s,/2시간 \(원래 3시간\)/);assert.match(s,/좋은 영상/);assert.doesNotMatch(s,/맞지 않는/);d.blocks.filter(b=>b.cols).forEach(b=>b.rows.forEach(r=>assert.equal(r.length,b.cols.length)));
});
