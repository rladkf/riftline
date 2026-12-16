// 🏎 속도 단계 — 메뉴 위쪽(맵 선택 옆)에 '속도' 선택 상자를 자동으로 붙이고, 고른 값을 기억한다.
const KEY = 'riftline.speed';
export const SPEED_LEVELS = {
  slow: { label: '🐢 연습 (느리게)', f: 0.75 },
  normal: { label: '🚲 보통', f: 0.88 },
  fast: { label: '🚀 빠름 (예전 속도)', f: 1.0 },
};

let level = 'normal';
try {
  const saved = localStorage.getItem(KEY);
  if (saved && SPEED_LEVELS[saved]) level = saved;
} catch (e) { level = 'normal'; }

const listeners = [];
export function speedFactor() { return SPEED_LEVELS[level].f; }
export function speedLevel() { return level; }
// 속도가 바뀔 때마다 fn(배율)을 불러 준다 (등록하자마자 한 번 바로 부름)
export function onSpeedChange(fn) { listeners.push(fn); fn(speedFactor()); }

function setLevel(v) {
  if (!SPEED_LEVELS[v]) return;
  level = v;
  try { localStorage.setItem(KEY, v); } catch (e) { /* 저장 못 해도 계속 */ }
  for (const fn of listeners) fn(speedFactor());
}

function mountUI() {
  const top = document.querySelector('.menu-top');
  if (!top || document.getElementById('speedSel')) return;
  const label = document.createElement('label');
  label.textContent = '🏎 속도 ';
  const sel = document.createElement('select');
  sel.id = 'speedSel';
  for (const [k, d] of Object.entries(SPEED_LEVELS)) {
    const o = document.createElement('option'); o.value = k; o.textContent = d.label; sel.appendChild(o);
  }
  sel.value = level;
  sel.addEventListener('change', () => { setLevel(sel.value); sel.blur(); });
  label.appendChild(sel);
  const net = document.getElementById('netState');
  if (net && net.parentNode === top) top.insertBefore(label, net); else top.appendChild(label);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI);
else mountUI();
