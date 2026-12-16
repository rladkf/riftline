// 21. 아이템 — ❓무지개 아이템 상자, 바나나 껍질, 갈매기 택시
import * as THREE from 'three';
import { ITEM_SPOTS } from './extras.js?v=11';

export const MAX_ITEMS = 5; // 아이템은 5개까지 모아 둘 수 있다

// desc: 무엇을 하나요? · tip: 언제 쓰면 좋아요?
export const ITEM_DEFS = {
  rocket: { icon: '🚀', name: '로켓 부스터', desc: '2.6초 동안 엄청 빨라져요', tip: '긴 직선 길에서 쓰면 최고!' },
  jump: { icon: '🦘', name: '슈퍼 점프', desc: '아주 높이(약 10m) 뛰어올라요', tip: '바리케이드·높은 곳·바다 건너기에' },
  dash: { icon: '💨', name: '대시', desc: '바라보는 쪽으로 순간 돌진!', tip: '짧은 틈을 건너거나 조금만 더 가야 할 때' },
  gull: { icon: '🕊️', name: '갈매기 택시', desc: '갈매기가 다음 관문까지 태워다 줘요', tip: '길을 잃었거나 많이 뒤처졌을 때' },
  banana: { icon: '🍌', name: '바나나 껍질', desc: '내 뒤에 떨어뜨려요. 밟은 상대는 미끄덩!', tip: '뒤에서 라이벌이 쫓아올 때' },
  giant: { icon: '💪', name: '거대화', desc: '7초 동안 몸이 2배! 부딪힌 상대를 날려 버리고 바나나도 무시해요', tip: '라이벌과 몸싸움할 때' },
  magnet: { icon: '🧲', name: '자석', desc: '7초 동안 25m 안의 ✨등불 조각을 끌어와요', tip: '조각이 높은 곳이나 물 위에 있을 때' },
  shield: { icon: '🛡️', name: '보호막', desc: '바다에 빠지면 한 번, 마지막으로 밟은 땅으로 구해 줘요', tip: '어려운 점프 바로 전에 미리 쓰기' },
  jjajang: { icon: '🍜', name: '짜장 파워', desc: '🏮차이나타운 전용! 니트로 1개 + 순간 부스터', tip: '차이나타운 맵에서만 나와요' },
};
// 2. 모드에 맞는 아이템 비율
//  - 혼자 달리는 모드(스테이지·기록전·끝없는 파도): 남을 방해하는 🍌바나나는 안 나오고, 몸싸움용 💪거대화도 드물게
//  - 여럿이 겨루는 모드(컴퓨터 대전·온라인·라이벌 단계): 방해 아이템도 나와요
//  - 🧲자석은 ✨등불 조각이 있을 때만 · 🍜짜장 파워는 차이나타운에서만
const SOLO_POOL = { rocket: 16, jump: 12, dash: 16, gull: 8, banana: 0, giant: 3, magnet: 12, shield: 15, jjajang: 16 };
const RACE_POOL = { rocket: 14, jump: 9, dash: 12, gull: 7, banana: 14, giant: 10, magnet: 7, shield: 10, jjajang: 14 };

// o = { race, behind, leading, chinatown, shards }
export function rollItem(o = {}) {
  const base = o.race ? RACE_POOL : SOLO_POOL;
  const pool = Object.entries(base)
    .filter(([id, w]) => w > 0 && (id !== 'jjajang' || o.chinatown) && (id !== 'magnet' || o.shards))
    .map(([id, w]) => {
      let k = w;
      if (o.behind && (id === 'gull' || id === 'rocket')) k *= 2.2;       // 뒤처지면 따라잡는 아이템
      if (o.behind && id === 'banana') k *= 0.4;
      if (o.leading && (id === 'banana' || id === 'shield')) k *= 1.6;   // 1등이면 지키는 아이템
      if (o.leading && (id === 'gull' || id === 'rocket')) k *= 0.5;
      return [id, k];
    });
  const total = pool.reduce((a, p) => a + p[1], 0);
  let r = Math.random() * total;
  for (const [id, w] of pool) { r -= w; if (r <= 0) return id; }
  return 'dash';
}

function makeBoxTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 128, 128);
  grd.addColorStop(0, '#ff6ad5'); grd.addColorStop(0.35, '#ffd24a'); grd.addColorStop(0.7, '#4ff3e3'); grd.addColorStop(1, '#7a7dff');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 116);
  g.fillStyle = '#ffffff'; g.font = 'bold 92px "Jua", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(60,20,80,0.85)'; g.strokeText('?', 64, 70); g.fillText('?', 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeGlowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function makeLabelTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 72; const g = c.getContext('2d');
  g.fillStyle = 'rgba(40, 10, 70, 0.85)';
  g.beginPath(); g.moveTo(20, 4); g.arcTo(252, 4, 252, 68, 30); g.arcTo(252, 68, 4, 68, 30); g.arcTo(4, 68, 4, 4, 30); g.arcTo(4, 4, 252, 4, 30); g.fill();
  g.strokeStyle = '#ffd24a'; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#fff2a8'; g.font = '500 40px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('🎁 아이템', 128, 38);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeBanana() {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffe14a, emissive: 0x6a5a00, emissiveIntensity: 0.5, roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), yellow);
    p.scale.set(0.6, 0.25, 1.6); p.position.set(Math.sin(a) * 0.35, 0.06, Math.cos(a) * 0.35); p.rotation.y = a; p.castShadow = true; g.add(p);
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x6b4a1a }));
  top.position.y = 0.18; g.add(top);
  g.scale.setScalar(1.4);
  return g;
}

function makeGull() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x9aa4b0, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), white); body.scale.set(0.9, 0.8, 1.6); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), white); head.position.set(0, 0.35, -0.85); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0xffa53a }));
  beak.rotation.x = -Math.PI / 2; beak.position.set(0, 0.3, -1.3); g.add(beak);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    e.position.set(s * 0.2, 0.45, -1.1); g.add(e);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.4, 0.15, 0); g.add(pivot);
    const w = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.8), white); w.position.x = s * 1.0; pivot.add(w);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.6), grey); tip.position.x = s * 2.1; pivot.add(tip);
    wings.push({ pivot, s });
  }
  g.userData.wings = wings;
  return g;
}

