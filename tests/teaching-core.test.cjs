const test=require('node:test'),assert=require('node:assert/strict'),C=require('../shared/teaching-core.js');
const result=raw=>C.examResult({num:1,name:'하늘',totalQ:10,...raw});
test('score-only is not perfect, zeros and missing results remain distinct',()=>{
 const r=result({scoreRaw:'40'});assert.equal(r.score,40);assert.equal(r.wrongKnown,false);assert.equal(r.level,'');assert.doesNotMatch(r.comment,/완벽/);
 assert.equal(result({scoreRaw:'0'}).took,true);assert.equal(result({wrongRaw:'0'}).score,100);assert.equal(result({}).entryState,'missing');assert.equal(result({absent:true}).entryState,'absent');
});
test('exam inputs reject impossible, malformed and contradictory data, deduplicate wrongs',()=>{
 assert.equal(result({wrongRaw:'2,2,3'}).score,80);for(const r of [{wrongRaw:'11'},{wrongRaw:'2x'},{scoreRaw:'101'},{totalQ:0},{absent:true,scoreRaw:'0'}])assert.throws(()=>result(r));
});
test('class mean uses entered scores and question denominators use known item outcomes',()=>{
 const s=C.examSummary({totalQ:10,results:[result({scoreRaw:'40'}),result({wrongRaw:'2,3'}),result({absent:true}),result({})]});assert.equal(s.average,60);assert.equal(s.scored,2);assert.equal(s.known,1);assert.equal(s.questions[1].wrong,1);
});
test('question metadata must be unique, bounded, and complete to confirm',()=>{
 assert.throws(()=>C.questions([{no:1,confirmed:true}],2));assert.throws(()=>C.questions([{no:1},{no:1}],2));assert.equal(C.questions([{no:1,text:'1+1',answer:'2',skill:'덧셈',confirmed:true}],2)[0].confirmed,true);
});
test('writing feedback cites actual text and requests one actionable revision',()=>{
 const w={content:'친구가 기다려 주었다.'},r={quote:'기다려 주었다',strength:'행동을 구체적으로 썼어요.',nextStep:'그때 느낀 마음을 한 문장 보태세요.',question:'어떤 마음이 들었니?',feedback:'친구의 행동이 잘 보여요.'};assert.doesNotThrow(()=>C.validateWriting(r,w));assert.throws(()=>C.validateWriting({...r,quote:'없는 말'},w));assert.match(C.writingPrompt(w),/행동 하나/);assert.notEqual(C.signature(w),C.signature({...w,content:'달라진 글'}));
});
test('twin questions require exact source set and answer/explanation',()=>{
 const qs=[{no:3}],x={sourceNo:3,question:'문제',answer:'정답',explanation:'풀이'};assert.equal(C.validateTwins({items:[x]},qs).length,1);assert.throws(()=>C.validateTwins({items:[{...x,sourceNo:5}]},qs));assert.throws(()=>C.validateTwins({items:[{...x,answer:''}]},qs));
});
test('counsel mood never creates risk; dates and evidence are checked',()=>{
 const r=C.counsel({studentNum:1,date:'2026-09-20',mood:'불안',content:'쉬는 시간에 혼자 있었다.',voice:'같이 놀고 싶어요',state:'followup'});assert.equal(r.risk,null);assert.equal(r.state,'followup');assert.throws(()=>C.counsel({...r,reviewDate:'2026-02-31'}));assert.throws(()=>C.counsel({...r,reviewDate:'2026-09-01'}));
 const x={quote:'같이 놀고 싶어요',known:'함께 놀기를 원한다고 말했다.',unknown:'원하는 활동을 확인해야 한다.',question:'어떤 놀이를 하고 싶니?',action:'학생이 원하는 참여 방법을 물어보세요.',followUp:'다음 쉬는 시간의 경험을 물어보세요.'};assert.doesNotThrow(()=>C.validateCounsel(x,r));assert.throws(()=>C.validateCounsel({...x,quote:'없는말'},r));assert.throws(()=>C.validateCounsel({...x,known:'우울증이다.'},r));assert.doesNotMatch(C.counselPrompt({...r,studentName:'김비밀'}),/김비밀/);
});
test('counsel prep and cumulative review AI need real quotes and reject diagnosis words',()=>{
 const r=C.counsel({studentNum:1,date:'2026-10-01',voice:'친구가 놀려서 속상해요',state:'active'});
 const prep={quote:'친구가 놀려서',todo:['상황을 끝까지 듣기'],opening:'요즘 어때?',questions:['언제 그랬니?'],closing:'무엇을 도와줄까?',avoid:'바로 판단하기'};
 assert.deepEqual(C.validateCounselPrep(prep,r).todo,['상황을 끝까지 듣기']);
 assert.throws(()=>C.validateCounselPrep({...prep,quote:'없는 말'},r));assert.throws(()=>C.validateCounselPrep({...prep,todo:['우울증 검사 권유']},r));assert.throws(()=>C.validateCounselPrep({...prep,questions:[]},r));
 const review={quote:'짝 활동이 재미있었다',change:'놀림 이야기가 줄었다',kept:'짝 활동',todo:['짝 활동 확인'],questions:['쉬는 시간은 어땠니?'],nextFocus:'놀림이 다시 있었는지'};
 assert.throws(()=>C.validateCounselReview(review,r),/누적/);
 const withSession={...r,sessions:[{date:'2026-10-02',note:'짝 활동이 재미있었다고 말함'}]};
 assert.equal(C.validateCounselReview(review,withSession).change,'놀림 이야기가 줄었다');
 assert.doesNotMatch(C.counselPrepPrompt({...withSession,studentName:'김비밀'}),/김비밀/);assert.match(C.counselReviewPrompt(withSession),/짝 활동이 재미있었다고 말함/);
});

