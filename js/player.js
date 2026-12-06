// 루피: 제트보드 물리 + 와이어 스윙 + 캐릭터 모델
import * as THREE from 'three';
import { STEP_UP } from './physics.js';
import { WATER_Y, BOOSTS, DECK_Y, CATAPULT_TARGET } from './course.js';

export const PHYS = {
  G: 32, MAX: 27, BOOST_MAX: 41, ACC: 21, BRAKE: 34, COAST: 2.5, GRIP: 7.5, JUMP: 13.5,
  TURN: 2.6, AIR_TURN: 2.0, AIR_ACC: 5, RADIUS: 0.55, HEIGHT: 1.8, FLING: 9.5,
  WIRE_RANGE: 90, REEL: 11, CHEST: 1.2,
};

// ---------- 캐릭터 모델 ----------
export function buildRider(opt = {}) {
  const c = Object.assign({ jacket: 0xff7a2f, cap: 0x1f2d5a, strip: 0x3ff6ff, pants: 0x2b3444, board: 0x1b2135, scarf: 0xe63946, skin: 0xffcf9e }, opt);
  const root = new THREE.Group();
  const tilt = new THREE.Group(); root.add(tilt);           // 기울기(롤/피치)
  const M = (col, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.6, flatShading: true }, extra || {}));
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };

  // 보드
  const board = new THREE.Group(); tilt.add(board);
  add(board, new THREE.BoxGeometry(0.72, 0.14, 2.0), M(c.board, { metalness: 0.4, roughness: 0.35 }), 0, 0.36, 0);
  const nose = add(board, new THREE.CylinderGeometry(0.36, 0.36, 0.14, 12, 1, false, 0, Math.PI), M(c.board, { metalness: 0.4, roughness: 0.35 }), 0, 0.36, -1.0);
  nose.rotation.y = Math.PI / 2;
  const stripMat = new THREE.MeshStandardMaterial({ color: c.strip, emissive: c.strip, emissiveIntensity: 2.2, roughness: 0.3 });
  add(board, new THREE.BoxGeometry(0.76, 0.04, 1.9), stripMat, 0, 0.3, 0.05);
  // 진행 방향 화살표 (발광)
  const arrowShape = new THREE.Shape(); arrowShape.moveTo(0, -0.42); arrowShape.lineTo(0.26, 0.05); arrowShape.lineTo(0.1, 0.05); arrowShape.lineTo(0.1, 0.32); arrowShape.lineTo(-0.1, 0.32); arrowShape.lineTo(-0.1, 0.05); arrowShape.lineTo(-0.26, 0.05); arrowShape.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: c.strip, side: THREE.DoubleSide }));
  arrow.rotation.x = -Math.PI / 2; arrow.position.set(0, 0.44, -0.62); board.add(arrow);
  // 헤드라이트 빔
  const beamMat = new THREE.MeshBasicMaterial({ color: c.strip, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.9, 7, 12, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2; beam.position.set(0, 0.38, -4.6); board.add(beam);
  const lamp = add(board, new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0.4, -1.12);
  void lamp;
  // 바닥 광 (호버)
  const glowTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); return t; })();
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.0), new THREE.MeshBasicMaterial({ map: glowTex, color: c.strip, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  under.rotation.x = -Math.PI / 2; under.position.y = 0.05; root.add(under);
  // 추진기 + 불꽃
  const flames = [];
  for (const s of [-1, 1]) {
    add(board, new THREE.CylinderGeometry(0.12, 0.15, 0.4, 8), M(0x55606e, { metalness: 0.7 }), s * 0.2, 0.3, 1.0).rotation.x = Math.PI / 2;
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x7ff4ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    fl.geometry.translate(0, -0.45, 0); fl.rotation.x = -Math.PI / 2; fl.position.set(s * 0.2, 0.3, 1.2);
    board.add(fl); flames.push(fl);
  }

  // 몸
  const body = new THREE.Group(); tilt.add(body);
  const pants = M(c.pants), jacket = M(c.jacket), skin = M(c.skin), capM = M(c.cap);
  const legL = add(body, new THREE.BoxGeometry(0.2, 0.78, 0.24), pants, -0.18, 0.84, 0.05);
  const legR = add(body, new THREE.BoxGeometry(0.2, 0.78, 0.24), pants, 0.18, 0.84, 0.05);
  add(body, new THREE.BoxGeometry(0.24, 0.12, 0.36), M(0xf2f2f2), -0.18, 0.47, 0.0);
  add(body, new THREE.BoxGeometry(0.24, 0.12, 0.36), M(0xf2f2f2), 0.18, 0.47, 0.0);
  const torso = new THREE.Group(); torso.position.set(0, 1.22, 0); body.add(torso);
  add(torso, new THREE.BoxGeometry(0.56, 0.62, 0.34), jacket, 0, 0.22, 0);
  add(torso, new THREE.BoxGeometry(0.58, 0.08, 0.36), M(0x222222), 0, -0.05, 0);
  // 소포 (등)
  const parcel = add(torso, new THREE.BoxGeometry(0.5, 0.48, 0.34), M(0xb5794a), 0, 0.26, 0.36);
  add(torso, new THREE.BoxGeometry(0.52, 0.07, 0.36), M(0xeedcae), 0, 0.26, 0.36);
  add(torso, new THREE.BoxGeometry(0.07, 0.5, 0.36), M(0xeedcae), 0, 0.26, 0.36);
  const tag = add(torso, new THREE.BoxGeometry(0.2, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd060, emissiveIntensity: 0.6 }), 0.13, 0.36, 0.54);
  void parcel; void tag;
  for (const s of [-1, 1]) add(torso, new THREE.BoxGeometry(0.06, 0.6, 0.06), M(0x5a3b22), s * 0.2, 0.25, 0.18);
  // 팔
  const armL = new THREE.Group(); armL.position.set(-0.34, 0.45, 0); torso.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.34, 0.45, 0); torso.add(armR);
  add(armL, new THREE.BoxGeometry(0.15, 0.6, 0.15), jacket, 0, -0.28, 0); add(armL, new THREE.BoxGeometry(0.13, 0.13, 0.13), skin, 0, -0.62, 0);
  add(armR, new THREE.BoxGeometry(0.15, 0.6, 0.15), jacket, 0, -0.28, 0); add(armR, new THREE.BoxGeometry(0.13, 0.13, 0.13), skin, 0, -0.62, 0);
  // 머리
  const head = new THREE.Group(); head.position.set(0, 0.72, 0); torso.add(head);
  add(head, new THREE.SphereGeometry(0.22, 12, 10), skin, 0, 0.0, 0);
  add(head, new THREE.CylinderGeometry(0.235, 0.235, 0.14, 12), capM, 0, 0.12, 0);
  add(head, new THREE.SphereGeometry(0.235, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), capM, 0, 0.18, 0);
  add(head, new THREE.BoxGeometry(0.3, 0.03, 0.2), capM, 0, 0.1, -0.27);
  add(head, new THREE.BoxGeometry(0.36, 0.08, 0.06), new THREE.MeshStandardMaterial({ color: 0x9ff8ff, emissive: 0x2ad0e0, emissiveIntensity: 0.8 }), 0, 0.02, -0.2);
  // 스카프 꼬리
  const scarf = new THREE.Group(); scarf.position.set(0, 0.5, 0.18); torso.add(scarf);
  add(torso, new THREE.BoxGeometry(0.42, 0.1, 0.38), M(c.scarf), 0, 0.52, 0);
  const sc1 = add(scarf, new THREE.BoxGeometry(0.12, 0.04, 0.6), M(c.scarf), -0.06, 0, 0.3);
  const sc2 = add(scarf, new THREE.BoxGeometry(0.1, 0.04, 0.5), M(c.scarf), 0.07, -0.04, 0.26);

  root.userData = { tilt, board, body, torso, armL, armR, legL, legR, head, scarf, sc1, sc2, flames, beam, under, stripMat };
  return root;
}

