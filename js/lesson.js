// 第一場的教學，還有練習場的木頭人
import * as C from './core.js';
const LOOKS = { idle: '站著不動', hit: '一直出拳', art: '一直放術', grd: '一直擋', all: '認真打' };

export function tutorial(B, tip) {
  const me = B.s[0],
    foe = B.s[1];
  let n = 0,
    tries = 0;
  const say = (h) => {
    tip.innerHTML = h;
    tip.hidden = false;
  };
  const cmd = (g, d, hold) => {
    if (!foe.cmd && foe.st.numb <= 0) {
      if (g === 'art') foe.oil = Math.max(foe.oil, 40);
      C.begin(foe, g, d);
    }
    if (foe.cmd) foe.cmd.held = foe.cmd.g === 'grd' ? true : foe.cmd.c < hold;
  };
  const steps = [
    {
      t: '先按紅色的<b>「打」</b>，再按住<b>鼓棒點</b>。氣條超過白線，就放開！',
      lock: (g) => g === 'hit',
      ai: () => {
        foe.cmd = null;
      },
      ok: () => me.log.hits > 0,
    },
    {
      t: '打得好！按越久越痛。這次試<b>開山鼓</b>，按到條子發亮再放開。',
      lock: (g, d) => g === 'hit' && d === 'l',
      ai: () => {
        foe.cmd = null;
      },
      ok: () => me.log.hits > 8 && B.last === 'hitl',
    },
    {
      t: '他身上有<b>綠光</b>，是在守。用紫色的<b>「術」</b>穿過去！',
      lock: (g, d) => g === 'art' && d !== 'l',
      ai: () => {
        me.oil = Math.max(me.oil, 30);
        cmd('grd', 'r');
      },
      ok: () => B.last.startsWith('art'),
    },
    {
      t: '他身上有<b>紅光</b>，要打你了！按綠色的<b>「守」</b>，再按<b>鼓棒架</b>擋住。',
      lock: (g, d) => g === 'grd' && d === 'r',
      ai: () => {
        if (C.armed(me) || !me.cmd) cmd('hit', 'r', C.armed(me) ? 0 : 100);
        if (foe.cmd && !C.armed(me)) foe.cmd.c = Math.min(foe.cmd.c, 18);
      },
      ok: () => B.res === 'block',
    },
    {
      t: '看他頭上的燈！<b>火往上竄、箭頭往上</b>，他要打上面。按「守」的<b>獅子伏</b>蹲下來躲！',
      lock: (g, d) => g === 'grd' && d === 'd',
      ai: () => {
        cmd('hit', 'u', C.armed(me) ? 0 : 100);
        if (foe.cmd && !C.armed(me)) foe.cmd.c = Math.min(foe.cmd.c, 32);
      },
      ok: () => B.res === 'evade',
    },
    {
      t: '打中的時候有<b>圈圈</b>。大圈縮到跟小圈一樣大時，點一下！會更痛。',
      lock: (g) => g === 'hit',
      ai: () => {
        foe.cmd = null;
      },
      ok: () => me.log.perfect > 0 || ++tries >= 3,
    },
    {
      t: '最後一招：沒有燈油了，就按金色<b>「氣」</b>的<b>添燈油</b>。',
      lock: (g, d) => g === 'aid' && d === 'd',
      ai: () => {
        foe.cmd = null;
      },
      ok: () => B.res === 'oil',
    },
  ];
  const next = () => {
    if (n >= steps.length) {
      me.hp = me.max;
      foe.hp = foe.max;
      foe.cmd = null;
      me.oil = 40;
      for (const k in foe.st) foe.st[k] = 0;
      B.puppet = B.lock = B.after = B.onAid = null;
      say('很好！命燈都補滿了。<b>換你自己打！</b>');
      B.audio.sfx('join');
      setTimeout(() => {
        if (!B.dead) tip.hidden = true;
      }, 3200);
      return;
    }
    const s = steps[n];
    say(`<b>${n + 1}／${steps.length}</b>　${s.t}`);
    B.lock = (i, g, d) => {
      const y = s.lock(g, d);
      if (!y) B.say(i, '照上面的字按按看');
      return y;
    };
    B.res = '';
    B.last = '';
  };
  const settle = C.settle;
  let was = 0;
  B.puppet = () => {
    if (n < steps.length) {
      steps[n].ai();
      foe.hp = Math.max(foe.hp, 55);
      me.hp = Math.max(me.hp, 70);
    }
  };
  const fire = B.fire.bind(B);
  B.fire = async (i) => {
    const m = B.s[i].cmd,
      o = m && C.outcome(B.s[i], B.s[1 - i]);
    if (i === 0 && m) B.last = m.g + m.d;
    if (o && i === 1) B.res = o.res;
    was = 1;
    await fire(i);
  };
  const check = () => {
    if (n < steps.length && steps[n].ok()) {
      n++;
      next();
      B.audio.sfx('good');
    }
  };
  B.after = () => {
    if (!was) return next();
    was = 0;
    check();
  };
  B.onAid = (i, k) => {
    if (i === 0) {
      B.res = k;
      check();
    }
  };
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
    const one = matchMedia('(orientation:landscape) and (max-height:860px)').matches;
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
