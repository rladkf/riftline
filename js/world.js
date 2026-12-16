// 노을항 월드: 하늘, 바다, 부두, 크레인, 종탑, 등대, KayKit 마을, 고리, 부스터, 빛기둥
import * as THREE from 'three';
import {
  STATIC, RINGS, TENTS, TENT_TOP, BOOSTS, DECK_Y, CHECKPOINTS, LIGHTHOUSE,
} from './course.js?v=12';
import { StaticBatcher } from './assets.js?v=12';

export const SUN_DIR = new THREE.Vector3(-0.5, 0.16, -0.85).normalize();

// ---------- 유틸 ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}

export function makeTextSprite(text, opts = {}) {
  const font = opts.font || '500 64px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const pad = 24;
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  g.font = font; const w = Math.ceil(g.measureText(text).width) + pad * 2; const h = 100;
  c.width = w; c.height = h; g.font = font;
  if (opts.bg !== null) {
    g.fillStyle = opts.bg || 'rgba(20,24,48,0.72)';
    const r = 30; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
  }
  g.fillStyle = opts.color || '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (opts.stroke) { g.lineWidth = 8; g.strokeStyle = opts.stroke; g.strokeText(text, w / 2, h / 2 + 3); }
  g.fillText(text, w / 2, h / 2 + 3);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: opts.depthTest !== false, fog: false });
  const s = new THREE.Sprite(mat);
  const scale = opts.scale || 3;
  s.scale.set(scale * w / h, scale, 1);
  s.renderOrder = 10;
  return s;
}

// 박스 지오메트리에 월드 좌표 기반 UV (텍스처 반복용)
function worldUV(geo, scale = 0.25) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    if (ny > 0.5) uv.setXY(i, x * scale, z * scale);
    else if (nx > 0.5) uv.setXY(i, z * scale, y * scale);
    else uv.setXY(i, x * scale, y * scale);
  }
  uv.needsUpdate = true;
}

// 파도 높이 (셰이더와 동일). SEA.amp: 날씨별 파도 세기
export const SEA = { amp: 1 };
export function waveHeight(x, z, t) {
  return SEA.amp * (0.45 * Math.sin(0.045 * x + 0.8 * t) + 0.3 * Math.sin(0.071 * z - 1.0 * t + 0.6 * Math.sin(0.031 * x))
    + 0.16 * Math.sin(0.15 * (x + z) + 1.6 * t) + 0.08 * Math.sin(0.23 * x - 0.19 * z + 2.3 * t));
}

// 바다 셰이더 공통 (정점·조각 모두 같은 큰 파도)
const WAVE_GLSL = `
uniform float uTime; uniform float uAmp;
float bigWave(vec2 p){
  return uAmp*(0.45*sin(0.045*p.x + 0.8*uTime) + 0.3*sin(0.071*p.y - 1.0*uTime + 0.6*sin(0.031*p.x))
    + 0.16*sin(0.15*(p.x+p.y) + 1.6*uTime) + 0.08*sin(0.23*p.x - 0.19*p.y + 2.3*uTime));
}
vec2 bigWaveGrad(vec2 p){
  float a1 = 0.045*p.x + 0.8*uTime;
  float a2 = 0.071*p.y - 1.0*uTime + 0.6*sin(0.031*p.x);
  float a3 = 0.15*(p.x+p.y) + 1.6*uTime;
  float a4 = 0.23*p.x - 0.19*p.y + 2.3*uTime;
  vec2 g = vec2(0.45*0.045*cos(a1), 0.0);
  g += 0.3*cos(a2)*vec2(0.6*0.031*cos(0.031*p.x), 0.071);
  g += 0.16*cos(a3)*vec2(0.15, 0.15);
  g += 0.08*cos(a4)*vec2(0.23, -0.19);
  return g*uAmp;
}
`;

export class World {
  constructor(scene, renderer, colliders, kaykit) {
    this.scene = scene; this.renderer = renderer; this.col = colliders; this.kk = kaykit;
    this.rings = []; this.boosts = []; this.animated = []; this.gulls = []; this.boats = [];
    this.time = 0;
    this.makeMaterials();
  }

