// 7·17. 차이나타운 더하기 — 중국풍 장식(탑·패루·홍등·풍등·정크선)과, 퀴즈 때 실제로 만나는 상인(3D 캐릭터 + 얼굴 그림)
import * as THREE from 'three';
import { STATIC, DECK_Y } from './course.js?v=11';

// ---------- 상인 ----------
export const MERCHANT_KINDS = [
  { kind: 'wang', name: '왕 사장님', shop: '차이나타운 만두가게', robe: 0xf4f1ea, trim: 0xc81e2a, hat: 'cap', skin: 0xf2c79a, food: 'dumpling' },
  { kind: 'li', name: '리 할머니', shop: '공갈빵 가게', robe: 0xc81e2a, trim: 0xe8b84a, hat: 'bun', skin: 0xeec09a, food: 'bun' },
  { kind: 'chen', name: '천 셰프', shop: '짜장면 원조집', robe: 0xffffff, trim: 0x222222, hat: 'toque', skin: 0xe8b88a, food: 'noodle' },
  { kind: 'zhang', name: '장 아저씨', shop: '탕후루 가게', robe: 0x24518f, trim: 0xe8b84a, hat: 'skullcap', skin: 0xf0c296, food: 'tanghulu' },
  { kind: 'dragon', name: '용춤 공연단', shop: '차이나타운 광장', robe: 0xe0242e, trim: 0xf2c14a, hat: 'lion', skin: 0xf0c296, food: 'drum' },
];

