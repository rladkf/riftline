// 코스 '노을항' 데이터 — 충돌체, 고리, 체크포인트, 봇 경로의 단일 출처
// 좌표계: x=동(+)/서(-), y=위, z=남(+)/북(-). 코스는 북쪽(-z)으로 진행한다.

export const COURSE_ID = 'noeul';
export const COURSE_NAME = '노을항';
export const TIME_LIMIT = 240; // 4분
export const WATER_Y = 0;
export const DECK_Y = 4;

// 시작 위치 (출발대)
export const START = { x: 0, y: DECK_Y, z: 22, yaw: 0 };

// 고리(와이어 앵커). support: 고리를 매단 구조물 꼭대기, exit: 와이어를 놓으면 날아가 착지할 목표 지점
export const RINGS = [
  { id: 'start', p: [0, 17, -14], support: [0, 30, -14], exit: [0, 4, -38] },
  { id: 'quayA', p: [-19, 22, -95], support: [-23, 30, -95], exit: [-28, 4, -112] },
  { id: 'quayB', p: [-19, 22, -135], support: [-23, 30, -135], exit: [-28, 4, -152] },
  { id: 'quayC', p: [-19, 22, -175], support: [-23, 30, -175], exit: [-28, 4, -192] },
  { id: 'market1', p: [-30, 20, -262], support: [-30, 28, -262], exit: [-24, 4, -300] },
  { id: 'market2', p: [-30, 20, -332], support: [-30, 28, -332], exit: [-24, 4, -372] },
  { id: 'craneS', p: [42, 22, -322], support: [42, 34, -322], exit: [50, 24, -349] },
  { id: 'craneN', p: [30, 24, -380], support: [30, 34, -380], exit: [4, 4, -426] },
  { id: 'gap1', p: [30, 18, -500], support: [30, 26, -500], exit: [30, 4, -544] },
  { id: 'gap2', p: [30, 18, -528], support: [30, 26, -528], exit: [30, 4, -544] },
  { id: 'brk', p: [22, 34, -618], support: [22, 44, -618], exit: [12, 22, -648] },
  { id: 'light1', p: [1.5, 56, -684.5], support: [0, 60, -692], exit: [0, 40, -685.5] },
  { id: 'light2', p: [-1.5, 56, -699.5], support: [0, 60, -692], exit: [0, 40, -698.5] },
];

// 체크포인트(관문). center는 통과 판정 평면의 중심, dir은 진행 방향.
// monster:true 이면 괴수 등 위에서 움직인다 (sample 인덱스 비율 s 사용)
export const CHECKPOINTS = [
  { id: 'scale', name: '등비늘 관문', monster: true, s: 0.39, halfWidth: 15, yMin: -4, yMax: 22,
    respawn: { x: 0, z: -150, yaw: 0, monster: true, alt: { x: -24, y: DECK_Y, z: -150, yaw: 0 } } },
  { id: 'sign', name: '시장 간판', center: [0, DECK_Y, -405], dir: [0, 0, -1], halfWidth: 42, yMin: -2, yMax: 45,
    respawn: { x: 0, y: DECK_Y, z: -412, yaw: 0 } },
  { id: 'bell', name: '부두 종탑', center: [30, DECK_Y, -562], dir: [0, 0, -1], halfWidth: 7, yMin: -2, yMax: 9,
    respawn: { x: 30, y: DECK_Y, z: -572, yaw: 0 } },
];
export const FINISH = { name: '등대 옥상', center: [0, 40, -692] };
export const LIGHTHOUSE = { x: 0, z: -692 };

// 부스터 패드 (지면)
export const BOOSTS = [
  { x: 0, z: -34, yaw: 0 },
  { x: -24, z: -240, yaw: 0 },
  { x: -24, z: -318, yaw: 0 },
  { x: 30, z: -482, yaw: 0 },
  { x: 30, z: -514, yaw: 0 },
  { x: 30, z: -584, yaw: 0 },
];

