// RIFTLINE 리프트라인 — 메인 (상태 관리, 입력, 카메라, 레이스 규칙, HUD)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ColliderWorld } from './physics.js';
import { KayKit } from './assets.js';
import { World, waveHeight, makeTextSprite } from './world.js';
import { Monster } from './monster.js';
import { Player, PHYS } from './player.js';
import { Bot, BOT_PROFILES } from './bots.js';
import { Particles } from './fx.js';
import { Sfx } from './audio.js';
import { Save } from './save.js';
import {
  COURSE_ID, START, CHECKPOINTS, FINISH, STATIC, TENTS, RINGS, WATER_Y, DECK_Y,
} from './course.js';
import { makeStage, freeRules, CHAPTERS, describeStage, starsFor, STAGE_COUNT, chapterOf } from './stages.js';

window.__riftlineBooted = true;
const $ = (id) => document.getElementById(id);
const FIXED = 1 / 120;

// ---------- 렌더러 ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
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
let world, monster, player, splashFx, glowFx;
let bots = [];

const game = {
  state: 'loading', mode: 'solo', botCount: 4, difficulty: 'normal', nick: null,
  raceTime: 0, nextCp: 0, lastCp: -1, falls: 0, paused: false, quitConfirm: false,
  countdown: 0, lastCountShown: null, attractT: 0, visualT: 0, shake: 0, winner: null, finishTime: null,
  wireHeldAt: -1, result: null, acc: 0, msgTimer: 0, toastTimer: 0, warnTimer: 0, hintTimer: 0,
  rules: freeRules(), stageSel: 1, chapterIdx: -1, parcelsGot: 0,
};
const input = { up: false, down: false, left: false, right: false, jumpPressed: false, wire: false };

// ---------- UI 헬퍼 ----------
const screens = ['loading', 'login', 'menu', 'pause', 'result', 'error'];
function show(id, on = true) { $(id).classList.toggle('show', on); }
function only(id) { for (const s of screens) show(s, s === id); }
function fmt(t) {
  if (t === null || t === undefined || !isFinite(t)) return '-:--.--';
  t = Math.max(0, t); const m = Math.floor(t / 60); const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
function centerMsg(html, time = 1.4) { const el = $('center'); el.innerHTML = html; el.classList.add('show'); game.msgTimer = time; }
function toast(text, time = 2.2) { const el = $('toast'); el.textContent = text; el.classList.add('show'); game.toastTimer = time; }
function warn(text, time = 3) { const el = $('warn'); el.textContent = text; el.classList.add('show'); game.warnTimer = time; }
function hint(text, time = 1.8) { const el = $('hint'); el.textContent = text; el.classList.add('show'); game.hintTimer = time; }
function setLoading(p, text) { $('loadbar').style.width = Math.round(p * 100) + '%'; if (text) $('loadtext').textContent = text; }
function showError(err) {
  console.error(err);
  $('errorText').textContent = (err && err.message) ? err.message : String(err);
  only('error'); show('hud', false);
}

// ---------- 부팅 ----------
async function boot() {
  try {
    setLoading(0.03, 'KayKit 항구 마을을 짓는 중…');
    await kk.loadAll(World.modelList(), (p) => setLoading(0.03 + p * 0.8, `항구 마을을 짓는 중… ${Math.round(p * 100)}%`));
    if (kk.failed.length) console.warn('불러오지 못한 모델:', kk.failed);
    setLoading(0.86, '바다와 노을을 칠하는 중…');
    await new Promise((r) => setTimeout(r, 20));
    world = new World(scene, renderer, colliders, kk);
    world.build();
    world.onThunder = () => sfx.thunder();
    setChapter(0, 1);
    setLoading(0.93, '두둥을 깨우는 중…');
    await new Promise((r) => setTimeout(r, 20));
    monster = new Monster(scene);
    monster.setGateLabel(makeTextSprite('등비늘 관문', { scale: 2.4, bg: 'rgba(10,80,80,0.75)', color: '#bffff6' }));
    colliders.dynamicTop = (x, z, yMax) => monster.topAt(x, z, yMax);
    player = new Player(scene);
    player.place(START.x, START.y + 0.5, START.z, START.yaw);
    splashFx = new Particles(scene, 1600, false);
    glowFx = new Particles(scene, 1200, true);
    setLoading(1, '출발 준비 완료!');
    // 셰이더 미리 컴파일
    renderer.compile(scene, camera);
    await new Promise((r) => setTimeout(r, 120));
    const cur = Save.current();
    if (cur) enterMenu(cur); else enterLogin();
    last = performance.now();
    requestAnimationFrame(loop);
  } catch (e) { showError(e); }
}

// ---------- 로그인 / 메뉴 ----------
function enterLogin() {
  game.state = 'login'; only('login'); show('hud', false);
  setTimeout(() => $('nick').focus(), 50);
}
$('pwToggle').addEventListener('click', () => { const p = $('pass'); p.type = p.type === 'password' ? 'text' : 'password'; });
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); sfx.init();
  const nick = $('nick').value.trim(), pass = $('pass').value;
  const msg = $('loginMsg'); msg.classList.remove('ok');
  $('loginBtn').disabled = true;
  try {
    const r = await Save.login(nick, pass);
    if (!r.ok) { msg.textContent = r.msg; return; }
    msg.classList.add('ok'); msg.textContent = r.created ? `새 배달원 등록 완료! 환영해요, ${r.nick}` : `다시 만나서 반가워요, ${r.nick}!`;
    $('pass').value = '';
    setTimeout(() => enterMenu(r.nick), 600);
  } catch (err) { msg.textContent = '로그인 중 오류: ' + err.message; }
  finally { $('loginBtn').disabled = false; }
});
// 입력 중 즉시 규칙 안내
$('nick').addEventListener('input', () => {
  const v = $('nick').value; const msg = $('loginMsg'); msg.classList.remove('ok');
  if (v && !/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z]*$/.test(v)) msg.textContent = '닉네임은 한글 또는 영문만 쓸 수 있어요.'; else msg.textContent = '';
});
$('pass').addEventListener('input', () => {
  const v = $('pass').value; const msg = $('loginMsg'); msg.classList.remove('ok');
  if (v && !/^[A-Za-z0-9]*$/.test(v)) msg.textContent = '비밀번호는 영문 대소문자와 숫자만 쓸 수 있어요.'; else msg.textContent = '';
});

