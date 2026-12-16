// 화면 위 가운데 '아이템 바'(아이템 5칸 + 니트로 + 드리프트) · 아이템 도감 · 게임 중 조작법(❔ / H)
import { ITEM_DEFS, MAX_ITEMS } from './items.js';

export const CONTROLS_HTML = '<div class="ctl-grid">'
  + '<div><kbd>W</kbd><kbd>↑</kbd><span>앞으로</span></div>'
  + '<div><kbd>S</kbd><kbd>↓</kbd><span>브레이크 · 멈춘 뒤 누르면 뒤로</span></div>'
  + '<div><kbd>A</kbd><kbd>D</kbd><span>방향 바꾸기 (←→도 돼요)</span></div>'
  + '<div><kbd>Space</kbd><span>점프 · <b>꾹</b> 누르면 더 높이!</span></div>'
  + '<div><kbd>Q</kbd>+방향<span>🌀 드리프트 → 🔥 니트로 충전</span></div>'
  + '<div><kbd>F</kbd><span>🔥 니트로: 2초 슈퍼 가속</span></div>'
  + '<div><kbd>C</kbd><span>🎁 고른 아이템 쓰기 (칸을 클릭해도 돼요)</span></div>'
  + '<div><kbd>X</kbd><span>🎁 쓸 아이템 고르기 (최대 5개 보관)</span></div>'
  + '<div><kbd>E</kbd>/클릭<span>🪢 와이어 · 50m 안의 고리만 (톡=자동, 꾹=스윙)</span></div>'
  + '<div>🖱 드래그<span>시점 360° 돌리기 · 휠 확대</span></div>'
  + '<div><kbd>Space</kbd> 연타<span>❄ 유령에게 잡혀 얼었을 때 얼음 깨기</span></div>'
  + '<div><kbd>R</kbd><span>체크포인트로 복귀</span></div>'
  + '<div><kbd>1</kbd>~<kbd>4</kbd><span>🏮 중국어 퀴즈 답 고르기</span></div>'
  + '<div><kbd>Enter</kbd> <kbd>Esc</kbd><span>일시정지 · 끝내기</span></div>'
  + '<div><kbd>H</kbd> ❔<span>이 조작법 보기</span></div>'
  + '<div><kbd>M</kbd><span>소리 켜기/끄기</span></div>'
  + '</div>'
  + '<p class="ctl-tip">🐢 처음엔 천천히! 청록 부스터 패드 · 🔥니트로 · 🚀아이템을 써야 빨라져요</p>'
  + '<p class="ctl-tip">📱 모바일: 왼쪽 조이스틱 · 오른쪽 버튼 · 화면 위 아이템 칸을 터치하면 바로 사용 · 화면 오른쪽을 끌면 시점 회전</p>';

let guide = '<div class="item-guide">';
for (const d of Object.values(ITEM_DEFS)) {
  guide += '<div><span class="ig-icon">' + d.icon + '</span><span><b>' + d.name + '</b><br>' + d.desc + '<br><i>👉 ' + d.tip + '</i></span></div>';
}
guide += '</div><p class="ctl-tip">❓ 길 위의 무지개 상자를 지나가면 아이템이 생겨요. 5개까지 모았다가 필요할 때 쓰세요!</p>';
export const ITEM_GUIDE_HTML = guide;

