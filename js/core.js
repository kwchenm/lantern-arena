// 對戰規則（不管畫面，只管數字）。電腦對手也在這裡。
import { FIGHTERS, RULES } from './data.js';

export const FILL = 33; // 每秒長多少氣
export const KEEP = 0.4; // 換招時留下多少氣
export const ARMED = 2.6; // 守好之後，放開手還能撐幾秒
export const ARMED_HOLD = 5.5; // 一直按著最多撐幾秒

export function makeState(id, opt = {}) {
  const f = FIGHTERS[id];
  return {
    id,
    f,
    hp: opt.hp ?? 100,
    max: opt.max ?? 100,
    oil: opt.oil ?? 30,
    heals: opt.heals ?? 3,
    cmd: null,
    boost: 0,
    power: opt.power ?? false,
    still: 0,
    st: { slow: 0, bleed: 0, bind: 0, wet: 0, numb: 0, hard: 0, haste: 0 },
    adjOut: opt.adjOut ?? 1,
    adjIn: opt.adjIn ?? 1,
    adjSpd: opt.adjSpd ?? 1,
    log: { hits: 0, taken: 0, evade: 0, perfect: 0 },
  };
}
export function canUse(s, g, d) {
  if (s.st.numb > 0) return '麻掉了，不能動';
  const r = RULES[g][d];
  if (g === 'art' && s.oil < r.oil) return '燈油不夠';
  if (g === 'grd' && s.st.bind > 0 && (d === 'u' || d === 'd')) return '被線綁住，不能跳也不能蹲';
  if (g === 'aid' && d === 'l' && s.heals <= 0) return '補血用完了';
  return '';
}
export function begin(s, g, d) {
  if (canUse(s, g, d)) return false;
  let c = s.boost;
  if (s.cmd && !(s.cmd.g === g && s.cmd.d === d)) c = Math.max(c, Math.min(22, s.cmd.c * KEEP));
  else if (s.cmd) return true;
  s.boost = 0;
  s.cmd = { g, d, rule: RULES[g][d], c, held: true, ready: false, armed: 0, age: 0 };
  return true;
}
export function rate(s) {
  return FILL * s.f.spd * s.adjSpd * (s.st.haste > 0 ? 1.32 : 1) * (s.st.slow > 0 ? 0.62 : 1);
}
// 走一小段時間。回傳要發動的招（沒有就是 null）
export function step(s, dt) {
  for (const k in s.st) if (s.st[k] > 0) s.st[k] = Math.max(0, s.st[k] - dt);
  if (s.st.bleed > 0 && s.hp > 1) s.hp = Math.max(1, s.hp - 1.3 * dt);
  if (s.st.wet <= 0) s.oil = Math.min(100, s.oil + 2.6 * s.f.oil * dt);
  const m = s.cmd;
  if (!m) {
    s.still += dt;
    return null;
  }
  s.still = 0;
  m.age += dt;
  if (s.st.numb > 0) return null;
  const over = m.c >= m.rule.need;
  m.c = Math.min(100, m.c + rate(s) * (over ? 0.8 : 1) * dt);
  if (!m.ready && m.c >= m.rule.need) m.ready = true;
  if (!m.ready) return null;
  if (m.g === 'grd') {
    m.armed += dt;
    if (m.armed > (m.held ? ARMED_HOLD : ARMED)) {
      s.cmd = null;
      return null;
    }
    return null;
  }
  if (m.g === 'aid') return m;
  if (!m.held || m.c >= 100) return m;
  return null;
}
export const isAttack = (m) => !!m && (m.g === 'hit' || m.g === 'art');
export const armed = (s) => !!s.cmd && s.cmd.g === 'grd' && s.cmd.ready;

