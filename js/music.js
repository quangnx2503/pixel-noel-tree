// Nhạc nền "Jingle Bells" (James Lord Pierpont, 1857 — phạm vi công cộng)
// phối 8-bit, tổng hợp hoàn toàn bằng WebAudio: lead sóng pulse 25%, bass tam giác, chuông bằng nhiễu.

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = (name) => {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  const midi = (Number(m[2]) + 1) * 12 + NOTE[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
};

// Giai điệu: "nốt:độ dài" tính theo phách đen, "-" là lặng, "|" chỉ để dễ đọc.
const VERSE = `
  D4:1 B4:1 A4:1 G4:1 | D4:3 D4:.5 D4:.5 | D4:1 B4:1 A4:1 G4:1 | E4:4 |
  E4:1 C5:1 B4:1 A4:1 | F#4:4 | D5:1 D5:1 C5:1 A4:1 | B4:4 |
  D4:1 B4:1 A4:1 G4:1 | D4:4 | D4:1 B4:1 A4:1 G4:1 | E4:3 E4:1 |
  E4:1 C5:1 B4:1 A4:1 | D5:1 D5:1 D5:1 D5:1 | E5:1 D5:1 C5:1 A4:1 | G4:2 D5:2 |`;

const CHORUS = `
  B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
  C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 |
  B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
  C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | D5:1 D5:1 C5:1 A4:1 | G4:3 -:1 |`;

// Hợp âm mỗi ô nhịp (gốc, quãng 5) cho bè bass.
const VERSE_CHORDS = 'G G G C C D D G G G G C C D D G'.split(' ');
const CHORUS_CHORDS = 'G G G G C G A D G G G G C G D G'.split(' ');
const CHORD_BASS = { G: ['G2', 'D3'], C: ['C3', 'G2'], D: ['D3', 'A2'], A: ['A2', 'E3'] };

function parse(src, offset) {
  const out = [];
  let t = offset;
  for (const tok of src.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [n, d] = tok.split(':');
    const dur = parseFloat(d);
    if (n !== '-') out.push({ t, dur, f: freq(n), v: 'lead' });
    t += dur;
  }
  return { events: out, end: t };
}

function buildSong() {
  const events = [];
  let t = 0;
  for (const [mel, chords] of [[VERSE, VERSE_CHORDS], [CHORUS, CHORUS_CHORDS], [CHORUS, CHORUS_CHORDS]]) {
    const start = t;
    const p = parse(mel, start);
    events.push(...p.events);
    chords.forEach((c, bar) => {
      const [root, fifth] = CHORD_BASS[c];
      const b = start + bar * 4;
      events.push({ t: b, dur: 0.9, f: freq(root), v: 'bass' });
      events.push({ t: b + 1, dur: 0.45, f: freq(fifth), v: 'bass' });
      events.push({ t: b + 2, dur: 0.9, f: freq(root), v: 'bass' });
      events.push({ t: b + 3, dur: 0.45, f: freq(fifth), v: 'bass' });
      for (let k = 0; k < 8; k++) events.push({ t: b + k * 0.5, v: 'bell', accent: k % 4 === 2 });
    });
    t = start + chords.length * 4;
  }
  events.sort((a, b) => a.t - b.t);
  return { events, length: t };
}

export class Music {
  constructor({ bpm = 168, volume = 0.5 } = {}) {
    this.spb = 60 / bpm;
    this.volume = volume;
    this.song = buildSong();
    this.ctx = null;
    this.playing = false;
    this.timer = null;
  }

  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(ctx.destination);

      // Sóng pulse 25% — âm sắc đặc trưng của máy chơi game 8-bit.
      const N = 32;
      const real = new Float32Array(N);
      const imag = new Float32Array(N);
      for (let n = 1; n < N; n++) imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
      this.pulse = ctx.createPeriodicWave(real, imag);

      const len = Math.floor(ctx.sampleRate * 0.2);
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.bellFilter = ctx.createBiquadFilter();
      this.bellFilter.type = 'highpass';
      this.bellFilter.frequency.value = 7000;
      this.bellFilter.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  start() {
    const ctx = this._ensure();
    if (!ctx || this.playing) return;
    this.playing = true;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.volume, now, 0.25);
    this.songStart = now + 0.15;
    this.idx = 0;
    this._tick();
    this.timer = setInterval(() => this._tick(), 30);
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0, now, 0.12);
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume()  { if (this.ctx && this.playing && this.ctx.state === 'suspended') this.ctx.resume(); }

  _tick() {
    const ctx = this.ctx;
    const ahead = ctx.currentTime + 0.25;
    const { events, length } = this.song;
    // Nếu tab bị treo lâu, nhảy tới hiện tại thay vì phát dồn.
    if (this.songStart + events[this.idx].t * this.spb < ctx.currentTime - 0.5) {
      this.songStart = ctx.currentTime + 0.1 - events[this.idx].t * this.spb;
    }
    for (;;) {
      const e = events[this.idx];
      const at = this.songStart + e.t * this.spb;
      if (at > ahead) break;
      this._play(e, at);
      this.idx++;
      if (this.idx >= events.length) {
        this.idx = 0;
        this.songStart += length * this.spb;
      }
    }
  }

  _play(e, at) {
    const ctx = this.ctx;
    if (e.v === 'bell') {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const g = ctx.createGain();
      const vol = e.accent ? 0.11 : 0.05;
      g.gain.setValueAtTime(vol, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + (e.accent ? 0.12 : 0.05));
      src.connect(g).connect(this.bellFilter);
      src.start(at);
      src.stop(at + 0.15);
      return;
    }
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const dur = e.dur * this.spb;
    if (e.v === 'lead') {
      osc.setPeriodicWave(this.pulse);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.16, at + 0.008);
      g.gain.setValueAtTime(0.12, at + Math.min(0.06, dur * 0.3));
      g.gain.linearRampToValueAtTime(0, at + dur * 0.92);
    } else {
      osc.type = 'triangle';
      g.gain.setValueAtTime(0.32, at);
      g.gain.linearRampToValueAtTime(0, at + dur);
    }
    osc.frequency.setValueAtTime(e.f, at);
    osc.connect(g).connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }
}
