// 대전 상대(AI 배달원) — 코스 경로를 따라 달리며 실수하면 바다에 빠진다
import * as THREE from 'three';
import { BOT_ROUTES, START, WATER_Y } from './course.js';
import { buildRider, poseRider } from './player.js';
import { makeTextSprite } from './world.js';

export const BOT_PROFILES = [
  { name: '모모', colors: { jacket: 0x4cc9f0, cap: 0x14213d, strip: 0xffd166, scarf: 0xffffff } },
  { name: '끼룩', colors: { jacket: 0xf9f9f9, cap: 0xf4a261, strip: 0xff5d8f, scarf: 0x2a9d8f } },
  { name: '파도', colors: { jacket: 0x06d6a0, cap: 0x073b4c, strip: 0x8cffda, scarf: 0xef476f } },
  { name: '해랑', colors: { jacket: 0x9b5de5, cap: 0x22223b, strip: 0xf15bb5, scarf: 0xfee440 } },
  { name: '조이', colors: { jacket: 0xffbe0b, cap: 0x3a0ca3, strip: 0x00f5d4, scarf: 0x3a86ff } },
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
  constructor(scene, profile, idx, difficulty, speedMul = 1) {
    this.name = profile.name; this.idx = idx;
    this.rider = buildRider(profile.colors); scene.add(this.rider);
    const tag = makeTextSprite(profile.name, { scale: 0.034, bg: 'rgba(0,0,0,0.55)' });
    tag.material.sizeAttenuation = false; tag.material.opacity = 0.85; tag.position.y = 2.8; this.rider.add(tag);
    const d = DIFF[difficulty] || DIFF.normal;
    this.base = d.speed * speedMul * (0.93 + Math.random() * 0.14);
    this.failRate = d.fail;
    this.routeName = Math.random() < 0.5 ? 'short' : 'wide';
    this.path = buildPath(BOT_ROUTES[this.routeName]);
    this.lane = (idx - 2) * 1.1;
    this.reset();
  }

  reset() {
    this.s = 0; this.state = 'ready'; this.cp = -1; this.cpS = 0; this.finishTime = null; this.timer = 0;
    this.pos = new THREE.Vector3(START.x + this.lane, START.y, START.z + 1.5 + (this.idx % 2) * 2);
    this.yaw = 0; this.lean = 0; this.prevYaw = 0; this.time = 0; this.failPlanned = -1; this.vel = new THREE.Vector3();
    this.airSeg = -1; this.speedNow = 0;
    this.rider.position.copy(this.pos); this.rider.rotation.y = 0;
  }

  segAt(s) {
    const p = this.path.pts; let i = 0;
    while (i < p.length - 2 && p[i + 1].s < s) i++;
    return i;
  }

  // 경로 위 위치 계산 (지면 모드는 실제 지형 높이를 따른다)
  sample(s, env, out) {
    const p = this.path.pts; const i = this.segAt(s); const a = p[i], b = p[i + 1];
    const t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)));
    const x = a.x + (b.x - a.x) * t + this.lane * 0.5 * (1 - Math.abs(t - 0.5));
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
        if (m) this.monsterQ = m; else this.monsterQ = null;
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
    if (this.state === 'ready' || this.state === 'finished') { this.pose(dt, false, 0); return; }
    if (this.state === 'falling') {
      this.vel.y -= 32 * dt; this.pos.addScaledVector(this.vel, dt);
      const g = env.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y + 1.5);
      if (g.y > WATER_Y + 0.3 && this.pos.y <= g.y) { this.pos.y = g.y; this.state = 'drowned'; this.timer = 2.5; this.crashed = true; }
      else if (this.pos.y < WATER_Y) { this.state = 'drowned'; this.timer = 3; this.crashed = false; env.onBotSplash && env.onBotSplash(this); }
      this.pose(dt, true, 0); return;
    }
    if (this.state === 'drowned') {
      this.timer -= dt; if (!this.crashed) this.pos.y = env.waveAt(this.pos.x, this.pos.z) - 0.6;
      if (this.timer <= 0) {
        // 마지막 체크포인트로 복귀 (괴수가 잠수 중이면 기다림)
        const onMonster = this.cp === 0;
        if (onMonster && env.monster.submerged) { this.timer = 0.3; }
        else { this.s = this.cp >= 0 ? this.cpS : 0; this.state = 'run'; this.speedNow = 4; this.failPlanned = -1; }
      }
      this.pose(dt, false, 0); return;
    }
    // 달리기
    const seg = this.segAt(this.s); const a = this.path.pts[seg], b = this.path.pts[seg + 1];
    const isAir = a.m === 'a' || b.m === 'a';
    const target = this.base * (isAir ? 1.35 : 1) * (1 + 0.07 * Math.sin(this.time * 0.37 + this.idx * 2));
    this.speedNow += (target - this.speedNow) * Math.min(1, dt * 1.5);
    // 공중 구간 진입 시 실수 여부 결정
    if (isAir && this.airSeg !== seg) {
      this.airSeg = seg;
      // 지면에서 도약하는 구간에서만 실수 판정
      this.failPlanned = (a.m === 'g' && Math.random() < this.failRate) ? 0.3 + Math.random() * 0.4 : -1;
    }
    const prev = this.pos.clone();
    this.s += this.speedNow * dt;
    // 체크포인트 통과
    for (let k = seg; k <= Math.min(this.path.pts.length - 1, this.segAt(this.s) + 1); k++) {
      const n = this.path.pts[k];
      if (n.cp !== undefined && this.s >= n.s && this.cp < n.cp) { this.cp = n.cp; this.cpS = n.s; }
    }
    if (this.s >= this.path.total) {
      this.s = this.path.total; this.state = 'finished'; this.finishTime = raceTime;
      const end = this.path.pts[this.path.pts.length - 1];
      this.pos.set(end.x + this.lane * 0.6, 40, end.z + (this.idx % 3) * 1.4);
      env.onBotFinish && env.onBotFinish(this);
      return;
    }
    const info = this.sample(this.s, env, this.pos);
    // 실수: 공중 구간 중간에서 추락
    if (info.air && this.failPlanned > 0) {
      const t = (this.s - a.s) / (b.s - a.s || 1);
      if (t > this.failPlanned) { this.state = 'falling'; this.vel.set((this.pos.x - prev.x) / dt * 0.5, 2, (this.pos.z - prev.z) / dt * 0.5); this.failPlanned = -1; return; }
    }
    // 지면이 없거나 물 아래 → 추락
    if (!info.air && (info.ground === null || info.ground < WATER_Y + 0.3)) {
      this.state = 'falling'; this.vel.set((this.pos.x - prev.x) / dt * 0.6, 3, (this.pos.z - prev.z) / dt * 0.6);
      this.pos.copy(prev); return;
    }
    // 괴수에게 튕김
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

  pose(dt, air, speed) {
    this.rider.position.copy(this.pos);
    this.rider.rotation.y = this.yaw;
    poseRider(this.rider, { time: this.time, lean: THREE.MathUtils.clamp(this.lean, -0.4, 0.4), pitch: air ? -0.1 : 0, crouch: Math.min(0.8, speed / 30), wire: air && speed > 0, air, speed, throttle: speed > 0 ? 1 : 0, boost: false });
  }

  // 진행률 (순위 계산용)
  progress() { return this.state === 'finished' ? 1e9 - this.finishTime : this.s; }
}
