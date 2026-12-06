// 파티클 (물보라, 부스터 불꽃, 색종이 등)
import * as THREE from 'three';

export class Particles {
  constructor(scene, max = 1500, additive = false) {
    this.max = max; this.cursor = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
    this.c = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.life = new Float32Array(max); this.maxLife = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.size0 = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    this.geo = g;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: window.innerHeight / 2 } },
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA;
        uniform float uScale;
        void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; float a = smoothstep(0.5, 0.15, r) * vA; gl_FragColor = vec4(vC, a); }`,
    });
    this.mat = mat;
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; this.points.renderOrder = 6;
    scene.add(this.points);
  }

  resize(h) { this.mat.uniforms.uScale.value = h / 2; }

  emit(x, y, z, vx, vy, vz, life, size, color, grav = 0, drag = 0) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    const col = typeof color === 'number' ? Particles._c.setHex(color) : color;
    this.c[i * 3] = col.r; this.c[i * 3 + 1] = col.g; this.c[i * 3 + 2] = col.b;
    this.life[i] = life; this.maxLife[i] = life; this.size0[i] = size; this.size[i] = size; this.alpha[i] = 1; this.grav[i] = grav; this.drag[i] = drag;
  }

  splash(x, y, z, amount = 30, power = 1) {
    for (let k = 0; k < amount; k++) {
      const a = Math.random() * Math.PI * 2, s = (2 + Math.random() * 6) * power;
      this.emit(x + Math.cos(a) * 0.5, y, z + Math.sin(a) * 0.5, Math.cos(a) * s, (6 + Math.random() * 9) * power, Math.sin(a) * s, 0.9 + Math.random() * 0.6, 0.35 + Math.random() * 0.5 * power, Math.random() < 0.3 ? 0xbfe8f5 : 0xffffff, 22, 0.5);
    }
  }

  burst(x, y, z, amount, colors, speed = 10, life = 1.4, size = 0.4, grav = 9) {
    for (let k = 0; k < amount; k++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), s = speed * (0.4 + Math.random() * 0.8);
      this.emit(x, y, z, Math.cos(a) * r * s, u * s + speed * 0.3, Math.sin(a) * r * s, life * (0.6 + Math.random() * 0.6), size, colors[k % colors.length], grav, 1.2);
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { if (this.alpha[i] !== 0) { this.alpha[i] = 0; this.size[i] = 0; } continue; }
      this.life[i] -= dt;
      const d = Math.exp(-this.drag[i] * dt);
      this.v[i * 3] *= d; this.v[i * 3 + 2] *= d; this.v[i * 3 + 1] = this.v[i * 3 + 1] * d - this.grav[i] * dt;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      this.alpha[i] = Math.min(1, t * 2.5);
      this.size[i] = this.size0[i] * (0.6 + 0.4 * t);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.alpha.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}
Particles._c = new THREE.Color();
