const test=require('node:test'),assert=require('node:assert/strict'),F=require('../shared/doc-flow.js'),P=require('../shared/doc-prompts.js');
const LETTER=`제주시교육지원청
수신  수신자 참조
(경유)
제목  2026학년도 학교스포츠클럽 운영 결과 제출 안내
1. 관련: 체육건강과-1234(2026. 3. 5.)
2. 학교스포츠클럽 운영 결과를 아래와 같이 제출하여 주시기 바랍니다.
  가. 제출기한: 2026. 4. 10.(금) 16:00까지
  나. 제출방법: K-에듀파인 공문으로 붙임 서식을 작성하여 제출
  다. 대상: 관내 초등학교
  라. 담당자 연수
    1) 일시: 2026. 4. 3.(목) 15:00~17:00
    2) 장소: 제주학생문화원 소극장
  마. 참가 신청: 3. 20.(금)까지 누리집에서 신청
붙임  1. 운영 결과 서식 1부.
      2. 연수 안내 1부.  끝.
제주시교육지원청교육장
시행 초등교육과-5678 (2026. 3. 9.)  접수`;
test('공문에서 기한, 제출할 것, 일정을 원문과 함께 찾는다',()=>{
 const r=F.readLetter(LETTER,'2026-03-10');
 assert.equal(r.title,'2026학년도 학교스포츠클럽 운영 결과 제출 안내');assert.equal(r.docNo,'초등교육과-5678');assert.equal(r.docDate,'2026-03-09');assert.equal(r.from,'제주시교육지원청');
 assert.equal(r.rel,'제주시교육지원청 초등교육과-5678(2026. 3. 9.)');assert.deepEqual(r.related,['체육건강과-1234(2026. 3. 5.)']);
 assert.deepEqual(r.dues.map(d=>[d.date,d.time,d.what]),[['2026-03-20','','참가 신청: 누리집에서 신청'],['2026-04-10','16:00','제출 마감']]);
 assert.match(r.dues[1].line,/제출기한: 2026\. 4\. 10\.\(금\) 16:00까지/);
 assert.equal(r.events[0].what,'담당자 연수'); assert.equal(r.events.length,1);assert.equal(r.events[0].date,'2026-04-03');assert.equal(r.events[0].time,'15:00');
 assert.equal(r.who,'관내 초등학교');assert.equal(r.place,'제주학생문화원 소극장');assert.match(r.asks[0],/K-에듀파인/);
 assert.deepEqual(r.attach,['운영 결과 서식 1부.','연수 안내 1부.']);
 assert.deepEqual(r.wrong.map(w=>[w.iso,w.said,w.real]),[['2026-04-03','목','금']]);assert.equal(r.short,'학교스포츠클럽 운영 결과');
});
test('날짜: 연도가 없는 것, 물결표, 날짜가 아닌 숫자',()=>{
 const d=(s,n)=>F.dates(s,n).map(x=>x.iso);
 assert.deepEqual(d('접수 기간: 2026. 2. 2.(월)∼ 2. 6.(금) 16:30까지'),['2026-02-02','2026-02-06']);
 assert.deepEqual(d('실적 제출(NEIS) 2025.11.20.까지'),['2025-11-20']);assert.deepEqual(d("‘25. 3. 14. 시행"),['2025-03-14']);
 assert.deepEqual(d('1월 8일까지 회신','2026-12-20'),['2027-01-08']);assert.deepEqual(d('12월 4일','2026-12-20'),['2026-12-04']);
 assert.deepEqual(d('단가 1.5배, 2-1 단원, 3/4 이상, 제2.3항'),[]);assert.deepEqual(d('2026. 2. 30.'),[]);
 assert.equal(F.readLetter('운영 계획\n제출 기한\n2026. 5. 8.(금) 까지','2026-05-01').dues[0].date,'2026-05-08');
 assert.equal(F.readLetter('원서 접수\n◦ 접수 기간 : 2026년 2월 2일(월) ~ 2월 6일(금) 16:30까지','2026-01-20').dues[0].date,'2026-02-06');
});
const PLAN=`2026학년도 현장체험학습 운영 계획
1. 추진 근거: 초등교육과-5678(2026. 3. 9.)
2. 목적
  지역의 자연을 몸으로 겪으며 배운다.
3. 운영 개요
  가. 일시: 2026. 5. 15.(금) 09:00~15:00
  나. 장소: 한라수목원
  다. 대상: 5학년 1반 학생 24명, 인솔교사 2명
  라. 준비물: 도시락, 물, 모자
  마. 비용: [확인 필요: 참가비]
4. 소요 예산: 금1,200,000원
끝.`;
test('계획서에서 사업 정보를 가져오고, 적어 둔 것은 덮지 않는다',()=>{
 const i=F.infoFrom(PLAN);
 assert.deepEqual([i.when,i.place,i.n,i.need,i.goal,i.fee],['2026. 5. 15.(금) 09:00~15:00','한라수목원','24','도시락, 물, 모자','지역의 자연을 몸으로 겪으며 배운다.',undefined]);
 const r=F.fillEmpty({place:'절물휴양림'},i);assert.equal(r.info.place,'절물휴양림');assert.ok(r.added.includes('준비물')&&!r.added.includes('장소'));
 const l=F.fill('letter',{job:{title:'현장체험학습'},info:i,year:2026});assert.match(l['lt-content'],/일시: 2026\. 5\. 15\.\(금\).*\n장소: 한라수목원/);assert.match(l['lt-content'],/준비물: 도시락/);
 assert.equal(F.fill('plan',{job:{title:'현장체험학습'},info:i,year:2026})['pl-kind'],'trip');
});
const MONEY=[{name:'체험학습비',subj:'',amount:1200000,req:1150000,paid:1100000,rows:[{title:'버스 빌리기',date:'2026-05-15',paid:900000,req:950000},{title:'입장료',date:'2026-05-15',paid:200000,req:200000}]}];
test('결과보고서와 정산서의 돈은 장부와 같고, 모르는 것은 확인 필요로 남긴다',()=>{
 const job={title:'현장체험학습',result:'',tasks:[{t:'장소 답사',done:'2026-05-02'},{t:'안전교육',done:''}]},r=F.report({job,info:F.infoFrom(PLAN),year:2026,money:MONEY,docs:['운영 계획']});
 assert.match(r,/집행액: 금1,100,000원\(금백십만원\)/);assert.match(r,/집행 잔액: 금100,000원/);assert.match(r,/1\) 버스 빌리기: 900,000원 \(2026\. 5\. 15\.\(금\)\)/);
 assert.match(r,/장소 답사 \(2026\. 5\. 2\.\(토\)\)/);assert.doesNotMatch(r,/안전교육/);assert.match(r,/확인 필요: 잘된 점/);assert.match(r,/붙임  운영 계획 1부\.  끝\.$/);
 const s=F.settleText({job,year:2026,money:MONEY});assert.match(s,/집행액: 금1,100,000원/);
 assert.deepEqual(F.compare({docs:[{name:'결과보고서',type:'결과보고',text:r},{name:'정산서',type:'예산·품의',text:s},{name:'계획서',type:'계획서',text:PLAN}],info:F.infoFrom(PLAN),money:MONEY}),[]);
 assert.match(F.report({job,year:2026}),/비예산/);
});
test('문서끼리 날짜·장소·인원·금액이 다르면 알린다',()=>{
 const other=PLAN.replace('5. 15.(금)','5. 22.(금)').replace('한라수목원','비자림').replace('24명','23명');
 const r=F.compare({docs:[{name:'계획서',type:'계획서',text:PLAN},{name:'안내장',type:'가정통신문',text:other}],near:'2026-05-01'});
 assert.deepEqual(r.map(x=>x.what),['날짜','장소','인원']);assert.deepEqual(r[2].b,['안내장','23명']);
 assert.equal(F.compare({docs:[{name:'보고서',type:'결과보고',text:'집행액: 금1,000,000원'}],money:MONEY})[0].what,'쓴 돈');
 assert.deepEqual(F.compare({docs:[{name:'품의',type:'예산·품의',text:'다. 소요예산: 금950,000원'}],money:MONEY}),[]);
 assert.equal(F.compare({docs:[{name:'품의',type:'예산·품의',text:'다. 소요예산: 금960,000원'}],money:MONEY})[0].what,'품의 금액');
});
test('지난 문서는 틀로만: 번호를 가리고, 옮겨 온 날짜와 금액을 찾는다',()=>{
 assert.equal(F.styleText('문의 064-123-4567, a@b.kr'),'문의 [전화번호], [메일]');
 assert.deepEqual(F.leftovers('일시: 2025. 5. 16.(금), 1,300,000원','2025. 5. 16. 에 1,300,000원',{when:'2026. 5. 15.'}),['2025. 5. 16.(금)','1,300,000원']);
 assert.deepEqual(F.leftovers('2026. 5. 15.','2026. 5. 15.',{when:'2026. 5. 15.'}),[]);
});
test('새 문서 종류의 지시문과 따라 쓰기',()=>{
 const ctx={school:'가초',className:'5학년 1반',teacher:'교사',date:'2026. 5. 1.(금)',today:'2026-05-01'};
 for(const k of ['trip','report','settle','minutes']){const p=P[k]({title:'제목',content:'일시: 2026. 5. 15.'},ctx);assert.match(p,/2026\. 5\. 15\.\(금\)/,k);assert.match(p,/확인 필요/);}
 assert.doesNotMatch(P.plan({title:'가',content:'나'},ctx),/따라 쓸 문서/);assert.match(P.plan({title:'가',content:'나'},{...ctx,style:'1. 근거'}),/\[따라 쓸 문서[\s\S]*1\. 근거/);
});
test('날만 적힌 끝 날짜와 "이후"',()=>{
 assert.deepEqual(F.dates('3월 17일부터 21일까지 평가','2025-03-01').map(x=>x.iso),['2025-03-17','2025-03-21']);
 assert.deepEqual(F.dates('2025년 9월 20~21일').map(x=>x.iso),['2025-09-20','2025-09-21']);
 assert.equal(F.readLetter('안내 문서 제목\n2024년 1월 1일 이후 등록되지 않은 학생','2025-01-01').dues.length,0);
});
