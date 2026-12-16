// 온라인 기능 — Firebase Realtime Database (실시간 대전 · 전체 랭킹 · 기기 간 이어하기)
// firebase-config.js가 비어 있으면 자동으로 꺼지고, 게임은 '이 기기'에서만 동작한다.
import { FIREBASE_CONFIG } from './firebase-config.js';

const VER = '10.12.2';
let D = null; let db = null;
const safeKey = (s) => String(s).replace(/[.#$\[\]\/]/g, '_');

export const Net = {
  enabled: false, error: '', offset: 0,
  pid: Math.random().toString(36).slice(2, 10),
  room: null, handlers: {},

  async init() {
    const c = FIREBASE_CONFIG || {};
    if (!c.databaseURL) { this.error = '서버 설정 없음'; return false; }
    try {
      const A = await import(`https://www.gstatic.com/firebasejs/${VER}/firebase-app.js`);
      D = await import(`https://www.gstatic.com/firebasejs/${VER}/firebase-database.js`);
      db = D.getDatabase(A.initializeApp(c));
      D.onValue(D.ref(db, '.info/serverTimeOffset'), (s) => { this.offset = s.val() || 0; });
      await Promise.race([
        D.get(D.ref(db, 'ping')),
        new Promise((_, rej) => setTimeout(() => rej(new Error('서버 응답 없음')), 6000)),
      ]);
      this.enabled = true; return true;
    } catch (e) {
      console.warn('온라인 서버 연결 실패', e);
      this.error = (e && e.message) || String(e); this.enabled = false; return false;
    }
  },
  now() { return Date.now() + this.offset; },
  ref(p) { return D.ref(db, p); },
  emit(name, v) { const h = this.handlers[name]; if (h) { try { h(v); } catch (e) { console.error(e); } } },

  // ---------- 계정 ----------
  async getUser(nick) {
    if (!this.enabled) return null;
    const s = await D.get(this.ref('users/' + safeKey(nick)));
    return s.exists() ? s.val() : null;
  },
  async setUser(nick, data) {
    if (!this.enabled) return;
    try { await D.set(this.ref('users/' + safeKey(nick)), JSON.parse(JSON.stringify(data))); } catch (e) { console.warn('계정 동기화 실패', e); }
  },

  // ---------- 랭킹 (닉네임마다 최고 기록 1개) ----------
  async submit(board, nick, value, extra = {}, higher = false) {
    if (!this.enabled || !isFinite(value)) return;
    try {
      await D.runTransaction(this.ref(`boards/${board}/${safeKey(nick)}`), (cur) => {
        if (cur && (higher ? cur.v >= value : cur.v <= value)) return undefined;
        return Object.assign({ v: value, nick, t: Date.now() }, JSON.parse(JSON.stringify(extra)));
      });
    } catch (e) { console.warn('랭킹 저장 실패', e); }
  },
  async top(board, n = 20, higher = false) {
    if (!this.enabled) return null;
    try {
      const q = D.query(this.ref('boards/' + board), D.orderByChild('v'), higher ? D.limitToLast(n) : D.limitToFirst(n));
      const s = await D.get(q); const out = [];
      s.forEach((c) => { out.push(c.val()); });
      out.sort((a, b) => (higher ? b.v - a.v : a.v - b.v));
      return out;
    } catch (e) { console.warn('랭킹 불러오기 실패', e); return null; }
  },

  // ---------- 온라인 대전 방 ----------
  async createRoom(me, map) {
    if (!this.enabled) throw new Error('온라인 서버가 꺼져 있어요');
    let code = null;
    for (let i = 0; i < 25; i++) {
      const c = String(1000 + Math.floor(Math.random() * 9000));
      const s = await D.get(this.ref(`rooms/${c}/meta`));
      if (!s.exists() || this.now() - (s.val().created || 0) > 3 * 3600e3) { code = c; break; }
    }
    if (!code) throw new Error('방 번호를 만들지 못했어요. 다시 눌러 주세요');
    await D.set(this.ref(`rooms/${code}`), { meta: { map, state: 'lobby', startAt: 0, round: 0, created: D.serverTimestamp() } });
    return this.joinRoom(code, me);
  },
  async joinRoom(code, me) {
    if (!this.enabled) throw new Error('온라인 서버가 꺼져 있어요');
    code = String(code || '').replace(/\D/g, '');
    if (code.length !== 4) throw new Error('방 번호는 숫자 4자리예요');
    const s = await D.get(this.ref(`rooms/${code}/meta`));
    if (!s.exists()) throw new Error(`${code}번 방이 없어요`);
    const meta = s.val();
    if (meta.state === 'countdown' && this.now() < (meta.startAt || 0) + 300e3 && !(this.room && this.room.code === code)) {
      throw new Error('지금 경주 중인 방이에요. 끝나면 다시 들어와요!');
    }
    this.leaveRoom();
    const base = `rooms/${code}`;
    const pref = this.ref(`${base}/players/${this.pid}`);
    await D.set(pref, { nick: me.nick, char: me.char, joined: D.serverTimestamp() });
    D.onDisconnect(pref).remove();
    D.onDisconnect(this.ref(`${base}/live/${this.pid}`)).remove();
    const room = this.room = { code, base, meta, players: {}, results: {}, unsubs: [], joinedAt: this.now() };
    const on = (p, fn) => room.unsubs.push(D.onValue(this.ref(base + p), (snap) => { if (this.room === room) fn(snap.val()); }));
    on('/meta', (v) => { if (!v) { this.emit('closed'); return; } room.meta = v; this.emit('meta', v); });
    on('/players', (v) => { room.players = v || {}; this.emit('players', room.players); });
    on('/live', (v) => { this.emit('live', v || {}); });
    on('/results', (v) => { room.results = v || {}; this.emit('results', room.results); });
    const q = D.query(this.ref(base + '/events'), D.orderByChild('t'), D.startAt(room.joinedAt - 1000));
    room.unsubs.push(D.onChildAdded(q, (snap) => { const e = snap.val(); if (this.room === room && e && e.by !== this.pid) this.emit('event', e); }));
    return code;
  },
  playerList() {
    const r = this.room; if (!r) return [];
    return Object.entries(r.players || {}).map(([pid, p]) => Object.assign({ pid }, p)).sort((a, b) => (a.joined || 0) - (b.joined || 0));
  },
  isHost() { const l = this.playerList(); return l.length > 0 && l[0].pid === this.pid; },
  async startRound(map) {
    const r = this.room; if (!r) return;
    await D.remove(this.ref(r.base + '/results'));
    await D.update(this.ref(r.base + '/meta'), { state: 'countdown', startAt: this.now() + 5000, map, round: (r.meta.round || 0) + 1 });
  },
  async toLobby() { if (this.room) await D.update(this.ref(this.room.base + '/meta'), { state: 'lobby' }).catch(() => {}); },
  sendLive(o) { if (this.room) D.set(this.ref(`${this.room.base}/live/${this.pid}`), o).catch(() => {}); },
  sendEvent(e) { if (this.room) D.push(this.ref(this.room.base + '/events'), Object.assign({}, e, { by: this.pid, t: D.serverTimestamp() })).catch(() => {}); },
  finish(o) { if (this.room) D.set(this.ref(`${this.room.base}/results/${this.pid}`), o).catch(() => {}); },
  leaveRoom() {
    const r = this.room; if (!r) return; this.room = null;
    for (const u of r.unsubs) { try { u(); } catch (e) { /* 무시 */ } }
    D.remove(this.ref(`${r.base}/players/${this.pid}`)).catch(() => {});
    D.remove(this.ref(`${r.base}/live/${this.pid}`)).catch(() => {});
    D.get(this.ref(r.base + '/players')).then((s) => { if (!s.exists()) D.remove(this.ref(r.base)).catch(() => {}); }).catch(() => {});
  },
};
