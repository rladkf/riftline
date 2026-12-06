// 스테이지 1~50: 단계별 규칙(제한 시간, 소포, 고장 난 고리, 물 빠짐 허용, 두둥 난폭도, 라이벌, 바다 날씨)
import { DECK_Y } from './course.js';

export const STAGE_COUNT = 50;

// 10단계씩 바다의 날씨/시간대가 바뀐다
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
    fog: [0xb4bec6, 30, 330], exposure: 1.0,
    water: { deep: 0x15303c, shallow: 0x3d7078, foam: 0xf0f4f5, sun: 0xe6eef2, refl: 0.75 },
    amp: 1.3, storm: 0.4,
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

// 소포 놓을 자리. tier 1=길 위, 2=조금 돌아가야, 3=고리·꼬리를 써야
// pos: 고정 위치(소포 중심) / monster: 두둥 몸 위 (척추 비율 s) / ring: 그 고리에 매달린 소포(와이어를 걸면 획득)
// needs: 이 소포에 필요한 고리(고장 내지 않음)
export const PARCEL_POOL = [
  { id: 'pierEnd', name: '출발 부두 끝', tier: 1, pos: [0, DECK_Y + 1.4, -44], extra: 2 },
  { id: 'plaza', name: '광장 한가운데', tier: 1, pos: [-6, DECK_Y + 1.4, -438], extra: 3 },
  { id: 'npier', name: '북쪽 부두', tier: 1, pos: [30, DECK_Y + 1.4, -486], extra: 2 },
  { id: 'breakRamp', name: '방파제 경사로', tier: 1, pos: [22, 14.4, -618], extra: 2 },
  { id: 'market', name: '시장길', tier: 1, pos: [-24, DECK_Y + 1.4, -252], extra: 6 },
  { id: 'alley', name: '시장 뒷골목', tier: 2, pos: [-50, DECK_Y + 1.4, -160], extra: 9 },
  { id: 'plazaW', name: '광장 서쪽', tier: 2, pos: [-45, DECK_Y + 1.4, -428], extra: 7 },
  { id: 'eastPier', name: '동쪽 부두 끝', tier: 2, pos: [56, DECK_Y + 1.4, -374], extra: 9 },
  { id: 'islet', name: '등대섬 바위', tier: 2, pos: [-11, DECK_Y + 1.4, -694], extra: 8 },
  { id: 'head', name: '두둥 머리 위', tier: 2, monster: 0.1, extra: 8 },
  { id: 'crane', name: '크레인 꼭대기', tier: 3, pos: [50, 25.6, -349], extra: 12, needs: ['craneS'] },
  { id: 'tail', name: '두둥 꼬리 끝', tier: 3, monster: 0.93, extra: 10 },
  { id: 'airMarket', name: '시장 고리', tier: 3, ring: 'market1', extra: 7, needs: ['market1'] },
  { id: 'airCrane', name: '크레인 고리', tier: 3, ring: 'craneN', extra: 10, needs: ['craneN'] },
  { id: 'airGap', name: '부두 틈 고리', tier: 3, ring: 'gap1', extra: 3, needs: ['gap1'] },
  { id: 'airBreak', name: '방파제 고리', tier: 3, ring: 'brk', extra: 4, needs: ['brk'] },
];

// 고장 낼 수 있는 고리 (등대 고리 light1은 완주에 필요해서 제외)
const BREAKABLE = ['start', 'quayA', 'quayB', 'quayC', 'market1', 'market2', 'craneS', 'craneN', 'gap1', 'gap2', 'brk', 'light2'];

const BASE_TIME = 45; // 숙련자의 기본 코스 기준 시간(초)

function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function pick(r, arr, n) { const a = arr.slice(); const out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(r() * a.length), 1)[0]); return out; }

export function chapterOf(n) { return Math.min(CHAPTERS.length - 1, Math.floor((Math.max(1, n) - 1) / 10)); }

