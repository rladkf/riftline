// 플레이어: 제트보드 물리 + 진자 와이어 스윙 + 드리프트·니트로 + 아이템 효과 + 밀치기
import * as THREE from 'three';
import { STEP_UP } from './physics.js?v=12';
import { WATER_Y, BOOSTS, DECK_Y, CATAPULT_TARGET } from './course.js?v=12';
import { buildRider, poseRider, statsOf, getChar } from './characters.js?v=12';
import { onSpeedChange } from './speed.js?v=12';

export { buildRider, poseRider };

export const PHYS = {
  G: 32, MAX: 27, BOOST_MAX: 41, ACC: 21, BRAKE: 34, COAST: 2.5, GRIP: 7.5, JUMP: 13.5,
  TURN: 2.6, AIR_TURN: 2.0, AIR_ACC: 5, RADIUS: 0.55, HEIGHT: 1.8, FLING: 9.5,
  WIRE_RANGE: 90, CHEST: 1.2, REVERSE: 12,
};
// 🏎 속도 단계에 따라 최고 속도·가속을 맞춘다 (점프 높이는 그대로라 코스는 똑같이 넘을 수 있음)
const BASE = { MAX: 27, BOOST_MAX: 41, ACC: 21, AIR_ACC: 5, REVERSE: 12 };
onSpeedChange((f) => {
  PHYS.MAX = BASE.MAX * f;
  PHYS.BOOST_MAX = BASE.BOOST_MAX * f;
  PHYS.ACC = BASE.ACC * (0.55 + 0.45 * f);
  PHYS.AIR_ACC = BASE.AIR_ACC * f;
  PHYS.REVERSE = BASE.REVERSE * f;
});
const TIMERS = ['invuln', 'seaSkipCd', 'giant', 'magnet', 'slipT', 'freeze', 'rocket', 'bumpCd', 'gullT', 'rescueT'];

