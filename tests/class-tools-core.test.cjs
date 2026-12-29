const test=require('node:test'),assert=require('node:assert/strict'),T=require('../shared/class-tools-core.js');
const rng=(s=7)=>()=>(s=(s*1103515245+12345)%2147483648)/2147483648,all=Array.from({length:24},(_,i)=>i+1);
test('모두 한 번씩 뽑힌 뒤에야 다시 뽑힌다',()=>{
 const r=rng(3);let done=[];const got=[];for(let i=0;i<24;i++){const p=T.pick({all,done},r);assert.equal(p.picked.length,1);assert.equal(p.round,false);done=p.done;got.push(...p.picked);}
 assert.deepEqual([...got].sort((a,b)=>a-b),all);const p=T.pick({all,done},r);assert.equal(p.round,true);assert.deepEqual(p.done,p.picked);
});
test('남은 학생이 모자라면 새 바퀴에서 채우고, 같은 학생이 두 번 나오지 않는다',()=>{
 const p=T.pick({all,done:all.slice(0,22),count:4},rng(5));assert.equal(new Set(p.picked).size,4);assert.ok([23,24].every(n=>p.picked.includes(n)));assert.equal(p.done.length,2);
});
test('없는 학생은 뽑지 않는다. 겹쳐 뽑기를 켜면 뽑힌 표시를 바꾸지 않는다',()=>{
 for(let i=0;i<40;i++)assert.ok(![1,2,3].includes(T.pick({all,out:[1,2,3]},rng(i+1)).picked[0]));assert.deepEqual(T.pick({all,done:[5],again:true},rng()).done,[5]);assert.deepEqual(T.pick({all:[1],out:[1]},rng()).picked,[]);assert.equal(T.pick({all:[1,2],count:9},rng()).picked.length,2);
});
test('고르게 뽑힌다',()=>{const c={},r=rng(11);for(let i=0;i<24000;i++){const n=T.pick({all,again:true},r).picked[0];c[n]=(c[n]||0)+1;}assert.ok(Object.values(c).every(n=>n>800&&n<1200),JSON.stringify(c));});
test('모둠 사람 수는 고르게',()=>{assert.deepEqual(T.sizes(24,{mode:'count',value:5}),[5,5,5,5,4]);assert.deepEqual(T.sizes(23,{mode:'size',value:4}),[4,4,4,4,4,3]);assert.deepEqual(T.sizes(3,{mode:'count',value:6}),[1,1,1]);assert.deepEqual(T.sizes(0,{mode:'count',value:6}),[]);});
test('떼어 놓을 짝은 다른 모둠, 지난번과 되도록 다르게, 빠진 학생 없이',()=>{
 for(let i=1;i<30;i++){const apart=[[1,2],[3,4],[5,1]],last=T.groups({all,mode:'count',value:6},rng(i)),g=T.groups({all,mode:'count',value:6,apart,last},rng(i*7));assert.deepEqual(g.flat().sort((a,b)=>a-b),all);apart.forEach(([a,b])=>assert.ok(!g.some(x=>x.includes(a)&&x.includes(b))));const seen=new Set(T.pairs(last));assert.ok(T.pairs(g).filter(p=>seen.has(p)).length<=5);}
 assert.equal(T.groups({all,out:[1,2],mode:'size',value:4},rng()).flat().length,22);
});
test('두 학생 바꾸기와 시계',()=>{assert.deepEqual(T.swap([[1,2],[3,4]],2,3),[[1,3],[2,4]]);assert.deepEqual([300000,299001,61000,1,0,-5,3661000].map(T.clock),['05:00','05:00','01:01','00:01','00:00','00:00','1:01:01']);});
