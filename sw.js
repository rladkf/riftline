// 📲 앱 설치용 서비스 워커
// 파일을 저장(캐시)하지 않아요 → 게임을 고쳐 올리면 앱에서도 바로 새 파일이 나와요.
// 인터넷이 끊겼을 때만 빈 화면 대신 안내를 보여 줘요.
const OFFLINE = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>리프트라인</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#1d2350;color:#fff;font-family:"Malgun Gothic",sans-serif;text-align:center}
.c{padding:28px 32px;border-radius:22px;background:rgba(22,20,48,.95);border:2px solid #ffd24a}h1{font-size:26px;margin:6px 0}p{line-height:1.7}button{font-size:17px;padding:10px 20px;border-radius:12px;border:none;background:#5ff6ff;cursor:pointer}</style></head>
<body><div class="c"><div style="font-size:54px">🗼📡</div><h1>인터넷 연결이 필요해요</h1><p>리프트라인은 인터넷에 연결되어 있어야 달릴 수 있어요.<br>연결을 확인한 뒤 다시 열어 주세요.</p><button onclick="location.reload()">↻ 다시 열기</button></div></body></html>`;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;   // 게임 파일·서버 통신은 손대지 않는다
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
