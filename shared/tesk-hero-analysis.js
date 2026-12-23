/* 📊 용사 학습 분석 (교사 전용) — Tesk 「용사 학습 → 📊 학습 분석」.
   · 반 전체: 서버 hero-log 문서들의 sum 만 읽는다(학생 수만큼 읽기 한 번). 학생 카드를 열면 그 학생 원본(hero-log·hero-data)을 한 번 더 읽는다.
   · 계산은 shared/hero-analytics.js, 수학 유형·쌍둥이 문제는 math-types.js, 서버는 shared/pesk-hero-store.js. 실명은 명렬표(tesk-students)에서 붙이고 서버에는 번호만 있다.
   · AI 해석: 학생은 '학생 03' 가명으로만 보내고(이름·게임 별명 안 보냄), 근거 없는 문장은 버린다. 결과는 이 브라우저 탭을 닫을 때까지만 남는다(sessionStorage, 가명 그대로).
   · 까닭·값은 마우스를 올리지 않아도 보이게 글로 쓴다(태블릿·키보드).
   쓰는 교사 화면 전역: load, showToast, callTeachAI, aiMasker, window._db·_fs* */
(function(root){
'use strict';
const H = () => root.HeroAnalytics, ST = () => root.PeskHeroStore, MT = () => root.MathTypes;
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const st = {tab: 'class', sums: null, rep: null, roster: [], loadedAt: 0, pick: null, detail: {}, ai: {}, busy: '', who: '', sort: 'num', weeks: 8, open: {}, twin: null, sheetN: 3, sheetCh: true};
const TABS = [['class', '📚 단원별 정답률'], ['types', '👯 틀린 유형 · 쌍둥이 문제'], ['students', '🧑‍🎓 학생별 진단'], ['time', '📈 기간별 변화'], ['ai', '🤖 AI 해석']];
const LOW = 60, SHEET_TYPES = 3;   // 학생 한 명 학습지에 넣는 유형 수

function css(){
  if(document.getElementById('ha-style')) return;
  const s = document.createElement('style');
  s.id = 'ha-style';
  s.textContent = `
#ha-ov{position:fixed;inset:0;z-index:9000;background:rgba(17,16,8,.35);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto}
#ha-ov .ha-win{background:#fbfaf7;border-radius:16px;box-shadow:var(--shadow-lg);width:min(1100px,100%);padding:18px 20px 24px;color:var(--text);box-sizing:border-box}
#ha-ov .ha-head{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;margin-bottom:10px}
#ha-ov .ha-head h2{font-size:18px;margin:0}
#ha-ov .ha-tools{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}
#ha-ov .ha-sub{font-size:12.5px;color:var(--sub)}
#ha-ov .ha-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 14px}
#ha-ov .ha-tab{border:1px solid var(--border);background:#fff;border-radius:99px;padding:8px 14px;font:inherit;font-size:13.5px;cursor:pointer;color:var(--text)}
#ha-ov .ha-tab[aria-selected=true]{background:var(--tesk);color:#fff;border-color:var(--tesk);font-weight:700}
#ha-ov :is(button,summary,select,input):focus-visible{outline:3px solid var(--blue);outline-offset:2px}
#ha-ov .ha-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px}
#ha-ov .ha-tile{background:#fff;border:1px solid var(--border);border-radius:12px;padding:10px 12px}
#ha-ov .ha-tile b{display:block;font-size:21px;font-variant-numeric:tabular-nums}
#ha-ov .ha-tile small{color:var(--sub);font-size:12.5px}
#ha-ov .ha-say{background:var(--tesk-xl);border:1px solid var(--border);border-radius:12px;padding:11px 14px;font-size:14px;line-height:1.7;margin:0 0 12px}
#ha-ov h3{font-size:15px;margin:20px 0 6px}
#ha-ov h4{font-size:13px;margin:12px 0 4px;color:var(--sub)}
#ha-ov .ha-help{font-size:12.5px;color:var(--sub);margin:0 0 8px;line-height:1.6}
#ha-ov table{width:100%;border-collapse:collapse;font-size:13px}
#ha-ov th{text-align:left;font-weight:600;color:var(--sub);padding:6px;border-bottom:1px solid var(--border);font-size:12.5px;white-space:nowrap}
#ha-ov td{padding:7px 6px;border-bottom:1px solid var(--border);vertical-align:top}
#ha-ov .ha-q{white-space:pre-line}
#ha-ov .ha-scroll{overflow-x:auto}
#ha-ov .ha-unit{border-bottom:1px solid var(--border)}
#ha-ov .ha-unit>summary{list-style:none;cursor:pointer;padding:7px 4px;border-radius:8px}
#ha-ov .ha-unit>summary::-webkit-details-marker{display:none}
#ha-ov .ha-unit>summary:hover{background:var(--tesk-xl)}
#ha-ov .ha-in{padding:2px 6px 12px 22px}
#ha-ov .ha-bar{display:grid;grid-template-columns:minmax(150px,280px) 1fr 118px;gap:10px;align-items:center;font-size:13.5px}
#ha-ov .ha-unit .ha-nm::before{content:'▸ ';color:var(--sub)}
#ha-ov .ha-unit[open] .ha-nm::before{content:'▾ '}
#ha-ov .ha-val{font-variant-numeric:tabular-nums;text-align:right}
#ha-ov .ha-val small{color:var(--sub)}
#ha-ov .ha-track{position:relative;height:14px;background:var(--surface);border-radius:4px}
#ha-ov .ha-fill{position:absolute;left:0;top:0;bottom:0;background:var(--tesk-m);border-radius:0 4px 4px 0}
#ha-ov .ha-fill.low{background:var(--coral)}
#ha-ov .ha-fill.thin{opacity:.4}
#ha-ov .ha-goal{position:absolute;top:-2px;bottom:-2px;width:0;border-left:1px dashed var(--sub)}
#ha-ov .ha-chip{display:inline-block;font-size:12.5px;padding:3px 9px;border-radius:99px;border:1px solid var(--border);background:#fff;margin:2px 4px 2px 0;color:var(--text)}
#ha-ov button.ha-chip{font-family:inherit;cursor:pointer}
#ha-ov button.ha-chip:hover{background:var(--tesk-xl)}
#ha-ov .ha-chip.warn{background:var(--coral-l);border-color:rgba(217,79,42,.35)}
#ha-ov .ha-chip.good{background:var(--tesk-l)}
#ha-ov .ha-card{background:#fff;border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-top:10px}
#ha-ov .ha-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px}
#ha-ov .ha-help-card{text-align:left;font:inherit;font-size:13px;line-height:1.6;background:#fff;border:1px solid var(--border);border-radius:12px;padding:10px 12px;cursor:pointer;color:var(--text)}
#ha-ov .ha-help-card:hover{background:var(--tesk-xl)}
#ha-ov .ha-help-card small{display:block;color:var(--sub);font-size:12.5px}
#ha-ov .ha-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:4px 16px}
#ha-ov .ha-type{display:flex;gap:6px 12px;align-items:flex-start;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--border);font-size:13.5px}
#ha-ov .ha-type>div:first-child{flex:1 1 300px}
#ha-ov .ha-type small{color:var(--sub);font-size:12.5px}
#ha-ov .ha-twin{flex:1 1 100%;background:var(--tesk-xl);border-radius:12px;padding:12px 14px}
#ha-ov .ha-twin ol{margin:6px 0;padding-left:22px}
#ha-ov .ha-twin li{margin:0 0 12px;line-height:1.7}
#ha-ov .ha-row-ctl{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin:0 0 10px;font-size:13px}
#ha-ov .ha-row-ctl label{display:inline-flex;align-items:center;gap:6px}
#ha-ov .ha-chart svg{display:block;width:100%;height:auto;overflow:visible}
#ha-ov .ha-ai p{margin:4px 0 2px;line-height:1.75;font-size:14px}
#ha-ov .ha-ev{font-size:12.5px;color:var(--sub);margin:0 0 12px;line-height:1.6}
#ha-ov .ha-btn{border:1px solid var(--border);background:#fff;border-radius:10px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer;color:var(--text)}
#ha-ov .ha-btn:hover{background:var(--tesk-xl)}
#ha-ov .ha-btn.ha-go,#ha-ov .ha-btn.ha-go:hover{background:var(--tesk);color:#fff;border-color:var(--tesk)}
#ha-ov .ha-btn[disabled]{opacity:.5;cursor:default}
#ha-ov .ha-empty{padding:30px;text-align:center;color:var(--sub);font-size:14px;line-height:1.7}
#ha-ov .ha-fr{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;line-height:1.15;font-size:.9em;margin:0 2px}
#ha-ov .ha-fr i{font-style:normal;padding:0 3px}
#ha-ov .ha-fr i+i{border-top:1.5px solid currentColor}
#ha-ov.ha-inline{position:static;inset:auto;z-index:auto;background:none;padding:0;display:block;overflow:visible}
#ha-ov.ha-inline .ha-win{box-shadow:none;width:100%;padding:0;background:transparent}
#ha-ov.ha-inline [data-act=close]{display:none}
@media(max-width:700px){
#ha-ov:not(.ha-inline){padding:8px}
#ha-ov:not(.ha-inline) .ha-win{padding:14px 12px}
#ha-ov .ha-tools{margin-left:0}
#ha-ov .ha-tiles{grid-template-columns:1fr 1fr}
#ha-ov .ha-tile b{font-size:18px}
#ha-ov .ha-tab{padding:9px 12px}
#ha-ov .ha-btn{padding:9px 12px}
#ha-ov .ha-bar{grid-template-columns:1fr auto;gap:4px 8px}
#ha-ov .ha-bar .ha-track{grid-column:1/-1;grid-row:2}
#ha-ov .ha-in{padding-left:6px}
#ha-ov table.ha-stack thead{display:none}
#ha-ov table.ha-stack tr{display:block;border:1px solid var(--border);border-radius:12px;background:#fff;padding:8px 12px;margin-bottom:8px}
#ha-ov table.ha-stack td{display:flex;gap:10px;border:0;padding:3px 0}
#ha-ov table.ha-stack td::before{content:attr(data-l);flex:0 0 76px;color:var(--sub);font-size:12.5px}
#ha-ov table.ha-stack td:empty{display:none}
}`;
  document.head.appendChild(s);
}

const room = () => st.roomArg || root.TESK_ROOM;   // 교사 화면의 TESK_ROOM 은 const 라 window 에 없어서 open() 으로 받는다
const rosterNow = () => ((typeof root.load === 'function' ? root.load('tesk-students', []) : root.students) || []).slice().sort((a, b) => Number(a.num) - Number(b.num));
const nameOf = num => { const s = st.roster.find(x => String(x.num) === String(num)); return s && s.name ? s.name : num + '번'; };
const rate = v => v == null ? '–' : v + '%';
const ago = v => v == null ? '–' : v === 0 ? '오늘' : v + '일 전';
const toast = t => { if(typeof root.showToast === 'function') root.showToast(t); };

async function open(tab, roomId){
  css();
  if(tab) st.tab = tab;
  if(roomId) st.roomArg = roomId;
  let ov = document.getElementById('ha-ov');
  if(!ov){
    ov = host();
    ov.addEventListener('click', e => { if(e.target === ov) close(); });
    document.body.appendChild(ov);
    document.addEventListener('keydown', esc);
  }
  if(!st.sums || st.room !== room()) await reload(); else render();
}
function esc(e){ if(e.key === 'Escape') close(); }
/* 페이지 안에 붙여 보기 (교사 화면 「용사 학습 → 📊 학습 분석」 탭). 팝업과 같은 내용을 el 안에 그린다 */
async function mount(el, roomId){
  if(!el) return;
  css();
  if(roomId) st.roomArg = roomId;
  let ov = document.getElementById('ha-ov');
  if(ov && !ov.classList.contains('ha-inline')) close();
  ov = document.getElementById('ha-ov');
  if(!ov){ ov = host(); ov.className = 'ha-inline'; }
  if(ov.parentNode !== el){ el.innerHTML = ''; el.appendChild(ov); }
  if(!st.sums || st.room !== room()) await reload(); else render();
}
function close(){ const ov = document.getElementById('ha-ov'); if(ov) ov.remove(); document.removeEventListener('keydown', esc); }
/* 그릴 때마다 새로 달지 않게 누르기·고르기는 바깥 상자 한 곳에서 받는다 */
function host(){
  const ov = document.createElement('div');
  ov.id = 'ha-ov';
  ov.addEventListener('click', e => {
    const b = e.target.closest('button');
    if(!b || !ov.contains(b)) return;
    const d = b.dataset;
    if(d.tab) return go(d.tab);
    if(d.stu) return pickStudent(d.stu);
    if(d.type) return showTwin(d.type);
    if(d.act) return act(d.act, b);
  });
  ov.addEventListener('change', e => {
    const x = e.target;
    if(x.id === 'ha-who') st.who = x.value;
    else if(x.id === 'ha-weeks') st.weeks = Number(x.value) || 8;
    else if(x.id === 'ha-sort') st.sort = x.value;
    else if(x.id === 'ha-n'){ st.sheetN = Number(x.value) || 3; if(st.twin) makeTwin(); }
    else if(x.id === 'ha-ch') st.sheetCh = x.checked;
    else return;
    render();
  });
  ov.addEventListener('toggle', e => { if(e.target.dataset && e.target.dataset.u) st.open[e.target.dataset.u] = e.target.open; }, true);
  ov.addEventListener('keydown', e => {   // 탭: 왼쪽·오른쪽 화살표
    if(!e.target.dataset || !e.target.dataset.tab || !/^Arrow(Left|Right)$/.test(e.key)) return;
    const i = TABS.findIndex(t => t[0] === e.target.dataset.tab), n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0];
    e.preventDefault(); go(n); const b = ov.querySelector('[data-tab="' + n + '"]'); if(b) b.focus();
  });
  return ov;
}
function go(tab){ st.tab = tab; st.pick = null; st.twin = null; render(); }

async function reload(){
  st.busy = 'load'; render();
  try{
    if(!ST() || !root._db) throw new Error('서버에 연결되지 않았어요.');
    const same = st.room === room();
    st.sums = await ST().loadClass(root, room());
    st.room = room(); st.loadedAt = Date.now(); st.detail = {}; st.twin = null;
    if(!same) st.ai = aiLoad();
    st.roster = rosterNow();
    st.rep = H().classReport(st.sums, st.roster, Date.now());
    st.err = '';
  }catch(e){ st.err = e.message || String(e); }
  st.busy = ''; render();
}

function render(){
  const ov = document.getElementById('ha-ov');
  if(!ov) return;
  const f = document.activeElement, mark = f && ov.contains(f) ? f.id + JSON.stringify(Object.assign({}, f.dataset)) : '';
  const t = st.loadedAt ? new Date(st.loadedAt) : null, dis = c => c ? ' disabled' : '';
  ov.innerHTML = '<div class="ha-win"' + (ov.classList.contains('ha-inline') ? '' : ' role="dialog" aria-label="용사 학습 분석"') + '>'
    + '<div class="ha-head"><h2>「내가 용사일까?」 학습 분석</h2>'
    + '<span class="ha-sub">' + (t ? t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0') + '에 불러옴' : '') + '</span>'
    + '<span class="ha-tools"><button type="button" class="ha-btn" data-act="reload"' + dis(st.busy) + '>↻ 새로 불러오기</button>'
    + '<button type="button" class="ha-btn" data-act="csv"' + dis(!st.rep) + '>엑셀용 표 받기</button>'
    + '<button type="button" class="ha-btn" data-act="print"' + dis(!st.rep) + '>이 화면 인쇄</button>'
    + '<button type="button" class="ha-btn" data-act="close" aria-label="닫기">✕</button></span></div>'
    + '<div class="ha-tabs" role="tablist" aria-label="학습 분석">' + TABS.map(([k, l]) => '<button type="button" class="ha-tab" role="tab" data-tab="' + k + '" aria-controls="ha-body" aria-selected="' + (k === st.tab) + '" tabindex="' + (k === st.tab ? 0 : -1) + '">' + l + '</button>').join('') + '</div>'
    + '<div id="ha-body" role="tabpanel">' + body() + '</div></div>';
  if(mark) for(const b of ov.querySelectorAll('button,select,input,summary')) if(b.id + JSON.stringify(Object.assign({}, b.dataset)) === mark){ b.focus({preventScroll: true}); break; }
}

function body(){
  if(st.busy === 'load') return '<div class="ha-empty" role="status">불러오는 중…</div>';
  if(st.err) return '<div class="ha-empty" role="alert">불러오지 못했어요: ' + E(st.err) + '<br><button type="button" class="ha-btn" data-act="reload">다시 불러오기</button></div>';
  const r = st.rep;
  if(!r) return '';
  if(!r.played) return '<div class="ha-empty">아직 올라온 기록이 없어요.<br>학생이 Pesk에서 「🗡️ 용사」를 열어 문제를 풀면 기록이 자동으로 올라와요.</div>';
  if(st.tab === 'class') return classTab(r);
  if(st.tab === 'types') return typesTab(r);
  if(st.tab === 'students') return st.pick ? studentCard(st.pick) : studentsTab(r);
  if(st.tab === 'time') return timeTab(r);
  return aiTab(r);
}

/* ── 공통 조각 ── */
function tiles(list){ return '<div class="ha-tiles">' + list.map(([v, l]) => '<div class="ha-tile"><b>' + v + '</b><small>' + l + '</small></div>').join('') + '</div>'; }
/* 5%p 안쪽의 차이는 몇 문제로도 바뀌므로 「비슷」으로 쓴다 */
function trendText(tr){
  if(!tr || tr.rate == null) return '–';
  if(tr.prevRate == null || tr.diff == null) return tr.rate + '%';
  return tr.rate + '% ' + (tr.diff >= 5 ? '↗ +' + tr.diff : tr.diff <= -5 ? '↘ ' + tr.diff : '→ 비슷');
}
function barRow(u, minN, plain){
  const low = u.rate < LOW, thin = u.n < minN;
  return '<span class="ha-bar"><span class="' + (plain ? '' : 'ha-nm') + '">' + (low && !thin ? '<b>▼</b> ' : '') + E(u.u) + (thin ? ' <small class="ha-sub">(문제 적음)</small>' : '') + '</span>'
    + '<span class="ha-track" aria-hidden="true"><span class="ha-fill' + (low ? ' low' : '') + (thin ? ' thin' : '') + '" style="width:' + Math.max(1, u.rate) + '%"></span><span class="ha-goal" style="left:' + LOW + '%"></span></span>'
    + '<span class="ha-val"><b>' + u.rate + '%</b> <small>' + u.ok + '/' + u.n + '문제</small></span></span>';
}
/* 기록이 충분한 단원을 앞에, 문제가 적은 단원은 뒤에(한두 문제로 맨 위에 오지 않게) */
const byWeak = min => (a, b) => (a.n < min) - (b.n < min) || a.rate - b.rate || b.n - a.n;
function unitBars(units, minN){
  if(!units.length) return '<p class="ha-help">아직 단원 기록이 없어요(5문제부터 보여요).</p>';
  return units.slice().sort(byWeak(minN)).map(u => '<div style="padding:4px 0">' + barRow(u, minN, true) + '</div>').join('');
}
const stuBtn = (num, extra) => '<button type="button" class="ha-chip" data-stu="' + num + '">' + E(nameOf(num)) + (extra ? ' ' + extra : '') + '</button>';
const twinBtn = (key, label) => '<button type="button" class="ha-btn" data-type="' + E(key) + '">' + (label || '👯 쌍둥이 문제') + '</button>';
function flagLines(flags){ return flags.map(f => '<small>' + f.icon + ' <b>' + E(f.label) + '</b> — ' + E(f.detail) + '</small>').join(''); }
function flagChips(flags){ return flags.map(f => '<span class="ha-chip warn">' + f.icon + ' ' + E(f.label) + '</span>').join(''); }

/* ── 1. 단원별 정답률 ── */
function classTab(r){
  const min = H().LIMIT.classUnitMin, solid = r.units.filter(u => u.n >= min).sort((a, b) => a.rate - b.rate), low = solid.filter(u => u.rate < LOW), T = r.types.filter(t => t.who.length);
  const say = (low.length ? '가장 먼저 볼 단원은 <b>' + E(low[0].u) + '</b>(' + low[0].rate + '%)이에요.' : solid.length ? '10문제 넘게 푼 단원은 모두 60%를 넘었어요. 가장 낮은 단원은 <b>' + E(solid[0].u) + '</b>(' + solid[0].rate + '%)이에요.' : '아직 단원마다 푼 문제가 적어서 더 지켜봐야 해요.')
    + (T.length ? ' 수학에서는 <b>' + E(T[0].label) + '</b>' + eul(T[0].label) + ' ' + T[0].who.length + '명이 아직 어려워해요.' : '');
  const kinds = [['math', '📐 수학'], ['eng', '🔤 영어'], ['read', '📖 글 읽기'], ['boss', '🏆 보스 문제(도전)']];
  return tiles([
      [r.played + ' / ' + r.total + '명', '해 본 학생'],
      [r.n.toLocaleString(), '푼 문제 (반 전체)'],
      [rate(r.rate), '전체 정답률'],
      [trendText(r.trend), '최근 2주 (그 앞 2주와 비교)'],
      [r.help.length + '명', '살펴볼 학생']])
    + '<p class="ha-say">' + say + '</p>'
    + '<p class="ha-help">정답률이 낮은 단원부터예요. ▼와 점선은 60% 기준이에요. 단원을 누르면 <b>어려워하는 학생과 유형</b>이 나와요.</p>'
    + kinds.map(([k, l]) => {
        const L = r.units.filter(u => (u.k || 'math') === k).sort(byWeak(min));
        return L.length ? '<h3>' + l + '</h3>' + L.slice(0, 12).map(u => unitRow(u, r, min)).join('') + (L.length > 12 ? '<details><summary class="ha-help" style="cursor:pointer">' + (L.length - 12) + '개 더 보기</summary>' + L.slice(12).map(u => unitRow(u, r, min)).join('') + '</details>' : '') : '';
      }).join('')
    + '<h3>반에서 자주 틀린 문제</h3><p class="ha-help">아직 다시 맞히지 못한 문제예요. 여러 학생이 같이 틀린 것부터 보여요.</p>'
    + (r.miss.length ? '<div class="ha-scroll"><table class="ha-stack"><thead><tr><th>문제</th><th>정답</th><th>단원</th><th>틀린 학생</th></tr></thead><tbody>'
      + r.miss.map(m => '<tr><td data-l="문제"><span class="ha-q">' + math(m.q) + '</span></td><td data-l="정답"><b>' + math(m.a) + '</b></td><td data-l="단원">' + E(m.u) + '</td><td data-l="틀린 학생"><span>' + m.kids + '명 <small class="ha-sub">' + E(m.who.map(nameOf).join(', ')) + '</small></span></td></tr>').join('')
      + '</tbody></table></div>' : '<p class="ha-help">아직 없어요.</p>');
}
function unitRow(u, r, min){
  const kids = Object.entries(st.sums).map(([num, s]) => ({num, x: s && s.units && s.units[u.u]})).filter(k => k.x && k.x.n).map(k => ({num: k.num, n: k.x.n, rate: H().pct(k.x.ok, k.x.n)}));
  const low = kids.filter(k => k.n >= H().LIMIT.unitMin && k.rate < LOW).sort((a, b) => a.rate - b.rate), few = kids.filter(k => k.n < H().LIMIT.unitMin).length;
  const uk = MT() ? MT().unitKey(u.u) : '', T = uk ? r.types.filter(t => t.unit === uk) : [];
  return '<details class="ha-unit" data-u="' + E(u.u) + '"' + (st.open[u.u] ? ' open' : '') + '><summary>' + barRow(u, min) + '</summary><div class="ha-in">'
    + '<p class="ha-help">' + u.kids + '명이 풀었고 한 문제에 평균 ' + (u.sec == null ? '–' : u.sec + '초') + ' 걸렸어요.</p>'
    + '<h4>60%보다 낮은 학생</h4>' + (low.length ? low.map(k => stuBtn(k.num, k.rate + '%')).join('') : '<span class="ha-sub">5문제 넘게 푼 학생 가운데에는 없어요.</span>') + (few ? ' <span class="ha-sub">· 5문제가 안 되는 학생 ' + few + '명은 뺐어요.</span>' : '')
    + (T.length ? '<h4>틀린 유형</h4>' + T.map(t => typeRow(t)).join('') : '') + '</div></details>';
}

/* ── 2. 틀린 유형 · 쌍둥이 문제 (수학) ── */
function typeRow(t, own){
  const on = st.twin && st.twin.key === t.key, who = t.who || [];
  return '<div class="ha-type"><div><b>' + E(t.label) + '</b> <small>' + E(t.unitLabel) + '</small><br><small>'
    + (t.rate == null ? '틀린 횟수 ' + t.bad + '번' : '정답률 <b>' + t.rate + '%</b> (' + t.ok + '/' + t.n + '문제)')
    + (own ? '' : ' · ' + (who.length ? '아직 어려워하는 학생 ' + who.length + '명' : '틀렸던 학생이 모두 다시 익혔어요')) + '</small>'
    + (own || !who.length ? '' : '<div>' + who.slice(0, 12).map(n => stuBtn(n)).join('') + (who.length > 12 ? '<span class="ha-sub">외 ' + (who.length - 12) + '명</span>' : '') + '</div>') + '</div>'
    + twinBtn(t.key, on ? '접기' : '') + (on ? twinBox() : '') + '</div>';
}
function sheetCtl(){
  return '<label>유형마다 <select id="ha-n" class="ha-btn">' + [2, 3, 5].map(n => '<option' + (n === st.sheetN ? ' selected' : '') + '>' + n + '</option>').join('') + '</select> 문제</label>'
    + '<label><input type="checkbox" id="ha-ch"' + (st.sheetCh ? ' checked' : '') + '> 보기 넣기(객관식)</label>';
}
function typesTab(r){
  if(!MT()) return '<div class="ha-empty">유형 판별 파일(math-types.js)을 불러오지 못했어요. 화면을 새로 고쳐 주세요.</div>';
  const need = r.students.filter(s => s.played && s.types.length), T = r.types;
  return '<p class="ha-say"><b>쌍둥이 문제</b>는 틀린 문제와 같은 유형이고 수만 다른 문제예요. 학생은 용사 게임의 <b>📋 의뢰판 → 👯 쌍둥이 문제</b>에서 자기가 틀린 유형을 풀고, 선생님은 여기에서 학습지로 뽑을 수 있어요.</p>'
    + '<div class="ha-row-ctl">' + sheetCtl() + '<button type="button" class="ha-btn ha-go" data-act="sheet-all"' + (need.length ? '' : ' disabled') + '>🖨️ 학생별 맞춤 학습지 (' + need.length + '명)</button></div>'
    + '<p class="ha-help">맞춤 학습지는 학생마다 많이 틀린 유형 ' + SHEET_TYPES + '개까지 한 장씩 만들고, 정답은 맨 뒤에 따로 모아요. 최근 300문제로 계산하고, 틀린 뒤 같은 유형을 두 번 이어 맞히면 목록에서 빠져요.</p>'
    + (T.length ? '<h3>반에서 틀린 유형</h3>' + T.map(t => typeRow(t)).join('') : '<p class="ha-help">아직 틀린 수학 유형이 없어요.</p>');
}
function showTwin(key){ if(st.twin && st.twin.key === key) st.twin = null; else{ st.twin = {key}; makeTwin(); } render(); }
function makeTwin(){ st.twin.qs = MT().twins(st.twin.key, {count: st.sheetN}); }
function twinBox(){
  const L = st.twin.qs;
  if(!L.length) return '<div class="ha-twin">이 유형은 그림으로만 나와서 여기에서는 새 문제를 만들 수 없어요. 게임에서는 그림과 함께 다시 나와요.</div>';
  return '<div class="ha-twin"><div class="ha-row-ctl">' + (st.tab === 'types' ? '' : sheetCtl()) + '<button type="button" class="ha-btn" data-act="twin-new">↻ 다른 문제로</button><button type="button" class="ha-btn" data-act="twin-print">🖨️ 학습지로 인쇄</button></div>'
    + '<ol>' + L.map(q => '<li>' + qHtml(q) + '<details><summary class="ha-help" style="cursor:pointer;margin:0">정답 보기</summary><b>' + math(q.answer) + '</b> · ' + math(q.explain) + '</details></li>').join('') + '</ol>'
    + (L.length < st.sheetN ? '<p class="ha-help">이 유형은 만들 수 있는 문제가 ' + L.length + '개뿐이에요.</p>' : '') + '</div>';
}
/* 문제 글: 조사 바로잡기 + 분수를 위아래로 */
/* 을/를: 마지막 한글 글자의 받침으로(괄호 안은 빼고) */
const eul = w => { const m = /([가-힣])[^가-힣]*$/.exec(String(w).replace(/\([^)]*\)\s*$/, '')); return m && (m[1].charCodeAt(0) - 0xAC00) % 28 ? '을' : '를'; };
const batNum = d => '013678'.includes(d);
function josa(t){
  return String(t == null ? '' : t).replace(/(\d)\(으\)로/g, '$1로').replace(/(\d)(와|과)(?=\s|\d)/g, (m, d) => d + (batNum(d) ? '과' : '와')).replace(/(\d)(은|는)(?=\s)/g, (m, d) => d + (batNum(d) ? '은' : '는'))
    .replace(/(\d)(을|를)(?=\s)/g, (m, d) => d + (batNum(d) ? '을' : '를')).replace(/(\d)(으로|로)(?=\s)/g, (m, d) => d + ('036'.includes(d) ? '으로' : '로')).replace(/마름모은/g, '마름모는');
}
const math = t => E(josa(t)).replace(/(\d+)\/(\d+)/g, '<span class="ha-fr"><i>$1</i><i>$2</i></span>');
const qText = q => math(String(q.q).replace(/^계산해 보세요\.\s*/, '')).replace(/\n/g, '<br>') + (/^계산해 보세요/.test(q.q) ? ' =' : '');
// 「알맞은 것은?」처럼 보기가 있어야 풀 수 있는 문제는 주관식을 골라도 보기를 남긴다
const needCh = q => /(알맞은 (것|설명)은|가장 큰 분수는|포함될까요)/.test(q.q);
const qHtml = q => qText(q) + (st.sheetCh || needCh(q) ? '<div class="ha-opts">' + q.options.map((o, i) => '<span style="margin-right:18px;display:inline-block">' + '①②③④⑤'[i] + ' ' + math(o) + '</span>').join('') + '</div>' : '');

/* ── 인쇄: 새 창에 따로 그린다(교사 화면의 다른 부분이 섞이지 않게) ── */
const PRINT_CSS = '*{box-sizing:border-box}body{font-family:Pretendard,"Malgun Gothic",sans-serif;color:#111;margin:0;padding:12mm;font-size:13pt;line-height:1.6}h1{font-size:17pt;margin:0}'
  + '.sheet{break-after:page}.sheet:last-child{break-after:auto}.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #111;padding-bottom:6px;margin-bottom:12px}.top span{font-size:12pt}'
  + 'h2{font-size:12.5pt;margin:16px 0 8px;padding:4px 10px;background:#eee;border-radius:6px}ol{margin:0;padding-left:26px}li{break-inside:avoid;margin-bottom:10px}li.work{min-height:30mm}'
  + '.ha-fr{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;line-height:1.15;font-size:.9em;margin:0 2px}.ha-fr i{font-style:normal;padding:0 3px}.ha-fr i+i{border-top:1.5px solid #111}'
  + '.ans li{margin-bottom:3px;font-size:11pt}.ans h2{margin:10px 0 4px;font-size:11.5pt}.bar{margin-bottom:12px}@media print{.bar{display:none}body{padding:0}@page{margin:14mm}}';
function printDoc(title, html, extra){
  const w = root.open('', '_blank');
  if(!w){ toast('⚠️ 새 창이 막혔어요. 주소창 옆에서 팝업을 허용해 주세요'); return; }
  w.document.write('<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>' + E(title) + '</title><style>' + PRINT_CSS + (extra || '') + '</style></head><body><div class="bar"><button onclick="print()">🖨️ 인쇄 · PDF로 저장</button></div>' + html + '</body></html>');
  w.document.close();
}
function sheetHtml(name, groups){
  const d = new Date();
  return '<section class="sheet"><div class="top"><h1>수학 쌍둥이 문제</h1><span>' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 &nbsp; 이름: ' + (name ? E(name) : '______________') + '</span></div>'
    + numbered(groups, q => '<li class="work" value="' + q.no + '">' + qHtml(q) + '</li>') + '</section>';
}
const numbered = (groups, li) => groups.map(g => '<h2>' + E(g.label) + '</h2><ol>' + g.qs.map(li).join('') + '</ol>').join('');
const answers = (name, groups) => '<h2>' + (name ? E(name) : '정답') + '</h2><ol>' + groups.flatMap(g => g.qs).map(q => '<li value="' + q.no + '"><b>' + math(q.answer) + '</b> &nbsp; ' + math(q.explain) + '</li>').join('') + '</ol>';
const number = groups => { let n = 0; groups.forEach(g => { g.qs = g.qs.map(q => Object.assign({}, q, {no: ++n})); }); return groups; };
function sheetFor(types){ return number(types.map(t => ({label: t.unitLabel + ' · ' + t.label, qs: MT().twins(t.key, {count: st.sheetN})})).filter(g => g.qs.length).slice(0, SHEET_TYPES)); }
/* list = [{num, name, types}] — 학생마다 한 장, 정답은 마지막 장 */
function printSheets(list){
  const made = list.map(s => ({s, g: sheetFor(s.types)})), ok = made.filter(x => x.g.length), none = made.filter(x => !x.g.length);
  if(!ok.length){ toast('⚠️ 만들 수 있는 쌍둥이 문제가 없어요(그림으로만 나오는 유형이에요)'); return; }
  if(none.length) toast('그림으로만 나오는 유형뿐이라 뺀 학생: ' + none.map(x => x.s.name).join(', '));
  printDoc('수학 쌍둥이 문제', ok.map(x => sheetHtml(x.s.num + '번 ' + x.s.name, x.g)).join('') + '<section class="sheet ans"><div class="top"><h1>선생님용 정답</h1></div>' + ok.map(x => answers(x.s.num + '번 ' + x.s.name, x.g)).join('') + '</section>');
}
function printTwin(){
  const i = MT().info(st.twin.key), g = number([{label: i.unitLabel + ' · ' + i.label, qs: st.twin.qs}]);
  printDoc('수학 쌍둥이 문제', sheetHtml('', g) + '<section class="sheet ans"><div class="top"><h1>선생님용 정답</h1></div>' + answers('', g) + '</section>');
}
function printView(){
  const c = document.getElementById('ha-body').cloneNode(true);
  c.querySelectorAll('button:not(.ha-chip):not(.ha-help-card),select,input,label').forEach(x => x.remove());
  c.querySelectorAll('details').forEach(x => { x.open = true; });
  const title = '용사 학습 분석 — ' + (st.pick ? nameOf(st.pick) : TABS.find(t => t[0] === st.tab)[1].replace(/^\S+ /, ''));
  printDoc(title, '<h1>' + E(title) + '</h1><div id="ha-ov" class="ha-inline">' + c.innerHTML + '</div>',
    ':root{--border:#ccc;--text:#111;--sub:#555;--surface:#eee;--tesk:#1a472a;--tesk-m:#2d7a47;--tesk-l:#e8f5ec;--tesk-xl:#f4faf6;--coral:#d94f2a;--coral-l:#fdf0ec;--blue:#1a5fa8}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-size:10.5pt}h2{background:none;padding:0}ol{padding-left:20px}' + document.getElementById('ha-style').textContent);
}

/* ── 3. 학생별 진단 ── */
const SORTS = {num: ['번호 순', (a, b) => a.num - b.num], flag: ['살펴볼 신호가 많은 순', (a, b) => b.flags.length - a.flags.length || a.rate - b.rate], rate: ['정답률 낮은 순', (a, b) => a.rate - b.rate],
  diff: ['최근 많이 떨어진 순', (a, b) => (a.diff == null ? 999 : a.diff) - (b.diff == null ? 999 : b.diff)], idle: ['오래 안 한 순', (a, b) => (b.idle || 0) - (a.idle || 0)]};
function studentsTab(r){
  const on = r.students.filter(s => s.played).sort(SORTS[st.sort][1]), off = r.students.filter(s => !s.played), help = r.help;
  const card = s => '<button type="button" class="ha-help-card" data-stu="' + s.num + '"><b>' + E(nameOf(s.num)) + '</b>' + flagLines(s.flags) + (s.types[0] ? '<small>👯 ' + E(s.types[0].label) + (s.types.length > 1 ? ' 외 ' + (s.types.length - 1) + '개 유형' : '') + '</small>' : '') + '</button>';
  return (help.length ? '<h3 style="margin-top:4px">먼저 살펴볼 학생 ' + help.length + '명</h3><div class="ha-cards">' + help.slice(0, 6).map(card).join('') + '</div>'
      + (help.length > 6 ? '<details style="margin-top:8px"><summary class="ha-help" style="cursor:pointer">나머지 ' + (help.length - 6) + '명 보기</summary><div class="ha-cards">' + help.slice(6).map(card).join('') + '</div></details>' : '') : '<p class="ha-say">지금 따로 살펴볼 신호가 있는 학생은 없어요.</p>')
    + '<h3>학생 전체</h3><div class="ha-row-ctl"><label>차례 <select id="ha-sort" class="ha-btn">' + Object.entries(SORTS).map(([k, v]) => '<option value="' + k + '"' + (k === st.sort ? ' selected' : '') + '>' + v[0] + '</option>').join('') + '</select></label><span class="ha-sub">이름을 누르면 학생 카드가 열려요. 최근 2주는 그 앞 2주와 비교해요.</span></div>'
    + '<div class="ha-scroll"><table class="ha-stack"><thead><tr><th>번호</th><th>이름</th><th>정답률</th><th>최근 2주</th><th>마지막</th><th>약한 단원</th><th>틀린 유형</th><th>신호</th></tr></thead><tbody>'
    + on.map(s => '<tr><td data-l="번호">' + s.num + '</td><td data-l="이름" style="white-space:nowrap">' + '<button type="button" class="ha-chip" data-stu="' + s.num + '"><b>' + E(s.name || s.num + '번') + '</b></button></td>'
        + '<td data-l="정답률" style="white-space:nowrap"><span><b>' + rate(s.rate) + '</b> <small class="ha-sub">' + s.n + '문제</small></span></td>'
        + '<td data-l="최근 2주" style="white-space:nowrap">' + trendText({rate: s.recentRate, prevRate: s.prevRate, diff: s.diff}) + '</td><td data-l="마지막" style="white-space:nowrap">' + ago(s.idle) + '</td>'
        + '<td data-l="약한 단원">' + (s.weak.length ? '<span>' + s.weak.map(w => '<span class="ha-chip">' + E(w.u) + ' ' + w.rate + '%</span>').join('') + '</span>' : '') + '</td><td data-l="틀린 유형">' + (s.types.length ? s.types.length + '개' : '') + '</td><td data-l="신호">' + (s.flags.length ? '<span>' + flagChips(s.flags) + '</span>' : '') + '</td></tr>').join('')
    + '</tbody></table></div>' + (off.length ? '<p class="ha-help" style="margin-top:10px">아직 안 한 학생 ' + off.length + '명: ' + E(off.map(s => s.name || s.num + '번').join(', ')) + '</p>' : '');
}
async function pickStudent(num){
  st.tab = 'students'; st.pick = String(num); st.twin = null;
  if(!st.detail[num] || st.detail[num].err){
    st.detail[num] = {loading: true}; render();
    try{ st.detail[num] = await ST().loadStudent(root, room(), num); }
    catch(e){ st.detail[num] = {err: e.message || String(e)}; }
  }
  render();
  const ov = document.getElementById('ha-ov'), b = ov && ov.querySelector('#ha-body');
  if(b){ if(b.getBoundingClientRect().top < 0) ov.scrollIntoView({block: 'start'}); const x = b.querySelector('[data-act=back]'); if(x) x.focus({preventScroll: true}); }
}
const report = num => { const d = st.detail[num] || {}; return H().studentReport(d.sum || st.sums[num], d.log, d.data, Date.now()); };
function studentCard(num){
  const d = st.detail[num] || {}, L = st.rep.students.filter(s => s.played), i = L.findIndex(s => String(s.num) === num);
  const side = (s, l) => s ? '<button type="button" class="ha-btn" data-stu="' + s.num + '">' + l.replace('#', E(s.name || s.num + '번')) + '</button>' : '';
  const nav = '<div class="ha-row-ctl"><button type="button" class="ha-btn" data-act="back">← 학생 전체</button><span style="margin-left:auto;display:flex;gap:6px">' + side(L[i - 1], '‹ #') + side(L[i + 1], '# ›') + '</span></div>';
  if(d.loading) return nav + '<div class="ha-empty" role="status">' + E(nameOf(num)) + ' 기록을 불러오는 중…</div>';
  if(d.err) return nav + '<div class="ha-empty" role="alert">불러오지 못했어요: ' + E(d.err) + '<br>' + stuBtn(num, '다시 불러오기') + '</div>';
  if(!st.sums[num]) return nav + '<div class="ha-empty">아직 기록이 없어요.</div>';
  const r = report(num), T = r.types.filter(t => t.need), done = r.types.length - T.length;
  return nav + '<div class="ha-card" style="margin-top:0"><h3 style="margin:0 0 8px;font-size:17px">' + num + '번 ' + E(nameOf(num)) + (r.nick ? ' <small class="ha-sub">게임 별명 ' + E(r.nick) + '</small>' : '') + '</h3>'
    + (r.flags.length ? '<div class="ha-say ha-flags" style="background:var(--coral-l)">' + r.flags.map(f => '<div>' + f.icon + ' <b>' + E(f.label) + '</b> — ' + E(f.detail) + '</div>').join('') + '</div>' : '')
    + tiles([[rate(r.rate), '정답률 (' + r.n + '문제)'], [trendText(r.trend), '최근 2주'], [r.sec == null ? '–' : r.sec + '초', '문제당 평균 시간'],
      [(r.part || 0) + '부 · Lv ' + (r.lv || 0), '게임 진도' + (r.round > 1 ? ' · ' + r.round + '회차' : '')], [ago(r.idle), '마지막으로 푼 날']])
    + '<h3>👯 틀린 수학 유형</h3>' + (T.length ? '<div class="ha-row-ctl">' + sheetCtl() + '<button type="button" class="ha-btn ha-go" data-act="sheet-one">🖨️ 이 학생 맞춤 학습지</button></div>' + T.slice(0, 6).map(t => typeRow(t, true)).join('') + (T.length > 6 ? '<details class="ha-more" data-u="more"' + (st.open.more ? ' open' : '') + '><summary class="ha-help" style="cursor:pointer;margin-top:8px">' + (T.length - 6) + '개 유형 더 보기</summary>' + T.slice(6).map(t => typeRow(t, true)).join('') + '</details>' : '') : '<p class="ha-help">지금 다시 연습할 수학 유형이 없어요.</p>')
    + (done > 0 ? '<p class="ha-help" style="margin-top:8px">잘 풀거나 다시 익힌 유형 ' + done + '개</p>' : '')
    + '<h3>단원별 정답률</h3>' + (r.strong.length ? '<p class="ha-help">잘하는 단원: ' + r.strong.map(u => '<span class="ha-chip good">' + E(u.u) + ' ' + u.rate + '%</span>').join('') + '</p>' : '') + unitBars(r.units, 5)
    + (r.tiers.length || r.boss.length ? '<div class="ha-two">' + (r.tiers.length ? '<div><h3>사냥터 난이도별</h3>' + r.tiers.map(t => '<span class="ha-chip">' + E(t.label) + ' ' + rate(t.rate) + ' (' + t.n + '문제)</span>').join('') + '</div>' : '')
      + (r.boss.length ? '<div><h3>보스 문제 별 단계별</h3>' + r.boss.map(t => '<span class="ha-chip">' + E(t.label) + ' ' + rate(t.rate) + ' (' + t.n + '문제)</span>').join('') + '</div>' : '') + '</div>' : '')
    + '<h3>주별 변화</h3>' + weekCharts(r.weeks)
    + (r.fast.n ? '<p class="ha-help">' + H().FAST + '초 안에 낸 답 ' + r.fast.n + '개 가운데 ' + r.fast.ok + '개를 맞혔어요(최근 300문제).</p>' : '')
    + '<h3>최근 틀린 문제</h3>' + (r.wrong.length ? '<div class="ha-scroll"><table class="ha-stack"><thead><tr><th>날짜</th><th>문제</th><th>정답</th><th>단원</th><th>걸린 시간</th></tr></thead><tbody>'
      + r.wrong.map(w => '<tr><td data-l="날짜" style="white-space:nowrap">' + E(String(w.d).slice(5).replace('-', '/')) + '</td><td data-l="문제"><span class="ha-q">' + math(w.q) + '</span></td><td data-l="정답"><b>' + math(w.a) + '</b></td><td data-l="단원">' + E(w.u) + '</td><td data-l="걸린 시간">' + (w.t || 0) + '초</td></tr>').join('') + '</tbody></table></div>'
      : '<p class="ha-help">' + (d.log ? '최근 틀린 문제가 없어요.' : '자세한 기록이 아직 없어요.') + '</p>')
    + '<h3>🤖 AI 해석</h3>' + aiBlock(st.ai['s' + num], 'ai-stu', '이 학생 해석 만들기', H().AI.studentSections)
    + '</div>';
}

/* ── 4. 기간별 변화 ── 막대(문제 수)와 선(정답률)은 축이 달라 두 그림으로 나눈다. 값은 그림에 바로 쓴다 */
function timeTab(r){
  const who = st.who && st.sums[st.who] ? st.who : '', now = Date.now(), one = who ? st.sums[who] : null;
  const weeks = H().weeks(one ? one.days : r.days, now, st.weeks), tr = one ? H().trend(one, now) : r.trend;
  if(!one) weeks.forEach(w => { const e = H().ymd(Date.parse(w.week + 'T00:00:00') + 7 * 864e5), s = new Set(); Object.entries(r.kidDays).forEach(([d, L]) => { if(d >= w.week && d < e) L.forEach(n => s.add(n)); }); w.kids = s.size; });
  const months = {}, um = one ? {} : r.um;
  (one ? [one] : Object.values(st.sums)).forEach(s => Object.entries(s.months || {}).forEach(([m, x]) => { const a = months[m] || (months[m] = {n: 0, ok: 0}); a.n += x.n || 0; a.ok += x.ok || 0; }));
  if(one) Object.entries(one.um || {}).forEach(([m, o]) => Object.entries(o).forEach(([u, x]) => { (um[u] = um[u] || {})[m] = x; }));
  const ml = Object.keys(months).sort().slice(-12), us = [...new Set(Object.values(um).flatMap(o => Object.keys(o)))].sort(), mon = m => Number(m.slice(5)) + '월';
  const say = tr.rate == null ? '최근 2주 동안 푼 문제가 없어요.' : tr.diff == null ? '최근 2주 정답률은 <b>' + tr.rate + '%</b>예요. 앞 기간의 문제가 적어서 비교하지 않았어요.'
    : '최근 2주 정답률은 <b>' + tr.rate + '%</b>로, 그 앞 2주(' + tr.prevRate + '%)' + (Math.abs(tr.diff) < 5 ? '와 비슷해요.' : '보다 ' + Math.abs(tr.diff) + '%p ' + (tr.diff > 0 ? '올랐어요.' : '내려갔어요.')) + (tr.prev.n > tr.recent.n * 2 ? ' 푼 문제는 ' + tr.prev.n + '개에서 ' + tr.recent.n + '개로 줄었어요.' : '');
  return '<div class="ha-row-ctl"><label>누구 <select id="ha-who" class="ha-btn"><option value="">반 전체</option>' + r.students.filter(s => s.played).map(s => '<option value="' + s.num + '"' + (s.num === who ? ' selected' : '') + '>' + s.num + '번 ' + E(s.name) + '</option>').join('') + '</select></label>'
    + '<label>기간 <select id="ha-weeks" class="ha-btn">' + [4, 8, 16].map(n => '<option value="' + n + '"' + (n === st.weeks ? ' selected' : '') + '>최근 ' + n + '주</option>').join('') + '</select></label>' + (who ? stuBtn(who, '카드 열기') : '') + '</div>'
    + '<p class="ha-say">' + say + '</p>' + weekCharts(weeks)
    + '<h3>수학 단원의 달별 정답률</h3><p class="ha-help">가르친 뒤 정답률이 올랐는지 볼 수 있어요. 5문제가 안 되는 칸은 흐리게 보여요.</p>'
    + (us.length ? '<div class="ha-scroll"><table><thead><tr><th>단원</th>' + us.map(m => '<th>' + mon(m) + '</th>').join('') + '</tr></thead><tbody>'
      + Object.entries(um).sort((a, b) => a[0].localeCompare(b[0], 'ko', {numeric: true})).map(([u, o]) => '<tr><td>' + E(u) + '</td>' + us.map(m => { const x = o[m]; return '<td style="white-space:nowrap' + (x && x[0] < 5 ? ';opacity:.55' : '') + '">' + (x ? '<b>' + (H().pct(x[1], x[0]) < LOW ? '▼ ' : '') + H().pct(x[1], x[0]) + '%</b> <small class="ha-sub">' + x[0] + '문제</small>' : '–') + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>'
      : '<p class="ha-help">학생이 용사를 다시 열면 여기부터 채워져요.</p>')
    + '<h3>달별 전체</h3><div class="ha-scroll"><table><thead><tr><th>달</th><th>푼 문제</th><th>정답률</th></tr></thead><tbody>'
    + (ml.length ? ml.map(m => '<tr><td>' + m.slice(0, 4) + '년 ' + mon(m) + '</td><td>' + months[m].n.toLocaleString() + '</td><td>' + rate(H().pct(months[m].ok, months[m].n)) + '</td></tr>').join('') : '<tr><td colspan="3">아직 없어요</td></tr>')
    + '</tbody></table></div>';
}
function weekCharts(weeks){
  const lab = w => w.week.slice(5).replace('-', '/').replace(/^0/, ''), kids = weeks.some(w => w.kids != null);
  return '<div class="ha-two"><div><h4>한 주에 푼 문제 수</h4>' + chart(weeks.map(w => ({x: lab(w), y: w.n})), 'bar') + '</div>'
    + '<div><h4>정답률(%) · 점선은 60%</h4>' + chart(weeks.map(w => ({x: lab(w), y: w.rate})), 'line') + '</div></div>'
    + '<details style="margin-top:4px"><summary class="ha-help" style="cursor:pointer">표로 보기 (날짜는 그 주 월요일)</summary><table><thead><tr><th>주</th><th>푼 문제</th><th>정답률</th>' + (kids ? '<th>푼 학생</th>' : '') + '</tr></thead><tbody>'
    + weeks.map(w => '<tr><td>' + lab(w) + '</td><td>' + w.n.toLocaleString() + '</td><td>' + rate(w.rate) + '</td>' + (kids ? '<td>' + w.kids + '명</td>' : '') + '</tr>').join('') + '</tbody></table></details>';
}
/* 작은 SVG 그림 — 한 계열·한 축 */
function chart(pts, kind){
  const W = 360, Hh = 170, L = 28, B = 22, T = 18, R = 8, n = pts.length, line = kind === 'line';
  const top = line ? 100 : Math.ceil(Math.max(5, ...pts.map(p => p.y || 0)) / 10) * 10, step = n > 10 ? 2 : 1;
  const X = i => L + (W - L - R) * (i + 0.5) / n, Y = v => T + (Hh - T - B) * (1 - v / top);
  const tx = (x, y, t, a, c) => '<text x="' + x + '" y="' + y + '" font-size="10" text-anchor="' + (a || 'middle') + '" fill="' + (c || '#6b6760') + '">' + t + '</text>';
  const grid = [0, top / 2, top].map(v => '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="rgba(26,71,42,.10)"/>' + tx(L - 4, Y(v) + 3, Math.round(v), 'end')).join('');
  const show = i => (n - 1 - i) % step === 0, xl = pts.map((p, i) => show(i) ? tx(X(i), Hh - 6, E(p.x)) : '').join('');
  let marks = '';
  if(!line){
    const bw = Math.min(26, (W - L - R) / n - 5);
    marks = pts.map((p, i) => '<rect x="' + (X(i) - bw / 2) + '" y="' + Y(p.y || 0) + '" width="' + bw + '" height="' + (Hh - B - Y(p.y || 0)) + '" rx="3" fill="#2d7a47"/>' + (p.y && show(i) ? tx(X(i), Y(p.y) - 4, p.y, '', '#111008') : '')).join('');
  }else{
    let path = '', pen = false;
    pts.forEach((p, i) => { if(p.y == null){ pen = false; return; } path += (pen ? 'L' : 'M') + X(i) + ' ' + Y(p.y); pen = true; });
    marks = '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(LOW) + '" y2="' + Y(LOW) + '" stroke="#6b6760" stroke-dasharray="3 3"/><path d="' + path + '" fill="none" stroke="#1a5fa8" stroke-width="2"/>'
      + pts.map((p, i) => p.y == null ? '' : '<circle cx="' + X(i) + '" cy="' + Y(p.y) + '" r="4" fill="#1a5fa8" stroke="#fbfaf7" stroke-width="2"/>' + (show(i) ? tx(X(i), Y(p.y) - 8, p.y, '', '#111008') : '')).join('');
  }
  return '<div class="ha-chart"><svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="' + (line ? '주별 정답률: ' : '주별 푼 문제 수: ') + E(pts.map(p => p.x + ' ' + (p.y == null ? '없음' : p.y)).join(', ')) + '">' + grid + marks + xl + '</svg></div>';
}

/* ── 5. AI 해석 ── */
const aiKey = () => 'ha-ai:' + room();
function aiLoad(){ try{ return JSON.parse(root.sessionStorage.getItem(aiKey())) || {}; }catch(e){ return {}; } }
function aiSave(){ try{ root.sessionStorage.setItem(aiKey(), JSON.stringify(Object.fromEntries(Object.entries(st.ai).filter(([, v]) => v.value)))); }catch(e){} }
function aiTab(r){
  return '<p class="ha-say">앱이 계산한 정답률·틀린 유형·주별 변화를 AI가 읽고, <b>먼저 다룰 단원과 다음 수업 제안</b>을 써요. 문장마다 근거가 된 기록을 함께 보여 주니 확인하고 쓰세요.</p>'
    + aiBlock(st.ai.cls, 'ai-class', '반 전체 해석 만들기', H().AI.sections)
    + '<p class="ha-help" style="margin-top:14px">🔒 학생은 「학생 03」처럼 번호로만 보내고 이름과 게임 별명은 보내지 않아요. 결과는 이 창을 닫으면 사라져요. 학생 한 명의 해석은 「학생별 진단」의 학생 카드에서 만들 수 있어요.</p>';
}
const factText = f => { const v = f.value || {}, a = [];
  if(v.정답률 != null) a.push('정답률 ' + v.정답률 + '%'); if(v.문제수 || v.푼문제) a.push((v.문제수 || v.푼문제) + '문제'); if(v.아직못익힌학생수) a.push('어려워하는 학생 ' + v.아직못익힌학생수 + '명');
  if(v.문제) a.push('「' + String(v.문제).replace(/^계산해 보세요\.\s*/, '').replace(/\s+/g, ' ').slice(0, 40) + '」 ' + (v.틀린학생수 ? v.틀린학생수 + '명 틀림' : ''));
  const sig = Array.isArray(v) ? v : v.신호; if(sig && sig.length) a.push(sig.join(', '));
  return f.label + (a.length ? ' (' + a.join(' · ') + ')' : ''); };
function aiBlock(res, act, label, sections){
  const busy = st.busy === act, has = res && res.value;
  let out = '<div class="ha-row-ctl"><button type="button" class="ha-btn ha-go" data-act="' + act + '"' + (st.busy ? ' disabled' : '') + '>' + (busy ? '해석하는 중… (1분쯤 걸려요)' : has ? '다시 만들기' : label) + '</button>'
    + (has ? '<button type="button" class="ha-btn" data-act="' + act + '-copy">📋 글 복사</button><span class="ha-sub">' + E(res.at || '') + '에 만듦</span>' : '') + '</div>';
  if(res && res.err) out += '<p class="ha-say" role="alert" style="background:var(--coral-l)">만들지 못했어요. ' + E(res.err) + (has ? ' 아래는 앞에서 만든 해석이에요.' : '') + '</p>';
  if(has){
    const F = new Map((res.facts || []).map(f => [f.id, f])), nm = t => H().AI.named(t, st.roster);
    out += '<div class="ha-ai">' + Object.entries(sections).map(([k, s]) => (res.value[k] || []).length
      ? '<h3>' + E(s.label) + '</h3>' + res.value[k].map(x => '<p>' + E(nm(x.text)) + '</p><div class="ha-ev">근거: ' + E(nm((x.evidenceIds || []).map(id => F.has(id) ? factText(F.get(id)) : '').filter(Boolean).join(' / '))) + '</div>').join('') : '').join('')
      + (res.dropped ? '<p class="ha-help">기록에 없는 숫자를 말하거나 근거가 없는 문장 ' + res.dropped + '개는 뺐어요.</p>' : '') + '</div>';
  }
  return out;
}
async function runAI(scope){
  const A = H().AI, k = scope === 'class' ? 'cls' : 's' + st.pick, act = scope === 'class' ? 'ai-class' : 'ai-stu';
  if(st.busy) return;
  const packet = scope === 'class' ? A.classPacket(st.rep) : A.studentPacket(report(st.pick));
  st.busy = act; render();
  try{
    const m = typeof root.aiMasker === 'function' ? root.aiMasker(null) : null;   // 문제 글에 혹시 들어간 이름까지 가린다
    const mp = m ? m.maskDeep(packet) : packet;
    const raw = await root.callTeachAI(A.prompt(mp), {temperature: 0.2, maxTokens: 8192, json: true, responseSchema: A.schema(mp), continueOnLength: false, timeoutMs: 150000, privacy: m || undefined});
    const v = A.validate(raw, mp), d = new Date();
    st.ai[k] = {value: v, dropped: v.dropped, facts: mp.facts,   // 가명 그대로 두고 보여 줄 때만 이름으로(named)
       at: (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0')};
    aiSave();
  }catch(e){ st.ai[k] = Object.assign({}, st.ai[k], {err: e.message || String(e)}); }
  st.busy = ''; render();
}
async function copyAI(k, sections){
  const v = st.ai[k].value, t = Object.entries(sections).filter(([id]) => (v[id] || []).length).map(([id, s]) => '[' + s.label + ']\n' + v[id].map(x => '- ' + H().AI.named(x.text, st.roster)).join('\n')).join('\n\n');
  try{ await root.navigator.clipboard.writeText(t); toast('📋 복사했어요'); }catch(e){ toast('⚠️ 복사하지 못했어요'); }
}

function csv(){
  const r = st.rep; if(!r) return;
  const q = v => '"' + String(v == null ? '' : v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"';
  const lines = [['번호', '이름', '게임 별명', '진도(부)', '레벨', '푼 문제', '맞힌 문제', '정답률(%)', '최근 2주(%)', '그 앞 2주(%)', '마지막', '약한 단원', '틀린 수학 유형', '신호'].map(q).join(',')];
  r.students.forEach(s => lines.push([s.num, s.name, s.nick || '', s.part || '', s.lv || '', s.n || 0, s.ok || 0, s.rate == null ? '' : s.rate, s.recentRate == null ? '' : s.recentRate,
    s.prevRate == null ? '' : s.prevRate, s.last || '', (s.weak || []).map(w => w.u + ' ' + w.rate + '%').join(' / '), (s.types || []).map(t => t.label).join(' / '), (s.flags || []).map(f => f.label).join(' / ')].map(q).join(',')));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], {type: 'text/csv'}));
  a.download = '용사_학습분석_' + H().ymd(Date.now()) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function act(a){
  if(a === 'close') return close();
  if(a === 'reload') return reload();
  if(a === 'csv') return csv();
  if(a === 'print') return printView();
  if(a === 'back'){ st.pick = null; st.twin = null; return render(); }
  if(a === 'twin-new'){ makeTwin(); return render(); }
  if(a === 'twin-print') return printTwin();
  if(a === 'sheet-all') return printSheets(st.rep.students.filter(s => s.played && s.types.length));
  if(a === 'sheet-one') return printSheets([{num: st.pick, name: nameOf(st.pick), types: report(st.pick).types.filter(t => t.need)}]);
  if(a === 'ai-class') return runAI('class');
  if(a === 'ai-stu') return runAI('student');
  if(a === 'ai-class-copy') return copyAI('cls', H().AI.sections);
  if(a === 'ai-stu-copy') return copyAI('s' + st.pick, H().AI.studentSections);
}

root.TeskHeroAnalysis = {open, mount, close, reload, _state: st};
})(window);
