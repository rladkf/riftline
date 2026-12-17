// 🔐 관리자 모드
//  1단계: 관리자 모드 비밀번호
//  2단계: 기획·제작자 아름쌤의 승인을 받은 관리자만 로그인 (소속·성함으로 권한 요청)
//   - 온라인 서버가 있으면: 구글 계정으로 로그인하고, 서버 보안 규칙이 '아름쌤 / 승인된 관리자'인지 직접 확인한다
//     (코드를 고쳐도 서버가 거부하므로 학생은 관리 기능을 쓸 수 없다)
//   - 이 기기 모드: 소속·성함·비밀번호로 로그인 (그 컴퓨터 안에서만)
//  관리 기능: 계정 삭제 · 임시보호(해제) · 기록 삭제 · 게임 시작 제한(직접 해제 / 1~24시간 뒤 자동 해제)
//  아름쌤(제작자): 관리자 요청 승인·거절·권한 회수, 관리자 목록 · 관리 기록 보기
import { Net } from './net.js?v=12';
import { Save } from './save.js?v=12';
import { AStore, Gate, keyOf, fmtLeft, fmtClock } from './adminstore.js?v=12';

// 관리자 모드 비밀번호(87654321!^^)는 코드에 그대로 두지 않고 지문(SHA-256)으로만 비교한다
const GATE_HASH = 'd53638049d34ce20f5541ba78965c8660c9c8a3fbe73800ae2af558c3f2b7838';
const OWNER = '아름쌤';
const SESS_KEY = 'riftline.adminSess';
const GATE_KEY = 'riftline.adminGate';
const TRY_KEY = 'riftline.adminTry';
const SESS_MAX = 3 * 3600e3;     // 로그인은 3시간 동안 유지
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
const ss = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } },
  set(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } },
};

