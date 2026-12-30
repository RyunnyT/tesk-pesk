/* Evidence and review workflows for teacher-only student reports and records. */
(() => {
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let friendFocus='';
  const pendingRecords=new Set();
  const skip=message=>Object.assign(new Error(message),{skip:true});
  /* 한 학생의 초안을 AI로 받아 검토 대기 상태로 저장합니다. 근거가 없으면 skip 오류를 던집니다. */
  async function draftStudent(num,notesOnly,quiet){
    const student=students.find(s=>Number(s.num)===num);
    if(!student)throw skip('학생 정보를 찾을 수 없어요.');
    const rec=_ensureRecord(num),base={...rec.fields};
    if(notesOnly&&!rec.notes.length&&!rec.picks?.length)throw skip('기록을 먼저 적어 주세요.');
    const items=evidenceOf(num).filter(i=>!notesOnly||i.kind==='note'||i.kind==='pick'),ready=readyAreas(items),packed=RecordEvidence.pack(items,t=>_maskForAi(t,student));
    const evidence=packed.map(p=>({ref:p.ref,kindLabel:RecordEvidence.KIND[p.item.kind],date:p.item.date,text:p.text,areas:p.item.areas.filter(k=>ready.has(k)&&RecordEvidence.supports(p.item,k))})).filter(e=>e.areas.length);
    if(!evidence.length)throw skip('쓸 수 있는 기록이 없어요. 기록을 한 줄 적거나 근거 목록에서 넣을 자료를 체크해 주세요.');
    const json=await callTeachAIJson(RecordPrompts.fromEvidence(_recordPromptCtx({evidence,selfNum:num})),{maxTokens:14000,temperature:0.08,allowPartial:false,continueOnLength:false,privacy:aiMasker(num,{selfAlias:RecordCheck.MASK})},'영역 키마다 [{"text":"문장","refs":["E1"]}] 배열을 가진 JSON 객체. 근거가 없는 영역은 빈 배열.');
    const result=RecordEvidence.normalize(json,packed,RECORD_FIELDS);
    if(!Object.keys(result.values).length)throw skip('근거와 이어지는 문장이 없어 초안을 저장하지 않았어요. 기록을 더 적거나 다시 만들어 주세요.');
    stageRecordDraft(num,result.values,base,{quiet,ai:aiStamp('record-'+RecordPrompts.version),sentences:result.sentences,dropped:result.dropped});
  }
  /* ── 근거 고르기 ── 고른 값은 rec.evidencePicks 에 기본값과 다른 것만 남긴다 */
  function evidenceOf(num){
    const student=students.find(s=>Number(s.num)===Number(num));if(!student)return [];
    const rec=_ensureRecord(num),report=getStudentReport(student);
    return RecordEvidence.collect({writings:report.writeList,notes:rec.notes,exams:report.examList,phrases:window.RecordPhrases?RecordPhrases.evidence(rec):[]},{fields:RECORD_FIELDS,year:Number(rec.year)||RecordCheck.schoolYear(),picks:rec.evidencePicks}).filter(i=>RECORD_FIELDS.some(f=>RecordEvidence.supports(i,f.key)));   // 시험은 과목 문장의 근거라 여기서는 뺀다
  }
  /* 문장을 쓸 수 있는 영역: 행동특성은 교사 관찰이 하나라도 있어야 한다 */
  const readyAreas=items=>new Set(RecordEvidence.coverage(items,RECORD_FIELDS).filter(c=>c.count).map(c=>c.key));
  function hasEvidence(num,notesOnly){return readyAreas(evidenceOf(num).filter(i=>!notesOnly||i.kind==='note'||i.kind==='pick')).size>0;}
  function setPick(num,item,on){
    const rec=_ensureRecord(num),picks={...(rec.evidencePicks||{})};
    if(on===item.base)delete picks[item.uid];else picks[item.uid]=on;
    if(Object.keys(picks).length)rec.evidencePicks=picks;else delete rec.evidencePicks;
    save('tesk-records',records);
  }
  /* 학생 글: 「이 글 쓰기」를 누른 글만 AI가 읽는다 */
  const writingItems=num=>evidenceOf(num).filter(i=>i.kind==='writing');
  function useWriting(num,uid){
    const item=writingItems(num).find(i=>i.uid===uid);if(!item)return;
    setPick(num,item,!item.on);
    if(Number(selectedRecordStudent)===Number(num)){const w=document.getElementById('record-context-preview');if(w)renderEvidence(w);}
    showToast(item.on?'이 글은 이제 문장 만들기에 쓰지 않아요.':'이 글을 문장의 근거에 넣었어요.');
    return !item.on;
  }
  let evidenceOpen=false,evidenceKind='';
  const areaLabel=k=>RECORD_FIELDS.find(f=>f.key===k)?.short||'';
  const shortDate=d=>d?Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일':'날짜 없음';
  function renderEvidence(wrap){
    const num=Number(selectedRecordStudent),items=evidenceOf(num).filter(i=>i.kind!=='writing'||i.on),on=items.filter(i=>i.on),cover=RecordEvidence.coverage(items,RECORD_FIELDS),empty=cover.filter(c=>!c.count),held=items.filter(i=>i.sensitive&&!i.on).length;
    wrap.className='record-evidence';
    const counts=c=>['pick','writing','note','exam'].filter(k=>c[k]).map(k=>RecordEvidence.KIND[k]+' '+c[k]).join(' · ');
    wrap.innerHTML=`<div class="re-head"><strong>문장의 근거 ${on.length}개</strong><span>AI는 체크한 근거만 읽고, 문장마다 근거를 붙여요.</span></div>
      <div class="re-cover">${cover.filter(c=>c.count).map(c=>`<span class="re-chip"><b>${escape(c.label)}</b> ${counts(c)}</span>`).join('')||`<span>${items.length?'학생 글만으로는 행동특성을 쓰지 않아요. 관찰한 것을 한 줄 적으면 초안을 만들 수 있어요.':'아직 쓸 수 있는 근거가 없어요. 적은 기록과 고른 특성·활동이 여기에 모여요.'}</span>`}</div>
      ${empty.length&&items.length?`<p class="re-note">기록이 모자란 영역: ${empty.map(c=>escape(c.label)).join(', ')}</p>`:''}
      ${held?`<p class="re-note warn">갈등·가정·건강처럼 조심할 내용이 있는 자료 ${held}개는 빼 두었어요. 목록에서 확인할 수 있어요.</p>`:''}
      ${items.length?`<details ${evidenceOpen?'open':''}><summary>근거 확인하고 고르기 (${on.length}/${items.length})</summary>
        <div class="re-filter" role="group" aria-label="근거 종류">${['','pick','writing','note','exam'].filter(k=>!k||items.some(i=>i.kind===k)).map(k=>`<button type="button" data-kind="${k}" aria-pressed="${evidenceKind===k}">${k?RecordEvidence.KIND[k]:'전체'}</button>`).join('')}</div>
        <ul>${items.filter(i=>!evidenceKind||i.kind===evidenceKind).slice().reverse().map(i=>`<li class="${i.on?'':'off'}"><label><input type="checkbox" data-uid="${escape(i.uid)}" ${i.on?'checked':''}><span><b>${RecordEvidence.KIND[i.kind]}</b> ${shortDate(i.date)} · ${escape(i.title)} <small>${i.areas.map(areaLabel).map(escape).join(', ')}</small>${i.sensitive?`<em>${escape(i.sensitive)}</em>`:''}</span></label><details><summary>내용 보기</summary><p>${escape(i.text)}</p></details></li>`).join('')}</ul></details>`:''}`;
    const box=wrap.querySelector(':scope > details');
    box?.addEventListener('toggle',()=>{evidenceOpen=box.open;});
    wrap.querySelectorAll('[data-kind]').forEach(b=>b.addEventListener('click',()=>{evidenceKind=b.dataset.kind;evidenceOpen=true;renderEvidence(wrap);wrap.querySelector(`[data-kind="${evidenceKind}"]`)?.focus();}));
    wrap.querySelectorAll('[data-uid]').forEach(cb=>cb.addEventListener('change',()=>{
      const uid=cb.dataset.uid,top=wrap.querySelector('ul').scrollTop;setPick(num,items.find(i=>i.uid===uid),cb.checked);evidenceOpen=true;renderEvidence(wrap);
      wrap.querySelector('ul').scrollTop=top;[...wrap.querySelectorAll('[data-uid]')].find(x=>x.dataset.uid===uid)?.focus({preventScroll:true});
    }));
  }
  async function generateRecords(notesOnly=false){
    const num=Number(selectedRecordStudent),student=students.find(s=>Number(s.num)===num);
    if(!student)return showToast('학생을 먼저 등록하거나 선택하세요.');
    if(pendingRecords.has(num))return showToast('이 학생의 초안을 작성 중입니다.');
    const button=document.getElementById('record-draft-btn'),label=button?.textContent;
    pendingRecords.add(num);if(button){button.disabled=true;button.textContent='AI 초안 작성 중…';}
    try{await draftStudent(num,notesOnly,false);if(Number(selectedRecordStudent)===num)document.getElementById('record-draft-review')?.scrollIntoView({block:'start'});}
    catch(error){showToast(error.skip?error.message:'초안 생성 실패: '+error.message);}
    finally{pendingRecords.delete(num);if(button){button.disabled=false;button.textContent=label;}}
  }
  /* 여러 학생을 차례로 처리합니다. 검토하지 않은 초안이 있는 학생은 덮어쓰지 않도록 건너뜁니다. */
  async function generateRecordsBatch(nums,notesOnly,onProgress,shouldStop){
    const results=[];
    // 키 없이 붙여 넣는 방식이면 callTeachAI 가 이 표시를 보고 일괄 생성을 막는다(창이 학생 수만큼 뜨지 않게)
    window._aiBatchRunning=nums.length>1;
    try{
    for(let i=0;i<nums.length;i++){
      const num=Number(nums[i]),name=students.find(s=>Number(s.num)===num)?.name||num+'번';
      if(shouldStop?.()){results.push({num,name,status:'stopped'});continue;}
      onProgress?.({index:i,total:nums.length,num,name,results});
      if(pendingRecords.has(num)){results.push({num,name,status:'skip',message:'이미 작성 중'});continue;}
      if(_ensureRecord(num).aiDraft){results.push({num,name,status:'skip',message:'검토 대기 초안이 있어요'});continue;}
      pendingRecords.add(num);
      try{await draftStudent(num,notesOnly,true);results.push({num,name,status:'ok'});}
      catch(error){results.push({num,name,status:error.skip?'skip':'fail',message:error.message});}
      finally{pendingRecords.delete(num);}
    }
    onProgress?.({index:nums.length,total:nums.length,results,done:true});
    return results;
    }finally{window._aiBatchRunning=false;}
  }
  function stageRecordDraft(num,fields,base,opts){
    const values={};
    RECORD_FIELDS.forEach(f=>{if(typeof fields?.[f.key]==='string'&&fields[f.key].trim())values[f.key]=fields[f.key].trim();});
    if(!Object.keys(values).length)throw skip('근거를 바탕으로 쓴 문장이 없어요. 기록을 더 적어 주세요.');
    const rec=_ensureRecord(num);
    if(opts?.merge&&rec.aiDraft){
      // 한 영역만 다듬은 결과: 검토 대기 중인 다른 영역 초안은 그대로 둡니다.
      Object.keys(values).forEach(k=>{rec.aiDraft.values[k]=values[k];rec.aiDraft.base[k]=base?.[k];if(rec.aiDraft.sentences)delete rec.aiDraft.sentences[k];});
      rec.aiDraft.createdAt=new Date().toISOString();
    }else rec.aiDraft={values,base:{...base},createdAt:new Date().toISOString()};
    if(opts?.sentences){rec.aiDraft.sentences=opts.sentences;rec.aiDraft.dropped=opts.dropped||0;}
    if(opts?.ai)rec.aiDraft.ai=opts.ai;
    save('tesk-records',records);
    if(Number(selectedRecordStudent)===Number(num))renderRecordReview();
    if(typeof renderRecordOverview==='function')renderRecordOverview();
    if(!opts?.quiet)showToast(`${students.find(s=>Number(s.num)===Number(num))?.name||num+'번'} 학생 초안을 저장했어요. 검토 후 적용하세요.`);
  }
  const sentenceRows=(key,list)=>`<ol class="rs-list">${list.map((s,i)=>`<li class="${s.on?'':'off'}"><input type="checkbox" data-sentence-on="${key}:${i}" ${s.on?'checked':''} aria-label="${i+1}번째 문장 쓰기"><div><textarea data-sentence="${key}:${i}" rows="2" aria-label="${i+1}번째 문장">${escape(s.text)}</textarea><div class="rs-src">${(s.sources||[]).map(x=>`<button type="button" data-source="${escape(x.uid)}" aria-expanded="false">📎 ${RecordEvidence.KIND[x.kind]||''} ${shortDate(x.date)} 「${escape(x.title)}」</button>`).join('')}${s.weak?'<span>⚠ 근거와 겹치는 말이 적어요. 원문을 꼭 확인하세요.</span>':''}</div><blockquote hidden></blockquote></div></li>`).join('')}</ol>`;
  function renderRecordReview(){
    let wrap=document.getElementById('record-draft-review');
    if(!wrap){wrap=document.createElement('section');wrap.id='record-draft-review';document.getElementById('record-grid').before(wrap);}
    const num=Number(selectedRecordStudent),rec=_ensureRecord(num),draft=rec.aiDraft;
    if(!draft){wrap.replaceChildren();return;}
    wrap.className='record-draft-review card';
    wrap.innerHTML=`<div class="card-header"><div><div class="card-title">AI 초안 검토 · ${escape(students.find(s=>Number(s.num)===num)?.name||'')}</div><p class="insight-help">문장마다 📎 근거를 눌러 원문을 확인하세요. 체크한 문장만 들어가고, 직접 작성한 내용은 적용하기 전까지 그대로예요.${draft.dropped?` 근거와 이어지지 않는 문장 ${draft.dropped}개는 뺐어요.`:''}</p></div><button class="btn btn-primary" id="record-apply-draft">선택 영역 적용</button></div>${RECORD_ALL_FIELDS.filter(f=>draft.values[f.key]||draft.sentences?.[f.key]).map(f=>`<article class="record-draft-field"><label><input type="checkbox" data-record-pick="${f.key}" ${!rec.fields[f.key]?'checked':''}> ${escape(f.label)}</label><details><summary>기존 문장 확인</summary><p>${escape(rec.fields[f.key]||'(작성한 내용 없음)')}</p></details>${draft.sentences?.[f.key]?sentenceRows(f.key,draft.sentences[f.key]):`<textarea data-record-draft="${f.key}" rows="4">${escape(draft.values[f.key])}</textarea>`}<small data-draft-count="${f.key}"></small></article>`).join('')}`;
    const update=(key,value)=>{draft.values[key]=value;const f=RECORD_ALL_FIELDS.find(f=>f.key===key),counter=wrap.querySelector(`[data-draft-count="${key}"]`);const issues=window.RecordCheck?RecordCheck.lint(value,{studentName:students.find(s=>Number(s.num)===num)?.name,fieldKey:key}):[];counter.textContent=`${value.length}자 · 권하는 길이 ${f.limitChars}자 안팎`+(issues.length?' · '+issues.map(i=>(i.level==='error'?'⛔ ':'⚠ ')+i.label).join(', '):'');counter.style.color=issues.some(i=>i.level==='error')?'#c24136':issues.length?'#c2410c':'#687a6c';};
    wrap.querySelectorAll('[data-record-draft]').forEach(ta=>{update(ta.dataset.recordDraft,ta.value);ta.addEventListener('input',()=>{update(ta.dataset.recordDraft,ta.value);save('tesk-records',records);});});
    const at=ref=>{const [key,i]=ref.split(':');return {key,s:draft.sentences[key][i]};};
    const sync=key=>{update(key,RecordEvidence.join(draft.sentences[key]));save('tesk-records',records);};
    Object.keys(draft.sentences||{}).forEach(key=>{if(wrap.querySelector(`[data-draft-count="${key}"]`))update(key,RecordEvidence.join(draft.sentences[key]));});
    wrap.querySelectorAll('[data-sentence]').forEach(ta=>ta.addEventListener('input',()=>{const {key,s}=at(ta.dataset.sentence);s.text=ta.value;sync(key);}));
    wrap.querySelectorAll('[data-sentence-on]').forEach(cb=>cb.addEventListener('change',()=>{const {key,s}=at(cb.dataset.sentenceOn);s.on=cb.checked;cb.closest('li').classList.toggle('off',!s.on);sync(key);}));
    wrap.querySelectorAll('[data-source]').forEach(b=>b.addEventListener('click',()=>{
      const quote=b.closest('li').querySelector('blockquote'),open=b.getAttribute('aria-expanded')!=='true';
      b.closest('li').querySelectorAll('[data-source]').forEach(x=>x.setAttribute('aria-expanded','false'));
      b.setAttribute('aria-expanded',String(open));quote.hidden=!open;
      if(open)quote.textContent=evidenceOf(num).find(i=>i.uid===b.dataset.source)?.text||'원문을 찾지 못했어요. 글이나 메모가 지워졌을 수 있어요.';
    }));
    wrap.querySelector('#record-apply-draft').addEventListener('click',()=>applyRecordDraft(num));
  }
  function applyRecordDraft(num){
    const rec=_ensureRecord(num),draft=rec.aiDraft;if(!draft||Number(selectedRecordStudent)!==num)return;
    const keys=[...document.querySelectorAll('[data-record-pick]:checked')].map(cb=>cb.dataset.recordPick);
    if(!keys.length)return showToast('적용할 영역을 선택하세요.');
    for(const key of keys){
      const field=RECORD_ALL_FIELDS.find(f=>f.key===key),value=draft.values[key];
      if(!value)return showToast(`${field.label}에서 쓸 문장을 하나 이상 체크해 주세요.`);
      if((rec.fields[key]||'')!==(draft.base[key]||''))return showToast(`${field.label}은 초안 생성 후 수정됐어요. 현재 문장을 보존했습니다. 내용을 비교해 직접 반영해주세요.`);
    }
    if(typeof snapshotRecord==='function')snapshotRecord(num,'AI 초안 적용 전');
    keys.forEach(key=>{rec.fields[key]=draft.values[key];delete draft.values[key];delete draft.base[key];if(draft.sentences)delete draft.sentences[key];});
    if(!Object.keys(draft.values).length)delete rec.aiDraft;
    save('tesk-records',records);renderRecordForm();renderRecordReview();renderRecordSubjects();showToast(`${keys.length}개 영역을 적용했어요.`);
  }
  function reportSignature(r){return JSON.stringify([r.examList,r.writeList.map(w=>[w.id,w.date,w.content,w.feedback]),r.counselCount,r.recentMoods,r.hasRisk,r.receivedBest,r.receivedAvoid,r.friendResponseCount]);}
  function saveRecommendation(num,opinion,signature,promptVersion){
    _ensureRecord(num).reportRecommendation={opinion,signature,promptVersion:promptVersion||null,createdAt:new Date().toISOString(),ai:aiStamp(promptVersion)};save('tesk-records',records);
  }
  /* 이전 버전은 문장 하나(text)만 저장했습니다. 그대로 읽어 보여주되 근거 표시는 재생성해야 붙습니다. */
  function savedOpinion(rec){return rec?.reportRecommendation?.opinion ?? rec?.reportRecommendation?.text ?? null;}
  function opinionText(opinion){
    if(!opinion)return '';
    if(typeof opinion==='string')return opinion;
    return [opinion.strength?.text,opinion.support?.text,...(opinion.needsCheck||[]).map(c=>'확인: '+c.text)]
      .map(s=>String(s||'').trim()).filter(Boolean).join('\n');
  }
  function reportText(r){
    return [`${r.num}번 ${r.name} · 학생 기록 요약`,new Date().toLocaleDateString('ko-KR'),'',
      `[학습] ${r.examCount?r.examCount+'회 응시 · 평균 '+r.avgExamScore+'점':'평가 자료 없음'}`,
      ...r.examList.map(e=>`- ${e.date||''} ${e.subject||''} ${e.examName||''}: ${e.took?e.score+'점':'미응시'}`),
      `[글쓰기] ${r.writeCount}편 제출`,
      `[상담] ${r.counselCount}회 기록${r.hasRisk?' · 추가 확인 필요':''}`,
      `[친구관계] ${r.friendResponseCount?'선택한 회차 기준 긍정 지명 '+r.receivedBest+' · 조정 필요 지명 '+r.receivedAvoid:'설문 자료 없음'}`,
      '[적은 기록]',...((_ensureRecord(r.num).notes||[]).slice(-8).map(n=>`- ${n.date} ${n.text}`)),
      '', ...reportOpinionLines(r)].join('\n');
  }
  function reportOpinionLines(r){
    const rec=_ensureRecord(r.num),saved=rec.reportRecommendation;
    if(!saved||saved.signature!==reportSignature(r))return ['[다음 확인 사항]',r.recommendation];
    const opinion=savedOpinion(rec);
    if(typeof opinion==='string')return ['[종합 소견]',opinion];
    return ['[종합 소견 · AI 초안, 교사 확인 필요]',
      ...(String(opinion?.strength?.text||'').trim()?['강점: '+opinion.strength.text]:[]),
      ...(String(opinion?.support?.text||'').trim()?['지원 방향: '+opinion.support.text]:[]),
      ...((opinion?.needsCheck||[]).map(c=>'확인할 사항: '+c.text))];
  }
  /* 「반 전체」 표. 화면 상태(정렬·필터·기간)는 renderReportList 가 들고 있습니다. */
  function reportTools(visible){
    const content=document.getElementById('report-content');if(!content)return;
    const rerender=()=>renderReportList();

    content.querySelectorAll('[data-report-filter]').forEach(chip=>chip.addEventListener('click',()=>{
      reportFilter=chip.dataset.reportFilter;rerender();
    }));
    content.querySelectorAll('[data-report-sort]').forEach(btn=>btn.addEventListener('click',()=>{
      const key=btn.dataset.reportSort;
      reportSort = reportSort.key===key ? {key,dir:-reportSort.dir} : {key,dir:key==='num'?1:-1};
      rerender();
    }));
    const period=content.querySelector('#report-period');
    if(period)period.addEventListener('change',()=>{reportPeriod=period.value;rerender();});

    const search=content.querySelector('#report-search');
    if(search)search.addEventListener('input',()=>{
      reportQuery=search.value;const at=search.selectionStart;
      rerender();
      const next=document.getElementById('report-search');
      if(next){next.focus();try{next.setSelectionRange(at,at);}catch(_e){}}
    });

    const rows=[...content.querySelectorAll('[data-report-row]')];
    rows.forEach(row=>{
      const pick=()=>openStudentRecord(Number(row.dataset.reportRow));
      row.addEventListener('click',pick);
      row.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();pick();return;}
        const step=event.key==='ArrowDown'?1:event.key==='ArrowUp'?-1:0;
        if(!step)return;
        event.preventDefault();
        rows[rows.indexOf(row)+step]?.focus();
      });
    });

    const exportBtn=content.querySelector('#report-export');
    if(exportBtn)exportBtn.addEventListener('click',async()=>{
      if(!visible.length)return showToast('표시된 학생이 없습니다.');
      const pre=document.createElement('pre');pre.id='report-export-'+Date.now();pre.hidden=true;
      pre.textContent=visible.map(reportText).join(`\n\n${'━'.repeat(20)}\n\n`);document.body.append(pre);
      try{await downloadAiHwpx(pre.id,'학생_기록_요약');}finally{pre.remove();}
    });
  }
  /* 「학생 한 명」 화면의 이름 줄과 소견 */
  function studentTools(r){
    const head=document.getElementById('sr-head'),facts=document.getElementById('report-detail'),rec=_ensureRecord(r.num),saved=rec.reportRecommendation,target=facts.querySelector('.report-recommendation');
    if(saved&&target){
      if(saved.signature===reportSignature(r))renderReportOpinionInto(target,savedOpinion(rec),saved);
      else target.insertAdjacentHTML('afterend','<p class="rp-note" style="color:var(--gold);">소견을 만든 뒤 자료가 바뀌었어요. 다시 만들면 새 기록이 들어가요.</p>');
    }
    head.querySelector('#report-period').addEventListener('change',e=>{reportPeriod=e.target.value;renderRecordFacts();document.getElementById('report-period')?.focus();});
    head.querySelector('[data-report-action="counsel"]')?.addEventListener('click',()=>openStudentCounsel(r.num));
    head.querySelector('[data-report-action="copy"]').addEventListener('click',()=>navigator.clipboard.writeText(reportText(r)).then(()=>showToast('학생 요약을 복사했어요.')).catch(()=>showToast('클립보드 접근을 허용해 주세요.')));
    // 접어 둔 시험·글쓰기·생활도 종이에는 펴서 찍는다
    head.querySelector('#report-print').addEventListener('click',()=>{const shut=[...facts.querySelectorAll('.rp-fold:not([open])')];shut.forEach(d=>{d.open=true;});window.print();shut.forEach(d=>{d.open=false;});});
  }
  function friendTools(analysis){
    const content=document.getElementById('friends-content');if(!content||!analysis)return;
    const wrap=document.createElement('section');wrap.className='card insight-toolbar';
    wrap.innerHTML=`<div class="card-header"><div class="card-title">관계 확인과 다음 활동</div><span>${analysis.uniqueResponders}/${students.length}명 참여</span></div><p class="insight-help">${analysis.responseRate<70?'아직 응답이 적습니다. 미참여 학생의 응답과 교사 관찰을 먼저 확인하세요.':'지명 수는 이번 설문에서 관찰한 관계의 단서입니다. 실제 활동 모습과 함께 살펴보세요.'}</p><div class="insight-toolbar-controls"><label>학생 <select id="friend-focus"><option value="">전체 관계</option>${students.map(s=>`<option value="${s.num}">${s.num}. ${escape(s.name)}</option>`).join('')}</select></label><button class="btn btn-secondary" id="friend-copy-summary">관찰 요약 복사</button></div><div id="friend-focus-detail"></div>`;
    content.prepend(wrap);
    const select=wrap.querySelector('select');select.value=friendFocus;
    const draw=()=>{
      friendFocus=select.value;const num=Number(friendFocus),st=analysis.statsList.find(s=>s.num===num);
      if(!st){wrap.querySelector('#friend-focus-detail').innerHTML='<p class="insight-help">학생을 선택하면 받은 지명과 보낸 지명, 상호 선택을 구분해 볼 수 있습니다.</p>';return;}
      const name=n=>students.find(s=>Number(s.num)===n)?.name||n+'번';
      const incoming=[...st.posFrom].map(name),outgoing=[...new Set(analysis.edges.filter(e=>e.from===num&&!e.negative).map(e=>e.to))].map(name);
      const steps=!st.submitted?'해당 학생이 아직 응답하지 않았습니다. 응답 기회를 마련한 뒤 서로의 관점을 비교하세요.':!st.posIn?'최근 모둠 활동에서 편안하게 대화한 친구가 있는지 관찰하고 학생의 희망 관계를 물어보세요.':st.negIn?'함께 활동하기 어려웠던 구체적인 상황을 개별적으로 듣고 공동 과제의 역할을 조정해보세요.':'서로 도움을 주고받았던 활동과 관계가 이어지는 상황을 기록해보세요.';
      wrap.querySelector('#friend-focus-detail').innerHTML=`<div class="insight-focus"><strong>${escape(st.name)} · ${st.submitted?'응답 완료':'미응답'}</strong><p>긍정 지명을 보낸 친구: ${escape(outgoing.join(', ')||'없음')}</p><p>이 학생을 긍정 지명한 친구: ${escape(incoming.join(', ')||'없음')}</p><p>상호 선택 ${st.reciprocated}명 · 조정 필요 지명 ${st.negIn}명</p><p class="insight-next">${steps}</p></div>`;
    };
    select.addEventListener('change',draw);draw();
    wrap.querySelector('button').addEventListener('click',()=>{const body=wrap.querySelector('#friend-focus-detail').innerText;navigator.clipboard.writeText(`${analysis.roundLabel} · 참여 ${analysis.uniqueResponders}/${students.length}명\n${body}`).then(()=>showToast('관찰 요약을 복사했어요.')).catch(()=>showToast('클립보드 접근을 허용해주세요.'));});
  }
  window.TeskInsights={evidenceOf,writingItems,useWriting,hasEvidence,renderEvidence,generateRecords,generateRecordsBatch,stageRecordDraft,renderRecordReview,applyRecordDraft,reportTools,studentTools,friendTools,reportSignature,saveRecommendation,savedOpinion,opinionText};
})();