  makeMaterials() {
    const wood = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#8a6040'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const y = i * 32; const tone = 120 + ((i * 37) % 40);
        g.fillStyle = `rgb(${tone},${Math.floor(tone * 0.68)},${Math.floor(tone * 0.45)})`; g.fillRect(0, y + 2, w, 28);
        g.fillStyle = 'rgba(40,24,12,0.55)'; g.fillRect(0, y, w, 2);
        for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(60,35,20,0.18)'; g.fillRect((k * 53 + i * 31) % w, y + 6 + (k % 3) * 7, 40, 1.5); }
        g.fillStyle = 'rgba(30,20,10,0.6)'; g.fillRect(((i * 97) % w), y + 2, 2, 28);
      }
    });
    const stone = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#7d7a76'; g.fillRect(0, 0, w, h);
      const r = rng(7);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
        const off = (y % 2) * 32; const tone = 110 + Math.floor(r() * 50);
        g.fillStyle = `rgb(${tone},${tone - 4},${tone - 10})`; g.fillRect(x * 64 + off - 64 + 2, y * 32 + 2, 60, 28);
        g.fillRect(x * 64 + off + 2 + 192 - 192, y * 32 + 2, 0, 0);
      }
      for (let y = 0; y < 8; y++) { const off = (y % 2) * 32; for (let x = -1; x < 5; x++) { const tone = 105 + ((x * 13 + y * 29) % 45); g.fillStyle = `rgb(${tone},${tone - 3},${tone - 9})`; g.fillRect(x * 64 + off + 2, y * 32 + 2, 60, 28); } }
    });
    const brick = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#5b3a2e'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 16; y++) { const off = (y % 2) * 16; for (let x = -1; x < 9; x++) { const tone = 150 + ((x * 17 + y * 23) % 40); g.fillStyle = `rgb(${tone},${Math.floor(tone * 0.55)},${Math.floor(tone * 0.42)})`; g.fillRect(x * 32 + off + 1, y * 16 + 1, 30, 14); } }
    });
    const chevron = canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
      g.strokeStyle = '#fff'; g.lineWidth = 18; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 0; i < 2; i++) { const y = 40 + i * 128; g.beginPath(); g.moveTo(16, y + 60); g.lineTo(64, y); g.lineTo(112, y + 60); g.stroke(); }
    });
    chevron.wrapS = chevron.wrapT = THREE.RepeatWrapping;
    this.tex = { wood, stone, brick, chevron };
    this.mats = {
      wood: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.85 }),
      stone: new THREE.MeshStandardMaterial({ map: stone, roughness: 0.9 }),
      brick: new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 }),
      rock: new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 1, flatShading: true }),
      steel: new THREE.MeshStandardMaterial({ color: 0xf0a62a, roughness: 0.5, metalness: 0.3, flatShading: true }),
      darkSteel: new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.6, metalness: 0.4 }),
      post: new THREE.MeshStandardMaterial({ color: 0x4d3424, roughness: 0.9 }),
      rope: new THREE.MeshStandardMaterial({ color: 0x2b2520, roughness: 1 }),
      white: new THREE.MeshStandardMaterial({ color: 0xf3eee4, roughness: 0.7 }),
      red: new THREE.MeshStandardMaterial({ color: 0xc8372f, roughness: 0.7 }),
      roofBlue: new THREE.MeshStandardMaterial({ color: 0x2f4f7f, roughness: 0.7, flatShading: true }),
      gold: new THREE.MeshStandardMaterial({ color: 0xd9a43a, roughness: 0.3, metalness: 0.8 }),
    };
  }

  build(onStep) {
    this.buildSky();
    this.buildLights();
    this.buildWater();
    this.buildStatics();
    this.buildTents();
    this.buildStartArea();
    this.buildCrane();
    this.buildBellTower();
    this.buildLighthouse();
    this.buildMarketSign();
    this.buildRings();
    this.buildBoosts();
    this.buildPillar();
    this.buildTown();
    this.buildDecor();
    this.buildBuoys();
    this.buildRain();
    this.bakeShore();
    onStep && onStep();
  }

  // ---------- 하늘 & 빛 ----------
  buildSky() {
    const uniforms = {
      sunDir: { value: SUN_DIR.clone() },
      top: { value: new THREE.Color(0x232a5c) }, mid: { value: new THREE.Color(0xb4577a) },
      horizon: { value: new THREE.Color(0xffa45e) }, bottom: { value: new THREE.Color(0x3c3150) },
      glow: { value: new THREE.Color(0xff8c40) }, band: { value: 0.25 }, stars: { value: 0 }, flash: { value: 0 }, uTime: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w; }`,
      fragmentShader: `uniform vec3 sunDir, top, mid, horizon, bottom, glow; uniform float band, stars, flash, uTime; varying vec3 vDir;
        float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vDir); float h = d.y;
          vec3 c = h > 0.0 ? mix(horizon, mid, smoothstep(0.0, 0.18, h)) : mix(horizon, bottom, smoothstep(0.0, -0.12, h));
          c = mix(c, top, smoothstep(0.18, 0.75, h));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          c += glow * (pow(s, 8.0) * 0.55 + pow(s, 64.0) * 0.8);
          c += mix(glow, vec3(1.0), 0.6) * smoothstep(0.9985, 0.9993, s) * 2.0;
          // 노을 구름 띠
          float b = sin(d.x * 9.0 + d.z * 4.0) * 0.5 + 0.5;
          c = mix(c, vec3(1.0, 0.62, 0.55), smoothstep(0.05, 0.0, abs(h - 0.09 - b * 0.03)) * band);
          // 별 (밤)
          if (stars > 0.0 && h > 0.02) {
            vec3 q = floor(d * 380.0);
            float st = step(0.9968, hash3(q));
            c += vec3(0.85, 0.9, 1.0) * st * stars * smoothstep(0.02, 0.3, h) * (0.55 + 0.45 * sin(uTime * 2.5 + hash3(q + 1.0) * 30.0));
          }
          c += vec3(0.75, 0.8, 0.95) * flash;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.skyMat = mat;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), mat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -1;
    this.scene.add(this.sky);
    // 환경맵 (반사용) — 날씨가 바뀌면 다시 만든다
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat));
    this.makeEnv();
    this.scene.fog = new THREE.Fog(0xe4927a, 220, 1500);
    this.scene.background = new THREE.Color(0xe4927a);
  }

  makeEnv() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const old = this.scene.environment;
    this.scene.environment = pmrem.fromScene(this.envScene, 0.02).texture;
    if (old) old.dispose();
    pmrem.dispose();
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(0xffc7a8, 0x30406a, 0.55);
    this.scene.add(hemi); this.hemi = hemi;
    const sun = new THREE.DirectionalLight(0xffb27a, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = 70; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 600 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
    this.scene.add(sun); this.scene.add(sun.target);
    this.sun = sun;
    const fill = new THREE.DirectionalLight(0x7f8fff, 0.35); fill.position.set(200, 120, 300); this.scene.add(fill);
    this.fill = fill;
    // 밤에 플레이어 주변을 밝혀 주는 빛
    this.playerLight = new THREE.PointLight(0xcfe4ff, 0, 34, 1.6);
    this.scene.add(this.playerLight);
  }

  followShadow(p) {
    // 그림자 카메라가 플레이어를 따라감 (텍셀 단위로 스냅해서 떨림 방지)
    const snap = 1.5; const x = Math.round(p.x / snap) * snap, z = Math.round(p.z / snap) * snap;
    this.sun.target.position.set(x, p.y, z);
    this.sun.position.set(x + SUN_DIR.x * 300, p.y + SUN_DIR.y * 300 + 60, z + SUN_DIR.z * 300);
    this.playerLight.position.set(p.x, p.y + 6, p.z);
  }

  // ---------- 바다 ----------
  buildWater() {
    // 해안 거품용 지도 (bakeShore에서 채움)
    this.shoreRect = { x0: -300, z0: -800, w: 600, h: 1000 };
    this.shoreTex = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
    this.shoreTex.needsUpdate = true;
    const mon = []; for (let i = 0; i < 16; i++) mon.push(new THREE.Vector4(0, 0, 0, 0));
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uAmp: { value: 1 }, uStorm: { value: 0.15 }, uRefl: { value: 0.85 }, uFlash: { value: 0 },
      uSunDir: { value: SUN_DIR.clone() }, uSunCol: { value: new THREE.Color(0xffc890) },
      uSkyTop: { value: new THREE.Color(0x232a5c) }, uSkyMid: { value: new THREE.Color(0xb4577a) }, uSkyHor: { value: new THREE.Color(0xffa45e) },
      uDeep: { value: new THREE.Color(0x072a40) }, uShallow: { value: new THREE.Color(0x1b8a95) }, uFoam: { value: new THREE.Color(0xfff4e6) },
      uShore: { value: null }, uShoreRect: { value: new THREE.Vector4(-300, -800, 600, 1000) },
      uMon: { value: mon },
    }]);
    uniforms.uShore.value = this.shoreTex; uniforms.uMon.value = mon;
    const mat = new THREE.ShaderMaterial({
      uniforms, fog: true,
      vertexShader: WAVE_GLSL + `
        varying vec3 vWorld; varying float vH;
        #include <common>
        #include <fog_pars_vertex>
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float h = bigWave(wp.xz);
          wp.y += h; vH = h; vWorld = wp.xyz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: WAVE_GLSL + `
        uniform float uStorm, uRefl, uFlash;
        uniform vec3 uSunDir, uSunCol, uSkyTop, uSkyMid, uSkyHor, uDeep, uShallow, uFoam;
        uniform sampler2D uShore; uniform vec4 uShoreRect;
        uniform vec4 uMon[16];
        varying vec3 vWorld; varying float vH;
        #include <common>
        #include <fog_pars_fragment>
        float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p){
          vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        vec2 rip(vec2 p, vec2 d, float k, float a, float sp){ return a * k * cos(dot(d, p) * k + sp * uTime) * d; }
        vec3 skyCol(vec3 d){
          float h = max(d.y, 0.0);
          vec3 c = mix(uSkyHor, uSkyMid, smoothstep(0.0, 0.18, h));
          c = mix(c, uSkyTop, smoothstep(0.18, 0.75, h));
          float s = max(dot(d, uSunDir), 0.0);
          return c + uSunCol * (pow(s, 8.0) * 0.3 + pow(s, 64.0) * 0.5);
        }
        void main(){
          vec2 p = vWorld.xz; float t = uTime;
          float dist = length(cameraPosition - vWorld);
          float detail = clamp(1.0 - dist / 600.0, 0.15, 1.0);
          // 큰 파도 + 잔물결 법선
          vec2 g = bigWaveGrad(p);
          float rs = (0.75 + 0.9 * uStorm) * detail;
          g += rs * (rip(p, vec2(0.8, 0.6), 0.35, 0.10, 1.9) + rip(p, vec2(-0.6, 0.8), 0.52, 0.07, 2.3)
            + rip(p, vec2(0.95, -0.31), 0.81, 0.045, 2.8) + rip(p, vec2(-0.2, -0.98), 1.3, 0.028, 3.6)
            + rip(p, vec2(0.5, 0.866), 2.1, 0.017, 4.5) + rip(p, vec2(-0.894, 0.447), 3.4, 0.010, 5.8));
          vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.02;
          vec3 refl = skyCol(normalize(R));
          // 물빛: 깊은 바다 ↔ 마루의 청록빛
          float crest = clamp(vH / max(uAmp, 0.01) * 0.55 + 0.5, 0.0, 1.0);
          vec3 body = mix(uDeep, uShallow, crest * 0.5);
          float sss = pow(clamp(dot(-V, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 3.0) * smoothstep(0.45, 1.0, crest);
          body += uShallow * sss * 0.9;
          // 해안선 지도
          vec2 uv = (p - uShoreRect.xy) / uShoreRect.zw;
          float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
          float sh = texture2D(uShore, uv).r * inside;
          body = mix(body, uShallow * 1.3, smoothstep(0.01, 0.45, sh) * 0.65);
          vec3 col = mix(body, refl, fres * uRefl);
          // 햇빛(달빛) 반짝임
          vec3 H = normalize(uSunDir + V);
          float nh = max(dot(N, H), 0.0);
          col += uSunCol * (pow(nh, 700.0) * 9.0 + pow(nh, 90.0) * 0.45) * detail;
          // 거품: 해안 · 두둥 몸 · 파도 마루
          float n1 = vnoise(p * 0.45 + vec2(t * 0.3, -t * 0.2));
          float n2 = vnoise(p * 1.7 - vec2(t * 0.5, t * 0.4));
          float bands = 0.5 + 0.5 * sin(sh * 38.0 - t * 2.4 + n1 * 4.0);
          float shoreFoam = smoothstep(0.015, 0.22, sh) * (0.3 + 0.7 * bands) + smoothstep(0.32, 0.52, sh);
          shoreFoam *= smoothstep(0.2, 0.62, n2 * 0.6 + n1 * 0.4 + sh * 0.9);
          float mf = 0.0;
          for (int i = 0; i < 15; i++) {
            vec4 a = uMon[i], b = uMon[i + 1];
            if (a.z <= 0.01 && b.z <= 0.01) continue;
            vec2 ab = b.xy - a.xy;
            float tt = clamp(dot(p - a.xy, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0);
            float r = mix(a.z, b.z, tt);
            float d = length(p - a.xy - ab * tt) - r;
            mf = max(mf, smoothstep(5.0, 0.0, d) * step(0.05, r));
          }
          float monFoam = mf * (0.4 + 0.6 * smoothstep(0.25, 0.7, n2 + 0.25 * sin(t * 3.0 + p.x * 0.2)));
          float caps = smoothstep(0.66, 0.96, crest) * smoothstep(0.5, 0.85, n1 * 0.7 + n2 * 0.5) * (0.12 + 0.88 * uStorm);
          float foam = clamp(shoreFoam * 0.95 + monFoam + caps, 0.0, 1.0);
          vec3 foamLit = uFoam * (0.6 + 0.4 * max(dot(N, uSunDir), 0.0));
          col = mix(col, foamLit, foam * 0.9);
          col += vec3(0.6, 0.65, 0.8) * uFlash * 0.35;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    this.waterMat = mat;
    this.waterTime = mat.uniforms.uTime;
    const geo = new THREE.PlaneGeometry(2400, 2400, 400, 400); geo.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(geo, mat);
    this.water.position.set(0, 0, -330);
    this.water.frustumCulled = false;
    this.scene.add(this.water);
    // 먼 바다 (같은 재질, 파도 아래에 깔림)
    const far = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), mat);
    far.position.set(0, -3, -330); this.scene.add(far);
  }

  // 땅(부두·섬·방파제)이 물과 닿는 곳을 흐린 지도로 구워서 해안 거품을 그린다
  bakeShore() {
    const R = this.shoreRect; const W = 512, Hh = 854;
    const sx = W / R.w, sz = Hh / R.h;
    const c = document.createElement('canvas'); c.width = W; c.height = Hh;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#fff';
    const X = (x) => (x - R.x0) * sx, Z = (z) => (z - R.z0) * sz;
    const shoreTags = new Set(['pier', 'quay', 'plaza', 'eastpier', 'npier', 'brkpad', 'islet', 'breakwater', 'land', 'walk', 'quay2']);
    for (const col of this.col.list) {
      if (!shoreTags.has(col.tag)) continue;
      if (col.kind === 'cyl') { g.beginPath(); g.arc(X(col.cx), Z(col.cz), col.r * sx, 0, Math.PI * 2); g.fill(); continue; }
      g.save(); g.translate(X(col.cx), Z(col.cz)); g.rotate(Math.atan2(col.uz, col.ux));
      g.fillRect(-col.hl * sx, -col.hw * sz, col.hl * 2 * sx, col.hw * 2 * sz); g.restore();
    }
    // 배 둘레
    for (const b of this.boats) { g.beginPath(); g.ellipse(X(b.x), Z(b.z), 2.2 * sx, 2.2 * sz, 0, 0, Math.PI * 2); g.fill(); }
    const img = g.getImageData(0, 0, W, Hh).data;
    let a = new Float32Array(W * Hh), b = new Float32Array(W * Hh);
    for (let i = 0; i < W * Hh; i++) a[i] = img[i * 4] / 255;
    // 상자 흐림 3번 (가우스 근사)
    const rad = 5;
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < Hh; y++) {
        let s = 0; const row = y * W;
        for (let x = -rad; x <= rad; x++) s += a[row + Math.min(W - 1, Math.max(0, x))];
        for (let x = 0; x < W; x++) {
          b[row + x] = s / (2 * rad + 1);
          s += a[row + Math.min(W - 1, x + rad + 1)] - a[row + Math.max(0, x - rad)];
        }
      }
      for (let x = 0; x < W; x++) {
        let s = 0;
        for (let y = -rad; y <= rad; y++) s += b[Math.min(Hh - 1, Math.max(0, y)) * W + x];
        for (let y = 0; y < Hh; y++) {
          a[y * W + x] = s / (2 * rad + 1);
          s += b[Math.min(Hh - 1, y + rad + 1) * W + x] - b[Math.max(0, y - rad) * W + x];
        }
      }
    }
    const data = new Uint8Array(W * Hh * 4);
    for (let i = 0; i < W * Hh; i++) { const v = Math.round(a[i] * 255); data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255; }
    const tex = new THREE.DataTexture(data, W, Hh, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.shoreTex.dispose(); this.shoreTex = tex;
    this.waterMat.uniforms.uShore.value = tex;
    this.waterMat.uniforms.uShoreRect.value.set(R.x0, R.z0, R.w, R.h);
  }

  // 두둥 몸이 물에 닿는 곳 (거품) — 매 프레임
  updateMonsterFoam(monster) {
    if (!monster) return;
    const arr = this.waterMat.uniforms.uMon.value; const N = monster.N;
    for (let j = 0; j < 16; j++) {
      const i = Math.round(j * (N - 1) / 15);
      const x = monster.P[i * 3], y = monster.P[i * 3 + 1], z = monster.P[i * 3 + 2];
      const rw = monster.rw[i]; const rv = y > 0 ? (monster.rb[i] || rw) : (monster.rh[i] || rw);
      const k = 1 - (y / Math.max(0.1, rv)) ** 2;
      arr[j].set(x, z, k > 0 ? rw * Math.sqrt(k) : 0, 0);
    }
  }

  // ---------- 정적 구조물 ----------
  boxMesh(x0, x1, y0, y1, z0, z1, mat, uvScale = 0.25) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    worldUV(g, uvScale);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
    this.scene.add(m); return m;
  }

  buildStatics() {
    const postGeo = new THREE.CylinderGeometry(0.35, 0.4, 8, 6);
    const posts = [];
    for (const d of STATIC) {
      if (d.t === 'rect') {
        this.col.addRect(d);
        if (['bell', 'crane', 'cranedeck'].includes(d.tag)) continue; // 따로 모델링
        const mat = this.mats[d.mat] || this.mats.stone;
        if (d.mat === 'wood') {
          this.boxMesh(d.x0, d.x1, d.top - 0.6, d.top, d.z0, d.z1, mat, 0.22);
          for (let z = d.z0 + 1; z <= d.z1 - 1; z += 6) for (const x of [d.x0 + 0.6, d.x1 - 0.6]) posts.push([x, z]);
          for (let z = d.z0 + 4; z <= d.z1 - 1; z += 12) posts.push([(d.x0 + d.x1) / 2, z]);
        } else {
          this.boxMesh(d.x0, d.x1, d.bottom, d.top, d.z0, d.z1, mat, 0.2);
          // 가장자리 석재 몰딩
          this.boxMesh(d.x0 - 0.3, d.x1 + 0.3, d.top - 1.4, d.top - 0.9, d.z0 - 0.3, d.z1 + 0.3, this.mats.rock, 0.3);
        }
      } else if (d.t === 'ramp') {
        const c = this.col.addRamp(d);
        const [ax, ay, az] = d.a, [bx, by, bz] = d.b;
        const len = Math.hypot(bx - ax, by - ay, bz - az);
        const g = new THREE.BoxGeometry(d.w, 1.2, len);
        const m = new THREE.Mesh(g, this.mats[d.mat] || this.mats.stone);
        m.position.set((ax + bx) / 2, (ay + by) / 2 - 0.6, (az + bz) / 2);
        m.lookAt(bx, by - 0.6, bz);
        m.castShadow = m.receiveShadow = true; this.scene.add(m);
        // 받침
        const sup = Math.max(ay, by);
        if (d.tag === 'breakwater') {
          for (let k = 0; k <= 6; k++) {
            const t = k / 6; const x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t;
            const pil = new THREE.Mesh(new THREE.BoxGeometry(d.w * 0.8, y + 3, 3), this.mats.stone);
            pil.position.set(x, (y - 3) / 2 - 0.6, z); pil.lookAt(bx, (y - 3) / 2 - 0.6, bz); pil.castShadow = pil.receiveShadow = true; this.scene.add(pil);
          }
        } else if (sup > 5) {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(d.w * 0.9, 3, 2), this.mats.wood);
          pil.position.set(bx - (bx - ax) * 0.05, by / 2 + 0.5, bz - (bz - az) * 0.05); this.scene.add(pil);
        }
        void c;
      } else if (d.t === 'cyl') {
        this.col.addCyl(d);
        if (d.tag === 'islet') {
          const g = new THREE.CylinderGeometry(d.r, d.r + 5, d.top - d.bottom + 2, 14, 2);
          const r = rng(11); const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) { if (p.getY(i) < 0) { p.setX(i, p.getX(i) * (0.9 + r() * 0.25)); p.setZ(i, p.getZ(i) * (0.9 + r() * 0.25)); } }
          g.computeVertexNormals();
          const m = new THREE.Mesh(g, this.mats.rock); m.position.set(d.x, (d.top + d.bottom) / 2 - 1, d.z);
          m.castShadow = m.receiveShadow = true; this.scene.add(m);
          const grass = new THREE.Mesh(new THREE.CylinderGeometry(d.r - 0.5, d.r, 0.4, 14), new THREE.MeshStandardMaterial({ color: 0x7f9a4a, roughness: 1, flatShading: true }));
          grass.position.set(d.x, d.top - 0.15, d.z); grass.receiveShadow = true; this.scene.add(grass);
        }
      }
    }
    // 부두 기둥 (인스턴싱)
    const inst = new THREE.InstancedMesh(postGeo, this.mats.post, posts.length);
    const m4 = new THREE.Matrix4();
    posts.forEach(([x, z], i) => { m4.makeTranslation(x, -0.5, z); inst.setMatrixAt(i, m4); });
    inst.castShadow = true; this.scene.add(inst);
  }

  buildTents() {
    this.tentList = [];
    for (const t of TENTS) {
      const c = this.col.addRect({ x0: t.x - t.w / 2, x1: t.x + t.w / 2, z0: t.z - t.l / 2, z1: t.z + t.l / 2, top: TENT_TOP, bottom: TENT_TOP - 1.2, tag: 'tent', bouncy: 19 });
      const g = new THREE.Group(); g.position.set(t.x, 0, t.z);
      const stripe = canvasTex(128, 32, (gg, w, h) => { for (let i = 0; i < 8; i++) { gg.fillStyle = i % 2 ? '#' + t.color.toString(16).padStart(6, '0') : '#f6efe2'; gg.fillRect(i * 16, 0, 16, h); } });
      const roofMat = new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.85, side: THREE.DoubleSide });
      // 박공 지붕 (두 장)
      for (const s of [-1, 1]) {
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(t.w / 2 + 0.6, t.l + 0.8), roofMat);
        pl.rotation.order = 'ZXY'; pl.rotation.x = -Math.PI / 2; pl.rotation.y = s * 0.32;
        pl.position.set(s * (t.w / 4), TENT_TOP + 0.55, 0); pl.castShadow = true; pl.receiveShadow = true; g.add(pl);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, TENT_TOP - DECK_Y, 6), this.mats.post);
        p.position.set(sx * (t.w / 2 - 0.4), (TENT_TOP + DECK_Y) / 2, sz * (t.l / 2 - 0.4)); p.castShadow = true; g.add(p);
      }
      // 생선 좌판
      const table = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.6, 1, 3), this.mats.wood); table.position.set(0, DECK_Y + 0.5, -t.l / 2 + 2); g.add(table);
      this.col.addRect({ x0: t.x - t.w * 0.3, x1: t.x + t.w * 0.3, z0: t.z - t.l / 2 + 0.5, z1: t.z - t.l / 2 + 3.5, top: DECK_Y + 1, bottom: DECK_Y, tag: 'table' });
      for (let f = 0; f < 6; f++) {
        const fish = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 5), new THREE.MeshStandardMaterial({ color: [0x9fc3d8, 0xe88a6e, 0xc9d2d8][f % 3], roughness: 0.3, metalness: 0.4 }));
        fish.rotation.z = Math.PI / 2; fish.position.set(-t.w * 0.25 + f * t.w * 0.1, DECK_Y + 1.15, -t.l / 2 + 2 + (f % 2) * 0.6); g.add(fish);
      }
      this.scene.add(g);
      this.tentList.push({ ...t, group: g, collider: c, squash: 0 });
    }
  }

  bounceTent(col) {
    const t = this.tentList.find((x) => x.collider === col); if (t) t.squash = 1;
  }

  buildStartArea() {
    // 출발대 발판
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0x23304d, roughness: 0.4, metalness: 0.4 }));
    pad.position.set(0, DECK_Y + 0.25, 22); pad.receiveShadow = true; this.scene.add(pad);
    this.col.addCyl({ x: 0, z: 22, r: 5.5, top: DECK_Y + 0.5, bottom: DECK_Y, tag: 'startpad' });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.18, 8, 48), new THREE.MeshBasicMaterial({ color: 0x40f0ff }));
    ring.rotation.x = Math.PI / 2; ring.position.set(0, DECK_Y + 0.55, 22); this.scene.add(ring);
    this.animated.push((t) => { ring.material.color.setHSL(0.5 + 0.03 * Math.sin(t * 3), 1, 0.6); });
    // 출발 아치
    for (const s of [-1, 1]) this.boxMesh(s * 7 - 0.6, s * 7 + 0.6, DECK_Y, DECK_Y + 11, 13, 14.2, this.mats.darkSteel);
    this.boxMesh(-7.6, 7.6, DECK_Y + 10, DECK_Y + 12.4, 13, 14.2, this.mats.darkSteel);
    const banner = makeTextSprite('RIFTLINE · 노을항', { scale: 2.2, bg: 'rgba(255,120,60,0.9)' });
    banner.position.set(0, DECK_Y + 11.2, 14.9); this.scene.add(banner);
    // 체커 라인
    const chk = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 16, j * 16, 16, 16); } }, false);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.6), new THREE.MeshStandardMaterial({ map: chk }));
    line.rotation.x = -Math.PI / 2; line.position.set(0, DECK_Y + 0.02, 13.6); this.scene.add(line);
    // 펜스(출발 부두)
    for (const s of [-1, 1]) {
      for (let z = 40; z > -48; z -= 8) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 5), this.mats.post); p.position.set(s * 6.7, DECK_Y + 0.65, z); this.scene.add(p);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 88), this.mats.rope); rail.position.set(s * 6.7, DECK_Y + 1.2, -4); this.scene.add(rail);
    }
    // 도약대 화살표
    const arrow = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: this.tex.chevron, transparent: true, color: 0xffd24a, depthWrite: false }));
    arrow.rotation.x = -Math.PI / 2; arrow.position.set(0, DECK_Y + 0.05, -44); this.scene.add(arrow);
  }

  // ---------- 크레인 ----------
  buildCrane() {
    const g = new THREE.Group(); this.scene.add(g);
    const st = this.mats.steel;
    // 격자 타워
    const leg = new THREE.BoxGeometry(0.6, 30, 0.6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const m = new THREE.Mesh(leg, st); m.position.set(50 + sx * 1.8, DECK_Y + 15, -350 + sz * 1.8); m.castShadow = true; g.add(m); }
    for (let y = DECK_Y + 2; y < 34; y += 3) {
      for (const [w, d, x, z] of [[4.2, 0.3, 50, -348.2], [4.2, 0.3, 50, -351.8], [0.3, 4.2, 48.2, -350], [0.3, 4.2, 51.8, -350]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d), st); b.position.set(x, y, z); b.rotation.z = (y % 2 ? 0.25 : -0.25) * (w > 1 ? 1 : 0); g.add(b);
      }
    }
    // 상판 + 조종실
    const deck = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 14), this.mats.darkSteel); deck.position.set(50, 23.5, -349); deck.castShadow = deck.receiveShadow = true; g.add(deck);
    const stripes = canvasTex(64, 64, (gg) => { for (let i = -4; i < 8; i++) { gg.fillStyle = i % 2 ? '#111' : '#ffc400'; gg.beginPath(); gg.moveTo(i * 16, 0); gg.lineTo(i * 16 + 16, 0); gg.lineTo(i * 16 - 48, 64); gg.lineTo(i * 16 - 64, 64); gg.fill(); } });
    stripes.repeat.set(6, 1);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.4, 14.2), new THREE.MeshStandardMaterial({ map: stripes })); edge.position.set(50, 23.2, -349); g.add(edge);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3, 3.4), st); cab.position.set(50, 30.5, -350); g.add(cab);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.3, 2), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x335577, roughness: 0.1 })); glass.position.set(50, 31, -351); g.add(glass);
    // 지브 (남서→북서로 이어지는 긴 팔)
    const jibA = new THREE.Vector3(42, 34, -318), jibB = new THREE.Vector3(26, 34, -390), top = new THREE.Vector3(50, 34, -350);
    for (const [a, b] of [[top, jibA], [top, jibB]]) {
      const len = a.distanceTo(b);
      const jib = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, len), st);
      jib.position.copy(a).add(b).multiplyScalar(0.5); jib.lookAt(b); jib.castShadow = true; g.add(jib);
    }
    const mast = new THREE.Mesh(new THREE.BoxGeometry(1, 8, 1), st); mast.position.set(50, 38, -350); g.add(mast);
    for (const b of [jibA, jibB]) {
      const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 4), this.mats.rope);
      const a = new THREE.Vector3(50, 42, -350); const d = b.clone().sub(a);
      tie.position.copy(a).addScaledVector(d, 0.5); tie.scale.y = d.length(); tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(tie);
    }
    const cw = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), this.mats.darkSteel); cw.position.set(54, 33, -362); g.add(cw);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); lamp.position.set(50, 42.3, -350); g.add(lamp);
    this.animated.push((t) => { lamp.visible = Math.sin(t * 4) > 0; });
  }

  // ---------- 종탑 ----------
  buildBellTower() {
    const z0 = -568, z1 = -556;
    this.boxMesh(18, 24, DECK_Y, 31, z0, z1, this.mats.brick, 0.25);
    this.boxMesh(36, 42, DECK_Y, 31, z0, z1, this.mats.brick, 0.25);
    this.boxMesh(18, 42, 13, 31, z0, z1, this.mats.brick, 0.25);
    // 아치 장식
    const arch = new THREE.Mesh(new THREE.TorusGeometry(6, 0.7, 6, 16, Math.PI), this.mats.stone);
    arch.position.set(30, 12.4, z1 + 0.4); arch.scale.y = 0.2; this.scene.add(arch);
    // 종루 (기둥 4 + 지붕)
    for (const sx of [19, 41]) for (const sz of [z0 + 1, z1 - 1]) this.boxMesh(sx - 1, sx + 1, 31, 39, sz - 1, sz + 1, this.mats.brick);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(18, 9, 4), this.mats.roofBlue);
    roof.position.set(30, 43.5, (z0 + z1) / 2); roof.rotation.y = Math.PI / 4; roof.castShadow = true; this.scene.add(roof);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(24, 0.8, 12), this.mats.stone); floor.position.set(30, 31.2, (z0 + z1) / 2); this.scene.add(floor);
    // 종
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(1.2 + 2.6 * Math.pow(t, 2.2), 4.5 - t * 4.5)); }
    const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), this.mats.gold);
    const pivot = new THREE.Group(); pivot.position.set(30, 38.6, (z0 + z1) / 2); pivot.add(bell); bell.position.y = -4.6;
    this.scene.add(pivot); this.bell = { pivot, swing: 0 };
    // 시계
    const clock = makeTextSprite('부두 종탑', { scale: 2.2, bg: 'rgba(40,30,20,0.85)', color: '#ffe7b0' });
    clock.position.set(30, 22, z1 + 0.6); this.scene.add(clock);
  }

  ringBell() { this.bell.swing = 1; }

  // ---------- 등대 ----------
  buildLighthouse() {
    const { x, z } = LIGHTHOUSE;
    const g = new THREE.Group(); g.position.set(x, 0, z); this.scene.add(g);
    const H = 38.6 - DECK_Y; const segs = 7;
    for (let i = 0; i < segs; i++) {
      const y0 = DECK_Y + (H / segs) * i, y1 = y0 + H / segs;
      const r0 = 6.6 - 1.4 * (i / segs), r1 = 6.6 - 1.4 * ((i + 1) / segs);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 20), i % 2 ? this.mats.red : this.mats.white);
      m.position.y = (y0 + y1) / 2; m.castShadow = m.receiveShadow = true; g.add(m);
    }
    // 창문
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.8, 0.4), new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffa040, emissiveIntensity: 1.2 }));
      const a = i * 1.7; const y = 10 + i * 7; const r = 6.4 - 1.4 * ((y - DECK_Y) / H);
      w.position.set(Math.sin(a) * r, y, Math.cos(a) * r); w.lookAt(Math.sin(a) * 20, y, Math.cos(a) * 20); g.add(w);
    }
    // 갤러리(착지대)
    const gal = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 8.6, 1.4, 24), this.mats.darkSteel); gal.position.y = 39.3; gal.castShadow = gal.receiveShadow = true; g.add(gal);
    const target = new THREE.Mesh(new THREE.RingGeometry(5, 7.5, 32), new THREE.MeshBasicMaterial({ color: 0xffa640, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    target.rotation.x = -Math.PI / 2; target.position.y = 40.03; g.add(target);
    this.animated.push((t) => { target.material.opacity = 0.55 + 0.35 * Math.sin(t * 4); });
    const rail = new THREE.Mesh(new THREE.TorusGeometry(9.3, 0.1, 4, 40), this.mats.darkSteel); rail.rotation.x = Math.PI / 2; rail.position.y = 41; g.add(rail);
    // 등롱
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 5, 12), new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffc860, emissiveIntensity: 2.2, transparent: true, opacity: 0.9 }));
    lantern.position.y = 42.6; g.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.3, 3.2, 12), this.mats.red); cap.position.y = 46.5 + 1.2; cap.castShadow = true; g.add(cap);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.5, 12), this.mats.darkSteel); capTop.position.y = 46.3; g.add(capTop);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 12, 6), this.mats.darkSteel); mast.position.y = 54; g.add(mast);
    // 회전 빛줄기
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.lhBeam = { material: beamMat };
    const beam = new THREE.Group(); beam.position.y = 42.6; g.add(beam);
    for (const s of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(14, 160, 16, 1, true), beamMat);
      cone.rotation.z = s * Math.PI / 2; cone.position.x = s * 80; beam.add(cone);
    }
    this.animated.push((t) => { beam.rotation.y = t * 0.6; });
    const light = new THREE.PointLight(0xffc070, 60, 120, 1.6); light.position.y = 42.6; g.add(light);
    // 배달지 표시
    const sign = makeTextSprite('📦 배달지: 등대 옥상', { scale: 3.2, bg: 'rgba(255,140,40,0.92)' });
    sign.position.y = 64; g.add(sign); this.finishSign = sign;
  }

  // ---------- 시장 간판 (CP2) ----------
  buildMarketSign() {
    const z = -405;
    for (const x of [-42, 42]) {
      this.boxMesh(x - 1.2, x + 1.2, DECK_Y, 30, z - 1.2, z + 1.2, this.mats.wood, 0.3);
      this.col.addRect({ x0: x - 1.2, x1: x + 1.2, z0: z - 1.2, z1: z + 1.2, top: 30, bottom: DECK_Y, tag: 'signpost' });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd38a, emissive: 0xff9a30, emissiveIntensity: 2 }));
      lamp.position.set(x, 31.3, z); this.scene.add(lamp);
    }
    this.boxMesh(-43, 43, 27, 28.4, z - 0.8, z + 0.8, this.mats.wood, 0.3);
    const board = canvasTex(1024, 256, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#3b2416'); grd.addColorStop(1, '#5e3a22');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f2c46d'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = '#ffe2a6'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 120px "Malgun Gothic", sans-serif'; g.fillText('🐟 노을 생선시장 🐟', w / 2, h * 0.43);
      g.font = 'bold 44px "Malgun Gothic", sans-serif'; g.fillStyle = '#f7b25d'; g.fillText('SUNSET FISH MARKET · 시장 간판', w / 2, h * 0.8);
    }, false);
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(36, 9, 0.8), [this.mats.wood, this.mats.wood, this.mats.wood, this.mats.wood, new THREE.MeshStandardMaterial({ map: board, emissive: 0x332010, roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: board, roughness: 0.7 })]);
    signMesh.position.set(0, 22.5, z); signMesh.rotation.y = Math.PI; signMesh.castShadow = true; this.scene.add(signMesh);
    for (const x of [-17, 17]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.5, 4), this.mats.rope); ch.position.set(x, 25.5, z); this.scene.add(ch); }
    // 전구 줄
    this.festoon([-42, 29.5, z], [42, 29.5, z], 6, 40);
  }

  festoon(a, b, sag, n) {
    const geo = new THREE.SphereGeometry(0.28, 6, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd89a });
    const inst = new THREE.InstancedMesh(geo, mat, n); const m4 = new THREE.Matrix4(); const cols = [0xffd89a, 0xff8a6a, 0x9ae8ff, 0xfff2b0];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      m4.makeTranslation(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t);
      inst.setMatrixAt(i, m4); inst.setColorAt(i, new THREE.Color(cols[i % 4]));
    }
    this.scene.add(inst);
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) + 0.25, a[2] + (b[2] - a[2]) * t)); }
    this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x222222 })));
  }

  // ---------- 고리 ----------
  buildRings() {
    const torus = new THREE.TorusGeometry(1.6, 0.3, 8, 24);
    const glowTex = canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,230,120,1)'); r.addColorStop(1, 'rgba(255,200,60,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }, false);
    for (const r of RINGS) {
      const p = new THREE.Vector3(...r.p);
      const mat = new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0xffa800, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.5 });
      const mesh = new THREE.Mesh(torus, mat); mesh.position.copy(p); mesh.castShadow = true; this.scene.add(mesh);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe070, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.set(7, 7, 1); glow.position.copy(p); this.scene.add(glow);
      // 매다는 줄
      if (r.support) {
        const s = new THREE.Vector3(...r.support);
        const top = p.clone().add(new THREE.Vector3(0, 1.6, 0));
        const hang = new THREE.Vector3(p.x, s.y, p.z);
        this.rope(top, hang, 0.07);
        if (hang.distanceTo(s) > 0.5) this.rope(hang, s, 0.12, this.mats.darkSteel);
        // 기둥이 필요한 고리
        // 새 코스 고리: 바다에서 솟은 계류 기둥에 매단다
        const NEW_POLE = { eastHop: [54, -108], outerHop: [104, -250], bridgeHop: [9, -388], nwHop: [-76, -526] };
        if (NEW_POLE[r.id]) {
          const [px, pz] = NEW_POLE[r.id];
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, s.y + 2, 8), this.mats.darkSteel);
          pole.position.set(px, s.y / 2 - 1, pz); pole.castShadow = true; this.scene.add(pole);
          this.col.addCyl({ x: px, z: pz, r: 0.55, top: s.y + 0.5, bottom: -3, tag: 'pole' });
          this.rope(new THREE.Vector3(px, s.y, pz), s, 0.18, this.mats.darkSteel);
        }
        if (['quayA', 'quayB', 'quayC', 'start', 'market1', 'market2', 'brk'].includes(r.id)) {
          const base = r.id === 'brk' ? -1 : DECK_Y;
          const poleX = r.id.startsWith('quay') ? s.x : s.x + (r.id === 'brk' ? 6 : (r.id === 'start' ? 8.5 : -10));
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, s.y - base + 1, 8), this.mats.darkSteel);
          pole.position.set(poleX, (s.y + base) / 2, s.z); pole.castShadow = true; this.scene.add(pole);
          this.col.addCyl({ x: poleX, z: s.z, r: 0.45, top: s.y + 0.5, bottom: base, tag: 'pole' });
          this.rope(new THREE.Vector3(poleX, s.y, s.z), s, 0.18, this.mats.darkSteel);
          if (r.id === 'start') { const p2 = pole.clone(); p2.position.x = s.x - 8.5; this.scene.add(p2); this.rope(new THREE.Vector3(s.x - 8.5, s.y, s.z), s, 0.18, this.mats.darkSteel); }
        }
        if (r.id === 'gap1' || r.id === 'gap2') {
          for (const x of [21.5, 38.5]) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 24, 8), this.mats.darkSteel); pole.position.set(x, 14, s.z); this.scene.add(pole);
          }
          this.rope(new THREE.Vector3(21.5, s.y, s.z), new THREE.Vector3(38.5, s.y, s.z), 0.2, this.mats.darkSteel);
        }
      }
      this.rings.push({ id: r.id, pos: p, exit: r.exit ? new THREE.Vector3(...r.exit) : null, mesh, glow, mat, highlight: 0 });
    }
    // 착지 예상 지점 표시 (고리를 조준하거나 매달렸을 때)
    const lm = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x5ff6ff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.2, 40), ringMat); disc.rotation.x = -Math.PI / 2; lm.add(disc);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), ringMat); dot.rotation.x = -Math.PI / 2; lm.add(dot);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 18, 10, 1, true).translate(0, 9, 0),
      new THREE.MeshBasicMaterial({ color: 0x5ff6ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    lm.add(beam);
    lm.visible = false; lm.renderOrder = 7; this.scene.add(lm);
    this.landMarker = lm; this.landMat = ringMat;
  }

  setLanding(pos) {
    if (!pos) { this.landMarker.visible = false; return; }
    this.landMarker.visible = true;
    this.landMarker.position.set(pos.x, pos.y + 0.12, pos.z);
    const s = 1 + 0.15 * Math.sin(this.time * 6);
    this.landMarker.scale.set(s, 1, s);
  }

  rope(a, b, r = 0.08, mat = this.mats.rope) {
    const d = b.clone().sub(a); const len = d.length(); if (len < 0.01) return null;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 5), mat);
    m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = len; m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    this.scene.add(m); return m;
  }

  setRingTarget(ring) {
    for (const r of this.rings) r.target = r === ring;
  }

  // ---------- 부스터 ----------
  buildBoosts() {
    for (const b of BOOSTS) {
      const mat = new THREE.MeshBasicMaterial({ map: this.tex.chevron.clone(), color: 0x46f7ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping; mat.map.repeat.set(1, 2); mat.map.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 9), mat);
      m.rotation.x = -Math.PI / 2; m.rotation.z = b.yaw; m.position.set(b.x, DECK_Y + 0.06, b.z); this.scene.add(m);
      const base = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 9.6), new THREE.MeshStandardMaterial({ color: 0x14202e, roughness: 0.5 }));
      base.rotation.x = -Math.PI / 2; base.position.set(b.x, DECK_Y + 0.03, b.z); this.scene.add(base);
      this.boosts.push({ ...b, mesh: m, mat });
    }
  }

  // ---------- 체크포인트 빛기둥 ----------
  buildPillar() {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xffc94a) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
        void main(){
          float fade = pow(1.0 - vUv.y, 1.6);
          float stripes = 0.65 + 0.35*sin(vUv.y*90.0 - uTime*6.0);
          float edge = 0.55 + 0.45*sin(vUv.x*6.2831*3.0 + uTime*2.0);
          gl_FragColor = vec4(uColor * (1.2*stripes) , fade * 0.55 * edge);
        }`,
    });
    const g = new THREE.CylinderGeometry(6, 6, 260, 24, 1, true); g.translate(0, 130, 0);
    this.pillar = new THREE.Mesh(g, mat); this.pillar.frustumCulled = false; this.pillar.renderOrder = 5;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 260, 12, 1, true).translate(0, 130, 0), mat);
    this.pillar.add(core);
    this.scene.add(this.pillar);
    this.pillarLabel = makeTextSprite('다음: 등비늘 관문', { scale: 4, bg: 'rgba(30,20,10,0.6)', color: '#ffe38a', depthTest: false });
    this.pillarLabel.position.y = 30; this.pillar.add(this.pillarLabel);
  }

  setPillar(pos, label, color) {
    this.pillar.position.copy(pos);
    if (color !== undefined) this.pillar.material.uniforms.uColor.value.set(color);
    if (label !== this._pillarText) {
      this._pillarText = label;
      this.pillar.remove(this.pillarLabel); this.pillarLabel.material.map.dispose();
      this.pillarLabel = makeTextSprite(label, { scale: 4, bg: 'rgba(30,20,10,0.6)', color: '#ffe38a', depthTest: false });
      this.pillarLabel.position.y = 30; this.pillar.add(this.pillarLabel);
    }
  }

  // ---------- KayKit 마을 ----------
  static modelList() {
    const cols = ['blue', 'red', 'yellow', 'green'];
    const b = ['home_A', 'home_B', 'tavern', 'market', 'church', 'windmill', 'well', 'blacksmith', 'barracks', 'tower_A', 'tower_B', 'castle', 'lumbermill', 'archeryrange', 'watermill'];
    const list = [];
    for (const c of cols) for (const n of b) list.push(`buildings/${c}/building_${n}_${c}`);
    list.push('buildings/neutral/wall_straight', 'buildings/neutral/building_scaffolding', 'buildings/neutral/building_stage_B', 'buildings/neutral/fence_wood_straight');
    for (const n of ['hex_grass', 'hex_grass_sloped_high', 'hex_grass_sloped_low']) list.push('tiles/base/' + n);
    for (const n of ['mountain_A_grass_trees', 'mountain_B_grass_trees', 'mountain_C_grass_trees', 'mountain_A', 'mountain_B', 'hills_A_trees', 'hills_B_trees', 'hills_C_trees', 'trees_A_large', 'trees_B_large', 'trees_A_medium', 'trees_B_medium', 'tree_single_A', 'tree_single_B', 'cloud_big', 'cloud_small', 'rock_single_A', 'rock_single_C', 'rock_single_E']) list.push('decoration/nature/' + n);
    for (const n of ['barrel', 'crate_A_big', 'crate_B_big', 'crate_long_A', 'crate_open', 'sack', 'pallet', 'wheelbarrow', 'bucket_water', 'flag_red', 'flag_blue', 'flag_yellow', 'tent', 'resource_lumber', 'ladder']) list.push('decoration/props/' + n);
    return list;
  }

  buildTown() {
    const B = new StaticBatcher(this.kk, 180);
    const r = rng(2024);
    const col = () => ['blue', 'red', 'yellow', 'green'][Math.floor(r() * 4)];
    const bld = (n, c = col()) => `buildings/${c}/building_${n}_${c}`;
    const solid = (box, tag = 'building') => { if (box) this.col.addAABB(box.min, box.max, tag); };

    // 땅 충돌체
    const lands = [
      { x0: -262, x1: -78, z0: -486, z1: 150 },
      { x0: 66, x1: 262, z0: -486, z1: -300 },
      { x0: -262, x1: 160, z0: 52, z1: 150 },
    ];
    for (const L of lands) {
      this.col.addRect({ ...L, top: DECK_Y, bottom: -3, tag: 'land' });
      this.boxMesh(L.x0, L.x1, -3, DECK_Y - 0.3, L.z0, L.z1, this.mats.stone, 0.1);
    }
    // 헥스 타일 지면
    const S = 12; const rowH = 1.5 * 1.1547 * S;
    const tile = (x, z) => B.add('tiles/base/hex_grass', x, DECK_Y + 0.04, z, 0, S);
    const fill = (x0, x1, z0, z1) => { let row = 0; for (let z = z0; z >= z1; z -= rowH, row++) for (let x = x0 + (row % 2) * S; x <= x1; x += 2 * S) tile(x, z); };
    fill(-252, -90, 138, -474);
    fill(78, 252, -312, -474);
    fill(-90, 150, 138, 64);

    // 서쪽 마을 (시장길 뒤)
    const westRows = [-100, -128, -160, -195, -230];
    for (const x of westRows) {
      for (let z = 120; z > -470; z -= 30 + Math.floor(r() * 12)) {
        const kind = r();
        let n = kind < 0.35 ? 'home_A' : kind < 0.6 ? 'home_B' : kind < 0.72 ? 'tavern' : kind < 0.82 ? 'market' : kind < 0.88 ? 'blacksmith' : kind < 0.94 ? 'well' : 'barracks';
        if (x === -195 && z < -300 && z > -400) continue; // 성 자리
        const sc = 9 + r() * 2;
        const box = B.add(bld(n), x + (r() - 0.5) * 6, DECK_Y, z, Math.floor(r() * 6) * Math.PI / 3, sc);
        if (x > -140) solid(box);
      }
    }
    B.add(bld('castle', 'blue'), -205, DECK_Y, -350, Math.PI / 2, 11);
    B.add(bld('church', 'red'), -110, DECK_Y, -20, Math.PI / 2, 10);
    B.add(bld('windmill', 'yellow'), -150, DECK_Y, 60, 0, 12);
    B.add(bld('windmill', 'green'), -240, DECK_Y, -120, 0.6, 12);
    B.add(bld('tower_B', 'blue'), -95, DECK_Y, -470, 0, 10);
    // 광장 / 간판 옆 막이벽
    for (const x of [-69, -51]) solid(B.add('buildings/neutral/wall_straight', x, DECK_Y, -403, 0, 9), 'wall');
    solid(B.add(bld('market', 'red'), -60, DECK_Y, -445, Math.PI, 9));
    solid(B.add(bld('tavern', 'yellow'), -38, DECK_Y, -462, Math.PI, 9));
    solid(B.add(bld('home_B', 'blue'), 58, DECK_Y, -462, Math.PI, 9));
    // 동쪽 항만 창고
    for (let i = 0; i < 9; i++) {
      const x = 92 + (i % 3) * 34, z = -330 - Math.floor(i / 3) * 46;
      const n = ['lumbermill', 'barracks', 'blacksmith', 'archeryrange', 'home_B', 'tavern', 'market', 'mine', 'home_A'][i];
      if (n === 'mine') continue;
      const box = B.add(bld(n), x, DECK_Y, z, Math.floor(r() * 6) * Math.PI / 3, 10);
      if (x < 110) solid(box);
    }
    B.add(bld('tower_A', 'red'), 72, DECK_Y, -310, 0, 10);
    // 남쪽 (출발 뒤)
    for (let x = -70; x < 140; x += 28) {
      if (Math.abs(x) < 20) continue;
      B.add(bld(r() < 0.5 ? 'home_A' : 'home_B'), x, DECK_Y, 80 + r() * 30, Math.floor(r() * 6) * Math.PI / 3, 10);
    }
    B.add(bld('tower_B', 'yellow'), 26, DECK_Y, 66, 0, 10);
    // 나무
    for (let i = 0; i < 40; i++) {
      const x = -250 + r() * 30, z = 140 - r() * 600;
      B.add('decoration/nature/' + (r() < 0.5 ? 'trees_A_large' : 'trees_B_large'), x, DECK_Y, z, r() * 6, 9);
    }
    for (let i = 0; i < 16; i++) B.add('decoration/nature/' + (r() < 0.5 ? 'tree_single_A' : 'tree_single_B'), -88 - r() * 6, DECK_Y, 40 - i * 32, r() * 6, 8);
    // 먼 산과 언덕 (섬)
    const mts = [[-430, -260, 85, 'mountain_A_grass_trees'], [-470, -620, 100, 'mountain_B_grass_trees'], [-320, -900, 110, 'mountain_C_grass_trees'],
      [-80, -1050, 95, 'mountain_A'], [260, -980, 120, 'mountain_B_grass_trees'], [470, -640, 90, 'mountain_C_grass_trees'], [430, -260, 80, 'mountain_A_grass_trees'],
      [600, -80, 110, 'mountain_B'], [-640, 40, 120, 'mountain_C_grass_trees'], [120, -1250, 140, 'mountain_A_grass_trees']];
    for (const [x, z, s, n] of mts) B.add('decoration/nature/' + n, x, -2, z, r() * 6, s);
    for (const [x, z, s] of [[-200, -820, 70], [200, -760, 60], [330, -480, 55], [-330, -470, 60]]) B.add('decoration/nature/hills_A_trees', x, -1, z, r() * 6, s);
    // 등대 섬 바위
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; B.add('decoration/nature/rock_single_E', LIGHTHOUSE.x + Math.cos(a) * 17, -0.5, LIGHTHOUSE.z + Math.sin(a) * 17, r() * 6, 22); }
    for (let i = 0; i < 12; i++) { const t = i / 12; B.add('decoration/nature/rock_single_C', 30 + (14 - 30) * t + (i % 2 ? 6 : -6), -0.5, -595 + (-641 + 595) * t, r() * 6, 18); }

    // 소품 (부두 위)
    const prop = (n, x, z, s = 9, ry = r() * 6, collide = true) => { const box = B.add('decoration/props/' + n, x, DECK_Y, z, ry, s); if (collide) solid(box, 'prop'); };
    for (let z = -80; z > -390; z -= 18 + r() * 14) {
      const x = -66 + r() * 8;
      const pick = r();
      if (pick < 0.3) { prop('crate_A_big', x, z); prop('crate_B_big', x + 2.2, z + 0.3); prop('crate_A_big', x + 1, z, 9, 0); }
      else if (pick < 0.55) { prop('barrel', x, z); prop('barrel', x + 2, z + 1); }
      else if (pick < 0.75) prop('crate_long_A', x, z, 10);
      else if (pick < 0.9) prop('wheelbarrow', x, z, 10);
      else prop('pallet', x, z, 10, 0, false);
    }
    // 시장길 장애물 (점프 연습)
    for (const [x, z] of [[-28, -214], [-21, -290], [-28, -362]]) prop('crate_long_A', x, z, 10, Math.PI / 2);
    for (const [x, z] of [[33, -480], [24, -540], [36, -580], [-6, 30], [5, -4], [60, -390], [40, -342]]) prop('barrel', x, z, 9);
    for (const [x, z] of [[-74, -100], [-74, -180], [-74, -300], [60, -440], [-30, -440]]) prop('sack', x, z, 12, r() * 6, false);
    // 깃발
    for (const [x, z, c] of [[-17.5, -70, 'red'], [-17.5, -200, 'yellow'], [-17.5, -330, 'blue'], [65, -338, 'red'], [6.5, 40, 'yellow'], [-6.5, 40, 'blue'], [37.5, -474, 'red'], [22.5, -474, 'yellow']]) {
      B.add('decoration/props/flag_' + c, x, DECK_Y, z, Math.PI / 2, 12);
    }
    // 구름
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = 500 + r() * 900;
      B.add('decoration/nature/' + (r() < 0.6 ? 'cloud_big' : 'cloud_small'), Math.cos(a) * d, 150 + r() * 170, -330 + Math.sin(a) * d, r() * 6, 30 + r() * 30);
    }
    this.townMeshes = B.build(this.scene);
    for (const m of this.townMeshes) if (m.geometry.boundingSphere && m.geometry.boundingSphere.center.y > 120) m.castShadow = false;
  }

  // ---------- 그 외 장식: 배, 갈매기, 가로등 ----------
  buildDecor() {
    const r = rng(99);
    // 배
    const hullMat = [new THREE.MeshStandardMaterial({ color: 0x8a4b2f, flatShading: true }), new THREE.MeshStandardMaterial({ color: 0x2c5d8a, flatShading: true }), new THREE.MeshStandardMaterial({ color: 0xe6e0d0, flatShading: true })];
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf4ead6, side: THREE.DoubleSide, roughness: 0.9 });
    const spots = [[30, -40], [55, -120], [-40, 10], [60, -220], [95, -60], [-30, -520], [70, -560], [-60, -620], [55, -700], [120, -420], [-100, -560]];
    for (const [x, z] of spots) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.4, 12, 6, 1), hullMat[Math.floor(r() * 3)]);
      hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.55); hull.position.y = 0.6; g.add(hull);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 10), this.mats.wood); deck.position.y = 1.7; g.add(deck);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 12, 5), this.mats.post); mast.position.y = 7.5; g.add(mast);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(5, 8), sailMat); sail.position.set(0, 7.5, 1.4); sail.rotation.y = Math.PI / 2; g.add(sail);
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      g.position.set(x, 0, z); g.rotation.y = r() * Math.PI * 2; this.scene.add(g);
      this.boats.push({ g, x, z, ph: r() * 10 });
    }
    // 갈매기
    const gullGeo = new THREE.BufferGeometry();
    gullGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -1.4, 0.3, -0.2, -0.3, 0, 0.3, 0, 0, 0, 1.4, 0.3, -0.2, 0.3, 0, 0.3], 3));
    gullGeo.computeVertexNormals();
    const gullMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: true });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(gullGeo.clone(), gullMat);
      const c = [r() * 200 - 100, 25 + r() * 30, -r() * 700];
      this.scene.add(m);
      this.gulls.push({ m, c, rad: 15 + r() * 30, sp: 0.3 + r() * 0.4, ph: r() * 10 });
    }
    // 가로등 (서쪽 부두 가장자리)
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffa040, emissiveIntensity: 2 });
    for (let z = -70; z > -400; z -= 40) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 7, 6), this.mats.darkSteel); pole.position.set(-17.6, DECK_Y + 3.5, z); this.scene.add(pole);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), lampMat); l.position.set(-17.6, DECK_Y + 7.2, z); this.scene.add(l);
      this.col.addCyl({ x: -17.6, z, r: 0.25, top: DECK_Y + 7.5, bottom: DECK_Y, tag: 'lamp' });
    }
    this.festoon([-17.6, DECK_Y + 7, -110], [-17.6, DECK_Y + 7, -150], 1.2, 14);
    this.festoon([-17.6, DECK_Y + 7, -230], [-17.6, DECK_Y + 7, -270], 1.2, 14);
    this.festoon([22, DECK_Y + 9, -474], [38, DECK_Y + 9, -474], 1.5, 10);
  }

  // ---------- 부표: 물 위에 떠서 흔들려 '여기는 바다'임을 알려 준다 ----------
  buildBuoys() {
    const red = new THREE.MeshStandardMaterial({ color: 0xd8302a, roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.5 });
    const lamp = new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffc040, emissiveIntensity: 2.5 });
    this.buoyLampMat = lamp;
    const body = new THREE.CylinderGeometry(0.75, 0.95, 1.4, 10);
    const band = new THREE.CylinderGeometry(0.78, 0.8, 0.35, 10);
    const top = new THREE.ConeGeometry(0.45, 1.1, 8);
    const light = new THREE.SphereGeometry(0.22, 8, 6);
    const spots = [
      [10, -8], [10, -30], [-10, -20], [-11, -60], [12, -75], [-13, -120], [-13, -200], [14, -160], [16, -235],
      [-12, -300], [-8, -380], [30, -398], [16, -478], [44, -478], [20, -500], [40, -500], [20, -529], [40, -529],
      [42, -605], [6, -620], [24, -660], [-20, -700], [20, -704], [-14, -675], [0, -720], [70, -350], [-40, -478], [-82, -60],
    ];
    this.buoys = [];
    const r = rng(77);
    for (const [x, z] of spots) {
      if (this.col.groundAt(x, z, 50).y > 0) continue; // 새 길 위에 놓인 부표는 빼기
      const g = new THREE.Group();
      const b = new THREE.Mesh(body, r() < 0.5 ? red : white); b.position.y = 0.3; g.add(b);
      const bd = new THREE.Mesh(band, b.material === red ? white : red); bd.position.y = 0.55; g.add(bd);
      const tp = new THREE.Mesh(top, b.material); tp.position.y = 1.5; g.add(tp);
      const l = new THREE.Mesh(light, lamp); l.position.y = 2.15; g.add(l);
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      g.position.set(x, 0, z); this.scene.add(g);
      this.buoys.push({ g, x, z, ph: r() * 10 });
    }
  }

  // ---------- 비 (폭풍) ----------
  buildRain() {
    const n = 2400; const pos = new Float32Array(n * 6);
    this.rainSeed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.rainSeed[i * 3] = Math.random(); this.rainSeed[i * 3 + 1] = Math.random(); this.rainSeed[i * 3 + 2] = Math.random(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xbfd0dc, transparent: true, opacity: 0.38, depthWrite: false, fog: true }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.scene.add(this.rain);
    this.lightning = { on: false, next: 6, t: 0 };
  }

  updateRain(t, dt, camPos) {
    if (!this.rain.visible || !camPos) return;
    const p = this.rain.geometry.attributes.position.array, s = this.rainSeed; const n = s.length / 3;
    const box = 60, hgt = 50, fall = 38;
    for (let i = 0; i < n; i++) {
      const x = camPos.x + (s[i * 3] - 0.5) * box * 2 - 4, z = camPos.z + (s[i * 3 + 1] - 0.5) * box * 2;
      const y = camPos.y - 15 + (((s[i * 3 + 2] * hgt - t * fall) % hgt) + hgt) % hgt;
      p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z;
      p[i * 6 + 3] = x + 0.35; p[i * 6 + 4] = y + 1.6; p[i * 6 + 5] = z + 0.1;
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- 날씨/시간대(챕터) 적용 ----------
  applyChapter(ch, amp) {
    const C = ch;
    const su = this.skyMat.uniforms;
    su.top.value.set(C.sky.top); su.mid.value.set(C.sky.mid); su.horizon.value.set(C.sky.hor); su.bottom.value.set(C.sky.bottom);
    su.glow.value.set(C.sky.glow); su.band.value = C.sky.band; su.stars.value = C.sky.stars; su.flash.value = 0;
    SUN_DIR.set(...C.sunDir).normalize(); su.sunDir.value.copy(SUN_DIR);
    this.sun.color.set(C.sun[0]); this.sun.intensity = C.sun[1];
    this.hemi.color.set(C.hemi[0]); this.hemi.groundColor.set(C.hemi[1]); this.hemi.intensity = C.hemi[2];
    this.fill.color.set(C.fill[0]); this.fill.intensity = C.fill[1];
    this.scene.fog.color.set(C.fog[0]); this.scene.fog.near = C.fog[1]; this.scene.fog.far = C.fog[2];
    this.scene.background.set(C.fog[0]);
    this.renderer.toneMappingExposure = C.exposure;
    const wu = this.waterMat.uniforms;
    wu.uSunDir.value.copy(SUN_DIR); wu.uSunCol.value.set(C.water.sun);
    wu.uSkyTop.value.set(C.sky.top); wu.uSkyMid.value.set(C.sky.mid); wu.uSkyHor.value.set(C.sky.hor);
    wu.uDeep.value.set(C.water.deep); wu.uShallow.value.set(C.water.shallow); wu.uFoam.value.set(C.water.foam);
    wu.uRefl.value = C.water.refl; wu.uStorm.value = C.storm;
    SEA.amp = amp || C.amp; wu.uAmp.value = SEA.amp;
    this.playerLight.intensity = C.night ? 60 : 0;
    this.buoyLampMat.emissiveIntensity = C.night || C.storm >= 1 ? 4 : 1.5;
    if (this.lhBeam) this.lhBeam.material.opacity = C.night ? 0.32 : C.id === 'storm' || C.id === 'mist' ? 0.24 : 0.18;
    this.rain.visible = !!C.rain;
    this.lightning.enabled = !!C.lightning; this.lightning.next = 5 + Math.random() * 6; this.lightning.t = 0;
    this.chapter = C;
    this.makeEnv();
  }

  updateLightning(dt) {
    const L = this.lightning; if (!L.enabled) return;
    L.next -= dt;
    if (L.next <= 0) { L.next = 7 + Math.random() * 9; L.t = 0.55; if (this.onThunder) this.onThunder(); }
    let f = 0;
    if (L.t > 0) { L.t -= dt; const k = L.t / 0.55; f = Math.max(0, Math.sin(k * 20) * k); }
    this.skyMat.uniforms.flash.value = f * 0.9;
    this.waterMat.uniforms.uFlash.value = f;
    this.hemi.intensity = this.chapter.hemi[2] + f * 2.2;
  }

  // ---------- 고장 난 고리 ----------
  setBroken(ids) {
    const set = new Set(ids || []);
    for (const r of this.rings) {
      r.broken = set.has(r.id);
      r.mat.color.set(r.broken ? 0x5a2a2a : 0xffd21f);
      r.mat.emissive.set(r.broken ? 0x400000 : 0xffa800);
      r.glow.visible = !r.broken;
    }
  }

  // ---------- 소포 ----------
  setParcels(list) {
    if (this.parcels) for (const p of this.parcels) this.scene.remove(p.g);
    this.parcels = [];
    if (!this.parcelGeo) {
      this.parcelGeo = new THREE.BoxGeometry(1.4, 1.1, 1.1);
      this.parcelMat = new THREE.MeshStandardMaterial({ color: 0xc8844e, roughness: 0.75, emissive: 0x3a1c08, emissiveIntensity: 0.6 });
      this.tapeMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd27a, emissiveIntensity: 0.8 });
      this.parcelBeamMat = new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
      this.parcelGlowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,200,120,1)'); r.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
    }
    for (const d of list) {
      const g = new THREE.Group();
      const box = new THREE.Mesh(this.parcelGeo, this.parcelMat); box.castShadow = true; g.add(box);
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(1.44, 1.14, 0.18), this.tapeMat); g.add(t1);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.14, 1.14), this.tapeMat); g.add(t2);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.parcelGlowTex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.set(5, 5, 1); g.add(glow);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 70, 10, 1, true).translate(0, 35, 0), this.parcelBeamMat);
      g.add(beam);
      const label = makeTextSprite('📦 ' + d.name, { scale: 1.6, bg: 'rgba(60,30,10,0.7)', color: '#ffe2b8' });
      label.position.y = 3.2; g.add(label);
      if (d.pos) g.position.set(...d.pos);
      let ring = null;
      if (d.ring) {
        ring = this.rings.find((r) => r.id === d.ring) || null;
        if (ring) { g.position.copy(ring.pos); g.position.y -= 2.6; label.position.y = -1.8; }
      }
      this.scene.add(g);
      this.parcels.push({ def: d, g, box: [box, t1, t2], beam, label, glow, got: false, pos: g.position, monster: d.monster !== undefined ? d.monster : null, ring });
    }
  }

  // 괴수 위 소포 위치 갱신 + 회전 애니메이션
  updateParcels(t, monster) {
    if (!this.parcels) return;
    for (const p of this.parcels) {
      if (p.got) continue;
      if (p.monster !== null && monster) {
        monster.surfacePoint(p.monster, 0, p.g.position); p.g.position.y += 1.5;
      }
      const bob = Math.sin(t * 2.4 + p.g.position.x) * 0.25;
      for (const m of p.box) { m.rotation.y = t * 1.6; m.position.y = bob; }
      p.glow.position.y = bob;
    }
  }

  collectParcel(p) { p.got = true; p.g.visible = false; }

  update(t, dt, camPos) {
    this.time = t;
    this.waterTime.value = t;
    this.skyMat.uniforms.uTime.value = t;
    this.updateRain(t, dt, camPos);
    this.updateLightning(dt);
    for (const b of this.buoys) {
      b.g.position.y = waveHeight(b.x, b.z, t) - 0.35;
      b.g.rotation.z = Math.sin(t * 1.3 + b.ph) * 0.12 * SEA.amp; b.g.rotation.x = Math.sin(t * 1.1 + b.ph * 2) * 0.1 * SEA.amp;
    }
    for (const f of this.animated) f(t, dt);
    for (const b of this.boats) {
      b.g.position.y = waveHeight(b.x, b.z, t) - 0.2;
      b.g.rotation.z = Math.sin(t * 0.9 + b.ph) * 0.06; b.g.rotation.x = Math.sin(t * 0.7 + b.ph * 2) * 0.04;
    }
    for (const g of this.gulls) {
      const a = t * g.sp + g.ph;
      g.m.position.set(g.c[0] + Math.cos(a) * g.rad, g.c[1] + Math.sin(a * 2.3) * 2, g.c[2] + Math.sin(a) * g.rad);
      g.m.rotation.y = -a; g.m.scale.y = 1 + Math.sin(t * 9 + g.ph) * 0.8;
    }
    for (const r of this.rings) {
      const target = r.target;
      r.highlight += ((target ? 1 : 0) - r.highlight) * Math.min(1, dt * 10);
      r.mesh.rotation.y = t * 0.8 + r.pos.x;
      const s = 1 + r.highlight * (0.35 + 0.1 * Math.sin(t * 12));
      r.mesh.scale.setScalar(s);
      r.mat.emissiveIntensity = 0.9 + r.highlight * 2.2;
      r.glow.material.opacity = 0.45 + r.highlight * 0.5;
      r.glow.scale.setScalar(7 + r.highlight * 5);
    }
    for (const b of this.boosts) b.mat.map.offset.y = -t * 1.6;
    if (this.pillar) this.pillar.material.uniforms.uTime.value = t;
    if (this.bell) {
      this.bell.swing *= Math.exp(-dt * 0.6);
      this.bell.pivot.rotation.z = Math.sin(t * 5) * 0.45 * this.bell.swing;
    }
    for (const tn of this.tentList) {
      tn.squash *= Math.exp(-dt * 6);
      tn.group.scale.y = 1 - 0.05 * tn.squash * Math.cos(t * 30);
    }
  }
}

export { CHECKPOINTS };
