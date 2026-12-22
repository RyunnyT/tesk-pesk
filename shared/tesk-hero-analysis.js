/* 📊 「내가 용사일까?」 학습 분석 (교사 전용 창) — Tesk 대시보드 「📱 학생 Pesk 메뉴」의 용사 상자에서 연다.
   · 반 전체: 서버 hero-log 문서들의 sum 만 읽는다(학생 수만큼 읽기 한 번). 학생 카드를 열면 그 학생 원본(hero-log·hero-data)을 한 번 더 읽는다.
   · 계산은 shared/hero-analytics.js, 서버는 shared/pesk-hero-store.js. 실명은 명렬표(tesk-students)에서 붙이고 서버에는 번호만 있다.
   · AI 해석: 학생은 '학생 03' 가명으로만 보내고(이름·게임 별명 안 보냄), 근거 없는 문장은 버린다. 결과는 새로고침하면 사라진다.
   쓰는 교사 화면 전역: load, escHtml, showToast, callTeachAI, aiMasker, window._db·_fs* */
(function(root){
'use strict';
const H = () => root.HeroAnalytics, ST = () => root.PeskHeroStore;
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const st = {tab: 'class', sums: null, rep: null, roster: [], loadedAt: 0, pick: null, detail: {}, ai: {}, busy: '', who: ''};
const TABS = [['class', '🔻 단원별 반 약점'], ['students', '🧑‍🎓 학생별 진단'], ['time', '📈 기간별 변화'], ['ai', '🤖 AI 해석']];
const LOW = 60;

function css(){
  if(document.getElementById('ha-style')) return;
  const s = document.createElement('style');
  s.id = 'ha-style';
  s.textContent = `
#ha-ov{position:fixed;inset:0;z-index:9000;background:rgba(17,16,8,.35);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto}
#ha-ov .ha-win{background:#fbfaf7;border-radius:16px;box-shadow:var(--shadow-lg);width:min(1100px,100%);padding:18px 20px 24px;color:var(--text)}
#ha-ov .ha-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}
#ha-ov .ha-head h2{font-size:18px;margin:0}
#ha-ov .ha-sub{font-size:12px;color:var(--sub)}
#ha-ov .ha-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 14px}
#ha-ov .ha-tab{border:1px solid var(--border);background:#fff;border-radius:99px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}
#ha-ov .ha-tab[aria-selected=true]{background:var(--tesk);color:#fff;border-color:var(--tesk)}
#ha-ov .ha-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;margin-bottom:14px}
#ha-ov .ha-tile{background:#fff;border:1px solid var(--border);border-radius:12px;padding:10px 12px}
#ha-ov .ha-tile b{display:block;font-size:22px;font-variant-numeric:tabular-nums}
#ha-ov .ha-tile small{color:var(--sub);font-size:11.5px}
#ha-ov h3{font-size:14px;margin:16px 0 6px}
#ha-ov .ha-help{font-size:11.5px;color:var(--sub);margin:0 0 6px}
#ha-ov table{width:100%;border-collapse:collapse;font-size:12.5px}
#ha-ov th{text-align:left;font-weight:600;color:var(--sub);padding:5px 6px;border-bottom:1px solid var(--border);font-size:11.5px;white-space:nowrap}
#ha-ov td{padding:5px 6px;border-bottom:1px solid var(--border);vertical-align:top}
#ha-ov tr.ha-row{cursor:pointer}
#ha-ov tr.ha-row:hover td{background:var(--tesk-xl)}
#ha-ov .ha-bar{display:grid;grid-template-columns:minmax(120px,220px) 1fr 92px;gap:8px;align-items:center;font-size:12.5px;padding:3px 0}
#ha-ov .ha-track{position:relative;height:14px;background:var(--surface);border-radius:4px}
#ha-ov .ha-fill{position:absolute;left:0;top:0;bottom:0;background:var(--tesk-m);border-radius:0 4px 4px 0}
#ha-ov .ha-fill.low{background:var(--coral)}
#ha-ov .ha-goal{position:absolute;top:-2px;bottom:-2px;width:0;border-left:1px dashed var(--sub)}
#ha-ov .ha-chip{display:inline-block;font-size:11.5px;padding:2px 8px;border-radius:99px;border:1px solid var(--border);background:#fff;margin:1px 3px 1px 0;white-space:nowrap}
#ha-ov .ha-chip.warn{background:var(--coral-l);border-color:rgba(217,79,42,.35)}
#ha-ov .ha-chip.good{background:var(--tesk-l)}
#ha-ov .ha-card{background:#fff;border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-top:10px}
#ha-ov .ha-chart{position:relative}
#ha-ov .ha-chart svg{display:block;width:100%;height:auto;overflow:visible}
#ha-ov .ha-tip{position:absolute;pointer-events:none;background:#111008;color:#fff;font-size:12px;padding:4px 8px;border-radius:6px;white-space:nowrap;transform:translate(-50%,-110%);display:none}
#ha-ov .ha-ai p{margin:4px 0 10px;line-height:1.7;font-size:13px}
#ha-ov .ha-btn{border:1px solid var(--border);background:#fff;border-radius:10px;padding:6px 12px;font:inherit;font-size:12.5px;cursor:pointer}
#ha-ov .ha-btn.main{background:var(--tesk);color:#fff;border-color:var(--tesk)}
#ha-ov .ha-btn[disabled]{opacity:.5;cursor:default}
#ha-ov .ha-empty{padding:30px;text-align:center;color:var(--sub)}
#ha-ov.ha-inline{position:static;inset:auto;z-index:auto;background:none;padding:0;display:block;overflow:visible}
#ha-ov.ha-inline .ha-win{box-shadow:none;width:100%;padding:4px 0 0;background:transparent}
#ha-ov.ha-inline [data-act=close]{display:none}
#ha-ov.ha-inline .ha-head h2{font-size:16px}
@media print{body>*:not(#ha-ov){display:none!important}#ha-ov{position:static;background:none;padding:0}#ha-ov .ha-tabs,#ha-ov .ha-btn{display:none}}`;
  document.head.appendChild(s);
}

const room = () => st.roomArg || root.TESK_ROOM;   // 교사 화면의 TESK_ROOM 은 const 라 window 에 없어서 open() 으로 받는다
const rosterNow = () => ((typeof root.load === 'function' ? root.load('tesk-students', []) : root.students) || []).slice().sort((a, b) => Number(a.num) - Number(b.num));
const nameOf = num => { const s = st.roster.find(x => String(x.num) === String(num)); return s && s.name ? s.name : num + '번'; };
const rate = v => v == null ? '–' : v + '%';
const tip = s => ' title="' + E(s) + '"';

async function open(tab, roomId){
  css();
  if(tab) st.tab = tab;
  if(roomId) st.roomArg = roomId;
  let ov = document.getElementById('ha-ov');
  if(!ov){
    ov = document.createElement('div');
    ov.id = 'ha-ov';
    ov.addEventListener('click', e => { if(e.target === ov) close(); });
    document.body.appendChild(ov);
    document.addEventListener('keydown', esc);
  }
  if(!st.sums || st.room !== room()) await reload(); else render();
}
function esc(e){ if(e.key === 'Escape') close(); }
/* 페이지 안에 붙여 보기 (교사 화면 「모험 학습 → 🗡️ 용사 학습」 탭). 팝업과 같은 내용을 el 안에 그린다 (2026-12-17) */
async function mount(el, roomId){
  if(!el) return;
  css();
  if(roomId) st.roomArg = roomId;
  let ov = document.getElementById('ha-ov');
  if(ov && !ov.classList.contains('ha-inline')) close();
  ov = document.getElementById('ha-ov');
  if(!ov){ ov = document.createElement('div'); ov.id = 'ha-ov'; ov.className = 'ha-inline'; }
  if(ov.parentNode !== el){ el.innerHTML = ''; el.appendChild(ov); }
  if(!st.sums || st.room !== room()) await reload(); else render();
}
function close(){ const ov = document.getElementById('ha-ov'); if(ov) ov.remove(); document.removeEventListener('keydown', esc); }

async function reload(){
  st.busy = 'load'; render();
  try{
    if(!ST() || !root._db) throw new Error('서버에 연결되지 않았어요.');
    st.sums = await ST().loadClass(root, room());
    st.room = room(); st.loadedAt = Date.now(); st.detail = {}; st.ai = {};
    st.roster = rosterNow();
    st.rep = H().classReport(st.sums, st.roster, Date.now());
    st.err = '';
  }catch(e){ st.err = e.message || String(e); }
  st.busy = ''; render();
}

function render(){
  const ov = document.getElementById('ha-ov');
  if(!ov) return;
  const t = st.loadedAt ? new Date(st.loadedAt) : null;
  ov.innerHTML = '<div class="ha-win" role="dialog" aria-label="용사 학습 분석">'
    + '<div class="ha-head"><h2>📊 「내가 용사일까?」 학습 분석</h2>'
    + '<span class="ha-sub">' + (t ? '불러온 때 ' + t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0') : '') + '</span>'
    + '<span style="margin-left:auto;display:flex;gap:6px;">'
    + '<button class="ha-btn" data-act="reload"' + (st.busy ? ' disabled' : '') + '>↻ 새로 불러오기</button>'
    + '<button class="ha-btn" data-act="csv"' + (st.rep ? '' : ' disabled') + '>CSV 내려받기</button>'
    + '<button class="ha-btn" data-act="print"' + (st.rep ? '' : ' disabled') + '>인쇄</button>'
    + '<button class="ha-btn" data-act="close" aria-label="닫기">✕</button></span></div>'
    + '<div class="ha-tabs" role="tablist">' + TABS.map(([k, l]) => '<button class="ha-tab" role="tab" data-tab="' + k + '" aria-selected="' + (k === st.tab) + '">' + l + '</button>').join('') + '</div>'
    + '<div id="ha-body">' + body() + '</div></div>';
  ov.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { st.tab = b.dataset.tab; if(st.tab !== 'students') st.pick = null; render(); }; });
  ov.querySelectorAll('[data-act]').forEach(b => { b.onclick = () => act(b.dataset.act, b); });
  ov.querySelectorAll('[data-stu]').forEach(b => { b.onclick = () => pickStudent(b.dataset.stu); });
  const sel = ov.querySelector('#ha-who');
  if(sel) sel.onchange = () => { st.who = sel.value; render(); };
  bindCharts(ov);
}

function body(){
  if(st.busy === 'load') return '<div class="ha-empty">불러오는 중…</div>';
  if(st.err) return '<div class="ha-empty">불러오지 못했어요: ' + E(st.err) + '</div>';
  const r = st.rep;
  if(!r) return '';
  if(!r.played) return '<div class="ha-empty">아직 서버에 올라온 기록이 없어요.<br><small>학생이 Pesk 「🗡️ 용사(베타)」를 열면 진행과 학습 기록이 자동으로 올라와요.</small></div>';
  if(st.tab === 'class') return classTab(r);
  if(st.tab === 'students') return st.pick ? studentCard(st.pick) : studentsTab(r);
  if(st.tab === 'time') return timeTab(r);
  return aiTab(r);
}

/* ── 공통 조각 ── */
function tiles(list){ return '<div class="ha-tiles">' + list.map(([v, l, d]) => '<div class="ha-tile"' + (d ? tip(d) : '') + '><b>' + v + '</b><small>' + l + '</small></div>').join('') + '</div>'; }
function trendText(tr){
  if(!tr || tr.rate == null) return '–';
  if(tr.prevRate == null || tr.diff == null) return tr.rate + '%';
  return tr.rate + '% ' + (tr.diff > 0 ? '↗ +' + tr.diff : tr.diff < 0 ? '↘ ' + tr.diff : '→ 0');
}
/* 단원 막대(정답률). 60% 아래는 ▼ 표시 + 다른 색(색만으로 구분하지 않음) */
function unitBars(units, minN){
  if(!units.length) return '<p class="ha-help">아직 단원 기록이 없어요.</p>';
  return units.map(u => {
    const low = u.rate < LOW, thin = u.n < minN;
    return '<div class="ha-bar"' + tip(u.u + ' · ' + u.n + '문제 중 ' + u.ok + '개 맞힘' + (u.kids ? ' · ' + u.kids + '명' : '') + (u.sec != null ? ' · 평균 ' + u.sec + '초' : '')) + '>'
      + '<span>' + (low ? '▼ ' : '') + E(u.u) + (thin ? ' <small style="color:var(--sub)">(문제 적음)</small>' : '') + '</span>'
      + '<span class="ha-track"><span class="ha-fill' + (low ? ' low' : '') + '" style="width:' + Math.max(1, u.rate) + '%"></span><span class="ha-goal" style="left:' + LOW + '%"></span></span>'
      + '<span style="font-variant-numeric:tabular-nums"><b>' + u.rate + '%</b> <small style="color:var(--sub)">' + u.n + '문제</small></span></div>';
  }).join('');
}
function flagChips(flags){ return flags.map(f => '<span class="ha-chip warn"' + tip(f.detail) + '>' + f.icon + ' ' + E(f.label) + '</span>').join(''); }

/* ── 1. 단원별 반 약점 ── */
function classTab(r){
  return tiles([
      [r.played + ' / ' + r.total + '명', '해 본 학생'],
      [r.n.toLocaleString(), '푼 문제 (반 전체)'],
      [rate(r.rate), '반 정답률'],
      [trendText(r.trend), '최근 2주 정답률', '그 앞 2주와 비교 (두 기간 모두 10문제 이상일 때)'],
      [r.help.length + '명', '도움이 필요한 신호']])
    + '<h3>단원·유형별 반 정답률</h3><p class="ha-help">정답률이 낮은 단원부터. ▼ = 60% 아래 · 점선 = 60% · 반 전체 10문제가 안 되는 단원은 (문제 적음)으로 표시해요.</p>'
    + unitBars(r.units, H().LIMIT.classUnitMin)
    + '<h3>반에서 자주 틀린 문제</h3><p class="ha-help">학생마다 아직 다시 맞히지 못한 문제를 모았어요. 여러 학생이 같이 틀린 문제부터.</p>'
    + (r.miss.length ? '<div style="overflow-x:auto"><table><thead><tr><th>문제</th><th>정답</th><th>단원</th><th>틀린 학생</th></tr></thead><tbody>'
      + r.miss.map(m => '<tr><td>' + E(m.q) + '</td><td>' + E(m.a) + '</td><td>' + E(m.u) + '</td><td>' + m.kids + '명 <small style="color:var(--sub)">' + E(m.who.map(nameOf).join(', ')) + '</small></td></tr>').join('')
      + '</tbody></table></div>' : '<p class="ha-help">아직 없어요.</p>');
}

/* ── 2. 학생별 진단 ── */
function studentsTab(r){
  const rows = r.students;
  return (r.help.length ? '<h3>먼저 살펴볼 학생</h3><p class="ha-help">신호에 마우스를 올리면 까닭이 보여요. 누르면 학생 카드가 열려요.</p><div>'
      + r.help.map(s => '<button class="ha-btn" data-stu="' + s.num + '" style="margin:2px 4px 2px 0">' + E(nameOf(s.num)) + ' ' + s.flags.map(f => f.icon).join('') + '</button>').join('') + '</div>' : '')
    + '<h3>학생 전체</h3><p class="ha-help">줄을 누르면 학생 카드. 최근 2주 = 최근 14일 정답률과 그 앞 14일 비교.</p>'
    + '<div style="overflow-x:auto"><table><thead><tr><th>번호</th><th>이름</th><th>진도</th><th>푼 문제</th><th>정답률</th><th>최근 2주</th><th>마지막</th><th>약한 단원</th><th>신호</th></tr></thead><tbody>'
    + rows.map(s => s.played
      ? '<tr class="ha-row" data-stu="' + s.num + '"><td>' + s.num + '</td><td>' + E(s.name) + (s.nick ? ' <small style="color:var(--sub)">(' + E(s.nick) + ')</small>' : '') + '</td>'
        + '<td>' + (s.part ? s.part + '부' : '–') + ' · Lv ' + (s.lv || 0) + '</td><td>' + s.n + '</td><td>' + rate(s.rate) + '</td>'
        + '<td style="white-space:nowrap">' + trendText({rate: s.recentRate, prevRate: s.prevRate, diff: s.diff}) + '</td><td style="white-space:nowrap">' + (s.idle == null ? '–' : s.idle === 0 ? '오늘' : s.idle + '일 전') + '</td>'
        + '<td>' + s.weak.map(w => '<span class="ha-chip">' + E(w.u) + ' ' + w.rate + '%</span>').join('') + '</td><td>' + flagChips(s.flags) + '</td></tr>'
      : '<tr><td>' + s.num + '</td><td>' + E(s.name) + '</td><td colspan="7"><small style="color:var(--sub)">아직 안 함</small></td></tr>').join('')
    + '</tbody></table></div>';
}
async function pickStudent(num){
  st.tab = 'students'; st.pick = String(num);
  if(!st.detail[num]){
    st.detail[num] = {loading: true}; render();
    try{ st.detail[num] = await ST().loadStudent(root, room(), num); }
    catch(e){ st.detail[num] = {err: e.message || String(e)}; }
  }
  render();
}
function studentCard(num){
  const d = st.detail[num] || {}, sum = st.sums[num];
  const back = '<button class="ha-btn" data-act="back">← 학생 전체</button> ';
  if(d.loading) return back + '<div class="ha-empty">' + E(nameOf(num)) + ' 기록을 불러오는 중…</div>';
  if(d.err) return back + '<div class="ha-empty">불러오지 못했어요: ' + E(d.err) + '</div>';
  const r = H().studentReport(d.sum || sum, d.log, d.data, Date.now());
  const ai = st.ai['s' + num];
  return back + '<div class="ha-card"><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><h3 style="margin:0">' + num + '번 ' + E(nameOf(num)) + '</h3>'
    + (r.nick ? '<small style="color:var(--sub)">게임 별명 ' + E(r.nick) + '</small>' : '') + flagChips(r.flags) + '</div>'
    + tiles([[rate(r.rate), '정답률 (' + r.n + '문제)'], [r.sec == null ? '–' : r.sec + '초', '문제당 평균 시간'], [trendText(r.trend), '최근 2주 정답률'],
      [(r.part || 0) + '부 · Lv ' + (r.lv || 0), '진도' + (r.round > 1 ? ' · ' + r.round + '회차' : '')], [r.idle == null ? '–' : r.idle === 0 ? '오늘' : r.idle + '일 전', '마지막으로 푼 날']])
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><h3>강한 단원</h3>' + (r.strong.length ? r.strong.map(u => '<span class="ha-chip good">' + E(u.u) + ' ' + u.rate + '% <small>(' + u.n + ')</small></span>').join('') : '<p class="ha-help">80% 넘는 단원이 아직 없어요(5문제 이상).</p>') + '</div>'
    + '<div><h3>약한 단원</h3>' + (r.weak.length ? r.weak.map(u => '<span class="ha-chip warn">▼ ' + E(u.u) + ' ' + u.rate + '% <small>(' + u.n + ')</small></span>').join('') : '<p class="ha-help">60% 아래 단원이 없어요(5문제 이상).</p>') + '</div></div>'
    + '<h3>단원별 정답률</h3>' + unitBars(r.units, 5)
    + (r.tiers.length ? '<h3>사냥터 난이도별</h3>' + r.tiers.map(t => '<span class="ha-chip">' + E(t.label) + ' ' + rate(t.rate) + ' <small>(' + t.n + ')</small></span>').join('') : '')
    + (r.boss.length ? '<h3>보스 문제 별 단계별</h3>' + r.boss.map(t => '<span class="ha-chip">' + E(t.label) + ' ' + rate(t.rate) + ' <small>(' + t.n + ')</small></span>').join('') : '')
    + '<h3>주별 변화</h3>' + weekCharts(r.weeks, 'stu' + num)
    + (r.fast.n ? '<p class="ha-help">' + H().FAST + '초 안에 낸 답 ' + r.fast.n + '개 중 ' + r.fast.ok + '개 맞힘 (최근 300문제 안에서)</p>' : '')
    + '<h3>최근 틀린 문제</h3>' + (r.wrong.length ? '<div style="overflow-x:auto"><table><thead><tr><th>날짜</th><th>단원</th><th>문제</th><th>정답</th><th>걸린 시간</th></tr></thead><tbody>'
      + r.wrong.map(w => '<tr><td>' + E(w.d) + '</td><td>' + E(w.u) + '</td><td>' + E(w.q) + '</td><td>' + E(w.a) + '</td><td>' + (w.t || 0) + '초</td></tr>').join('') + '</tbody></table></div>'
      : '<p class="ha-help">' + (d.log ? '최근 틀린 문제가 없어요.' : '원본 기록이 아직 없어요.') + '</p>')
    + '<h3>🤖 AI 해석</h3>' + aiBlock(ai, 'ai-stu', '이 학생 해석 만들기', H().AI.studentSections)
    + '</div>';
}

/* ── 3. 기간별 변화 ── 막대(문제 수)와 선(정답률)은 축이 달라 두 그림으로 나눈다 */
function timeTab(r){
  const who = st.who && st.sums[st.who] ? st.who : '';
  const weeks = who ? H().weeks(st.sums[who].days, Date.now(), 8) : r.weeks;
  const months = {};
  Object.entries(st.sums).forEach(([num, s]) => { if(who && num !== who) return; Object.entries(s.months || {}).forEach(([m, x]) => { const a = months[m] || (months[m] = {n: 0, ok: 0}); a.n += x.n || 0; a.ok += x.ok || 0; }); });
  const ml = Object.keys(months).sort().slice(-12);
  return '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><label class="ha-help" for="ha-who" style="margin:0">보기</label>'
    + '<select id="ha-who" class="ha-btn"><option value="">반 전체</option>' + r.students.filter(s => s.played).map(s => '<option value="' + s.num + '"' + (s.num === who ? ' selected' : '') + '>' + s.num + '번 ' + E(s.name) + '</option>').join('') + '</select></div>'
    + '<h3>최근 8주 (' + (who ? E(nameOf(who)) : '반 전체') + ')</h3>' + weekCharts(weeks, 'time')
    + '<h3>달별</h3><div style="overflow-x:auto"><table><thead><tr><th>달</th><th>푼 문제</th><th>정답률</th></tr></thead><tbody>'
    + (ml.length ? ml.map(m => '<tr><td>' + m + '</td><td>' + months[m].n + '</td><td>' + rate(H().pct(months[m].ok, months[m].n)) + '</td></tr>').join('') : '<tr><td colspan="3">아직 없어요</td></tr>')
    + '</tbody></table></div>';
}
function weekCharts(weeks, id){
  const lab = w => w.week.slice(5).replace('-', '/') + '주';
  return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px">'
    + '<div><div class="ha-help">푼 문제 수</div>' + chart(weeks.map(w => ({x: lab(w), y: w.n, tip: lab(w) + ' · ' + w.n + '문제'})), id + '-n', 'bar') + '</div>'
    + '<div><div class="ha-help">정답률 (%) · 점선 60%</div>' + chart(weeks.map(w => ({x: lab(w), y: w.rate, tip: lab(w) + ' · ' + (w.rate == null ? '기록 없음' : w.rate + '% (' + w.n + '문제)')})), id + '-r', 'line') + '</div></div>'
    + '<details style="margin-top:4px"><summary class="ha-help" style="cursor:pointer">표로 보기</summary><table><thead><tr><th>주(월요일)</th><th>푼 문제</th><th>정답률</th></tr></thead><tbody>'
    + weeks.map(w => '<tr><td>' + w.week + '</td><td>' + w.n + '</td><td>' + rate(w.rate) + '</td></tr>').join('') + '</tbody></table></details>';
}
/* 작은 SVG 그림 — 한 계열·한 축, 마우스를 올리면 값 */
function chart(pts, id, kind){
  const W = 360, Hh = 150, L = 30, B = 22, T = 8, R = 6, n = pts.length;
  const max = kind === 'line' ? 100 : Math.max(5, ...pts.map(p => p.y || 0));
  const top = kind === 'line' ? 100 : Math.ceil(max / 10) * 10;   // 눈금 0·중간·끝이 깔끔한 수가 되게
  const X = i => L + (W - L - R) * (i + 0.5) / n, Y = v => T + (Hh - T - B) * (1 - v / top);
  const grid = [0, top / 2, top].map(v => '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="rgba(26,71,42,.10)"/><text x="' + (L - 4) + '" y="' + (Y(v) + 3) + '" font-size="9" text-anchor="end" fill="#6b6760">' + Math.round(v) + '</text>').join('');
  const xl = pts.map((p, i) => (i % 2 === n % 2 ? '' : '') + '<text x="' + X(i) + '" y="' + (Hh - 6) + '" font-size="9" text-anchor="middle" fill="#6b6760">' + E(p.x) + '</text>').join('');
  let marks = '';
  if(kind === 'bar'){
    const bw = Math.min(26, (W - L - R) / n - 6);
    marks = pts.map((p, i) => { const h = (Hh - T - B) * (p.y || 0) / top; return '<rect x="' + (X(i) - bw / 2) + '" y="' + (Hh - B - h) + '" width="' + bw + '" height="' + Math.max(0, h) + '" rx="3" fill="#2d7a47"/>'; }).join('');
  }else{
    marks = '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(LOW) + '" y2="' + Y(LOW) + '" stroke="#6b6760" stroke-dasharray="3 3"/>';
    let path = '', pen = false;
    pts.forEach((p, i) => { if(p.y == null){ pen = false; return; } path += (pen ? 'L' : 'M') + X(i) + ' ' + Y(p.y); pen = true; });
    marks += '<path d="' + path + '" fill="none" stroke="#1a5fa8" stroke-width="2"/>'
      + pts.map((p, i) => p.y == null ? '' : '<circle cx="' + X(i) + '" cy="' + Y(p.y) + '" r="4" fill="#1a5fa8" stroke="#fbfaf7" stroke-width="2"/>').join('');
  }
  const hits = pts.map((p, i) => '<rect class="ha-hit" data-tip="' + E(p.tip) + '" x="' + (X(i) - (W - L - R) / n / 2) + '" y="' + T + '" width="' + ((W - L - R) / n) + '" height="' + (Hh - T - B) + '" fill="transparent"/>').join('');
  return '<div class="ha-chart" id="' + id + '"><svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="' + (kind === 'bar' ? '주별 푼 문제 수' : '주별 정답률') + '">' + grid + marks + xl + hits + '</svg><div class="ha-tip"></div></div>';
}
function bindCharts(ov){
  ov.querySelectorAll('.ha-chart').forEach(c => {
    const t = c.querySelector('.ha-tip');
    c.querySelectorAll('.ha-hit').forEach(h => {
      h.addEventListener('mouseenter', () => { const b = h.getBoundingClientRect(), cb = c.getBoundingClientRect(); t.textContent = h.dataset.tip; t.style.left = (b.left - cb.left + b.width / 2) + 'px'; t.style.top = (b.top - cb.top + 10) + 'px'; t.style.display = 'block'; });
      h.addEventListener('mouseleave', () => { t.style.display = 'none'; });
    });
  });
}

/* ── 4. AI 해석 ── */
function aiTab(r){
  return '<p class="ha-help">앱이 계산한 숫자(단원별 정답률·주별 변화·자주 틀린 문제·학생 신호)를 설정한 AI 에 보내 해석과 다음 수업 제안을 받아요. 학생은 「학생 03」 같은 번호 가명으로만 보내고, 이름과 게임 별명은 보내지 않아요. 결과는 교사용 초안이며 새로고침하면 사라져요.</p>'
    + aiBlock(st.ai.cls, 'ai-class', '반 전체 해석 만들기', H().AI.sections);
}
function aiBlock(res, act, label, sections){
  const busy = st.busy === act;
  let out = '<button class="ha-btn main" data-act="' + act + '"' + (busy ? ' disabled' : '') + '>' + (busy ? '해석하는 중…' : res && res.value ? '다시 만들기' : label) + '</button>';
  if(res && res.err) out += '<p class="ha-help" role="status">만들지 못했어요. ' + E(res.err) + '</p>';
  if(res && res.value){
    out += '<div class="ha-ai">' + Object.entries(sections).map(([k, s]) => (res.value[k] || []).length
      ? '<h3>' + E(s.label) + '</h3>' + res.value[k].map(x => '<p>' + E(H().AI.named(x.text, st.roster)) + '</p>').join('') : '').join('')
      + (res.value.dropped ? '<p class="ha-help">근거나 표현 규칙을 벗어난 문장 ' + res.value.dropped + '개는 뺐어요.</p>' : '') + '</div>';
  }
  return out;
}
async function runAI(scope){
  const A = H().AI, k = scope === 'class' ? 'cls' : 's' + st.pick, act = scope === 'class' ? 'ai-class' : 'ai-stu';
  if(st.busy) return;
  let packet;
  if(scope === 'class') packet = A.classPacket(st.rep);
  else{ const d = st.detail[st.pick] || {}; packet = A.studentPacket(H().studentReport(d.sum || st.sums[st.pick], d.log, d.data, Date.now())); }
  st.busy = act; render();
  try{
    const m = typeof root.aiMasker === 'function' ? root.aiMasker(null) : null;   // 문제 글에 혹시 들어간 이름까지 가린다
    const mp = m ? m.maskDeep(packet) : packet;
    const raw = await root.callTeachAI(A.prompt(mp), {temperature: 0.2, maxTokens: 8192, json: true, responseSchema: A.schema(mp), continueOnLength: false, timeoutMs: 150000, privacy: m || undefined});
    const v = A.validate(raw, mp);
    st.ai[k] = {value: m ? Object.assign(m.unmaskDeep(v), {dropped: v.dropped}) : v};
  }catch(e){ st.ai[k] = {err: e.message || String(e)}; }
  st.busy = ''; render();
}

function csv(){
  const r = st.rep; if(!r) return;
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const lines = [['번호', '이름', '게임 별명', '진도(부)', '레벨', '푼 문제', '맞힌 문제', '정답률(%)', '최근 2주(%)', '그 앞 2주(%)', '마지막', '약한 단원', '신호'].map(q).join(',')];
  r.students.forEach(s => lines.push([s.num, s.name, s.nick || '', s.part || '', s.lv || '', s.n || 0, s.ok || 0, s.rate == null ? '' : s.rate, s.recentRate == null ? '' : s.recentRate,
    s.prevRate == null ? '' : s.prevRate, s.last || '', (s.weak || []).map(w => w.u + ' ' + w.rate + '%').join(' / '), (s.flags || []).map(f => f.label).join(' / ')].map(q).join(',')));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], {type: 'text/csv'}));
  a.download = '용사_학습분석_' + H().ymd(Date.now()) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function act(a){
  if(a === 'close') return close();
  if(a === 'reload') return reload();
  if(a === 'csv') return csv();
  if(a === 'print') return root.print();
  if(a === 'back'){ st.pick = null; return render(); }
  if(a === 'ai-class') return runAI('class');
  if(a === 'ai-stu') return runAI('student');
}

root.TeskHeroAnalysis = {open, mount, close, reload, _state: st};
})(window);
