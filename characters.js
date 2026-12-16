// 18. 캐릭터 7종 — 2등신 귀여운 3D 모델 + 능력치 + 특수 능력 + 360° 미리보기
import * as THREE from 'three';

export const STAT_LABELS = [['speed', '최고 속도'], ['accel', '가속'], ['handling', '핸들링'], ['jump', '점프'], ['weight', '무게']];

export const CHARACTERS = [
  {
    id: 'lupi', name: '루피', emoji: '🧒', kind: 'human', desc: '노을항의 씩씩한 등대지기 견습생. 뭐든 골고루 잘해요!',
    colors: { body: 0xff7a2f, head: 0xffcf9e, hand: 0xffcf9e, accent: 0x1f2d5a, strip: 0x3ff6ff, scarf: 0xe63946, pants: 0x2b3444, hair: 0x5a3420 },
    stats: { speed: 3, accel: 3, handling: 3, jump: 3, weight: 3 },
    ability: { name: '🔥 준비된 수호대', text: '출발할 때 니트로 1개를 갖고 시작해요.' },
  },
  {
    id: 'nyang', name: '냥냥', emoji: '🐱', kind: 'cat', desc: '차이나타운 지붕을 뛰어다니던 날쌘 고양이. 코너링의 달인!',
    colors: { body: 0xff9cc2, head: 0xfff1e0, hand: 0xfff1e0, accent: 0xff7ab0, strip: 0xff5d8f, scarf: 0xffd166, pants: 0xf7d6e4, ear: 0xffb3c6 },
    stats: { speed: 3, accel: 4, handling: 5, jump: 3, weight: 2 },
    ability: { name: '🐾 드리프트 장인', text: '드리프트 게이지가 1.5배 빨리 차고, 높이 날았다 착지하면 미니 부스터!' },
  },
  {
    id: 'toto', name: '토토', emoji: '🐰', kind: 'rabbit', desc: '깡충깡충 하늘을 나는 토끼. 점프는 아무도 못 따라와요!',
    colors: { body: 0x7fd8ff, head: 0xffffff, hand: 0xffffff, accent: 0x3a86ff, strip: 0x3a86ff, scarf: 0xff8fab, pants: 0xdff4ff, ear: 0xffc2d6 },
    stats: { speed: 3, accel: 3, handling: 3, jump: 5, weight: 2 },
    ability: { name: '🦘 2단 점프', text: '공중에서 Space를 한 번 더 누르면 한 번 더 뛰어올라요.' },
  },
  {
    id: 'gomdol', name: '곰돌', emoji: '🐻', kind: 'bear', desc: '항구 짐꾼 출신 힘센 곰. 부딪히면 다들 튕겨 나가요!',
    colors: { body: 0x2f6f5a, head: 0xa8703f, hand: 0xa8703f, accent: 0xf2d2a8, strip: 0xffd166, scarf: 0xffa53a, pants: 0x6b4a2a, ear: 0xf2d2a8 },
    stats: { speed: 4, accel: 2, handling: 2, jump: 2, weight: 5 },
    ability: { name: '💪 듬직한 몸', text: '부딪히면 상대가 크게 밀려나고, 바나나 껍질에도 미끄러지지 않아요.' },
  },
  {
    id: 'pengi', name: '펭이', emoji: '🐧', kind: 'penguin', desc: '바다 수영 챔피언 펭귄. 물에 빠지는 건 무섭지 않아!',
    colors: { body: 0x232a3e, head: 0x232a3e, hand: 0x232a3e, accent: 0xffffff, belly: 0xffffff, strip: 0x5ff6ff, scarf: 0x4cc9f0, pants: 0x232a3e, shoe: 0xffa53a },
    stats: { speed: 2, accel: 4, handling: 4, jump: 2, weight: 3 },
    ability: { name: '🌊 물수제비', text: '바다에 빠져도 20초에 한 번, 퐁! 튀어 올라 마지막 땅으로 돌아가요.' },
  },
  {
    id: 'bbang', name: '빵빵', emoji: '🐼', kind: 'panda', desc: '인천 차이나타운 만두가게 막내 판다. 중국어도 조금 알아요!',
    colors: { body: 0xd62839, head: 0xffffff, hand: 0x1c1c1c, accent: 0xffd24a, strip: 0xffd24a, scarf: 0xffd24a, pants: 0x1c1c1c, patch: 0x1c1c1c },
    stats: { speed: 3, accel: 3, handling: 3, jump: 3, weight: 4 },
    ability: { name: '🏮 차이나타운 단골', text: '와이어가 30% 더 멀리 닿고 스윙 힘이 세요. 중국어 퀴즈를 틀려도 2초만 얼어요.' },
  },
  {
    id: 'bolt', name: '볼트', emoji: '🤖', kind: 'robot', desc: '등대 정비용 꼬마 로봇. 터보 엔진으로 쌩쌩 달려요!',
    colors: { body: 0x9aa6b8, head: 0xd8e0ea, hand: 0x5a6478, accent: 0x00e5ff, strip: 0x00e5ff, scarf: 0xff3d6e, pants: 0x5a6478 },
    stats: { speed: 5, accel: 3, handling: 2, jump: 3, weight: 3 },
    ability: { name: '⚡ 터보 엔진', text: '니트로를 3개까지 모을 수 있고, 니트로가 30% 더 오래가요.' },
  },
];

