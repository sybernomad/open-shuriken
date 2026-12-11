// Audio System: all sounds are synthesized with WebAudio (no asset files).

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuf = null;
  }

  /** Must be called from a user gesture (mobile autoplay rules). */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.7;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.7;
  }

  noise(dur, { type = 'bandpass', f0 = 1000, f1 = f0, q = 1, vol = 0.5, attack = 0.005 } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = type; filt.Q.value = q;
    filt.frequency.setValueAtTime(f0, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  tone(dur, { wave = 'sine', f0 = 440, f1 = f0, vol = 0.3, delay = 0 } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  throw(power = 1) { this.noise(0.22, { f0: 600 + power * 900, f1: 3500, q: 2, vol: 0.35 }); }
  slice() {
    this.noise(0.12, { type: 'highpass', f0: 4000, f1: 9000, vol: 0.5 });
    this.tone(0.15, { wave: 'triangle', f0: 1800, f1: 700, vol: 0.12 });
  }
  splat() {
    this.noise(0.25, { type: 'lowpass', f0: 900, f1: 120, vol: 0.7, attack: 0.002 });
    this.tone(0.18, { f0: 160, f1: 50, vol: 0.4 });
  }
  hit() {
    this.tone(0.12, { wave: 'square', f0: 220, f1: 110, vol: 0.12 });
    this.noise(0.1, { type: 'lowpass', f0: 1500, f1: 300, vol: 0.4 });
  }
  thunk() {
    this.tone(0.1, { wave: 'triangle', f0: 180, f1: 70, vol: 0.35 });
    this.noise(0.06, { type: 'bandpass', f0: 700, q: 3, vol: 0.3 });
  }
  clang() {
    this.tone(0.35, { wave: 'square', f0: 1240, f1: 1180, vol: 0.06 });
    this.tone(0.4, { wave: 'sine', f0: 2650, f1: 2500, vol: 0.08 });
    this.noise(0.05, { type: 'highpass', f0: 3000, vol: 0.3 });
  }
  thunder() {
    this.noise(2.2, { type: 'lowpass', f0: 380, f1: 60, vol: 0.7, attack: 0.02 });
    this.noise(0.4, { type: 'lowpass', f0: 1500, f1: 300, vol: 0.4 });
  }
  smash() { this.noise(0.3, { type: 'lowpass', f0: 2000, f1: 200, vol: 0.6 }); }
  combo(n) { this.tone(0.15, { wave: 'triangle', f0: 600 + n * 150, f1: 900 + n * 200, vol: 0.18 }); }
  click() { this.tone(0.05, { wave: 'triangle', f0: 900, vol: 0.12 }); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(0.25, { wave: 'triangle', f0: f, vol: 0.2, delay: i * 0.11 }));
  }
  lose() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(0.3, { wave: 'sawtooth', f0: f, f1: f * 0.97, vol: 0.08, delay: i * 0.15 }));
  }
}