// 꼬리 캐터펄트 착지 목표 (크레인 상판)
export const CATAPULT_TARGET = [50, 24.5, -349];

// --- 정적 충돌체 정의 ---
// rect: {x0,x1,z0,z1,top,bottom}  (축 정렬)
// ramp: {a:[x,y,z], b:[x,y,z], w}   (a→b로 기울어진 판)
// cyl : {x,z,r,top,bottom}
export const STATIC = [
  // 출발 부두 + 도약대
  { t: 'rect', x0: -7, x1: 7, z0: -50, z1: 42, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'pier' },
  { t: 'ramp', a: [0, DECK_Y, -50], b: [0, 7.4, -58.5], w: 10, mat: 'wood', tag: 'ramp' },
  // 서쪽 부두(시장길) — 넓은 길
  { t: 'rect', x0: -78, x1: -17, z0: -398, z1: -64, top: DECK_Y, bottom: -3, mat: 'stone', tag: 'quay' },
  // 광장
  { t: 'rect', x0: -78, x1: 66, z0: -472, z1: -398, top: DECK_Y, bottom: -3, mat: 'stone', tag: 'plaza' },
  // 동쪽 부두(크레인)
  { t: 'rect', x0: 36, x1: 66, z0: -398, z1: -336, top: DECK_Y, bottom: -3, mat: 'stone', tag: 'eastpier' },
  // 크레인 기둥 + 상판
  { t: 'rect', x0: 48, x1: 52, z0: -352, z1: -348, top: 23, bottom: DECK_Y, mat: 'steel', tag: 'crane' },
  { t: 'rect', x0: 44, x1: 56, z0: -356, z1: -342, top: 24, bottom: 23, mat: 'steel', tag: 'cranedeck' },
  // 북쪽 부두 (틈 2개)
  { t: 'rect', x0: 22, x1: 38, z0: -494, z1: -472, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'npier' },
  { t: 'rect', x0: 22, x1: 38, z0: -524, z1: -506, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'npier' },
  { t: 'rect', x0: 22, x1: 38, z0: -596, z1: -533, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'npier' },
  // 종탑 (다리 2개 + 아치 위 몸체)
  { t: 'rect', x0: 18, x1: 24, z0: -568, z1: -556, top: 31, bottom: DECK_Y, mat: 'brick', tag: 'bell' },
  { t: 'rect', x0: 36, x1: 42, z0: -568, z1: -556, top: 31, bottom: DECK_Y, mat: 'brick', tag: 'bell' },
  { t: 'rect', x0: 18, x1: 42, z0: -568, z1: -556, top: 31, bottom: 13, mat: 'brick', tag: 'bell' },
  // 방파제 경사로 + 끝 발판
  { t: 'ramp', a: [30, DECK_Y, -595], b: [14, 22, -641], w: 10, mat: 'stone', tag: 'breakwater' },
  { t: 'rect', x0: 6, x1: 19, z0: -655, z1: -640, top: 22, bottom: -3, mat: 'stone', tag: 'brkpad' },
  // 등대 섬 / 등대
  { t: 'cyl', x: 0, z: -692, r: 17, top: DECK_Y, bottom: -3, mat: 'rock', tag: 'islet' },
  { t: 'cyl', x: 0, z: -692, r: 6, top: 38.6, bottom: DECK_Y, mat: 'lighthouse', tag: 'lighthouse' },
  { t: 'cyl', x: 0, z: -692, r: 9.5, top: 40, bottom: 38.6, mat: 'gallery', tag: 'finish' },
  { t: 'cyl', x: 0, z: -692, r: 3.6, top: 46.5, bottom: 40, mat: 'lantern', tag: 'finish' },
];

// 시장 천막 (튕겨 오르는 지붕)
export const TENTS = [
  { x: -36, z: -232, w: 12, l: 14, color: 0xe2584b },
  { x: -50, z: -252, w: 12, l: 14, color: 0xf2b23a },
  { x: -36, z: -280, w: 12, l: 14, color: 0x3fa7c9 },
  { x: -50, z: -304, w: 12, l: 14, color: 0xe2584b },
  { x: -36, z: -348, w: 12, l: 14, color: 0xf2b23a },
  { x: -50, z: -372, w: 12, l: 14, color: 0x7ac74f },
];
export const TENT_TOP = 9.5;