export function getChar(id) { return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0]; }

// 능력치(1~5) → 실제 게임 배율
export function statsOf(defOrId) {
  const d = typeof defOrId === 'string' ? getChar(defOrId) : (defOrId || CHARACTERS[0]);
  const s = d.stats;
  return {
    speedMul: 0.85 + 0.05 * s.speed, accMul: 0.7 + 0.1 * s.accel, turnMul: 0.76 + 0.08 * s.handling,
    jumpMul: 0.88 + 0.04 * s.jump, weight: 0.4 + 0.2 * s.weight,
    driftCharge: d.id === 'nyang' ? 1.5 : 1, landBoost: d.id === 'nyang',
    nitroMax: d.id === 'bolt' ? 3 : 2, nitroStart: d.id === 'lupi' ? 1 : 0, boostDur: d.id === 'bolt' ? 1.3 : 1,
    doubleJump: d.id === 'toto', seaSkip: d.id === 'pengi', noSlip: d.id === 'gomdol',
    wireRange: d.id === 'bbang' ? 1.3 : 1, wirePump: d.id === 'bbang' ? 1.5 : 1, quizFreeze: d.id === 'bbang' ? 2 : 5,
  };
}

// ---------- 모델 ----------
let glowTex = null;
function getGlowTex() {
  if (glowTex) return glowTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(cv); return glowTex;
}

