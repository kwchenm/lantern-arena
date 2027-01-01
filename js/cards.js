// 「怎麼玩」的三張圖解。人物直接用對戰中的圖，燈火、按鍵用程式畫
import { ATLAS } from './atlas.js';
const fig = (id, pose, x, y, h, flip) => {
  const f = ATLAS[id][pose],
    w = (h * f.w) / f.h;
  return `<g transform="translate(${x} ${y})${flip ? ` translate(${w} 0) scale(-1 1)` : ''}"><svg width="${w}" height="${h}" viewBox="${f.x} ${f.y} ${f.w} ${f.h}"><image href="a/f_${id}.webp" width="2048" height="2048" preserveAspectRatio="xMinYMin meet"/></svg></g>`;
};
const txt = (s, x, y, z, c = '#fff6dc') =>
  `<text x="${x}" y="${y}" font-size="${z}" fill="${c}" text-anchor="middle" stroke="#0a0c11" stroke-width="${z / 6}" paint-order="stroke" stroke-linejoin="round">${s}</text>`;
const lamp = (x, y, rot, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><g transform="rotate(${rot})"><path d="M0 4C-15 0-17-16-9-29-5-36-2-42 0-54 3-42 8-37 11-29 18-15 14 0 0 4z" fill="#ff7a1c" stroke="#0a0c11" stroke-width="3"/><path d="M0 1C-8-2-9-12-4-20-2-25 0-28 1-34 4-26 9-18 8-11 7-3 4 0 0 1z" fill="#ffe14a"/></g><path d="M-20 0h40c0 11-8 16-14 17v7H-6v-7C-12 16-20 11-20 0z" fill="#b9803a" stroke="#0a0c11" stroke-width="3"/></g>`;
const arrow = (x, y, rot, c = '#ffe14a') =>
  `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0-17 14 0H6v15H-6V0h-8z" fill="${c}" stroke="#0a0c11" stroke-width="3" stroke-linejoin="round"/>`;
const ball = (s, x, y, a, b) =>
  `<circle cx="${x}" cy="${y}" r="32" fill="url(#k${s})" stroke="#caa052" stroke-width="3"/><defs><linearGradient id="k${s}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>${txt(s, x, y + 11, 32)}`;
const wrap = (s) => `<svg class="card" viewBox="0 0 360 210" role="img">${s}</svg>`;
const col = (x, rot, ar, s) =>
  `${lamp(x, 62, rot, 0.86)}${arrow(x + (ar === 0 ? 33 : ar === -90 ? -2 : 33), ar === -90 ? 20 : 44, ar)}${fig('huma', 'idle', x - 46, 82, 92, 1)}${txt(s, x, 200, 21, '#ffe39a')}`;
export const CARDS = [
  {
    t: '看燈火',
    x: '對手頭上的燈火往哪邊，他就要打哪邊。',
    svg: wrap(col(62, 0, 0, '打上') + col(180, -75, -90, '打中') + col(298, -128, 180, '打下')),
  },
  {
    t: '猜拳相剋',
    x: '打贏術，術贏守，守贏打。看對手的光是什麼顏色！',
    svg: wrap(
      fig('asai', 'heavy', 8, 92, 104) +
        fig('ani', 'cast', 258, 92, 104, 1) +
        ball('打', 180, 42, '#e5402a', '#8f1d12') +
        ball('術', 246, 150, '#8a4fe0', '#4a2391') +
        ball('守', 114, 150, '#1f9d6b', '#0d5438') +
        arrow(222, 92, 148) +
        arrow(180, 152, -90) +
        arrow(138, 92, 32),
    ),
  },
  {
    t: '按住集氣',
    x: '按住招式不放，氣條超過白線再放開，就會出招！',
    svg: wrap(
      fig('asai', 'charge', 14, 62, 138) +
        `<rect x="150" y="24" width="196" height="30" fill="#0a0c11" stroke="#caa052" stroke-width="3"/><rect x="153" y="27" width="140" height="24" fill="#e5402a"/><rect x="246" y="22" width="5" height="34" fill="#fff"/>` +
        txt('白線', 248, 79, 19) +
        `<rect x="180" y="96" width="112" height="76" rx="6" fill="#a5281a" stroke="#caa052" stroke-width="3"/>` +
        txt('鼓棒點', 236, 130, 23) +
        txt('打中', 236, 157, 19, '#ffe39a') +
        `<g transform="translate(252 138) scale(.9)"><path d="M24 4c5 0 8 3.500 8 8v20l3-1c4-1 7 1 8 4 4-2 8 0 9 4 4-1 8 2 8 7v11c0 11-7 17-18 17h-5c-7 0-11-3-15-9L7 48c-3-5 2-10 7-7l3 3V12c0-4.500 2-8 7-8z" fill="#fff6dc" stroke="#0a0c11" stroke-width="4" stroke-linejoin="round"/></g>`,
    ),
  },
];