export class Player {
  constructor(scene, charId = 'lupi') {
    this.scene = scene;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.lastSafe = new THREE.Vector3(0, DECK_Y, 20);
    this.yaw = 0; this.grounded = false; this.ground = { y: -Infinity, col: null, monster: null };
    this.coyote = 0; this.jumpBuf = 0; this.wire = null; this.state = 'ride';
    this.drown = 0; this.boost = 0; this.boostCd = 0; this.lean = 0; this.pitch = 0; this.crouch = 0; this.airTime = 0;
    this.falls = 0; this.events = []; this.time = 0; this.turnIn = 0; this.throttle = 0; this.invuln = 0;
    this.assist = 0; this.landCap = Infinity; this.env = null; this.spin = 0; this.scaleNow = 1; this.st = null;
    this.resetEffects();
    this.wireMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
    this.wireMesh.visible = false; scene.add(this.wireMesh);
    this.ice = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.9, 2.0), new THREE.MeshStandardMaterial({ color: 0xbfefff, transparent: true, opacity: 0.45, roughness: 0.1, emissive: 0x3a8aa0, emissiveIntensity: 0.35, depthWrite: false }));
    this.ice.visible = false; scene.add(this.ice);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.8, 20, 14), new THREE.MeshStandardMaterial({ color: 0x9ff8ff, transparent: true, opacity: 0.22, roughness: 0.05, emissive: 0x2ad0e0, emissiveIntensity: 0.5, depthWrite: false }));
    this.bubble.visible = false; scene.add(this.bubble);
    this._v = new THREE.Vector3(); this._n = new THREE.Vector3(); this._t = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
    this.setCharacter(charId);
  }

  setCharacter(id) {
    const def = getChar(id);
    const old = this.rider; const vis = old ? old.visible : true;
    if (old) this.scene.remove(old);
    this.def = def; this.charId = def.id; this.st = statsOf(def);
    this.rider = buildRider(def); this.rider.visible = vis; this.scene.add(this.rider);
  }

  resetEffects() {
    this.nitro = 0; this.gauge = 0; this.items = []; this.shield = false; this.giant = 0; this.magnet = 0;
    this.slipT = 0; this.slipDir = 1; this.freeze = 0; this.hold = false; this.seaSkipCd = 0; this.rocket = 0; this.bumpCd = 0;
    this.drifting = false; this.driftDir = 0; this.driftT = 0; this.dj = false; this.landBoostPending = false; this.carry = 0;
    this.gullT = 0; this.rescueT = 0; this.lastRelease = -10; this.emote = null; this.emoteT = 0; this.belly = 0;
  }
  resetRace() { this.resetEffects(); this.nitro = this.st ? this.st.nitroStart : 0; this.falls = 0; this.events.length = 0; }

  emit(type, data) { this.events.push(Object.assign({ type }, data || {})); }

  place(x, y, z, yaw) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.yaw = yaw;
    this.grounded = false; this.wire = null; this.state = 'ride'; this.boost = 0; this.airTime = 0; this.invuln = 1.0; this.assist = 0; this.landCap = Infinity;
    this.drifting = false; this.slipT = 0; this.freeze = 0; this.hold = false; this.dj = false; this.landBoostPending = false; this.gullT = 0; this.rocket = 0;
    this.lastSafe.set(x, y, z);
    this.wireMesh.visible = false;
    this.rider.visible = true;
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get weightEff() { return this.st.weight * (this.giant > 0 ? 3 : 1); }
  get wireRange() { return PHYS.WIRE_RANGE * this.st.wireRange; }
  forward(out) { return (out || new THREE.Vector3()).set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }

  // ---------- 와이어 ----------
  attach(ring) {
    if (!ring || ring.broken || this.wire || this.state !== 'ride' || this.freeze > 0 || this.hold) return false;
    const chest = this._v.copy(this.pos); chest.y += PHYS.CHEST;
    const d = ring.pos.distanceTo(chest);
    if (d > this.wireRange + 5) return false;
    this.wire = { ring, len: Math.max(5, d), t: 0, auto: false, entry: this.speed };
    this.assist = 0; this.landBoostPending = false;
    if (this.drifting) this.endDrift(false);
    const dir = this._n.subVectors(ring.pos, chest).normalize();
    this.vel.addScaledVector(dir, 4);
    if (this.grounded) { this.vel.y = Math.max(this.vel.y, 7); this.grounded = false; }
    this.emit('wire');
    return true;
  }

  towardExit(w) {
    const ex = w.ring.exit, ring = w.ring.pos; if (!ex) return false;
    const hx = ex.x - ring.x, hz = ex.z - ring.z, hl = Math.hypot(hx, hz);
    if (hl < 4) return true;
    return (-Math.sin(this.yaw) * hx - Math.cos(this.yaw) * hz) / hl > -0.1;
  }

  detach() {
    if (!this.wire) return;
    const w = this.wire;
    if (w.ring.exit && (w.t < 0.3 || this.belowRoof(w))) { w.auto = true; return; }
    if (w.ring.exit && this.towardExit(w)) this.launch();
    else if (w.ring.exit) this.launchReverse();
    else this.launchFree();
  }

  belowRoof(w) {
    const ring = w.ring.pos, ex = w.ring.exit;
    return !!ex && Math.hypot(ex.x - ring.x, ex.z - ring.z) < 4 && this.pos.y < ex.y - 0.5;
  }

  carryMin() { return 18 * PHYS.MAX / BASE.MAX; }

  launch() {
    const w = this.wire; if (!w) return;
    this.wire = null; this.wireMesh.visible = false; this.lastRelease = this.time;
    const ex = w.ring.exit;
    this.carry = Math.max(w.entry || 0, this.carryMin());
    if (ex) { this.flyTo(ex.x, ex.y, ex.z); this.landBoostPending = this.landCap === Infinity; }
    else this.launchFree();
    this.emit('release');
  }

  launchReverse() {
    const w = this.wire; if (!w) return;
    const ring = w.ring.pos, ex = w.ring.exit;
    const hx = ex.x - ring.x, hz = ex.z - ring.z;
    const tx = ring.x - hx * 0.9, tz = ring.z - hz * 0.9;
    const g = this.env ? this.env.colliders.groundAt(tx, tz, ring.y - 2) : { y: -Infinity };
    if (g.y > WATER_Y + 0.5) {
      this.wire = null; this.wireMesh.visible = false; this.lastRelease = this.time;
      this.carry = Math.max(w.entry || 0, this.carryMin() * 0.9);
      this.flyTo(tx, g.y, tz); this.landBoostPending = this.landCap === Infinity;
      this.emit('release');
    } else this.launchFree();
  }

  launchFree() {
    if (!this.wire) return;
    this.wire = null; this.wireMesh.visible = false; this.lastRelease = this.time;
    const f = this.forward(this._v);
    const along = this.vel.x * f.x + this.vel.z * f.z;
    const push = 14 * PHYS.MAX / BASE.MAX;
    if (along < push) { this.vel.x += f.x * (push - along); this.vel.z += f.z * (push - along); }
    this.vel.y = Math.max(this.vel.y, 0) + 5;
    this.emit('release');
  }

  flyTo(tx, ty, tz, minT = 0.7) {
    const G = PHYS.G;
    const dx = tx - this.pos.x, dy = ty - this.pos.y, dz = tz - this.pos.z;
    const h = Math.hypot(dx, dz);
    const vDown = ty > DECK_Y + 1 ? 14 : 6;
    const disc = vDown * vDown + 2 * G * dy;
    const tDesc = disc > 0 ? (vDown + Math.sqrt(disc)) / G : 0;
    const T = Math.min(2.6, Math.max(minT, h / 24, tDesc));
    this.vel.set(dx / T, (dy + 0.5 * G * T * T) / T, dz / T);
    if (h > 1) this.yaw = Math.atan2(-dx, -dz);
    this.assist = T + 0.1; this.grounded = false;
    this.landCap = ty > DECK_Y + 1 ? 8 : Infinity;
  }

  wireAuto(dt) {
    const w = this.wire; w.t += dt;
    if (!w.auto) return;
    if (!w.ring.exit) { if (w.t > 1.2) this.launchFree(); return; }
    if (this.towardExit(w)) {
      const ring = w.ring.pos, ex = w.ring.exit;
      const hx = ex.x - ring.x, hz = ex.z - ring.z, hl = Math.hypot(hx, hz);
      let go = w.t > 1.5;
      if (!go && w.t > 0.4) go = hl < 4 ? true : ((this.pos.x - ring.x) * hx + (this.pos.z - ring.z) * hz) / hl > -1.5;
      if (go && this.belowRoof(w) && w.t < 3.5) go = false;
      if (go) this.launch();
    } else {
      const f = this.forward(this._v);
      const vf = this.vel.x * f.x + this.vel.z * f.z;
      if ((w.t > 0.5 && vf > 4) || w.t > 2.0) this.launchReverse();
    }
  }

  cancelWire() { this.wire = null; this.wireMesh.visible = false; }

  // ---------- 드리프트 ----------
  endDrift(giveBoost) {
    if (!this.drifting) return;
    this.drifting = false;
    if (giveBoost && this.driftT > 0.45) { this.boost = Math.max(this.boost, Math.min(0.9, 0.3 + this.driftT * 0.25)); this.emit('miniBoost'); }
    this.driftT = 0;
  }

  // ---------- 아이템 효과 ----------
  superJump() { if (this.wire) this.cancelWire(); this.vel.y = 26; this.grounded = false; this.assist = 0; this.landCap = Infinity; this.emit('superJump'); }
  dash() { const f = this.forward(this._v); const p = 18 * PHYS.MAX / BASE.MAX; this.vel.x += f.x * p; this.vel.z += f.z * p; this.vel.y = Math.max(this.vel.y, 3); this.boost = Math.max(this.boost, 0.6); this.emit('dash'); }
  rocketOn(t = 2.6) { this.rocket = t; this.boost = Math.max(this.boost, t); this.emit('rocket'); }
  gullRide(x, y, z) { if (this.wire) this.cancelWire(); this.drifting = false; this.flyTo(x, y, z, 2.2); this.gullT = this.assist; this.landCap = 12; this.emit('gull'); }
  giantOn(t = 7) { this.giant = t; this.emit('giant'); }
  magnetOn(t = 7) { this.magnet = t; this.emit('magnet'); }
  shieldOn() { this.shield = true; this.emit('shield'); }
  fillNitro() { this.nitro = Math.min(this.st.nitroMax, this.nitro + 1); this.gauge = 0; this.boost = Math.max(this.boost, 1.0); this.emit('jjajang'); }
  slip(t = 1.4) {
    if (this.st.noSlip || this.giant > 0 || this.state !== 'ride' || this.slipT > 0) return false;
    this.slipT = t; this.slipDir = Math.random() < 0.5 ? -1 : 1;
    if (this.drifting) this.endDrift(false);
    this.emit('slip'); return true;
  }
  freezeFor(t) { if (this.state !== 'ride') return; this.freeze = Math.max(this.freeze, t); if (this.drifting) this.endDrift(false); this.emit('freeze'); }
  bumpFrom(dx, dz, otherWeight, otherSpeed) {
    if (this.bumpCd > 0 || this.state !== 'ride' || this.assist > 0) return false;
    const d = Math.hypot(dx, dz) || 0.01; const nx = dx / d, nz = dz / d;
    const ratio = otherWeight / this.weightEff;
    const imp = (5 + otherSpeed * 0.35) * Math.min(2.5, ratio);
    this.vel.x += nx * imp; this.vel.z += nz * imp;
    if (this.grounded) { this.vel.y = Math.max(this.vel.y, 2 + 2 * Math.min(1.5, ratio)); this.grounded = false; }
    this.pos.x += nx * 0.35; this.pos.z += nz * 0.35;
    this.bumpCd = 0.35; this.emit('bump', { power: imp });
    return true;
  }
  rescue() {
    if (this.wire) this.cancelWire();
    this.drifting = false;
    this.flyTo(this.lastSafe.x, this.lastSafe.y + 0.2, this.lastSafe.z, 1.0);
    this.landCap = 10; this.invuln = 1; this.rescueT = 0.6; this.landBoostPending = false;
  }

  // ---------- 고정 스텝 물리 ----------
  step(dt, input, env) {
    this.time += dt; this.env = env;
    for (const k of TIMERS) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this.state === 'drowned') {
      this.drown -= dt;
      this.pos.y = env.waveAt(this.pos.x, this.pos.z) - 0.9;
      this.vel.multiplyScalar(Math.exp(-dt * 3));
      this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
      if (this.drown <= 0) this.emit('respawn');
      return;
    }
    if (this.state !== 'ride') return;
    const P = PHYS, S = this.st;
    const frozen = this.freeze > 0 || this.hold;
    let turn = (input.left ? 1 : 0) - (input.right ? 1 : 0) - (input.ax || 0);
    turn = Math.max(-1, Math.min(1, turn));
    let thr = input.up ? 1 : Math.max(0, input.ay || 0);
    let brk = (input.down || (input.ay || 0) < -0.35) ? 1 : 0;
    if (frozen || this.slipT > 0) { turn = 0; thr = 0; brk = 0; }
    this.turnIn = turn; this.throttle = thr;
    if (input.jumpPressed && !frozen) this.jumpBuf = 0.14;
    this.jumpBuf -= dt; this.coyote -= dt; this.boost -= dt; this.boostCd -= dt;
    if (this.assist > 0) this.assist -= dt;
    if (input.nitroPressed && !frozen && this.nitro > 0 && this.boost < 0.3) { this.nitro--; this.boost = 2.0 * S.boostDur; this.emit('nitro'); }
    if (this.rocket > 0) this.boost = Math.max(this.boost, 0.1);
    if (this.wire) this.wireAuto(dt);

    let mq = null;
    if (this.grounded && this.ground.monster) {
      mq = env.monster.topAt(this.pos.x, this.pos.z, this.pos.y + STEP_UP);
      if (mq) {
        const hs = Math.hypot(mq.vx, mq.vz);
        if (hs > P.FLING && !this.catapultReady(mq, env) && this.invuln <= 0 && this.giant <= 0) {
          this.vel.x = this.vel.x * 0.3 + mq.vx * 1.15; this.vel.z = this.vel.z * 0.3 + mq.vz * 1.15;
          this.vel.y = 9 + Math.random() * 3; this.grounded = false; this.ground.monster = null;
          this.emit('flung');
        } else { this.pos.x += mq.vx * dt; this.pos.z += mq.vz * dt; }
      }
    }

    const f = this.forward(this._v);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    if (this.wire) {
      const w = this.wire, ring = w.ring.pos;
      this.vel.y -= P.G * dt;
      this.yaw += turn * 2.2 * dt;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), sx = Math.cos(this.yaw), sz = -Math.sin(this.yaw);
      this.vel.x -= sx * turn * 9 * dt; this.vel.z -= sz * turn * 9 * dt;
      const n = this._n.set(this.pos.x - ring.x, this.pos.y + P.CHEST - ring.y, this.pos.z - ring.z).normalize();
      if (thr) {
        const dn = fx * n.x + fz * n.z;
        const tv = this._t.set(fx - n.x * dn, -n.y * dn, fz - n.z * dn);
        const tl = tv.length();
        if (tl > 0.05) this.vel.addScaledVector(tv, (9 * S.wirePump * thr * dt) / tl);
      }
      if (brk) this.vel.multiplyScalar(Math.exp(-dt * 1.2));
      this.vel.multiplyScalar(Math.exp(-dt * 0.04));
      const ex = w.ring.exit;
      const floorY = ex && Math.hypot(ex.x - ring.x, ex.z - ring.z) < 4 ? ex.y : DECK_Y;
      const maxLen = Math.max(4, ring.y - P.CHEST - (floorY + 1.5));
      if (w.len > maxLen) w.len = Math.max(maxLen, w.len - 25 * dt);
      const hs = Math.hypot(this.vel.x, this.vel.z);
      if (!turn && hs > 3 && this.vel.x * fx + this.vel.z * fz > 0) {
        const vy = Math.atan2(-this.vel.x, -this.vel.z); this.yaw += angDiff(vy, this.yaw) * Math.min(1, dt * 1.5);
      }
    } else if (this.grounded) {
      let fwd = this.vel.x * f.x + this.vel.z * f.z;
      let lat = this.vel.x * rx + this.vel.z * rz;
      const big = this.giant > 0;
      const maxS = (this.rocket > 0 ? P.BOOST_MAX * 1.15 : this.boost > 0 ? P.BOOST_MAX : P.MAX) * S.speedMul * (big ? 0.95 : 1);
      const sp = Math.abs(fwd);
      if (input.drift && !frozen && this.slipT <= 0 && fwd > 8 && (turn !== 0 || this.drifting)) {
        if (!this.drifting) { this.drifting = true; this.driftDir = Math.sign(turn) || 1; this.driftT = 0; this.emit('driftStart'); }
      } else if (this.drifting) this.endDrift(true);
      if (thr) {
        // 출발은 시원하게, 최고 속도 가까이에서는 부드럽게 붙는 가속
        const near = Math.max(0, fwd) / Math.max(1, maxS);
        const ease = 1 - 0.55 * near * near;
        if (fwd < maxS) fwd = Math.min(maxS, fwd + P.ACC * S.accMul * thr * dt * (fwd < 8 ? 1.4 : 1) * ease * (this.boost > 0 ? 1.8 : 1));
      } else if (brk) {
        if (fwd > 0.5) fwd = Math.max(0, fwd - P.BRAKE * dt);
        else fwd = Math.max(-P.REVERSE, fwd - P.ACC * 0.7 * dt);
      } else fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), P.COAST * dt);
      if (this.boost > 0 && fwd > 0 && fwd < maxS) fwd = Math.min(maxS, fwd + P.ACC * 1.2 * dt);
      if (fwd > maxS) fwd -= (fwd - maxS) * 1.5 * dt;
      if (this.slipT > 0) fwd *= Math.exp(-dt * 1.6);
      let grip = P.GRIP;
      const rate = P.TURN * S.turnMul * (big ? 0.8 : 1) * (1 - 0.3 * Math.min(1, sp / P.MAX));
      if (this.drifting) {
        this.driftT += dt;
        grip = P.GRIP * 0.18;
        const dyaw = (this.driftDir * 0.75 + turn * 0.55) * rate * 1.35 * dt;
        this.yaw += dyaw;
        lat += fwd * dyaw * 0.45;
        fwd *= Math.exp(-dt * 0.12);
        this.gauge += dt * 0.32 * S.driftCharge * Math.min(1, sp / (18 * P.MAX / BASE.MAX));
        if (this.gauge >= 1) { if (this.nitro < S.nitroMax) { this.nitro++; this.gauge = 0; this.emit('nitroGet'); } else this.gauge = 1; }
      } else this.yaw += turn * rate * dt;
      lat *= Math.exp(-grip * dt);
      const f2 = this.forward(this._v); const rx2 = Math.cos(this.yaw), rz2 = -Math.sin(this.yaw);
      this.vel.x = f2.x * fwd + rx2 * lat; this.vel.z = f2.z * fwd + rz2 * lat;
      if (this.boostCd <= 0 && Math.abs(this.pos.y - DECK_Y) < 0.6) {
        for (const b of BOOSTS) {
          if (Math.abs(this.pos.x - b.x) < 2.8 && Math.abs(this.pos.z - b.z) < 4.8) {
            this.boost = Math.max(this.boost, 1.6); this.boostCd = 0.6;
            const s = Math.max(fwd, P.BOOST_MAX * 0.92 * S.speedMul);
            this.vel.x = f2.x * s + rx2 * lat; this.vel.z = f2.z * s + rz2 * lat;
            this.emit('boost'); break;
          }
        }
      }
      if (frozen) { const k = Math.exp(-dt * 8); this.vel.x *= k; this.vel.z *= k; }
    } else if (this.assist > 0) {
      this.vel.y -= P.G * dt;
      this.airTime += dt;
    } else {
      if (this.drifting) this.endDrift(false);
      this.vel.y -= P.G * dt;
      const dy = turn * P.AIR_TURN * dt;
      this.yaw += dy;
      const c = Math.cos(dy * 0.75), s = Math.sin(dy * 0.75);
      const vx = this.vel.x * c + this.vel.z * s, vz = -this.vel.x * s + this.vel.z * c;
      this.vel.x = vx; this.vel.z = vz;
      const hs = Math.hypot(vx, vz);
      if (thr && hs < P.MAX * S.speedMul) { this.vel.x += f.x * P.AIR_ACC * dt; this.vel.z += f.z * P.AIR_ACC * dt; }
      if (this.boost > 0 && hs < P.BOOST_MAX) { this.vel.x += f.x * P.AIR_ACC * 1.5 * dt; this.vel.z += f.z * P.AIR_ACC * 1.5 * dt; }
      if (brk) { this.vel.x *= Math.exp(-dt * 1.2); this.vel.z *= Math.exp(-dt * 1.2); }
      if (frozen) { this.vel.x *= Math.exp(-dt * 3); this.vel.z *= Math.exp(-dt * 3); }
      this.airTime += dt;
    }

    if (this.jumpBuf > 0 && !this.wire && !frozen) {
      if (this.grounded || this.coyote > 0) {
        this.jumpBuf = 0; this.coyote = 0; this.dj = false;
        if (this.drifting) this.endDrift(true);
        const mq2 = mq || (this.ground.monster ? env.monster.topAt(this.pos.x, this.pos.z, this.pos.y + STEP_UP) : null);
        if (mq2 && this.catapultReady(mq2, env)) {
          const [tx, ty, tz] = CATAPULT_TARGET;
          this.flyTo(tx, ty, tz, 1.4);
          this.emit('catapult');
        } else {
          this.vel.y = P.JUMP * S.jumpMul * (this.giant > 0 ? 1.15 : 1);
          if (mq2) { this.vel.x += mq2.vx; this.vel.z += mq2.vz; this.vel.y += Math.max(0, mq2.vy) * 0.6; }
          this.emit('jump');
        }
        this.grounded = false; this.ground.monster = null;
      } else if (S.doubleJump && !this.dj && this.assist <= 0) {
        this.jumpBuf = 0; this.dj = true;
        this.vel.y = Math.max(this.vel.y, P.JUMP * S.jumpMul * 0.95);
        this.emit('jump2');
      }
    }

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
    if (hitWall && this.speed < 3 && wasGrounded) this.emit('bump', { power: 0 });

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
          this.pos.y = g.y; this.vel.y = 0; this.grounded = true; this.dj = false;
          this.emit('land', { impact, col: g.col, monster: g.monster });
          const air = this.airTime; this.airTime = 0;
          if (this.landCap < Infinity) {
            const h = Math.hypot(this.vel.x, this.vel.z);
            if (h > this.landCap) { this.vel.x *= this.landCap / h; this.vel.z *= this.landCap / h; }
          } else if (this.landBoostPending) {
            const fx2 = -Math.sin(this.yaw), fz2 = -Math.cos(this.yaw);
            const h = Math.hypot(this.vel.x, this.vel.z);
            const target = Math.min(P.MAX * 1.1 * S.speedMul, Math.max(h, this.carry * 0.95));
            this.vel.x = fx2 * target; this.vel.z = fz2 * target;
            this.boost = Math.max(this.boost, 0.5); this.emit('landBoost');
          } else if (S.landBoost && air > 0.6) { this.boost = Math.max(this.boost, 0.45); this.emit('miniBoost'); }
          this.assist = 0; this.landCap = Infinity; this.landBoostPending = false;
        }
      } else {
        this.pos.y = g.y; this.vel.y = 0; this.grounded = true;
      }
    } else {
      if (wasGrounded) this.coyote = 0.12;
      this.grounded = false;
    }
    if (this.grounded && g.col && !g.monster) this.lastSafe.copy(this.pos);

    const sea = WATER_Y + (env.waveAt ? env.waveAt(this.pos.x, this.pos.z) : 0);
    const inSea = (this.pos.y < sea + 0.25 && !(this.grounded && g.y > WATER_Y + 0.3)) || this.pos.y < -30;
    if (inSea && this.rescueT <= 0) {
      if (this.shield) { this.shield = false; this.rescue(); this.emit('shieldSave'); }
      else if (S.seaSkip && this.seaSkipCd <= 0) { this.seaSkipCd = 20; this.rescue(); this.emit('seaSkip'); }
      else {
        this.state = 'drowned'; this.drown = 3.0; this.falls++;
        this.drifting = false;
        if (this.wire) this.cancelWire();
        this.emit('splash');
      }
    }
  }

  catapultReady(mq, env) {
    const st = env.monster.state;
    return mq.onTail && mq.tailF > 0.45 && st.phase === 'tailSwing' && st.k > 0.02 && st.k < 0.62;
  }

  // ---------- 화면 갱신 ----------
  updateVisual(dt, env) {
    const r = this.rider;
    r.position.copy(this.pos);
    if (this.state === 'drowned') r.position.y = env.waveAt(this.pos.x, this.pos.z) - 0.55;
    if (this.slipT > 0) this.spin += dt * 14 * this.slipDir; else this.spin = angDiff(this.spin, 0) * Math.exp(-dt * 10);
    r.rotation.y = this.yaw + this.spin;
    const ts = this.giant > 0 ? 2 : 1;
    this.scaleNow += (ts - this.scaleNow) * Math.min(1, dt * 6);
    r.scale.setScalar(this.scaleNow);
    const sp = this.speed;
    const air = !this.grounded && this.state === 'ride';
    const targetLean = this.drifting ? -this.driftDir * 0.38 : this.wire ? -this.turnIn * 0.3 : -this.turnIn * Math.min(1, sp / 18) * 0.42;
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 8);
    const targetPitch = this.state === 'drowned' ? 0.5 : air ? THREE.MathUtils.clamp(this.vel.y * 0.02, -0.35, 0.35) : 0;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 5);
    const targetCrouch = this.grounded ? Math.min(1, sp / 30) * 0.8 + (this.jumpBuf > 0 ? 0.3 : 0) + (this.drifting ? 0.3 : 0) : air ? 0.3 : 0;
    this.crouch += (targetCrouch - this.crouch) * Math.min(1, dt * 6);
    poseRider(r, { time: this.time + (this.emote ? (this.emoteT += dt) : 0), lean: this.lean, pitch: this.pitch, crouch: this.crouch, wire: !!this.wire, air, speed: sp, throttle: this.throttle, boost: this.boost > 0, emote: this.emote || null, belly: this.belly || 0 });
    const vis = r.visible;
    this.ice.visible = vis && this.freeze > 0;
    if (this.ice.visible) { this.ice.position.set(this.pos.x, this.pos.y + 1.35 * this.scaleNow, this.pos.z); this.ice.scale.setScalar(this.scaleNow); this.ice.rotation.y = this.yaw; }
    this.bubble.visible = vis && this.shield;
    if (this.bubble.visible) { this.bubble.position.set(this.pos.x, this.pos.y + 1.2 * this.scaleNow, this.pos.z); this.bubble.scale.setScalar(this.scaleNow * (1 + 0.04 * Math.sin(this.time * 6))); }
    if (this.wire && vis) {
      const hand = this._n.set(0.35, 2.4 * this.scaleNow, 0).applyAxisAngle(this._up, this.yaw).add(this.pos);
      const b = this.wire.ring.pos;
      const d = this._v.subVectors(b, hand); const len = d.length();
      this.wireMesh.visible = true;
      this.wireMesh.position.copy(hand).addScaledVector(d, 0.5);
      this.wireMesh.scale.set(1, len, 1);
      this.wireMesh.quaternion.setFromUnitVectors(this._up, d.multiplyScalar(1 / (len || 1)));
    } else this.wireMesh.visible = false;
  }
}

export function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
