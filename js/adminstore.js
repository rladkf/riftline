// 관리자 데이터 저장소 + 게임 시작 관문(Gate)
// 온라인 서버(Firebase)가 켜져 있으면 'admin/…' 경로에 저장해 모든 기기에 적용하고,
// 꺼져 있으면 이 브라우저(localStorage)에만 저장한다.
import { Net, safeKey } from './net.js?v=12';

const LKEY = 'riftline.admin.v1';
const subs = new Set();
const clone = (o) => (o == null ? null : JSON.parse(JSON.stringify(o)));
const parts = (p) => String(p).split('/').filter(Boolean);

function lroot() { try { const r = JSON.parse(localStorage.getItem(LKEY) || '{}'); return r && typeof r === 'object' ? r : {}; } catch (e) { return {}; } }
function lwrite(r) { try { localStorage.setItem(LKEY, JSON.stringify(r)); return true; } catch (e) { return false; } }
function lget(p) {
  let o = lroot();
  for (const k of parts(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; }
  return o === undefined ? null : clone(o);
}
function lset(p, v) {
  const r = lroot(); const ks = parts(p); let o = r;
  for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
  if (v == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = clone(v);
  lwrite(r); notify();
}
function notify() { for (const s of subs) { try { s.cb(lget(s.path)); } catch (e) { console.error(e); } } }
window.addEventListener('storage', (e) => { if (e.key === LKEY) notify(); });   // 같은 컴퓨터의 다른 탭

export const keyOf = (s) => safeKey(s);

// 읽기: 공개 정보(시작 제한·임시보호 등)는 학생 로그인으로, 관리자만 볼 수 있는 정보는 { admin: true }로 관리자 로그인으로 읽는다
// 쓰기: 온라인 서버에서는 언제나 관리자 로그인으로 — 서버 규칙이 승인된 관리자인지 직접 확인한다
export const AStore = {
  get cloud() { return Net.enabled; },
  async get(p, o = {}) { if (!Net.enabled) return lget(p); return o.admin ? Net.aGet('admin/' + p) : Net.dbGet('admin/' + p); },
  async set(p, v) { if (Net.enabled) await Net.aSet('admin/' + p, v); else lset(p, v); },
  async remove(p) { if (Net.enabled) await Net.aRemove('admin/' + p); else lset(p, null); },
  async push(p, v) {
    if (Net.enabled) return Net.aPush('admin/' + p, v);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    lset(p + '/' + id, v); return id;
  },
  watch(p, cb, o = {}) {
    if (Net.enabled) return o.admin ? Net.aWatch('admin/' + p, cb, () => {}) : Net.dbWatch('admin/' + p, cb, () => {});
    const s = { path: p, cb }; subs.add(s); cb(lget(p));
    return () => subs.delete(s);
  },
};

// ---------- 게임 시작 관문 ----------
// lock = { on, until(0이면 직접 풀 때까지), by, at }
export const Gate = {
  lock: null, user: null, nick: null, onChange: null,
  _unLock: null, _unUser: [],
  restart() {
    if (this._unLock) { try { this._unLock(); } catch (e) { /* 무시 */ } }
    this._unLock = AStore.watch('lock', (v) => { this.lock = v; this._emit(); });
    if (this.nick) this.watchUser(this.nick);
  },
  lockState(now = Net.now()) {
    const l = this.lock;
    if (!l || !l.on) return { locked: false };
    if (l.until && now >= l.until) return { locked: false, expired: true };
    return { locked: true, until: l.until || 0, left: l.until ? l.until - now : Infinity, by: l.by || '' };
  },
  // 지금 로그인한 수호대원의 임시보호·삭제·기록 삭제를 실시간으로 지켜본다
  watchUser(nick) {
    for (const u of this._unUser) { try { u(); } catch (e) { /* 무시 */ } }
    this._unUser = []; this.nick = nick || null;
    this.user = { suspended: null, deletedAt: null, wipe: null };
    if (!nick) return;
    const k = keyOf(nick);
    this._unUser.push(AStore.watch('suspend/' + k, (v) => { if (this.nick === nick) { this.user.suspended = v; this._emit('user'); } }));
    this._unUser.push(AStore.watch('deleted/' + k, (v) => { if (this.nick === nick) { this.user.deletedAt = v; this._emit('user'); } }));
    this._unUser.push(AStore.watch('recwipe/' + k, (v) => { if (this.nick === nick) { this.user.wipe = v; this._emit('wipe'); } }));
  },
  _emit(kind = 'lock') { if (this.onChange) { try { this.onChange(kind); } catch (e) { console.error(e); } } },
};

export function fmtLeft(ms) {
  if (!isFinite(ms)) return '';
  const m = Math.max(0, Math.ceil(ms / 60000)); const h = Math.floor(m / 60), mm = m % 60;
  return h ? `${h}시간 ${mm}분` : `${mm}분`;
}
export function fmtClock(t) {
  const d = new Date(t); const today = new Date();
  const hm = d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === today.toDateString() ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}
