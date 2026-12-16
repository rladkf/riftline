// 🗺 코스 미리보기 지도 — 코스의 길과 관문 순서(①②③…)를 한눈에 보여 준다
// 메뉴의 '코스 보기', 스테이지 설명, 온라인 대기실, 출발 카운트다운에서 함께 쓴다
import { BOT_ROUTES, CHECKPOINTS, FINISH, START, RINGS, MONSTER_KEYS } from './course.js?v=11';
import { getLayout, GATES } from './layouts.js?v=11';

export const NUM = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
const TAGS = new Set(['pier', 'ramp', 'quay', 'plaza', 'eastpier', 'npier', 'breakwater', 'brkpad', 'islet', 'land', 'boat', 'startpad', 'cranedeck', 'walk', 'quay2', 'tent']);
const LINE_POS = { scale: [0, -150], sign: [0, -405], bell: [30, -562] };
// 항구 전체가 들어가는 범위 (모든 코스를 같은 크기로 비교할 수 있게)
const BX0 = -95, BX1 = 118, BZN = -715, BZS = 42;

// 코스의 관문 목록 → [{ name, x, z }]
export function gateList(layoutId, cps) {
  if (cps && cps.length) {
    return cps.map((c) => {
      const p = c.center ? [c.center[0], c.center[2]] : (LINE_POS[c.id] || [0, -150]);
      return { name: c.name, x: p[0], z: p[1] };
    });
  }
  return getLayout(layoutId).gates.map((gid) => {
    const c = CHECKPOINTS.find((x) => x.id === gid);
    if (c) { const p = LINE_POS[gid]; return { name: c.name, x: p[0], z: p[1] }; }
    const g = GATES[gid]; return { name: g.name, x: g.center[0], z: g.center[2] };
  });
}

function shardXZ(d) {
  if (d.pos) return [d.pos[0], d.pos[2]];
  if (d.ring) { const r = RINGS.find((x) => x.id === d.ring); if (r) return [r.p[0], r.p[2]]; }
  if (d.monster !== undefined && d.monster !== null) { const k = MONSTER_KEYS[Math.round(d.monster * (MONSTER_KEYS.length - 1))]; return [k.x, k.z]; }
  return null;
}

