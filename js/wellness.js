// 🌙 오래 했을 때 쉬어 가기
// 한 사람이 1시간 20분 넘게 계속 즐기면(10분 넘게 쉬면 처음부터 다시 셈),
// 진행 중인 판이 끝난 뒤 시력 보호·스트레칭 안내와 5분짜리 쉬는 시간 음악을 띄운다.
// 음악이 끝나면 [오늘은 그만할래요] / [조금만 더 할래요] 창이 나온다.
// 새로고침해도 쉬는 시간은 이어진다. (주소 끝에 ?breaktest 를 붙이면 40초 만에 시험해 볼 수 있어요)
const PLAY_KEY = 'riftline.play.v1';
const BREAK_KEY = 'riftline.break.v1';
const TEST = /[?&]breaktest/i.test(location.search);
export const PLAY_LIMIT = TEST ? 40e3 : 80 * 60e3;   // 1시간 20분
export const BREAK_LEN = TEST ? 30e3 : 5 * 60e3;     // 쉬는 시간 음악 5분
const GAP = 10 * 60e3;                                // 10분 넘게 안 했으면 새로 셈

const STEPS = [
  { icon: '🌳', title: '먼 곳 바라보기', text: '창밖으로 <b>6m보다 먼 곳</b>을 20초 동안 바라봐요. 초록 나무나 하늘이면 더 좋아요.' },
  { icon: '😌', title: '눈 감고 쉬기', text: '눈을 살며시 감고 천천히 숨을 쉬어요. 하나… 둘… 셋… 눈이 촉촉해져요.' },
  { icon: '✨', title: '깜빡깜빡 · 눈동자 굴리기', text: '눈을 크게 떴다 꼭 감기 <b>10번</b>! 눈동자를 위·아래·왼쪽·오른쪽으로 천천히 굴려요.' },
  { icon: '🙆', title: '목 스트레칭', text: '고개를 천천히 오른쪽으로 기울이고 <b>10초</b>, 왼쪽으로도 <b>10초</b> 버텨요.' },
  { icon: '🤷', title: '어깨 으쓱 툭', text: '어깨를 귀까지 으쓱 올렸다가 툭 떨어뜨려요. <b>5번</b> 반복!' },
  { icon: '🙌', title: '기지개 쭉~', text: '깍지를 끼고 두 팔을 하늘로 쭉 뻗어요. 몸이 길어지는 느낌으로 <b>10초</b>!' },
  { icon: '🔄', title: '허리 비틀기', text: '의자에 바르게 앉아 상체를 천천히 왼쪽, 오른쪽으로 돌려요.' },
  { icon: '✋', title: '손목 · 손가락 풀기', text: '손목을 빙글빙글 돌리고, 주먹 꽉 쥐었다 쫙 펴기 <b>10번</b>!' },
  { icon: '🚶', title: '일어나서 걷기', text: '자리에서 일어나 물 한 잔 마시고, 교실이나 방을 가볍게 걸어요.' },
  { icon: '💧', title: '깊은 숨 마무리', text: '코로 크게 들이쉬고 입으로 후~ 내쉬어요. 오늘도 정말 수고했어요!' },
];

