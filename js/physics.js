// 간단한 정적 충돌 시스템: 위에서 착지할 수 있는 판(rect/ramp/cyl) + 옆면 벽 처리
export const STEP_UP = 0.9;

export class ColliderWorld {
  constructor() {
    this.list = [];
    this.dynamicTop = null; // (x,z,yMax) => {y, vel, kind, s, ...} | null  (괴수)
  }

  addRect(d) {
    const c = {
      kind: 'box', cx: (d.x0 + d.x1) / 2, cz: (d.z0 + d.z1) / 2,
      ux: 0, uz: -1, hl: Math.abs(d.z1 - d.z0) / 2, hw: Math.abs(d.x1 - d.x0) / 2,
      top0: d.top, top1: d.top, bottom: d.bottom, tag: d.tag || '', bouncy: d.bouncy || 0, data: d,
    };
    this.list.push(c); return c;
  }

  addRamp(d) {
    const [ax, ay, az] = d.a, [bx, by, bz] = d.b;
    const dx = bx - ax, dz = bz - az; const len = Math.hypot(dx, dz) || 1;
    const c = {
      kind: 'box', cx: (ax + bx) / 2, cz: (az + bz) / 2, ux: dx / len, uz: dz / len,
      hl: len / 2, hw: d.w / 2, top0: ay, top1: by, bottom: (d.bottom !== undefined ? d.bottom : Math.min(ay, by) - 3),
      tag: d.tag || '', bouncy: d.bouncy || 0, data: d,
    };
    this.list.push(c); return c;
  }

  addCyl(d) {
    const c = { kind: 'cyl', cx: d.x, cz: d.z, r: d.r, top0: d.top, bottom: d.bottom, tag: d.tag || '', bouncy: d.bouncy || 0, data: d };
    this.list.push(c); return c;
  }

  addAABB(min, max, tag = 'prop') {
    return this.addRect({ x0: min.x, x1: max.x, z0: min.z, z1: max.z, top: max.y, bottom: min.y, tag });
  }

  // 판 위 높이 (밖이면 null)
  topOf(c, x, z, pad = 0) {
    const dx = x - c.cx, dz = z - c.cz;
    if (c.kind === 'cyl') {
      return (dx * dx + dz * dz <= (c.r + pad) * (c.r + pad)) ? c.top0 : null;
    }
    const lz = dx * c.ux + dz * c.uz;          // 길이 방향
    const lx = dx * -c.uz + dz * c.ux;         // 폭 방향
    if (Math.abs(lz) > c.hl + pad || Math.abs(lx) > c.hw + pad) return null;
    const t = Math.min(1, Math.max(0, (lz + c.hl) / (2 * c.hl)));
    return c.top0 + (c.top1 - c.top0) * t;
  }

  // yMax 이하에서 가장 높은 바닥
  groundAt(x, z, yMax, out) {
    let best = -Infinity, bestC = null;
    for (const c of this.list) {
      const t = this.topOf(c, x, z);
      if (t !== null && t <= yMax && t > best) { best = t; bestC = c; }
    }
    out = out || {};
    out.y = best; out.col = bestC; out.monster = null;
    if (this.dynamicTop) {
      const m = this.dynamicTop(x, z, yMax);
      if (m && m.y > best) { out.y = m.y; out.col = null; out.monster = m; }
    }
    return out;
  }

  // 수평 벽 밀어내기 + 천장 처리. p: 발 위치(Vector3-like), v: 속도
  resolve(p, v, radius, height, prevY, skipTag = null) {
    let hitWall = false;
    for (const c of this.list) {
      if (skipTag && c.tag === skipTag) continue;
      const feet = p.y, head = p.y + height;
      if (head <= c.bottom) continue;
      const dx = p.x - c.cx, dz = p.z - c.cz;
      if (c.kind === 'cyl') {
        const d2 = dx * dx + dz * dz; const R = c.r + radius;
        if (d2 >= R * R) continue;
        if (feet >= c.top0 - STEP_UP) continue;
        // 천장
        if (prevY + height <= c.bottom + 0.05 && v.y > 0 && d2 < c.r * c.r) { p.y = c.bottom - height; v.y = 0; continue; }
        const d = Math.sqrt(d2) || 0.0001; const nx = dx / d, nz = dz / d;
        p.x = c.cx + nx * R; p.z = c.cz + nz * R;
        const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= nx * vn; v.z -= nz * vn; }
        hitWall = true;
      } else {
        const lz = dx * c.ux + dz * c.uz; const lx = dx * -c.uz + dz * c.ux;
        const pz = c.hl + radius - Math.abs(lz), px = c.hw + radius - Math.abs(lx);
        if (pz <= 0 || px <= 0) continue;
        const t = Math.min(1, Math.max(0, (lz + c.hl) / (2 * c.hl)));
        const top = c.top0 + (c.top1 - c.top0) * t;
        if (feet >= top - STEP_UP) continue;
        if (prevY + height <= c.bottom + 0.05 && v.y > 0 && Math.abs(lz) < c.hl && Math.abs(lx) < c.hw) { p.y = c.bottom - height; v.y = 0; continue; }
        let nx, nz, push;
        if (px < pz) { const s = Math.sign(lx) || 1; nx = -c.uz * s; nz = c.ux * s; push = px; }
        else { const s = Math.sign(lz) || 1; nx = c.ux * s; nz = c.uz * s; push = pz; }
        p.x += nx * push; p.z += nz * push;
        const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= nx * vn; v.z -= nz * vn; }
        hitWall = true;
      }
    }
    return hitWall;
  }
}
