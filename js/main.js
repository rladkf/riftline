// RIFTLINE 리프트라인 v2 — 메인 (상태 관리, 입력, 카메라, 레이스 규칙, HUD, 온라인)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ColliderWorld } from './physics.js?v=12';
import { KayKit } from './assets.js?v=12';
import { World, waveHeight, makeTextSprite } from './world.js?v=12';
import { Monster } from './monster.js?v=12';
import { Player, PHYS, angDiff } from './player.js?v=12';
import { Bot, BOT_PROFILES } from './bots.js?v=12';
import { Particles } from './fx.js?v=12';
import { Sfx } from './audio.js?v=12';
import { Save, SUSPEND_MSG } from './save.js?v=12';
import { Net } from './net.js?v=12';
import { START, CHECKPOINTS, FINISH, WATER_Y, DECK_Y } from './course.js?v=12';
import { makeStage, freeRules, endlessRules, CHAPTERS, MAPS, chapterIndexById, describeStage, starsFor, STAGE_COUNT, SHARD_POOL } from './stages.js?v=12';
import { ROUTE_GATES, BANANA_POOL, recKey, boardKey } from './extras.js?v=12';
import { LAYOUTS, GATES, getLayout, randomLayoutId } from './layouts.js?v=12';
import { isBad, BAD_MSG, cleanChat } from './filter.js?v=12';
import { drawCourseMap, gateStepsHtml, NUM } from './coursemap.js?v=12';
import { drawBao, buildBao3D, RestProps, REST_SPOTS, baoTitle } from './bao.js?v=12';
import { CHARACTERS, getChar, statsOf, STAT_LABELS, createPreview, buildRider, poseRider, createResultStage, chewGate, CHEW_RATE } from './characters.js?v=12';
import { Items, ITEM_DEFS, MAX_ITEMS, rollItem } from './items.js?v=12';
import { Chaser } from './chaser.js?v=12';
import { extendWorld } from './world-ext.js?v=12';
import { Chinatown } from './chinatown.js?v=12';
import { Tutorial } from './tutorial.js?v=12';
import { setupTouch } from './touch.js?v=12';
import { setupHudExtra } from './hud-extra.js?v=12';
import { setupAdmin, notice } from './admin.js?v=12';
import { Gate, fmtLeft, fmtClock } from './adminstore.js?v=12';
import { setupWellness } from './wellness.js?v=12';

window.__riftlineBooted = true;
PHYS.WIRE_RANGE = 50; // 3. 고리는 50m 안에서만 걸린다 (빵빵은 능력으로 65m)
const $ = (id) => document.getElementById(id);
const FIXED = 1 / 120;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);

// ---------- 렌더러 ----------
const canvas = $('game');
const COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const ITEM_KEY = COARSE ? '아이템 칸 터치' : 'G 키';
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !COARSE, powerPreference: 'high-performance' });
const PR = [0.75, 1.0, Math.min(window.devicePixelRatio || 1, 1.75)];
let quality = COARSE ? 1 : 2;
renderer.setPixelRatio(PR[quality]);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.3, 6000);
camera.position.set(60, 50, 40);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.55, 0.86);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const colliders = new ColliderWorld();
const kk = new KayKit();
const sfx = new Sfx();
let world, ext, monster, player, splashFx, glowFx, items, chaser, chinatown, tutorial, touch, preview, hudExtra, restProps;
let bots = [];
const remotes = new Map();
let admin = null, wellness = null;   // 🔐 관리자 모드 · 🌙 쉬어 가기

const game = {
  state: 'loading', mode: 'solo', botCount: 4, difficulty: 'normal', nick: null, charId: 'lupi', charSel: 'lupi',
  mapIdx: 0, raceId: 0, raceTime: 0, monsterT: 0, nextCp: 0, lastCp: -1, paused: false, quitConfirm: false,
  countdown: 0, lastCountShown: null, attractT: 0, visualT: 0, shake: 0, winner: null, finishTime: null, result: null, acc: 0,
  msgTimer: 0, toastTimer: 0, warnTimer: 0, hintTimer: 0, rules: freeRules(), stageSel: 1, stageNo: 1, chapterIdx: -1, chapterAmp: 0,
  cps: [], shardsGot: 0, laps: 0, lapStart: 0, dist: 0, endlessShards: 0, lapBonus: 0, penalty: 0, shardCd: 0, endlessCh: 0,
  netT: 0, heartT: 0, onlineRound: -1, postT: 0, shiftTold: false, itemTold: false, itemIntro: false, itemIdle: 0,
  jumpHoldT: 0, jumpTold: false, itemSel: 0, iceBreak: false, course: 'random', gullCryT: 0, previewT: 0,
};
const input = { up: false, down: false, left: false, right: false, jumpPressed: false, jumpHeld: false, wire: false, drift: false, nitroPressed: false, ax: 0, ay: 0 };
const wireSrc = { key: false, mouse: false, touch: false };

// ---------- 🎵 첫 화면 배경음악: 로딩·로그인·메뉴에서는 어떤 버튼을 눌러도 계속 흐른다 ----------
// (튜토리얼을 열거나 게임을 시작하거나 쉬는 시간이 되면 멈추고, 메뉴로 돌아오면 다시 흐른다)
function wantTitleMusic() {
  return (game.state === 'loading' || game.state === 'login' || game.state === 'menu')
    && !(tutorial && tutorial.isOpen) && !(wellness && wellness.active) && !$('error').classList.contains('show');
}
function syncTitleMusic() {
  try {
    const want = wantTitleMusic();
    if (want && !sfx.title) sfx.startTitle();
    else if (!want && sfx.title) sfx.stopTitle();
    $('musicChip').classList.toggle('show', want && !!window.__splashGone && !sfx.unlocked() && !sfx.muted);
  } catch (e) { console.warn('배경음악', e); }
}
// 브라우저는 사람이 화면을 한 번 눌러야 소리를 내 준다 → 첫 클릭·터치·키에 맞춰 음악을 깨운다
for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, () => { sfx.init(); setTimeout(syncTitleMusic, 60); }, { capture: true, passive: true });
setInterval(syncTitleMusic, 250);
syncTitleMusic();
// ▶ 시작 화면을 누르는 순간 음악을 깨운다 (게임 코드가 늦게 준비돼도 그 한 번의 누름으로 소리가 허락돼요)
window.__onSplashGo = () => { sfx.init(); syncTitleMusic(); };
if (window.__splashGone) window.__onSplashGo();

// ---------- UI 헬퍼 ----------
const screens = ['loading', 'login', 'menu', 'pause', 'result', 'error'];
function show(id, on = true) { $(id).classList.toggle('show', on); }
function only(id) { for (const s of screens) show(s, s === id); }
function fmt(t) {
  if (t === null || t === undefined || !isFinite(t) || t < 0) return '-:--.--';
  const m = Math.floor(t / 60); const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
function centerMsg(html, time = 1.4) { const el = $('center'); el.innerHTML = html; el.classList.add('show'); game.msgTimer = time; }
function toast(text, time = 2.2) { const el = $('toast'); el.textContent = text; el.classList.add('show'); game.toastTimer = time; }
function warn(text, time = 3) { const el = $('warn'); el.textContent = text; el.classList.add('show'); game.warnTimer = time; }
function hint(text, time = 1.8) { const el = $('hint'); el.textContent = text; el.classList.add('show'); game.hintTimer = time; }
function setLoading(p, text) { $('loadbar').style.width = Math.round(p * 100) + '%'; if (text) $('loadtext').textContent = text; }
function showError(err) {
  console.error(err);
  let where = '';
  const stack = err && err.stack ? String(err.stack) : '';
  const m = /([\w-]+\.js)[^:\s]*:(\d+)/.exec(stack);
  if (m) where = ` — ${m[1]} 파일 ${m[2]}번째 줄`;
  $('errorText').textContent = ((err && err.message) ? err.message : String(err)) + where;
  only('error'); show('hud', false);
}

// ---------- 부팅 ----------
async function boot() {
  try {
    setLoading(0.02, '글꼴과 서버를 준비하는 중…');
    const netP = Net.init();
    if (document.fonts) await Promise.race([Promise.all([document.fonts.load('64px Jua'), document.fonts.load('64px "Black Han Sans"'), document.fonts.load('500 64px "Noto Sans KR"', '등대 옥상 관문 조각 아이템 출발 서쪽 동쪽 부두 다음 바위섬 방파제 인천 유람선'), document.fonts.load('400 16px "Noto Sans KR"', '가나다')]), wait(2500)]).catch(() => {});
    setLoading(0.05, 'KayKit 항구 마을을 짓는 중…');
    await kk.loadAll(World.modelList(), (p) => setLoading(0.05 + p * 0.75, `항구 마을을 짓는 중… ${Math.round(p * 100)}%`));
    if (kk.failed.length) console.warn('불러오지 못한 모델:', kk.failed);
    setLoading(0.83, '바다와 배를 띄우는 중…');
    await wait(20);
    world = new World(scene, renderer, colliders, kk);
    world.build();
    world.onThunder = () => sfx.thunder();
    ext = extendWorld(world, scene, colliders);
    chinatown = new Chinatown(scene, sfx);
    chinatown.onResult = onQuizResult;
    items = new Items(scene);
    chaser = new Chaser(scene);
    restProps = new RestProps(scene);
    initMapSelectors();
    setChapter(game.mapIdx, CHAPTERS[game.mapIdx].amp);
    setLoading(0.9, '두둥과 친구들을 깨우는 중…');
    await wait(20);
    monster = new Monster(scene);
    monster.setGateLabel(makeTextSprite('등비늘 관문', { scale: 2.4, bg: 'rgba(10,80,80,0.75)', color: '#bffff6' }));
    colliders.dynamicTop = (x, z, yMax) => monster.topAt(x, z, yMax);
    player = new Player(scene, 'lupi');
    player.place(START.x, START.y + 0.5, START.z, START.yaw);
    splashFx = new Particles(scene, 1600, false);
    glowFx = new Particles(scene, 1200, true);
    tutorial = new Tutorial(sfx);
    tutorial.onClose = () => { syncTitleMusic(); if (game.state === 'login') setTimeout(() => $('nick').focus(), 50); };
    touch = setupTouch({ input, onLook: (dx, dy) => orbitBy(dx, dy, 0.007), onButton: onTouchButton });
    preview = createPreview($('charPreview'));
    hudExtra = setupHudExtra({ onHelp: openHelp, onUseItem: (i) => useItem(i) });
    admin = setupAdmin({ sfx, maps: MAPS, layouts: LAYOUTS, boardKey, recKey, onClose: () => { if (game.state === 'menu') { refreshMenuInfo(); updateLockBanner(); } } });
    wellness = setupWellness({
      sfx, ctx: () => ({ state: game.state, nick: game.nick }),
      onShow: onBreakShow,
      onAgain: () => { if (game.nick) enterMenu(); else enterLogin(); },
      onQuit: () => {
        Net.leaveRoom(); clearRemotes();
        if (game.state !== 'menu' && game.state !== 'login') enterMenu();
        Save.logout(); game.nick = null; Gate.watchUser(null); closePanels();
      },
      onHome: () => enterLogin(),
    });
    Gate.onChange = onGateChange;
    scrollTopOnOpen();
    setupNetHandlers();
    setLoading(0.97, '서버 확인 중…');
    await Promise.race([netP, wait(7000)]);
    Gate.restart(); netP.then(() => Gate.restart()).catch(() => {});
    setLoading(1, '출발 준비 완료!');
    renderer.compile(scene, camera);
    await wait(100);
    let cur = Save.current(), bootMsg = '', bootTitle = '계정 안내', bootIcon = '🛡';
    // 🔒 서버 잠금: 이 브라우저의 로그인이 이 닉네임의 주인인지 확인 (보안 강화 뒤 첫 접속이면 한 번 다시 로그인)
    if (cur && !(await Promise.race([Save.session(cur), wait(7000).then(() => true)]))) {
      Save.logout(); cur = null; bootTitle = '보안이 강화되었어요'; bootIcon = '🔒';
      bootMsg = '이제 내 계정은 나만 고칠 수 있도록 서버가 지켜 줘요.<br><b>한 번만 다시 로그인</b>해 주세요. 기록은 그대로 남아 있어요!';
    }
    if (cur) {   // 🔐 관리자가 그사이 임시보호·삭제했는지 확인
      const acc = await Promise.race([Save.access(cur), wait(4000).then(() => null)]);
      if (acc && (acc.purged || acc.suspended)) { Save.logout(); cur = null; bootMsg = acc.suspended ? SUSPEND_MSG : '관리자가 이 계정을 삭제했어요. 새 닉네임으로 다시 시작해 주세요.'; }
    }
    if (cur) enterMenu(cur); else enterLogin();
    if (bootMsg) notice(bootTitle, bootMsg, { icon: bootIcon });
    wellness.restore();   // 새로고침해도 쉬는 시간은 이어진다
    last = performance.now();
    requestAnimationFrame(loop);
  } catch (e) { showError(e); }
}

function setChapter(idx, amp) {
  if (idx === game.chapterIdx && Math.abs(amp - game.chapterAmp) < 1e-3) return;
  game.chapterIdx = idx; game.chapterAmp = amp;
  const C = CHAPTERS[idx];
  world.applyChapter(C, amp);
  if (chinatown) chinatown.setVisible(!!C.chinatown);
  camera.far = C.mist ? C.fog[2] + 80 : 6000;
  camera.updateProjectionMatrix();
}

function setQuality(q) {
  quality = q;
  renderer.setPixelRatio(PR[q]); composer.setPixelRatio(PR[q]);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloom.enabled = q >= 1;
  if (world) world.sun.castShadow = q >= 1;
}
const perf = { acc: 0, n: 0, t: 0 };
function perfMonitor(dt) {
  if (game.state !== 'racing' || game.paused) return;
  perf.acc += dt; perf.n++; perf.t += dt;
  if (perf.t >= 3) {
    const avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0; perf.t = 0;
    if (avg > 1 / 38 && quality > 0) { setQuality(quality - 1); toast('⚙ 화면 품질을 낮춰서 더 부드럽게 했어요', 2); }
  }
}

function initMapSelectors() {
  $('mapSel').innerHTML = MAPS.map((m, i) => `<option value="${i}">${m.icon} ${m.name}</option>`).join('');
  $('rankMapSel').innerHTML = MAPS.map((m) => `<option value="${m.id}">${m.icon} ${m.name}</option>`).join('');
  let saved = 0;
  try { saved = Number(localStorage.getItem('riftline.map') || 0); } catch (e) { saved = 0; }
  game.mapIdx = clamp(saved | 0, 0, MAPS.length - 1);
  $('mapSel').value = String(game.mapIdx);
  // 🛣 코스 고르기 (매번 다르게 = 출발할 때마다 무작위)
  const courseOpts = '<option value="random">🎲 매번 다르게</option>' + LAYOUTS.map((l) => `<option value="${l.id}">${l.icon} ${l.name}</option>`).join('');
  $('courseSel').innerHTML = courseOpts;
  $('rankCourseSel').innerHTML = LAYOUTS.map((l) => `<option value="${l.id}">${l.icon} ${l.name}</option>`).join('');
  $('roomCourseSel').innerHTML = courseOpts; $('newRoomCourse').innerHTML = courseOpts;
  $('roomMapSel').innerHTML = $('mapSel').innerHTML; $('newRoomMap').innerHTML = $('mapSel').innerHTML;
  let savedCourse = 'random';
  try { savedCourse = localStorage.getItem('riftline.course') || 'random'; } catch (e) { savedCourse = 'random'; }
  game.course = savedCourse === 'random' || LAYOUTS.some((l) => l.id === savedCourse) ? savedCourse : 'random';
  $('courseSel').value = game.course;
  $('courseSel').addEventListener('change', () => {
    game.course = $('courseSel').value;
    try { localStorage.setItem('riftline.course', game.course); } catch (e) { /* 무시 */ }
    if (game.state === 'menu') refreshMenuInfo();
    $('courseSel').blur();
  });
  $('mapSel').addEventListener('change', () => {
    game.mapIdx = Number($('mapSel').value);
    try { localStorage.setItem('riftline.map', String(game.mapIdx)); } catch (e) { /* 무시 */ }
    if (game.state === 'menu') { setChapter(game.mapIdx, CHAPTERS[game.mapIdx].amp); refreshMenuInfo(); }
    $('mapSel').blur();
  });
}

// ---------- 로그인 / 메뉴 ----------
function enterLogin() {
  game.state = 'login'; only('login'); show('hud', false);
  Gate.watchUser(null); game.kick = null;
  updateNetState();
  setTimeout(() => { if (!tutorial.isOpen) $('nick').focus(); }, 50);
}
$('pwToggle').addEventListener('click', () => { const p = $('pass'); p.type = p.type === 'password' ? 'text' : 'password'; });
$('btnTutorialLogin').addEventListener('click', () => { tutorial.open(); syncTitleMusic(); });
$('btnAdminLogin').addEventListener('click', () => { sfx.init(); admin.open(); });
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); sfx.init();
  const nick = $('nick').value.trim(), pass = $('pass').value;
  const msg = $('loginMsg'); msg.classList.remove('ok');
  $('loginBtn').disabled = true;
  try {
    const r = await Save.login(nick, pass);
    if (!r.ok) { msg.textContent = r.msg; return; }
    msg.classList.add('ok');
    msg.textContent = r.offline ? `${r.nick}, 이 기기에 저장된 기록으로 들어가요. ${r.note || ''} (온라인 저장·랭킹·온라인 대전은 다음에 다시 로그인하면 이어져요)` :
      r.migrated ? `🔒 ${r.nick}의 계정을 새 보안 방식으로 옮겼어요! 이제 나만 고칠 수 있어요.` :
      r.created ? `새 수호대원 등록 완료! 환영해요, ${r.nick}` + (r.reborn ? ' (예전 계정은 관리자가 정리했어요)' : '') : `다시 만나서 반가워요, ${r.nick}!` + (r.cloud ? ' (온라인 기록을 불러왔어요)' : '');
    $('pass').value = '';
    setTimeout(() => { enterMenu(r.nick); if (r.created) openChar(); }, r.offline || r.migrated ? 1600 : 600);
  } catch (err) { msg.textContent = '로그인 중 오류: ' + err.message; }
  finally { $('loginBtn').disabled = false; }
});
$('nick').addEventListener('input', () => {
  const v = $('nick').value; const msg = $('loginMsg'); msg.classList.remove('ok');
  msg.textContent = v && !/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z]*$/.test(v) ? '닉네임은 한글 또는 영문만 쓸 수 있어요.' : (v && isBad(v) ? '🚫 이 닉네임은 쓸 수 없어요. ' + BAD_MSG : '');
});
$('pass').addEventListener('input', () => {
  const v = $('pass').value; const msg = $('loginMsg'); msg.classList.remove('ok');
  msg.textContent = v && !/^[A-Za-z0-9]*$/.test(v) ? '비밀번호는 영문 대소문자와 숫자만 쓸 수 있어요.' : '';
});

function updateNetState() {
  const el = $('netState');
  el.className = 'tiny ' + (Net.enabled ? 'on' : 'off');
  el.textContent = Net.enabled ? '🌐 온라인 서버 연결됨' : '💻 이 기기 모드 (온라인 서버 미연결)';
  $('loginNote').textContent = Net.enabled
    ? '🌐 온라인 서버 연결됨 — 같은 닉네임·비밀번호로 어느 기기에서든 이어서 할 수 있어요.'
    : '처음 쓰는 닉네임이면 자동으로 계정이 만들어져요. (지금은 이 기기에만 저장돼요)';
}

function closePanels() {
  for (const id of ['stagePanel', 'rankPanel', 'charPanel', 'onlinePanel', 'helpPanel', 'coursePanel']) $(id).classList.remove('show');
  if (preview) preview.stop();
  stopLobby();
}

function cleanupRace() {
  world.setBroken([]); ext.setShards([]); ext.setBarricades([]); ext.setRouteGate(null); mmShapes = null; mmPan.x = 0; mmPan.z = 0;
  items.clear(); chaser.hide(); chinatown.closeQuiz(true); chinatown.setBuns(false); chinatown.resetQuiz(false);
  clearBots(); world.setRingTarget(null); world.setLanding(null);
  $('frost').classList.remove('show'); $('dangerVignette').style.opacity = 0;
  $('chaserBox').classList.remove('show'); $('lapBox').classList.remove('show'); $('itemPop').classList.remove('show');
  itemPop.t = 0; game.iceBreak = false;
  $('shardBox').className = 'hcard'; ext.setGates([], 0);
  $('coursePreview').classList.remove('show'); game.previewT = 0;
  endRestUi(); player.belly = 0;
  if (hudExtra) hudExtra.hideCard();
  player.hold = false;
}

function enterMenu(nick) {
  if (nick) { game.nick = nick; game.charId = Save.getChar(nick); }
  showResultStage(false); document.body.classList.remove('online-race');
  game.state = 'menu'; game.paused = false; game.quitConfirm = false;
  only('menu'); show('hud', false); closePanels();
  document.body.classList.remove('racing'); if (touch) touch.reset();
  for (const k of ['up', 'down', 'left', 'right', 'drift', 'jumpHeld']) input[k] = false;
  $('welcomeNick').textContent = game.nick;
  $('myCharBadge').textContent = getChar(game.charId).emoji;
  refreshMenuInfo();
  setChapter(game.mapIdx, CHAPTERS[game.mapIdx].amp);
  cleanupRace();
  if (player.charId !== game.charId) player.setCharacter(game.charId);
  player.place(START.x, START.y + 0.5, START.z, START.yaw);
  player.rider.visible = false;
  if (Net.room) openOnline();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  updateLockBanner();
  if (game.nick && Gate.nick !== game.nick) Gate.watchUser(game.nick);   // 🔐 임시보호·삭제·기록 삭제를 실시간으로 반영
  if (!game.nick) return;
  if (game.kick) { const k = game.kick; game.kick = null; forceLogout(k.msg, k.purge); return; }
  if (wellness) wellness.roundEnded(700);
}

