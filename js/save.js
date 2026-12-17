// 로그인 + 기록 저장 — 이 브라우저(localStorage)에 저장하고,
// 온라인 서버가 켜져 있으면 같은 닉네임·비밀번호로 어느 기기에서든 이어서 할 수 있게 동기화한다.
import { Net } from './net.js?v=12';
import { isBad } from './filter.js?v=12';
import { AStore, keyOf } from './adminstore.js?v=12';

const KEY = 'riftline.save.v1';
const TUT_KEY = 'riftline.tutorialSeen';

export const NICK_RULE = /^[가-힣a-zA-Z]{1,10}$/;
export const PASS_RULE = /^[A-Za-z0-9]{4,20}$/;

// Firebase는 1·2·3… 번호로 된 묶음(스테이지 기록)을 [빈칸, 1단계, 2단계…] 배열로 돌려준다
// → 빈칸(null)이 섞이면 메뉴가 별(★)을 읽다가 멈추므로, 읽을 때마다 깨끗한 모양으로 고쳐 둔다
function list(v) { return (Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : [])).filter((x) => x && typeof x === 'object'); }
export function cleanUser(u) {
  if (!u || typeof u !== 'object') return u;
  const st = {};
  if (u.stages && typeof u.stages === 'object') {
    for (const [k, v] of Object.entries(u.stages)) {
      if (!v || typeof v !== 'object' || !/^\d+$/.test(k) || Number(k) < 1) continue;
      st[k] = { stars: Math.max(0, Math.min(3, Number(v.stars) || 0)), best: v.best == null || !isFinite(v.best) ? null : Number(v.best) };
    }
  }
  u.stages = st;
  const rec = {};
  if (u.records && typeof u.records === 'object' && !Array.isArray(u.records)) for (const [k, v] of Object.entries(u.records)) { const l = list(v); if (l.length) rec[k] = l; }
  u.records = rec;
  u.endless = list(u.endless);
  if (!u.badges || typeof u.badges !== 'object' || Array.isArray(u.badges)) u.badges = {};
  return u;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : null;
    if (d && typeof d === 'object' && d.users) { for (const k of Object.keys(d.users)) cleanUser(d.users[k]); return d; }
  } catch (e) { console.warn('저장 데이터 읽기 실패', e); }
  return { users: {}, current: null };
}
function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { console.warn('저장 실패', e); return false; } }
const clone = (o) => JSON.parse(JSON.stringify(o || {}));

async function hash(salt, pass) {
  const text = salt + ':' + pass;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h1 = 0x811c9dc5, h2 = 0x1234567;
  for (let i = 0; i < text.length; i++) { h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619); h2 = Math.imul(h2 + text.charCodeAt(i), 2654435761); }
  return 'f' + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
}

export function validateNick(n) {
  if (!n) return '닉네임을 입력하세요.';
  if (n.length > 10) return '닉네임은 최대 10자입니다.';
  if (!NICK_RULE.test(n)) return '닉네임은 한글 또는 영문만 쓸 수 있어요. (공백·숫자·기호 불가)';
  return null;
}
export function validatePass(p) {
  if (!p) return '비밀번호를 입력하세요.';
  if (p.length > 20) return '비밀번호는 최대 20자입니다.';
  if (p.length < 4) return '비밀번호는 4자 이상으로 해주세요.';
  if (!PASS_RULE.test(p)) return '비밀번호는 영문 대소문자와 숫자만 쓸 수 있어요.';
  return null;
}

