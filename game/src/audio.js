// All sound is synthesized with WebAudio — no files, no network.
// Engine note follows throttle, wind follows airspeed, plus ring chimes,
// stall and gear warnings, crate drops, touchdown thumps and a soft pad.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.started = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0;
    this.master.connect(ctx.destination);

    // engine: two detuned saws through a low-pass, pitch from throttle
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(lp); this.oscB.connect(lp);
    lp.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();

    // wind: filtered noise, gain from airspeed
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    wind.connect(this.windFilter); this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    wind.start();

    // gentle pad chord for menus and cruise
    this.padGain = ctx.createGain(); this.padGain.gain.value = 0.0;
    this.padGain.connect(this.master);
    [196, 246.9, 293.7, 392].forEach((fq, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = fq;
      const g = ctx.createGain(); g.gain.value = 0.16 / (i + 1);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + i * 0.03;
      const lg = ctx.createGain(); lg.gain.value = 0.05;
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(this.padGain); o.start(); lfo.start();
    });
    this.started = true;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.9 : 0;
  }

  // called every frame while flying
  flight(throttle, speed, stalled, rain) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + throttle * 96 + speed * 0.22;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.05 + throttle * 0.11, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, speed / 700) + (rain ? 0.05 : 0), t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + speed * 7, t, 0.15);
    this.padGain.gain.setTargetAtTime(0.028, t, 0.6);
    if (stalled && (!this.lastStallBeep || t - this.lastStallBeep > 0.55)) {
      this.lastStallBeep = t;
      this.tone(1180, 0.13, 'square', 0.05);
    }
  }

  quiet() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, t, 0.2);
    this.windGain.gain.setTargetAtTime(0, t, 0.2);
    this.padGain.gain.setTargetAtTime(0.05, t, 0.6);
  }

  tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noiseBurst(dur, vol, freq) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  ring(combo = 0) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 8));
    this.tone(base, 0.35, 'sine', 0.14);
    this.tone(base * 1.5, 0.45, 'sine', 0.11, 0.07);
    this.tone(base * 2, 0.6, 'triangle', 0.08, 0.14);
  }

  drop() { this.tone(900, 0.7, 'sine', 0.07, 0, 240); }
  crateHit(good) {
    if (good) { this.tone(523, 0.2, 'triangle', 0.13); this.tone(784, 0.35, 'triangle', 0.13, 0.1); }
    else this.noiseBurst(0.25, 0.12, 500);
  }

  gear() { this.noiseBurst(0.18, 0.1, 900); this.tone(220, 0.16, 'square', 0.05, 0.12); }
  click() { this.tone(840, 0.07, 'triangle', 0.08); }
  warn() { this.tone(980, 0.16, 'square', 0.06); this.tone(980, 0.16, 'square', 0.06, 0.22); }
  touchdown(soft) {
    this.noiseBurst(soft ? 0.3 : 0.55, soft ? 0.14 : 0.3, soft ? 700 : 420);
    if (soft) { this.tone(659, 0.3, 'triangle', 0.1, 0.15); this.tone(988, 0.5, 'triangle', 0.1, 0.3); }
  }

  crash() {
    this.noiseBurst(1.1, 0.4, 300);
    this.tone(140, 0.9, 'sawtooth', 0.14, 0, 42);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((fq, i) => this.tone(fq, 0.55, 'triangle', 0.13, i * 0.16));
    this.tone(1319, 0.9, 'sine', 0.1, 0.68);
  }

  thunder() {
    this.noiseBurst(1.6, 0.22, 180);
    this.noiseBurst(0.7, 0.12, 900);
  }
}
