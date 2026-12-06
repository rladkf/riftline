// KayKit Medieval Hexagon Pack 로더 + 정적 배치 병합
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const KAYKIT_BASE = 'KayKit-Medieval-Hexagon-Pack-1.0-main/KayKit-Medieval-Hexagon-Pack-1.0-main/addons/kaykit_medieval_hexagon_pack/Assets/gltf/';

export class KayKit {
  constructor() {
    this.models = new Map();   // name -> [{geometry, matrix}]
    this.bounds = new Map();   // name -> Box3 (로컬)
    this.material = null;
    this.failed = [];
  }

  async loadAll(names, onProgress) {
    const loader = new GLTFLoader();
    let done = 0;
    const unique = [...new Set(names)];
    await Promise.all(unique.map((name) => new Promise((resolve) => {
      loader.load(KAYKIT_BASE + name + '.gltf', (gltf) => {
        const parts = [];
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => {
          if (o.isMesh) {
            const g = o.geometry.clone();
            // 병합을 위해 공통 속성만 유지
            for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
            if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
            if (!g.attributes.normal) g.computeVertexNormals();
            g.applyMatrix4(o.matrixWorld);
            parts.push(g);
            if (!this.material && o.material) {
              const m = Array.isArray(o.material) ? o.material[0] : o.material;
              this.material = new THREE.MeshStandardMaterial({ map: m.map || null, roughness: 0.75, metalness: 0.0, envMapIntensity: 0.6 });
              if (this.material.map) this.material.map.colorSpace = THREE.SRGBColorSpace;
            }
          }
        });
        const merged = parts.length > 1 ? (mergeGeometries(parts.map((p) => p.index ? p : p), false) || parts[0]) : parts[0];
        if (merged) {
          merged.computeBoundingBox();
          this.models.set(name, merged);
          this.bounds.set(name, merged.boundingBox.clone());
        }
        done++; onProgress && onProgress(done / unique.length, name);
        resolve();
      }, undefined, (err) => {
        console.warn('모델 로드 실패:', name, err);
        this.failed.push(name);
        done++; onProgress && onProgress(done / unique.length, name);
        resolve();
      });
    })));
    if (!this.material) this.material = new THREE.MeshStandardMaterial({ color: 0x9aa58a, roughness: 0.8 });
  }

  has(name) { return this.models.has(name); }
}

// 여러 배치를 청크 단위로 병합해서 드로우콜을 줄인다
export class StaticBatcher {
  constructor(kaykit, chunk = 160) {
    this.kk = kaykit; this.chunk = chunk; this.buckets = new Map();
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
  }

  // 반환: 월드 AABB (충돌체 생성용) 또는 null
  add(name, x, y, z, rotY = 0, scale = 1, sy = null) {
    const geo = this.kk.models.get(name);
    if (!geo) return null;
    this._q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    this._s.set(scale, sy === null ? scale : sy, scale);
    this._m.compose(this._p.set(x, y, z), this._q, this._s);
    const g = geo.clone(); g.applyMatrix4(this._m);
    const key = Math.floor(x / this.chunk) + ',' + Math.floor(z / this.chunk);
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push(g);
    g.computeBoundingBox();
    return g.boundingBox.clone();
  }

  build(scene) {
    const meshes = [];
    for (const [, list] of this.buckets) {
      const merged = mergeGeometries(list, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.kk.material);
      mesh.castShadow = true; mesh.receiveShadow = true;
      scene.add(mesh); meshes.push(mesh);
      list.forEach((g) => g.dispose());
    }
    this.buckets.clear();
    return meshes;
  }
}
