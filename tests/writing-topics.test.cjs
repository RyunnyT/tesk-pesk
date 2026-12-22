const test=require('node:test'),assert=require('node:assert/strict'),W=require('../shared/writing-topics.js');
test('갈래마다 열 개, 제목·번호는 겹치지 않고 저장 한도 안이다',()=>{
 assert.equal(W.TOPICS.length,60);
 W.KINDS.forEach(k=>{const l=W.list({kind:k.key});assert.equal(l.length,10);assert.ok(l.some(t=>t.level===1)&&l.some(t=>t.level===2));});
 assert.equal(new Set(W.TOPICS.map(t=>t.title)).size,60);assert.equal(new Set(W.TOPICS.map(t=>t.id)).size,60);
 for(const t of W.TOPICS){assert.equal(t.ask.length,3,t.title);assert.ok(t.title.length<=W.TITLE_MAX,t.title);assert.ok(W.guide(t).length<=W.GUIDE_MAX,t.title+' '+W.guide(t).length);assert.doesNotMatch(t.title,/['"<>&]/);}
});
test('무작위 고르기는 안 쓴 주제를 먼저 준다',()=>{
 const all=W.list({kind:'story'}),used=all.slice(1).map(t=>t.title);
 assert.equal(W.pick({kind:'story'},used).id,all[0].id);
 assert.ok(W.pick({kind:'story'},all.map(t=>t.title)));
});