// ---------- 🔐 관리자 조치 반영 ----------
// 랭킹 올리기: 이번 판 도중에 관리자 조치(임시보호·삭제)를 받았으면 올리지 않는다
function submitBoard(...a) { if (game.kick) return; Net.submit(...a); }
function forceLogout(msg, purge = false) {
  const nick = game.nick;
  Net.leaveRoom(); clearRemotes();
  if (purge && nick) Save.deleteLocal(nick);
  Save.logout(); game.nick = null; Gate.watchUser(null);
  closePanels(); enterLogin();
  notice('계정 안내', msg, { icon: '🛡' });
}
function onGateChange(kind) {
  if (kind === 'lock') { updateLockBanner(); return; }
  if (!game.nick || !Gate.user) return;
  if (kind === 'wipe') { if (Gate.user.wipe && Save.wipeLocal(game.nick, Gate.user.wipe) && game.state === 'menu') refreshMenuInfo(); return; }
  const u = Save.user(game.nick);
  const deleted = !!Gate.user.deletedAt && (!u || (u.created || 0) < Gate.user.deletedAt);
  const k = deleted ? { msg: '관리자가 이 계정을 삭제했어요. 새 닉네임으로 다시 시작해 주세요.', purge: true } : Gate.user.suspended ? { msg: SUSPEND_MSG } : null;
  if (!k) return;
  if (deleted) Save.freeze(game.nick);   // 지워진 계정이 이 기기에서 다시 서버로 올라가지 않게
  if (game.state === 'menu' || game.state === 'login') forceLogout(k.msg, k.purge);
  else game.kick = k;   // 달리는 중이면 이번 판이 끝난 뒤에 로그아웃
}
// ⛔ 게임 시작을 막아야 하는지 (쉬는 시간 · 관리자의 시작 제한)
function startBlock() {
  if (wellness && wellness.active) return { icon: '🌙', t: '지금은 쉬는 시간이에요', h: '쉬는 시간이 끝나면 다시 달릴 수 있어요.' };
  const L = Gate.lockState();
  if (L.locked) {
    return { icon: '⛔', t: '지금은 게임을 시작할 수 없어요', h: L.until
      ? `관리자 선생님이 게임 시작을 잠시 멈춰 두었어요.<br><b>${fmtClock(L.until)}</b>에 저절로 풀려요 (약 <b>${fmtLeft(L.left)}</b> 남음).`
      : '관리자 선생님이 게임 시작을 잠시 멈춰 두었어요.<br>선생님이 풀어 주시면 다시 달릴 수 있어요!' };
  }
  return null;
}
function updateLockBanner() {
  const el = $('lockBanner'); if (!el) return;
  const L = Gate.lockState();
  document.body.classList.toggle('start-locked', !!L.locked);
  if (!L.locked) { el.classList.remove('show'); return; }
  el.innerHTML = L.until
    ? `⛔ 관리자 선생님이 게임 시작을 잠시 멈춰 두었어요 · ⏳ <b>${fmtLeft(L.left)}</b> 뒤(${fmtClock(L.until)}) 저절로 풀려요`
    : '⛔ 관리자 선생님이 게임 시작을 잠시 멈춰 두었어요 · 선생님이 풀어 주시면 다시 달릴 수 있어요';
  el.classList.add('show');
}
setInterval(() => { if (game.state === 'menu') updateLockBanner(); }, 1000);
// 🌙 쉬는 시간이 시작될 때 화면 정리
function onBreakShow() {
  if (tutorial && tutorial.isOpen) tutorial.close();
  if (admin && admin.isOpen) admin.close();
  closePanels();
  if (Net.room) { Net.leaveRoom(); clearRemotes(); }
  syncTitleMusic();
}

function refreshMenuInfo() {
  const M = MAPS[game.mapIdx];
  if (game.course === 'random') $('bestLine').textContent = `· ${M.icon} ${M.name} · 🎲 코스는 출발할 때마다 바뀌어요!`;
  else {
    const L = getLayout(game.course);
    const rec = Save.records(game.nick, recKey(M.id, L.id));
    $('bestLine').textContent = rec.length ? `· ${M.icon} ${M.name} ${L.icon} ${L.name} 최고 기록 ${fmt(rec[0].time)}` : `· ${M.icon} ${M.name} ${L.icon} ${L.name} 첫 기록에 도전해요!`;
  }
  const un = Save.unlockedStage(game.nick, STAGE_COUNT);
  const st = Save.stages(game.nick);
  const total = Object.values(st).reduce((a, s) => a + ((s && s.stars) || 0), 0);
  $('stageProg').textContent = `다음 도전: STAGE ${un} · ★ ${total}/${STAGE_COUNT * 3}`;
  const B = Save.baos(game.nick);
  $('menuBao').innerHTML = `<img src="${BAO_ICON}" alt=""> 셩지엔빠오 <b>${B.have}</b>개 · ${baoTitle(B.eaten)}`;
  game.stageSel = un;
  updateNetState();
}

// ---------- 스테이지 (먹구름 유령: 한낮·안개 8~9단계, 밤·폭풍 6~9단계만) ----------
function stageRules(n) {
  const R = makeStage(n);
  const local = ((n - 1) % 10) + 1;
  R.chaser = !R.rival && ((R.chapter >= 2 && local >= 8) || (R.chapter >= 4 && local >= 6));
  return R;
}
function starText(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }
function openStages() { closePanels(); renderStageGrid(); selectStage(game.stageSel); $('stagePanel').classList.add('show'); }
function renderStageGrid() {
  const st = Save.stages(game.nick); const un = Save.unlockedStage(game.nick, STAGE_COUNT);
  const total = Object.values(st).reduce((a, s) => a + ((s && s.stars) || 0), 0);
  $('stageTotal').textContent = `★ ${total} / ${STAGE_COUNT * 3} · 깬 단계 ${Object.values(st).filter((s) => s && s.stars > 0).length} / ${STAGE_COUNT}`;
  let html = '';
  for (let c = 0; c < CHAPTERS.length; c++) {
    html += `<div class="chap"><h4>${CHAPTERS[c].icon} ${c * 10 + 1}~${c * 10 + 10} · ${CHAPTERS[c].name}</h4><div class="row10">`;
    for (let n = c * 10 + 1; n <= c * 10 + 10; n++) {
      const s = st[n]; const locked = n > un;
      const cls = ['sbtn', n % 5 === 0 ? 'rival' : '', s && s.stars ? 'cleared' : '', locked ? 'locked' : '', n === game.stageSel ? 'sel' : ''].join(' ');
      const small = locked ? '' : (n % 5 === 0 && !(s && s.stars) ? '🏁' : (s ? starText(s.stars) : ''));
      html += `<button class="${cls}" data-stage="${n}" title="STAGE ${n}">${locked ? '🔒' : n}<small>${small}</small></button>`;
    }
    html += '</div></div>';
  }
  $('stageGrid').innerHTML = html;
  $('stageGrid').querySelectorAll('.sbtn').forEach((b) => b.addEventListener('click', () => {
    const n = Number(b.dataset.stage);
    if (n > Save.unlockedStage(game.nick, STAGE_COUNT)) { sfx.warn(); toastMenu(`STAGE ${n - 1}을(를) 먼저 깨야 열려요!`); return; }
    sfx.click(); selectStage(n);
  }));
}
function toastMenu(text) {
  const el = $('sbChapter'); const old = el.textContent; el.textContent = '🔒 ' + text;
  setTimeout(() => { if (el.textContent.startsWith('🔒')) el.textContent = old; }, 1600);
}
function selectStage(n) {
  game.stageSel = n;
  const R = stageRules(n); const s = Save.stages(game.nick)[n];
  $('stageGrid').querySelectorAll('.sbtn').forEach((b) => b.classList.toggle('sel', Number(b.dataset.stage) === n));
  $('sbChapter').textContent = `${CHAPTERS[R.chapter].icon} ${R.chapterName} · 단계 ${n} / ${STAGE_COUNT}`;
  $('sbTitle').textContent = `STAGE ${n} — ${R.title}`;
  $('sbStars').innerHTML = s ? `${starText(s.stars)}<small>최고 기록 ${fmt(s.best)}</small>` : '<small>아직 깨지 않은 단계</small>';
  $('sbRules').innerHTML = describeStage(R).map((l) => `<li>${l}</li>`).join('');
  const cps = buildCps(R);
  drawCourseMap($('sbMap'), { layout: R.layout, cps, shards: R.shards, colliders: colliders.list });
  $('sbSteps').innerHTML = gateStepsHtml(R.layout, cps);
  setChapter(R.chapter, R.amp);
}
function startStage(n) { game.stageNo = n; startRace('stage', stageRules(n)); }

// ---------- 🗺 코스 미리보기 ----------
function openCourses() {
  closePanels();
  $('courseCards').innerHTML = LAYOUTS.map((L) => `<div class="ccard ${game.course === L.id ? 'sel' : ''}" data-c="${L.id}">`
    + `<canvas width="230" height="350"></canvas><div class="cc-info"><h4>${L.icon} ${L.name}</h4><p>${L.desc}</p>`
    + `<div class="csteps">${gateStepsHtml(L.id)}</div><button class="btn primary" data-pick="${L.id}">${game.course === L.id ? '✔ 지금 고른 코스' : '이 코스로 달릴래요'}</button></div></div>`).join('')
    + `<div class="ccard rnd ${game.course === 'random' ? 'sel' : ''}"><div class="cc-info"><h4>🎲 매번 다르게</h4><p>출발할 때마다 다섯 코스 중 하나가 무작위로 골라져요. 어떤 코스인지는 출발 카운트다운 동안 지도로 보여 줘요!</p>`
    + `<button class="btn primary" data-pick="random">${game.course === 'random' ? '✔ 지금 고른 방식' : '매번 다르게 할래요'}</button></div></div>`;
  $('courseCards').querySelectorAll('.ccard[data-c]').forEach((el) => drawCourseMap(el.querySelector('canvas'), { layout: el.dataset.c, colliders: colliders.list }));
  $('courseCards').querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    sfx.click(); game.course = b.dataset.pick; $('courseSel').value = game.course;
    try { localStorage.setItem('riftline.course', game.course); } catch (e) { /* 무시 */ }
    refreshMenuInfo(); openCourses();
  }));
  $('coursePanel').classList.add('show');
}
$('btnCourses').addEventListener('click', () => { sfx.init(); sfx.click(); openCourses(); });

// 출발 카운트다운 동안 코스 지도를 잠깐 보여 준다
function showCoursePreview(sec) {
  const R = game.rules, L = getLayout(R.layout);
  $('cpvTitle').textContent = `🛣 ${L.icon} ${L.name}`;
  drawCourseMap($('cpvMap'), { layout: L.id, cps: game.cps, shards: R.shardsOptional ? [] : R.shards, colliders: colliders.list });
  $('coursePreview').classList.add('show'); game.previewT = sec;
}

// ---------- 캐릭터 ----------
function openChar() {
  closePanels(); game.charSel = game.charId;
  renderCharGrid(); selectChar(game.charSel);
  $('charPanel').classList.add('show'); preview.start();
}
function renderCharGrid() {
  $('charGrid').innerHTML = CHARACTERS.map((c) => {
    const sub = c.id === game.charId ? '✔ 사용 중' : c.ability.name.split(' ').slice(1).join(' ');
    return `<button class="cbtn ${c.id === game.charSel ? 'sel' : ''} ${c.id === game.charId ? 'mine' : ''}" data-c="${c.id}"><span class="em">${c.emoji}</span>${c.name}<small>${sub}</small></button>`;
  }).join('');
  $('charGrid').querySelectorAll('.cbtn').forEach((b) => b.addEventListener('click', () => { sfx.init(); sfx.click(); selectChar(b.dataset.c); }));
}
function selectChar(id) {
  game.charSel = id; const c = getChar(id);
  $('charGrid').querySelectorAll('.cbtn').forEach((b) => b.classList.toggle('sel', b.dataset.c === id));
  $('charName').textContent = `${c.emoji} ${c.name}`;
  $('charDesc').textContent = c.desc;
  $('charStats').innerHTML = STAT_LABELS.map(([k, l]) => `<div class="stat-row"><span>${l}</span><div class="stat-bar"><i style="width:${c.stats[k] * 20}%"></i></div><b>${c.stats[k]}</b></div>`).join('');
  $('charAbility').innerHTML = `<b>${c.ability.name}</b><br>${c.ability.text}`;
  $('btnCharPick').textContent = id === game.charId ? '✔ 이 캐릭터로 할래요! (사용 중)' : `${c.name}(으)로 할래요!`;
  preview.show(c);
}
$('btnCharPick').addEventListener('click', () => {
  sfx.init(); sfx.pickup();
  game.charId = game.charSel;
  Save.setChar(game.nick, game.charId);
  player.setCharacter(game.charId); player.rider.visible = false;
  const badge = $('myCharBadge');
  badge.textContent = getChar(game.charId).emoji;
  closePanels();
  badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump');
});

// ---------- 랭킹 TOP 20 ----------
let rankTab = 'time';
function openRank() { closePanels(); $('rankMapSel').value = MAPS[game.mapIdx].id; if (game.course !== 'random') $('rankCourseSel').value = game.course; $('rankPanel').classList.add('show'); showRank(rankTab); }
function rankRows(list, higher) {
  if (!list.length) return '<tr><td>아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!</td></tr>';
  const medal = ['🥇', '🥈', '🥉'];
  let h = `<tr><th>순위</th><th>닉네임</th><th>${higher ? '점수' : '기록'}</th>${higher ? '<th>바퀴</th>' : ''}</tr>`;
  list.forEach((x, i) => {
    const val = higher ? Math.round(x.v).toLocaleString() + '점' : fmt(x.v);
    const laps = higher ? `<td>${x.laps == null ? '-' : x.laps}</td>` : '';
    h += `<tr class="${i < 3 ? 'top' + (i + 1) : ''} ${x.nick === game.nick ? 'hl' : ''}"><td>${medal[i] || i + 1}</td><td>${getChar(x.char || 'lupi').emoji} ${esc(x.nick)}</td><td>${val}</td>${laps}</tr>`;
  });
  return h;
}
async function showRank(tab) {
  rankTab = tab;
  $('rankTabTime').classList.toggle('on', tab === 'time');
  $('rankTabEndless').classList.toggle('on', tab === 'endless');
  $('rankTabMine').classList.toggle('on', tab === 'mine');
  $('rankMapSel').style.display = tab === 'endless' ? 'none' : '';
  $('rankCourseSel').style.display = tab === 'endless' ? 'none' : '';
  const mapId = $('rankMapSel').value; const courseId = $('rankCourseSel').value || 'classic'; const key = recKey(mapId, courseId);
  const b = Save.badges(game.nick);
  $('badgeLine').textContent = b[key + ':express'] ? '💧 도전 ‘보송보송’(한 번도 안 빠지고 완주) 달성!' : '💧 도전 ‘보송보송’: 한 번도 물에 빠지지 않고 완주하기';
  if (tab === 'mine') {
    $('rankSource').textContent = '🙋 내 개인 기록 TOP 5 (위: 고른 맵 기록 · 아래: 끝없는 파도)';
    const rec = Save.records(game.nick, key); const en = Save.endless(game.nick);
    const modeName = { vs: '대전', online: '온라인', solo: '기록전' };
    let h = '';
    if (rec.length) {
      h += '<tr><th>순위</th><th>기록</th><th>모드</th><th>날짜</th></tr>';
      rec.forEach((r, i) => { h += `<tr><td>${i + 1}</td><td>${fmt(r.time)}</td><td>${modeName[r.mode] || '기록전'}${r.express ? ' 💧' : ''}</td><td>${new Date(r.date).toLocaleDateString('ko-KR')}</td></tr>`; });
    } else h += '<tr><td>이 맵 기록이 아직 없어요.</td></tr>';
    if (en.length) {
      h += '<tr><th>🌊</th><th>점수</th><th>바퀴</th><th>날짜</th></tr>';
      en.forEach((r, i) => { h += `<tr><td>${i + 1}</td><td>${r.score.toLocaleString()}점</td><td>${r.laps}</td><td>${new Date(r.date).toLocaleDateString('ko-KR')}</td></tr>`; });
    }
    $('rankTable').innerHTML = h;
    return;
  }
  const higher = tab === 'endless';
  const board = higher ? 'endless' : boardKey(mapId, courseId);
  $('rankTable').innerHTML = '<tr><td>불러오는 중…</td></tr>';
  let list = await Net.top(board, 20, higher);
  if (rankTab !== tab) return;
  if (list) $('rankSource').textContent = '🌐 모든 기기·모든 학생 랭킹 (온라인 서버)';
  else {
    list = Save.localTop(higher ? 'endless' : 'records', key, 20);
    $('rankSource').textContent = '💻 이 기기에서 플레이한 친구들의 랭킹이에요. 온라인 서버를 연결하면 모든 기기의 랭킹이 나와요.';
  }
  $('rankTable').innerHTML = rankRows(list, higher);
}
$('rankTabTime').addEventListener('click', () => showRank('time'));
$('rankTabEndless').addEventListener('click', () => showRank('endless'));
$('rankTabMine').addEventListener('click', () => showRank('mine'));
$('rankMapSel').addEventListener('change', () => showRank(rankTab));
$('rankCourseSel').addEventListener('change', () => showRank(rankTab));

// ---------- 온라인 대전 (15. 방 이름 · 방 목록 · 대기실 채팅 · 방장만 시작 · 5초 카운트다운) ----------
let lobbyUnsub = null, lobbyList = [], chatLast = 0;
function courseName(id) { if (!id || id === 'random') return '🎲 매번 다르게'; const L = getLayout(id); return `${L.icon} ${L.name}`; }
function mapName(id) { const m = MAPS[chapterIndexById(id)]; return `${m.icon} ${m.name}`; }
function openOnline() {
  closePanels(); $('onlinePanel').classList.add('show');
  if (Net.room && Net.isHost() && !Net.racing(Net.room.meta)) Net.toLobby();
  watchLobby(); renderOnline();
}
function watchLobby() {
  if (lobbyUnsub || !Net.enabled) return;
  lobbyUnsub = Net.watchLobby((list) => { lobbyList = list; if ($('onlinePanel').classList.contains('show')) renderRoomList(); });
}
function stopLobby() { if (lobbyUnsub) { try { lobbyUnsub(); } catch (e) { /* 무시 */ } lobbyUnsub = null; } }
function renderRoomList() {
  const el = $('roomList'); if (!el) return;
  if (lobbyList === null) { el.innerHTML = '<p class="tiny">방 목록을 불러오지 못했어요. 아래에서 방 번호로 들어갈 수 있어요.</p>'; return; }
  if (!lobbyList.length) { el.innerHTML = '<p class="room-empty">아직 열린 방이 없어요. 첫 방을 만들어 친구들을 불러 보세요! 🏁</p>'; return; }
  el.innerHTML = lobbyList.map((r) => {
    const full = r.n >= (r.max || Net.MAX_PLAYERS), racing = r.state === 'racing';
    const st = racing ? '<span class="rs racing">🏁 경주 중</span>' : full ? '<span class="rs full">꽉 참</span>' : '<span class="rs wait">대기 중</span>';
    return `<div class="room-item"><div class="ri-main"><b>${esc(cleanChat(r.name))}</b><small>${mapName(r.map)} · ${courseName(r.course)} · 👑 ${esc(r.host || '')}</small></div>`
      + `<div class="ri-n">👥 ${r.n}/${r.max || Net.MAX_PLAYERS}</div>${st}<button class="btn primary" data-join="${esc(r.code)}" ${full || racing ? 'disabled' : ''}>들어가기</button></div>`;
  }).join('');
  el.querySelectorAll('[data-join]').forEach((b) => b.addEventListener('click', () => joinRoom(b.dataset.join)));
}
function renderOnline() {
  const off = !Net.enabled;
  const errText = Net.error && Net.error !== '서버 설정 없음' ? '<br>(오류: ' + esc(Net.error) + ')' : '';
  $('onlineOff').innerHTML = off ? `⚠ 온라인 서버가 아직 연결되지 않았어요. 선생님이 <b>js/firebase-config.js</b>를 채우면 열려요. 그동안은 🤖 컴퓨터 대전을 즐겨요!${errText}` : '';
  $('onlineLobby').classList.toggle('hide', off || !!Net.room);
  $('roomView').classList.toggle('show', !!Net.room);
  if (!Net.room) { renderRoomList(); return; }
  const meta = Net.room.meta || {};
  const host = Net.isHost();
  $('roomName').textContent = cleanChat(meta.name || Net.room.code + '번 방');
  $('roomCode').textContent = Net.room.code;
  $('roomMapSel').value = String(chapterIndexById(meta.map)); $('roomCourseSel').value = meta.course || 'random';
  $('roomMapSel').disabled = !host; $('roomCourseSel').disabled = !host;
  const rc = meta.course || 'random';
  const sig = rc + '|' + (meta.map || '');
  if ($('roomMap').dataset.sig !== sig) {
    $('roomMap').dataset.sig = sig;
    if (rc === 'random') {
      const g = $('roomMap').getContext('2d'); g.clearRect(0, 0, 200, 300); g.fillStyle = '#14506a'; g.fillRect(0, 0, 200, 300);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '44px sans-serif'; g.fillText('🎲', 100, 130); g.font = '15px "Noto Sans KR", "Malgun Gothic", sans-serif';
      g.fillText('코스는 출발할 때', 100, 180); g.fillText('무작위로 정해져요!', 100, 202);
      $('roomSteps').innerHTML = '출발 카운트다운 동안 코스 지도가 나와요';
    } else {
      drawCourseMap($('roomMap'), { layout: rc, colliders: colliders.list });
      $('roomSteps').innerHTML = gateStepsHtml(rc);
    }
  }
  const list = Net.playerList();
  $('roomCount').textContent = `👥 ${list.length} / ${Net.MAX_PLAYERS}명`;
  $('roomPlayers').innerHTML = list.map((p, i) => `<li class="${p.pid === Net.pid ? 'me' : ''}">${i === 0 ? '👑 ' : ''}${getChar(p.char).emoji} ${esc(p.nick)}${p.pid === Net.pid ? ' (나)' : ''}</li>`).join('');
  $('btnRoomStart').disabled = !host;
  $('btnRoomStart').textContent = host ? `🏁 경주 시작 (${list.length}명 · 5초 뒤 출발)` : '⏳ 방장만 경주를 시작할 수 있어요';
  renderChat();
}
function renderChat() {
  const box = $('chatLog'); if (!box || !Net.room) return;
  const msgs = Net.room.chat || [];
  box.innerHTML = msgs.length ? msgs.map((m) => `<div class="cm ${m.by === Net.pid ? 'me' : ''}"><b>${esc(m.nick)}</b> ${esc(cleanChat(m.text))}</div>`).join('') : '<div class="cm sys">💬 대기하는 동안 인사를 나눠 보세요! (고운 말만 쓸 수 있어요)</div>';
  box.scrollTop = box.scrollHeight;
}
async function sendChat() {
  const inp = $('chatInput'); const text = inp.value.trim(); if (!text || !Net.room) return;
  if (isBad(text)) { $('roomMsg').textContent = '🚫 ' + BAD_MSG; sfx.warn(); return; }
  if (performance.now() - chatLast < 1200) { $('roomMsg').textContent = '천천히! 1초에 한 번만 보낼 수 있어요.'; return; }
  chatLast = performance.now(); inp.value = ''; $('roomMsg').textContent = '';
  try { await Net.sendChat(game.nick, text); } catch (e) { $('roomMsg').textContent = '채팅을 보내지 못했어요: ' + e.message; }
}
$('btnChatSend').addEventListener('click', sendChat);
$('chatInput').addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.key === 'Enter') { e.preventDefault(); sendChat(); } });
function validRoomName(n) {
  if (!n || n.length < 2) return '방 이름을 2글자 이상 써 주세요.';
  if (n.length > 14) return '방 이름은 14글자까지 쓸 수 있어요.';
  if (!/^[가-힣a-zA-Z0-9 ]+$/.test(n)) return '방 이름은 한글·영문·숫자·띄어쓰기만 쓸 수 있어요.';
  if (isBad(n)) return '🚫 ' + BAD_MSG;
  return null;
}
$('newRoomName').addEventListener('input', () => { const v = $('newRoomName').value.trim(); $('roomMsg').textContent = v ? (validRoomName(v) || '') : ''; });
$('btnCreateRoom').addEventListener('click', async () => {
  sfx.init();
  const name = $('newRoomName').value.trim().replace(/\s+/g, ' ');
  const err = validRoomName(name); if (err) { $('roomMsg').textContent = err; sfx.warn(); return; }
  $('roomMsg').textContent = '방을 만드는 중…';
  try {
    await Net.createRoom({ nick: game.nick, char: game.charId }, { map: MAPS[Number($('newRoomMap').value)].id, course: $('newRoomCourse').value, name });
    $('roomMsg').textContent = ''; $('newRoomName').value = ''; updateRemoteRoster(); renderOnline();
  } catch (e) { $('roomMsg').textContent = e.message; }
});
async function joinRoom(code) {
  sfx.init(); $('roomMsg').textContent = '들어가는 중…';
  try { await Net.joinRoom(code || $('joinCode').value, { nick: game.nick, char: game.charId }); $('roomMsg').textContent = ''; updateRemoteRoster(); renderOnline(); }
  catch (e) { $('roomMsg').textContent = e.message; }
}
$('btnJoinRoom').addEventListener('click', () => joinRoom());
$('joinCode').addEventListener('keydown', (e) => { if (e.code === 'Enter') { e.preventDefault(); joinRoom(); } });
$('roomMapSel').addEventListener('change', () => { if (Net.isHost()) Net.setRoomOpts({ map: MAPS[Number($('roomMapSel').value)].id }); $('roomMapSel').blur(); });
$('roomCourseSel').addEventListener('change', () => { if (Net.isHost()) Net.setRoomOpts({ course: $('roomCourseSel').value }); $('roomCourseSel').blur(); });
$('btnRoomStart').addEventListener('click', async () => {
  if (!Net.isHost()) { $('roomMsg').textContent = '방장만 경주를 시작할 수 있어요.'; return; }
  const blk = startBlock(); if (blk) { notice(blk.t, blk.h, { icon: blk.icon }); return; }
  sfx.init(); $('roomMsg').textContent = '';
  const meta = Net.room.meta || {};
  // 🎲 매번 다르게면 방장이 여기서 코스를 하나 정해서 모두 같은 코스로 달려요
  const course = !meta.course || meta.course === 'random' ? randomLayoutId() : meta.course;
  try { await Net.startRound(meta.map || MAPS[game.mapIdx].id, course); }
  catch (e) { $('roomMsg').textContent = e.message; }
});
$('btnRoomLeave').addEventListener('click', () => { Net.leaveRoom(); clearRemotes(); renderOnline(); });

