// 🛣 코스(레이아웃) — 같은 항구 안에서 관문 순서와 길을 바꿔 매번 다른 경주가 되게 한다
// gates: 'scale' | 'sign' | 'bell' 은 원래 관문(선 통과), 나머지는 둥근 관문(안으로 지나가기)
// 좌표계: x=동(+)/서(-), z=남(+)/북(-) · yaw 0 = 북쪽을 봄
import { DECK_Y } from './course.js?v=12';

const N = 0, E = -Math.PI / 2, W = Math.PI / 2, S = Math.PI;
const Z = (id, name, x, y, z, r, face, rsp) => ({
  id, name, center: [x, y, z], r, face,
  respawn: { x: rsp[0], y: rsp[1], z: rsp[2], yaw: rsp[3] },
});

export const GATES = {
  westWalk: Z('westWalk', '서쪽 산책로', -24, DECK_Y, -52, 9, N, [-24, DECK_Y, -42, N]),
  paifang: Z('paifang', '차이나타운 패루', -47, DECK_Y, -86, 13, N, [-40, DECK_Y, -78, N]),
  marketW: Z('marketW', '시장 골목', -30, DECK_Y, -300, 14, N, [-26, DECK_Y, -290, N]),
  fountain: Z('fountain', '광장 분수대', 20, DECK_Y, -440, 10, E, [8, DECK_Y, -436, 0.58]),
  westBreak: Z('westBreak', '서쪽 방파제', -66, DECK_Y, -548, 9, N, [-66, DECK_Y, -540, N]),
  westPad: Z('westPad', '등대 서쪽 계단', -28, 22, -656, 8, -0.66, [-28, 22, -652, -0.66]),
  eastDock: Z('eastDock', '동쪽 부잔교', 45, DECK_Y, -45, 9, N, [45, DECK_Y, -36, N]),
  gullRock: Z('gullRock', '갈매기 바위섬', 45, DECK_Y, -90, 11, N, [45, DECK_Y, -86, N]),
  outerBuoy: Z('outerBuoy', '외항 바깥길', 95, DECK_Y, -240, 9, N, [95, DECK_Y, -232, N]),
  craneGate: Z('craneGate', '크레인 관문', 50, 24, -349, 10, N, [50, 24.5, -344, N]),
  westAlley: Z('westAlley', '차이나타운 서쪽 골목', -62, DECK_Y, -216, 11, W, [-52, DECK_Y, -214, -0.46]),
  pontoon: Z('pontoon', '부교 건너기', 24, DECK_Y, -368, 8, E, [18, DECK_Y, -368, E]),
  eastEnd: Z('eastEnd', '동쪽 부두 끝', 58, DECK_Y, -388, 9, N, [56, DECK_Y, -380, 1.09]),
  plazaW: Z('plazaW', '광장 서쪽', -40, DECK_Y, -430, 11, W, [-30, DECK_Y, -430, 0.3]),
  nwCorner: Z('nwCorner', '북서쪽 둑 끝', -66, DECK_Y, -598, 8, W, [-58, DECK_Y, -598, E]),
  brkTop: Z('brkTop', '방파제 꼭대기', 12, 22, -648, 8, -0.4, [12, 22, -645, 0.3]),
};

// bots: 컴퓨터 라이벌이 달리는 길 (course.js BOT_ROUTES 이름) · par: 기준 시간 배율(클래식 = 1)
export const LAYOUTS = [
  {
    id: 'classic', name: '클래식', icon: '🦎', par: 1.0, bots: ['wide', 'short'],
    desc: '두둥 등 위를 달려 등대까지! 원래의 노을항 코스',
    gates: ['scale', 'sign', 'bell'],
  },
  {
    id: 'west', name: '서쪽 해안길', icon: '🏮', par: 1.2, bots: ['west'],
    desc: '서쪽 산책로 → 차이나타운 거리를 따라 북쪽으로 → 서쪽 방파제 → 등대 서쪽 계단',
    gates: ['westWalk', 'paifang', 'marketW', 'fountain', 'westBreak', 'westPad'],
  },
  {
    id: 'east', name: '동쪽 징검다리', icon: '🪨', par: 1.3, bots: ['east'],
    desc: '동쪽 부잔교에서 섬과 섬을 점프로 건너고 먼 바깥길을 돌아 크레인으로!',
    gates: ['eastDock', 'gullRock', 'outerBuoy', 'craneGate', 'sign', 'bell'],
  },
  {
    id: 'zigzag', name: '지그재그 항구', icon: '〰️', par: 1.45, bots: ['zigzag'],
    desc: '두둥 → 서쪽 골목 → 부교 건너 동쪽 → 다시 서쪽 광장 → 북서쪽 둑길로 등대까지',
    gates: ['scale', 'westAlley', 'pontoon', 'eastEnd', 'plazaW', 'westBreak', 'brkTop'],
  },
  {
    id: 'grand', name: '바다 한 바퀴', icon: '🌀', par: 1.4, bots: ['grand'],
    desc: '동쪽 바깥 바다 → 북쪽 부두 종탑 → 북서쪽 둑 끝까지 항구를 크게 한 바퀴 돌아요',
    gates: ['eastDock', 'gullRock', 'outerBuoy', 'eastEnd', 'bell', 'nwCorner', 'westPad'],
  },
];
export const LAYOUT_IDS = LAYOUTS.map((l) => l.id);
export function getLayout(id) { return LAYOUTS.find((l) => l.id === id) || LAYOUTS[0]; }
export function randomLayoutId(rand = Math.random) { return LAYOUT_IDS[Math.floor(rand() * LAYOUT_IDS.length) % LAYOUT_IDS.length]; }
