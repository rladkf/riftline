// 🥟 셩지엔빠오(生煎包) — 중국어 퀴즈를 맞히면 받는 군만두. 계정에 저장되고, 어느 맵에서든 한적한 쉼터에 가서 먹으며 쉴 수 있다.
import * as THREE from 'three';
import { DECK_Y } from './course.js?v=12';

// 쉼터: 경주 시간은 멈추고, 여기서 앉거나 누워 셩지엔빠오를 먹는다 (yaw = 바라보는 방향)
export const REST_SPOTS = [
  { id: 'teahouse', icon: '🏮', name: '차이나타운 찻집 앞', desc: '홍등 아래 조용한 찻집 골목', pos: [-73, DECK_Y, -352], yaw: -Math.PI / 2 },
  { id: 'pierEnd', icon: '🌅', name: '출발 부두 끝', desc: '노을이 가장 잘 보이는 자리', pos: [0, DECK_Y, 38], yaw: Math.PI },
  { id: 'tree', icon: '🌳', name: '서쪽 언덕 나무 아래', desc: '바람이 시원한 나무 그늘', pos: [-84, DECK_Y, -149], yaw: -Math.PI / 2 },
  { id: 'gullRock', icon: '🪨', name: '갈매기 바위섬', desc: '갈매기들과 함께 쉬는 바위', pos: [52, DECK_Y, -86], yaw: -Math.PI / 2 },
  { id: 'ferry', icon: '🚢', name: '유람선 앞 갑판', desc: '살랑살랑 흔들리는 배 위', pos: [3, 3.0, -339], yaw: 0 },
  { id: 'lighthouse', icon: '🗼', name: '등대섬 바위', desc: '등대 불빛 아래 아늑한 구석', pos: [-12, DECK_Y, -701], yaw: Math.PI * 0.75 },
];

// 쉬면서 먹은 개수로 받는 칭호
export function baoTitle(total) {
  if (total >= 100) return '👑 만두 대왕';
  if (total >= 50) return '🏅 셩지엔빠오 박사';
  if (total >= 25) return '🍽️ 셩지엔빠오 미식가';
  if (total >= 10) return '🥢 만두 탐험가';
  if (total >= 1) return '🌱 만두 새싹';
  return '🥚 아직 한 개도 안 먹어 봤어요';
}

