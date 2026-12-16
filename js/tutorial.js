// 1. 이야기 튜토리얼 — 루피가 '너(주인공)'에게 말을 거는 방식, 다음 ▶ 버튼으로 한 장면씩
// 버튼을 눌러 열 때만 나타나고, 열려 있는 동안만 배경음악이 흐른다.
import { Save } from './save.js?v=6';

const BG = {
  sunset: 'linear-gradient(180deg, #2c3270 0%, #b4577a 55%, #ffa45e 100%)',
  storm: 'linear-gradient(180deg, #11151c 0%, #2a3139 60%, #46525c 100%)',
  gold: 'linear-gradient(180deg, #3a2a5a 0%, #c46a4a 55%, #ffd36a 100%)',
  sea: 'linear-gradient(180deg, #1f5fc8 0%, #5aa6f5 50%, #10a7b8 100%)',
  red: 'linear-gradient(180deg, #4a0a14 0%, #b3141f 55%, #ffb25a 100%)',
  ghost: 'linear-gradient(180deg, #0a0614 0%, #2a1838 60%, #5a2a6a 100%)',
  night: 'linear-gradient(180deg, #02040c 0%, #0a1430 60%, #23365e 100%)',
  bright: 'linear-gradient(180deg, #ffb35c 0%, #ff6a7a 60%, #8a5aff 100%)',
};
const K = (k) => '<kbd>' + k + '</kbd>';