// 두 기기의 기록을 합친다 (별은 큰 쪽, 시간은 빠른 쪽)
function mergeUser(local, cloud) {
  cloud = cleanUser(clone(cloud)); local = local ? cleanUser(clone(local)) : null;
  if (!local) return cloud;
  const u = clone(cloud);
  u.stages = Object.assign({}, cloud.stages || {});
  for (const [k, s] of Object.entries(local.stages || {})) {
    const c = u.stages[k];
    if (!c) { u.stages[k] = s; continue; }
    const best = c.best == null ? s.best : s.best == null ? c.best : Math.min(c.best, s.best);
    u.stages[k] = { stars: Math.max(c.stars || 0, s.stars || 0), best: best == null ? null : best };
  }
  u.records = Object.assign({}, cloud.records || {});
  for (const [k, list] of Object.entries(local.records || {})) {
    const seen = new Set();
    u.records[k] = [...(u.records[k] || []), ...(list || [])]
      .filter((r) => { const id = r.date + ':' + r.time; if (seen.has(id)) return false; seen.add(id); return true; })
      .sort((a, b) => a.time - b.time).slice(0, 5);
  }
  const seenE = new Set();
  u.endless = [...(cloud.endless || []), ...(local.endless || [])]
    .filter((r) => { const id = r.date + ':' + r.score; if (seenE.has(id)) return false; seenE.add(id); return true; })
    .sort((a, b) => b.score - a.score).slice(0, 5);
  u.badges = Object.assign({}, local.badges || {}, cloud.badges || {});
  u.char = cloud.char || local.char || 'lupi';
  for (const k of ['bao', 'baoEaten', 'baoGot']) u[k] = cloud[k] !== undefined ? cloud[k] : (local[k] || 0);
  return u;
}

const frozen = new Set();   // 관리자가 지운 계정: 이 기기에서 서버로 다시 올리지 않는다
function sync(nick, u) { if (Net.enabled && u && !frozen.has(nick)) Net.setUser(nick, clone(u)); }

// 🔐 관리자 조치: 기록 삭제 표시(wipe = { 코스키 | 'endless' | '_all' : 지운 시각 })보다 먼저 세운 기록은 버린다
export function applyWipe(u, wipe) {
  if (!u || !wipe) return false;
  let changed = false;
  const keep = (list, ts) => { const before = (list || []).length; const out = (list || []).filter((r) => !(r && (r.date || 0) <= ts)); if (out.length !== before) changed = true; return out; };
  for (const [k, ts] of Object.entries(wipe)) {
    if (!ts) continue;
    if (k === '_all') {
      for (const rk of Object.keys(u.records || {})) u.records[rk] = keep(u.records[rk], ts);
      u.endless = keep(u.endless, ts);
    } else if (k === 'endless') u.endless = keep(u.endless, ts);
    else if (u.records && u.records[k]) u.records[k] = keep(u.records[k], ts);
  }
  return changed;
}
const newSalt = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
function newNickProblem(nick, pass, acc) {
  if (acc && acc.suspended) return '🛡 이 닉네임은 지금 쓸 수 없어요. 다른 닉네임으로 해 주세요.';
  if (isBad(nick)) return '🚫 이 닉네임은 쓸 수 없어요. 바르고 고운 이름으로 지어 주세요.';
  if (isBad(pass)) return '🚫 비밀번호에 쓸 수 없는 말이 들어 있어요. 다른 비밀번호로 해 주세요.';
  return null;
}
export const SUSPEND_MSG = '🛡 이 계정은 지금 관리자에 의해 임시보호 조치 중이에요. 선생님께 여쭤 보세요.';

