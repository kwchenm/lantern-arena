// 遊戲外殼：封面、選單、選人、故事、存檔
import {
  FIGHTERS,
  ORDER,
  STAGES,
  STAGE_ORDER,
  CHAPTERS,
  OPENING,
  ENDING,
  LEVELS,
  GROUPS,
  GROUP_ORDER,
  DIRS,
  DIR_CHAR,
  RULES,
} from './data.js';
import { ATLAS } from './atlas.js';
import { LOOPS } from './loops.js';
import { Stage, FONT } from './stage.js';
import { Sound, LOOP } from './audio.js';
import { Battle } from './battle.js';
import { tutorial, dummy } from './lesson.js';
import { CARDS } from './cards.js';

Object.assign(LOOP, LOOPS);
const $ = (q, r = document) => r.querySelector(q),
  $$ = (q, r = document) => [...r.querySelectorAll(q)];
const el = (h) => {
  const t = document.createElement('template');
  t.innerHTML = h.trim();
  return t.content.firstElementChild;
};
const app = $('#app'),
  audio = new Sound(),
  stage = new Stage($('#cv'));
let battle = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const go = (s) => {
  app.dataset.s = s;
};

// ───────── 存檔：這台機器一份，帳號裡也一份 ─────────
const KEY = 'denglei-save';
const S = { v: 1, t: 0, ch: 0, diff: 'normal', m: 0.7, s: 0.85, vib: true, low: false, best: 0, wins: 0, op: false, me: 'asai' };
const take = (o) => {
  if (o && typeof o === 'object') for (const k in S) if (typeof o[k] === typeof S[k]) S[k] = o[k];
  if (!LEVELS[S.diff]) S.diff = 'normal';
  if (!FIGHTERS[S.me]) S.me = 'asai';
  S.ch = Math.max(0, Math.min(CHAPTERS.length, Math.floor(S.ch) || 0));
};
try {
  take(JSON.parse(localStorage.getItem(KEY) || 'null'));
} catch (_) {}
let cloud = null,
  busy = false,
  again = false;
const keep = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (_) {}
};
function join(o) {
  // 把帳號裡的進度合進來：進度只會往前，不會倒退
  if (!o || typeof o !== 'object') return false;
  const was = JSON.stringify(S),
    top = {
      ch: Math.max(S.ch, +o.ch || 0),
      best: Math.max(S.best, +o.best || 0),
      wins: Math.max(S.wins, +o.wins || 0),
      op: S.op || !!o.op,
    };
  if ((+o.t || 0) > S.t) take(o);
  Object.assign(S, top);
  return JSON.stringify(S) !== was;
}
async function push() {
  if (!cloud) return;
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  try {
    const n = await cloud.get();
    if (n.exists && join(n.data())) keep();
    await cloud.set({ ...S });
  } catch (_) {}
  busy = false;
  if (again) {
    again = false;
    push();
  }
}
function save() {
  S.t = Date.now();
  keep();
  push();
}
(async () => {
  try {
    const c = window.claude;
    if (!c?.use) return;
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]),
      id = await user?.id?.();
    if (!db || !id) return;
    const d = db.doc(`data/users/${id}/denglei`);
    let n = await d.get();
    for (let k = 0; k < 6 && !n.exists && n.metadata?.fromCache; k++) {
      await wait(4000);
      n = await d.get();
    }
    if (!n.exists && n.metadata?.fromCache) return; // 還沒真的連上，先不要動帳號裡的資料
    const o = n.exists ? n.data() : null;
    if (join(o)) {
      keep();
      audio.vol(S.m, S.s);
      stage.low = S.low || calm;
      if (app.dataset.s === 'menu' && pop.hidden) menu();
    }
    cloud = d;
    if (S.t > (+o?.t || 0)) push();
  } catch (_) {}
})();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // 手機設定「減少動態」的人，不閃也不晃
audio.vol(S.m, S.s);
stage.low = S.low || calm;

// ───────── 圖片 ─────────
const pics = {};
const img = (n) =>
  (pics[n] ||= new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => {
      delete pics[n];
      no(new Error(n));
    };
    i.src = `a/${n}.webp`;
  }));
const src = (n) => `a/${n}.webp`;
const warm = (...n) => n.forEach((k) => img(k).catch(() => {})); // 先在背景載好，等一下就不用等
const trim = (need) => {
  const big = Object.keys(pics).filter((k) => /^(f|fx)_|^bg/.test(k) && !need.includes(k));
  while (big.length > 6) delete pics[big.shift()];
}; // 太久沒用的大圖先放掉
const tint = (im, col) => {
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = col;
  x.fillRect(0, 0, c.width, c.height);
  return c;
};
async function artOf(p, bg) {
  trim([bg, ...p.flatMap((q) => ['f_' + q.id, 'fx_' + q.id])]);
  const [B, ...r] = await Promise.all([
    img(bg),
    ...p.flatMap((q) => [img('f_' + q.id), img('b_' + q.id + '_0'), img('b_' + q.id + '_1'), img('fx_' + q.id), img('h_' + q.id)]),
  ]);
  const o = { bg: B, f: [], b: [], p: [], h: [] };
  p.forEach((q, i) => {
    const [f, b0, b1, x, h] = r.slice(i * 5, i * 5 + 5),
      sh = q.shadow,
      col = 'rgba(26,6,58,.8)';
    o.f.push({ img: sh ? tint(f, col) : f, frames: ATLAS[q.id] });
    o.b.push(sh ? [tint(b0, col), tint(b1, col)] : [b0, b1]);
    o.p.push(x);
    o.h.push(sh ? tint(h, col) : h);
  });
  return o;
}