// 리그 포즈 갱신 (플레이어/봇 공용)
export function poseRider(rider, s) {
  const u = rider.userData; const t = s.time;
  u.tilt.rotation.z = s.lean;
  u.tilt.rotation.x = s.pitch;
  const crouch = s.crouch;
  u.body.position.y = -crouch * 0.22;
  u.torso.rotation.x = -0.15 - crouch * 0.35;
  u.legL.rotation.x = crouch * 0.3; u.legR.rotation.x = -crouch * 0.2;
  if (s.wire) {
    u.armR.rotation.set(-2.9, 0, 0.15); u.armL.rotation.set(0.3, 0, -0.9);
  } else if (s.air) {
    u.armL.rotation.set(-0.4, 0, -1.1 + Math.sin(t * 6) * 0.1); u.armR.rotation.set(-0.4, 0, 1.1 - Math.sin(t * 6) * 0.1);
  } else {
    u.armL.rotation.set(0.2, 0, -0.45 - s.lean * 0.6); u.armR.rotation.set(0.2, 0, 0.45 - s.lean * 0.6);
  }
  const flutter = Math.min(1, s.speed / 25);
  u.scarf.rotation.x = 0.2 + flutter * 0.9 + Math.sin(t * 22) * 0.15 * flutter;
  u.sc1.rotation.y = Math.sin(t * 17) * 0.3 * flutter; u.sc2.rotation.y = Math.sin(t * 19 + 1) * 0.3 * flutter;
  const thr = s.throttle;
  for (const f of u.flames) { f.scale.set(1, 0.4 + thr * 1.2 + (s.boost ? 1.6 : 0) + Math.random() * 0.25, 1); f.material.color.setHex(s.boost ? 0xffb040 : 0x7ff4ff); }
  u.beam.material.opacity = s.air ? 0.3 : 0.14;
  u.under.material.opacity = s.air ? 0.15 : 0.7;
  u.under.position.y = s.groundGap !== undefined ? -s.groundGap + 0.05 : 0.05;
  u.stripMat.emissiveIntensity = 1.6 + (s.boost ? 2 : 0) + Math.sin(t * 8) * 0.3;
}

