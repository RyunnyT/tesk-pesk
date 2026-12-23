/* 🗡️ 「내가 용사일까?」(베타) 서버 저장 — 학생마다 문서 세 개 (2026-12-10, 게임 통합 2단계)
   아르카 서버 저장(shared/pesk-arca-store.js)과 같은 방식이다. 다른 점은 분석용 문제 기록 문서가 하나 더 있다는 것.

   · 진행:      classrooms/{room}/data/hero-save/students/{번호}  {json, rev, at, solved}
   · 학습 기록: classrooms/{room}/data/hero-log/students/{번호}   {json, rev, at, sum}
       sum = 분석 요약(shared/hero-analytics.js summary). 교사 화면의 반 전체 분석은 이 문서들의 sum 만 읽는다.
   · 문제 기록: classrooms/{room}/data/hero-data/students/{번호}  {json, rev, at}
       문제 하나에 한 줄(사냥터·보스·글 읽기). 교사가 학생 카드를 열 때만 읽는다.
   · json 은 게임의 localStorage 값 그대로(문자열). 문서가 너무 크면 문제 기록만 줄여서 올린다(기기 원본은 그대로).
   · rev 는 저장할 때마다 1씩. 규칙이 "정확히 1 늘 때만" 허락하므로, 다른 기기가 먼저 저장했으면 늦은 쪽이 거절된다.

   게임(hero.html, 같은 사이트)은 서버를 모른다. 게임은 ?p=학급-번호 를 보고 저장 이름 뒤에 "@학급-번호" 를 붙인다
   (hero-v1@p · hero-log@p · hero-data@p, ../hero-hunt/src/00-pesk-beta.js). 이 파일이 그 기기 저장을
   ① 열기 전에 서버 것과 비교해 채워 두고 ② 노는 동안 60초마다·창을 숨길 때·닫을 때 바뀐 것만 올린다.
   ③ 끊긴 채 끝난 기록은 다음에 Pesk 에 로그인할 때·인터넷이 돌아올 때 올린다(pending, pesk.html heroCatchUp).
   ④ 태블릿 하나를 여러 학생이 쓰면 기기 저장이 차므로, 서버에 다 올라간 다른 학생의 사본만 오래된 것부터 치운다(evict).
   학습 기록은 1년(365일) 지난 것을 올릴 때 뺀다. 실패해도 게임은 기기 저장으로 계속된다. */