// ───────── 小視窗 ─────────
const pop = $('#pop');
const closePop = () => {
  pop.hidden = true;
  pop.innerHTML = '';
};
function show(html, btns = [], cls = '') {
  return new Promise((res) => {
    pop.innerHTML = '';
    const w = el(`<div class="win ${cls}">${html}<div class="bt"></div></div>`);
    btns.forEach(([t, v, c]) => {
      const b = el(`<button class="btn ${c || ''}"><span></span></button>`);
      b.firstChild.textContent = t;
      b.onclick = () => {
        audio.sfx('ok');
        closePop();
        res(v);
      };
      $('.bt', w).append(b);
    });
    pop.append(w);
    pop.hidden = false;
    pop.onclick = null;
  });
}
// 怎麼玩：三張圖解卡，一張圖一句話
const howto = () =>
  new Promise((res) => {
    let n = 0;
    const draw = () => {
      pop.innerHTML = '';
      const end = n === CARDS.length - 1,
        w = el(
          `<div class="win how"><h2></h2>${CARDS[n].svg}<p class="cap"></p>${end ? '<p class="kb">用鍵盤玩：方向 W A S D 或方向鍵，顏色 F 打、G 術、H 守、J 氣，空白鍵點圈圈。兩個人玩：左邊 W A S D＋F G H J，右邊方向鍵＋U I O P。</p>' : ''}<div class="dots3">${CARDS.map((_, i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</div><div class="bt row"><button class="btn gray bk2"><span>上一頁</span></button><button class="btn red nx"><span>${end ? '知道了' : '下一頁'}</span></button></div></div>`,
        );
      $('h2', w).textContent = `${n + 1}／${CARDS.length}　${CARDS[n].t}`;
      $('.cap', w).textContent = CARDS[n].x;
      $('.bk2', w).style.visibility = n ? '' : 'hidden';
      $('.bk2', w).onclick = () => {
        audio.sfx('tick');
        n--;
        draw();
      };
      $('.nx', w).onclick = () => {
        audio.sfx('ok');
        if (end) {
          closePop();
          return res();
        }
        n++;
        draw();
      };
      pop.append(w);
      pop.hidden = false;
      pop.onclick = null;
    };
    draw();
  });
async function settings() {
  const p = show(
    `<h2>設定</h2><label>音樂<input type="range" id="vm" min="0" max="100" value="${S.m * 100}"></label><label>音效<input type="range" id="vs" min="0" max="100" value="${S.s * 100}"></label><p style="margin-top:8px">難度</p><div class="seg" id="df">${Object.entries(
      LEVELS,
    )
      .map(([k, v]) => `<button data-k="${k}">${v.n}</button>`)
      .join(
        '',
      )}</div><p id="dfx"></p><p style="margin-top:8px">手機震動</p><div class="seg" id="vb"><button data-k="1">開</button><button data-k="0">關</button></div><p style="margin-top:8px">特效</p><div class="seg" id="lw"><button data-k="0">華麗</button><button data-k="1">省電</button></div><p style="margin-top:14px;font-size:14px;line-height:1.6;color:#b9ab8d">人物、頭像和場地：用 Gemini 畫的原創圖。大招特效圖：Grok。劇情、程式、音樂、音效：Claude 製作。字型：Noto Serif TC（SIL 開放字型授權）。</p>`,
    [['好了', 1]],
  );
  const seg = (q, get, set) => {
    const u = () => $$(q + ' button').forEach((b) => b.classList.toggle('on', b.dataset.k === String(get())));
    $$(q + ' button').forEach(
      (b) =>
        (b.onclick = () => {
          set(b.dataset.k);
          u();
          audio.sfx('ok');
        }),
    );
    u();
  };
  $('#vm').oninput = (e) => {
    S.m = e.target.value / 100;
    audio.vol(S.m, S.s);
  };
  $('#vs').oninput = (e) => {
    S.s = e.target.value / 100;
    audio.vol(S.m, S.s);
  };
  $('#vs').onchange = () => audio.sfx('hit');
  const dx = () => {
    $('#dfx').textContent = LEVELS[S.diff].d;
  };
  seg(
    '#df',
    () => S.diff,
    (k) => {
      S.diff = k;
      dx();
    },
  );
  dx();
  seg(
    '#vb',
    () => (S.vib ? 1 : 0),
    (k) => {
      S.vib = k === '1';
    },
  );
  seg(
    '#lw',
    () => (S.low ? 1 : 0),
    (k) => {
      S.low = k === '1';
      stage.low = S.low || calm;
    },
  );
  await p;
  save();
}