// ---------- 플레이어 ----------
export class Player {
  constructor(scene, opts = {}) {
    this.rider = buildRider(opts.colors);
    scene.add(this.rider);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.grounded = false; this.ground = { y: -Infinity, col: null, monster: null };
    this.coyote = 0; this.jumpBuf = 0; this.wire = null; this.state = 'ride';
    this.drown = 0; this.boost = 0; this.boostCd = 0; this.lean = 0; this.pitch = 0; this.crouch = 0; this.airTime = 0;
    this.falls = 0; this.events = []; this.time = 0; this.turnIn = 0; this.throttle = 0; this.invuln = 0;
    this.lastMonsterTail = false; this.assist = 0; this.landCap = Infinity;
    // 와이어 줄
    this.wireMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
    this.wireMesh.visible = false; scene.add(this.wireMesh);
    this._v = new THREE.Vector3(); this._n = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
  }

  emit(type, data) { this.events.push(Object.assign({ type }, data || {})); }

  place(x, y, z, yaw) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.yaw = yaw;
    this.grounded = false; this.wire = null; this.state = 'ride'; this.boost = 0; this.airTime = 0; this.invuln = 1.0; this.assist = 0; this.landCap = Infinity;
    this.wireMesh.visible = false;
    this.rider.visible = true;
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  forward(out) { return (out || new THREE.Vector3()).set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }

  attach(ring) {
    if (!ring || ring.broken || this.wire || this.state !== 'ride') return false;
    const chest = this._v.copy(this.pos); chest.y += PHYS.CHEST;
    const d = ring.pos.distanceTo(chest);
    if (d > PHYS.WIRE_RANGE + 5) return false;
    this.wire = { ring, len: Math.max(4, d * 0.94), t: 0, auto: false };
    this.assist = 0;
    const dir = this._n.subVectors(ring.pos, chest).normalize();
    this.vel.addScaledVector(dir, 7);
    if (this.grounded) { this.vel.y = Math.max(this.vel.y, 8); this.grounded = false; }
    this.emit('wire');
    return true;
  }

