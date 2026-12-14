// Âm thanh 8-bit tổng hợp bằng WebAudio, không cần file âm thanh.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  _ctx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, { dur = 0.08, type = 'square', vol = 0.045, delay = 0, slide = 0 } = {}) {
    const ctx = this._ctx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.linearRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  blip()   { this.tone(880, { dur: 0.06 }); this.tone(1320, { dur: 0.05, delay: 0.04, vol: 0.03 }); }
  place()  { this.tone(660, { dur: 0.05 }); this.tone(990, { dur: 0.08, delay: 0.05 }); }
  erase()  { this.tone(520, { dur: 0.06 }); this.tone(300, { dur: 0.1, delay: 0.05 }); }
  deny()   { this.tone(180, { dur: 0.12, type: 'sawtooth', vol: 0.03 }); }
  shake()  { this.tone(150, { dur: 0.2, type: 'triangle', vol: 0.09, slide: -70 }); }
  spin()   { [523, 659, 784].forEach((f, i) => this.tone(f, { dur: 0.06, delay: i * 0.04, type: 'triangle' })); }
  chime()  { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, { dur: 0.12, delay: i * 0.07 })); }
  sparkle(){ [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => this.tone(f, { dur: 0.1, delay: i * 0.05, type: 'triangle', vol: 0.05 })); }
  click()  { this.tone(1200, { dur: 0.025, vol: 0.02 }); }
}
