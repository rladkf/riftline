// 스테이지 1~60 — 6개 바다(챕터) × 10단계. 단계마다 루트·장애물·바나나·추격자·퀴즈가 달라진다
import { DECK_Y } from './course.js?v=11';
import { BARRICADE_POOL, BANANA_POOL } from './extras.js?v=11';
import { speedFactor } from './speed.js?v=11';
import { getLayout, LAYOUT_IDS } from './layouts.js?v=11';

export const STAGE_COUNT = 60;

export const CHAPTERS = [
  {
    id: 'sunset', name: '노을 바다', icon: '🌅',
    sky: { top: 0x232a5c, mid: 0xb4577a, hor: 0xffa45e, bottom: 0x3c3150, glow: 0xff8c40, band: 0.25, stars: 0 },
    sunDir: [-0.5, 0.16, -0.85], sun: [0xffb27a, 2.6], hemi: [0xffc7a8, 0x30406a, 0.55], fill: [0x7f8fff, 0.35],
    fog: [0xe4927a, 220, 1500], exposure: 1.0,
    water: { deep: 0x072a40, shallow: 0x1b8a95, foam: 0xfff4e6, sun: 0xffc890, refl: 0.85 },
    amp: 1.0, storm: 0.15,
  },
  {
    id: 'chinatown', name: '차이나타운 항구', icon: '🏮',
    sky: { top: 0x2a0f2e, mid: 0x9a2b3c, hor: 0xffb25a, bottom: 0x3a1a2a, glow: 0xff7040, band: 0.35, stars: 0 },
    sunDir: [-0.55, 0.12, -0.83], sun: [0xffa070, 2.4], hemi: [0xffb8a0, 0x402030, 0.62], fill: [0xff8fa0, 0.3],
    fog: [0xd0705a, 220, 1400], exposure: 1.0,
    water: { deep: 0x1a1830, shallow: 0x2a8088, foam: 0xfff0e0, sun: 0xffb080, refl: 0.85 },
    amp: 1.05, storm: 0.2, chinatown: true, quiz: true,
  },
  {
    id: 'noon', name: '한낮 바다', icon: '☀️',
    sky: { top: 0x1f5fc8, mid: 0x5aa6f5, hor: 0xd6ecff, bottom: 0x5b86b0, glow: 0xfff2d0, band: 0.0, stars: 0 },
    sunDir: [-0.3, 0.78, -0.55], sun: [0xfff3df, 2.9], hemi: [0xd8ecff, 0x56684e, 0.8], fill: [0xbfd8ff, 0.3],
    fog: [0xc6e2ff, 260, 1700], exposure: 0.95,
    water: { deep: 0x02385e, shallow: 0x10a7b8, foam: 0xffffff, sun: 0xfff8ea, refl: 0.7 },
    amp: 1.1, storm: 0.2,
  },
  {
    id: 'mist', name: '안개 바다', icon: '🌫️',
    sky: { top: 0x7d8c98, mid: 0xa3afb8, hor: 0xc8d0d5, bottom: 0x76818a, glow: 0xf2f4f0, band: 0.0, stars: 0 },
    sunDir: [0.3, 0.35, -0.8], sun: [0xe8eef4, 1.5], hemi: [0xe2e8ee, 0x56606a, 0.95], fill: [0xc0ccd8, 0.3],
    fog: [0xb4bec6, 40, 360], exposure: 1.0,
    water: { deep: 0x15303c, shallow: 0x3d7078, foam: 0xf0f4f5, sun: 0xe6eef2, refl: 0.75 },
    amp: 1.3, storm: 0.4, mist: true,
  },
  {
    id: 'night', name: '밤바다', icon: '🌙',
    sky: { top: 0x02040c, mid: 0x0a1430, hor: 0x23365e, bottom: 0x04070f, glow: 0x9db4ff, band: 0.0, stars: 1 },
    sunDir: [0.4, 0.45, -0.8], sun: [0xa6bcff, 1.1], hemi: [0x5f74b8, 0x10141f, 0.6], fill: [0x4a5a90, 0.3],
    fog: [0x0c1630, 120, 900], exposure: 1.15,
    water: { deep: 0x010810, shallow: 0x0b3a50, foam: 0xc4d8ff, sun: 0xd8e4ff, refl: 0.9 },
    amp: 1.5, storm: 0.5, night: true,
  },
  {
    id: 'storm', name: '폭풍 바다', icon: '⛈️',
    sky: { top: 0x161b22, mid: 0x2a3139, hor: 0x46525c, bottom: 0x171b20, glow: 0xb0bcc6, band: 0.0, stars: 0 },
    sunDir: [0.2, 0.5, -0.8], sun: [0xb8c4cc, 1.0], hemi: [0x8f9aa5, 0x20242a, 0.75], fill: [0x6c7c8c, 0.3],
    fog: [0x36404a, 60, 560], exposure: 1.05,
    water: { deep: 0x03161a, shallow: 0x22504f, foam: 0xeef3f4, sun: 0xd0dade, refl: 0.8 },
    amp: 2.1, storm: 1.0, rain: true, lightning: true,
  },
];
export const MAPS = CHAPTERS.map((c, i) => ({ id: c.id, name: c.name, icon: c.icon, idx: i }));
export function chapterIndexById(id) { const i = CHAPTERS.findIndex((c) => c.id === id); return i < 0 ? 0 : i; }