(function(root){
'use strict';
const SAVE = 'hero-save', LOG = 'hero-log', DATA = 'hero-data', KEEP_DAYS = 365;
const LOCAL_MAX = 2500000;  // 이 기기에 두는 용사 저장 글자 수(브라우저 한도 약 500만 자의 절반)
const MAX_BYTES = 700000;   // 문서 하나 1MiB 한도보다 넉넉히 작게
const A = () => root.HeroAnalytics || (typeof require === 'function' ? require('./hero-analytics.js') : null);

function hash(s){
  let h = 5381;
  s = String(s || '');
  for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + ':' + s.length;
}
const parse = s => { try{ return s ? JSON.parse(s) : null; }catch(e){ return null; } };
const day = t => { const z = new Date(t); return z.getFullYear() + '-' + String(z.getMonth()+1).padStart(2,'0') + '-' + String(z.getDate()).padStart(2,'0'); };
const bytes = s => typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(String(s || '')).length : String(s || '').length * 3;

/* 1년 지난 학습 기록 빼기 (서버에 올리는 사본만) */
function prune(log, now){
  if(!log || typeof log !== 'object') return log;
  const cut = day((now || Date.now()) - KEEP_DAYS * 864e5);
  const out = Object.assign({}, log);
  out.recent = (log.recent || []).filter(e => !e.d || e.d >= cut);
  out.agg = {};
  Object.entries(log.agg || {}).forEach(([k, g]) => { if(!g.d || g.d >= cut) out.agg[k] = g; });
  out.miss = {};
  Object.entries(log.miss || {}).forEach(([k, m]) => { if(!m.last || m.last >= cut) out.miss[k] = m; });
  return out;
}
/* 문제 기록: 1년 지난 줄 빼기, 그래도 크면 문제 글을 줄이고 오래된 줄을 날짜·종류·단원 합계로 접는다 */
function compactData(data, now){
  if(!data || typeof data !== 'object') return data;
  const cut = day((now || Date.now()) - KEEP_DAYS * 864e5);
  let out = Object.assign({}, data, {rows: (data.rows || []).filter(r => !r.d || r.d >= cut), agg: {}});
  Object.entries(data.agg || {}).forEach(([k, g]) => { if(!g.d || g.d >= cut) out.agg[k] = g; });
  if(bytes(JSON.stringify(out)) <= MAX_BYTES) return out;
  out.rows = out.rows.map(r => Object.assign({}, r, r.q ? {q: String(r.q).slice(0, 60)} : {}));
  while(out.rows.length > 200 && bytes(JSON.stringify(out)) > MAX_BYTES){
    out.rows.splice(0, 100).forEach(o => {
      const key = o.d + '|' + o.m + '|' + (o.u || ''), g = out.agg[key] || (out.agg[key] = {d: o.d, m: o.m, u: o.u || '', n: 0, ok: 0, t: 0});
      g.n++; g.ok += o.ok || 0; g.t += o.t || 0;
    });
  }
  return out;
}

/* 두 기록 합치기(두 기기에서 모두 바뀌었을 때) — 같은 줄은 한 번만 */
function uniq(list, keyOf){
  const seen = new Set(), out = [];
  list.forEach(e => { const k = keyOf(e); if(!seen.has(k)){ seen.add(k); out.push(e); } });
  return out;
}
function mergeLog(a, b){
  if(!a) return b; if(!b) return a;
  const recent = uniq([...(a.recent || []), ...(b.recent || [])], e => JSON.stringify(e)).sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
  const agg = Object.assign({}, a.agg || {});
  Object.entries(b.agg || {}).forEach(([k, g]) => { if(!agg[k] || (g.n || 0) > (agg[k].n || 0)) agg[k] = g; });
  return Object.assign({}, a, {recent: recent.slice(-300), agg, miss: Object.assign({}, a.miss || {}, b.miss || {})});
}
function mergeData(a, b){
  if(!a) return b; if(!b) return a;
  const rows = uniq([...(a.rows || []), ...(b.rows || [])], r => (r.ts || '') + '|' + (r.m || '') + '|' + (r.q || r.u || '') + '|' + (r.ok ? 1 : 0))
    .sort((x, y) => (String(x.ts) < String(y.ts) ? -1 : String(x.ts) > String(y.ts) ? 1 : 0));
  const agg = Object.assign({}, a.agg || {});
  Object.entries(b.agg || {}).forEach(([k, g]) => { if(!agg[k] || (g.n || 0) > (agg[k].n || 0)) agg[k] = g; });
  return Object.assign({}, a, {rows: rows.slice(-1500), agg});
}

/* 열 때 어느 저장을 쓸지 (아르카와 같은 선생님 결정: 더 많이 진행한 쪽 = 맞힌 문제 수)
   meta = 이 기기가 마지막으로 서버와 맞춘 상태 {rev, h}. 반환 {save, log, data, from, note} */
function bundle(x){ return (x.save || '') + '|' + (x.log || '') + '|' + (x.data || ''); }
function choose(local, server, meta){
  meta = meta || {rev: 0, h: ''};
  if(!server.save) return {save: local.save, log: local.log, data: local.data, from: 'local'};
  if(!local.save) return {save: server.save, log: server.log, data: server.data, from: 'server'};
  const localChanged = hash(bundle(local)) !== meta.h, serverChanged = (server.rev || 0) > (meta.rev || 0);
  if(!serverChanged) return {save: local.save, log: local.log, data: local.data, from: 'local'};
  if(!localChanged) return {save: server.save, log: server.log, data: server.data, from: 'server'};
  // 두 곳 모두 바뀜 → 맞힌 문제가 많은 진행, 학습·문제 기록은 합침
  const ls = Number((parse(local.save) || {}).solved) || 0, ss = Number((parse(server.save) || {}).solved) || 0;
  const ml = mergeLog(parse(local.log), parse(server.log)), md = mergeData(parse(local.data), parse(server.data));
  const log = ml ? JSON.stringify(ml) : (local.log || server.log || null), data = md ? JSON.stringify(md) : (local.data || server.data || null);
  return ls > ss
    ? {save: local.save, log, data, from: 'local', note: '이 기기의 진행(맞힌 문제 ' + ls + '개)으로 이어 해요. 다른 기기 진행은 ' + ss + '개였어요.'}
    : {save: server.save, log, data, from: 'server', note: '다른 기기의 진행(맞힌 문제 ' + ss + '개)으로 이어 해요. 이 기기 진행은 ' + ls + '개였어요.'};
}

/* 서버에 다 올라간 다른 학생의 사본 치우기 — 아직 안 올라간 기록이 있는 학생과 지금 학생은 절대 건드리지 않는다. 치운 학생 수를 돌려준다 */
function evict(ls, keep, max){
  if(typeof ls.key !== 'function') return 0;
  const names = [];
  for(let i = 0; i < ls.length; i++){ const k = ls.key(i); if(k && k.startsWith('hero-')) names.push(k); }
  let size = names.reduce((s, k) => s + (ls.getItem(k) || '').length, 0), n = 0;
  if(size <= max) return 0;
  const list = names.filter(k => k.startsWith('hero-sync@')).map(k => ({p: k.slice(10), m: parse(ls.getItem(k)) || {}}))
    .filter(x => x.p !== keep && x.m.h && x.m.h === hash(bundle({save: ls.getItem('hero-v1@' + x.p), log: ls.getItem('hero-log@' + x.p), data: ls.getItem('hero-data@' + x.p)})))
    .sort((a, b) => (a.m.at || 0) - (b.m.at || 0));
  for(const x of list){
    if(size <= max) break;
    ['hero-v1@', 'hero-log@', 'hero-data@', 'hero-sync@'].forEach(k => { size -= (ls.getItem(k + x.p) || '').length; ls.removeItem(k + x.p); });
    n++;
  }
  return n;
}

function create(api, roomId, num, opts){
  opts = opts || {};
  const ls = opts.storage || root.localStorage;
  const prof = String(opts.prof || '');
  const K = {save: 'hero-v1@' + prof, log: 'hero-log@' + prof, data: 'hero-data@' + prof, meta: 'hero-sync@' + prof};
  const ref = key => api._fsDoc(api._db, 'classrooms', roomId, 'data', key, 'students', String(num));
  const now = opts.now || (() => Date.now());
  let meta = parse(ls.getItem(K.meta)) || {rev: 0, logRev: 0, dataRev: 0, h: ''};
  let timer = null, busy = false;
  const onState = opts.onState || (() => {}), onConflict = opts.onConflict || (() => {});
  const setMeta = m => { meta = Object.assign(meta, m); try{ ls.setItem(K.meta, JSON.stringify(meta)); }catch(e){} };
  const local = () => ({save: ls.getItem(K.save), log: ls.getItem(K.log), data: ls.getItem(K.data)});
  const put = (k, v) => { if(v != null && v !== ls.getItem(k)) ls.setItem(k, v); };

  const clean = () => { try{ return evict(ls, prof, opts.localMax || LOCAL_MAX); }catch(e){ return 0; } };
  /* 기기에 더 쓸 자리가 있는지: 게임은 저장이 실패해도 조용하므로 여기서 써 보고 알린다 */
  function roomOk(){
    try{ ls.setItem('hero-probe@' + prof, '0'.repeat(50000)); ls.removeItem('hero-probe@' + prof); return true; }catch(e){ return false; }
  }
  /* 서버에 아직 안 올라간 것이 있나 */
  function pending(){ const l = local(); return !!(l.save || l.log || l.data) && hash(bundle(l)) !== meta.h; }

  /* ① 열기 전: 서버를 읽어 기기 저장을 맞춘다. 서버에 못 닿으면(4초) 기기 저장 그대로 */
  async function prepare(){
    const srv = {save: null, log: null, data: null, rev: 0, logRev: 0, dataRev: 0};
    try{
      const read = Promise.all([api._fsGetDoc(ref(SAVE)), api._fsGetDoc(ref(LOG)), api._fsGetDoc(ref(DATA))]);
      const [s, l, d] = await Promise.race([read, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), opts.timeout || 4000))]);
      if(s.exists()){ const v = s.data(); srv.save = v.json || null; srv.rev = Number(v.rev) || 0; }
      if(l.exists()){ const v = l.data(); srv.log = v.json || null; srv.logRev = Number(v.rev) || 0; }
      if(d.exists()){ const v = d.data(); srv.data = v.json || null; srv.dataRev = Number(v.rev) || 0; }
    }catch(e){
      onState('offline');
      return {from: 'local', offline: true};
    }
    clean();
    const pick = choose(local(), srv, meta);
    put(K.save, pick.save); put(K.log, pick.log); put(K.data, pick.data);
    // 서버에서 그대로 가져왔으면 지문을 맞춰 두고, 기기 것이면 비워서 다음 올리기에서 올라가게
    setMeta({rev: srv.rev, logRev: srv.logRev, dataRev: srv.dataRev, h: pick.from === 'server' && !pick.note ? hash(bundle(pick)) : '',
      hd: srv.data && pick.data === srv.data ? hash(pick.data) : '', at: now()});
    onState(roomOk() ? 'ready' : 'full');
    return pick;
  }

  /* 한 문서 쓰기 — 규칙: rev 가 정확히 1 늘어야 함. 거절되면 서버를 읽어 원인을 본다 */
  async function writeDoc(key, revKey, body){
    const next = (meta[revKey] || 0) + 1;
    try{
      await api._fsSetDoc(ref(key), Object.assign({}, body, {rev: next, at: now()}));
      setMeta({[revKey]: next});
      return 'ok';
    }catch(e){
      let snap = null;
      try{ snap = await api._fsGetDoc(ref(key)); }catch(_e){ return 'offline'; }
      if(!snap.exists()){
        try{ await api._fsSetDoc(ref(key), Object.assign({}, body, {rev: 1, at: now()})); setMeta({[revKey]: 1}); return 'ok'; }
        catch(_e2){ return 'denied'; }
      }
      const srvRev = Number(snap.data().rev) || 0;
      if(srvRev > (meta[revKey] || 0)) return {conflict: true, rev: srvRev, json: snap.data().json};
      return 'denied';
    }
  }
  /* 기록 문서: 다른 기기가 먼저 썼으면 합쳐서 다시 쓴다(진행처럼 고르지 않음) */
  async function writeMerged(key, revKey, mine, merge, body){
    const r = await writeDoc(key, revKey, body(mine));
    if(!(r && r.conflict)) return r;
    setMeta({[revKey]: r.rev});
    return writeDoc(key, revKey, body(merge(mine, parse(r.json))));
  }

  /* ② 바뀐 것만 올리기 */
  async function flush(force){
    if(busy) return 'busy';
    const loc = local();
    if(!loc.save && !loc.log && !loc.data) return 'empty';
    const h = hash(bundle(loc));
    if(!force && h === meta.h) return 'same';
    busy = true;
    onState('saving');
    try{
      const t = now(), save = parse(loc.save), pl = prune(parse(loc.log), t), pd = compactData(parse(loc.data), t), HA = A();
      const r1 = loc.save ? await writeDoc(SAVE, 'rev', {json: loc.save, solved: Number(save && save.solved) || 0}) : 'ok';
      const clash = r1 && r1.conflict ? r1 : null;
      // 진행이 갈렸어도 학습 기록은 잃지 않게 먼저 합쳐 올린다. 요약의 레벨·진도는 서버에 있는 진행 기준
      const sv = clash ? parse(clash.json) : save;
      const r2 = loc.log ? await writeMerged(LOG, 'logRev', pl, mergeLog,
        lg => ({json: JSON.stringify(lg), sum: HA ? HA.summary(lg, sv, pd, t) : {}})) : 'ok';
      // 문제 기록은 커서(수백 KB) 바뀌었을 때만 올린다
      const hd = hash(loc.data), r3 = loc.data && (force || hd !== meta.hd) ? await writeMerged(DATA, 'dataRev', pd, (a, b) => compactData(mergeData(a, b), t),
        dt => ({json: JSON.stringify(dt)})) : 'ok';
      if(r3 === 'ok' && loc.data) setMeta({hd});
      if(clash){ onState('conflict'); onConflict(clash); return 'conflict'; }
      if(r1 !== 'ok' || r2 !== 'ok' || r3 !== 'ok'){
        onState([r1, r2, r3].includes('offline') ? 'offline' : 'error');
        return 'fail';
      }
      setMeta({h, at: t});
      clean();
      onState(roomOk() ? 'saved' : 'full');
      return 'saved';
    }finally{ busy = false; }
  }

  /* 다른 기기 진행이 더 새로울 때: 그쪽으로 맞추기(true) 또는 이 기기 것으로 덮기(false) */
  async function resolve(useServer, conflict){
    if(useServer){
      const [s, l, d] = await Promise.all([api._fsGetDoc(ref(SAVE)), api._fsGetDoc(ref(LOG)), api._fsGetDoc(ref(DATA))]);
      if(s.exists()) ls.setItem(K.save, s.data().json);
      // 진행은 서버 것으로, 학습 기록은 이 기기에서 한 것까지 합쳐서(버리지 않는다)
      const cur = local();
      if(l.exists()) ls.setItem(K.log, JSON.stringify(mergeLog(parse(l.data().json), parse(cur.log))));
      if(d.exists()) ls.setItem(K.data, JSON.stringify(mergeData(parse(d.data().json), parse(cur.data))));
      const rv = x => x.exists() ? Number(x.data().rev) || 0 : 0;
      setMeta({rev: rv(s), logRev: rv(l), dataRev: rv(d), h: '', hd: ''});
      return 'reload';
    }
    setMeta({rev: conflict && conflict.rev || meta.rev, h: ''});
    return flush(true);
  }

  function start(ms){ stop(); timer = setInterval(() => { flush(false); }, ms || 60000); }
  function stop(){ if(timer){ clearInterval(timer); timer = null; } }
  return {prepare, flush, pending, resolve, start, stop, keys: K, get meta(){ return Object.assign({}, meta); }};
}