function setupNetHandlers() {
  Net.handlers.players = () => { updateRemoteRoster(); if ($('onlinePanel').classList.contains('show')) renderOnline(); };
  Net.handlers.meta = (m) => {
    if ($('onlinePanel').classList.contains('show')) renderOnline();
    if (m && m.state === 'countdown' && m.round !== game.onlineRound && Net.now() < m.startAt + 1500 && game.nick && (game.state === 'menu' || game.state === 'finished')) startOnlineRace(m);
  };
  Net.handlers.live = (v) => onLive(v);
  Net.handlers.results = () => { if (game.state === 'finished' && game.mode === 'online' && game.result) renderOnlineResults(); };
  Net.handlers.event = (e) => onNetEvent(e);
  Net.handlers.chat = () => { if ($('onlinePanel').classList.contains('show')) renderChat(); };
  Net.handlers.closed = () => { toast('방이 사라졌어요', 2); Net.leaveRoom(); clearRemotes(); if (game.state === 'menu') renderOnline(); };
}
function startOnlineRace(m) {
  game.onlineRound = m.round;
  const ch = chapterIndexById(m.map); game.mapIdx = ch; $('mapSel').value = String(ch);
  const course = m.raceCourse || (m.course && m.course !== 'random' ? m.course : 'classic');
  startRace('online', freeRules(ch, { noBananas: true, layout: course, seed: (m.round || 1) * 7919 + Number(Net.room ? Net.room.code : 0) }));
  game.countdown = Math.max(0.6, (m.startAt - Net.now()) / 1000 + 0.5);
}
function onNetEvent(e) {
  if (game.mode !== 'online' || game.state === 'menu') return;
  if (e.type === 'banana') items.addBanana(e.x, e.y, e.z, { id: e.id, owner: e.by, life: 30 });
  else if (e.type === 'bananaGone') items.removeBanana(e.id);
}

function ensureRemote(pid, p) {
  let r = remotes.get(pid);
  const ch = (p && p.char) || 'lupi';
  if (r && r.char !== ch) { removeRemote(pid); r = null; }
  if (!r) {
    const rider = buildRider(ch); rider.visible = false; scene.add(rider);
    const tag = makeTextSprite((p && p.nick) || '친구', { scale: 0.034, bg: 'rgba(20,70,140,0.75)' });
    tag.material.sizeAttenuation = false; tag.position.y = 3.0; rider.add(tag);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), new THREE.MeshBasicMaterial({ color: 0x9ff8ff }));
    wire.visible = false; scene.add(wire);
    r = { pid, nick: (p && p.nick) || '친구', char: ch, rider, wire, pos: new THREE.Vector3(0, -100, 0), yaw: 0, cur: null, recv: 0, speed: 0, weight: statsOf(ch).weight, visible: false, time: 0, st: 0 };
    remotes.set(pid, r);
  }
  return r;
}
function removeRemote(pid) { const r = remotes.get(pid); if (!r) return; scene.remove(r.rider); scene.remove(r.wire); remotes.delete(pid); }
function clearRemotes() { for (const pid of [...remotes.keys()]) removeRemote(pid); }
function updateRemoteRoster() {
  if (!Net.room) { clearRemotes(); return; }
  const players = Net.room.players || {};
  for (const [pid, p] of Object.entries(players)) if (pid !== Net.pid) ensureRemote(pid, p);
  for (const pid of [...remotes.keys()]) if (!players[pid]) removeRemote(pid);
}
function onLive(v) {
  for (const [pid, d] of Object.entries(v || {})) {
    if (pid === Net.pid || !d) continue;
    const pl = Net.room && Net.room.players ? Net.room.players[pid] : null;
    const r = remotes.get(pid) || (pl ? ensureRemote(pid, pl) : null);
    if (!r) continue;
    if (!r.cur) r.pos.set(d.x, d.y, d.z);
    r.cur = d; r.recv = performance.now();
  }
}
const _rv = new THREE.Vector3(), _ru = new THREE.Vector3(0, 1, 0), _rh = new THREE.Vector3();
function updateRemotes(dt) {
  const showAll = game.mode === 'online' && (game.state === 'racing' || game.state === 'countdown' || game.state === 'finished');
  for (const r of remotes.values()) {
    r.visible = showAll && !!r.cur && performance.now() - r.recv < 5000;
    r.rider.visible = r.visible;
    if (!r.visible) { r.wire.visible = false; continue; }
    const d = r.cur; const age = Math.min(0.25, (performance.now() - r.recv) / 1000);
    const tx = d.x + (d.vx || 0) * age, tz = d.z + (d.vz || 0) * age;
    if (Math.hypot(tx - r.pos.x, tz - r.pos.z) > 25) r.pos.set(tx, d.y, tz);
    const k = 1 - Math.exp(-dt * 12);
    r.pos.x += (tx - r.pos.x) * k; r.pos.y += (d.y - r.pos.y) * k; r.pos.z += (tz - r.pos.z) * k;
    r.yaw += angDiff(d.yaw || 0, r.yaw) * k;
    r.speed = d.s || 0; r.st = d.st || 0; r.time += dt;
    r.weight = statsOf(r.char).weight * (d.g ? 3 : 1);
    r.rider.position.copy(r.pos); r.rider.rotation.y = r.yaw; r.rider.scale.setScalar(d.g ? 2 : 1);
    poseRider(r.rider, { time: r.time, lean: d.l || 0, pitch: 0, crouch: Math.min(0.8, r.speed / 30), wire: !!d.wr, air: !!d.a, speed: r.speed, throttle: r.speed > 1 ? 1 : 0, boost: !!d.b, emote: r.emote || null });
    const ring = d.wr ? world.rings.find((x) => x.id === d.wr) : null;
    if (ring) {
      _rh.set(0.35, 2.4, 0).applyAxisAngle(_ru, r.yaw).add(r.pos);
      _rv.subVectors(ring.pos, _rh); const len = _rv.length();
      r.wire.visible = true; r.wire.position.copy(_rh).addScaledVector(_rv, 0.5); r.wire.scale.set(1, len, 1);
      r.wire.quaternion.setFromUnitVectors(_ru, _rv.multiplyScalar(1 / (len || 1)));
    } else r.wire.visible = false;
  }
}
function sendLive() {
  const p = player; const q = (v) => Math.round(v * 100) / 100;
  Net.sendLive({
    x: q(p.pos.x), y: q(p.pos.y), z: q(p.pos.z), yaw: q(p.yaw), l: q(p.lean), s: q(p.speed), vx: q(p.vel.x), vz: q(p.vel.z),
    wr: p.wire ? p.wire.ring.id : '', a: p.grounded ? 0 : 1, b: p.boost > 0 ? 1 : 0, g: p.giant > 0 ? 1 : 0,
    st: p.state === 'drowned' ? 1 : 0, cp: game.nextCp, fin: game.state === 'finished' ? 1 : 0, t: Date.now(),
  });
}

// ---------- 메뉴 버튼 ----------
$('btnStage').addEventListener('click', () => { sfx.init(); sfx.click(); openStages(); });
$('btnStageGo').addEventListener('click', () => { sfx.init(); sfx.click(); startStage(game.stageSel); });
function pickCourse() { return game.course === 'random' ? randomLayoutId() : game.course; }
$('btnSolo').addEventListener('click', () => { sfx.init(); sfx.click(); startRace('solo', freeRules(game.mapIdx, { chaser: $('soloChaser').checked, layout: pickCourse() })); });
$('btnEndless').addEventListener('click', () => { sfx.init(); sfx.click(); startRace('endless', endlessRules(game.mapIdx)); });
$('btnVs').addEventListener('click', () => {
  sfx.init(); sfx.click();
  game.botCount = parseInt($('vsCount').value, 10) - 1; game.difficulty = $('vsDiff').value;
  startRace('vs', freeRules(game.mapIdx, { layout: pickCourse() }));
});
$('btnOnline').addEventListener('click', () => { sfx.init(); sfx.click(); openOnline(); });
$('btnRank').addEventListener('click', () => { sfx.init(); openRank(); });
$('btnChar').addEventListener('click', () => { sfx.init(); openChar(); });
$('btnTutorial').addEventListener('click', () => { closePanels(); tutorial.open(); syncTitleMusic(); });
$('btnAdmin').addEventListener('click', () => { sfx.init(); closePanels(); admin.open(); });
$('btnHelp').addEventListener('click', () => { sfx.init(); const on = $('helpPanel').classList.contains('show'); closePanels(); $('helpPanel').classList.toggle('show', !on); });
$('btnMute').addEventListener('click', () => { sfx.init(); toggleMute(); });
$('btnLogout').addEventListener('click', () => { Net.leaveRoom(); clearRemotes(); Save.logout(); game.nick = null; closePanels(); enterLogin(); });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
  const p = b.closest('.panel'); if (p) p.classList.remove('show');
  if (!$('charPanel').classList.contains('show')) preview.stop();
  if (!$('onlinePanel').classList.contains('show')) stopLobby();
}));
$('btnResume').addEventListener('click', () => resume());
$('btnRestart2').addEventListener('click', () => { show('pause', false); game.paused = false; retryRace(); });
$('btnQuit').addEventListener('click', () => quitRace());
$('btnRetry').addEventListener('click', () => retryRace());
$('btnMenu').addEventListener('click', () => enterMenu());
$('btnNext').addEventListener('click', () => nextStage());
$('btnStages').addEventListener('click', () => { enterMenu(); game.stageSel = game.stageNo || game.stageSel; openStages(); });
$('hbPause').addEventListener('click', () => { sfx.init(); if (game.paused) resume(); else pause(); });
$('hbRestart').addEventListener('click', () => {
  sfx.init();
  if (game.mode === 'online') { toast(ONLINE_LOCK, 2.2); return; }
  retryRace();
});
$('hbExit').addEventListener('click', () => { sfx.init(); askQuit(); });
const ONLINE_LOCK = '🌐 온라인 대전은 멈추거나 끝낼 수 없어요! 끝까지 달려요 💨';

// 게임 중 조작법 보기 (❔ 버튼 · H 키)
function openHelp() {
  if (game.state !== 'racing' && game.state !== 'countdown') return;
  if (game.mode === 'online') { hudExtra.toggleCard(); return; }
  if (!game.paused) pause();
  // 6. 처음 여는 것처럼 맨 위부터 보여 준다 (스크롤 위치는 창이 열릴 때 0으로)
}

