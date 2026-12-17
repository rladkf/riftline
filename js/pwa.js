// 📲 앱으로 설치하기 (PWA)
// 크롬·엣지는 컴퓨터에 '앱'으로 설치한 사이트에서는 클릭 없이도 소리를 바로 내 준다.
// → 수업용 컴퓨터에 한 번 설치해 두면, 아이콘으로 열자마자 첫 화면 음악이 흘러나온다.
import { notice } from './admin.js?v=12';

const isApp = () => (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: minimal-ui)').matches)) || navigator.standalone === true;
let deferred = null;
const $ = (id) => document.getElementById(id);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('서비스 워커 등록 실패', e));
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; update(); });
window.addEventListener('appinstalled', () => {
  deferred = null; update();
  notice('설치 완료!', '이제 <b>바탕화면</b>이나 <b>시작 메뉴</b>의 🗼 <b>리프트라인</b> 아이콘으로 열면<br>클릭하지 않아도 음악이 바로 흘러나와요. 🎵', { icon: '📲' });
});

function update() {
  const app = isApp();
  document.body.classList.toggle('pwa-app', app);
  for (const id of ['btnInstall', 'btnInstallLogin']) { const b = $(id); if (b) b.hidden = app; }
  const chip = $('musicChip');
  if (chip) chip.textContent = app ? '🎵 화면을 한 번 누르면 노을항 테마 음악이 흘러나와요' : '🎵 화면을 한 번 누르면 음악이 흘러나와요 · 📲 앱으로 설치하면 바로 나와요';
}

async function install() {
  if (isApp()) { notice('이미 앱으로 열려 있어요', '지금 리프트라인 앱으로 실행 중이에요. 🎵', { icon: '📲' }); return; }
  if (deferred) {
    const ev = deferred; deferred = null;
    try { ev.prompt(); await ev.userChoice; } catch (e) { howTo(); }
    update(); return;
  }
  howTo();
}
function howTo() {
  notice('앱으로 설치하는 방법',
    '<b>크롬</b>: 주소창 오른쪽 끝의 <b>설치 아이콘</b>(화면에 화살표 모양)을 누르거나,<br>오른쪽 위 <b>⋮</b> 메뉴에서 <b>설치</b>가 들어간 항목(리프트라인 설치)을 눌러요.<br><br>'
    + '<b>엣지</b>: 오른쪽 위 <b>⋯</b> → <b>앱</b> → <b>이 사이트를 앱으로 설치</b><br><br>'
    + '이미 설치했다면 바탕화면·시작 메뉴의 🗼 <b>리프트라인</b> 아이콘으로 열어 주세요.<br>'
    + '<small>메뉴 이름은 브라우저 버전에 따라 조금 달라요 · 사파리·파이어폭스는 앱 설치를 지원하지 않아요</small>',
    { icon: '📲' });
}

for (const id of ['btnInstall', 'btnInstallLogin']) { const b = $(id); if (b) b.addEventListener('click', install); }
if (window.matchMedia) matchMedia('(display-mode: standalone)').addEventListener('change', update);
update();