// L: 이 조각이 놓일 수 있는 코스 (없으면 모든 코스)
const CL = ['classic'], ALL = null;
export const SHARD_POOL = [
  { id: 'pierEnd', name: '출발 부두 끝', tier: 1, pos: [0, DECK_Y + 1.6, -44], extra: 2, L: ['classic', 'west', 'zigzag'] },
  { id: 'plaza', name: '광장 한가운데', tier: 1, pos: [-6, DECK_Y + 1.6, -438], extra: 3, L: ['classic', 'west', 'east', 'zigzag'] },
  { id: 'npier', name: '북쪽 부두', tier: 1, pos: [30, DECK_Y + 1.6, -486], extra: 2, L: ['classic', 'east', 'grand'] },
  { id: 'breakRamp', name: '방파제 경사로', tier: 1, pos: [22, 14.6, -618], extra: 2, L: ['classic', 'east', 'zigzag'] },
  { id: 'market', name: '시장길', tier: 1, pos: [-24, DECK_Y + 1.6, -252], extra: 6, L: ['classic', 'west', 'zigzag'] },
  { id: 'westWalk', name: '서쪽 산책로', tier: 1, pos: [-24, DECK_Y + 1.6, -46], extra: 2, L: ['west'] },
  { id: 'eastIslet', name: '갈매기 바위섬', tier: 1, pos: [45, DECK_Y + 1.6, -96], extra: 2, L: ['east', 'grand'] },
  { id: 'islet2', name: '작은 바위섬', tier: 1, pos: [50, DECK_Y + 1.6, -215], extra: 2, L: ['east', 'grand'] },
  { id: 'nwDyke', name: '서쪽 방파제', tier: 1, pos: [-66, DECK_Y + 1.6, -562], extra: 2, L: ['west', 'zigzag'] },
  { id: 'northDyke', name: '북쪽 둑길', tier: 1, pos: [-8, DECK_Y + 1.6, -598], extra: 2, L: ['zigzag', 'grand'] },
  { id: 'bridge', name: '부교 위', tier: 1, pos: [-6, DECK_Y + 1.6, -368], extra: 2, L: ['zigzag'] },
  { id: 'alley', name: '시장 뒷골목', tier: 2, pos: [-50, DECK_Y + 1.6, -160], extra: 9, L: ['classic', 'west', 'zigzag'] },
  { id: 'plazaW', name: '광장 서쪽', tier: 2, pos: [-45, DECK_Y + 1.6, -428], extra: 7, L: ['classic', 'west', 'zigzag'] },
  { id: 'eastPier', name: '동쪽 부두 끝', tier: 2, pos: [56, DECK_Y + 1.6, -374], extra: 9, L: ['classic', 'zigzag', 'grand', 'east'] },
  { id: 'islet', name: '등대섬 바위', tier: 2, pos: [-11, DECK_Y + 1.6, -694], extra: 8, L: ALL },
  { id: 'head', name: '두둥 머리 위', tier: 2, monster: 0.1, extra: 8, L: ['classic', 'zigzag'] },
  { id: 'ferry', name: '유람선 갑판', tier: 2, pos: [3, 4.8, -332], extra: 9, L: CL },
  { id: 'outer', name: '외항 바깥길', tier: 2, pos: [95, DECK_Y + 1.6, -250], extra: 4, L: ['east', 'grand'] },
  { id: 'westPadS', name: '등대 서쪽 발판', tier: 2, pos: [-28, 23.6, -660], extra: 4, L: ['west', 'grand'] },
  { id: 'paifang', name: '패루 아래', tier: 2, pos: [-47, DECK_Y + 1.6, -100], extra: 4, L: ['west'] },
  { id: 'crane', name: '크레인 꼭대기', tier: 3, pos: [50, 25.8, -349], extra: 12, needs: ['craneS'], L: ['classic', 'east'] },
  { id: 'tail', name: '두둥 꼬리 끝', tier: 3, monster: 0.93, extra: 10, L: ['classic', 'zigzag'] },
  { id: 'airMarket', name: '시장 고리', tier: 3, ring: 'market1', extra: 7, needs: ['market1'], L: ['classic', 'west', 'zigzag'] },
  { id: 'airCrane', name: '크레인 고리', tier: 3, ring: 'craneN', extra: 10, needs: ['craneN'], L: ['classic', 'east'] },
  { id: 'airGap', name: '부두 틈 고리', tier: 3, ring: 'gap1', extra: 3, needs: ['gap1'], L: ['classic', 'east', 'grand'] },
  { id: 'airBreak', name: '방파제 고리', tier: 3, ring: 'brk', extra: 4, needs: ['brk'], L: ['classic', 'east', 'zigzag'] },
  { id: 'airEast', name: '징검다리 고리', tier: 3, ring: 'eastHop', extra: 3, needs: ['eastHop'], L: ['east', 'grand'] },
  { id: 'airOuter', name: '바깥길 고리', tier: 3, ring: 'outerHop', extra: 3, needs: ['outerHop'], L: ['east', 'grand'] },
  { id: 'airBridge', name: '부교 고리', tier: 3, ring: 'bridgeHop', extra: 3, needs: ['bridgeHop'], L: ['zigzag'] },
  { id: 'airNw', name: '서쪽 방파제 고리', tier: 3, ring: 'nwHop', extra: 3, needs: ['nwHop'], L: ['west', 'zigzag'] },
];
export function shardPoolFor(layout) { return SHARD_POOL.filter((p) => !p.L || p.L.includes(layout)); }