export function buildRider(defOrId, override) {
  const def = typeof defOrId === 'string' ? getChar(defOrId) : (defOrId || CHARACTERS[0]);
  const kind = def.kind;
  const c = Object.assign({ body: 0xff7a2f, head: 0xffcf9e, hand: 0xffcf9e, accent: 0x1f2d5a, strip: 0x3ff6ff, scarf: 0xe63946, pants: 0x2b3444, board: 0x1b2135, shoe: 0xf4f4f4 }, def.colors, override || {});
  const metal = kind === 'robot' ? { metalness: 0.6, roughness: 0.3 } : null;
  const M = (col, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.55 }, extra || {}));
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
  const root = new THREE.Group();
  const tilt = new THREE.Group(); root.add(tilt);

  // 제트보드
  const board = new THREE.Group(); tilt.add(board);
  const boardM = M(c.board, { metalness: 0.4, roughness: 0.35 });
  add(board, new THREE.BoxGeometry(0.72, 0.14, 2.0), boardM, 0, 0.36, 0);
  const nose = add(board, new THREE.CylinderGeometry(0.36, 0.36, 0.14, 12, 1, false, 0, Math.PI), boardM, 0, 0.36, -1.0); nose.rotation.y = Math.PI / 2;
  const stripMat = new THREE.MeshStandardMaterial({ color: c.strip, emissive: c.strip, emissiveIntensity: 2.2, roughness: 0.3 });
  add(board, new THREE.BoxGeometry(0.76, 0.04, 1.9), stripMat, 0, 0.3, 0.05);
  const as = new THREE.Shape(); as.moveTo(0, -0.42); as.lineTo(0.26, 0.05); as.lineTo(0.1, 0.05); as.lineTo(0.1, 0.32); as.lineTo(-0.1, 0.32); as.lineTo(-0.1, 0.05); as.lineTo(-0.26, 0.05); as.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(as), new THREE.MeshBasicMaterial({ color: c.strip, side: THREE.DoubleSide }));
  arrow.rotation.x = -Math.PI / 2; arrow.position.set(0, 0.44, -0.62); board.add(arrow);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.9, 7, 12, 1, true), new THREE.MeshBasicMaterial({ color: c.strip, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.x = -Math.PI / 2; beam.position.set(0, 0.38, -4.6); board.add(beam);
  add(board, sph(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0.4, -1.12);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.0), new THREE.MeshBasicMaterial({ map: getGlowTex(), color: c.strip, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  under.rotation.x = -Math.PI / 2; under.position.y = 0.05; root.add(under);
  const flames = [];
  for (const s of [-1, 1]) {
    add(board, new THREE.CylinderGeometry(0.12, 0.15, 0.4, 8), M(0x55606e, { metalness: 0.7 }), s * 0.2, 0.3, 1.0).rotation.x = Math.PI / 2;
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x7ff4ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    fl.geometry.translate(0, -0.45, 0); fl.rotation.x = -Math.PI / 2; fl.position.set(s * 0.2, 0.3, 1.2); board.add(fl); flames.push(fl);
  }

  // 몸
  const body = new THREE.Group(); tilt.add(body);
  const bodyM = M(c.body, metal), headM = M(c.head, metal), pantsM = M(c.pants, metal), handM = M(c.hand, metal);
  const darkM = M(0x16161e, { roughness: 0.3 }), whiteM = M(0xffffff, { roughness: 0.25 }), blushM = M(0xff8fa8, { roughness: 0.8 });
  const legL = add(body, new THREE.CapsuleGeometry(0.11, 0.28, 4, 8), pantsM, -0.15, 0.68, 0.02);
  const legR = add(body, new THREE.CapsuleGeometry(0.11, 0.28, 4, 8), pantsM, 0.15, 0.68, 0.02);
  const shoes = [-1, 1].map((s) => { const m = add(body, sph(0.14, 10, 8), M(c.shoe), s * 0.15, 0.48, -0.05); m.scale.set(1, 0.6, 1.4); return m; });
  const torso = new THREE.Group(); torso.position.set(0, 0.98, 0); body.add(torso);
  const trunk = kind === 'robot' ? add(torso, new THREE.BoxGeometry(0.56, 0.62, 0.42), bodyM, 0, 0.2, 0) : add(torso, new THREE.CapsuleGeometry(0.27, 0.26, 6, 14), bodyM, 0, 0.2, 0);
  if (kind !== 'robot') trunk.scale.set(1, 1, 0.85);
  if (c.belly) add(torso, sph(0.22), M(c.belly), 0, 0.15, -0.13).scale.set(1, 1.25, 0.6);
  if (kind === 'panda') for (const y of [0.32, 0.12]) add(torso, sph(0.04, 8, 6), M(c.accent, { metalness: 0.6, roughness: 0.3 }), 0, y, -0.24);
  if (kind === 'robot') add(torso, new THREE.BoxGeometry(0.3, 0.16, 0.05), new THREE.MeshStandardMaterial({ color: 0x0a1a2a, emissive: c.accent, emissiveIntensity: 1.2 }), 0, 0.28, -0.22);
  // 등불 배낭 (등대 수호대의 상징)
  const lampG = new THREE.Group(); lampG.position.set(0, 0.25, 0.3); torso.add(lampG);
  add(lampG, new THREE.CylinderGeometry(0.13, 0.13, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffc040, emissiveIntensity: 2.2, transparent: true, opacity: 0.95 }), 0, 0, 0);
  for (const y of [0.15, -0.15]) add(lampG, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10), M(0x8a5a2a), 0, y, 0);
  for (const s of [-1, 1]) add(torso, new THREE.BoxGeometry(0.05, 0.55, 0.05), M(0x5a3b22), s * 0.16, 0.25, 0.17);
  // 팔
  const armL = new THREE.Group(); armL.position.set(-0.3, 0.42, 0); torso.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.3, 0.42, 0); torso.add(armR);
  for (const a of [armL, armR]) {
    const arm = add(a, new THREE.CapsuleGeometry(0.075, 0.26, 4, 8), bodyM, 0, -0.2, 0);
    if (kind === 'penguin') arm.scale.set(0.7, 1.1, 1.6);
    else add(a, sph(0.09, 10, 8), handM, 0, -0.4, 0);
  }
  // 머리
  const head = new THREE.Group(); head.position.set(0, 0.86, 0); torso.add(head);
  const ears = [];
  function face(z, o = {}) {
    for (const s of [-1, 1]) {
      const ew = add(head, sph(0.085, 12, 10), whiteM, s * 0.15, 0.04, z); ew.scale.set(1, 1.25, 0.6);
      const p = add(head, sph(0.06, 10, 8), darkM, s * 0.15, 0.03, z - 0.03); p.scale.set(1, 1.2, 0.6);
      add(head, sph(0.022, 6, 6), whiteM, s * 0.15 + 0.025, 0.07, z - 0.065);
      if (o.blush !== false) { const b = add(head, sph(0.055, 8, 6), blushM, s * 0.26, -0.08, z + 0.05); b.scale.set(1.3, 0.7, 0.4); }
    }
    if (o.mouth !== false) { const m = add(head, new THREE.TorusGeometry(0.045, 0.014, 6, 12, Math.PI), darkM, 0, -0.11, z - 0.05); m.rotation.z = Math.PI; }
  }
  if (kind === 'robot') {
    add(head, new THREE.BoxGeometry(0.74, 0.6, 0.62), headM, 0, 0, 0);
    add(head, new THREE.BoxGeometry(0.62, 0.3, 0.05), new THREE.MeshStandardMaterial({ color: 0x0a1424, roughness: 0.2 }), 0, 0.03, -0.31);
    const eyeM = new THREE.MeshStandardMaterial({ color: c.accent, emissive: c.accent, emissiveIntensity: 2.2 });
    for (const s of [-1, 1]) { add(head, sph(0.07, 10, 8), eyeM, s * 0.15, 0.05, -0.33).scale.set(1, 1.3, 0.5); add(head, new THREE.CylinderGeometry(0.08, 0.08, 0.1, 10), M(0x5a6478, metal), s * 0.4, 0, 0).rotation.z = Math.PI / 2; }
    add(head, new THREE.BoxGeometry(0.16, 0.03, 0.03), eyeM, 0, -0.08, -0.34);
    add(head, new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), M(0x5a6478, metal), 0, 0.42, 0);
    const ball = add(head, sph(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff3d6e, emissive: 0xff3d6e, emissiveIntensity: 2 }), 0, 0.56, 0); ears.push(ball);
  } else {
    add(head, sph(0.42, 24, 18), headM, 0, 0, 0);
    if (kind === 'human') {
      add(head, sph(0.43, 18, 14), M(c.hair), 0, 0.03, 0.06);
      add(head, new THREE.SphereGeometry(0.445, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(c.accent), 0, 0.06, 0);
      add(head, new THREE.BoxGeometry(0.46, 0.04, 0.3), M(c.accent), 0, 0.09, -0.42);
      add(head, sph(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: c.strip, emissive: c.strip, emissiveIntensity: 1.5 }), 0, 0.27, -0.37);
      face(-0.36);
    } else if (kind === 'cat') {
      for (const s of [-1, 1]) {
        const e = add(head, new THREE.ConeGeometry(0.14, 0.3, 4), headM, s * 0.25, 0.36, 0.02); e.rotation.z = -s * 0.35; ears.push(e);
        const ei = add(head, new THREE.ConeGeometry(0.08, 0.18, 4), M(c.ear), s * 0.25, 0.34, -0.06); ei.rotation.z = -s * 0.35;
        for (const k of [-1, 1]) { const w = add(head, new THREE.BoxGeometry(0.2, 0.01, 0.01), darkM, s * 0.34, -0.06 + k * 0.03, -0.3); w.rotation.z = s * k * 0.15; }
      }
      add(head, sph(0.035, 8, 6), M(0xff6f91), 0, -0.04, -0.42);
      face(-0.36);
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 6, 16, Math.PI * 1.3), bodyM); tail.position.set(0, 0.8, 0.32); tail.rotation.y = Math.PI / 2; tail.castShadow = true; body.add(tail); root.userData.tail = tail;
    } else if (kind === 'rabbit') {
      for (const s of [-1, 1]) {
        const e = add(head, new THREE.CapsuleGeometry(0.085, 0.42, 4, 8), headM, s * 0.14, 0.6, 0.04); e.rotation.z = -s * 0.15; ears.push(e);
        const ei = add(head, new THREE.CapsuleGeometry(0.045, 0.32, 4, 6), M(c.ear), s * 0.14, 0.6, -0.02); ei.rotation.z = -s * 0.15;
      }
      add(head, sph(0.035, 8, 6), M(0xff8fab), 0, -0.05, -0.42);
      face(-0.36);
      add(body, sph(0.13, 10, 8), headM, 0, 0.82, 0.3);
    } else if (kind === 'bear') {
      for (const s of [-1, 1]) { const e = add(head, sph(0.13, 12, 10), headM, s * 0.3, 0.3, 0.05); ears.push(e); add(head, sph(0.07, 8, 6), M(c.ear), s * 0.3, 0.3, -0.04); }
      add(head, sph(0.17, 14, 10), M(c.accent), 0, -0.1, -0.33).scale.set(1.1, 0.8, 0.7);
      add(head, sph(0.055, 8, 6), darkM, 0, -0.04, -0.46).scale.set(1.3, 1, 1);
      face(-0.36, { mouth: false });
      const m = add(head, new THREE.TorusGeometry(0.04, 0.013, 6, 12, Math.PI), darkM, 0, -0.15, -0.45); m.rotation.z = Math.PI;
    } else if (kind === 'penguin') {
      add(head, sph(0.33, 18, 14), M(c.belly), 0, -0.03, -0.25).scale.set(1.15, 0.95, 0.6);
      const beak = add(head, new THREE.ConeGeometry(0.07, 0.18, 8), M(0xffa53a), 0, -0.1, -0.5); beak.rotation.x = -Math.PI / 2;
      face(-0.42, { mouth: false });
      const tuft = add(head, new THREE.ConeGeometry(0.05, 0.16, 6), headM, 0, 0.45, 0); ears.push(tuft);
    } else if (kind === 'panda') {
      const patchM = M(c.patch);
      for (const s of [-1, 1]) {
        const e = add(head, sph(0.13, 12, 10), patchM, s * 0.29, 0.31, 0.05); ears.push(e);
        const pt = add(head, sph(0.1, 10, 8), patchM, s * 0.15, 0.03, -0.355); pt.scale.set(1, 1.35, 0.5); pt.rotation.z = s * 0.4;
      }
      add(head, sph(0.045, 8, 6), patchM, 0, -0.06, -0.42);
      face(-0.375);
      add(head, new THREE.CylinderGeometry(0.06, 0.09, 0.08, 10), M(c.body), 0.17, 0.4, 0.1).rotation.z = -0.4;
    }
  }
  // 스카프
  const scarf = new THREE.Group(); scarf.position.set(0, 0.5, 0.2); torso.add(scarf);
  add(torso, new THREE.TorusGeometry(0.22, 0.06, 6, 14), M(c.scarf), 0, 0.52, 0).rotation.x = Math.PI / 2;
  const sc1 = add(scarf, new THREE.BoxGeometry(0.11, 0.035, 0.55), M(c.scarf), -0.06, 0, 0.27);
  const sc2 = add(scarf, new THREE.BoxGeometry(0.09, 0.035, 0.45), M(c.scarf), 0.07, -0.04, 0.23);

  Object.assign(root.userData, { tilt, board, body, torso, trunk, shoes, armL, armR, legL, legR, head, scarf, sc1, sc2, flames, beam, under, stripMat, ears, charId: def.id, trunkScale: trunk.scale.clone() });
  return root;
}

