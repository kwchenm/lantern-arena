// 聲音：音樂是 mp3，音效全部用程式當場合成
const curve = (v) => 1.2 * v * v; // 拉桿照耳朵的感覺走
export class Sound {
  constructor() {
    this.vm = 0.6;
    this.vs = 0.85;
    this.buf = {};
    this.cur = null;
    this.want = null;
    this.ok = false;
  }
  start() {
    // 要在手指點下去的時候呼叫，瀏覽器才肯出聲
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume?.();
      return;
    }
    const X = window.AudioContext || window.webkitAudioContext;
    if (!X) return;
    const c = (this.ctx = new X());
    this.out = c.createDynamicsCompressor();
    this.out.threshold.value = -9;
    this.out.knee.value = 6;
    this.out.ratio.value = 14;
    this.out.attack.value = 0.002;
    this.out.release.value = 0.14;
    const end = c.createGain();
    end.gain.value = 0.82;
    this.out.connect(end);
    end.connect(c.destination);
    this.gm = c.createGain();
    this.gm.gain.value = curve(this.vm);
    this.gm.connect(this.out);
    this.gs = c.createGain();
    this.gs.gain.value = curve(this.vs);
    this.gs.connect(this.out);
    const n = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)),
      d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    c.resume?.();
    this.ok = true;
    if (this.want) {
      const w = this.want;
      this.want = null;
      this.music(w);
    }
  }
  vol(m, s) {
    this.vm = m;
    this.vs = s;
    if (this.ok) {
      this.gm.gain.setTargetAtTime(curve(m), this.ctx.currentTime, 0.05);
      this.gs.gain.setTargetAtTime(curve(s), this.ctx.currentTime, 0.05);
    }
  }
  async load(n) {
    if (this.buf[n]) return this.buf[n];
    const r = await fetch(`a/${n}.mp3`);
    if (!r.ok) throw new Error(n);
    const b = await r.arrayBuffer();
    return (this.buf[n] = await new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no)));
  }
  async music(n, fade = 0.5) {
    if (n === this.want && (this.cur || !this.ok)) return;
    this.want = n;
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    if (this.cur) {
      const o = this.cur;
      o.g.gain.cancelScheduledValues(t);
      o.g.gain.setTargetAtTime(0, t, fade / 3);
      setTimeout(() => {
        try {
          o.s.stop();
        } catch (_) {}
      }, fade * 1600);
      this.cur = null;
    }
    if (!n) return;
    try {
      const b = await this.load(n);
      if (this.want !== n || this.cur) return;
      const s = this.ctx.createBufferSource(),
        g = this.ctx.createGain(),
        L = LOOP[n];
      s.buffer = b;
      if (L) {
        s.loop = true;
        s.loopStart = L[0];
        s.loopEnd = Math.min(L[1], b.duration);
      }
      s.connect(g);
      g.connect(this.gm);
      s.start(0, L ? L[0] : 0);
      this.cur = { s, g, n };
    } catch (e) {
      /* 沒有音樂也能玩 */
    }
  }
  duck(sec) {
    if (!this.cur) return;
    const g = this.cur.g.gain,
      t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.25, t, 0.06);
    g.setTargetAtTime(1, t + sec, 0.25);
  }
  hush(on) {
    if (!this.ctx) return;
    if (on) this.ctx.suspend?.();
    else this.ctx.resume?.();
  }
  // ── 小樂器 ──
  // k：每種聲音的大小（在 LV 裡調好）；keep：響到一半時還剩多少
  tone(f0, f1, dur, v = 0.3, type = 'sine', at = 0, curve = 0.9, keep = 0.42) {
    const c = this.ctx,
      t = c.currentTime + at,
      o = c.createOscillator(),
      g = c.createGain();
    v *= this.k ?? 1;
    o.type = type;
    const F = (f) => Math.min(18000, Math.max(20, f));
    o.frequency.setValueAtTime(F(f0), t);
    o.frequency.exponentialRampToValueAtTime(F(f1), t + dur * curve);
    this.env(g.gain, t, dur, v, 0.005, keep);
    o.connect(g);
    g.connect(this.gs);
    o.start(t);
    o.stop(t + dur + 0.02);
    return o;
  }
  hiss(dur, v = 0.3, f0 = 2000, f1 = 500, q = 0.8, type = 'bandpass', at = 0, att = 0.004, keep = 0.42) {
    const c = this.ctx,
      t = c.currentTime + at,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    v *= this.k ?? 1;
    s.buffer = this.noise;
    s.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    this.env(g.gain, t, dur, v, att, keep);
    s.connect(f);
    f.connect(g);
    g.connect(this.gs);
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }
  env(p, t, dur, v, att, keep) {
    v = Math.max(0.0002, v);
    att = Math.min(att, dur * 0.4);
    p.setValueAtTime(0.0001, t);
    p.exponentialRampToValueAtTime(v, t + att);
    p.exponentialRampToValueAtTime(v * keep, t + att + (dur - att) * 0.5);
    p.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  bell(f, dur, v, at = 0, r = [1, 2.76, 5.4, 8.9]) {
    r.forEach((k, i) => this.tone(f * k, f * k, dur / (1 + i * 0.7), v / (1 + i * 1.3), 'sine', at, 0.9, 0.14));
  }
  drum(f, dur, v, at = 0) {
    this.tone(f * 2.2, f, dur, v, 'sine', at, 0.25);
    this.hiss(0.05, v * 0.5, 1800, 500, 0.7, 'bandpass', at);
  }
  sfx(n, p = 1) {
    if (!this.ok || this.vs <= 0) return;
    this.k = LV[n] ?? 1;
    try {
      (SFX[n] || SFX.tick)(this, p);
    } catch (_) {}
  }
  voice(id, v = 1) {
    if (!this.ok || this.vs <= 0) return;
    this.k = LV['@' + id] ?? 1;
    try {
      CALL[id]?.(this, v);
    } catch (_) {}
  }
  element(id, k, T) {
    if (!this.ok || this.vs <= 0) return;
    this.k = LV['#' + id] ?? 1;
    try {
      (ELEM[id] || ELEM.asai)(this, T, k);
    } catch (_) {}
  }
}
export const LOOP = {}; // 由 loops.js 填
export const LV = {
  tick: 1.79,
  ok: 1.65,
  back: 2.34,
  cancel: 1.77,
  text: 1.87,
  no: 1.26,
  pick: 1.96,
  ready: 2.38,
  go: 2.87,
  perfect: 1.52,
  good: 2.37,
  miss: 2.56,
  charge: 1.83,
  dash: 2.96,
  dash2: 1.86,
  jump: 2.43,
  hit: 1.18,
  heavy: 1.07,
  block: 1.76,
  clang: 1.31,
  break: 2.09,
  art: 1.0,
  ult: 0.76,
  boom: 1.06,
  ko: 0.81,
  fall: 0.9,
  gong: 0.76,
  drum: 0.84,
  power: 2.37,
  oil: 2.56,
  heal: 1.73,
  taunt: 1.82,
  coin: 1.38,
  join: 2.37,
  '@asai': 0.79,
  '@huma': 1.26,
  '@xiaolou': 2.19,
  '@shuisheng': 1.75,
  '@ani': 2.57,
  '@shigan': 1.2,
  '@zhiyuan': 1.83,
  '@zhue': 2.2,
  '#asai': 0.78,
  '#huma': 1.23,
  '#xiaolou': 2.97,
  '#shuisheng': 2.83,
  '#ani': 0.99,
  '#shigan': 1.05,
  '#zhiyuan': 3.12,
  '#zhue': 1.57,
}; // 每種聲音的大小
const SFX = {
  tick: (a) => a.tone(900, 700, 0.05, 0.12, 'triangle'),
  ok: (a) => {
    a.tone(660, 660, 0.07, 0.16, 'triangle');
    a.tone(990, 990, 0.12, 0.16, 'triangle', 0.06);
  },
  back: (a) => a.tone(300, 240, 0.06, 0.05, 'triangle'),
  cancel: (a) => a.tone(520, 300, 0.1, 0.14, 'triangle'),
  text: (a) => a.tone(420 + Math.random() * 60, 400, 0.03, 0.045, 'square'),
  no: (a) => {
    a.tone(180, 150, 0.09, 0.16, 'square');
    a.tone(150, 120, 0.1, 0.14, 'square', 0.08);
  },
  pick: (a) => {
    a.tone(500, 900, 0.07, 0.13, 'triangle');
    a.hiss(0.05, 0.05, 4000, 3000);
  },
  ready: (a) => {
    a.tone(1320, 1320, 0.07, 0.1, 'triangle');
    a.tone(1760, 1760, 0.12, 0.1, 'triangle', 0.05);
  },
  go: (a) => {
    a.hiss(0.12, 0.22, 900, 4200, 0.8);
    a.tone(700, 1500, 0.1, 0.1, 'sawtooth');
  },
  perfect: (a) => {
    [1568, 1976, 2637].forEach((f, i) => a.tone(f, f, 0.26, 0.15, 'triangle', i * 0.035));
  },
  good: (a) => {
    a.tone(1175, 1175, 0.1, 0.14, 'triangle');
    a.tone(1568, 1568, 0.14, 0.12, 'triangle', 0.05);
  },
  miss: (a) => a.tone(220, 160, 0.1, 0.1, 'triangle'),
  charge: (a) => {
    a.tone(90, 260, 0.35, 0.12, 'sawtooth');
    a.hiss(0.35, 0.06, 300, 1600, 1);
  },
  dash: (a) => a.hiss(0.2, 0.32, 700, 3400, 0.7),
  dash2: (a) => {
    a.hiss(0.28, 0.42, 400, 4200, 0.6);
    a.tone(120, 60, 0.25, 0.2);
  },
  jump: (a) => {
    a.tone(260, 620, 0.14, 0.12, 'triangle');
    a.hiss(0.12, 0.12, 800, 2400);
  },
  hit: (a, p) => {
    a.hiss(0.09, 0.62 * p, 3200, 500, 0.5);
    a.tone(210, 52, 0.17, 0.62 * p);
    a.hiss(0.03, 0.4, 7000, 5000, 0.5, 'highpass');
  },
  heavy: (a, p) => {
    a.hiss(0.16, 0.8, 2600, 180, 0.4);
    a.tone(170, 34, 0.42, 0.85);
    a.tone(80, 30, 0.5, 0.5, 'triangle', 0.02);
    a.hiss(0.3, 0.2, 500, 90, 0.7, 'lowpass', 0.05);
  },
  block: (a) => {
    a.bell(720, 0.2, 0.22);
    a.tone(190, 110, 0.12, 0.34, 'triangle');
    a.hiss(0.05, 0.3, 5200, 2200, 1);
  },
  clang: (a) => {
    a.bell(980, 0.5, 0.26, 0, [1, 1.51, 2.4, 3.9]);
    a.hiss(0.08, 0.4, 6500, 3000, 0.8);
    a.tone(140, 60, 0.18, 0.4);
  },
  break: (a) => {
    for (let i = 0; i < 6; i++) a.bell(1300 + Math.random() * 1800, 0.18, 0.09, i * 0.022);
    a.hiss(0.2, 0.4, 5200, 900, 0.5);
  },
  art: (a) => {
    a.tone(180, 1100, 0.42, 0.13, 'sawtooth');
    a.tone(183, 1120, 0.42, 0.11, 'sawtooth');
    a.hiss(0.5, 0.16, 500, 5200, 0.8);
    a.drum(70, 0.35, 0.5);
  },
  ult: (a) => {
    a.drum(52, 0.7, 0.8);
    a.drum(52, 0.7, 0.8, 0.2);
    a.tone(90, 1500, 1.1, 0.13, 'sawtooth');
    a.tone(92, 1530, 1.1, 0.12, 'sawtooth');
    a.hiss(1.2, 0.22, 300, 7000, 0.7);
    a.bell(220, 1.6, 0.2, 0.1);
  },
  boom: (a) => {
    a.hiss(0.9, 0.85, 1500, 60, 0.3, 'lowpass');
    a.tone(110, 24, 0.9, 0.9);
    a.hiss(0.25, 0.4, 5000, 900, 0.4);
  },
  ko: (a) => {
    a.tone(140, 28, 1.1, 0.9);
    a.hiss(0.7, 0.6, 2200, 120, 0.4);
    a.bell(180, 1.6, 0.25, 0.05);
    a.hiss(0.5, 0.18, 6000, 2600, 1.2, 'bandpass', 0.35);
  },
  fall: (a) => {
    a.tone(100, 36, 0.3, 0.7);
    a.hiss(0.18, 0.3, 900, 200, 0.6);
  },
  gong: (a) => {
    a.bell(98, 2.6, 0.34, 0, [1, 1.48, 2.09, 2.72, 3.6, 4.9]);
    a.hiss(0.9, 0.1, 3000, 900, 0.6);
    a.tone(98, 90, 1.4, 0.25);
  },
  drum: (a) => {
    a.drum(80, 0.3, 0.7);
    a.drum(80, 0.3, 0.55, 0.12);
    a.drum(64, 0.5, 0.8, 0.24);
  },
  power: (a) => {
    a.tone(220, 880, 0.35, 0.16, 'sawtooth');
    a.hiss(0.4, 0.16, 600, 3800);
  },
  oil: (a) => {
    [523, 659, 784].forEach((f, i) => a.tone(f, f, 0.16, 0.13, 'triangle', i * 0.06));
    a.hiss(0.25, 0.07, 2400, 900, 2);
  },
  heal: (a) => {
    [523, 659, 784, 1047].forEach((f, i) => a.tone(f, f, 0.3, 0.13, 'sine', i * 0.07));
  },
  taunt: (a) => {
    a.tone(760, 520, 0.12, 0.13, 'square');
    a.tone(700, 460, 0.12, 0.13, 'square', 0.13);
    a.tone(640, 330, 0.24, 0.13, 'square', 0.26);
  },
  coin: (a) => {
    a.tone(988, 988, 0.07, 0.13, 'square');
    a.tone(1319, 1319, 0.3, 0.13, 'square', 0.07);
  },
  join: (a) => {
    [392, 523, 659, 784, 1047].forEach((f, i) => a.tone(f, f, 0.3, 0.15, 'triangle', i * 0.08));
  },
};
const CALL = {
  // 每個人出招前的招牌聲
  asai: (a, v) => {
    a.drum(92, 0.22, 0.6 * v);
    a.drum(92, 0.22, 0.6 * v, 0.1);
    a.drum(70, 0.4, 0.8 * v, 0.2);
  },
  huma: (a, v) => {
    const o = a.tone(150, 62, 0.6, 0.3 * v, 'sawtooth');
    a.tone(97, 50, 0.6, 0.26 * v, 'square');
    a.hiss(0.6, 0.3 * v, 700, 220, 1.2, 'bandpass', 0, 0.08);
  },
  xiaolou: (a, v) => {
    for (let i = 0; i < 5; i++) a.tone(1500 - i * 40, 1200, 0.05, 0.22 * v, 'triangle', i * 0.055);
    a.bell(640, 0.5, 0.16 * v, 0.3, [1, 1.6, 2.7]);
  },
  shuisheng: (a, v) => {
    a.tone(300, 900, 0.12, 0.24 * v);
    a.tone(420, 1300, 0.12, 0.2 * v, 'sine', 0.12);
    a.tone(260, 760, 0.16, 0.2 * v, 'sine', 0.22);
  },
  ani: (a, v) => {
    [660, 880, 1320, 990, 1760].forEach((f, i) => a.tone(f, f, 0.05, 0.13 * v, 'square', i * 0.05));
    a.hiss(0.2, 0.14 * v, 6000, 3000, 3, 'bandpass', 0.2);
  },
  shigan: (a, v) => {
    a.hiss(0.6, 0.5 * v, 260, 70, 0.7, 'lowpass');
    a.tone(62, 40, 0.6, 0.5 * v);
    [1, 1.12, 1.33].forEach((k, i) => a.bell(1250 * k, 0.5, 0.06 * v, 0.1 + i * 0.09));
  },
  zhiyuan: (a, v) => {
    a.hiss(0.6, 0.26 * v, 900, 3600, 2.4, 'bandpass', 0, 0.2);
    a.tone(1175, 1568, 0.2, 0.12 * v, 'sine', 0.1);
    a.tone(1568, 1397, 0.3, 0.12 * v, 'sine', 0.28);
  },
  zhue: (a, v) => {
    a.hiss(0.8, 0.22 * v, 500, 180, 1.6, 'bandpass', 0, 0.4);
    a.tone(196, 185, 0.9, 0.16 * v, 'triangle');
    a.tone(277, 262, 0.9, 0.12 * v, 'triangle', 0.05);
    a.bell(440, 1, 0.07 * v, 0.2);
  },
};
const ELEM = {
  asai: (a, T, k) => {
    if (k === 'line') for (let i = 0; i < 3; i++) a.drum(84, 0.3, 0.7, i * 0.12);
    else {
      for (let i = 0; i < 9; i++) {
        a.hiss(0.05, 0.4, 4200, 1200, 0.6, 'bandpass', (i * T) / 9 + Math.random() * 0.03);
        a.tone(300, 90, 0.07, 0.26, 'sine', (i * T) / 9);
      }
    }
  },
  huma: (a, T) => {
    a.hiss(T, 0.45, 700, 260, 0.9, 'bandpass', 0, 0.08);
    a.tone(170, 70, T, 0.32, 'sawtooth');
    a.tone(113, 56, T, 0.26, 'square');
  },
  xiaolou: (a, T) => {
    for (let i = 0; i < 10; i++) a.tone(1300 + i * 90, 1250 + i * 90, 0.06, 0.12, 'triangle', (i * T) / 11);
    a.hiss(T, 0.14, 2500, 6000, 1.5);
  },
  shuisheng: (a, T) => {
    a.hiss(T, 0.36, 500, 1700, 0.7);
    for (let i = 0; i < 6; i++) a.tone(300 + Math.random() * 300, 900 + Math.random() * 500, 0.09, 0.15, 'sine', (i * T) / 7);
  },
  ani: (a, T) => {
    a.tone(240, 1900, T, 0.13, 'sawtooth');
    a.tone(60, 62, T + 0.2, 0.2, 'square');
    a.hiss(0.3, 0.5, 7000, 2200, 0.6, 'bandpass', T - 0.14);
    a.tone(1900, 200, 0.3, 0.18, 'sawtooth', T - 0.14);
  },
  shigan: (a, T) => {
    a.hiss(T + 0.1, 0.7, 180, 420, 0.7, 'lowpass', 0, 0.1);
    a.tone(48, 74, T, 0.6);
    for (let i = 0; i < 4; i++) a.tone(130, 50, 0.12, 0.4, 'sine', (i * T) / 4);
  },
  zhiyuan: (a, T) => {
    a.hiss(T, 0.4, 700, 4200, 2, 'bandpass', 0, 0.1);
    a.hiss(T, 0.25, 1500, 6000, 3, 'bandpass', 0.08, 0.1);
    a.tone(900, 1900, T, 0.07, 'sine');
  },
  zhue: (a, T) => {
    a.hiss(T, 0.32, 260, 1200, 1.4, 'bandpass', 0, 0.15);
    a.tone(98, 196, T, 0.22, 'triangle');
    a.tone(139, 277, T, 0.18, 'triangle');
    a.bell(370, 0.9, 0.09, T * 0.6);
  },
};