function retryRace() {
  if (game.mode === 'stage') startStage(game.stageNo);
  else if (game.mode === 'endless') startRace('endless', endlessRules(game.mapIdx));
  else if (game.mode === 'online') enterMenu();
  else startRace(game.mode, freeRules(game.mapIdx, { chaser: game.mode === 'solo' && $('soloChaser').checked, layout: game.course === 'random' ? pickCourse() : (game.rules.layout || game.course) }));
}
function nextStage() { if (game.mode === 'stage' && game.stageNo < STAGE_COUNT) startStage(game.stageNo + 1); else retryRace(); }
function toggleMute() { sfx.setMuted(!sfx.muted); $('btnMute').textContent = sfx.muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐'; toast(sfx.muted ? '소리 끔' : '소리 켬', 1); }

// ---------- 레이스 ----------
function clearBots() { for (const b of bots) scene.remove(b.rider); bots = []; }

// 🛣 코스(레이아웃)의 관문 목록을 만든다. 'scale'·'sign'·'bell'은 선을 지나가는 관문, 나머지는 둥근 관문
function buildCps(R) {
  const list = [];
  const L = getLayout(R.layout);
  for (const gid of L.gates) {
    const c = CHECKPOINTS.find((x) => x.id === gid);
    if (c) {
      list.push({ id: c.id, name: c.name, kind: 'line', monster: !!c.monster, center: c.center || null, z: c.center ? c.center[2] : null, x: c.center ? c.center[0] : null, halfWidth: c.id === 'bell' ? 14 : null, respawn: c.respawn });
      if (c.id === 'scale' && L.id === 'classic' && R.route && ROUTE_GATES[R.route]) {
        const g = ROUTE_GATES[R.route];
        list.push({ id: g.id, name: g.name, kind: 'zone', center: g.center, r: g.r, respawn: g.respawn, gate: g, routeGate: true, face: 0 });
      }
      continue;
    }
    const g = GATES[gid]; if (!g) continue;
    list.push({ id: g.id, name: g.name, kind: 'zone', center: g.center, r: g.r, respawn: g.respawn, gate: g, face: g.face });
  }
  return list;
}

const EXPRESS_TEXT = '💧 보송보송 도전: 한 번도 안 빠지고 완주하면 배지!';

function startRace(mode, rules) {
  if (game.nick && Gate.user && Gate.user.suspended && !game.kick) game.kick = { msg: SUSPEND_MSG };
  if (game.kick) { enterMenu(); return; }
  const blk = startBlock();
  if (blk) {
    if (game.state !== 'menu') enterMenu();
    notice(blk.t, blk.h, { icon: blk.icon }); sfx.warn();
    return;
  }
  sfx.stopTitle(0.6);
  if (wellness) wellness.raceStarted();
  closePanels(); showResultStage(false);
  for (const r of remotes.values()) r.emote = null;
  if (hudExtra) hudExtra.hideCard();
  game.mode = mode; const R = game.rules = rules;
  game.raceId++;
  game.state = 'countdown'; game.countdown = 3.5; game.lastCountShown = null;
  game.raceTime = 0; game.monsterT = 0; game.nextCp = 0; game.lastCp = -1; game.paused = false; game.quitConfirm = false;
  game.winner = null; game.finishTime = null; game.result = null; game.acc = 0; game.postT = 0; game.shiftTold = false;
  game.shardsGot = 0; game.laps = 0; game.lapStart = 0; game.dist = 0; game.endlessShards = 0; game.lapBonus = 0; game.penalty = 0;
  game.shardCd = 1; game.netT = 0; game.heartT = 0; game.endlessCh = R.chapter; game.itemIdle = 0; game.jumpHoldT = 0;
  game.itemSel = 0; game.iceBreak = false; game.restUsed = false;   // 🥟 쉬기는 한 경주에 한 번
  game.cps = buildCps(R);
  for (const k of ['up', 'down', 'left', 'right', 'drift', 'wire', 'jumpPressed', 'jumpHeld', 'nitroPressed']) input[k] = false;
  input.ax = 0; input.ay = 0; wireSrc.key = false; wireSrc.mouse = false; wireSrc.touch = false;
  only(null); show('hud', true);
  document.body.classList.add('racing');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  setChapter(R.chapter, R.amp);
  world.setBroken(R.broken || []);
  ext.setShards(R.shards || []);
  ext.setBarricades(R.barricades || []); mmShapes = null;
  items.setup(!!R.items, R.bananas || []);
  ext.setRouteGate(null); ext.setGates(game.cps, 0);
  chinatown.setBuns(!!R.buns); chinatown.resetQuiz(!!R.quiz, !!R.endless);
  if (R.endless) chaser.reset(!!R.chaser, { speed: R.chaserSpeed, accel: R.chaserAccel, delay: 15, chase: 20, rest: 35, max: 25 });
  else chaser.reset(!!R.chaser, { speed: R.chaserSpeed, accel: R.chaserAccel, delay: 12, chase: 18, rest: 40, max: 25 });
  monster.setSchedule(R.monster); monster.first = true; monster.update(0, FIXED); monster.update(0, FIXED);
  if (player.charId !== game.charId) player.setCharacter(game.charId);
  player.resetRace();
  // 온라인은 출발대 8칸에 나눠 선다 (서로 겹치지 않게)
  const slot = mode === 'online' ? Math.max(0, Net.playerList().findIndex((p) => p.pid === Net.pid)) : -1;
  if (slot >= 0) player.place(START.x - 4.5 + (slot % 4) * 3, START.y + 0.5, START.z + Math.floor(slot / 4) * 5 % 10, START.yaw);
  else player.place(START.x, START.y + 0.5, START.z, START.yaw);
  player.rider.visible = true;
  clearBots();
  const LY = getLayout(R.layout);
  const cpIds = game.cps.map((c) => c.id);
  const routeFor = (i) => {
    if (LY.id !== 'classic') return LY.bots[i % LY.bots.length];
    return R.route === 'market' ? 'wide' : R.route === 'crane' ? 'short' : null;
  };
  if (mode === 'vs') {
    for (let i = 0; i < game.botCount; i++) bots.push(new Bot(scene, BOT_PROFILES[i], i + (i >= 2 ? 1 : 0), game.difficulty, 1, routeFor(i), cpIds));
  } else if (R.rival) {
    for (let i = 0; i < R.rival.count; i++) bots.push(new Bot(scene, BOT_PROFILES[i], i + (i >= 2 ? 1 : 0), R.rival.diff, R.rival.speedMul, routeFor(i), cpIds));
  }
  if (R.endless) for (let i = 0; i < 6; i++) spawnEndlessShard();
  const racing = mode === 'vs' || mode === 'online' || !!R.rival;
  $('rankBox').classList.toggle('show', racing);
  $('express').style.display = (mode === 'solo' || mode === 'vs' || mode === 'online') ? '' : 'none';
  $('stageInfo').classList.toggle('show', mode === 'stage');
  $('lapBox').classList.toggle('show', !!R.endless);
  $('timerLbl').textContent = R.endless ? '달린 시간' : '남은 시간';
  const C = CHAPTERS[R.chapter];
  let label = `${C.icon} ${C.name}`;
  if (mode === 'stage') label = `STAGE ${R.stage} · ${C.icon} ${R.chapterName}`;
  else if (R.endless) label = `🌊 끝없는 파도 · ${C.icon} ${C.name}`;
  else if (mode === 'online') label = `🌐 ${Net.room && Net.room.meta ? cleanChat(Net.room.meta.name || '') : '온라인'} · ${C.icon} ${C.name}`;
  $('stageLbl').textContent = label + ` · ${LY.icon} ${LY.name}`;
  document.body.classList.toggle('online-race', mode === 'online');
  $('express').classList.remove('fail'); $('express').textContent = EXPRESS_TEXT;
  $('frost').classList.remove('show'); $('itemPop').classList.remove('show'); itemPop.t = 0;
  $('toast').classList.remove('show'); $('warn').classList.remove('show'); $('hint').classList.remove('show');
  updateStageInfo(); updateShardBox(); buildCpBar(); updatePillar();
  showCoursePreview(99);
  updateBaoButton();
  updateCamera(0, true);
  sfx.init();
}

// 6. 바다 빠짐 표시: 무슨 뜻인지 함께 보여 준다
// 12. ✨ 등불 조각 카드: 몇 개 모아야 하는지 · 언제까지 · 못 모으면 / 모으면 어떻게 되는지
function updateShardBox(pop = false) {
  const R = game.rules, el = $('shardBox');
  const total = R.endless ? 0 : (R.shards || []).length;
  if (R.endless) {
    el.className = 'hcard show endless';
    el.innerHTML = `<div class="sb-head">✨ 등불 조각 <b>${game.endlessShards}개</b></div><div class="sb-rule">하나에 <b>+100점</b> · 지도에 ✨로 보여요</div>`;
  } else if (!total) { el.className = 'hcard'; el.innerHTML = ''; return; } else {
    const got = Math.min(game.shardsGot, total), left = total - got;
    const icons = '<span class="on">✨</span>'.repeat(got) + '<span class="off">◇</span>'.repeat(left);
    if (R.shardsOptional) {
      el.className = 'hcard show bonus';
      el.innerHTML = `<div class="sb-head">✨ 보너스 조각 <b>${got} / ${total}</b></div><div class="sb-icons">${icons}</div>`
        + `<div class="sb-rule">하나 모을 때마다 <b>🔥니트로 +1</b> · 안 모아도 완주할 수 있어요</div>`;
    } else {
      el.className = 'hcard show must' + (left ? '' : ' done');
      el.innerHTML = `<div class="sb-head">✨ 등불 조각 <b>${got} / ${total}</b> <span class="tag">꼭 필요</span></div><div class="sb-icons">${icons}</div>`
        + (left ? `<div class="sb-rule">⏰ 남은 시간 안에 <b>${left}개</b> 더! 다 모아야 등대에 불이 켜져요<br><small>못 모으면 등대에 내려도 클리어가 안 돼요 · 지도의 ✨를 따라가요</small></div>`
          : '<div class="sb-rule good">✅ 다 모았어요! 이제 등대 옥상에 내려앉으면 불이 켜져요!</div>');
    }
  }
  if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}

function updateStageInfo() {
  const R = game.rules; if (game.mode !== 'stage') return;
  const parts = [];
  if (R.maxFalls === Infinity) parts.push(`🌊 바다 빠짐 ${player.falls}회 <small>(이 단계는 제한 없음)</small>`);
  else if (R.maxFalls === 0) parts.push('<span class="bad">🌊 이 단계는 바다에 빠지면 바로 실패!</span>');
  else {
    const left = R.maxFalls - player.falls;
    parts.push(`<span class="${left <= 0 ? 'bad' : ''}">🌊 바다에 빠져도 되는 기회 ${Math.max(0, left)}번 남음</span>`);
  }
  if (R.rival) parts.push('🏁 1등으로 도착!');
  $('stageInfo').innerHTML = parts.join('<br>');
}

function buildCpBar() {
  const names = [...game.cps.map((c, i) => `${NUM[i] || (i + 1) + '.'} ${c.name}`), '🗼 ' + FINISH.name];
  ext.setGates(game.cps, game.nextCp);
  $('cpBar').innerHTML = names.map((n, i) => `<span class="cp ${i < game.nextCp ? 'done' : i === game.nextCp ? 'next' : ''}">${i < game.nextCp ? '✔ ' : ''}${n}</span>`).join('<span class="arr">›</span>');
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _tmp = new THREE.Vector3(), _proj = new THREE.Vector3();
function cpCenter(i, out) {
  out = out || new THREE.Vector3();
  if (i >= game.cps.length) return out.set(FINISH.center[0], FINISH.center[1], FINISH.center[2]);
  const c = game.cps[i];
  if (c.monster) return monster.surfacePoint(monster.gateS, 0, out);
  return out.set(c.center[0], c.center[1], c.center[2]);
}
// 관문을 다 지났는데 꼭 필요한 조각이 남았으면, 빛기둥이 가장 가까운 조각을 가리킨다
function shardTarget() {
  if (game.nextCp < game.cps.length || game.rules.shardsOptional || game.rules.endless) return null;
  let best = null, bd = Infinity;
  for (const s of ext.shards) { if (s.got) continue; const d = s.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = s; } }
  return best;
}
function updatePillar() {
  const i = game.nextCp; const p = cpCenter(i);
  const st = shardTarget();
  if (st) { world.setPillar(_c.copy(st.pos).setY(st.pos.y - 1.6), `다음: ✨ 등불 조각 (남은 ${shardsLeft()}개)`, 0xffe14a); return; }
  const name = i < game.cps.length ? game.cps[i].name : FINISH.name + ' (착지!)';
  const color = i >= game.cps.length ? 0xff9f43 : (game.cps[i].gate ? 0x7dffb0 : 0xffd24a);
  world.setPillar(p, `다음: ${name}`, color);
}
function updatePillarPos() {
  const c = game.cps[game.nextCp]; if (c && c.monster) world.pillar.position.copy(cpCenter(game.nextCp, _c));
  const st = shardTarget(); if (st) world.pillar.position.set(st.pos.x, st.pos.y - 1.6, st.pos.z);
}

function checkGate(prev, cur) {
  const i = game.nextCp; if (i >= game.cps.length) return;
  const c = game.cps[i];
  if (c.kind === 'line') {
    const z = c.monster ? monster.surfacePoint(monster.gateS, 0, _a).z : c.z;
    if (c.halfWidth) { if (Math.abs(cur.x - c.x) <= c.halfWidth && prev.z > z && cur.z <= z) passCheckpoint(i); return; }
    if (cur.z <= z && (prev.z > z || cur.z < z - 3)) passCheckpoint(i);
  } else {
    const dx = cur.x - c.center[0], dz = cur.z - c.center[2];
    if (dx * dx + dz * dz < c.r * c.r && cur.y > c.center[1] - 6 && cur.y < c.center[1] + 30) passCheckpoint(i);
  }
}
function passCheckpoint(i) {
  const c = game.cps[i];
  game.lastCp = i; game.nextCp = i + 1;
  sfx.checkpoint();
  if (c.id === 'bell') { world.ringBell(); sfx.bell(); }
  const nextName = i + 1 < game.cps.length ? game.cps[i + 1].name : FINISH.name;
  centerMsg(`✔ ${c.name}<small>${game.rules.endless ? '' : fmt(game.raceTime) + ' · '}다음: ${nextName}</small>`, 1.6);
  glowFx.burst(player.pos.x, player.pos.y + 1.5, player.pos.z, 60, [0xffd24a, 0x4ff3e3, 0xffffff], 12, 1.2, 0.5, 4);
  buildCpBar(); updatePillar();
}

function respawnPoint() {
  const i = game.lastCp;
  if (i < 0) return { x: START.x, y: START.y + 0.5, z: START.z, yaw: START.yaw };
  const c = game.cps[i];
  if (c.monster) {
    const ph = monster.state.phase;
    const alt = CHECKPOINTS[0].respawn.alt;
    if (monster.submerged || ph === 'inhale' || ph === 'rise' || ph === 'tremble' || ph === 'shake') return alt;
    const p = monster.surfacePoint(monster.gateS - 0.025, 0, new THREE.Vector3());
    const t = monster.tangentAt(monster.gateS);
    return { x: p.x, y: p.y + 0.3, z: p.z, yaw: Math.atan2(-t.x, -t.z) };
  }
  return c.respawn;
}
function doRespawn() {
  const r = respawnPoint();
  player.place(r.x, r.y, r.z, r.yaw);
  game.iceBreak = false;
  chaser.relocate(player.pos, player.yaw, 38);
  chinatown.closeQuiz(true);
  updateCamera(0, true);
  glowFx.burst(r.x, r.y + 1, r.z, 30, [0x4ff3e3, 0xffffff], 6, 0.8, 0.4, 0);
}

// ---------- 끝없는 파도 ----------
function spawnEndlessShard() {
  ext.shards = ext.shards.filter((s) => !s.got);
  const active = new Set(ext.shards.map((s) => s.def.id));
  const cand = SHARD_POOL.filter((d) => !active.has(d.id));
  if (!cand.length) return;
  ext.addShard(cand[Math.floor(Math.random() * cand.length)]);
}
function endlessScore() { return Math.max(0, Math.floor(game.dist) + game.endlessShards * 100 + game.lapBonus - game.penalty); }
function lapComplete() {
  game.laps++; game.lapBonus += 1000; game.lapStart = game.raceTime;
  sfx.lap(); ext.lightUp();
  glowFx.burst(player.pos.x, player.pos.y + 2, player.pos.z, 160, [0xff5a5a, 0xffd24a, 0x4ff3e3, 0x7dff8a, 0xff8ad8], 16, 2.2, 0.6, 9);
  game.endlessCh = (game.endlessCh + 1) % CHAPTERS.length;
  const C = CHAPTERS[game.endlessCh];
  setChapter(game.endlessCh, C.amp * (1 + Math.min(0.5, game.laps * 0.08)));
  game.rules.quiz = !!C.quiz; game.rules.buns = !!C.chinatown;
  chinatown.setBuns(game.rules.buns); chinatown.resetQuiz(game.rules.quiz, true);
  // 🛣 바퀴마다 코스도 바뀐다
  const LY = LAYOUTS[game.laps % LAYOUTS.length];
  game.rules.layout = LY.id; game.cps = buildCps(game.rules);
  $('stageLbl').textContent = `🌊 끝없는 파도 · ${C.icon} ${C.name} · ${LY.icon} ${LY.name}`;
  centerMsg(`🔁 ${game.laps}바퀴 완주! +1000<small>등대가 반짝! 다음: ${C.icon} ${C.name} · ${LY.icon} ${LY.name} — 점점 빨라져요</small>`, 2.6);
  game.nextCp = 0; game.lastCp = -1; buildCpBar(); updatePillar(); showCoursePreview(3.5);
  player.place(START.x, START.y + 0.5, START.z, START.yaw);
  game.iceBreak = false;
  updateCamera(0, true);
  chaser.speed0 = Math.min(24, chaser.speed0 + 1.2); chaser.max = Math.min(30, chaser.max + 0.8);
  chaser.relocate(player.pos, player.yaw, 45);
  game.monsterT = 0;
  monster.setSchedule({ firstTail: 5, tailEvery: Math.max(7, 14.5 - game.laps * 1.3), firstDive: Math.max(20, 48 - game.laps * 5), diveEvery: Math.max(38, 74 - game.laps * 6) });
  for (let i = 0; i < 2; i++) {
    const p = BANANA_POOL[Math.floor(Math.random() * BANANA_POOL.length)];
    items.addBanana(p[0] + (Math.random() - 0.5) * 4, p[1], p[2] + (Math.random() - 0.5) * 6, { life: Infinity });
  }
  // 🌙 1시간 20분이 지났으면 이번 바퀴까지 점수를 저장하고 쉬어 간다
  if ((wellness && wellness.isDue()) || game.kick) {
    endEndless();
    centerMsg('⏰ 오래 달렸어요!<small>이번 바퀴까지의 점수를 저장했어요 · 잠깐 쉬어 가요 🌙</small>', 2.6);
  }
}
function endEndless() {
  if (game.state === 'finished') return;
  game.state = 'finished'; game.finishTime = game.raceTime; game.postT = 0;
  document.body.classList.remove('racing');
  chinatown.closeQuiz(true); player.hold = false; show('pause', false); game.paused = false;
  const score = endlessScore();
  const res = Save.addEndless(game.nick, { score, laps: game.laps, time: game.raceTime, shards: game.endlessShards, char: game.charId, map: MAPS[game.endlessCh].id });
  submitBoard('endless', game.nick, score, { laps: game.laps, char: game.charId, time: Math.round(game.raceTime) }, true);
  sfx.finish(); centerMsg(`🗼 오늘의 파도를 다 건넜어요!<small>등대가 ${score.toLocaleString()}점의 불빛을 기억할게요 ✨</small>`, 2.4);
  const id = game.raceId;
  setTimeout(() => { if (game.raceId === id) showResult({ endless: true, ok: true, score, res }); }, 1200);
}

// ---------- 결과 ----------
function finishRace() {
  game.state = 'finished'; game.finishTime = game.raceTime; game.postT = 0;
  document.body.classList.remove('racing');
  chinatown.closeQuiz(true); player.hold = false;
  ext.lightUp();
  glowFx.burst(player.pos.x, player.pos.y + 2, player.pos.z, 160, [0xff5a5a, 0xffd24a, 0x4ff3e3, 0x7dff8a, 0xff8ad8], 16, 2.2, 0.6, 9);
  let place = 1;
  if (bots.length) place = 1 + bots.filter((b) => b.finishTime !== null && b.finishTime < game.raceTime).length;
  const id = game.raceId;
  if (game.mode === 'stage') {
    const R = game.rules;
    if (R.rival && place > R.rival.needPlace) { game.state = 'racing'; stageFail(`라이벌에게 졌어요 (${place}위)`); return; }
    sfx.finish();
    const stars = starsFor(R, game.raceTime, player.falls);
    const save = Save.setStage(game.nick, R.stage, game.raceTime, stars);
    centerMsg(`🎉 STAGE ${R.stage} 클리어!<small>🗼 등대에 불이 켜졌어요!</small>`, 2.2);
    setTimeout(() => { if (game.raceId === id) showResult({ ok: true, stage: true, time: game.finishTime, stars, save, place }); }, 1500);
    return;
  }
  sfx.finish();
  centerMsg('🗼✨ 등대에 불이 켜졌어요!', 2.2);
  const express = player.falls === 0;
  const mapId = MAPS[game.rules.chapter].id;
  const lay = game.rules.layout || 'classic';
  const t = Math.round(game.raceTime * 1000) / 1000;
  if (game.mode === 'online') Net.finish({ nick: game.nick, time: t, char: game.charId });
  const rec = Save.addRecord(game.nick, recKey(mapId, lay), { time: game.raceTime, mode: game.mode, express, falls: player.falls, char: game.charId });
  submitBoard(boardKey(mapId, lay), game.nick, t, { char: game.charId });
  setTimeout(() => { if (game.raceId === id) showResult({ ok: true, time: game.finishTime, rec, express, place }); }, 1500);
}
function timeUp() {
  if (game.mode === 'stage') { stageFail('⏰ 시간 초과'); return; }
  game.state = 'finished'; sfx.fail(); document.body.classList.remove('racing');
  chinatown.closeQuiz(true); player.hold = false;
  if (game.mode === 'online') Net.finish({ nick: game.nick, time: -1, char: game.charId });
  centerMsg('⏰ 시간 초과!', 2);
  const id = game.raceId;
  setTimeout(() => { if (game.raceId === id) showResult({ ok: false }); }, 1500);
}
function stageFail(reason) {
  if (game.state === 'finished') return;
  game.state = 'finished'; game.finishTime = null; sfx.fail(); document.body.classList.remove('racing');
  chinatown.closeQuiz(true); player.hold = false;
  centerMsg(`💥 실패<small>${reason}</small>`, 2.2);
  const id = game.raceId;
  setTimeout(() => { if (game.raceId === id) showResult({ ok: false, stage: true, reason }); }, 1500);
}

// ---------- 15. 결과 표정 (상위권 = 두 팔 번쩍 폴짝, 하위권 = 엉엉) ----------
let emoteT = 0;
function standings() {
  // [{ name, char, me, bot, remote, time(null=아직), done }] 등수 순서
  const out = [];
  if (game.mode === 'online' && Net.room) {
    const res = Net.room.results || {};
    for (const p of Net.playerList()) {
      const x = res[p.pid];
      out.push({ name: p.nick, char: p.char || 'lupi', me: p.pid === Net.pid, remote: remotes.get(p.pid) || null, time: x ? x.time : null, done: !!x });
    }
  } else if (bots.length) {
    const fin = game.state === 'finished';
    out.push({ name: game.nick, char: game.charId, me: true, time: fin ? (game.finishTime !== null && !(game.result && !game.result.ok) ? game.finishTime : -1) : null, done: fin });
    for (const b of bots) out.push({ name: b.name, char: b.char, bot: b, time: b.finishTime, done: b.finishTime !== null });
  } else return null;
  out.sort((a, b) => {
    const ka = a.time === null ? 2 : a.time < 0 ? 1 : 0, kb = b.time === null ? 2 : b.time < 0 ? 1 : 0;
    return ka - kb || (ka === 0 ? a.time - b.time : 0);
  });
  const top = Math.ceil(out.length / 2);
  const allDone = out.every((x) => x.done);
  out.forEach((x, i) => {
    if (x.time !== null && x.time >= 0) x.emote = i < top || out.length === 1 ? 'cheer' : 'cry';
    else if (x.time !== null && x.time < 0) x.emote = 'cry';
    else x.emote = allDone ? 'cry' : null;
    // 아직 달리는 사람이 상위권 자리를 다 차지할 수 없으면 확정
    if (x.time === null && !allDone && i >= top) x.emote = null;
  });
  return out;
}
function updateEmotes(dt) {
  emoteT -= dt; if (emoteT > 0) return; emoteT = 0.3;
  const st = standings();
  if (!st) {
    // 혼자 하는 모드: 성공하면 기뻐하고, 실패하면 운다
    if (game.result) player.emote = game.result.ok ? 'cheer' : 'cry';
    return;
  }
  for (const x of st) {
    if (x.me) player.emote = x.emote;
    if (x.bot) x.bot.emote = x.emote;
    if (x.remote) x.remote.emote = x.emote;
  }
  if (resStage && $('resStage').classList.contains('show')) {
    const sig = st.map((x) => x.name + x.emote + x.time).join('|');
    if (sig !== resStageSig) { resStageSig = sig; resStage.set(st.map((x) => ({ char: x.char, name: x.name + (x.me ? '(나)' : ''), emote: x.emote }))); }
  }
}
let resStage = null, resStageSig = '';
function showResultStage(on) {
  const cv = $('resStage');
  cv.classList.toggle('show', on);
  if (!on) { if (resStage) resStage.stop(); return; }
  if (!resStage) resStage = createResultStage(cv);
  resStageSig = ''; emoteT = 0; updateEmotes(0); resStage.start();
}

function showResult(r) {
  if (game.state !== 'finished') return;
  game.result = r;
  only('result'); show('hud', true);
  const diffEl = $('resDiff'); diffEl.className = 'diff';
  const isStage = !!r.stage, canNext = isStage && r.ok && game.stageNo < STAGE_COUNT;
  $('btnNext').style.display = canNext ? '' : 'none';
  $('btnRetry').classList.toggle('primary', !canNext);
  $('btnRetry').textContent = game.mode === 'online' ? '🌐 방으로 돌아가기 (Enter)' : (canNext ? '다시 하기' : '다시 하기 (Enter)');
  $('btnStages').style.display = isStage ? '' : 'none';
  $('resTable').innerHTML = '';
  const medal = ['🥇', '🥈', '🥉'];
  const modeName = { vs: '대전', online: '온라인', solo: '기록전' };
  if (r.endless) {
    $('resTitle').textContent = '🌊 끝없는 파도 — 오늘의 기록';
    $('resTime').textContent = r.score.toLocaleString() + '점';
    const pb = r.res.prevBest;
    if (pb === null) { diffEl.textContent = '첫 기록이에요!'; diffEl.classList.add('good'); }
    else if (r.score > pb) { diffEl.textContent = `개인 최고 점수 경신! (이전 ${pb.toLocaleString()}점) 🎉`; diffEl.classList.add('good'); }
    else { diffEl.textContent = `개인 최고 ${pb.toLocaleString()}점`; diffEl.classList.add('bad'); }
    $('resExtra').innerHTML = `🔁 ${game.laps}바퀴 · ✨ 등불 조각 ${game.endlessShards}개 · ⏱ ${fmt(game.raceTime)} · 🌊 빠짐 ${player.falls}회<br>🏆 메뉴의 <b>랭킹 TOP 20</b>에서 다른 친구들과 비교해 보세요!`;
    let h = '<tr><th>순위</th><th>점수</th><th>바퀴</th><th>날짜</th></tr>';
    r.res.list.forEach((x, i) => { h += `<tr class="${i + 1 === r.res.rank ? 'hl' : ''}"><td>${medal[i] || i + 1}</td><td>${x.score.toLocaleString()}점</td><td>${x.laps}</td><td>${new Date(x.date).toLocaleDateString('ko-KR')}</td></tr>`; });
    $('resTable').innerHTML = h;
    afterRound();
    return;
  }
  if (isStage) {
    const R = game.rules;
    if (r.ok) {
      $('resTitle').textContent = `🎉 STAGE ${R.stage} 클리어!` + (R.stage === STAGE_COUNT ? ' — 모든 단계 정복! 🏆' : '');
      $('resTime').innerHTML = `<div class="stars">${'★'.repeat(r.stars)}<span class="off">${'★'.repeat(3 - r.stars)}</span></div>${fmt(r.time)}`;
      const goalOk = r.time <= R.goal;
      diffEl.textContent = goalOk ? `목표 시간 ${R.goal}초 안에 도착! ` + (r.stars === 3 ? '게다가 한 번도 안 빠졌어요 ✨' : '(안 빠지면 ★★★)') : `목표 시간 ${R.goal}초보다 ${(r.time - R.goal).toFixed(1)}초 늦었어요 (★★ 도전!)`;
      diffEl.classList.add(goalOk ? 'good' : 'bad');
      let extra = r.save.prevBest === null ? '첫 클리어!' : (r.save.newBest ? `이 단계 최고 기록 경신! (이전 ${fmt(r.save.prevBest)})` : `이 단계 최고 기록 ${fmt(r.save.prevBest)}`);
      extra += `<br>🌊 물에 빠진 횟수 ${player.falls}회 (★★★는 한 번도 안 빠져야 받아요)` + (R.shards.length ? ` · ✨ 등불 조각 ${R.shards.length}개 모음` : '');
      if (R.stage < STAGE_COUNT) extra += `<br>🔓 다음 단계 열림: <b>STAGE ${R.stage + 1}</b> · ${makeStage(R.stage + 1).title}`;
      $('resExtra').innerHTML = extra;
    } else {
      $('resTitle').textContent = `💥 STAGE ${R.stage} 실패`;
      $('resTime').textContent = r.reason;
      const left = shardsLeft();
      diffEl.textContent = game.nextCp >= game.cps.length ? (left > 0 ? `등불 조각 ${game.shardsGot}/${R.shards.length}개까지 모았어요.` : '등대까지 거의 다 왔어요!') : `${game.cps[game.nextCp].name}까지 가지 못했어요.`;
      diffEl.classList.add('bad');
      $('resExtra').innerHTML = '팁: ' + stageTip(R, r.reason);
    }
  } else if (r.ok) {
    let title = '🗼 등대 점등 완료!';
    if (game.mode === 'vs') title = r.place === 1 ? '🏆 우승! 가장 먼저 등대에 불을 켰어요' : `🏁 ${r.place}위로 도착`;
    else if (game.mode === 'online') title = '🌐 온라인 경주 완주!';
    $('resTitle').textContent = title;
    $('resTime').textContent = fmt(r.time);
    if (r.rec.prevBest === null) { diffEl.textContent = '이 맵 첫 완주 기록이에요!'; diffEl.classList.add('good'); }
    else {
      const d = r.time - r.rec.prevBest;
      if (d < 0) { diffEl.textContent = `개인 최고 기록보다 ${Math.abs(d).toFixed(2)}초 빨라요! 신기록 🎉`; diffEl.classList.add('good'); }
      else if (d === 0) diffEl.textContent = '개인 최고 기록과 똑같아요! (±0.00초)';
      else { diffEl.textContent = `개인 최고 기록(${fmt(r.rec.prevBest)})보다 +${d.toFixed(2)}초`; diffEl.classList.add('bad'); }
    }
    let extra = r.express ? '💧 도전 <b>‘보송보송’ 달성!</b> 한 번도 물에 빠지지 않았어요.' : `🌊 물에 빠진 횟수: ${player.falls}회 (한 번도 안 빠지면 💧보송보송 배지!)`;
    if (r.rec.rank) extra += `<br>🏆 개인 기록 TOP 5 중 <b>${r.rec.rank}위</b> · 메뉴의 랭킹 TOP 20에서 친구들과 비교해요!`;
    $('resExtra').innerHTML = extra;
    let h = '<tr><th>순위</th><th>기록</th><th>모드</th><th>날짜</th></tr>';
    r.rec.list.forEach((x, i) => { h += `<tr class="${i + 1 === r.rec.rank ? 'hl' : ''}"><td>${i + 1}</td><td>${fmt(x.time)}</td><td>${modeName[x.mode] || '기록전'}${x.express ? ' 💧' : ''}</td><td>${new Date(x.date).toLocaleDateString('ko-KR')}</td></tr>`; });
    $('resTable').innerHTML = h;
  } else {
    $('resTitle').textContent = '⏰ 미완주 — 시간 초과';
    $('resTime').textContent = fmt(game.rules.timeLimit);
    diffEl.textContent = `${game.nextCp >= game.cps.length ? '등대' : game.cps[game.nextCp].name}까지 가지 못했어요.`;
    diffEl.classList.add('bad');
    $('resExtra').innerHTML = '기록은 저장되지 않아요. 다시 도전해 보세요!';
  }
  showResultStage(bots.length > 0 || game.mode === 'online');
  if (bots.length) {
    const all = [...bots.map((b) => ({ name: b.name, t: b.finishTime })), { name: game.nick + ' (나)', t: r.ok ? r.time : null }];
    all.sort((a, b) => ((a.t === null) - (b.t === null)) || ((a.t || 0) - (b.t || 0)));
    $('resExtra').innerHTML += '<br><br><b>경주 결과</b><br>' + all.map((x, i) => `${i + 1}. ${esc(x.name)} — ${x.t === null ? '미완주' : fmt(x.t)}`).join('<br>');
  }
  $('resExtra').innerHTML = `<div class="res-course">🛣 코스: ${courseName(game.rules.layout)}</div>` + $('resExtra').innerHTML;
  if (game.mode === 'online') { $('resExtra').innerHTML += '<div id="onlineRes"></div>'; renderOnlineResults(); }
  afterRound();
}
// 한 판이 끝난 뒤: 🌙 오래 했으면 쉬는 시간 · 🔐 관리자 조치가 있었으면 로그아웃
function afterRound() {
  if (game.kick) { const id = game.raceId; setTimeout(() => { if (game.raceId === id && game.state === 'finished' && !(wellness && wellness.active)) enterMenu(); }, 3000); return; }
  if (wellness) wellness.roundEnded();
}
function renderOnlineResults() {
  const el = $('onlineRes'); if (!el || !Net.room) return;
  const res = Object.entries(Net.room.results || {}).map(([pid, x]) => Object.assign({ pid }, x));
  const waiting = Net.playerList().filter((p) => !res.some((x) => x.pid === p.pid));
  res.sort((a, b) => ((a.time < 0) - (b.time < 0)) || (a.time - b.time));
  let h = '<br><b>🌐 방 결과</b><br>';
  h += res.map((x, i) => {
    const rank = x.time >= 0 ? (['🥇', '🥈', '🥉'][i] || (i + 1) + '.') : '—';
    return `${rank} ${getChar(x.char).emoji} ${esc(x.nick)}${x.pid === Net.pid ? ' (나)' : ''} — ${x.time >= 0 ? fmt(x.time) : '미완주'}`;
  }).join('<br>');
  if (waiting.length) h += `<br>⏳ 달리는 중: ${waiting.map((p) => esc(p.nick)).join(', ')}`;
  el.innerHTML = h;
}
function stageTip(R, reason) {
  if (reason.includes('바다')) return '부두 가장자리의 하얀 거품 선 너머는 바다예요. 떨어질 것 같으면 근처 배 위로 착지하거나 🛡️보호막 아이템을 미리 써 두세요!';
  if (reason.includes('라이벌')) return 'Q 드리프트로 니트로를 모으고, 라이벌에게 부딪혀 밀어내 보세요! 🍌바나나를 뒤에 떨어뜨리는 것도 좋아요.';
  if (R.shards.length) return '오른쪽 위 지도의 ✨가 등불 조각이에요. 🧲 자석 아이템도 도움이 돼요.';
  if (R.route !== 'classic' || (R.layout && R.layout !== 'classic')) return '🚩 관문은 번호 순서대로! 놓치면 빛기둥과 지도의 주황 동그라미(초록 번호)를 따라가요. 바다 위 배와 섬은 안전한 발판이에요.';
  return '부스터 패드, 드리프트 니트로, 고리 와이어, ❓아이템으로 시간을 줄여 보세요.';
}

function pause() {
  if (game.state !== 'racing' && game.state !== 'countdown') return;
  if (game.mode === 'online') { toast(ONLINE_LOCK, 2.2); return; }
  game.paused = true; game.quitConfirm = false;
  $('pauseTitle').textContent = '일시정지'; $('pauseText').textContent = 'Enter 계속하기 · Esc 끝내기 · 아래에서 조작법과 아이템 도감을 확인해요';
  show('pause', true); holdWire();
}
function askQuit() {
  if (game.state !== 'racing' && game.state !== 'countdown') return;
  if (game.mode === 'online') { toast(ONLINE_LOCK, 2.2); return; }
  game.paused = true; game.quitConfirm = true;
  if (game.mode === 'endless') { $('pauseTitle').textContent = '그만 달릴까요?'; $('pauseText').textContent = 'Esc 한 번 더: 그만하고 점수 보기 (기록 저장) · Enter: 계속 달리기'; }
  else { $('pauseTitle').textContent = '레이스를 끝낼까요?'; $('pauseText').textContent = 'Esc 한 번 더: 끝내기 · Enter: 계속 달리기 (기록은 저장되지 않아요)'; }
  show('pause', true); holdWire();
}
function resume() { game.paused = false; game.quitConfirm = false; show('pause', false); last = performance.now(); }
function quitRace() {
  show('pause', false); game.paused = false;
  if (game.mode === 'endless' && game.state === 'racing') { endEndless(); return; }
  if (game.mode === 'online' && (game.state === 'racing' || game.state === 'countdown')) return; // 온라인은 도중에 못 나가요
  enterMenu();
}

// ---------- 입력 ----------
const keyMap = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const keyByChar = { 'w': 'up', 'ㅈ': 'up', 's': 'down', 'ㄴ': 'down', 'a': 'left', 'ㅁ': 'left', 'd': 'right', 'ㅇ': 'right' };
function dirOf(e) { return keyMap[e.code] || keyByChar[String(e.key || '').toLowerCase()] || null; }
function codeIs(e, code, chars) { return e.code === code || chars.includes(String(e.key || '').toLowerCase()); }
function typing() { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT'); }
window.addEventListener('keydown', (e) => {
  if (typing()) return;
  if (game.rest) { restKey(e); return; }
  if (codeIs(e, 'KeyB', ['b', 'ㅠ']) && !e.repeat && game.state === 'racing') { e.preventDefault(); openRest(); return; }
  const racing = game.state === 'racing' || game.state === 'countdown';
  const dir = dirOf(e);
  if (dir) { input[dir] = true; if (racing || game.state === 'finished') e.preventDefault(); }
  if (e.code === 'Space') { e.preventDefault(); input.jumpHeld = true; if (!e.repeat) input.jumpPressed = true; }
  if (codeIs(e, 'KeyE', ['e', 'ㄷ'])) { if (racing) e.preventDefault(); if (!e.repeat) wireDown('key'); }
  if (codeIs(e, 'KeyQ', ['q', 'ㅂ'])) { if (racing) e.preventDefault(); input.drift = true; }
  // 4. 아이템: F = 고르기, G = 쓰기 · 니트로: Tab
  if (e.code === 'Tab') { if (racing || game.state === 'finished') e.preventDefault(); if (racing && !e.repeat) input.nitroPressed = true; }
  if (codeIs(e, 'KeyF', ['f', 'ㄹ'])) { if (racing) e.preventDefault(); if (!e.repeat) selectNextItem(); }
  if (codeIs(e, 'KeyG', ['g', 'ㅎ'])) { if (racing) e.preventDefault(); if (!e.repeat) useItem(); }
  if (codeIs(e, 'KeyH', ['h', 'ㅗ']) && !e.repeat) { if (racing) e.preventDefault(); openHelp(); }
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ControlLeft' || e.code === 'ControlRight') && racing && !e.repeat && !game.shiftTold) {
    game.shiftTold = true; hint('드리프트는 Q, 니트로는 Tab, 아이템은 F로 고르고 G로 써요! (H: 조작법)', 2.5);
  }
  const qm = /^(Digit|Numpad)([1-4])$/.exec(e.code);
  if (qm && chinatown && chinatown.quiz.open) { e.preventDefault(); chinatown.answer(Number(qm[2]) - 1); }
  if (e.code === 'Enter') {
    if (e.repeat) return;
    if (game.state === 'finished' && game.result) { if (game.result.stage && game.result.ok) nextStage(); else retryRace(); return; }
    if (game.state === 'menu' && $('stagePanel').classList.contains('show')) { e.preventDefault(); startStage(game.stageSel); return; }
    if (racing) { e.preventDefault(); if (game.paused) resume(); else pause(); }
  }
  if (e.code === 'Escape') {
    if (e.repeat) return;
    if (game.state === 'finished' && game.result) { enterMenu(); return; }
    if (racing) { if (game.paused && game.quitConfirm) quitRace(); else askQuit(); }
    if (game.state === 'menu') closePanels();
  }
  if (codeIs(e, 'KeyR', ['r', 'ㄱ']) && game.state === 'racing' && !game.paused && player.state === 'ride' && !e.repeat) { doRespawn(); toast('체크포인트로 복귀'); }
  if (codeIs(e, 'KeyM', ['m', 'ㅡ']) && !e.repeat) toggleMute();
});
window.addEventListener('keyup', (e) => {
  const dir = dirOf(e); if (dir) input[dir] = false;
  if (keyMap[e.code]) input[keyMap[e.code]] = false;
  if (e.code === 'Space') input.jumpHeld = false;
  if (codeIs(e, 'KeyE', ['e', 'ㄷ'])) wireUp('key');
  if (codeIs(e, 'KeyQ', ['q', 'ㅂ'])) input.drift = false;
});
window.addEventListener('blur', () => {
  for (const k of ['up', 'down', 'left', 'right', 'wire', 'drift', 'jumpHeld']) input[k] = false;
  wireSrc.key = false; wireSrc.mouse = false; wireSrc.touch = false;
  holdWire();
  if (game.state === 'racing' && !game.paused && game.mode !== 'online') pause();
});

const orbit = { yaw: 0, pitch: 0.24, zoom: 1, idle: 10, drag: null };
function orbitBy(dx, dy, k = 0.005) { orbit.yaw -= dx * k; orbit.pitch = clamp(orbit.pitch + dy * k, -0.12, 1.25); orbit.idle = 0; }
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' && game.state !== 'resting') return;   // 쉼터에서는 손가락으로도 돌려 보기
  if (window.__lastTouch && performance.now() - window.__lastTouch < 800) return;
  sfx.init();
  // 마우스 클릭으로는 와이어를 걸지 않아요 (와이어는 E 키) — 드래그는 시점 돌리기
  if (e.button === 0 || e.button === 2) {
    orbit.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
  }
});
window.addEventListener('pointermove', (e) => {
  if (!orbit.drag || e.pointerId !== orbit.drag.id) return;
  orbitBy(e.clientX - orbit.drag.x, e.clientY - orbit.drag.y);
  orbit.drag.x = e.clientX; orbit.drag.y = e.clientY;
});
window.addEventListener('pointerup', (e) => {
  if (orbit.drag && e.pointerId === orbit.drag.id) orbit.drag = null;
});
canvas.addEventListener('wheel', (e) => {
  if (game.state === 'racing' || game.state === 'countdown' || game.state === 'resting') { e.preventDefault(); orbit.zoom = clamp(orbit.zoom * (1 + e.deltaY * 0.001), 0.5, 1.9); }
}, { passive: false });
window.addEventListener('contextmenu', (e) => { if (game.state === 'racing' || game.state === 'countdown' || e.target === canvas) e.preventDefault(); });

