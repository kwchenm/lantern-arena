// 畫面：場地、鬥士、命燈、特效、大特寫。全部畫在一張 canvas 上。
export const TAU = Math.PI * 2;
export const FONT = 'EikSerif, "Noto Serif TC", Dela, Blk, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const ease = {
  lin: (t) => t,
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t ** 3,
  io: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  hop: (t) => 4 * t * (1 - t),
};

export class Clock {
  // 遊戲時間。可以變慢，也可以停。
  constructor() {
    this.t = 0;
    this.q = [];
    this.tw = [];
  }
  wait(s) {
    return new Promise((r) => this.q.push({ t: this.t + s, r }));
  }
  tween(dur, fn, e = ease.io) {
    return new Promise((r) => {
      this.tw.push({ a: this.t, d: Math.max(0.001, dur), fn, e, r });
    });
  }
  to(o, props, dur, e = ease.io) {
    const a = {};
    for (const k in props) a[k] = o[k];
    return this.tween(
      dur,
      (v) => {
        for (const k in props) o[k] = lerp(a[k], props[k], v);
      },
      e,
    );
  }
  update(dt) {
    this.t += dt;
    for (const w of [...this.tw]) {
      const p = clamp((this.t - w.a) / w.d);
      w.fn(w.e(p));
      if (p >= 1) {
        this.tw.splice(this.tw.indexOf(w), 1);
        w.r();
      }
    }
    if (this.q.length) {
      const due = this.q.filter((w) => w.t <= this.t).sort((a, b) => a.t - b.t);
      if (due.length) {
        this.q = this.q.filter((w) => w.t > this.t);
        due.forEach((w) => w.r());
      }
    }
  }
  clear() {
    this.q = [];
    this.tw = [];
  }
}

const glows = {};
export function glow(c) {
  // 一團光
  if (glows[c]) return glows[c];
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const x = k.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.18, c);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return (glows[c] = k);
}

export class Actor {
  constructor(o) {
    Object.assign(
      this,
      {
        x: 0,
        y: 0,
        bx: 0,
        pose: 'idle',
        rot: 0,
        sx: 1,
        sy: 1,
        alpha: 1,
        white: 0,
        shake: 0,
        side: -1,
        aura: null,
        lean: 0,
        leanTo: 0,
        flame: 1,
        fire: 1,
        lampX: 0,
        lampY: -400,
        lamp: true,
        ghosts: [],
        ghost: 0,
        tall: 0,
        tallTo: 0,
        arrow: '',
        t: rnd(9),
        lift: 0,
        calm: true,
        tilt: 0,
      },
      o,
    );
    this.x = this.bx;
    this.lampX = this.bx;
  }
  get dir() {
    return -this.side;
  } // 左邊的人面向右
  frame() {
    return this.art.frames[this.pose] || this.art.frames.idle;
  }
  get top() {
    const f = this.art.frames.idle;
    return f.ay * this.k;
  }
  get k() {
    return this.h / this.art.frames.idle.ay;
  }
}

