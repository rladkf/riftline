// 컴퓨터 라이벌 — 코스 경로를 따라 달리며 실수하면 바다에 빠진다. 밀치기·바나나에 반응한다
import * as THREE from 'three';
import { BOT_ROUTES, START, WATER_Y } from './course.js?v=11';
import { buildRider, poseRider, statsOf } from './characters.js?v=11';
import { makeTextSprite } from './world.js?v=11';
import { speedFactor } from './speed.js?v=11';

export const BOT_PROFILES = [
  { name: '모모', char: 'nyang' },
  { name: '끼룩', char: 'pengi' },
  { name: '파도', char: 'bolt' },
  { name: '해랑', char: 'toto' },
  { name: '조이', char: 'gomdol' },
];
const DIFF = {
  easy: { speed: 12.5, fail: 0.22 },
  normal: { speed: 17.5, fail: 0.11 },
  hard: { speed: 21, fail: 0.05 },
};

function buildPath(nodes) {
  const pts = nodes.map((n) => ({ ...n }));
  let s = 0; pts[0].s = 0;
  for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z, (pts[i].y || 0) - (pts[i - 1].y || 0)) || 0.01; pts[i].s = s; }
  return { pts, total: s };
}

export class Bot {
  // cpIds: 이번 경주 관문 id 목록 (경로의 cp 표시를 관문 번호로 바꾼다)
  constructor(scene, profile, idx, difficulty, speedMul = 1, routeName = null, cpIds = null) {
    this.name = profile.name; this.idx = idx; this.char = profile.char;
    this.rider = buildRider(profile.char); scene.add(this.rider);
    const tag = makeTextSprite(profile.name, { scale: 0.034, bg: 'rgba(0,0,0,0.55)' });
    tag.material.sizeAttenuation = false; tag.material.opacity = 0.85; tag.position.y = 3.0; this.rider.add(tag);
    const d = DIFF[difficulty] || DIFF.normal;
    this.weight = statsOf(profile.char).weight;
    this.base = d.speed * speedMul * speedFactor() * (0.93 + Math.random() * 0.14);
    this.failRate = d.fail;
    this.routeName = routeName && BOT_ROUTES[routeName] ? routeName : (Math.random() < 0.5 ? 'short' : 'wide');
    this.path = buildPath(BOT_ROUTES[this.routeName]);
    const ids = cpIds || ['scale', 'sign', 'bell'];
    for (const n of this.path.pts) {
      if (n.cp === undefined) continue;
      const k = ids.indexOf(n.cp);
      n.cpId = n.cp; n.cpIdx = k;
    }
    this.baseLane = (idx - 2) * 1.1;
    this.reset();
  }

  reset() {
    this.s = 0; this.state = 'ready'; this.cp = -1; this.cpS = 0; this.cpId = null; this.finishTime = null; this.timer = 0;
    this.lane = this.baseLane; this.slipT = 0; this.spin = 0; this.bumpCd = 0;
    this.pos = new THREE.Vector3(START.x + this.baseLane, START.y, START.z + 1.5 + (this.idx % 2) * 2);
    this.yaw = 0; this.lean = 0; this.time = 0; this.failPlanned = -1; this.vel = new THREE.Vector3();
    this.airSeg = -1; this.speedNow = 0;
    this.rider.position.copy(this.pos); this.rider.rotation.y = 0;
  }

  get speed() { return this.state === 'run' ? this.speedNow : 0; }

  slip(t = 1.4) {
    if (this.state !== 'run' || this.weight >= 1.4 || this.slipT > 0) return false;
    this.slipT = t; this.speedNow *= 0.5; return true;
  }
  bump(dx, dz, otherWeight) {
    if (this.state !== 'run' || this.bumpCd > 0) return;
    const ratio = otherWeight / this.weight;
    this.lane = Math.max(-9, Math.min(9, this.lane + Math.sign(dx || 1) * Math.min(5, 2 * ratio)));
    this.speedNow *= Math.max(0.5, 1 - 0.2 * ratio);
    this.bumpCd = 0.4;
  }

  segAt(s) {
    const p = this.path.pts; let i = 0;
    while (i < p.length - 2 && p[i + 1].s < s) i++;
    return i;
  }

