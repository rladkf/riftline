// 13. 모바일 터치 조작 — 왼쪽 조이스틱(이동), 오른쪽 버튼 6개, 화면 오른쪽 드래그(시점 회전)
// h = { input, onLook(dx, dy), onButton(name, down) }
export function setupTouch(h) {
  const ui = document.createElement('div'); ui.id = 'touchUI';
  ui.innerHTML = `
    <div id="touchLook"></div>
    <div class="tj-base"><div class="tj-knob"></div></div>
    <div class="tbtns">
      <button class="tbtn" data-b="item"><b>🎁</b>아이템</button>
      <button class="tbtn" data-b="nitro"><b>🔥</b>니트로</button>
      <button class="tbtn" data-b="pause"><b>⏸</b>멈춤</button>
      <button class="tbtn" data-b="drift"><b>🌀</b>드리프트</button>
      <button class="tbtn wire" data-b="wire"><b>🪢</b>와이어</button>
      <button class="tbtn jump" data-b="jump"><b>⬆</b>점프</button>
    </div>`;
  document.body.appendChild(ui);

  const enable = () => document.body.classList.add('touch');
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if ((('ontouchstart' in window) || navigator.maxTouchPoints > 0) && coarse) enable();
  window.addEventListener('touchstart', () => { window.__lastTouch = performance.now(); enable(); }, { capture: true, passive: true });

  // 조이스틱
  const base = ui.querySelector('.tj-base'), knob = ui.querySelector('.tj-knob');
  const R = 55; let jid = null;
  const setStick = (e) => {
    const r = base.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    let ax = dx / R, ay = -dy / R;
    if (Math.abs(ax) < 0.15) ax = 0; if (Math.abs(ay) < 0.15) ay = 0;
    h.input.ax = ax; h.input.ay = ay;
  };
  base.addEventListener('pointerdown', (e) => { e.preventDefault(); jid = e.pointerId; try { base.setPointerCapture(jid); } catch (er) { /* 무시 */ } setStick(e); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === jid) setStick(e); });
  const endStick = (e) => { if (e.pointerId !== jid) return; jid = null; knob.style.transform = ''; h.input.ax = 0; h.input.ay = 0; };
  base.addEventListener('pointerup', endStick); base.addEventListener('pointercancel', endStick);

  // 화면 오른쪽 드래그 = 시점 회전
  const look = ui.querySelector('#touchLook'); let lid = null, lx = 0, ly = 0;
  look.addEventListener('pointerdown', (e) => { e.preventDefault(); lid = e.pointerId; lx = e.clientX; ly = e.clientY; try { look.setPointerCapture(lid); } catch (er) { /* 무시 */ } });
  look.addEventListener('pointermove', (e) => { if (e.pointerId !== lid) return; h.onLook(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; });
  const endLook = (e) => { if (e.pointerId === lid) lid = null; };
  look.addEventListener('pointerup', endLook); look.addEventListener('pointercancel', endLook);

  // 버튼
  ui.querySelectorAll('.tbtn').forEach((btn) => {
    const name = btn.dataset.b;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { btn.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
      btn.classList.add('on'); h.onButton(name, true);
    });
    const up = () => { if (!btn.classList.contains('on')) return; btn.classList.remove('on'); h.onButton(name, false); };
    btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  return {
    reset() {
      h.input.ax = 0; h.input.ay = 0; knob.style.transform = '';
      ui.querySelectorAll('.tbtn.on').forEach((b) => { b.classList.remove('on'); h.onButton(b.dataset.b, false); });
    },
  };
}