export class Stage {
  constructor(cv) {
    this.cv = cv;
    this.c = cv.getContext('2d');
    this.clock = new Clock();
    this.actors = [];
    this.parts = [];
    this.fx = [];
    this.top = [];
    this.cam = { x: 0, y: -150, z: 1, r: 0 };
    this.camTo = null;
    this.shake = 0;
    this.stop = 0;
    this.slow = 1;
    this.dim = 0;
    this.flash = 0;
    this.flashC = '#fff';
    this.lines = null;
    this.neg = 0;
    this.negC = '#fff';
    this.time = 0;
    this.wide = 760;
    this.amb = '';
    this.tmp = document.createElement('canvas');
    this.low = false;
    this.resize();
  }
  resize() {
    const r = this.cv.getBoundingClientRect(),
      d = Math.min(window.devicePixelRatio || 1, 2.5);
    let w = Math.max(2, r.width * d),
      h = Math.max(2, r.height * d);
    const m = 1700000,
      a = w * h;
    if (a > m) {
      const s = Math.sqrt(m / a);
      w *= s;
      h *= s;
    }
    if (Math.abs(this.cv.width - w) > 1 || Math.abs(this.cv.height - h) > 1) {
      this.cv.width = Math.round(w);
      this.cv.height = Math.round(h);
    }
    const as = this.cv.width / this.cv.height;
    this.wide = as > 1.5 ? Math.max(860, as * 585) : as > 1.05 ? 700 : 575;
    this.gf = as > 1.5 ? 0.86 : as > 1.05 ? 0.84 : 0.82;
    this.u = this.cv.width / this.wide;
  }
  get gapX() {
    return this.wide > 900 ? (this.tight ? 160 : 215) : this.wide > 600 ? 178 : 142;
  }
  setScene(img, amb, gy = 0.87) {
    this.bg = img;
    this.amb = amb;
    this.gy = gy;
  }
  // ── 特效小工具 ──
  add(p) {
    if (this.parts.length > 420) this.parts.splice(0, 40);
    this.parts.push(
      Object.assign({ t: 0, life: 0.6, vx: 0, vy: 0, g: 0, r: 10, rot: 0, vr: 0, k: 'dot', c: '#fff', a: 1, drag: 0, lay: 1 }, p),
    );
  }
  burst(x, y, n, o) {
    for (let i = 0; i < n; i++) {
      const a = o.ang !== undefined ? o.ang + rnd(-(o.spread ?? 0.5), o.spread ?? 0.5) : rnd(TAU),
        s = rnd(o.v0 ?? 80, o.v1 ?? 420);
      this.add({
        ...o,
        x: x + rnd(-1, 1) * (o.jx ?? 0),
        y: y + rnd(-1, 1) * (o.jy ?? 0),
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: rnd(o.r0 ?? 4, o.r1 ?? 14),
        life: rnd(o.l0 ?? 0.25, o.l1 ?? 0.7),
        rot: rnd(TAU),
        vr: rnd(-9, 9),
        c: Array.isArray(o.c) ? o.c[i % o.c.length] : o.c,
      });
    }
  }
  word(txt, x, y, o = {}) {
    this.fx.push(Object.assign({ k: 'word', txt, x, y, t: 0, life: 0.75, size: 86, c: '#ffe39a', c2: '#8a3a12', rot: rnd(-0.16, 0.16) }, o));
  }
  num(v, x, y, o = {}) {
    this.fx.push(Object.assign({ k: 'num', txt: '' + v, x, y, t: 0, life: 1.05, size: 74, c: '#fff', c2: '#c8201a', rot: 0 }, o));
  }
  ringFx(x, y, o = {}) {
    this.fx.push(Object.assign({ k: 'ring', x, y, t: 0, life: 0.45, r0: 20, r1: 220, w: 26, c: '#fff', sq: 1 }, o));
  }
  draw2(fn, life, o = {}) {
    const f = { k: 'fn', fn, t: 0, life, lay: 1, ...o };
    this.fx.push(f);
    return f;
  }
  hit(power = 1) {
    this.stop = Math.max(this.stop, 0.05 + 0.07 * power);
    this.shake = Math.max(this.shake, 9 * power);
  }
  look(x, y, z, dur = 0.3, e = ease.out) {
    return this.clock.to(this.cam, { x, y, z }, dur, e);
  }
  home(dur = 0.35) {
    this.cam.r = 0;
    return this.look(0, -150, 1, dur);
  }

