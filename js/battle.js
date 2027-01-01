// 一場對戰：把規則（core）、畫面（stage）、聲音、按鈕接在一起
import { FIGHTERS, RULES, GROUPS, GROUP_ORDER, DIRS, DIR_CHAR, PATH_CHAR, STAGES, LEVELS } from './data.js';
import * as C from './core.js';
import { Actor, clamp, lerp, rnd, ease, glow, TAU } from './stage.js';
import { LINE, SKY, EARTH, ULT, WORDS } from './arts.js';

const $ = (h) => {
  const t = document.createElement('template');
  t.innerHTML = h.trim();
  return t.content.firstChild;
};
const REVEAL = { easy: 0.3, normal: 0.62, hard: 0.95 }; // 燈火過多久才會歪給你看
const LEAN = { high: 0, mid: 1.25, low: 2.2, all: 0 }; // 火往哪邊歪（0＝往上，數字越大越往前、往下）
const RINGW = { easy: [0.26, 0.54], // 輕鬆：比原本寬一倍
  normal: [0.085, 0.19], hard: [0.062, 0.145] };
const LIMIT = 84; // 輕鬆難度：打到第 84 秒就比誰的火多。正在出的招會先打完，所以最晚 90 秒分勝負
const STN = { slow: '耳鳴', bleed: '抓傷', bind: '綁住', wet: '濕透', numb: '麻痺', hard: '石膚', haste: '順風', slow1: '腳痛' };

