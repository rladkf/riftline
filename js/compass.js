// 🧭 나침반 — 화면(카메라)이 보는 방향과 다음 목표·등대·등불 조각 방향을 띠 모양으로 보여 준다
// 좌표계: x=동(+), z=남(+) → 북쪽은 -z
const LABELS = { 0: '북', 45: '북동', 90: '동', 135: '남동', 180: '남', 225: '남서', 270: '서', 315: '북서' };

// 방향 벡터(x, z) → 각도(도). 0=북, 90=동, 180=남, 270=서
export function headingOf(fx, fz) { return ((Math.atan2(fx, -fz) * 180 / Math.PI) + 360) % 360; }
// from → to 위치로 가는 방향(도)
export function bearingTo(from, to) { return headingOf(to.x - from.x, to.z - from.z); }
function wrap(d) { return ((((d + 180) % 360) + 360) % 360) - 180; }

export class Compass {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d');
    this.W = canvas.width; this.H = canvas.height;
    this.span = 200; // 띠에 보이는 각도 범위
  }

  // heading: 카메라가 보는 방향(도) · facing: 캐릭터가 향한 방향(도)
  // marks: [{ deg, icon, color, dist(선택), main(선택: 거리 글씨 크게) }]
  draw(heading, facing, marks = []) {
    const g = this.g, W = this.W, H = this.H, half = this.span / 2, px = W / this.span;
    g.clearRect(0, 0, W, H);
    // 바탕
    g.fillStyle = 'rgba(15, 12, 35, 0.62)';
    roundRect(g, 0, 0, W, H, 14); g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.18)'; g.lineWidth = 1.5; roundRect(g, 0.75, 0.75, W - 1.5, H - 1.5, 14); g.stroke();

    // 눈금과 방위 글자
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const start = Math.floor((heading - half) / 15) * 15;
    for (let d = start; d <= heading + half; d += 15) {
      const x = W / 2 + wrap(d - heading) * px;
      const dn = ((d % 360) + 360) % 360;
      const lab = LABELS[dn];
      if (lab) {
        g.fillStyle = dn === 0 ? '#ff5a5a' : dn % 90 === 0 ? '#ffffff' : '#cfc8ef';
        g.font = dn % 90 === 0 ? '22px "Jua", "Malgun Gothic", sans-serif' : '15px "Jua", "Malgun Gothic", sans-serif';
        g.fillText(lab, x, H * 0.42);
        g.fillRect(x - 1, H - 10, 2, 8);
      } else {
        g.fillStyle = 'rgba(255, 255, 255, 0.35)';
        g.fillRect(x - 0.75, H - 7, 1.5, 5);
      }
    }

    // 캐릭터가 향한 방향 (아래쪽 청록 ▲)
    const fr = wrap(facing - heading);
    if (Math.abs(fr) < half) {
      const fx = W / 2 + fr * px;
      g.fillStyle = '#5ff6ff';
      g.beginPath(); g.moveTo(fx, H - 13); g.lineTo(fx + 6, H - 3); g.lineTo(fx - 6, H - 3); g.closePath(); g.fill();
    }

    // 목표 표시 (띠 밖이면 가장자리에 ◀ ▶)
    for (const m of marks) {
      let rel = wrap(m.deg - heading);
      const out = Math.abs(rel) > half - 12;
      if (out) rel = Math.sign(rel) * (half - 12);
      const x = W / 2 + rel * px;
      g.font = (m.main ? 24 : 18) + 'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      g.globalAlpha = m.main ? 1 : 0.85;
      g.fillText(m.icon, x, H * 0.4);
      g.globalAlpha = 1;
      if (m.color) { g.fillStyle = m.color; g.fillRect(x - 9, 2, 18, 3); }
      if (out) {
        g.fillStyle = m.color || '#ffd24a';
        g.font = '16px "Jua", sans-serif';
        g.fillText(rel < 0 ? '◀' : '▶', x + (rel < 0 ? -16 : 16), H * 0.4);
      }
      if (m.main && m.dist !== undefined && isFinite(m.dist)) {
        g.font = '13px "Jua", "Malgun Gothic", sans-serif';
        g.fillStyle = m.color || '#ffd24a';
        g.fillText(Math.round(m.dist) + 'm', x, H - 9);
      }
    }

    // 가운데 바늘 (지금 화면이 보는 방향)
    g.fillStyle = '#ffd24a';
    g.beginPath(); g.moveTo(W / 2 - 7, 0); g.lineTo(W / 2 + 7, 0); g.lineTo(W / 2, 9); g.closePath(); g.fill();

    // 양 끝을 부드럽게 흐리게
    g.save(); g.globalCompositeOperation = 'destination-in';
    const grd = g.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.1, 'rgba(0,0,0,1)');
    grd.addColorStop(0.9, 'rgba(0,0,0,1)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H); g.restore();
  }

  clear() { this.g.clearRect(0, 0, this.W, this.H); }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