const CSS = ''
  + '#hud #compass, #hud #nitroBox, #hud #itemBox { display: none !important; }'
  + '#hud #invBar { display: flex; gap: 14px; align-items: flex-start; justify-content: center; flex-wrap: wrap; padding: 6px 12px; border-color: #ffd24a; max-width: 100%; }'
  + '.inv-sec { display: flex; flex-direction: column; align-items: center; gap: 3px; }'
  + '.inv-title { font-family: "Jua", sans-serif; font-size: 12px; color: #ffd9a8; white-space: nowrap; }'
  + '.inv-slots { display: flex; gap: 4px; }'
  + '.inv-slot { width: 42px; height: 42px; border-radius: 10px; border: 2px dashed rgba(255,255,255,.25); background: rgba(255,255,255,.06); font-size: 24px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #fff; padding: 0; pointer-events: auto; transition: transform .1s; }'
  + '.inv-slot.has { border-style: solid; border-color: rgba(255,210,74,.55); }'
  + '.inv-slot.sel { border-color: #ffd24a; box-shadow: 0 0 12px rgba(255,210,74,.85); background: rgba(255,210,74,.22); transform: scale(1.1); }'
  + '.inv-slot.pop { animation: slotPop .4s; }'
  + '#invDesc { font-family: "Jua", sans-serif; font-size: 12px; color: #fff2b8; max-width: 300px; text-align: center; min-height: 16px; }'
  + '#invNitro { font-size: 22px; letter-spacing: 1px; min-height: 26px; }'
  + '#invNitro .off { opacity: .2; filter: grayscale(1); }'
  + '.inv-gauge { width: 112px; height: 9px; border-radius: 5px; background: rgba(255,255,255,.14); overflow: hidden; }'
  + '.inv-gauge i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #ff9a3c, #ff3a6a); }'
  + '.inv-gauge.drift i { background: linear-gradient(90deg, #5ff6ff, #ffd24a, #ff3a6a); }'
  + '.inv-sub { font-family: "Jua", sans-serif; font-size: 11px; color: #cfc8ef; white-space: nowrap; }'
  + '.inv-sub.on { color: #5ff6ff; }'
  + 'body.touch #hud .inv-slot { width: 34px; height: 34px; font-size: 19px; }'
  + 'body.touch #invDesc, body.touch .inv-sub { display: none; }'
  + '#lock.far { border-color: #8a8a9a; box-shadow: none; opacity: .75; }'
  + '#lock.far span { background: #6a6a7a; color: #fff; }'
  + 'body #hud #itemPop { left: 14px; top: 50%; transform: translateY(-50%); width: 260px; min-width: 0; max-width: 70vw; text-align: left; padding: 10px 14px; border-radius: 16px; }'
  + 'body #hud #itemPop.show { display: grid; grid-template-columns: 54px 1fr; column-gap: 10px; align-items: center; animation: ipSlide .25s ease-out; }'
  + 'body #hud #itemPop .ip-icon { font-size: 44px; grid-row: 1 / span 3; text-align: center; }'
  + 'body #hud #itemPop .ip-name { font-size: 18px; }'
  + 'body #hud #itemPop .ip-desc { font-size: 13px; margin: 0; }'
  + 'body #hud #itemPop .ip-key { font-size: 13px; }'
  + 'body #hud #itemPop .ip-key small { font-size: 12px; }'
  + '@keyframes ipSlide { from { opacity: 0; transform: translate(-24px, -50%); } to { opacity: 1; transform: translateY(-50%); } }'
  + 'body.touch #hud #itemPop { top: 42%; width: 220px; }'
  + '#pause .panel { width: min(780px, 94vw); }'
  + '#pauseHelp { margin-top: 14px; text-align: left; border-top: 1px solid rgba(255,255,255,.15); padding-top: 10px; }'
  + '#pauseHelp h3, #helpCard h3 { margin: 10px 0 8px; color: #ffd9a8; }'
  + '.ctl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 6px 14px; }'
  + '.ctl-grid > div { display: flex; align-items: center; gap: 6px; background: rgba(255,255,255,.07); border-radius: 10px; padding: 6px 10px; font-size: 14px; }'
  + '.ctl-grid span { flex: 1; }'
  + '.ctl-tip { font-size: 13px; color: #cfc8ef; margin: 8px 0 0; }'
  + '.item-guide { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 6px 12px; }'
  + '.item-guide > div { display: flex; gap: 8px; align-items: flex-start; background: rgba(255,210,74,.08); border-radius: 10px; padding: 6px 10px; font-size: 13px; line-height: 1.45; }'
  + '.item-guide .ig-icon { font-size: 26px; line-height: 1.1; }'
  + '.item-guide b { font-family: "Jua", sans-serif; font-weight: 400; color: #ffd24a; font-size: 15px; }'
  + '.item-guide i { color: #9ffff3; font-style: normal; }'
  + '#helpCard { position: fixed; right: 14px; top: 300px; width: 340px; max-height: calc(100vh - 320px); overflow-y: auto; z-index: 16; display: none; background: rgba(12,10,32,.95); border: 2px solid #5ff6ff; border-radius: 16px; padding: 10px 12px; }'
  + '#helpCard.show { display: block; }'
  + '#helpCard .hc-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-family: "Jua", sans-serif; font-size: 18px; }'
  + '#helpCard .ctl-grid, #helpCard .item-guide { grid-template-columns: 1fr; }';

