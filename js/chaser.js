// 24. 먹구름 유령 — 나타났다 사라졌다 하는 '물결'처럼 쫓아온다 (잠깐 쫓고 → 쉬고 → 다시)
import * as THREE from 'three';
import { speedFactor } from './speed.js?v=12';

export class Chaser {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
    const cloudM = new THREE.MeshStandardMaterial({ color: 0x2a1838, emissive: 0x3a1050, emissiveIntensity: 0.7, roughness: 0.9, transparent: true, opacity: 0.93 });
    this.puffs = [];
    const spots = [[0, 0, 0, 1.6], [1.3, 0.3, -0.4, 1.1], [-1.3, 0.2, -0.3, 1.15], [0.6, 1.0, -0.5, 1.0], [-0.7, 0.9, -0.6, 0.95], [0, -0.5, -0.9, 1.1], [0.9, -0.4, -1.1, 0.8], [-1, -0.5, -1.1, 0.8], [0, 0.4, -1.6, 0.9]];
    for (const [x, y, z, r] of spots) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudM); m.position.set(x, y, z); this.g.add(m);
      this.puffs.push({ m, y, r, ph: Math.random() * 6 });
    }
    const eyeM = new THREE.MeshStandardMaterial({ color: 0xff3050, emissive: 0xff1030, emissiveIntensity: 3 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), eyeM);
      e.scale.set(1, 0.6, 0.5); e.position.set(s * 0.55, 0.25, 1.45); e.rotation.z = -s * 0.35; this.g.add(e);
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 6, 12, Math.PI), eyeM);
    mouth.position.set(0, -0.5, 1.5); this.g.add(mouth);
    this.p = new THREE.Vector3(); this.trail = []; this.idx = 0;
    this.enabled = false; this.active = false; this.gap = Infinity; this.cool = 0;
    this._v = new THREE.Vector3(); this.t = 0;
    this.speed0 = 14; this.speed = 14; this.accel = 0.1; this.max = 25;
    this.timer = 12; this.life = 0; this.chaseLen = 18; this.rest = 40; this.soonTold = false;
  }

  // o: { speed, accel, max, delay(처음 나타나기까지), chase(쫓는 시간), rest(쉬는 시간) }
  reset(enabled, o = {}) {
    const f = speedFactor();
    this.enabled = !!enabled; this.active = false; this.g.visible = false;
    this.trail.length = 0; this.idx = 0;
    this.timer = o.delay !== undefined ? o.delay : 12;
    this.chaseLen = o.chase !== undefined ? o.chase : 18;
    this.rest = o.rest !== undefined ? o.rest : 40;
    this.speed0 = (o.speed || 14) * f; this.speed = this.speed0;
    this.accel = (o.accel || 0.1) * f; this.max = (o.max || 25) * f;
    this.cool = 0; this.gap = Infinity; this.life = 0; this.soonTold = false;
  }

  record(pos) {
    const last = this.trail[this.trail.length - 1];
    if (!last || (last.x - pos.x) ** 2 + (last.z - pos.z) ** 2 + (last.y - pos.y - 1.6) ** 2 > 1.0) this.trail.push(new THREE.Vector3(pos.x, pos.y + 1.6, pos.z));
    if (!this.active && this.trail.length > 3000) { this.trail.splice(0, this.trail.length - 600); this.idx = 0; }
    if (this.active && this.trail.length > 5000 && this.idx > 1500) { this.trail.splice(0, this.idx - 200); this.idx = 200; }
  }

  placeBehind(back) {
    let i = this.trail.length - 1; let acc = 0;
    while (i > 0 && acc < back) { acc += this.trail[i].distanceTo(this.trail[i - 1]); i--; }
    this.idx = Math.max(0, i);
    if (this.trail.length) this.p.copy(this.trail[this.idx]);
    this.p.y += 3;
  }

  relocate(pos, yaw, back = 38) {
    this.trail.length = 0; this.idx = 0;
    this.trail.push(new THREE.Vector3(pos.x, pos.y + 1.6, pos.z));
    if (this.active) this.p.set(pos.x + Math.sin(yaw) * back, pos.y + 5, pos.z + Math.cos(yaw) * back);
    this.speed = Math.max(this.speed0, this.speed * 0.8);
  }

  vanish() {
    this.active = false; this.g.visible = false; this.gap = Infinity;
    this.timer = this.rest; this.soonTold = false;
  }

  // 반환: 'appear' | 'soon' | 'vanish' | 'caught' | null
  update(dt, player, playing) {
    if (!this.enabled) return null;
    this.t += dt;
    if (playing && player.state === 'ride') this.record(player.pos);
    if (this.cool > 0) this.cool -= dt;
    if (!this.active) {
      if (playing) this.timer -= dt;
      if (!this.soonTold && this.timer < 3 && this.timer > 0) { this.soonTold = true; return 'soon'; }
      if (this.timer <= 0 && this.trail.length > 10 && player.state === 'ride') {
        this.active = true; this.life = this.chaseLen; this.speed = this.speed0;
        this.placeBehind(45);
        this.g.visible = true;
        return 'appear';
      }
      return null;
    }
    if (playing) {
      this.life -= dt;
      if (this.life <= 0) { this.vanish(); return 'vanish'; }
      this.speed = Math.min(this.max, this.speed + this.accel * dt);
    }
    let move = playing ? this.speed * dt : 0;
    while (move > 0 && this.idx < this.trail.length) {
      const tgt = this.trail[this.idx]; const d = this.p.distanceTo(tgt);
      if (d <= move) { this.p.copy(tgt); move -= d; this.idx++; } else { this.p.lerp(tgt, move / d); move = 0; }
    }
    const chest = this._v.set(player.pos.x, player.pos.y + 1.6, player.pos.z);
    if (move > 0) { const d = this.p.distanceTo(chest); if (d > 0.01) this.p.lerp(chest, Math.min(1, move / d)); }
    this.gap = this.p.distanceTo(chest);
    this.g.position.copy(this.p); this.g.position.y += Math.sin(this.t * 2.5) * 0.4;
    this.g.lookAt(chest.x, this.g.position.y, chest.z);
    this.g.scale.setScalar(1 + 0.06 * Math.sin(this.t * 6));
    for (const pf of this.puffs) pf.m.position.y = pf.y + Math.sin(this.t * 3 + pf.ph) * 0.15;
    if (playing && this.gap < 2.6 && this.cool <= 0 && player.state === 'ride') {
      this.cool = 3;
      this.vanish();
      return 'caught';
    }
    return null;
  }

  hide() { this.g.visible = false; this.active = false; this.enabled = false; }
}