// 퀴즈 창에 나오는 얼굴 그림 (캔버스로 직접 그림 → 이모지가 깨지는 컴퓨터에서도 보임)
export function drawPortrait(m, size = 160) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const s = size / 160; g.scale(s, s);
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  // 배경: 붉은 등불빛
  const bg = g.createRadialGradient(80, 70, 10, 80, 80, 90); bg.addColorStop(0, '#fff0c8'); bg.addColorStop(1, '#e8a54a');
  g.fillStyle = bg; g.beginPath(); g.arc(80, 80, 80, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.arc(80, 80, 78, 0, Math.PI * 2); g.clip();
  // 몸(옷)
  g.fillStyle = hex(m.robe); g.beginPath(); g.ellipse(80, 168, 62, 50, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = hex(m.trim); g.fillRect(74, 118, 12, 50);
  g.beginPath(); g.moveTo(52, 122); g.lineTo(80, 136); g.lineTo(108, 122); g.lineWidth = 5; g.strokeStyle = hex(m.trim); g.stroke();
  if (m.kind === 'dragon') {
    // 사자춤 머리: 커다란 빨간 얼굴, 금색 눈썹, 왕눈
    g.fillStyle = '#e0242e'; g.beginPath(); g.ellipse(80, 78, 58, 52, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2c14a'; g.beginPath(); g.ellipse(80, 34, 40, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; for (const x of [56, 104]) { g.beginPath(); g.arc(x, 70, 17, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#111'; for (const x of [58, 102]) { g.beginPath(); g.arc(x, 72, 8, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#fff'; for (const x of [61, 105]) { g.beginPath(); g.arc(x, 69, 3, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#f2c14a'; g.lineWidth = 7; for (const [x, d] of [[56, -1], [104, 1]]) { g.beginPath(); g.arc(x, 56, 18, Math.PI * (d < 0 ? 1.1 : 1.4), Math.PI * (d < 0 ? 1.6 : 1.9)); g.stroke(); }
    g.fillStyle = '#7a0a10'; g.beginPath(); g.ellipse(80, 106, 30, 14, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) g.fillRect(55 + i * 9, 105, 6, 6);
    g.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(46 + i * 11, 128, 6, 12, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#f2c14a'; g.beginPath(); g.arc(80, 88, 9, 0, Math.PI * 2); g.fill();
    g.restore(); ring(g); return c.toDataURL();
  }
  // 목 + 얼굴
  g.fillStyle = hex(m.skin); g.fillRect(70, 100, 20, 20);
  g.beginPath(); g.ellipse(80, 78, 34, 38, 0, 0, Math.PI * 2); g.fill();
  for (const x of [46, 114]) { g.beginPath(); g.ellipse(x, 82, 6, 9, 0, 0, Math.PI * 2); g.fill(); }
  // 머리·모자
  if (m.hat === 'cap') {
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(80, 46, 38, 18, 0, Math.PI, 0); g.fill(); g.fillRect(42, 44, 76, 9);
    g.strokeStyle = '#c81e2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(42, 53); g.lineTo(118, 53); g.stroke();
  } else if (m.hat === 'toque') {
    g.fillStyle = '#ffffff'; g.fillRect(52, 18, 56, 34);
    for (const x of [56, 80, 104]) { g.beginPath(); g.arc(x, 20, 15, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#ddd'; g.lineWidth = 2; g.strokeRect(52, 44, 56, 8);
  } else if (m.hat === 'skullcap') {
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.ellipse(80, 50, 35, 22, 0, Math.PI, 0); g.fill(); g.fillRect(45, 47, 70, 6);
    g.fillStyle = '#d4202a'; g.beginPath(); g.arc(80, 28, 6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#e8b84a'; g.lineWidth = 2; g.beginPath(); g.moveTo(80, 28); g.lineTo(80, 50); g.stroke();
  } else if (m.hat === 'bun') {
    g.fillStyle = '#c9c4bc'; g.beginPath(); g.ellipse(80, 54, 37, 24, 0, Math.PI, 0); g.fill();
    g.beginPath(); g.arc(80, 26, 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c81e2a'; g.fillRect(64, 24, 32, 4);
    g.fillStyle = '#e8b84a'; g.fillRect(92, 16, 3, 22);
  }
  // 눈썹·눈 (웃는 눈)
  g.strokeStyle = '#2a1a10'; g.lineWidth = 3.5; g.lineCap = 'round';
  for (const x of [66, 94]) { g.beginPath(); g.arc(x, 78, 7, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  g.lineWidth = 3; for (const x of [66, 94]) { g.beginPath(); g.moveTo(x - 8, 66); g.lineTo(x + 8, 64 + (x < 80 ? 0 : 2)); g.stroke(); }
  if (m.kind === 'li') { g.strokeStyle = '#6a4a2a'; g.lineWidth = 2; for (const x of [66, 94]) { g.beginPath(); g.arc(x, 77, 10, 0, Math.PI * 2); g.stroke(); } g.beginPath(); g.moveTo(76, 77); g.lineTo(84, 77); g.stroke(); }
  // 볼
  g.fillStyle = 'rgba(255,120,120,0.45)'; for (const x of [56, 104]) { g.beginPath(); g.ellipse(x, 92, 8, 5, 0, 0, Math.PI * 2); g.fill(); }
  // 입 (활짝 웃음)
  g.fillStyle = '#8a2020'; g.beginPath(); g.ellipse(80, 96, 11, 8, 0, 0, Math.PI); g.fill();
  g.fillStyle = '#fff'; g.fillRect(71, 96, 18, 3);
  // 콧수염
  if (m.kind === 'wang' || m.kind === 'zhang') {
    g.strokeStyle = '#2a1a10'; g.lineWidth = 3.5;
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(80, 89); g.quadraticCurveTo(80 + d * 12, 86, 80 + d * 20, 96); g.stroke(); }
  }
  // 손에 든 음식
  if (m.food === 'dumpling') { g.fillStyle = '#f7efd9'; g.beginPath(); g.ellipse(124, 130, 14, 10, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#d8c8a0'; g.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(124 + i * 4, 121); g.lineTo(124 + i * 3, 128); g.stroke(); } }
  if (m.food === 'noodle') { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(124, 132, 18, 8, 0, 0, Math.PI); g.fill(); g.fillStyle = '#3a2010'; g.beginPath(); g.ellipse(124, 132, 16, 5, 0, Math.PI, 0); g.fill(); }
  if (m.food === 'tanghulu') { g.strokeStyle = '#8a5a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(126, 150); g.lineTo(126, 98); g.stroke(); g.fillStyle = '#e8202a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(126, 104 + i * 11, 6, 0, Math.PI * 2); g.fill(); } }
  if (m.food === 'bun') { g.fillStyle = '#d9a45a'; g.beginPath(); g.ellipse(124, 130, 15, 12, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f3d79a'; g.beginPath(); g.ellipse(124, 125, 10, 5, 0, 0, Math.PI * 2); g.fill(); }
  g.restore(); ring(g);
  return c.toDataURL();
}
function ring(g) { g.strokeStyle = '#ffd24a'; g.lineWidth = 5; g.beginPath(); g.arc(80, 80, 77, 0, Math.PI * 2); g.stroke(); }

// 3D 상인: 플레이어 앞에 나타나 손을 흔들며 말을 건다
export function buildMerchant(m) {
  const g = new THREE.Group();
  const M = (c, e) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6 }, e || {}));
  const add = (parent, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const skin = M(m.skin), robe = M(m.robe), trim = M(m.trim), dark = M(0x161616, { roughness: 0.3 }), white = M(0xffffff);
  const body = new THREE.Group(); g.add(body);
  if (m.kind === 'dragon') {
    // 사자춤: 천 몸통 + 큰 머리
    add(body, new THREE.CylinderGeometry(0.7, 0.9, 1.6, 12), M(0xe0242e), 0, 0.8, 0.5).scale.set(1, 1, 2.2);
    for (let i = 0; i < 6; i++) add(body, new THREE.SphereGeometry(0.16, 8, 6), M(0xf2c14a, { emissive: 0x4a3000 }), Math.sin(i) * 0.5, 1.5, 0.2 + i * 0.35);
    const head = new THREE.Group(); head.position.set(0, 2.0, -0.6); body.add(head);
    add(head, new THREE.SphereGeometry(0.95, 18, 14), M(0xe0242e, { emissive: 0x400808 }), 0, 0, 0).scale.set(1.1, 0.95, 1);
    add(head, new THREE.BoxGeometry(1.5, 0.3, 0.4), M(0xf2c14a, { metalness: 0.4, roughness: 0.3 }), 0, 0.75, -0.3);
    for (const s of [-1, 1]) {
      add(head, new THREE.SphereGeometry(0.3, 12, 10), white, s * 0.42, 0.25, -0.78);
      add(head, new THREE.SphereGeometry(0.14, 10, 8), dark, s * 0.42, 0.25, -1.02);
      add(head, new THREE.ConeGeometry(0.16, 0.5, 6), M(0xf2c14a), s * 0.6, 0.95, 0).rotation.z = -s * 0.5;
    }
    const jaw = add(head, new THREE.BoxGeometry(1.2, 0.25, 0.8), M(0x7a0a10), 0, -0.55, -0.45);
    for (let i = 0; i < 5; i++) add(head, new THREE.SphereGeometry(0.12, 8, 6), white, -0.5 + i * 0.25, -0.75, -0.2);
    for (const s of [-1, 1]) add(body, new THREE.CylinderGeometry(0.12, 0.12, 1.0, 8), M(0xf2c14a), s * 0.35, 0.5, -0.4);
    g.userData = { head, jaw, kind: m.kind };
    return g;
  }
  // 몸 (중국 전통 옷)
  add(body, new THREE.CylinderGeometry(0.42, 0.6, 1.25, 14), robe, 0, 0.95, 0);
  add(body, new THREE.CylinderGeometry(0.43, 0.43, 0.12, 14), trim, 0, 1.0, 0);
  add(body, new THREE.BoxGeometry(0.12, 1.0, 0.05), trim, 0, 1.05, -0.43);
  for (let i = 0; i < 4; i++) add(body, new THREE.SphereGeometry(0.045, 6, 6), M(0xe8b84a), 0.05, 1.45 - i * 0.18, -0.46);
  for (const s of [-1, 1]) add(body, new THREE.CylinderGeometry(0.1, 0.1, 0.35, 8), dark, s * 0.2, 0.18, 0);
  // 머리
  const head = new THREE.Group(); head.position.set(0, 1.95, 0); body.add(head);
  add(head, new THREE.SphereGeometry(0.38, 20, 16), skin, 0, 0, 0);
  for (const s of [-1, 1]) {
    const e = add(head, new THREE.SphereGeometry(0.055, 8, 6), dark, s * 0.13, 0.04, -0.34); e.scale.set(1, 0.6, 0.6);
    add(head, new THREE.SphereGeometry(0.06, 8, 6), M(0xff8f9a), s * 0.22, -0.08, -0.3).scale.set(1.2, 0.7, 0.5);
  }
  const mouth = add(head, new THREE.TorusGeometry(0.07, 0.02, 6, 12, Math.PI), M(0x8a2020), 0, -0.12, -0.35); mouth.rotation.z = Math.PI;
  if (m.kind === 'wang' || m.kind === 'zhang') for (const s of [-1, 1]) { const mu = add(head, new THREE.CapsuleGeometry(0.025, 0.14, 4, 6), dark, s * 0.08, -0.06, -0.36); mu.rotation.z = s * 1.1; }
  if (m.hat === 'cap') { add(head, new THREE.CylinderGeometry(0.36, 0.4, 0.22, 16), white, 0, 0.3, 0); add(head, new THREE.CylinderGeometry(0.41, 0.41, 0.05, 16), trim, 0, 0.2, 0); }
  if (m.hat === 'toque') { add(head, new THREE.CylinderGeometry(0.34, 0.3, 0.5, 16), white, 0, 0.45, 0); for (let i = 0; i < 5; i++) add(head, new THREE.SphereGeometry(0.2, 10, 8), white, Math.cos(i * 1.26) * 0.2, 0.75, Math.sin(i * 1.26) * 0.2); }
  if (m.hat === 'skullcap') { add(head, new THREE.SphereGeometry(0.39, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.3), M(0x1a1a1a), 0, 0.05, 0); add(head, new THREE.SphereGeometry(0.07, 8, 6), M(0xd4202a), 0, 0.42, 0); }
  if (m.hat === 'bun') { add(head, new THREE.SphereGeometry(0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0xc9c4bc), 0, 0.04, 0.03); add(head, new THREE.SphereGeometry(0.17, 10, 8), M(0xc9c4bc), 0, 0.38, 0.15); add(head, new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), M(0xe8b84a), 0.1, 0.42, 0.15).rotation.z = 1.2; for (const s of [-1, 1]) { const gl = add(head, new THREE.TorusGeometry(0.09, 0.012, 6, 14), M(0x6a4a2a), s * 0.13, 0.04, -0.36); void gl; } }
  // 팔 (오른팔은 흔들기)
  const armR = new THREE.Group(); armR.position.set(0.48, 1.5, 0); body.add(armR);
  add(armR, new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), robe, 0, -0.3, 0); add(armR, new THREE.SphereGeometry(0.11, 8, 6), skin, 0, -0.62, 0);
  const armL = new THREE.Group(); armL.position.set(-0.48, 1.5, 0); body.add(armL);
  add(armL, new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), robe, 0, -0.3, 0); add(armL, new THREE.SphereGeometry(0.11, 8, 6), skin, 0, -0.62, 0);
  armL.rotation.set(-0.9, 0, -0.2);
  // 손에 든 것
  const hand = new THREE.Group(); hand.position.set(0, -0.7, -0.1); armL.add(hand);
  if (m.food === 'dumpling') { add(hand, new THREE.CylinderGeometry(0.3, 0.26, 0.18, 14), M(0xc9a060), 0, 0, 0); for (let i = 0; i < 3; i++) add(hand, new THREE.SphereGeometry(0.09, 8, 6), M(0xf7efd9), -0.1 + i * 0.1, 0.12, 0); }
  if (m.food === 'noodle') { add(hand, new THREE.CylinderGeometry(0.26, 0.16, 0.18, 14), white, 0, 0, 0); add(hand, new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14), M(0x3a2010), 0, 0.08, 0); }
  if (m.food === 'tanghulu') { add(hand, new THREE.CylinderGeometry(0.015, 0.015, 0.8, 4), M(0x8a5a2a), 0, 0.3, 0); for (let i = 0; i < 4; i++) add(hand, new THREE.SphereGeometry(0.07, 8, 6), M(0xe8202a, { roughness: 0.1, metalness: 0.2 }), 0, 0.2 + i * 0.14, 0); }
  if (m.food === 'bun') add(hand, new THREE.SphereGeometry(0.2, 12, 8), M(0xd9a45a), 0, 0.05, 0).scale.set(1, 0.75, 1);
  g.userData = { head, armR, kind: m.kind };
  return g;
}

export function animateMerchant(g, t) {
  const u = g.userData;
  if (u.kind === 'dragon') { u.head.position.y = 2.0 + Math.abs(Math.sin(t * 6)) * 0.3; u.head.rotation.z = Math.sin(t * 3) * 0.25; u.jaw.rotation.x = Math.abs(Math.sin(t * 8)) * 0.4; return; }
  u.armR.rotation.set(-2.6, 0, 0.35 + Math.sin(t * 9) * 0.45);   // 반갑게 손 흔들기
  u.head.rotation.z = Math.sin(t * 3) * 0.1;
  g.children[0].position.y = Math.abs(Math.sin(t * 4)) * 0.06;
}

// ---------- 17. 중국풍 장식 ----------
export function buildChineseDecor(G) {
  const red = new THREE.MeshStandardMaterial({ color: 0xc81e2a, roughness: 0.55 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8b84a, roughness: 0.35, metalness: 0.6 });
  const green = new THREE.MeshStandardMaterial({ color: 0x1f6b4e, roughness: 0.6, flatShading: true });
  const roofTile = new THREE.MeshStandardMaterial({ color: 0x2c7a5a, roughness: 0.5, flatShading: true });
  const lanM = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 1.7, roughness: 0.5 });
  const box = (w, h, d, mat, x, y, z, parent = G) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const tex = (lines, w, h, bg = '#b3141f', fg = '#ffe39a') => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8b84a'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.font = `${i === 0 ? Math.round(h * 0.42) : Math.round(h * 0.2)}px "Jua", "Malgun Gothic", "Microsoft YaHei", sans-serif`; g.fillText(l, w / 2, i === 0 ? h * (lines.length > 1 ? 0.4 : 0.52) : h * 0.8); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };

  // 중국식 지붕 (끝이 하늘로 휜 겹지붕)
  const roof = (parent, w, d, y, mat = roofTile) => {
    const r = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1), mat); r.rotation.y = Math.PI / 4; r.scale.set(w * 0.75, 2.2, d * 0.75); r.position.y = y + 1.1; r.castShadow = true; parent.add(r);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.6, 5), gold); tip.position.set(sx * w * 0.52, y + 0.5, sz * d * 0.52); tip.rotation.set(sz * 0.8, 0, -sx * 0.8); parent.add(tip); }
  };

  // 패루(중국식 문): 출발 부두
  const paifang = (x, z, span, h, lines, rot = 0) => {
    const g = new THREE.Group(); g.position.set(x, DECK_Y, z); g.rotation.y = rot; G.add(g);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, h, 12), red); p.position.set(s * span / 2, h / 2, 0); p.castShadow = true; g.add(p);
      box(1.8, 0.9, 1.8, gold, s * span / 2, 0.45, 0, g);
    }
    box(span + 3, 1.1, 1.2, red, 0, h - 1.4, 0, g); box(span + 2, 0.5, 1.0, gold, 0, h - 2.4, 0, g);
    box(span + 7, 0.7, 4, green, 0, h, 0, g); roof(g, span + 6, 4, h + 0.3);
    const t = tex(lines, 1024, 300);
    const sm = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.4 });
    for (const sd of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(span * 0.7, span * 0.7 * 0.29), sm); pl.position.set(0, h - 4.2, sd * 0.62); if (sd < 0) pl.rotation.y = Math.PI; g.add(pl); }
    // 福 마름모 장식
    const fu = tex(['福'], 256, 256, '#d4202a', '#ffd86a');
    const fm = new THREE.MeshStandardMaterial({ map: fu, emissive: 0xffffff, emissiveMap: fu, emissiveIntensity: 0.35, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fm); f.rotation.z = Math.PI / 4; f.position.set(s * span / 2, h * 0.55, 0.75); g.add(f); }
    return g;
  };
  paifang(0, -4, 15.5, 15, ['仁川 中华街', '차이나타운 항구에 온 걸 환영해요!']);
  paifang(-66, -470, 13, 12, ['西 海 堤', '서쪽 방파제']);
  paifang(30, -368, 9.5, 10, ['浮 桥', '부교'], Math.PI / 2);

  // 탑 (여러 층 지붕의 중국 탑) — 섬과 땅 위에
  const pagoda = (x, z, floors, size, base = DECK_Y) => {
    const g = new THREE.Group(); g.position.set(x, base, z); G.add(g);
    let y = 0, w = size;
    for (let i = 0; i < floors; i++) {
      const h = size * 0.55;
      box(w * 0.7, h, w * 0.7, i % 2 ? red : new THREE.MeshStandardMaterial({ color: 0xe8d8b8, roughness: 0.7 }), 0, y + h / 2, 0, g);
      for (let k = 0; k < 4; k++) { const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.18, h * 0.4), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa040, emissiveIntensity: 1.4 })); const a = k * Math.PI / 2; win.position.set(Math.sin(a) * w * 0.351, y + h * 0.5, Math.cos(a) * w * 0.351); win.rotation.y = a; g.add(win); }
      roof(g, w * 1.05, w * 1.05, y + h);
      y += h + 1.2; w *= 0.86;
    }
    const sp = new THREE.Mesh(new THREE.ConeGeometry(size * 0.12, size * 1.1, 8), gold); sp.position.y = y + size * 0.5; g.add(sp);
    return g;
  };
  const isle = (x, z, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 5, 7, 12), new THREE.MeshStandardMaterial({ color: 0x6d6a66, flatShading: true, roughness: 1 })); m.position.set(x, 0.5, z); G.add(m); const gr = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.5, r, 0.4, 12), new THREE.MeshStandardMaterial({ color: 0x7f9a4a, flatShading: true })); gr.position.set(x, 4.1, z); G.add(gr); };
  isle(-130, -640, 16); pagoda(-130, -640, 7, 9);
  isle(150, -600, 14); pagoda(150, -600, 6, 8);
  pagoda(135, -470, 8, 10);
  pagoda(-112, -300, 5, 8);

  // 홍등: 길 가장자리마다 기둥 + 붉은 등 (인스턴싱)
  const posts = [];
  const EDGE_TAGS = new Set(['pier', 'walk', 'quay2', 'npier', 'eastpier', 'plaza']);
  for (const d of STATIC) {
    if (d.t !== 'rect' || !EDGE_TAGS.has(d.tag)) continue;
    const lx = d.x1 - d.x0, lz = d.z1 - d.z0;
    if (lz >= lx) { for (let z = d.z0 + 4; z <= d.z1 - 4; z += 14) for (const x of [d.x0 + 0.5, d.x1 - 0.5]) posts.push([x, z]); }
    else { for (let x = d.x0 + 4; x <= d.x1 - 4; x += 14) for (const z of [d.z0 + 0.5, d.z1 - 0.5]) posts.push([x, z]); }
  }
  const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 3.2, 6);
  const lanGeo = new THREE.SphereGeometry(0.42, 10, 8);
  const pInst = new THREE.InstancedMesh(postGeo, new THREE.MeshStandardMaterial({ color: 0x3a1a10 }), posts.length);
  const lInst = new THREE.InstancedMesh(lanGeo, lanM, posts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), tall = new THREE.Vector3(1, 1.3, 1), p = new THREE.Vector3();
  posts.forEach(([x, z], i) => {
    p.set(x, DECK_Y + 1.6, z); m4.compose(p, q, one); pInst.setMatrixAt(i, m4);
    p.set(x, DECK_Y + 3.0, z); m4.compose(p, q, tall); lInst.setMatrixAt(i, m4);
  });
  G.add(pInst, lInst);

  // 홍등 줄 (광장·북쪽 부두·부교 위를 가로지름)
  const string = (a, b, n, sag) => {
    const inst = new THREE.InstancedMesh(lanGeo, lanM, n);
    const pts = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) + 0.5, a[2] + (b[2] - a[2]) * t)); }
    G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x331a10 })));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; p.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t); m4.compose(p, q, tall); inst.setMatrixAt(i, m4); }
    G.add(inst);
  };
  for (const z of [-416, -440, -462]) string([-76, DECK_Y + 11, z], [64, DECK_Y + 11, z], 22, 2.2);
  for (const z of [-480, -520, -545, -585]) string([20, DECK_Y + 9, z], [40, DECK_Y + 9, z], 5, 0.8);
  string([-19, DECK_Y + 8, -368], [38, DECK_Y + 8, -368], 10, 1.5);
  string([-7, DECK_Y + 9, 30], [-7, DECK_Y + 9, -40], 10, 1.2); string([7, DECK_Y + 9, 30], [7, DECK_Y + 9, -40], 10, 1.2);

  // 광장 간판 앞 중국식 간판
  const st = tex(['🏮 中华街 美食广场 🏮', '차이나타운 먹자광장'], 1024, 256);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0.35 }));
  sign.position.set(0, 22.5, -404.3); G.add(sign);

  // 정크선 (붉은 돛을 단 중국 배) — 먼 바다 장식
  const junkHull = new THREE.MeshStandardMaterial({ color: 0x6a3a1a, flatShading: true });
  const sailM = new THREE.MeshStandardMaterial({ color: 0xc8402a, side: THREE.DoubleSide, roughness: 0.9 });
  const junks = [];
  for (const [x, z, r] of [[-150, -200, 0.4], [160, -130, 2.2], [185, -560, 1.0], [-170, -780, 2.6], [70, -820, 0.3], [-120, -420, 1.7]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r;
    const h = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 16), junkHull); h.position.y = 0.9; g.add(h);
    const st2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2, 3), junkHull); st2.position.set(0, 2.6, 6.5); g.add(st2);
    for (const [mz, mh] of [[-3, 11], [2.5, 13]]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, mh, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a1a })); mast.position.set(0, 2 + mh / 2, mz); g.add(mast);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(6, mh * 0.75), sailM); sail.position.set(0, 3 + mh * 0.45, mz + 0.4); sail.rotation.y = Math.PI / 2 + 0.2; g.add(sail);
      for (let k = 0; k < 5; k++) { const bt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 6.2), new THREE.MeshStandardMaterial({ color: 0x2a1a10 })); bt.position.set(0, 3 + mh * 0.1 + k * mh * 0.16, mz + 0.4); bt.rotation.y = 0.2; g.add(bt); }
    }
    G.add(g); junks.push({ g, ph: x * 0.1 });
  }

  // 풍등 (하늘로 천천히 날아오르는 불빛)
  const c = document.createElement('canvas'); c.width = c.height = 64; const cg = c.getContext('2d');
  const gr = cg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,160,1)'); gr.addColorStop(0.3, 'rgba(255,140,40,0.9)'); gr.addColorStop(1, 'rgba(255,80,20,0)');
  cg.fillStyle = gr; cg.fillRect(0, 0, 64, 64);
  const skyMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sky = [];
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Sprite(skyMat); const k = 2 + Math.random() * 1.5; s.scale.set(k, k * 1.2, 1);
    const o = { s, x: -180 + Math.random() * 360, z: -760 + Math.random() * 820, y: Math.random() * 140, v: 1.2 + Math.random() * 1.6, ph: Math.random() * 6 };
    s.position.set(o.x, o.y, o.z); G.add(s); sky.push(o);
  }
  return {
    update(t, dt) {
      for (const o of sky) {
        o.y += o.v * dt; if (o.y > 150) { o.y = 2; o.x = -180 + Math.random() * 360; o.z = -760 + Math.random() * 820; }
        o.s.position.set(o.x + Math.sin(t * 0.4 + o.ph) * 3, o.y, o.z + Math.cos(t * 0.3 + o.ph) * 3);
      }
      for (const j of junks) { j.g.position.y = Math.sin(t * 0.8 + j.ph) * 0.25; j.g.rotation.z = Math.sin(t * 0.6 + j.ph) * 0.03; }
    },
  };
}
