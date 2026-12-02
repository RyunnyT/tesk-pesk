/* ─────────────────────────────────────────────────────────────
   🔗 우리 반 링크판 — 교사가 올린 링크를 학생 앱에 계속 보여 준다 (패들릿처럼).
   저장: classrooms/{학급}/data/tesk-links  {value:[{id,title,url,desc,pinned,createdAt,updatedAt}]}
   · 교사만 쓴다. 학생은 읽기만 한다 — firestore.rules 에서 학생 쓰기 목록(isPeskWritableDataKey,
     isStudentCompatibleKey)에 이 키가 없고, 교사 전용 목록(isTeacherOnlyKey)에도 없어서 규칙을 바꿀 필요가 없다.
   · 반마다 문서 하나라서 학생이 열 때 읽기 1회로 끝난다 (무료 한도).
   · 교사가 지우면 문서에서 빠지고, 학생 화면도 바로 사라진다.
   교사: ClassLinks.mountTeacher(box, {load, save, toast, activity})
   학생: ClassLinks.panelHtml(list) · ClassLinks.homeCardHtml(list)
   ───────────────────────────────────────────────────────────── */
(function(global){
  'use strict';
  const KEY = 'tesk-links';
  const MAX_LINKS = 60;
  const MAX_TITLE = 60, MAX_DESC = 140, MAX_URL = 2000;

  function esc(s){
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  /* http/https 주소만 받는다. "padlet.com/..." 처럼 앞부분이 없으면 https:// 를 붙인다. 아니면 '' */
  function safeUrl(raw){
    let s = String(raw || '').trim();
    if(!s || s.length > MAX_URL || /\s/.test(s)) return '';
    if(!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
    let u;
    try{ u = new URL(s); }catch(_e){ return ''; }
    if(u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if(!u.hostname || !/[.]/.test(u.hostname) && u.hostname !== 'localhost') return '';
    return u.href;
  }

  function hostOf(url){
    try{ return new URL(url).hostname.replace(/^www\./, ''); }catch(_e){ return ''; }
  }

  function newId(){
    return 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* 저장된 값을 믿지 않고 다시 다듬는다 — 이상한 주소는 버린다 */
  function normalize(raw){
    const arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.links) ? raw.links : []);
    const seen = new Set();
    const out = [];
    arr.forEach(l => {
      if(!l || typeof l !== 'object') return;
      const url = safeUrl(l.url);
      if(!url) return;
      let id = String(l.id || '');
      if(!id || seen.has(id)) id = newId();
      seen.add(id);
      out.push({
        id,
        title: String(l.title || '').trim().slice(0, MAX_TITLE) || hostOf(url),
        url,
        desc: String(l.desc || '').trim().slice(0, MAX_DESC),
        pinned: l.pinned === true,
        createdAt: String(l.createdAt || ''),
        updatedAt: String(l.updatedAt || l.createdAt || '')
      });
    });
    return out.slice(0, MAX_LINKS);
  }

  /* 보여 줄 순서: 고정한 것 먼저, 그 안에서는 저장된 순서 그대로 */
  function ordered(list){
    const l = normalize(list);
    return l.filter(x => x.pinned).concat(l.filter(x => !x.pinned));
  }

  function icon(url){
    const h = hostOf(url);
    if(/padlet/.test(h)) return '🧱';
    if(/youtube|youtu\.be/.test(h)) return '▶️';
    if(/docs\.google|forms\.gle|forms\.google/.test(h)) return '📝';
    if(/drive\.google/.test(h)) return '📁';
    if(/canva/.test(h)) return '🎨';
    if(/kahoot|quizizz|wayground|classcard|blooket/.test(h)) return '🎯';
    return '🔗';
  }

  function injectCss(){
    if(document.getElementById('class-links-css')) return;
    const st = document.createElement('style');
    st.id = 'class-links-css';
    st.textContent = `
.cl-acc{--cl-a:var(--pesk, var(--tesk, #4f8ef7));--cl-al:var(--pesk-l, var(--tesk-l, #eef4ff));}
.cl-list{display:flex;flex-direction:column;gap:10px;}
.cl-item{display:flex;align-items:center;gap:12px;padding:13px 15px;border-radius:14px;background:var(--surface,#fff);border:1.5px solid var(--border,#eee);text-decoration:none;color:var(--text,#1a1a2e);transition:transform .12s, border-color .12s;}
a.cl-item:hover{border-color:var(--cl-a);transform:translateY(-1px);}
a.cl-item:focus-visible{outline:3px solid var(--cl-a);outline-offset:2px;}
.cl-item.pinned{border-color:var(--cl-a);background:var(--cl-al);}
.cl-ic{font-size:22px;flex:none;width:32px;text-align:center;}
.cl-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}
.cl-title{font-weight:700;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cl-desc{font-size:13px;color:var(--sub,#6b7280);overflow-wrap:anywhere;}
.cl-host{font-size:12px;color:var(--hint,#9aa3af);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.cl-pin{font-size:11px;font-weight:700;color:var(--cl-a);margin-left:6px;}
.cl-go{flex:none;font-size:13px;font-weight:700;color:var(--cl-a);}
.cl-empty{padding:28px 16px;text-align:center;color:var(--sub,#6b7280);font-size:14px;border:1.5px dashed var(--border,#ddd);border-radius:14px;}
.cl-head{font-size:18px;font-weight:800;margin:4px 0 4px;}
.cl-sub{font-size:13px;color:var(--sub,#6b7280);margin-bottom:14px;}
.cl-home{margin-top:14px;padding:14px 16px;border-radius:var(--radius-sm,14px);background:var(--card,#fff);border:1.5px solid var(--border,#eee);}
.cl-home-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;}
.cl-home-label{font-size:13px;font-weight:700;color:var(--sub,#6b7280);}
.cl-home-more{background:none;border:none;color:var(--cl-a);font-weight:700;font-size:13px;cursor:pointer;font-family:inherit;}
.cl-home .cl-item{padding:10px 12px;}
.cl-form{display:grid;gap:8px;margin-bottom:16px;}
.cl-form input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border,#ddd);font:inherit;font-size:14px;background:#fff;color:var(--text,#111);}
.cl-form-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
.cl-err{color:var(--coral,#d94f2a);font-size:13px;min-height:1em;}
.cl-t-item{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1.5px solid var(--border,#eee);background:rgba(255,255,255,.7);}
.cl-t-item.pinned{border-color:var(--cl-a);}
.cl-t-item .cl-body a{color:inherit;text-decoration:none;}
.cl-t-item .cl-body a:hover{text-decoration:underline;}
.cl-t-acts{display:flex;gap:4px;flex:none;flex-wrap:wrap;justify-content:flex-end;}
.cl-t-acts button{border:1px solid var(--border,#ddd);background:#fff;border-radius:8px;padding:5px 8px;font:inherit;font-size:12px;cursor:pointer;color:var(--text,#111);}
.cl-t-acts button:hover{border-color:var(--cl-a);}
.cl-t-acts button.cl-del{color:var(--coral,#d94f2a);}
.cl-t-acts button:disabled{opacity:.35;cursor:default;}
.cl-btn{border:none;background:var(--cl-a);color:#fff;border-radius:10px;padding:10px 16px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;}
.cl-btn.ghost{background:transparent;color:var(--sub,#666);border:1.5px solid var(--border,#ddd);}
.cl-count{font-size:12px;color:var(--hint,#999);}
`;
    document.head.appendChild(st);
  }

  function linkA(l, extraClass){
    // 새 탭으로 연다. noopener 로 열린 페이지가 Pesk 창을 건드리지 못하게 한다.
    return '<a class="cl-item' + (l.pinned ? ' pinned' : '') + (extraClass ? ' ' + extraClass : '') + '" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">'
      + '<span class="cl-ic" aria-hidden="true">' + icon(l.url) + '</span>'
      + '<span class="cl-body"><span class="cl-title">' + esc(l.title) + (l.pinned ? '<span class="cl-pin">📌 고정</span>' : '') + '</span>'
      + (l.desc ? '<span class="cl-desc">' + esc(l.desc) + '</span>' : '')
      + '<span class="cl-host">' + esc(hostOf(l.url)) + '</span></span>'
      + '<span class="cl-go" aria-hidden="true">열기 ↗</span></a>';
  }

  /* 학생 — 링크 메뉴 전체 */
  function panelHtml(list){
    injectCss();
    const l = ordered(list);
    return '<div class="cl-acc">'
      + '<div class="cl-head">🔗 우리 반 링크</div>'
      + '<div class="cl-sub">선생님이 올려 둔 링크예요. 누르면 새 창으로 열려요.</div>'
      + (l.length ? '<div class="cl-list">' + l.map(x => linkA(x)).join('') + '</div>'
        : '<div class="cl-empty">아직 올라온 링크가 없어요.</div>')
      + '</div>';
  }

  /* 학생 — 오늘 화면 카드 (최근·고정 링크 3개). 링크가 없으면 아무것도 안 보인다 */
  function homeCardHtml(list, openAllJs){
    injectCss();
    const l = ordered(list);
    if(!l.length) return '';
    const shown = l.slice(0, 3);
    return '<div class="cl-home cl-acc">'
      + '<div class="cl-home-top"><span class="cl-home-label">🔗 선생님이 올린 링크</span>'
      + (l.length > shown.length && openAllJs ? '<button type="button" class="cl-home-more" onclick="' + esc(openAllJs) + '">전체 ' + l.length + '개 ›</button>' : '')
      + '</div><div class="cl-list">' + shown.map(x => linkA(x)).join('') + '</div></div>';
  }

  /* ── 교사 화면 ── */
  function mountTeacher(box, api){
    if(!box) return;
    injectCss();
    const st = box._cl || (box._cl = {editing: ''});
    const getList = () => normalize(api.load(KEY, []));
    const put = (list, msg, act) => {
      api.save(KEY, normalize(list));
      if(msg && api.toast) api.toast(msg);
      if(act && api.activity) api.activity(act);
      draw();
    };

    function formHtml(l){
      const isEdit = !!l;
      return '<div class="cl-form" data-cl-form>'
        + '<input data-cl-title maxlength="' + MAX_TITLE + '" placeholder="제목 (예: 3단원 패들릿)" value="' + esc(l ? l.title : '') + '">'
        + '<input data-cl-url maxlength="' + MAX_URL + '" placeholder="주소 (예: https://padlet.com/...)" inputmode="url" autocomplete="off" value="' + esc(l ? l.url : '') + '">'
        + '<input data-cl-desc maxlength="' + MAX_DESC + '" placeholder="짧은 설명 (선택)" value="' + esc(l ? l.desc : '') + '">'
        + '<div class="cl-form-row">'
        + '<button type="button" class="cl-btn" data-cl-act="submit">' + (isEdit ? '수정 저장' : '올리기') + '</button>'
        + (isEdit ? '<button type="button" class="cl-btn ghost" data-cl-act="cancel">취소</button>' : '')
        + '<span class="cl-err" data-cl-err></span>'
        + '</div></div>';
    }

    function draw(){
      const list = ordered(getList());
      const editing = list.find(x => x.id === st.editing);
      if(!editing) st.editing = '';
      const items = list.map((l, i) => {
        const prev = list[i - 1], next = list[i + 1];
        const canUp = !!prev && prev.pinned === l.pinned;
        const canDown = !!next && next.pinned === l.pinned;
        return '<div class="cl-t-item' + (l.pinned ? ' pinned' : '') + '">'
          + '<span class="cl-ic" aria-hidden="true">' + icon(l.url) + '</span>'
          + '<span class="cl-body"><span class="cl-title"><a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.title) + '</a>' + (l.pinned ? '<span class="cl-pin">📌 고정</span>' : '') + '</span>'
          + (l.desc ? '<span class="cl-desc">' + esc(l.desc) + '</span>' : '')
          + '<span class="cl-host">' + esc(l.url) + '</span></span>'
          + '<span class="cl-t-acts">'
          + '<button type="button" data-cl-act="up" data-id="' + esc(l.id) + '" title="위로"' + (canUp ? '' : ' disabled') + '>▲</button>'
          + '<button type="button" data-cl-act="down" data-id="' + esc(l.id) + '" title="아래로"' + (canDown ? '' : ' disabled') + '>▼</button>'
          + '<button type="button" data-cl-act="pin" data-id="' + esc(l.id) + '">' + (l.pinned ? '고정 풀기' : '📌 고정') + '</button>'
          + '<button type="button" data-cl-act="edit" data-id="' + esc(l.id) + '">수정</button>'
          + '<button type="button" class="cl-del" data-cl-act="del" data-id="' + esc(l.id) + '">삭제</button>'
          + '</span></div>';
      }).join('');
      box.innerHTML = '<div class="cl-acc">'
        + formHtml(editing)
        + '<div class="cl-form-row" style="justify-content:space-between;margin-bottom:8px"><b>올린 링크</b><span class="cl-count">' + list.length + ' / ' + MAX_LINKS + '개</span></div>'
        + (list.length ? '<div class="cl-list">' + items + '</div>'
          : '<div class="cl-empty">아직 올린 링크가 없어요. 위에 주소를 넣고 [올리기]를 눌러 보세요.</div>')
        + '</div>';
      if(editing) box.querySelector('[data-cl-title]')?.focus();
    }

    function submit(){
      const f = box.querySelector('[data-cl-form]');
      const err = box.querySelector('[data-cl-err]');
      const title = f.querySelector('[data-cl-title]').value.trim();
      const rawUrl = f.querySelector('[data-cl-url]').value.trim();
      const desc = f.querySelector('[data-cl-desc]').value.trim();
      const url = safeUrl(rawUrl);
      if(!rawUrl){ err.textContent = '주소를 넣어 주세요.'; return; }
      if(!url){ err.textContent = 'http:// 나 https:// 로 시작하는 인터넷 주소만 올릴 수 있어요.'; return; }
      const list = getList();
      const now = new Date().toISOString();
      if(st.editing){
        const l = list.find(x => x.id === st.editing);
        if(l){ Object.assign(l, {title: title || hostOf(url), url, desc, updatedAt: now}); }
        st.editing = '';
        put(list, '🔗 링크를 고쳤어요', '🔗 링크 수정: ' + (title || hostOf(url)));
        return;
      }
      if(list.length >= MAX_LINKS){ err.textContent = '링크는 ' + MAX_LINKS + '개까지 올릴 수 있어요. 안 쓰는 링크를 지워 주세요.'; return; }
      // 새 링크는 고정하지 않은 것들 중 맨 위
      const firstFree = list.findIndex(x => !x.pinned);
      const item = {id: newId(), title: title || hostOf(url), url, desc, pinned: false, createdAt: now, updatedAt: now};
      list.splice(firstFree < 0 ? list.length : firstFree, 0, item);
      put(list, '🔗 학생 Pesk에 링크를 올렸어요', '🔗 링크 올리기: ' + item.title);
    }

    function act(name, id){
      if(name === 'submit') return submit();
      if(name === 'cancel'){ st.editing = ''; return draw(); }
      if(name === 'edit'){ st.editing = id; return draw(); }
      const list = ordered(getList());
      const i = list.findIndex(x => x.id === id);
      if(i < 0) return draw();
      const l = list[i];
      if(name === 'del'){
        if(!confirm('「' + l.title + '」 링크를 지울까요?\n학생 화면에서도 바로 사라져요.')) return;
        list.splice(i, 1);
        if(st.editing === id) st.editing = '';
        return put(list, '🗑 링크를 지웠어요', '🔗 링크 삭제: ' + l.title);
      }
      if(name === 'pin'){
        l.pinned = !l.pinned;
        return put(list, l.pinned ? '📌 맨 위에 고정했어요' : '고정을 풀었어요');
      }
      if(name === 'up' || name === 'down'){
        const j = name === 'up' ? i - 1 : i + 1;
        if(j < 0 || j >= list.length || list[j].pinned !== l.pinned) return;
        [list[i], list[j]] = [list[j], list[i]];
        return put(list);
      }
    }

    if(!box._clBound){
      box._clBound = true;
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-cl-act]');
        if(!b || !box.contains(b) || b.disabled) return;
        act(b.dataset.clAct, b.dataset.id || '');
      });
      box.addEventListener('keydown', e => {
        if(e.key === 'Enter' && e.target.matches('[data-cl-form] input')){ e.preventDefault(); submit(); }
      });
    }
    draw();
  }

  global.ClassLinks = {KEY, safeUrl, normalize, ordered, panelHtml, homeCardHtml, mountTeacher};
})(typeof window !== 'undefined' ? window : globalThis);