const STEPS = [
  {
    art: '🌅⚓🏘️', bg: 'sunset', face: '🧒', who: '루피',
    text: '안녕! 나는 <b>루피</b>야. 여기는 인천 바닷가 마을 <span class="hl2">노을항</span>이야. 바다 냄새 좋지? 😊',
    tip: '▶ <b>다음</b> 버튼이나 ' + K('Enter') + '를 누르면 이야기가 넘어가요. 글자를 누르면 바로 다 보여요.',
  },
  {
    art: '⛈️🗼💥', bg: 'storm', face: '🧒', who: '루피',
    text: '그런데 어젯밤… 엄청난 폭풍이 몰아쳐서 우리 마을을 지켜 주던 <b>등대 불이 꺼져 버렸어!</b> 이대로면 밤에 배들이 길을 잃을 거야… 😢',
    tip: '',
  },
  {
    art: '✨💎✨', bg: 'gold', face: '🧒', who: '루피',
    text: '등대 불빛이 부서지면서 <b>✨ 등불 조각</b>이 항구 곳곳에 흩어졌대. 조각을 모두 모아서 <b>등대 옥상</b>에 착지하면 불을 다시 켤 수 있어!',
    tip: '노란 빛기둥이 솟아 있는 반짝이는 별 모양이 등불 조각이에요.<br>스테이지에서는 <b>꼭 다 모아야</b> 불이 켜져요 · 기록전·대전에서는 보너스 조각 = 🔥니트로 +1 · 화면 왼쪽 위 ✨카드에서 개수를 확인해요',
  },
  {
    art: '🛡️🧒🐱🐰🐻', bg: 'sunset', face: '🧒', who: '루피',
    text: '그래서 오늘부터 <b>너</b>는 노을항을 지키는 <span class="hl2">등대 수호대</span>야! 친구들도 같이 갈 거야. 메뉴의 <b>🧸 캐릭터 고르기</b>에서 함께 달릴 친구를 골라 봐.',
    tip: '🧒루피 골고루 · 🐱냥냥 드리프트 · 🐰토토 2단 점프 · 🐻곰돌 밀치기 · 🐧펭이 물수제비 · 🐼빵빵 와이어 · 🤖볼트 니트로',
  },
  {
    art: '🛹💨', bg: 'sea', face: '🧒', who: '루피',
    text: '우선 내 <b>제트보드</b> 타는 법부터 알려 줄게! 처음엔 천천히 달리니까 걱정 마.',
    tip: K('W') + '/' + K('↑') + ' 앞으로 · ' + K('S') + '/' + K('↓') + ' 브레이크 (멈춘 뒤 누르면 <b>뒤로</b>)<br>'
      + K('A') + K('D') + ' 또는 ' + K('←') + K('→') + ' 방향 바꾸기 · ' + K('Space') + ' 점프 (<b>꾹</b> 누르면 더 높이!)<br>'
      + '🖱 화면을 <b>드래그</b>하면 시점이 360° 돌아가요 · 휠로 확대/축소<br>📱 휴대폰: 왼쪽 조이스틱 + 오른쪽 버튼',
  },
  {
    art: '🦎🌊', bg: 'sea', face: '🧒', who: '루피',
    text: '바다 한가운데엔 거대한 바다도마뱀 <b>두둥</b>이 살아. 걱정 마, 착한 친구야! <span class="hl2">청록색 등비늘</span> 위로는 달려도 돼.',
    tip: '⚠ 두둥이 숨을 크게 들이쉬면 곧 잠수해요 → 등에서 내려와요!<br>⚠ 꼬리 비늘이 일어서면 꼬리 끝에서 Space → <b>꼬리 캐터펄트</b>로 크레인까지 슝!',
  },
  {
    art: '🟡🪢', bg: 'gold', face: '🧒', who: '루피',
    text: '하늘에 떠 있는 <b>노란 고리</b>에 가까이 가면 ' + K('E') + '(또는 클릭)! 와이어를 걸고 휙~ 날아갈 수 있어.',
    tip: '고리는 <b>50m 안</b>에서만 걸려요 — 노란 표시에 거리가 나오고, 너무 멀면 회색 🚫 표시가 떠요<br>'
      + '<b>톡</b> 누르면 바닥의 청록 원으로 자동 착지 · <b>꾹</b> 누르면 직접 스윙(A/D 방향, W 흔들기) → 떼면 발사!',
  },
  {
    art: '🏎️🔥', bg: 'bright', face: '🧒', who: '루피',
    text: '더 빨리 달리고 싶어? 코너에서 ' + K('Q') + '를 누른 채 방향키를 꺾으면 <b>🌀 드리프트</b>! 게이지가 차면 <b>🔥 니트로</b>가 생기고, ' + K('Tab') + '으로 쓰면 2초 동안 슝~!',
    tip: '🐢 처음엔 천천히 달려요. <b>청록 부스터 패드 · 🔥니트로 · 🚀아이템</b>을 쓸수록 훨씬 빨라져요!<br>니트로와 드리프트 게이지는 화면 위 가운데 아이템 바 오른쪽에 있어요.',
  },
  {
    art: '❓🎁', bg: 'bright', face: '🧒', who: '루피',
    text: '길에 떠 있는 <b>❓ 무지개 상자</b>는 <b>아이템 상자</b>야! 그냥 지나가기만 하면 아이템이 생겨. <b>5개</b>까지 모았다가 필요할 때 쓰면 돼.',
    tip: '화면 위 가운데 <b>🎁 아이템 바</b>: ' + K('F') + '로 고르고 ' + K('G') + '로 쓰기 · 칸을 직접 클릭(터치)해도 바로 사용<br>'
      + '고른 아이템의 설명이 바로 아래에 나와요 · ' + K('H') + '를 누르면 <b>아이템 도감</b>도 볼 수 있어요',
  },
  {
    art: '🏮🥟🐉', bg: 'red', face: '🐼', who: '빵빵',
    text: '니하오~! 난 차이나타운 판다 <b>빵빵</b>이야. 인천 <span class="hl2">차이나타운</span>을 지날 땐 상인들이 <b>중국어</b>로 말을 걸 거야!',
    tip: '발음(한어병음)과 목소리를 듣고 뜻을 ' + K('1') + '~' + K('4') + ' 중에서 골라요 · 맞히면 🚀부스터, 틀리면 🥶 5초 꽁꽁!<br>'
      + '🍜 <b>짜장 파워</b> 아이템은 차이나타운에서만 나와요 · 굴러오는 🥯 공갈빵도 조심!',
  },
  {
    art: '👻☁️', bg: 'ghost', face: '🧒', who: '루피',
    text: '그리고… 조심해. 폭풍이 남긴 <b>먹구름 유령</b>이 가끔 나타나서 우리가 지나간 길을 따라올 거야. 잡히면 꽁꽁 얼어붙어! 😱',
    tip: '얼었을 때 ' + K('Space') + '를 <b>연타</b>하면 얼음을 깨고 빨리 탈출해요!<br>유령은 잠깐 쫓아오다 사라져요 · 👻 거리 표시가 빨개지면 니트로로 도망쳐요',
  },
  {
    art: '🦆🚤⛵🚢', bg: 'sea', face: '🧒', who: '루피',
    text: '앗, 바다에 빠질 것 같으면? 바다 위에 떠 있는 <b>오리배·뗏목·어선·요트·유람선</b>에 착지하면 안전해!',
    tip: '빠지면 3초 뒤 마지막 관문에서 다시 출발해요 · 어려운 스테이지는 빠질 수 있는 횟수가 정해져 있어요<br>'
      + '한 번도 안 빠지고 완주하면 💧<b>보송보송 배지</b>! · 막히면 화면 왼쪽 위 <b>↻ 다시 시작</b>',
  },
  {
    art: '🗺️🗼', bg: 'night', face: '🧒', who: '루피',
    text: '길을 잃으면 <b>오른쪽 위 지도</b>를 봐! 내 위치가 화살표로, 다음 목표는 주황 동그라미로 나오고 <b>동·서·남·북</b>도 표시돼 있어.',
    tip: '다음 목표에는 하늘까지 솟은 <b>빛기둥</b>이 서 있어요 · 초록 고리 관문에는 <b>번호</b>가 있어요<br>🛣 코스마다 길이 달라요: 클래식 · 서쪽 해안길 · 동쪽 징검다리 · 지그재그 항구 · 바다 한 바퀴 → 마지막은 언제나 <b>등대 옥상 착지!</b>',
  },
  {
    art: '🗼✨🎉', bg: 'bright', face: '🧒', who: '루피',
    text: '자, 준비됐지? 우리 함께 노을항의 불빛을 되찾으러 가자! <b>등대 수호대, 출발~!</b> 🚀',
    tip: '🗺 스테이지 60단계 · ⏱ 기록전(전체 랭킹 TOP 20) · 🌊 끝없는 파도 · 🤖 컴퓨터 대전 · 🌐 온라인 대전<br>게임 중 조작법이 생각 안 나면 ' + K('H') + ' 또는 ❔ 버튼!',
  },
];