  sample(s, env, out) {
    const p = this.path.pts; const i = this.segAt(s); const a = p[i], b = p[i + 1];
    const t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)));
    const x = a.x + (b.x - a.x) * t + this.lane * 0.6 * (1 - Math.abs(t - 0.5));
    const z = a.z + (b.z - a.z) * t;
    let y, air = false, ground = null;
    if (a.m === 'a' || b.m === 'a') {
      air = true;
      const ya = a.y === 0 ? (env.monster.topAt(a.x, a.z) || { y: 8 }).y : a.y;
      const yb = b.y === 0 ? (env.monster.topAt(b.x, b.z) || { y: 8 }).y : b.y;
      const len = b.s - a.s; const hump = 2 + len * 0.07;
      y = ya + (yb - ya) * t + hump * 4 * t * (1 - t);
    } else {
      const yRef = (a.y || 0) + ((b.y || 0) - (a.y || 0)) * t;
      if (a.y === 0 || b.y === 0) {
        const m = env.monster.topAt(x, z);
        ground = m ? m.y : null;
        this.monsterQ = m || null;
      } else {
        const g = env.colliders.groundAt(x, z, yRef + 2);
        ground = g.y > -Infinity ? g.y : null;
        this.monsterQ = g.monster;
      }
      y = ground;
    }
    out.set(x, y === null ? -5 : y, z);
    return { air, i, ground };
  }

  update(dt, raceTime, env) {
    this.time += dt;
    if (this.bumpCd > 0) this.bumpCd -= dt;
    if (this.slipT > 0) { this.slipT -= dt; this.spin += dt * 14; } else this.spin *= Math.exp(-dt * 10);
    if (this.state === 'ready' || this.state === 'finished') { this.pose(dt, false, 0, this.emote || null); return; }
    if (this.state === 'falling') {
      this.vel.y -= 32 * dt; this.pos.addScaledVector(this.vel, dt);
      const g = env.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y + 1.5);
      if (g.y > WATER_Y + 0.3 && this.pos.y <= g.y) { this.pos.y = g.y; this.state = 'drowned'; this.timer = 2.5; this.crashed = true; }
      else if (this.pos.y < WATER_Y) { this.state = 'drowned'; this.timer = 3; this.crashed = false; if (env.onBotSplash) env.onBotSplash(this); }
      this.pose(dt, true, 0); return;
    }
    if (this.state === 'drowned') {
      this.timer -= dt; if (!this.crashed) this.pos.y = env.waveAt(this.pos.x, this.pos.z) - 0.6;
      if (this.timer <= 0) {
        const onMonster = this.cpId === 'scale';
        if (onMonster && env.monster.submerged) this.timer = 0.3;
        else { this.s = this.cp >= 0 ? this.cpS : 0; this.state = 'run'; this.speedNow = 4; this.failPlanned = -1; this.lane = this.baseLane; }
      }
      this.pose(dt, false, 0); return;
    }
    this.lane += (this.baseLane - this.lane) * Math.min(1, dt * 0.35);
    const seg = this.segAt(this.s); const a = this.path.pts[seg], b = this.path.pts[seg + 1];
    const isAir = a.m === 'a' || b.m === 'a';
    const target = this.base * (isAir ? 1.35 : 1) * (1 + 0.07 * Math.sin(this.time * 0.37 + this.idx * 2)) * (this.slipT > 0 ? 0.3 : 1);
    this.speedNow += (target - this.speedNow) * Math.min(1, dt * 1.5);
    if (isAir && this.airSeg !== seg) {
      this.airSeg = seg;
      this.failPlanned = (a.m === 'g' && Math.random() < this.failRate) ? 0.3 + Math.random() * 0.4 : -1;
    }
    const prev = this.pos.clone();
    this.s += this.speedNow * dt;
    for (let k = seg; k <= Math.min(this.path.pts.length - 1, this.segAt(this.s) + 1); k++) {
      const n = this.path.pts[k];
      if (n.cpIdx !== undefined && n.cpIdx >= 0 && this.s >= n.s && this.cp < n.cpIdx) { this.cp = n.cpIdx; this.cpS = n.s; this.cpId = n.cpId; }
    }
    if (this.s >= this.path.total) {
      this.s = this.path.total; this.state = 'finished'; this.finishTime = raceTime;
      const end = this.path.pts[this.path.pts.length - 1];
      this.pos.set(end.x + this.baseLane * 0.6, 40, end.z + (this.idx % 3) * 1.4);
      if (env.onBotFinish) env.onBotFinish(this);
      return;
    }
    const info = this.sample(this.s, env, this.pos);
    if (info.air && this.failPlanned > 0) {
      const t = (this.s - a.s) / (b.s - a.s || 1);
      if (t > this.failPlanned) { this.state = 'falling'; this.vel.set((this.pos.x - prev.x) / dt * 0.5, 2, (this.pos.z - prev.z) / dt * 0.5); this.failPlanned = -1; return; }
    }
    if (!info.air && (info.ground === null || info.ground < WATER_Y + 0.3)) {
      this.state = 'falling'; this.vel.set((this.pos.x - prev.x) / dt * 0.6, 3, (this.pos.z - prev.z) / dt * 0.6);
      this.pos.copy(prev); return;
    }
    if (!info.air && this.monsterQ && Math.hypot(this.monsterQ.vx, this.monsterQ.vz) > 9.5) {
      this.state = 'falling'; this.vel.set(this.monsterQ.vx, 10, this.monsterQ.vz); return;
    }
    const dx = this.pos.x - prev.x, dz = this.pos.z - prev.z;
    if (dx * dx + dz * dz > 1e-5) {
      const yaw = Math.atan2(-dx, -dz);
      let d = yaw - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * Math.min(1, dt * 8);
      this.lean += (-d * 3 - this.lean) * Math.min(1, dt * 5);
    }
    this.pose(dt, info.air, this.speedNow);
  }

  pose(dt, air, speed, emote = null) {
    this.rider.position.copy(this.pos);
    this.rider.rotation.y = this.yaw + this.spin;
    poseRider(this.rider, { time: this.time, lean: THREE.MathUtils.clamp(this.lean, -0.4, 0.4), pitch: air ? -0.1 : 0, crouch: Math.min(0.8, speed / 30), wire: air && speed > 0, air, speed, throttle: speed > 0 ? 1 : 0, boost: false, emote });
  }

  progress() { return this.state === 'finished' ? 1e9 - this.finishTime : this.s; }
}
