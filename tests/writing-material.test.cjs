const test=require('node:test'),assert=require('node:assert/strict'),M=require('../shared/writing-material.js');
const news={type:'news',headline:'학교 앞 길이 넓어져요',source:'가상일보 12월 1일',url:'https://news.example.com/a?id=1',summary:'새 길이 생겼어요.',checked:true};
const di={type:'dilemma',story:'이야기',choices:['말한다','말하지 않는다']};

test('기사 주소는 http 와 https 만 받는다',()=>{
 assert.equal(M.safeUrl('news.example.com/a'),'https://news.example.com/a');assert.equal(M.safeUrl('http://a.kr/1'),'http://a.kr/1');
 for(const bad of ['javascript:alert(1)','data:text/html,x','file:///c:/a','','그냥 글','https://'+'a'.repeat(600)+'.kr'])assert.equal(M.safeUrl(bad),'',bad);
});
test('확인하지 않은 요약은 학생에게 보이지 않는다',()=>{
 assert.equal(M.forStudent(news).summary,'새 길이 생겼어요.');
 assert.equal(M.forStudent({...news,checked:false}).summary,'');assert.equal(M.forStudent({...news,checked:'yes'}).summary,'');
 assert.equal(M.forStudent({...news,checked:false,url:''}),null);assert.equal(M.forStudent({...news,headline:' '}),null);
 assert.equal(M.forStudent(null),null);assert.equal(M.forStudent({type:'없는것'}),null);
 assert.equal(M.forStudent({...di,choices:['같다','같다']}),null);assert.deepEqual(M.forStudent(di),di);
});
test('올리기 전에 빠진 것을 알려 준다',()=>{
 assert.equal(M.problem(null),'');assert.equal(M.problem(news),'');assert.match(M.problem({...news,checked:false}),/확인했어요/);
 assert.match(M.problem({...news,headline:''}),/제목/);assert.match(M.problem({...news,url:'javascript:1'}),/주소/);assert.match(M.problem({...news,url:'',summary:''}),/요약이나/);
 assert.equal(M.problem(di),'');assert.match(M.problem({...di,story:''}),/이야기/);assert.match(M.problem({...di,choices:['하나']}),/두 가지/);assert.match(M.problem({...di,choices:['가','가']}),/다르게/);
});
test('칸마다 쓴 글을 잇고 다시 나누면 그대로다',()=>{
 for(const [type,a] of [
  ['news',{what:'길이 넓어졌다.\n차가 다닌다.',effect:'우리 모두',think:'좋다고 생각한다.\n\n왜냐하면 [안전]하니까'}],
  ['dilemma',{pick:'말한다',why:'거짓말은 나쁘다.',other:'친구가 소중해서'}],
  ['dilemma',{pick:'말한다',why:'가',other:'나',move:'말하지 않는다',after:'친구 말을 듣고'}],
  ['dilemma',{pick:'말한다',why:'가',other:'나',move:'keep',after:'그래도'}]]){
  const back=M.parse(M.compose(type,a));assert.equal(back.type,type);assert.deepEqual(back.answers,a);
 }
 assert.match(M.compose('dilemma',{pick:'말한다',why:'가',other:'나',move:'말하지 않는다',after:'다'}),/\[이야기한 뒤\] 생각이 바뀌었어요 → 말하지 않는다\n다$/);
});
test('다른 글이나 고쳐 쓴 글도 망가뜨리지 않는다',()=>{
 assert.equal(M.parse('그냥 쓴 일기'),null);assert.equal(M.parse(''),null);assert.equal(M.parse(null),null);
 assert.equal(M.parse('오늘은 [내 선택]을 했다'),null);
 assert.deepEqual(M.parse('[내 선택] 말한다').answers,{pick:'말한다'});
 assert.deepEqual(M.parse('[내 선택] 말한다\r\n\r\n[이야기한 뒤] 잘 모르겠다').answers,{pick:'말한다',after:'잘 모르겠다',move:''});
});
test('빈 칸을 찾아 알려 준다',()=>{
 assert.equal(M.missing('dilemma',{},false),'내 선택');assert.equal(M.missing('dilemma',{pick:'가',why:' '},false),'고른 까닭');
 assert.equal(M.missing('dilemma',{pick:'가',why:'나',other:'다'},false),'');assert.equal(M.missing('dilemma',{pick:'가',why:'나',other:'다',after:'라'},true),'이야기한 뒤');
 assert.equal(M.missing('news',{what:'가',effect:'나',think:'다'},true),'');
});
test('반 선택을 몇 대 몇으로 센다',()=>{
 const w=(n,a,o={})=>({studentNum:n,topic:'숙제',submittedAt:'2026-12-01T0'+n,content:M.compose('dilemma',a),...o}),roster=[1,2,3,4,5,6].map(num=>({num}));
 const r=M.tally([w(1,{pick:'말한다',why:'가'}),w(2,{pick:'말하지 않는다',why:'가'}),w(3,{pick:'말한다',why:'가',move:'말하지 않는다',after:'나'}),w(4,{pick:'말한다',why:'가',move:'keep',after:'나'}),
  w(1,{pick:'말하지 않는다'},{topic:'다른 주제'}),w(5,{},{content:'그냥 글'}),w(6,{pick:'말한다'},{deleted:true})],'숙제',di.choices,roster);
 assert.deepEqual(r,{counts:[[1,3,4],[2]],after:[[1,4],[2,3]],moved:[{num:3,from:0,to:1}],other:[5],missing:[6]});
 const twice=M.tally([w(1,{pick:'말한다'},{submittedAt:'2026-12-02'}),w(1,{pick:'말하지 않는다'},{submittedAt:'2026-12-01'})],'숙제',di.choices,[{num:1}]);assert.deepEqual(twice.counts,[[1],[]]);
});
test('처음부터 들어 있는 이야기 10개는 바로 올릴 수 있다',()=>{
 assert.equal(M.DILEMMAS.length,10);assert.equal(new Set(M.DILEMMAS.map(d=>d.id)).size,10);assert.equal(new Set(M.DILEMMAS.map(d=>d.title)).size,10);
 for(const d of M.DILEMMAS){assert.ok(d.title.length<=60);assert.ok(d.story.length<=M.MAX.story&&d.story.length>80,d.id);assert.equal(d.choices.length,2);d.choices.forEach(c=>assert.ok(c.length<=M.MAX.choice));assert.equal(M.problem({type:'dilemma',...d}),'');assert.deepEqual(M.forStudent({type:'dilemma',...d}).choices,d.choices);}
});
test('요약에 새로 생긴 수를 찾는다',()=>{
 assert.deepEqual(M.strangeNumbers('학생 1200명이 3일 동안 50% 줄였어요.','학생 1,200명이 3일간 참여'),['50']);assert.deepEqual(M.strangeNumbers('수가 없는 글','기사'),[]);
});