// 단계 n의 규칙
export function makeStage(n) {
  n = Math.max(1, Math.min(STAGE_COUNT, n | 0));
  const f = (n - 1) / (STAGE_COUNT - 1);
  const r = rng(n * 97 + 13);
  const ch = chapterOf(n);
  const inCh = ((n - 1) % 10) / 9;
  const rival = n % 5 === 0;

  // 소포
  let parcels = [];
  if (!rival) {
    const count = n <= 3 ? 0 : n <= 9 ? 1 + (n >= 7 ? 1 : 0) : n <= 19 ? 2 + (n >= 15 ? 1 : 0) : n <= 29 ? 3 + (n >= 25 ? 1 : 0) : n <= 39 ? 4 + (n >= 35 ? 1 : 0) : 5 + (n >= 44 ? 1 : 0) + (n >= 48 ? 1 : 0);
    const t3 = n < 22 ? 0 : n < 30 ? 1 : n < 40 ? 2 : n < 46 ? 3 : 4;
    const t2 = n < 10 ? 0 : Math.min(count - t3, n < 20 ? 1 : n < 30 ? 2 : 3);
    const t1 = Math.max(0, count - t2 - t3);
    parcels = [
      ...pick(r, PARCEL_POOL.filter((p) => p.tier === 1), t1),
      ...pick(r, PARCEL_POOL.filter((p) => p.tier === 2), t2),
      ...pick(r, PARCEL_POOL.filter((p) => p.tier === 3), t3),
    ];
  }

  // 고장 난 고리 (소포에 필요한 고리는 남김, 부두 고리는 적어도 하나 남김)
  const brokenN = n < 12 ? 0 : n < 24 ? 1 : n < 36 ? 2 : n < 45 ? 3 : 4;
  const needed = new Set(parcels.flatMap((p) => p.needs || []));
  let cand = BREAKABLE.filter((id) => !needed.has(id));
  const broken = [];
  while (broken.length < brokenN && cand.length) {
    const id = cand.splice(Math.floor(r() * cand.length), 1)[0];
    if (id.startsWith('quay') && broken.filter((b) => b.startsWith('quay')).length >= 2) continue;
    broken.push(id);
  }

  // 시간: 여유 배율이 3.2 → 1.3으로 줄어든다
  const extra = parcels.reduce((a, p) => a + p.extra, 0);
  const slack = 3.2 - 1.9 * Math.pow(f, 0.8);
  const par = BASE_TIME + extra + broken.length * 2;
  const timeLimit = rival ? 240 : Math.min(240, Math.round(par * slack));
  const goal = Math.round(par * Math.max(1.15, slack * 0.55));

  const maxFalls = n <= 9 ? Infinity : n <= 19 ? 6 : n <= 29 ? 4 : n <= 39 ? 3 : n <= 47 ? 2 : n <= 49 ? 1 : 0;

  const monster = {
    firstTail: 7 - 3 * f, tailEvery: 14.5 - 6.5 * f,
    firstDive: 48 - 22 * f, diveEvery: 74 - 32 * f,
  };

  const rivalInfo = rival ? {
    count: Math.min(5, 1 + Math.floor(n / 10)),
    diff: n < 15 ? 'easy' : n < 35 ? 'normal' : 'hard',
    speedMul: n < 15 ? 0.9 + n * 0.01 : n < 35 ? 0.9 + (n - 15) * 0.005 : 0.92 + (n - 35) * 0.0055,
    needPlace: 1,
  } : null;

  return {
    stage: n, chapter: ch, chapterName: CHAPTERS[ch].name,
    title: rival ? `라이벌전 — ${CHAPTERS[ch].name}` : `${CHAPTERS[ch].name} ${((n - 1) % 10) + 1}`,
    timeLimit, goal, parcels, broken, maxFalls, monster, rival: rivalInfo,
    amp: CHAPTERS[ch].amp * (1 + 0.18 * inCh),
  };
}

// 기록전·대전(자유 모드) 규칙: 예전과 같은 노을 바다, 4분
export function freeRules() {
  return {
    stage: 0, chapter: 0, chapterName: CHAPTERS[0].name, title: '자유 주행', timeLimit: 240, goal: null,
    parcels: [], broken: [], maxFalls: Infinity, rival: null, amp: 1,
    monster: { firstTail: 7, tailEvery: 14.5, firstDive: 48, diveEvery: 74 },
  };
}

// 별: 1 = 클리어, 2 = 목표 시간 안, 3 = 목표 시간 안 + 한 번도 안 빠짐
export function starsFor(rules, time, falls) {
  let s = 1;
  if (rules.goal && time <= rules.goal) s = 2;
  if (s === 2 && falls === 0) s = 3;
  return s;
}

// 단계 설명 (브리핑 화면용)
export function describeStage(rules) {
  const L = [];
  if (rules.rival) L.push(`🏁 라이벌 ${rules.rival.count}명과 경주 — <b>1등</b>으로 도착해야 클리어`);
  else L.push(`⏱ 제한 시간 <b>${Math.floor(rules.timeLimit / 60)}분 ${String(rules.timeLimit % 60).padStart(2, '0')}초</b> · 목표 ${rules.goal}초`);
  if (rules.parcels.length) L.push(`📦 소포 <b>${rules.parcels.length}개</b>를 모두 모은 뒤 등대에 착지 (${rules.parcels.map((p) => p.name).join(', ')})`);
  if (rules.broken.length) L.push(`🔧 고장 난 고리 <b>${rules.broken.length}개</b> — 빨간 고리는 와이어가 안 걸려요`);
  L.push(rules.maxFalls === Infinity ? '🌊 바다에 빠져도 다시 도전 가능' : rules.maxFalls === 0 ? '🌊 <b>바다에 한 번이라도 빠지면 실패!</b>' : `🌊 바다에 <b>${rules.maxFalls}번</b>까지만 빠질 수 있어요`);
  const m = rules.monster;
  L.push(`🦎 두둥: 꼬리 휘두르기 ${m.tailEvery.toFixed(1)}초마다 · 첫 잠수 ${Math.round(m.firstDive)}초`);
  return L;
}