// 這一下會發生什麼事？
export function outcome(att, def) {
  const m = att.cmd,
    r = m.rule,
    gd = armed(def) ? def.cmd.rule.kind : '';
  const o = { res: 'hit', mult: 1, m, note: '' };
  if (gd === 'jump') {
    if (r.path === 'low') o.res = 'evade';
    else if (r.path === 'high') {
      o.mult = 1.15;
      o.note = '跳錯了！';
    }
  } else if (gd === 'duck') {
    if (r.path === 'high') o.res = 'evade';
    else if (r.path === 'low') {
      o.mult = 1.15;
      o.note = '蹲錯了！';
    }
  } else if (gd === 'counter') {
    if (r.path === 'mid') o.res = 'counter';
    else {
      o.mult = 1.25;
      o.note = '猜錯了！';
    }
  } else if (gd === 'block') {
    if (r.kind === 'heavy') {
      o.res = 'break';
      o.mult = 0.95;
    } else {
      o.res = 'block';
      o.mult = m.g === 'art' ? (r.kind === 'ult' ? 0.6 : 0.52) : 0.28;
    }
  } else if (def.cmd) {
    if (isAttack(def.cmd)) o.note = '打斷了！';
    else if (def.cmd.g === 'aid') {
      o.mult = 1.2;
      o.note = '抓到空檔！';
    }
  }
  return o;
}
export const RING = { a: { 0: 1, 1: 1.12, 2: 1.28 }, d: { 0: 1, 1: 0.78, 2: 0.55 } };
export function damage(att, def, o, ra = 0, rd = 0) {
  const m = o.m,
    over = Math.max(0, (m.c - m.rule.need) / (100 - m.rule.need));
  let v = m.rule.dmg * (1 + 0.5 * over) * att.f.pow * (att.power ? 1.5 : 1) * att.adjOut * o.mult;
  if (o.res === 'counter') {
    v *= (((((1.05 * def.f.pow) / att.f.pow) * def.adjOut) / att.adjOut) * att.adjIn) / att.f.def;
    if (att.st.hard > 0) v *= 0.7;
    return v;
  }
  v *= (def.adjIn / def.f.def) * RING.a[ra] * RING.d[rd];
  if (def.st.hard > 0) v *= 0.7;
  return v;
}
// 把結果算進雙方的數字裡
export function settle(att, def, o, ra = 0, rd = 0) {
  const m = o.m,
    out = { ...o, dmg: 0, st: '', heal: 0 };
  if (m.g === 'art') att.oil = Math.max(0, att.oil - m.rule.oil);
  if (o.res === 'evade') {
    def.boost = 30 + (def.id === 'zhiyuan' ? 14 : 0);
    def.oil = Math.min(100, def.oil + 12);
    def.log.evade++;
    att.power = false;
    att.cmd = null;
    def.cmd = null;
    return out;
  }
  const v = Math.max(1, Math.round(damage(att, def, o, ra, rd)));
  out.dmg = v;
  att.power = false;
  if (o.res === 'counter') {
    att.hp = Math.max(0, att.hp - v);
    def.oil = Math.min(100, def.oil + 12);
    def.boost = 14;
    def.log.evade++;
    def.log.hits += v;
    att.log.taken += v;
    att.cmd = null;
    def.cmd = null;
    return out;
  }
  def.hp = Math.max(0, def.hp - v);
  att.log.hits += v;
  def.log.taken += v;
  if (ra === 2) att.log.perfect++;
  if (rd === 2) def.log.perfect++;
  att.oil = Math.min(100, att.oil + (m.g === 'hit' ? 9 : 0));
  def.oil = Math.min(100, def.oil + 7);
  if (o.res === 'break') def.st.numb = Math.max(def.st.numb, 0.9);
  if (o.res === 'hit' || o.res === 'break') {
    if (m.rule.kind === 'low') {
      def.st.slow = Math.max(def.st.slow, 2.6);
      out.st = 'slow1';
    }
    if (m.rule.kind === 'line') {
      const k = att.f.st;
      out.st = k;
      if (k === 'slow') def.st.slow = 5;
      if (k === 'bleed') def.st.bleed = 5;
      if (k === 'bind') def.st.bind = 6;
      if (k === 'wet') {
        def.st.wet = 6;
        def.oil = Math.max(0, def.oil - 15);
      }
      if (k === 'numb') def.st.numb = 1.6;
      if (k === 'hard') att.st.hard = 8;
      if (k === 'haste') att.st.haste = 6;
      if (k === 'drain') {
        out.heal = Math.round(v * 0.5);
        att.hp = Math.min(att.max, att.hp + out.heal);
      }
    }
    def.boost = 0;
    def.cmd = null;
  } else if (o.res === 'block') {
    def.cmd = null;
    def.boost = 10;
  }
  att.cmd = null;
  return out;
}
export function clash(a, b, winner) {
  // 對撞：贏的人打中，輸的人吃一半傷害加成
  const w = winner === 0 ? a : b,
    l = winner === 0 ? b : a;
  for (const s of [a, b]) if (s.cmd.g === 'art') s.oil = Math.max(0, s.oil - s.cmd.rule.oil);
  const o = { res: 'hit', mult: 1.1, m: w.cmd, note: '' };
  const v = Math.max(1, Math.round(damage(w, l, o) + l.cmd.rule.dmg * 0.25));
  l.hp = Math.max(0, l.hp - v);
  w.log.hits += v;
  l.log.taken += v;
  w.power = l.power = false;
  a.cmd = b.cmd = null;
  l.boost = 0;
  w.boost = 12;
  return { dmg: v, w: winner };
}
export function aid(s, foe) {
  const m = s.cmd,
    k = m.rule.kind,
    out = { k, v: 0, cut: false };
  if (k === 'power') s.power = true;
  if (k === 'oil') {
    out.v = 35;
    s.oil = Math.min(100, s.oil + 35);
  }
  if (k === 'heal') {
    out.v = s.f.heal || 14;
    s.hp = Math.min(s.max, s.hp + out.v);
    s.heals--;
  }
  if (k === 'taunt') {
    foe.oil = Math.max(0, foe.oil - 12);
    out.v = 12;
    if (foe.cmd && !armed(foe)) {
      foe.cmd = null;
      out.cut = true;
    }
    foe.boost = 0;
    s.oil = Math.min(100, s.oil + 6);
  }
  s.cmd = null;
  return out;
}

