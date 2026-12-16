// 4. 인천 차이나타운 — 패루(문), 홍등, 가게, 하늘을 나는 용, 굴러오는 공갈빵, 중국어 퀴즈(한어병음 표시 + 음성)
import * as THREE from 'three';
import { makeTextSprite } from './world.js?v=12';
import { CT_ZONES, BUN_LANES } from './extras.js?v=12';
import { MERCHANT_KINDS, drawPortrait, buildMerchant, animateMerchant, buildChineseDecor } from './chinatown-plus.js?v=12';
import { DECK_Y } from './course.js?v=12';

// py: 화면에 보여 줄 한어병음 · hz: 음성으로 읽을 때만 쓰는 글자(화면에는 안 나옴) · ko: 뜻
export const PHRASES = [
  { py: 'Nǐ hǎo!', hz: '你好！', ko: '안녕하세요' },
  { py: 'Xièxie!', hz: '谢谢！', ko: '고마워요' },
  { py: 'Zàijiàn!', hz: '再见！', ko: '또 만나요(안녕히 가세요)' },
  { py: 'Duìbuqǐ!', hz: '对不起！', ko: '미안해요' },
  { py: 'Méi guānxi.', hz: '没关系。', ko: '괜찮아요' },
  { py: 'Hǎochī!', hz: '好吃！', ko: '맛있어요' },
  { py: 'Duōshao qián?', hz: '多少钱？', ko: '얼마예요?' },
  { py: 'Huānyíng guānglín!', hz: '欢迎光临！', ko: '어서 오세요' },
  { py: 'Jiāyóu!', hz: '加油！', ko: '힘내요! 파이팅!' },
  { py: 'Xiǎoxīn!', hz: '小心！', ko: '조심해요!' },
  { py: 'Kuài diǎnr!', hz: '快点儿！', ko: '빨리빨리!' },
  { py: 'Zǎoshang hǎo!', hz: '早上好！', ko: '좋은 아침이에요' },
  { py: "Wǎn'ān!", hz: '晚安！', ko: '잘 자요' },
  { py: 'Péngyou', hz: '朋友', ko: '친구' },
  { py: 'Lǎoshī hǎo!', hz: '老师好！', ko: '선생님, 안녕하세요' },
  { py: 'Wǒ è le.', hz: '我饿了。', ko: '배고파요' },
  { py: 'Hěn gāoxìng rènshi nǐ.', hz: '很高兴认识你。', ko: '만나서 반가워요' },
  { py: 'Shēngrì kuàilè!', hz: '生日快乐！', ko: '생일 축하해요' },
  { py: 'Bú kèqi.', hz: '不客气。', ko: '천만에요' },
  { py: 'Hǎojiǔ bú jiàn!', hz: '好久不见！', ko: '오랜만이에요' },
  { py: 'Zhájiàngmiàn', hz: '炸酱面', ko: '짜장면' },
  { py: 'Wǒ ài Rénchuān!', hz: '我爱仁川！', ko: '나는 인천을 사랑해요' },
  { py: 'Yī, èr, sān!', hz: '一、二、三！', ko: '하나, 둘, 셋!' },
  { py: 'Shì ma?', hz: '是吗？', ko: '정말요?' },
];
const MERCHANTS = MERCHANT_KINDS;
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const FONT = '500 64px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