// opts = { layout, cps(선택: 실제 관문), shards(선택), colliders(충돌체 목록), title(선택) }
export function drawCourseMap(cv, opts) {
  const g = cv.getContext('2d'); const W = cv.width, H = cv.height;
  const s = Math.min(W / (BX1 - BX0), H / (BZS - BZN)) * 0.98;
  const ox = (W - (BX1 - BX0) * s) / 2, oy = (H - (BZS - BZN) * s) / 2;
  const X = (x) => ox + (x - BX0) * s, Y = (z) => oy + (z - BZN) * s;
  g.clearRect(0, 0, W, H);
  // 바다
  const sea = g.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#0d3550'); sea.addColorStop(1, '#14506a');
  g.fillStyle = sea; g.fillRect(0, 0, W, H);
  // 땅·부두·배
  for (const c of opts.colliders || []) {
    if (!TAGS.has(c.tag)) continue;
    g.fillStyle = c.tag === 'land' ? 'rgba(120,150,95,0.85)' : c.tag === 'boat' ? 'rgba(240,244,255,0.75)' : c.tag === 'islet' ? 'rgba(150,140,125,0.95)'
      : c.tag === 'walk' ? 'rgba(190,140,95,0.95)' : c.tag === 'tent' ? 'rgba(255,140,90,0.6)' : 'rgba(215,200,170,0.9)';
    if (c.kind === 'cyl') { g.beginPath(); g.arc(X(c.cx), Y(c.cz), Math.max(1.2, c.r * s), 0, Math.PI * 2); g.fill(); }
    else { g.save(); g.translate(X(c.cx), Y(c.cz)); g.rotate(Math.atan2(c.uz, c.ux)); g.fillRect(-c.hl * s, -c.hw * s, c.hl * 2 * s, c.hw * 2 * s); g.restore(); }
  }
  // 두둥 (바다도마뱀)
  g.strokeStyle = 'rgba(39,211,195,0.75)'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < MONSTER_KEYS.length - 1; i++) {
    const a = MONSTER_KEYS[i], b = MONSTER_KEYS[i + 1];
    g.lineWidth = Math.max(2, a.r * s * 1.6); g.beginPath(); g.moveTo(X(a.x), Y(a.z)); g.lineTo(X(b.x), Y(b.z)); g.stroke();
  }
  // 달리는 길 (컴퓨터 라이벌이 쓰는 길 = 추천 길) + 진행 방향 화살표
  const L = getLayout(opts.layout);
  L.bots.forEach((name, k) => {
    const pts = BOT_ROUTES[name]; if (!pts) return;
    g.strokeStyle = k === 0 ? 'rgba(255,224,102,0.95)' : 'rgba(255,224,102,0.55)';
    g.lineWidth = Math.max(2, 2.6 * s * 2.2); g.setLineDash([Math.max(4, 9 * s * 2), Math.max(3, 6 * s * 2)]);
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z)))); g.stroke();
    g.setLineDash([]);
    g.fillStyle = k === 0 ? '#ffe066' : 'rgba(255,224,102,0.6)';
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]; const d = Math.hypot(b.x - a.x, b.z - a.z); acc += d;
      if (acc < 70 || d < 8) continue; acc = 0;
      const mx = X((a.x + b.x) / 2), my = Y((a.z + b.z) / 2), ang = Math.atan2(Y(b.z) - Y(a.z), X(b.x) - X(a.x));
      const r = Math.max(4, 7 * s * 2);
      g.save(); g.translate(mx, my); g.rotate(ang); g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.7, -r * 0.7); g.lineTo(-r * 0.7, r * 0.7); g.closePath(); g.fill(); g.restore();
    }
  });
  // 등불 조각
  const fs = Math.max(10, Math.round(14 * s * 2));
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const d of opts.shards || []) { const p = shardXZ(d); if (!p) continue; g.font = fs + 'px sans-serif'; g.fillText('✨', X(p[0]), Y(p[1])); }
  // 출발 · 등대
  const R = Math.max(8, Math.round(10 * s * 2));
  g.font = `500 ${Math.max(10, R)}px "Noto Sans KR", "Malgun Gothic", sans-serif`;
  g.fillStyle = '#5ff6ff'; g.beginPath(); g.arc(X(START.x), Y(START.z), R * 0.9, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#062a35'; g.fillText('출', X(START.x), Y(START.z) + 1);
  g.fillStyle = '#ff9f43'; g.beginPath(); g.arc(X(FINISH.center[0]), Y(FINISH.center[2]), R * 1.1, 0, Math.PI * 2); g.fill();
  g.font = `${Math.max(11, R * 1.2)}px sans-serif`; g.fillText('🗼', X(FINISH.center[0]), Y(FINISH.center[2]) + 1);
  // 관문 번호
  g.font = `500 ${Math.max(10, R)}px "Noto Sans KR", "Malgun Gothic", sans-serif`;
  gateList(opts.layout, opts.cps).forEach((q, i) => {
    const x = X(q.x), y = Y(q.z);
    g.fillStyle = '#16a35a'; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.fillText(String(i + 1), x, y + 1);
  });
  // 동서남북
  g.font = `500 ${Math.max(10, Math.round(R * 0.95))}px "Noto Sans KR", "Malgun Gothic", sans-serif`; g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillText('북 ▲', W / 2, Math.max(9, R * 0.8));
}

// 관문 순서 글 (① 이름 → ② 이름 → … → 🗼 등대 옥상)
export function gateStepsHtml(layoutId, cps) {
  return gateList(layoutId, cps).map((q, i) => `<span class="cstep"><b>${i + 1}</b>${q.name}</span>`).join('<i>›</i>') + '<i>›</i><span class="cstep fin">🗼 등대 옥상</span>';
}
