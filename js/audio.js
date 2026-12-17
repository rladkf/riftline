// 합성 효과음 + 배경음악 (외부 음원 없이 WebAudio로 생성)
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.ready = false; this.music = null; this.title = null; this.brk = null; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = new AC(); this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.55; this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.eng = ctx.createOscillator(); this.eng.type = 'sawtooth'; this.eng.frequency.value = 60;
    this.engF = ctx.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.frequency.value = 400;
    this.engG = ctx.createGain(); this.engG.gain.value = 0;
    this.eng.connect(this.engF).connect(this.engG).connect(this.master); this.eng.start();
    this.wind = ctx.createBufferSource(); this.wind.buffer = buf; this.wind.loop = true;
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 600; this.windF.Q.value = 0.6;
    this.windG = ctx.createGain(); this.windG.gain.value = 0;
    this.wind.connect(this.windF).connect(this.windG).connect(this.master); this.wind.start();
    this.sea = ctx.createBufferSource(); this.sea.buffer = buf; this.sea.loop = true;
    this.seaF = ctx.createBiquadFilter(); this.seaF.type = 'lowpass'; this.seaF.frequency.value = 380;
    this.seaG = ctx.createGain(); this.seaG.gain.value = 0.05;
    this.sea.connect(this.seaF).connect(this.seaG).connect(this.master); this.sea.start();
    // 드리프트 끼익 소리 (계속 재생, 볼륨으로 조절)
    this.drf = ctx.createBufferSource(); this.drf.buffer = buf; this.drf.loop = true;
    this.drfF = ctx.createBiquadFilter(); this.drfF.type = 'bandpass'; this.drfF.frequency.value = 2200; this.drfF.Q.value = 4;
    this.drfG = ctx.createGain(); this.drfG.gain.value = 0;
    this.drf.connect(this.drfF).connect(this.drfG).connect(this.master); this.drf.start();
    // 5. 아이템 효과음은 크게: 전용 통로(크게 키우고, 찢어지지 않게 컴프레서로 눌러 줌)
    this.itemComp = ctx.createDynamicsCompressor();
    this.itemComp.threshold.value = -10; this.itemComp.ratio.value = 6; this.itemComp.attack.value = 0.003; this.itemComp.release.value = 0.2;
    this.itemBus = ctx.createGain(); this.itemBus.gain.value = 1.9;
    this.itemBus.connect(this.itemComp).connect(this.master);
    this.ready = true;
  }

  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.55; }

  motion(speed, boosting, airborne, active, t, drifting = false) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, speed / 40);
    this.engG.gain.setTargetAtTime(active ? 0.035 + s * 0.05 + (boosting ? 0.04 : 0) : 0, now, 0.1);
    this.eng.frequency.setTargetAtTime(55 + s * 90 + (boosting ? 40 : 0) + (airborne ? 20 : 0), now, 0.1);
    this.engF.frequency.setTargetAtTime(300 + s * 900, now, 0.1);
    this.windG.gain.setTargetAtTime(active ? s * s * 0.22 : 0, now, 0.15);
    this.windF.frequency.setTargetAtTime(400 + s * 1200, now, 0.2);
    this.seaG.gain.setTargetAtTime(0.04 + 0.015 * Math.sin(t * 0.4), now, 0.5);
    this.drfG.gain.setTargetAtTime(active && drifting ? 0.09 : 0, now, 0.05);
    this.drfF.frequency.setTargetAtTime(1800 + s * 900, now, 0.1);
  }

  tone(freq, dur, type = 'sine', vol = 0.2, delay = 0, slideTo = null, dest = null) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  noiseHit(dur, freq, vol = 0.3, type = 'lowpass', delay = 0, q = 0.8, freqTo = null, dest = null) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest || this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // =====================================================================
  //  🎵 배경음악 3종 (모두 WebAudio로 직접 작곡 · 외부 음원 없음)
  //   - startTitle  : 첫 화면(로딩·로그인·메뉴) 테마 「노을항의 등대 수호대」
  //   - startMusic  : 튜토리얼 — 발랄하고 통통 튀는 곡 「통통 제트보드」
  //   - startBreak  : 오래 했을 때 쉬는 시간 — 5분짜리 잔잔한 곡 「등대 아래 쉼표」
  // =====================================================================
  unlocked() { return !!(this.ctx && this.ctx.state === 'running'); }

  // 공용 스케줄러: step초마다 fn(n, t)를 미리 예약한다 (탭이 숨겨지면 더 넉넉히 예약)
  _run(st, step, fn) {
    const c = this.ctx; let n = 0, next = c.currentTime + 0.15;
    const tick = () => {
      if (st.dead) return;
      const ahead = document.hidden ? 1.6 : 0.35;
      while (next < c.currentTime + ahead) { fn(n, next); n++; next += step; }
    };
    st.timer = setInterval(tick, 50); tick();
  }
  _stopLoop(name, fade = 0.8) {
    const st = this[name]; if (!st) return;
    this[name] = null; st.dead = true; clearInterval(st.timer); clearTimeout(st.endTimer);
    const t = this.ctx.currentTime;
    st.g.gain.cancelScheduledValues(t); st.g.gain.setValueAtTime(Math.max(0.0001, st.g.gain.value), t);
    st.g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    setTimeout(() => {
      for (const nd of st.nodes || []) { try { nd.stop(); } catch (e) { /* 무시 */ } }
      try { st.g.disconnect(); } catch (e) { /* 무시 */ }
    }, fade * 1000 + 250);
  }
  _d(t) { return Math.max(0, t - this.ctx.currentTime); }
  // 악기 한 음 (o: type·vol·dest·a(어택)·sus(지속)·r(여운)·cut(필터)·vib(떨림)·detune)
  _v(midi, t, dur, o) {
    const c = this.ctx; const f = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = c.createOscillator(); osc.type = o.type || 'triangle'; osc.frequency.setValueAtTime(f, t);
    if (o.detune) osc.detune.value = o.detune;
    const e = c.createGain(); const a = o.a || 0.012;
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(o.vol, t + a);
    if (o.sus) e.gain.setValueAtTime(o.vol, t + Math.max(a + 0.01, dur - (o.r || 0.3)));
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = osc;
    if (o.cut) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.cut; fl.Q.value = o.q || 0.7; osc.connect(fl); out = fl; }
    if (o.vib) {
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vibRate || 5.2; lg.gain.value = f * o.vib;
      l.connect(lg).connect(osc.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    out.connect(e).connect(o.dest); osc.start(t); osc.stop(t + dur + 0.05);
  }
  _kick(t, vol, dest) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.22);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(dest); o.start(t); o.stop(t + 0.35);
  }
  _snare(t, vol, dest) {
    this.noiseHit(0.18, 1900, vol, 'bandpass', this._d(t), 0.9, null, dest);
    this.tone(200, 0.1, 'triangle', vol * 0.6, this._d(t), 120, dest);
  }
  _hat(t, vol, dest) { this.noiseHit(0.04, 8000, vol, 'highpass', this._d(t), 0.8, null, dest); }
  _clap(t, vol, dest) { for (let k = 0; k < 3; k++) this.noiseHit(0.07, 1500, vol, 'bandpass', this._d(t) + k * 0.012, 1.3, null, dest); }
  _mallet(midi, t, dur, vol, dest) {      // 마림바·실로폰 같은 통통 소리
    this._v(midi, t, dur, { type: 'sine', vol, dest, a: 0.004 });
    this._v(midi + 24, t, dur * 0.25, { type: 'sine', vol: vol * 0.22, dest, a: 0.002 });
    this._v(midi, t, dur * 0.5, { type: 'triangle', vol: vol * 0.3, dest, a: 0.004 });
  }
  _musicBox(midi, t, dur, vol, dest) {    // 오르골 소리
    this._v(midi, t, dur, { type: 'sine', vol, dest, a: 0.006 });
    this._v(midi + 12, t, dur * 0.6, { type: 'sine', vol: vol * 0.28, dest, a: 0.004 });
    this._v(midi + 19, t, dur * 0.3, { type: 'sine', vol: vol * 0.12, dest, a: 0.003 });
  }
  _chime(freqs, t, vol, dest) { freqs.forEach((f, i) => this.tone(f * (1 + i * 0.002), 2.4 - i * 0.3, 'sine', vol / (i + 1), this._d(t), null, dest)); }

  // ---------- 🗼 첫 화면 테마 「노을항의 등대 수호대」 (100 BPM · 라단조 → 바장조로 밝아지는 바다 모험곡) ----------
  startTitle() {
    this.init(); if (!this.ready || this.title) return;
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 2.5);
    g.connect(this.master);
    // 파도 소리: 천천히 밀려왔다 빠진다
    const w = c.createBufferSource(); w.buffer = this.noise; w.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 520;
    const wg = c.createGain(); wg.gain.value = 0.05;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 0.04;
    lfo.connect(lg).connect(wg.gain); w.connect(wf).connect(wg).connect(g); w.start(); lfo.start();
    const st = { g, nodes: [w, lfo] };
    this.title = st;
    const step = 60 / 100 / 2;
    this._run(st, step, (n, t) => this._titleBeat(n, t, g, step));
  }
  stopTitle(fade = 1.0) { this._stopLoop('title', fade); }
  _titleBeat(n, t, g, step) {
    const i = n % 192, bar = Math.floor(i / 8), s = i % 8, sec = bar < 8 ? 0 : bar < 16 ? 1 : 2;
    const C = TITLE_CH[TITLE_PROG[bar]];
    if (s === 0) {   // 현악 패드
      for (const p of C.p) for (const dt of [-7, 7]) this._v(p, t, step * 8 + 0.15, { type: 'sawtooth', vol: sec === 0 ? 0.012 : 0.016, dest: g, a: 0.45, sus: true, r: 0.5, cut: sec === 0 ? 900 : 1500, detune: dt });
    }
    // 반짝이는 아르페지오
    const arp = C.p[[0, 1, 2, 1, 2, 1, 0, 1][s]] + 12;
    this._v(arp, t, step * 0.9, { type: 'triangle', vol: sec === 0 ? 0.034 : 0.026, dest: g });
    // 베이스
    if (s === 0) this._v(C.b, t, step * 3.6, { type: 'triangle', vol: 0.24, dest: g });
    if (s === 4) this._v(C.b + (sec ? 7 : 0), t, step * 2.6, { type: 'triangle', vol: 0.17, dest: g });
    if (sec && s === 6) this._v(C.b + 12, t, step * 1.2, { type: 'triangle', vol: 0.12, dest: g });
    // 멜로디: 1부 플루트 → 2부 호른(영웅적으로) → 3부 현악
    for (const [pos, m, len] of TITLE_MEL[bar]) {
      if (pos !== s) continue;
      const d = len * step * 0.96;
      if (sec === 0) {
        this._v(m, t, d, { type: 'triangle', vol: 0.12, dest: g, a: 0.05, sus: true, r: 0.25, vib: 0.006 });
        this._v(m + 12, t, d, { type: 'sine', vol: 0.025, dest: g, a: 0.05, sus: true, r: 0.25 });
      } else if (sec === 1) {
        this._v(m - 12, t, d, { type: 'sawtooth', vol: 0.075, dest: g, a: 0.06, sus: true, r: 0.2, cut: 1700, vib: 0.004 });
        this._v(m - 12, t, d, { type: 'square', vol: 0.025, dest: g, a: 0.06, sus: true, r: 0.2, cut: 1000 });
        this._v(m, t, d, { type: 'triangle', vol: 0.06, dest: g, a: 0.05, sus: true, r: 0.2 });
      } else {
        this._v(m, t, d, { type: 'sawtooth', vol: 0.045, dest: g, a: 0.08, sus: true, r: 0.3, cut: 2400, vib: 0.005 });
        this._v(m, t, d, { type: 'triangle', vol: 0.08, dest: g, a: 0.06, sus: true, r: 0.3 });
      }
    }
    // 타악기
    if (sec === 0) { if (s === 0 && bar % 2 === 0) this._kick(t, 0.22, g); }
    else {
      if (s === 0 || s === 4 || (s === 7 && bar % 2 === 1)) this._kick(t, 0.32, g);
      if (s === 2 || s === 6) this._snare(t, sec === 1 ? 0.16 : 0.12, g);
      if (s % 2 === 1) this._hat(t, 0.035, g);
    }
    if (bar === 15 && s >= 4) this._v([57, 55, 52, 50][s - 4], t, step * 0.9, { type: 'sine', vol: 0.3, dest: g, a: 0.004 });   // 둥둥둥둥 북 채움
    if ((bar === 8 || bar === 16) && s === 0) this.noiseHit(1.8, 5000, 0.1, 'highpass', this._d(t), 0.6, 9000, g);   // 심벌
    // 등대 종소리 (곡이 시작할 때마다)
    if (bar === 0 && s === 0) this._chime([587, 880, 1175, 1760], t, 0.1, g);
    if (bar === 4 && s === 0) this._chime([440, 659, 880], t, 0.06, g);
    if (bar === 2 && s === 3) this.gullCry(this._d(t), 1.05, g, 0.22);   // 멀리서 갈매기
    if (bar === 5 && s === 5) this.gullCry(this._d(t), 0.95, g, 0.16);
  }

  // ---------- 📖 튜토리얼 「통통 제트보드」 (132 BPM · 다장조 · 통통 튀는 베이스와 마림바) ----------
  startMusic() {
    this.init(); if (!this.ready || this.music) return;
    const c = this.ctx; const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.45, c.currentTime + 0.6);
    g.connect(this.master);
    const st = { g, nodes: [] };
    this.music = st;
    const step = 60 / 132 / 2;
    this._run(st, step, (n, t) => this._beat(n, t, g, step));
  }
  stopMusic() { this._stopLoop('music', 0.6); }
  _beat(n, t, g, step) {
    const i = n % 128, bar = i >> 3, s = i & 7, C = TUT_CH[TUT_PROG[bar]];
    const m = TUT_MEL[i];
    if (m) { this._mallet(m, t, step * 1.5, 0.15, g); this._v(m + 12, t, step * 0.5, { type: 'square', vol: 0.012, dest: g, cut: 3000 }); }
    // 통통 베이스: 근음 ↔ 한 옥타브 위를 번갈아
    if (s % 2 === 0) {
      const b = C.b + (s % 4 === 2 ? 12 : 0);
      this._v(b, t, step * 0.75, { type: 'sine', vol: 0.24, dest: g, a: 0.004 });
      this._v(b, t, step * 0.5, { type: 'square', vol: 0.05, dest: g, cut: 800, a: 0.004 });
    }
    // 뒷박 짧은 화음 (깡충깡충)
    if (s % 2 === 1) for (const p of C.p) this._v(p, t, step * 0.42, { type: 'square', vol: 0.014, dest: g, cut: 2600, a: 0.003 });
    if (s === 0 || s === 4) this._kick(t, 0.34, g);
    if (s === 2 || s === 6) this._clap(t, 0.11, g);
    this._hat(t, s % 2 ? 0.022 : 0.036, g);
    if (bar % 4 === 3 && s === 6) this.tone(260, 0.28, 'sine', 0.12, this._d(t), 900, g);           // 보잉~
    if ((bar === 7 || bar === 15) && s === 4) [84, 88, 91, 96].forEach((x, k) => this._mallet(x, t + k * step * 0.25, step, 0.08, g));   // 반짝 글리산도
  }

  // ---------- 🌙 쉬는 시간 「등대 아래 쉼표」 (72 BPM · 바장조 · 오르골 · 정확히 5분 뒤 끝남) ----------
  // remain: 남은 초 (새로고침 뒤 이어서 틀 때는 남은 시간만큼만)
  startBreak(remain = 300) {
    this.init(); if (!this.ready) return;
    this._stopLoop('brk', 0.3);
    const c = this.ctx, g = c.createGain(), t0 = c.currentTime + 0.05;
    const total = Math.max(3, remain), end = t0 + total, peak = 0.55;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(3, total / 3));
    g.gain.setValueAtTime(peak, Math.max(t0 + Math.min(3, total / 3) + 0.01, end - 8));
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(this.master);
    const w = c.createBufferSource(); w.buffer = this.noise; w.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 420;
    const wg = c.createGain(); wg.gain.value = 0.035;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 0.03;
    lfo.connect(lg).connect(wg.gain); w.connect(wf).connect(wg).connect(g); w.start(t0); lfo.start(t0); w.stop(end + 0.1); lfo.stop(end + 0.1);
    const st = { g, nodes: [w, lfo], end };
    this.brk = st;
    const step = 60 / 72 / 2, skip = Math.max(0, Math.round((300 - total) / step));   // 이어서 틀면 곡 중간부터
    this._run(st, step, (n, t) => { if (t < end - 0.6) this._breakBeat(n + skip, t, g, step, end); });
    st.endTimer = setTimeout(() => { if (this.brk === st) { this.brk = null; st.dead = true; clearInterval(st.timer); setTimeout(() => { try { g.disconnect(); } catch (e) { /* 무시 */ } }, 500); } }, total * 1000 + 400);
  }
  stopBreak() { this._stopLoop('brk', 1.2); }
  breakChime() { if (!this.ready) return; this._chime([1047, 1568, 2093], this.ctx.currentTime + 0.02, 0.07, this.brk ? this.brk.g : this.master); }
  _breakBeat(n, t, g, step, end) {
    const bar = Math.floor(n / 8), s = n % 8, k = bar % 16, C = BRK_CH[BRK_PROG[k]];
    const left = end - t;
    if (s === 0) {   // 따뜻한 패드
      const len = Math.min(step * 8 + 0.6, left);
      for (const p of C.p) { this._v(p, t, len, { type: 'sine', vol: 0.03, dest: g, a: 1.0, sus: true, r: 0.8 }); this._v(p - 12, t, len, { type: 'triangle', vol: 0.012, dest: g, a: 1.2, sus: true, r: 0.8 }); }
    }
    if (bar < 4 || bar >= 84) return;          // 처음과 끝은 패드와 파도만
    const arpOn = (bar >= 4 && bar < 20) || (bar >= 36 && bar < 52) || (bar >= 68 && bar < 84);
    const melOn = bar >= 20 && bar < 84;
    if (arpOn) { const a = [C.b + 12, C.p[1], C.p[2], C.p[1] + 12][s % 4]; this._v(a, t, step * 1.8, { type: 'triangle', vol: 0.03, dest: g, a: 0.01 }); }
    if (bar >= 36 && bar < 68 && (s === 0 || s === 4)) this._v(C.b, t, step * 3.5, { type: 'sine', vol: 0.13, dest: g, a: 0.05 });
    if (melOn) {
      const up = bar >= 52 && bar < 68 ? 12 : 0;
      for (const [pos, m, len] of BRK_MEL[k]) if (pos === s && (up === 0 || len >= 4)) this._musicBox(m + up, t, Math.min(len * step * 1.3, left), up ? 0.06 : 0.085, g);
    }
  }

  // ---------- 효과음 ----------
  // ---------- 🥟 셩지엔빠오 ----------
  baoGet() { const B = this.itemBus || this.master; [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.28, i * 0.07, null, B)); this.tone(392, 0.4, 'sine', 0.25, 0, 784, B); }
  chomp() { const B = this.itemBus || this.master; for (let i = 0; i < 3; i++) { this.noiseHit(0.07, 1200 + i * 300, 0.35, 'bandpass', i * 0.13, 2, 500, B); this.tone(220 - i * 20, 0.07, 'square', 0.12, i * 0.13, 140, B); } this.tone(660, 0.18, 'triangle', 0.18, 0.42, 990, B); }
  // 한 입 앙! (i: 몇 번째 입)
  bite(i = 0) { const B = this.itemBus || this.master; this.noiseHit(0.08, 1400 + i * 250, 0.4, 'bandpass', 0, 2, 600, B); this.tone(240 - i * 25, 0.08, 'square', 0.13, 0, 150, B); if (i === 2) this.tone(660, 0.2, 'triangle', 0.2, 0.12, 990, B); }
  // 오물오물 (작고 말랑한 씹는 소리)
  chew() { if (!this.ready) return; this.noiseHit(0.06, 700 + Math.random() * 300, 0.16, 'bandpass', 0, 3, 450, this.master); this.tone(170 + Math.random() * 30, 0.05, 'sine', 0.07, 0, 130, this.master); }
  // 만두가 폴짝 (접시 → 손)
  bunPop() { const B = this.itemBus || this.master; this.tone(520, 0.12, 'sine', 0.22, 0, 1040, B); }
  sitDown() { const B = this.itemBus || this.master; this.tone(300, 0.25, 'sine', 0.3, 0, 150, B); this.noiseHit(0.15, 400, 0.25, 'lowpass', 0, 1, null, B); }
  // 꺼억~ (많이 먹을수록 길고 크게)
  burp(size = 1) {
    if (!this.ready) return;
    const c = this.ctx, B = this.itemBus || this.master, t = c.currentTime, dur = 0.45 + Math.min(1.2, size * 0.12);
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, t); o.frequency.linearRampToValueAtTime(85, t + dur * 0.6); o.frequency.linearRampToValueAtTime(70, t + dur);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 24; lg.gain.value = 18; lfo.connect(lg).connect(o.frequency);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 2.5;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.04); g.gain.setValueAtTime(0.75, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(B); o.start(t); o.stop(t + dur + 0.05); lfo.start(t); lfo.stop(t + dur + 0.05);
    this.noiseHit(dur * 0.8, 300, 0.25, 'lowpass', 0, 1, 120, B);
    [523, 659, 784].forEach((fq, i) => this.tone(fq, 0.18, 'triangle', 0.15, dur + 0.1 + i * 0.08, null, B));
  }
  // 꾹 눌러 높이 뛰는 중: 위로 솟는 소리
  jumpHigh() { const B = this.itemBus || this.master; this.tone(300, 0.45, 'triangle', 0.22, 0, 1200, B); this.noiseHit(0.4, 900, 0.12, 'bandpass', 0, 1.5, 4000, B); }
  jump() { this.tone(320, 0.18, 'square', 0.06, 0, 640); this.noiseHit(0.15, 1800, 0.08, 'highpass'); }
  land(power) { this.noiseHit(0.18, 500, Math.min(0.35, 0.08 + power * 0.012)); }
  wire() { this.tone(1200, 0.12, 'sawtooth', 0.05, 0, 300); this.noiseHit(0.2, 3000, 0.12, 'bandpass', 0, 2, 800); }
  release() { this.noiseHit(0.35, 600, 0.2, 'bandpass', 0, 1, 2400); }
  boost() { this.tone(220, 0.4, 'sawtooth', 0.08, 0, 880); this.noiseHit(0.4, 1200, 0.12, 'bandpass', 0, 1, 4000); }
  nitro() { this.tone(160, 0.7, 'sawtooth', 0.11, 0, 900); this.noiseHit(0.8, 600, 0.22, 'bandpass', 0, 1, 5000); this.tone(1320, 0.25, 'triangle', 0.08, 0.05); }
  miniBoost() { this.tone(400, 0.22, 'sawtooth', 0.06, 0, 900); }
  gauge() { [880, 1320].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.1, i * 0.07)); }
  splash() { this.noiseHit(0.9, 1400, 0.45, 'lowpass', 0, 0.5, 200); this.noiseHit(0.5, 3000, 0.15, 'highpass', 0.05); }
  bounce() { this.tone(180, 0.35, 'sine', 0.2, 0, 520); }
  checkpoint() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.14, i * 0.08)); }
  bell() { [392, 523, 784, 1046, 1568].forEach((f, i) => this.tone(f * (1 + i * 0.003), 2.6 - i * 0.3, 'sine', 0.12 / (i + 1) + 0.04, 0)); }
  // 출발 카운트다운: 삐-(3·2·1) → 삐이익(GO) — 엔진 소리에 묻히지 않게 크게
  count(n) {
    const B = this.itemBus || this.master;
    if (n > 0) {
      this.tone(880, 0.45, 'triangle', 0.75, 0, null, B);
      this.tone(880, 0.35, 'square', 0.3, 0, null, B);
      this.tone(1760, 0.3, 'triangle', 0.3, 0, null, B);
      this.tone(440, 0.4, 'sine', 0.35, 0, null, B);
    } else {
      [1320, 1660, 1980].forEach((f) => this.tone(f, 0.75, 'triangle', 0.3, 0, null, B));
      this.tone(1320, 0.5, 'square', 0.14, 0, null, B);
      this.noiseHit(0.35, 3000, 0.2, 'bandpass', 0, 1, 6000, B);
    }
  }
  finish() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.13, i * 0.12)); }
  lap() { [659, 784, 988, 1319].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.12, i * 0.09)); }
  fail() { [440, 370, 311, 262].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, i * 0.18)); }
  warn() { this.tone(740, 0.15, 'square', 0.06); this.tone(740, 0.15, 'square', 0.06, 0.22); }
  roar() { this.tone(70, 1.4, 'sawtooth', 0.22, 0, 45); this.noiseHit(1.3, 300, 0.25, 'lowpass', 0, 2, 120); }
  breath() { this.noiseHit(3.0, 200, 0.3, 'bandpass', 0, 1.5, 900); }
  click() { this.tone(900, 0.05, 'square', 0.04); }
  swoosh() { this.noiseHit(0.6, 300, 0.3, 'bandpass', 0, 1, 1500); }
  pickup() { [784, 1175, 1568].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.12, i * 0.06)); }
  thunder() { this.noiseHit(2.6, 160, 0.5, 'lowpass', 0.25, 0.7, 50); this.noiseHit(0.5, 900, 0.25, 'lowpass', 0.2, 0.5, 200); }
  itemGet() { [523, 784, 1046, 1568].forEach((f, i) => this.tone(f, 0.15, 'square', 0.05, i * 0.05)); }
  itemUse() { this.tone(600, 0.15, 'triangle', 0.12, 0, 1200); }
  slip() { this.tone(1100, 0.7, 'sine', 0.14, 0, 180); this.noiseHit(0.3, 2000, 0.08, 'highpass'); }
  freeze() { [1760, 2349, 2794].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.07, i * 0.05)); this.noiseHit(0.6, 5000, 0.12, 'highpass'); }
  correct() { [784, 1046, 1319].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.14, i * 0.08)); }
  wrong() { this.tone(180, 0.5, 'square', 0.1); this.tone(140, 0.5, 'square', 0.08, 0.15); }
  gong() { this.tone(196, 1.6, 'sine', 0.2); this.tone(294, 1.2, 'sine', 0.1, 0.01); this.noiseHit(0.4, 800, 0.1, 'bandpass'); }
  bump() { this.noiseHit(0.15, 300, 0.3, 'lowpass'); this.tone(110, 0.15, 'sine', 0.2); }
  caught() { this.tone(90, 1.0, 'sawtooth', 0.2, 0, 40); this.noiseHit(0.8, 400, 0.3, 'lowpass', 0, 2, 100); }
  heartbeat(v = 1) { this.tone(62, 0.12, 'sine', 0.35 * v); this.tone(55, 0.12, 'sine', 0.28 * v, 0.17); }
  gull() { this.tone(1500, 0.12, 'square', 0.05, 0, 900); this.tone(1400, 0.14, 'square', 0.05, 0.16, 800); }
  seaSkip() { this.tone(200, 0.4, 'sine', 0.2, 0, 800); this.noiseHit(0.3, 2000, 0.15, 'highpass'); }
  shield() { this.tone(500, 0.5, 'sine', 0.15, 0, 1500); }

  // ---------- 5. 아이템마다 어울리는 큰 효과음 ----------
  // 갈매기 울음 한 번 ("끼-룩"): 높게 치솟았다가 꺾여 내려오는 거친 소리
  gullCry(delay = 0, pitch = 1, dest = null, vol = 1) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + delay, B = dest || this.itemBus;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300 * pitch; f.Q.value = 1.6;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.36 * vol, t + 0.03); g.gain.setValueAtTime(0.3 * vol, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    f.connect(g).connect(B);
    for (const [type, mul] of [['sawtooth', 1], ['square', 1.5]]) {
      const o = c.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(1300 * pitch * mul, t);
      o.frequency.exponentialRampToValueAtTime(2700 * pitch * mul, t + 0.09);   // 끼-
      o.frequency.exponentialRampToValueAtTime(2300 * pitch * mul, t + 0.18);
      o.frequency.exponentialRampToValueAtTime(1100 * pitch * mul, t + 0.4);    // -룩
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 38; lg.gain.value = 90 * pitch * mul;
      lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + 0.45);
      o.connect(f); o.start(t); o.stop(t + 0.45);
    }
    this.noiseHit(0.25, 3200 * pitch, 0.12 * vol, 'bandpass', delay, 2, 1600, B);
  }
  // 끼룩끼룩 (여러 마리)
  gullCall() { this.gullCry(0, 1); this.gullCry(0.38, 1.08); this.gullCry(0.95, 0.94); this.gullCry(1.3, 1.12); }

  item(id) {
    if (!this.ready) return;
    const B = this.itemBus;
    switch (id) {
      case 'rocket': // 점화 → 제트 굉음
        this.tone(90, 0.25, 'square', 0.3, 0, 60, B);
        this.noiseHit(1.6, 300, 0.55, 'bandpass', 0.05, 0.8, 2800, B);
        this.tone(120, 1.5, 'sawtooth', 0.32, 0.05, 900, B);
        this.tone(240, 1.2, 'sawtooth', 0.16, 0.1, 1700, B);
        break;
      case 'jump': // 보잉~ 용수철
        this.tone(160, 0.55, 'square', 0.28, 0, 1100, B);
        this.tone(220, 0.5, 'triangle', 0.3, 0.02, 1500, B);
        for (let i = 0; i < 4; i++) this.tone(700 + i * 160, 0.09, 'sine', 0.2 - i * 0.03, 0.3 + i * 0.07, null, B);
        break;
      case 'dash': // 슉! 바람 가르기 + 번쩍
        this.noiseHit(0.45, 600, 0.65, 'bandpass', 0, 1.2, 6000, B);
        this.tone(1800, 0.25, 'sawtooth', 0.22, 0, 300, B);
        this.tone(2600, 0.12, 'triangle', 0.18, 0.06, null, B);
        break;
      case 'gull': // 끼룩끼룩 + 날갯짓
        this.gullCall();
        for (let i = 0; i < 5; i++) this.noiseHit(0.12, 500, 0.3, 'lowpass', 0.15 + i * 0.16, 1, 200, B);
        break;
      case 'banana': // 휘이~익 (슬라이드 휘슬) + 툭
        this.tone(1500, 0.6, 'sine', 0.35, 0, 300, B);
        this.tone(1520, 0.6, 'sine', 0.2, 0, 310, B);
        this.noiseHit(0.12, 700, 0.5, 'lowpass', 0.6, 1, null, B);
        this.tone(140, 0.18, 'sine', 0.4, 0.6, 90, B);
        break;
      case 'giant': // 쿵! 쿵! 힘이 솟는 소리
        for (let i = 0; i < 3; i++) { this.tone(70 - i * 6, 0.35, 'sine', 0.55, i * 0.22, 40, B); this.noiseHit(0.25, 220, 0.45, 'lowpass', i * 0.22, 1, 80, B); }
        [262, 330, 392, 523, 659].forEach((f, i) => this.tone(f, 0.3, 'square', 0.12, 0.55 + i * 0.06, null, B));
        this.tone(110, 0.9, 'sawtooth', 0.22, 0.55, 220, B);
        break;
      case 'magnet': // 위잉 위잉 (자석 끌어당김)
        for (let i = 0; i < 3; i++) this.tone(180, 0.32, 'sawtooth', 0.22, i * 0.28, 520, B);
        this.tone(880, 1.0, 'sine', 0.12, 0, 1320, B);
        break;
      case 'shield': // 반짝이는 방울 + 공명
        [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.18, i * 0.05, null, B));
        this.tone(300, 0.9, 'sine', 0.3, 0, 900, B);
        break;
      case 'jjajang': // 징~ + 중국풍 5음 장식음 + 후루룩
        this.tone(196, 1.8, 'sine', 0.4, 0, null, B); this.tone(294, 1.4, 'sine', 0.2, 0.01, null, B);
        this.noiseHit(0.5, 900, 0.3, 'bandpass', 0, 1, null, B);
        [587, 659, 784, 880, 1047].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.22, 0.25 + i * 0.08, null, B));
        this.noiseHit(0.5, 2500, 0.35, 'bandpass', 0.75, 3, 600, B);
        break;
      default: this.itemUse();
    }
  }
}

