const test=require('node:test'),assert=require('node:assert/strict'),C=require('../shared/watch-core.js');
test('항목마다 지문이 다섯 개이고 서로 겹치지 않는다',()=>{
 const all=C.ITEMS.flatMap(i=>i.says);C.ITEMS.forEach(i=>{assert.equal(i.says.length,5,i.k);assert.ok(i.ask.endsWith('?'),i.k);assert.ok(i.home,i.k);});
 assert.equal(new Set(all).size,all.length);assert.equal(new Set(C.ITEMS.map(i=>i.k)).size,C.ITEMS.length);C.AREAS.forEach(([a])=>assert.ok(C.of(a).length>=10,a));
});
const D={'2026-10-01':{'peer.mate':2,'teen.mood':4},'2026-12-01':{'peer.mate':4,'teen.home':1,'look.face':1},'2026-12-20':{'teen.mood':2}};
test('읽을 수 없는 값과 지운 값(0)은 버린다',()=>{
 assert.deepEqual(C.clean({'2026-10-01':{'peer.mate':0,'x.y':3,'teen.mood':9,'look.face':'2'},'어제':{'peer.mate':3}}),{'2026-10-01':{'look.face':2}});assert.deepEqual(C.clean(null),{});
});
test('가장 새 모습과 달라진 방향을 읽는다',()=>{
 const s=C.summary(D),by=k=>C.read(D).find(x=>x.k===k);assert.equal(by('peer.mate').text,'늘 함께하는 친구가 한두 명 있어요');assert.ok(by('peer.mate').turn>0);assert.ok(by('teen.mood').turn<0);
 assert.equal(s.n,4);assert.deepEqual(s.help.map(x=>x.k).sort(),['look.face','teen.home','teen.mood']);assert.equal(s.last,'2026-12-20');assert.equal(C.read({}).length,0);
 assert.deepEqual(C.drops(D,'2026-12-15','2026-12-21').map(x=>x.k),['teen.mood']);assert.equal(C.drops(D,'2026-12-21','2026-12-27').length,0);
 assert.deepEqual(C.events(D).map(e=>e.date+e.area),['2026-10-01peer','2026-10-01teen','2026-12-01peer','2026-12-01look','2026-12-01teen','2026-12-20teen']);
});
test('학부모 자료: 아이가 믿고 보인 집 이야기는 빼고 선생님께만 알린다',()=>{
 const {parts,teacher}=C.parent(D,{notes:['12월 1일: 친구를 도움'],talk:['12월 2일: 친구와 다툼']}),t=C.join('머리',parts.map(p=>({title:p.title,text:p.lines.join('\n')})));
 assert.doesNotMatch(t,/집에 가기 싫/);assert.match(teacher.map(x=>x.text).join(),/집에 가기 싫다는 말/);assert.match(teacher.map(x=>x.why).join(),/Wee클래스/);
 assert.match(t,/2\. 친구 관계\n  - 어울리는 친구: 늘 함께하는[^\n]*10월 1일에는[\s\S]*친구와 다툼/);assert.match(t,/사춘기에 보이는 모습[\s\S]*기분 변화/);assert.match(t,/집에서도 기분이 자주 바뀌나요/);assert.doesNotMatch(t,/생활 체크|글쓰기|undefined|null/);
 const e=C.parent({});assert.ok(e.parts.find(p=>p.k==='ask').lines.length>=5,'적은 것이 없어도 여쭐 것은 있다');assert.equal(e.teacher.length,0);
 assert.equal(C.parent(D,{from:'2026-12-10'}).parts.find(p=>p.k==='peer').lines[0].startsWith('[확인 필요'),true);
});