export class Items {
  constructor(scene) {
    this.scene = scene; this.boxes = []; this.bananas = []; this.seq = 0; this.enabled = false;
    const tex = makeBoxTex();
    this.boxGeo = new THREE.BoxGeometry(1.8, 1.8, 1.8);
    this.boxMat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, transparent: true, opacity: 0.95, roughness: 0.3 });
    this.glowMat = new THREE.SpriteMaterial({ map: makeGlowTex(), color: 0xffe9ff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
    this.labelMat = new THREE.SpriteMaterial({ map: makeLabelTex(), transparent: true, depthWrite: false });
    this.ringGeo = new THREE.RingGeometry(1.5, 2.0, 32);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xff8ae8, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
    this.bananaProto = makeBanana();
    this.gull = makeGull(); this.gull.visible = false; scene.add(this.gull);
  }

  setup(enabled, bananaList = []) {
    this.clear(); this.enabled = enabled;
    if (enabled) {
      for (const s of ITEM_SPOTS) {
        const g = new THREE.Group();
        const m = new THREE.Mesh(this.boxGeo, this.boxMat); m.castShadow = true; g.add(m);
        const glow = new THREE.Sprite(this.glowMat); glow.scale.set(4.5, 4.5, 1); g.add(glow);
        const label = new THREE.Sprite(this.labelMat); label.scale.set(3.4, 0.95, 1); label.position.y = 2.0; g.add(label);
        const onMonster = !Array.isArray(s);
        let ring = null;
        if (!onMonster) {
          ring = new THREE.Mesh(this.ringGeo, this.ringMat); ring.rotation.x = -Math.PI / 2;
          ring.position.set(s[0], s[1] + 0.06, s[2]); this.scene.add(ring);
        }
        const base = onMonster ? null : new THREE.Vector3(s[0], s[1] + 1.6, s[2]);
        if (base) g.position.copy(base);
        this.scene.add(g);
        this.boxes.push({ g, m, ring, base, spot: s, active: true, timer: 0, ph: Math.random() * 6, pop: 1 });
      }
    }
    bananaList.forEach((p, i) => this.addBanana(p[0], p[1], p[2], { id: 'fix' + i, life: Infinity }));
  }

  clear() {
    for (const b of this.boxes) { this.scene.remove(b.g); if (b.ring) this.scene.remove(b.ring); }
    for (const b of this.bananas) this.scene.remove(b.g);
    this.boxes = []; this.bananas = [];
    this.gull.visible = false;
  }

  update(t, dt, monster) {
    this.boxMat.emissive.setHSL((t * 0.15) % 1, 0.7, 0.55);
    this.ringMat.opacity = 0.4 + 0.25 * Math.sin(t * 4);
    for (const b of this.boxes) {
      if (!b.active) {
        b.timer -= dt;
        if (b.timer <= 0) { b.active = true; b.g.visible = true; if (b.ring) b.ring.visible = true; b.pop = 0; }
      }
      if (b.spot.m !== undefined) {
        if (monster) { monster.surfacePoint(b.spot.m, b.spot.q || 0, b.g.position); b.g.position.y += 1.9; }
      } else b.g.position.y = b.base.y + Math.sin(t * 2.2 + b.ph) * 0.25;
      b.m.rotation.set(t * 0.9 + b.ph, t * 1.3 + b.ph, 0);
      if (b.pop < 1) { b.pop = Math.min(1, b.pop + dt * 3); b.g.scale.setScalar(b.pop); }
    }
    for (let i = this.bananas.length - 1; i >= 0; i--) {
      const b = this.bananas[i];
      if (b.grace > 0) b.grace -= dt;
      if (b.life !== Infinity) {
        b.life -= dt;
        if (b.life <= 0) { this.scene.remove(b.g); this.bananas.splice(i, 1); }
      }
    }
  }

  // 아이템 상자에 닿으면 상자 위치를 돌려준다 (4초 뒤 다시 생김)
  takeBox(pos, radius = 2.8) {
    for (const b of this.boxes) {
      if (!b.active) continue;
      const p = b.g.position;
      const dx = pos.x - p.x, dz = pos.z - p.z, dy = pos.y + 1.0 - p.y;
      if (dx * dx + dz * dz < radius * radius && dy > -3.5 && dy < 3.5) {
        b.active = false; b.g.visible = false; if (b.ring) b.ring.visible = false; b.timer = 4;
        return p.clone();
      }
    }
    return null;
  }

  addBanana(x, y, z, o = {}) {
    const id = o.id || ('b' + (++this.seq) + Math.random().toString(36).slice(2, 6));
    if (this.bananas.some((b) => b.id === id)) return id;
    const g = this.bananaProto.clone(); g.position.set(x, y + 0.12, z); g.rotation.y = Math.random() * 6; this.scene.add(g);
    this.bananas.push({ id, g, pos: g.position, life: o.life === undefined ? 30 : o.life, owner: o.owner || null, grace: o.grace || 0 });
    return id;
  }

  removeBanana(id) {
    const i = this.bananas.findIndex((b) => b.id === id);
    if (i >= 0) { this.scene.remove(this.bananas[i].g); this.bananas.splice(i, 1); }
  }

  hitBanana(pos, radius = 1.4, who = null) {
    for (const b of this.bananas) {
      if (b.owner && b.owner === who && b.grace > 0) continue;
      const dx = pos.x - b.pos.x, dz = pos.z - b.pos.z;
      if (Math.abs(pos.y - b.pos.y) < 1.6 && dx * dx + dz * dz < radius * radius) return b;
    }
    return null;
  }

  updateGull(on, pos, yaw, t, scale = 1) {
    this.gull.visible = on;
    if (!on) return;
    this.gull.position.set(pos.x, pos.y + 3.4 * scale, pos.z);
    this.gull.rotation.y = yaw;
    this.gull.scale.setScalar(1.2 * scale);
    for (const w of this.gull.userData.wings) w.pivot.rotation.z = w.s * Math.sin(t * 14) * 0.6;
  }
}