// ───────── 選單 ─────────
const LOCK =
  '<svg class="lock" viewBox="0 0 40 46"><path d="M10 20v-7a10 10 0 0 1 20 0v7" fill="none" stroke="#0a0c11" stroke-width="9"/><path d="M10 21v-8a10 10 0 0 1 20 0v8" fill="none" stroke="#f5d06a" stroke-width="5"/><rect x="4" y="19" width="32" height="24" rx="4" fill="#caa052" stroke="#0a0c11" stroke-width="2.500"/><path d="M20 27a3.500 3.500 0 0 1 2 6.400V38h-4v-4.600A3.500 3.500 0 0 1 20 27z" fill="#0a0c11"/></svg>';
const face = (id, no, size = 224) => {
  // 小頭像。還沒開放的人只看得到剪影
  const c = document.createElement('canvas');
  c.width = c.height = size;
  img('h_' + id)
    .then((b) => {
      const x = c.getContext('2d');
      if (no) {
        x.shadowColor = '#8fa3c8';
        x.shadowBlur = 14;
      }
      x.drawImage(no ? tint(b, '#05070c') : b, 0, 0, size, size);
    })
    .catch(() => {});
  return c;
};
const head = (t, back, small = '') => {
  const h = el(`<div class="top"><button class="bk" aria-label="回上一頁">◀</button><span></span><small></small></div>`);
  $('span', h).textContent = t;
  $('small', h).textContent = small;
  $('.bk', h).onclick = () => {
    audio.sfx('cancel');
    back();
  };
  return h;
};
function menu() {
  if (battle) {
    battle.stop();
    battle = null;
  }
  go('menu');
  audio.music('menu');
  const m = $('#menu');
  m.innerHTML = '';
  m.className = 'scr dots';
  m.append(el(`<div class="top"><span>燃燈擂台</span><small>${LEVELS[S.diff].n}</small></div>`));
  const sc = el('<div class="scrl"><div class="grid"></div></div>'),
    g = sc.firstChild;
  m.append(sc);
  const P = (cls, t, sub, im, fn, cut) => {
    const b = el(`<button class="pan ${cls}"><img alt="" class="${cut ? 'cut' : ''}"><b><span></span><small></small></b></button>`);
    $('img', b).src = src(im);
    $('span', b).textContent = t;
    $('small', b).textContent = sub;
    b.onclick = () => {
      audio.start();
      audio.sfx('ok');
      fn();
    };
    g.append(b);
  };
  P(
    'w',
    '故事',
    S.ch === 0 ? '第一話　早餐店的老虎' : S.ch >= CHAPTERS.length ? '全部完成！可以重玩任何一話' : '接著玩：' + CHAPTERS[S.ch].t,
    S.ch >= CHAPTERS.length ? 'story2' : 'story1',
    () => (S.op ? chapters() : opening()),
  );
  P('', '自由對戰', '選自己喜歡的人打', 'b_ani_1', () => free('free'), 1);
  P('', '雙人對戰', '兩個人一起玩', 'b_huma_1', () => free('two'), 1);
  P('', '連勝擂台', S.best ? `最高 ${S.best} 連勝` : '看你能贏幾場', 'b_shigan_1', () => streak(), 1);
  P('', '練習場', '慢慢練，不會輸', 'b_xiaolou_0', () => free('gym'), 1);
  P('', '人物介紹', '每個人的故事和招式', 'b_zhiyuan_0', () => book(), 1);
  P('', '怎麼玩', '三張圖看懂', 'granny_0', () => howto(), 1);
  P('w s', '設定', '聲音、難度、特效', 'bg6', () => settings().then(menu));
  
}