function signTex(lines, w = 512, h = 128, bg = '#b3141f', fg = '#ffe39a') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e8b84a'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((l, i) => { g.font = `${i === 0 ? Math.round(h * 0.42 / Math.max(1, n * 0.75)) : Math.round(h * 0.22)}px "Jua", "Malgun Gothic", sans-serif`; g.fillText(l, w / 2, h * (i + 0.5) / n + (n > 1 ? (i === 0 ? 4 : -2) : 4)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Chinatown {
  constructor(scene, sfx) {
    this.scene = scene; this.sfx = sfx;
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.buildDecor();
    this.extra = buildChineseDecor(this.group);
    // 7. 퀴즈 상인: 얼굴 그림(캔버스) + 3D 캐릭터
    this.portraits = MERCHANTS.map((m) => drawPortrait(m));
    this.npcs = MERCHANTS.map((m) => { const g = buildMerchant(m); g.visible = false; scene.add(g); return g; });
    this.npc = null; this.npcBubble = null; this.npcT = 0;
    this.bunGroup = new THREE.Group(); this.bunGroup.visible = false; scene.add(this.bunGroup);
    this.buns = []; this.bunsOn = false; this.buildBuns();
    this.quiz = { open: false, enabled: false, cd: 3, count: 0, max: 5, t: 0, limit: 10, phrase: null, opts: [], answered: false, token: 0 };
    this.onResult = null;
    this.voice = null;
    if ('speechSynthesis' in window) { this.pickVoice(); speechSynthesis.onvoiceschanged = () => this.pickVoice(); }
    const $ = (id) => document.getElementById(id);
    this.ui = { box: $('quiz'), face: $('quizFace'), who: $('quizWho'), shop: $('quizShop'), py: $('quizPinyin'), opts: $('quizOpts'), timer: $('quizTimer'), replay: $('quizReplay') };
    this.ui.replay.addEventListener('click', () => { if (this.quiz.phrase) this.speak(this.quiz.phrase.hz); });
    this.ui.opts.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.answer(+b.dataset.i); });
  }

  setVisible(on) { this.group.visible = on; }

  // ---------- 장식 ----------
  buildDecor() {
    const G = this.group;
    const red = new THREE.MeshStandardMaterial({ color: 0xc81e2a, roughness: 0.6 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8b84a, roughness: 0.35, metalness: 0.6 });
    const green = new THREE.MeshStandardMaterial({ color: 0x1f6b4e, roughness: 0.6, flatShading: true });
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.8 });
    const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; G.add(m); return m; };
    // 패루 (차이나타운 입구 문) — 서쪽 부두 입구를 가로지른다
    const gz = -72, gx0 = -76, gx1 = -18, cx = (gx0 + gx1) / 2, span = gx1 - gx0;
    for (const x of [gx0, gx1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 16, 12), red); p.position.set(x, DECK_Y + 8, gz); p.castShadow = true; G.add(p);
      box(2.6, 1.2, 2.6, gold, x, DECK_Y + 0.6, gz);
    }
    box(span + 4, 1.4, 1.6, red, cx, DECK_Y + 13, gz);
    box(span + 2, 0.8, 1.2, gold, cx, DECK_Y + 11.6, gz);
    box(span + 10, 0.9, 5, green, cx, DECK_Y + 15.6, gz);
    box(span + 4, 0.7, 4, green, cx, DECK_Y + 17.4, gz);
    box(span + 6, 0.35, 0.5, gold, cx, DECK_Y + 18, gz);
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.6, 4), gold); c.position.set(cx + s * (span / 2 + 5), DECK_Y + 16.6, gz); c.rotation.z = -s * 0.9; G.add(c);
    }
    const tex = signTex(['인천 차이나타운', 'Zhōnghuá Jiē'], 1024, 280);
    const signMat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.6 });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(16, 4.4), signMat); front.position.set(cx, DECK_Y + 13, gz + 0.85); G.add(front);
    const back = front.clone(); back.position.z = gz - 0.85; back.rotation.y = Math.PI; G.add(back);

    // 홍등 줄 (길 위를 가로지름)
    const rows = []; for (let z = -100; z >= -380; z -= 35) rows.push(z);
    const per = 8, n = rows.length * per;
    const lanM = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 1.6, roughness: 0.5 });
    const lan = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 12, 10), lanM, n);
    const cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 10), gold, n * 2);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1.25, 1), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    let k = 0, kc = 0;
    for (const z of rows) {
      const a = [-74, DECK_Y + 10.5, z], b = [-20, DECK_Y + 10.5, z];
      const pts = [];
      for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] - 1.8 * 4 * t * (1 - t) + 0.6, z)); }
      G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x331a10 })));
      for (let i = 0; i < per; i++) {
        const t = (i + 0.5) / per; const y = a[1] - 1.8 * 4 * t * (1 - t);
        p.set(a[0] + (b[0] - a[0]) * t, y, z); m4.compose(p, q, sc); lan.setMatrixAt(k++, m4);
        p.set(p.x, y + 0.7, z); m4.compose(p, q, one); cap.setMatrixAt(kc++, m4);
        p.set(p.x, y - 0.7, z); m4.compose(p, q, one); cap.setMatrixAt(kc++, m4);
      }
    }
    G.add(lan, cap);

    // 가게들 (부두 서쪽 땅, 길을 바라봄)
    const shops = [['만두', 'jiǎozi'], ['짜장면', 'zhájiàngmiàn'], ['탕후루', 'tánghúlu'], ['월병', 'yuèbǐng'], ['찻집', 'chá']];
    [-115, -175, -235, -295, -355].forEach((z, i) => {
      box(3, 9, 13, red, -81.5, DECK_Y + 4.5, z);
      box(5.2, 0.25, 15.2, gold, -81, DECK_Y + 9.0, z);
      box(5, 0.8, 15, green, -81, DECK_Y + 9.4, z);
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.8, 4), gold); c.position.set(-79, DECK_Y + 9.8, z + s * 7.6); c.rotation.x = s * 0.9; G.add(c); }
      box(0.2, 3.5, 2.4, wood, -79.95, DECK_Y + 1.75, z);
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshStandardMaterial({ map: signTex(shops[i], 512, 128), emissive: 0x401010, roughness: 0.6 }));
      sm.position.set(-79.9, DECK_Y + 6.4, z); sm.rotation.y = Math.PI / 2; G.add(sm);
      for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), lanM); l.scale.set(1, 1.25, 1); l.position.set(-79.6, DECK_Y + 4.2, z + s * 2); G.add(l); }
    });

    // 하늘을 나는 용 (연)
    this.dragon = [];
    const dM = [new THREE.MeshStandardMaterial({ color: 0xe0242e, emissive: 0x500808, roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0xf2c14a, emissive: 0x4a3000, roughness: 0.4 })];
    for (let i = 0; i < 16; i++) {
      const r = i === 0 ? 1.6 : Math.max(0.55, 1.2 - i * 0.04);
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), dM[i === 0 ? 0 : i % 2]); s.castShadow = true; G.add(s); this.dragon.push(s);
    }
    const head = this.dragon[0];
    for (const sd of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.4, 6), dM[1]); horn.position.set(sd * 0.7, 1.3, 0.4); horn.rotation.x = 0.5; head.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffff80, emissiveIntensity: 1 })); eye.position.set(sd * 0.7, 0.5, -1.2); head.add(eye);
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 2.4, 4), dM[1]); wh.position.set(sd * 0.9, -0.2, -1.6); wh.rotation.z = sd * 1.2; head.add(wh);
    }
  }

  // ---------- 공갈빵 (굴러오는 방해물) ----------
  buildBuns() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xd9a45a, roughness: 0.7 });
    const top = new THREE.MeshStandardMaterial({ color: 0xf3d79a, roughness: 0.8 });
    const dark = new THREE.MeshBasicMaterial({ color: 0x2a1408 });
    for (const L of BUN_LANES) {
      const g = new THREE.Group();
      const body = new THREE.Group(); g.add(body);
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), mat); b.scale.set(1, 0.78, 1); b.castShadow = true; body.add(b);
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), top); t.position.y = 0.55; t.scale.set(1, 0.5, 1); body.add(t);
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), dark); e.position.set(s * 0.38, 0.25, 1.2); g.add(e); }
      const label = makeTextSprite('공갈빵!', { scale: 0.9, bg: 'rgba(120,60,10,0.75)', font: FONT }); label.position.y = 2.2; g.add(label);
      this.bunGroup.add(g);
      this.buns.push({ g, body, lane: L, x: L.x0 + Math.random() * (L.x1 - L.x0), dir: Math.random() < 0.5 ? -1 : 1, cd: 0, ph: Math.random() * 6 });
    }
  }
  setBuns(on) { this.bunsOn = on; this.bunGroup.visible = on; }

  // 반환: 플레이어와 부딪힌 공갈빵 (없으면 null)
  update(t, dt, player, playing) {
    if (this.group.visible) {
      const cz = -220 + Math.sin(t * 0.12) * 110;
      this.dragon.forEach((s, i) => {
        s.position.set(-48 + Math.sin(t * 0.8 - i * 0.45) * 9, DECK_Y + 28 + Math.sin(t * 1.3 - i * 0.5) * 2.2, cz + i * 2.4);
      });
      this.dragon[0].lookAt(this.dragon[1].position.x, this.dragon[0].position.y, this.dragon[1].position.z + 10);
      this.dragon[0].rotation.y += Math.PI;
      this.extra.update(t, dt);
    }
    if (this.npc && this.npc.visible) { this.npcT += dt; this.npc.scale.setScalar(Math.min(1, 0.05 + this.npcT * 4) * (this.npcScale || 1)); animateMerchant(this.npc, this.npcT); }
    if (this.quiz.open && !this.quiz.answered && playing) {
      this.quiz.t -= dt;
      this.ui.timer.style.width = Math.max(0, this.quiz.t / this.quiz.limit) * 100 + '%';
      if (this.quiz.t <= 0) this.answer(-1);
    }
    if (!this.bunsOn) return null;
    let hit = null;
    for (const b of this.buns) {
      if (playing) {
        b.x += b.dir * b.lane.speed * dt;
        if (b.x > b.lane.x1) { b.x = b.lane.x1; b.dir = -1; }
        if (b.x < b.lane.x0) { b.x = b.lane.x0; b.dir = 1; }
      }
      const y = DECK_Y + 1.0 + Math.abs(Math.sin(t * 3 + b.ph)) * 1.4;
      b.g.position.set(b.x, y, b.lane.z);
      b.g.rotation.y = b.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      b.body.rotation.x += b.lane.speed * dt / 1.3;
      if (b.cd > 0) b.cd -= dt;
      if (playing && player.state === 'ride' && b.cd <= 0) {
        const dx = player.pos.x - b.x, dz = player.pos.z - b.lane.z, dy = player.pos.y + 0.9 - y;
        if (dx * dx + dz * dz < 2.4 * 2.4 && Math.abs(dy) < 2.0) {
          b.cd = 1.2;
          if (player.bumpFrom(dx + b.dir * 2, dz || 0.1, 3.0, b.lane.speed)) hit = b;
        }
      }
    }
    return hit;
  }

  // ---------- 중국어 퀴즈 ----------
  pickVoice() {
    const vs = speechSynthesis.getVoices() || [];
    this.voice = vs.find((v) => /zh[-_]CN/i.test(v.lang)) || vs.find((v) => /^zh/i.test(v.lang)) || vs.find((v) => /chinese|中文/i.test(v.name)) || null;
  }
  speak(text) {
    if (!('speechSynthesis' in window) || this.sfx.muted) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN'; u.rate = 0.8; u.pitch = 1.05;
      if (this.voice) u.voice = this.voice;
      speechSynthesis.speak(u);
    } catch (e) { /* 음성 기능이 없는 브라우저 */ }
  }

  resetQuiz(enabled, endless = false) {
    const q = this.quiz;
    q.enabled = enabled; q.cd = 3.5; q.count = 0; q.max = endless ? Infinity : 5; q.cooldown = endless ? 15 : 11;
    this.closeQuiz(true);
  }
  inZone(p) { return CT_ZONES.some((Z) => p.x > Z.x0 && p.x < Z.x1 && p.z > Z.z0 && p.z < Z.z1); }

  // 차이나타운 거리·광장·산책로·방파제 위를 달리고 있으면 가끔 상인이 말을 건다
  tryTrigger(dt, player) {
    const q = this.quiz;
    if (!q.enabled || q.open || q.count >= q.max) return false;
    if (!this.inZone(player.pos)) return false;
    if (q.cd > 0) { q.cd -= dt; return false; }
    if (player.state !== 'ride' || !player.grounded || player.wire || player.freeze > 0 || player.assist > 0 || Math.abs(player.pos.y - DECK_Y) > 0.6) return false;
    this.openQuiz(player); return true;
  }

  // 7. 상인이 플레이어 앞에 실제로 나타나 마주 보고 말을 건다
  showNpc(idx, player, phrase) {
    this.hideNpc();
    const g = this.npcs[idx]; if (!g || !player) return;
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    // 퀴즈 창(화면 왼쪽 아래)에 가리지 않게 오른쪽 앞에 선다
    const x = player.pos.x + fx * 6.2 + rx * 3.2, z = player.pos.z + fz * 6.2 + rz * 3.2;
    g.position.set(x, player.pos.y, z);
    g.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z) + Math.PI;
    g.scale.setScalar(0.01); g.visible = true; this.npc = g; this.npcT = 0; this.npcScale = 1.35;
    const b = makeTextSprite('💬 ' + phrase.py, { scale: 1.3, bg: 'rgba(255,250,235,0.95)', color: '#7a1010', font: FONT });
    b.position.set(0, g.userData.kind === 'dragon' ? 3.9 : 3.2, 0); g.add(b); this.npcBubble = b;
  }
  hideNpc() {
    if (this.npc) { this.npc.visible = false; if (this.npcBubble) { this.npc.remove(this.npcBubble); this.npcBubble.material.map.dispose(); } }
    this.npc = null; this.npcBubble = null;
  }

  openQuiz(player) {
    const q = this.quiz;
    q.open = true; q.answered = false; q.t = q.limit; q.count++; q.token++;
    const ph = PHRASES[Math.floor(Math.random() * PHRASES.length)]; q.phrase = ph;
    const wrong = shuffle(PHRASES.filter((p) => p.ko !== ph.ko)).slice(0, 3).map((p) => p.ko);
    q.opts = shuffle([ph.ko, ...wrong]);
    const mi = Math.floor(Math.random() * MERCHANTS.length);
    const m = MERCHANTS[mi];
    const u = this.ui;
    u.face.innerHTML = `<img src="${this.portraits[mi]}" alt="${m.name}">`; u.who.textContent = m.name; u.shop.textContent = m.shop;
    this.showNpc(mi, player, ph);
    u.py.textContent = ph.py;
    u.opts.innerHTML = q.opts.map((o, i) => `<button data-i="${i}">${i + 1}. ${o}</button>`).join('');
    u.timer.style.width = '100%';
    u.replay.textContent = this.voice || !('speechSynthesis' in window) ? '🔊 다시 듣기' : '🔊 다시 듣기 (음성 없음)';
    u.box.classList.add('show');
    this.sfx.gong();
    setTimeout(() => { if (q.open && !q.answered) this.speak(ph.hz); }, 350);
  }

  // i: 고른 번호(0~3), -1이면 시간 초과
  answer(i) {
    const q = this.quiz;
    if (!q.open || q.answered) return;
    q.answered = true;
    const ok = i >= 0 && q.opts[i] === q.phrase.ko;
    const btns = this.ui.opts.querySelectorAll('button');
    btns.forEach((b, k) => { if (q.opts[k] === q.phrase.ko) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
    this.ui.py.textContent = `${q.phrase.py} = ${q.phrase.ko}`;
    q.cd = q.cooldown || 11;
    const token = q.token;
    setTimeout(() => { if (q.token === token) this.closeQuiz(); }, ok ? 1000 : 1600);
    if (this.onResult) this.onResult(ok, q.phrase);
  }

  closeQuiz(silent = false) {
    this.quiz.open = false;
    this.hideNpc();
    this.ui.box.classList.remove('show');
    if (silent && 'speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ } }
  }
}