// 포즈 갱신 (플레이어·컴퓨터·온라인 친구 공용)
export function poseRider(rider, s) {
  const u = rider.userData; const t = s.time;
  u.tilt.rotation.z = s.lean;
  u.tilt.rotation.x = s.pitch;
  const crouch = s.crouch;
  u.body.position.y = -crouch * 0.2;
  u.torso.rotation.x = -0.12 - crouch * 0.3;
  u.legL.rotation.x = crouch * 0.3; u.legR.rotation.x = -crouch * 0.2;
  if (s.wire) { u.armR.rotation.set(-2.9, 0, 0.15); u.armL.rotation.set(0.3, 0, -0.9); }
  else if (s.air) { u.armL.rotation.set(-0.4, 0, -1.1 + Math.sin(t * 6) * 0.1); u.armR.rotation.set(-0.4, 0, 1.1 - Math.sin(t * 6) * 0.1); }
  else { u.armL.rotation.set(0.2, 0, -0.45 - s.lean * 0.6); u.armR.rotation.set(0.2, 0, 0.45 - s.lean * 0.6); }
  u.head.rotation.z = Math.sin(t * 2.6) * 0.05 - s.lean * 0.3;
  if (u.ears) u.ears.forEach((e, i) => { e.rotation.x = Math.sin(t * 7 + i) * 0.12 * Math.min(1, s.speed / 20 + 0.3); });
  if (u.tail) u.tail.rotation.z = Math.sin(t * 5) * 0.35;
  const flutter = Math.min(1, s.speed / 25);
  u.scarf.rotation.x = 0.2 + flutter * 0.9 + Math.sin(t * 22) * 0.15 * flutter;
  u.sc1.rotation.y = Math.sin(t * 17) * 0.3 * flutter; u.sc2.rotation.y = Math.sin(t * 19 + 1) * 0.3 * flutter;
  const thr = s.throttle;
  for (const f of u.flames) { f.scale.set(1, 0.4 + thr * 1.2 + (s.boost ? 1.6 : 0) + Math.random() * 0.25, 1); f.material.color.setHex(s.boost ? 0xffb040 : 0x7ff4ff); }
  u.beam.material.opacity = s.air ? 0.3 : 0.14;
  u.under.material.opacity = s.air ? 0.15 : 0.7;
  u.under.position.y = s.groundGap !== undefined ? -s.groundGap + 0.05 : 0.05;
  u.stripMat.emissiveIntensity = 1.6 + (s.boost ? 2 : 0) + Math.sin(t * 8) * 0.3;
  applyEmote(rider, s.emote || null, t);
  setBelly(rider, s.belly || 0);
}