// ───────── 選人、選場地 ─────────
const locked = (id) => id === 'zhue' && S.ch < CHAPTERS.length;
function pick(title, opt = {}) {
  // 回傳選到的人，按返回就是 null
  return new Promise((res) => {
    go('pick');
    const p = $('#pick');
    p.innerHTML = '';
    p.className = 'scr dots duo';
    let cur = opt.cur && !locked(opt.cur) && (!opt.only || opt.only.includes(opt.cur)) ? opt.cur : (opt.only || ORDER)[0];
    p.append(head(title, () => res(null), opt.small || ''));
    const sh = el('<div class="show"><div class="tx"><h2></h2><p></p><div class="st"></div></div><img alt=""></div>'),
      sc = el('<div class="scrl" style="padding-top:16px"><div class="faces"></div></div>'),
      bt = el('<div class="bar2"><button class="btn red big"><span></span></button></div>');
    $('span', bt).textContent = opt.ok || '就決定是你';
    p.append(sh, sc, bt);
    const up = () => {
      const f = FIGHTERS[cur];
      sh.style.setProperty('--c', f.c);
      $('h2', sh).textContent = f.n;
      $('p', sh).textContent = f.trait;
      const im = $('img', sh);
      im.src = src('b_' + cur + '_0');
      const V = [
        ['力量', (f.pow - 0.7) / 0.6],
        ['速度', (f.spd - 0.7) / 0.6],
        ['耐打', (f.def - 0.7) / 0.7],
        ['補油', (f.oil - 0.7) / 0.7],
      ];
      $('.st', sh).innerHTML = V.map(
        ([n, v]) => `<span>${n}</span><i style="--v:${Math.round(12 + 88 * Math.min(1, Math.max(0, v)))}"></i>`,
      ).join('');
      $$('.fc', sc).forEach((b) => b.classList.toggle('on', b.dataset.id === cur));
    };
    for (const id of opt.only || ORDER) {
      const no = locked(id),
        b = el(`<button class="fc ${no ? 'no' : ''}" data-id="${id}" style="--c:${FIGHTERS[id].c}"><b></b></button>`);
      b.prepend(face(id, no));
      if (no) b.append(el(LOCK));
      $('b', b).textContent = no ? '？？？' : FIGHTERS[id].n;
      if (opt.tag?.[id]) {
        const t = el('<span class="tg"></span>');
        t.textContent = opt.tag[id];
        b.append(t);
      }
      b.onclick = () => {
        if (no) {
          audio.sfx('no');
          show('<h2>還沒開放</h2><p>把故事打完，他就會站到你這邊。</p>', [['好', 1]]);
          return;
        }
        if (cur === id && opt.quick) return;
        cur = id;
        audio.sfx('tick');
        audio.voice(id, 0.6);
        up();
      };
      $('.faces', sc).append(b);
    }
    $('button', bt).onclick = () => {
      audio.sfx('ok');
      res(cur);
    };
    up();
  });
}
function pickStage() {
  return new Promise((res) => {
    go('pick');
    const p = $('#pick');
    p.innerHTML = '';
    p.className = 'scr dots';
    p.append(head('在哪裡打？', () => res(null)));
    const sc = el('<div class="scrl"><div class="stg"></div></div>');
    p.append(sc);
    for (const k of STAGE_ORDER) {
      const b = el('<button class="pan"><img alt=""><b></b></button>');
      $('img', b).src = src(k);
      $('b', b).textContent = STAGES[k].n;
      b.onclick = () => {
        audio.sfx('ok');
        res(k);
      };
      $('.stg', sc).append(b);
    }
  });
}
async function free(kind) {
  const two = kind === 'two',
    gym = kind === 'gym';
  let a, b, bg;
  for (;;) {
    a = await pick(two ? '左邊的人選誰？' : '你要用誰？', { cur: S.me });
    if (!a) return menu();
    S.me = a;
    for (;;) {
      b = await pick(two ? '右邊的人選誰？' : gym ? '跟誰練習？' : '對手是誰？', {
        cur: ORDER.find((x) => x !== a && !locked(x)),
        ok: '就是他',
      });
      if (!b) break;
      bg = gym ? 'bg1' : await pickStage();
      if (bg) break;
    }
    if (b) break;
  }
  save();
  const lv = { easy: 0, normal: 2, hard: 4 }[S.diff];
  let r;
  do {
    r = await fight({
      p: [
        { id: a, ctrl: 'human' },
        { id: b, ctrl: two ? 'human' : 'cpu' },
      ],
      bg,
      lv,
      two,
      gym,
      song: gym ? 'story' : song(bg),
    });
    if (r.quit) return menu();
    if (gym) return menu();
    r = await result(r, two ? (r.win === 0 ? '左邊贏了！' : '右邊贏了！') : r.win === 0 ? '你贏了！' : '輸了……', [
      ['再打一場', 'again', 'red'],
      ['換人', 'swap'],
      ['回選單', 'menu', 'gray'],
    ]);
    if (r === 'swap') return free(kind);
  } while (r === 'again');
  menu();
}
const song = (bg) =>
  ({ bg1: 'fight2', bg2: 'fight1', bg3: 'fight1', bg4: 'fight2', bg5: 'fight2', bg6: 'fight1', bg7: 'fight1', bg8: 'boss' })[bg];