function enterMenu(nick) {
  if (nick) game.nick = nick;
  game.state = 'menu'; game.paused = false; game.quitConfirm = false;
  only('menu'); show('hud', false);
  $('recordsPanel').classList.remove('show'); $('helpPanel').classList.remove('show');
  $('stagePanel').classList.remove('show');
  $('welcomeNick').textContent = game.nick;
  const rec = Save.records(game.nick, COURSE_ID);
  $('bestLine').textContent = rec.length ? `· 노을항 최고 기록 ${fmt(rec[0].time)}` : '· 아직 완주 기록이 없어요';
  const un = Save.unlockedStage(game.nick);
  const st = Save.stages(game.nick);
  const totalStars = Object.values(st).reduce((a, s) => a + (s.stars || 0), 0);
  $('stageProg').textContent = `다음 도전: STAGE ${un} · ★ ${totalStars}/${STAGE_COUNT * 3}`;
  game.stageSel = un;
  setChapter(chapterOf(un), CHAPTERS[chapterOf(un)].amp);
  world.setParcels([]); world.setBroken([]);
  clearBots();
  player.place(START.x, START.y + 0.5, START.z, START.yaw);
  player.rider.visible = false;
  world.setRingTarget(null);
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function renderRecords() {
  const rec = Save.records(game.nick, COURSE_ID);
  const t = $('recordsTable');
  if (!rec.length) t.innerHTML = '<tr><td>아직 기록이 없어요. 첫 배달에 도전해 보세요!</td></tr>';
  else t.innerHTML = '<tr><th>순위</th><th>기록</th><th>모드</th><th>날짜</th></tr>' + rec.map((r, i) => `<tr><td>${i + 1}</td><td>${fmt(r.time)}</td><td>${r.mode === 'vs' ? '대전' : '기록전'}${r.express ? ' 🚚' : ''}</td><td>${new Date(r.date).toLocaleDateString('ko-KR')}</td></tr>`).join('');
  const b = Save.badges(game.nick);
  $('badgeLine').textContent = b[COURSE_ID + ':express'] ? '🚚 도전 ‘항구 특급’ 달성!' : '🚚 도전 ‘항구 특급’: 한 번도 물에 빠지지 않고 완주하기 (미달성)';
}
// ---------- 스테이지 선택 ----------
function setChapter(idx, amp) {
  if (idx === game.chapterIdx && Math.abs(amp - (game.chapterAmp || 0)) < 1e-3) return;
  game.chapterIdx = idx; game.chapterAmp = amp;
  world.applyChapter(CHAPTERS[idx], amp);
}
function starText(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }
function openStages() {
  $('recordsPanel').classList.remove('show'); $('helpPanel').classList.remove('show');
  renderStageGrid(); selectStage(game.stageSel);
  $('stagePanel').classList.add('show');
}
function renderStageGrid() {
  const st = Save.stages(game.nick); const un = Save.unlockedStage(game.nick);
  const total = Object.values(st).reduce((a, s) => a + (s.stars || 0), 0);
  $('stageTotal').textContent = `★ ${total} / ${STAGE_COUNT * 3} · 깬 단계 ${Object.values(st).filter((s) => s.stars > 0).length} / ${STAGE_COUNT}`;
  let html = '';
  for (let c = 0; c < CHAPTERS.length; c++) {
    html += `<div class="chap"><h4>${CHAPTERS[c].icon} ${c * 10 + 1}~${c * 10 + 10} · ${CHAPTERS[c].name}</h4><div class="row10">`;
    for (let n = c * 10 + 1; n <= c * 10 + 10; n++) {
      const s = st[n]; const locked = n > un;
      const cls = ['sbtn', n % 5 === 0 ? 'rival' : '', s && s.stars ? 'cleared' : '', locked ? 'locked' : '', n === game.stageSel ? 'sel' : ''].join(' ');
      html += `<button class="${cls}" data-stage="${n}" title="STAGE ${n}">${locked ? '🔒' : n}<small>${locked ? '' : n % 5 === 0 && !(s && s.stars) ? '🏁' : (s ? starText(s.stars) : '')}</small></button>`;
    }
    html += '</div></div>';
  }
  $('stageGrid').innerHTML = html;
  $('stageGrid').querySelectorAll('.sbtn').forEach((b) => b.addEventListener('click', () => {
    const n = +b.dataset.stage;
    if (n > Save.unlockedStage(game.nick)) { sfx.warn(); toastMenu(`STAGE ${n - 1}을(를) 먼저 깨야 열려요!`); return; }
    sfx.click(); selectStage(n);
  }));
}
function toastMenu(text) { const el = $('sbChapter'); const old = el.textContent; el.textContent = '🔒 ' + text; setTimeout(() => { if (el.textContent.startsWith('🔒')) el.textContent = old; }, 1600); }
function selectStage(n) {
  game.stageSel = n;
  const R = makeStage(n); const s = Save.stages(game.nick)[n];
  $('stageGrid').querySelectorAll('.sbtn').forEach((b) => b.classList.toggle('sel', +b.dataset.stage === n));
  $('sbChapter').textContent = `${CHAPTERS[R.chapter].icon} ${R.chapterName} · 단계 ${n} / ${STAGE_COUNT}`;
  $('sbTitle').textContent = `STAGE ${n} — ${R.title}`;
  $('sbStars').innerHTML = s ? `${starText(s.stars)}<small>최고 기록 ${fmt(s.best)}</small>` : '<small>아직 깨지 않은 단계</small>';
  $('sbRules').innerHTML = describeStage(R).map((l) => `<li>${l}</li>`).join('');
  setChapter(R.chapter, R.amp);
}
$('btnStage').addEventListener('click', () => { sfx.init(); sfx.click(); openStages(); });
$('btnStageGo').addEventListener('click', () => { sfx.init(); sfx.click(); startStage(game.stageSel); });
function startStage(n) { game.stageNo = n; startRace('stage', makeStage(n)); }

$('btnSolo').addEventListener('click', () => { sfx.init(); sfx.click(); startRace('solo'); });
$('btnVs').addEventListener('click', () => {
  sfx.init(); sfx.click();
  game.botCount = parseInt($('vsCount').value, 10) - 1; game.difficulty = $('vsDiff').value; startRace('vs');
});
$('btnRecords').addEventListener('click', () => { sfx.init(); renderRecords(); $('helpPanel').classList.remove('show'); $('stagePanel').classList.remove('show'); $('recordsPanel').classList.toggle('show'); });
$('btnHelp').addEventListener('click', () => { sfx.init(); $('recordsPanel').classList.remove('show'); $('stagePanel').classList.remove('show'); $('helpPanel').classList.toggle('show'); });
$('btnMute').addEventListener('click', () => { sfx.init(); toggleMute(); });
$('btnLogout').addEventListener('click', () => { Save.logout(); game.nick = null; enterLogin(); });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('.panel').classList.remove('show')));
$('btnResume').addEventListener('click', () => resume());
$('btnQuit').addEventListener('click', () => quitRace());
$('btnRetry').addEventListener('click', () => retryRace());
$('btnMenu').addEventListener('click', () => enterMenu());
$('btnNext').addEventListener('click', () => nextStage());
$('btnStages').addEventListener('click', () => { enterMenu(); game.stageSel = game.stageNo || game.stageSel; openStages(); });
function retryRace() { if (game.mode === 'stage') startStage(game.stageNo); else startRace(game.mode); }
function nextStage() { if (game.mode === 'stage' && game.stageNo < STAGE_COUNT) startStage(game.stageNo + 1); else retryRace(); }
function toggleMute() { sfx.setMuted(!sfx.muted); $('btnMute').textContent = sfx.muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐'; toast(sfx.muted ? '소리 끔' : '소리 켬', 1); }

// ---------- 레이스 ----------
function clearBots() { for (const b of bots) scene.remove(b.rider); bots = []; }

function startRace(mode, rules) {
  game.mode = mode;
  const R = game.rules = rules || freeRules();
  game.parcelsGot = 0;
  game.state = 'countdown'; game.countdown = 3.5; game.lastCountShown = null;
  game.raceTime = 0; game.nextCp = 0; game.lastCp = -1; game.falls = 0; game.paused = false; game.quitConfirm = false;
  game.winner = null; game.finishTime = null; game.result = null; game.acc = 0; game.wireHeldAt = -1; game.postT = 0; game.shiftTold = false; wireSrc.key = wireSrc.mouse = false; input.wire = false;
  only(null); show('hud', true);
  for (const s of screens) show(s, false);
  $('recordsPanel').classList.remove('show'); $('helpPanel').classList.remove('show'); $('stagePanel').classList.remove('show');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  setChapter(R.chapter, R.amp);
  world.setBroken(R.broken); world.setParcels(R.parcels);
  monster.setSchedule(R.monster); monster.first = true; monster.update(0, FIXED); monster.update(0, FIXED);
  player.place(START.x, START.y + 0.5, START.z, START.yaw);
  player.falls = 0; player.events.length = 0; player.rider.visible = true;
  clearBots();
  if (mode === 'vs') {
    for (let i = 0; i < game.botCount; i++) bots.push(new Bot(scene, BOT_PROFILES[i], i + (i >= 2 ? 1 : 0), game.difficulty));
  } else if (R.rival) {
    for (let i = 0; i < R.rival.count; i++) bots.push(new Bot(scene, BOT_PROFILES[i], i + (i >= 2 ? 1 : 0), R.rival.diff, R.rival.speedMul));
  }
  const racing = mode === 'vs' || !!R.rival;
  $('rankBox').classList.toggle('show', racing);
  $('express').style.display = mode === 'stage' ? 'none' : '';
  $('stageInfo').classList.toggle('show', mode === 'stage');
  $('stageLbl').textContent = mode === 'stage' ? `STAGE ${R.stage} · ${CHAPTERS[R.chapter].icon} ${R.chapterName}` : '';
  $('express').classList.remove('fail'); $('express').textContent = '🚚 항구 특급 도전 중 (물에 빠짐 0회)';
  updateStageInfo();
  buildCpBar(); updatePillar();
  snapCamera();
  sfx.init();
}

function updateStageInfo() {
  const R = game.rules; if (game.mode !== 'stage') return;
  const parts = [];
  if (R.parcels.length) parts.push(`📦 소포 ${game.parcelsGot}/${R.parcels.length}`);
  if (R.maxFalls !== Infinity) {
    const left = R.maxFalls - player.falls;
    parts.push(R.maxFalls === 0 ? '<span class="bad">🌊 빠지면 실패!</span>' : `<span class="${left <= 0 ? 'bad' : ''}">🌊 남은 기회 ${Math.max(0, left)}</span>`);
  } else parts.push(`🌊 빠짐 ${player.falls}회`);
  if (R.rival) parts.push('🏁 1등으로 도착!');
  $('stageInfo').innerHTML = parts.join(' · ');
}

function buildCpBar() {
  const names = [...CHECKPOINTS.map((c) => c.name), FINISH.name];
  $('cpBar').innerHTML = names.map((n, i) => `<span class="cp ${i < game.nextCp ? 'done' : i === game.nextCp ? 'next' : ''}">${i < game.nextCp ? '✔ ' : ''}${n}</span>`).join('<span class="arr">›</span>');
}

function cpCenter(i, out) {
  out = out || new THREE.Vector3();
  if (i >= CHECKPOINTS.length) return out.set(...FINISH.center);
  const c = CHECKPOINTS[i];
  if (c.monster) return monster.surfacePoint(monster.gateS, 0, out);
  return out.set(...c.center);
}
function updatePillar() {
  const i = game.nextCp; const p = cpCenter(i);
  const name = i < CHECKPOINTS.length ? CHECKPOINTS[i].name : FINISH.name + ' (착지!)';
  world.setPillar(p, `다음: ${name}`, i >= CHECKPOINTS.length ? 0xff9f43 : 0xffd24a);
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
function checkGate(prev, cur) {
  if (game.nextCp >= CHECKPOINTS.length) return;
  const c = CHECKPOINTS[game.nextCp];
  let center, dir;
  if (c.monster) { center = monster.surfacePoint(monster.gateS, 0, _a); dir = monster.tangentAt(monster.gateS, _b); dir.y = 0; dir.normalize(); }
  else { center = _a.set(...c.center); dir = _b.set(...c.dir).normalize(); }
  const dp = (prev.x - center.x) * dir.x + (prev.z - center.z) * dir.z;
  const dc = (cur.x - center.x) * dir.x + (cur.z - center.z) * dir.z;
  if (!(dp < 0 && dc >= 0)) return;
  const lat = Math.abs((cur.x - center.x) * -dir.z + (cur.z - center.z) * dir.x);
  const dy = cur.y - center.y;
  if (lat <= c.halfWidth && dy >= c.yMin && dy <= c.yMax) passCheckpoint(game.nextCp);
}
function passCheckpoint(i) {
  game.lastCp = i; game.nextCp = i + 1;
  sfx.checkpoint();
  if (CHECKPOINTS[i].id === 'bell') { world.ringBell(); sfx.bell(); }
  centerMsg(`✔ ${CHECKPOINTS[i].name}<small>${fmt(game.raceTime)} · 다음: ${i + 1 < CHECKPOINTS.length ? CHECKPOINTS[i + 1].name : FINISH.name}</small>`, 1.6);
  glowFx.burst(player.pos.x, player.pos.y + 1.5, player.pos.z, 60, [0xffd24a, 0x4ff3e3, 0xffffff], 12, 1.2, 0.5, 4);
  buildCpBar(); updatePillar();
}

function respawnPoint() {
  const i = game.lastCp;
  if (i < 0) return { x: START.x, y: START.y + 0.5, z: START.z, yaw: START.yaw };
  const c = CHECKPOINTS[i];
  if (c.monster) {
    const ph = monster.state.phase;
    if (monster.submerged || ph === 'inhale' || ph === 'rise' || ph === 'tremble' || ph === 'shake') return c.respawn.alt;
    const p = monster.surfacePoint(monster.gateS - 0.025, 0, new THREE.Vector3());
    const t = monster.tangentAt(monster.gateS);
    return { x: p.x, y: p.y + 0.3, z: p.z, yaw: Math.atan2(-t.x, -t.z) };
  }
  return c.respawn;
}
function doRespawn() {
  const r = respawnPoint();
  player.place(r.x, r.y, r.z, r.yaw);
  snapCamera();
  glowFx.burst(r.x, r.y + 1, r.z, 30, [0x4ff3e3, 0xffffff], 6, 0.8, 0.4, 0);
}

function finishRace() {
  game.state = 'finished'; game.finishTime = game.raceTime;
  glowFx.burst(player.pos.x, player.pos.y + 2, player.pos.z, 160, [0xff5a5a, 0xffd24a, 0x4ff3e3, 0x7dff8a, 0xff8ad8], 16, 2.2, 0.6, 9);
  let place = 1;
  if (bots.length) place = 1 + bots.filter((b) => b.finishTime !== null && b.finishTime < game.raceTime).length;
  if (game.mode === 'stage') {
    const R = game.rules;
    if (R.rival && place > R.rival.needPlace) { stageFail(`라이벌에게 졌어요 (${place}위)`); return; }
    sfx.finish();
    const stars = starsFor(R, game.raceTime, player.falls);
    const save = Save.setStage(game.nick, R.stage, game.raceTime, stars);
    centerMsg(`🎉 STAGE ${R.stage} 클리어!`, 2.2);
    setTimeout(() => showResult({ ok: true, stage: true, time: game.finishTime, stars, save, place }), 1500);
    return;
  }
  sfx.finish();
  centerMsg('📦 배달 완료!', 2.2);
  const express = player.falls === 0;
  const rec = Save.addRecord(game.nick, COURSE_ID, { time: game.raceTime, mode: game.mode, express, falls: player.falls });
  setTimeout(() => showResult({ ok: true, time: game.finishTime, rec, express, place }), 1500);
}
function timeUp() {
  if (game.mode === 'stage') { stageFail('⏰ 시간 초과'); return; }
  game.state = 'finished'; sfx.fail();
  centerMsg('⏰ 시간 초과!', 2);
  setTimeout(() => showResult({ ok: false }), 1500);
}
function stageFail(reason) {
  if (game.state === 'finished') return;
  game.state = 'finished'; sfx.fail();
  centerMsg(`💥 실패<small>${reason}</small>`, 2.2);
  setTimeout(() => showResult({ ok: false, stage: true, reason }), 1500);
}
function showResult(r) {
  if (game.state !== 'finished') return;
  game.result = r;
  only('result'); show('hud', true);
  const diffEl = $('resDiff'); diffEl.className = 'diff';
  const isStage = !!r.stage;
  $('btnNext').style.display = isStage && r.ok && game.stageNo < STAGE_COUNT ? '' : 'none';
  $('btnRetry').classList.toggle('primary', !(isStage && r.ok && game.stageNo < STAGE_COUNT));
  $('btnRetry').textContent = isStage && r.ok && game.stageNo < STAGE_COUNT ? '다시 하기' : '다시 하기 (Enter)';
  $('btnStages').style.display = isStage ? '' : 'none';
  if (isStage) {
    const R = game.rules;
    $('resTable').innerHTML = '';
    if (r.ok) {
      $('resTitle').textContent = `🎉 STAGE ${R.stage} 클리어!` + (R.stage === STAGE_COUNT ? ' — 모든 단계 정복! 🏆' : '');
      $('resTime').innerHTML = `<div class="stars">${'★'.repeat(r.stars)}<span class="off">${'★'.repeat(3 - r.stars)}</span></div>${fmt(r.time)}`;
      const goalOk = r.time <= R.goal;
      diffEl.textContent = goalOk ? `목표 시간 ${R.goal}초 안에 도착! ` + (r.stars === 3 ? '게다가 한 번도 안 빠졌어요 ✨' : '(안 빠지면 ★★★)') : `목표 시간 ${R.goal}초보다 ${(r.time - R.goal).toFixed(1)}초 늦었어요 (★★ 도전!)`;
      diffEl.classList.add(goalOk ? 'good' : 'bad');
      let extra = r.save.prevBest === null ? '첫 클리어!' : r.save.newBest ? `이 단계 최고 기록 경신! (이전 ${fmt(r.save.prevBest)})` : `이 단계 최고 기록 ${fmt(r.save.prevBest)}`;
      extra += `<br>🌊 물에 빠진 횟수 ${player.falls}회` + (R.parcels.length ? ` · 📦 소포 ${R.parcels.length}개 배달` : '');
      if (R.stage < STAGE_COUNT) extra += `<br>🔓 다음 단계 열림: <b>STAGE ${R.stage + 1}</b> · ${makeStage(R.stage + 1).title}`;
      $('resExtra').innerHTML = extra;
    } else {
      $('resTitle').textContent = `💥 STAGE ${R.stage} 실패`;
      $('resTime').textContent = r.reason;
      diffEl.textContent = game.nextCp >= CHECKPOINTS.length ? (R.parcels.length && game.parcelsGot < R.parcels.length ? `소포 ${game.parcelsGot}/${R.parcels.length}개까지 모았어요.` : '등대까지 거의 다 왔어요!') : `${CHECKPOINTS[game.nextCp].name}까지 가지 못했어요.`;
      diffEl.classList.add('bad');
      $('resExtra').innerHTML = '팁: ' + stageTip(R, r.reason);
    }
  } else if (r.ok) {
    $('resTitle').textContent = game.mode === 'vs' ? (r.place === 1 ? '🏆 우승! 가장 먼저 배달 완료' : `🏁 ${r.place}위로 배달 완료`) : '📦 배달 완료!';
    $('resTime').textContent = fmt(r.time);
    if (r.rec.prevBest === null) { diffEl.textContent = '첫 완주 기록이에요!'; diffEl.classList.add('good'); }
    else {
      const d = r.time - r.rec.prevBest;
      if (d < 0) { diffEl.textContent = `개인 최고 기록보다 ${Math.abs(d).toFixed(2)}초 빨라요! 신기록 🎉`; diffEl.classList.add('good'); }
      else if (d === 0) { diffEl.textContent = '개인 최고 기록과 똑같아요! (±0.00초)'; }
      else { diffEl.textContent = `개인 최고 기록(${fmt(r.rec.prevBest)})보다 +${d.toFixed(2)}초`; diffEl.classList.add('bad'); }
    }
    let extra = r.express ? '🚚 도전 <b>‘항구 특급’ 달성!</b> 한 번도 물에 빠지지 않았어요.' : `🌊 물에 빠진 횟수: ${player.falls}회 (항구 특급 실패)`;
    if (r.rec.rank) extra += `<br>🏆 개인 기록 TOP 5 중 <b>${r.rec.rank}위</b>에 올랐어요.`;
    $('resExtra').innerHTML = extra;
    $('resTable').innerHTML = '<tr><th>순위</th><th>기록</th><th>모드</th><th>날짜</th></tr>' + r.rec.list.map((x, i) => `<tr class="${i + 1 === r.rec.rank ? 'hl' : ''}"><td>${i + 1}</td><td>${fmt(x.time)}</td><td>${x.mode === 'vs' ? '대전' : '기록전'}${x.express ? ' 🚚' : ''}</td><td>${new Date(x.date).toLocaleDateString('ko-KR')}</td></tr>`).join('');
  } else {
    $('resTitle').textContent = '⏰ 미완주 — 시간 초과';
    $('resTime').textContent = fmt(game.rules.timeLimit);
    diffEl.textContent = `${game.nextCp >= CHECKPOINTS.length ? '등대' : CHECKPOINTS[game.nextCp].name}까지 가지 못했어요.`; diffEl.classList.add('bad');
    $('resExtra').innerHTML = '기록은 저장되지 않아요. 다시 도전해 보세요!';
    const rec = Save.records(game.nick, COURSE_ID);
    $('resTable').innerHTML = rec.length ? '<tr><th>순위</th><th>개인 기록</th></tr>' + rec.map((x, i) => `<tr><td>${i + 1}</td><td>${fmt(x.time)}</td></tr>`).join('') : '';
  }
  if (bots.length) {
    const all = [...bots.map((b) => ({ name: b.name, t: b.finishTime })), { name: game.nick + ' (나)', t: r.ok ? r.time : null }];
    all.sort((a, b) => (a.t === null) - (b.t === null) || (a.t || 0) - (b.t || 0));
    $('resExtra').innerHTML += '<br><br><b>경주 결과</b><br>' + all.map((x, i) => `${i + 1}. ${x.name} — ${x.t === null ? '미완주' : fmt(x.t)}`).join('<br>');
  }
}
function stageTip(R, reason) {
  if (reason.includes('바다')) return '부두 가장자리의 <b>하얀 거품 선</b> 너머는 바다예요. 두둥이 숨을 들이쉬면 등에서 미리 내려오세요.';
  if (reason.includes('라이벌')) return '꼬리 끝에서 꼬리를 휘두를 때 Space를 누르면 크레인 지름길로 날아가요!';
  if (R.parcels.length) return '미니맵의 주황 네모가 소포예요. 주황 빛기둥을 따라가면 찾을 수 있어요.';
  return '부스터(청록 화살표)와 고리 와이어(E/클릭)로 시간을 줄여 보세요.';
}

function pause() {
  if (game.state !== 'racing' && game.state !== 'countdown') return;
  game.paused = true; game.quitConfirm = false;
  $('pauseTitle').textContent = '일시정지'; $('pauseText').textContent = 'Enter 계속하기 · Esc 끝내기';
  show('pause', true); holdWire();
}
function askQuit() {
  if (game.state !== 'racing' && game.state !== 'countdown') return;
  game.paused = true; game.quitConfirm = true;
  $('pauseTitle').textContent = '레이스를 끝낼까요?'; $('pauseText').textContent = 'Esc 한 번 더: 끝내기 · Enter: 계속 달리기 (기록은 저장되지 않아요)';
  show('pause', true); holdWire();
}
function resume() { game.paused = false; game.quitConfirm = false; show('pause', false); last = performance.now(); }
function quitRace() { show('pause', false); game.paused = false; enterMenu(); }

// ---------- 입력 ----------
const keyMap = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
function typing() { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT'); }
window.addEventListener('keydown', (e) => {
  if (typing()) return;
  const racing = game.state === 'racing' || game.state === 'countdown';
  if (keyMap[e.code]) { input[keyMap[e.code]] = true; if (racing) e.preventDefault(); }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) input.jumpPressed = true; }
  // 와이어: E 키 (Shift는 Windows 고정키/필터키 창을 띄워서 쓰지 않음)
  if (e.code === 'KeyE') { if (racing) e.preventDefault(); if (!e.repeat) wireDown('key'); }
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && racing && !e.repeat && !game.shiftTold) {
    game.shiftTold = true; hint('와이어는 이제 E 키 또는 마우스 클릭이에요!', 2.5);
  }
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
    if (game.state === 'menu') { $('recordsPanel').classList.remove('show'); $('helpPanel').classList.remove('show'); $('stagePanel').classList.remove('show'); }
  }
  if (e.code === 'KeyR' && game.state === 'racing' && !game.paused && player.state === 'ride' && !e.repeat) { doRespawn(); toast('체크포인트로 복귀'); }
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
});
window.addEventListener('keyup', (e) => {
  if (keyMap[e.code]) input[keyMap[e.code]] = false;
  if (e.code === 'KeyE') wireUp('key');
});
// 마우스 왼쪽 버튼으로도 와이어 (레이스 중, 버튼·입력칸 클릭은 제외)
window.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || game.state !== 'racing' || game.paused) return;
  if (e.target.closest && e.target.closest('button, input, select, label, a, .panel')) return;
  e.preventDefault(); wireDown('mouse');
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) wireUp('mouse'); });
window.addEventListener('contextmenu', (e) => { if (game.state === 'racing') e.preventDefault(); });
window.addEventListener('blur', () => {
  for (const k of ['up', 'down', 'left', 'right', 'wire']) input[k] = false;
  wireSrc.key = wireSrc.mouse = false;
  holdWire();
  if (game.state === 'racing' && !game.paused) pause();
});