// ---------- 귀여운 셩지엔빠오 그림 (획득 창·버튼에 쓰임) ----------
export function drawBao(size = 220, mood = 'happy') {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const k = size / 220; g.scale(k, k);
  // 반짝이는 뒷배경
  const glow = g.createRadialGradient(110, 118, 20, 110, 118, 108); glow.addColorStop(0, 'rgba(255,236,170,0.95)'); glow.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(110, 118, 108, 0, Math.PI * 2); g.fill();
  // 노릇한 바닥 (군만두라 아래가 바삭)
  g.fillStyle = '#c9781f'; g.beginPath(); g.ellipse(110, 160, 82, 26, 0, 0, Math.PI * 2); g.fill();
  const crust = g.createLinearGradient(0, 140, 0, 178); crust.addColorStop(0, '#f2b245'); crust.addColorStop(1, '#a85a10');
  g.fillStyle = crust; g.beginPath(); g.ellipse(110, 156, 80, 22, 0, 0, Math.PI * 2); g.fill();
  // 하얀 몸통
  const body = g.createRadialGradient(92, 92, 10, 110, 118, 92); body.addColorStop(0, '#ffffff'); body.addColorStop(0.75, '#fff4e2'); body.addColorStop(1, '#f1dcbc');
  g.fillStyle = body; g.beginPath(); g.moveTo(30, 150); g.bezierCurveTo(26, 82, 70, 46, 110, 46); g.bezierCurveTo(150, 46, 194, 82, 190, 150); g.closePath(); g.fill();
  // 꼭대기 주름
  g.strokeStyle = 'rgba(190,150,110,0.7)'; g.lineWidth = 2.2; g.lineCap = 'round';
  for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(110, 52); g.quadraticCurveTo(110 + i * 9, 62, 110 + i * 15, 80); g.stroke(); }
  g.fillStyle = '#f6e6cc'; g.beginPath(); g.ellipse(110, 52, 9, 6, 0, 0, Math.PI * 2); g.fill();
  // 깨 + 쪽파
  g.fillStyle = '#3a2a1a'; for (const [x, y] of [[84, 66], [100, 60], [126, 64], [140, 72], [92, 78], [132, 84]]) { g.beginPath(); g.ellipse(x, y, 2.2, 1.3, 0.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ffffff'; for (const [x, y] of [[76, 74], [118, 58], [148, 80]]) { g.beginPath(); g.ellipse(x, y, 2.4, 1.4, -0.4, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#5cbf4a'; for (const [x, y] of [[106, 70], [120, 74], [96, 70]]) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
  // 얼굴
  g.fillStyle = '#3a2416';
  if (mood === 'sleep') { g.lineWidth = 3.5; g.strokeStyle = '#3a2416'; for (const x of [88, 132]) { g.beginPath(); g.arc(x, 118, 8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); } }
  else for (const x of [88, 132]) { g.beginPath(); g.ellipse(x, 116, 7, 9, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 2.5, 112, 3, 0, Math.PI * 2); g.fill(); g.fillStyle = '#3a2416'; }
  g.fillStyle = 'rgba(255,120,140,0.55)'; for (const x of [72, 148]) { g.beginPath(); g.ellipse(x, 132, 11, 6.5, 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = '#3a2416'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(102, 130); g.quadraticCurveTo(106, 137, 110, 131); g.quadraticCurveTo(114, 137, 118, 130); g.stroke();
  // 김 모락모락
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4;
  for (const [x, d] of [[82, -1], [112, 1], [140, -1]]) { g.beginPath(); g.moveTo(x, 40); g.bezierCurveTo(x + 8 * d, 30, x - 8 * d, 20, x, 8); g.stroke(); }
  // 반짝이
  g.fillStyle = '#fff6b0'; for (const [x, y, r] of [[30, 60, 7], [192, 52, 9], [196, 120, 5]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  return c.toDataURL();
}

// ---------- 3D 셩지엔빠오 ----------
const MATS = {};
function mats() {
  if (MATS.top) return MATS;
  MATS.top = new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.7 });
  MATS.crust = new THREE.MeshStandardMaterial({ color: 0xd98a2a, roughness: 0.55 });
  MATS.dark = new THREE.MeshBasicMaterial({ color: 0x3a2416 });
  MATS.pink = new THREE.MeshBasicMaterial({ color: 0xff9aa8 });
  MATS.green = new THREE.MeshStandardMaterial({ color: 0x5cbf4a });
  return MATS;
}
export function buildBao3D(face = true) {
  const M = mats(); const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.top); top.scale.set(1, 0.8, 1); top.position.y = 0.06; g.add(top);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.29, 0.1, 18), M.crust); bottom.position.y = 0.03; g.add(bottom);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M.top); knot.position.y = 0.32; g.add(knot);
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), M.green); s.position.set(Math.cos(i * 2.1) * 0.09, 0.3, Math.sin(i * 2.1) * 0.09); g.add(s); }
  if (face) {
    for (const x of [-0.1, 0.1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.dark); e.position.set(x, 0.17, -0.26); g.add(e); const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M.pink); b.scale.set(1, 0.5, 0.4); b.position.set(x * 1.8, 0.12, -0.25); g.add(b); }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------- 대나무 찜기: 2단 바구니 + 위 칸에 김 나는 셩지엔빠오 + 옆에 기대 둔 뚜껑 ----------
const STEAMER_TOP = 0.34;
function bambooTex(rows) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#d9b26a'; g.fillRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 8) { g.fillStyle = x % 16 ? '#e6c27c' : '#c99a50'; g.fillRect(x, 0, 6, 64); }       // 대나무 살
  g.fillStyle = 'rgba(120, 72, 24, .55)'; for (let i = 1; i < rows; i++) g.fillRect(0, (64 / rows) * i - 1, 256, 2);  // 엮은 줄
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
}
function weaveTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#c99a50'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64; i += 8) { g.fillStyle = '#e2bd76'; g.fillRect(i, 0, 5, 64); g.fillStyle = 'rgba(160,110,50,.6)'; g.fillRect(0, i, 64, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}
function buildSteamer(S) {
  const g = new THREE.Group(), R = 0.3, H = 0.15;
  const wallM = S(0xffffff, { map: bambooTex(3), side: THREE.DoubleSide });
  const rimM = S(0xa8743a), bottomM = S(0xffffff, { map: weaveTex() }), clothM = S(0xf7f1e2);
  const tier = (y) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 28, 1, true), wallM); w.position.y = y + H / 2; g.add(w);
    for (const ry of [y + 0.012, y + H - 0.012]) { const r = new THREE.Mesh(new THREE.TorusGeometry(R, 0.018, 6, 28), rimM); r.rotation.x = Math.PI / 2; r.position.y = ry; g.add(r); }
    const b = new THREE.Mesh(new THREE.CircleGeometry(R - 0.01, 28), bottomM); b.rotation.x = -Math.PI / 2; b.position.y = y + 0.02; g.add(b);
  };
  tier(0.02); tier(0.02 + H + 0.01);                                     // 2단으로 쌓은 바구니
  const cloth = new THREE.Mesh(new THREE.CircleGeometry(R - 0.03, 24), clothM); cloth.rotation.x = -Math.PI / 2; cloth.position.y = 0.02 + H + 0.04; g.add(cloth);   // 위 칸 면포
  [[0, -0.12], [0.11, 0.07], [-0.11, 0.07]].forEach(([x, z], i) => {     // 위 칸에 옹기종기 셩지엔빠오 3개
    const b = buildBao3D(i === 0); b.scale.setScalar(0.34); b.position.set(x, 0.02 + H + 0.045, z); b.rotation.y = Math.PI + i * 0.5; g.add(b);
  });
  // 뚜껑: 살짝 볼록한 대나무 뚜껑을 찜기 옆에 비스듬히 기대 둠
  const lid = new THREE.Group();
  const lw = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.015, R + 0.015, 0.07, 28, 1, true), wallM); lid.add(lw);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 0.015, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2), S(0xffffff, { map: weaveTex() })); dome.scale.y = 0.22; dome.position.y = 0.035; lid.add(dome);
  const lr = new THREE.Mesh(new THREE.TorusGeometry(R + 0.015, 0.02, 6, 28), rimM); lr.rotation.x = Math.PI / 2; lr.position.y = -0.03; lid.add(lr);
  lid.rotation.set(0, 0, 1.18); lid.position.set(-0.42, R * 0.93, 0.04); g.add(lid);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------- 쉼터 소품: 돗자리 + 작은 상 + 접시 + 대나무 찜기 ----------
