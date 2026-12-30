const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../shared/record-phrases.js'),RC=require('../shared/record-check.js');
const all=[...P.TRAITS,...P.ACTS],flat=all.flatMap(g=>g.views.flatMap(v=>v.s.map(t=>({g:g.name,v:v.name,t}))));

test('특성 15가지와 활동 20가지, 모습마다 문장 5개 이상',()=>{
 assert.deepEqual([P.TRAITS.length,P.ACTS.length],[15,20]);
 assert.deepEqual(P.TRAITS.map(g=>g.name),['학교생활','갈등 관리','공감 능력','관계 지향성','규칙 준수','나눔','배려','성실','신뢰','예의','정직','책임','친절','타인 존중','학습 능력']);
 all.forEach(g=>{assert.equal(g.views.length,5,g.name);assert.equal(new Set(g.views.map(v=>v.name)).size,5);g.views.forEach(v=>assert.ok(v.s.length>=5,g.name+' '+v.name));});
 assert.equal(flat.length,875);
});
test('문장은 모두 학생부에 쓸 수 있는 말이고 명사형으로 끝난다',()=>{
 const bad=flat.filter(x=>RC.lint(x.t,{fieldKey:'comprehensive'}).length||x.t.length<20||x.t.length>90||!/[가-힣]\.$/.test(x.t)||![10,16].includes(((x.t.match(/([가-힣])\.$/)||[])[1].charCodeAt(0)-44032)%28));
 assert.deepEqual(bad.map(x=>[x.g,x.v,x.t,RC.lint(x.t).map(i=>i.label+':'+i.match)]),[]);
});
test('같은 문장도 비슷한 문장도 없다',()=>{
 const bad=[];for(let i=0;i<flat.length;i++)for(let j=i+1;j<flat.length;j++)if(P.alike(flat[i].t,flat[j].t))bad.push([flat[i].t,flat[j].t]);
 assert.deepEqual(bad,[]);
});
test('한 아이에게 쓴 문장은 다른 아이의 목록에서 빠지고, 지우면 돌아온다',()=>{
 const v=P.TRAITS.find(g=>g.name==='배려').views[1],t=v.s[0],a={fields:{comprehensive:'맡은 일을 잘함. '+t},picks:[{g:'t:배려',v:v.name,f:'comprehensive',t}]};
 const recs=[{num:1,rec:a},{num:2,rec:{fields:{}}}];
 assert.ok(!P.free(v,P.takenBy(recs,2)).includes(t));assert.ok(P.free(v,P.takenBy(recs,1)).includes(t));
 a.fields.comprehensive='맡은 일을 잘함. '+t.replace('먼저 하고 싶어 하는','빨리 하고 싶은');assert.ok(!P.free(v,P.takenBy(recs,2)).includes(t),'조금 고쳐도 쓴 문장');
 a.fields.comprehensive='맡은 일을 잘함.';assert.ok(P.free(v,P.takenBy(recs,2)).includes(t));
 a.aiDraft={values:{comprehensive:t}};assert.ok(!P.free(v,P.takenBy(recs,2)).includes(t),'검토를 기다리는 초안도 쓴 것으로 본다');
});
test('스물다섯 명에게 화재 예방을 넣어도 문장이 모두 다르고, 모자라면 같은 문장을 넣지 않는다',()=>{
 const g=P.ACTS[0],plan=Array.from({length:25},(_,i)=>({num:i+1,v:'대피하기'})),a=P.assign(g,plan,[]);
 assert.equal(Object.keys(a.out).length,5);assert.equal(a.missing,20);assert.deepEqual(a.short,{'대피하기':20});
 const b=P.assign(g,P.spreadViews(g,plan,[]),[]);assert.equal(Object.keys(b.out).length,25);assert.equal(new Set(Object.values(b.out)).size,25);assert.equal(b.missing,0);
 const recs=[{num:30,rec:{fields:{cea_auto_club:g.views[0].s[0]}}}];assert.ok(!Object.values(P.assign(g,P.spreadViews(g,plan,recs),recs).out).includes(g.views[0].s[0]));
});
test('칸에 넣고 뺀다',()=>{
 const x=P.put('처음 문장임.','넣은 문장임.');assert.equal(x,'처음 문장임. 넣은 문장임.');assert.equal(P.drop(x+' 끝 문장임.','넣은 문장임.'),'처음 문장임. 끝 문장임.');assert.equal(P.drop('고친 문장임.','넣은 문장임.'),null);
});
test('AI 문장은 비슷하거나 쓸 수 없는 것을 뺀다',()=>{
 const old=P.ACTS[0].views[0].s,r=P.accept([old[0],old[1].replace('질서 있게','차분히'),'교외 대회에서 최우수상을 받아 자랑스러워함.','짧음.','대피 훈련을 마친 뒤 친구의 신발 끈이 풀린 것을 보고 다음에는 미리 살피자고 말함','훈련에 참여했다고 합니다.'],old);
 assert.deepEqual(r.list,['대피 훈련을 마친 뒤 친구의 신발 끈이 풀린 것을 보고 다음에는 미리 살피자고 말함.']);assert.equal(r.bad,5);
 const act=P.acceptAct([{view:'심기',sentences:['텃밭에 감자를 심으며 알맞은 깊이를 재어 가지런히 묻음.','텃밭에 감자를 심으며 알맞은 깊이를 재어 가지런히 묻음.']},{view:'',sentences:['빈 모습은 넣지 않는 것이 맞다고 생각함.']}],[]);
 assert.deepEqual([act.views,act.rows.length,act.bad],[['심기'],1,1]);
});
test('선생님이 더한 활동과 모습, 문장이 합쳐진다',()=>{
 const own=[{k:'act',name:'감자 심기',field:'cea_auto_club'},{k:'s',g:'a:감자 심기',v:'심기',t:'감자를 가지런히 심음.'},{k:'view',g:'t:배려',v:'자리를 바꿔 줌'},{k:'s',g:'t:배려',v:'양보함',t:'새로 만든 문장을 하나 더함.'}];
 const a=P.groups('a',own),t=P.groups('t',own).find(g=>g.name==='배려');
 assert.equal(a.length,21);assert.deepEqual(a.at(-1).views[0].s,['감자를 가지런히 심음.']);assert.equal(t.views.length,6);assert.equal(t.views[1].s.length,6);
 assert.equal(P.TRAITS.find(g=>g.name==='배려').views.length,5,'원래 묶음은 그대로');
});
const find=(tables,text='')=>Object.fromEntries(P.findActivities({tables,text,year:2026}).map(x=>[x.name,[x.date,x.field===P.CAREER?'진로':'자율']]));
test('모양이 다른 진도표에서 활동 이름과 날짜를 찾는다',()=>{
 // 1) 주마다 한 줄, 과목 칸과 창체 칸이 함께 있는 표
 const a=find([{rows:[['월','주','기간','국어','수학','창의적 체험활동'],['3','1','3.2.~3.6.','1. 꿈을 나누어요','1. 큰 수','학급 회의(1)\n학교폭력 예방 교육'],['5','11','5.11.~5.15.','3. 환경 글 읽기','3. 각도','화재 대피 훈련\n감자 심기'],['1','40','1.4.~1.8.','','','직업 체험(2차시)']]}]);
 assert.deepEqual(a['학교폭력 예방'],['2026-03-02','자율']);assert.deepEqual(a['화재 예방'],['2026-05-11','자율']);assert.deepEqual(a['감자 심기'],['2026-05-11','자율']);assert.deepEqual(a['직업 체험'],['2027-01-04','진로']);
 assert.equal(a['환경 보호'],undefined,'과목 칸은 보지 않는다');assert.equal(a['진로 탐색'],undefined);
 // 2) 영역이 줄 앞에 있는 표
 const b=find([{rows:[['영역','활동 주제','날짜','시수'],['자율활동','지진 대피 훈련','9월 10일','2'],['진로활동','나의 강점 찾기','10월 7일','1'],['동아리활동','종이접기부 활동','4월 3일','2'],['합계','','','5']]}]);
 assert.deepEqual(b['지진 대피'],['2026-09-10','자율']);assert.deepEqual(b['나의 강점 찾기'],['2026-10-07','진로']);assert.equal(b['동아리 활동'][0],'2026-04-03');assert.equal(b['2'],undefined);
 // 3) 날짜가 맨 위 줄에 있는 표
 const c=find([{rows:[['구분','4/2','4/9'],['안전 교육','교통안전','물놀이 안전'],['행사','','현장체험학습']]}]);
 assert.deepEqual([c['교통안전'][0],c['물놀이 안전'][0],c['현장체험학습'][0]],['2026-04-02','2026-04-09','2026-04-09']);
 // 4) 붙여 넣은 글
 const d=find([],'3월 20일 자율: 학교폭력 예방 교육\n국어 4. 이야기 속으로\n10월 16일 현장체험학습(과학관)\n12월 진로: 꿈 발표회');
 assert.deepEqual([d['학교폭력 예방'][0],d['현장체험학습'][0],d['진로 탐색'][0]],['2026-03-20','2026-10-16','2026-12']);
});
test('AI가 찾은 활동은 아는 이름으로 바꾸고 이상한 날짜는 비운다',()=>{
 assert.deepEqual(P.fromAi([{name:'소방 합동 훈련',date:'2026-05-14',field:'자율'},{name:'알뜰 시장',date:'2019-01-01',field:'자율'},{name:''}],2026),[{name:'화재 예방',date:'2026-05-14',field:P.AUTO,known:true,hours:'',cat:'auto'},{name:'알뜰 시장',date:'',field:P.AUTO,known:false,hours:'',cat:'auto'}]);
});
test('누른 특성과 활동이 초안의 근거가 된다',()=>{
 const t=P.TRAITS[6].views[1].s[0],rec={fields:{comprehensive:t},picks:[{g:'t:배려',v:'양보함',f:'comprehensive',t},{g:'t:성실',v:'꼼꼼함',f:'comprehensive',t:''},{g:'t:나눔',v:'물건을 나누어 씀',f:'comprehensive',t:'지운 문장임. 이제 칸에 없음.'}]};
 const e=P.evidence(rec);assert.deepEqual(e.map(x=>x.title),['배려 · 양보함','성실 · 꼼꼼함']);assert.ok(e[0].text.includes(t));
});
test('프롬프트에 이미 쓴 문장과 활동 이름이 들어간다',()=>{
 const g=P.ACTS[0];assert.match(P.morePrompt({gradeText:'4학년',group:g,view:'대피하기',count:5,existing:g.views[0].s}),/화재 예방[\s\S]*대피하기[\s\S]*낮은 자세로/);assert.match(P.actPrompt({gradeText:'4학년',name:'감자 심기',field:P.AUTO}),/감자 심기/);assert.match(P.planPrompt({year:2026,text:'5월 14일 소방 훈련'}),/소방 훈련/);
});