// 코스에 맞는 조각을 단계(tier)별로 고르고, 모자라면 같은 코스의 다른 조각으로 채운다
function pickShards(r, layout, t1, t2, t3) {
  const pool = shardPoolFor(layout);
  const out = [
    ...pick(r, pool.filter((p) => p.tier === 1), t1),
    ...pick(r, pool.filter((p) => p.tier === 2), t2),
    ...pick(r, pool.filter((p) => p.tier === 3), t3),
  ];
  const want = t1 + t2 + t3;
  if (out.length < want) out.push(...pick(r, pool.filter((p) => !out.includes(p)), want - out.length));
  return out;
}

const BREAKABLE = ['start', 'quayA', 'quayB', 'quayC', 'market1', 'market2', 'craneS', 'craneN', 'gap1', 'gap2', 'brk', 'light2'];
const BASE_TIME = 45;

function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function pick(r, arr, n) { const a = arr.slice(); const out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(r() * a.length), 1)[0]); return out; }

export function chapterOf(n) { return Math.min(CHAPTERS.length - 1, Math.floor((Math.max(1, n) - 1) / 10)); }

function monsterFor(f) { return { firstTail: 7 - 3 * f, tailEvery: 14.5 - 6.5 * f, firstDive: 48 - 22 * f, diveEvery: 74 - 32 * f }; }