let currentTarget = null;
// 창 전환·일시정지: 와이어를 끊지 않고 자동 스윙으로 넘김
function holdWire() { if (player && player.wire) player.wire.auto = true; }
// 와이어 입력 (E 키·마우스 중 하나라도 누르고 있으면 '누르는 중')
const wireSrc = { key: false, mouse: false };
function wireDown(src) {
  const was = input.wire; wireSrc[src] = true; input.wire = true;
  if (!was) { game.wireHeldAt = game.visualT; tryAttach(true); }
}
function wireUp(src) {
  if (!wireSrc[src]) return;
  wireSrc[src] = false; input.wire = wireSrc.key || wireSrc.mouse;
  if (!input.wire && player && player.wire) player.detach();
}
function tryAttach(fromPress) {
  if (game.state !== 'racing' || game.paused || !player || player.state !== 'ride' || player.wire) return;
  if (currentTarget) { player.attach(currentTarget); }
  else if (fromPress) hint('노란 고리가 화면에 보일 때 E (또는 클릭)!', 1.5);
}

// ---------- 고리 조준 ----------
const _proj = new THREE.Vector3();
function findTarget() {
  if (game.state !== 'racing' || player.state !== 'ride' || player.wire) return null;
  let best = null, bestScore = Infinity;
  const fwd = player.forward(_c);
  for (const r of world.rings) {
    if (r.broken) continue;
    const dist = r.pos.distanceTo(player.pos);
    if (dist > PHYS.WIRE_RANGE || dist < 3) continue;
    const toX = r.pos.x - player.pos.x, toZ = r.pos.z - player.pos.z;
    if (toX * fwd.x + toZ * fwd.z < -4) continue;
    _proj.copy(r.pos).project(camera);
    if (_proj.z > 1) continue;
    const e = (_proj.x / 0.8) ** 2 + ((_proj.y - 0.1) / 0.95) ** 2;
    if (e > 1) continue;
    const score = e + dist / 220;
    if (score < bestScore) { bestScore = score; best = r; }
  }
  return best;
}