export class Tutorial {
  constructor(sfx) {
    this.sfx = sfx;
    this.i = 0;
    this.isOpen = false;
    this.onClose = null;
    this.typing = false;
    this.typer = 0;
    this.finishType = () => { this.typing = false; };
    const $ = (id) => document.getElementById(id);
    this.el = {
      root: $('tutorial'), scene: $('tutScene'), art: $('tutArt'), step: $('tutStep'), face: $('tutFace'),
      who: $('tutWho'), text: $('tutText'), tip: $('tutTip'), dots: $('tutDots'),
      prev: $('tutPrev'), next: $('tutNext'), skip: $('tutSkip'),
    };
    this.el.next.addEventListener('click', () => this.next());
    this.el.prev.addEventListener('click', () => this.prev());
    this.el.skip.addEventListener('click', () => this.close());
    this.el.text.addEventListener('click', () => { if (this.typing) this.finishType(); });
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); this.next(); }
      else if (e.code === 'ArrowLeft') this.prev();
      else if (e.code === 'Escape') this.close();
    }, true);
  }

  open() {
    this.i = 0;
    this.isOpen = true;
    const r = this.el.root;
    r.classList.add('show');
    r.style.display = 'flex';
    r.style.zIndex = '9999';
    this.sfx.init();
    this.sfx.startMusic();
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    clearInterval(this.typer);
    this.typing = false;
    const r = this.el.root;
    r.classList.remove('show');
    r.style.display = 'none';
    this.sfx.stopMusic();
    Save.markTutorial();
    if (this.onClose) this.onClose();
  }

  next() {
    if (this.typing) { this.finishType(); return; }
    if (this.i < STEPS.length - 1) { this.i++; this.sfx.click(); this.render(); }
    else this.close();
  }

  prev() {
    if (this.i > 0) { this.i--; this.sfx.click(); this.render(); }
  }

  render() {
    const s = STEPS[this.i];
    const e = this.el;
    e.scene.style.background = BG[s.bg] || BG.sunset;
    e.art.textContent = s.art;
    e.face.textContent = s.face;
    e.who.textContent = s.who;
    e.step.textContent = (this.i + 1) + ' / ' + STEPS.length;
    e.tip.innerHTML = s.tip || '';
    let dots = '';
    for (let k = 0; k < STEPS.length; k++) dots += '<i class="' + (k === this.i ? 'on' : '') + '"></i>';
    e.dots.innerHTML = dots;
    e.prev.disabled = this.i === 0;
    e.prev.style.opacity = this.i === 0 ? 0.4 : 1;
    e.next.textContent = this.i === STEPS.length - 1 ? '출발! 🚀' : '다음 ▶';
    this.type(s.text);
  }

  type(html) {
    clearInterval(this.typer);
    const el = this.el.text;
    el.innerHTML = html;
    const nodes = [];
    const walk = (n) => {
      for (const c of Array.from(n.childNodes)) {
        if (c.nodeType === 3) { nodes.push({ node: c, chars: Array.from(c.textContent) }); c.textContent = ''; }
        else walk(c);
      }
    };
    walk(el);
    let ni = 0;
    let ci = 0;
    this.typing = true;
    this.finishType = () => {
      clearInterval(this.typer);
      for (const n of nodes) n.node.textContent = n.chars.join('');
      this.typing = false;
    };
    this.typer = setInterval(() => {
      for (let k = 0; k < 2; k++) {
        if (ni >= nodes.length) { this.finishType(); return; }
        const n = nodes[ni];
        ci++;
        n.node.textContent = n.chars.slice(0, ci).join('');
        if (ci >= n.chars.length) { ni++; ci = 0; }
      }
    }, 30);
  }
}