export function makeStage(n) {
  n = Math.max(1, Math.min(STAGE_COUNT, n | 0));
  const f = (n - 1) / (STAGE_COUNT - 1);
  const sf = speedFactor();
  const r = rng(n * 97 + 13);
  const ch = chapterOf(n); const C = CHAPTERS[ch];
  const local = ((n - 1) % 10) + 1; const inCh = (local - 1) / 9;
  const rival = n % 5 === 0;
  const ROUTES = ['classic', 'market', 'crane'];
  // 🛣 단계마다 코스가 바뀐다 (각 바다의 1단계와 맨 처음 두 단계는 익숙한 클래식)
  const layout = n < 3 || local === 1 ? 'classic' : LAYOUT_IDS[(n * 2 + ch) % LAYOUT_IDS.length];
  const LY = getLayout(layout);
  const route = layout !== 'classic' || n < 3 || local === 1 ? 'classic' : ROUTES[(n * 5 + ch) % 3];

  let shards = [];
  if (!rival) {
    const count = n <= 3 ? 0 : Math.min(7, 1 + Math.floor((n - 4) / 8));
    const t3 = n < 26 ? 0 : Math.min(4, 1 + Math.floor((n - 26) / 9), count);
    const t2 = n < 12 ? 0 : Math.min(count - t3, 1 + Math.floor((n - 12) / 16));
    const t1 = Math.max(0, count - t2 - t3);
    shards = pickShards(r, layout, t1, t2, t3);
  }

  const needed = new Set(shards.flatMap((p) => p.needs || []));
  if (route === 'crane' || layout === 'east') needed.add('craneS');
  const brokenN = n < 14 ? 0 : Math.min(4, Math.floor((n - 6) / 12));
  const cand = BREAKABLE.filter((id) => !needed.has(id));
  const broken = [];
  while (broken.length < brokenN && cand.length) {
    const id = cand.splice(Math.floor(r() * cand.length), 1)[0];
    if (id.startsWith('quay') && broken.filter((b) => b.startsWith('quay')).length >= 2) continue;
    broken.push(id);
  }

  const barricades = n < 6 ? [] : pick(r, BARRICADE_POOL, Math.min(6, Math.floor((n - 2) / 8)));
  const bananas = n < 8 ? [] : pick(r, BANANA_POOL, Math.min(8, Math.floor((n - 4) / 6)));
  const chaser = !rival && n >= 7 && (local >= 7 || ch >= 4);
  const quiz = !!C.quiz;

  const extra = shards.reduce((a, p) => a + p.extra, 0) + broken.length * 2 + barricades.length * 1.5
    + (route === 'crane' ? 6 : route === 'market' ? 4 : 0) + (quiz ? 10 : 0);
  const slack = 3.2 - 1.9 * Math.pow(f, 0.8);
  const par = BASE_TIME * LY.par + extra;
  const timeLimit = rival ? Math.round(Math.min(330, 240 * Math.max(1, LY.par * 0.85))) : Math.round(Math.min(300, par * slack) / sf);
  const goal = Math.round(par * Math.max(1.15, slack * 0.55) / sf);
  const maxFalls = n <= 11 ? Infinity : n <= 23 ? 6 : n <= 35 ? 4 : n <= 47 ? 3 : n <= 55 ? 2 : n <= 59 ? 1 : 0;

  const rivalInfo = rival ? {
    count: Math.min(5, 1 + Math.floor(n / 12)),
    diff: n < 18 ? 'easy' : n < 42 ? 'normal' : 'hard',
    speedMul: n < 18 ? 0.9 + n * 0.008 : n < 42 ? 0.9 + (n - 18) * 0.004 : 0.92 + (n - 42) * 0.005,
    needPlace: 1,
  } : null;

  return {
    stage: n, chapter: ch, chapterName: C.name,
    title: rival ? '라이벌전 — ' + C.name : C.name + ' ' + local,
    timeLimit, goal, shards, broken, barricades, bananas, items: true,
    chaser, chaserSpeed: 13 + 7 * f, chaserAccel: 0.1 + 0.12 * f,
    quiz, buns: !!C.chinatown, route, layout, maxFalls, monster: monsterFor(f), rival: rivalInfo,
    amp: C.amp * (1 + 0.18 * inCh), endless: false, shardsOptional: false,
  };
}

// opts: { layout, seed, chaser, noBananas, bonusShards }
// 기록전·컴퓨터 대전·온라인에는 ✨보너스 조각 3개 — 모으면 🔥니트로 +1 (완주에 꼭 필요하지는 않아요)
export function freeRules(chIdx = 0, opts = {}) {
  const C = CHAPTERS[chIdx] || CHAPTERS[0];
  const layout = opts.layout || 'classic';
  const LY = getLayout(layout);
  const r = rng(opts.seed !== undefined ? opts.seed : Date.now() % 100000);
  const shards = opts.bonusShards === false ? [] : pickShards(r, layout, 2, 1, 0);
  return {
    stage: 0, chapter: chIdx, chapterName: C.name, title: '자유 주행', timeLimit: Math.round(Math.min(360, 240 * Math.max(1, LY.par * 0.85))), goal: null,
    shards, shardsOptional: true, broken: [], barricades: [], bananas: opts.noBananas ? [] : pick(r, BANANA_POOL, 3), items: true,
    chaser: !!opts.chaser, chaserSpeed: 15, chaserAccel: 0.15, layout,
    quiz: !!C.quiz, buns: !!C.chinatown, route: 'classic', maxFalls: Infinity, rival: null, amp: C.amp,
    monster: { firstTail: 7, tailEvery: 14.5, firstDive: 48, diveEvery: 74 }, endless: false,
  };
}