export class RestProps {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const S = (c, e) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, e || {}));
    const matTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#e8404a' : '#fff2e0'; g.fillRect(i * 16, j * 16, 16, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const mat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 2.6), S(0xffffff, { map: matTex })); mat.position.y = 0.03; mat.receiveShadow = true; this.group.add(mat);
    const table = new THREE.Group(); table.position.set(0, 0, -0.95); this.group.add(table);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 20), S(0x8a3a1a)); top.position.y = 0.3; top.castShadow = true; table.add(top);
    for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 6), S(0x5a2a10)); l.position.set(Math.cos(i * 2.1) * 0.5, 0.14, Math.sin(i * 2.1) * 0.5); table.add(l); }
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.5, 0.05, 24), S(0xffffff, { roughness: 0.3 })); plate.position.y = 0.36; table.add(plate);
    this.steamer = buildSteamer(S); this.steamer.position.set(-1.12, 0.055, -0.62); this.steamer.rotation.y = 0.4; this.group.add(this.steamer);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 10), S(0xf0f0f0, { roughness: 0.2 })); tea.position.set(0.5, 0.41, -0.3); table.add(tea);
    this.table = table; this.buns = [];
    // 김(스팀)
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.steamMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
    this.steam = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(this.steamMat.clone()); s.scale.set(0.4, 0.4, 1); this.steamer.add(s); this.steam.push({ s, ph: i / 6 }); }
  }
  // 접시 위 만두 개수 (최대 12개까지 보여 줌)
  setPlate(n) {
    for (const b of this.buns) this.table.remove(b);
    this.buns = [];
    const show = Math.min(12, n);
    for (let i = 0; i < show; i++) {
      const b = buildBao3D(true); const ring = i < 6 ? 0 : 1; const k = ring ? i - 6 : i; const cnt = ring ? Math.max(1, show - 6) : Math.min(6, show);
      const a = (k / cnt) * Math.PI * 2 + ring * 0.5; const rad = show === 1 ? 0 : ring ? 0.16 : 0.34;
      b.position.set(Math.cos(a) * rad, 0.38 + ring * 0.12, Math.sin(a) * rad); b.rotation.y = -a + Math.PI / 2; b.scale.setScalar(0.7);
      this.table.add(b); this.buns.push(b);
    }
  }
  show(spot) {
    this.group.position.set(spot.pos[0], spot.pos[1], spot.pos[2]); this.group.rotation.y = spot.yaw; this.group.visible = true;
  }
  hide() { this.group.visible = false; }
  update(t) {
    for (const o of this.steam) { const k = (t * 0.35 + o.ph) % 1; o.s.position.set(Math.sin(k * 6 + o.ph * 9) * 0.1, STEAMER_TOP + 0.05 + k * 1.1, 0); o.s.material.opacity = 0.5 * (1 - k); o.s.scale.setScalar(0.3 + k * 0.5); }
    this.buns.forEach((b, i) => { b.position.y = (i < 6 ? 0.38 : 0.5) + Math.abs(Math.sin(t * 3 + i)) * 0.02; });
  }
}
