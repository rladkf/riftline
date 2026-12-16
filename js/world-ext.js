// v2 월드 확장: 가벼운 바다, 착지할 수 있는 배, 등불 조각, 바리케이드, 루트 관문 표시
// 기존 world.js는 그대로 두고, 만들어진 월드에 기능을 덧붙인다.
import * as THREE from 'three';
import { makeTextSprite, SEA } from './world.js?v=12';
import { BOATS, BOAT_TYPES } from './extras.js?v=12';
import { DECK_Y } from './course.js?v=12';

const FONT = '500 64px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
const CABINS = { fish: { from: 0.05, to: 0.35, h: 2.3, w: 0.6 }, ferry: { from: 0.05, to: 0.45, h: 2.8, w: 0.8 } };

export function extendWorld(world, scene, colliders) { return new WorldExt(world, scene, colliders); }

class WorldExt {
  constructor(world, scene, col) {
    this.w = world; this.scene = scene; this.col = col;
    this.shards = []; this.barricades = []; this.boats = []; this.flash = 0; this.lhBase = null;
    this.lightenWater();
    this.makeBoatMats();
    this.buildBoats();
    this.replaceFinishSign();
    this.buildGateMarker();
    this.gates = []; this.gateSig = '';
    this.buildFountain();
  }

  // ---------- 광장 분수대 (서쪽 해안길 관문 자리) ----------
  buildFountain() {
    const g = new THREE.Group(); g.position.set(20, DECK_Y, -440);
    const stone = this.w.mats.stone;
    const basin = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.45, 8, 28), stone); basin.rotation.x = Math.PI / 2; basin.position.y = 0.45; g.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(3.1, 28), new THREE.MeshStandardMaterial({ color: 0x5fd6e8, emissive: 0x1a6a80, roughness: 0.15, transparent: true, opacity: 0.85 }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.55; g.add(water);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.2, 10), stone); col.position.y = 1.1; g.add(col);
    const jetMat = new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.55, depthWrite: false });
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 12, 1, true), jetMat); jet.position.y = 3.3; jet.rotation.x = Math.PI; g.add(jet);
    this.fountainJet = jet;
    this.scene.add(g);
  }

  // ---------- 🛣 코스 관문 (둥근 고리 문 · 번호 표시) ----------
  // cps: 이번 경주의 관문 목록 · next: 다음에 지나야 할 관문 번호
  setGates(cps, next) {
    const list = (cps || []).filter((c) => c.kind === 'zone');
    const sig = list.map((c) => c.id).join(',') + '|' + next;
    if (sig === this.gateSig) return;
    this.gateSig = sig;
    for (const g of this.gates) { this.scene.remove(g.group); if (g.label) g.label.material.map.dispose(); }
    this.gates = [];
    if (!this.gateGeo) {
      this.gateGeo = new THREE.TorusGeometry(1, 0.07, 8, 48);
      this.gateMats = {
        next: new THREE.MeshStandardMaterial({ color: 0x7dffb0, emissive: 0x30ff90, emissiveIntensity: 1.6, transparent: true, opacity: 0.9 }),
        later: new THREE.MeshStandardMaterial({ color: 0xbfd8ff, emissive: 0x4060a0, emissiveIntensity: 0.6, transparent: true, opacity: 0.45 }),
        done: new THREE.MeshStandardMaterial({ color: 0x9a9a9a, emissive: 0x222222, transparent: true, opacity: 0.35 }),
      };
    }
    const NUM = '①②③④⑤⑥⑦⑧⑨⑩';
    for (const c of list) {
      const i = cps.indexOf(c);
      const st = i < next ? 'done' : i === next ? 'next' : 'later';
      const r = c.r * 0.7;
      const group = new THREE.Group();
      group.position.set(c.center[0], c.center[1] + r * 0.75, c.center[2]);
      group.rotation.y = c.face || 0;
      const ring = new THREE.Mesh(this.gateGeo, this.gateMats[st]); ring.scale.setScalar(r); group.add(ring);
      const text = (st === 'done' ? '✔ ' : (NUM[i] || (i + 1) + '.') + ' ') + c.name;
      const bg = st === 'next' ? 'rgba(10,90,50,0.85)' : st === 'done' ? 'rgba(60,60,60,0.6)' : 'rgba(20,30,70,0.6)';
      const label = makeTextSprite(text, { scale: st === 'next' ? 2.6 : 1.9, bg, color: '#e8fff0', font: FONT });
      label.position.y = r + 2.4; group.add(label);
      this.scene.add(group);
      this.gates.push({ group, ring, label, st });
    }
  }

  // 8. 렉 줄이기: 바다 그물망을 400×400 → 200×200으로
  lightenWater() {
    const wtr = this.w.water; if (!wtr) return;
    wtr.geometry.dispose();
    wtr.geometry = new THREE.PlaneGeometry(2400, 2400, 200, 200).rotateX(-Math.PI / 2);
  }

  // ---------- 23. 배 ----------
  makeBoatMats() {
    const S = (c, e) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6 }, e || {}));
    this.bm = {
      white: S(0xf2efe6), sky: S(0x8fd3ff), orange: S(0xffa53a), dark: S(0x151515), pink: S(0xff9fb5),
      log: S(0x8a5a33, { roughness: 0.9 }), post: S(0x4d3424), flag: S(0xff4d6d, { side: THREE.DoubleSide }),
      red: S(0xc8372f, { flatShading: true }), blue: S(0x2c5d8a, { flatShading: true }), wood: this.w.mats.wood,
      win: S(0xffe2a0, { emissive: 0xffb050, emissiveIntensity: 0.8 }), sail: S(0xfaf3e3, { side: THREE.DoubleSide, roughness: 0.9 }),
      navy: S(0x1f3a6a), barge: S(0x7a2e24, { flatShading: true }), grey: S(0x6b6f75), yellow: S(0xffc400),
    };
  }

  boatMesh(type, T, idx) {
    const g = new THREE.Group(); const M = this.bm;
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const L = T.len, W = T.wid, D = T.deck;
    if (type === 'duck') {
      add(new THREE.SphereGeometry(1, 18, 12), M.white, 0, D - 0.9, 0).scale.set(W / 2, 0.9, L / 2);
      add(new THREE.BoxGeometry(W * 0.7, 0.12, L * 0.6), M.sky, 0, D - 0.04, 0.2);
      add(new THREE.CylinderGeometry(0.28, 0.36, 1.6, 10), M.white, 0, D + 0.5, -L / 2 + 0.6).rotation.x = -0.25;
      add(new THREE.SphereGeometry(0.6, 14, 10), M.white, 0, D + 1.45, -L / 2 + 0.35);
      add(new THREE.ConeGeometry(0.22, 0.6, 8), M.orange, 0, D + 1.35, -L / 2 - 0.4).rotation.x = -Math.PI / 2;
      for (const s of [-1, 1]) {
        add(new THREE.SphereGeometry(0.09, 8, 6), M.dark, s * 0.28, D + 1.6, -L / 2 - 0.05);
        add(new THREE.SphereGeometry(0.1, 8, 6), M.pink, s * 0.42, D + 1.35, -L / 2 + 0.05).scale.set(1, 0.6, 0.5);
      }
    } else if (type === 'raft') {
      for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.5, 0.5, L, 10), M.log, -W / 2 + 0.5 + i * (W - 1) / 4, D - 0.5, 0).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.06, 0.06, 3, 6), M.post, W / 2 - 0.6, D + 1.5, L / 2 - 0.6);
      add(new THREE.PlaneGeometry(1.2, 0.8), M.flag, W / 2 - 0.6, D + 2.6, L / 2 - 1.2).rotation.y = Math.PI / 2;
    } else if (type === 'fish' || type === 'yacht') {
      const r = W / 2;
      const hull = add(new THREE.CylinderGeometry(r, r * 0.6, L, 8), type === 'yacht' ? M.white : (idx % 2 ? M.blue : M.red), 0, D - 0.3 - r * 0.55, 0);
      hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.55);
      add(new THREE.BoxGeometry(W * 0.9, 0.3, L * 0.95), M.wood, 0, D - 0.15, 0);
      if (type === 'fish') {
        const C = CABINS.fish;
        add(new THREE.BoxGeometry(W * C.w, 2.2, L * (C.to - C.from)), M.white, 0, D + 1.1, L * (C.from + C.to) / 2);
        add(new THREE.BoxGeometry(W * C.w + 0.05, 0.5, L * (C.to - C.from) * 0.7), M.win, 0, D + 1.5, L * (C.from + C.to) / 2);
        add(new THREE.BoxGeometry(W * C.w + 0.3, 0.15, L * (C.to - C.from) + 0.3), M.navy, 0, D + 2.25, L * (C.from + C.to) / 2);
        add(new THREE.CylinderGeometry(0.12, 0.15, 6, 6), M.post, 0, D + 3, -L * 0.25);
        add(new THREE.SphereGeometry(0.25, 8, 6), M.win, 0, D + 6.1, -L * 0.25);
      } else {
        add(new THREE.CylinderGeometry(0.12, 0.15, 10, 6), M.post, 0, D + 5, -L * 0.1);
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 8.5); sh.lineTo(3.8, 0); sh.closePath();
        const sail = add(new THREE.ShapeGeometry(sh), M.sail, 0.06, D + 0.9, -L * 0.1); sail.rotation.y = -Math.PI / 2;
        const sh2 = new THREE.Shape(); sh2.moveTo(0, 0); sh2.lineTo(0, 6.5); sh2.lineTo(2.6, 0); sh2.closePath();
        const jib = add(new THREE.ShapeGeometry(sh2), M.flag, -0.06, D + 0.9, -L * 0.1); jib.rotation.y = Math.PI / 2;
      }
    } else if (type === 'barge') {
      add(new THREE.BoxGeometry(W, 1.8, L), M.barge, 0, D - 0.9, 0);
      add(new THREE.BoxGeometry(W * 0.96, 0.1, L * 0.96), M.grey, 0, D, 0);
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(0.3, 0.15, L * 0.96), M.yellow, s * W * 0.46, D + 0.08, 0);
        for (let k = -1; k <= 1; k++) add(new THREE.TorusGeometry(0.5, 0.18, 6, 12), M.dark, s * (W / 2 + 0.15), D - 0.6, k * L * 0.3).rotation.y = Math.PI / 2;
      }
    } else if (type === 'ferry') {
      const C = CABINS.ferry; const cz = L * (C.from + C.to) / 2, cl = L * (C.to - C.from);
      add(new THREE.BoxGeometry(W, 3.2, L), M.white, 0, D - 1.6, 0);
      add(new THREE.BoxGeometry(W + 0.06, 0.5, L + 0.06), M.navy, 0, D - 0.9, 0);
      add(new THREE.BoxGeometry(W * 0.95, 0.12, L * 0.95), M.wood, 0, D - 0.04, 0);
      add(new THREE.BoxGeometry(W * C.w, 2.6, cl), M.white, 0, D + 1.3, cz);
      add(new THREE.BoxGeometry(W * C.w + 0.05, 0.7, cl * 0.9), M.win, 0, D + 1.6, cz);
      add(new THREE.BoxGeometry(W * C.w + 0.3, 0.2, cl + 0.3), M.navy, 0, D + 2.7, cz);
      add(new THREE.CylinderGeometry(0.6, 0.7, 1.8, 10), M.red, 0, D + 3.6, cz + cl * 0.25);
      const tag = makeTextSprite('🚢 인천 유람선', { scale: 1.6, bg: 'rgba(20,40,90,0.8)', font: FONT });
      tag.position.set(0, D + 5.4, cz); g.add(tag);
    }
    return g;
  }

  buildBoats() {
    for (const b of this.w.boats) this.scene.remove(b.g); // 예전 장식용 배 제거
    BOATS.forEach(([type, x, z, rot], idx) => {
      const T = BOAT_TYPES[type];
      const g = this.boatMesh(type, T, idx);
      g.position.set(x, 0, z); g.rotation.y = rot; this.scene.add(g);
      const dx = Math.sin(rot), dz = Math.cos(rot);
      this.col.addRamp({ a: [x - dx * T.len / 2, T.deck, z - dz * T.len / 2], b: [x + dx * T.len / 2, T.deck, z + dz * T.len / 2], w: T.wid, bottom: T.deck - 3, tag: 'boat' });
      const C = CABINS[type];
      if (C) {
        this.col.addRamp({ a: [x + dx * T.len * C.from, T.deck + C.h, z + dz * T.len * C.from], b: [x + dx * T.len * C.to, T.deck + C.h, z + dz * T.len * C.to], w: T.wid * C.w, bottom: T.deck, tag: 'boatcabin' });
      }
      this.boats.push({ g, x, z, rot, type, len: T.len, wid: T.wid, ph: Math.random() * 10 });
    });
    // 배 둘레에 하얀 거품을 다시 굽는다 (world.update가 배를 건드리지 않도록 목록은 비워 둠)
    this.w.boats = this.boats; this.w.bakeShore(); this.w.boats = [];
  }

  // ---------- 결승 표지판 ----------
  replaceFinishSign() {
    const old = this.w.finishSign; if (!old || !old.parent) return;
    const parent = old.parent; parent.remove(old);
    const s = makeTextSprite('✨ 등대 옥상 — 여기에 착지해 불을 켜요!', { scale: 3.2, bg: 'rgba(255,160,40,0.92)', font: FONT });
    s.position.copy(old.position); parent.add(s); this.w.finishSign = s;
  }
  lightUp() { if (this.lhBase === null && this.w.lhBeam) this.lhBase = this.w.lhBeam.material.opacity; this.flash = 4; }

  // ---------- 5. 등불 조각 (크고 눈에 띄게) ----------
  initShardAssets() {
    if (this.shardGeo) return;
    this.shardGeo = new THREE.OctahedronGeometry(0.95, 0);
    this.shardMat = new THREE.MeshStandardMaterial({ color: 0xfff1a0, emissive: 0xffc81a, emissiveIntensity: 2.4, roughness: 0.15, metalness: 0.3, flatShading: true });
    this.shardRingGeo = new THREE.TorusGeometry(1.7, 0.09, 8, 40);
    this.shardRingMat = new THREE.MeshBasicMaterial({ color: 0xffe36a });
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,240,150,1)'); r.addColorStop(0.4, 'rgba(255,200,60,0.6)'); r.addColorStop(1, 'rgba(255,160,40,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.shardGlowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.shardBeamGeo = new THREE.CylinderGeometry(0.9, 0.9, 90, 12, 1, true).translate(0, 45, 0);
    this.shardBeamMat = new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  }

  setShards(list) {
    for (const s of this.shards) this.scene.remove(s.g);
    this.shards = [];
    for (const d of list) this.addShard(d);
  }

  addShard(d) {
    this.initShardAssets();
    const g = new THREE.Group();
    const core = new THREE.Mesh(this.shardGeo, this.shardMat); core.scale.set(1, 1.6, 1); core.castShadow = true; g.add(core);
    const ring = new THREE.Mesh(this.shardRingGeo, this.shardRingMat); g.add(ring);
    const glow = new THREE.Sprite(this.shardGlowMat); glow.scale.set(8, 8, 1); g.add(glow);
    g.add(new THREE.Mesh(this.shardBeamGeo, this.shardBeamMat));
    const label = makeTextSprite('✨ ' + d.name, { scale: 1.7, bg: 'rgba(70,45,0,0.75)', color: '#fff2a8', font: FONT });
    label.position.y = 3.6; g.add(label);
    if (d.pos) g.position.set(d.pos[0], d.pos[1], d.pos[2]);
    let ringRef = null;
    if (d.ring) {
      ringRef = this.w.rings.find((r) => r.id === d.ring) || null;
      if (ringRef) { g.position.copy(ringRef.pos); g.position.y -= 2.8; label.position.y = -2.2; }
    }
    this.scene.add(g);
    const s = { def: d, g, core, ring, glow, label, got: false, pos: g.position, monster: d.monster !== undefined ? d.monster : null, ringRef, pulled: false };
    this.shards.push(s);
    return s;
  }

  collectShard(s) { s.got = true; s.g.visible = false; this.scene.remove(s.g); }

  updateShards(t, monster) {
    for (const s of this.shards) {
      if (s.got) continue;
      if (s.monster !== null && !s.pulled && monster) { monster.surfacePoint(s.monster, 0, s.g.position); s.g.position.y += 1.8; }
      const bob = Math.sin(t * 2.4 + s.g.position.x) * 0.3;
      s.core.position.y = bob; s.core.rotation.y = t * 2;
      s.ring.position.y = bob; s.ring.rotation.set(Math.PI / 2 + Math.sin(t) * 0.3, t * 1.2, 0);
      s.glow.position.y = bob;
      const p = 1 + 0.15 * Math.sin(t * 5); s.glow.scale.set(8 * p, 8 * p, 1);
    }
  }

  // ---------- 바리케이드 ----------
  setBarricades(list) {
    for (const m of this.barricades) this.scene.remove(m);
    this.barricades = [];
    this.col.list = this.col.list.filter((c) => c.tag !== 'barricade');
    if (!this.barTex) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d');
      for (let i = -2; i < 10; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e8302a'; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 + 32, 32); g.lineTo(i * 16 + 16, 32); g.fill(); }
      this.barTex = new THREE.CanvasTexture(c); this.barTex.colorSpace = THREE.SRGBColorSpace;
      this.barTex.wrapS = THREE.RepeatWrapping;
      this.lampMat = new THREE.MeshStandardMaterial({ color: 0xffb030, emissive: 0xff8a00, emissiveIntensity: 2.5 });
    }
    for (const [x0, x1, z0, z1, h] of list) {
      this.col.addRect({ x0, x1, z0, z1, top: DECK_Y + h, bottom: DECK_Y - 0.5, tag: 'barricade' });
      const w = Math.max(x1 - x0, z1 - z0);
      const tex = this.barTex.clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, Math.round(w / 2)), 1);
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
      m.position.set((x0 + x1) / 2, DECK_Y + h / 2, (z0 + z1) / 2); m.castShadow = true; m.receiveShadow = true;
      for (const s of [-1, 1]) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), this.lampMat);
        l.position.set(s * ((x1 - x0) / 2 - 0.3), h / 2 + 0.25, 0); m.add(l);
      }
      this.scene.add(m); this.barricades.push(m);
    }
  }

  // ---------- 루트 관문 표시 (초록 고리 문) ----------
  buildGateMarker() {
    const g = new THREE.Group(); g.visible = false;
    this.gateMat = new THREE.MeshStandardMaterial({ color: 0x7dffb0, emissive: 0x30ff90, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 });
    this.gateRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 48), this.gateMat); g.add(this.gateRing);
    this.gateGroup = g; this.gateLabel = null; this.scene.add(g);
  }
  setRouteGate(gate, passed = false) {
    if (!gate) { this.gateGroup.visible = false; return; }
    const r = gate.r * 0.7;
    this.gateGroup.visible = true;
    this.gateGroup.position.set(gate.center[0], gate.center[1] + r * 0.75, gate.center[2]);
    this.gateRing.scale.setScalar(r);
    this.gateMat.color.set(passed ? 0x9a9a9a : 0x7dffb0); this.gateMat.emissive.set(passed ? 0x222222 : 0x30ff90);
    if (this.gateLabel) this.gateGroup.remove(this.gateLabel);
    this.gateLabel = makeTextSprite((passed ? '✔ ' : '🚩 ') + gate.name, { scale: 2.4, bg: passed ? 'rgba(60,60,60,0.7)' : 'rgba(10,90,50,0.8)', color: '#e8fff0', font: FONT });
    this.gateLabel.position.y = r + 2.4; this.gateGroup.add(this.gateLabel);
  }

  update(t, dt) {
    const a = SEA.amp;
    for (const b of this.boats) {
      b.g.position.y = Math.sin(t * 0.9 + b.ph) * 0.12 * a;
      b.g.rotation.z = Math.sin(t * 0.8 + b.ph) * 0.03 * a;
      b.g.rotation.x = Math.sin(t * 0.6 + b.ph * 2) * 0.02 * a;
    }
    if (this.gateGroup.visible) this.gateMat.emissiveIntensity = 1.3 + 0.5 * Math.sin(t * 4);
    if (this.gateMats) this.gateMats.next.emissiveIntensity = 1.3 + 0.6 * Math.sin(t * 4);
    for (const g of this.gates) if (g.st === 'next') g.ring.rotation.z = Math.sin(t * 1.5) * 0.15;
    if (this.fountainJet) { const k = 1 + 0.12 * Math.sin(t * 7); this.fountainJet.scale.set(k, 1 + 0.2 * Math.sin(t * 5), k); }
    if (this.flash > 0 && this.w.lhBeam) {
      this.flash -= dt;
      this.w.lhBeam.material.opacity = this.flash > 0 ? 0.25 + 0.45 * Math.min(1, this.flash) : this.lhBase;
    }
  }
}