export const Save = {
  async login(nick, pass) {
    nick = (nick || '').trim();
    const e1 = validateNick(nick); if (e1) return { ok: false, msg: e1 };
    const e2 = validatePass(pass); if (e2) return { ok: false, msg: e2 };
    const acc = await this.access(nick);   // 관리자가 지운 계정이면 이 기기의 옛 기록도 정리된다
    if (Net.enabled) return this._cloudLogin(nick, pass, acc);
    const d = load();
    const local = d.users[nick] || null;
    if (local) {
      if (local.hash !== await hash(local.salt, pass)) return { ok: false, msg: '비밀번호가 맞지 않아요.' };
      if (acc.suspended) return { ok: false, msg: SUSPEND_MSG };
      d.current = nick; save(d);
      return { ok: true, created: false, nick };
    }
    // 10. 새 계정을 만들 때: 비속어·선정적·폭력적인 말이 들어간 닉네임·비밀번호는 안 돼요
    const bad = newNickProblem(nick, pass, acc); if (bad) return { ok: false, msg: bad };
    const salt = newSalt();
    d.users[nick] = { salt, hash: await hash(salt, pass), created: Date.now(), records: {}, badges: {}, stages: {}, endless: [], char: 'lupi' };
    d.current = nick;
    if (!save(d)) return { ok: false, msg: '브라우저 저장소를 쓸 수 없어요. (시크릿 모드인지 확인해 주세요)' };
    return { ok: true, created: true, nick, reborn: !!acc.purged };
  },

  // 🔒 온라인 로그인: 닉네임마다 Firebase 로그인 계정이 하나씩 있고, 서버 규칙이 '본인만' 고칠 수 있게 막는다
  //   - 예전 방식 계정은 처음 로그인할 때 비밀번호를 확인한 뒤 저절로 옮겨진다
  //   - 서버에 연결할 수 없을 때는 이 기기에 저장된 계정으로만 들어가고(오프라인), 다음 로그인 때 다시 올린다
  async _cloudLogin(nick, pass, acc) {
    const k = keyOf(nick);
    const authPw = await hash('riftline-auth:' + nick, pass);
    const d0 = load(); const local0 = d0.users[nick] || null;
    const localOk = !!(local0 && local0.salt && local0.hash === await hash(local0.salt, pass));
    const offline = (why) => {
      if (!localOk) return { ok: false, msg: why };
      if (acc.suspended) return { ok: false, msg: SUSPEND_MSG };
      const d = load(); d.current = nick; save(d);
      return { ok: true, created: false, nick, offline: true, note: why };
    };
    const authErr = (e) => {
      const c = (e && e.code) || '';
      if (/invalid-credential|wrong-password|invalid-login/.test(c)) return { ok: false, msg: '비밀번호가 맞지 않아요.' };
      if (/user-not-found|user-disabled/.test(c)) return { ok: false, msg: '온라인 계정 정보를 찾을 수 없어요. 선생님께 여쭤 보세요.' };
      if (/too-many-requests/.test(c)) return offline('지금 로그인하는 친구가 너무 많아요. 1~2분 뒤에 다시 해 주세요.');
      if (/network/.test(c)) return offline('인터넷 연결을 확인해 주세요.');
      if (/operation-not-allowed/.test(c)) return { ok: false, msg: '선생님이 Firebase 콘솔 → Authentication → 로그인 방법에서 "이메일/비밀번호"를 사용 설정해야 해요. (' + c + ')' };
      if (/configuration-not-found/.test(c)) return { ok: false, msg: '선생님이 Firebase 콘솔 → Authentication에서 "시작하기"를 누르고 "이메일/비밀번호"를 사용 설정해야 해요. (' + c + ')' };
      if (/api-key|app-not-authorized|unauthorized-domain/.test(c)) return { ok: false, msg: 'Firebase 설정(js/firebase-config.js의 apiKey)이나 승인된 도메인을 확인해야 해요. (' + c + ')' };
      return offline('로그인 중 문제가 생겼어요. 잠시 뒤 다시 해 주세요. (' + (c || (e && e.message) || '') + ')');
    };
    let entry = null;
    try { entry = await Net.dbGet('nicks/' + k); } catch (e) { return offline('온라인 서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.'); }
    await Net.signOut();   // 이 컴퓨터에 남아 있던 다른 친구의 로그인은 정리
    let created = false, migrated = false;
    if (entry && entry.uid && entry.email) {
      try { await Net.signIn(entry.email, authPw); } catch (e) { return authErr(e); }
    } else {
      let legacySalt = null;
      try { legacySalt = await Net.dbGet('users/' + k + '/salt'); } catch (e) { legacySalt = null; }
      if (!legacySalt && !localOk) { const bad = newNickProblem(nick, pass, acc); if (bad) return { ok: false, msg: bad }; }
      const email = 'rl' + newSalt() + '@student.riftline.example';
      try { await Net.signUp(email, authPw); } catch (e) { return authErr(e); }
      const upd = { ['nicks/' + k]: { uid: Net.uid(), email, at: Net.now() } };
      if (legacySalt) upd['proof/' + k] = await hash(legacySalt, pass);
      try { await Net.dbMulti(upd); }
      catch (e) {
        await Net.deleteMe();
        return { ok: false, msg: legacySalt ? '비밀번호가 맞지 않아요. (온라인 계정)' : '방금 다른 친구가 이 닉네임을 먼저 만들었어요. 다른 닉네임으로 해 주세요.' };
      }
      if (legacySalt) { migrated = true; Net.dbSet('proof/' + k, null).catch(() => {}); } else created = true;
    }
    // 여기부터는 서버가 '이 닉네임의 주인'으로 인정한 상태
    if (acc.suspended) { await Net.signOut(); return { ok: false, msg: SUSPEND_MSG }; }
    let cloud = null;
    try { cloud = await Net.getUser(nick); } catch (e) { cloud = null; }
    if (cloud && acc.deletedAt && (cloud.created || 0) < acc.deletedAt) cloud = null;
    if (cloud) applyWipe(cloud, acc.wipe);
    const d = load(); const local = d.users[nick] || null;
    let u;
    if (cloud) u = mergeUser(localOk ? local : null, cloud);
    else if (localOk && local) u = clone(local);
    else u = { created: Date.now(), records: {}, badges: {}, stages: {}, endless: [], char: 'lupi' };
    const salt = newSalt(); u.salt = salt; u.hash = await hash(salt, pass);   // 이 기기 안에서만 쓰는 비밀번호 지문
    if (!u.created) u.created = Date.now();
    frozen.delete(nick);
    d.users[nick] = u; d.current = nick;
    if (!save(d)) return { ok: false, msg: '브라우저 저장소를 쓸 수 없어요. (시크릿 모드인지 확인해 주세요)' };
    sync(nick, u);
    return { ok: true, created: created && !cloud && !localOk, nick, cloud: !!cloud, migrated, reborn: !!acc.purged };
  },
  // 이 브라우저의 로그인이 지금 닉네임의 주인과 같은지 (보안 강화 뒤 첫 접속이면 다시 로그인해야 해요)
  async session(nick) {
    if (!Net.enabled || !nick) return true;
    await Net.authReady();
    const uid = Net.uid(); if (!uid) return false;
    try { const e = await Net.dbGet('nicks/' + keyOf(nick)); return !!(e && e.uid === uid); } catch (e) { return true; }
  },
  // 🔐 관리자 조치 확인: { deletedAt, suspended, wipe, purged(이 기기의 옛 계정을 지웠는지) }
  async access(nick) {
    const k = keyOf(nick);
    let del = null, sus = null, wipe = null;
    try { [del, sus, wipe] = await Promise.all([AStore.get('deleted/' + k), AStore.get('suspend/' + k), AStore.get('recwipe/' + k)]); }
    catch (e) { console.warn('관리자 정보 확인 실패', e); }
    const d = load(); const u = d.users[nick];
    let purged = false;
    if (del && u && (u.created || 0) < del) { delete d.users[nick]; if (d.current === nick) d.current = null; save(d); purged = true; }
    else if (wipe && u && applyWipe(u, wipe)) save(d);
    return { deletedAt: del || null, suspended: sus || null, wipe: wipe || null, purged };
  },
  // 관리자 모드용 (이 브라우저에 저장된 계정)
  allLocal() { return clone(load().users); },
  deleteLocal(nick) { const d = load(); if (!d.users[nick]) return false; delete d.users[nick]; if (d.current === nick) d.current = null; save(d); return true; },
  wipeLocal(nick, wipe) { const d = load(); const u = d.users[nick]; if (!u) return false; const ch = applyWipe(u, wipe); if (ch) save(d); return ch; },
  freeze(nick) { if (nick) frozen.add(nick); },
  current() { const d = load(); return d.current && d.users[d.current] ? d.current : null; },
  logout() { const d = load(); d.current = null; save(d); Net.signOut(); },
  user(nick) { return load().users[nick] || null; },

  records(nick, course) { const u = this.user(nick); return (u && u.records && u.records[course]) || []; },
  badges(nick) { const u = this.user(nick); return (u && u.badges) || {}; },
  stages(nick) { const u = this.user(nick); return (u && u.stages) || {}; },
  unlockedStage(nick, max = 60) {
    const s = this.stages(nick); let n = 1;
    while (s[n] && s[n].stars > 0) n++;
    return Math.min(max, n);
  },
  setStage(nick, n, time, stars) {
    const d = load(); const u = d.users[nick]; if (!u) return { prevBest: null, prevStars: 0, newBest: false };
    u.stages = u.stages || {};
    const cur = u.stages[n] || { stars: 0, best: null };
    const prevBest = cur.best == null ? null : cur.best, prevStars = cur.stars || 0;
    const t = Math.round(time * 1000) / 1000;
    const newBest = prevBest === null || t < prevBest;
    u.stages[n] = { stars: Math.max(prevStars, stars), best: newBest ? t : prevBest };
    save(d); sync(nick, u);
    return { prevBest, prevStars, newBest };
  },
  addRecord(nick, course, entry) {
    const d = load(); const u = d.users[nick]; if (!u) return { list: [], rank: 0, prevBest: null };
    u.records = u.records || {};
    const list = u.records[course] || [];
    const prevBest = list.length ? list[0].time : null;
    const rec = { time: Math.round(entry.time * 1000) / 1000, date: Date.now(), mode: entry.mode, express: !!entry.express, falls: entry.falls || 0, char: entry.char || 'lupi' };
    list.push(rec); list.sort((a, b) => a.time - b.time);
    const top = list.slice(0, 5);
    u.records[course] = top;
    if (entry.express) { u.badges = u.badges || {}; u.badges[course + ':express'] = true; }
    save(d); sync(nick, u);
    return { list: top, rank: top.indexOf(rec) + 1, prevBest };
  },
  endless(nick) { const u = this.user(nick); return (u && u.endless) || []; },
  addEndless(nick, entry) {
    const d = load(); const u = d.users[nick]; if (!u) return { list: [], rank: 0, prevBest: null };
    const list = u.endless || [];
    const prevBest = list.length ? list[0].score : null;
    const rec = { score: Math.round(entry.score), laps: entry.laps, time: Math.round(entry.time), shards: entry.shards, date: Date.now(), char: entry.char || 'lupi', map: entry.map || 'sunset' };
    list.push(rec); list.sort((a, b) => b.score - a.score);
    u.endless = list.slice(0, 5);
    save(d); sync(nick, u);
    return { list: u.endless, rank: u.endless.indexOf(rec) + 1, prevBest };
  },
  // 🥟 셩지엔빠오: 계정에 저장 (재로그인·다른 맵에서도 그대로)
  baos(nick) { const u = this.user(nick); return { have: (u && u.bao) || 0, eaten: (u && u.baoEaten) || 0, got: (u && u.baoGot) || 0 }; },
  addBao(nick, n = 1) { const d = load(); const u = d.users[nick]; if (!u) return 0; u.bao = (u.bao || 0) + n; u.baoGot = (u.baoGot || 0) + n; save(d); sync(nick, u); return u.bao; },
  eatBao(nick, n) { const d = load(); const u = d.users[nick]; if (!u) return 0; n = Math.min(n, u.bao || 0); u.bao = (u.bao || 0) - n; u.baoEaten = (u.baoEaten || 0) + n; save(d); sync(nick, u); return n; },
  getChar(nick) { const u = this.user(nick); return (u && u.char) || 'lupi'; },
  setChar(nick, id) { const d = load(); const u = d.users[nick]; if (!u) return; u.char = id; save(d); sync(nick, u); },

  // 온라인 서버가 없을 때 쓰는 '이 기기' 랭킹 (이 브라우저에 로그인했던 모든 닉네임)
  localTop(kind, key, n = 20) {
    const d = load(); const out = [];
    for (const [nick, u] of Object.entries(d.users)) {
      if (kind === 'endless') { const e = (u.endless || [])[0]; if (e) out.push({ nick, v: e.score, char: e.char, laps: e.laps }); }
      else { const r = ((u.records || {})[key] || [])[0]; if (r) out.push({ nick, v: r.time, char: r.char || u.char }); }
    }
    out.sort((a, b) => (kind === 'endless' ? b.v - a.v : a.v - b.v));
    return out.slice(0, n);
  },

  tutorialSeen() { try { return localStorage.getItem(TUT_KEY) === '1'; } catch (e) { return true; } },
  markTutorial() { try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { /* 무시 */ } },
};