// 괴수 '두둥' 기본 척추 (머리 끝 → 꼬리 끝). r = 몸통 반지름
export const MONSTER_KEYS = [
  { x: 0, y: 4.0, z: -61, r: 3.2 },
  { x: 0, y: 5.0, z: -72, r: 4.6 },
  { x: 0, y: 6.0, z: -86, r: 5.6 },
  { x: 0, y: 6.6, z: -101, r: 7.2 },
  { x: 0, y: 7.0, z: -122, r: 10.0 },
  { x: 0, y: 7.0, z: -150, r: 11.0 },
  { x: 0, y: 7.0, z: -176, r: 10.6 },
  { x: 0.5, y: 7.0, z: -198, r: 9.6 },
  { x: 6, y: 6.2, z: -222, r: 7.0 },
  { x: 14, y: 5.6, z: -243, r: 5.4 },
  { x: 22, y: 5.2, z: -263, r: 4.2 },
  { x: 31, y: 5.2, z: -283, r: 3.2 },
  { x: 38, y: 5.8, z: -297, r: 2.5 },
  { x: 43, y: 6.8, z: -307, r: 2.0 },
];
export const MONSTER_TAIL_KEY = 8; // 이 키부터 꼬리

// --- 봇 경로 ---
// g: 지면을 따라감, a: 공중 (곡선 보간)
function P(x, y, z, m = 'g', extra) { return Object.assign({ x, y, z, m }, extra || {}); }
const COMMON_START = [
  P(0, DECK_Y, 22), P(0, DECK_Y, -20), P(0, DECK_Y, -46), P(0, 7.4, -58),
  P(0, 6, -64, 'a'), P(0, 0, -80), P(0, 0, -110), P(0, 0, -140), P(0, 0, -152, 'g', { cp: 0 }),
];
const WIDE = [
  P(-3, 0, -170), P(-6, 0, -184), P(-8.5, 0, -192),
  P(-21, DECK_Y + 2.5, -198, 'a'), P(-24, DECK_Y, -206),
  P(-24, DECK_Y, -240), P(-24, DECK_Y, -300), P(-24, DECK_Y, -360), P(-25, DECK_Y, -392),
  P(-16, DECK_Y, -410, 'g', { cp: 1 }),
];
const SHORT = [
  P(1, 0, -180), P(4, 0, -205), P(8, 0, -226), P(15, 0, -245), P(23, 0, -265), P(32, 0, -285), P(40, 0, -301),
  P(46, 20, -320, 'a'), P(50, 24, -342, 'a'), P(50, 24, -348), P(48, 24, -355),
  P(36, 20, -372, 'a'), P(22, 12, -392, 'a'), P(10, DECK_Y, -402, 'a'),
  P(6, DECK_Y, -408, 'g', { cp: 1 }),
];
const COMMON_END = [
  P(12, DECK_Y, -430), P(26, DECK_Y, -462), P(30, DECK_Y, -478), P(30, DECK_Y, -492),
  P(30, 10, -500, 'a'), P(30, DECK_Y, -508, 'a'), P(30, DECK_Y, -521),
  P(30, 9, -528, 'a'), P(30, DECK_Y, -535, 'a'), P(30, DECK_Y, -550),
  P(30, DECK_Y, -564, 'g', { cp: 2 }), P(30, DECK_Y, -590), P(22, 13, -618), P(14, 22, -641), P(12, 22, -650),
  P(8, 38, -664, 'a'), P(4, 50, -676, 'a'), P(2, 44, -684, 'a'), P(1, 40, -688, 'a', { finish: true }),
];
export const BOT_ROUTES = {
  wide: [...COMMON_START, ...WIDE, ...COMMON_END],
  short: [...COMMON_START, ...SHORT, ...COMMON_END],
};
