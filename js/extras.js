// v2 추가 코스 데이터: 루트 관문, 정박한 배, 아이템 상자, 바나나, 바리케이드, 차이나타운 구역
import { DECK_Y } from './course.js';

// 단계마다 꼭 지나야 하는 '루트 관문' (등비늘 관문과 시장 간판 사이에 들어간다)
export const ROUTE_GATES = {
  market: { id: 'marketGate', name: '시장 골목 관문', center: [-30, DECK_Y, -300], r: 15, respawn: { x: -26, y: DECK_Y, z: -290, yaw: 0 } },
  crane: { id: 'craneGate', name: '크레인 관문', center: [50, 24, -349], r: 10, respawn: { x: 50, y: 24.5, z: -344, yaw: 0 } },
};

// 23. 바다 위 배 — 위에 착지하면 빠지지 않는다. len: 길이(앞뒤), wid: 폭, deck: 갑판 높이
export const BOAT_TYPES = {
  duck: { name: '오리배', len: 4.6, wid: 3.0, deck: 1.9 },
  raft: { name: '뗏목', len: 6.0, wid: 5.0, deck: 1.7 },
  fish: { name: '어선', len: 11, wid: 4.0, deck: 2.2 },
  yacht: { name: '요트', len: 10, wid: 3.6, deck: 2.0 },
  barge: { name: '바지선', len: 16, wid: 7.0, deck: 2.0 },
  ferry: { name: '유람선', len: 20, wid: 7.0, deck: 3.0 },
};
// [종류, x, z, 회전]
export const BOATS = [
  ['duck', 13, -22, 0], ['raft', -11, -40, 0], ['fish', 20, -115, 0.1], ['barge', 22, -180, 0],
  ['duck', -6, -250, 0.3], ['ferry', 3, -332, 0], ['raft', 46, -500, 0], ['duck', 14, -516, 0],
  ['yacht', 44, -622, 0.3], ['raft', -6, -664, 0], ['fish', 30, -690, Math.PI / 2], ['barge', -30, -700, 0.2],
  ['ferry', -45, -540, 0.1], ['barge', 70, -520, 0], ['yacht', 60, -200, 0.5], ['duck', -30, -560, 1.2],
  ['fish', 55, -700, 2.2], ['fish', 95, -60, 0.8], ['yacht', -40, 10, 1.9], ['raft', -100, -560, 0.4],
];

// 21. 아이템 상자 위치 [x, 바닥 높이, z]  · m: 두둥 등 위(척추 비율)
export const ITEM_SPOTS = [
  [-4, DECK_Y, -16], [0, DECK_Y, -16], [4, DECK_Y, -16],
  [-38, DECK_Y, -140], [-30, DECK_Y, -140], [-22, DECK_Y, -140],
  { m: 0.22, q: 0 }, { m: 0.55, q: 0 },
  [-40, DECK_Y, -330], [-30, DECK_Y, -330],
  [-20, DECK_Y, -432], [-6, DECK_Y, -432], [8, DECK_Y, -432],
  [50, DECK_Y, -372], [56, DECK_Y, -372],
  [26, DECK_Y, -515], [34, DECK_Y, -515],
  [24, DECK_Y, -578], [36, DECK_Y, -578],
  [12, 22, -648], [3, 3.0, -332],
];

// 코스에 놓이는 바나나 껍질 후보 [x, y, z]
export const BANANA_POOL = [
  [0, DECK_Y, -30], [-3, DECK_Y, -6], [-24, DECK_Y, -100], [-28, DECK_Y, -220], [-22, DECK_Y, -350],
  [-10, DECK_Y, -445], [20, DECK_Y, -440], [30, DECK_Y, -488], [30, DECK_Y, -540], [28.3, 5.96, -600],
];

// 바리케이드(점프로 넘는 낮은 벽) 후보 [x0, x1, z0, z1, 높이]
export const BARRICADE_POOL = [
  [-7, -1, -12.5, -11, 1.3], [1, 7, -25.5, -24, 1.3], [-40, -17, -181, -179.5, 1.3], [-40, -17, -266, -264.5, 1.3],
  [-22, 12, -422, -420.5, 1.3], [22, 30, -482, -480.5, 1.3], [30, 38, -512, -510.5, 1.3], [22, 38, -551, -549.5, 1.3],
  [-60, -40, -150, -148.5, 1.3],
];

// 차이나타운 거리(서쪽 부두) — 중국어 퀴즈가 나오는 구역, 공갈빵이 굴러다니는 줄
export const CT_ZONE = { x0: -78, x1: -17, z0: -398, z1: -64 };
export const BUN_LANES = [
  { z: -150, x0: -74, x1: -19, speed: 9 }, { z: -212, x0: -74, x1: -19, speed: 11 },
  { z: -262, x0: -74, x1: -19, speed: 10 }, { z: -312, x0: -74, x1: -19, speed: 12 },
];

// 맵(챕터) id → 개인 기록 저장 키 (노을 바다는 예전 기록과 이어짐)
export function recKey(mapId) { return mapId === 'sunset' ? 'noeul' : 'noeul_' + mapId; }