// ---------- 🎼 악보 ----------
// 첫 화면 테마: 1~8마디(잔잔한 바다) · 9~16마디(호른의 모험 테마) · 17~24마디(밝아지는 다리)
const TITLE_CH = {
  Dm: { b: 38, p: [62, 65, 69] }, Bb: { b: 34, p: [58, 62, 65] }, F: { b: 41, p: [60, 65, 69] }, C: { b: 36, p: [60, 64, 67] },
  Gm: { b: 43, p: [58, 62, 67] }, A: { b: 45, p: [61, 64, 69] }, Am: { b: 45, p: [60, 64, 69] },
};
const TITLE_PROG = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'Dm', 'Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'A'];
const TITLE_MEL = [   // [마디 안 위치(8분음표), 음, 길이]
  [[0, 69, 2], [2, 74, 2], [4, 76, 1], [5, 77, 3]], [[0, 76, 2], [2, 74, 2], [4, 70, 4]],
  [[0, 72, 2], [2, 69, 2], [4, 72, 1], [5, 77, 3]], [[0, 76, 6], [6, 72, 2]],
  [[0, 69, 2], [2, 74, 2], [4, 76, 1], [5, 77, 3]], [[0, 79, 2], [2, 77, 2], [4, 74, 4]],
  [[0, 74, 2], [2, 77, 2], [4, 79, 2], [6, 82, 2]], [[0, 81, 8]],
  [[0, 74, 3], [3, 74, 1], [4, 81, 4]], [[0, 79, 1], [1, 77, 1], [2, 79, 2], [4, 74, 4]],
  [[0, 72, 3], [3, 72, 1], [4, 77, 2], [6, 81, 2]], [[0, 79, 6], [6, 76, 2]],
  [[0, 74, 3], [3, 74, 1], [4, 81, 3], [7, 84, 1]], [[0, 82, 2], [2, 81, 2], [4, 79, 2], [6, 77, 2]],
  [[0, 76, 2], [2, 79, 2], [4, 84, 4]], [[0, 86, 8]],
  [[0, 77, 2], [2, 74, 2], [4, 77, 2], [6, 82, 2]], [[0, 79, 4], [4, 76, 4]],
  [[0, 76, 2], [2, 72, 2], [4, 76, 2], [6, 81, 2]], [[0, 77, 4], [4, 74, 4]],
  [[0, 74, 2], [2, 79, 2], [4, 82, 2], [6, 86, 2]], [[0, 84, 3], [3, 82, 1], [4, 79, 4]],
  [[0, 81, 2], [2, 77, 2], [4, 72, 2], [6, 77, 2]], [[0, 76, 4], [4, 73, 4]],
];
// 튜토리얼: 16마디 × 8분음표 (0 = 쉼표)
const TUT_CH = {
  C: { b: 36, p: [64, 67, 72] }, Am: { b: 45, p: [64, 69, 72] }, F: { b: 41, p: [65, 69, 72] }, G: { b: 43, p: [62, 67, 71] },
  Dm: { b: 38, p: [62, 65, 69] }, Em: { b: 40, p: [64, 67, 71] },
};
const TUT_PROG = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'G'];
const TUT_MEL = [
  72, 0, 76, 79, 0, 76, 72, 0, 74, 0, 76, 0, 72, 0, 69, 0, 77, 0, 76, 77, 0, 81, 79, 0, 79, 0, 0, 74, 76, 0, 79, 0,
  84, 0, 79, 76, 0, 79, 84, 0, 81, 0, 79, 0, 76, 0, 72, 0, 74, 77, 81, 0, 79, 77, 76, 74, 72, 0, 79, 0, 72, 0, 0, 0,
  81, 0, 81, 79, 81, 0, 84, 0, 83, 0, 79, 0, 74, 0, 79, 0, 79, 0, 76, 0, 71, 0, 76, 79, 81, 0, 0, 0, 76, 0, 72, 0,
  77, 0, 81, 0, 84, 0, 81, 0, 79, 0, 83, 0, 86, 0, 83, 0, 84, 0, 79, 0, 76, 79, 84, 0, 86, 0, 0, 0, 79, 0, 0, 0,
];
// 쉬는 시간: 16마디를 돌며 악기가 하나씩 들어왔다 빠진다
const BRK_CH = {
  F: { b: 41, p: [65, 69, 72] }, Am: { b: 45, p: [64, 69, 72] }, Bb: { b: 46, p: [65, 70, 74] }, C: { b: 48, p: [64, 67, 72] },
  Dm: { b: 50, p: [62, 65, 69] }, Gm: { b: 43, p: [62, 67, 70] },
};
const BRK_PROG = ['F', 'Am', 'Bb', 'C', 'F', 'Dm', 'Gm', 'C', 'Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'F'];
const BRK_MEL = [
  [[0, 72, 4], [4, 69, 2], [6, 72, 2]], [[0, 76, 4], [4, 74, 2], [6, 72, 2]], [[0, 74, 6], [6, 70, 2]], [[0, 72, 8]],
  [[0, 69, 2], [2, 72, 2], [4, 77, 4]], [[0, 76, 2], [2, 74, 2], [4, 72, 4]], [[0, 70, 2], [2, 74, 2], [4, 72, 2], [6, 70, 2]], [[0, 67, 8]],
  [[0, 74, 4], [4, 77, 4]], [[0, 76, 4], [4, 72, 4]], [[0, 72, 2], [2, 76, 2], [4, 81, 4]], [[0, 79, 2], [2, 77, 2], [4, 74, 4]],
  [[0, 74, 4], [4, 77, 2], [6, 74, 2]], [[0, 72, 4], [4, 70, 2], [6, 67, 2]], [[0, 69, 8]], [[0, 65, 8]],
];
