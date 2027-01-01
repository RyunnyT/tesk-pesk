const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),N=require('../shared/new-year-core.js');
test('새 학년도',()=>{assert.deepEqual(['2026-12-29','2027-02-10','2027-03-02','2027-08-30','2027-09-01'].map(N.yearFor),[2027,2027,2027,2027,2028]);});
test('명단: 이름만, 번호와 이름, 엑셀에서 붙인 것',()=>{
 const f=t=>N.roster(t).kids.map(k=>[k.num,k.name,k.gender||'']);
 assert.deepEqual(f('김하늘\n이다온\n\n박가람'),[[1,'김하늘',''],[2,'이다온',''],[3,'박가람','']]);assert.deepEqual(f('번호\t이름\t성별\n1\t김하늘\t남\n2\t이다온\t여'),[[1,'김하늘','m'],[2,'이다온','f']]);
 assert.deepEqual(f('3. 김하늘\n1) 이다온\n2번 박가람\n최여름'),[[1,'이다온',''],[2,'박가람',''],[3,'김하늘',''],[4,'최여름','']]);assert.deepEqual(f('김하늘, 이다온'),[[1,'김하늘',''],[2,'이다온','']]);assert.deepEqual(f('5김하늘'),[[5,'김하늘','']]);
 assert.deepEqual(f('김하늘(남)\n이다온 여'),[[1,'김하늘','m'],[2,'이다온','f']]);assert.deepEqual(f('남궁여름\n김여'),[[1,'남궁여름',''],[2,'김여','']],'이름 속 글자는 성별이 아니다');
 const r=N.roster('1 김하늘\n1 이다온\n12345');assert.deepEqual(r.twice,[1]);assert.deepEqual(r.bad,['12345']);assert.deepEqual(N.roster('').kids,[]);
});
const old={'tesk-settings':{currencyName:'별',currencyIcon:'⭐',teacherName:'김담임',className:'4학년 2반',classCode:'111111',ownerUid:'S_111111',recordGradeBand:'3-4',econHide:['stock']},'tesk-students':[{num:1,name:'옛학생',points:900}],'tesk-checklist-items':[{id:'morning',title:'아침활동',active:true}],
 'tesk-jobs':[{title:'우체부',salary:50,studentNum:3,studentNums:[3,4],checklistItemIds:['morning']}],'tesk-shop':[{id:'s1',name:'사탕',price:50,stock:3}],'pesk-writing-topic':{active:true,title:'가을',guide:'8줄',updatedAt:'2026-10-01',history:[{title:'여름',guide:''},{title:'가을',guide:'x'}]},
 'tesk-writing-phrases':['좋아요'],'tesk-links':[{id:'l1',title:'학교',url:'https://example.com'}],'pesk-features':{adventure:false,heroBeta:true,heroTeams:[{n:'1모둠',m:[3,4]}],heroUnits:['4-1-1']},'pesk-todo-schedule':{weekly:{writing:[1]}},'pesk-quiz-config':{grade:4,term:2,lockLevels:{hat:3},goals:[{at:1}]},'tesk-wealth-tax':{on:true,rate:2,lastWeek:'2026-W50'}};