// 쉬는 시간 그림 (직접 그린 SVG): 노을 진 바다 · 빛을 돌리는 등대 · 기지개 켜는 수호대원
const ART = `
<svg class="wl-art" viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="등대 앞에서 기지개를 켜는 수호대원">
  <defs>
    <linearGradient id="wlSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1f4a"/><stop offset=".55" stop-color="#6a3f86"/><stop offset=".85" stop-color="#ff9a6a"/><stop offset="1" stop-color="#ffc98a"/></linearGradient>
    <linearGradient id="wlSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a5d9a"/><stop offset="1" stop-color="#14305e"/></linearGradient>
    <radialGradient id="wlMoon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c8" stop-opacity=".9"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient>
    <linearGradient id="wlBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3a0" stop-opacity=".85"/><stop offset="1" stop-color="#fff3a0" stop-opacity="0"/></linearGradient>
    <clipPath id="wlClip"><rect width="360" height="200" rx="18"/></clipPath>
  </defs>
  <g clip-path="url(#wlClip)">
    <rect width="360" height="200" fill="url(#wlSky)"/>
    <circle cx="300" cy="42" r="30" fill="url(#wlMoon)"/>
    <path d="M300 26a16 16 0 1 0 12 27a13 13 0 1 1-12-27z" fill="#fff4c2"/>
    <g class="wl-stars" fill="#fff"><circle cx="40" cy="24" r="1.6"/><circle cx="120" cy="16" r="1.2"/><circle cx="182" cy="38" r="1.5"/><circle cx="246" cy="20" r="1.1"/><circle cx="330" cy="88" r="1.2"/><circle cx="80" cy="56" r="1"/><circle cx="214" cy="64" r="1"/></g>
    <g class="wl-beam"><polygon points="62,62 360,20 360,104" fill="url(#wlBeam)"/></g>
    <rect y="142" width="360" height="58" fill="url(#wlSea)"/>
    <path class="wl-wave" d="M-40 150 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#9fd8ff" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    <path class="wl-wave b" d="M-40 170 q20 -5 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#6fb4f0" stroke-width="2" stroke-linecap="round" opacity=".6"/>
    <!-- 등대 -->
    <path d="M26 152 h76 l-8 -10 h-60 z" fill="#4a3b3b"/>
    <path d="M46 142 L52 72 L72 72 L78 142 Z" fill="#fff"/>
    <path d="M48.8 118 L75.2 118 L76.6 130 L47.4 130 Z M50.6 96 L73.4 96 L74.6 107 L49.4 107 Z M52 78 L72 78 L72.8 86 L51.2 86 Z" fill="#e8414f"/>
    <rect x="50" y="66" width="24" height="7" rx="2" fill="#3a3a5a"/>
    <rect x="53" y="50" width="18" height="16" rx="3" fill="#fff3a0" class="wl-lamp"/>
    <path d="M50 50 L62 38 L74 50 Z" fill="#e8414f"/>
    <!-- 나무 부두 -->
    <rect x="176" y="150" width="120" height="8" rx="3" fill="#9a6a3a"/>
    <rect x="186" y="158" width="6" height="22" fill="#7a4e28"/><rect x="278" y="158" width="6" height="22" fill="#7a4e28"/>
    <!-- 기지개 켜는 수호대원 -->
    <g class="wl-kid">
      <g class="wl-arm l"><path d="M222 112 L204 80" stroke="#2fb8d8" stroke-width="9" stroke-linecap="round"/><circle cx="203" cy="77" r="6" fill="#ffd9b8"/></g>
      <g class="wl-arm r"><path d="M250 112 L268 80" stroke="#2fb8d8" stroke-width="9" stroke-linecap="round"/><circle cx="269" cy="77" r="6" fill="#ffd9b8"/></g>
      <path d="M224 140 l-4 10 M248 140 l4 10" stroke="#24304e" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="236" cy="126" rx="18" ry="20" fill="#5ff6ff" stroke="#2fb8d8" stroke-width="3"/>
      <path d="M228 120 h16" stroke="#2fb8d8" stroke-width="2" stroke-linecap="round"/>
      <circle cx="236" cy="94" r="17" fill="#ffe0c2"/>
      <path d="M219 92 q2 -18 17 -19 q15 1 17 19 q-6 -9 -17 -9 q-11 0 -17 9z" fill="#3a2a5a"/>
      <path d="M228 95 q3 -3 6 0 M238 95 q3 -3 6 0" stroke="#3a2a2a" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="226" cy="100" r="3" fill="#ff9aa8" opacity=".75"/><circle cx="246" cy="100" r="3" fill="#ff9aa8" opacity=".75"/>
      <path d="M232 102 q4 4 8 0" stroke="#c0504a" stroke-width="2" fill="none" stroke-linecap="round"/>
    </g>
    <g class="wl-say"><rect x="276" y="96" width="58" height="26" rx="13" fill="#fff"/><path d="M282 118 l-8 8 l12 -5z" fill="#fff"/><text x="305" y="114" text-anchor="middle" font-size="14" fill="#e0480f" font-family="Jua, sans-serif">쭉~!</text></g>
  </g>
</svg>`;

