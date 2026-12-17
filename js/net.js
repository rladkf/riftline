// 온라인 기능 — Firebase Realtime Database (실시간 대전 · 전체 랭킹 · 기기 간 이어하기)
// firebase-config.js가 비어 있으면 자동으로 꺼지고, 게임은 '이 기기'에서만 동작한다.
import { FIREBASE_CONFIG } from './firebase-config.js?v=12';

const VER = '10.12.2';
let D = null; let db = null;
// 🔒 로그인(Firebase Authentication): 학생 계정용 앱과, 관리자(구글 로그인)용 앱을 따로 둔다
// (같은 컴퓨터에서 선생님이 관리자 모드에 들어가도 학생 로그인이 풀리지 않게)
let A = null, AP = null, cfg = null, auth = null, adminApp = null, aauth = null, adb = null, aReady = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const randPid = () => Math.random().toString(36).slice(2, 10);
export const safeKey = (s) => String(s).replace(/[.#$\[\]\/]/g, '_');

export const Net = {
  enabled: false, error: '', offset: 0,
  pid: randPid(),
  room: null, handlers: {},

  async init() {
    const c = FIREBASE_CONFIG || {};
    if (!c.databaseURL) { this.error = '서버 설정 없음'; return false; }
    try {
      AP = await import(`https://www.gstatic.com/firebasejs/${VER}/firebase-app.js`);
      D = await import(`https://www.gstatic.com/firebasejs/${VER}/firebase-database.js`);
      A = await import(`https://www.gstatic.com/firebasejs/${VER}/firebase-auth.js`);
      cfg = c;
      const app = AP.initializeApp(c);
      db = D.getDatabase(app); auth = A.getAuth(app);
      this._authReady = new Promise((res) => {
        A.onAuthStateChanged(auth, (u) => { this.pid = u ? u.uid : randPid(); res(); });
      });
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
  ref(p) { return p ? D.ref(db, p) : D.ref(db); },

  // ---------- 🔒 학생 로그인 (닉네임마다 Firebase 로그인 계정 하나) ----------
  async authReady() { if (this.enabled && this._authReady) await Promise.race([this._authReady, wait(6000)]); },
  uid() { return auth && auth.currentUser ? auth.currentUser.uid : null; },
  async signIn(email, pw) { const r = await A.signInWithEmailAndPassword(auth, email, pw); this.pid = r.user.uid; return r.user.uid; },
  async signUp(email, pw) { const r = await A.createUserWithEmailAndPassword(auth, email, pw); this.pid = r.user.uid; return r.user.uid; },
  async signOut() { try { if (auth && auth.currentUser) await A.signOut(auth); } catch (e) { /* 무시 */ } this.pid = randPid(); },
  async deleteMe() { try { if (auth && auth.currentUser) await auth.currentUser.delete(); } catch (e) { /* 무시 */ } this.pid = randPid(); },
  async dbMulti(updates) { if (!this.enabled) return; await D.update(this.ref(''), JSON.parse(JSON.stringify(updates))); },

  // ---------- 🔐 관리자 (구글 계정 로그인 · 창을 닫으면 로그아웃) ----------
  async adminApp() {
    if (!this.enabled) return false;
    if (!adminApp) {
      adminApp = AP.initializeApp(cfg, 'riftline-admin');
      aauth = A.getAuth(adminApp); adb = D.getDatabase(adminApp);
      try { await A.setPersistence(aauth, A.browserSessionPersistence); } catch (e) { /* 무시 */ }
      aReady = new Promise((res) => A.onAuthStateChanged(aauth, () => res()));
    }
    await Promise.race([aReady, wait(5000)]);
    return true;
  },
  adminUser() { const u = aauth && aauth.currentUser; return u ? { uid: u.uid, email: u.email || '', name: u.displayName || '' } : null; },
  async adminGoogle() {
    await this.adminApp();
    const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    await A.signInWithPopup(aauth, p);
    return this.adminUser();
  },
  async adminSignOut() { try { if (aauth && aauth.currentUser) await A.signOut(aauth); } catch (e) { /* 무시 */ } },
  aRef(p) { return D.ref(adb, p); },
  async aGet(p) { const s = await D.get(this.aRef(p)); return s.exists() ? s.val() : null; },
  async aSet(p, v) { await D.set(this.aRef(p), v == null ? null : JSON.parse(JSON.stringify(v))); },
  async aRemove(p) { await D.remove(this.aRef(p)); },
  async aPush(p, v) { const r = await D.push(this.aRef(p), JSON.parse(JSON.stringify(v))); return r.key; },
  async aMulti(updates) { await D.update(D.ref(adb), JSON.parse(JSON.stringify(updates))); },
  aWatch(p, cb, onErr) {
    try { return D.onValue(this.aRef(p), (snap) => cb(snap.val()), (err) => { console.warn('관리자 구독 실패', p, err); if (onErr) onErr(err); }); }
    catch (e) { if (onErr) onErr(e); return () => {}; }
  },
  emit(name, v) { const h = this.handlers[name]; if (h) { try { h(v); } catch (e) { console.error(e); } } },

  // ---------- 범용 읽기·쓰기 (관리자 모드에서 사용) ----------
  async dbGet(p) { if (!this.enabled) return null; const s = await D.get(this.ref(p)); return s.exists() ? s.val() : null; },
  async dbSet(p, v) { if (!this.enabled) return; await D.set(this.ref(p), v == null ? null : JSON.parse(JSON.stringify(v))); },
  async dbUpdate(p, v) { if (!this.enabled) return; await D.update(this.ref(p), JSON.parse(JSON.stringify(v))); },
  async dbRemove(p) { if (!this.enabled) return; await D.remove(this.ref(p)); },
  async dbPush(p, v) { if (!this.enabled) return null; const r = await D.push(this.ref(p), JSON.parse(JSON.stringify(v))); return r.key; },
  dbWatch(p, cb, onErr) {
    if (!this.enabled) { cb(null); return () => {}; }
    try { return D.onValue(this.ref(p), (snap) => cb(snap.val()), (err) => { console.warn('구독 실패', p, err); if (onErr) onErr(err); }); }
    catch (e) { if (onErr) onErr(e); return () => {}; }
  },

  // ---------- 계정 ----------
  async getUser(nick) {
    if (!this.enabled) return null;
    const s = await D.get(this.ref('users/' + safeKey(nick)));
    return s.exists() ? s.val() : null;
  },
  async setUser(nick, data) {
    if (!this.enabled) return;
    const d = JSON.parse(JSON.stringify(data)); delete d.salt; delete d.hash;   // 비밀번호 지문은 서버에 올리지 않는다
    try { await D.set(this.ref('users/' + safeKey(nick)), d); } catch (e) { console.warn('계정 동기화 실패', e); }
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
  // 3. 방 하나에 최대 8명 (출발대 자리 8칸 · 실시간 위치를 서로 주고받는 양 · 학교 컴퓨터 성능을 생각한 인원)
  MAX_PLAYERS: 8,

  // opts = { map, course, name }
  needLogin() { if (!this.uid()) throw new Error('온라인 대전은 온라인 로그인이 필요해요. 로그아웃한 뒤 다시 로그인해 주세요.'); },
  async createRoom(me, opts) {
    if (!this.enabled) throw new Error('온라인 서버가 꺼져 있어요');
    this.needLogin();
    let code = null;
    for (let i = 0; i < 25; i++) {
      const c = String(1000 + Math.floor(Math.random() * 9000));
      const s = await D.get(this.ref(`rooms/${c}/meta`));
      if (!s.exists()) { code = c; break; }
      if (this.now() - (s.val().created || 0) > 3 * 3600e3) { try { await D.remove(this.ref(`rooms/${c}`)); code = c; break; } catch (e) { /* 다른 번호로 */ } }
    }
    if (!code) throw new Error('방 번호를 만들지 못했어요. 다시 눌러 주세요');
    const meta = { map: opts.map, course: opts.course || 'random', name: opts.name, state: 'lobby', startAt: 0, round: 0, created: D.serverTimestamp(), max: this.MAX_PLAYERS };
    await D.set(this.ref(`rooms/${code}/meta`), meta);
    return this.joinRoom(code, me, true);
  },
  async joinRoom(code, me, creating = false) {
    if (!this.enabled) throw new Error('온라인 서버가 꺼져 있어요');
    this.needLogin();
    code = String(code || '').replace(/\D/g, '');
    if (code.length !== 4) throw new Error('방 번호는 숫자 4자리예요');
    const s = await D.get(this.ref(`rooms/${code}/meta`));
    if (!s.exists()) throw new Error(`${code}번 방이 없어요`);
    const meta = s.val();
    if (this.racing(meta) && !(this.room && this.room.code === code)) {
      throw new Error('지금 경주 중인 방이에요. 끝나면 다시 들어와요!');
    }
    if (!creating) {
      const ps = await D.get(this.ref(`rooms/${code}/players`));
      const n = ps.exists() ? Object.keys(ps.val() || {}).length : 0;
      if (n >= this.MAX_PLAYERS) throw new Error(`방이 꽉 찼어요 (최대 ${this.MAX_PLAYERS}명)`);
    }
    this.leaveRoom();
    const base = `rooms/${code}`;
    const pref = this.ref(`${base}/players/${this.pid}`);
    try { await D.set(pref, { nick: me.nick, char: me.char, joined: D.serverTimestamp() }); }
    catch (e) { throw new Error(/permission/i.test(e.message || '') ? '지금은 이 계정으로 온라인 대전에 들어갈 수 없어요. (임시보호 중이거나 다시 로그인이 필요해요)' : e.message); }
    D.onDisconnect(pref).remove();
    D.onDisconnect(this.ref(`${base}/live/${this.pid}`)).remove();
    const room = this.room = { code, base, meta, players: {}, results: {}, chat: [], unsubs: [], joinedAt: this.now(), hostSet: false };
    const on = (p, fn) => room.unsubs.push(D.onValue(this.ref(base + p), (snap) => { if (this.room === room) fn(snap.val()); }));
    on('/meta', (v) => { if (!v) { this.emit('closed'); return; } room.meta = v; this.syncLobby(); this.emit('meta', v); });
    on('/players', (v) => { room.players = v || {}; this.syncLobby(); this.emit('players', room.players); });
    on('/live', (v) => { this.emit('live', v || {}); });
    on('/results', (v) => { room.results = v || {}; this.emit('results', room.results); });
    const q = D.query(this.ref(base + '/events'), D.orderByChild('t'), D.startAt(room.joinedAt - 1000));
    room.unsubs.push(D.onChildAdded(q, (snap) => { const e = snap.val(); if (this.room === room && e && e.by !== this.pid) this.emit('event', e); }));
    // 대기실 채팅 (최근 40개)
    const cq = D.query(this.ref(base + '/chat'), D.limitToLast(40));
    room.unsubs.push(D.onChildAdded(cq, (snap) => {
      const m = snap.val(); if (this.room !== room || !m) return;
      room.chat.push(m); if (room.chat.length > 60) room.chat.shift();
      this.emit('chat', m);
    }));
    return code;
  },
  racing(meta) { return !!meta && meta.state === 'countdown' && this.now() < (meta.startAt || 0) + 400e3; },
  playerList() {
    const r = this.room; if (!r) return [];
    return Object.entries(r.players || {}).map(([pid, p]) => Object.assign({ pid }, p)).sort((a, b) => (a.joined || 0) - (b.joined || 0));
  },
  isHost() { const l = this.playerList(); return l.length > 0 && l[0].pid === this.pid; },
  // 방장이 '열린 방 목록'(lobby)에 이 방을 올려 둔다. 방장이 나가면 다음 사람이 이어받는다.
  syncLobby() {
    const r = this.room; if (!r || !this.isHost() || !r.meta) return;
    const lref = this.ref('lobby/' + r.code);
    if (!r.hostSet) { r.hostSet = true; try { D.onDisconnect(lref).remove(); } catch (e) { /* 무시 */ } }
    const m = r.meta;
    D.set(lref, {
      code: r.code, name: m.name || (r.code + '번 방'), map: m.map, course: m.course || 'random', n: this.playerList().length,
      max: this.MAX_PLAYERS, state: this.racing(m) ? 'racing' : 'lobby', created: m.created || this.now(), host: (this.playerList()[0] || {}).nick || '',
    }).catch(() => {});
  },
  // 열린 방 목록 구독 → 끊을 때 쓰는 함수를 돌려준다
  watchLobby(cb) {
    if (!this.enabled) { cb([]); return () => {}; }
    try {
      return D.onValue(this.ref('lobby'), (snap) => {
        const v = snap.val() || {};
        const now = this.now();
        const list = Object.values(v).filter((x) => x && x.code && x.n > 0 && now - (x.created || 0) < 6 * 3600e3);
        list.sort((a, b) => (b.created || 0) - (a.created || 0));
        cb(list);
      }, (err) => { console.warn('방 목록 실패', err); cb(null); });
    } catch (e) { cb(null); return () => {}; }
  },
  async setRoomOpts(o) {
    const r = this.room; if (!r || !this.isHost()) return;
    await D.update(this.ref(r.base + '/meta'), o).catch(() => {});
  },
  sendChat(nick, text) {
    const r = this.room; if (!r) return Promise.resolve();
    return D.push(this.ref(r.base + '/chat'), { by: this.pid, nick, text: String(text).slice(0, 60), t: D.serverTimestamp() });
  },
  async startRound(map, raceCourse) {
    const r = this.room; if (!r) return;
    await D.remove(this.ref(r.base + '/results'));
    try { await D.update(this.ref(r.base + '/meta'), { state: 'countdown', startAt: this.now() + 5000, map, raceCourse, round: (r.meta.round || 0) + 1 }); }
    catch (e) { throw new Error(/permission/i.test(e.message || '') ? '⛔ 지금은 관리자 선생님이 게임 시작을 멈춰 두었어요.' : e.message); }
  },
  async toLobby() { if (this.room && this.isHost()) await D.update(this.ref(this.room.base + '/meta'), { state: 'lobby' }).catch(() => {}); },
  sendLive(o) { if (this.room) D.set(this.ref(`${this.room.base}/live/${this.pid}`), o).catch(() => {}); },
  sendEvent(e) { if (this.room) D.push(this.ref(this.room.base + '/events'), Object.assign({}, e, { by: this.pid, t: D.serverTimestamp() })).catch(() => {}); },
  finish(o) { if (this.room) D.set(this.ref(`${this.room.base}/results/${this.pid}`), o).catch(() => {}); },
  leaveRoom() {
    const r = this.room; if (!r) return; this.room = null;
    for (const u of r.unsubs) { try { u(); } catch (e) { /* 무시 */ } }
    D.remove(this.ref(`${r.base}/players/${this.pid}`)).catch(() => {});
    D.remove(this.ref(`${r.base}/live/${this.pid}`)).catch(() => {});
    D.get(this.ref(r.base + '/players')).then((s) => {
      if (!s.exists()) { D.remove(this.ref(r.base)).catch(() => {}); D.remove(this.ref('lobby/' + r.code)).catch(() => {}); return; }
      // 남은 사람이 있으면 목록의 인원만 고쳐 둔다 (새 방장이 곧 다시 올려요)
      D.update(this.ref('lobby/' + r.code), { n: Object.keys(s.val() || {}).length }).catch(() => {});
    }).catch(() => {});
    if (r.hostSet) { try { D.onDisconnect(this.ref('lobby/' + r.code)).cancel(); } catch (e) { /* 무시 */ } }
  },
};
