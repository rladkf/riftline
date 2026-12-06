// 로그인 + 코스별 개인 기록 (브라우저 localStorage)
const KEY = 'riftline.save.v1';

export const NICK_RULE = /^[가-힣a-zA-Z]{1,10}$/;
export const PASS_RULE = /^[A-Za-z0-9]{4,20}$/;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : null;
    if (d && typeof d === 'object' && d.users) return d;
  } catch (e) { console.warn('저장 데이터 읽기 실패', e); }
  return { users: {}, current: null };
}
function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { console.warn('저장 실패', e); return false; } }

async function hash(salt, pass) {
  const text = salt + ':' + pass;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // 대체 해시 (보안 컨텍스트가 아닐 때)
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

export const Save = {
  async login(nick, pass) {
    nick = (nick || '').trim();
    const e1 = validateNick(nick); if (e1) return { ok: false, msg: e1 };
    const e2 = validatePass(pass); if (e2) return { ok: false, msg: e2 };
    const d = load();
    const u = d.users[nick];
    if (!u) {
      const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
      d.users[nick] = { salt, hash: await hash(salt, pass), created: Date.now(), records: {}, badges: {} };
      d.current = nick;
      if (!save(d)) return { ok: false, msg: '브라우저 저장소를 쓸 수 없어요. (시크릿 모드인지 확인해 주세요)' };
      return { ok: true, created: true, nick };
    }
    if (u.hash !== await hash(u.salt, pass)) return { ok: false, msg: '비밀번호가 맞지 않아요.' };
    d.current = nick; save(d);
    return { ok: true, created: false, nick };
  },
  current() { const d = load(); return d.current && d.users[d.current] ? d.current : null; },
  logout() { const d = load(); d.current = null; save(d); },
  records(nick, course) {
    const d = load(); const u = d.users[nick]; if (!u) return [];
    return (u.records && u.records[course]) || [];
  },
  badges(nick) { const d = load(); const u = d.users[nick]; return (u && u.badges) || {}; },
  // 스테이지 진행: { [단계]: { stars, best } }
  stages(nick) { const d = load(); const u = d.users[nick]; return (u && u.stages) || {}; },
  unlockedStage(nick) {
    const s = this.stages(nick); let n = 1;
    while (s[n] && s[n].stars > 0) n++;
    return Math.min(50, n);
  },
  // 클리어 결과 저장 → {prevBest, prevStars, newBest}
  setStage(nick, n, time, stars) {
    const d = load(); const u = d.users[nick]; if (!u) return { prevBest: null, prevStars: 0, newBest: false };
    u.stages = u.stages || {};
    const cur = u.stages[n] || { stars: 0, best: null };
    const prevBest = cur.best, prevStars = cur.stars;
    const t = Math.round(time * 1000) / 1000;
    const newBest = prevBest === null || t < prevBest;
    u.stages[n] = { stars: Math.max(prevStars, stars), best: newBest ? t : prevBest };
    save(d);
    return { prevBest, prevStars, newBest };
  },
  // 완주 기록 추가 → {list, rank(1~5 또는 0), prevBest}
  addRecord(nick, course, entry) {
    const d = load(); const u = d.users[nick]; if (!u) return { list: [], rank: 0, prevBest: null };
    u.records = u.records || {};
    const list = u.records[course] || [];
    const prevBest = list.length ? list[0].time : null;
    const rec = { time: Math.round(entry.time * 1000) / 1000, date: Date.now(), mode: entry.mode, express: !!entry.express, falls: entry.falls || 0 };
    list.push(rec); list.sort((a, b) => a.time - b.time);
    const top = list.slice(0, 5);
    u.records[course] = top;
    if (entry.express) { u.badges = u.badges || {}; u.badges[course + ':express'] = true; }
    save(d);
    return { list: top, rank: top.indexOf(rec) + 1, prevBest };
  },
};