test('진도표에 시간이 적혀 있을 때만 시간을 가져오고, 갈래마다 더한다',()=>{
 const l=P.findActivities({text:'5월 14일\t자율: 화재 대피 훈련 2시간\n9월 10일\t자율: 지진 대피 훈련\n10월 2일\t진로: 직업 체험 3시간',tables:[],year:2026,acts:P.groups('a',[])});
 const by=Object.fromEntries(l.map(x=>[x.name,[x.hours,x.cat]]));
 assert.deepEqual(by['화재 예방'],[2,'auto']);assert.deepEqual(by['지진 대피'],['','auto']);
 assert.deepEqual(P.totals(l),{auto:2,club:0,career:3});
 assert.deepEqual([P.hoursOf(''),P.hoursOf('0'),P.hoursOf('1.5'),P.hoursOf('999')],['','',1.5,'']);
});
test('동아리 이름이 앞에 붙어도 같은 문장으로 본다',()=>{assert.equal(P.bare('(보드게임반) 규칙을 지킴.'),'규칙을 지킴.');});
test('한 줄 기록에서 넣은 문장은 근거로 두 번 세지 않는다',()=>{const t='넘어진 친구를 일으켜 줌.';assert.deepEqual(P.evidence({fields:{comprehensive:t},picks:[{g:'n:note_1',v:'',f:'comprehensive',t}]}),[]);});
