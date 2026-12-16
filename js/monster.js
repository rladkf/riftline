// 거대 바다도마뱀 '두둥' — 절차적 메시 + 행동 스케줄 + 표면 질의
import * as THREE from 'three';
import { MONSTER_KEYS, MONSTER_TAIL_KEY } from './course.js?v=12';

const N = 72;          // 척추 샘플 수
const M = 18;          // 단면 분할 수
const DIVE_DEPTH = 19;
const SWING_MAX = 0.62; // 꼬리 휘두르기 최대 각 (rad)

// 다이브 시퀀스 단계 길이(초)
const DIVE_PHASES = [
  ['inhale', 3.6], ['sink', 1.7], ['under', 4.0], ['rise', 1.9], ['tremble', 2.4], ['shake', 1.5],
];
const DIVE_TOTAL = DIVE_PHASES.reduce((a, p) => a + p[1], 0);
const TAIL_WARN = 2.5, TAIL_SWING = 1.9;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export class Monster {
  constructor(scene) {
    this.scene = scene;
    this.N = N;
    this.gateS = 0.39;
    const K = MONSTER_KEYS.length;
    this.rest = [];
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * (K - 1);
      const k = Math.min(K - 2, Math.floor(u)); const t = u - k;
      const g = (j) => MONSTER_KEYS[Math.max(0, Math.min(K - 1, j))];
      const a = g(k - 1), b = g(k), c = g(k + 1), d = g(k + 2);
      this.rest.push({
        x: catmull(a.x, b.x, c.x, d.x, t), y: catmull(a.y, b.y, c.y, d.y, t), z: catmull(a.z, b.z, c.z, d.z, t),
        r: Math.max(1.2, catmull(a.r, b.r, c.r, d.r, t)), u,
      });
    }
    this.tailStart = this.rest.findIndex((p) => p.u >= MONSTER_TAIL_KEY);
    this.pivot = { x: this.rest[this.tailStart].x, z: this.rest[this.tailStart].z };

    this.P = new Float32Array(N * 3);
    this.prev = new Float32Array(N * 3);
    this.V = new Float32Array(N * 3);
    this.rw = new Float32Array(N);
    this.rh = new Float32Array(N);
    this.rb = new Float32Array(N);
    this.raise = new Float32Array(N);
    this.T = new Float32Array(N * 3);
    this.S = new Float32Array(N * 3);
    this.U = new Float32Array(N * 3);
    this.first = true;
    this.time = 0;
    this.state = { phase: 'idle', k: 0, t: 0 };
    this.events = [];
    this.legT = 0;
    this.setSchedule(0);
    this.buildMeshes();
    this.update(0, 1 / 60);
    this.update(0, 1 / 60);
  }

  // 레이스 시간에 맞춘 행동 스케줄
  // opts: { firstTail, tailEvery, firstDive, diveEvery } — 스테이지가 높을수록 더 자주
  setSchedule(opts) {
    const o = Object.assign({ firstTail: 7, tailEvery: 14.5, firstDive: 48, diveEvery: 74 }, (opts && typeof opts === 'object') ? opts : {});
    this.dives = [];
    for (let d = o.firstDive; d < 300; d += Math.max(DIVE_TOTAL + 8, o.diveEvery)) this.dives.push(d);
    this.swings = [];
    for (let t = o.firstTail; t < 300; t += Math.max(TAIL_WARN + TAIL_SWING + 2, o.tailEvery)) {
      const bad = this.dives.some((d) => t + TAIL_WARN + TAIL_SWING > d - 1.5 && t < d + DIVE_TOTAL + 1.5);
      if (!bad) this.swings.push(t);
    }
    this.lastPhase = 'idle';
  }

  phaseAt(t) {
    for (const d of this.dives) {
      if (t >= d && t < d + DIVE_TOTAL) {
        let acc = d;
        for (const [name, len] of DIVE_PHASES) {
          if (t < acc + len) return { phase: name, k: (t - acc) / len, t };
          acc += len;
        }
      }
    }
    for (const s of this.swings) {
      if (t >= s && t < s + TAIL_WARN) return { phase: 'tailWarn', k: (t - s) / TAIL_WARN, t };
      if (t >= s + TAIL_WARN && t < s + TAIL_WARN + TAIL_SWING) return { phase: 'tailSwing', k: (t - s - TAIL_WARN) / TAIL_SWING, t };
      if (t >= s + TAIL_WARN + TAIL_SWING && t < s + TAIL_WARN + TAIL_SWING + 1.2) return { phase: 'tailRest', k: (t - s - TAIL_WARN - TAIL_SWING) / 1.2, t };
    }
    return { phase: 'idle', k: 0, t };
  }

  // 다음 위험 이벤트까지 남은 시간(HUD용)
  nextDive(t) { for (const d of this.dives) if (d > t) return d - t; return Infinity; }

  get submerged() { const p = this.state.phase; return p === 'sink' || p === 'under' || (p === 'rise' && this.state.k < 0.7); }

  update(t, dt) {
    this.time = t;
    const st = this.phaseAt(t);
    if (st.phase !== this.lastPhase) { this.events.push({ type: 'phase', phase: st.phase, prevPhase: this.lastPhase }); this.lastPhase = st.phase; }
    this.state = st;
    const { phase, k } = st;
    this.prev.set(this.P);

    // 전역 파라미터
    let dive = 0, inflate = 0, shakeA = 0, headLift = 0, theta = 0, raiseG = 0;
    if (phase === 'inhale') { inflate = smooth(k); headLift = 2.2 * smooth(k); }
    else if (phase === 'sink') { dive = k; inflate = 1 - k; headLift = 2.2 * (1 - k); }
    else if (phase === 'under') { dive = 1; }
    else if (phase === 'rise') { dive = 1 - k; }
    else if (phase === 'tremble') { headLift = 0.6 * Math.sin(k * Math.PI); }
    else if (phase === 'shake') { shakeA = Math.sin(k * Math.PI); }
    if (phase === 'tailWarn') raiseG = k;
    else if (phase === 'tailSwing') raiseG = 1;
    else if (phase === 'tailRest') raiseG = 1 - k;

    const N1 = N - 1; const ts = this.tailStart; const tl = N1 - ts;
    for (let i = 0; i < N; i++) {
      const r = this.rest[i];
      const f = i / N1;
      let x = r.x, y = r.y, z = r.z;
      // 꼬리 휘두르기
      if (i > ts && phase === 'tailSwing') {
        const ft = (i - ts) / tl;
        const kk = clamp01(k - 0.1 * ft);
        const th = kk < 0.42 ? easeOut(kk / 0.42) : 1 - smooth((kk - 0.42) / 0.58);
        const phi = -SWING_MAX * th * (0.55 + 0.45 * ft);
        const dx = x - this.pivot.x, dz = z - this.pivot.z;
        const c = Math.cos(phi), s = Math.sin(phi);
        x = this.pivot.x + dx * c + dz * s; z = this.pivot.z - dx * s + dz * c;
      }
      // 평상시 흔들림 + 호흡
      const swayW = 0.25 + f * 1.1;
      x += Math.sin(t * 0.7 - i * 0.13) * 0.55 * swayW;
      y += Math.sin(t * 1.15 + i * 0.04) * 0.22;
      // 숨 들이쉬기: 머리 들기
      if (r.u < 3.5) y += headLift * (1 - r.u / 3.5);
      // 다이브 (머리부터)
      if (dive > 0) {
        const dd = phase === 'sink' ? smooth(dive * 1.35 - f * 0.35) : (phase === 'rise' ? smooth(dive * 1.35 - (1 - f) * 0.35) : dive);
        y -= DIVE_DEPTH * dd;
      }
      // 몸 털기
      if (shakeA > 0) { x += Math.sin(t * 24 + i * 0.09) * 1.5 * shakeA * (0.5 + f); y += Math.abs(Math.sin(t * 12)) * 0.5 * shakeA; }
      this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z;
      const chest = (r.u > 2.6 && r.u < 7.5) ? Math.sin(((r.u - 2.6) / 4.9) * Math.PI) : 0;
      const inf = 1 + 0.14 * inflate * chest;
      this.rw[i] = r.r * 1.15 * inf;
      this.rh[i] = r.r * 0.75 * inf;
      this.rb[i] = r.r * 0.95 * inf;
      // 꼬리 비늘 일어서기 (차례로)
      if (i >= ts) {
        const ft = (i - ts) / tl;
        this.raise[i] = phase === 'tailRest' ? clamp01(raiseG) : clamp01(raiseG * 1.7 - ft * 0.7);
      } else this.raise[i] = 0;
    }
    if (this.first) { this.prev.set(this.P); this.first = false; }
    const idt = dt > 0 ? 1 / dt : 0;
    for (let j = 0; j < N * 3; j++) this.V[j] = (this.P[j] - this.prev[j]) * idt;
    this.computeFrames();
  }

  computeFrames() {
    const P = this.P;
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
      let tx = P[b * 3] - P[a * 3], ty = P[b * 3 + 1] - P[a * 3 + 1], tz = P[b * 3 + 2] - P[a * 3 + 2];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let sx = -tz, sz = tx; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
      // U = S x T
      const ux = 0 * tz - sz * ty, uy = sz * tx - sx * tz, uz = sx * ty - 0 * tx;
      this.T[i * 3] = tx; this.T[i * 3 + 1] = ty; this.T[i * 3 + 2] = tz;
      this.S[i * 3] = sx; this.S[i * 3 + 1] = 0; this.S[i * 3 + 2] = sz;
      this.U[i * 3] = ux; this.U[i * 3 + 1] = uy; this.U[i * 3 + 2] = uz;
    }
  }

  // 표면 질의: (x,z) 위 등 높이. yMax 이하만.
  topAt(x, z, yMax = Infinity) {
    const P = this.P; let best = null;
    for (let j = 0; j < N - 1; j++) {
      const ax = P[j * 3], az = P[j * 3 + 2], bx = P[j * 3 + 3], bz = P[j * 3 + 5];
      const rwMax = Math.max(this.rw[j], this.rw[j + 1]);
      // 빠른 배제
      if (x < Math.min(ax, bx) - rwMax || x > Math.max(ax, bx) + rwMax || z < Math.min(az, bz) - rwMax || z > Math.max(az, bz) + rwMax) continue;
      const abx = bx - ax, abz = bz - az; const L2 = abx * abx + abz * abz || 1e-6;
      let t = ((x - ax) * abx + (z - az) * abz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + abx * t, pz = az + abz * t;
      const d = Math.hypot(x - px, z - pz);
      const rw = this.rw[j] + (this.rw[j + 1] - this.rw[j]) * t;
      if (d >= rw) continue;
      const q = d / rw;
      const cy = P[j * 3 + 1] + (P[j * 3 + 4] - P[j * 3 + 1]) * t;
      const rh = this.rh[j] + (this.rh[j + 1] - this.rh[j]) * t;
      const y = cy + rh * Math.sqrt(1 - q * q);
      if (y > yMax) continue;
      if (!best || y > best.y) {
        const V = this.V;
        best = {
          y, q, s: (j + t) / (N - 1), seg: j,
          vx: V[j * 3] + (V[j * 3 + 3] - V[j * 3]) * t,
          vy: V[j * 3 + 1] + (V[j * 3 + 4] - V[j * 3 + 1]) * t,
          vz: V[j * 3 + 2] + (V[j * 3 + 5] - V[j * 3 + 2]) * t,
          onTail: j >= this.tailStart, tailF: Math.max(0, (j + t - this.tailStart) / (N - 1 - this.tailStart)),
        };
      }
    }
    return best;
  }

  // 등 위의 점 (s: 0~1, q: -1~1 가로 위치)
  surfacePoint(s, q, out) {
    const f = s * (N - 1); const j = Math.min(N - 2, Math.floor(f)); const t = f - j;
    const L = (arr, o) => arr[j * 3 + o] + (arr[j * 3 + 3 + o] - arr[j * 3 + o]) * t;
    const rw = this.rw[j] + (this.rw[j + 1] - this.rw[j]) * t;
    const rh = this.rh[j] + (this.rh[j + 1] - this.rh[j]) * t;
    const h = rh * Math.sqrt(Math.max(0, 1 - q * q));
    out = out || new THREE.Vector3();
    out.set(L(this.P, 0) + L(this.S, 0) * q * rw, L(this.P, 1) + h, L(this.P, 2) + L(this.S, 2) * q * rw);
    return out;
  }
  tangentAt(s, out) {
    const j = Math.min(N - 1, Math.round(s * (N - 1)));
    out = out || new THREE.Vector3();
    return out.set(this.T[j * 3], this.T[j * 3 + 1], this.T[j * 3 + 2]);
  }

  // ---------- 메시 ----------
  buildMeshes() {
    const group = new THREE.Group(); this.group = group;
    this.scene.add(group);
    // 몸통 튜브
    const vcount = N * M + 2;
    const pos = new Float32Array(vcount * 3);
    const col = new Float32Array(vcount * 3);
    const idx = [];
    for (let i = 0; i < N - 1; i++) {
      for (let k = 0; k < M; k++) {
        const a = i * M + k, b = i * M + (k + 1) % M, c = (i + 1) * M + k, d = (i + 1) * M + (k + 1) % M;
        idx.push(a, c, b, b, c, d);
      }
    }
    const capA = N * M, capB = N * M + 1;
    for (let k = 0; k < M; k++) {
      idx.push(capA, k, (k + 1) % M);
      idx.push(capB, (N - 1) * M + (k + 1) % M, (N - 1) * M + k);
    }
    // 색: 위쪽 청록(달릴 수 있는 등비늘), 옆면 짙은 녹청, 배 모래빛
    const top = new THREE.Color(0x27d3c3), side = new THREE.Color(0x2b4a4c), side2 = new THREE.Color(0x3b5e55), belly = new THREE.Color(0xcab88a);
    const tmp = new THREE.Color();
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < M; k++) {
        const phi = (k / M) * Math.PI * 2; const s = Math.sin(phi);
        if (s > 0.62) tmp.copy(top).lerp(side2, (1 - s) * 0.6 + ((i * 7 + k * 3) % 5) * 0.02);
        else if (s > -0.2) tmp.copy(side).lerp(side2, ((i + k) % 3) * 0.25);
        else tmp.copy(belly).lerp(side, 0.2 + ((i + k) % 2) * 0.1);
        col.set([tmp.r, tmp.g, tmp.b], (i * M + k) * 3);
      }
    }
    col.set([belly.r, belly.g, belly.b], capA * 3); col.set([top.r, top.g, top.b], capB * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.62, metalness: 0.05 });
    this.body = new THREE.Mesh(geo, mat);
    this.body.castShadow = true; this.body.receiveShadow = true; this.body.frustumCulled = false;
    group.add(this.body);

    // 등비늘 판 (청록, 살짝 발광)
    const plateGeo = new THREE.CylinderGeometry(1, 1, 0.35, 6);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x3ff0dc, emissive: 0x0b8f86, emissiveIntensity: 0.55, roughness: 0.35, flatShading: true });
    this.plates = [];
    for (let i = 2; i < N - 2; i += 2) for (const q of [-0.5, 0, 0.5]) { if (q === 0 && i % 4 !== 0) continue; this.plates.push({ i, q }); }
    this.plateMesh = new THREE.InstancedMesh(plateGeo, plateMat, this.plates.length);
    this.plateMesh.castShadow = true; this.plateMesh.receiveShadow = true; this.plateMesh.frustumCulled = false;
    group.add(this.plateMesh);

    // 꼬리 경고 비늘 (지느러미)
    const finGeo = new THREE.ConeGeometry(0.55, 1, 4); finGeo.translate(0, 0.5, 0);
    this.finMat = new THREE.MeshStandardMaterial({ color: 0xffa13a, emissive: 0xff4a1a, emissiveIntensity: 0.0, roughness: 0.4, flatShading: true });
    this.fins = [];
    for (let i = this.tailStart - 6; i < N - 1; i += 2) for (const q of [-0.78, 0.78]) this.fins.push({ i, q });
    this.finMesh = new THREE.InstancedMesh(finGeo, this.finMat, this.fins.length);
    this.finMesh.castShadow = true; this.finMesh.frustumCulled = false;
    group.add(this.finMesh);

    // 머리 장식: 눈, 뿔, 콧구멍, 턱
    this.head = new THREE.Group(); group.add(this.head);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb000, emissiveIntensity: 1.4, roughness: 0.2 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x101010 });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), eyeMat);
      eye.position.set(s * 3.0, 2.6, 0.5); this.head.add(eye);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.4, 0.4), pupilMat);
      pupil.position.set(s * 3.95, 2.7, 0.5); pupil.rotation.z = s * 0.4; this.head.add(pupil);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 2.4), new THREE.MeshStandardMaterial({ color: 0x24403f, flatShading: true }));
      brow.position.set(s * 2.9, 3.5, 0.6); brow.rotation.z = -s * 0.35; this.head.add(brow);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4.5, 5), new THREE.MeshStandardMaterial({ color: 0xe9dcc0, flatShading: true, roughness: 0.6 }));
      horn.position.set(s * 2.4, 4.2, -4.0); horn.rotation.set(-1.0, 0, -s * 0.35); this.head.add(horn);
      const nos = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 5), pupilMat);
      nos.position.set(s * 1.1, 1.6, 9.2); this.head.add(nos);
    }
    const jawMat = new THREE.MeshStandardMaterial({ color: 0x36574f, flatShading: true, roughness: 0.7 });
    this.jaw = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 11), jawMat);
    this.jaw.geometry.translate(0, 0, 4.5);
    this.jaw.position.set(0, -1.6, -1); this.head.add(this.jaw);
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xf4f1e6, flatShading: true });
    for (let t = 0; t < 6; t++) for (const s of [-1, 1]) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 4), toothMat);
      tooth.position.set(s * 2.2, -0.75, 1 + t * 1.5); tooth.rotation.x = Math.PI; this.head.add(tooth);
    }

    // 다리 4개
    const legMat = new THREE.MeshStandardMaterial({ color: 0x2f4f4b, flatShading: true, roughness: 0.7 });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xeee3c8, flatShading: true });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
    this.legs = [];
    const legDefs = [{ u: 4.15, side: -1, front: true }, { u: 4.15, side: 1, front: true }, { u: 7.05, side: -1, front: false }, { u: 7.05, side: 1, front: false }];
    for (const d of legDefs) {
      const i = this.rest.findIndex((p) => p.u >= d.u);
      const upper = new THREE.Mesh(cyl, legMat), lower = new THREE.Mesh(cyl, legMat);
      const foot = new THREE.Group();
      const pad = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), legMat); pad.scale.set(2.6, 1.1, 3.2); foot.add(pad);
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.0, 4), clawMat);
        claw.position.set(c * 1.3, -0.2, -3.2); claw.rotation.x = -Math.PI / 2; foot.add(claw);
      }
      for (const m of [upper, lower, pad]) { m.castShadow = true; }
      group.add(upper, lower, foot);
      this.legs.push({ ...d, i, upper, lower, foot, phase: d.front ? (d.side > 0 ? 0 : Math.PI) : (d.side > 0 ? Math.PI : 0) });
    }

    // 등비늘 관문 (CP1) — 괴수 등에 붙은 거대한 청록 비늘 두 개 + 깃발 줄
    this.gate = new THREE.Group(); group.add(this.gate);
    const crystal = new THREE.MeshStandardMaterial({ color: 0x5ffff0, emissive: 0x19c7b8, emissiveIntensity: 0.9, roughness: 0.2, flatShading: true, transparent: true, opacity: 0.92 });
    for (const s of [-1, 1]) {
      const sc = new THREE.Mesh(new THREE.ConeGeometry(2.4, 15, 5), crystal);
      sc.position.set(s * 12, 7, 0); sc.rotation.z = -s * 0.12; sc.castShadow = true; this.gate.add(sc);
    }
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x8a6a45 });
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 24, 5), ropeMat); rope.rotation.z = Math.PI / 2; rope.position.y = 12.5; this.gate.add(rope);
    const flagCols = [0xff5a5a, 0xffd34d, 0x4dd0ff, 0x7dff8a, 0xff8ad8];
    for (let f = 0; f < 11; f++) {
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 3), new THREE.MeshStandardMaterial({ color: flagCols[f % 5], side: THREE.DoubleSide }));
      flag.position.set(-10 + f * 2, 11.6, 0); flag.rotation.x = Math.PI; this.gate.add(flag);
    }
    this.gateBanner = null;

    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
    this._x = new THREE.Vector3(); this._y = new THREE.Vector3(); this._z = new THREE.Vector3();
  }

  setGateLabel(sprite) { this.gateBanner = sprite; sprite.position.set(0, 15.5, 0); this.gate.add(sprite); }

  orientCyl(mesh, a, b, r) {
    const d = this._v.subVectors(b, a); const len = d.length();
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.scale.set(r, len, r);
    mesh.quaternion.setFromUnitVectors(this._s.set(0, 1, 0), d.divideScalar(len || 1));
  }

  updateMesh(dt) {
    const P = this.P, S = this.S, U = this.U, T = this.T;
    const pos = this.body.geometry.attributes.position.array;
    for (let i = 0; i < N; i++) {
      const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
      const tipTaper = i === 0 ? 0.55 : i === N - 1 ? 0.6 : 1;
      for (let k = 0; k < M; k++) {
        const phi = (k / M) * Math.PI * 2; const c = Math.cos(phi), s = Math.sin(phi);
        const a = c * this.rw[i] * tipTaper; const b = s * (s > 0 ? this.rh[i] : this.rb[i]) * tipTaper;
        const o = (i * M + k) * 3;
        pos[o] = px + S[i * 3] * a + U[i * 3] * b;
        pos[o + 1] = py + S[i * 3 + 1] * a + U[i * 3 + 1] * b;
        pos[o + 2] = pz + S[i * 3 + 2] * a + U[i * 3 + 2] * b;
      }
    }
    const cA = N * M * 3, cB = (N * M + 1) * 3;
    pos[cA] = P[0] - T[0] * 2.2; pos[cA + 1] = P[1] + 0.3; pos[cA + 2] = P[2] - T[2] * 2.2;
    const l = (N - 1) * 3; pos[cB] = P[l] + T[l] * 1.5; pos[cB + 1] = P[l + 1]; pos[cB + 2] = P[l + 2] + T[l + 2] * 1.5;
    this.body.geometry.attributes.position.needsUpdate = true;
    this.body.geometry.computeBoundingSphere();

    // 비늘판
    const m4 = this._m4, X = this._x, Y = this._y, Z = this._z;
    this.plates.forEach((pl, n) => {
      const i = pl.i, q = pl.q;
      const rw = this.rw[i], rh = this.rh[i];
      const h = rh * Math.sqrt(1 - q * q);
      const slope = rh * q / (rw * Math.sqrt(1 - q * q));
      Y.set(U[i * 3] + S[i * 3] * slope, U[i * 3 + 1] + S[i * 3 + 1] * slope, U[i * 3 + 2] + S[i * 3 + 2] * slope).normalize();
      Z.set(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]);
      X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y);
      m4.makeBasis(X, Y, Z);
      const sc = Math.max(0.6, rw * 0.22) * (q === 0 ? 1.15 : 1);
      m4.scale(this._s.set(sc, 1, sc * 1.25));
      m4.setPosition(P[i * 3] + S[i * 3] * q * rw + Y.x * 0.05, P[i * 3 + 1] + h + 0.08, P[i * 3 + 2] + S[i * 3 + 2] * q * rw);
      this.plateMesh.setMatrixAt(n, m4);
    });
    this.plateMesh.instanceMatrix.needsUpdate = true;

    // 꼬리 지느러미 비늘
    let maxRaise = 0;
    this.fins.forEach((fn, n) => {
      const i = fn.i, q = fn.q; const r = this.raise[i]; maxRaise = Math.max(maxRaise, r);
      const rw = this.rw[i], rh = this.rh[i];
      const h = rh * Math.sqrt(1 - q * q);
      const side = Math.sign(q);
      // 누워 있을 때: 뒤쪽(-T), 섰을 때: 바깥 위
      const tx = T[i * 3], ty = T[i * 3 + 1], tz = T[i * 3 + 2];
      Y.set(-tx * (1 - r) + (S[i * 3] * side * 0.45 + U[i * 3]) * r, -ty * (1 - r) + (U[i * 3 + 1]) * r + 0.12, -tz * (1 - r) + (S[i * 3 + 2] * side * 0.45 + U[i * 3 + 2]) * r).normalize();
      Z.set(S[i * 3], 0, S[i * 3 + 2]); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y);
      m4.makeBasis(X, Y, Z);
      const sc = Math.max(1.4, rw * 0.9);
      m4.scale(this._s.set(sc * 0.8, sc * (0.6 + r * 0.9), sc * 0.35));
      m4.setPosition(P[i * 3] + S[i * 3] * q * rw, P[i * 3 + 1] + h - 0.1, P[i * 3 + 2] + S[i * 3 + 2] * q * rw);
      this.finMesh.setMatrixAt(n, m4);
    });
    this.finMesh.instanceMatrix.needsUpdate = true;
    this.finMat.emissiveIntensity = maxRaise * (0.9 + 0.6 * Math.sin(this.time * 18));

    // 머리
    const hi = Math.round(N * 0.06);
    Z.set(-T[hi * 3], -T[hi * 3 + 1], -T[hi * 3 + 2]); // 머리는 -T 방향(앞)을 향함
    Y.set(U[hi * 3], U[hi * 3 + 1], U[hi * 3 + 2]); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
    m4.makeBasis(X, Y, Z);
    this.head.quaternion.setFromRotationMatrix(m4);
    this.head.position.set(P[hi * 3], P[hi * 3 + 1], P[hi * 3 + 2]);
    const ph = this.state.phase;
    const jawOpen = ph === 'inhale' ? 0.35 * Math.sin(this.state.k * Math.PI) : ph === 'shake' ? 0.25 : ph === 'tailSwing' ? 0.15 : 0.03 + 0.03 * Math.sin(this.time * 0.8);
    this.jaw.rotation.x = jawOpen;

    // 다리
    this.legT += dt;
    const a = this._v.clone(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const L of this.legs) {
      const i = L.i; const sx = S[i * 3] * L.side, sz = S[i * 3 + 2] * L.side;
      const rw = this.rw[i];
      a.set(P[i * 3] + sx * rw * 0.82, P[i * 3 + 1] - 0.5, P[i * 3 + 2] + sz * rw * 0.82);
      const pad = Math.sin(this.legT * 1.3 + L.phase);
      let tremble = 0;
      if (L.front && (ph === 'tremble')) tremble = 1;
      const tx = (Math.random() - 0.5) * 0.9 * tremble, tz = (Math.random() - 0.5) * 0.9 * tremble;
      c.set(a.x + sx * 3.2 + tx, Math.min(a.y - 6, -1.2 + Math.max(0, pad) * 1.4) + tremble * 0.8, a.z - T[i * 3 + 2] * pad * 3.2 + tz);
      b.set((a.x + c.x) / 2 + sx * 3.2, (a.y + c.y) / 2 + 2.2, (a.z + c.z) / 2);
      this.orientCyl(L.upper, a, b, 2.3);
      this.orientCyl(L.lower, b, c, 1.6);
      L.foot.position.copy(c);
      L.foot.rotation.y = Math.atan2(-T[i * 3], -T[i * 3 + 2]);
      L.footY = c.y;
      if (Math.random() < dt * (tremble ? 9 : 0.6) && c.y > -2 && c.y < 2.5) this.events.push({ type: 'splash', x: c.x, z: c.z, size: tremble ? 1.4 : 0.8 });
    }

    // 관문 위치
    const gs = this.gateS; const gi = Math.round(gs * (N - 1));
    this.surfacePoint(gs, 0, this.gate.position);
    Z.set(T[gi * 3], 0, T[gi * 3 + 2]).normalize(); Y.set(0, 1, 0); X.crossVectors(Y, Z);
    m4.makeBasis(X, Y, Z); this.gate.quaternion.setFromRotationMatrix(m4);
  }
}

export { DIVE_TOTAL, TAIL_WARN, TAIL_SWING };