async function streak() {
  const a = await pick('派誰去闖關？', { cur: S.me, small: S.best ? `最高 ${S.best} 連勝` : '' });
  if (!a) return menu();
  S.me = a;
  let n = 0,
    hp = 100,
    heals = 3,
    pool = [];
  for (;;) {
    if (!pool.length) pool = ORDER.filter((x) => x !== a && !locked(x)).sort(() => Math.random() - 0.5);
    const b = pool.pop(),
      bg = STAGE_ORDER[Math.floor(Math.random() * 8)],
      lv = Math.min(5, Math.floor(n / 2) + { easy: 0, normal: 1, hard: 2 }[S.diff]);
    const r = await fight({
      p: [
        { id: a, ctrl: 'human', opt: { hp, heals } },
        { id: b, ctrl: 'cpu', opt: { max: 80 + Math.min(40, n * 4), hp: 80 + Math.min(40, n * 4) } },
      ],
      bg,
      lv,
      song: song(bg),
      banner: `第 ${n + 1} 場`,
    });
    if (r.quit) return menu();
    if (r.win === 0) {
      n++;
      S.wins++;
      if (n > S.best) S.best = n;
      save();
      hp = Math.min(100, Math.ceil(r.b.s[0].hp) + 35);
      heals = Math.min(3, r.b.s[0].heals + 1);
      const k = await result(
        r,
        `${n} 連勝！`,
        [
          ['下一場', 'go', 'red'],
          ['先到這裡', 'stop', 'gray'],
        ],
        `命燈補到 ${hp}。`,
      );
      if (k === 'stop') return menu();
    } else {
      const k = await result(
        r,
        n ? `停在 ${n} 連勝` : '一場都還沒贏',
        [
          ['重新挑戰', 'again', 'red'],
          ['回選單', 'menu', 'gray'],
        ],
        `最高紀錄：${S.best} 連勝`,
      );
      if (k === 'again') return streak();
      return menu();
    }
  }
}
function book() {
  go('book');
  const p = $('#book');
  p.innerHTML = '';
  p.className = 'scr dots duo';
  p.append(head('人物介紹', menu));
  const sh = el('<div class="show"><div class="tx"><h2></h2><p></p></div><img alt=""></div>'),
    sc = el(
      '<div class="scrl" style="padding-top:16px"><div class="faces"></div><div class="info" style="max-width:760px;margin:14px auto 0"></div></div>',
    );
  p.append(sh, sc);
  let cur = 'asai';
  const up = () => {
    const f = FIGHTERS[cur];
    sh.style.setProperty('--c', f.c);
    $('h2', sh).textContent = f.n;
    $('p', sh).textContent = f.full.split('　')[0] + '。' + f.age + '。';
    $('img', sh).src = src('b_' + cur + '_0');
    const I = $('.info', sc);
    I.innerHTML = `<p></p><p style="color:#ffd98a;margin-top:8px"></p><table class="mv">${GROUP_ORDER.map((g) =>
      DIRS.map((d) => {
        const r = RULES[g][d];
        return `<tr><td><i style="--g:${GROUPS[g].d}">${GROUPS[g].n}</i>${DIR_CHAR[d]}　${f.m[g][d]}</td><td>${g === 'art' && d === 'r' ? f.sttip : r.tip}${r.oil ? `（燈油 ${r.oil}）` : ''}</td></tr>`;
      }).join(''),
    ).join('')}</table>`;
    $$('p', I)[0].textContent = f.bio;
    $$('p', I)[1].textContent = f.trait;
    $$('.fc', sc).forEach((b) => b.classList.toggle('on', b.dataset.id === cur));
  };
  for (const id of ORDER) {
    const no = locked(id),
      b = el(`<button class="fc ${no ? 'no' : ''}" data-id="${id}" style="--c:${FIGHTERS[id].c}"><b></b></button>`);
    b.prepend(face(id, no));
      if (no) b.append(el(LOCK));
    $('b', b).textContent = no ? '？？？' : FIGHTERS[id].n;
    b.onclick = () => {
      if (no) {
        audio.sfx('no');
        return;
      }
      cur = id;
      audio.sfx('tick');
      audio.voice(id, 0.6);
      up();
      sc.scrollTop = 0;
    };
    $('.faces', sc).append(b);
  }
  up();
}

// ───────── 故事 ─────────
const st = $('#story'),
  tk = $('.talk', st),
  tp = $('p', tk),
  who = $('.who', st);