// 🥟 많이 먹으면 배가 볼록 (0~1)
export function setBelly(rider, k) {
  const u = rider.userData; if (!u.trunk) return;
  const b = 1 + 0.45 * Math.max(0, Math.min(1, k));
  u.trunk.scale.set(u.trunkScale.x * b, u.trunkScale.y * (1 + 0.08 * k), u.trunkScale.z * b * 1.08);
}

// 15. 결과 표정: 'cheer' = 두 팔 번쩍 들고 폴짝폴짝 · 'cry' = 고개 숙이고 눈물 뚝뚝
const REST = new Set(['sit', 'sitEat', 'lie', 'lieEat', 'burp', 'lieBurp']);
export function applyEmote(rider, emote, t) {
  const u = rider.userData;
  // 🥟 쉼터 자세: 보드를 내려놓고 앉거나 눕는다
  const rest = REST.has(emote);
  if (u.board) { u.board.visible = !rest; u.beam.visible = !rest; u.under.visible = !rest; }
  if (!u.legBase) u.legBase = [u.legL.position.clone(), u.legR.position.clone(), u.shoes[0].position.clone(), u.shoes[1].position.clone()];
  u.tilt.position.y = 0;
  if (!rest) { u.legL.position.copy(u.legBase[0]); u.legR.position.copy(u.legBase[1]); u.shoes[0].position.copy(u.legBase[2]); u.shoes[1].position.copy(u.legBase[3]); }
  if (rest) {
    if (u.tears) for (const d of u.tears) d.visible = false;
    const lying = emote === 'lie' || emote === 'lieEat' || emote === 'lieBurp';
    const breath = Math.sin(t * 2.2) * 0.02;
    u.tilt.rotation.z = 0;
    // 다리를 앞으로 쭉 (앉기) / 그대로 (눕기)
    for (const [leg, base, sh, shBase] of [[u.legL, u.legBase[0], u.shoes[0], u.legBase[2]], [u.legR, u.legBase[1], u.shoes[1], u.legBase[3]]]) {
      if (lying) { leg.position.copy(base); leg.rotation.x = 0.05; sh.position.copy(shBase); }
      else { leg.position.set(base.x, 0.6, -0.22); leg.rotation.x = -Math.PI / 2 + 0.15; sh.position.set(shBase.x, 0.58, -0.48); }
    }
    if (lying) {
      u.tilt.rotation.x = Math.PI / 2 - 0.12; u.tilt.position.y = 0.32;
      u.body.position.y = breath; u.torso.rotation.x = 0;
      u.armL.rotation.set(Math.PI - 0.3, 0, -0.9);              // 팔베개
      u.head.rotation.x = emote === 'lieBurp' ? -0.4 : -0.15; u.head.rotation.z = Math.sin(t * 0.8) * 0.1;
    } else {
      u.body.position.y = -0.42 + breath; u.torso.rotation.x = emote === 'burp' ? 0.35 : 0.08;
      u.armL.rotation.set(0.25, 0, -0.35);
      u.head.rotation.x = emote === 'burp' ? -0.45 : 0.05; u.head.rotation.z = Math.sin(t * 1.1) * 0.08;
    }
    if (emote === 'sitEat' || emote === 'lieEat') {
      const chew = Math.max(0, Math.sin(t * 7));
      u.armR.rotation.set(2.15 + chew * 0.25, 0, -0.55);       // 오른손으로 냠냠
      u.head.rotation.x += chew * 0.06;
    } else if (emote === 'burp' || emote === 'lieBurp') {
      u.armR.rotation.set(0.3, 0, 0.9); u.armL.rotation.set(0.3, 0, -0.9); // 배 쓰다듬기
    } else u.armR.rotation.set(0.25, 0, 0.35);
    return;
  }
  if (!u.tears && emote === 'cry') {
    const tm = new THREE.MeshStandardMaterial({ color: 0x7fd4ff, emissive: 0x2a8ad0, emissiveIntensity: 0.8, transparent: true, opacity: 0.9 });
    u.tears = [-1, 1, -1, 1].map((s, i) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), tm); d.scale.set(1, 1.5, 1); d.userData = { s, ph: i * 0.5 }; u.head.add(d); return d; });
  }
  if (u.tears) for (const d of u.tears) d.visible = emote === 'cry';
  u.body.position.x = 0;
  if (!emote) { u.head.rotation.x = 0; return; }
  if (emote === 'cheer') {
    const hop = Math.abs(Math.sin(t * 5.5));
    u.body.position.y = hop * 0.55;
    u.torso.rotation.x = 0.05;
    u.armL.rotation.set(Math.PI - 0.15, 0, -0.35 - Math.sin(t * 11) * 0.15);
    u.armR.rotation.set(Math.PI - 0.15, 0, 0.35 + Math.sin(t * 11) * 0.15);
    u.legL.rotation.x = hop * 0.5; u.legR.rotation.x = hop * 0.5;
    u.head.rotation.x = -0.25; u.head.rotation.z = Math.sin(t * 5.5) * 0.12;
    u.tilt.rotation.z = Math.sin(t * 2.75) * 0.08;
  } else if (emote === 'cry') {
    const sob = Math.sin(t * 14) * 0.03;
    u.body.position.y = -0.12 + sob;
    u.torso.rotation.x = -0.45;
    u.head.rotation.x = 0.55; u.head.rotation.z = Math.sin(t * 1.3) * 0.08;
    u.armL.rotation.set(2.25, 0, 0.6 + sob * 3);   // 두 손으로 눈 비비기
    u.armR.rotation.set(2.25, 0, -0.6 - sob * 3);
    u.legL.rotation.x = 0.2; u.legR.rotation.x = 0.2;
    u.tilt.rotation.z = 0;
    for (const d of u.tears) {
      const k = ((t * 0.9 + d.userData.ph) % 1);
      d.position.set(d.userData.s * 0.17, 0.0 - k * 0.55, -0.36 + k * 0.05);
      d.material.opacity = 0.95 * (1 - k);
    }
  }
}