export function endlessRules(chIdx = 0) {
  const R = freeRules(chIdx, { layout: 'classic', bonusShards: false });
  return Object.assign(R, {
    title: '끝없는 파도', timeLimit: Infinity, endless: true, chaser: true, chaserSpeed: 13, chaserAccel: 0.06,
    bananas: pick(rng(7), BANANA_POOL, 4), shardsOptional: true,
  });
}

export function starsFor(rules, time, falls) {
  let s = 1;
  if (rules.goal && time <= rules.goal) s = 2;
  if (s === 2 && falls === 0) s = 3;
  return s;
}

export function describeStage(R) {
  const L = [];
  if (R.rival) L.push('🏁 라이벌 ' + R.rival.count + '명과 경주 — <b>1등</b>으로 도착해야 클리어');
  else L.push('⏱ 제한 시간 <b>' + Math.floor(R.timeLimit / 60) + '분 ' + String(R.timeLimit % 60).padStart(2, '0') + '초</b> · 목표 ' + R.goal + '초');
  const LY = getLayout(R.layout);
  L.push(`🛣 코스: <b>${LY.icon} ${LY.name}</b> — ${LY.desc}`);
  if (R.route === 'market') L.push('🛣 루트: <b>시장 골목 관문</b>을 꼭 지나야 해요 (꼬리 지름길은 안 돼요!)');
  if (R.route === 'crane') L.push('🏗 루트: <b>크레인 관문</b>(크레인 꼭대기)에 올라가야 해요 — 고리나 꼬리 캐터펄트로!');
  if (R.shards.length) L.push('✨ <b>등불 조각 ' + R.shards.length + '개를 모두</b> 모아야 등대에 불이 켜져요 (꼭 필요! 못 모으면 등대에 내려도 클리어 안 돼요) — ' + R.shards.map((p) => p.name).join(', '));
  else if (!R.rival) L.push('✨ 이 단계는 등불 조각 없이 관문만 지나 등대 옥상에 착지하면 클리어!');
  if (R.broken.length) L.push('🔧 고장 난 고리 <b>' + R.broken.length + '개</b> — 빨간 고리는 와이어가 안 걸려요');
  if (R.barricades.length) L.push('🚧 바리케이드 <b>' + R.barricades.length + '개</b> — 점프로 넘어요');
  if (R.bananas.length) L.push('🍌 바나나 껍질 <b>' + R.bananas.length + '개</b> — 밟으면 미끄러져요');
  if (R.chaser) L.push('👻 <b>먹구름 유령</b>이 가끔 나타나 쫓아와요! 잡혀 얼면 Space 연타로 탈출');
  if (R.quiz) L.push('🏮 차이나타운 상인이 <b>중국어</b>로 말을 걸어요 — 뜻을 맞히면 부스터! · 🍜짜장 파워 아이템 등장');
  if (R.buns) L.push('🥯 굴러오는 <b>공갈빵</b>을 피하세요!');
  L.push(R.maxFalls === Infinity ? '🌊 바다에 몇 번 빠져도 괜찮은 단계예요 (배 위로 피하면 안전!)' : (R.maxFalls === 0 ? '🌊 <b>바다에 한 번이라도 빠지면 실패!</b>' : '🌊 바다에 <b>' + R.maxFalls + '번</b>까지만 빠질 수 있어요 (넘으면 실패)'));
  L.push('🦎 두둥: 꼬리 휘두르기 ' + R.monster.tailEvery.toFixed(1) + '초마다 · 첫 잠수 ' + Math.round(R.monster.firstDive) + '초');
  L.push('🚀 처음엔 천천히! 부스터 패드 · 🔥니트로 · ❓아이템으로 빨라져요');
  return L;
}