let skipIt = false;
const SPK = {
  granny: ['燈婆', '#7a3f9a', 'granny_0', 'granny_2'],
  gong: ['阿公', '#8a5a2a'],
  shadow: ['黑色的阿獅', '#3a1a66', 'b_asai_0', 'b_asai_1'],
};
function line(text) {
  return new Promise((res) => {
    let i = 0,
      done = false,
      tm;
    tp.textContent = '';
    const all = () => {
      clearInterval(tm);
      tp.textContent = text;
      done = true;
    };
    tm = setInterval(() => {
      i++;
      tp.textContent = text.slice(0, i);
      if (i % 3 === 1) audio.sfx('text');
      if (i >= text.length) all();
    }, 34);
    st.onclick = (e) => {
      if (e.target.closest('.skip')) {
        clearInterval(tm);
        st.onclick = null;
        skipIt = true;
        res();
        return;
      }
      if (!done) {
        all();
        return;
      }
      audio.sfx('tick');
      st.onclick = null;
      res();
    };
  });
}
async function narrate(o) {
  go('story');
  st.className = 'scr nar';
  who.innerHTML = '';
  $('.chap', st).textContent = '';
  $('.nm', tk).textContent = '';
  $('.bgi', st).src = src(o.img);
  skipIt = false;
  for (const l of o.lines) {
    await line(l);
    if (skipIt) break;
  }
}
async function talk(lines, bg, left = 'asai', title = '') {
  go('story');
  st.className = 'scr';
  who.innerHTML = '';
  $('.bgi', st).src = src(bg);
  $('.nm', tk).textContent = '';
  tp.textContent = '';
  skipIt = false;
  const ch = $('.chap', st);
  ch.textContent = '';
  if (title) {
    void ch.offsetWidth;
    ch.textContent = title;
    audio.sfx('gong');
    await wait(1500);
  }
  const cur = { L: '', R: '' };
  for (const l of lines) {
    const me = l.w === 'me',
      k = SPK[l.w],
      f = FIGHTERS[l.w];
    $('.nm', tk).textContent = me ? '' : k ? k[0] : f.n;
    tk.style.setProperty('--c', k ? k[1] : f ? (l.w === 'asai' ? '#c9500a' : dark(f.c)) : '#333');
    if (!me && l.w !== 'gong') {
      const side = l.w === left ? 'L' : 'R',
        im = k ? k[l.s ? 3 : 2] : `b_${l.w}_${l.s ? 1 : 0}`,
        key = l.w + im;
      if (cur[side] !== key) {
        const old = $('.' + side, who),
          n = el(`<img alt="" class="${side} ${l.w === 'shadow' ? 'sh' : ''} ${l.s ? 'sk' : ''}">`);
        n.src = src(im);
        old?.remove();
        who.append(n);
        cur[side] = key;
      }
      $$('img', who).forEach((i) => i.classList.toggle('off', !i.classList.contains(side)));
      if (l.s) audio.voice(l.w === 'shadow' ? 'zhue' : FIGHTERS[l.w] ? l.w : 'xiaolou', 0.55);
    }
    await line(l.x);
    if (skipIt) break;
  }
}
const dark = (h) => {
  const n = parseInt(h.slice(1), 16),
    f = 0.62;
  return `rgb(${((n >> 16) * f) | 0},${(((n >> 8) & 255) * f) | 0},${((n & 255) * f) | 0})`;
};
async function opening() {
  audio.music('story');
  await narrate(OPENING);
  S.op = true;
  save();
  chapter(0);
}
function chapters() {
  go('pick');
  const p = $('#pick');
  p.innerHTML = '';
  p.className = 'scr dots';
  p.append(head('故事', menu, `完成 ${Math.min(S.ch, CHAPTERS.length)}／${CHAPTERS.length}`));
  const sc = el('<div class="scrl"><div class="chs"></div></div>'),
    g = sc.firstChild;
  p.append(sc);
  const P = (t, im, no, tag, fn) => {
    const b = el(`<button class="pan ${no ? 'no' : ''}"><img alt=""><b></b></button>`);
    $('img', b).src = src(im);
    $('b', b).textContent = no ? '？？？' : t;
    if (tag) {
      const s = el('<span class="tg"></span>');
      s.textContent = tag;
      b.append(s);
    }
    b.onclick = () => {
      if (no) {
        audio.sfx('no');
        return;
      }
      audio.sfx('ok');
      fn();
    };
    g.append(b);
    return b;
  };
  P('序幕　燈，一盞一盞熄了', 'story1', false, '看過了', async () => {
    audio.music('story');
    await narrate(OPENING);
    chapters();
  });
  let next;
  CHAPTERS.forEach((c, i) => {
    const b = P(c.t, c.stage, i > S.ch, i < S.ch ? '過關' : i === S.ch ? '下一場' : '', () => chapter(i));
    if (i === S.ch) next = b;
  });
  if (S.ch >= CHAPTERS.length)
    P('尾聲　天亮了', 'story2', false, '看過了', async () => {
      audio.music('story');
      await narrate(ENDING);
      chapters();
    });
  next?.scrollIntoView({ block: 'center' });
}
const SOFT = { easy: 0.64, normal: 0.82, hard: 1.02 },
  ADD = { easy: -1, normal: 0, hard: 1 }; // 對手的力氣、對手的聰明程度
