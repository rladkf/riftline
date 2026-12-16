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
  // 새 코스용 고리
  { id: 'lightW', p: [-11, 48, -688], support: [0, 60, -692], exit: [-4, 40, -690] },
  { id: 'eastHop', p: [45, 20, -108], support: [45, 30, -108], exit: [45, 4, -128] },
  { id: 'outerHop', p: [95, 20, -262], support: [95, 30, -262], exit: [95, 4, -285] },
  { id: 'bridgeHop', p: [9, 18, -368], support: [9, 28, -368], exit: [22, 4, -368] },
  { id: 'nwHop', p: [-66, 18, -526], support: [-66, 28, -526], exit: [-66, 4, -545] },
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
  // 새 길 위의 부스터
  { x: -24, z: -52, yaw: 0 },
  { x: 45, z: -136, yaw: 0 },
  { x: 45, z: -185, yaw: 0 },
  { x: 95, z: -290, yaw: 0 },
  { x: -66, z: -496, yaw: 0 },
  { x: -66, z: -575, yaw: 0 },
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

  // ===== 새 길 (여러 코스가 함께 쓰는 길) =====
  // 서쪽 산책로: 출발 부두 → 차이나타운 거리(서쪽 부두)
  { t: 'rect', x0: -30, x1: -7, z0: -44, z1: -34, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  { t: 'rect', x0: -30, x1: -18, z0: -66, z1: -34, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  // 동쪽 부잔교 + 징검다리 섬 (틈은 7m — 점프로 건너요)
  { t: 'rect', x0: 7, x1: 50, z0: -30, z1: -20, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  { t: 'rect', x0: 40, x1: 50, z0: -70, z1: -20, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  { t: 'cyl', x: 45, z: -90, r: 13, top: DECK_Y, bottom: -3, mat: 'rock', tag: 'islet' },
  { t: 'rect', x0: 40, x1: 50, z0: -150, z1: -110, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  { t: 'rect', x0: 40, x1: 50, z0: -199, z1: -157, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  { t: 'cyl', x: 50, z: -215, r: 9, top: DECK_Y, bottom: -3, mat: 'rock', tag: 'islet' },
  // 외항 바깥길 (두둥 꼬리가 닿지 않는 먼 바다)
  { t: 'rect', x0: 56, x1: 100, z0: -222, z1: -212, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  { t: 'rect', x0: 90, x1: 100, z0: -258, z1: -212, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  { t: 'rect', x0: 90, x1: 100, z0: -304, z1: -265, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  // 부교: 서쪽 부두 ↔ 동쪽 부두 (가운데 6m 틈)
  { t: 'rect', x0: -19, x1: 6, z0: -372, z1: -364, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  { t: 'rect', x0: 12, x1: 38, z0: -372, z1: -364, top: DECK_Y, bottom: -3, mat: 'wood', tag: 'walk' },
  // 서쪽 방파제 (광장 → 북쪽) + 북쪽 둑길 (→ 등대 방파제)
  { t: 'rect', x0: -72, x1: -60, z0: -522, z1: -468, top: DECK_Y, bottom: -3, mat: 'stone', tag: 'quay2' },
  { t: 'rect', x0: -72, x1: -60, z0: -604, z1: -529, top: DECK_Y, bottom: -3, mat: 'stone', tag: 'quay2' },
  { t: 'rect', x0: -72, x1: -26, z0: -604, z1: -592, top: DECK_Y, bottom: -3, mat: 'stone', tag: 'quay2' },
  { t: 'rect', x0: -19, x1: 24, z0: -604, z1: -592, top: DECK_Y, bottom: -3, mat: 'stone', tag: 'quay2' },
  // 등대 서쪽 계단(경사로) + 발판
  { t: 'ramp', a: [-40, DECK_Y, -600], b: [-28, 22, -650], w: 10, mat: 'stone', tag: 'breakwater' },
  { t: 'rect', x0: -35, x1: -21, z0: -664, z1: -648, top: 22, bottom: -3, mat: 'stone', tag: 'brkpad' },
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
// g: 지면을 따라감, a: 공중 (곡선 보간) · cp: 이 점을 지나면 그 관문(id)을 통과한 것으로 친다
function P(x, y, z, m = 'g', extra) { return Object.assign({ x, y, z, m }, extra || {}); }
const COMMON_START = [
  P(0, DECK_Y, 22), P(0, DECK_Y, -20), P(0, DECK_Y, -46), P(0, 7.4, -58),
  P(0, 6, -64, 'a'), P(0, 0, -80), P(0, 0, -110), P(0, 0, -140), P(0, 0, -152, 'g', { cp: 'scale' }),
];
const WIDE = [
  P(-3, 0, -170), P(-6, 0, -184), P(-8.5, 0, -192),
  P(-21, DECK_Y + 2.5, -198, 'a'), P(-24, DECK_Y, -206),
  P(-24, DECK_Y, -240), P(-24, DECK_Y, -300, 'g', { cp: 'marketGate' }), P(-24, DECK_Y, -360), P(-25, DECK_Y, -392),
  P(-16, DECK_Y, -410, 'g', { cp: 'sign' }),
];
const SHORT = [
  P(1, 0, -180), P(4, 0, -205), P(8, 0, -226), P(15, 0, -245), P(23, 0, -265), P(32, 0, -285), P(40, 0, -301),
  P(46, 20, -320, 'a'), P(50, 24, -342, 'a'), P(50, 24, -348, 'g', { cp: 'craneGate' }), P(48, 24, -355),
  P(36, 20, -372, 'a'), P(22, 12, -392, 'a'), P(10, DECK_Y, -402, 'a'),
  P(6, DECK_Y, -408, 'g', { cp: 'sign' }),
];
const NORTH_PIER = [
  P(12, DECK_Y, -430), P(26, DECK_Y, -462), P(30, DECK_Y, -478), P(30, DECK_Y, -492),
  P(30, 10, -500, 'a'), P(30, DECK_Y, -508, 'a'), P(30, DECK_Y, -521),
  P(30, 9, -528, 'a'), P(30, DECK_Y, -535, 'a'), P(30, DECK_Y, -550),
  P(30, DECK_Y, -564, 'g', { cp: 'bell' }),
];
const EAST_FINISH = [
  P(30, DECK_Y, -590), P(22, 13, -618), P(14, 22, -641), P(12, 22, -650, 'g', { cp: 'brkTop' }),
  P(8, 38, -664, 'a'), P(4, 50, -676, 'a'), P(2, 44, -684, 'a'), P(1, 40, -688, 'a', { finish: true }),
];
const WEST_FINISH = [
  P(-40, DECK_Y, -601), P(-34, 13, -625), P(-28, 22, -650), P(-28, 22, -656, 'g', { cp: 'westPad' }),
  P(-20, 36, -668, 'a'), P(-12, 48, -679, 'a'), P(-5, 43, -687, 'a'), P(-2, 40, -690, 'a', { finish: true }),
];
const COMMON_END = [...NORTH_PIER, ...EAST_FINISH];
// 동쪽 부잔교 → 징검다리 섬 → 외항 바깥길 → 동쪽 땅
const EAST_OUT = [
  P(0, DECK_Y, 22), P(0, DECK_Y, -10), P(4, DECK_Y, -25), P(44, DECK_Y, -25), P(45, DECK_Y, -45, 'g', { cp: 'eastDock' }),
  P(45, DECK_Y, -66), P(45, 6.5, -73.5, 'a'), P(45, DECK_Y, -81), P(45, DECK_Y, -90, 'g', { cp: 'gullRock' }),
  P(45, DECK_Y, -101), P(45, 6.5, -106.5, 'a'), P(45, DECK_Y, -113),
  P(45, DECK_Y, -147), P(45, 6.5, -153.5, 'a'), P(45, DECK_Y, -160),
  P(45, DECK_Y, -196), P(46, 6.5, -202.5, 'a'), P(48, DECK_Y, -209), P(53, DECK_Y, -217),
  P(70, DECK_Y, -217), P(93, DECK_Y, -217), P(95, DECK_Y, -226), P(95, DECK_Y, -240, 'g', { cp: 'outerBuoy' }),
  P(95, DECK_Y, -255), P(95, 6.5, -261.5, 'a'), P(95, DECK_Y, -268), P(95, DECK_Y, -300),
  P(84, DECK_Y, -312), P(72, DECK_Y, -320), P(68, DECK_Y, -344),
];
const WEST_IN = [
  P(0, DECK_Y, 22), P(0, DECK_Y, -10), P(-2, DECK_Y, -39), P(-24, DECK_Y, -39), P(-24, DECK_Y, -52, 'g', { cp: 'westWalk' }),
  P(-26, DECK_Y, -64), P(-36, DECK_Y, -76), P(-46, DECK_Y, -86, 'g', { cp: 'paifang' }),
  P(-43, DECK_Y, -150), P(-40, DECK_Y, -220), P(-32, DECK_Y, -282), P(-30, DECK_Y, -300, 'g', { cp: 'marketW' }),
  P(-30, DECK_Y, -380), P(-20, DECK_Y, -415),
];
const D1_NORTH = [
  P(-66, DECK_Y, -476), P(-66, DECK_Y, -516), P(-66, 6.5, -525.5, 'a'), P(-66, DECK_Y, -535),
  P(-66, DECK_Y, -548, 'g', { cp: 'westBreak' }), P(-66, DECK_Y, -594),
];
export const BOT_ROUTES = {
  wide: [...COMMON_START, ...WIDE, ...COMMON_END],
  short: [...COMMON_START, ...SHORT, ...COMMON_END],
  west: [
    ...WEST_IN, P(4, DECK_Y, -432), P(20, DECK_Y, -440, 'g', { cp: 'fountain' }), P(-20, DECK_Y, -452), P(-50, DECK_Y, -462), P(-66, DECK_Y, -467),
    ...D1_NORTH, P(-56, DECK_Y, -599), ...WEST_FINISH,
  ],
  east: [
    ...EAST_OUT, P(60, DECK_Y, -346), P(55, 16, -347, 'a'), P(50, 24, -348, 'a'), P(50, 24, -350, 'g', { cp: 'craneGate' }),
    P(48, 24, -355), P(36, 20, -372, 'a'), P(22, 12, -392, 'a'), P(10, DECK_Y, -402, 'a'), P(6, DECK_Y, -408, 'g', { cp: 'sign' }),
    ...COMMON_END,
  ],
  zigzag: [
    ...COMMON_START, P(-3, 0, -170), P(-6, 0, -184), P(-8.5, 0, -192), P(-21, DECK_Y + 2.5, -198, 'a'), P(-24, DECK_Y, -206),
    P(-44, DECK_Y, -212), P(-62, DECK_Y, -216, 'g', { cp: 'westAlley' }), P(-52, DECK_Y, -262), P(-32, DECK_Y, -342),
    P(-22, DECK_Y, -366), P(-8, DECK_Y, -368), P(3, DECK_Y, -368), P(9, 6.5, -368, 'a'), P(15, DECK_Y, -368),
    P(24, DECK_Y, -368, 'g', { cp: 'pontoon' }), P(42, DECK_Y, -372), P(58, DECK_Y, -388, 'g', { cp: 'eastEnd' }),
    P(40, DECK_Y, -425), P(0, DECK_Y, -432), P(-40, DECK_Y, -430, 'g', { cp: 'plazaW' }), P(-62, DECK_Y, -462),
    ...D1_NORTH, P(-50, DECK_Y, -598), P(-29, DECK_Y, -598), P(-22.5, 6.5, -598, 'a'), P(-16, DECK_Y, -598),
    P(14, DECK_Y, -598), P(22, DECK_Y, -596), P(29, DECK_Y, -596), ...EAST_FINISH,
  ],
  grand: [
    ...EAST_OUT, P(58, DECK_Y, -388, 'g', { cp: 'eastEnd' }), P(40, DECK_Y, -430),
    ...NORTH_PIER.slice(1), P(30, DECK_Y, -588), P(20, DECK_Y, -598), P(-16, DECK_Y, -598), P(-22.5, 6.5, -598, 'a'),
    P(-29, DECK_Y, -598), P(-58, DECK_Y, -598), P(-66, DECK_Y, -598, 'g', { cp: 'nwCorner' }), P(-52, DECK_Y, -600),
    ...WEST_FINISH,
  ],
};
