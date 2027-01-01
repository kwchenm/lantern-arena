// 第一場的教學，還有練習場的木頭人
import * as C from './core.js';
const LOOKS = { idle: '站著不動', hit: '一直出拳', art: '一直放術', grd: '一直擋', all: '認真打' };

const HELP = 20; // 幾秒沒做對就示範；示範完再過這麼久還沒做對，就跳下一步
const HAND =
  '<svg viewBox="0 0 64 76"><path d="M24 4c5 0 8 3.500 8 8v20l3-1c4-1 7 1 8 4 4-2 8 0 9 4 4-1 8 2 8 7v11c0 11-7 17-18 17h-5c-7 0-11-3-15-9L7 48c-3-5 2-10 7-7l3 3V12c0-4.500 2-8 7-8z" fill="#fff6dc" stroke="#0a0c11" stroke-width="4" stroke-linejoin="round"/></svg>';

export function tutorial(B, tip) {
  const me = B.s[0],
    foe = B.s[1],
    P = B.pad[0],
    root = tip.parentElement;
  let n = 0, // 第幾步
    T = 0, // 這一步過了幾秒
    shown = false, // 示範過了沒
    demo = false, // 正在示範
    allow = false, // 示範的手可以按，玩家的手先等一下
    skip = false,
    over = false,
    tries = 0,
    base = 0,
    last = performance.now();
  tip.innerHTML = '<button class="sk2">跳過教學</button><p></p>';
  const words = tip.querySelector('p'),
    hand = document.createElement('div');
  hand.className = 'hand';
  hand.innerHTML = HAND;
  root.append(hand);
  const say = (h) => {
    words.innerHTML = h;
    tip.hidden = false;
  };
  tip.querySelector('button').onclick = () => {
    B.audio.sfx('ok');
    skip = true;
  };
  // 教學框和下面的提示列只留一個：教學時提示列不寫字，按錯就讓教學框晃一下
  B.hush = () => {
    tip.classList.remove('no');
    void tip.offsetWidth;
    tip.classList.add('no');
  };
  const cmd = (g, d, hold) => {
    if (!foe.cmd && foe.st.numb <= 0) {
      if (g === 'art') foe.oil = Math.max(foe.oil, 40);
      C.begin(foe, g, d);
    }
    if (foe.cmd) foe.cmd.held = foe.cmd.g === 'grd' ? true : foe.cmd.c < hold;
  };
  const rest = () => {
    foe.cmd = null;
  };
  // 對手只有在玩家已經守好的時候才會揮過來，不會主動打人
  const wave = (d, top) => () => {
    cmd('hit', d, C.armed(me) ? 0 : 100);
    if (foe.cmd && !C.armed(me)) foe.cmd.c = Math.min(foe.cmd.c, top);
  };
  const landed = () => me.log.hits > base;
  const steps = [
    {
      t: '先按紅色的<b>「打」</b>，再按住<b>鼓棒點</b>。氣條超過白線，就放開！',
      demo: 'hit r',
      lock: (g) => g === 'hit',
      ai: rest,
      ok: landed,
    },
    {
      t: '打得好！按越久越痛。這次試<b>開山鼓</b>，按到條子發亮再放開。',
      demo: 'hit l',
      lock: (g, d) => g === 'hit' && d === 'l',
      ai: rest,
      ok: () => landed() && B.last === 'hitl',
    },
    {
      t: '他身上有<b>綠光</b>，是在守。用紫色的<b>「術」</b>穿過去！',
      demo: 'art r',
      lock: (g, d) => g === 'art' && d !== 'l',
      ai: () => {
        me.oil = Math.max(me.oil, 30);
        cmd('grd', 'r');
      },
      ok: () => B.last.startsWith('art'),
    },
    {
      t: '他身上有<b>紅光</b>，想打你！按綠色的<b>「守」</b>，再按住<b>鼓棒架</b>擋住。',
      demo: 'grd r',
      lock: (g, d) => g === 'grd' && d === 'r',
      ai: wave('r', 18),
      ok: () => B.res === 'block',
    },
    {
      t: '看他頭上的燈！<b>火往上竄</b>，他要打上面。按「守」的<b>獅子伏</b>蹲下來躲！',
      demo: 'grd d',
      lock: (g, d) => g === 'grd' && d === 'd',
      ai: wave('u', 32),
      ok: () => B.res === 'evade',
    },
    {
      t: '打中時會有<b>圈圈</b>。大圈縮到跟小圈一樣大時，點一下！會更痛。',
      demo: 'hit r',
      ring: true,
      lock: (g) => g === 'hit',
      ai: rest,
      ok: () => B.nice || (landed() && ++tries >= 3),
    },
    {
      t: '最後一招：沒有燈油了，就按金色<b>「氣」</b>的<b>添燈油</b>。',
      demo: 'aid d',
      lock: (g, d) => g === 'aid' && d === 'd',
      ai: rest,
      ok: () => B.res === 'oil',
    },
  ];
  const fresh = () => {
    T = 0;
    B.res = B.last = '';
    B.nice = false;
    base = me.log.hits;
  };
  const head = () => `<b>${n + 1}／${steps.length}</b>　`;
  const finish = () => {
    if (over) return;
    over = true;
    hand.remove();
    marks();
    me.hp = me.max;
    foe.hp = foe.max;
    me.cmd = foe.cmd = null;
    me.oil = 40;
    me.log.hits = me.log.perfect = me.log.evade = 0;
    for (const k in foe.st) foe.st[k] = 0;
    B.puppet = B.lock = B.after = B.onAid = B.tick = null;
    B.fire = fire;
    B.setG = setG;
    tip.querySelector('.sk2').remove();
    say('很好！命燈都補滿了。<b>換你自己打！</b>');
    B.audio.sfx('join');
    setTimeout(() => {
      B.hush = null;
      if (!B.dead) tip.hidden = true;
    }, 2600);
  };
  const next = () => {
    shown = false;
    if (n >= steps.length) return finish();
    fresh();
    say(head() + steps[n].t);
  };
  // ── 示範：一隻手真的按一次給你看 ──
  const nap = async (ms) => {
    for (let t = 0; t < ms && !B.dead && !over && !skip; t += 40) {
      await new Promise((r) => setTimeout(r, 40));
      if (B.paused) t -= 40;
    }
  };
  const till = async (f, ms) => {
    for (let t = 0; t < ms && !f() && !B.dead && !over && !skip; t += 40) {
      await new Promise((r) => setTimeout(r, 40));
      if (B.paused) t -= 40;
    }
  };
  const marks = (...e) => {
    for (const k of [...Object.values(P.g), ...Object.values(P.d)]) k.classList.toggle('hint', e.includes(k));
  };
  const point = (x, y) => {
    const r = root.getBoundingClientRect();
    hand.style.left = x - r.left + 'px';
    hand.style.top = y - r.top + 'px';
    hand.classList.add('on');
  };
  const at = (e) => {
    const r = e.getBoundingClientRect();
    point(r.left + r.width / 2, r.top + r.height * 0.6);
  };
  const show = async () => {
    demo = true;
    const s = steps[n],
      [g, d] = s.demo.split(' ');
    me.cmd = null;
    say(`${head()}看我示範一次！`);
    marks(P.g[g]);
    at(P.g[g]);
    await nap(700);
    hand.classList.add('dn');
    allow = true;
    B.key[0] = null;
    B.setG(0, g);
    await nap(450);
    hand.classList.remove('dn');
    marks(P.g[g], P.d[d]);
    at(P.d[d]);
    await nap(600);
    hand.classList.add('dn');
    if (!over && !B.dead) B.press(0, d);
    allow = false;
    await till(() => B.mode !== 'play' || !me.cmd || (me.cmd.ready && g !== 'grd'), 5000);
    if (g !== 'grd') await nap(260);
    else await till(() => B.mode !== 'play', 3000);
    B.release(0, d);
    hand.classList.remove('dn');
    marks();
    if (s.ring) {
      await till(() => B.ring, 1500);
      const r = B.ring,
        D = B.S.actors[1];
      if (r) {
        const c = B.S.cv.getBoundingClientRect(),
          [x, y] = B.S.toScreen(D.x, -D.top * 0.5),
          k = c.width / B.S.cv.width;
        point(c.left + x * k, c.top + y * k + 24);
        await till(() => B.S.time >= r.t1 - 0.03 || B.ring !== r, 2500);
        hand.classList.add('dn');
        allow = true;
        B.tap(0);
        allow = false;
      }
    } else hand.classList.remove('on');
    await till(() => B.mode === 'cine', 500);
    await till(() => B.mode === 'play', 9000);
    await nap(300);
    hand.classList.remove('on', 'dn');
    if (over || B.dead) return;
    shown = true;
    fresh();
    say(`${head()}換你試試！${s.t.replace('打得好！', '')}`);
    demo = false;
  };
  B.lock = (i, g, d) => (demo ? allow : steps[n]?.lock(g, d) ?? true);
  const setG = B.setG;
  B.setG = function (i, g) {
    if (!demo || allow) setG.call(B, i, g);
  };
  B.puppet = () => {
    if (n < steps.length) {
      steps[n].ai();
      foe.hp = Math.max(foe.hp, 55);
      me.hp = Math.max(me.hp, 70);
    }
  };
  const fire = B.fire;
  B.fire = async (i) => {
    const m = B.s[i].cmd,
      o = m && C.outcome(B.s[i], B.s[1 - i]);
    if (i === 0 && m) B.last = m.g + m.d;
    if (o && i === 1) B.res = o.res;
    const was = me.log.perfect;
    await fire.call(B, i);
    if (me.log.perfect > was) B.nice = true;
    check();
  };
  const check = () => {
    if (over || demo || n >= steps.length || !steps[n].ok()) return;
    n++;
    B.audio.sfx('good');
    next();
  };
  B.onAid = (i, k) => {
    if (i) return;
    B.res = k;
    check();
  };
  B.after = () => {
    // 開場走完，教學開始
    B.after = null;
    next();
  };
  B.tick = () => {
    const now = performance.now(),
      dt = Math.min(1, (now - last) / 1000);
    last = now;
    if (B.mode === 'intro' || over) return;
    B.learn = (B.learn || 0) + dt; // 教學一共花了幾秒
    if (B.mode !== 'play') {
      T += dt;
      return;
    }
    if (skip) return finish();
    if (demo) return;
    T += dt;
    if (T < HELP) return;
    if (!shown) show();
    else {
      n++;
      next();
    }
  };
  B.bye = () => hand.remove();
}
export function dummy(B, tip) {
  let mode = 'idle',
    w = 0;
  const foe = B.s[1],
    me = B.s[0],
    keys = Object.keys(LOOKS);
  tip.classList.add('gym');
  const draw = () => {
    // 直拿時五個鈕都列出來；橫拿時只放一個，點一下換下一種
    if (B.dead) return;
    const one = matchMedia('(orientation:landscape) and (max-height:560px)').matches;
    tip.innerHTML = '<span>對手：</span>';
    for (const k of one ? [mode] : keys) {
      const b = document.createElement('button');
      b.textContent = LOOKS[k] + (one ? '　換' : '');
      b.classList.toggle('on', k === mode);
      b.onpointerdown = (e) => {
        e.stopPropagation();
        mode = one ? keys[(keys.indexOf(mode) + 1) % keys.length] : k;
        foe.cmd = null;
        w = 0.4;
        B.audio.sfx('tick');
        draw();
      };
      tip.append(b);
    }
    tip.hidden = false;
  };
  draw();
  addEventListener('resize', draw);
  B.bye = () => removeEventListener('resize', draw);
  B.puppet = (i, dt) => {
    me.hp = Math.min(me.max, Math.max(me.hp, 30) + 12 * dt);
    foe.hp = Math.min(foe.max, Math.max(foe.hp, 30) + 12 * dt);
    me.oil = Math.min(100, me.oil + 12 * dt);
    me.heals = 3;
    if (mode === 'all') return C.think(B.ai[1], foe, me, dt);
    if (mode === 'idle') {
      foe.cmd = null;
      return;
    }
    if (!foe.cmd) {
      w -= dt;
      if (w > 0) return;
      w = mode === 'grd' ? 0.1 : 0.9;
      if (mode === 'art') foe.oil = 60;
      const d = mode === 'grd' ? 'r' : 'urd'[Math.floor(Math.random() * 3)];
      C.begin(foe, mode, d);
      foe._h = foe.cmd ? foe.cmd.rule.need + 14 : 0;
    }
    if (foe.cmd) foe.cmd.held = mode === 'grd' ? true : foe.cmd.c < foe._h;
  };
}