async function chapter(i) {
  const c = CHAPTERS[i],
    team = ['asai', ...CHAPTERS.slice(0, Math.min(6, i)).map((x) => x.foe)];
  let me = 'asai',
    miss = 0,
    half = 0; // miss：輸過幾次；half：最終話打到第幾段
  audio.music('story');
  warm(c.stage, ...[c.foe, me].flatMap((k) => ['f_' + k, 'b_' + k + '_0', 'b_' + k + '_1', 'fx_' + k, 'h_' + k]));
  if (audio.ok) audio.load(c.boss ? 'boss' : song(c.stage)).catch(() => {});
  await talk(c.pre, c.stage, 'asai', c.t);
  for (;;) {
    if (team.length > 1 && !c.boss) {
      const k = await pick('誰上場？', { only: team, cur: me, small: '夥伴都能上', ok: '上！' });
      if (!k) return chapters();
      me = k;
    }
    const tired = Math.max(0.64, 1 - 0.09 * miss),
      adjOut = SOFT[S.diff] * (c.tut ? 0.75 : 1) * (c.ease || 1) * tired; // 輸越多次，對手越累
    const go1 = (x = {}) =>
      fight({
        p: [
          { id: me, ctrl: 'human', opt: x.me },
          { id: c.foe, ctrl: 'cpu', shadow: c.shadow, opt: { adjOut, ...x.foe } },
        ],
        bg: c.stage,
        lv: Math.max(0, Math.min(5, c.lv + ADD[S.diff] + (x.lv || 0) - (miss >= 3 ? 1 : 0))),
        song: c.boss ? 'boss' : song(c.stage),
        tut: c.tut && S.ch === 0 && miss === 0,
        banner: x.banner,
      });
    let r = null;
    if (!half) {
      r = await go1(c.boss ? { foe: { hp: 75, max: 75 } } : {});
      if (r.quit) return chapters();
      if (r.win === 0 && c.boss) {
        half = 1;
        r = null;
        audio.music('story');
        await talk(c.mid, c.stage, 'asai');
      }
    }
    if (!r) {
      r = await go1({
        lv: 1,
        me: { oil: 100, heals: 3, power: true, adjIn: 0.8 },
        foe: { hp: 85, max: 85, oil: 50 },
        banner: '大家的火借給你！',
      });
      if (r.quit) return chapters();
    }
    if (r.win === 0) {
      const first = S.ch === i;
      S.ch = Math.max(S.ch, i + 1);
      S.wins++;
      save();
      await result(r, '贏了！', [['繼續', 1, 'red']]);
      audio.music('story');
      await talk(c.post, c.stage, 'asai');
      if (first && i < 6) audio.sfx('join');
      if (i < CHAPTERS.length - 1) return chapters();
      await narrate(ENDING);
      await show(
        '<h2>全部完成！</h2><p>謝謝你陪阿獅打完擂台。</p><p>「燭蛾君」現在可以在自由對戰裡使用了。</p><p style="margin-top:14px;font-size:14px">人物、場地：用 Gemini 畫的全新原創角色。<br>大招特效圖：Grok。<br>劇情、招式、程式、音樂、音效：Claude 製作。</p>',
        [['回選單', 1, 'red']],
      );
      return menu();
    }
    miss++;
    const k = await result(
      r,
      r.b.timeup ? '時間到，他的火比較多' : '燈滅了……',
      [['再打一次', 'again', 'red'], ...(S.diff !== 'easy' ? [['調成輕鬆', 'easy']] : []), ['回故事', 'back', 'gray']],
      '對手也打累了，下一場力氣會變小。<br>小祕訣：先看他的燈火往哪邊，再決定怎麼守。',
    );
    if (k === 'back') return chapters();
    if (k === 'easy') {
      S.diff = 'easy';
      save();
    }
  }
}

// ───────── 打一場 ─────────
async function fight(o) {
  const w = $('#wait');
  w.hidden = false;
  audio.start();
  audio.music(null, 0.3);
  let art;
  for (;;) {
    try {
      [art] = await Promise.all([artOf(o.p, o.bg), document.fonts?.load(`900 40px EikSerif`, '燈').catch(() => 0)]);
      break;
    } catch (e) {
      w.hidden = true;
      const k = await show('<h2>圖片沒有載完</h2><p>可能是網路斷了一下。</p>', [
        ['再試一次', 1, 'red'],
        ['回選單', 0, 'gray'],
      ]);
      if (!k) return { quit: true };
      w.hidden = false;
    }
  }
  go('fight');
  if (battle) battle.stop();
  const fightEl = $('#fight');
  return new Promise((res) => {
    const tip = $('.tip', fightEl);
    tip.hidden = true;
    tip.className = 'tip';
    battle = new Battle({
      stage,
      audio,
      art,
      p: o.p,
      lv: o.lv,
      bg: o.bg,
      two: o.two,
      gym: o.gym,
      diff: S.diff,
      vib: S.vib,
      el: { view: $('.view', fightEl), hud: $('.hud', fightEl), pads: $('.pads', fightEl) },
      onEnd: (win, b) => {
        res({ win, b });
      },
    });
    stage.resize();
    w.hidden = true;
    const B = battle;
    if (o.tut) tutorial(B, tip);
    if (o.gym) dummy(B, tip);
    B.intro();
    audio.music(o.song);
    if (o.banner) stage.word(o.banner, 0, -420, { size: Math.min(90, (stage.wide * 0.8) / o.banner.length), life: 1.8, rot: -0.05 });
    $('.pause', fightEl).onclick = async () => {
      if (B.dead || B.mode === 'over') return;
      B.paused = true;
      audio.sfx('cancel');
      const loop = async () => {
        const k = await show('<h2>暫停</h2>', [
          ['繼續打', 'go', 'red'],
          ['怎麼玩', 'how'],
          ['設定', 'set'],
          ['離開這一場', 'quit', 'gray'],
        ]);
        if (k === 'how') {
          await howto();
          return loop();
        }
        if (k === 'set') {
          await settings();
          B.diff = S.diff;
          B.vib = S.vib;
          return loop();
        }
        if (k === 'quit') {
          B.stop();
          battle = null;
          res({ quit: true });
          return;
        }
        B.paused = false;
        last = performance.now();
      };
      loop();
    };
  });
}
function result(r, title, btns, more = '') {
  const s = r.b.s[r.b.two ? r.win : 0], // 雙人對戰看贏的那一邊
    win = r.win === 0,
    hp = Math.max(0, Math.ceil(s.hp)),
    pt = hp * 0.5 + s.log.evade * 9 + s.log.perfect * 7 + (win ? 22 : 0),
    rk = !win ? '' : pt >= 105 ? 'S' : pt >= 80 ? 'A' : pt >= 58 ? 'B' : 'C';
  const f = FIGHTERS[r.b.p[r.win].id];
  return show(
    `${rk && !r.b.two ? `<span class="rank">${rk}</span>` : ''}<h2 class="${win || r.b.two ? '' : 'v'}">${title}</h2><p>「${f.win}」<br><small>── ${f.n}</small></p><dl style="margin-top:12px"><dt>剩下的火</dt><dd>${hp}</dd><dt>打出傷害</dt><dd>${Math.round(s.log.hits)}</dd><dt>閃過</dt><dd>${s.log.evade} 次</dd><dt>完美</dt><dd>${s.log.perfect} 次</dd></dl>${more ? `<p style="margin-top:10px">${more}</p>` : ''}`,
    btns,
  );
}