  // 와이어 키를 뗄 때: 짧게 톡 눌렀으면 자동 스윙, 누르고 있다가 뗐으면 바로 발사
  detach() {
    if (!this.wire) return;
    // 톡 눌렀거나, 등대처럼 지붕 아래에 매달려 있어 아직 못 올라가면 자동 모드로 넘김
    if (this.wire.ring.exit && (this.wire.t < 0.3 || this.belowRoof(this.wire))) { this.wire.auto = true; return; }
    this.launch();
  }

  // 착지점이 바로 아래(등대 옥상)인데 아직 옥상보다 낮게 매달려 있는지
  belowRoof(w) {
    const ring = w.ring.pos, ex = w.ring.exit;
    return Math.hypot(ex.x - ring.x, ex.z - ring.z) < 4 && this.pos.y < ex.y - 0.5;
  }

  // 와이어를 놓고 발사: 고리마다 정해진 착지 지점으로 날아가도록 궤도를 맞춰 준다
  launch() {
    const w = this.wire; if (!w) return;
    this.wire = null; this.wireMesh.visible = false;
    const ex = w.ring.exit;
    if (ex) this.flyTo(ex.x, ex.y, ex.z);
    else if (this.vel.length() > 4) { this.vel.multiplyScalar(1.12); this.vel.y += 4; }
    this.emit('release');
  }

  // 목표 지점에 위에서 내려앉는 포물선 속도를 계산해 적용
  flyTo(tx, ty, tz, minT = 0.7) {
    const G = PHYS.G;
    const dx = tx - this.pos.x, dy = ty - this.pos.y, dz = tz - this.pos.z;
    const h = Math.hypot(dx, dz);
    // 도착할 때 아래로 내려오도록 (높은 발판은 가파르게 내려앉아 가장자리·지붕에 걸리지 않게)
    const vDown = ty > DECK_Y + 1 ? 14 : 6;
    const disc = vDown * vDown + 2 * G * dy;
    const tDesc = disc > 0 ? (vDown + Math.sqrt(disc)) / G : 0;
    const T = Math.min(2.6, Math.max(minT, h / 24, tDesc));
    this.vel.set(dx / T, (dy + 0.5 * G * T * T) / T, dz / T);
    if (h > 1) this.yaw = Math.atan2(-dx, -dz);
    this.assist = T + 0.1; this.grounded = false;
    // 높은 발판(크레인·방파제·등대)에 내려앉을 때는 미끄러져 떨어지지 않게 감속
    this.landCap = ty > DECK_Y + 1 ? 8 : Infinity;
  }

  // 자동 스윙: 고리 아래를 지나 착지 지점 쪽으로 넘어가면 알아서 발사
  wireAuto(dt) {
    const w = this.wire; w.t += dt;
    if (!w.auto || !w.ring.exit) return;
    const ring = w.ring.pos, ex = w.ring.exit;
    const hx = ex.x - ring.x, hz = ex.z - ring.z, hl = Math.hypot(hx, hz);
    let go = w.t > 1.5;
    if (!go && w.t > 0.4) {
      if (hl < 4) go = true;
      else go = ((this.pos.x - ring.x) * hx + (this.pos.z - ring.z) * hz) / hl > -1.5;
    }
    if (go && this.belowRoof(w) && w.t < 3.5) go = false; // 옥상 높이까지 감아 올라갈 때까지 기다림
    if (go) this.launch();
  }

  // 일시정지 등으로 와이어만 끊기
  cancelWire() { this.wire = null; this.wireMesh.visible = false; }

  // 고정 스텝 물리
  step(dt, input, env) {
    this.time += dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.state === 'drowned') {
      this.drown -= dt;
      this.pos.y = env.waveAt(this.pos.x, this.pos.z) - 0.9;
      this.vel.multiplyScalar(Math.exp(-dt * 3));
      this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
      if (this.drown <= 0) this.emit('respawn');
      return;
    }
    if (this.state !== 'ride') return;
    const P = PHYS;
    const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const thr = input.up ? 1 : 0, brk = input.down ? 1 : 0;
    this.turnIn = turn; this.throttle = thr;
    if (input.jumpPressed) this.jumpBuf = 0.14;
    this.jumpBuf -= dt; this.coyote -= dt; this.boost -= dt; this.boostCd -= dt;
    if (this.assist > 0) this.assist -= dt;
    if (this.wire) this.wireAuto(dt);