  update(real) {
    let dt = Math.min(real, 0.05);
    this.time += dt;
    if (this.stop > 0) {
      this.stop -= dt;
      dt = 0;
    } else dt *= this.slow;
    this.clock.update(dt);
    this.shake = Math.max(0, this.shake - real * 42);
    this.flash = Math.max(0, this.flash - real * 3.4);
    this.neg = Math.max(0, this.neg - real);
    for (const p of this.parts) {
      p.t += dt;
      p.vy += p.g * dt;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.floor && p.y > 0) {
        p.y = 0;
        p.vy *= -0.42;
        p.vx *= 0.6;
      }
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);
    for (const f of this.top) f.t += Math.min(real, 0.05);
    this.top = this.top.filter((f) => f.t < f.life);
    for (const a of this.actors) {
      a.t += dt;
      a.lean = lerp(a.lean, a.leanTo, 1 - Math.exp(-7 * dt));
      a.tall = lerp(a.tall, a.tallTo, 1 - Math.exp(-7 * dt));
      a.flame = lerp(a.flame, a.fire, 1 - Math.exp(-5 * dt));
      a.white = Math.max(0, a.white - real * 7);
      a.shake = Math.max(0, a.shake - real * 60);
      const lx = a.x - a.dir * 8,
        ly = a.y * 0.55 - a.top - 46;
      a.lampX = lerp(a.lampX, lx, 1 - Math.exp(-6 * dt));
      a.lampY = lerp(a.lampY, ly, 1 - Math.exp(-6 * dt));
      if (a.ghost > 0 && dt > 0) {
        a.gt = (a.gt || 0) + dt;
        if (a.gt > 0.028) {
          a.gt = 0;
          a.ghosts.push({ x: a.x, y: a.y, pose: a.pose, rot: a.rot, sx: a.sx, sy: a.sy, t: 0 });
        }
      }
      for (const g of a.ghosts) g.t += dt;
      a.ghosts = a.ghosts.filter((g) => g.t < 0.2);
      if (a.aura && dt > 0 && !this.low) {
        const n = a.aura.p > 0.9 ? 2 : 1;
        for (let i = 0; i < n; i++)
          if (rnd() < 0.75)
            this.add({
              k: 'glow',
              x: a.x + rnd(-70, 70),
              y: a.y + rnd(-10, 4),
              vx: rnd(-14, 14),
              vy: -rnd(120, 330) * (0.6 + a.aura.p * 0.7),
              r: rnd(14, 34) * (0.7 + a.aura.p * 0.6),
              life: rnd(0.35, 0.75),
              c: a.aura.c,
              lay: 0,
              a: 0.85,
              shrink: 1,
            });
      }
    }
    this.ambient(dt);
  }
  ambient(dt) {
    if (!dt || this.low) return;
    const w = this.wide * 0.6,
      r = Math.random();
    if (this.amb === 'rain') {
      for (let i = 0; i < 3; i++)
        this.add({ k: 'rain', x: rnd(-w, w), y: -rnd(420, 640), vx: -120, vy: 1150, life: 0.6, c: '#bfe6ff', a: 0.32, r: 1.6, lay: 2 });
    } else if (this.amb === 'dust' && r < 0.3)
      this.add({
        k: 'glow',
        x: rnd(-w, w),
        y: -rnd(20, 460),
        vx: rnd(-14, 14),
        vy: rnd(8, 30),
        life: 3.5,
        c: '#ffe6a0',
        r: rnd(2, 6),
        a: 0.7,
        lay: 2,
        fade: 1,
      });
    else if (this.amb === 'spark' && r < 0.22)
      this.add({
        k: 'glow',
        x: rnd(-w, w),
        y: rnd(-60, 0),
        vx: rnd(-16, 16),
        vy: -rnd(30, 80),
        life: 3.2,
        c: '#ffb050',
        r: rnd(2, 6),
        a: 0.8,
        lay: 0,
        fade: 1,
      });
    else if (this.amb === 'steam' && r < 0.12)
      this.add({
        k: 'puff',
        x: rnd(-w, w),
        y: rnd(-40, 0),
        vx: rnd(10, 26),
        vy: -rnd(20, 46),
        life: 3.4,
        c: '#ffe9d2',
        r: rnd(26, 60),
        a: 0.11,
        lay: 0,
        grow: 1.4,
        fade: 1,
      });
    else if (this.amb === 'fog' && r < 0.09)
      this.add({
        k: 'puff',
        x: -w - 60,
        y: -rnd(0, 160),
        vx: rnd(60, 110),
        vy: 0,
        life: 9,
        c: '#cfeef2',
        r: rnd(80, 160),
        a: 0.1,
        lay: 2,
        fade: 1,
      });
    else if (this.amb === 'leaf' && r < 0.2)
      this.add({
        k: 'leaf',
        x: -w - 20,
        y: -rnd(10, 420),
        vx: rnd(200, 420),
        vy: rnd(-20, 40),
        vr: rnd(-6, 6),
        life: 3.4,
        c: r < 0.08 ? '#fff3d8' : '#ffd9a6',
        r: rnd(4, 9),
        a: 0.9,
        lay: 2,
      });
    else if (this.amb === 'spray' && r < 0.1)
      this.burst(rnd(-w, w), 0, 3, {
        k: 'dot',
        c: '#dff3ff',
        v0: 60,
        v1: 220,
        ang: -1.57,
        spread: 0.7,
        r0: 1.5,
        r1: 4,
        l0: 0.5,
        l1: 0.9,
        g: 500,
        a: 0.6,
        lay: 0,
      });
  }

  // ── 畫 ──
  sprite(a, o = a, mode = '') {
    // mode：'' 原色、顏色字串＝整個塗成那個顏色
    const c = this.c,
      f = a.art.frames[o.pose] || a.art.frames.idle,
      k = a.k * (f.k || 1);
    c.save();
    c.translate(o.x + (a.shake ? rnd(-a.shake, a.shake) : 0), o.y);
    c.rotate(o.rot * a.dir);
    c.scale(a.dir * o.sx * k, o.sy * k);
    if (mode) c.drawImage(this.sil(a, o.pose, mode), -f.ax, -f.ay, f.w, f.h);
    else c.drawImage(a.art.img, f.x, f.y, f.w, f.h, -f.ax, -f.ay, f.w, f.h);
    c.restore();
  }
  sil(a, pose, col) {
    // 剪影（算好一次就留著用）
    const key = pose + col;
    a.art.sil = a.art.sil || {};
    if (a.art.sil[key]) return a.art.sil[key];
    const f = a.art.frames[pose] || a.art.frames.idle,
      k = document.createElement('canvas'),
      z = 0.6;
    k.width = Math.ceil(f.w * z);
    k.height = Math.ceil(f.h * z);
    const x = k.getContext('2d'); // 小一點，省記憶體
    x.drawImage(a.art.img, f.x, f.y, f.w, f.h, 0, 0, k.width, k.height);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = col;
    x.fillRect(0, 0, k.width, k.height);
    return (a.art.sil[key] = k);
  }
  actor(a) {
    const c = this.c,
      h = clamp(1 + a.y / 420, 0.25, 1);
    c.globalAlpha = 0.42 * a.alpha * h;
    c.fillStyle = '#0a0612';
    c.beginPath();
    c.ellipse(a.x, 4, (a.pose === 'down' ? 190 : 104) * h, 15 * h, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    if (a.aura) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const p = a.aura.p,
        s = 300 + 130 * p + Math.sin(this.time * 22) * 12;
      c.globalAlpha = 0.34 + 0.34 * p;
      c.drawImage(glow(a.aura.c), a.x - s * 0.62, a.y - a.top * 0.55 - s * 0.75, s * 1.24, s * 1.5);
      c.restore();
    }
    if (a.ghosts.length) {
      c.globalCompositeOperation = 'lighter';
      for (const g of a.ghosts) {
        c.globalAlpha = 0.3 * (1 - g.t / 0.2);
        this.sprite(a, g, a.c);
      }
      c.globalCompositeOperation = 'source-over';
    }
    c.globalAlpha = a.alpha;
    const b = a.calm ? Math.sin(a.t * 3.1) : 0,
      o = {
        x: a.x,
        y: a.y + (a.float ? Math.sin(a.t * 2.2) * 7 - 9 : 0),
        pose: a.pose,
        rot: a.rot + a.tilt,
        sx: a.sx * (1 - 0.006 * b),
        sy: a.sy * (1 + 0.013 * b),
      };
    this.sprite(a, o);
    if (a.white > 0) {
      c.globalAlpha = clamp(a.white) * a.alpha;
      this.sprite(a, o, '#ffffff');
    }
    c.globalAlpha = 1;
  }
  lampOf(a) {
    // 命燈：小銅燈，火越大命越多，火會往出招的方向歪
    if (!a.lamp) return;
    const c = this.c,
      x = a.lampX,
      y = a.lampY + Math.sin(a.t * 1.7) * 5,
      d = a.dir,
      f = a.flame;
    c.save();
    c.translate(x, y);
    if (f > 0.01) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.5 + 0.3 * f;
      const s = (90 + 100 * f) * (1 + 0.06 * Math.sin(this.time * 17 + a.t));
      c.drawImage(glow(f < 0.3 ? '#ff5a30' : '#ffa030'), -s / 2, -s * 0.62, s, s);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    c.lineWidth = 3.4;
    c.strokeStyle = '#1b0f08';
    c.fillStyle = '#c58a2d';
    c.beginPath();
    c.moveTo(-25, 2);
    c.quadraticCurveTo(-21, 22, -8, 24);
    c.lineTo(-11, 32);
    c.lineTo(11, 32);
    c.lineTo(8, 24);
    c.quadraticCurveTo(21, 22, 25, 2);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#f0c868';
    c.fillRect(-14, 7, 9, 4);
    c.fillStyle = '#5a3412';
    c.beginPath();
    c.ellipse(0, 2, 25, 6, 0, 0, TAU);
    c.fill();
    c.stroke();
    if (f > 0.01) {
      const w = (11 + 9 * f) * (1 - 0.2 * a.tall),
        L = (24 + 38 * f) * (1 + 0.6 * a.tall),
        wob = Math.sin(this.time * 13 + a.t * 3) * 0.1 + Math.sin(this.time * 23) * 0.05;
      for (const [s, col] of [
        [1, f < 0.3 ? '#e8391c' : '#ff7a1c'],
        [0.72, '#ffc02e'],
        [0.4, '#fff6cf'],
      ])
        this.tongue(w * s, L * s, a.lean * d + wob, col);
    }
    if (a.arrow && f > 0.01) {
      const k = 1 + 0.12 * Math.sin(this.time * 14),
        an = a.arrow === 'high' ? -Math.PI / 2 : a.arrow === 'low' ? (d > 0 ? 0.95 : Math.PI - 0.95) : d > 0 ? 0 : Math.PI;
      c.translate(d * 62, a.arrow === 'high' ? -34 : a.arrow === 'low' ? 14 : -14);
      c.rotate(an);
      c.scale(k, k);
      c.fillStyle = a.arrow === 'all' ? '#ffe14a' : '#fff';
      c.strokeStyle = '#140a10';
      c.lineWidth = 7;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(24, 0);
      c.lineTo(-4, -22);
      c.lineTo(-4, -9);
      c.lineTo(-24, -9);
      c.lineTo(-24, 9);
      c.lineTo(-4, 9);
      c.lineTo(-4, 22);
      c.closePath();
      c.stroke();
      c.fill();
    }
    c.restore();
  }
  tongue(w, L, lean, col) {
    // 一條火舌。lean：-1 往下、0 直直往上 …用角度表示
    const c = this.c,
      ax = Math.sin(lean),
      ay = -Math.cos(lean),
      px = -ay,
      py = ax,
      tx = ax * L,
      ty = ay * L;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-px * w, -py * w);
    c.quadraticCurveTo(ax * L * 0.35 - px * w * 1.35, ay * L * 0.35 - py * w * 1.35 - 4, tx, ty);
    c.quadraticCurveTo(ax * L * 0.35 + px * w * 1.35, ay * L * 0.35 + py * w * 1.35 - 4, px * w, py * w);
    c.quadraticCurveTo(-ax * w * 0.7, -ay * w * 0.7 + 3, -px * w, -py * w);
    c.fill();
  }
  part(p) {
    const c = this.c,
      q = p.t / p.life,
      a = p.a * (p.fade ? Math.sin(Math.PI * clamp(q)) : 1 - q * q);
    let r = p.r * (p.grow ? 1 + p.grow * q : 1) * (p.shrink ? 1 - q * 0.8 : 1);
    if (r <= 0) return;
    c.globalAlpha = clamp(a);
    switch (p.k) {
      case 'glow':
        c.globalCompositeOperation = 'lighter';
        c.drawImage(glow(p.c), p.x - r, p.y - r, r * 2, r * 2);
        c.globalCompositeOperation = 'source-over';
        break;
      case 'puff':
        c.drawImage(glow(p.c), p.x - r, p.y - r, r * 2, r * 2);
        break;
      case 'rain':
        c.strokeStyle = p.c;
        c.lineWidth = p.r;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        c.stroke();
        break;
      case 'spark': {
        const s = Math.hypot(p.vx, p.vy),
          k = Math.min(0.07, 46 / (s + 1));
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = p.c;
        c.lineCap = 'round';
        c.lineWidth = r * 0.5 * (1 - q);
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * k, p.y - p.vy * k);
        c.stroke();
        c.globalCompositeOperation = 'source-over';
        break;
      }
      case 'star':
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.c;
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const R = i % 2 ? r * 0.36 : r;
          c.lineTo(Math.cos((i * Math.PI) / 4) * R, Math.sin((i * Math.PI) / 4) * R);
        }
        c.closePath();
        c.fill();
        c.restore();
        break;
      case 'rock':
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.c;
        c.strokeStyle = '#1a1410';
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(-r, -r * 0.3);
        c.lineTo(-r * 0.2, -r);
        c.lineTo(r * 0.9, -r * 0.5);
        c.lineTo(r * 0.7, r * 0.6);
        c.lineTo(-r * 0.4, r * 0.9);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
        break;
      case 'leaf':
      case 'paper':
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(p.rot * 1.7)));
        c.fillStyle = p.c;
        c.beginPath();
        c.moveTo(-r * 1.6, 0);
        c.quadraticCurveTo(0, -r, r * 1.6, 0);
        c.quadraticCurveTo(0, r, -r * 1.6, 0);
        c.fill();
        c.restore();
        break;
      case 'drop':
        c.fillStyle = p.c;
        c.beginPath();
        c.arc(p.x, p.y, r, 0, TAU);
        c.fill();
        c.fillStyle = '#fff';
        c.globalAlpha *= 0.7;
        c.beginPath();
        c.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.3, 0, TAU);
        c.fill();
        break;
      default:
        c.fillStyle = p.c;
        c.beginPath();
        c.arc(p.x, p.y, r, 0, TAU);
        c.fill();
    }
    c.globalAlpha = 1;
  }
  text(txt, size, fill, stroke, sh) {
    // 漫畫字：外框＋陰影
    const c = this.c;
    c.font = `900 ${size}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    if (sh) {
      c.fillStyle = sh;
      c.strokeStyle = sh;
      c.lineWidth = size * 0.2;
      c.strokeText(txt, size * 0.07, size * 0.09);
    }
    c.strokeStyle = stroke;
    c.lineWidth = size * 0.2;
    c.strokeText(txt, 0, 0);
    c.fillStyle = fill;
    c.fillText(txt, 0, 0);
  }
  effect(f) {
    const c = this.c,
      q = clamp(f.t / f.life);
    if (f.k === 'fn') {
      c.save();
      f.fn(c, q, f.t, this);
      c.restore();
    } else if (f.k === 'ring') {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 1 - q;
      c.strokeStyle = f.c;
      c.lineWidth = f.w * (1 - q) + 1;
      c.beginPath();
      const r = lerp(f.r0, f.r1, ease.out(q));
      c.ellipse(f.x, f.y, r, r * f.sq, 0, 0, TAU);
      c.stroke();
      c.restore();
    } else if (f.k === 'word' || f.k === 'num') {
      const s =
        f.k === 'num'
          ? q < 0.12
            ? lerp(2.1, 1, q / 0.12)
            : 1
          : q < 0.16
            ? lerp(0.3, 1.18, q / 0.16)
            : q < 0.26
              ? lerp(1.18, 1, (q - 0.16) / 0.1)
              : 1;
      c.save();
      if (f.hw === undefined) {
        c.font = `${f.size}px ${FONT}`;
        f.hw = c.measureText(f.txt).width / 2 + f.size * 0.16;
      }
      const vw = this.cv.width / this.u / this.cam.z / 2,
        X = clamp(f.x, this.cam.x - vw + f.hw, Math.max(this.cam.x - vw + f.hw, this.cam.x + vw - f.hw));
      c.translate(X, f.y - (f.k === 'num' ? 60 * ease.out(q) : 0));
      c.rotate(f.rot);
      c.scale(s, s);
      c.globalAlpha = q > 0.75 ? (1 - q) * 4 : 1;
      this.text(f.txt, f.size, f.c, '#140a10', f.c2);
      c.restore();
    }
  }
  radial(n, col, a, cx, cy, r0) {
    // 集中線
    const c = this.c,
      W = this.cv.width,
      H = this.cv.height,
      R = Math.hypot(W, H) * 0.62;
    const seed = Math.floor(this.time * 18);
    let s = seed * 9301 + 49297;
    const rr = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    c.fillStyle = col;
    c.globalAlpha = a;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const t = ((i + rr()) / n) * TAU,
        w = 0.006 + rr() * 0.02,
        q = r0 * (0.75 + rr() * 0.6);
      c.moveTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q);
      c.lineTo(cx + Math.cos(t - w) * R * 1.4, cy + Math.sin(t - w) * R * 1.4);
      c.lineTo(cx + Math.cos(t + w) * R * 1.4, cy + Math.sin(t + w) * R * 1.4);
    }
    c.fill();
    c.globalAlpha = 1;
  }
  world() {
    const c = this.c,
      W = this.cv.width,
      H = this.cv.height,
      z = this.u * this.cam.z;
    const sx = this.shake ? rnd(-1, 1) * this.shake * this.u : 0,
      sy = this.shake ? rnd(-1, 1) * this.shake * this.u : 0;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.translate(W / 2 + sx, H * 0.5 + sy);
    c.rotate(this.cam.r);
    c.scale(z, z);
    c.translate(-this.cam.x, -this.cam.y - this.off / this.cam.z);
  }
  get off() {
    return 150 - ((this.gf - 0.5) * this.cv.height) / this.u;
  } // 讓地面停在畫面下方
  toScreen(x, y) {
    const z = this.u * this.cam.z;
    return [this.cv.width / 2 + (x - this.cam.x) * z, this.cv.height / 2 + (y - this.cam.y - this.off / this.cam.z) * z];
  }
  draw() {
    const c = this.c,
      W = this.cv.width,
      H = this.cv.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#0d0714';
    c.fillRect(0, 0, W, H);
    if (this.neg > 0) {
      // 衝擊瞬間：黑白剪影
      c.fillStyle = this.negC;
      c.fillRect(0, 0, W, H);
      this.world();
      const [sx, sy] = this.focus || [W / 2, H / 2];
      c.setTransform(1, 0, 0, 1, 0, 0);
      this.radial(46, '#120a12', 1, sx, sy, W * 0.24);
      this.world();
      for (const a of this.actors) if (a.alpha > 0) this.sprite(a, a, '#120a12');
      return;
    }
    this.world();
    if (this.bg) {
      // 場地要蓋滿整個畫面，不能露出空白
      const z = this.u * this.cam.z,
        m = 46 / this.cam.z,
        yb = (H - this.toScreen(0, 0)[1]) / z + m,
        yt = this.toScreen(0, 0)[1] / z + m,
        hw = W / 2 / z + Math.abs(this.cam.x) * 0.78 + m,
        r = this.bg.width / this.bg.height,
        F = 26;
      const h = Math.max((yb - F) / (1 - this.gy), (yt + F) / this.gy, (2 * hw) / r, 760),
        w = h * r,
        px = this.cam.x * 0.22;
      c.drawImage(this.bg, px - w / 2, F - h * this.gy, w, h);
    }
    if (this.dim > 0) {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = this.dim;
      c.fillStyle = '#0b0716';
      c.fillRect(0, 0, W, H);
      c.restore();
    }
    for (const f of this.fx) if (f.lay === 0) this.effect(f);
    for (const p of this.parts) if (p.lay === 0) this.part(p);
    if (this.lines) {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      const [sx, sy] = this.toScreen(this.lines.x, this.lines.y);
      this.radial(this.lines.n || 60, this.lines.c, this.lines.a, sx, sy, W * (this.lines.r || 0.34));
      c.restore();
    }
    const L = [...this.actors].sort((a, b) => (a.z || 0) - (b.z || 0));
    for (const a of L) if (a.alpha > 0) this.actor(a);
    for (const f of this.fx) if (f.lay !== 0 && f.k !== 'num' && f.k !== 'word') this.effect(f);
    for (const p of this.parts) if (p.lay !== 0) this.part(p);
    if (!this.hideLamp) for (const a of L) this.lampOf(a);
    for (const f of this.fx) if (f.k === 'num' || f.k === 'word') this.effect(f);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    for (const f of this.top) {
      c.save();
      f.fn(c, clamp(f.t / f.life), f.t, this, W, H);
      c.restore();
    }
    if (this.flash > 0) {
      c.globalAlpha = clamp(this.flash);
      c.fillStyle = this.flashC;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
  }

  // 頭像左右兩邊漸漸淡出，才能融進特寫的底色
  soft(b) {
    if (b.soft) return b.soft;
    const k = document.createElement('canvas');
    k.width = b.width;
    k.height = b.height;
    const x = k.getContext('2d'),
      g = x.createLinearGradient(0, 0, k.width, 0);
    x.drawImage(b, 0, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.2, '#000');
    g.addColorStop(0.8, '#000');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in';
    x.fillStyle = g;
    x.fillRect(0, 0, k.width, k.height);
    return (b.soft = k);
  }
  // ── 出招大特寫 ──
  cutin(a, bust, name, dur, big) {
    const S = this,
      from = a.side;
    return new Promise((res) => {
      S.top.push({
        t: 0,
        life: dur,
        fn(c, q, t, _, W, H) {
          const inn = ease.out(clamp(t / 0.14)),
            out = q > 0.86 ? ease.in((q - 0.86) / 0.14) : 0,
            h = H * (big ? 0.82 : 0.56) * inn * (1 - out),
            cy = H * (big ? 0.5 : 0.46),
            sl = H * 0.07 * from;
          c.globalAlpha = 0.55 * inn * (1 - out);
          c.fillStyle = '#08040f';
          c.fillRect(0, 0, W, H);
          c.globalAlpha = 1;
          if (h < 2) return;
          c.save();
          c.beginPath();
          c.moveTo(-9, cy - h / 2 + sl);
          c.lineTo(W + 9, cy - h / 2 - sl);
          c.lineTo(W + 9, cy + h / 2 - sl);
          c.lineTo(-9, cy + h / 2 + sl);
          c.closePath();
          c.save();
          c.clip();
          const g = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
          g.addColorStop(0, a.c2);
          g.addColorStop(0.5, a.c);
          g.addColorStop(1, a.c2);
          c.fillStyle = g;
          c.fillRect(0, 0, W, H);
          let s = 7;
          const rr = () => (s = (s * 9301 + 49297) % 233280) / 233280;
          for (let i = 0; i < 40; i++) {
            const y = cy - h / 2 + rr() * h,
              w = W * (0.25 + rr() * 0.5),
              sp = 2.2 + rr() * 2.6,
              x = ((((rr() + t * sp * -from) % 1) + 1) % 1) * (W + w) - w;
            c.globalAlpha = 0.16 + rr() * 0.34;
            c.fillStyle = i % 3 ? '#fff' : '#1a0a14';
            c.fillRect(x, y, w, 1 + rr() * H * 0.012);
          }
          c.globalAlpha = 1;
          const pw = Math.min(W * (W / H < 1.35 ? 0.86 : 0.46), h * 1.25 + 1),
            bw = Math.max(pw, (h / inn) * 0.86),
            bh = (bw * bust.height) / bust.width,
            x1 = (from < 0 ? W * 0.02 : W * 0.98 - bw) - from * t * W * 0.02,
            sx = lerp(from < 0 ? -bw : W, x1, ease.out(clamp(t / 0.2)));
          c.save();
          if (from > 0) {
            c.translate(sx + bw, 0);
            c.scale(-1, 1);
          } else c.translate(sx, 0);
          c.drawImage(S.soft(bust), 0, cy - bh * 0.42, bw, bh);
          c.restore();
          c.restore();
          c.strokeStyle = '#0a0c11';
          c.lineWidth = H * 0.026;
          c.stroke();
          c.strokeStyle = '#caa052';
          c.lineWidth = H * 0.011;
          c.stroke();
          c.restore();
          const n = name.length,
            vert = W / H < 1.35,
            size = vert ? Math.min(H * 0.17, ((W * 0.62) / n) * 1.25) : Math.min(H * 0.24, (W * 0.56) / n);
          const x0 = from < 0 ? W * 0.97 - size * n * 0.94 : W * 0.03,
            ty = vert ? cy + h * 0.31 : cy + h * 0.2;
          for (let i = 0; i < n; i++) {
            const d = clamp((t - 0.16 - i * 0.045) / 0.12);
            if (d <= 0) continue;
            c.save();
            c.translate(x0 + size * 0.94 * (i + 0.5), ty + (i % 2 ? size * 0.05 : -size * 0.05) - sl * 0.5);
            c.rotate(i % 2 ? 0.05 : -0.05);
            const z = lerp(2.4, 1, ease.out(d));
            c.scale(z, z);
            c.globalAlpha = d * (1 - out);
            S.text(name[i], size, '#ffe39a', '#140a10', a.c2 === '#f3c64b' ? '#0f6f52' : '#d62a1c');
            c.restore();
          }
        },
      });
      setTimeout(res, dur * 1000 * 0.9);
    });
  }
}