function onTouchButton(name, down) {
  sfx.init();
  if (name === 'jump') { input.jumpHeld = down; if (down) input.jumpPressed = true; }
  else if (name === 'nitro') { if (down) input.nitroPressed = true; }
  else if (name === 'item') { if (down) useItem(); }
  else if (name === 'pause') { if (down) { if (game.paused) resume(); else pause(); } }
  else if (name === 'drift') input.drift = down;
  else if (name === 'wire') { if (down) wireDown('touch'); else wireUp('touch'); }
}

// ---------- 와이어 (3. 50m 안의 고리만) ----------
let currentTarget = null, targetDist = 0, farRing = null, farDist = 0;
function holdWire() { if (player && player.wire) player.wire.auto = true; }
function wireDown(src) {
  const was = input.wire; wireSrc[src] = true; input.wire = true;
  if (!was) tryAttach(true);
}
function wireUp(src) {
  if (!wireSrc[src]) return;
  wireSrc[src] = false; input.wire = wireSrc.key || wireSrc.mouse || wireSrc.touch;
  if (!input.wire && player && player.wire) player.detach();
}
function tryAttach(fromPress) {
  if (game.state !== 'racing' || game.paused || !player || player.state !== 'ride' || player.wire) return;
  if (!fromPress && (player.assist > 0 || player.time - player.lastRelease < 0.6)) return;
  if (currentTarget) player.attach(currentTarget);
  else if (fromPress) {
    if (farRing) hint(`🪢 고리가 너무 멀어요 (${Math.round(farDist)}m) — ${Math.round(player.wireRange)}m 안으로 가까이 가요!`, 2);
    else hint('노란 고리가 화면에 보일 때 E!', 1.5);
  }
}
function findTarget() {
  farRing = null;
  if (game.state !== 'racing' || player.state !== 'ride' || player.wire || player.freeze > 0 || player.hold) return null;
  let best = null, bestScore = Infinity, farScore = Infinity;
  const range = player.wireRange;
  for (const r of world.rings) {
    if (r.broken) continue;
    const dist = r.pos.distanceTo(player.pos);
    if (dist < 3 || dist > 110) continue;
    _proj.copy(r.pos).project(camera);
    if (_proj.z > 1) continue;
    const e = (_proj.x / 0.8) ** 2 + ((_proj.y - 0.1) / 0.95) ** 2;
    if (e > 1) continue;
    const score = e + dist / 220;
    if (dist <= range) { if (score < bestScore) { bestScore = score; best = r; targetDist = dist; } }
    else if (score < farScore) { farScore = score; farRing = r; farDist = dist; }
  }
  if (best) farRing = null;
  return best;
}

// ---------- 아이템 (5개까지 보관, 골라서 사용) ----------
const ITEM_ICONS = Object.values(ITEM_DEFS).map((d) => d.icon);
const itemPop = { t: 0, spin: 0, id: null, first: false, x: null, y: null };
function showItemPop(id, first) {
  itemPop.t = first ? 3.2 : 1.6; itemPop.spin = 0.35; itemPop.id = id; itemPop.first = first;
  const el = $('itemPop');
  el.querySelector('.ip-icon').textContent = ITEM_ICONS[0];
  el.querySelector('.ip-name').textContent = '❓ 무엇이 나올까…';
  el.querySelector('.ip-desc').textContent = '';
  el.querySelector('.ip-key').innerHTML = '';
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  itemPop.x = null; placeItemPop(0);
}
// 알림을 캐릭터 발밑 가운데에 붙여 둔다 (퀴즈 창·만두 알림과 겹치지 않게 옆으로 비킴)
const _ipFeet = new THREE.Vector3();
function placeItemPop(dt) {
  const el = $('itemPop');
  const W = window.innerWidth, H = window.innerHeight;
  const w = el.offsetWidth || 260, h = el.offsetHeight || 48;
  let fx = W / 2, fy = H * 0.8;
  _ipFeet.copy(player.pos).project(camera);
  if (_ipFeet.z < 1 && Math.abs(_ipFeet.x) < 1.2) { fx = (_ipFeet.x + 1) / 2 * W; fy = (1 - _ipFeet.y) / 2 * H; }
  let x = fx - w / 2, y = fy + 14;
  let lo = 8, hi = W - w - 8;
  for (const id of ['quiz', 'baoPop']) {
    const o = $(id);
    if (!o || !o.classList.contains('show')) continue;
    const r = o.getBoundingClientRect();
    if (y + h < r.top || y > r.bottom) continue;
    if (r.left + r.width / 2 < W / 2) lo = Math.max(lo, r.right + 10); else hi = Math.min(hi, r.left - w - 10);
  }
  x = Math.min(Math.max(x, lo), Math.max(lo, hi));
  y = Math.min(Math.max(y, H * 0.45), H - h - 10);
  if (itemPop.x == null || !dt) { itemPop.x = x; itemPop.y = y; }
  else { const k = 1 - Math.exp(-12 * dt); itemPop.x += (x - itemPop.x) * k; itemPop.y += (y - itemPop.y) * k; }
  el.style.left = Math.round(itemPop.x) + 'px'; el.style.top = Math.round(itemPop.y) + 'px';
}
function tickItemPop(dt) {
  if (itemPop.t <= 0) return;
  itemPop.t -= dt;
  const el = $('itemPop');
  if (itemPop.spin > 0) {
    itemPop.spin -= dt;
    el.querySelector('.ip-icon').textContent = ITEM_ICONS[Math.floor(Math.random() * ITEM_ICONS.length)];
    if (itemPop.spin <= 0) {
      const d = ITEM_DEFS[itemPop.id];
      el.querySelector('.ip-icon').textContent = d.icon;
      el.querySelector('.ip-name').textContent = d.name + ' 획득!';
      el.querySelector('.ip-desc').textContent = d.desc;
      const how = COARSE ? '화면 위 아이템 칸을 터치해서 사용!' : '<kbd>G</kbd> 또는 화면 위 칸 클릭으로 사용!';
      el.querySelector('.ip-key').innerHTML = how + (itemPop.first ? '<br><small>5개까지 모을 수 있어요 · F로 고르기</small>' : '');
    }
  }
  if (itemPop.t <= 0) { el.classList.remove('show'); return; }
  placeItemPop(dt);
}
function selectNextItem() {
  if (game.state !== 'racing' || !player.items.length) return;
  game.itemSel = (game.itemSel + 1) % player.items.length;
  sfx.click();
  const d = ITEM_DEFS[player.items[game.itemSel]];
  toast(`🎁 ${d.icon} ${d.name} 골랐어요 — ${d.desc}`, 1.4);
}
function gullTarget() {
  const i = game.nextCp;
  if (i < game.cps.length) {
    const c = game.cps[i];
    const r = c.monster ? CHECKPOINTS[0].respawn.alt : c.respawn;
    return { x: r.x, y: r.y !== undefined ? r.y : DECK_Y, z: r.z };
  }
  if (player.pos.z > -640) return { x: 12, y: 22, z: -648 };
  return { x: 0, y: 40, z: -692 };
}
// idx를 주면 그 칸의 아이템, 없으면 고른 아이템을 쓴다
function useItem(idx) {
  if (game.state !== 'racing' || game.paused || player.state !== 'ride' || player.hold) return;
  if (player.freeze > 0) { hint('❄ 얼어 있는 동안은 아이템을 못 써요! Space 연타로 탈출', 1.5); return; }
  if (!player.items.length) { toast('🎁 아이템이 없어요! 길 위의 ❓무지개 상자를 지나가 보세요', 1.8); return; }
  let i = idx === undefined ? game.itemSel : idx;
  if (i >= player.items.length) {
    if (idx !== undefined) { toast('빈 칸이에요 — ❓무지개 상자를 지나가면 채워져요', 1.4); return; }
    i = 0;
  }
  const id = player.items.splice(i, 1)[0];
  if (game.itemSel >= player.items.length) game.itemSel = Math.max(0, player.items.length - 1);
  sfx.item(id); game.itemIdle = 0;
  switch (id) {
    case 'rocket': player.rocketOn(2.6); break;
    case 'jump': player.superJump(); break;
    case 'dash': player.dash(); break;
    case 'gull': { const t = gullTarget(); player.gullRide(t.x, t.y, t.z); break; }
    case 'banana': {
      const f = player.forward(_c); const x = player.pos.x - f.x * 2.8, z = player.pos.z - f.z * 2.8;
      const g = colliders.groundAt(x, z, player.pos.y + 1);
      const y = g.y > -Infinity ? g.y : player.pos.y;
      if (y > WATER_Y + 0.3) {
        const bid = items.addBanana(x, y, z, { owner: 'me', grace: 1.2, life: 30 });
        if (game.mode === 'online') Net.sendEvent({ type: 'banana', x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(z * 100) / 100, id: bid });
      }
      break;
    }
    case 'giant': player.giantOn(7); break;
    case 'magnet': player.magnetOn(7); break;
    case 'shield': player.shieldOn(); break;
    case 'jjajang': player.fillNitro(); break;
    default: break;
  }
  toast(`${ITEM_DEFS[id].icon} ${ITEM_DEFS[id].name} 사용! — ${ITEM_DEFS[id].desc}`, 1.6);
}
function checkItemsAndBananas() {
  if (items.enabled) {
    const p = items.takeBox(player.pos, player.giant > 0 ? 4.5 : 2.8);
    if (p) {
      glowFx.burst(p.x, p.y, p.z, 40, [0xff6ad5, 0xffd24a, 0x4ff3e3], 9, 0.9, 0.4, 3);
      if (player.items.length < MAX_ITEMS) {
        const race = bots.length > 0 || (game.mode === 'online' && remotes.size > 0);
        const myRank = race ? rankList().findIndex((x) => x.me) : 0;
        const chinatownMap = !!(CHAPTERS[game.chapterIdx] && CHAPTERS[game.chapterIdx].chinatown);
        const id = rollItem({ race, behind: race && myRank > 0, leading: race && myRank === 0, chinatown: chinatownMap, shards: shardsLeft() > 0 });
        player.items.push(id);
        sfx.itemGet(); showItemPop(id, !game.itemTold); game.itemTold = true; game.itemIdle = 0;
        if (hudExtra) hudExtra.popSlot(player.items.length - 1);
      } else {
        player.boost = Math.max(player.boost, 0.8); sfx.miniBoost();
        toast(`🎁 아이템 칸(${MAX_ITEMS}개)이 꽉 찼어요! 대신 미니 부스터 💨 — ${ITEM_KEY}로 먼저 써요`, 2.2);
      }
    }
  }
  const b = items.hitBanana(player.pos, player.giant > 0 ? 2.2 : 1.4, 'me');
  if (b) {
    const gone = () => { items.removeBanana(b.id); if (game.mode === 'online') Net.sendEvent({ type: 'bananaGone', id: b.id }); };
    if (player.slip(1.4)) gone();
    else if (player.st.noSlip || player.giant > 0) { gone(); toast('💪 바나나를 꾹 밟아 버렸다!', 1.2); }
  }
  for (const bot of bots) {
    if (bot.state !== 'run') continue;
    const bb = items.hitBanana(bot.pos, 1.4, null);
    if (bb && bot.slip(1.4)) items.removeBanana(bb.id);
  }
}

