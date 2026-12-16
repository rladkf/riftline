// 🏎 기본 속도 — 처음엔 천천히 달리고, 부스터·니트로·아이템을 써야 빨라지는 게임
// SPEED_FACTOR 숫자를 바꾸면 게임 전체 속도가 바뀌어요 (1.0 = 맨 처음 버전 속도, 지금은 약 60km/h)
export const SPEED_FACTOR = 0.62;

export function speedFactor() { return SPEED_FACTOR; }
export function speedLevel() { return 'base'; }
export function onSpeedChange(fn) { fn(SPEED_FACTOR); }

// 예전 버전이 메뉴에 붙였던 '속도' 선택 상자와 저장값을 지운다
function removeOldUI() {
  const sel = document.getElementById('speedSel');
  if (sel && sel.parentNode) sel.parentNode.remove();
}
try { localStorage.removeItem('riftline.speed'); } catch (e) { /* 무시 */ }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', removeOldUI);
else removeOldUI();