async function sha(text) {
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h1 = 0x811c9dc5, h2 = 0x1234567;
  for (let i = 0; i < text.length; i++) { h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619); h2 = Math.imul(h2 + text.charCodeAt(i), 2654435761); }
  return 'f' + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
}
const newSalt = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const fmtDate = (t) => (t ? new Date(t).toLocaleString('ko-KR', { year: '2-digit', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-');
function fmtTime(t) {
  if (t == null || !isFinite(t) || t < 0) return '-:--.--';
  const m = Math.floor(t / 60); const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
function errText(e) {
  const m = (e && e.message) || String(e);
  if (/permission/i.test(m)) return '서버가 저장을 거부했어요. Firebase 데이터베이스 규칙에 admin 경로의 읽기·쓰기를 허용해 주세요. (' + m + ')';
  return m;
}

// ---------- 플레이어에게도 쓰는 알림 창 ----------
export function notice(title, html, opts = {}) {
  let el = document.getElementById('rlNotice');
  if (!el) {
    el = document.createElement('div'); el.id = 'rlNotice';
    el.innerHTML = '<div class="nt-card"><div class="nt-icon"></div><h3></h3><p></p><button type="button" class="ab pri">알겠어요</button></div>';
    document.body.appendChild(el);
    el.querySelector('button').addEventListener('click', () => el.classList.remove('show'));
    el.addEventListener('click', (e) => { if (e.target === el) el.classList.remove('show'); });
  }
  el.querySelector('.nt-icon').textContent = opts.icon || '';
  el.querySelector('h3').textContent = title;
  const p = el.querySelector('p'); p.innerHTML = html || ''; p.style.display = html ? '' : 'none';
  const btn = el.querySelector('button'); btn.style.display = opts.noButton ? 'none' : '';
  clearTimeout(el._autoClose);
  if (opts.autoClose) el._autoClose = setTimeout(() => el.classList.remove('show'), opts.autoClose);   // 정해진 시간 뒤 저절로 닫힘
  el.classList.add('show');
  if (!opts.noButton) setTimeout(() => btn.focus(), 30);
}

export function setupAdmin(opts) {
  const { sfx, maps, layouts, boardKey, recKey } = opts;
  const root = document.createElement('section');
  root.id = 'admin'; root.className = 'adm';
  root.innerHTML = `
    <div class="adm-box" role="dialog" aria-label="관리자 모드">
      <div class="adm-head">
        <div class="adm-title">🔐 RIFTLINE 관리자 모드</div>
        <div class="adm-who" id="admWho"></div>
        <button type="button" class="ab ghost" id="admClose">닫기 ✕</button>
      </div>
      <div class="adm-net" id="admNet"></div>
      <div class="adm-body" id="admBody"></div>
      <div class="adm-msg" id="admMsg"></div>
    </div>
    <div class="adm-ask" id="admAsk"><div class="aa-card"><h3 id="aaTitle"></h3><p id="aaText"></p><div class="aa-row"><button type="button" class="ab ghost" id="aaNo">취소</button><button type="button" class="ab dng" id="aaYes">확인</button></div></div></div>`;
  document.body.appendChild(root);
  const $ = (id) => document.getElementById(id);
  const body = $('admBody');

  const S = {
    open: false, view: 'gate', authTab: 'login', tab: 'accounts', sess: ss.get(SESS_KEY),
    users: null, susp: {}, filter: '', recMode: 'time', recMap: maps[0] ? maps[0].id : 'sunset', recCourse: layouts[0] ? layouts[0].id : 'classic',
    admins: null, unAdmins: null, timer: 0,
  };
  if (S.sess && Date.now() - S.sess.at > SESS_MAX) { S.sess = null; ss.set(SESS_KEY, null); }

  function msg(text, kind = '') { const m = $('admMsg'); m.className = 'adm-msg ' + kind; m.innerHTML = text || ''; if (text) { clearTimeout(msg.t); msg.t = setTimeout(() => { m.innerHTML = ''; }, kind === 'err' ? 9000 : 4500); } }
  function who() { const s = S.sess; if (!s) return ''; return s.role === 'owner' ? `👑 ${OWNER}` : `${s.org} ${s.name} 선생님`; }
  async function log(act) { try { await AStore.push('log', { t: Net.now(), who: who(), act }); } catch (e) { /* 무시 */ } }

  // ---------- 확인 창 ----------
  function ask(title, html, yes = '확인', kind = 'dng') {
    return new Promise((res) => {
      $('aaTitle').textContent = title; $('aaText').innerHTML = html;
      const y = $('aaYes'), n = $('aaNo'); y.textContent = yes; y.className = 'ab ' + kind;
      const done = (v) => { $('admAsk').classList.remove('show'); y.onclick = null; n.onclick = null; S.asking = null; res(v); };
      y.onclick = () => done(true); n.onclick = () => done(false); S.asking = done;
      $('admAsk').classList.add('show'); setTimeout(() => n.focus(), 30);
    });
  }

  // ---------- 열기 / 닫기 ----------
  async function open() {
    S.open = true; root.classList.add('show');
    const g = ss.get(GATE_KEY);
    if (Net.enabled) {
      body.innerHTML = '<p class="adm-tip" style="text-align:center">불러오는 중…</p>';
      await Net.adminApp();
      const u = Net.adminUser();
      if (S.sess && (!u || u.uid !== S.sess.id)) { S.sess = null; ss.set(SESS_KEY, null); }
    }
    if (!S.open) return;
    if (S.sess) S.view = 'dash';
    else S.view = g && g > Date.now() ? 'auth' : 'gate';
    render();
    if (opts.onOpen) opts.onOpen();
  }
  function close() {
    if (!S.open) return;
    S.open = false; root.classList.remove('show'); clearInterval(S.timer);
    if (S.unAdmins) { S.unAdmins(); S.unAdmins = null; }
    if (S.asking) S.asking(false);
    if (opts.onClose) opts.onClose();
  }
  $('admClose').addEventListener('click', close);
  window.addEventListener('keydown', (e) => {
    if (!S.open) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); if (S.asking) S.asking(false); else close(); }
  }, true);

  async function logout(text) {
    if (S.sess) await log('로그아웃');
    S.sess = null; ss.set(SESS_KEY, null);
    if (Net.enabled) await Net.adminSignOut();
    if (S.unAdmins) { S.unAdmins(); S.unAdmins = null; }
    S.view = 'auth'; render(); if (text) msg(text, 'err');
  }
  async function ensure() {
    const s = S.sess; if (!s) { logout('다시 로그인해 주세요.'); return false; }
    if (Date.now() - s.at > SESS_MAX) { logout('로그인한 지 3시간이 지나 다시 로그인해 주세요.'); return false; }
    if (Net.enabled) { const u = Net.adminUser(); if (!u || u.uid !== s.id) { logout('관리자 로그인이 풀렸어요. 다시 로그인해 주세요.'); return false; } }
    if (s.role === 'owner') return true;
    try {
      const a = await AStore.get('admins/' + s.id, { admin: true });
      if (!a || a.status !== 'approved') { logout('관리자 권한이 없어요. (승인이 취소되었거나 회수됨)'); return false; }
    } catch (e) { msg(errText(e), 'err'); return false; }
    return true;
  }

  // ---------- 화면 그리기 ----------
  function render() {
    clearInterval(S.timer);
    $('admWho').innerHTML = S.sess ? `${esc(who())} <button type="button" class="ab tiny" id="admLogout">로그아웃</button>` : '';
    if (S.sess) $('admLogout').addEventListener('click', () => logout());
    $('admNet').className = 'adm-net ' + (Net.enabled ? 'on' : 'off');
    $('admNet').textContent = Net.enabled ? '🌐 온라인 서버 연결됨 — 모든 조치가 모든 기기·모든 학생에게 바로 적용돼요.' : '💻 이 기기 모드 — 온라인 서버가 연결되지 않아 이 브라우저(이 컴퓨터)에만 적용돼요.';
    if (S.view === 'gate') renderGate();
    else if (S.view === 'auth') renderAuth();
    else renderDash();
  }

  // 1단계: 관리자 모드 비밀번호
  function renderGate() {
    body.innerHTML = `
      <form class="adm-gate" id="admGateForm" autocomplete="off">
        <div class="ag-lock">🔒</div>
        <h2>관리자 모드 비밀번호</h2>
        <p class="adm-tip">선생님(관리자)만 들어갈 수 있어요.</p>
        <input type="password" id="admGatePw" class="ai" placeholder="비밀번호" maxlength="40" autocomplete="off">
        <button type="submit" class="ab pri big">들어가기</button>
      </form>`;
    const f = $('admGateForm'), pw = $('admGatePw');
    setTimeout(() => pw.focus(), 40);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const tr = ss.get(TRY_KEY) || { n: 0, until: 0 };
      if (tr.until > Date.now()) { msg(`비밀번호를 여러 번 틀렸어요. ${Math.ceil((tr.until - Date.now()) / 1000)}초 뒤에 다시 해 주세요.`, 'err'); return; }
      if (await sha('riftline-admin-gate:' + pw.value) === GATE_HASH) {
        ss.set(TRY_KEY, null); ss.set(GATE_KEY, Date.now() + SESS_MAX);
        if (sfx) sfx.correct();
        S.view = 'auth'; render(); msg('');
      } else {
        tr.n++; if (tr.n >= 5) { tr.until = Date.now() + 60e3; tr.n = 0; }
        ss.set(TRY_KEY, tr);
        if (sfx) sfx.wrong();
        f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
        pw.value = ''; msg(tr.until > Date.now() ? '5번 틀려서 1분 동안 잠겨요.' : '비밀번호가 맞지 않아요.', 'err');
      }
    });
  }

  // 2단계: 관리자 로그인 · 권한 요청 · 아름쌤 전용
  function renderAuth() {
    if (Net.enabled) { renderCloudAuth(); return; }
    const T = S.authTab;
    body.innerHTML = `
      <div class="adm-info">🛡 계정·기록·게임 시작 제한을 관리하려면 기획·제작자 <b>${OWNER}</b>의 승인을 받은 관리자로 로그인해야 해요.</div>
      <div class="adm-tabs">
        <button type="button" class="at ${T === 'login' ? 'on' : ''}" data-at="login">🔑 관리자 로그인</button>
        <button type="button" class="at ${T === 'request' ? 'on' : ''}" data-at="request">📝 관리자 권한 요청하기</button>
        <button type="button" class="at owner ${T === 'owner' ? 'on' : ''}" data-at="owner">👑 ${OWNER} 전용</button>
      </div>
      <div id="admAuthBody"></div>`;
    body.querySelectorAll('[data-at]').forEach((b) => b.addEventListener('click', () => { S.authTab = b.dataset.at; renderAuth(); msg(''); }));
    const box = $('admAuthBody');
    if (T === 'login') {
      box.innerHTML = `
        <form class="adm-form" id="admLoginForm" autocomplete="off">
          <label>소속 <input class="ai" id="alOrg" maxlength="20" placeholder="예: 인천상정중학교"></label>
          <label>성함 <input class="ai" id="alName" maxlength="10" placeholder="예: 홍길동"></label>
          <label>관리자 비밀번호 <input class="ai" id="alPw" type="password" maxlength="20" placeholder="권한 요청 때 정한 비밀번호"></label>
          <button type="submit" class="ab pri big">로그인</button>
          <p class="adm-tip">아직 관리자가 아니라면 <b>📝 관리자 권한 요청하기</b>에서 먼저 요청해 주세요.</p>
        </form>`;
      setTimeout(() => $('alOrg').focus(), 40);
      $('admLoginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const org = $('alOrg').value.trim(), name = $('alName').value.trim(), pw = $('alPw').value;
        if (!org || !name || !pw) { msg('소속·성함·비밀번호를 모두 써 주세요.', 'err'); return; }
        try {
          const id = keyOf(org + '·' + name);
          const a = await AStore.get('admins/' + id);
          if (!a) { msg('등록된 관리자 정보가 없어요. 소속·성함을 확인하거나 먼저 권한을 요청해 주세요.', 'err'); return; }
          if (a.hash !== await sha(a.salt + ':' + pw)) { msg('비밀번호가 맞지 않아요.', 'err'); if (sfx) sfx.wrong(); return; }
          if (a.status === 'pending') { msg(`⏳ 아직 ${OWNER}의 승인을 기다리는 중이에요. 승인되면 로그인할 수 있어요.`, 'warn'); return; }
          if (a.status === 'rejected') { msg(`요청이 승인되지 않았어요. ${OWNER}께 문의해 주세요.`, 'err'); return; }
          if (a.status !== 'approved') { msg(`관리자 권한이 회수되었어요. ${OWNER}께 문의해 주세요.`, 'err'); return; }
          S.sess = { role: 'admin', id, org: a.org, name: a.name, at: Date.now() }; ss.set(SESS_KEY, S.sess);
          if (sfx) sfx.correct();
          log('로그인'); S.view = 'dash'; S.tab = 'accounts'; render(); msg(`어서 오세요, ${esc(a.name)} 선생님!`, 'ok');
        } catch (err) { msg(errText(err), 'err'); }
      });
    } else if (T === 'request') {
      box.innerHTML = `
        <form class="adm-form" id="admReqForm" autocomplete="off">
          <label>소속 <span class="hint">2~20자</span><input class="ai" id="arOrg" maxlength="20" placeholder="예: 인천상정중학교"></label>
          <label>성함 <span class="hint">2~10자</span><input class="ai" id="arName" maxlength="10" placeholder="예: 홍길동"></label>
          <label>관리자 비밀번호 정하기 <span class="hint">4~20자 · 승인 뒤 로그인할 때 써요</span><input class="ai" id="arPw" type="password" maxlength="20"></label>
          <label>비밀번호 한 번 더 <input class="ai" id="arPw2" type="password" maxlength="20"></label>
          <button type="submit" class="ab pri big">📨 ${OWNER}에게 권한 요청 보내기</button>
          <p class="adm-tip">${OWNER}이 승인하면 <b>🔑 관리자 로그인</b>으로 들어올 수 있어요.</p>
        </form>`;
      setTimeout(() => $('arOrg').focus(), 40);
      $('admReqForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const org = $('arOrg').value.trim().replace(/\s+/g, ' '), name = $('arName').value.trim().replace(/\s+/g, ' '), pw = $('arPw').value, pw2 = $('arPw2').value;
        if (org.length < 2 || org.length > 20) { msg('소속을 2~20자로 써 주세요.', 'err'); return; }
        if (name.length < 2 || name.length > 10) { msg('성함을 2~10자로 써 주세요.', 'err'); return; }
        if (/[<>]/.test(org + name)) { msg('소속·성함에 < > 기호는 쓸 수 없어요.', 'err'); return; }
        if (pw.length < 4 || pw.length > 20) { msg('비밀번호는 4~20자로 정해 주세요.', 'err'); return; }
        if (pw !== pw2) { msg('비밀번호 두 개가 서로 달라요.', 'err'); return; }
        try {
          const id = keyOf(org + '·' + name);
          const a = await AStore.get('admins/' + id);
          if (a && a.status === 'approved') { msg('이미 승인된 관리자예요. 🔑 관리자 로그인으로 들어가 주세요.', 'warn'); return; }
          if (a && a.status === 'pending') { msg(`이미 요청이 들어가 있어요. ${OWNER}의 승인을 기다려 주세요.`, 'warn'); return; }
          const salt = newSalt();
          await AStore.set('admins/' + id, { org, name, salt, hash: await sha(salt + ':' + pw), status: 'pending', reqAt: Net.now() });
          await AStore.push('log', { t: Net.now(), who: `${org} ${name} 선생님`, act: '관리자 권한 요청' });
          if (sfx) sfx.correct();
          S.authTab = 'login'; renderAuth();
          msg(`📨 요청을 보냈어요! ${OWNER}이 승인하면 로그인할 수 있어요.`, 'ok');
        } catch (err) { msg(errText(err), 'err'); }
      });
    } else {
      box.innerHTML = '<p class="adm-tip">확인하는 중…</p>';
      AStore.get('owner').then((o) => {
        if (S.view !== 'auth' || S.authTab !== 'owner') return;
        if (!o || !o.hash) {
          box.innerHTML = `
            <form class="adm-form" id="admOwnSet" autocomplete="off">
              <div class="adm-info warn">👑 처음 한 번만: <b>${OWNER} 전용 비밀번호</b>를 정해 주세요. 정한 뒤에는 ${OWNER}만 관리자를 승인할 수 있어요.</div>
              <label>${OWNER} 전용 비밀번호 <span class="hint">6~30자</span><input class="ai" id="aoPw" type="password" maxlength="30"></label>
              <label>한 번 더 <input class="ai" id="aoPw2" type="password" maxlength="30"></label>
              <button type="submit" class="ab gold big">👑 비밀번호 정하고 들어가기</button>
            </form>`;
          setTimeout(() => $('aoPw').focus(), 40);
          $('admOwnSet').addEventListener('submit', async (e) => {
            e.preventDefault();
            const pw = $('aoPw').value, pw2 = $('aoPw2').value;
            if (pw.length < 6 || pw.length > 30) { msg('6~30자로 정해 주세요.', 'err'); return; }
            if (pw !== pw2) { msg('두 비밀번호가 서로 달라요.', 'err'); return; }
            try {
              const again = await AStore.get('owner');
              if (again && again.hash) { msg('이미 비밀번호가 정해져 있어요.', 'err'); renderAuth(); return; }
              const salt = newSalt();
              await AStore.set('owner', { salt, hash: await sha(salt + ':' + pw), at: Net.now() });
              ownerIn();
            } catch (err) { msg(errText(err), 'err'); }
          });
        } else {
          box.innerHTML = `
            <form class="adm-form" id="admOwnIn" autocomplete="off">
              <label>${OWNER} 전용 비밀번호 <input class="ai" id="aoPw" type="password" maxlength="30"></label>
              <button type="submit" class="ab gold big">👑 들어가기</button>
              <p class="adm-tip">관리자 요청 승인 · 관리자 목록 · 관리 기록은 ${OWNER}만 볼 수 있어요.</p>
            </form>`;
          setTimeout(() => $('aoPw').focus(), 40);
          $('admOwnIn').addEventListener('submit', async (e) => {
            e.preventDefault();
            const tr = ss.get(TRY_KEY + '.o') || { n: 0, until: 0 };
            if (tr.until > Date.now()) { msg('여러 번 틀려서 잠깐 잠겼어요. 1분 뒤에 다시 해 주세요.', 'err'); return; }
            const cur = await AStore.get('owner');
            if (cur && cur.hash === await sha(cur.salt + ':' + $('aoPw').value)) { ss.set(TRY_KEY + '.o', null); ownerIn(); }
            else {
              tr.n++; if (tr.n >= 5) { tr.until = Date.now() + 60e3; tr.n = 0; } ss.set(TRY_KEY + '.o', tr);
              if (sfx) sfx.wrong(); $('aoPw').value = ''; msg('비밀번호가 맞지 않아요.', 'err');
            }
          });
        }
      }).catch((err) => { box.innerHTML = ''; msg(errText(err), 'err'); });
    }
  }
  // ---------- 🔒 온라인 서버: 구글 계정 로그인 ----------
  function googleErr(e) {
    const c = (e && e.code) || '';
    if (/popup-closed|cancelled-popup/.test(c)) return '구글 로그인 창이 닫혔어요. 다시 눌러 주세요.';
    if (/popup-blocked/.test(c)) return '팝업이 막혔어요. 주소창 오른쪽의 팝업 차단 표시를 눌러 허용한 뒤 다시 눌러 주세요.';
    if (/unauthorized-domain/.test(c)) return 'Firebase 콘솔 → Authentication → 설정 → 승인된 도메인에 이 사이트 주소를 추가해야 해요.';
    if (/operation-not-allowed|configuration-not-found/.test(c)) return 'Firebase 콘솔 → Authentication에서 Google 로그인을 켜야 해요.';
    return '구글 로그인 중 문제가 생겼어요: ' + (c || (e && e.message) || '');
  }
  function renderCloudAuth() {
    const u = Net.adminUser();
    if (u) { resolveRole(); return; }
    body.innerHTML = `
      <div class="adm-gate">
        <div class="ag-lock">🔑</div>
        <h2>구글 계정으로 로그인</h2>
        <p class="adm-tip">계정·기록·게임 시작 제한은 기획·제작자 <b>${OWNER}</b>의 승인을 받은 선생님만 관리할 수 있어요.<br>처음이면 로그인한 뒤 <b>소속·성함</b>을 적어 권한을 요청해 주세요.</p>
        <button type="button" class="ab pri big" id="admGoogle">🔑 구글 계정으로 로그인</button>
        <p class="adm-tip">🔒 서버가 직접 확인해서, 승인받지 않은 계정은 관리 기능을 절대 쓸 수 없어요.<br>이 창(탭)을 닫으면 관리자 로그인은 저절로 풀려요.</p>
      </div>`;
    $('admGoogle').addEventListener('click', async () => {
      try { await Net.adminGoogle(); msg(''); resolveRole(); } catch (e) { msg(googleErr(e), 'err'); }
    });
  }
  async function resolveRole() {
    const u = Net.adminUser(); if (!u) { renderCloudAuth(); return; }
    body.innerHTML = '<p class="adm-tip" style="text-align:center">권한을 확인하는 중…</p>';
    // 아름쌤인지는 서버 규칙만 알고 있다: 아름쌤만 쓸 수 있는 자리에 써 보고, 되면 아름쌤
    try {
      await Net.aSet('admin/ownerSeen', { t: Net.now(), email: u.email });
      S.sess = { role: 'owner', id: u.uid, org: '', name: OWNER, email: u.email, at: Date.now() }; ss.set(SESS_KEY, S.sess);
      if (sfx) sfx.correct();
      log('로그인'); S.view = 'dash'; S.tab = 'admins'; render(); msg(`어서 오세요, ${OWNER}! 👑`, 'ok');
      return;
    } catch (e) { /* 아름쌤이 아님 */ }
    let a = null;
    try { a = await AStore.get('admins/' + u.uid, { admin: true }); } catch (e) { msg(errText(e), 'err'); }
    if (a && a.status === 'approved') {
      S.sess = { role: 'admin', id: u.uid, org: a.org, name: a.name, email: u.email, at: Date.now() }; ss.set(SESS_KEY, S.sess);
      if (sfx) sfx.correct();
      log('로그인'); S.view = 'dash'; S.tab = 'accounts'; render(); msg(`어서 오세요, ${esc(a.name)} 선생님!`, 'ok');
      return;
    }
    renderRequest(u, a);
  }
  function renderRequest(u, a) {
    const st = a && a.status;
    let top = '';
    if (st === 'pending') top = `<div class="adm-info warn">⏳ <b>${esc(a.org)} ${esc(a.name)}</b> 선생님의 권한 요청을 ${OWNER}이 확인하고 있어요. (${fmtDate(a.reqAt)})<br>승인되면 아래 <b>다시 확인</b>을 눌러 주세요.</div>`;
    else if (st === 'rejected') top = `<div class="adm-info warn">요청이 승인되지 않았어요. 필요하면 ${OWNER}께 여쭤본 뒤 다시 요청해 주세요.</div>`;
    else if (st === 'revoked') top = `<div class="adm-info warn">관리자 권한이 회수되었어요. 필요하면 ${OWNER}께 여쭤본 뒤 다시 요청해 주세요.</div>`;
    body.innerHTML = `
      <div class="adm-info">🔑 로그인한 구글 계정: <b>${esc(u.email)}</b> <button type="button" class="ab tiny" id="admSwitch">다른 계정으로</button></div>
      ${top}
      ${st === 'pending' ? '<div class="aa-row"><button type="button" class="ab pri big" id="admRecheck">↻ 다시 확인</button></div>' : `
      <form class="adm-form" id="admReqForm" autocomplete="off">
        <h3 style="margin:4px 0;font-weight:400;color:#ffd24a">📝 ${OWNER}에게 관리자 권한 요청하기</h3>
        <label>소속 <span class="hint">2~20자</span><input class="ai" id="arOrg" maxlength="20" placeholder="예: 인천상정중학교"></label>
        <label>성함 <span class="hint">2~10자</span><input class="ai" id="arName" maxlength="10" placeholder="예: 홍길동"></label>
        <button type="submit" class="ab pri big">📨 권한 요청 보내기</button>
        <p class="adm-tip">${OWNER}이 승인하면 이 구글 계정으로 관리 기능을 쓸 수 있어요.</p>
      </form>`}`;
    $('admSwitch').addEventListener('click', async () => { await Net.adminSignOut(); renderCloudAuth(); });
    if (st === 'pending') { $('admRecheck').addEventListener('click', () => resolveRole()); return; }
    setTimeout(() => $('arOrg').focus(), 40);
    $('admReqForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const org = $('arOrg').value.trim().replace(/\s+/g, ' '), name = $('arName').value.trim().replace(/\s+/g, ' ');
      if (org.length < 2 || org.length > 20) { msg('소속을 2~20자로 써 주세요.', 'err'); return; }
      if (name.length < 2 || name.length > 10) { msg('성함을 2~10자로 써 주세요.', 'err'); return; }
      if (/[<>]/.test(org + name)) { msg('소속·성함에 < > 기호는 쓸 수 없어요.', 'err'); return; }
      try {
        await AStore.set('admins/' + u.uid, { org, name, email: u.email, status: 'pending', reqAt: Net.now() });
        if (sfx) sfx.correct();
        msg(`📨 요청을 보냈어요! ${OWNER}이 승인하면 관리 기능을 쓸 수 있어요.`, 'ok');
        resolveRole();
      } catch (err) { msg(errText(err), 'err'); }
    });
  }
  function ownerIn() {
    S.sess = { role: 'owner', id: 'owner', org: '', name: OWNER, at: Date.now() }; ss.set(SESS_KEY, S.sess);
    if (sfx) sfx.correct();
    log('로그인'); S.view = 'dash'; S.tab = 'admins'; render(); msg(`어서 오세요, ${OWNER}! 👑`, 'ok');
  }

  // ---------- 관리 화면 ----------
  function renderDash() {
    const owner = S.sess && S.sess.role === 'owner';
    if (!owner && (S.tab === 'admins' || S.tab === 'log')) S.tab = 'accounts';
    const pend = S.admins ? Object.values(S.admins).filter((a) => a && a.status === 'pending').length : 0;
    body.innerHTML = `
      <div class="adm-tabs">
        <button type="button" class="at ${S.tab === 'accounts' ? 'on' : ''}" data-tab="accounts">👥 계정 관리</button>
        <button type="button" class="at ${S.tab === 'records' ? 'on' : ''}" data-tab="records">🏆 기록 삭제</button>
        <button type="button" class="at ${S.tab === 'lock' ? 'on' : ''}" data-tab="lock">⛔ 게임 시작 제한</button>
        ${owner ? `<button type="button" class="at owner ${S.tab === 'admins' ? 'on' : ''}" data-tab="admins">👑 관리자 목록${pend ? ` <i class="badge">${pend}</i>` : ''}</button>
        <button type="button" class="at owner ${S.tab === 'log' ? 'on' : ''}" data-tab="log">📜 관리 기록</button>` : ''}
      </div>
      <div id="admTab"></div>`;
    body.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { S.tab = b.dataset.tab; renderDash(); }));
    if (owner && !S.unAdmins) S.unAdmins = AStore.watch('admins', (v) => { S.admins = v || {}; if (S.open && S.view === 'dash') { updatePendBadge(); if (S.tab === 'admins') drawAdmins(); } }, { admin: true });
    if (S.tab === 'accounts') tabAccounts();
    else if (S.tab === 'records') tabRecords();
    else if (S.tab === 'lock') tabLock();
    else if (S.tab === 'admins') tabAdmins();
    else tabLog();
  }
  function updatePendBadge() {
    const b = body.querySelector('[data-tab="admins"]'); if (!b) return;
    const pend = Object.values(S.admins || {}).filter((a) => a && a.status === 'pending').length;
    b.innerHTML = '👑 관리자 목록' + (pend ? ` <i class="badge">${pend}</i>` : '');
  }

  // 👥 계정 관리 ------------------------------------------------------
  async function loadUsers() {
    if (Net.enabled) S.users = (await Net.aGet('users')) || {};
    else S.users = Save.allLocal() || {};
    S.susp = (await AStore.get('suspend', { admin: true })) || {};
  }
  function tabAccounts() {
    const box = $('admTab');
    box.innerHTML = `
      <div class="adm-bar">
        <input class="ai" id="auFind" placeholder="🔍 닉네임 찾기" value="${esc(S.filter)}" maxlength="10">
        <button type="button" class="ab" id="auReload">↻ 새로고침</button>
        <span class="adm-count" id="auCount"></span>
      </div>
      <p class="adm-tip">🛡 <b>임시보호</b>: 그 계정으로 로그인·게임 시작을 막아요 (기록은 그대로). 언제든 <b>해제</b>할 수 있어요. · 🗑 <b>계정 삭제</b>는 되돌릴 수 없어요.</p>
      <div class="adm-table-wrap"><table class="adm-table" id="auTable"><tr><td>불러오는 중…</td></tr></table></div>`;
    $('auFind').addEventListener('input', () => { S.filter = $('auFind').value.trim(); drawUsers(); });
    $('auReload').addEventListener('click', () => { S.users = null; tabAccounts(); });
    if (S.users) drawUsers();
    else loadUsers().then(() => { if (S.tab === 'accounts' && S.view === 'dash') drawUsers(); }).catch((e) => { $('auTable').innerHTML = ''; msg(errText(e), 'err'); });
  }
  function drawUsers() {
    const t = $('auTable'); if (!t || !S.users) return;
    const f = S.filter.toLowerCase();
    const list = Object.entries(S.users).filter(([n, u]) => u && typeof u === 'object' && (!f || n.toLowerCase().includes(f)))
      .sort((a, b) => (b[1].created || 0) - (a[1].created || 0));
    $('auCount').textContent = `모두 ${Object.keys(S.users).length}명` + (f ? ` · 찾은 계정 ${list.length}명` : '');
    if (!list.length) { t.innerHTML = '<tr><td class="empty">계정이 없어요.</td></tr>'; return; }
    let h = '<tr><th>닉네임</th><th>만든 날</th><th>스테이지</th><th>⏱ 기록</th><th>🥟</th><th>상태</th><th>관리</th></tr>';
    for (const [nick, u] of list.slice(0, 400)) {
      const st = u.stages || {}; const cleared = Object.keys(st).filter((k) => st[k] && st[k].stars > 0).length;
      const stars = Object.values(st).reduce((a, s) => a + ((s && s.stars) || 0), 0);
      const recN = Object.values(u.records || {}).reduce((a, l) => a + ((l && l.length) || 0), 0) + ((u.endless && u.endless.length) || 0);
      const sus = S.susp[keyOf(nick)];
      h += `<tr class="${sus ? 'sus' : ''}"><td><b>${esc(nick)}</b></td><td>${fmtDate(u.created)}</td><td>${cleared}단계 · ★${stars}</td><td>${recN}개</td><td>${u.bao || 0}</td>`
        + `<td>${sus ? `<span class="pill sus" title="${esc(fmtDate(sus.at))} · ${esc(sus.by || '')}">🛡 임시보호</span>` : '<span class="pill ok">정상</span>'}</td>`
        + `<td class="acts">${sus ? `<button type="button" class="ab ok sm" data-u="unsus" data-n="${esc(nick)}">🔓 해제</button>` : `<button type="button" class="ab warn sm" data-u="sus" data-n="${esc(nick)}">🛡 임시보호</button>`}`
        + `<button type="button" class="ab sm" data-u="wipe" data-n="${esc(nick)}" ${recN ? '' : 'disabled'}>🧹 기록 삭제</button>`
        + `<button type="button" class="ab dng sm" data-u="del" data-n="${esc(nick)}">🗑 계정 삭제</button></td></tr>`;
    }
    if (list.length > 400) h += `<tr><td colspan="7" class="empty">… ${list.length - 400}명 더 있어요. 닉네임으로 찾아 주세요.</td></tr>`;
    t.innerHTML = h;
    t.querySelectorAll('[data-u]').forEach((b) => b.addEventListener('click', () => userAct(b.dataset.u, b.dataset.n)));
  }
  async function userAct(act, nick) {
    if (!(await ensure())) return;
    const k = keyOf(nick);
    try {
      if (act === 'sus') {
        if (!(await ask('🛡 임시보호 조치', `<b>${esc(nick)}</b> 계정을 임시보호할까요?<br>로그인과 게임 시작이 막히고, 지금 접속 중이면 바로 로그아웃돼요. 기록은 지워지지 않고, 언제든 해제할 수 있어요.`, '🛡 임시보호하기', 'warn'))) return;
        await AStore.set('suspend/' + k, { nick, at: Net.now(), by: who() });
        S.susp[k] = { nick, at: Net.now(), by: who() }; log(`임시보호: ${nick}`); msg(`🛡 ${esc(nick)} 계정을 임시보호했어요.`, 'ok');
      } else if (act === 'unsus') {
        await AStore.remove('suspend/' + k);
        delete S.susp[k]; log(`임시보호 해제: ${nick}`); msg(`🔓 ${esc(nick)} 계정의 임시보호를 풀었어요.`, 'ok');
      } else if (act === 'wipe') {
        if (!(await ask('🧹 기록 전체 삭제', `<b>${esc(nick)}</b>의 시간 기록·끝없는 파도 점수와 랭킹 기록을 모두 지울까요?<br>(스테이지 별·셩지엔빠오는 그대로) 되돌릴 수 없어요.`, '🧹 모두 지우기'))) return;
        await wipeRecords(nick, 'all');
        log(`기록 전체 삭제: ${nick}`); msg(`🧹 ${esc(nick)}의 기록을 모두 지웠어요.`, 'ok');
        await loadUsers();
      } else if (act === 'del') {
        if (!(await ask('🗑 계정 삭제', `<b>${esc(nick)}</b> 계정을 완전히 지울까요?<br>모든 기록·랭킹·별·셩지엔빠오가 사라지고 <b>되돌릴 수 없어요.</b><br>(같은 닉네임은 나중에 새 계정으로 다시 만들 수 있어요)`, '🗑 영구 삭제'))) return;
        if (Net.enabled) { await Net.aRemove('users/' + k); await Net.aRemove('nicks/' + k); await removeBoards(k); }
        await AStore.set('deleted/' + k, Net.now());
        await AStore.remove('suspend/' + k); await AStore.remove('recwipe/' + k);
        Save.deleteLocal(nick);
        delete S.users[nick]; delete S.susp[k];
        log(`계정 삭제: ${nick}`); msg(`🗑 ${esc(nick)} 계정을 지웠어요.`, 'ok');
      }
      drawUsers();
    } catch (e) { msg(errText(e), 'err'); }
  }
  async function removeBoards(k, only = null) {
    if (!Net.enabled) return;
    const boards = (await Net.dbGet('boards')) || {};
    const jobs = [];
    for (const b of Object.keys(boards)) if (boards[b] && boards[b][k] && (!only || only(b))) jobs.push(Net.aRemove(`boards/${b}/${k}`));
    await Promise.all(jobs);
  }
  // which: 'all' | 'endless' | { rk, bk }
  async function wipeRecords(nick, which) {
    const k = keyOf(nick), now = Net.now();
    const tag = which === 'all' ? '_all' : which === 'endless' ? 'endless' : which.rk;
    if (Net.enabled) {
      if (which === 'all') { await Net.aRemove(`users/${k}/records`); await Net.aRemove(`users/${k}/endless`); await removeBoards(k); }
      else if (which === 'endless') { await Net.aRemove(`users/${k}/endless`); await Net.aRemove(`boards/endless/${k}`); }
      else { await Net.aRemove(`users/${k}/records/${which.rk}`); await Net.aRemove(`boards/${which.bk}/${k}`); }
    }
    await AStore.set(`recwipe/${k}/${tag}`, now);   // 학생 기기에 남은 옛 기록도 다음 접속 때 정리된다
    Save.wipeLocal(nick, { [tag]: now });
  }

  // 🏆 기록 삭제 ------------------------------------------------------
  function tabRecords() {
    const box = $('admTab');
    const mapOpts = maps.map((m) => `<option value="${esc(m.id)}" ${m.id === S.recMap ? 'selected' : ''}>${m.icon} ${esc(m.name)}</option>`).join('');
    const layOpts = layouts.map((l) => `<option value="${esc(l.id)}" ${l.id === S.recCourse ? 'selected' : ''}>${l.icon} ${esc(l.name)}</option>`).join('');
    box.innerHTML = `
      <div class="adm-bar">
        <select class="ai" id="arMode"><option value="time" ${S.recMode === 'time' ? 'selected' : ''}>⏱ 맵·코스별 기록</option><option value="endless" ${S.recMode === 'endless' ? 'selected' : ''}>🌊 끝없는 파도</option></select>
        <select class="ai" id="arMap" ${S.recMode === 'endless' ? 'hidden' : ''}>${mapOpts}</select>
        <select class="ai" id="arCourse" ${S.recMode === 'endless' ? 'hidden' : ''}>${layOpts}</select>
        <button type="button" class="ab" id="arReload">↻ 새로고침</button>
      </div>
      <p class="adm-tip">랭킹에서 지우면 그 학생의 이 코스 기록(개인 TOP 5 포함)이 함께 지워져요. 부적절한 닉네임이나 비정상 기록을 정리할 때 써요.</p>
      <div class="adm-table-wrap"><table class="adm-table" id="arTable"><tr><td>불러오는 중…</td></tr></table></div>`;
    $('arMode').addEventListener('change', () => { S.recMode = $('arMode').value; tabRecords(); });
    $('arMap').addEventListener('change', () => { S.recMap = $('arMap').value; drawRecords(); });
    $('arCourse').addEventListener('change', () => { S.recCourse = $('arCourse').value; drawRecords(); });
    $('arReload').addEventListener('click', () => drawRecords());
    drawRecords();
  }
  async function drawRecords() {
    const t = $('arTable'); if (!t) return;
    t.innerHTML = '<tr><td>불러오는 중…</td></tr>';
    const higher = S.recMode === 'endless';
    const rk = recKey(S.recMap, S.recCourse), bk = higher ? 'endless' : boardKey(S.recMap, S.recCourse);
    const sig = S.recMode + rk; t.dataset.sig = sig;
    let list = [];
    try {
      if (Net.enabled) {
        list = ((await Net.top(bk, 50, higher)) || []).map((x) => ({ nick: x.nick, v: x.v, t: x.t }));
      } else {
        for (const [nick, u] of Object.entries(Save.allLocal() || {})) {
          const r = higher ? (u.endless || [])[0] : ((u.records || {})[rk] || [])[0];
          if (r) list.push({ nick, v: higher ? r.score : r.time, t: r.date });
        }
        list.sort((a, b) => (higher ? b.v - a.v : a.v - b.v)); list = list.slice(0, 50);
      }
    } catch (e) { msg(errText(e), 'err'); }
    if (t.dataset.sig !== sig) return;
    if (!list.length) { t.innerHTML = '<tr><td class="empty">이 랭킹에는 아직 기록이 없어요.</td></tr>'; return; }
    let h = `<tr><th>순위</th><th>닉네임</th><th>${higher ? '점수' : '기록'}</th><th>날짜</th><th>관리</th></tr>`;
    list.forEach((x, i) => {
      h += `<tr><td>${i + 1}</td><td><b>${esc(x.nick)}</b></td><td>${higher ? Number(x.v).toLocaleString() + '점' : fmtTime(x.v)}</td><td>${fmtDate(x.t)}</td>`
        + `<td class="acts"><button type="button" class="ab dng sm" data-r="${esc(x.nick)}">🗑 기록 삭제</button></td></tr>`;
    });
    t.innerHTML = h;
    t.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', async () => {
      const nick = b.dataset.r;
      if (!(await ensure())) return;
      const label = higher ? '🌊 끝없는 파도' : `${(maps.find((m) => m.id === S.recMap) || {}).name || S.recMap} · ${(layouts.find((l) => l.id === S.recCourse) || {}).name || S.recCourse}`;
      if (!(await ask('🗑 기록 삭제', `<b>${esc(nick)}</b>의 <b>${esc(label)}</b> 기록을 지울까요?<br>랭킹과 그 학생의 개인 기록에서 함께 사라지고 되돌릴 수 없어요.`, '🗑 지우기'))) return;
      try {
        await wipeRecords(nick, higher ? 'endless' : { rk, bk });
        log(`기록 삭제: ${nick} (${label})`); msg(`🗑 ${esc(nick)}의 기록을 지웠어요.`, 'ok'); S.users = null;
        drawRecords();
      } catch (e) { msg(errText(e), 'err'); }
    }));
  }

  // ⛔ 게임 시작 제한 ---------------------------------------------------
  function tabLock() {
    const box = $('admTab');
    let opts2 = ''; for (let h = 1; h <= 24; h++) opts2 += `<option value="${h}">${h}시간</option>`;
    box.innerHTML = `
      <div class="lock-status" id="alStatus"></div>
      <div class="lock-grid">
        <section class="lock-card">
          <h4>⛔ 직접 제한 / 해제</h4>
          <p class="adm-tip">버튼을 누르면 <b>모든 학생</b>이 새 게임을 시작할 수 없어요. 이미 달리는 중인 경주는 끝까지 할 수 있어요.</p>
          <div class="aa-row"><button type="button" class="ab dng big" id="alOn">⛔ 지금 바로 제한하기</button><button type="button" class="ab ok big" id="alOff">✅ 제한 풀기</button></div>
        </section>
        <section class="lock-card">
          <h4>⏳ 시간 정해서 제한</h4>
          <p class="adm-tip">정한 시간 동안 제한하고, 시간이 지나면 <b>저절로 풀려요.</b></p>
          <div class="aa-row"><select class="ai" id="alHours">${opts2}</select><button type="button" class="ab warn big" id="alTimed">⏳ 동안 제한하기</button></div>
        </section>
      </div>`;
    const draw = () => {
      const el = $('alStatus'); if (!el) return;
      const L = Gate.lockState();
      if (!L.locked) { el.className = 'lock-status free'; el.innerHTML = '🟢 지금은 누구나 게임을 시작할 수 있어요.'; }
      else if (L.until) { el.className = 'lock-status timed'; el.innerHTML = `⏳ 게임 시작 제한 중 — <b>${fmtLeft(L.left)}</b> 남음 · <b>${fmtClock(L.until)}</b>에 자동 해제<small>설정: ${esc(Gate.lock.by || '')}</small>`; }
      else { el.className = 'lock-status on'; el.innerHTML = `🔴 게임 시작 제한 중 — 직접 풀 때까지 계속돼요<small>설정: ${esc(Gate.lock.by || '')}</small>`; }
      $('alOff').disabled = !L.locked;
    };
    draw(); S.timer = setInterval(draw, 1000);
    const set = async (v, text) => {
      if (!(await ensure())) return;
      try { await AStore.set('lock', v); Gate.lock = v; draw(); log(text); msg(text, 'ok'); } catch (e) { msg(errText(e), 'err'); }
    };
    $('alOn').addEventListener('click', async () => {
      if (!(await ask('⛔ 게임 시작 제한', '지금부터 <b>모든 학생</b>이 게임을 시작할 수 없어요.<br>직접 풀 때까지 계속돼요. 제한할까요?', '⛔ 제한하기'))) return;
      set({ on: true, until: 0, by: who(), at: Net.now() }, '⛔ 게임 시작을 제한했어요 (직접 해제할 때까지)');
    });
    $('alOff').addEventListener('click', () => set({ on: false, until: 0, by: who(), at: Net.now() }, '✅ 게임 시작 제한을 풀었어요'));
    $('alTimed').addEventListener('click', async () => {
      const h = Number($('alHours').value) || 1;
      if (!(await ask('⏳ 시간 정해서 제한', `지금부터 <b>${h}시간</b> 동안 모든 학생이 게임을 시작할 수 없어요.<br><b>${fmtClock(Net.now() + h * 3600e3)}</b>에 저절로 풀려요.`, `⏳ ${h}시간 제한하기`, 'warn'))) return;
      set({ on: true, until: Net.now() + h * 3600e3, hours: h, by: who(), at: Net.now() }, `⏳ ${h}시간 동안 게임 시작을 제한했어요`);
    });
  }

  // 👑 관리자 목록 (아름쌤 전용) -----------------------------------------
  function tabAdmins() {
    const box = $('admTab');
    box.innerHTML = `
      <p class="adm-tip">선생님들이 보낸 <b>관리자 권한 요청</b>을 승인하거나 거절해요. 승인한 뒤에도 언제든 권한을 회수할 수 있어요.</p>
      <div class="adm-table-wrap"><table class="adm-table" id="aaTable"><tr><td>불러오는 중…</td></tr></table></div>
      ${Net.enabled ? `<p class="adm-tip">🔒 ${OWNER} 계정은 서버 보안 규칙에 적힌 구글 계정으로만 정해져요.</p>` : ''}
      <details class="adm-own" ${Net.enabled ? 'hidden' : ''}><summary>🔑 ${OWNER} 전용 비밀번호 바꾸기</summary>
        <form class="adm-form row" id="aoChange" autocomplete="off">
          <input class="ai" id="aoOld" type="password" placeholder="지금 비밀번호" maxlength="30">
          <input class="ai" id="aoNew" type="password" placeholder="새 비밀번호 (6~30자)" maxlength="30">
          <input class="ai" id="aoNew2" type="password" placeholder="새 비밀번호 한 번 더" maxlength="30">
          <button type="submit" class="ab gold">바꾸기</button>
        </form>
      </details>`;
    if (S.admins) drawAdmins();
    $('aoChange').addEventListener('submit', async (e) => {
      e.preventDefault();
      const o = $('aoOld').value, n1 = $('aoNew').value, n2 = $('aoNew2').value;
      try {
        const cur = await AStore.get('owner');
        if (!cur || cur.hash !== await sha(cur.salt + ':' + o)) { msg('지금 비밀번호가 맞지 않아요.', 'err'); return; }
        if (n1.length < 6 || n1.length > 30) { msg('새 비밀번호는 6~30자로 정해 주세요.', 'err'); return; }
        if (n1 !== n2) { msg('새 비밀번호 두 개가 서로 달라요.', 'err'); return; }
        const salt = newSalt();
        await AStore.set('owner', { salt, hash: await sha(salt + ':' + n1), at: Net.now() });
        log(`${OWNER} 비밀번호 변경`); msg('🔑 비밀번호를 바꿨어요.', 'ok'); e.target.reset();
      } catch (err) { msg(errText(err), 'err'); }
    });
  }
  function drawAdmins() {
    const t = $('aaTable'); if (!t || !S.admins) return;
    const order = { pending: 0, approved: 1, revoked: 2, rejected: 3 };
    const list = Object.entries(S.admins).filter(([, a]) => a && typeof a === 'object')
      .sort((a, b) => (order[a[1].status] ?? 9) - (order[b[1].status] ?? 9) || (b[1].reqAt || 0) - (a[1].reqAt || 0));
    if (!list.length) { t.innerHTML = '<tr><td class="empty">아직 관리자 요청이 없어요.</td></tr>'; return; }
    const pill = { pending: '<span class="pill wait">⏳ 승인 대기</span>', approved: '<span class="pill ok">✅ 승인됨</span>', rejected: '<span class="pill no">❌ 거절됨</span>', revoked: '<span class="pill no">⛔ 권한 회수</span>' };
    let h = `<tr><th>상태</th><th>소속</th><th>성함</th>${Net.enabled ? '<th>구글 계정</th>' : ''}<th>요청한 때</th><th>처리한 때</th><th>관리</th></tr>`;
    for (const [id, a] of list) {
      let btn = '';
      if (a.status === 'pending') btn = `<button type="button" class="ab ok sm" data-a="approve" data-id="${esc(id)}">✅ 승인</button><button type="button" class="ab warn sm" data-a="reject" data-id="${esc(id)}">❌ 거절</button>`;
      else if (a.status === 'approved') btn = `<button type="button" class="ab warn sm" data-a="revoke" data-id="${esc(id)}">⛔ 권한 회수</button>`;
      else btn = `<button type="button" class="ab ok sm" data-a="approve" data-id="${esc(id)}">✅ 다시 승인</button>`;
      btn += `<button type="button" class="ab dng sm" data-a="remove" data-id="${esc(id)}">🗑 목록에서 삭제</button>`;
      h += `<tr class="st-${esc(a.status)}"><td>${pill[a.status] || esc(a.status)}</td><td>${esc(a.org)}</td><td><b>${esc(a.name)}</b></td>${Net.enabled ? `<td>${esc(a.email || '')}</td>` : ''}<td>${fmtDate(a.reqAt)}</td><td>${fmtDate(a.decidedAt)}</td><td class="acts">${btn}</td></tr>`;
    }
    t.innerHTML = h;
    t.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => adminAct(b.dataset.a, b.dataset.id)));
  }
  async function adminAct(act, id) {
    if (!(await ensure())) return;
    const a = S.admins[id]; if (!a) return;
    const nm = `${a.org} ${a.name}`;
    try {
      if (act === 'remove') {
        if (!(await ask('🗑 목록에서 삭제', `<b>${esc(nm)}</b> 선생님을 관리자 목록에서 지울까요?<br>다시 쓰려면 권한 요청부터 새로 해야 해요.`, '🗑 지우기'))) return;
        await AStore.remove('admins/' + id); delete S.admins[id]; log(`관리자 목록 삭제: ${nm}`); msg('지웠어요.', 'ok');
      } else {
        if (act === 'revoke' && !(await ask('⛔ 권한 회수', `<b>${esc(nm)}</b> 선생님의 관리자 권한을 회수할까요?<br>지금 관리자 모드를 쓰는 중이어도 다음 조치부터 막혀요.`, '⛔ 회수하기', 'warn'))) return;
        const status = act === 'approve' ? 'approved' : act === 'reject' ? 'rejected' : 'revoked';
        const v = Object.assign({}, a, { status, decidedAt: Net.now() });
        await AStore.set('admins/' + id, v); S.admins[id] = v;
        const word = { approved: '✅ 승인', rejected: '❌ 거절', revoked: '⛔ 권한 회수' }[status];
        log(`${word}: ${nm}`); msg(`${word} — ${esc(nm)} 선생님`, 'ok');
      }
      drawAdmins(); updatePendBadge();
    } catch (e) { msg(errText(e), 'err'); }
  }

  // 📜 관리 기록 (아름쌤 전용) -------------------------------------------
  function tabLog() {
    const box = $('admTab');
    box.innerHTML = `
      <div class="adm-bar"><button type="button" class="ab" id="lgReload">↻ 새로고침</button><button type="button" class="ab dng" id="lgClear">기록 비우기</button><span class="adm-count">최근 150개까지 보여요</span></div>
      <div class="adm-table-wrap"><table class="adm-table" id="lgTable"><tr><td>불러오는 중…</td></tr></table></div>`;
    const draw = async () => {
      try {
        const v = (await AStore.get('log', { admin: true })) || {};
        const list = Object.entries(v).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => (b.t || 0) - (a.t || 0));
        // 오래된 기록은 300개를 넘으면 정리
        if (list.length > 300 && S.sess && S.sess.role === 'owner') for (const x of list.slice(300)) AStore.remove('log/' + x.id).catch(() => {});
        const t = $('lgTable'); if (!t) return;
        t.innerHTML = list.length ? '<tr><th>때</th><th>누가</th><th>무엇을</th></tr>' + list.slice(0, 150).map((x) => `<tr><td>${fmtDate(x.t)}</td><td>${esc(x.who)}</td><td>${esc(x.act)}</td></tr>`).join('') : '<tr><td class="empty">기록이 없어요.</td></tr>';
      } catch (e) { msg(errText(e), 'err'); }
    };
    draw();
    $('lgReload').addEventListener('click', draw);
    $('lgClear').addEventListener('click', async () => {
      if (!(await ensure())) return;
      if (!(await ask('관리 기록 비우기', '지금까지의 관리 기록을 모두 지울까요?', '지우기'))) return;
      try { await AStore.remove('log'); await log('관리 기록 비움'); draw(); } catch (e) { msg(errText(e), 'err'); }
    });
  }

  return { open, close, get isOpen() { return S.open; } };
}
