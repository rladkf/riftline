// 합성 효과음 (외부 음원 없이 WebAudio로 생성)
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.ready = false; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = new AC(); this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.55; this.master.connect(ctx.destination);
    // 노이즈 버퍼
    const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    // 엔진 험
    this.eng = ctx.createOscillator(); this.eng.type = 'sawtooth'; this.eng.frequency.value = 60;
    this.engF = ctx.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.frequency.value = 400;
    this.engG = ctx.createGain(); this.engG.gain.value = 0;
    this.eng.connect(this.engF).connect(this.engG).connect(this.master); this.eng.start();
    // 바람
    this.wind = ctx.createBufferSource(); this.wind.buffer = buf; this.wind.loop = true;
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 600; this.windF.Q.value = 0.6;
    this.windG = ctx.createGain(); this.windG.gain.value = 0;
    this.wind.connect(this.windF).connect(this.windG).connect(this.master); this.wind.start();
    // 바다 앰비언트
    this.sea = ctx.createBufferSource(); this.sea.buffer = buf; this.sea.loop = true;
    this.seaF = ctx.createBiquadFilter(); this.seaF.type = 'lowpass'; this.seaF.frequency.value = 380;
    this.seaG = ctx.createGain(); this.seaG.gain.value = 0.05;
    this.sea.connect(this.seaF).connect(this.seaG).connect(this.master); this.sea.start();
    this.ready = true;
  }

  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.55; }

  motion(speed, boosting, airborne, active, t) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, speed / 40);
    this.engG.gain.setTargetAtTime(active ? 0.035 + s * 0.05 + (boosting ? 0.04 : 0) : 0, now, 0.1);
    this.eng.frequency.setTargetAtTime(55 + s * 90 + (boosting ? 40 : 0) + (airborne ? 20 : 0), now, 0.1);
    this.engF.frequency.setTargetAtTime(300 + s * 900, now, 0.1);
    this.windG.gain.setTargetAtTime(active ? s * s * 0.22 : 0, now, 0.15);
    this.windF.frequency.setTargetAtTime(400 + s * 1200, now, 0.2);
    this.seaG.gain.setTargetAtTime(0.04 + 0.015 * Math.sin(t * 0.4), now, 0.5);
  }

  tone(freq, dur, type = 'sine', vol = 0.2, delay = 0, slideTo = null) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  noiseHit(dur, freq, vol = 0.3, type = 'lowpass', delay = 0, q = 0.8, freqTo = null) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  jump() { this.tone(320, 0.18, 'square', 0.06, 0, 640); this.noiseHit(0.15, 1800, 0.08, 'highpass'); }
  land(power) { this.noiseHit(0.18, 500, Math.min(0.35, 0.08 + power * 0.012)); }
  wire() { this.tone(1200, 0.12, 'sawtooth', 0.05, 0, 300); this.noiseHit(0.2, 3000, 0.12, 'bandpass', 0, 2, 800); }
  release() { this.noiseHit(0.35, 600, 0.2, 'bandpass', 0, 1, 2400); }
  boost() { this.tone(220, 0.4, 'sawtooth', 0.08, 0, 880); this.noiseHit(0.4, 1200, 0.12, 'bandpass', 0, 1, 4000); }
  splash() { this.noiseHit(0.9, 1400, 0.45, 'lowpass', 0, 0.5, 200); this.noiseHit(0.5, 3000, 0.15, 'highpass', 0.05); }
  bounce() { this.tone(180, 0.35, 'sine', 0.2, 0, 520); }
  checkpoint() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.14, i * 0.08)); }
  bell() { [392, 523, 784, 1046, 1568].forEach((f, i) => this.tone(f * (1 + i * 0.003), 2.6 - i * 0.3, 'sine', 0.12 / (i + 1) + 0.04, 0)); }
  count(n) { this.tone(n > 0 ? 520 : 1040, n > 0 ? 0.18 : 0.5, 'square', 0.08); }
  finish() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.13, i * 0.12)); }
  fail() { [440, 370, 311, 262].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, i * 0.18)); }
  warn() { this.tone(740, 0.15, 'square', 0.06); this.tone(740, 0.15, 'square', 0.06, 0.22); }
  roar() { this.tone(70, 1.4, 'sawtooth', 0.22, 0, 45); this.noiseHit(1.3, 300, 0.25, 'lowpass', 0, 2, 120); }
  breath() { this.noiseHit(3.0, 200, 0.3, 'bandpass', 0, 1.5, 900); }
  click() { this.tone(900, 0.05, 'square', 0.04); }
  swoosh() { this.noiseHit(0.6, 300, 0.3, 'bandpass', 0, 1, 1500); }
  pickup() { [784, 1175, 1568].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.12, i * 0.06)); }
  thunder() { this.noiseHit(2.6, 160, 0.5, 'lowpass', 0.25, 0.7, 50); this.noiseHit(0.5, 900, 0.25, 'lowpass', 0.2, 0.5, 200); }
}
