// 每個人的必殺技長什麼樣子。全部用程式畫。T＝幾秒後打中。
import { TAU, clamp, lerp, rnd, ease, glow } from './stage.js';

const add = (c) => {
  c.globalCompositeOperation = 'lighter';
};
const hand = (A) => ({ x: A.x + A.dir * 118, y: A.y - A.top * 0.62 });
const chest = (D) => ({ x: D.x, y: D.y - D.top * 0.5 });
function star(c, r, n, k = 0.45) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const R = i % 2 ? r * k : r,
      a = (i * Math.PI) / n;
    c.lineTo(Math.cos(a) * R, Math.sin(a) * R);
  }
  c.closePath();
}
function arcs(c, x, y, r, dir, w, col, spread = 0.95, jag = 0) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = -spread + (2 * spread * i) / 14,
      R = r + (jag ? (i % 2 ? jag : -jag) : 0);
    c.lineTo(x + dir * Math.cos(a) * R, y + Math.sin(a) * R);
  }
  c.stroke();
}

// ── 「前」：直直飛過去 ──
export const LINE = {
  asai(S, A, D, T) {
    const a = hand(A),
      b = chest(D);
    for (let k = 0; k < 3; k++)
      S.draw2((c, q, t) => {
        const p = clamp((t - k * 0.09) / (T - k * 0.05));
        if (p <= 0 || (p >= 1.0 && t > T + 0.1)) return;
        add(c);
        const x = lerp(a.x - A.dir * 40, b.x - A.dir * 40, p),
          r = 60 + 90 * p;
        c.globalAlpha = 0.95;
        arcs(c, x, b.y, r, A.dir, 26 - k * 5, '#ff7a1c');
        arcs(c, x - A.dir * 8, b.y, r, A.dir, 11, '#fff2b0');
      }, T + 0.12);
  },
  huma(S, A, D, T) {
    const a = hand(A),
      b = chest(D);
    for (let k = 0; k < 4; k++)
      S.draw2((c, q, t) => {
        const p = clamp((t - k * 0.08) / (T - k * 0.06));
        if (p <= 0) return;
        add(c);
        const x = lerp(a.x - A.dir * 20, b.x - A.dir * 40, p);
        arcs(c, x, b.y - 10, 46 + 130 * p, A.dir, 20, k % 2 ? '#ffb45a' : '#ff5a1e', 0.8, 10);
      }, T + 0.1);
    S.draw2((c, q, t) => {
      if (t < T - 0.08) return;
      const p = clamp((t - T + 0.08) / 0.2);
      add(c);
      c.strokeStyle = '#fff0c8';
      c.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        c.lineWidth = 20 * (1 - p);
        c.beginPath();
        c.moveTo(b.x - A.dir * 90 + i * 34, b.y - 110);
        c.quadraticCurveTo(b.x + i * 40, b.y, b.x + A.dir * (90 * ease.out(p) - 10) + i * 34, b.y + 120 * ease.out(p));
        c.stroke();
      }
    }, T + 0.2);
    S.burst(a.x, a.y, 14, {
      k: 'puff',
      c: '#ffffff',
      ang: A.dir > 0 ? 0 : Math.PI,
      spread: 0.5,
      v0: 300,
      v1: 800,
      r0: 20,
      r1: 46,
      l0: 0.4,
      l1: 0.8,
      a: 0.5,
      grow: 1.4,
    });
  },
  xiaolou(S, A, D, T) {
    const a = hand(A),
      b = chest(D),
      o = [...Array(9)].map(() => [rnd(-150, 150), rnd(-60, 60)]);
    S.draw2((c, q, t) => {
      const p = ease.out(clamp(t / T));
      add(c);
      o.forEach(([k, e], i) => {
        c.strokeStyle = i % 3 ? '#ffd86a' : '#7dffcf';
        c.lineWidth = i % 3 ? 3 : 5;
        c.beginPath();
        for (let j = 0; j <= 16; j++) {
          const u = (p * j) / 16,
            x = lerp(a.x, b.x, u),
            y = lerp(a.y + (i - 4) * 7, b.y + e, u) + Math.sin(u * Math.PI) * k * (1 - p * 0.35) + Math.sin(u * 14 + t * 20 + i) * 5;
          c.lineTo(x, y);
        }
        c.stroke();
      });
    }, T + 0.05);
    S.draw2((c, q, t) => {
      if (t < T) return;
      const p = clamp((t - T) / 0.7);
      add(c);
      c.globalAlpha = 1 - p;
      for (let i = 0; i < 6; i++) {
        c.strokeStyle = i % 2 ? '#ffd86a' : '#7dffcf';
        c.lineWidth = 5;
        c.beginPath();
        c.ellipse(D.x, D.y - 60 - i * 38, 78 - p * 18, 16, 0.12 * (i % 2 ? 1 : -1), 0, TAU);
        c.stroke();
      }
    }, T + 0.7);
  },
  shuisheng(S, A, D, T) {
    const a = { x: A.x + A.dir * 170, y: A.y - A.top * 0.95 },
      b = chest(D);
    S.draw2((c, q, t, st) => {
      const p = clamp(t / T),
        x = lerp(a.x, b.x, p),
        y = lerp(a.y, b.y, p) - Math.sin(p * Math.PI) * 130;
      c.strokeStyle = '#e8f6ff';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.quadraticCurveTo((a.x + x) / 2, Math.min(a.y, y) - 70, x, y);
      c.stroke();
      add(c);
      const s = 200;
      c.drawImage(glow('#3f9dff'), x - s / 2, y - s / 2, s, s);
      c.globalCompositeOperation = 'source-over';
      c.translate(x, y);
      c.rotate(p * 9 * A.dir);
      c.fillStyle = '#cfeaff';
      c.strokeStyle = '#10264a';
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(0, 0, 18, 24, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.fillStyle = '#10264a';
      c.fillRect(-12, -31, 24, 8);
      c.fillRect(-12, 22, 24, 8);
      if (Math.random() < 0.8)
        st.add({ k: 'drop', x, y, vx: rnd(-60, 60), vy: rnd(-90, 60), g: 700, r: rnd(3, 9), c: '#7cc6ff', life: 0.6 });
    }, T);
    S.draw2((c, q, t, st) => {
      if (!st || t < T || D._wet) return;
      D._wet = 1;
      st.burst(b.x, b.y, 34, {
        k: 'drop',
        c: ['#5fb4ff', '#bfe6ff', '#2f7de0'],
        v0: 160,
        v1: 620,
        r0: 4,
        r1: 13,
        l0: 0.4,
        l1: 0.9,
        g: 900,
      });
      st.ringFx(b.x, b.y, { c: '#7cc6ff', r1: 260 });
      setTimeout(() => {
        D._wet = 0;
      }, 900);
    }, T + 0.1);
  },
  ani(S, A, D, T) {
    const a = hand(A),
      b = chest(D);
    S.draw2((c, q, t) => {
      if (t < T - 0.16) {
        add(c);
        const s = 80 + 260 * (t / T);
        c.drawImage(glow('#ff3fa4'), a.x - s / 2, a.y - s / 2, s, s);
        return;
      }
      add(c);
      const L = (w, col, j) => {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.lineJoin = 'miter';
        c.beginPath();
        c.moveTo(a.x, a.y);
        for (let i = 1; i < 9; i++) c.lineTo(lerp(a.x, b.x + A.dir * 60, i / 9), lerp(a.y, b.y, i / 9) + (i % 2 ? 1 : -1) * rnd(10, j));
        c.lineTo(b.x + A.dir * 60, b.y);
        c.stroke();
      };
      const f = t > T + 0.12 ? 1 - (t - T - 0.12) / 0.2 : 1;
      c.globalAlpha = clamp(f);
      L(54, 'rgba(255,40,150,.5)', 50);
      L(26, '#35e0ff', 46);
      L(12, '#fff', 40);
      c.drawImage(glow('#ff3fa4'), b.x - 150, b.y - 150, 300, 300);
    }, T + 0.32);
  },
  shigan(S, A, D, T) {
    const a = hand(A),
      b = chest(D);
    S.draw2((c, q, t, st) => {
      const p = ease.in(clamp(t / T)) * 0.75 + 0.25 * clamp(t / T),
        x = lerp(a.x - A.dir * 30, b.x - A.dir * 30, p),
        z = lerp(0.8, 2.1, p);
      c.translate(x, lerp(a.y, b.y, p));
      c.scale(A.dir * z, z);
      add(c);
      c.drawImage(glow('#ffb347'), -110, -110, 220, 220);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#8b8a72';
      c.strokeStyle = '#1d1a12';
      c.lineWidth = 5;
      const R = (x0, y0, w, h) => {
        c.beginPath();
        c.roundRect(x0, y0, w, h, 8);
        c.fill();
        c.stroke();
      };
      for (let i = 0; i < 4; i++) R(-22 + i * 13, -78 + Math.abs(i - 1.4) * 7, 12, 50);
      R(-26, -32, 56, 62);
      c.save();
      c.rotate(-0.7);
      R(-46, -22, 34, 14);
      c.restore();
      c.strokeStyle = '#ffb347';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-14, -14);
      c.lineTo(2, 4);
      c.lineTo(-4, 20);
      c.moveTo(2, 4);
      c.lineTo(20, -8);
      c.stroke();
      if (Math.random() < 0.6)
        st.add({
          k: 'rock',
          x: x - A.dir * 50,
          y: b.y + rnd(-60, 60),
          vx: -A.dir * rnd(40, 160),
          vy: rnd(-120, 40),
          g: 700,
          r: rnd(5, 13),
          c: '#8b8a72',
          life: 0.7,
          vr: rnd(-9, 9),
        });
    }, T);
  },
  zhiyuan(S, A, D, T) {
    const a = hand(A),
      b = chest(D);
    for (let k = 0; k < 4; k++) {
      const oy = (k - 1.5) * 34;
      S.draw2((c, q, t) => {
        const p = clamp((t - k * 0.07) / (T - k * 0.05));
        if (p <= 0) return;
        const x = lerp(a.x, b.x + A.dir * 50, ease.in(p) * 0.5 + p * 0.5),
          y = lerp(a.y, b.y + oy, p);
        c.translate(x, y);
        c.rotate(A.dir * (p * 7 + k));
        add(c);
        c.fillStyle = k % 2 ? '#cfe0ff' : '#ffffff';
        c.beginPath();
        c.arc(0, 0, 58, -1.35, 1.35);
        c.arc(-26, 0, 54, 1.1, -1.1, true);
        c.closePath();
        c.fill();
        c.globalAlpha = 0.6;
        c.drawImage(glow('#5b6cff'), -80, -80, 160, 160);
      }, T + 0.06);
    }
    S.burst(a.x, a.y, 16, {
      k: 'paper',
      c: ['#fff', '#ff5b3a', '#5b6cff'],
      ang: A.dir > 0 ? 0 : Math.PI,
      spread: 0.5,
      v0: 300,
      v1: 900,
      r0: 5,
      r1: 10,
      l0: 0.4,
      l1: 0.8,
    });
  },
  zhue(S, A, D, T) {
    const a = hand(A),
      b = chest(D);
    S.draw2((c, q, t, st) => {
      const p = clamp(t / T);
      for (let i = 0; i < 4; i++) {
        const u = clamp(p - rnd(0.16)),
          x = lerp(a.x, b.x, u),
          y = lerp(a.y, b.y, u) + Math.sin(u * 7 + t * 9) * 34;
        st.add({
          k: 'glow',
          x,
          y,
          vx: rnd(-30, 30),
          vy: rnd(-50, 30),
          r: rnd(24, 62),
          c: Math.random() < 0.3 ? '#f2d489' : '#8a3dff',
          life: rnd(0.25, 0.6),
          a: 0.9,
          shrink: 1,
        });
      }
      if (t > T - 0.05) {
        add(c);
        const s = 340;
        c.drawImage(glow('#a56bff'), b.x - s / 2, b.y - s / 2, s, s);
      }
    }, T + 0.08);
  },
};
// ── 「上」：從天上掉下來 ──
const DROP = {
  asai(c, r) {
    c.fillStyle = '#d8301c';
    c.strokeStyle = '#1a0a08';
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(-9, -26, 18, 44, 4);
    c.fill();
    c.stroke();
    c.fillStyle = '#f6b21b';
    c.beginPath();
    c.moveTo(-9, 18);
    c.lineTo(0, 36);
    c.lineTo(9, 18);
    c.fill();
    c.stroke();
    add(c);
    c.drawImage(glow('#ffa030'), -40, -80, 80, 80);
  },
  huma(c, r) {
    c.globalAlpha = 0.85;
    c.drawImage(glow('#ffffff'), -60, -130, 120, 240);
    add(c);
    c.globalAlpha = 0.5;
    c.drawImage(glow('#ff7a1f'), -46, -60, 92, 150);
  },
  xiaolou(c) {
    c.fillStyle = '#fff';
    c.strokeStyle = '#123c30';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 40);
    c.quadraticCurveTo(18, 0, 0, -44);
    c.quadraticCurveTo(-18, 0, 0, 40);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(0, 40);
    c.lineTo(0, -30);
    c.stroke();
  },
  shuisheng(c) {
    add(c);
    c.strokeStyle = '#8fd0ff';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 46);
    c.lineTo(0, -60);
    c.stroke();
    c.strokeStyle = '#fff';
    c.lineWidth = 3;
    c.stroke();
  },
  shigan(c, r) {
    c.fillStyle = '#7d7c66';
    c.strokeStyle = '#17140e';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-38, -10);
    c.lineTo(-12, -36);
    c.lineTo(28, -28);
    c.lineTo(40, 8);
    c.lineTo(12, 38);
    c.lineTo(-28, 28);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#5f7a3a';
    c.beginPath();
    c.ellipse(-4, -26, 20, 8, -0.2, 0, TAU);
    c.fill();
  },
  zhiyuan(c) {
    const P = (f, ...p) => {
      c.fillStyle = f;
      c.beginPath();
      p.forEach(([x, y]) => c.lineTo(x, y));
      c.closePath();
      c.fill();
      c.stroke();
    };
    c.strokeStyle = '#1b2050';
    c.lineWidth = 3;
    P('#fff', [0, 38], [-42, -20], [0, -4]);
    P('#ff5b3a', [0, 38], [42, -20], [0, -4]);
    P('#5b6cff', [0, -4], [-10, -36], [10, -36]);
  },
  zhue(c) {
    add(c);
    c.drawImage(glow('#a56bff'), -50, -90, 100, 150);
    c.drawImage(glow('#f2d489'), -26, -26, 52, 52);
  },
};
export function SKY(S, A, D, T) {
  const id = A.id,
    n = id === 'shigan' ? 6 : id === 'huma' ? 7 : 13,
    b = chest(D);
  if (id === 'ani') {
    for (let k = 0; k < 4; k++) {
      const t0 = T - 0.42 + k * 0.14,
        ox = (k - 1.5) * 60,
        z = [...Array(8)].map(() => rnd(-46, 46));
      S.draw2((c, q, t) => {
        if (t < t0 || t > t0 + 0.2) return;
        add(c);
        c.globalAlpha = 1 - (t - t0) / 0.2;
        for (const [w, col] of [
          [46, 'rgba(255,60,170,.55)'],
          [20, '#35e0ff'],
          [8, '#fff'],
        ]) {
          c.strokeStyle = col;
          c.lineWidth = w;
          c.beginPath();
          z.forEach((v, i) => c.lineTo(D.x + ox + v * (1 - i / 7) + ox * i * 0.02, -760 + i * 108));
          c.stroke();
        }
        c.drawImage(glow('#35e0ff'), D.x + ox - 130, -140, 260, 260);
      }, T + 0.3);
    }
    return;
  }
  for (let i = 0; i < n; i++) {
    const last = i === n - 1,
      t0 = last ? T * 0.42 : rnd(0, T * 0.62),
      t1 = last ? T : t0 + rnd(0.28, 0.4),
      x1 = D.x + (last ? 0 : rnd(-130, 130)),
      y1 = last ? b.y : -rnd(0, 200),
      x0 = x1 - A.dir * rnd(120, 260),
      y0 = -760,
      an = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2,
      z = last ? 1.5 : rnd(0.7, 1.15);
    let done = 0;
    S.draw2((c, q, t, st) => {
      const p = (t - t0) / (t1 - t0);
      if (p < 0) return;
      if (p >= 1) {
        if (!done && !last) {
          done = 1;
          st.burst(x1, y1, 5, {
            k: id === 'shigan' ? 'rock' : id === 'shuisheng' ? 'drop' : id === 'zhiyuan' || id === 'xiaolou' ? 'paper' : 'spark',
            c: [A.c, A.c2, '#fff'],
            v0: 100,
            v1: 380,
            g: 600,
            r0: 4,
            r1: 10,
            l0: 0.25,
            l1: 0.5,
          });
        }
        return;
      }
      c.translate(lerp(x0, x1, p), lerp(y0, y1, p));
      c.rotate(id === 'shigan' ? p * 5 : an);
      c.scale(z, z);
      DROP[id](c);
    }, T + 0.05);
  }
}
// ── 「下」：從地面過去 ──
const RISE = {
  asai(c, p, i) {
    if (p < 0.25) {
      c.fillStyle = '#d8301c';
      c.fillRect(-7, -22, 14, 22);
    }
    add(c);
    const s = 190 * Math.sin(Math.PI * clamp(p));
    c.drawImage(glow('#ff8a1c'), -s / 2, -s * 0.8, s, s);
    c.fillStyle = '#fff3b0';
    c.translate(0, -30);
    c.rotate(i);
    star(c, s * 0.26, 7);
    c.fill();
  },
  huma(c, p, i) {
    c.translate(0, -50 * Math.sin(Math.PI * p) - 20);
    c.rotate(p * 5);
    c.fillStyle = '#f3dcae';
    c.strokeStyle = '#3a2412';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-32, 6);
    c.quadraticCurveTo(0, -36, 32, 6);
    c.quadraticCurveTo(0, 22, -32, 6);
    c.fill();
    c.stroke();
    c.fillStyle = '#c77a2a';
    c.beginPath();
    c.ellipse(0, 9, 24, 6, 0, 0, TAU);
    c.fill();
    c.lineWidth = 2.5;
    for (let k = -2; k <= 2; k++) {
      c.beginPath();
      c.moveTo(k * 9, -14 + Math.abs(k) * 4);
      c.lineTo(k * 9 + 3, -4 + Math.abs(k) * 3);
      c.stroke();
    }
  },
  xiaolou(c, p, i) {
    c.translate(0, -8 * Math.abs(Math.sin(p * 18 + i)));
    c.lineWidth = 3;
    c.strokeStyle = '#10261f';
    c.fillStyle = i % 2 ? '#c8321e' : '#1f8f66';
    c.beginPath();
    c.moveTo(-18, 0);
    c.lineTo(-11, -34);
    c.lineTo(11, -34);
    c.lineTo(18, 0);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#ffe2bd';
    c.beginPath();
    c.arc(0, -45, 13, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = '#f3c64b';
    c.beginPath();
    c.moveTo(-15, -50);
    c.lineTo(0, -74);
    c.lineTo(15, -50);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = '#ffe9a8';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(6, -20);
    c.lineTo(46, -40);
    c.stroke();
  },
  shuisheng(c, p) {
    const h = 130 * Math.sin(Math.PI * p);
    c.fillStyle = 'rgba(70,150,255,.85)';
    c.strokeStyle = '#eaf7ff';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-60, 4);
    c.quadraticCurveTo(-20, -h, 38, -h);
    c.quadraticCurveTo(16, -h * 0.72, 30, -h * 0.5);
    c.quadraticCurveTo(44, -h * 0.2, 62, 4);
    c.closePath();
    c.fill();
    c.stroke();
  },
  ani(c, p) {
    add(c);
    c.globalAlpha = 1 - p;
    for (const [w, col] of [
      [18, '#ff3fa4'],
      [8, '#35e0ff'],
      [3, '#fff'],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(-50, 0);
      for (let k = 0; k < 5; k++) c.lineTo(-40 + k * 20, -rnd(14, 100));
      c.lineTo(50, 0);
      c.stroke();
    }
  },
  shigan(c, p, i) {
    const h = 150 * ease.out(clamp(p * 3)) * (p > 0.7 ? (1 - p) / 0.3 : 1);
    c.fillStyle = i % 2 ? '#7d7c66' : '#93917a';
    c.strokeStyle = '#17140e';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-34, 6);
    c.lineTo(-14, -h * 0.8);
    c.lineTo(6, -h);
    c.lineTo(20, -h * 0.6);
    c.lineTo(38, 6);
    c.closePath();
    c.fill();
    c.stroke();
  },
  zhiyuan(c, p, i) {
    add(c);
    c.globalAlpha = Math.sin(Math.PI * p);
    for (let k = 0; k < 6; k++) {
      c.strokeStyle = k % 2 ? '#aebcff' : '#fff';
      c.lineWidth = 7 - k * 0.6;
      c.beginPath();
      c.ellipse(Math.sin(p * 20 + k) * 9, -10 - k * 30, 16 + k * 11, 7 + k * 1.6, 0, p * 22 + k, p * 22 + k + 4.4);
      c.stroke();
    }
  },
  zhue(c, p, i) {
    const h = 170 * Math.sin(Math.PI * p),
      s = i % 2 ? 1 : -1;
    c.fillStyle = '#23093f';
    c.strokeStyle = '#a56bff';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-26, 6);
    c.quadraticCurveTo(-30 * s, -h * 0.5, 14 * s, -h);
    c.lineTo(20 * s, -h * 0.82);
    c.lineTo(34 * s, -h * 0.92);
    c.lineTo(28 * s, -h * 0.66);
    c.quadraticCurveTo(8 * s, -h * 0.3, 28, 6);
    c.closePath();
    c.fill();
    c.stroke();
  },
};
export function EARTH(S, A, D, T) {
  const id = A.id,
    x0 = A.x + A.dir * 120,
    n = id === 'xiaolou' || id === 'huma' ? 7 : 10;
  if (id === 'xiaolou' || id === 'huma') {
    for (let i = 0; i < n; i++)
      S.draw2((c, q, t) => {
        const p = clamp((t - i * 0.03) / T);
        if (p <= 0) return;
        c.translate(lerp(x0 - A.dir * i * 44, D.x + A.dir * (40 - i * 30), p), (i % 2) * 9 - 2);
        c.scale(A.dir * 1.25, 1.25);
        RISE[id](c, p, i);
      }, T + 0.12);
    return;
  }
  for (let i = 0; i < n; i++) {
    const t0 = (i / (n - 1)) * (T - 0.12),
      x = lerp(x0, D.x + A.dir * 20, i / (n - 1));
    S.draw2((c, q, t, st) => {
      const p = (t - t0) / 0.42;
      if (p < 0 || p > 1) return;
      c.translate(x, 2);
      c.scale(A.dir * (0.8 + (0.5 * i) / n), 0.8 + (0.5 * i) / n);
      RISE[id](c, p, i);
    }, T + 0.44);
  }
}
// ── 「後」：奧義 ──
export function ULT(S, A, D, T, plate) {
  const w0 = 760,
    r = plate.height / plate.width,
    front = A.id === 'zhue',
    b = chest(D);
  S.draw2((c, q, t, st) => {
    const p = clamp(t / T),
      e = ease.in(p) * 0.65 + p * 0.35,
      f = t > T ? 1 - (t - T) / 0.35 : clamp(t / 0.18),
      z = lerp(0.55, 1.5, e),
      x = front ? lerp(A.x + A.dir * 60, D.x, ease.in(p)) : lerp(A.x - A.dir * 160, D.x + A.dir * 30, e),
      y = lerp(-A.top * 0.62, b.y, p);
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = clamp(f);
    c.translate(x, y + Math.sin(t * 30) * 5);
    c.scale(A.dir * z * (front ? 1 - 0.12 * Math.abs(Math.sin(t * 9)) : 1), z);
    c.drawImage(plate, -w0 / 2, (-w0 * r) / 2, w0, w0 * r);
    if (Math.random() < 0.9)
      st.burst(x - A.dir * 120, y + rnd(-90, 90), 2, {
        k: 'glow',
        c: [A.c, A.c2, '#fff'],
        ang: A.dir > 0 ? Math.PI : 0,
        spread: 0.8,
        v0: 80,
        v1: 420,
        r0: 10,
        r1: 34,
        l0: 0.3,
        l1: 0.7,
        shrink: 1,
      });
  }, T + 0.35);
}
export const WORDS = {
  asai: ['咚！', '咚咚咚！', '劈啪！'],
  huma: ['吼！', '啪！', '唰！'],
  xiaolou: ['鏘！', '咻！', '唰唰！'],
  shuisheng: ['嘩！', '噗通！', '唰！'],
  ani: ['滋滋！', '啪滋！', '鏘！'],
  shigan: ['轟！', '砰！', '隆隆！'],
  zhiyuan: ['颼！', '唰！', '呼！'],
  zhue: ['嘶……', '呼！', '唰！'],
};