// ───────── 電腦對手 ─────────
const rnd = Math.random;
function pick(w) {
  let t = 0;
  for (const k in w) t += Math.max(0, w[k]);
  let r = rnd() * t;
  for (const k in w) {
    r -= Math.max(0, w[k]);
    if (r <= 0) return k;
  }
  return Object.keys(w)[0];
}
export const AI = [
  // 等級 0 到 5
  { gap: [1.3, 2.4], see: 1.0, read: 0.12, ring: 0.1, greed: 0.15, sw: 0.05, clash: 0.15 },
  { gap: [0.9, 1.7], see: 0.8, read: 0.25, ring: 0.22, greed: 0.25, sw: 0.18, clash: 0.3 },
  { gap: [0.6, 1.2], see: 0.62, read: 0.38, ring: 0.34, greed: 0.3, sw: 0.32, clash: 0.42 },
  { gap: [0.4, 0.9], see: 0.5, read: 0.5, ring: 0.45, greed: 0.35, sw: 0.45, clash: 0.55 },
  { gap: [0.25, 0.65], see: 0.4, read: 0.6, ring: 0.56, greed: 0.4, sw: 0.58, clash: 0.65 },
  { gap: [0.12, 0.4], see: 0.3, read: 0.72, ring: 0.68, greed: 0.45, sw: 0.72, clash: 0.75 },
];
const TASTE = {
  // 每個人的個性
  asai: { hit: 1, art: 1, grd: 1, aid: 1 },
  huma: { hit: 1.4, art: 0.8, grd: 0.8, aid: 1 },
  xiaolou: { hit: 1, art: 1.2, grd: 1.1, aid: 0.9 },
  shuisheng: { hit: 0.8, art: 1.5, grd: 1, aid: 0.7 },
  ani: { hit: 1.3, art: 1.2, grd: 0.6, aid: 0.9 },
  shigan: { hit: 1.1, art: 0.8, grd: 1.5, aid: 1 },
  zhiyuan: { hit: 1, art: 1, grd: 1.5, aid: 0.8 },
  zhue: { hit: 1, art: 1.3, grd: 1.1, aid: 0.8 },
};
export function makeAI(lv) {
  return { lv, k: AI[Math.max(0, Math.min(5, lv))], wait: 1 + rnd(), hold: 0, seen: null, seenT: 0 };
}
function guardFor(foe, right) {
  const p = foe.cmd && foe.cmd.rule.path;
  if (right && p) {
    if (p === 'low') return 'u';
    if (p === 'high') return 'd';
    if (p === 'mid') return rnd() < 0.55 ? 'l' : 'r';
    return 'r';
  }
  return pick({ u: 1, r: 2.4, d: 1, l: 0.7 });
}
function choose(ai, me, foe) {
  const t = TASTE[me.id],
    k = ai.k,
    w = { hit: 1.1 * t.hit, art: 0, grd: 0.35 * t.grd, aid: 0.55 * t.aid };
  const oil = me.oil;
  if (oil >= 20) w.art = 0.75 * t.art;
  if (oil >= 100) w.art = 2.2;
  if (oil < 30) w.aid += 0.35;
  const f = ai.seen; // 看到對手的光
  if (f === 'hit') {
    w.grd += 1.5 * t.grd;
    w.aid *= 0.35;
    w.art *= 0.6;
  }
  if (f === 'art') {
    w.hit += 1.0;
    w.grd += 0.9 * t.grd;
    w.aid *= 0.3;
  }
  if (f === 'grd') {
    w.hit *= 0.55;
    w.art *= 1.7;
    w.aid *= 2.1;
    w.grd *= 0.2;
  }
  if (f === 'aid') {
    w.hit *= 2.1;
    w.art *= 1.1;
    w.grd *= 0.1;
    w.aid *= 0.7;
  }
  if (ai.lv <= 1) {
    w.grd *= 0.7;
  }
  const g = pick(w);
  let d;
  if (g === 'hit')
    d =
      f === 'art' || f === 'aid'
        ? pick({ r: 2.2, u: 1, d: 1, l: 0.3 })
        : f === 'grd'
          ? pick({ l: 1.8, u: 1, d: 1, r: 0.6 })
          : pick({ r: 1.3, u: 1, d: 1, l: 0.7 });
  else if (g === 'art') d = oil >= 100 && rnd() < 0.8 ? 'l' : pick({ r: 1.3, u: oil >= 25 ? 1 : 0, d: oil >= 25 ? 1 : 0 });
  else if (g === 'grd') d = guardFor(foe, rnd() < k.read);
  else {
    const low = me.hp / me.max;
    d = pick({
      u: me.power ? 0 : 0.8,
      r: f && f !== 'grd' ? 1 : 0.45,
      d: oil < 70 ? 1.2 : 0.2,
      l: me.heals > 0 && low < 0.72 ? 1.6 + (0.72 - low) * 3 : 0,
    });
  }
  return [g, d];
}
// 每一小段時間想一下。會直接改 me.cmd
export function think(ai, me, foe, dt) {
  const k = ai.k,
    fg = foe.cmd ? foe.cmd.g : null;
  if (fg && foe.cmd.age >= k.see) ai.seen = fg;
  else if (!fg) ai.seen = null;
  if (me.st.numb > 0) return;
  if (!me.cmd) {
    ai.wait -= dt;
    if (ai.wait > 0) return;
    let [g, d] = choose(ai, me, foe),
      n = 0;
    while (canUse(me, g, d) && n++ < 6) [g, d] = choose(ai, me, foe);
    if (canUse(me, g, d)) return;
    begin(me, g, d);
    const need = me.cmd.rule.need;
    ai.hold = need + (rnd() < k.greed ? 8 + rnd() * 30 : rnd() * 5);
    ai.wait = k.gap[0] + rnd() * (k.gap[1] - k.gap[0]);
    ai.sw = rnd() < k.sw;
    return;
  }
  const m = me.cmd;
  // 中途改變主意：對手快要打過來了，趕快守
  if (ai.sw && ai.seen && isAttack(foe.cmd) && foe.cmd.c > foe.cmd.rule.need * 0.62 && m.g !== 'grd' && m.c < m.rule.need * 0.7) {
    ai.sw = false;
    const d = guardFor(foe, rnd() < k.read);
    if (!canUse(me, 'grd', d)) {
      begin(me, 'grd', d);
      return;
    }
  }
  if (m.g === 'hit' || m.g === 'art') {
    if (m.c >= ai.hold) m.held = false;
  } else if (m.g === 'grd') {
    m.held = m.armed < 1.2 + (isAttack(foe.cmd) ? 2.2 : 0);
    if (m.ready && !foe.cmd && m.armed > 0.8 + rnd()) me.cmd = null;
  }
}
export function aiRing(ai) {
  const p = ai.k.ring;
  return rnd() < p * 0.45 ? 2 : rnd() < p ? 1 : 0;
}