test('고른 것만 옮기고, 지난 반 학생의 흔적은 남지 않는다',()=>{
 const kids=N.roster('김하늘\n이다온').kids,docs=N.pack({old,picks:N.PICKS.map(p=>p[0]),kids,name:'5학년 1반',year:2027,code:'222222',room:'S_222222',grade:5}),s=JSON.stringify(docs);
 assert.doesNotMatch(s,/옛학생|heroTeams|heroUnits|"goals"|lastWeek|111111|recordGradeBand|studentNum"/);assert.deepEqual(docs['tesk-jobs'],[{title:'우체부',salary:50,checklistItemIds:['morning'],studentNums:[]}]);
 assert.deepEqual(docs['tesk-settings'],{currencyName:'별',currencyIcon:'⭐',teacherName:'김담임',className:'5학년 1반',classCode:'222222',ownerUid:'S_222222',schoolYear:2027,econHide:['stock']});assert.deepEqual(docs['pesk-quiz-config'],{grade:5,term:1,lockLevels:{hat:3}});
 assert.equal(docs['pesk-writing-topic'].active,false);assert.deepEqual(docs['pesk-writing-topic'].history.map(h=>h.title),['가을','여름']);assert.equal(docs['pesk-features'].heroBeta,true);assert.deepEqual(docs['tesk-accounts'],{});assert.deepEqual(docs['tesk-records'],{});assert.equal(docs['tesk-students'].length,2);assert.ok(docs['tesk-students'].every(k=>k.points===0));
 const none=N.pack({old,picks:[],kids:[],name:'5학년 1반',year:2027,code:'2',room:'r'});for(const k of ['tesk-jobs','tesk-shop','tesk-links','pesk-features','pesk-writing-topic','tesk-checklist-items','pesk-quiz-config'])assert.equal(none[k],undefined,k);assert.equal(none['tesk-settings'].econHide,undefined);
 assert.equal(old['tesk-jobs'][0].studentNums.length,2,'올해 자료는 바뀌지 않는다');
});
test('과정평가 묶음과 반 목록',()=>{
 const e=N.packEvals({items:[{id:'i1',year:2027}],bank:[{id:'b1',text:'잘함'}],year:2027,at:'T'});assert.equal(e['items-2027'].entries.i1.u,'T');assert.equal(e.bank.entries.b1.text,'잘함');assert.deepEqual(N.packEvals({items:[],bank:[],year:1,at:'T'}),{});
 const l=N.classes({entries:{a:{room:'a',name:'4학년 2반',year:2026},b:{room:'b',name:'5학년 1반',year:2027,start:'2027-02-01'},c:{room:'c',del:true}}});assert.deepEqual(l.map(c=>c.room),['b','a']);assert.equal(N.label(l[0]),'2027학년도 5학년 1반');
});
test('반마다 다른 자료는 빠짐없이 비운다',()=>{
 const t=fs.readFileSync(__dirname+'/../tesk_teacher_v2.html','utf8'),cut=(a,b)=>{const i=t.indexOf(a);return [...t.slice(i,t.indexOf(b,i)).matchAll(/'((?:tesk|pesk)-[\w-]+)'/g)].map(m=>m[1]);};
 const own=['pesk-econ-archive-index','pesk-checklist-archive-index','tesk-evals','tesk-watch'];   // 이 컴퓨터에 남지 않거나 반 이름으로 따로 둔다
 for(const k of [...cut('const SYNC_KEYS=','];'),...cut('const BACKUP_DOC_KEYS','])];')])if(!own.includes(k))assert.ok(N.CLASS_KEYS.includes(k),k+' 가 비울 목록에 없다');
 for(const k of Object.keys(N.EMPTY))assert.ok(N.CLASS_KEYS.includes(k),k);assert.ok(!N.CLASS_KEYS.some(k=>/api-key|teacher-uid|room-id|school/.test(k)));
});
test('반마다 제 학년도: 미리 만든 새 반은 새 학년도, 다시 연 지난 반은 그 학년도',()=>{
 const R=require('../shared/record-check.js'),now=R.schoolYear(new Date());assert.equal(R.schoolYear(),now);assert.equal(R.schoolYear('2027-02-10'),2026);
 try{R.classYear=()=>({from:now+1,only:0});assert.equal(R.schoolYear(),now+1);assert.equal(R.schoolYear('2027-02-10'),2026,'날짜를 주면 날짜대로');R.classYear=()=>({from:now-3,only:0});assert.equal(R.schoolYear(),now,'오래 쓰는 반은 해가 바뀌면 올해');R.classYear=()=>({from:0,only:2024});assert.equal(R.schoolYear(),2024);R.classYear=()=>({});assert.equal(R.schoolYear(),now);}finally{R.classYear=null;}
});