// 15. 결과 무대: 등수대로 캐릭터를 세워 1등 쪽은 기뻐하고, 아래쪽은 운다 (결과 창 안의 작은 3D 화면)
export function createResultStage(canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return { set() {}, start() {}, stop() {} }; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff0e0, 0x403050, 1.3));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(3, 6, 6); scene.add(dl);
  const cam = new THREE.PerspectiveCamera(30, canvas.width / canvas.height, 0.1, 100);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 0.2, 40), new THREE.MeshStandardMaterial({ color: 0x2a2350, roughness: 0.9 }));
  floor.position.y = -0.1; scene.add(floor);
  let list = [], raf = 0, t0 = performance.now();
  const group = new THREE.Group(); scene.add(group);
  function label(text, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = 'rgba(10,8,28,0.8)'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = color; g.font = '500 30px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true })); s.scale.set(1.45, 0.36, 1); return s;
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    const t = (performance.now() - t0) / 1000;
    for (const it of list) {
      poseRider(it.rider, { time: t + it.ph, lean: 0, pitch: 0, crouch: 0.1, wire: false, air: false, speed: 0, throttle: 0, boost: false, emote: it.emote });
      it.rider.rotation.y = Math.PI + Math.sin(t * 0.8 + it.ph) * (it.emote === 'cheer' ? 0.25 : 0.08);
    }
    renderer.render(scene, cam);
  }
  return {
    // items: [{ char, name, rank, emote }] (등수 순서)
    set(items) {
      for (const it of list) group.remove(it.rider), group.remove(it.tag);
      list = [];
      const n = Math.max(1, items.length), gap = 1.55;
      items.forEach((it, i) => {
        const rider = buildRider(it.char);
        rider.userData.beam.visible = false; rider.userData.under.visible = false;
        const x = (i - (n - 1) / 2) * gap;
        rider.position.set(x, 0, 0); group.add(rider);
        const medal = ['🥇', '🥈', '🥉'][i] || (i + 1) + '위';
        const tag = label(`${medal} ${it.name}`, it.emote === 'cheer' ? '#ffe38a' : it.emote === 'cry' ? '#bfe8ff' : '#ffffff'); tag.position.set(x, 2.75, 0); group.add(tag);
        list.push({ rider, tag, emote: it.emote, ph: i * 0.37 });
      });
      const w = n * gap + 0.6;
      cam.position.set(0, 2.0, Math.max(4.6, w * 1.12)); cam.lookAt(0, 1.35, 0);
    },
    start() { if (!raf) { t0 = performance.now(); frame(); } },
    stop() { if (raf) cancelAnimationFrame(raf); raf = 0; },
  };
}