// ───────── 一直轉的迴圈、鍵盤 ─────────
let last = performance.now();
function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  if (battle && app.dataset.s === 'fight') {
    battle.update(dt);
    if (!battle?.paused) stage.draw();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
const K1 = { w: 'u', a: 'l', s: 'd', d: 'r' },
  K2 = { arrowup: 'u', arrowleft: 'l', arrowdown: 'd', arrowright: 'r' },
  G1 = { f: 'hit', g: 'art', h: 'grd', j: 'aid', 1: 'hit', 2: 'art', 3: 'grd', 4: 'aid' },
  G2 = { u: 'hit', i: 'art', o: 'grd', p: 'aid' },
  flip = (d) => (d === 'l' ? 'r' : d === 'r' ? 'l' : d);
addEventListener('keydown', (e) => {
  const B = battle,
    k = e.key.toLowerCase();
  if (!B || app.dataset.s !== 'fight' || !pop.hidden || e.ctrlKey || e.metaKey) return;
  if (k === 'escape') {
    $('.pause').click();
    return;
  }
  const two = B.two;
  let i = -1;
  if (k in K1 || k in G1 || k === ' ') i = 0;
  if (k in K2 || k in G2 || k === 'enter') i = two ? 1 : 0;
  if (i < 0) return;
  e.preventDefault();
  if (e.repeat) return;
  B.tap(i);
  if (k in K1) B.press(0, K1[k]);
  else if (k in K2) B.press(i, i ? flip(K2[k]) : K2[k]);
  else if (k in G1) B.setG(0, G1[k]);
  else if (k in G2) B.setG(i, G2[k]);
});
addEventListener('keyup', (e) => {
  const B = battle,
    k = e.key.toLowerCase();
  if (!B) return;
  if (k in K1) B.release(0, K1[k]);
  else if (k in K2) {
    const i = B.two ? 1 : 0;
    B.release(i, i ? flip(K2[k]) : K2[k]);
  }
});
const rs = () => {
  if (app.dataset.s === 'fight') {
    stage.resize();
    if (battle) {
      const g = stage.gapX;
      stage.actors.forEach((a) => {
        a.bx = a.side * g;
        if (battle.mode === 'play') a.x = a.bx;
      });
    }
  }
};
addEventListener('resize', rs);
new ResizeObserver(rs).observe($('#cv'));
document.addEventListener('visibilitychange', () => {
  audio.hush(document.hidden);
  if (document.hidden && battle && !battle.dead && !battle.paused && battle.mode !== 'over' && app.dataset.s === 'fight')
    $('.pause').click();
});
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest('#fight')) e.preventDefault();
});
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(e, () => audio.start(), true);
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ───────── 封面 ─────────
(async () => {
  $('#title .bgi').src = src('bg1');
  $('#title .hero').src = src('p_asai');
  const cast = $('.cast'),
    W = [
      ['zhue', '50%', '15%', 40, 0],
      ['shigan', '-13%', '30%', 40, 0],
      ['huma', '62%', '33%', 36, 1],
      ['zhiyuan', '-14%', '55%', 34, 0],
      ['shuisheng', '66%', '57%', 34, 1],
    ];
  for (const [id, x, y, h, f] of W) {
    const i = el('<img alt="">');
    i.src = src('p_' + id);
    i.style.cssText = `left:${x};top:${y};height:${h}vh;${id === 'zhue' ? 'transform:translateX(-50%);opacity:.92' : f ? 'transform:scaleX(-1)' : ''}`;
    cast.append(i);
  }
  const need = ['bg1', 'story1', 'p_asai', ...ORDER.map((i) => 'h_' + i)];
  let n = 0;
  const L = $('#load');
  L.textContent = '準備中';
  await Promise.all(
    need.map((k) =>
      img(k)
        .then(() => {
          n++;
          L.textContent = `準備中 ${Math.round((100 * n) / need.length)}％`;
        })
        .catch(() => {}),
    ),
  );
  L.textContent = '原創遊戲　建議打開聲音';
})();
$('#go').onclick = () => {
  audio.start();
  audio.sfx('gong');
  menu();
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ on: app.dataset.s !== 'title' }));
hot?.ready?.((d) => {
  if (d?.on && app.dataset.s === 'title') menu();
}); // 網頁換新版時，不用再從封面開始