// ---------- 등불 조각 ----------
function shardsLeft() { return ext.shards.filter((s) => !s.got).length; }
function checkShards(h) {
  const rad = player.giant > 0 ? 6 : 3.2;
  for (const s of ext.shards) {
    if (s.got) continue;
    if (player.magnet > 0) {
      _tmp.set(player.pos.x, player.pos.y + 1.2, player.pos.z);
      const d = s.pos.distanceTo(_tmp);
      if (d < 25 && d > 0.3) { s.pulled = true; s.pos.lerp(_tmp, Math.min(1, (h * 22) / d)); }
    }
    const dx = player.pos.x - s.pos.x, dy = player.pos.y + 1.1 - s.pos.y, dz = player.pos.z - s.pos.z;
    const onRing = s.ringRef && player.wire && player.wire.ring === s.ringRef;
    if (onRing || dx * dx + dy * dy + dz * dz < rad * rad) collectShard(s);
  }
}
function collectShard(s) {
  ext.collectShard(s); game.shardsGot++;
  sfx.pickup();
  glowFx.burst(s.pos.x, s.pos.y, s.pos.z, 60, [0xffe14a, 0xfff2a8, 0xffffff], 10, 1.0, 0.5, 5);
  if (game.rules.endless) { game.endlessShards++; toast(`✨ 등불 조각 +100점! (모은 조각 ${game.endlessShards}개)`, 1.4); updateShardBox(true); return; }
  const left = shardsLeft();
  if (game.rules.shardsOptional) {
    const before = player.nitro; player.nitro = Math.min(player.st.nitroMax, player.nitro + 1); sfx.gauge();
    toast(`✨ 보너스 조각! ${player.nitro > before ? '🔥 니트로 +1' : '🔥 니트로가 꽉 차서 순간 부스터!'} (남은 조각 ${left}개)`, 2);
    if (player.nitro === before) player.boost = Math.max(player.boost, 0.8);
  } else {
    toast(left > 0 ? `✨ ${s.def.name} 등불 조각 획득! (남은 조각 ${left}개)` : '✨ 등불 조각을 모두 모았어요! 이제 등대 옥상으로!', 2.2);
    if (left === 0) centerMsg('✨ 조각 완성!<small>등대 옥상에 내려앉아 불을 켜요!</small>', 2);
  }
  updateStageInfo(); updateShardBox(true); updatePillar();
}

// ---------- 밀치기 ----------
function pushCollisions() {
  if (player.state !== 'ride') return;
  const R = 1.3 * (player.giant > 0 ? 1.8 : 1);
  for (const b of bots) {
    if (b.state !== 'run') continue;
    const dx = player.pos.x - b.pos.x, dz = player.pos.z - b.pos.z;
    if (Math.abs(player.pos.y - b.pos.y) < 2 && dx * dx + dz * dz < R * R) {
      if (player.bumpFrom(dx, dz, b.weight, b.speed)) b.bump(-dx, -dz, player.weightEff);
    }
  }
  for (const r of remotes.values()) {
    if (!r.visible || r.st) continue;
    const dx = player.pos.x - r.pos.x, dz = player.pos.z - r.pos.z;
    const RR = R * (r.cur && r.cur.g ? 1.8 : 1);
    if (Math.abs(player.pos.y - r.pos.y) < 2 && dx * dx + dz * dz < RR * RR) player.bumpFrom(dx, dz, r.weight, r.speed);
  }
}

// ---------- 퀴즈 결과 / 추격자 ----------
function onQuizResult(ok, ph) {
  player.hold = false;
  if (ok) {
    sfx.correct(); player.boost = Math.max(player.boost, 1.8);
    toast('🎉 Duì le! 맞았어요 — 부스터 슝!', 2);
    gainBao();
    glowFx.burst(player.pos.x, player.pos.y + 1.5, player.pos.z, 50, [0xff3a3a, 0xffd24a], 10, 1, 0.45, 4);
  } else {
    sfx.wrong();
    const t = player.st.quizFreeze; player.freezeFor(t);
    toast(`🥶 Bú duì~ 정답은 “${ph.ko}” — ${t}초 꽁꽁!`, 2.6);
  }
}
// ---------- 🥟 셩지엔빠오: 얻기 · 쉬면서 먹기 · 트름하고 다시 출발 ----------
const BAO_IMG = drawBao(220), BAO_ICON = drawBao(72), BAO_SLEEP = drawBao(160, 'sleep');
let baoPopT = 0;
function updateBaoButton() {
  const n = game.nick ? Save.baos(game.nick).have : 0;
  $('baoCount').textContent = n;
  $('hbBao').classList.toggle('empty', n <= 0);
  $('hbBao').style.display = game.mode === 'online' ? 'none' : '';
  $('hbBao').classList.toggle('used', !!game.restUsed);
  $('hbBao').title = game.restUsed ? '이번 경주에서는 이미 쉬었어요 — 다음 경주에서 또 먹어요!' : (restReward() ? '셩지엔빠오 먹으며 쉬기 (B) — 시간이 멈춰요 · 한 경주에 한 번' : '셩지엔빠오 먹으며 쉬기 (B) — 시간이 멈춰요 · 한 경주에 한 번 · 기록전은 보상 없음');
}
// ⏱ 기록전은 공정하게: 먹기·쉬기는 되지만 🔥니트로·🚀부스터 보상은 없음
function restReward() { return game.mode !== 'solo'; }
function gainBao() {
  const n = Save.addBao(game.nick, 1);
  sfx.baoGet(); updateBaoButton();
  const el = $('baoPop');
  el.querySelector('.bp-count').textContent = `지금 ${n}개 모았어요`;
  el.querySelector('.bp-tip').innerHTML = game.mode === 'online' ? '온라인이 끝나고 다른 경주에서 먹을 수 있어요' : game.restUsed ? '이번 경주는 이미 쉬었어요 — 다음 경주에서 냠냠!' : `<kbd>B</kbd> 또는 왼쪽 위 🥟 버튼으로 쉬면서 먹어요 (시간 멈춤!)`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); baoPopT = 3.2;
  $('hbBao').classList.remove('pop'); void $('hbBao').offsetWidth; $('hbBao').classList.add('pop');
}
function tickBaoPop(dt) { if (baoPopT > 0) { baoPopT -= dt; if (baoPopT <= 0) $('baoPop').classList.remove('show'); } }

// 1단계: 쉴 자리 고르기 (경주 시간 멈춤)
function openRest() {
  if (game.state !== 'racing' || game.paused) return;
  if (game.mode === 'online') { toast('🌐 온라인 대전에서는 쉴 수 없어요 — 친구들은 계속 달리니까요! 다음 경주에서 먹어요 🥟', 2.6); return; }
  if (game.restUsed) { toast('🥟 쉬기는 한 경주에 한 번만! 다음 경주에서 또 냠냠해요 😋', 2.4); return; }
  const have = Save.baos(game.nick).have;
  if (have <= 0) { toast('🥟 셩지엔빠오가 없어요! 🏮 차이나타운 맵에서 중국어 퀴즈를 맞히면 받아요', 2.6); return; }
  if (player.state !== 'ride' || !player.grounded || player.wire || player.freeze > 0 || player.hold || player.assist > 0) { toast('🥟 땅 위에 내려선 다음에 쉴 수 있어요', 1.6); return; }
  game.paused = true; holdWire();
  for (const k of ['up', 'down', 'left', 'right', 'drift', 'jumpHeld']) input[k] = false;
  game.rest = { phase: 'pick', pose: game.restPose || 'sit', eaten: 0, queue: 0, eatT: 0, t: 0, spot: null, held: null };
  $('restPick').innerHTML = REST_SPOTS.map((sp) => `<button class="rspot" data-spot="${sp.id}"><span class="ri">${sp.icon}</span><b>${sp.name}</b><small>${sp.desc}</small></button>`).join('');
  $('restPick').querySelectorAll('[data-spot]').forEach((b) => b.addEventListener('click', () => enterRestSpot(REST_SPOTS.find((x) => x.id === b.dataset.spot))));
  renderRestUi(); $('rest').classList.add('show'); $('rest').dataset.phase = 'pick';
  sfx.click();
}
// 2단계: 그 자리로 가서 앉거나 눕기
function enterRestSpot(spot) {
  const r = game.rest; if (!r) return;
  r.spot = spot; r.phase = 'eat'; r.t = 0; r.walkT = 0; game.restUsed = true; updateBaoButton();   // 뒤쪽에서 걸어 들어와 앉는다
  game.state = 'resting'; game.paused = false;
  $('rest').dataset.phase = 'eat'; show('hud', false); document.body.classList.remove('racing'); document.body.classList.add('resting');
  restProps.show(spot); restProps.setPlate(Save.baos(game.nick).have);
  orbit.yaw = 0; orbit.pitch = 0.18; orbit.zoom = 1; orbit.idle = 0;
  r.qty = 1; renderRestUi();
}
const WALK_IN = 1.5;
function restPoseName() { const r = game.rest; const lie = r.pose === 'lie'; if (r.walkT < WALK_IN) return 'walk'; if (r.phase === 'burp') return lie ? 'lieBurp' : 'burp'; if (r.held) return lie ? 'lieEat' : 'sitEat'; return lie ? 'lie' : 'sit'; }
function renderRestUi() {
  const r = game.rest; if (!r) return;
  const B = Save.baos(game.nick);
  $('restHave').textContent = B.have; $('restQty').textContent = r.qty || 1;
  $('restEaten').textContent = r.eaten; $('restTotal').textContent = B.eaten; $('restTitle').textContent = baoTitle(B.eaten);
  $('restPoseSit').classList.toggle('on', r.pose !== 'lie'); $('restPoseLie').classList.toggle('on', r.pose === 'lie');
  const busy = r.queue > 0 || !!r.held || r.phase !== 'eat' || r.walkT < WALK_IN;
  $('restEat').disabled = busy || B.have <= 0; $('restBurp').disabled = r.phase !== 'eat' || busy;
  $('restEat').textContent = B.have <= 0 ? '🥟 다 먹었어요!' : `🥟 ${Math.min(r.qty || 1, B.have)}개 먹기`;
  const buff = Math.min(player.st.nitroMax, r.eaten);
  if (!restReward()) $('restBuff').innerHTML = r.eaten ? '배불러요~ 😋 <b>⏱ 기록전</b>은 공정하게: 🔥니트로·🚀부스터 없이 맛만 봐요' : '<b>⏱ 기록전</b>에서는 🔥니트로·🚀부스터 없이 맛있게 먹기만 해요';
  else $('restBuff').innerHTML = r.eaten ? `든든해요! 출발하면 <b>🔥니트로 +${buff}</b> · <b>🚀 ${Math.min(3, r.eaten * 0.6).toFixed(1)}초 든든 부스터</b>` : '먹을수록 든든해져요: 1개마다 🔥니트로 +1 · 출발할 때 🚀든든 부스터!';
}
function restKey(e) {
  const r = game.rest;
  if (e.code === 'Escape' && r.phase === 'pick') { e.preventDefault(); closeRestPick(); return; }
  if (r.phase !== 'eat') { if (e.code === 'Space' || e.code === 'Tab') e.preventDefault(); return; }
  if (e.code === 'ArrowUp' || e.code === 'ArrowRight' || e.key === '+') { e.preventDefault(); stepQty(1); }
  else if (e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.key === '-') { e.preventDefault(); stepQty(-1); }
  else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) startEating(); }
  else if (codeIs(e, 'KeyB', ['b', 'ㅠ'])) { e.preventDefault(); if (!e.repeat) burpAndGo(); }
  else if (e.code === 'Tab') e.preventDefault();
}
function closeRestPick() {
  const r = game.rest; if (!r) return;
  if (game.state === 'resting') { r.phase = 'eat'; $('rest').dataset.phase = 'eat'; renderRestUi(); return; }  // 자리 옮기기를 그만둠
  $('rest').classList.remove('show'); game.rest = null; game.paused = false; last = performance.now();
}
function stepQty(d) { const r = game.rest; const have = Save.baos(game.nick).have; r.qty = clamp((r.qty || 1) + d, 1, Math.max(1, have)); sfx.click(); renderRestUi(); }
function startEating() { const r = game.rest; if (!r || r.phase !== 'eat' || r.queue > 0 || r.held || r.walkT < WALK_IN) return; r.queue = Math.min(r.qty || 1, Save.baos(game.nick).have); renderRestUi(); }
const _restAnchor = new THREE.Vector3(), _restHand = new THREE.Vector3(), _restMouth = new THREE.Vector3();
let restBubble = null, restBubbleT = 0;
function restSay(text, color = '#7a1010') {
  if (restBubble) { player.rider.remove(restBubble); restBubble.material.map.dispose(); }
  restBubble = makeTextSprite(text, { scale: 0.42, bg: 'rgba(255,250,235,0.95)', color });
  restBubble.position.set(0, game.rest && game.rest.pose === 'lie' ? 1.3 : 2.05, 0); player.rider.add(restBubble); restBubbleT = 1.4;
}
function updateRest(dt) {
  const r = game.rest; if (!r) return;
  r.t += dt; restProps.update(game.visualT);
  if (restBubble) { restBubbleT -= dt; restBubble.position.y += dt * 0.25; restBubble.material.opacity = Math.min(1, restBubbleT * 2); if (restBubbleT <= 0) { player.rider.remove(restBubble); restBubble.material.map.dispose(); restBubble = null; } }
  if (r.phase === 'resume') {
    // 5초 카운트다운 (화면 가운데 + 소리) → 다시 달리기
    player.updateVisual(dt, env);
    r.t2 -= dt;
    const n = Math.ceil(r.t2 - 0.5);
    if (n !== r.lastN) { r.lastN = n; if (n > 0) { centerMsg(String(n) + (restReward() ? '<small>🥟 든든하게 다시 출발!</small>' : '<small>🥟 배부르게 다시 출발!</small>'), 0.9); sfx.count(n); } }
    if (r.t2 <= 0.5) {
      centerMsg('GO!', 1); sfx.count(0);
      const boost = restReward() ? Math.min(3, r.eaten * 0.6) : 0;
      if (boost > 0) player.boost = Math.max(player.boost, boost);
      game.state = 'racing'; game.rest = null; game.acc = 0; last = performance.now();
    }
    return;
  }
  // 자리 잡은 캐릭터 (처음엔 뒤쪽에서 걸어 들어와 앉는다)
  const sp = r.spot, rd = player.rider;
  const bob = sp.id === 'ferry' ? Math.sin(game.visualT * 0.9) * 0.08 : 0;
  rd.position.set(sp.pos[0], sp.pos[1] + bob, sp.pos[2]); rd.rotation.y = sp.yaw; rd.scale.setScalar(1);
  if (r.walkT < WALK_IN) {
    const k0 = r.walkT / WALK_IN; r.walkT += dt;
    const k = Math.min(1, r.walkT / (WALK_IN - 0.35)), e = k * (2 - k);             // 다가올수록 천천히
    const back = 2.4 * (1 - e), side = 0.9 * (1 - e);
    const bx = Math.sin(sp.yaw), bz = Math.cos(sp.yaw), sx = Math.cos(sp.yaw), sz = -Math.sin(sp.yaw);
    rd.position.x += bx * back + sx * side; rd.position.z += bz * back + sz * side;
    // 걸어오는 방향을 보다가 마지막에 상 쪽으로 돌아앉기
    const walkYaw = Math.atan2(bx * 2.4 + sx * 0.9, bz * 2.4 + sz * 0.9);
    let dy = sp.yaw - walkYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    rd.rotation.y = walkYaw + dy * clamp((r.walkT - (WALK_IN - 0.55)) / 0.4, 0, 1);
    if (k0 < 1 && r.walkT >= WALK_IN) { sfx.sitDown(); renderRestUi(); }
  }
  player.ice.visible = false; player.bubble.visible = false; player.wireMesh.visible = false;
  // 냠냠: 손을 뻗어 접시에서 하나 집고 → 입으로 → 앙! 앙! 앙! → 오물오물
  const lie = r.pose === 'lie', EAT = lie ? { a: 0.16, b: 0.62, arc: 0.75, end: 1.85 } : { a: 0.28, b: 0.44, arc: 0.1, end: 1.6 };
  if (!r.held && r.queue > 0 && r.walkT >= WALK_IN && Save.baos(game.nick).have > 0) {
    const have = Save.baos(game.nick).have, src = restProps.buns[Math.min(12, have) - 1];
    r.held = buildBao3D(true); scene.add(r.held); r.eatT = 0; r.bites = 0; r.pulse = 0; r.popped = false;
    r.bunFrom = src ? src.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(sp.pos[0] - Math.sin(sp.yaw) * 0.9, sp.pos[1] + 0.42, sp.pos[2] - Math.cos(sp.yaw) * 0.9);
    r.srcBun = src || null;
  }
  let stage = null;
  if (r.held) {
    r.eatT += dt; r.pulse = Math.max(0, r.pulse - dt * 5);
    const t = r.eatT;
    stage = t < EAT.b ? 'reach' : t < EAT.b + 0.22 ? 'mouth' : t < EAT.b + 0.95 ? 'bite' : 'chew';
    // 앙! 세 번 (한 입마다 만두가 작아진다)
    const biteAt = [EAT.b + 0.32, EAT.b + 0.58, EAT.b + 0.84];
    while (r.bites < 3 && t >= biteAt[r.bites]) {
      sfx.bite(r.bites); r.pulse = 1; r.bites++;
      const wp = r.held.position;
      glowFx.burst(wp.x, wp.y + 0.1, wp.z, 8, [0xfff2c8, 0xe0a060, 0xffffff], 1.6, 0.35, 0.12, 1.5);   // 부스러기
      if (r.bites === 3) { scene.remove(r.held); r.heldGone = true; }
    }
  }
  // 트름하기 전까지는 계속 오물오물 (한 개라도 먹었으면)
  const idleChew = !r.held && r.eaten > 0 && r.phase !== 'burp' && r.walkT >= WALK_IN;
  rd.userData.eat = r.held ? { stage, pulse: r.pulse } : idleChew ? { stage: 'chew', pulse: 0, idle: true } : null;
  if (stage === 'chew' || idleChew) {
    const beat = Math.floor((game.visualT * CHEW_RATE - Math.PI / 2) / (Math.PI * 2));   // 입이 꾹 닫히는 순간마다
    if (beat !== r.chewBeat) { r.chewBeat = beat; if (!idleChew || chewGate(game.visualT) > 0.5) sfx.chew(); }
  }
  poseRider(rd, { time: game.visualT, lean: 0, pitch: 0, crouch: 0, wire: false, air: false, speed: 0, throttle: 0, boost: false, emote: restPoseName(), belly: player.belly });
  if (r.held) {
    const t = r.eatT;
    rd.updateMatrixWorld(true);
    const hand = rd.userData.armR.localToWorld(_restHand.set(0, -0.52, 0));
    const bun = r.held;
    if (t >= EAT.a && r.srcBun) { restProps.setPlate(Save.baos(game.nick).have - 1); r.srcBun = null; }   // 접시에서 들어 올림
    if (t >= EAT.a && !r.popped) { r.popped = true; if (lie) sfx.bunPop(); }
    if (t < EAT.a) bun.position.copy(r.bunFrom);
    else if (t < EAT.b) {
      const k = (t - EAT.a) / (EAT.b - EAT.a), e = k * k * (3 - 2 * k);
      bun.position.lerpVectors(r.bunFrom, hand, e); bun.position.y += Math.sin(Math.PI * k) * EAT.arc;   // 손으로 폴짝
    } else {
      // 입 바로 앞에 들고 앙! (한 입마다 입 쪽으로 쏙)
      const m = rd.userData.head.localToWorld(_restMouth.set(0, -0.2, -0.6 + r.pulse * 0.1));
      const k = clamp((t - EAT.b) / 0.22, 0, 1), e = k * k * (3 - 2 * k);
      bun.position.lerpVectors(hand, m, r.bites >= 3 ? 1 : e);
    }
    bun.rotation.set(0, sp.yaw + (lie && t > EAT.a && t < EAT.b ? (t - EAT.a) / (EAT.b - EAT.a) * Math.PI * 2 : 0), 0);
    const size = [0.6, 0.44, 0.27][Math.min(2, r.bites)] * (1 + r.pulse * 0.12);
    const sc = t < EAT.a ? 0.7 : t < EAT.b ? 0.7 - (0.7 - 0.6) * (t - EAT.a) / (EAT.b - EAT.a) : size;
    bun.scale.set(sc, sc * (1 - r.pulse * 0.2), sc);
    if (t > EAT.end) {
      if (!r.heldGone) scene.remove(bun);
      r.held = null; r.heldGone = false; r.queue--; rd.userData.eat = null;
      Save.eatBao(game.nick, 1); r.eaten++;
      if (restReward() && player.nitro < player.st.nitroMax) player.nitro++;
      player.belly = Math.min(1, player.belly + 0.16);
      restProps.setPlate(Save.baos(game.nick).have);
      restSay(['냠냠! 😋', '맛있다~ 🥟', '육즙 팡! 💦', '하나 더?! 🤤', '바삭 촉촉~ ✨'][r.eaten % 5]);
      updateBaoButton(); renderRestUi();
    }
  }
  if (r.phase === 'burp') {
    r.burpT -= dt;
    if (r.burpT <= 0) {
      // 원래 달리던 자리로 돌아와서 카운트다운
      restProps.hide(); $('rest').classList.remove('show'); document.body.classList.remove('resting'); document.body.classList.add('racing');
      show('hud', true); r.phase = 'resume'; r.t2 = 5.5; r.lastN = null;
      orbit.zoom = 1; updateCamera(0, true);
    }
  }
}
function burpAndGo() {
  const r = game.rest; if (!r || r.phase !== 'eat' || r.held || r.queue > 0 || r.walkT < WALK_IN) return;
  r.phase = 'burp'; r.burpT = 1.6 + Math.min(1, r.eaten * 0.1);
  sfx.burp(r.eaten);
  restSay(r.eaten >= 5 ? '끄어어어억~~ 😮‍💨' : r.eaten > 0 ? '꺼억~ 😮‍💨' : '후~ 잘 쉬었다 😌', '#5a2a10');
  $('rest').dataset.phase = 'burp'; renderRestUi();
}
function restCamera(dt, snap) {
  const r = game.rest, sp = r.spot; if (!sp) return;
  const lie = r.pose === 'lie';
  _restAnchor.set(sp.pos[0], sp.pos[1] + (lie ? 0.55 : 0.82), sp.pos[2]);
  if (lie) { _restAnchor.x += Math.sin(sp.yaw) * 0.7; _restAnchor.z += Math.cos(sp.yaw) * 0.7; }
  orbit.idle += dt;
  if (!orbit.drag && orbit.idle > 4) orbit.yaw += dt * 0.15;   // 가만히 두면 천천히 빙글
  const yaw = sp.yaw + (lie ? Math.PI / 2 : -0.38) + orbit.yaw;   // 처음엔 캐릭터 앞(비스듬히)·옆에서 크게 바라봄
  const dist = 3.6 * orbit.zoom, pt = clamp(orbit.pitch + (lie ? 0.45 : 0.22), -0.05, 1.3);
  camera.position.set(_restAnchor.x - Math.sin(yaw) * dist * Math.cos(pt), _restAnchor.y + dist * Math.sin(pt), _restAnchor.z - Math.cos(yaw) * dist * Math.cos(pt));
  camera.lookAt(_restAnchor);
  camera.fov += (55 - camera.fov) * Math.min(1, snap ? 1 : dt * 3); camera.updateProjectionMatrix();
}
function endRestUi() {
  if (game.rest && game.rest.held) scene.remove(game.rest.held);
  if (player) player.rider.userData.eat = null;
  if (restBubble && player) { player.rider.remove(restBubble); restBubble = null; }
  game.rest = null; if (restProps) restProps.hide();
  $('rest').classList.remove('show'); document.body.classList.remove('resting');
}
$('hbBao').addEventListener('click', () => { sfx.init(); openRest(); });
$('restCancel').addEventListener('click', () => closeRestPick());
$('restMinus').addEventListener('click', () => stepQty(-1));
$('restPlus').addEventListener('click', () => stepQty(1));
$('restEat').addEventListener('click', () => startEating());
$('restBurp').addEventListener('click', () => burpAndGo());
$('restPoseSit').addEventListener('click', () => { if (game.rest) { game.rest.pose = 'sit'; game.restPose = 'sit'; sfx.sitDown(); renderRestUi(); } });
$('restPoseLie').addEventListener('click', () => { if (game.rest) { game.rest.pose = 'lie'; game.restPose = 'lie'; sfx.sitDown(); renderRestUi(); } });
$('restMove').addEventListener('click', () => {
  const r = game.rest; if (!r || r.phase !== 'eat' || r.held || r.queue > 0 || r.walkT < WALK_IN) return;
  r.phase = 'pick'; $('rest').dataset.phase = 'pick';
});
$('baoImg').src = BAO_IMG; $('hbBaoImg').src = BAO_ICON; $('restBaoImg').src = BAO_SLEEP;