// 캐릭터 고르기 화면의 360° 미리보기 (드래그로 회전)
export function createPreview(canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return { show() {}, start() {}, stop() {} }; }
  renderer.setPixelRatio(1); renderer.setSize(canvas.width, canvas.height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); cam.position.set(0, 2.0, 6.4); cam.lookAt(0, 1.35, 0);
  scene.add(new THREE.HemisphereLight(0xfff0e0, 0x5a4080, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 5, 4); scene.add(sun);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.7, 0.12, 32), new THREE.MeshStandardMaterial({ color: 0x2a2350, roughness: 0.6 }));
  disc.position.y = -0.06; scene.add(disc);
  let rider = null, yaw = Math.PI, drag = null, running = false, t = 0, last = 0, idle = 0;
  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; idle = 0; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ } });
  canvas.addEventListener('pointermove', (e) => { if (drag === null) return; yaw += (e.clientX - drag) * 0.012; drag = e.clientX; });
  const up = () => { drag = null; idle = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt;
    if (drag === null) { idle += dt; if (idle > 1.2) yaw += dt * 0.8; }
    if (rider) {
      rider.rotation.y = yaw;
      poseRider(rider, { time: t, lean: Math.sin(t * 1.5) * 0.08, pitch: 0, crouch: 0.15, wire: false, air: false, speed: 8, throttle: 0.5, boost: false });
    }
    renderer.render(scene, cam);
  }
  return {
    show(def) { if (rider) scene.remove(rider); rider = buildRider(def); scene.add(rider); },
    start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); },
    stop() { running = false; },
  };
}