// ---------- 카메라 ----------
let camYaw = 0;
const camLook = new THREE.Vector3();
function snapCamera() {
  camYaw = player.yaw;
  const back = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  camera.position.copy(player.pos).addScaledVector(back, 9).add(new THREE.Vector3(0, 3.6, 0));
  camLook.copy(player.pos).add(new THREE.Vector3(0, 2, 0)).addScaledVector(back, -8);
  camera.lookAt(camLook);
}
function updateCamera(dt) {
  if (game.state === 'menu' || game.state === 'login' || game.state === 'loading') {
    const a = game.attractT * 0.045 + 0.6;
    camera.position.set(Math.cos(a) * 140, 58 + Math.sin(game.attractT * 0.1) * 10, -170 + Math.sin(a) * 140);
    camLook.set(0, 10, -190);
    camera.lookAt(camLook);
    camera.fov += (60 - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix();
    return;
  }
  const sp = player.speed;
  let targetYaw = player.yaw;
  camYaw += angDiff(targetYaw, camYaw) * Math.min(1, dt * (player.wire ? 3 : 5));
  const back = _a.set(Math.sin(camYaw), 0, Math.cos(camYaw));
  const dist = (player.wire ? 12 : 8.6) + Math.min(sp, 45) * 0.06;
  const height = (player.wire ? 4.6 : 3.4) + (player.grounded ? 0 : 0.6);
  const desired = _b.copy(player.pos).addScaledVector(back, dist); desired.y += height;
  if (player.state === 'drowned') { desired.copy(player.pos).addScaledVector(back, 12); desired.y = player.pos.y + 7; }
  // 카메라가 물속/구조물 속으로 들어가지 않도록
  const g = colliders.groundAt(desired.x, desired.z, desired.y + 0.5);
  desired.y = Math.max(desired.y, (g.y > -Infinity ? g.y : 0) + 1.2, WATER_Y + 1.4);
  const mt = monster.topAt(desired.x, desired.z);
  if (mt) desired.y = Math.max(desired.y, mt.y + 2.0);
  const k = 1 - Math.exp(-dt * (player.state === 'drowned' ? 2 : 9));
  camera.position.lerp(desired, k);
  const lookT = _c.copy(player.pos); lookT.y += 2.1; lookT.addScaledVector(back, -8);
  camLook.lerp(lookT, 1 - Math.exp(-dt * 12));
  if (game.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * game.shake; camera.position.y += (Math.random() - 0.5) * game.shake;
    game.shake = Math.max(0, game.shake - dt * 2.5);
  }
  camera.lookAt(camLook);
  const fov = 68 + Math.min(16, Math.max(0, sp - 15) * 0.5) + (player.boost > 0 ? 4 : 0);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix();
}
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

// ---------- 시뮬레이션 ----------
const env = {
  colliders, get monster() { return monster; }, waveAt: (x, z) => waveHeight(x, z, game.visualT),
  onBotSplash: (b) => { splashFx.splash(b.pos.x, 0.3, b.pos.z, 20, 0.8); },
  onBotFinish: (b) => {
    if (!game.winner) { game.winner = b.name; if (game.state === 'racing') toast(`🏁 ${b.name} 선수가 먼저 도착했어요!`, 3); }
  },
};
const _prev = new THREE.Vector3();
function simStep(h) {
  game.raceTime += h;
  monster.update(game.raceTime, h);
  _prev.copy(player.pos);
  const wasState = player.state;
  player.step(h, input, env);
  input.jumpPressed = false;
  if (wasState === 'ride' && player.state === 'ride') { checkGate(_prev, player.pos); checkParcels(); }
  // 결승: 세 체크포인트 + 소포 모두 → 등대 옥상 착지
  if (player.state === 'ride' && player.grounded && player.ground.col && player.ground.col.tag === 'finish') {
    const left = game.rules.parcels.length - game.parcelsGot;
    if (game.nextCp < CHECKPOINTS.length) { if (game.hintTimer <= 0) hint(`먼저 ${CHECKPOINTS[game.nextCp].name}을(를) 통과해야 해요!`, 2); }
    else if (left > 0) { if (game.hintTimer <= 0) hint(`📦 소포 ${left}개를 더 모아야 배달할 수 있어요!`, 2.2); }
    else { finishRace(); return; }
  }
  for (const b of bots) b.update(h, game.raceTime, env);
  handlePlayerEvents();
  if (game.state !== 'racing') return;
  // 라이벌전: 라이벌이 먼저 도착하면 실패
  if (game.mode === 'stage' && game.rules.rival && bots.filter((b) => b.finishTime !== null).length >= game.rules.rival.needPlace) { stageFail('라이벌이 먼저 도착했어요'); return; }
  if (game.raceTime >= game.rules.timeLimit) timeUp();
}

// 소포 줍기 (가슴 높이 기준 반경 2.8m)
function checkParcels() {
  if (!world.parcels || !world.parcels.length) return;
  for (const p of world.parcels) {
    if (p.got) continue;
    const dx = player.pos.x - p.pos.x, dy = player.pos.y + 1.1 - p.pos.y, dz = player.pos.z - p.pos.z;
    const onRing = p.ring && player.wire && player.wire.ring === p.ring; // 고리 소포: 와이어를 걸면 획득
    if (onRing || dx * dx + dy * dy + dz * dz < 2.8 * 2.8) {
      world.collectParcel(p); game.parcelsGot++;
      sfx.pickup();
      glowFx.burst(p.pos.x, p.pos.y, p.pos.z, 50, [0xffb35c, 0xffe2b8, 0xffffff], 10, 1.0, 0.45, 5);
      const left = game.rules.parcels.length - game.parcelsGot;
      toast(left > 0 ? `📦 ${p.def.name} 소포 획득! (남은 소포 ${left}개)` : '📦 소포를 모두 모았어요! 이제 등대 옥상으로!', 2.2);
      updateStageInfo();
    }
  }
}

function handlePlayerEvents() {
  for (const e of player.events) {
    switch (e.type) {
      case 'jump': sfx.jump(); break;
      case 'land':
        sfx.land(e.impact);
        if (e.impact > 14) { game.shake = Math.min(1.2, e.impact * 0.03); splashFx.burst(player.pos.x, player.pos.y + 0.2, player.pos.z, 14, [0xd8cbb0, 0xffffff], 5, 0.6, 0.35, 6); }
        break;
      case 'bounce': sfx.bounce(); world.bounceTent(e.col); glowFx.burst(player.pos.x, player.pos.y, player.pos.z, 16, [0xffd24a, 0xffffff], 6, 0.6, 0.3, 4); break;
      case 'wire': sfx.wire(); break;
      case 'release': sfx.release(); break;
      case 'boost': sfx.boost(); game.shake = 0.3; break;
      case 'catapult': sfx.swoosh(); sfx.roar(); centerMsg('🦎 꼬리 캐터펄트!<small>크레인 지름길로!</small>', 1.4); game.shake = 1; break;
      case 'flung': sfx.roar(); toast('으악! 두둥이 튕겨냈다!', 1.8); game.shake = 1.2; break;
      case 'splash': {
        sfx.splash(); splashFx.splash(player.pos.x, 0.3, player.pos.z, 50, 1.2); game.shake = 0.6;
        game.falls = player.falls;
        $('express').classList.add('fail'); $('express').textContent = `🚚 항구 특급 실패 (물에 빠짐 ${player.falls}회)`;
        updateStageInfo();
        if (game.mode === 'stage' && player.falls > game.rules.maxFalls) { stageFail(game.rules.maxFalls === 0 ? '바다에 빠지면 안 되는 단계예요' : `바다에 ${player.falls}번 빠졌어요 (허용 ${game.rules.maxFalls}번)`); break; }
        centerMsg('풍덩! 🌊<small>3초 뒤 ' + (game.lastCp < 0 ? '출발대' : CHECKPOINTS[game.lastCp].name) + '에서 복귀 — 시간은 계속 흘러요</small>', 3);
        break;
      }
      case 'respawn': doRespawn(); break;
      default: break;
    }
  }
  player.events.length = 0;
}

function handleMonsterEvents() {
  const near = player.pos.z > -360 && game.nextCp <= 1;
  for (const e of monster.events) {
    if (e.type === 'splash') { splashFx.splash(e.x, 0.2, e.z, Math.round(10 * e.size), e.size * 0.7); continue; }
    if (e.type !== 'phase' || game.state !== 'racing') continue;
    switch (e.phase) {
      case 'tailWarn': if (near) { warn('⚠ 꼬리 비늘이 일어선다! 등 쪽으로 피하거나 꼬리 끝에서 점프!', 2.6); sfx.warn(); } break;
      case 'tailSwing': sfx.swoosh(); if (near) game.shake = Math.max(game.shake, 0.5); break;
      case 'inhale': if (near) { warn('⚠ 두둥이 숨을 크게 들이쉰다 — 곧 잠수! 등에서 벗어나세요', 3.6); } sfx.breath(); break;
      case 'sink': sfx.splash(); bigSplash(); break;
      case 'rise': sfx.splash(); bigSplash(); break;
      case 'tremble': if (near) { warn('⚠ 앞발이 떨린다! 부두 고리에 와이어를 걸어 탈출!', 2.4); sfx.warn(); } break;
      case 'shake': sfx.roar(); if (near) game.shake = Math.max(game.shake, 0.9); break;
      default: break;
    }
  }
  monster.events.length = 0;
}
function bigSplash() {
  for (let i = 4; i < monster.N; i += 6) splashFx.splash(monster.P[i * 3] + (Math.random() - 0.5) * 16, 0.4, monster.P[i * 3 + 2], 18, 1.6);
}

// ---------- HUD ----------
const mm = $('minimap').getContext('2d');
const MM = { x0: -95, z0: 60, s: 0.32, w: 200, h: 260 };
function mmX(x) { return (x - MM.x0) * MM.s + 6; }
function mmY(z) { return (MM.z0 - z) * MM.s * 0.33 + 4; }
function drawMinimap() {
  const g = mm; const W = MM.w, H = MM.h;
  g.clearRect(0, 0, W, H);
  // 세로로 긴 코스를 보기 좋게: z축은 압축
  const X = (x) => 10 + (x + 90) * (180 / 170);
  const Y = (z) => 8 + (40 - z) * (244 / 760);
  g.fillStyle = 'rgba(210,190,160,0.5)';
  for (const d of STATIC) {
    if (d.t === 'rect') g.fillRect(X(d.x0), Y(d.z1), X(d.x1) - X(d.x0), Y(d.z0) - Y(d.z1));
    else if (d.t === 'ramp') { g.strokeStyle = 'rgba(210,190,160,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(d.a[0]), Y(d.a[2])); g.lineTo(X(d.b[0]), Y(d.b[2])); g.stroke(); }
    else if (d.t === 'cyl' && d.tag === 'islet') { g.beginPath(); g.arc(X(d.x), Y(d.z), d.r * 0.9, 0, Math.PI * 2); g.fill(); }
  }
  g.fillStyle = 'rgba(255,140,90,0.6)'; for (const t of TENTS) g.fillRect(X(t.x - t.w / 2), Y(t.z + t.l / 2), t.w, t.l * 0.32);
  // 괴수
  g.strokeStyle = monster.submerged ? 'rgba(39,211,195,0.25)' : 'rgba(39,211,195,0.9)'; g.lineCap = 'round';
  for (let i = 0; i < monster.N - 1; i += 2) {
    g.lineWidth = Math.max(2, monster.rw[i] * 0.9);
    g.beginPath(); g.moveTo(X(monster.P[i * 3]), Y(monster.P[i * 3 + 2])); g.lineTo(X(monster.P[(i + 2 < monster.N ? i + 2 : i + 1) * 3]), Y(monster.P[(i + 2 < monster.N ? i + 2 : i + 1) * 3 + 2])); g.stroke();
  }
  // 고리
  for (const r of world.rings) { g.fillStyle = r.broken ? '#a33' : '#ffd24a'; g.beginPath(); g.arc(X(r.pos.x), Y(r.pos.z), 2, 0, Math.PI * 2); g.fill(); }
  // 소포
  if (world.parcels) for (const p of world.parcels) { if (p.got) continue; g.fillStyle = '#ff9a3c'; g.strokeStyle = '#fff'; g.lineWidth = 1; g.fillRect(X(p.pos.x) - 3.5, Y(p.pos.z) - 3.5, 7, 7); g.strokeRect(X(p.pos.x) - 3.5, Y(p.pos.z) - 3.5, 7, 7); }
  // 다음 목표
  const c = cpCenter(game.nextCp, _c);
  g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.beginPath(); g.arc(X(c.x), Y(c.z), 6 + Math.sin(game.visualT * 6) * 1.5, 0, Math.PI * 2); g.stroke();
  // 봇
  for (const b of bots) { g.fillStyle = b.state === 'finished' ? '#9ffff3' : '#ff8ad8'; g.beginPath(); g.arc(X(b.pos.x), Y(b.pos.z), 3, 0, Math.PI * 2); g.fill(); }
  // 나
  const px = X(player.pos.x), py = Y(player.pos.z);
  g.save(); g.translate(px, py); g.rotate(-player.yaw); g.fillStyle = '#ffffff'; g.strokeStyle = '#ff6a3a'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2); g.lineTo(-5, 5); g.closePath(); g.fill(); g.stroke(); g.restore();
}
void mmX; void mmY;

function progressScore(cpNext, pos, finishedTime) {
  if (finishedTime !== null && finishedTime !== undefined) return 1e9 - finishedTime;
  const c = cpCenter(cpNext, _a);
  return cpNext * 10000 - Math.hypot(pos.x - c.x, pos.z - c.z);
}
let rankTimer = 0;
function updateHud(dt) {
  if (game.state !== 'racing' && game.state !== 'countdown' && game.state !== 'finished') return;
  const remain = game.rules.timeLimit - game.raceTime;
  $('timer').textContent = fmt(remain);
  $('timer').classList.toggle('low', remain < 30);
  $('elapsed').textContent = '기록 ' + fmt(game.state === 'finished' && game.finishTime ? game.finishTime : game.raceTime);
  $('speed').textContent = Math.round(player.speed * 3.6);
  $('boostBar').firstElementChild.style.width = Math.max(0, Math.min(1, player.boost / 1.6)) * 100 + '%';
  // 조준
  const lock = $('lock');
  if (currentTarget) {
    _proj.copy(currentTarget.pos).project(camera);
    lock.style.left = ((_proj.x + 1) / 2 * window.innerWidth) + 'px';
    lock.style.top = ((1 - _proj.y) / 2 * window.innerHeight) + 'px';
    lock.classList.add('show'); $('crosshair').classList.add('on');
  } else { lock.classList.remove('show'); $('crosshair').classList.remove('on'); }
  $('crosshair').style.display = player.wire ? 'none' : '';
  // 상황 힌트
  if (game.state === 'racing' && player.state === 'ride' && game.hintTimer <= 0) {
    const g = player.ground.monster;
    const nearLight = game.nextCp >= CHECKPOINTS.length && Math.hypot(player.pos.x - FINISH.center[0], player.pos.z - FINISH.center[2]) < 70;
    if (player.wire && player.wire.auto) $('hint').textContent = '자동으로 날아가는 중! 청록 원에 착지해요';
    else if (player.wire) $('hint').textContent = '손을 떼면 청록 원으로 발사!';
    else if (player.assist > 0) $('hint').textContent = '';
    else if (nearLight && currentTarget) $('hint').textContent = 'E 톡! (또는 클릭) 등대 옥상으로 자동 착지';
    else if (g && g.onTail && monster.state.phase === 'tailSwing' && g.tailF > 0.45) $('hint').textContent = '지금 Space! 꼬리 캐터펄트 →';
    else if (currentTarget) $('hint').textContent = 'E 톡! (또는 클릭) → 청록 원으로 자동 비행';
    else $('hint').textContent = '';
    $('hint').classList.toggle('show', !!$('hint').textContent);
  }
  // 순위
  rankTimer -= dt;
  if (game.mode === 'vs' && rankTimer <= 0) {
    rankTimer = 0.25;
    const list = bots.map((b) => ({ name: b.name, score: progressScore(b.cp + 1, b.pos, b.finishTime), fin: b.state === 'finished', me: false }));
    list.push({ name: game.nick, score: progressScore(game.nextCp, player.pos, game.state === 'finished' ? game.finishTime : null), fin: game.state === 'finished' && game.finishTime !== null, me: true });
    list.sort((a, b) => b.score - a.score);
    $('rankBox').innerHTML = list.map((x, i) => `<div class="${x.me ? 'me' : ''} ${x.fin ? 'fin' : ''}"><span>${i + 1}. ${x.name}</span><span>${x.fin ? '🏁' : ''}</span></div>`).join('');
  }
  drawMinimap();
  const fast = player.speed > 30 || player.boost > 0;
  $('speedlines').style.opacity = fast ? Math.min(0.9, (player.speed - 24) / 20 + (player.boost > 0 ? 0.3 : 0)) : 0;
}

function tickTimers(dt) {
  if (game.msgTimer > 0) { game.msgTimer -= dt; if (game.msgTimer <= 0) $('center').classList.remove('show'); }
  if (game.toastTimer > 0) { game.toastTimer -= dt; if (game.toastTimer <= 0) $('toast').classList.remove('show'); }
  if (game.warnTimer > 0) { game.warnTimer -= dt; if (game.warnTimer <= 0) $('warn').classList.remove('show'); }
  if (game.hintTimer > 0) { game.hintTimer -= dt; if (game.hintTimer <= 0) $('hint').classList.remove('show'); }
}

// ---------- 루프 ----------
let last = performance.now();
let crashed = false;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = (now - last) / 1000; last = now;
  if (!(dt > 0)) dt = 0.016; dt = Math.min(dt, 0.05);
  if (crashed) return;
  try {
    frame(dt);
  } catch (e) { crashed = true; showError(e); }
}