export class Battle {
  constructor(o) {
    // o：{ stage, audio, art, p:[{id,ctrl,shadow,opt}], lv, bg, el, diff, onEnd, tut, two, vib }
    Object.assign(this, o);
    this.S = o.stage;
    this.s = o.p.map((p) => C.makeState(p.id, p.opt));
    this.ai = o.p.map((p) => (p.ctrl === 'cpu' ? C.makeAI(o.lv) : null));
    this.mode = 'intro';
    this.dead = false;
    this.ring = null;
    this.used = {};
    this.g = ['hit', 'hit'];
    this.time = 0;
    this.nudge = null;
    this.mash = null;
    this.paused = false;
    this.key = {};
    const S = this.S;
    S.clock.clear();
    S.parts = [];
    S.fx = [];
    S.top = [];
    S.cam = { x: 0, y: -150, z: 1, r: 0 };
    S.dim = S.flash = S.neg = S.shake = S.stop = 0;
    S.slow = 1;
    S.lines = null;
    S.hideLamp = false;
    this.clockT = 0;
    this.seen = 0;
    S.setScene(o.art.bg, STAGES[o.bg].amb || AMB[o.bg], 0.85);
    S.resize();
    const g = S.gapX;
    S.actors = o.p.map((p, i) => {
      const f = FIGHTERS[p.id];
      return new Actor({
        id: p.id,
        art: o.art.f[i],
        side: i ? 1 : -1,
        bx: i ? g : -g,
        h: f.h * (innerHeight > innerWidth ? 0.84 : 0.74), // Q 版的頭大，整體縮一點
        c: p.shadow ? '#7a3cff' : f.c,
        c2: p.shadow ? '#1a0a2e' : f.c2,
        float: p.id === 'zhiyuan' || p.id === 'zhue',
        shadow: p.shadow,
      });
    });
    this.hud();
    this.pads();
    // 按鍵擺好以後，擂台才是真正的大小，兩人的距離要用這時候的寬度算
    S.resize();
    for (const a of S.actors) a.bx = a.side * S.gapX;
  }
  // ── 血條和按鈕 ──
  hud() {
    const h = this.el.hud;
    h.innerHTML = '';
    this.bars = this.s.map((s, i) => {
      const p = this.p[i],
        n = p.shadow ? '黑色的阿獅' : s.f.n;
      const e = $(
        `<div class="bar b${i}"><canvas class="face" width="96" height="96"></canvas><div class="bx"><div class="nm"><b></b><i class="sts"></i></div><div class="hp"><u></u><s></s><em></em></div><div class="oil"><s></s><em>奧義</em></div></div></div>`,
      );
      e.querySelector('b').textContent = n;
      e.style.setProperty('--c', p.shadow ? '#4a2a86' : s.f.c);
      h.append(e);
      const c = e.querySelector('canvas').getContext('2d', { willReadFrequently: true }),
        b = this.art.h[i];
      if (i) {
        c.translate(96, 0);
        c.scale(-1, 1);
      }
      c.drawImage(b, 0, 0, 96, 96);
      return {
        e,
        hp: e.querySelector('.hp s'),
        lag: e.querySelector('.hp u'),
        num: e.querySelector('.hp em'),
        oil: e.querySelector('.oil s'),
        oilb: e.querySelector('.oil'),
        sts: e.querySelector('.sts'),
        shown: 1,
        l: 1,
      };
    });
    this.left = $('<div class="left" hidden></div>');
    h.append(this.left);
  }
  pads() {
    const w = this.el.pads;
    w.innerHTML = '';
    w.className = 'pads' + (this.two ? ' two' : '');
    this.pad = [null, null];
    this.p.forEach((p, i) => {
      if (p.ctrl !== 'human') return;
      const flip = i === 1;
      const e = $(
          `<div class="pad p${i}"><div class="gauge"><s></s><b></b><em></em></div><div class="keys"><div class="cross"></div><div class="grp"></div></div></div>`,
        ),
        cr = e.querySelector('.cross'),
        gr = e.querySelector('.grp'),
        P = {
          e,
          d: {},
          g: {},
          fill: e.querySelector('.gauge s'),
          need: e.querySelector('.gauge b'),
          txt: e.querySelector('.gauge em'),
          flip,
        };
      for (const d of DIRS) {
        const b = $(
          `<button class="dir d-${flip && d === 'r' ? 'l' : flip && d === 'l' ? 'r' : d}"><b></b><small></small><i hidden></i><kbd>${flip ? { u: '↑', r: '←', d: '↓', l: '→' }[d] : { u: 'W', r: 'D', d: 'S', l: 'A' }[d]}</kbd></button>`,
        );
        P.d[d] = b;
        cr.append(b);
        b.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          try {
            b.setPointerCapture(ev.pointerId);
          } catch (_) {}
          this.press(i, d);
        });
        const up = (ev) => {
          ev.preventDefault();
          this.release(i, d);
        };
        b.addEventListener('pointerup', up);
        b.addEventListener('pointercancel', up);
        b.addEventListener('contextmenu', (ev) => ev.preventDefault());
      }
      const mid = $('<span class="mid"></span>');
      cr.append(mid);
      P.mid = mid;
      for (const g of GROUP_ORDER) {
        const b = $(
          `<button class="g g-${g}" style="--c:${GROUPS[g].c};--d:${GROUPS[g].d}"><b>${GROUPS[g].n}</b><kbd>${(flip ? { hit: 'U', art: 'I', grd: 'O', aid: 'P' } : { hit: 'F', art: 'G', grd: 'H', aid: 'J' })[g]}</kbd></button>`,
        );
        P.g[g] = b;
        gr.append(b);
        b.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          this.setG(i, g);
        });
        b.addEventListener('contextmenu', (ev) => ev.preventDefault());
      }
      w.append(e);
      this.pad[i] = P;
      e.addEventListener('pointerdown', () => this.tap(i));
      this.label(i);
    });
    this.el.view.onpointerdown = () => {
      const h = this.p.findIndex((p) => p.ctrl === 'human');
      if (h >= 0 && !this.two) this.tap(h);
    };
  }
  label(i) {
    const P = this.pad[i];
    if (!P) return;
    const g = this.g[i],
      s = this.s[i];
    P.e.style.setProperty('--gc', GROUPS[g].c);
    P.e.style.setProperty('--gd', GROUPS[g].d);
    for (const k in P.g) P.g[k].classList.toggle('on', k === g);
    for (const d of DIRS) {
      const r = RULES[g][d],
        b = P.d[d];
      b.querySelector('b').textContent = s.f.m[g][d];
      b.classList.toggle('lg', s.f.m[g][d].length > 4);
      const t = r.path
        ? '打' + PATH_CHAR[r.path]
        : { jump: '跳', block: '擋', duck: '蹲', counter: '反擊', power: '變強', taunt: '擾亂', oil: '燈油＋', heal: '補血×' + s.heals }[
            r.kind
          ];
      b.querySelector('small').textContent = t;
      const o = b.querySelector('i');
      o.hidden = !r.oil;
      o.textContent = r.oil ? '油' + r.oil : '';
      b._no = null;
    }
    P.mid.textContent = GROUPS[g].n;
  }
  setG(i, g) {
    if (this.dead) return;
    this.g[i] = g;
    this.label(i);
    this.audio.sfx('tick');
    if (this.onGroup) this.onGroup(i, g);
    const k = this.key[i];
    if (k && performance.now() - k.t < 260) this.press(i, k.d);
  }
  press(i, d) {
    if (this.dead || this.paused) return;
    this.key[i] = { d, t: performance.now() };
    if (this.mode !== 'play' || this.p[i].ctrl !== 'human' || this.nudge?.i === i) return;
    const s = this.s[i],
      g = this.g[i];
    if (this.lock && !this.lock(i, g, d)) {
      this.audio.sfx('no');
      return;
    }
    const why = C.canUse(s, g, d);
    if (why) {
      this.say(i, why);
      this.audio.sfx('no');
      return;
    }
    if (C.begin(s, g, d)) {
      s.cmd.held = true;
      this.audio.sfx('pick');
      this.pad[i].d[d].classList.add('dn');
      if (this.vib) navigator.vibrate?.(8);
    }
  }
  release(i, d) {
    const P = this.pad[i];
    if (P) P.d[d].classList.remove('dn');
    const m = this.s[i].cmd;
    if (m && m.d === d) m.held = false;
  }
  tap(i) {
    // 點圈圈、連點
    if (this.mash) {
      this.mash.n[i]++;
      return;
    }
    const r = this.ring;
    if (!r || r.at[i] !== undefined || this.p[i].ctrl !== 'human') return;
    const dt = this.S.time - r.t1;
    if (dt < -Math.max(0.5, RINGW[this.diff][1]) && r.t1 - r.t0 > 0.75) return;
    r.at[i] = dt;
    const w = RINGW[this.diff],
      a = Math.abs(dt),
      v = a <= w[0] ? 2 : a <= w[1] ? 1 : 0;
    r.v[i] = v;
    this.audio.sfx(v === 2 ? 'perfect' : v ? 'good' : 'miss');
    if (this.vib) navigator.vibrate?.(v * 14 + 4);
    r.note = v === 2 ? '完美！' : v ? '不錯！' : dt < 0 ? '太早！' : '太晚！';
    r.nc = v === 2 ? '#ffe14a' : v ? '#9dffcf' : '#c9c2d6';
    r.nt = this.S.time;
  }
  say(i, t) {
    const P = this.pad[i];
    if (!P) return;
    if (this.hush) return this.hush(t);
    P.txt.textContent = t;
    P.e.classList.remove('warn');
    void P.e.offsetWidth;
    P.e.classList.add('warn');
    this.sayT = 1.3;
  }
  // ── 每一格 ──
  update(dt) {
    if (this.dead || this.paused) return;
    this.S.update(dt);
    this.tick?.(dt);
    this.count();
    if (this.mode === 'play') this.play(Math.min(dt, 0.05));
    this.show(dt);
  }
  count() {
    // 輕鬆難度的時間限制。用真正的時間算，手機變慢也一樣準
    const now = performance.now(),
      d = this.seen ? Math.min(1, (now - this.seen) / 1000) : 0;
    this.seen = now;
    if (this.diff !== 'easy' || this.gym || this.puppet || this.mode === 'intro' || this.mode === 'over') {
      this.left.hidden = true;
      return;
    }
    this.clockT += d;
    const n = Math.max(0, Math.ceil(LIMIT - this.clockT));
    this.left.hidden = n > 15;
    if (n <= 15 && this._left !== n) {
      this._left = n;
      this.left.textContent = n ? `剩 ${n} 秒` : '時間到';
      if (n && n <= 5) this.audio.sfx('tick');
    }
    // nudge：招已經放出去、正要打到。要等它打完才結算，不然那一招會憑空不見
    if (this.clockT >= LIMIT && this.mode === 'play' && !this.nudge) {
      const [a, b] = this.s;
      this.timeup = true;
      a.cmd = b.cmd = null;
      // 一樣多的時候：跟電腦打算人贏，兩個人打就看誰打出的傷害多
      this.over(a.hp < b.hp || (a.hp === b.hp && this.two && a.log.hits < b.log.hits) ? 0 : 1);
    }
  }
  play(dt) {
    this.time += dt;
    const [a, b] = this.s,
      S = this.S;
    for (let i = 0; i < 2; i++)
      if (this.ai[i]) {
        if (this.puppet) this.puppet(i, dt);
        else C.think(this.ai[i], this.s[i], this.s[1 - i], dt);
      }
    if (this.nudge) {
      // 招已經放出去了：這 0.16 秒裡就算又按了別的鍵，打出去的還是原本那一招
      this.s[this.nudge.i].cmd = this.nudge.m;
      this.nudge.t -= dt;
      if (this.nudge.t > 0) {
        const j = 1 - this.nudge.i,
          m = this.s[j].cmd;
        const w = C.step(this.s[j], 0.0001);
        if (m && C.isAttack(m) && m.ready && (w || (this.ai[j] && !this.nudge.no && Math.random() < 0.3 * this.ai[j].k.clash * 0.5))) {
          this.nudge = null;
          return this.clash();
        }
        return;
      }
      const i = this.nudge.i;
      this.nudge = null;
      return this.fire(i);
    }
    const f = [C.step(a, dt), C.step(b, dt)];
    if (f[0] && f[1] && C.isAttack(f[0]) && C.isAttack(f[1])) return this.clash();
    for (let i = 0; i < 2; i++) {
      const m = f[i];
      if (!m || this.s[i].cmd !== m) continue;
      if (m.g === 'aid') this.aid(i);
      else {
        this.nudge = { i, m, t: 0.16 };
        this.audio.sfx('go');
        this.S.actors[i].white = 0.9;
        return;
      }
    }
    for (let i = 0; i < 2; i++) this.idle(i);
  }
  idle(i) {
    // 還沒出招時的樣子
    const s = this.s[i],
      A = this.S.actors[i],
      m = s.cmd;
    if (A.busy > this.S.clock.t) return;
    A.calm = true;
    if (s.st.numb > 0) {
      A.pose = 'hit';
      A.aura = null;
      A.leanTo = A.tallTo = 0;
      A.arrow = '';
      if (Math.random() < 0.2)
        this.S.add({ k: 'star', x: A.x + rnd(-50, 50), y: -A.top - rnd(-20, 20), vy: -40, r: 9, c: '#ffe14a', life: 0.4, vr: 6 });
      return;
    }
    if (!m) {
      A.pose = 'idle';
      A.aura = null;
      A.leanTo = A.tallTo = 0;
      A.arrow = '';
      return;
    }
    const p = clamp(m.c / m.rule.need);
    A.pose = m.g === 'grd' ? (m.ready ? 'guard' : 'idle') : m.ready ? 'idle' : 'charge';
    A.aura = { c: GROUPS[m.g].c, p: m.ready ? 1 : p * 0.8 };
    const see = this.ai[i] || this.two ? REVEAL[this.diff] : 0,
      path = m.age > see && m.rule.path;
    A.leanTo = path ? (path === 'all' ? Math.sin(this.S.time * 20) * 0.7 : LEAN[path]) : 0;
    A.tallTo = path === 'high' || path === 'all' ? 1 : 0;
    A.arrow = path && (this.diff !== 'hard' || !this.ai[i]) ? path : '';
    if (m.ready && !m.rang) {
      m.rang = 1;
      if (!this.ai[i]) this.audio.sfx('ready');
      this.S.ringFx(A.x, -A.top * 0.5, { c: GROUPS[m.g].c, r0: 60, r1: 170, w: 14, life: 0.35 });
    }
  }
  show(dt) {
    for (let i = 0; i < 2; i++) {
      const s = this.s[i],
        b = this.bars[i],
        h = s.hp / s.max;
      b.shown = lerp(b.shown, h, 1 - Math.exp(-14 * dt));
      b.l = Math.max(b.shown, b.l - dt * (this.mode === 'play' ? 0.5 : 0.12));
      b.hp.style.transform = `scaleX(${b.shown.toFixed(4)})`;
      b.lag.style.transform = `scaleX(${b.l.toFixed(4)})`;
      b.oil.style.transform = `scaleX(${(s.oil / 100).toFixed(3)})`;
      const n = Math.ceil(s.hp);
      if (b.n !== n) {
        b.n = n;
        b.num.textContent = n;
        b.e.classList.toggle('low', h < 0.3);
      }
      const full = s.oil >= 100;
      if (b.full !== full) {
        b.full = full;
        b.oilb.classList.toggle('full', full);
      }
      let t = s.power ? '強' : '';
      for (const k in s.st) if (s.st[k] > 0.05) t += (t ? '・' : '') + STN[k];
      if (b.t !== t) {
        b.t = t;
        b.sts.textContent = t;
      }
      if (!this.ko) this.S.actors[i].fire = clamp(0.12 + 0.88 * h, 0, 1);
      const P = this.pad[i];
      if (P) {
        const m = s.cmd;
        P.fill.style.transform = `scaleX(${((m ? m.c : s.boost) / 100).toFixed(3)})`;
        const need = m ? m.rule.need : 0;
        if (P._n !== need) {
          P._n = need;
          P.need.style.left = need + '%';
          P.need.hidden = !need;
        }
        const rd = !!(m && m.ready);
        if (P._r !== rd) {
          P._r = rd;
          P.e.classList.toggle('rdy', rd);
        }
        if (this.sayT > 0) {
          this.sayT -= dt;
          if (this.sayT <= 0) P.e.classList.remove('warn');
        } else {
          const x =
            this.mode !== 'play'
              ? ''
              : !m
                ? s.st.numb > 0
                  ? '麻掉了……'
                  : s.boost > 0
                    ? '搶先機會！快出招'
                    : '選一招，按住集氣'
                : m.g === 'grd'
                  ? rd
                    ? '守好了！'
                    : '準備中'
                  : rd
                    ? m.held
                      ? '放開就出招！'
                      : '出招！'
                    : s.f.m[m.g][m.d] + '　集氣中';
          if (this.hush) P._x = P.txt.textContent = '';
          else if (P._x !== x) {
            P._x = x;
            P.txt.textContent = x;
          }
        }
        for (const d of DIRS) {
          const no = !!C.canUse(s, this.g[i], d);
          if (P.d[d]._no !== no) {
            P.d[d]._no = no;
            P.d[d].classList.toggle('no', no);
          }
        }
      }
    }
  }
  // ── 演出 ──
  w(t) {
    return this.S.clock.wait(t);
  }
  openRing(who, T) {
    const S = this.S;
    const r = (this.ring = { who, t0: S.time, t1: S.time + T, at: [undefined, undefined], v: [0, 0] }),
      me = this;
    const A = S.actors[who];
    if (this.p.every((p) => p.ctrl === 'cpu')) return r;
    S.draw2(
      (c, q) => {
        const k = (S.time - r.t0) / T,
          x = A.x,
          y = A.y - A.top * 0.5,
          R = 52;
        c.translate(x, y);
        c.lineWidth = 9;
        c.strokeStyle = 'rgba(20,8,16,.75)';
        c.beginPath();
        c.arc(0, 0, R, 0, TAU);
        c.stroke();
        c.lineWidth = 5;
        c.strokeStyle = '#fff';
        c.stroke();
        if (r.nt === undefined && k < 1.25) {
          const rr = Math.max(10, R + 150 * (1 - k));
          c.lineWidth = 15;
          c.strokeStyle = 'rgba(20,8,16,.75)';
          c.beginPath();
          c.arc(0, 0, rr, 0, TAU);
          c.stroke();
          c.lineWidth = 9;
          c.strokeStyle =
            Math.abs(k - 1) * T < RINGW[me.diff][0] ? '#ffe14a' : who === 0 && me.p[0].ctrl === 'human' ? '#5fd2ff' : '#ff8a3a';
          c.stroke();
        }
      },
      T + 0.24,
      { lay: 1 },
    );
    S.top.push({
      t: 0,
      life: T + 0.75,
      fn(c) {
        if (r.nt === undefined) return;
        const q = (S.time - r.nt) / 0.55;
        if (q > 1) return;
        const [x, y] = S.toScreen(A.x, A.y - A.top * 1.02);
        c.translate(x, y - 40 * S.u * q);
        c.globalAlpha = 1 - q * q;
        S.text(r.note, 40 * S.u, r.nc, '#140a10');
      },
    });
    return r;
  }
  grades(att) {
    const r = this.ring;
    this.ring = null;
    if (!r) return [0, 0];
    const v = [0, 1].map((i) => (this.p[i].ctrl === 'human' ? r.v[i] : C.aiRing(this.ai[i])));
    return [v[att], v[1 - att]];
  }
  async fire(i) {
    if (this.dead) return;
    const s = this.s[i],
      m = s.cmd;
    if (!m) return;
    this.mode = 'cine';
    const o = C.outcome(s, this.s[1 - i]);
    this.gk = C.armed(this.s[1 - i]) ? this.s[1 - i].cmd.rule.kind : '';
    const S = this.S;
    for (const A of S.actors) {
      A.aura = null;
      A.calm = false;
      A.leanTo = A.tallTo = 0;
      A.arrow = '';
    }
    this.pad.forEach((P) => P && P.e.classList.remove('rdy'));
    if (m.g === 'hit') await this.hit(i, o);
    else await this.art2(i, o);
    await this.rest();
  }
  async rest() {
    const S = this.S;
    if (this.dead) return;
    const k = this.s.findIndex((s) => s.hp <= 0);
    if (k >= 0) return this.over(k);
    S.lines = null;
    const T = 0.26;
    S.home(T);
    S.clock.to(S, { dim: 0 }, T);
    S.actors.forEach((A) => {
      A.ghost = 0;
      A.rot = 0;
      S.clock.to(A, { x: A.bx, y: 0, sx: 1, sy: 1, rot: 0, tilt: 0 }, T, ease.out);
      if (A.pose !== 'hit') A.pose = 'idle';
    });
    await this.w(T);
    S.actors.forEach((A) => {
      A.pose = 'idle';
      A.calm = true;
    });
    this.audio.sfx('back');
    this.mode = 'play';
    if (this.after) this.after();
  }
  async hit(i, o) {
    // 拳腳
    const S = this.S,
      A = S.actors[i],
      D = S.actors[1 - i],
      k = o.m.rule.kind,
      dir = A.dir,
      near = D.x - dir * 134,
      T = { fast: 0.56, high: 0.84, low: 0.72, heavy: 1.0 }[k],
      ev = o.res === 'evade';
    A.z = 1;
    D.z = 0;
    if (!ev && o.res !== 'counter') this.openRing(1 - i, T);
    this.audio.sfx('charge');
    const jump = async (at) => {
      await this.w(at);
      if (this.gk === 'jump') {
        D.pose = 'jump';
        S.clock.tween(
          0.55,
          (q) => {
            D.y = -190 * ease.hop(q);
          },
          ease.lin,
        );
        this.audio.sfx('jump');
      } else {
        D.pose = 'low';
      }
      S.word('閃過！', D.x, -D.top - 40, { size: 70, c: '#eafff4', c2: '#1f9d6b' });
    };
    if (k === 'fast') {
      A.pose = 'charge';
      S.look(A.x * 0.35 + D.x * 0.2, -165, 1.16, 0.25);
      await this.w(T - 0.24);
      A.ghost = 1;
      this.audio.sfx('dash');
      S.clock.to(A, { x: near }, 0.22, ease.in);
      await this.w(0.1);
      A.pose = 'strike';
      await this.w(0.14);
    } else if (k === 'high') {
      A.pose = 'low';
      await this.w(0.14);
      A.pose = 'jump';
      A.ghost = 1;
      this.audio.sfx('jump');
      S.look(A.x * 0.4 + D.x * 0.3, -250, 1.02, 0.3);
      S.clock.to(A, { x: lerp(A.x, D.x, 0.5), y: -280 }, 0.36, ease.out);
      await this.w(T - 0.36);
      if (ev) jump(0.02);
      A.pose = 'heavy';
      this.audio.sfx('dash');
      S.look(D.x * 0.6, -170, 1.25, 0.2);
      S.clock.to(A, { x: D.x - dir * 96, y: ev ? -130 : -74 }, 0.22, ease.in);
      await this.w(0.22);
    } else if (k === 'low') {
      A.pose = 'charge';
      S.look(A.x * 0.3 + D.x * 0.25, -120, 1.18, 0.3);
      await this.w(T - 0.36);
      if (ev) jump(0.1);
      A.pose = 'low';
      A.ghost = 1;
      this.audio.sfx('dash');
      S.burst(A.x, -4, 8, {
        k: 'puff',
        c: '#e9dcc8',
        ang: dir > 0 ? Math.PI : 0,
        spread: 0.6,
        v0: 60,
        v1: 260,
        r0: 14,
        r1: 34,
        l0: 0.3,
        l1: 0.6,
        a: 0.5,
      });
      S.clock.to(A, { x: near + dir * 6 }, 0.36, ease.in);
      await this.w(0.36);
    } else {
      A.pose = 'charge';
      S.look(A.x, -A.top * 0.55, 1.7, 0.3);
      S.lines = { x: A.x, y: -A.top * 0.55, c: '#fff', a: 0.55, r: 0.3 };
      this.audio.voice(A.id, 0.7);
      A.white = 0.5;
      await this.w(T - 0.34);
      S.lines = null;
      S.look(D.x * 0.5, -165, 1.12, 0.2);
      A.ghost = 1;
      this.audio.sfx('dash2');
      S.clock.to(A, { x: near }, 0.26, ease.in);
      await this.w(0.12);
      A.pose = 'heavy';
      await this.w(0.22);
    }
    if (ev) {
      S.clock.to(A, { x: D.x + dir * 40, y: 0 }, 0.18, ease.out);
      C.settle(this.s[i], this.s[1 - i], o);
      await this.w(0.34);
      A.pose = 'hit';
      S.word('？', A.x, -A.top - 30, { size: 60, life: 0.5 });
      await this.w(0.3);
      return;
    }
    if (o.res === 'counter') return this.counter(i, o);
    await this.impact(i, o, k === 'heavy' ? 1.5 : k === 'fast' ? 0.8 : 1.05);
  }
  async counter(i, o) {
    const S = this.S,
      A = S.actors[i],
      D = S.actors[1 - i];
    D.pose = 'guard';
    D.white = 1;
    S.hit(0.6);
    this.audio.sfx('clang');
    S.ringFx(D.x, -D.top * 0.55, { c: '#ffe14a', r1: 240 });
    await this.w(0.12);
    D.z = 2;
    D.pose = 'strike';
    D.ghost = 1;
    S.word('反擊！', (A.x + D.x) / 2, -D.top - 30, { c: '#ffe14a', c2: '#1f9d6b', size: 88 });
    this.audio.voice(D.id);
    S.clock.to(D, { x: A.x + A.dir * 120 }, 0.1, ease.in);
    await this.w(0.1);
    const r = C.settle(this.s[i], this.s[1 - i], o);
    this.smash(A, D, 1.3);
    this.numb(A, r.dmg);
    D.ghost = 0;
    await this.w(0.42);
  }
  smash(D, A, p) {
    // 被打中的人 D，打人的 A
    const S = this.S,
      x = D.x - A.dir * 26,
      y = D.y - D.top * 0.52;
    const [sx, sy] = S.toScreen(x, y);
    S.focus = [sx, sy];
    if (p >= 1 && !S.low) {
      S.neg = 0.075;
      S.negC = p > 1.3 ? '#ff4a2a' : '#fff';
    }
    S.hit(p);
    this.audio.sfx(p >= 1.3 ? 'heavy' : 'hit', p);
    if (this.vib) navigator.vibrate?.(Math.round(20 + 26 * p));
    D.pose = 'hit';
    D.white = 1;
    D.shake = 12 * p;
    S.draw2((c, q) => {
      c.globalCompositeOperation = 'lighter';
      c.translate(x, y);
      const R = (90 + 130 * p) * ease.out(clamp(q * 3)) * (1 - q * 0.6);
      c.rotate(0.4);
      c.globalAlpha = 1 - q;
      c.fillStyle = '#fff';
      c.beginPath();
      for (let k = 0; k < 16; k++) {
        const r = k % 2 ? R * 0.32 : R * (0.7 + (0.3 * ((k * 7) % 5)) / 4);
        c.lineTo(Math.cos((k * Math.PI) / 8) * r, Math.sin((k * Math.PI) / 8) * r);
      }
      c.closePath();
      c.fill();
      c.drawImage(glow(A.c), -R, -R, R * 2, R * 2);
    }, 0.26);
    S.burst(x, y, Math.round(12 + 12 * p), {
      k: 'spark',
      c: ['#fff', '#ffe14a', A.c],
      v0: 260,
      v1: 900,
      r0: 5,
      r1: 13,
      l0: 0.18,
      l1: 0.42,
      drag: 3,
    });
    S.burst(x, y, 5, { k: 'star', c: ['#fff', '#ffe14a'], v0: 120, v1: 420, r0: 9, r1: 20, l0: 0.3, l1: 0.6, g: 500 });
    S.ringFx(x, y, { c: '#fff', r1: 150 + 90 * p });
    S.clock.to(D, { x: D.x + A.dir * (46 + 46 * p), rot: -0.1 * p }, 0.2, ease.out);
  }
  numb(D, v, big) {
    if (v > 0)
      this.S.num(v, D.x + rnd(-14, 14), D.y - D.top * 0.95, {
        size: 66 + Math.min(50, v * 1.5),
        c: '#fff',
        c2: big ? '#d62a1c' : '#c8201a',
      });
  }
  async impact(i, o, p) {
    // 真的打到
    const S = this.S,
      A = S.actors[i],
      D = S.actors[1 - i],
      art = o.m.g === 'art',
      w = WORDS[A.id];
    if (o.res === 'block') {
      D.pose = 'guard';
      S.hit(0.6 * p);
      this.audio.sfx('block');
      const x = D.x - A.dir * 60,
        y = D.y - D.top * 0.52;
      S.draw2((c, q) => {
        c.globalCompositeOperation = 'lighter';
        c.translate(x, y);
        c.globalAlpha = 1 - q;
        c.scale(0.45, 1);
        c.strokeStyle = '#7dffcf';
        c.lineWidth = 16 * (1 - q) + 3;
        c.beginPath();
        for (let k = 0; k < 7; k++) c.lineTo(Math.cos((k * TAU) / 6) * (110 + 50 * q), Math.sin((k * TAU) / 6) * (110 + 50 * q));
        c.stroke();
        c.fillStyle = 'rgba(80,255,190,.25)';
        c.fill();
      }, 0.35);
      S.burst(x, y, 12, { k: 'spark', c: ['#fff', '#7dffcf'], v0: 200, v1: 600, r0: 4, r1: 9, l0: 0.15, l1: 0.35 });
      S.clock.to(D, { x: D.x + A.dir * 40 }, 0.2, ease.out);
      await this.w(0.03);
      S.word('擋住！', D.x, -D.top - 30, { size: 62, c: '#eafff4', c2: '#1f9d6b' });
    } else {
      if (o.res === 'break') {
        D.pose = 'guard';
        S.hit(0.5);
        this.audio.sfx('break');
        S.burst(D.x - A.dir * 50, -D.top * 0.5, 18, { k: 'rock', c: ['#7dffcf', '#d8fff0'], v0: 200, v1: 700, g: 900, r0: 6, r1: 14 });
        await this.w(0.06);
      }
      this.smash(D, A, p);
      S.word(o.res === 'break' ? '破防！' : w[Math.floor(rnd(w.length))], (D.x * 2 + A.x) / 3, -D.top * 0.82 - rnd(30), {
        size: 76 + 20 * p,
        c2: A.c2 === '#f3c64b' ? '#0f6f52' : A.c2,
      });
    }
    await this.w(0.06);
    if (this.diff === 'easy' && this.ring)
      // 輕鬆：慢一點點也等你點
      for (let k = 0; k < 6 && this.p.some((p, j) => p.ctrl === 'human' && this.ring.at[j] === undefined); k++) await this.w(0.06);
    const [ra, rd] = this.grades(i),
      r = C.settle(this.s[i], this.s[1 - i], o, ra, rd);
    this.numb(D, r.dmg, art);
    if (ra === 2 && this.p[i].ctrl === 'human') S.word('完美一擊！', A.x * 0.4, -A.top - 70, { size: 52, c: '#ffe14a', rot: 0 });
    if (o.note && !rd) S.word(o.note, D.x, -D.top - 74, { size: 46, c: '#ffe9c8', c2: '#5a1f7a', rot: 0, life: 0.9 });
    if (r.st && this.s[1 - i].hp > 0) {
      const self = r.st === 'hard' || r.st === 'haste' || r.st === 'drain',
        X = self ? A : D,
        n = r.st === 'slow1' ? '集氣變慢' : r.st === 'drain' ? '偷火 ＋' + r.heal : STN[r.st] + '！';
      setTimeout(() => {
        if (!this.dead)
          S.word(n, X.x, -X.top * 0.3, { size: 50, c: self ? '#d6ffea' : '#ffd6f2', c2: self ? '#0f6f52' : '#5a1f7a', rot: 0, life: 0.9 });
      }, 240);
    }
    await this.w(o.res === 'block' ? 0.26 : 0.36);
  }
  async art2(i, o) {
    // 必殺技
    const S = this.S,
      A = S.actors[i],
      D = S.actors[1 - i],
      m = o.m,
      k = m.rule.kind,
      ult = k === 'ult',
      ev = o.res === 'evade',
      key = i + m.d,
      nm = A.shadow ? { u: '闇・沖天炮', r: '闇・鼓浪', d: '闇・滾地炮', l: '闇・百炮齊鳴' }[m.d] : this.s[i].f.m.art[m.d],
      first = !this.used[key];
    this.used[key] = 1;
    A.z = 1;
    D.z = 0;
    A.pose = 'charge';
    this.audio.sfx(ult ? 'ult' : 'art');
    this.audio.voice(A.id, ult ? 1 : 0.85);
    if (ult) this.audio.duck(1.6);
    S.clock.to(S, { dim: ult ? 0.72 : 0.45 }, 0.2);
    const ct = ult ? 1.5 : first ? 1.05 : 0.68;
    S.hideLamp = true;
    S.cutin(A, this.art.b[i][1], nm, ct, ult);
    await this.w(ct * 0.88);
    if (this.dead) return;
    S.hideLamp = false;
    A.pose = ult ? 'ult' : k === 'line' ? 'cast' : k === 'sky' ? 'ult' : 'cast';
    A.white = 0.8;
    S.look(A.x * 0.55, -170, 1.14, 0.16);
    const T = ult ? 1.15 : k === 'line' ? 0.62 : k === 'sky' ? 0.92 : 0.8;
    if (!ev && o.res !== 'counter') this.openRing(1 - i, T);
    S.look(D.x * 0.55, k === 'sky' ? -230 : -165, k === 'sky' ? 1.0 : 1.12, T);
    this.audio.element(A.id, k, T);
    if (k === 'line') LINE[A.id](S, A, D, T);
    else if (k === 'sky') SKY(S, A, D, T);
    else if (k === 'earth') EARTH(S, A, D, T);
    else {
      S.lines = { x: A.x, y: -A.top * 0.5, c: A.c, a: 0.5, r: 0.3 };
      ULT(S, A, D, T, this.art.p[i]);
    }
    if (ev) {
      await this.w(T - 0.2);
      if (this.gk === 'jump') {
        D.pose = 'jump';
        S.clock.tween(
          0.6,
          (q) => {
            D.y = -230 * ease.hop(q);
          },
          ease.lin,
        );
        this.audio.sfx('jump');
      } else D.pose = 'low';
      S.word('閃過！', D.x, -D.top - 60, { size: 74, c: '#eafff4', c2: '#1f9d6b' });
      await this.w(0.62);
      C.settle(this.s[i], this.s[1 - i], o);
      return;
    }
    await this.w(T);
    S.lines = null;
    if (o.res === 'counter') {
      D.pose = 'guard';
      D.white = 1;
      S.hit(0.6);
      this.audio.sfx('clang');
      S.word('反彈！', D.x, -D.top - 30, { c: '#ffe14a', c2: '#1f9d6b', size: 88 });
      LINE[A.id](S, { ...D, top: D.top, dir: D.dir, id: D.id }, A, 0.4);
      await this.w(0.4);
      const r = C.settle(this.s[i], this.s[1 - i], o);
      this.smash(A, D, 1.2);
      this.numb(A, r.dmg, true);
      await this.w(0.42);
      return;
    }
    if (ult) {
      S.flash = S.low ? 0.3 : 0.72;
      S.flashC = '#fff';
      for (let n = 0; n < 5; n++) {
        this.smashS(D, A, n);
        await this.w(0.09);
      }
      S.ringFx(D.x, -D.top * 0.4, { c: A.c, r1: 520, w: 60, life: 0.7 });
      S.burst(D.x, -D.top * 0.4, 46, {
        k: 'glow',
        c: [A.c, A.c2, '#fff'],
        v0: 200,
        v1: 900,
        r0: 16,
        r1: 60,
        l0: 0.4,
        l1: 1,
        drag: 2,
        shrink: 1,
      });
      this.audio.sfx('boom');
    }
    await this.impact(i, o, ult ? 1.9 : 1.25);
    if (ult) await this.w(0.2);
  }
  smashS(D, A, n) {
    const S = this.S;
    if (this.gk !== 'block') D.pose = 'hit';
    D.white = 0.9;
    D.shake = 14;
    S.shake = 14;
    this.audio.sfx('hit', 0.7);
    S.burst(D.x + rnd(-60, 60), -rnd(40, D.top), 8, {
      k: 'spark',
      c: ['#fff', A.c, A.c2],
      v0: 240,
      v1: 800,
      r0: 5,
      r1: 12,
      l0: 0.2,
      l1: 0.4,
    });
  }
  aid(i) {
    const S = this.S,
      s = this.s[i],
      A = S.actors[i],
      D = S.actors[1 - i],
      r = C.aid(s, this.s[1 - i]),
      t = {
        power: ['變強了！', '#ffe14a'],
        oil: ['燈油 ＋35', '#ffd36a'],
        heal: ['命燈 ＋' + r.v, '#9dffcf'],
        taunt: [s.f.m.aid.r + '！', '#ffb0e0'],
      }[r.k];
    A.pose = r.k === 'taunt' ? 'win' : 'charge';
    A.busy = S.clock.t + 0.5;
    A.aura = null;
    A.white = 0.7;
    A.leanTo = A.tallTo = 0;
    A.arrow = '';
    this.audio.sfx(r.k);
    S.word(t[0], A.x, -A.top - 18, { size: 56, c: t[1], c2: '#5a2a08', rot: 0, life: 0.9 });
    S.burst(A.x, -A.top * 0.4, 18, {
      k: 'glow',
      c: [t[1], '#fff'],
      ang: -Math.PI / 2,
      spread: 1,
      v0: 80,
      v1: 320,
      r0: 8,
      r1: 24,
      l0: 0.4,
      l1: 0.8,
      jx: 60,
      jy: 60,
      shrink: 1,
    });
    if (r.k === 'power') S.ringFx(A.x, -A.top * 0.5, { c: '#ffb020', r1: 200 });
    if (r.k === 'taunt') {
      D.shake = 8;
      D.busy = S.clock.t + 0.35;
      D.pose = 'hit';
      if (r.cut) S.word('分心了！', D.x, -D.top - 18, { size: 50, c: '#ffd6f2', c2: '#5a1f7a', rot: 0 });
    }
    this.pad[i] && this.label(i);
    if (this.onAid) this.onAid(i, r.k);
  }
  async clash() {
    // 對撞！
    if (this.dead) return;
    this.mode = 'cine';
    const S = this.S,
      [A, B] = S.actors;
    for (const X of S.actors) {
      X.aura = null;
      X.calm = false;
      X.leanTo = X.tallTo = 0;
      X.arrow = '';
      X.ghost = 1;
      X.pose = 'strike';
    }
    this.audio.sfx('dash2');
    S.clock.to(A, { x: -88 }, 0.2, ease.in);
    S.clock.to(B, { x: 88 }, 0.2, ease.in);
    S.look(0, -170, 1.3, 0.25);
    await this.w(0.2);
    S.hit(1.2);
    S.neg = 0.08;
    S.focus = S.toScreen(0, -170);
    this.audio.sfx('clang');
    S.word('對撞！', 0, -A.top - 60, { size: 110, c: '#ffe14a', life: 0.9 });
    const M = (this.mash = { n: [0, 0] });
    const hum = this.p.some((p) => p.ctrl === 'human');
    let bar = 0,
      T = hum ? 1.7 : 0.7,
      t0 = S.time;
    S.lines = { x: 0, y: -170, c: '#fff', a: 0.5, r: 0.28 };
    const rate = this.ai.map((a) => (a ? 4.2 + a.lv * 0.85 + rnd(-0.6, 0.6) : 0));
    S.draw2((c, q) => {
      const t = S.time - t0;
      const v = [0, 1].map((k) => (this.p[k].ctrl === 'human' ? M.n[k] : rate[k] * t));
      bar = lerp(bar, clamp((v[0] - v[1]) / 7, -1, 1), 0.2);
      c.translate(0, -170);
      c.globalCompositeOperation = 'lighter';
      const s = 230 + rnd(50);
      c.drawImage(glow(A.c), -s / 2 + bar * 70 - 40, -s / 2, s, s);
      c.drawImage(glow(B.c), -s / 2 + bar * 70 + 40, -s / 2, s, s);
      S.shake = Math.max(S.shake, 5);
      if (Math.random() < 0.6)
        S.burst(bar * 70, -170, 3, { k: 'spark', c: ['#fff', A.c, B.c], v0: 200, v1: 700, r0: 4, r1: 10, l0: 0.15, l1: 0.4 });
    }, T);
    if (hum)
      S.top.push({
        t: 0,
        life: T,
        fn(c, q, t, st, W, H) {
          c.translate(W / 2, H * 0.84);
          const z = 1 + 0.12 * Math.sin(t * 40);
          c.scale(z, z);
          st.text('快點連按！', 46 * st.u, '#fff', '#140a10', '#e5402a');
        },
      });
    await this.w(T);
    this.mash = null;
    S.lines = null;
    if (this.dead) return;
    const v = [0, 1].map((k) => (this.p[k].ctrl === 'human' ? M.n[k] : rate[k] * T)),
      w = v[0] === v[1] ? (Math.random() < 0.5 ? 0 : 1) : v[0] > v[1] ? 0 : 1,
      r = C.clash(this.s[0], this.s[1], w),
      W = S.actors[w],
      L = S.actors[1 - w];
    W.pose = 'heavy';
    this.audio.voice(W.id);
    this.smash(L, W, 1.6);
    this.numb(L, r.dmg, true);
    await this.w(0.5);
    await this.rest();
  }
  async over(k) {
    // 燈滅了
    this.ko = true;
    this.mode = 'over';
    const up = this.timeup;
    const S = this.S,
      L = S.actors[k],
      W = S.actors[1 - k];
    this.audio.music(null, 0.4);
    for (const X of S.actors) {
      X.aura = null;
      X.leanTo = X.tallTo = 0;
      X.arrow = '';
    }
    L.fire = 0;
    L.flame = 0;
    S.slow = 0.28;
    this.audio.sfx('ko');
    S.neg = 0.1;
    S.negC = '#ff4a2a';
    S.look(L.x + W.dir * 50, -150, 1.3, 0.4);
    L.pose = 'hit';
    const x0 = L.x;
    S.clock.tween(
      0.42,
      (q) => {
        L.x = x0 + W.dir * 80 * q;
        L.y = -120 * ease.hop(q);
        L.rot = -0.5 * q;
      },
      ease.lin,
    );
    S.burst(L.lampX, L.lampY - 10, 16, {
      k: 'puff',
      c: '#cfc8d8',
      ang: -Math.PI / 2,
      spread: 0.7,
      v0: 30,
      v1: 120,
      r0: 12,
      r1: 30,
      l0: 0.6,
      l1: 1.1,
      a: 0.6,
      grow: 1.6,
    });
    await this.w(0.42);
    S.slow = 1;
    if (this.dead) return;
    L.rot = 0;
    L.y = 0;
    L.pose = 'down';
    S.shake = 14;
    this.audio.sfx('fall');
    S.burst(L.x, -4, 12, {
      k: 'puff',
      c: '#e9dcc8',
      ang: -Math.PI / 2,
      spread: 1.4,
      v0: 40,
      v1: 240,
      r0: 18,
      r1: 44,
      l0: 0.4,
      l1: 0.9,
      a: 0.5,
    });
    S.clock.to(S, { dim: 0.25 }, 0.4);
    await this.w(0.35);
    W.pose = 'win';
    W.calm = true;
    W.y = 0;
    W.rot = 0;
    W.ghost = 0;
    S.look(W.x * 0.9, -W.top * 0.6, 1.5, 0.5);
    this.audio.voice(W.id);
    S.top.push({
      t: 0,
      life: 2.4,
      fn(c, q, t, st, w, h) {
        const z = t < 0.16 ? lerp(3, 1, t / 0.16) : 1;
        c.translate(w / 2, h * 0.24);
        c.scale(z, z);
        c.globalAlpha = q > 0.88 ? (1 - q) / 0.12 : 1;
        st.text(up ? '時間到！' : '燈滅！', Math.min(130 * st.u, w * 0.2), '#ffe14a', '#140a10', '#d62a1c');
      },
    });
    this.audio.sfx('gong');
    this.audio.music('win');
    await this.w(2.2);
    if (!this.dead) this.onEnd(1 - k, this);
  }
  async intro() {
    // 開場
    const S = this.S,
      [A, B] = S.actors;
    this.mode = 'intro';
    A.x = -S.wide;
    B.x = S.wide;
    A.pose = B.pose = 'idle';
    this.audio.sfx('gong');
    for (const X of [A, B]) S.clock.to(X, { x: X.bx }, 0.5, ease.out);
    await this.w(0.55);
    if (this.dead) return;
    for (const X of [A, B]) {
      S.look(X.x, -X.top * 0.58, 1.6, 0.26);
      X.pose = 'charge';
      X.white = 0.6;
      this.audio.voice(X.id, 0.7);
      await this.w(0.6);
      X.pose = 'idle';
      if (this.dead) return;
    }
    S.home(0.25);
    const say = (t, z, col, life) =>
      S.top.push({
        t: 0,
        life,
        fn(c, q, tt, st, w, h) {
          const k = tt < 0.12 ? lerp(2.6, 1, tt / 0.12) : 1;
          c.translate(w / 2, h * 0.42);
          c.scale(k, k);
          c.globalAlpha = q > 0.8 ? (1 - q) / 0.2 : 1;
          st.text(t, Math.min(z * st.u, w * 0.18), col, '#140a10', '#d62a1c');
        },
      });
    say('點燈！', 120, '#fff', 0.75);
    this.audio.sfx('gong');
    await this.w(0.8);
    if (this.dead) return;
    say('開打！', 150, '#ffe14a', 0.6);
    this.audio.sfx('drum');
    for (const X of [A, B]) S.clock.to(X, { x: X.bx }, 0.12, ease.out);
    this.mode = 'play';
    if (this.after) this.after();
  }
  stop() {
    this.dead = true;
    this.bye?.();
    for (const f of this.art.f) {
      for (const k in f.sil || {}) f.sil[k].width = f.sil[k].height = 0;
      f.sil = null;
    }
    this.S.clock.clear();
    this.S.actors = [];
    this.el.view.onpointerdown = null;
  }
}
const AMB = { bg1: 'spark', bg2: 'dust', bg3: 'steam', bg4: 'fog', bg5: 'spray', bg6: 'leaf', bg7: 'rain', bg8: 'dust' };
