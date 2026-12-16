// 합성 효과음 + 배경음악 (외부 음원 없이 WebAudio로 생성)
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.ready = false; this.music = null; }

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

  // ---------- 1. 튜토리얼 배경음악 (경쾌한 항구 모험곡, 직접 작곡) ----------
  startMusic() {
    this.init(); if (!this.ready || this.music) return;
    const c = this.ctx; const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.42, c.currentTime + 1.2);
    g.connect(this.master);
    const step = 60 / 112 / 2; let n = 0, next = c.currentTime + 0.12;
    const music = { g, timer: 0 };
    const tick = () => {
      if (this.music !== music) return;
      while (next < c.currentTime + 0.3) { this._beat(n, next, g, step); n++; next += step; }
    };
    this.music = music; music.timer = setInterval(tick, 60); tick();
  }
  stopMusic() {
    if (!this.music) return;
    const m = this.music; this.music = null; clearInterval(m.timer);
    const t = this.ctx.currentTime;
    m.g.gain.cancelScheduledValues(t); m.g.gain.setValueAtTime(Math.max(0.0001, m.g.gain.value), t);
    m.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    setTimeout(() => { try { m.g.disconnect(); } catch (e) { /* 무시 */ } }, 1000);
  }
  _note(midi, t, dur, type, vol, dest) {
    const c = this.ctx; const f = 440 * Math.pow(2, (midi - 69) / 12);
    const o = c.createOscillator(), e = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + 0.015); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e).connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  _beat(n, t, g, step) {
    const MEL = [
      72, 0, 76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 72, 0, 0, 0,
      69, 0, 72, 0, 76, 0, 74, 72, 74, 0, 0, 0, 0, 0, 0, 0,
      72, 0, 74, 0, 76, 0, 79, 0, 81, 0, 79, 0, 76, 0, 74, 0,
      76, 0, 74, 0, 72, 0, 74, 0, 79, 0, 0, 0, 67, 0, 0, 0,
    ];
    const BASS = [48, 45, 41, 43];
    const CH = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
    const i = n % 64, bar = Math.floor(i / 16), s = i % 16;
    if (MEL[i]) this._note(MEL[i], t, step * 1.8, 'triangle', 0.17, g);
    if (s % 4 === 0) this._note(BASS[bar] + (s === 8 ? 7 : 0), t, step * 1.7, 'sine', 0.34, g);
    if (s % 4 === 2) for (const x of CH[bar]) this._note(x, t, step * 0.9, 'square', 0.022, g);
    if (s % 8 === 0) this.tone(130, 0.18, 'sine', 0.3, t - this.ctx.currentTime, 50, g);
    if (s % 2 === 1) this.noiseHit(0.05, 7000, 0.05, 'highpass', t - this.ctx.currentTime, 0.8, null, g);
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
  gullCry(delay = 0, pitch = 1) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + delay, B = this.itemBus;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300 * pitch; f.Q.value = 1.6;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.36, t + 0.03); g.gain.setValueAtTime(0.3, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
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
    this.noiseHit(0.25, 3200 * pitch, 0.12, 'bandpass', delay, 2, 1600, B);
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