// 4. 유령에게 잡히면 3초 얼음 — Space(⬆) 연타로 빨리 깰 수 있다
function onCaught() {
  sfx.caught(); game.shake = 1.2;
  player.freezeFor(3);
  game.iceBreak = true;
  if (game.rules.endless) game.penalty += 150;
  centerMsg(`👻 잡혔다!<small>${COARSE ? '⬆ 버튼' : 'Space'}를 연타해서 얼음을 깨요!</small>`, 2);
  glowFx.burst(player.pos.x, player.pos.y + 1.5, player.pos.z, 60, [0x8a3aff, 0x3a1050, 0xff3050], 9, 1, 0.5, 3);
}

// ---------- 카메라 ----------
let camYaw = 0;
const camLook = new THREE.Vector3();
function updateCamera(dt, snap = false) {
  const st = game.state;
  if (st === 'resting' && game.rest && game.rest.phase !== 'resume') { restCamera(dt, snap); return; }
  if (st === 'menu' || st === 'login' || st === 'loading') {
    const a = game.attractT * 0.045 + 0.6;
    camera.position.set(Math.cos(a) * 140, 58 + Math.sin(game.attractT * 0.1) * 10, -170 + Math.sin(a) * 140);
    camLook.set(0, 10, -190); camera.lookAt(camLook);
    camera.fov += (60 - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix();
    return;
  }
  if (snap) { orbit.yaw = 0; orbit.pitch = 0.24; }
  orbit.idle += dt;
  const sp = player.speed;
  if (!orbit.drag && orbit.idle > 1.4 && (sp > 6 || player.wire)) {
    orbit.yaw *= Math.exp(-dt * 1.6);
    orbit.pitch += (0.24 - orbit.pitch) * (1 - Math.exp(-dt * 1.2));
  }
  camYaw = snap ? player.yaw : camYaw + angDiff(player.yaw, camYaw) * Math.min(1, dt * (player.wire ? 3 : 5));
  const yaw = camYaw + orbit.yaw;
  const back = _a.set(Math.sin(yaw), 0, Math.cos(yaw));
  const dist = ((player.wire ? 12 : 8.6) + Math.min(sp, 45) * 0.06) * orbit.zoom * Math.sqrt(player.scaleNow);
  const pt = orbit.pitch + (player.wire ? 0.12 : 0);
  const desired = _b.copy(player.pos).addScaledVector(back, dist * Math.cos(pt));
  desired.y += 1.6 + dist * Math.sin(pt) + (player.grounded ? 0 : 0.6);
  if (player.state === 'drowned') { desired.copy(player.pos).addScaledVector(back, 12); desired.y = player.pos.y + 7; }
  const g = colliders.groundAt(desired.x, desired.z, desired.y + 0.5);
  desired.y = Math.max(desired.y, (g.y > -Infinity ? g.y : 0) + 1.2, WATER_Y + 1.4);
  const mt = monster.topAt(desired.x, desired.z); if (mt) desired.y = Math.max(desired.y, mt.y + 2.0);
  camera.position.lerp(desired, snap ? 1 : 1 - Math.exp(-dt * (player.state === 'drowned' ? 2 : 9)));
  const ahead = 8 * Math.max(0, Math.cos(orbit.yaw));
  const lookT = _c.set(player.pos.x - Math.sin(player.yaw) * ahead, player.pos.y + 2.1, player.pos.z - Math.cos(player.yaw) * ahead);
  if (snap) camLook.copy(lookT); else camLook.lerp(lookT, 1 - Math.exp(-dt * 12));
  if (game.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * game.shake; camera.position.y += (Math.random() - 0.5) * game.shake;
    game.shake = Math.max(0, game.shake - dt * 2.5);
  }
  camera.lookAt(camLook);
  const fov = 68 + Math.min(16, Math.max(0, sp - 15) * 0.5) + (player.boost > 0 ? 4 : 0);
  camera.fov += (fov - camera.fov) * Math.min(1, snap ? 1 : dt * 4); camera.updateProjectionMatrix();
}

// ---------- 시뮬레이션 ----------
const env = {
  colliders,
  get monster() { return monster; },
  waveAt: (x, z) => waveHeight(x, z, game.visualT),
  onBotSplash: (b) => { splashFx.splash(b.pos.x, 0.3, b.pos.z, 20, 0.8); },
  onBotFinish: (b) => { if (!game.winner) { game.winner = b.name; if (game.state === 'racing') toast(`🏁 ${b.name} 선수가 먼저 도착했어요!`, 3); } },
};
const _prev = new THREE.Vector3();
function simStep(h) {
  game.raceTime += h; game.monsterT += h;
  if (game.monsterT > 290) { game.monsterT = 0; monster.setSchedule(game.rules.monster); }
  monster.update(game.monsterT, h);
  // 얼음 깨기: 얼어 있는 동안 Space를 누를 때마다 0.35초씩 줄어든다
  if (game.iceBreak && player.freeze > 0 && input.jumpPressed) {
    player.freeze = Math.max(0, player.freeze - 0.35);
    sfx.click();
    glowFx.burst(player.pos.x, player.pos.y + 1.4, player.pos.z, 12, [0xbfefff, 0xffffff], 6, 0.5, 0.3, 6);
    if (player.freeze <= 0) { game.iceBreak = false; toast('❄ 얼음 탈출! 달려요!', 1.4); }
  }
  if (player.freeze <= 0) game.iceBreak = false;
  _prev.copy(player.pos);
  const wasState = player.state;
  player.step(h, input, env);
  input.jumpPressed = false; input.nitroPressed = false;
  // 점프 높이: 톡 누르면 낮게(약 2m), 꾹 누르고 있으면 훨씬 높이(약 7~8m) — 차이가 확실하게
  if (player.grounded || player.state !== 'ride' || player.wire || player.assist > 0) { game.jumpHoldT = 0; game.jumpActive = false; }
  else if (game.jumpActive && player.vel.y > 0) {
    if (input.jumpHeld && game.jumpHoldT < 0.6) {
      player.vel.y += 32 * 0.75 * h;   // 누르고 있는 동안 중력을 거의 이겨 내며 계속 솟아오름
      game.jumpHoldT += h;
      if (!game.jumpHighFx && game.jumpHoldT > 0.2) {
        game.jumpHighFx = true; sfx.jumpHigh();
        glowFx.burst(player.pos.x, player.pos.y + 0.3, player.pos.z, 26, [0x5ff6ff, 0xffffff, 0xffd24a], 7, 0.6, 0.35, 2);
      }
    } else {
      if (game.jumpHoldT < 0.15) player.vel.y *= 0.62;   // 금방 떼면 낮은 점프
      game.jumpActive = false;
    }
  }
  if (wasState === 'ride' && player.state === 'ride') {
    const d = Math.hypot(player.pos.x - _prev.x, player.pos.z - _prev.z); if (d < 2) game.dist += d;
    checkGate(_prev, player.pos); checkShards(h); checkItemsAndBananas();
  }
  if (player.state === 'ride' && player.grounded && player.ground.col && player.ground.col.tag === 'finish') {
    const left = shardsLeft();
    if (game.nextCp < game.cps.length) { if (game.hintTimer <= 0) hint(`먼저 ${game.cps[game.nextCp].name}을(를) 지나야 해요! 빛기둥을 따라가요`, 2.2); }
    else if (game.rules.endless) { lapComplete(); return; }
    else if (left > 0 && !game.rules.shardsOptional) { if (game.hintTimer <= 0) { hint(`✨ 등불 조각 ${left}개를 더 모아야 불을 켤 수 있어요! 빛기둥을 따라가요`, 2.4); centerMsg(`✨ 조각이 ${left}개 모자라요!<small>노란 빛기둥과 지도의 ✨를 따라가 모두 모아 와요</small>`, 2); } }
    else { finishRace(); return; }
  }
  for (const b of bots) b.update(h, game.raceTime, env);
  pushCollisions();
  handlePlayerEvents();
  if (game.state !== 'racing') return;
  if (game.mode === 'stage' && game.rules.rival && bots.filter((b) => b.finishTime !== null).length >= game.rules.rival.needPlace) { stageFail('라이벌이 먼저 도착했어요'); return; }
  if (game.raceTime >= game.rules.timeLimit) timeUp();
}

function handlePlayerEvents() {
  for (const e of player.events) {
    switch (e.type) {
      case 'jump':
        sfx.jump(); game.jumpHoldT = 0; game.jumpActive = true; game.jumpHighFx = false;
        if (!game.jumpTold) { game.jumpTold = true; hint(COARSE ? '💡 ⬆ 버튼을 톡 = 낮게, 꾹 = 아주 높이!' : '💡 Space 톡 = 낮게 · 꾹 누르고 있으면 아주 높이!', 2.8); }
        break;
      case 'superJump': break; // 소리는 아이템을 쓸 때 이미 남
      case 'jump2': sfx.jump(); game.jumpHoldT = 0; game.jumpActive = true; game.jumpHighFx = false; glowFx.burst(player.pos.x, player.pos.y + 0.3, player.pos.z, 16, [0x9be7ff, 0xffffff], 5, 0.5, 0.3, 2); break;
      case 'land':
        sfx.land(e.impact);
        if (e.impact > 14) { game.shake = Math.min(1.2, e.impact * 0.03); splashFx.burst(player.pos.x, player.pos.y + 0.2, player.pos.z, 14, [0xd8cbb0, 0xffffff], 5, 0.6, 0.35, 6); }
        break;
      case 'bounce': sfx.bounce(); world.bounceTent(e.col); glowFx.burst(player.pos.x, player.pos.y, player.pos.z, 16, [0xffd24a, 0xffffff], 6, 0.6, 0.3, 4); break;
      case 'wire': sfx.wire(); break;
      case 'release': sfx.release(); break;
      case 'boost': sfx.boost(); game.shake = 0.3; break;
      case 'nitro': sfx.nitro(); game.shake = 0.5; toast('🔥 니트로! 2초 슈퍼 가속', 1.2); break;
      case 'rocket': game.shake = 0.5; break;
      case 'nitroGet': sfx.gauge(); toast(`🔥 니트로 충전! (${COARSE ? '🔥 버튼' : 'Tab'}으로 2초 가속)`, 1.4); break;
      case 'miniBoost': case 'landBoost': sfx.miniBoost(); break;
      case 'dash': game.shake = 0.4; break;
      case 'gull': game.gullCryT = 1.6; break;
      case 'giant': game.shake = 0.6; break;
      case 'magnet': case 'shield': case 'jjajang': break;
      case 'bump': if (e.power > 0) { sfx.bump(); game.shake = Math.max(game.shake, Math.min(0.8, e.power * 0.05)); } break;
      case 'slip': sfx.slip(); toast('🍌 미끄덩~!', 1.2); break;
      case 'freeze': sfx.freeze(); break;
      case 'seaSkip': sfx.seaSkip(); splashFx.splash(player.pos.x, 0.3, player.pos.z, 30, 1); toast('🐧 퐁! 물수제비로 탈출!', 1.8); break;
      case 'shieldSave': sfx.shield(); splashFx.splash(player.pos.x, 0.3, player.pos.z, 30, 1); toast('🛡️ 보호막이 구해 줬어요!', 1.8); break;
      case 'catapult': sfx.swoosh(); sfx.roar(); centerMsg('🦎 꼬리 캐터펄트!<small>크레인 지름길로!</small>', 1.4); game.shake = 1; break;
      case 'flung': sfx.roar(); toast('으악! 두둥이 튕겨냈다!', 1.8); game.shake = 1.2; break;
      case 'splash': {
        sfx.splash(); splashFx.splash(player.pos.x, 0.3, player.pos.z, 50, 1.2); game.shake = 0.6;
        chinatown.closeQuiz(true); player.hold = false;
        $('express').classList.add('fail'); $('express').textContent = `💧 보송보송 실패 (빠짐 ${player.falls}회) · 기록에는 상관없어요`;
        updateStageInfo();
        if (game.mode === 'stage' && player.falls > game.rules.maxFalls) {
          stageFail(game.rules.maxFalls === 0 ? '바다에 빠지면 안 되는 단계예요' : `바다에 ${player.falls}번 빠졌어요 (허용 ${game.rules.maxFalls}번)`);
          break;
        }
        centerMsg('풍덩! 🌊<small>3초 뒤 ' + (game.lastCp < 0 ? '출발대' : game.cps[game.lastCp].name) + '에서 복귀 — 다음엔 배 위로 피해요!</small>', 3);
        break;
      }
      case 'respawn': doRespawn(); break;
      default: break;
    }
  }
  player.events.length = 0;
}

function handleMonsterEvents() {
  const near = player.pos.z > -360 && game.nextCp <= 2;
  for (const e of monster.events) {
    if (e.type === 'splash') { splashFx.splash(e.x, 0.2, e.z, Math.round(10 * e.size), e.size * 0.7); continue; }
    if (e.type !== 'phase' || game.state !== 'racing') continue;
    switch (e.phase) {
      case 'tailWarn': if (near) { warn('⚠ 꼬리 비늘이 일어선다! 등 쪽으로 피하거나 꼬리 끝에서 점프!', 2.6); sfx.warn(); } break;
      case 'tailSwing': sfx.swoosh(); if (near) game.shake = Math.max(game.shake, 0.5); break;
      case 'inhale': if (near) warn('⚠ 두둥이 숨을 크게 들이쉰다 — 곧 잠수! 등에서 벗어나세요', 3.6); sfx.breath(); break;
      case 'sink': case 'rise': sfx.splash(); bigSplash(); break;
      case 'tremble': if (near) { warn('⚠ 앞발이 떨린다! 부두 고리에 와이어를 걸어 탈출!', 2.4); sfx.warn(); } break;
      case 'shake': sfx.roar(); if (near) game.shake = Math.max(game.shake, 0.9); break;
      default: break;
    }
  }
  monster.events.length = 0;
}
function bigSplash() { for (let i = 4; i < monster.N; i += 6) splashFx.splash(monster.P[i * 3] + (Math.random() - 0.5) * 16, 0.4, monster.P[i * 3 + 2], 18, 1.6); }

// ---------- 미니맵 (북쪽이 위, 나를 따라 움직임, 동서남북 표시) ----------
const mm = $('minimap').getContext('2d');
const MM_TAGS = new Set(['pier', 'ramp', 'quay', 'plaza', 'eastpier', 'npier', 'breakwater', 'brkpad', 'islet', 'land', 'boat', 'boatcabin', 'startpad', 'cranedeck', 'finish', 'tent', 'barricade', 'walk', 'quay2']);
let mmShapes = null;
const mmView = { x: 0, z: 0, init: false };
// 오른쪽 위 지도: 마우스로 끌면 다른 곳을 둘러볼 수 있다 (손을 떼고 3초 뒤 내 위치로 돌아옴)
const mmPan = { x: 0, z: 0, drag: null, idle: 99 };
(function setupMinimapDrag() {
  const cv = $('minimap'); const S = 0.6;
  const scale = () => cv.width / (cv.getBoundingClientRect().width || cv.width);
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    mmPan.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; mmPan.idle = 0;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
    cv.classList.add('dragging');
  });
  cv.addEventListener('pointermove', (e) => {
    if (!mmPan.drag || e.pointerId !== mmPan.drag.id) return;
    const k = scale() / S;
    mmPan.x -= (e.clientX - mmPan.drag.x) * k; mmPan.z -= (e.clientY - mmPan.drag.y) * k;
    mmPan.x = clamp(mmPan.x, -400, 400); mmPan.z = clamp(mmPan.z, -800, 800);
    mmPan.drag.x = e.clientX; mmPan.drag.y = e.clientY; mmPan.idle = 0;
  });
  const end = (e) => { if (mmPan.drag && e.pointerId === mmPan.drag.id) { mmPan.drag = null; mmPan.idle = 0; cv.classList.remove('dragging'); } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', () => { mmPan.x = 0; mmPan.z = 0; });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
})();
function mmLabel(g, text, x, y, color, on) {
  g.fillStyle = on ? 'rgba(120,10,20,0.92)' : 'rgba(15,12,35,0.8)';
  g.fillRect(x - 18, y - 9, 36, 18);
  if (on) { g.strokeStyle = '#ff3b3b'; g.lineWidth = 2; g.strokeRect(x - 18, y - 9, 36, 18); }
  g.fillStyle = color;
  g.fillText(text, x, y + 1);
}
// 1. 지금 움직이는 방향 (북·동·남·서 중 하나) — 거의 멈춰 있으면 바라보는 방향
function moveDir() {
  let dx = player.vel.x, dz = player.vel.z;
  if (Math.hypot(dx, dz) < 1.5) { dx = -Math.sin(player.yaw); dz = -Math.cos(player.yaw); }
  if (Math.abs(dz) >= Math.abs(dx)) return dz < 0 ? 'N' : 'S';
  return dx > 0 ? 'E' : 'W';
}
function drawMinimap() {
  const g = mm, W = 200, H = 260, s = 0.6;
  if (!mmShapes) mmShapes = colliders.list.filter((c) => MM_TAGS.has(c.tag));
  const f = player.forward(_c);
  const tx = player.pos.x + f.x * 40, tz = player.pos.z + f.z * 40;
  if (!mmView.init) { mmView.x = tx; mmView.z = tz; mmView.init = true; }
  mmView.x += (tx - mmView.x) * 0.08; mmView.z += (tz - mmView.z) * 0.08;
  const mx = (W / 2 - 24) / s, mz = (H / 2 - 24) / s;
  mmView.x = clamp(mmView.x, player.pos.x - mx, player.pos.x + mx);
  mmView.z = clamp(mmView.z, player.pos.z - mz, player.pos.z + mz);
  if (!mmPan.drag) { mmPan.idle += 1 / 60; if (mmPan.idle > 3) { mmPan.x *= 0.9; mmPan.z *= 0.9; if (Math.abs(mmPan.x) + Math.abs(mmPan.z) < 0.5) { mmPan.x = 0; mmPan.z = 0; } } }
  const vx = mmView.x + mmPan.x, vz = mmView.z + mmPan.z;
  const X = (x) => W / 2 + (x - vx) * s, Y = (z) => H / 2 + (z - vz) * s;
  g.clearRect(0, 0, W, H);
  for (const c of mmShapes) {
    let col = 'rgba(210,190,160,0.55)';
    if (c.tag === 'boat' || c.tag === 'boatcabin') col = 'rgba(240,244,255,0.8)';
    else if (c.tag === 'finish') col = 'rgba(255,170,70,0.95)';
    else if (c.tag === 'tent') col = 'rgba(255,140,90,0.6)';
    else if (c.tag === 'barricade') col = 'rgba(255,80,60,0.95)';
    g.fillStyle = col;
    if (c.kind === 'cyl') { g.beginPath(); g.arc(X(c.cx), Y(c.cz), Math.max(1.5, c.r * s), 0, Math.PI * 2); g.fill(); }
    else { g.save(); g.translate(X(c.cx), Y(c.cz)); g.rotate(Math.atan2(c.uz, c.ux)); g.fillRect(-c.hl * s, -c.hw * s, c.hl * 2 * s, c.hw * 2 * s); g.restore(); }
  }
  g.strokeStyle = monster.submerged ? 'rgba(39,211,195,0.25)' : 'rgba(39,211,195,0.9)'; g.lineCap = 'round';
  for (let i = 0; i < monster.N - 2; i += 2) {
    g.lineWidth = Math.max(2, monster.rw[i] * s * 1.6);
    g.beginPath(); g.moveTo(X(monster.P[i * 3]), Y(monster.P[i * 3 + 2])); g.lineTo(X(monster.P[(i + 2) * 3]), Y(monster.P[(i + 2) * 3 + 2])); g.stroke();
  }
  for (const r of world.rings) { g.fillStyle = r.broken ? '#a33' : '#ffd24a'; g.beginPath(); g.arc(X(r.pos.x), Y(r.pos.z), 2.5, 0, Math.PI * 2); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '12px sans-serif';
  for (const sh of ext.shards) if (!sh.got) g.fillText('✨', X(sh.pos.x), Y(sh.pos.z));
  for (const b of items.boxes) if (b.active && b.base) { g.fillStyle = '#ff8ae8'; g.fillRect(X(b.base.x) - 2, Y(b.base.z) - 2, 4, 4); }
  // 출발 지점 ('출')
  g.font = '11px "Noto Sans KR", sans-serif';
  { const sx = X(START.x), sy = Y(START.z); if (sx > -10 && sx < W + 10 && sy > -10 && sy < H + 10) { g.fillStyle = '#5ff6ff'; g.beginPath(); g.arc(sx, sy, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = '#062a35'; g.fillText('출', sx, sy + 0.5); } }
  // 코스 관문 번호 (지나간 곳은 흐리게)
  game.cps.forEach((cp, i) => {
    if (i === game.nextCp && !shardTarget()) return;
    const q = cpCenter(i, _rk);
    const gx = X(q.x), gy = Y(q.z);
    if (gx < 0 || gx > W || gy < 0 || gy > H) return;
    g.fillStyle = i < game.nextCp ? 'rgba(150,150,150,0.65)' : '#16a35a';
    g.beginPath(); g.arc(gx, gy, 7, 0, Math.PI * 2); g.fill();
    if (i >= game.nextCp) { g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = '#ffffff'; g.fillText(String(i + 1), gx, gy + 0.5);
  });
  const c = shardTarget() ? _tmp.copy(shardTarget().pos) : cpCenter(game.nextCp, _tmp);
  let cx = X(c.x), cy = Y(c.z);
  const out = cx < 24 || cx > W - 24 || cy < 24 || cy > H - 24;
  if (out) {
    const ang = Math.atan2(cy - H / 2, cx - W / 2);
    cx = clamp(cx, 26, W - 26); cy = clamp(cy, 26, H - 26);
    g.save(); g.translate(cx, cy); g.rotate(ang); g.fillStyle = '#ffb347';
    g.beginPath(); g.moveTo(9, 0); g.lineTo(-5, -6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.restore();
  } else {
    g.strokeStyle = '#ffb347'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(cx, cy, 8 + Math.sin(game.visualT * 6) * 1.5, 0, Math.PI * 2); g.stroke();
    const label = shardTarget() ? '✨' : game.nextCp < game.cps.length ? String(game.nextCp + 1) : '🗼';
    g.fillStyle = '#ffb347'; g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1208'; g.fillText(label, cx, cy + 0.5);
  }
  for (const b of bots) { g.fillStyle = b.state === 'finished' ? '#9ffff3' : '#ff8ad8'; g.beginPath(); g.arc(X(b.pos.x), Y(b.pos.z), 3, 0, Math.PI * 2); g.fill(); }
  for (const r of remotes.values()) { if (!r.visible) continue; g.fillStyle = '#7ab8ff'; g.beginPath(); g.arc(X(r.pos.x), Y(r.pos.z), 3.5, 0, Math.PI * 2); g.fill(); }
  g.save(); g.translate(X(player.pos.x), Y(player.pos.z)); g.rotate(-player.yaw);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#ff6a3a'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.font = '12px "Noto Sans KR", "Malgun Gothic", sans-serif';
  if (Math.abs(mmPan.x) + Math.abs(mmPan.z) > 2) { g.fillStyle = 'rgba(15,12,35,0.85)'; g.fillRect(8, H - 44, W - 16, 18); g.fillStyle = '#ffe38a'; g.fillText('둘러보는 중 · 두 번 클릭하면 복귀', W / 2, H - 34); }
  const md = moveDir();
  const RED = '#ff4a4a', WHITE = '#ffffff';
  mmLabel(g, '북 ▲', W / 2, 12, md === 'N' ? RED : WHITE, md === 'N');
  mmLabel(g, '남 ▼', W / 2, H - 12, md === 'S' ? RED : WHITE, md === 'S');
  mmLabel(g, '◀ 서', 20, H / 2, md === 'W' ? RED : WHITE, md === 'W');
  mmLabel(g, '동 ▶', W - 20, H / 2, md === 'E' ? RED : WHITE, md === 'E');
}

function rankList() {
  const list = [];
  const meFin = game.state === 'finished' && game.finishTime !== null && game.result && game.result.ok !== false && game.mode !== 'endless';
  // 순위 = 지난 관문 수 × 1000 − 다음 관문까지 남은 거리 (어느 방향으로 도는 코스든 똑같이 비교)
  const prog = (next, x, z) => { const c = cpCenter(Math.min(next, game.cps.length), _rk); return next * 1000 - Math.hypot(c.x - x, c.z - z); };
  list.push({ name: game.nick, me: true, char: game.charId, fin: meFin, score: meFin ? 1e9 - game.finishTime : prog(game.nextCp, player.pos.x, player.pos.z) });
  for (const b of bots) list.push({ name: b.name, char: b.char, bot: b, fin: b.state === 'finished', score: b.state === 'finished' ? 1e9 - b.finishTime : prog(b.cp + 1, b.pos.x, b.pos.z) });
  if (game.mode === 'online' && Net.room) {
    for (const r of remotes.values()) {
      if (!r.cur) continue;
      const res = (Net.room.results || {})[r.pid]; const fin = !!(res && res.time > 0);
      list.push({ name: r.nick, char: r.char, remote: r, fin, score: fin ? 1e9 - res.time : prog(r.cur.cp || 0, r.cur.x, r.cur.z) });
    }
  }
  list.sort((a, b) => b.score - a.score);
  return list;
}

const _rk = new THREE.Vector3();
let rankTimer = 0;
function updateHud(dt) {
  const st = game.state;
  if (st !== 'racing' && st !== 'countdown' && st !== 'finished') return;
  const R = game.rules;
  if (R.endless) {
    $('timer').textContent = fmt(game.raceTime); $('timer').classList.remove('low');
    $('elapsed').textContent = `🔁 ${game.laps}바퀴 · ${endlessScore().toLocaleString()}점`;
    $('lapBox').innerHTML = `🌊 끝없는 파도<br>🔁 ${game.laps}바퀴 · ✨ ${game.endlessShards}개<br><b>${endlessScore().toLocaleString()}점</b><br><small>그만하려면 Esc 또는 🏠</small>`;
  } else {
    const remain = R.timeLimit - game.raceTime;
    $('timer').textContent = fmt(remain);
    $('timer').classList.toggle('low', remain < 30);
    $('elapsed').textContent = '기록 ' + fmt(st === 'finished' && game.finishTime ? game.finishTime : game.raceTime);
  }
  $('speed').textContent = Math.round(player.speed * 3.6);
  $('boostBar').firstElementChild.style.width = clamp(player.boost / 2, 0, 1) * 100 + '%';
  // 5. 화면 위 가운데 아이템 바 (아이템 5칸 + 니트로 + 드리프트)
  hudExtra.renderInv({ items: player.items, sel: game.itemSel, nitro: player.nitro, nitroMax: player.st.nitroMax, gauge: player.gauge, drifting: player.drifting, touch: document.body.classList.contains('touch') });
  // 고리 표시: 걸 수 있으면 노란 표시 + 거리, 너무 멀면 회색
  const lock = $('lock'); const lockText = lock.querySelector('span');
  const lr = currentTarget || farRing;
  if (lr && st === 'racing') {
    _proj.copy(lr.pos).project(camera);
    lock.style.left = ((_proj.x + 1) / 2 * window.innerWidth) + 'px';
    lock.style.top = ((1 - _proj.y) / 2 * window.innerHeight) + 'px';
    lock.classList.add('show');
    lock.classList.toggle('far', !currentTarget);
    if (lockText) lockText.textContent = currentTarget ? (COARSE ? '🪢 ' : 'E · ') + Math.round(targetDist) + 'm' : '🚫 ' + Math.round(farDist) + 'm 너무 멀어요';
  } else lock.classList.remove('show');
  $('crosshair').classList.toggle('on', !!currentTarget);
  $('crosshair').style.display = player.wire ? 'none' : '';
  if (st === 'racing' && player.state === 'ride' && game.hintTimer <= 0) {
    const gq = player.ground.monster;
    const nc = game.cps[game.nextCp];
    let h = '';
    if (game.iceBreak && player.freeze > 0) h = `❄ ${COARSE ? '⬆ 버튼' : 'Space'} 연타로 얼음 깨기! (남은 ${player.freeze.toFixed(1)}초)`;
    else if (player.hold || player.assist > 0) h = '';
    else if (player.wire && player.wire.auto) h = '자동으로 날아가는 중! 청록 원에 착지해요';
    else if (player.wire) h = 'A/D 방향 · W 흔들기 · 손을 떼면 바라보는 쪽으로 발사!';
    else if (nc && nc.routeGate && player.pos.z < nc.center[2] - 30) h = `🔙 ${nc.name}을(를) 놓쳤어요! 빛기둥을 따라 돌아가요`;
    else if (gq && gq.onTail && monster.state.phase === 'tailSwing' && gq.tailF > 0.45) h = '지금 Space! 꼬리 캐터펄트 →';
    else if (currentTarget) h = COARSE ? `🪢 와이어 버튼 톡! (${Math.round(targetDist)}m) → 자동 비행` : `E 톡! (${Math.round(targetDist)}m) → 청록 원으로 자동 비행`;
    $('hint').textContent = h;
    $('hint').classList.toggle('show', !!h);
  }
  rankTimer -= dt;
  if ((game.mode === 'vs' || game.mode === 'online' || R.rival) && rankTimer <= 0) {
    rankTimer = 0.25;
    $('rankBox').innerHTML = '<div class="hc-title">🏁 순위</div>' + rankList().map((x, i) => `<div class="${x.me ? 'me' : ''} ${x.fin ? 'fin' : ''}"><span>${i + 1}. ${esc(x.name)}</span><span>${x.fin ? '🏁' : ''}</span></div>`).join('');
  }
  const ca = chaser.active && st === 'racing';
  $('chaserBox').classList.toggle('show', ca);
  if (ca) {
    $('chaserBox').textContent = `👻 먹구름 유령까지 ${Math.round(chaser.gap)}m`;
    $('chaserBox').classList.toggle('near', chaser.gap < 20);
    $('dangerVignette').style.opacity = clamp((28 - chaser.gap) / 22, 0, 1);
  } else $('dangerVignette').style.opacity = 0;
  $('frost').classList.toggle('show', player.freeze > 0);
  drawMinimap();
  const fast = player.speed > 30 || player.boost > 0;
  $('speedlines').style.opacity = fast ? Math.min(0.9, (player.speed - 18) / 20 + (player.boost > 0 ? 0.3 : 0)) : 0;
}

function tickTimers(dt) {
  if (game.msgTimer > 0) { game.msgTimer -= dt; if (game.msgTimer <= 0) $('center').classList.remove('show'); }
  if (game.toastTimer > 0) { game.toastTimer -= dt; if (game.toastTimer <= 0) $('toast').classList.remove('show'); }
  if (game.warnTimer > 0) { game.warnTimer -= dt; if (game.warnTimer <= 0) $('warn').classList.remove('show'); }
  if (game.hintTimer > 0) { game.hintTimer -= dt; if (game.hintTimer <= 0) $('hint').classList.remove('show'); }
  tickItemPop(dt); tickBaoPop(dt);
  if (game.previewT > 0 && game.state !== 'countdown') { game.previewT -= dt; if (game.previewT <= 0) $('coursePreview').classList.remove('show'); }
}

// ---------- 루프 ----------
let last = performance.now();
let crashed = false;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = (now - last) / 1000; last = now;
  if (!(dt > 0)) dt = 0.016;
  dt = Math.min(dt, 0.05);
  if (crashed) return;
  try { frame(dt); } catch (e) { crashed = true; showError(e); }
}

function racingFrame(dt) {
  currentTarget = findTarget();
  world.setRingTarget(currentTarget);
  if (input.wire && !player.wire && currentTarget) tryAttach(false);
  let landing = null;
  if (player.state === 'ride') {
    if (player.wire) landing = player.wire.ring.exit && player.towardExit(player.wire) ? player.wire.ring.exit : null;
    else if (player.assist <= 0 && currentTarget) landing = currentTarget.exit;
  }
  world.setLanding(landing);
  if (chinatown.tryTrigger(dt, player)) { player.hold = true; if (player.drifting) player.endDrift(false); }
  const ev = chaser.update(dt, player, true);
  if (ev === 'appear') { warn('👻 먹구름 유령이 나타났다! 니트로로 도망쳐요!', 2.6); sfx.warn(); }
  else if (ev === 'soon') warn('👻 먹구름 유령이 곧 다시 나타나요!', 2);
  else if (ev === 'vanish') toast('👻 먹구름 유령이 지쳐서 사라졌어요. 휴~', 2);
  else if (ev === 'caught') onCaught();
  if (chaser.active && chaser.gap < 30) {
    game.heartT -= dt;
    if (game.heartT <= 0) { sfx.heartbeat(clamp(1 - chaser.gap / 40, 0.3, 1)); game.heartT = 0.35 + (chaser.gap / 30) * 0.8; }
  }
  if (game.rules.endless) {
    game.shardCd -= dt;
    if (game.shardCd <= 0 && shardsLeft() < 6) { spawnEndlessShard(); game.shardCd = 4; }
  }
  if (player.items.length) {
    game.itemIdle += dt;
    if (game.itemIdle > 15) {
      game.itemIdle = 0;
      const d = ITEM_DEFS[player.items[Math.min(game.itemSel, player.items.length - 1)]];
      hint(`🎁 ${d.icon} ${d.name}이(가) 있어요! ${d.tip} — ${ITEM_KEY}로 사용`, 3);
    }
  } else game.itemIdle = 0;
  if (player.belly > 0) player.belly = Math.max(0, player.belly - dt / 30);   // 볼록한 배가 30초에 걸쳐 원래대로
  // 갈매기 택시를 타는 동안 계속 끼룩끼룩
  if (player.gullT > 0 && player.assist > 0) { game.gullCryT -= dt; if (game.gullCryT <= 0) { game.gullCryT = 0.9 + Math.random() * 0.4; sfx.gullCry(0, 0.95 + Math.random() * 0.2); } }
  if (game.mode === 'online') { game.netT += dt; if (game.netT >= 1 / 12) { game.netT = 0; sendLive(); } }
  if (player.state === 'ride' && (input.up || (input.ay || 0) > 0.2 || player.boost > 0) && Math.random() < 0.9) {
    const back = _a.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    glowFx.emit(player.pos.x + back.x * 1.3, player.pos.y + 0.35, player.pos.z + back.z * 1.3, back.x * 4 + (Math.random() - 0.5), 0.5, back.z * 4 + (Math.random() - 0.5), 0.35, player.boost > 0 ? 0.5 : 0.3, player.boost > 0 ? 0xffb040 : 0x5ff6ff, 0, 2);
  }
  if (player.drifting && player.grounded) {
    const col = player.gauge > 0.66 ? 0xff5a3a : (player.gauge > 0.33 ? 0xffb040 : 0x5ff6ff);
    const bx = Math.sin(player.yaw), bz = Math.cos(player.yaw), sx = Math.cos(player.yaw), sz = -Math.sin(player.yaw);
    for (const sgn of [-1, 1]) {
      if (Math.random() < 0.8) glowFx.emit(player.pos.x + bx + sx * sgn * 0.4, player.pos.y + 0.2, player.pos.z + bz + sz * sgn * 0.4, (Math.random() - 0.5) * 4, 2 + Math.random() * 2, (Math.random() - 0.5) * 4, 0.35, 0.28, col, 9, 1);
    }
  }
  if (player.state === 'ride' && player.grounded && player.speed > 10 && player.pos.y < 9 && Math.random() < 0.3) {
    splashFx.emit(player.pos.x, player.pos.y + 0.1, player.pos.z, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, 0.5, 0.35, 0xe8dcc8, 4, 1);
  }
}

function frame(dt) {
  const st = game.state;
  if (!game.paused) game.visualT += dt;
  perfMonitor(dt);
  if (st === 'menu' || st === 'login' || st === 'loading') {
    game.attractT += dt;
    monster.update(game.attractT % 60 + 5, dt);
    handleMonsterEvents();
  } else if (st === 'countdown' && !game.paused) {
    if (game.mode === 'online' && Net.room && Net.room.meta) game.countdown = (Net.room.meta.startAt - Net.now()) / 1000 + 0.5;
    else game.countdown -= dt;
    monster.update(0, dt);
    const n = Math.ceil(game.countdown - 0.5);
    if (n !== game.lastCountShown && n <= (game.mode === 'online' ? 5 : 3)) {
      game.lastCountShown = n;
      if (n > 0) { centerMsg(String(n), 0.9); sfx.count(n); }
      else {
        const R = game.rules;
        let sub = '등대 옥상까지 달려요!';
        if (game.mode === 'stage') sub = `STAGE ${R.stage}` + (R.shards.length ? ` · ✨ 등불 조각 ${R.shards.length}개를 모두 모으고 ` : ' · ') + '등대 옥상까지!';
        else if (R.shards && R.shards.length) sub = `등대 옥상까지! ✨ 보너스 조각을 모으면 🔥니트로 +1`;
        else if (R.endless) sub = '끝없는 파도! 원할 때 Esc로 끝내요';
        centerMsg('GO!<small>' + sub + '</small>', 1.2); sfx.count(0);
      }
    }
    if (game.countdown <= 0.5) {
      game.state = 'racing'; game.acc = 0; game.previewT = Math.min(game.previewT, 1.2);
      for (const b of bots) b.state = 'run';
      if (game.rules.items && !game.itemIntro) { game.itemIntro = true; toast(`❓ 무지개 상자 = 아이템! 5개까지 모아서 ${ITEM_KEY}로 사용 · 조작법은 H`, 4); }
    }
    if (game.mode === 'online') { game.netT += dt; if (game.netT >= 0.25) { game.netT = 0; sendLive(); } }
    player.updateVisual(dt, env);
  } else if (st === 'racing' && !game.paused) {
    game.acc += dt;
    let steps = 0;
    while (game.acc >= FIXED && steps < 8 && game.state === 'racing') { simStep(FIXED); game.acc -= FIXED; steps++; }
    if (steps >= 8) game.acc = 0;
    handleMonsterEvents();
    if (game.state === 'racing') racingFrame(dt);
    player.updateVisual(dt, env);
  } else if (st === 'resting') {
    if (!game.restHold) updateRest(dt);   // restHold: 시험용 정지
  } else if (st === 'finished') {
    game.postT += dt; monster.update(game.monsterT + game.postT, dt);
    handleMonsterEvents();
    updateEmotes(dt);
    for (const b of bots) { b.time += dt; b.pose(dt, false, 0, b.emote || null); }
    player.updateVisual(dt, env);
    currentTarget = null; farRing = null;
    if (game.mode === 'online') { game.netT += dt; if (game.netT >= 0.5) { game.netT = 0; sendLive(); } }
  }
  const inGame = !(st === 'menu' || st === 'login' || st === 'loading');
  if (player) player.rider.visible = inGame;
  if (!inGame) { player.ice.visible = false; player.bubble.visible = false; player.wireMesh.visible = false; }
  if (st !== 'racing' && world) world.setLanding(null);
  for (const b of bots) b.rider.visible = inGame;
  items.updateGull(inGame && player.gullT > 0 && player.assist > 0, player.pos, player.yaw, game.visualT, player.scaleNow);
  world.update(game.visualT, dt, camera.position);
  world.updateMonsterFoam(monster);
  ext.update(game.visualT, dt);
  ext.updateShards(game.visualT, monster);
  items.update(game.visualT, game.paused ? 0 : dt, monster);
  const bunHit = chinatown.update(game.visualT, game.paused ? 0 : dt, player, st === 'racing' && !game.paused);
  if (bunHit) { sfx.bump(); toast('🥯 공갈빵에 쿵! 날아간다~', 1.6); game.shake = 0.5; }
  updateRemotes(dt);
  monster.updateMesh(game.paused ? 0 : dt);
  world.followShadow(game.rest && game.rest.spot && game.state === 'resting' ? _c.set(...game.rest.spot.pos) : inGame ? player.pos : _c.set(0, 0, -170));
  if (!game.paused) { splashFx.update(dt); glowFx.update(dt); }
  if (st === 'racing' || st === 'countdown') updatePillarPos();
  updateCamera(dt);
  tickTimers(dt);
  updateHud(dt);
  sfx.motion(player.speed, player.boost > 0, !player.grounded, st === 'racing' && !game.paused && player.state === 'ride', game.visualT, player.drifting);
  composer.render();
}

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h); composer.setSize(w, h); bloom.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (splashFx) { splashFx.resize(h); glowFx.resize(h); }
});

