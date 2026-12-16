# RIFTLINE 리프트라인 — 등대 수호대의 모험

인천 바닷가 마을 '노을항'의 꺼진 등대를 되살리는 3인칭 3D 액션 레이싱 게임 (Three.js).
폭풍에 흩어진 ✨등불 조각을 모아 등대 옥상에 착지하면 불이 다시 켜집니다.

## 실행
- 내 컴퓨터: `게임실행.bat` → `http://localhost:8080`
- 인터넷: GitHub Pages 주소로 접속 (모바일도 가능)

## 모드
- 🗺 스테이지 60단계 (노을 · 🏮차이나타운 · 한낮 · 안개 · 밤 · 폭풍)
- ⏱ 기록전 (전체 랭킹 TOP 20) · 🌊 끝없는 파도 (무한 모드) · 🤖 컴퓨터 대전 · 🌐 온라인 대전

## 조작
| 키 | 동작 |
|---|---|
| W/↑ · S/↓ | 앞으로 · 브레이크/뒤로 |
| A/D · ←/→ | 방향 |
| Space | 점프 (토토 2단 점프) |
| Q (누른 채 방향) | 드리프트 → 니트로 충전 |
| F | 니트로 |
| C | 아이템 |
| E / 클릭 | 와이어 (톡=자동, 꾹=직접 스윙) |
| 마우스 드래그 · 휠 | 시점 360° · 확대 |
| 1~4 | 차이나타운 중국어 퀴즈 |
| Enter / Esc / R / M | 일시정지 / 끝내기 / 체크포인트 / 소리 |

모바일: 왼쪽 조이스틱 + 오른쪽 버튼, 화면 오른쪽 드래그로 시점 회전

## 온라인 (선택)
`js/firebase-config.js`에 Firebase Realtime Database 설정을 넣으면 온라인 대전 · 전체 랭킹 · 기기 간 이어하기가 켜집니다.

## 구성
- `js/main.js` 상태·입력·카메라·규칙·HUD·온라인 연결
- `js/player.js` 물리(진자 와이어·드리프트·니트로) · `js/characters.js` 캐릭터 7종
- `js/stages.js` 60단계 · `js/extras.js` 배·아이템·루트 관문 데이터
- `js/world.js` + `js/world-ext.js` 월드 · `js/chinatown.js` 차이나타운·중국어 퀴즈
- `js/items.js` 아이템 · `js/chaser.js` 먹구름 유령 · `js/bots.js` 컴퓨터 라이벌
- `js/tutorial.js` 이야기 튜토리얼 · `js/touch.js` 모바일 · `js/compass.js` 나침반
- `js/net.js` 온라인 · `js/save.js` 저장 · `js/audio.js` 효과음·음악

## 크레딧
- 3D 마을 에셋: KayKit Medieval Hexagon Pack — Kay Lousberg (CC0)
- 괴수·캐릭터·음악·효과음은 코드로 직접 생성
