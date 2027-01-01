// 교육과정 화면 시험: 시작 → 한 해 일정 → 시수 → 기초시간표 → 1년 시간표 → 맞추기 → 하루 고치기 → 행사 → 파일 읽기 → 흐름도와 같은 일정. 저장은 미리보기 안에서만 된다.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const PORT=process.env.PORT||8765,OUT='output/curriculum';fs.mkdirSync(OUT,{recursive:true});
const T=['수수수수음','창영사체영','영체사과실','과사국과실','국미음영도','국미-국국'];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),page=await b.newPage({viewport:{width:1280,height:950},reducedMotion:'reduce'}),errs=[],out=[];
 try{
 await page.clock.setFixedTime(new Date('2026-09-01T10:00:00'));page.setDefaultTimeout(8000);page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',r=>/^(http:\/\/127|data|blob|about)/.test(r.request().url())?r.continue():(out.push(r.request().url()),r.abort()));
 await page.goto(`http://127.0.0.1:${PORT}/_teacher_ui_preview.html`);const f=await (await page.waitForSelector('iframe')).contentFrame();await f.waitForFunction(()=>window.TeskCurriculum&&window.TeskFlow&&window.TeskUI&&typeof goPage==='function'&&document.querySelectorAll('.attention-row').length>0,null,{timeout:30000});
 const ev=(fn,a)=>f.evaluate(fn,a),H='#curriculum-host ',q=(s,o)=>f.locator(H+s,o),txt=s=>q(s).innerText(),ok=n=>console.log('PASS',n),shot=n=>page.screenshot({path:`${OUT}/${n}.png`}),data=()=>ev(()=>{const d=TeskCurriculum.data();return {n:CurriculumCore.countDays(d.days),now:d.now,total:d.total,need:d.need,t:d.t,cmp:d.cmp,fit:Object.keys(d.fit).length,lens:d.lens.length,evs:d.evs};}),wide=async n=>assert.ok(await ev(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('#curriculum-host').scrollWidth<=document.querySelector('#curriculum-host').clientWidth+1),n+' 넘침 '+await ev(()=>{const r=document.querySelector('#curriculum-host').getBoundingClientRect().right;return [...document.querySelectorAll('#curriculum-host *')].filter(e=>e.getBoundingClientRect().right>r+1&&!e.closest('.cu-scroll')).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+(e.dataset.cuMark||e.name||'')+Math.round(e.getBoundingClientRect().right-r)).join(', ');}));
 const date=async(s,v)=>{await q(s).fill(v);await q(s).dispatchEvent('change');};
 await ev(()=>showToast=m=>{window.__toast=m;});const toast=()=>ev(()=>window.__toast);
 // 1) 시작
 await f.locator('.nav-item[data-page="curriculum"]').click();assert.match(await txt('.ev-empty'),/2026학년도 교육과정을 시작할까요/);await shot('0-start');await q('[data-cu-start="5"]').click();
 let d=await data();assert.equal(d.total,1088);assert.deepEqual(d.need,['여름방학식','2학기 개학','겨울방학식(또는 종업식)'].length&&d.need);ok('학년을 고르면 기준 시수가 채워진다');
 // 2) 한 해 일정
 for(const [k,v] of [['open1','2026-03-03'],['vac1','2026-07-20'],['open2','2026-08-19'],['vac2','2027-01-06'],['end','2027-01-06']])await date(`[data-cu-mark="${k}"]`,v);
 await q('[data-cu-form=rest] input').fill('2026-05-04');await q('[data-cu-form=rest] button').click();
 d=await data();assert.deepEqual(d.n,[{w:[18,19,19,20,18],n:94},{w:[19,20,21,19,16],n:95}]);assert.match(await txt('.cu-sum'),/189일/);
 const len=async(a,z,v)=>{await q('[data-cu-form=len] [name=date]').fill(a);await q('[data-cu-form=len] [name=to]').fill(z);await q('[data-cu-form=len] select').selectOption(v);await q('[data-cu-form=len] button').click();};
 await len('2026-07-10','2026-07-16','by-1');await len('2026-07-20','','n4');await len('2026-12-28','2027-01-06','by-1');assert.equal((await data()).lens,3);await shot('1-days');await wide('일정');
 // 목표 수업일수는 처음에 190일이고 고칠 수 있다. 하루 늘리면 방학식이 옮겨진다
 assert.equal(await q('[data-cu-goal]').inputValue(),'190');assert.match(await txt('.cu-sum'),/목표 190일보다 1일 모자라요/);await q('[data-cu-dayn="2|1"]').click();assert.match(await txt('.cu-sum'),/190일[\s\S]*목표 190일과 같아요/);assert.equal(await q('[data-cu-mark="vac2"]').inputValue(),'2027-01-07');await shot('1-goal');
 await q('[data-cu-goal]').fill('192');await q('[data-cu-goal]').press('Tab');assert.match(await txt('.cu-sum'),/목표 192일보다 2일 모자라요/);await q('[data-cu-goal]').fill('190');await q('[data-cu-goal]').press('Tab');await q('[data-cu-dayn="2|-1"]').click();assert.equal((await data()).n[1].n,95);ok('수업일수 94·95일, 단축수업');
 // 3) 시수
 await q('[data-cu-tab="plan"]').click();
 const P={국어:[94,94],사회:[45,45],도덕:[16,16],수학:[66,66],과학:[46,46],실과:[31,31],체육:[48,48],음악:[32,32],미술:[32,32],영어:[66,66],창체:[51,51],학교자율시간:[17,17],'자율·자치':[39,28],동아리:[10,20],진로:[2,3]};
 for(const [s,v] of Object.entries(P))for(const i of [0,1]){const c=q(`[data-cu-plan="${s}|${i}"]`);await c.fill(String(v[i]));await c.press('Tab');await page.waitForTimeout(15);}
 d=await data();assert.equal(d.total,1088);assert.match(await txt('.cu-notes'),/체육 96시간은[\s\S]*학교자율시간/);assert.doesNotMatch(await txt('.cu-notes'),/확인\s/);
 await q('[data-cu-total="1"]').fill('556');await q('[data-cu-total="1"]').press('Tab');assert.equal((await data()).total,1100);await shot('2-total');await q('[data-cu-planundo]').click();assert.equal((await data()).total,1088);assert.equal(await q('[data-cu-plan="국어|0"]').inputValue(),'94');ok('시수를 탭 키로 이어 적는다');
 // 4) 기초시간표
 await q('[data-cu-tab="base"]').click();const N={국:'국어',사:'사회',도:'도덕',수:'수학',과:'과학',실:'실과',체:'체육',음:'음악',미:'미술',영:'영어',창:'창체'};
 for(const k of Object.keys(N)){await q(`[data-cu-brush="${N[k]}"]`).click();for(let p=0;p<6;p++)for(let w=0;w<5;w++)if(T[p][w]===k)await q(`[data-cu-cell="0|${w}|${p}"]`).click();}
 await q('[data-cu-same]').click();assert.match(await q('.cu-card').nth(1).innerText(),/한 주 29시간/);await shot('3-base');await wide('기초시간표');
 d=await data();assert.equal(d.now,538+542);assert.equal(d.t[0].국어>0,true);ok('기초시간표 29시간 → 1학기 538시간');
 await q('[data-cu-tab="plan"]').click();await shot('2-plan');await wide('시수');
 // 5) 1년 시간표와 맞추기
 await q('[data-cu-tab="year"]').click();await date('[data-cu-from]','2026-03-03');await shot('4-year-before');await q('[data-cu-fit]').click();assert.match(await toast(),/8시간은 칸이 모자라 남았어요/);
 d=await data();assert.equal(d.now,1080);d.cmp.filter(x=>!x.area).forEach(x=>x.diff.forEach(n=>assert.ok(n<=0,x.s+n)));assert.equal(d.cmp.filter(x=>!x.area).reduce((s,x)=>s+x.diff[0],0),-6);await shot('4-year');await wide('1년 시간표');
 const fit=d.fit;await q('[data-cu-undo]').click();assert.equal((await data()).fit,0);await q('[data-cu-fit]').click();assert.equal((await data()).fit,fit);ok('맞추기와 되돌리기');
 // 6) 하루 고치기
 await q('[data-cu-month="2026-09"]').click();await q('[data-cu-day="2026-09-02"]').click();assert.equal(await q('.cu-day li').count(),5);await q('[data-cu-set="1"]').selectOption('체육');assert.equal(await q('[data-cu-set="1"]').inputValue(),'체육');await shot('5-day');
 await q('[data-cu-set="1"]').selectOption('=');await q('[data-cu-len]').selectOption('3');assert.equal(await q('.cu-day li').count(),3);assert.equal((await data()).now,1078);await q('[data-cu-len]').selectOption('5');assert.equal((await data()).now,1080);assert.equal((await data()).lens,3);
 // 7) 행사: 날짜에서 바로
 await q('[data-cu-evday]').click();await q('.cu-ev [name=name]').fill('생태 체험');for(const p of [1,2,3,4,5])await q(`[data-cu-evp="${p}"]`).click();assert.equal(await q('.cu-ev [name=name]').inputValue(),'생태 체험');await shot('6-event');await q('.cu-ev button.btn-primary').click();
 d=await data();assert.equal(d.evs.length,1);assert.equal(d.evs[0].date,'2026-09-02');assert.ok(await ev(()=>TeskCurriculum.data().sched.find(x=>x.d==='2026-09-02').cells.every(c=>c.s==='자율·자치'&&c.name==='생태 체험')));assert.equal(d.now,1080);assert.match(await txt('.cu-list >> nth=2'),/생태 체험[\s\S]*1~5교시, 자율·자치/);ok('하루 고치기와 행사');
 // 8) 다시 맞춰도 행사는 그대로, 닫기와 Esc
 await q('[data-cu-tab="year"]').click();await q('[data-cu-fit]').click();assert.ok(await ev(()=>TeskCurriculum.data().sched.find(x=>x.d==='2026-09-02').cells.every(c=>c.ev)));
 await q('[data-cu-day="2026-09-03"]').click();await page.keyboard.press('Escape');assert.equal(await q('.cu-sheet').count(),0);
 // 재량휴업일로 바꾸면 시수가 준다
 await q('[data-cu-day="2026-09-04"]').click();await q('[data-cu-rest]').click();assert.equal((await data()).n[1].n,94);assert.equal((await data()).now,1074);await q('[data-cu-tab="days"]').click();await q('.cu-list li',{hasText:'9월 4일'}).locator('button').click();assert.equal((await data()).now,1080);ok('재량휴업일을 넣으면 시수가 바로 바뀐다');
 // 9) 흐름도와 같은 일정을 쓴다
 assert.deepEqual(await ev(()=>{const r=TeskWork.api.rows('flow-2026');return [r.find(x=>x.id==='m2026').open1,r.filter(x=>x.k==='r').length];}),['2026-03-03',1]);
 // 10) 파일: 학사일정표와 시간표
 const put=(s,name,text)=>q(s).setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(text)});
 await put('[data-cu-cal]','2026학년도 학사일정.txt','2026학년도 학사일정\n2026. 3. 3.(화) 개학식\n2026. 6. 8.(월) 생존수영\n2026. 7. 21.(화) 여름방학식\n2026. 8. 19.(수) 개학식\n2026. 10. 16.(금) 현장체험학습\n2027. 1. 6.(수) 종업식\n');
 await f.waitForFunction(()=>/학교 일정/.test(window.__toast||''));assert.equal(await ev(()=>TeskFlow.school.get(2026).marks.vac1),'2026-07-20','손으로 적은 날짜는 파일이 바꾸지 않는다');
 await q('[data-cu-more]').click();assert.match(await txt('#cu-body'),/생존수영/);await q('li',{hasText:'생존수영'}).locator('button').click();await q('[data-cu-evp="1"]').click();await q('[data-cu-evp="2"]').click();await q('.cu-ev select').selectOption('체육');await q('.cu-ev button.btn-primary').click();
 assert.equal(await ev(()=>TeskCurriculum.data().sched.find(x=>x.d==='2026-06-08').cells[1].s),'체육');ok('학사일정표의 행사를 수업에 넣기');
 // 학급교육과정처럼 긴 문서는 그 속의 학사일정표만 읽고, 학년도가 다르면 넣지 않는다
 const before=(await ev(()=>TeskFlow.school.get(2026).items.length));await ev(()=>{window.__read=WorkFiles.read;WorkFiles.read=async()=>({text:'2026. 4. 2.(목) 아무 글\n'.repeat(2000),tables:[{title:'2026학년도 학사일정',rows:[['날짜','행사'],['5. 5.(화)','어린이날'],['10. 3.(토)','개천절'],['10. 9.(금)','한글날'],['11. 5.(목)','학습발표회'],['12. 25.(금)','성탄절'],['3. 3.(화)','개학식'],['7. 20.(월)','여름방학식']]}]});window.__toast='';});
 await put('[data-cu-cal]','학급교육과정.txt','x');await f.waitForFunction(()=>/학교 일정|찾지 못/.test(window.__toast||''));assert.match(await toast(),/학교 일정/);assert.ok((await ev(()=>TeskFlow.school.get(2026).items)).some(i=>i.what==='학습발표회'));assert.ok((await ev(()=>TeskFlow.school.get(2026).items.length))<=before+2);
 await q('[data-cu-year]').selectOption('2027');await q('[data-cu-start="5"]').click();await ev(()=>{window.__toast='';});await put('[data-cu-cal]','학급교육과정.txt','x');await f.waitForFunction(()=>window.__toast&&!/읽는 중/.test(window.__toast));assert.match(await toast(),/2026학년도 학사일정이 들어 있어요/);
 await ev(()=>{WorkFiles.read=window.__read;TeskWork.api.put('cur-2027','cur',Object.fromEntries(['opt','plan','b1','b2'].map(k=>[k,{del:true}])),2027);});await q('[data-cu-year]').selectOption('2026');ok('긴 문서 속 학사일정표만 읽기');
 // 11) 새로 열어도 남아 있다, 다른 학년도에 가져오기
 await ev(()=>goPage('home'));await f.locator('.nav-item[data-page="curriculum"]').click();assert.equal((await data()).total,1088);await q('[data-cu-year]').selectOption('2027');await q('[data-cu-copy="2026"]').click();d=await data();assert.equal(d.total,1088);assert.equal(d.evs.length,0);assert.ok(d.need.length);await shot('7-next');await q('[data-cu-year]').selectOption('2026');ok('다음 학년도에 가져오기');
 // 숫자를 적고 바로 탭을 눌러도 한 번에 넘어가고 적은 것이 남는다
 await q('[data-cu-tab="plan"]').click();await q('[data-cu-plan="국어|0"]').fill('95');await q('[data-cu-tab="ch"]').click();assert.equal(await q('[data-cu-tab="ch"]').getAttribute('aria-selected'),'true');assert.equal((await data()).total,1089);await q('[data-cu-tab="plan"]').click();await q('[data-cu-plan="국어|0"]').fill('94');await q('[data-cu-plan="사회|0"]').click();await page.waitForTimeout(60);assert.equal(await ev(()=>document.activeElement.dataset.cuPlan),'사회|0');assert.equal((await data()).total,1088);ok('적고 바로 눌러도 한 번에');
 // 창체 활동: 교육과정에 올리면 학생 기록에 나오고, AI 문장을 만들어 학생에게 넣는다
 await q('[data-cu-tab="ch"]').click();assert.match(await txt('#cu-body'),/자율·자치 계획 67시간 · 올린 활동 5시간[\s\S]*생태 체험/);
 await q('[data-cu-chnew="진로"]').click();await q('.cu-ev [name=name]').fill('직업인과 만남');await q('.cu-ev [name=date]').fill('2026-10-20');await q('[data-cu-evp="3"]').click();await q('.cu-ev button.btn-primary').click();
 await q('[data-cu-club]').fill('보드게임반');await q('[data-cu-club]').press('Tab');await page.waitForTimeout(60);assert.match(await txt('#cu-body'),/보드게임반[\s\S]*직업인과 만남/);
 const kid=await ev(()=>students[0].name);await ev(()=>{window.__ask=[];window._o=callTeachAIJson;let k=0;callTeachAIJson=async q=>{window.__ask.push(q);await new Promise(r=>setTimeout(r,120));const a=['갯벌 생물을','친구의 말을','맡은 도구를','조개 이름을','관찰한 모습을','모둠의 생각을','새로 안 것을','지켜야 할 약속을'],b=['그림으로 자세히 그리며 놀라운 점을 적음.','끝까지 듣고 좋은 생각을 덧붙여 발표문을 다듬음.','제자리에 돌려놓고 흘린 모래까지 쓸어 냄.','도감에서 찾아 모르는 친구에게 차근차근 알려 줌.'];k++;return ['가까이 보기','함께 정하기'].map((v,i)=>({view:v+k,sentences:b.slice(i*2,i*2+2).flatMap((t,j)=>[0,1].map(n=>a[(k*3+i*4+j*2+n)%8]+' '+t))}));};});
 await q('[data-cu-memo="생태 체험"]').fill('모둠별로 갯벌 생물을 찾고 '+kid+' 모둠이 발표함');await q('[data-cu-ai="생태 체험"]').click();await q('.cu-sent[open]').waitFor();
 const ask=await ev(()=>window.__ask);assert.equal(ask.length,1);assert.match(ask[0],/「생태 체험」[\s\S]*자율·자치활동: [\s\S]*\[한 일\] 모둠별로 갯벌 생물을/);assert.ok(!ask[0].includes(kid),'아이 이름은 가려서 보낸다');const n1=await ev(()=>TeskPhrases.forCurriculum.list(2026).find(a=>a.name==='생태 체험').n);assert.ok(n1>=3,'문장 '+n1);await q('.cu-sent[open]').scrollIntoViewIfNeeded();await shot('8-ch');await wide('창체');
 await q('[data-cu-ai="생태 체험"]').click();await f.waitForFunction(()=>window.__ask.length===2&&!TeskCurriculum.ui.ai);assert.match((await ev(()=>window.__ask))[1],/이미 있는 본 모습과 다른 모습을 고른다: 가까이 보기1/);
 for(const [i,n] of ['보드게임반','직업인과 만남'].entries()){await q(`[data-cu-ai="${n}"]`).click();await f.waitForFunction(k=>!TeskCurriculum.ui.ai&&window.__ask.length===k,i+3);}assert.match((await ev(()=>window.__ask)).slice(2).join(),/동아리활동: [\s\S]*진로활동: /);ok('활동마다 AI 문장 만들기');
 // 학생에게 넣기: 고르기 전에는 아무에게도 넣지 않는다
 await q('[data-cu-many="생태 체험"]').click();const M=f.locator('.ph-sheet');assert.match(await M.locator('[data-do]').innerText(),/0명에게/);const one=M.locator('[data-one]').first();await one.selectOption({index:1});await shot('9-many');await M.locator('[data-do]').click();await f.waitForFunction(()=>!document.querySelector('.ph-sheet'));
 const put1=await ev(()=>{const r=records[Number(students[0].num)];return {t:r.fields.cea_auto_club,p:r.picks};});assert.ok(put1.p.some(p=>p.g==='a:생태 체험'&&p.d==='2026-09-02'));assert.ok(put1.t.includes(put1.p.find(p=>p.g==='a:생태 체험').t));
 // 학생 기록에서도 같은 활동이 나온다
 await ev(()=>openStudentRecord(Number(students[1].num)));await f.locator('[data-ph="cea_auto_club"]').scrollIntoViewIfNeeded();const pa=await f.locator('[data-ph="cea_auto_club"]').innerText();assert.match(pa,/생태 체험/);assert.match(pa,/보드게임반/);assert.match(await f.locator('[data-ph="cea_career"]').innerText(),/직업인과 만남/);
 assert.equal(await f.locator('[data-ph="cea_auto_club"] [data-ph-g="a:생태 체험"]').getAttribute('aria-pressed'),'true','방금 넣던 활동이 펼쳐져 있다');await f.locator('[data-ph="cea_auto_club"] [data-ph-v]').first().click();assert.ok(await f.locator('[data-ph="cea_auto_club"] [data-ph-s]').count()>0);await shot('10-record');
 await f.locator('[data-ph="cea_auto_club"] [data-ph-set]').click();assert.match(await f.locator('.at-cols').innerText(),/생태 체험[\s\S]*교육과정 · 9\/2 · 5시간/);await shot('11-table');
 // 표에서 빼면 숨고, 다시 켜면 나온다. 따로 적어 둔 날짜는 교육과정을 이기지 않는다
 await f.locator('.at-cols [data-off="생태 체험"]').click();assert.doesNotMatch(await f.locator('.at-cols').innerText(),/생태 체험/);await f.locator('[data-on="생태 체험"]').check();assert.match(await f.locator('.at-cols').innerText(),/생태 체험/);
 await f.locator('[data-at="own"]').click();await f.locator('.ph-new [name=n]').fill('알뜰 시장');await f.locator('.ph-new [name=d]').fill('2026-11-03');await f.locator('.ph-new button').click();await f.waitForFunction(()=>TeskPhrases.forCurriculum.list(2026).some(a=>a.name==='알뜰 시장'&&a.n>0));await page.keyboard.press('Escape');
 // 학생 기록에서 적은 활동도 교육과정에 나오고, 시간표에 넣을 수 있다
 await ev(()=>goPage('curriculum'));await q('[data-cu-chput="알뜰 시장"]').click();assert.equal(await q('.cu-ev [name=date]').inputValue(),'2026-11-03');await q('[data-cu-evp="5"]').click();await q('.cu-ev button.btn-primary').click();assert.equal(await q('[data-cu-chput]').count(),0);assert.deepEqual(await ev(()=>{const a=TeskCurriculum.acts(2026).find(a=>a.name==='알뜰 시장');return [a.cat,a.hours];}),['auto',1]);await ev(()=>{callTeachAIJson=window._o;});ok('교육과정과 학생 기록이 같은 활동을 본다');
 // 12) 작은 화면
 for(const [w,h] of [[820,1100],[390,800]]){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(600);for(const t of ['days','plan','base','year','ch']){await ev(t=>{TeskCurriculum.ui.tab=t;TeskCurriculum.open();},t);await wide(w+t);await shot(`${w}-${t}`);}await ev(()=>{TeskCurriculum.ui.tab='year';TeskCurriculum.open();});await ev(()=>document.querySelector('.cu-months').scrollIntoView());await shot(`${w}-weeks`);}
 const small=await ev(()=>{const o=new Set();for(const t of ['days','plan','base','year','ch']){TeskCurriculum.ui.tab=t;TeskCurriculum.open();document.querySelectorAll('#page-curriculum *').forEach(e=>{if([...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.offsetParent&&parseFloat(getComputedStyle(e).fontSize)<13)o.add(t+' '+e.tagName+'.'+e.className+' '+getComputedStyle(e).fontSize);});}return [...o];});assert.deepEqual(small,[]);ok('작은 화면과 글씨 크기');
 assert.deepEqual(errs,[]);console.log('ALL PASS');
 }catch(e){await page.screenshot({path:OUT+'/fail.png'}).catch(()=>{});console.error(e.stack.slice(0,1800),errs);process.exitCode=1;}finally{await b.close();}
})();