function frame(dt) {
  const st = game.state;
  if (!game.paused) game.visualT += dt;
  if (st === 'menu' || st === 'login') {
    game.attractT += dt;
    monster.update(game.attractT % 60 + 5, dt);
    handleMonsterEvents();
  } else if (st === 'countdown' && !game.paused) {
    game.countdown -= dt;
    monster.update(0, dt);
    const n = Math.ceil(game.countdown - 0.5);
    if (n !== game.lastCountShown) {
      game.lastCountShown = n;
      if (n > 0) { centerMsg(String(n), 0.9); sfx.count(n); }
      else { centerMsg('GO!<small>' + (game.mode === 'stage' ? `STAGE ${game.rules.stage}` + (game.rules.parcels.length ? ` · 소포 ${game.rules.parcels.length}개 모으고 ` : ' · ') + '등대 옥상까지!' : '등대 옥상까지 배달!') + '</small>', 1.2); sfx.count(0); }
    }
    if (game.countdown <= 0.5) { game.state = 'racing'; game.acc = 0; for (const b of bots) b.state = 'run'; }
    player.updateVisual(dt, env);
  } else if (st === 'racing' && !game.paused) {
    game.acc += dt;
    let steps = 0;
    while (game.acc >= FIXED && steps < 8 && game.state === 'racing') { simStep(FIXED); game.acc -= FIXED; steps++; }
    if (steps >= 8) game.acc = 0;
    handleMonsterEvents();
    currentTarget = findTarget();
    world.setRingTarget(currentTarget);
    // 와이어 키를 누르고 있으면 고리가 잡히는 순간 자동으로 걸기
    if (input.wire && !player.wire && currentTarget) tryAttach(false);
    // 착지 예정 지점 표시
    const lr = player.wire ? player.wire.ring : (player.assist > 0 ? null : currentTarget);
    world.setLanding(player.state === 'ride' && lr ? lr.exit : null);
    player.updateVisual(dt, env);
    // 보드 불꽃 파티클
    if (player.state === 'ride' && (input.up || player.boost > 0) && Math.random() < 0.9) {
      const back = _a.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
      glowFx.emit(player.pos.x + back.x * 1.3, player.pos.y + 0.35, player.pos.z + back.z * 1.3, back.x * 4 + (Math.random() - 0.5), 0.5, back.z * 4 + (Math.random() - 0.5), 0.35, player.boost > 0 ? 0.5 : 0.3, player.boost > 0 ? 0xffb040 : 0x5ff6ff, 0, 2);
    }
    if (player.state === 'ride' && player.grounded && player.speed > 12 && player.pos.y < 9 && Math.random() < 0.3) {
      splashFx.emit(player.pos.x, player.pos.y + 0.1, player.pos.z, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, 0.5, 0.35, 0xe8dcc8, 4, 1);
    }
  } else if (st === 'finished') {
    game.postT += dt; monster.update(game.raceTime + game.postT, dt);
    handleMonsterEvents();
    for (const b of bots) b.pose(dt, false, 0);
    player.updateVisual(dt, env);
  }
  if (player) player.rider.visible = !(st === 'menu' || st === 'login' || st === 'loading');
  if (st !== 'racing' && world) world.setLanding(null);
  for (const b of bots) b.rider.visible = st !== 'menu';
  world.update(game.visualT, dt, camera.position);
  world.updateMonsterFoam(monster);
  world.updateParcels(game.visualT, monster);
  monster.updateMesh(game.paused ? 0 : dt);
  world.followShadow(st === 'menu' || st === 'login' ? _c.set(0, 0, -170) : player.pos);
  if (!game.paused) { splashFx.update(dt); glowFx.update(dt); }
  if (game.state === 'racing' || game.state === 'countdown') updatePillarPos();
  updateCamera(dt);
  tickTimers(dt);
  updateHud(dt);
  sfx.motion(player.speed, player.boost > 0, !player.grounded, game.state === 'racing' && !game.paused && player.state === 'ride', game.visualT);
  composer.render();
}
function updatePillarPos() { if (game.nextCp === 0) world.pillar.position.copy(cpCenter(0, _c)); }

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h); composer.setSize(w, h); bloom.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (splashFx) { splashFx.resize(h); glowFx.resize(h); }
});

// 디버그/테스트용 핸들 (콘솔에서 확인)
window.__rift = { game, startStage, makeStage, setChapter, get sfx() { return sfx; }, get player() { return player; }, get monster() { return monster; }, get world() { return world; }, colliders, startRace, enterMenu, passCheckpoint, camera, get bots() { return bots; }, simStep, input, FIXED };

boot();