export function setupHudExtra(h) {
  const st = document.createElement('style');
  st.id = 'hudExtraCss';
  st.textContent = CSS;
  document.head.appendChild(st);

  // ❔ 조작법 버튼
  const btns = document.getElementById('hudBtns');
  if (btns && !document.getElementById('hbHelp')) {
    const b = document.createElement('button');
    b.className = 'hbtn'; b.id = 'hbHelp'; b.title = '조작법 · 아이템 도감 (H)'; b.textContent = '❔';
    b.addEventListener('click', () => h.onHelp());
    btns.appendChild(b);
  }

  // 화면 위 가운데: 아이템 바 (예전 나침반 자리)
  const tc = document.getElementById('hudTC');
  const bar = document.createElement('div');
  bar.id = 'invBar'; bar.className = 'hcard';
  let slotsHtml = '';
  for (let i = 0; i < MAX_ITEMS; i++) slotsHtml += '<button class="inv-slot" tabindex="-1" data-i="' + i + '"></button>';
  bar.innerHTML = '<div class="inv-sec"><div class="inv-title" id="invTitle">🎁 아이템 (최대 ' + MAX_ITEMS + '개) · <kbd>C</kbd> 쓰기 · <kbd>X</kbd> 고르기</div>'
    + '<div class="inv-slots">' + slotsHtml + '</div><div id="invDesc"></div></div>'
    + '<div class="inv-sec"><div class="inv-title">🔥 니트로 <kbd>F</kbd> (2초 가속)</div><div id="invNitro"></div>'
    + '<div class="inv-gauge" id="invGauge"><i></i></div><div class="inv-sub" id="invSub">🌀 드리프트 <kbd>Q</kbd>로 충전</div></div>';
  const cp = document.getElementById('cpBar');
  if (tc) { if (cp && cp.parentNode === tc) cp.after(bar); else tc.prepend(bar); }
  const slots = Array.from(bar.querySelectorAll('.inv-slot'));
  slots.forEach((s) => {
    s.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); h.onUseItem(Number(s.dataset.i)); s.blur(); });
    s.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  const descEl = document.getElementById('invDesc');
  const nitroEl = document.getElementById('invNitro');
  const gaugeEl = document.getElementById('invGauge');
  const subEl = document.getElementById('invSub');
  const titleEl = document.getElementById('invTitle');

  // 일시정지 화면: 조작법 + 아이템 도감
  const pp = document.querySelector('#pause .panel');
  if (pp && !document.getElementById('pauseHelp')) {
    const d = document.createElement('div');
    d.id = 'pauseHelp';
    d.innerHTML = '<h3>🎮 조작법</h3>' + CONTROLS_HTML + '<h3>🎁 아이템 도감</h3>' + ITEM_GUIDE_HTML;
    pp.appendChild(d);
  }

  // 온라인 대전용 조작법 카드
  const card = document.createElement('div');
  card.id = 'helpCard';
  card.innerHTML = '<div class="hc-head"><b>🎮 조작법</b><button class="btn" id="helpCardClose">닫기 ✕</button></div>' + CONTROLS_HTML + '<h3>🎁 아이템 도감</h3>' + ITEM_GUIDE_HTML;
  document.body.appendChild(card);
  document.getElementById('helpCardClose').addEventListener('click', () => card.classList.remove('show'));

  // 메뉴의 '조작법 · 규칙' 창에도 새 기능 + 아이템 도감
  const keys = document.querySelector('#helpPanel ul.keys');
  if (keys && !document.getElementById('newTip')) {
    keys.insertAdjacentHTML('afterbegin', '<li id="newTip">⭐ <b>새 기능</b>: <kbd>Space</kbd> <b>꾹</b> = 높이 점프 · 아이템 <b>5개</b>까지 모으고 <kbd>X</kbd>로 골라 <kbd>C</kbd>로 사용 · 고리는 <b>50m 안</b>에서만 걸려요 · 유령에게 얼면 <kbd>Space</kbd> 연타 · 게임 중 <kbd>H</kbd>/❔로 조작법 보기</li>');
    keys.insertAdjacentHTML('afterend', '<h3>🎁 아이템 도감</h3>' + ITEM_GUIDE_HTML);
  }

  let lastSig = '';
  return {
    toggleCard() { card.classList.toggle('show'); },
    hideCard() { card.classList.remove('show'); },
    // s = { items: [...], sel, nitro, nitroMax, gauge(0~1), drifting, touch }
    renderInv(s) {
      const sig = s.items.join(',') + '|' + s.sel + '|' + s.nitro + '/' + s.nitroMax + '|' + Math.round(s.gauge * 40) + '|' + (s.drifting ? 1 : 0) + '|' + (s.touch ? 1 : 0);
      if (sig === lastSig) return;
      lastSig = sig;
      slots.forEach((el, i) => {
        const id = s.items[i];
        el.textContent = id ? ITEM_DEFS[id].icon : '';
        el.classList.toggle('has', !!id);
        el.classList.toggle('sel', !!id && i === s.sel);
        el.title = id ? ITEM_DEFS[id].name + ' — ' + ITEM_DEFS[id].desc + ' (누르면 사용)' : '빈 칸 — ❓무지개 상자를 지나가면 아이템이 생겨요';
      });
      const cur = s.items[s.sel];
      descEl.textContent = cur ? ITEM_DEFS[cur].icon + ' ' + ITEM_DEFS[cur].name + ': ' + ITEM_DEFS[cur].desc : '❓무지개 상자를 지나가면 아이템이 생겨요';
      titleEl.innerHTML = s.touch ? '🎁 아이템 (칸을 터치해서 사용)' : '🎁 아이템 (최대 ' + MAX_ITEMS + '개) · <kbd>C</kbd> 쓰기 · <kbd>X</kbd> 고르기';
      nitroEl.innerHTML = '🔥'.repeat(s.nitro) + '<span class="off">' + '🔥'.repeat(Math.max(0, s.nitroMax - s.nitro)) + '</span>';
      gaugeEl.firstElementChild.style.width = Math.max(0, Math.min(1, s.gauge)) * 100 + '%';
      gaugeEl.classList.toggle('drift', !!s.drifting);
      subEl.classList.toggle('on', !!s.drifting);
      subEl.innerHTML = s.drifting ? '🌀 드리프트 중! 게이지 충전 중…' : '🌀 드리프트 <kbd>Q</kbd>로 충전';
    },
    popSlot(i) {
      const el = slots[i]; if (!el) return;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    },
  };
}