function loadPlay() { try { return JSON.parse(localStorage.getItem(PLAY_KEY) || '{}') || {}; } catch (e) { return {}; } }
function savePlay(d) { try { localStorage.setItem(PLAY_KEY, JSON.stringify(d)); } catch (e) { /* 무시 */ } }
function loadBreak() { try { return JSON.parse(localStorage.getItem(BREAK_KEY) || 'null'); } catch (e) { return null; } }
function saveBreak(v) { try { if (v) localStorage.setItem(BREAK_KEY, JSON.stringify(v)); else localStorage.removeItem(BREAK_KEY); } catch (e) { /* 무시 */ } }
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ctx(): { state, nick, result }  ·  onShow / onAgain / onQuit / onHome: main.js가 화면을 정리한다
export function setupWellness({ sfx, ctx, onShow, onAgain, onQuit, onHome }) {
  const root = document.createElement('section');
  root.id = 'wellness';
  root.innerHTML = `
    <div class="wl-card">
      <div class="wl-badge">⏰ 1시간 20분 플레이 알림</div>
      <h2 class="wl-title">잠깐! 눈과 몸에게<br><span>쉬는 시간</span>을 선물해요 🌙</h2>
      <p class="wl-sub">벌써 <b>1시간 20분</b> 동안 노을항 등대를 지켰어요. 정말 멋진 수호대원이에요! ✨<br>이제 게임은 잠시 멈추고, 아래 순서대로 함께 쉬어 볼까요?</p>
      <div class="wl-mid">
        ${ART}
        <div class="wl-step" id="wlStep">
          <div class="ws-head"><span class="ws-no" id="wsNo">1 / 10</span><span class="ws-timer"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="bg"/><circle cx="22" cy="22" r="19" class="fg" id="wsRing"/></svg><b id="wsLeft">5:00</b></span></div>
          <div class="ws-icon" id="wsIcon">🌳</div>
          <div class="ws-title" id="wsTitle"></div>
          <div class="ws-text" id="wsText"></div>
          <div class="ws-dots" id="wsDots"></div>
        </div>
      </div>
      <div class="wl-tips">
        <span>👀 화면과 <b>50cm 이상</b> 떨어지기</span><span>💡 방을 밝게</span><span>🪑 허리 펴고 바른 자세</span><span>💧 물 한 잔</span>
      </div>
      <p class="wl-music">🎵 쉬는 시간 음악은 <b>5분 뒤에 끝나요</b> (남은 시간 <b id="wlMusicLeft">5:00</b>).<br>음악이 끝나면 <b>다시 게임하기</b>와 <b>오늘은 그만하기</b> 중에서 고를 수 있어요.</p>
      <p class="wl-ask">💡 오늘은 여기까지 하고, 내일 다시 등대를 지키러 오는 건 어때요? 🌅</p>
    </div>
    <div class="wl-end" id="wlEnd">
      <div class="we-card">
        <div class="we-icon">🌟</div>
        <h3>쉬는 시간 끝!</h3>
        <p>눈이 한결 촉촉해지고 몸이 가벼워졌나요?<br><b>오늘 충분히 즐겼다면 여기서 마무리해요.</b><br>조금 더 하고 싶다면 바른 자세로, 화면과 거리를 두고 해요!</p>
        <div class="we-row">
          <button type="button" class="ab gold big" id="wlQuit">👋 오늘은 그만할래요<small>추천해요!</small></button>
          <button type="button" class="ab pri big" id="wlAgain">🎮 다시 게임하기<small>1시간 20분 뒤 다시 알려 줘요</small></button>
        </div>
      </div>
    </div>
    <div class="wl-bye" id="wlBye">
      <div class="wb-card">
        <div class="wb-icon">🌅🗼✨</div>
        <h3>오늘도 노을항을 지켜 줘서 고마워요!</h3>
        <p>등대 불빛은 우리가 잘 지키고 있을게요.<br>이제 화면을 끄고 창밖을 바라보며 기지개를 쭉 켜 볼까요?</p>
        <p class="wb-small">창이 저절로 닫히지 않으면 브라우저 탭을 닫아 주세요.</p>
        <button type="button" class="ab pri" id="wlHome">🏠 처음 화면으로</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  const $ = (id) => document.getElementById(id);
  $('wsDots').innerHTML = STEPS.map(() => '<i></i>').join('');
  const W = { active: false, phase: 'off', b: null, timer: 0, stepIdx: -1, pendingT: 0 };
  const stepLen = BREAK_LEN / STEPS.length;

  // ---------- 플레이 시간 세기 ----------
  function rec(nick) { const d = loadPlay(); return d[nick] || null; }
  function setRec(nick, r) { const d = loadPlay(); if (r) d[nick] = r; else delete d[nick]; savePlay(d); }
  function raceStarted() {
    const { nick } = ctx(); if (!nick) return;
    const now = Date.now(); let r = rec(nick);
    if (!r || !r.start || now - (r.last || 0) > GAP) r = { start: now, last: now };
    r.last = now; setRec(nick, r);
  }
  function heartbeat() {
    const c = ctx(); if (!c.nick || W.active || document.hidden) return;
    const r = rec(c.nick); if (!r || !r.start) return;
    const now = Date.now();
    if (now - (r.last || 0) > GAP) { setRec(c.nick, null); return; }   // 오래 쉬었으면 처음부터
    r.last = now; setRec(c.nick, r);
    if (isDue() && c.state === 'menu') show();
  }
  function isDue() {
    const { nick } = ctx(); if (!nick || W.active) return false;
    const r = rec(nick); return !!(r && r.start && Date.now() - r.start >= PLAY_LIMIT && Date.now() - (r.last || 0) <= GAP);
  }
  function playedMs() { const { nick } = ctx(); const r = nick ? rec(nick) : null; return r && r.start ? Date.now() - r.start : 0; }
  // 한 판이 끝났을 때 (결과 화면 · 메뉴로 돌아왔을 때) 부른다
  function roundEnded(delay = 1800) {
    if (!isDue()) return;
    clearTimeout(W.pendingT);
    W.pendingT = setTimeout(() => { const s = ctx().state; if (isDue() && (s === 'finished' || s === 'menu')) show(); }, delay);
  }
  setInterval(heartbeat, 5000);

  // ---------- 쉬는 시간 화면 ----------
  function show(existing = null) {
    if (W.active) return;
    W.active = true;
    const now = Date.now();
    W.b = existing || { startedAt: now, endsAt: now + BREAK_LEN, nick: ctx().nick || '' };
    saveBreak(W.b);
    root.className = 'show'; W.stepIdx = -1; W.phase = 'rest';
    $('wlEnd').classList.remove('show'); $('wlBye').classList.remove('show');
    if (onShow) onShow();
    const left = W.b.endsAt - now;
    if (left > 1500 && sfx) sfx.startBreak(left / 1000);
    tick(); clearInterval(W.timer); W.timer = setInterval(tick, 250);
  }
  function tick() {
    if (!W.active || !W.b) return;
    const now = Date.now(), left = W.b.endsAt - now, done = BREAK_LEN - left;
    if (W.phase === 'rest') {
      const i = Math.max(0, Math.min(STEPS.length - 1, Math.floor(done / stepLen)));
      if (i !== W.stepIdx) {
        if (W.stepIdx >= 0 && sfx) sfx.breakChime();
        W.stepIdx = i; const s = STEPS[i];
        $('wsNo').textContent = `${i + 1} / ${STEPS.length}`;
        $('wsIcon').textContent = s.icon; $('wsTitle').textContent = s.title; $('wsText').innerHTML = s.text;
        $('wsDots').querySelectorAll('i').forEach((d, k) => { d.className = k < i ? 'done' : k === i ? 'on' : ''; });
        const st = $('wlStep'); st.classList.remove('pop'); void st.offsetWidth; st.classList.add('pop');
      }
      const inStep = 1 - Math.max(0, Math.min(1, (done - W.stepIdx * stepLen) / stepLen));
      $('wsRing').style.strokeDashoffset = String(119.4 * (1 - inStep));
      $('wsLeft').textContent = mmss(stepLen * inStep);
      $('wlMusicLeft').textContent = mmss(left);
      if (left <= 0) {
        W.phase = 'end'; $('wlMusicLeft').textContent = '0:00';
        $('wsDots').querySelectorAll('i').forEach((d) => { d.className = 'done'; });
        $('wlEnd').classList.add('show');
        if (sfx) { sfx.stopBreak(); sfx.correct(); }
        setTimeout(() => $('wlQuit').focus(), 50);
      }
    }
  }
  function finish() {
    clearInterval(W.timer); W.active = false; W.phase = 'off'; saveBreak(null);
    const { nick } = ctx(); if (nick) setRec(nick, null);
    if (W.b && W.b.nick && W.b.nick !== nick) setRec(W.b.nick, null);
    if (sfx) sfx.stopBreak();
  }
  $('wlAgain').addEventListener('click', () => { if (W.phase !== 'end') return; finish(); root.className = ''; if (onAgain) onAgain(); });
  $('wlQuit').addEventListener('click', () => {
    if (W.phase !== 'end') return;
    finish(); W.active = true; W.phase = 'bye';    // 인사 화면이 떠 있는 동안은 게임을 시작하지 않는다
    $('wlEnd').classList.remove('show'); $('wlBye').classList.add('show');
    if (onQuit) onQuit();
    try { window.close(); } catch (e) { /* 직접 연 창이 아니면 닫히지 않아요 */ }
  });
  $('wlHome').addEventListener('click', () => { W.active = false; W.phase = 'off'; root.className = ''; $('wlBye').classList.remove('show'); if (onHome) onHome(); });
  // 쉬는 동안에는 게임 키가 먹지 않게 막는다
  window.addEventListener('keydown', (e) => {
    if (!W.active) return;
    if (e.code === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON' && root.contains(document.activeElement)) return;
    e.stopImmediatePropagation(); if (e.code !== 'F5' && !(e.ctrlKey || e.metaKey)) e.preventDefault();
  }, true);

  // 새로고침해도 쉬는 시간은 이어진다
  function restore() {
    const b = loadBreak(); if (!b || !b.endsAt) return false;
    if (Date.now() - b.endsAt > 30 * 60e3) { saveBreak(null); return false; }   // 아주 오래전 것은 버림
    show(b); return true;
  }

  return {
    raceStarted, roundEnded, isDue, restore, playedMs,
    get active() { return W.active; },
    // 시험용: 지금 바로 쉬는 시간 띄우기
    test(ms = BREAK_LEN) { const now = Date.now(); show({ startedAt: now, endsAt: now + ms, nick: ctx().nick || '' }); },
  };
}