/* ── 선생님 ── */
/* 반 전체 요약(sum)만 읽기: {번호: sum+at} */
async function loadClass(api, roomId){
  const snap = await api._fsGetDocs(api._fsCollection(api._db, 'classrooms', roomId, 'data', LOG, 'students'));
  const out = {};
  snap.docs.forEach(d => { if(/^\d+$/.test(d.id)){ const v = d.data(); out[d.id] = Object.assign({at: v.at || 0}, v.sum || {}); } });
  return out;
}
/* 학생 한 명의 원본 학습 기록·문제 기록 (학생 카드를 열 때) */
async function loadStudent(api, roomId, num){
  const ref = key => api._fsDoc(api._db, 'classrooms', roomId, 'data', key, 'students', String(num));
  const [l, d] = await Promise.all([api._fsGetDoc(ref(LOG)), api._fsGetDoc(ref(DATA))]);
  return {log: l.exists() ? parse(l.data().json) : null, sum: l.exists() ? l.data().sum || null : null, data: d.exists() ? parse(d.data().json) : null};
}
async function eraseClass(api, roomId){
  let n = 0;
  for(const key of [SAVE, LOG, DATA]){
    const snap = await api._fsGetDocs(api._fsCollection(api._db, 'classrooms', roomId, 'data', key, 'students'));
    for(const d of snap.docs){ await api._fsDeleteDoc(api._fsDoc(api._db, 'classrooms', roomId, 'data', key, 'students', d.id)); n++; }
  }
  return n;
}

root.PeskHeroStore = {create, choose, prune, compactData, mergeLog, mergeData, hash, evict, loadClass, loadStudent, eraseClass, KEEP_DAYS, MAX_BYTES, KEYS: [SAVE, LOG, DATA]};
})(typeof window !== 'undefined' ? window : globalThis);