test('근거 인용 대조: 공백·줄바꿈·따옴표 차이만 넘어간다',()=>{
  const C=require('../shared/teaching-core.js');
  assert.equal(C.quoteIn('오늘은  학교에\n갔다','오늘은 학교에 갔다'),true);
  assert.equal(C.quoteIn('그는 “안녕”이라고 했다','그는 "안녕"이라고 했다'),true);
  assert.equal(C.quoteIn('오늘은 학교에 갔다','오늘은 학교에 갔었다'),false,'글자가 바뀐 인용은 거절');
  assert.equal(C.quoteIn('오늘은 학교에 갔다','갔다'),false,'너무 짧은 인용은 근거가 아니다');
});

test('학부모 상담 준비: 기록 인용과 진단·탓하는 표현 차단',()=>{
  const C=require('../shared/teaching-core.js');
  const r={voice:'쉬는 시간에 같이 놀고 싶어요',content:'쉬는 시간에 혼자 서 있는 모습을 보았다',sessions:[]};
  assert.match(C.counselParentPrompt(r),/학부모를 탓하거나 가정의 원인을 추정하지 않습니다/);
  const ok={quote:'같이 놀고 싶어요',opening:'오늘 시간 내 주셔서 고맙습니다.',share:['쉬는 시간에 혼자 서 있는 모습을 보았어요'],ask:['집에서는 친구 이야기를 하나요?'],together:'쉬는 시간 놀이 하나 정하기',avoid:'성격 탓하는 말'};
  assert.equal(C.validateCounselParent(JSON.stringify(ok),r).share.length,1);
  assert.throws(()=>C.validateCounselParent(JSON.stringify({...ok,share:['가정교육 문제로 보여요']}),r),/진단·위험/);
  assert.throws(()=>C.validateCounselParent(JSON.stringify({...ok,together:'분리불안이 의심돼요'}),r),/진단·위험/);
  assert.throws(()=>C.validateCounselParent(JSON.stringify({...ok,quote:'기록에 없는 말이에요'}),r),/없는 인용/);
});

test('시험지 문항 번호는 1부터 이어지는 만큼만 센다',()=>{
 assert.equal(C.countQuestions('제목\n1. 가\n① 보기\n2) 나\n1) 보기\n2) 보기\n문 3. 다\n4번 라\n3.5를 고르세요\n6. 바'),4);assert.equal(C.countQuestions(''),0);
});
test('학생별 맞춤 연습: 오답만 모으고, 다시 연습이면 다음 묶음이 필요하다',()=>{
 const q=no=>({no,text:'원문'+no,answer:'답',skill:'덧셈',confirmed:no!==3});
 const ex={totalQ:3,subject:'수학',questions:[q(1),q(2),q(3)],results:[{...result({wrongRaw:'1,3'}),name:'김비밀'},{...result({wrongRaw:'1,2'}),num:2},{...result({scoreRaw:'50'}),num:3}]};
 let p=C.studentProgram(ex,1);assert.deepEqual(p.items.map(i=>[i.no,i.ready,i.need]),[[1,true,true],[3,false,false]]);assert.equal(C.studentProgram(ex,3).items.length,0);
 const prompt=C.personalTwinPrompt(ex,[q(1)]);assert.doesNotMatch(prompt,/김비밀/);assert.match(prompt,/원문1/);
 const make=(no,...n)=>n.map(k=>({sourceNo:no,question:'문제'+no+k,answer:'1',explanation:'풀이'}));
 ex.personalTwins=C.validatePersonalTwins({items:make(1,'a','b')},[q(1)],ex);assert.deepEqual(ex.personalTwins.map(t=>t.id),['1-0-1','1-0-2']);
 assert.throws(()=>C.validatePersonalTwins({items:make(1,'a','c')},[q(1)],ex),/똑같은/);assert.throws(()=>C.validatePersonalTwins({items:make(1,'c')},[q(1)],ex),/문제 수/);
 assert.throws(()=>C.validatePersonalTwins({items:[...make(1,'c','d','e'),...make(2,'a')]},[q(1),q(2)],ex));assert.throws(()=>C.validatePersonalTwins({items:make(9,'c','d')},[q(1)],ex));
 assert.equal(C.studentProgram(ex,1).items[0].need,false);
 ex.programs={1:{results:{'1-0-1':'retry'}}};assert.equal(C.studentProgram(ex,1).items[0].need,false,'묶음을 다 풀기 전');
 ex.programs[1].results['1-0-2']='ok';assert.equal(C.studentProgram(ex,1).items[0].need,true);assert.equal(C.studentProgram(ex,2).items[0].need,false,'다른 학생에게는 영향 없음');
 ex.personalTwins.push(...C.validatePersonalTwins({items:make(1,'c','d')},[q(1)],ex));
 assert.equal(C.studentProgram(ex,1).twins.length,4);assert.equal(C.studentProgram(ex,2).twins.length,2,'다음 묶음은 다시 연습하는 학생에게만');
 let kept=C.keepPersonalTwins(ex,ex.questions);assert.equal(kept.personalTwins.length,4);
 kept=C.keepPersonalTwins(ex,[{...q(1),text:'고친 원문'},q(2),q(3)]);assert.equal(kept.personalTwins.length,0);assert.deepEqual(kept.programs[1].results,{});
});