// 6. 안내 창을 열 때마다 처음 여는 것처럼 맨 위부터 보여 준다
function scrollTopOnOpen() {
  const ids = ['helpPanel', 'rankPanel', 'charPanel', 'onlinePanel', 'stagePanel', 'tutorial', 'pause', 'result', 'helpCard', 'coursePanel'];
  for (const id of ids) {
    const el = $(id); if (!el) continue;
    let was = el.classList.contains('show');
    new MutationObserver(() => {
      const now = el.classList.contains('show');
      if (now && !was) el.scrollTop = 0;
      was = now;
    }).observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
  }
}

window.__rift = {
  game, startStage, makeStage, setChapter, startRace, enterMenu, camera, input, Net, setQuality, colliders, PHYS,
  get sfx() { return sfx; }, get player() { return player; }, get monster() { return monster; },
  get world() { return world; }, get orbit() { return orbit; }, get ext() { return ext; }, get bots() { return bots; },
  get chinatown() { return chinatown; }, get items() { return items; },
  get wellness() { return wellness; }, get admin() { return admin; }, Gate, syncTitleMusic,
  // 시험용: 화면 없이 경주를 빨리 돌린다
  restTick(n, dt = 1 / 60) { game.restHold = true; for (let i = 0; i < n && game.state === 'resting'; i++) { game.visualT += dt; updateRest(dt); } },
  sim(sec) { for (let i = 0; i < sec / FIXED && game.state === 'racing'; i++) { simStep(FIXED); handleMonsterEvents(); } },
};

boot();