    // 괴수 위: 표면과 함께 움직임 / 튕겨 나감
    let mq = null;
    if (this.grounded && this.ground.monster) {
      mq = env.monster.topAt(this.pos.x, this.pos.z, this.pos.y + STEP_UP);
      if (mq) {
        const hs = Math.hypot(mq.vx, mq.vz);
        const catapultReady = this.catapultReady(mq, env);
        // 꼬리 끝 캐터펄트 구간에서는 휘두르는 동안 붙어 있다가 점프로 발사 (놓치면 구간이 끝날 때 튕겨 나감)
        if (hs > P.FLING && !catapultReady && this.invuln <= 0) {
          this.vel.x = this.vel.x * 0.3 + mq.vx * 1.15; this.vel.z = this.vel.z * 0.3 + mq.vz * 1.15;
          this.vel.y = 9 + Math.random() * 3; this.grounded = false; this.ground.monster = null;
          this.emit('flung');
        } else {
          this.pos.x += mq.vx * dt; this.pos.z += mq.vz * dt;
        }
      }
    }

    const f = this.forward(this._v);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    if (this.wire) {
      this.vel.y -= P.G * dt;
      const ring = this.wire.ring.pos;
      if (thr) this.wire.len = Math.max(4, this.wire.len - P.REEL * dt);
      if (brk) this.wire.len = Math.min(P.WIRE_RANGE, this.wire.len + 10 * dt);
      // 줄이 너무 길면 자동으로 감아서 바다에 닿지 않게
      const ex = this.wire.ring.exit;
      const floorY = ex && Math.hypot(ex.x - ring.x, ex.z - ring.z) < 4 ? ex.y : DECK_Y; // 등대: 옥상 위로 끌어올림
      const maxLen = Math.max(4, ring.y - P.CHEST - (floorY + 1.5));
      if (this.wire.len > maxLen) this.wire.len = Math.max(maxLen, this.wire.len - 25 * dt);
      // 좌우 선회
      this.vel.x += -rx * turn * 10 * dt; this.vel.z += -rz * turn * 10 * dt;
      // 스윙 펌핑
      const n = this._n.set(this.pos.x - ring.x, this.pos.y + P.CHEST - ring.y, this.pos.z - ring.z).normalize();
      const vr = this.vel.dot(n);
      const tx = this.vel.x - n.x * vr, ty = this.vel.y - n.y * vr, tz = this.vel.z - n.z * vr; const tl = Math.hypot(tx, ty, tz);
      if (tl > 2) { this.vel.x += tx / tl * 3.5 * dt; this.vel.y += ty / tl * 3.5 * dt; this.vel.z += tz / tl * 3.5 * dt; }
      // 줄을 끝까지 감으면 고리 아래에 안정적으로 매달림
      if (this.wire.len <= 6.5) { const k = Math.exp(-dt * 2.2); this.vel.x *= k; this.vel.z *= k; if (this.vel.y < 0) this.vel.y *= k; }
      const hs = Math.hypot(this.vel.x, this.vel.z);
      if (hs > 2) { const ty2 = Math.atan2(-this.vel.x, -this.vel.z); this.yaw += angDiff(ty2, this.yaw) * Math.min(1, dt * 5); }
    } else if (this.grounded) {
      let fwd = this.vel.x * f.x + this.vel.z * f.z;
      let lat = this.vel.x * rx + this.vel.z * rz;
      const maxS = this.boost > 0 ? P.BOOST_MAX : P.MAX;
      if (thr) { if (fwd < maxS) fwd = Math.min(maxS, fwd + P.ACC * dt * (fwd < 8 ? 1.4 : 1)); }
      else if (brk) fwd = Math.max(-7, fwd - P.BRAKE * dt);
      else fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), P.COAST * dt);
      if (fwd > maxS) fwd -= (fwd - maxS) * 1.5 * dt;
      lat *= Math.exp(-P.GRIP * dt);
      const sp = Math.abs(fwd);
      const rate = P.TURN * (1 - 0.38 * Math.min(1, sp / P.MAX)) * (sp < 1 ? 0.6 : 1);
      this.yaw += turn * rate * dt * (fwd < -0.5 ? -1 : 1);
      const f2 = this.forward(this._v); const rx2 = Math.cos(this.yaw), rz2 = -Math.sin(this.yaw);
      this.vel.x = f2.x * fwd + rx2 * lat; this.vel.z = f2.z * fwd + rz2 * lat;
      // 부스터 패드
      if (this.boostCd <= 0 && Math.abs(this.pos.y - DECK_Y) < 0.6) {
        for (const b of BOOSTS) {
          if (Math.abs(this.pos.x - b.x) < 2.8 && Math.abs(this.pos.z - b.z) < 4.8) {
            this.boost = 1.6; this.boostCd = 0.6;
            const s = Math.max(fwd, P.BOOST_MAX * 0.92);
            this.vel.x = f2.x * s + rx2 * lat; this.vel.z = f2.z * s + rz2 * lat;
            this.emit('boost'); break;
          }
        }
      }
    } else if (this.assist > 0) {
      // 자동 비행 중: 계산된 궤도를 그대로 따라감
      this.vel.y -= P.G * dt;
      this.airTime += dt;
    } else {
      this.vel.y -= P.G * dt;
      const dy = turn * P.AIR_TURN * dt;
      this.yaw += dy;
      // 공중 제어: 속도 방향을 약간 돌림
      const c = Math.cos(dy * 0.75), s = Math.sin(dy * 0.75);
      const vx = this.vel.x * c + this.vel.z * s, vz = -this.vel.x * s + this.vel.z * c;
      this.vel.x = vx; this.vel.z = vz;
      const hs = Math.hypot(vx, vz);
      if (thr && hs < P.MAX) { this.vel.x += f.x * P.AIR_ACC * dt; this.vel.z += f.z * P.AIR_ACC * dt; }
      if (brk) { this.vel.x *= Math.exp(-dt * 1.2); this.vel.z *= Math.exp(-dt * 1.2); }
      this.airTime += dt;
    }

    // 점프 (꼬리 캐터펄트 포함)
    if (this.jumpBuf > 0 && (this.grounded || this.coyote > 0) && !this.wire) {
      this.jumpBuf = 0; this.coyote = 0;
      const mq2 = mq || (this.ground.monster ? env.monster.topAt(this.pos.x, this.pos.z, this.pos.y + STEP_UP) : null);
      if (mq2 && this.catapultReady(mq2, env)) {
        const [tx, ty, tz] = CATAPULT_TARGET;
        this.flyTo(tx, ty, tz, 1.4);
        this.emit('catapult');
      } else {
        this.vel.y = P.JUMP;
        if (mq2) { this.vel.x += mq2.vx; this.vel.z += mq2.vz; this.vel.y += Math.max(0, mq2.vy) * 0.6; }
        this.emit('jump');
      }
      this.grounded = false; this.ground.monster = null;
    }

    // 적분 + 충돌
    const prevY = this.pos.y;
    const wasGrounded = this.grounded;
    this.pos.addScaledVector(this.vel, dt);
    if (this.wire) {
      const ring = this.wire.ring.pos;
      const n = this._n.set(this.pos.x - ring.x, this.pos.y + P.CHEST - ring.y, this.pos.z - ring.z);
      const d = n.length();
      if (d > this.wire.len) {
        n.multiplyScalar(1 / d);
        this.pos.set(ring.x + n.x * this.wire.len, ring.y + n.y * this.wire.len - P.CHEST, ring.z + n.z * this.wire.len);
        const vr = this.vel.dot(n); if (vr > 0) this.vel.addScaledVector(n, -vr);
      }
    }
    const hitWall = env.colliders.resolve(this.pos, this.vel, P.RADIUS, P.HEIGHT, prevY, this.assist > 0 ? 'pole' : null);
    if (hitWall && this.speed < 3 && wasGrounded) this.emit('bump');

    const g = env.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y + STEP_UP, this.ground);
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const snap = wasGrounded ? 0.3 + hs * dt * 0.9 : 0;
    if (g.y > -Infinity && this.vel.y <= 0.5 && this.pos.y <= g.y + snap + 0.001) {
      if (!wasGrounded) {
        const impact = -this.vel.y;
        if (g.col && g.col.bouncy) {
          this.pos.y = g.y; this.vel.y = g.col.bouncy; this.grounded = false;
          this.vel.x *= 1.05; this.vel.z *= 1.05;
          this.emit('bounce', { col: g.col });
        } else {
          this.pos.y = g.y; this.vel.y = 0; this.grounded = true;
          this.emit('land', { impact, col: g.col, monster: g.monster });
          this.airTime = 0;
          if (this.landCap < Infinity) {
            const h = Math.hypot(this.vel.x, this.vel.z);
            if (h > this.landCap) { this.vel.x *= this.landCap / h; this.vel.z *= this.landCap / h; }
          }
          this.assist = 0; this.landCap = Infinity;
        }
      } else {
        this.pos.y = g.y; this.vel.y = 0; this.grounded = true;
      }
    } else {
      if (wasGrounded) this.coyote = 0.12;
      this.grounded = false;
    }
    this.lastMonsterTail = !!(this.grounded && g.monster && g.monster.onTail);

    // 바다
    const sea = WATER_Y + (env.waveAt ? env.waveAt(this.pos.x, this.pos.z) : 0);
    if (this.pos.y < sea + 0.25 && !(this.grounded && g.y > WATER_Y + 0.3)) {
      this.state = 'drowned'; this.drown = 3.0; this.falls++;
      if (this.wire) { this.wire = null; this.wireMesh.visible = false; }
      this.emit('splash');
    }
    if (this.pos.y < -30) { this.state = 'drowned'; this.drown = 3.0; this.falls++; this.emit('splash'); }
  }

  catapultReady(mq, env) {
    const st = env.monster.state;
    return mq.onTail && mq.tailF > 0.45 && st.phase === 'tailSwing' && st.k > 0.02 && st.k < 0.62;
  }

  // 렌더 프레임 갱신 (시각 효과)
  updateVisual(dt, env) {
    const r = this.rider;
    r.position.copy(this.pos);
    if (this.state === 'drowned') { r.position.y = env.waveAt(this.pos.x, this.pos.z) - 0.55; }
    r.rotation.y = this.yaw;
    const sp = this.speed;
    const air = !this.grounded && this.state === 'ride';
    const targetLean = this.wire ? -this.turnIn * 0.3 : -this.turnIn * Math.min(1, sp / 18) * 0.42;
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 8);
    const targetPitch = this.state === 'drowned' ? 0.5 : air ? THREE.MathUtils.clamp(this.vel.y * 0.02, -0.35, 0.35) : 0;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 5);
    const targetCrouch = this.grounded ? Math.min(1, sp / 30) * 0.8 + (this.jumpBuf > 0 ? 0.3 : 0) : air ? 0.3 : 0;
    this.crouch += (targetCrouch - this.crouch) * Math.min(1, dt * 6);
    poseRider(r, { time: this.time, lean: this.lean, pitch: this.pitch, crouch: this.crouch, wire: !!this.wire, air, speed: sp, throttle: this.throttle, boost: this.boost > 0 });
    // 와이어 줄
    if (this.wire) {
      const hand = this._n.set(0.4, 2.3, 0).applyAxisAngle(this._up, this.yaw).add(this.pos);
      const a = hand, b = this.wire.ring.pos;
      const d = this._v.subVectors(b, a); const len = d.length();
      this.wireMesh.visible = true;
      this.wireMesh.position.copy(a).addScaledVector(d, 0.5);
      this.wireMesh.scale.set(1, len, 1);
      this.wireMesh.quaternion.setFromUnitVectors(this._up, d.multiplyScalar(1 / (len || 1)));
    } else this.wireMesh.visible = false;
  }
}

export function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
