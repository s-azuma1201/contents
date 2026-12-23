/* =========================================================
   共通
   ========================================================= */
const $ = id => document.getElementById(id);
const VISITED_KEY = 'sakemachi-visited';
let visited = new Set();            // 開くたびに 0 から。県を旅すると増える
function saveVisited() {}

const shortPref = p => p === '北海道' ? '北海道' : p.replace(/[都府県]$/, '');
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;

function seededRandom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return function () {
    h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/* =========================================================
   1. 日本地図
   ========================================================= */
// 日本全体がちょうど収まる表示範囲（画面の形に合わせて計算）
function fullView() {   // 北海道から沖縄まで、全部の県が収まる範囲
  const b = [...$('japan').querySelectorAll('path.pref')].map(p => p.getBBox());
  const x = Math.min(...b.map(r => r.x)), y = Math.min(...b.map(r => r.y));
  return fitBox(x, y, Math.max(...b.map(r => r.x + r.width)) - x, Math.max(...b.map(r => r.y + r.height)) - y, 24);
}
// 沖縄県は本土の地図データに無いので、右下に枠で表示
const OKINAWA_PATH = "M1342,1418 1352,1402 1366,1394 1374,1380 1392,1368 1402,1350 1418,1342 1428,1326 1446,1316 1452,1300 1466,1296 1472,1306 1462,1318 1450,1334 1436,1346 1424,1362 1404,1376 1390,1392 1376,1404 1362,1420 1348,1428Z";

// 県の色分け：金＝特におすすめ（STORE.featured）、赤＝メニューに載せている県、緑＝そのほか
const isFeatured = pref => (STORE.featured || []).includes(pref);
function prefTier(pref) { return isFeatured(pref) ? 'gold' : storeItems(pref).length ? 'red' : 'green'; }
// 季節ごとの「緑の県」の色（北海道・東北・関東・中部・近畿・中国・四国・九州の順）
const REGION_ORDER = ["北海道", "東北", "関東", "中部", "近畿", "中国", "四国", "九州"];
const MAP_PAL = {
  spring: ['#B4DCA0', '#BEE2AA', '#C8E7B5', '#AFD99B', '#C3E4AF', '#AAD596', '#BADFA6', '#B1DA9D'],
  summer: ['#6FB35E', '#7CBD69', '#88C475', '#73B662', '#80BF6D', '#6AAF59', '#79BA66', '#70B45F'],
  autumn: ['#93A66E', '#9DAE78', '#A7B682', '#8DA068', '#9AAB75', '#879B62', '#98A971', '#91A46B'],
  winter: ['#EEF3F5', '#F5F8F9', '#E7EEF1', '#F1F5F7', '#EAF0F3', '#E3EBEE', '#F0F4F6', '#ECF1F4']
};
const seasonOfMonth = m => [3, 4, 5].includes(m) ? 'spring' : [6, 7, 8].includes(m) ? 'summer' : [9, 10, 11].includes(m) ? 'autumn' : 'winter';
let mapSeason = seasonOfMonth(new Date().getMonth() + 1);
function prefFill(pref) {
  const t = prefTier(pref);
  if (t !== 'gold') return mapSeason === 'winter' ? '#DCE3E8' : '#DFE3DC';   // お酒のない県
  if (t === 'gold') return 'url(#gold)';
  if (t === 'red') return '#D2493C';
  const i = REGION_ORDER.indexOf((SAKE_BY_PREF[pref] || {}).region);
  return MAP_PAL[mapSeason][i < 0 ? 1 : i];
}
function setMapSeason(s) {
  mapSeason = s;
  const w = $('map-wrap');
  w.classList.remove('s-spring', 's-summer', 's-autumn', 's-winter'); w.classList.add('s-' + s);
  $('map-season').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.s === s));
  $('japan').querySelectorAll('path.pref.green').forEach(p => p.setAttribute('fill', prefFill(p.dataset.pref)));
  mapFx.reset();
}

// 地図の上の季節の動き：春は桜の花びら、夏は海のきらめき、秋は落ち葉、冬は雪
const mapFx = (() => {
  let cv, ctx, W = 0, H = 0, parts = [], raf = 0, last = 0;
  const R = Math.random;
  function size() { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function make(init) {
    const s = mapSeason, p = { x: R() * W, y: init ? R() * H : -12, r: R() * 6.3, vr: (R() - .5) * .05, ph: R() * 6.3 };
    if (s === 'spring') Object.assign(p, { sz: 3 + R() * 2.5, vx: .25 + R() * .35, vy: .35 + R() * .4, col: ['#F7C6D3', '#F3B0C3', '#FADDE5'][R() * 3 | 0] });
    if (s === 'autumn') Object.assign(p, { sz: 3.5 + R() * 3, vx: .1 + R() * .3, vy: .4 + R() * .45, col: ['#E0782C', '#D9A23A', '#C2502A', '#E6B84A'][R() * 4 | 0] });
    if (s === 'winter') Object.assign(p, { sz: 1.2 + R() * 2.2, vx: (R() - .3) * .3, vy: .3 + R() * .5, col: '#fff' });
    if (s === 'summer') Object.assign(p, { y: R() * H, sz: 2 + R() * 3, sp: .6 + R() * 1.2, col: '#fff' });
    return p;
  }
  function reset() { if (!cv) return; size(); const n = { spring: 22, summer: 26, autumn: 18, winter: 45 }[mapSeason]; parts = Array.from({ length: n }, () => make(true)); }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 33) return; last = t;
    if ($('map-screen').classList.contains('hidden')) return;
    ctx.clearRect(0, 0, W, H);
    const s = mapSeason, sec = t / 1000;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (s === 'summer') {          // 海のきらめき（またたく十字の光）
        const a = Math.max(0, Math.sin(sec * p.sp + p.ph)) ** 4;
        if (a < .03) { if (R() < .02) { p.x = R() * W; p.y = R() * H; } continue; }
        ctx.globalAlpha = a * .9; ctx.fillStyle = '#fff';
        ctx.fillRect(p.x - p.sz * 1.6, p.y - .6, p.sz * 3.2, 1.2); ctx.fillRect(p.x - .6, p.y - p.sz * 1.6, 1.2, p.sz * 3.2);
        continue;
      }
      p.x += p.vx + Math.sin(sec + p.ph) * .25; p.y += p.vy; p.r += p.vr;
      if (p.y > H + 12 || p.x > W + 12 || p.x < -12) { parts[i] = make(false); continue; }
      ctx.globalAlpha = s === 'winter' ? .9 : .85; ctx.fillStyle = p.col;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      if (s === 'winter') { ctx.beginPath(); ctx.arc(0, 0, p.sz, 0, 7); ctx.fill(); }
      else if (s === 'spring') { ctx.beginPath(); ctx.ellipse(0, 0, p.sz, p.sz * .6, 0, 0, 7); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(0, -p.sz); ctx.quadraticCurveTo(p.sz, 0, 0, p.sz); ctx.quadraticCurveTo(-p.sz, 0, 0, -p.sz); ctx.fill(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function start() { cv = $('map-fx'); ctx = cv.getContext('2d'); reset(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); addEventListener('resize', () => setTimeout(reset, 200)); }
  return { start, reset };
})();

function renderMap() {
  const prefs = Object.entries(JAPAN_PREFECTURE_PATHS).sort((a, b) => (prefTier(a[0]) === 'gold') - (prefTier(b[0]) === 'gold')).map(([name, d]) => {
    return `<path class="pref ${prefTier(name)}" d="${d}" data-pref="${name}" fill="${prefFill(name)}"></path>`;
  }).join('');
  $('prefs').innerHTML = prefs;
  $('okinawa').innerHTML = `
    <rect x="1290" y="1270" width="220" height="190" rx="14" fill="none" stroke="#C9BEA9" stroke-dasharray="6 6" stroke-width="2"/>
    <text x="1300" y="1296" font-size="20" fill="#9A8F7E" font-family="Noto Sans JP">沖縄</text>
    <path class="pref ${prefTier('沖縄県')}" d="${OKINAWA_PATH}" data-pref="沖縄県" fill="${prefFill('沖縄県')}"></path>`;
  renderMarks();
  requestAnimationFrame(() => $('japan').setAttribute('viewBox', fullView().join(' ')));
}

// お店の設定を画面に反映
// 食材の種類（アイコンと名前）
const KINDS = {
  sake:  { icon: "🍶", label: "お酒" },
  food:  { icon: "🍽", label: "料理" },
  fish:  { icon: "🐟", label: "魚介" },
  meat:  { icon: "🥩", label: "お肉" },
  veg:   { icon: "🥬", label: "野菜" },
  rice:  { icon: "🌾", label: "お米" },
  fruit: { icon: "🍑", label: "果物" },
  other: { icon: "🧂", label: "調味料ほか" }
};
// menu.js にはファイル名だけ書けばよい（image フォルダの写真を使う）
const photo = f => !f ? '' : /^(https?:|data:|\.|\/)|\//.test(f) ? f : 'image/' + f;
const filled = v => typeof v === 'string' ? v.trim() !== '' : Array.isArray(v) ? v.some(filled) : v && typeof v === 'object' ? Object.values(v).some(filled) : !!v;
// name を書いたメニューだけを使う（空の入れ物は表示しない）
const storeItems = pref => ((STORE.items && STORE.items[pref]) || []).filter(it => it && filled(it.name));
// その県で出すピン（お酒・フード）
function pinsFor(pref) {
  const items = storeItems(pref);
  return {
    sake: items.some(i => i.kind === 'sake') || STORE.showDefaultSake === true,
    food: items.some(i => i.kind !== 'sake'),
    foodIcon: (KINDS[(items.find(i => i.kind !== 'sake') || {}).kind] || KINDS.other).icon,
    foodName: (items.find(i => i.kind !== 'sake') || {}).name || '',
    sakeName: (items.find(i => i.kind === 'sake') || {}).name || ''
  };
}

function applyStore() {
  if (STORE.accent) document.documentElement.style.setProperty('--accent', STORE.accent);
  const prefs = Object.keys(STORE.items || {}).filter(p => storeItems(p).length);
  const hasGold = Object.keys(STORE.items || {}).some(isFeatured) || (STORE.featured || []).length;
  $('store-badge').innerHTML = prefs.length ? `<div class="map-legend">${hasGold ? '<span><i style="background:linear-gradient(135deg,#D99A12,#FFE07A);box-shadow:0 0 5px rgba(255,190,20,.9)"></i>特におすすめ</span>' : ''}<span><i style="background:#D2493C"></i>おすすめ</span></div>` : '';
}

function renderMarks() {
  const svg = $('japan');
  let marks = '';
  svg.querySelectorAll('path.pref').forEach(p => {
    const name = p.dataset.pref;
    const items = storeItems(name);
    if (!visited.has(name)) return;
    const b = p.getBBox();
    // 一番大きな塊の中心に近い所にスタンプ
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const r = Math.max(5, Math.min(12, Math.min(b.width, b.height) * .2));
    p.classList.add('visited');
  });
  $('marks').innerHTML = marks;
}

function setupMapEvents() {
  const svg = $('japan'), tip = $('pref-tip'), wrap = $('map-wrap');
  svg.addEventListener('pointermove', e => {
    const p = e.target.closest('path.pref');
    if (!p || e.pointerType !== 'mouse') { tip.style.opacity = 0; return; }
    const t = SAKE_BY_PREF[p.dataset.pref];
    const r = wrap.getBoundingClientRect();
    tip.textContent = p.dataset.pref;
    tip.style.left = (e.clientX - r.left + 14) + 'px';
    tip.style.top = (e.clientY - r.top + 14) + 'px';
    tip.style.opacity = 1;
  });
  svg.addEventListener('pointerleave', () => tip.style.opacity = 0);
  svg.addEventListener('click', e => {
    if (busy || 地図を動かした) return;
    // ブラウザは押した位置を近くのボタンへ寄せることがあるので、指がふれた位置で見る
    const [x, y] = 指の位置 || [e.clientX, e.clientY]; 指の位置 = null;
    const at = document.elementFromPoint(x, y), n = at && at.closest('#japan [data-pref]'), pref = n ? n.dataset.pref : 近くの県(x, y);
    // 名前が見えていない県や、県境のあたりは、隣の県とまちがえないように、まずそこを大きくする
    if (pref && いまの範囲()[2] > 420 && !isFeatured(pref) && (!document.querySelector(`#names [data-pref="${pref}"]`) || (いまの範囲()[2] > 900 && ![pref, null].includes(近くの県(x, y))))) { ここを大きく(x, y); return; }
    if (pref) 地図から行く(pref);        // お酒のない県も旅できる
  });
  $('region-back').addEventListener('click', () => !busy && zoomRegion(null));
}

const SMALL_SCREEN = { matches: true };   // いつもスマホの操作（地方 → 県）にする
let regionView = null;

// 表示エリアの縦横比に合わせて、箱がちょうど収まる viewBox を作る
function fitBox(x, y, w, h, pad) {
  const r = $('japan').getBoundingClientRect();
  const aspect = r.width / r.height;
  w += pad * 2; h += pad * 2; x -= pad; y -= pad;
  if (w / h < aspect) { const nw = h * aspect; x -= (nw - w) / 2; w = nw; }
  else { const nh = w / aspect; y -= (nh - h) / 2; h = nh; }
  return [x, y, w, h];
}

async function zoomRegion(region) {
  busy = true;
  regionView = region;
  const svg = $('japan');
  svg.classList.toggle('in-region', !!region);
  svg.querySelectorAll('path.pref').forEach(p => p.classList.toggle('other', !!region && SAKE_BY_PREF[p.dataset.pref].region !== region));
  $('region-back').classList.toggle('show', !!region);
  $('map-hint').textContent = region ? `${region}地方｜県をタップして街へ` : '地方をタップして、街へ出かけよう';
  let view = fullView();
  if (region) {
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    svg.querySelectorAll('path.pref').forEach(p => {
      if (SAKE_BY_PREF[p.dataset.pref].region !== region || p.dataset.pref === '沖縄県') return;
      const b = p.getBBox();
      x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.width); y2 = Math.max(y2, b.y + b.height);
    });
    view = fitBox(x1, y1, x2 - x1, y2 - y1, 30);
  }
  // 地方を拡大したときは県名を表示
  const fsz = view[2] / $('japan').getBoundingClientRect().width * 12;
  let labels = '';
  if (region) svg.querySelectorAll('path.pref').forEach(p => {
    if (SAKE_BY_PREF[p.dataset.pref].region !== region || p.dataset.pref === '沖縄県') return;
    const b = p.getBBox();
    labels += `<text x="${b.x + b.width / 2}" y="${b.y + b.height / 2}" text-anchor="middle" dominant-baseline="central" font-size="${fsz}" font-weight="700"
      fill="#1F1B16" stroke="#fff" stroke-width="${fsz / 4}" paint-order="stroke" font-family="Noto Sans JP">${p.dataset.pref.replace(/[都府県]$/, '')}</text>`;
  });
  $('labels').innerHTML = '';
  setTimeout(() => $('labels').innerHTML = labels, 650);
  await animateViewBox(view, 700);
  busy = false;
}

let busy = false;
function animateViewBox(to, ms) {
  const svg = $('japan');
  const from = svg.getAttribute('viewBox').split(/\s+/).map(Number);
  return new Promise(res => {
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / ms), k = ease(t);
      svg.setAttribute('viewBox', from.map((v, i) => lerp(v, to[i], k)).join(' '));
      t < 1 ? requestAnimationFrame(step) : res();
    };
    requestAnimationFrame(step);
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));

// 県の中心（地図上の座標）
function prefCenter(name) {
  const p = $('japan').querySelector(`path.pref[data-pref="${name}"]`);
  if (!p) return null;
  // 離島に引っ張られないよう、いちばん大きな塊（本土側）の中心を使う
  const parts = (p.getAttribute('d').match(/M[^M]+/g) || []);
  let best = null, area = -1;
  const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  $('flight').appendChild(tmp);
  for (const d of parts) { tmp.setAttribute('d', d); const b = tmp.getBBox(); if (b.width * b.height > area) { area = b.width * b.height; best = b; } }
  tmp.remove();
  const b = best || p.getBBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
}

// かわいい飛行機のイラスト（上から見た形・右向き）
const PLANE_SVG = `
  <path d="M-30,-4 L-42,-17 Q-41,-21 -36,-20 L-22,-6 Z M-30,4 L-42,17 Q-41,21 -36,20 L-22,6 Z" fill="#E4573F" stroke="#3A2E2A" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M-6,-6 L-16,-34 Q-14,-39 -8,-37 L14,-6 Z M-6,6 L-16,34 Q-14,39 -8,37 L14,6 Z" fill="#E4573F" stroke="#3A2E2A" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M-34,-6 Q-38,0 -34,6 L20,8 Q36,7 38,0 Q36,-7 20,-8 Z" fill="#FFFDF7" stroke="#3A2E2A" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M-30,-1.6 L24,-1.6 L24,1.6 L-30,1.6 Z" fill="#E4573F"/>
  <path d="M27,-6.2 Q38,-4 38,0 Q38,4 27,6.2 Q30,0 27,-6.2 Z" fill="#E4573F"/>
  <ellipse cx="22" cy="0" rx="4" ry="4.6" fill="#7CC6EE" stroke="#3A2E2A" stroke-width="1.6"/>
  <circle cx="-4" cy="-4.2" r="1.6" fill="#7CC6EE"/><circle cx="4" cy="-4.2" r="1.6" fill="#7CC6EE"/><circle cx="12" cy="-4.2" r="1.6" fill="#7CC6EE"/>
  <circle cx="-4" cy="4.2" r="1.6" fill="#7CC6EE"/><circle cx="4" cy="4.2" r="1.6" fill="#7CC6EE"/><circle cx="12" cy="4.2" r="1.6" fill="#7CC6EE"/>`;

const TRUCK_IMG = APP.設定().トラック;   // 左向き・横240×縦99くらいの絵
const TRUCK_RATIO = 99 / 240;

// 出発地から目的の県まで、トラックが走っていく
function flyPlane(to) {
  const from = prefCenter(STORE.origin || '東京都');
  if (!from || !to) return Promise.resolve();
  const dx = to[0] - from[0], dy = to[1] - from[1], dist = Math.hypot(dx, dy);
  if (dist < 30) return Promise.resolve();          // 出発地と同じ県なら走らない
  const vb = $('japan').getAttribute('viewBox').split(/\s+/).map(Number);
  const u = vb[2] / 1640;                           // 表示の拡大率に合わせて大きさを変える
  // ゆるい弧の道
  let nx = -dy / dist, ny = dx / dist; if (ny > 0) { nx = -nx; ny = -ny; }
  const lift = Math.min(120, dist * 0.18);
  const c = [(from[0] + to[0]) / 2 + nx * lift, (from[1] + to[1]) / 2 + ny * lift];
  const at = t => [(1-t)*(1-t)*from[0] + 2*(1-t)*t*c[0] + t*t*to[0], (1-t)*(1-t)*from[1] + 2*(1-t)*t*c[1] + t*t*to[1]];
  const W = 230 * u, H = W * TRUCK_RATIO, faceRight = dx > 0;   // 写真は左向き。右へ行くときは反転
  const g = $('flight');
  g.innerHTML = `
    <circle cx="${from[0]}" cy="${from[1]}" r="${7*u}" fill="#B8322A" stroke="#fff" stroke-width="${2.5*u}"/>
    <path id="fl-trail" fill="none" stroke="#fff" stroke-width="${7*u}" stroke-linecap="round" opacity=".85"/>
    <path id="fl-trail2" fill="none" stroke="#B8322A" stroke-width="${3*u}" stroke-dasharray="${10*u} ${9*u}" stroke-linecap="round"/>
    <g id="fl-target" transform="translate(${to[0]} ${to[1]})" opacity="0">
      <circle r="${26*u}" fill="none" stroke="#B8322A" stroke-width="${3*u}"><animate attributeName="r" values="${10*u};${34*u}" dur="1s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1s" repeatCount="indefinite"/></circle>
      <circle r="${7*u}" fill="#B8322A" stroke="#fff" stroke-width="${2.5*u}"/></g>
    <g id="fl-dust"></g>
    <g id="fl-plane"><ellipse cx="0" cy="${H * .48}" rx="${W * .46}" ry="${H * .12}" fill="#000" opacity=".22"/>
      <g transform="translate(${(faceRight ? -1 : 1) * W * .56} 0) scale(${faceRight ? 1 : -1} 1)" stroke="#3A2E2A" stroke-width="${6*u}" stroke-linecap="round">
        ${[[-H * .3, 55], [0, 85], [H * .3, 50]].map(([yy, len], i) => `<line x1="${-len*u}" y1="${yy}" x2="0" y2="${yy}" stroke-dasharray="${len*u} ${len*u}"><animate attributeName="stroke-dashoffset" values="0;${2*len*u}" dur="${.35 + i*.08}s" repeatCount="indefinite"/></line>`).join('')}
      </g>
      <image href="${TRUCK_IMG}" x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" transform="${faceRight ? 'scale(-1 1)' : ''}"/></g>`;
  const plane = $('fl-plane'), trail = $('fl-trail'), trail2 = $('fl-trail2'), target = $('fl-target'), dust = $('fl-dust');
  const ms = Math.min(1500, 700 + dist * 0.9);
  let lastPuff = 0;
  return new Promise(res => {
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / ms), k = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const [x, y] = at(k);
      const bump = Math.abs(Math.sin(now / 55)) * 2.2 * u;     // ガタゴト揺れる
      plane.setAttribute('transform', `translate(${x} ${y - H * .35 - bump})`);
      let d = `M${from[0]},${from[1]}`;
      for (let i = 1; i <= 24; i++) { const [px, py] = at(k * i / 24); d += ` L${px},${py}`; }
      trail.setAttribute('d', d); trail2.setAttribute('d', d);
      target.setAttribute('opacity', Math.min(1, t * 3));
      // 後ろに土けむり
      if (now - lastPuff > 70 && t < .95) {
        lastPuff = now;
        const bx = x + (faceRight ? -1 : 1) * W * .45;
        dust.insertAdjacentHTML('beforeend', `<circle cx="${bx}" cy="${y - H * .05}" r="${6*u}" fill="#fff" opacity=".7"><animate attributeName="r" to="${16*u}" dur=".6s" fill="freeze"/><animate attributeName="opacity" to="0" dur=".6s" fill="freeze"/></circle>`);
        if (dust.childNodes.length > 14) dust.firstChild.remove();
      }
      t < 1 ? requestAnimationFrame(step) : res();
    };
    requestAnimationFrame(step);
  });
}

// 県ごとの紹介文（自然・食・建築・街並み）
const PREF_DESC = {
 "北海道": "雪をかぶった山と港に囲まれた北の街。新鮮な海鮮が自慢です。札幌市時計台や、石造り倉庫が並ぶ小樽運河のレトロな街並みも魅力。",
 "青森県": "岩木山のふもと、りんご畑が広がる城下町。陸奥湾のホタテが名物です。桜に囲まれた弘前城と、夏のねぶたが街を彩ります。",
 "岩手県": "岩手山と清らかな川に抱かれた街。三陸の海の幸も豊かです。杉木立の中に、平泉・中尊寺の名建築がたたずみます。",
 "宮城県": "松島湾の島々と青い海に囲まれた港町。牡蠣など海鮮が盛んです。瑞巌寺の名建築と、ケヤキ並木の仙台の街並みが続きます。",
 "秋田県": "田んぼが広がる米どころ。おいしいお米と地酒の国です。黒塀としだれ桜が残る角館の武家屋敷と、竿燈まつりが見どころ。",
 "山形県": "山々と温泉に囲まれた、さくらんぼの里。果物と山の幸が豊かです。岩山に建つ山寺と、木造旅館が並ぶ銀山温泉が魅力。",
 "福島県": "桃畑が広がる山あいの城下町。果物と地酒が自慢です。赤瓦の鶴ヶ城と、かやぶき屋根が並ぶ大内宿の街並みが見どころ。",
 "茨城県": "太平洋に面した、梅と滝の国。港ではあんこうなど海の幸が揚がります。偕楽園の梅林と、袋田の滝の雄大な景色が見どころ。",
 "栃木県": "山と滝に囲まれた、いちごの名産地。湯葉やいちごが人気です。杉並木の奥には、金色に輝く日光東照宮の名建築があります。",
 "群馬県": "山に囲まれた、温泉と高原野菜の里。キャベツがおいしい土地です。湯けむりの草津温泉と、レンガ造りの富岡製糸場が見どころ。",
 "埼玉県": "川と畑に囲まれた、江戸の面影が残る街。野菜づくりが盛んです。時の鐘と黒い蔵造りの商家が並ぶ、川越の街並みが魅力。",
 "千葉県": "海に囲まれた、漁業と行楽の地。新鮮な魚介が自慢です。成田山の三重塔、犬吠埼灯台、湾岸のテーマパークがにぎわいます。",
 "東京都": "隅田川が流れる日本一の大都会。全国のおいしいものが集まります。浅草寺の五重塔と、東京タワーや高層ビルが並ぶ街並みが魅力。",
 "神奈川県": "海と富士山を望む港町。しらすなど海の幸が自慢です。鎌倉の大仏と、観覧車や赤レンガ倉庫が並ぶ横浜の港が見どころ。",
 "新潟県": "棚田と日本海に囲まれた米どころ。お米と地酒の国です。信濃川にかかる萬代橋や、佐渡のたらい舟がのどかな景色をつくります。",
 "富山県": "立山連峰と富山湾に囲まれた街。白えびやブリなど海の幸が自慢です。合掌造りの五箇山と、ライトレールが走る街並みが魅力。",
 "石川県": "日本海と美しい庭園の城下町。カニなど海の幸が盛んです。兼六園やひがし茶屋街の古い街並みと、金沢駅の鼓門が見どころ。",
 "福井県": "荒波が打ち寄せる日本海の国。越前がにが名物です。断崖の東尋坊、天守が残る丸岡城、恐竜の像が街を彩ります。",
 "山梨県": "富士山を望む、ぶどうと桃の里。果物とワインが自慢です。新倉山浅間公園の五重塔と富士山が並ぶ景色が見どころ。",
 "長野県": "アルプスの山々に囲まれた高原の街。りんごやそばがおいしい土地です。黒い天守の松本城と、善光寺の名建築があります。",
 "岐阜県": "山と清流に囲まれた国。鮎や飛騨牛が名物です。かやぶきの合掌造りが並ぶ白川郷と、長良川の鵜飼い、岐阜城が見どころ。",
 "静岡県": "富士山と駿河湾に囲まれた、お茶の国。お茶とカツオ・マグロが自慢です。茶畑の向こうを新幹線が走り、久能山東照宮が建ちます。",
 "愛知県": "川と緑に囲まれた、ものづくりの大都市。名古屋めしが人気です。金のしゃちほこの名古屋城と、熱田神宮の杜が街を見守ります。",
 "三重県": "伊勢湾の海と神宮の森に囲まれた国。伊勢えびや真珠が名産です。伊勢神宮の社殿と、夫婦岩が並ぶ海辺の景色が見どころ。",
 "滋賀県": "日本一の湖・琵琶湖に囲まれた国。湖の幸や近江米が自慢です。湖に立つ白鬚神社の鳥居と、彦根城が見どころ。",
 "京都府": "山と鴨川に囲まれた古都。湯豆腐や京野菜が楽しめます。清水寺や八坂の塔などの名建築と、町家が並ぶ街並みが魅力。",
 "大阪府": "川と運河がめぐる、くいだおれの街。たこ焼きなど食べ歩きが楽しい土地です。大阪城と通天閣、道頓堀のにぎわいが見どころ。",
 "兵庫県": "瀬戸内の海と山に囲まれた港町。明石だこや灘の酒が自慢です。白鷺のような姫路城と、神戸ポートタワーが並ぶ港が魅力。",
 "奈良県": "緑の山と公園に囲まれた古都。柿の葉寿司が名物です。東大寺の大仏殿、興福寺の五重塔と、鹿が遊ぶ公園が見どころ。",
 "和歌山県": "山と海に囲まれた、みかんと梅の里。果物と海の幸が豊かです。那智の滝と三重塔、山の上の和歌山城が見どころ。",
 "鳥取県": "砂丘と日本海、大山に囲まれた国。カニと梨が名物です。広い鳥取砂丘をラクダが歩き、のどかな港町が広がります。",
 "島根県": "宍道湖と日本海に囲まれた神話の国。しじみや海の幸が豊かです。大しめ縄の出雲大社と、黒い天守の松江城が見どころ。",
 "岡山県": "おだやかな瀬戸内に面した、桃とぶどうの国。果物がおいしい土地です。岡山城と後楽園、白壁と柳の倉敷美観地区が魅力。",
 "広島県": "瀬戸内の島々に囲まれた国。牡蠣が名物です。海に浮かぶ厳島神社の大鳥居と、坂道に寺が並ぶ尾道の街並みが見どころ。",
 "山口県": "三方を海に囲まれた国。ふぐなど海の幸が自慢です。五連アーチの錦帯橋、角島大橋、赤い鳥居が続く元乃隅神社が見どころ。",
 "徳島県": "山の渓谷と鳴門の海に囲まれた国。すだちと海の幸が名産です。祖谷のかずら橋、鳴門の渦潮と大鳴門橋、阿波おどりが魅力。",
 "香川県": "瀬戸内の島々に囲まれた、うどん県。讃岐うどんとオリーブが名物です。長い石段の金刀比羅宮と、瀬戸大橋が見どころ。",
 "愛媛県": "瀬戸内の海と山に囲まれた、みかんの国。鯛など海の幸も豊かです。山の上の松山城と、木造三層の道後温泉本館が見どころ。",
 "高知県": "太平洋と四万十川に囲まれた国。カツオのたたきが名物です。高知城と、松林と荒波の桂浜、にぎやかな食の市場が魅力。",
 "福岡県": "博多湾に面した食の都。もつ鍋や屋台の味が人気です。梅に囲まれた太宰府天満宮と、福岡タワーが建つ海辺が見どころ。",
 "佐賀県": "有明海と田園に囲まれた国。イカや佐賀牛が自慢です。山の中腹に建つ祐徳稲荷神社と、有田焼の窯元の煙突が見どころ。",
 "長崎県": "港と坂の町。ちゃんぽんなど異国の味と海の幸が楽しめます。白い大浦天主堂、眼鏡橋、中華街が並ぶ異国情緒の街並みが魅力。",
 "熊本県": "阿蘇の山々と湧き水に囲まれた国。馬刺しと水のおいしさが自慢です。石垣が見事な熊本城と、阿蘇の草原が見どころ。",
 "大分県": "山と湯けむりに囲まれた温泉の国。とり天や関さばが名物です。別府の湯けむりと赤い血の池地獄、由布岳の景色が見どころ。",
 "宮崎県": "南国の海と渓谷に囲まれた国。マンゴーや地鶏が名物です。高千穂峡の滝と、鬼の洗濯板に囲まれた青島神社が見どころ。",
 "鹿児島県": "噴煙を上げる桜島と錦江湾に囲まれた国。黒豚や焼酎が自慢です。大名庭園の仙巌園と、路面電車が走る街並みが魅力。",
 "沖縄県": "エメラルドの海と白い砂浜に囲まれた南の島。ゴーヤーや泡盛が名物です。赤瓦の首里城と、シーサーが見守る街並みが魅力。"
};

// 前の県のジオラマを消しておく（新しい画像が出るまで前の絵が残らないように）
function clearTownScene() {
  stopWater(); LookFX.stop();
  ['dio-scene', 'dio-water', 'dio-part'].forEach(id => { const c = $(id); c.getContext('2d').clearRect(0, 0, c.width, c.height); });
  $('dio-scene').style.opacity = 0;
  const img = $('dio-img'); img.style.opacity = 0; img.removeAttribute('src');
}

async function openPrefecture(path) {
  if (APP.設定().飛ぶ) return 飛んでいく(path);
  busy = true;
  const name = path.dataset.pref;
  const svg = $('japan');
  $('pref-tip').style.opacity = 0;
  path.classList.add('active');
  $('labels').innerHTML = $('names').innerHTML = '';      // 動いているあいだは県名を消す（拡大で伸びてしまうため）
  document.body.classList.add('driving');
  const dio = DIORAMAS[name]; if (dio && dio.img) { const pre = new Image(); pre.src = dio.img; }   // 着く前に画像を読んでおく
  clearTownScene();
  const from = prefCenter(STORE.origin || '東京都'), to = prefCenter(name);
  if (from && to && Math.hypot(to[0] - from[0], to[1] - from[1]) > 30) {
    const x1 = Math.min(from[0], to[0]), y1 = Math.min(from[1], to[1]), x2 = Math.max(from[0], to[0]), y2 = Math.max(from[1], to[1]);
    await animateViewBox(fitBox(x1, y1, x2 - x1, y2 - y1, 150), 380);
  }
  await flyPlane(to);
  svg.classList.add('zooming');
  const b = path.getBBox();
  const size = Math.max(b.width, b.height) * 1.6 + 40;
  await animateViewBox([b.x + b.width / 2 - size / 2, b.y + b.height / 2 - size / 2, size, size], 450);
  $('curtain').classList.add('show');
  document.body.classList.remove('driving');
  await wait(220);
  showTown(SAKE_BY_PREF[name]);
  $('map-screen').classList.add('hidden');
  $('town-screen').classList.remove('hidden');
  $('curtain').classList.remove('show');
  busy = false;
}

async function backToMap() {
  if (busy) return;
  guide = null;
  busy = true;
  closeSheet();
  $('curtain').classList.add('show');
  await wait(220);
  $('town-screen').classList.add('hidden');
  $('map-screen').classList.remove('hidden');
  $('particles').innerHTML = '';
  $('flight').innerHTML = '';
  stopWater(); LookFX.stop();
  renderMarks();
  $('curtain').classList.remove('show');
  if (regionView) {
    $('japan').classList.remove('zooming');
    $('japan').querySelectorAll('.active').forEach(p => p.classList.remove('active'));
    busy = false;
    return zoomRegion(regionView);
  }
  await animateViewBox(fullView(), 500);
  const svg = $('japan');
  svg.classList.remove('zooming');
  svg.querySelectorAll('.active').forEach(p => p.classList.remove('active'));
  busy = false;
}

/* =========================================================
   2. 街並み（SVG で描く）
   ========================================================= */
const W = 1600, H = 800, G = 640;          // G = 地面の高さ
const BX = 820, BW = 380;                   // 酒蔵の位置と幅

const TIMES = {
  morning: { skyA: '#86BDE6', skyB: '#FCE1BF', far: '#A7B6C8', near: '#8099A9', sea: '#86BAD2', tint: '#FFF1E2', sun: '#FFE8A6', light: 0.0, cloud: '#FFF6EC' },
  day:     { skyA: '#3C8ED8', skyB: '#C3E5F6', far: '#9BB3C8', near: '#6F9480', sea: '#3E8EC0', tint: '#FFFFFF', sun: '#FFF6C8', light: 0.0, cloud: '#FFFFFF' },
  evening: { skyA: '#2F3B78', skyB: '#F59A62', far: '#806786', near: '#4E4062', sea: '#C87F72', tint: '#F4BFA6', sun: '#FFB36B', light: 0.75, cloud: '#F7B79A' },
  night:   { skyA: '#060B22', skyB: '#29356A', far: '#1E2749', near: '#141A33', sea: '#1A2A50', tint: '#424B80', sun: '#FFF4CF', light: 1.0, cloud: '#3A4472' }
};

let current = null, currentTime = 'day';

function defaultTime() {
  return 'morning';     // 時間帯は「朝」に固定
  const h = new Date().getHours();
  if (h >= 5 && h < 9) return 'morning';
  if (h >= 9 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'evening';
  return 'night';
}

function showTown(town) {
  current = town;
  $('town-name').textContent = town.pref;
  $('town-region').textContent = town.region + '地方';
  // 街を訪れたらスタンプ
  visited.add(town.pref); saveVisited();
  const pins = pinsFor(town.pref);
  const any = pins.sake || pins.food;
  $('town-hint').style.display = '';
  $('town-hint-text').textContent = guide && guide.pref === town.pref ? `${guide.name}は「${guide.mode === 'food' ? '食' : '酒'}」のピンへ`
    : any ? (pins.sake && pins.food ? '「酒」「食」のピンをタップ' : pins.food ? '「食」のピンをタップ' : '「酒」のピンをタップ') : '＋ボタンで近づいて見てみよう';
  const gold = isFeatured(town.pref), red = !gold && storeItems(town.pref).length > 0;
  $('gold-ribbon').hidden = !gold;
  $('gold-ribbon').textContent = '✦ 特におすすめの産地 ✦';
  const dio = DIORAMAS[town.pref];
  dioMode = !!(dio && dio.img);
  $('diorama').hidden = !dioMode;
  $('town-scroll').style.display = dioMode ? 'none' : '';
  if (dioMode) setupDiorama(town, dio);
  setTime(defaultTime());
  // 酒蔵が画面の真ん中あたりに来るようにスクロール
  requestAnimationFrame(() => {
    const sc = $('town-scroll'), svg = $('town-svg');
    const scale = svg.clientHeight / H;
    // ピンが見える位置へ（酒だけ→酒蔵、食だけ→食ピン、両方→その間）
    const cx = pins.sake && pins.food ? (470 + BX + BW / 2) / 2 : pins.food ? 470 : BX + BW / 2;
    sc.scrollLeft = cx * scale - sc.clientWidth / 2;
  });
  makeParticles(town);
}

function setTime(t) {
  currentTime = t;
  document.querySelectorAll('#time-switch button').forEach(b => b.classList.toggle('on', b.dataset.time === t));
  if (dioMode) { $('diorama').classList.toggle('gold', isFeatured(current.pref)); LookFX.render(); return; }
  const svg = $('town-svg');
  svg.innerHTML = drawTown(current, TIMES[t], t);
  svg.style.width = (svg.clientHeight * W / H) + 'px';
  const pins = pinsFor(current.pref);
  if (pins.sake) svg.querySelector('.brewery').addEventListener('click', () => openSheet(current, 'sake'));
  const fp = svg.querySelector('.foodpin');
  if (fp) fp.addEventListener('click', () => openSheet(current, 'food'));
}

function drawTown(town, C, time) {
  const rnd = seededRandom(town.pref);
  const f = new Set(town.features);
  const R = (a, b) => a + rnd() * (b - a);
  const midLights = [], frontLights = [];   // 夜に光る窓
  let lights = midLights;
  const autumn = [9, 10, 11].includes(new Date().getMonth() + 1);
  const night = time === 'night';
  let s = '';

  // ---- 空 ----
  s += `<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.skyA}"/><stop offset="1" stop-color="${C.skyB}"/></linearGradient>
    <linearGradient id="seaG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sea}"/><stop offset="1" stop-color="${C.sea}" stop-opacity=".7"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#FFD27A" stop-opacity=".9"/><stop offset="1" stop-color="#FFD27A" stop-opacity="0"/></radialGradient>
    <radialGradient id="sunGlow"><stop offset="0" stop-color="${C.sun}" stop-opacity=".8"/><stop offset="1" stop-color="${C.sun}" stop-opacity="0"/></radialGradient>
    <pattern id="namako" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="22" height="22" fill="#2E3238"/><rect x="0" y="0" width="22" height="3" fill="#E9E4D8"/><rect x="0" y="0" width="3" height="22" fill="#E9E4D8"/></pattern>
    <pattern id="tiles" width="12" height="10" patternUnits="userSpaceOnUse">
      <rect width="12" height="10" fill="#3B4048"/><rect x="0" width="2" height="10" fill="#2C3036"/></pattern>
    <filter id="tint" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <feFlood flood-color="${C.tint}"/><feComposite in2="SourceAlpha" operator="in"/><feBlend in="SourceGraphic" mode="multiply"/></filter>
  </defs>`;
  s += `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;

  if (night) {
    for (let i = 0; i < 90; i++) {
      s += `<circle class="${i % 3 ? '' : 'twinkle'}" style="animation-delay:${R(0, 2)}s" cx="${R(0, W)}" cy="${R(0, 380)}" r="${R(.6, 2)}" fill="#fff" opacity="${R(.4, 1)}"/>`;
    }
  }
  // 太陽・月
  const sunPos = { morning: [260, 400, 46], day: [1250, 130, 40], evening: [1380, 470, 62], night: [1240, 140, 34] }[time];
  s += `<circle cx="${sunPos[0]}" cy="${sunPos[1]}" r="${sunPos[2] * 3}" fill="url(#sunGlow)"/>`;
  if (night) {
    s += `<circle cx="${sunPos[0]}" cy="${sunPos[1]}" r="${sunPos[2]}" fill="${C.sun}"/><circle cx="${sunPos[0] + 14}" cy="${sunPos[1] - 8}" r="${sunPos[2] * .9}" fill="${C.skyA}"/>`;
  } else {
    s += `<circle cx="${sunPos[0]}" cy="${sunPos[1]}" r="${sunPos[2]}" fill="${C.sun}"/>`;
  }
  // 雲
  for (let i = 0; i < 5; i++) {
    const y = R(60, 300), sc = R(.6, 1.3), dur = R(70, 140);
    s += `<g class="cloud" style="animation-duration:${dur}s;animation-delay:-${R(0, dur)}s" opacity="${night ? .5 : .9}">
      <g transform="translate(0 ${y}) scale(${sc})" fill="${C.cloud}">
        <ellipse cx="0" cy="0" rx="70" ry="22"/><ellipse cx="-30" cy="-12" rx="34" ry="24"/><ellipse cx="22" cy="-18" rx="40" ry="30"/></g></g>`;
  }

  // ---- 遠くの山 ----
  s += mountains(rnd, f.has('alps') ? 260 : 150, 470, C.far, f.has('alps'), f.has('snow') || f.has('alps'));
  if (f.has('fuji')) {
    s += `<path d="M300,${G - 60} L560,250 L620,250 L900,${G - 60}Z" fill="${C.far}"/>
      <path d="M520,305 L560,250 L620,250 L665,310 L640,300 L620,318 L598,300 L578,322 L556,302 L540,316Z" fill="#fff" opacity="${night ? .55 : .95}"/>`;
  }
  if (f.has('volcano')) s += volcano(1240, C, rnd);
  s += mountains(rnd, 70, 560, C.near, false, false);

  // ---- 海・湖 ----
  if (f.has('sea')) {
    s += `<rect x="0" y="${G - 95}" width="${W}" height="95" fill="url(#seaG)"/>`;
    for (let i = 0; i < 26; i++) {
      const x = R(0, W), y = R(G - 88, G - 10);
      s += `<path class="wave" style="animation-delay:-${R(0, 6)}s" d="M${x},${y} q10,-4 20,0 t20,0" stroke="#fff" stroke-width="2" fill="none" opacity="${night ? .25 : .5}"/>`;
    }
  }

  // ---- ここから建物（時間帯の色をまとめてかける） ----
  let t = '';
  // 名所
  const lm = town.features.find(x => LANDMARKS[x] && x !== 'volcano');
  if (lm) t += `<g transform="translate(320 ${G - 40}) scale(1.05)">${LANDMARKS[lm](rnd, f, lights, 320, G - 40, 1.05)}</g>`;
  if (lm === 'lighthouse' && night) lights.push({ beam: true, x: 320, y: G - 40 - 168 });

  // 中景の街
  for (let x = -20; x < W; x += R(40, 80)) {
    if (lm && x > 180 && x < 460) continue;
    const h = R(40, 110), w = R(36, 70);
    t += `<rect x="${x}" y="${G - 40 - h}" width="${w}" height="${h}" fill="#B8B3AA" opacity=".85"/>`;
    for (let wy = G - 40 - h + 10; wy < G - 50; wy += 16)
      for (let wx = x + 6; wx < x + w - 8; wx += 12) if (rnd() < .35) lights.push({ x: wx, y: wy, w: 5, h: 6, o: .7 });
  }
  t += `<rect x="0" y="${G - 40}" width="${W}" height="40" fill="#A39C8F"/>`;
  s += `<g filter="url(#tint)">${t}</g>` + drawLights(midLights, C.light, night, rnd);
  t = '';
  lights = frontLights;

  // 手前の家並み
  let x = -10;
  while (x < W) {
    const w = R(90, 160);
    if (x + w > BX - 30 && x < BX + BW + 30) { x = BX + BW + 30; continue; }
    t += house(x, w, rnd, f, lights);
    x += w + R(4, 18);
  }
  // 木
  for (let i = 0; i < 7; i++) {
    const tx = R(0, W);
    if (tx > BX - 40 && tx < BX + BW + 40) continue;
    t += tree(tx, G, rnd, autumn, f.has('snow'));
  }
  // 酒蔵
  const brew = brewery(town, f, lights, night);
  // 道
  t += `<rect x="0" y="${G}" width="${W}" height="${H - G}" fill="#9C9284"/>
        <rect x="0" y="${G}" width="${W}" height="14" fill="#BDB2A1"/>
        <rect x="0" y="${G + 14}" width="${W}" height="3" fill="#7F7669"/>`;
  for (let i = 0; i < 40; i++) t += `<rect x="${R(0, W)}" y="${R(G + 26, H - 10)}" width="${R(18, 40)}" height="2" fill="#8B8174" opacity=".6"/>`;
  if (f.has('snow')) {
    t += `<rect x="0" y="${G}" width="${W}" height="12" fill="#fff" opacity=".9"/>`;
    for (let i = 0; i < 30; i++) t += `<ellipse cx="${R(0, W)}" cy="${R(G + 20, H - 6)}" rx="${R(20, 60)}" ry="4" fill="#fff" opacity=".7"/>`;
  }
  // 街灯
  for (let lx = 140; lx < W; lx += 360) {
    t += `<rect x="${lx - 3}" y="${G - 110}" width="6" height="124" fill="#3A3A3E"/><rect x="${lx - 12}" y="${G - 124}" width="24" height="16" rx="4" fill="#3A3A3E"/><rect x="${lx - 8}" y="${G - 120}" width="16" height="8" fill="#FFF3D1"/>`;
    lights.push({ lamp: true, x: lx, y: G - 116 });
  }

  s += `<g filter="url(#tint)">${t}${brew.body}</g>` + drawLights(frontLights, C.light, night, rnd);
  s += brew.top();
  // フードのピン（お店の食材がある県だけ）
  const fpins = pinsFor(town.pref);
  if (fpins.food) {
    const fx = 470, fy = G - 250;
    s += `<g class="foodpin" style="cursor:pointer" role="button" aria-label="フードのおすすめを見る">
      <rect x="${fx - 60}" y="${fy - 70}" width="120" height="330" fill="transparent"/>
      <g class="pin"><g transform="translate(${fx} ${fy})">
        <path d="M0,40 L-12,20 A24,24 0 1 1 12,20Z" fill="#2F7A55" stroke="#fff" stroke-width="3"/>
        <text x="0" y="5" text-anchor="middle" font-size="20" font-family="Shippori Mincho" font-weight="800" fill="#fff">食</text></g></g>
      <circle class="ripple" cx="${fx}" cy="${fy}" r="40" fill="none" stroke="#fff" stroke-width="3" style="animation-delay:-.6s"/>
    </g>`;
  }

  // ---- 人と猫 ----
  s += walkers(rnd, night);
  return s;
}

// 夜や夕方に、窓・街灯・提灯を光らせる（時間帯の色はかけない）
function drawLights(list, lv, night, rnd) {
  if (lv <= 0) return '';
  let l = '';
  list.forEach(p => {
    if (p.beam) l += `<path d="M${p.x},${p.y} L${p.x - 420},${p.y - 60} L${p.x - 420},${p.y + 40}Z" fill="#FFF3C0" opacity=".25"/>`;
    else if (p.lamp) l += `<circle cx="${p.x}" cy="${p.y}" r="60" fill="url(#glow)" opacity="${lv}"/><ellipse cx="${p.x}" cy="${G + 34}" rx="90" ry="18" fill="url(#glow)" opacity="${.45 * lv}"/>`;
    else if (rnd() < (night ? .7 : .35)) l += `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="#FFD27A" opacity="${(p.o || 1) * lv}"/>`;
  });
  return `<g style="pointer-events:none">${l}</g>`;
}

function mountains(rnd, amp, base, color, jagged, snowcap) {
  let d = `M0,${G} L0,${base}`;
  const pts = [];
  for (let x = 0; x <= W + 100; x += jagged ? 110 : 160) {
    const y = base - (jagged ? (rnd() < .5 ? amp * (.6 + rnd() * .4) : amp * rnd() * .4) : amp * (.3 + rnd() * .7));
    pts.push([x, y]);
  }
  pts.forEach(([x, y], i) => {
    if (jagged || i === 0) d += ` L${x},${y}`;
    else { const [px, py] = pts[i - 1]; d += ` Q${(px + x) / 2},${Math.min(py, y) - 20} ${x},${y}`; }
  });
  d += ` L${W + 100},${G} Z`;
  let s = `<path d="${d}" fill="${color}"/>`;
  if (snowcap && jagged) {
    pts.forEach(([x, y]) => { if (y < base - amp * .55) s += `<path d="M${x - 34},${y + 44} L${x},${y} L${x + 34},${y + 44} L${x + 16},${y + 34} L${x},${y + 46} L${x - 16},${y + 34}Z" fill="#fff" opacity=".9"/>`; });
  }
  return s;
}

function volcano(cx, C, rnd) {
  let s = `<path d="M${cx - 300},${G - 40} L${cx - 70},${300} L${cx + 60},${300} L${cx + 300},${G - 40}Z" fill="${C.near}"/>
    <path d="M${cx - 70},300 Q${cx - 5},315 ${cx + 60},300" stroke="#3a2f2f" stroke-width="6" fill="none"/>`;
  for (let i = 0; i < 4; i++) s += `<circle class="smoke" style="animation-delay:${i}s" cx="${cx - 5}" cy="285" r="24" fill="#E6E2DC" opacity=".7"/>`;
  return s;
}

/* ---- 名所（基準点 0,0 が地面。上がマイナス） ---- */
const LANDMARKS = {
  castle: () => `
    <path d="M-110,0 L-90,-60 L90,-60 L110,0Z" fill="#8C8A84"/>
    ${[...Array(5)].map((_, i) => `<path d="M${-104 + i * 4},${-i * 12} h${208 - i * 8}" stroke="#7A7871" stroke-width="2"/>`).join('')}
    <rect x="-80" y="-110" width="160" height="50" fill="#F5F2EA"/>
    <path d="M-104,-108 Q0,-124 104,-108 L84,-128 L-84,-128Z" fill="#3E4650"/>
    <rect x="-58" y="-162" width="116" height="36" fill="#F5F2EA"/>
    <path d="M-80,-160 Q0,-174 80,-160 L62,-178 L-62,-178Z" fill="#3E4650"/>
    <path d="M-30,-178 L0,-196 L30,-178Z" fill="#3E4650"/>
    <rect x="-38" y="-206" width="76" height="30" fill="#F5F2EA"/>
    <path d="M-60,-204 Q0,-216 60,-204 L36,-226 L-36,-226Z" fill="#3E4650"/>
    <path d="M-36,-226 L-36,-232 L36,-232 L36,-226Z" fill="#3E4650"/>
    <path d="M-40,-234 l-8,-12 l6,2Z M40,-234 l8,-12 l-6,2Z" fill="#D4A72C"/>
    ${[-50, -20, 10, 40].map(x => `<rect x="${x}" y="-100" width="12" height="16" fill="#2E2E30"/>`).join('')}
    ${[-30, 10].map(x => `<rect x="${x}" y="-152" width="12" height="14" fill="#2E2E30"/>`).join('')}`,
  pagoda: () => {
    let s = `<rect x="-3" y="-300" width="6" height="70" fill="#5B5045"/>`;
    for (let i = 0; i < 9; i++) s += `<ellipse cx="0" cy="${-292 + i * 7}" rx="7" ry="2" fill="#B08A3E"/>`;
    for (let i = 0; i < 5; i++) {
      const y = -i * 46, w = 70 - i * 9;
      s += `<rect x="${-w / 2}" y="${y - 30}" width="${w}" height="30" fill="#9B3C2C"/>
        <rect x="${-w / 2 + 6}" y="${y - 26}" width="${w - 12}" height="18" fill="#6E2A1F"/>
        <path d="M${-w / 2 - 34},${y - 28} Q0,${y - 40} ${w / 2 + 34},${y - 28} L${w / 2 + 6},${y - 46} L${-w / 2 - 6},${y - 46}Z" fill="#3A3431"/>`;
    }
    return s;
  },
  torii: () => `
    <rect x="-66" y="-170" width="14" height="170" fill="#D4462E"/><rect x="52" y="-170" width="14" height="170" fill="#D4462E"/>
    <rect x="-80" y="-140" width="160" height="12" fill="#D4462E"/>
    <path d="M-104,-176 Q0,-168 104,-176 L110,-192 Q0,-182 -110,-192Z" fill="#2E2A28"/>
    <rect x="-96" y="-176" width="192" height="10" fill="#D4462E"/>
    <rect x="-6" y="-166" width="12" height="28" fill="#D4462E"/>`,
  tower: () => {
    let s = `<path d="M-80,0 L-12,-300 L12,-300 L80,0 L58,0 L6,-260 L-6,-260 L-58,0Z" fill="#E2582F"/>`;
    for (let i = 1; i < 8; i++) {
      const y = -i * 36, hw = 80 - (68 * i * 36 / 300);
      s += `<path d="M${-hw},${y} L${hw},${y}" stroke="${i % 2 ? '#fff' : '#E2582F'}" stroke-width="6"/>`;
      s += `<path d="M${-hw},${y} L${hw - 8},${y - 36} M${hw},${y} L${-hw + 8},${y - 36}" stroke="#E2582F" stroke-width="2.5"/>`;
    }
    s += `<rect x="-34" y="-150" width="68" height="18" fill="#fff"/><rect x="-22" y="-232" width="44" height="12" fill="#fff"/>
      <rect x="-2" y="-360" width="4" height="62" fill="#E2582F"/>`;
    return s;
  },
  bridge: () => {
    let s = '';
    for (let i = 0; i < 3; i++) {
      const x = -240 + i * 160;
      s += `<path d="M${x},-40 Q${x + 80},-110 ${x + 160},-40" stroke="#7A5332" stroke-width="12" fill="none"/>
        <path d="M${x},-34 Q${x + 80},-96 ${x + 160},-34" stroke="#5C3E25" stroke-width="4" fill="none"/>
        <rect x="${x - 10}" y="-46" width="20" height="46" fill="#8C8578"/>`;
      for (let k = 1; k < 8; k++) s += `<rect x="${x + k * 20 - 1}" y="${-40 - 70 * Math.sin(Math.PI * k / 8) * .82}" width="3" height="14" fill="#5C3E25"/>`;
    }
    s += `<rect x="230" y="-46" width="20" height="46" fill="#8C8578"/>`;
    return s;
  },
  lighthouse: () => `
    <path d="M-30,0 L-18,-150 L18,-150 L30,0Z" fill="#FBFAF6"/>
    <path d="M-27,-40 L-24,-70 L24,-70 L27,-40Z" fill="#D9473A"/>
    <path d="M-21,-110 L-19,-130 L19,-130 L21,-110Z" fill="#D9473A"/>
    <rect x="-24" y="-156" width="48" height="8" fill="#3A3A3E"/>
    <rect x="-14" y="-178" width="28" height="22" fill="#FFF3C0" stroke="#3A3A3E" stroke-width="3"/>
    <path d="M-18,-178 L0,-196 L18,-178Z" fill="#D9473A"/>
    <rect x="-6" y="-30" width="12" height="30" fill="#5A5A60"/>`,
  gassho: (rnd, f) => `
    <rect x="-86" y="-60" width="172" height="60" fill="#7B5A3C"/>
    ${[-60, -20, 20, 50].map(x => `<rect x="${x}" y="-46" width="16" height="20" fill="#3B2C20"/>`).join('')}
    <path d="M-104,-56 L0,-220 L104,-56Z" fill="#9C7E52"/>
    <path d="M-80,-92 L0,-220 L80,-92" fill="none" stroke="#7E6440" stroke-width="3"/>
    <rect x="-14" y="-150" width="28" height="24" fill="#3B2C20"/>
    ${f.has('snow') ? '<path d="M-110,-54 L0,-226 L110,-54 L92,-60 L0,-206 L-92,-60Z" fill="#fff"/>' : ''}`,
  belltower: () => `
    <rect x="-22" y="-210" width="44" height="210" fill="#4A3A2C"/>
    <path d="M-50,-200 L50,-200 L30,-226 L-30,-226Z" fill="#2E2A28"/>
    <rect x="-16" y="-260" width="32" height="34" fill="#4A3A2C"/>
    <path d="M-36,-256 L36,-256 L0,-284Z" fill="#2E2A28"/>
    <path d="M-40,-120 L40,-120 L26,-138 L-26,-138Z" fill="#2E2A28"/>
    <path d="M-8,-250 Q0,-236 8,-250 L6,-232 L-6,-232Z" fill="#B08A3E"/>`,
  church: () => `
    <rect x="-90" y="-110" width="180" height="110" fill="#F2EEE4"/>
    <path d="M-100,-106 L0,-170 L100,-106Z" fill="#5B6670"/>
    <rect x="-24" y="-230" width="48" height="130" fill="#F2EEE4"/>
    <path d="M-30,-226 L0,-280 L30,-226Z" fill="#5B6670"/>
    <rect x="-2" y="-310" width="4" height="34" fill="#D4A72C"/><rect x="-11" y="-300" width="22" height="4" fill="#D4A72C"/>
    <circle cx="0" cy="-190" r="12" fill="#4F7FB0"/>
    <path d="M-12,0 L-12,-46 Q0,-62 12,-46 L12,0Z" fill="#6B4A32"/>
    ${[-64, -40, 40, 64].map(x => `<path d="M${x - 6},-40 L${x - 6},-70 Q${x},-80 ${x + 6},-70 L${x + 6},-40Z" fill="#4F7FB0"/>`).join('')}`,
  onsen: () => {
    let s = `<rect x="-90" y="-80" width="180" height="80" fill="#8A6A48"/>
      <path d="M-110,-76 L0,-120 L110,-76Z" fill="#3E4650"/>
      <rect x="-30" y="-58" width="60" height="58" fill="#3B2C20"/>
      <rect x="-26" y="-58" width="52" height="30" fill="#2E5A8C"/>
      <text x="0" y="-36" text-anchor="middle" font-size="20" fill="#fff">♨</text>`;
    for (let i = 0; i < 6; i++) s += `<circle class="smoke" style="animation-delay:${i * .7}s" cx="${-160 + (i % 3) * 30}" cy="-10" r="22" fill="#fff" opacity=".7"/><circle class="smoke" style="animation-delay:${i * .7 + .3}s" cx="${140 + (i % 3) * 30}" cy="-10" r="22" fill="#fff" opacity=".7"/>`;
    return s;
  },
  volcano: () => ''    // 背景の山として描くので、ここでは何もしない
};

function house(x, w, rnd, f, lights) {
  const h = 80 + rnd() * 70;
  const top = G - h;
  const kind = rnd();
  let s = '';
  if (kind < .5) {
    // 町家（木造・瓦屋根）
    const wall = ['#6E4B33', '#5A3E2B', '#7C5A3E'][Math.floor(rnd() * 3)];
    s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${wall}"/>`;
    s += `<rect x="${x + 6}" y="${top + h * .45}" width="${w - 12}" height="${h * .45}" fill="#3B2A1E"/>`;
    for (let k = x + 10; k < x + w - 8; k += 7) s += `<rect x="${k}" y="${top + h * .45}" width="2" height="${h * .45}" fill="#8A6A4C"/>`;
    lights.push({ x: x + 8, y: top + h * .47, w: w - 16, h: h * .4, o: .55 });
    // 2階の窓
    s += `<rect x="${x + w * .2}" y="${top + 12}" width="${w * .6}" height="${h * .22}" fill="#2E2620"/>`;
    for (let k = x + w * .2 + 6; k < x + w * .8; k += 8) s += `<rect x="${k}" y="${top + 12}" width="2" height="${h * .22}" fill="#9B7B58"/>`;
    lights.push({ x: x + w * .2 + 2, y: top + 14, w: w * .6 - 4, h: h * .22 - 4, o: .8 });
    s += `<path d="M${x - 12},${top + 4} L${x + w + 12},${top + 4} L${x + w - 8},${top - 26} L${x + 8},${top - 26}Z" fill="url(#tiles)"/>`;
    s += `<path d="M${x - 8},${top + h * .42} L${x + w + 8},${top + h * .42} L${x + w},${top + h * .34} L${x},${top + h * .34}Z" fill="#3B4048"/>`;
    if (f.has('snow')) s += `<path d="M${x - 14},${top + 2} L${x + w + 14},${top + 2} L${x + w - 8},${top - 30} L${x + 8},${top - 30}Z" fill="#fff" opacity=".95"/>`;
    if (rnd() < .4) s += `<g class="sway"><rect x="${x + w / 2 - 22}" y="${top + h * .42}" width="44" height="26" fill="${['#2E4A7A', '#7A2E2E', '#3E5A3A'][Math.floor(rnd() * 3)]}"/><rect x="${x + w / 2 - 1}" y="${top + h * .42 + 8}" width="2" height="18" fill="${f.has('snow') ? '#ddd' : '#F4EFE4'}"/></g>`;
  } else if (kind < .8) {
    // 白壁の家
    const wall = ['#EFE8DA', '#E6DCC8', '#F2EBDF'][Math.floor(rnd() * 3)];
    s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${wall}"/>`;
    s += `<path d="M${x - 10},${top + 2} L${x + w / 2},${top - 40} L${x + w + 10},${top + 2}Z" fill="${['#5B6670', '#7A4A3A', '#3E4650'][Math.floor(rnd() * 3)]}"/>`;
    if (f.has('snow')) s += `<path d="M${x - 12},${top} L${x + w / 2},${top - 44} L${x + w + 12},${top} L${x + w - 4},${top - 6} L${x + w / 2},${top - 34} L${x + 4},${top - 6}Z" fill="#fff"/>`;
    for (let k = 0; k < 2; k++) {
      const wx = x + w * (.18 + k * .42), wy = top + 18;
      s += `<rect x="${wx}" y="${wy}" width="${w * .22}" height="${h * .22}" fill="#56697A"/>`;
      lights.push({ x: wx, y: wy, w: w * .22, h: h * .22 });
    }
    s += `<rect x="${x + w * .4}" y="${G - 46}" width="${w * .2}" height="46" fill="#6B4A32"/>`;
  } else {
    // お店（ひさしつき）
    const wall = ['#D8CDB8', '#CFC2A8'][Math.floor(rnd() * 2)];
    s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${wall}"/>`;
    s += `<rect x="${x}" y="${top - 8}" width="${w}" height="10" fill="#7C7468"/>`;
    s += `<rect x="${x + 8}" y="${G - 56}" width="${w - 16}" height="56" fill="#4F6170"/>`;
    lights.push({ x: x + 10, y: G - 54, w: w - 20, h: 52 });
    const c = ['#C8473A', '#2F6B57', '#D99A2B'][Math.floor(rnd() * 3)];
    for (let k = 0; k < w; k += 16) s += `<path d="M${x + k},${G - 74} h16 l-2,16 h-12z" fill="${(k / 16) % 2 ? '#fff' : c}"/>`;
    s += `<rect x="${x + w * .2}" y="${top + 14}" width="${w * .6}" height="${h * .2}" fill="#56697A"/>`;
    lights.push({ x: x + w * .2, y: top + 14, w: w * .6, h: h * .2 });
  }
  return s;
}

function tree(x, base, rnd, autumn, snow) {
  const h = 70 + rnd() * 50;
  const colors = autumn ? ['#D9572B', '#E58A2B', '#C9402F', '#E2B13C'] : ['#4E8A4A', '#3F7A46', '#5C9650'];
  const c = colors[Math.floor(rnd() * colors.length)];
  let s = `<rect x="${x - 4}" y="${base - h * .5}" width="8" height="${h * .5}" fill="#5A3E2B"/>
    <circle cx="${x}" cy="${base - h * .6}" r="${h * .3}" fill="${c}"/><circle cx="${x - h * .18}" cy="${base - h * .5}" r="${h * .22}" fill="${c}"/><circle cx="${x + h * .18}" cy="${base - h * .5}" r="${h * .22}" fill="${c}"/>`;
  if (snow) s += `<ellipse cx="${x}" cy="${base - h * .82}" rx="${h * .2}" ry="${h * .06}" fill="#fff"/>`;
  return s;
}

/* ---- 酒蔵 ---- */
function brewery(town, f, lights, night) {
  const x = BX, top = G - 190;
  // 実在の銘柄名・酒蔵名は建物に書かない（商標への配慮）
  const chars = ['清', '酒'];
  const fs = 28;
  const signText = `${shortPref(town.pref)}の酒蔵`;
  let b = `<g class="brewery" role="button" aria-label="酒蔵のおすすめを見る">`;
  b += `<rect x="${x - 10}" y="${G - 360}" width="${BW + 20}" height="380" fill="transparent"/>`;
  // 煙突
  b += `<rect x="${x + 4}" y="${G - 340}" width="44" height="340" fill="#8A4B3A"/>`;
  for (let y = G - 330; y < G; y += 60) b += `<rect x="${x}" y="${y}" width="52" height="6" fill="#5E3226"/>`;
  b += chars.map((c, i) => `<text x="${x + 26}" y="${G - 300 + i * (fs + 4)}" text-anchor="middle" font-size="${fs}" font-family="Shippori Mincho" font-weight="800" fill="#FBF6EA">${c}</text>`).join('');
  // 横の小屋
  b += `<rect x="${x + 48}" y="${G - 110}" width="70" height="110" fill="#E9E2D2"/>
        <rect x="${x + 48}" y="${G - 40}" width="70" height="40" fill="url(#namako)"/>
        <path d="M${x + 40},${G - 106} L${x + 126},${G - 106} L${x + 116},${G - 128} L${x + 50},${G - 128}Z" fill="url(#tiles)"/>`;
  // 母屋（土蔵）
  b += `<g class="kura-body">
    <rect x="${x + 110}" y="${top}" width="${BW - 110}" height="190" fill="#F4EFE4"/>
    <rect x="${x + 110}" y="${G - 70}" width="${BW - 110}" height="70" fill="url(#namako)"/>
    <rect x="${x + 110}" y="${G - 74}" width="${BW - 110}" height="6" fill="#3B4048"/>
    <rect x="${x + 140}" y="${top + 16}" width="30" height="30" fill="#2E3238" stroke="#3B4048" stroke-width="6"/>
    <rect x="${x + BW - 60}" y="${top + 16}" width="30" height="30" fill="#2E3238" stroke="#3B4048" stroke-width="6"/>
    <path d="M${x + 92},${top + 4} L${x + BW + 18},${top + 4} L${x + BW - 10},${top - 46} L${x + 120},${top - 46}Z" fill="url(#tiles)"/>
    <rect x="${x + 112}" y="${top - 52}" width="${BW - 116}" height="10" rx="4" fill="#2C3036"/>
    <circle cx="${x + 116}" cy="${top - 48}" r="9" fill="#2C3036"/><circle cx="${x + BW - 4}" cy="${top - 48}" r="9" fill="#2C3036"/>
    ${f.has('snow') ? `<path d="M${x + 88},${top + 2} L${x + BW + 22},${top + 2} L${x + BW - 8},${top - 54} L${x + 118},${top - 54}Z" fill="#fff" opacity=".95"/>` : ''}
    <!-- ひさし -->
    <path d="M${x + 104},${G - 86} L${x + BW + 10},${G - 86} L${x + BW},${G - 102} L${x + 114},${G - 102}Z" fill="url(#tiles)"/>
    <!-- 看板 -->
    <rect x="${x + 150}" y="${top + 58}" width="${BW - 200}" height="34" fill="#2A1E16" stroke="#B88A2E" stroke-width="2"/>
    <text x="${x + 150 + (BW - 200) / 2}" y="${top + 82}" text-anchor="middle" font-size="${Math.min(20, (BW - 220) / [...signText].length)}" font-family="Shippori Mincho" font-weight="800" fill="#E9C46A">${signText}</text>
    <!-- 入口とのれん -->
    <rect x="${x + 190}" y="${G - 84}" width="100" height="84" fill="#2A1E16"/>
    <g class="sway"><rect x="${x + 190}" y="${G - 84}" width="100" height="48" fill="#23395B"/>
      <rect x="${x + 222}" y="${G - 76}" width="2" height="40" fill="#F4EFE4" opacity=".5"/><rect x="${x + 256}" y="${G - 76}" width="2" height="40" fill="#F4EFE4" opacity=".5"/>
      <text x="${x + 240}" y="${G - 50}" text-anchor="middle" font-size="24" font-family="Shippori Mincho" font-weight="800" fill="#F4EFE4">酒</text></g>
    <!-- 酒樽 -->
    ${[0, 1].map(i => `<g transform="translate(${x + 130 + i * 30} ${G - 34})"><rect width="26" height="34" rx="4" fill="#D9C7A0"/><rect y="6" width="26" height="3" fill="#7A5332"/><rect y="25" width="26" height="3" fill="#7A5332"/><rect x="8" y="12" width="10" height="10" fill="#B8322A"/></g>`).join('')}
  </g>`;
  // 提灯
  [x + 172, x + 308].forEach(lx => {
    b += `<g class="sway"><rect x="${lx - 1}" y="${G - 88}" width="2" height="8" fill="#333"/><ellipse cx="${lx}" cy="${G - 64}" rx="11" ry="16" fill="#D9473A"/><rect x="${lx - 7}" y="${G - 82}" width="14" height="4" fill="#222"/><rect x="${lx - 7}" y="${G - 50}" width="14" height="4" fill="#222"/></g>`;
    lights.push({ lamp: true, x: lx, y: G - 64 });
  });
  lights.push({ x: x + 194, y: G - 34, w: 92, h: 32, o: .9 });
  // 杉玉
  const sx = x + 348, sy = G - 120;
  b += `<g class="sway"><rect x="${sx - 1}" y="${G - 148}" width="2" height="8" fill="#333"/>
    <circle cx="${sx}" cy="${sy}" r="20" fill="${night ? '#4F5E2E' : '#6E7F3A'}"/>
    ${[...Array(14)].map((_, i) => { const a = i / 14 * Math.PI * 2; return `<path d="M${sx},${sy} l${Math.cos(a) * 22},${Math.sin(a) * 22}" stroke="#56652C" stroke-width="2"/>`; }).join('')}
  </g>`;
  b += `</g>`;

  // 色をかけない上のレイヤー：目印
  const pins = pinsFor(town.pref);
  const top2 = () => !pins.sake ? '' : `<g class="brewery" style="pointer-events:none">
      <g class="pin" transform="translate(0 0)">
        <g transform="translate(${x + 240} ${top - 110})">
          <path d="M0,40 L-12,20 A24,24 0 1 1 12,20Z" fill="#B8322A" stroke="#fff" stroke-width="3"/>
          <text x="0" y="5" text-anchor="middle" font-size="20" font-family="Shippori Mincho" font-weight="800" fill="#fff">酒</text>
        </g>
      </g>
      <circle class="ripple" cx="${x + 240}" cy="${top - 110}" r="40" fill="none" stroke="#fff" stroke-width="3"/>
    </g>`;
  return { body: b, top: top2 };
}

function walkers(rnd, night) {
  let s = '';
  const colors = ['#2E4A7A', '#B8322A', '#3E5A3A', '#D99A2B', '#5B4B8A', '#333'];
  for (let i = 0; i < 6; i++) {
    const dir = rnd() < .5 ? 1 : -1, dur = 30 + rnd() * 30, y = G + 30 + rnd() * 90;
    const c = colors[i % colors.length];
    const from = dir > 0 ? -60 : W + 60, to = dir > 0 ? W + 60 : -60;
    s += `<g class="walker" style="--from:${from}px;--to:${to}px;animation-duration:${dur}s;animation-delay:-${rnd() * dur}s">
      <g transform="translate(0 ${y})"><g class="bob" opacity="${night ? .85 : 1}">
        <ellipse cx="0" cy="2" rx="12" ry="3" fill="#000" opacity=".15"/>
        <rect x="-6" y="-24" width="4" height="24" fill="#2B2B30"/><rect x="2" y="-24" width="4" height="24" fill="#2B2B30"/>
        <rect x="-9" y="-54" width="18" height="32" rx="6" fill="${c}"/>
        <circle cx="0" cy="-64" r="10" fill="#F1D3B5"/><path d="M-10,-66 a10,10 0 0 1 20,0 z" fill="#2B2420"/>
        ${night && i % 2 === 0 ? `<circle cx="${dir * 14}" cy="-36" r="5" fill="#FFD27A"/><circle cx="${dir * 14}" cy="-36" r="16" fill="url(#glow)"/>` : ''}
      </g></g></g>`;
  }
  // 猫
  s += `<g transform="translate(${BX - 60} ${G + 8})"><ellipse cx="0" cy="0" rx="16" ry="9" fill="#E59A4A"/><circle cx="14" cy="-8" r="8" fill="#E59A4A"/>
    <path d="M9,-14 l2,-7 l4,5Z M16,-14 l3,-7 l3,6Z" fill="#E59A4A"/><path class="sway" d="M-16,0 q-12,-4 -10,-18" stroke="#E59A4A" stroke-width="4" fill="none"/></g>`;
  return s;
}

/* ---- ジオラマ画像モード ---- */
let dioMode = false;
let clockTimer = null;

function setupDiorama(town, d) {
  const img = $('dio-img');
  img.onerror = () => {             // 画像が無いときは手描きの街にもどす
    dioMode = false;
    $('diorama').hidden = true;
    $('town-scroll').style.display = '';
    setTime(currentTime);
  };
  const key = d.img.split('/').pop().replace(/\.\w+$/, '');
  img.onload = () => LookFX.load(img, key);
  img.src = d.img;
  if (img.complete && img.naturalWidth) LookFX.load(img, key);
  img.alt = `${town.pref}のジオラマ`;
  const cl = $('dio-cloud'); cl.style.webkitMaskImage = cl.style.maskImage = `url("${d.img}")`;
  const fl = $('dio-flash'); fl.style.webkitMaskImage = fl.style.maskImage = `url("${d.img}")`;
  resetView();
  const [px, py] = d.pin;
  const pins = pinsFor(town.pref);
  Object.assign($('dio-pin').style, { left: px + '%', top: py + '%' });
  $('dio-pin').hidden = !pins.sake;
  // ピンには名前を出さない。カードから来たときだけ、押すピンを光らせて「ここをタップ」
  const gd = guide && guide.pref === town.pref ? guide.mode : '';
  $('dio-pin').classList.toggle('guide', gd === 'sake'); $('dio-pin-food').classList.toggle('guide', gd === 'food');
  $('dio-pin-chip').textContent = gd === 'sake' ? '👆 ここをタップ' : '';
  const [foodX, foodY] = d.food || [Math.min(85, px + 25), py + 6];
  Object.assign($('dio-pin-food').style, { left: foodX + "%", top: foodY + "%" });
  $('dio-pin-food').hidden = !pins.food;
  $('dio-food-chip').textContent = gd === 'food' ? '👆 ここをタップ' : '';
  $('dio-pin-food').querySelector('b').textContent = '食';
  // 金色のきらめき
  let sp = '';
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, r = 44 + (i % 3) * 4;
    sp += `<i style="left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r * .8}%;animation-delay:-${(i * .37).toFixed(2)}s;transform:scale(0)"></i>`;
  }
  $('dio-sparkle').innerHTML = sp;
  // 夜に灯る明かり（酒蔵の入口＋画像ごとの指定）
  $('dio-night').innerHTML = [[px, py + 6], ...(d.lights || [])]
    .map(([x, y], i) => `<i style="left:${x}%;top:${y}%;animation-delay:-${i * .7}s"></i>`).join('');
  // 煙突の湯気と、空を横切る鳥
  let fx = '';
  if (d.smoke) for (let i = 0; i < 4; i++) fx += `<span class="puff" style="left:${d.smoke[0]}%;top:${d.smoke[1]}%;animation-delay:${i * 1.1}s"></span>`;
  for (let i = 0; i < 3; i++) fx += `<span class="bird" style="top:${6 + i * 5}%;animation-duration:${14 + i * 4}s;animation-delay:-${i * 5}s">︶</span>`;
  $('dio-fx').innerHTML = fx;
  $('dio-spots').textContent = PREF_DESC[town.pref] || (d.spots ? '📍 ' + d.spots : '');
  const tick = () => {
    const n = new Date();
    $('dio-clock').textContent = n.toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' }) + '  ' + n.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  };
  tick();
  clearInterval(clockTimer);
  clockTimer = setInterval(tick, 20000);
}

// ジオラマの操作：ドラッグで回転、ピンチ・ホイール・＋－で拡大、拡大中はドラッグで移動、ダブルタップで拡大／戻す
const view = { zoom: 1, x: 0, y: 0, rx: 0, ry: 0 };
function applyView(animate = true) {
  const tilt = $('dio-tilt'), size = tilt.offsetWidth || 1;
  view.zoom = Math.max(1, Math.min(3, view.zoom));
  const lim = size * (view.zoom - 1) / 2 + 40;
  view.x = Math.max(-lim, Math.min(lim, view.x)); view.y = Math.max(-lim, Math.min(lim, view.y));
  view.rx = Math.max(-28, Math.min(28, view.rx)); view.ry = Math.max(-40, Math.min(40, view.ry));
  tilt.classList.toggle('dragging', !animate);
  tilt.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom}) rotateX(${view.rx}deg) rotateY(${view.ry}deg)`;
  tilt.style.setProperty('--inv', (1 / view.zoom).toFixed(3));
}
function resetView() { Object.assign(view, { zoom: 1, x: 0, y: 0, rx: 0, ry: 0 }); applyView(); }
function zoomAt(f, cx, cy) {
  // (cx, cy)：ステージ中心からの位置。その点を中心に拡大する
  const z0 = view.zoom, z1 = Math.max(1, Math.min(3, z0 * f)), k = z1 / z0;
  view.x = cx - (cx - view.x) * k; view.y = cy - (cy - view.y) * k; view.zoom = z1;
  if (z1 === 1) { view.x = 0; view.y = 0; }
}

function setupTilt() {
  const stage = $('diorama'), box = $('dio-stage');
  const pts = new Map(); let last = null, moved = 0, pinch = null, lastTap = 0;
  const center = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    stage.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; moved = 0;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: view.zoom }; }
  });
  stage.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      const mid = center({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 });
      zoomAt(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d / view.zoom, mid[0], mid[1]);
      moved = 99; applyView(false); return;
    }
    const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
    if (view.zoom > 1.05) { view.x += dx; view.y += dy; }          // 拡大しているときだけ、見たい場所へ動かせる
    applyView(false);
  });
  const up = e => {
    pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (pts.size === 0 && moved < 6 && !e.target.closest('button')) {   // タップ
      const now = Date.now();
      if (now - lastTap < 320) { const c = center(e); view.zoom > 1.05 ? resetView() : (zoomAt(2.2, c[0], c[1]), applyView()); lastTap = 0; }
      else lastTap = now;
    }
    if (pts.size === 0) applyView();
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', e => { e.preventDefault(); const c = center(e); zoomAt(Math.exp(-e.deltaY * 0.0015), c[0], c[1]); applyView(false); }, { passive: false });
  $('dio-tools').addEventListener('click', e => {
    const act = e.target.closest('button')?.dataset.act; if (!act) return;
    if (act === 'in') zoomAt(1.4, 0, 0);
    if (act === 'out') zoomAt(1 / 1.4, 0, 0);
    if (act === 'rotl') view.ry -= 20;
    if (act === 'rotr') view.ry += 20;
    if (act === 'reset') return resetView();
    applyView();
  });
  $('dio-pin').addEventListener('click', e => { e.stopPropagation(); clearGuide(); openSheet(current, 'sake'); });
  $('dio-pin-food').addEventListener('click', e => { e.stopPropagation(); clearGuide(); openSheet(current, 'food'); });
}

/* ---- ジオラマの動き：水面のゆらぎ・波頭・船の航跡 ---- */
const waterFx = { raf: 0, layer: null, cells: [], wakes: [] };
function startWater(key, source) {
  cancelAnimationFrame(waterFx.raf);
  const cv = $('dio-water'), ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  const code = typeof WATER_MASKS !== 'undefined' && WATER_MASKS[key];
  const img = source || $('dio-img');
  if (!code || (!source && (!img.complete || !img.naturalWidth))) return;
  const N = 96, S = cv.width;
  // マスクを復元
  const bytes = Uint8Array.from(atob(code), c => c.charCodeAt(0));
  const m = document.createElement('canvas'); m.width = m.height = N;
  const mc = m.getContext('2d'), md = mc.createImageData(N, N);
  waterFx.cells = [];
  for (let i = 0; i < N * N; i++) {
    const on = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
    md.data[i * 4 + 3] = on ? 255 : 0;
    if (on) waterFx.cells.push([(i % N + .5) / N * S, (Math.floor(i / N) + .5) / N * S]);
  }
  mc.putImageData(md, 0, 0);
  // 水面だけを切り出した絵
  const layer = document.createElement('canvas'); layer.width = layer.height = S;
  const lc = layer.getContext('2d');
  lc.drawImage(img, 0, 0, S, S);
  lc.globalCompositeOperation = 'destination-in';
  lc.filter = 'blur(6px)'; lc.imageSmoothingEnabled = true;
  lc.drawImage(m, 0, 0, S, S); lc.drawImage(m, 0, 0, S, S);
  waterFx.layer = layer;
  const inWater = (x, y) => { const i = Math.floor(y / S * N) * N + Math.floor(x / S * N); return x > 0 && y > 0 && x < S && y < S && ((bytes[i >> 3] >> (7 - (i & 7))) & 1); };
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  // 船の航跡（等角の向きに進む）
  const dirs = [[0.88, 0.47], [-0.88, 0.47], [0.88, -0.47], [-0.88, -0.47]];
  const newWake = () => { const [x, y] = rnd(waterFx.cells); const d = rnd(dirs); return { x, y, d, life: 0, max: 280 + Math.random() * 260 }; };
  waterFx.wakes = [];   // 船の演出はなし
  const glints = Array.from({ length: Math.min(26, waterFx.cells.length) }, () => ({ p: rnd(waterFx.cells), ph: Math.random() * 6.3, sp: .8 + Math.random() * 1.6 }));
  let lastT = 0;
  const frame = t => {
    waterFx.raf = requestAnimationFrame(frame);
    if (t - lastT < 33) return; lastT = t;               // 約30コマ/秒
    const s = t / 1000;
    ctx.clearRect(0, 0, S, S);
    // ゆらぎ：横に細く切って少しずつずらす
    for (let y = 0; y < S; y += 3) {
      const off = Math.sin(y * 0.085 + s * 1.7) * 1.8 + Math.sin(y * 0.027 - s * 0.9) * 1.2;
      ctx.drawImage(layer, 0, y, S, 3, off, y, S, 3);
    }
    // 波頭のきらめき
    ctx.globalCompositeOperation = 'lighter';
    for (const g of glints) {
      const a = Math.max(0, Math.sin(s * g.sp + g.ph)) ** 6;
      if (a < .02) { if (Math.random() < .01) g.p = rnd(waterFx.cells); continue; }
      const gr = ctx.createRadialGradient(g.p[0], g.p[1], 0, g.p[0], g.p[1], 7);
      gr.addColorStop(0, `rgba(255,255,255,${.75 * a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(g.p[0] - 7, g.p[1] - 7, 14, 14);
    }
    ctx.globalCompositeOperation = 'source-over';
    // 花火の光が水面に映る
    const fc = LookFX.flashColor();
    if (fc) { ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = fc.a; ctx.fillStyle = fc.col; ctx.fillRect(0, 0, S, S); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    // 航跡：白い小さな船首と、うしろに広がる波
    for (let i = 0; i < waterFx.wakes.length; i++) {
      const w = waterFx.wakes[i]; w.life++;
      w.x += w.d[0] * 0.55; w.y += w.d[1] * 0.55;
      if (w.life > w.max || !inWater(w.x + w.d[0] * 14, w.y + w.d[1] * 14)) { waterFx.wakes[i] = newWake(); continue; }
      const fade = Math.min(1, w.life / 40, (w.max - w.life) / 40);
      for (let k = 1; k <= 14; k++) {
        const bx = w.x - w.d[0] * k * 3.2, by = w.y - w.d[1] * k * 3.2, spread = k * 0.9;
        ctx.fillStyle = `rgba(255,255,255,${(0.5 - k * 0.032) * fade})`;
        ctx.fillRect(bx - w.d[1] * spread - 1, by + w.d[0] * spread - 1, 2, 2);
        ctx.fillRect(bx + w.d[1] * spread - 1, by - w.d[0] * spread - 1, 2, 2);
      }
      ctx.fillStyle = `rgba(255,255,255,${0.9 * fade})`;
      ctx.beginPath(); ctx.ellipse(w.x, w.y, 4.5, 2.6, Math.atan2(w.d[1], w.d[0]), 0, 7); ctx.fill();
    }
  };
  waterFx.raf = requestAnimationFrame(frame);
}
function stopWater() { cancelAnimationFrame(waterFx.raf); }

function makeParticles(town) {
  const box = $('particles');
  box.innerHTML = '';
  if (dioMode) return;               // ジオラマでは、季節の舞いをジオラマの中で描く
  const snow = town.features.includes('snow');
  const autumn = [9, 10, 11].includes(new Date().getMonth() + 1);
  if (!snow && !autumn) return;
  const n = snow ? 60 : 16;
  let html = '';
  for (let i = 0; i < n; i++) {
    const left = Math.random() * 100, dur = (snow ? 6 : 9) + Math.random() * 6, delay = -Math.random() * dur, dx = (Math.random() * 80 - 40) + 'px';
    if (snow) {
      const sz = 2 + Math.random() * 5;
      html += `<i class="flake" style="left:${left}%;width:${sz}px;height:${sz}px;animation-duration:${dur}s;animation-delay:${delay}s;--dx:${dx}"></i>`;
    } else {
      const c = ['#D9572B', '#E58A2B', '#C9402F', '#E2B13C'][i % 4];
      html += `<i class="leaf" style="left:${left}%;background:${c};animation-duration:${dur}s;animation-delay:${delay}s;--dx:${dx}"></i>`;
    }
  }
  box.innerHTML = html;
}

/* =========================================================
   3. おすすめのお酒
   ========================================================= */
function bottleSVG(t) {
  const shochu = /焼酎|泡盛/.test(t.type);
  const glass = shochu ? '#3B2A1E' : (/大吟醸/.test(t.type) ? '#2F5A3A' : /吟醸/.test(t.type) ? '#3E6B8A' : '#5A3E1E');
  // ラベルは実在商品に似せず、県名だけの架空デザインにする
  const chars = [...shortPref(t.pref), 'の', '酒'];
  const fs = Math.min(24, 110 / chars.length);
  return `<svg class="bottle" viewBox="0 0 110 260">
    <path d="M44,6 h22 v40 q0,16 22,34 q12,10 12,30 v130 q0,14 -14,14 h-62 q-14,0 -14,-14 v-130 q0,-20 12,-30 q22,-18 22,-34z" fill="${glass}"/>
    <rect x="42" y="2" width="26" height="14" rx="3" fill="#C9A24A"/>
    <path d="M34,40 q-4,30 -20,48" stroke="#fff" stroke-width="4" opacity=".25" fill="none" stroke-linecap="round"/>
    <rect x="18" y="104" width="74" height="130" rx="4" fill="#F7F2E6"/>
    <rect x="22" y="108" width="66" height="122" rx="2" fill="none" stroke="#B8322A" stroke-width="1.5"/>
    ${chars.map((c, i) => `<text x="55" y="${132 + i * (fs + 2)}" text-anchor="middle" font-size="${fs}" font-family="Shippori Mincho" font-weight="800" fill="#1F1B16">${c}</text>`).join('')}
    <circle cx="74" cy="218" r="7" fill="#B8322A"/>
  </svg>`;
}

function sakeCardHTML(t, id) {
  return `
    <div class="sake-hero">
      ${bottleSVG(t)}
      <div>
        <div class="eyebrow">${t.pref} の地酒</div>
        <h3 class="sake-name mincho">${t.name}</h3>
        <div class="sake-brew">${t.brewery}<br>${t.pref} ${t.city}</div>
        <span class="tag">${t.type}</span>
      </div>
    </div>
    <p class="sake-note mincho">${t.note}</p>
    <div class="sake-grid">
      <div class="cell"><h4>おすすめの飲み方</h4><p>${t.temp}</p></div>
      <div class="cell"><h4>合わせたい一品</h4><p>${t.pair}</p></div>
      ${tasteHTML(id)}
    </div>`;
}
function tasteHTML(id) {
  return `<div class="cell taste"><h4>味わいの目安</h4>
    <div class="taste-map">
      <span class="axis" style="left:10px;top:50%;transform:translateY(-50%)">甘口</span>
      <span class="axis" style="right:10px;top:50%;transform:translateY(-50%)">辛口</span>
      <span class="axis" style="left:50%;top:6px;transform:translateX(-50%)">濃醇</span>
      <span class="axis" style="left:50%;bottom:6px;transform:translateX(-50%)">淡麗</span>
      <span class="taste-dot" id="${id}" style="left:50%;top:50%"></span>
    </div></div>`;
}

// お店の食材 1つ分
function itemHTML(it, i) {
  const k = KINDS[it.kind] || KINDS.other;
  // 雑誌のような見せ方（書いた項目だけを表示。写真がなくてもOK）
  return `
    <article class="mag">
      <div class="mag-kind">${k.icon} ${k.label}${it.from ? `<span>｜${it.from}</span>` : ''}</div>
      <h4 class="mag-title mincho">${it.name}</h4>
      ${it.image ? `      <div class="mag-photo"${it.aspect ? ` style="aspect-ratio:${it.aspect}"` : ''}>
        <img src="${photo(it.image)}" alt="${it.name}" loading="lazy" decoding="async">
      </div>` : ''}
      ${filled(it.awards) ? `<div class="mag-awards">${it.awards.filter(a => filled(a.title)).map(a => `<div class="mag-award ${a.medal || ''}"><b>${a.year}</b><div><div class="aw-t">${a.title}</div>${a.note ? `<div class="aw-n">${a.note}</div>` : ''}</div></div>`).join('')}</div>` : ''}
      ${filled(it.tags) ? `<div class="mag-tags">${it.tags.filter(filled).map(x => `<span>${x}</span>`).join('')}</div>` : ''}
      ${(it.photos || []).filter(ph => filled(ph.src)).map(ph => `<figure class="mag-sub"><img src="${photo(ph.src)}" alt="" loading="lazy" decoding="async"></figure>`).join('')}
      ${it.story ? `<p class="mag-story">${it.story}</p>` : ''}
      ${filled(it.points) ? `<div class="mag-point"><h5 class="mincho">ここがおいしい</h5><ol class="mag-points">${it.points.filter(filled).map(x => `<li>${x}</li>`).join('')}</ol></div>` : ''}
      ${it.point ? `<div class="mag-point"><h5 class="mincho">${it.kind === 'sake' ? 'こだわり' : '素材のこだわり'}</h5><p>${it.point}</p></div>` : ''}
      ${it.about && (filled(it.about.text) || filled(it.about.image)) ? `<div class="mag-about"><h5 class="mincho">${it.about.title || ''}</h5>${it.about.image ? `<figure class="mag-sub"><img src="${photo(it.about.image)}" alt="" loading="lazy" decoding="async"></figure>` : ''}<p>${it.about.text || ''}</p></div>` : ''}
      ${it.source ? `<p class="mag-source">${it.source}</p>` : ''}
    </article>`;
}

// mode: 'sake'（お酒のピン）/ 'food'（フードのピン）
function openSheet(t, mode = 'sake') {
  $('town-hint').style.display = 'none';
  const all = storeItems(t.pref);
  const sakes = all.filter(i => i.kind === 'sake'), foods = all.filter(i => i.kind !== 'sake');
  const useDefault = STORE.showDefaultSake === true && !sakes.length;
  const dots = [];   // [id, 辛さ, 濃さ]
  const list = arr => { const body = arr.map(it => itemHTML(it, all.indexOf(it))).join(''); return STORE.layout === 'list' ? `<div class="item-list">${body}</div>` : body; };
  const head = (mode === 'food' ? (STORE.foodHeading || '{pref}から届く、当店の食材') : (STORE.heading || '{pref}のお酒')).replace('{pref}', t.pref);
  let html = `<div class="menu-banner">
      <div class="mb-emblem mincho">${mode === 'food' ? '食' : '酒'}</div>
      <div class="mb-text"><div class="mb-eyebrow">${isFeatured(t.pref) ? '✦ 特におすすめの産地' : 'こだわりの産地'}｜${t.pref}</div>
        <h3 class="mb-heading mincho">${head}</h3></div>
    </div>`;

  if (mode === 'sake') {
    if (sakes.length) {
      html += list(sakes);
      sakes.forEach(it => { if (it.dry != null) dots.push(['taste-item-' + all.indexOf(it), it.dry, it.rich]); });
    } else if (useDefault) {
      html += sakeCardHTML(t, 'taste-default');
      dots.push(['taste-default', t.dry, t.rich]);
    }
  } else {
    html += list(foods);
  }

  html += `<p class="disclaimer">${useDefault && mode === 'sake' ? '※ 地酒は県ごとの代表的な銘柄の一例です。味わいは目安です。' : ''}${STORE.note || ''}</p>`;
  $('sheet').classList.toggle('m-food', mode === 'food'); $('sheet').classList.toggle('m-sake', mode !== 'food');
  $('sheet-body').innerHTML = html;
  $('sheet-bg').classList.add('show');
  $('sheet').classList.add('show');
  $('sheet').scrollTop = 0;
  requestAnimationFrame(() => requestAnimationFrame(() => dots.forEach(([id, dry, rich]) => {
    const dot = $(id);
    if (dot) { dot.style.left = (50 + dry * 20) + '%'; dot.style.top = (50 - rich * 20) + '%'; }
  })));
}
function closeSheet() {
  $('sheet-bg').classList.remove('show');
  $('sheet').classList.remove('show');
}

/* =========================================================
   オープニング：遊び方（4コマ × 2.5秒）
   画面の右側をタップで次へ、左側をタップで前へ
   ========================================================= */
const INTRO_KEY = 'meisan-map-intro-seen';
/* =========================================================
   メニュー一覧（地図の下の「お酒のメニュー」「食事のメニュー」）
   ========================================================= */
const TASTES = { 'すっきり': 't-a', '華やか': 't-b', 'まろやか': 't-c', 'コク': 't-d' };
let guide = null;                       // カードから選んだメニュー（街で押すピンを光らせる）
const mp = { mode: 'sake', type: 'すべて', taste: '' };
function clearGuide() { guide = null; $('dio-pin').classList.remove('guide'); $('dio-pin-food').classList.remove('guide'); $('dio-pin-chip').textContent = ''; $('dio-food-chip').textContent = ''; }
function allMenu(mode) {
  const out = [];
  Object.keys(STORE.items || {}).forEach(pref => storeItems(pref).forEach(it => { if ((it.kind === 'sake') === (mode === 'sake')) out.push({ it, pref }); }));
  return out.sort((a, b) => isFeatured(b.pref) - isFeatured(a.pref));   // 特におすすめを上に
}
function renderPanel() {
  const s = mp.mode === 'sake', all = allMenu(mp.mode);
  $('mpanel').classList.toggle('food', !s);
  $('mp-emblem').textContent = s ? '杯' : '食';
  $('mp-title').textContent = s ? 'ドリンクメニュー' : '食事のメニュー';
  const types = [...new Set(all.map(x => x.it.type).filter(Boolean))];   // data.json の「ジャンル」から自動で作る
  $('mp-tabs').innerHTML = s && types.length ? ['すべて', ...types].map(t => `<button data-type="${t}" class="${t === mp.type ? 'on' : ''}">${t}</button>`).join('') : '';
  const tastes = Object.keys(TASTES).filter(k => all.some(x => x.it.taste === k));
  $('mp-taste').innerHTML = s && tastes.length ? '<small>味で探す</small>' + tastes.map(k => `<button data-taste="${k}" class="${TASTES[k]} ${k === mp.taste ? 'on' : ''}">${k}</button>`).join('') : '';
  let list = all;
  if (s && mp.type !== 'すべて') list = list.filter(x => x.it.type === mp.type);
  if (s && mp.taste) list = list.filter(x => x.it.taste === mp.taste);
  $('mp-grid').innerHTML = list.length ? list.map(({ it, pref }) => `
    <button class="mc" data-pref="${pref}" data-name="${it.name.replace(/"/g, '&quot;')}">
      <div class="ph">${it.image ? `<img src="${photo(it.image)}" alt="" loading="lazy" decoding="async">` : `<div class="tx ${s ? '' : 'f'}"><span>${it.name}</span></div>`}
        ${s && TASTES[it.taste] ? `<span class="tag ${TASTES[it.taste]}">${it.taste}</span>` : ''}${isFeatured(pref) ? '<span class="gold">特におすすめ</span>' : ''}</div>
      <div class="bd">${s && it.type ? `<div class="ty">${it.type}</div>` : ''}<div class="n">${it.name}</div><div class="pf"><span>📍${pref}</span><em>旅する ›</em></div></div>
    </button>`).join('') : '<p class="mp-empty">この条件のメニューは、いまはありません</p>';
}
function openPanel(mode) {
  if (busy) return;
  Object.assign(mp, { mode, type: 'すべて', taste: '' });
  renderPanel(); $('mp-grid').scrollTop = 0;
  $('mpanel-bg').classList.add('show'); $('mpanel').classList.add('show');
}
function closePanel() { $('mpanel-bg').classList.remove('show'); $('mpanel').classList.remove('show'); }
function setupPanel() {
  const any = m => allMenu(m).length > 0;
  $('mbar').querySelector('[data-menu="sake"]').hidden = !any('sake');
  $('mbar').querySelector('[data-menu="food"]').hidden = !any('food');
  $('mbar').hidden = !any('sake') && !any('food');
  $('mbar').addEventListener('click', e => { const b = e.target.closest('[data-menu]'); if (b) openPanel(b.dataset.menu); });
  $('mp-close').addEventListener('click', closePanel); $('mpanel-bg').addEventListener('click', closePanel);
  $('mp-tabs').addEventListener('click', e => { const b = e.target.closest('[data-type]'); if (b) { mp.type = b.dataset.type; renderPanel(); } });
  $('mp-taste').addEventListener('click', e => { const b = e.target.closest('[data-taste]'); if (b) { mp.taste = mp.taste === b.dataset.taste ? '' : b.dataset.taste; renderPanel(); } });
  $('mp-grid').addEventListener('click', async e => {
    const c = e.target.closest('.mc'); if (!c || busy) return;
    closePanel();
    guide = { mode: mp.mode, pref: c.dataset.pref, name: c.dataset.name };
    const path = $('japan').querySelector(`path.pref[data-pref="${c.dataset.pref}"]`);
    await wait(250);
    if (path) openPrefecture(path);
  });
}

// 遊び方の文：お店が登録したメニュー（お酒だけ・食事だけ・両方・なし）に合わせて言い方を変える
function introCaps() {
  const hasS = allMenu('sake').length > 0, hasF = allMenu('food').length > 0;
  const btn = hasS && hasF ? 'メニューのボタン' : hasS ? '「お酒のメニュー」' : '「食事のメニュー」';
  const pin = hasS && hasF ? '「酒」「食」のピン' : hasS ? '「酒」のピン' : '「食」のピン';
  const legend = '<span style="color:#D99A12">金</span>は特におすすめ、<span style="color:#D2493C">赤</span>はおすすめ';
  return [
    hasS || hasF ? `① 気になる県を押すか<br>${btn}を押して旅に出よう<br>${legend}` : '① 気になる県を押して<br>旅に出よう',
    '② トラックでその県の街並みへ<br>＋ボタンで近づいて、よ～く見てみよう',
    '③ 春夏秋冬で街並みが変わります<br>🌙ボタンで夜の街にも',
    hasS || hasF ? `④ 光る${pin}を押すと<br>当店のこだわりのメニューが見られます` : '④ 47都道府県、ぜんぶ旅してみよう<br>右上の〇に、旅した県の数がたまります'
  ];
}
let INTRO_CAPS = [];
let introTimer = null;
function buildIntro() {
  INTRO_CAPS = introCaps();
  $('intro-mbar').innerHTML = (allMenu('sake').length ? '<span class="s"><i>酒</i>お酒のメニュー</span>' : '') + (allMenu('food').length ? '<span class="f"><i>食</i>食事のメニュー</span>' : '');
  const withImg = p => DIORAMAS[p] && DIORAMAS[p].img;
  const sample = (STORE.featured || []).find(withImg) || Object.keys(STORE.items || {}).find(p => storeItems(p).length && withImg(p)) || '宮城県';
  const paths = Object.entries(JAPAN_PREFECTURE_PATHS).map(([n, d]) =>
    `<path d="${d}" class="${prefTier(n)}" data-p="${n}" fill="${prefFill(n)}"/>`).join('');
  const defs = document.querySelector('#japan defs').outerHTML;
  $('intro-map').innerHTML = defs + paths;
  $('intro-map').innerHTML += '<g id="intro-flight"></g>';
  const img = (DIORAMAS[sample] || {}).img || '';
  $('intro-dio').src = img; $('intro-dio2').src = img;
  // 3コマ目：季節ごとの見た目（季節の処理が使えるときは描き変えた絵、使えないときは色味で表現）
  const box = $('intro-seasons'); box.innerHTML = ['spring', 'summer', 'autumn', 'winter'].map(z => `<img alt="" data-season="${z}" src="${img}">`).join('');
  const fallback = { spring: 'hue-rotate(-25deg) saturate(1.2) brightness(1.06)', summer: 'saturate(1.35) contrast(1.05)', autumn: 'sepia(.45) saturate(1.5) hue-rotate(-18deg)', winter: 'grayscale(.6) brightness(1.18) contrast(.9)' };
  box.querySelectorAll('img').forEach(im => im.style.filter = fallback[im.dataset.season]);
  LookFX.preview(img, cvs => box.querySelectorAll('img').forEach(im => {
    const url = cvs[im.dataset.season]; if (!url) return;
    const nx = new Image(); nx.src = url;
    (nx.decode ? nx.decode() : Promise.resolve()).then(() => { im.src = url; im.style.filter = 'none'; }).catch(() => {});
  }));
  // 指は金色の県の上へ
  const tgt = $('intro-map').querySelector(`path[data-p="${sample}"]`);
  return { tgt, sample };
}
function playIntro() {
  const intro = $('intro'); intro.hidden = false;
  const { tgt, sample } = buildIntro();
  const scenes = intro.querySelectorAll('.intro-scene'), bars = intro.querySelectorAll('.intro-bars i');
  requestAnimationFrame(() => {
    if (tgt) {
      const b = tgt.getBBox(), r = $('intro-map').getBoundingClientRect(), st = intro.querySelector('.intro-stage').getBoundingClientRect();
      const k = Math.min(r.width / 1640, r.height / 1490), ox = (r.width - 1640 * k) / 2, oy = (r.height - 1490 * k) / 2;
      Object.assign($('intro-finger').style, { left: (ox + (b.x + b.width / 2) * k - 14) + 'px', top: (oy + (b.y + b.height / 2) * k - 6) + 'px' });
      // 2コマ目：東京から金色の県へ飛ぶ線
      let from = $('intro-map').querySelector(`path[data-p="${STORE.origin || '東京都'}"]`);
      if (from) { const fb0 = from.getBBox(); if (Math.hypot(fb0.x - b.x, fb0.y - b.y) < 400) from = $('intro-map').querySelector(`path[data-p="${sample === '福岡県' ? '北海道' : '福岡県'}"]`); }
      if (from) {
        const fb = from.getBBox(), f = [fb.x + fb.width / 2, fb.y + fb.height / 2], t = [b.x + b.width / 2, b.y + b.height / 2];
        const c = [(f[0] + t[0]) / 2, Math.min(f[1], t[1]) - 120];
        const W = 330, H = W * TRUCK_RATIO, right = t[0] > f[0];
        $('intro-flight').innerHTML = `<path d="M${f[0]},${f[1]} Q${c[0]},${c[1]} ${t[0]},${t[1]}" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".9"/>
          <path d="M${f[0]},${f[1]} Q${c[0]},${c[1]} ${t[0]},${t[1]}" fill="none" stroke="#B8322A" stroke-width="6" stroke-dasharray="18 14" class="intro-route"/>
          <g class="intro-plane" opacity="0"><set attributeName="opacity" to="1" begin=".8s" fill="freeze"/>
            <g transform="translate(${right ? -W * .58 : W * .58} ${-H / 2}) scale(${right ? 1 : -1} 1)" stroke="#3A2E2A" stroke-width="9" stroke-linecap="round">
              ${[[-H * .28, 60], [0, 90], [H * .28, 55]].map(([yy, len], i) => `<line x1="${-len}" y1="${yy}" x2="0" y2="${yy}" stroke-dasharray="${len} ${len}"><animate attributeName="stroke-dashoffset" values="0;${2*len}" dur="${.35 + i*.08}s" repeatCount="indefinite"/></line>`).join('')}
            </g>
            <image href="${TRUCK_IMG}" x="${-W / 2}" y="${-H}" width="${W}" height="${H}" transform="${right ? 'scale(-1 1)' : ''}"/>
            <animateMotion dur="1.4s" begin=".8s" fill="freeze" path="M${f[0]},${f[1]} Q${c[0]},${c[1]} ${t[0]},${t[1]}"/></g>`;
      }
    }
  });
  let n = 0;
  const show = i => {
    n = i;
    scenes.forEach((s, j) => {
      const on = j === i;
      // アニメーションを最初からやり直す
      if (on) { s.classList.remove('on'); void s.offsetWidth; }
      s.classList.toggle('on', on);
    });
    bars.forEach((b, j) => { b.classList.remove('now'); b.classList.toggle('done', j < i); });
    void intro.offsetWidth; bars[i].classList.add('now');
    $('intro-cap').innerHTML = INTRO_CAPS[i];
    if (i === 0) { const fl = $('intro-flight'); if (fl) { fl.innerHTML = fl.innerHTML; try { $('intro-map').setCurrentTime(0); } catch (e) {} } }   // トラックを最初から
    $('intro-start').classList.toggle('show', i === INTRO_CAPS.length - 1);
    clearTimeout(introTimer);
    if (i < INTRO_CAPS.length - 1) introTimer = setTimeout(() => show(i + 1), 3000);
  };
  introGo = d => { const k = n + d; if (k < 0) return show(0); if (k >= INTRO_CAPS.length) return closeIntro(); show(k); };
  show(0);
}
let introGo = () => {};
function closeIntro() {
  clearTimeout(introTimer); $('intro').hidden = true;
  try { sessionStorage.setItem(INTRO_KEY, '1'); } catch (e) {}
}

/* =========================================================
   はじめる
   ========================================================= */
(function checkFiles() {
  const need = { 'system/japan-map.js': typeof JAPAN_PREFECTURE_PATHS, 'system/sake-data.js': typeof SAKE_TOWNS, 'system/diorama-data.js': typeof DIORAMAS, 'menu.js': typeof STORE };
  const missing = Object.keys(need).filter(k => need[k] === 'undefined');
  if (missing.length) throw new Error('次のファイルが読み込めていません: ' + missing.join(', ') + '\nフォルダの場所と、menu.js の \" や , が消えていないかを確かめてください。');
})();
applyStore();
renderMap();
setupPanel();
$('map-season').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMapSeason(b.dataset.s); });
setMapSeason(mapSeason);
setupMapEvents();
setupTilt();
$('dio-modes').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  e.stopPropagation();
  if (b.dataset.season) LookFX.setSeason(b.dataset.season);
  if (b.dataset.act === 'night') LookFX.toggleNight();
});
$('dio-modes').addEventListener('pointerdown', e => e.stopPropagation());
$('intro-skip').addEventListener('click', closeIntro);
$('intro-prev').addEventListener('click', () => introGo(-1));
$('intro-next').addEventListener('click', () => introGo(1));
$('intro-start').addEventListener('click', closeIntro);
// QRコードやURLから入るたびに遊び方を出す（同じ画面での再読み込みでは出さない）
$('back-btn').addEventListener('click', backToMap);
$('sheet-close').addEventListener('click', closeSheet);
$('sheet-bg').addEventListener('click', closeSheet);
$('town-hint').addEventListener('click', () => {
  const p0 = pinsFor(current.pref); if (!p0.sake && !p0.food) return;
  const mode = pinsFor(current.pref).sake ? 'sake' : 'food';
  if (!dioMode) {
    const sc = $('town-scroll'), scale = $('town-svg').clientHeight / H;
    sc.scrollTo({ left: (mode === 'sake' ? BX + BW / 2 : 470) * scale - sc.clientWidth / 2, behavior: 'smooth' });
  }
  openSheet(current, mode);
});
document.querySelectorAll('#time-switch button').forEach(b => b.addEventListener('click', () => setTime(b.dataset.time)));
addEventListener('keydown', e => { if (e.key === 'Escape') { $('sheet').classList.contains('show') ? closeSheet() : (!$('town-screen').classList.contains('hidden') && backToMap()); } });
addEventListener('resize', () => { if (current && !$('town-screen').classList.contains('hidden')) $('town-svg').style.width = ($('town-svg').clientHeight * W / H) + 'px'; });

/* =========================================================
   診断（app.js）とつなぐ部分
   ========================================================= */
const 言葉 = APP.設定().言葉;        // data.json の「流れの言葉」
const 産地 = STORE.featured;
let autoT = 0, zoomT = 0, 動いた = false, 地図を動かした = false, 指の位置 = null;

// 県の名前。お酒のある県は必ず出し、ほかの県は重ならない分だけ出す（大きくすると増える）
const 中心 = {}; const 県の中心 = p => 中心[p] = 中心[p] || prefCenter(p);
let ここを大きく = () => {};
const いまの範囲 = () => $('japan').getAttribute('viewBox').split(/\s+/).map(Number);
function 名前を書く() {
  const v = いまの範囲(), u = v[2] / $('japan').getBoundingClientRect().width, 置いた = [];
  $('names').innerHTML = [...産地, ...Object.keys(DIORAMAS).filter(p => !isFeatured(p))].map(p => {
    const c = 県の中心(p), 金 = isFeatured(p); if (!c || c[0] < v[0] || c[0] > v[0] + v[2] || c[1] < v[1] || c[1] > v[1] + v[3]) return '';
    // 金色の県は必ず名前を出す（重なるときは上下左右にずらす）。ほかの県は、重なるなら出さない
    const あく = (x, y) => !置いた.some(q => Math.abs(q[0] - x) < (金 ? 36 : 40) * u && Math.abs(q[1] - y) < 20 * u);
    const [dx, dy] = (金 ? [[0, 0], [0, -20], [0, 20], [36, 0], [-36, 0], [36, 20], [-36, -20]] : [[0, 0]]).find(([a, b]) => あく(c[0] + a * u, c[1] + b * u)) || (金 ? [0, 0] : [null]);
    if (dx == null) return '';
    置いた.push([c[0] + dx * u, c[1] + dy * u]);
    return `<g data-pref="${p}" class="${金 ? 'kin' : 'hoka'}" role="button" aria-label="${p}へ旅する" transform="translate(${c[0]} ${c[1]}) scale(${u})">${金 ? '<circle r="14" class="hit"/>' : ''}<text x="${dx}" y="${dy + 5}" text-anchor="middle" font-size="${金 ? 18 : 14}" stroke-width="${金 ? 4 : 3}">${shortPref(p)}</text></g>`;
  }).reverse().join('');
}
function drawNames() { $('japan').setAttribute('viewBox', fullView().join(' ')); 名前を書く(); }
// 海や小さな県を押したときは、いちばん近い県にする
function 近くの県(x, y) {
  const m = $('japan').getScreenCTM().inverse(), q = new DOMPoint(x, y).matrixTransform(m);
  const [p, d] = Object.keys(DIORAMAS).map(p => [p, Math.hypot(県の中心(p)[0] - q.x, 県の中心(p)[1] - q.y)]).sort((a, b) => a[1] - b[1])[0];
  return d < 30 * m.a ? p : null;      // 30px 以内
}
// 地図を指で動かす・2本の指で大きくする
{
  const svg = $('japan'), 指 = new Map(); let 前 = null, 始め = null;
  const 大きさ = (k, x, y) => {      // (x, y) は画面の上の位置。そこを中心に拡大する
    const v = いまの範囲(), b = svg.getBoundingClientRect(), w = Math.max(260, Math.min(2400, v[2] / k)), s = w / v[2];
    const px = v[0] + (x - b.left) / b.width * v[2], py = v[1] + (y - b.top) / b.height * v[3];
    置く([px - (px - v[0]) * s, py - (py - v[1]) * s, w, v[3] * s]);
  };
  const 置く = v => {      // 海だけの画面にならないように、いちばん近い県が必ず入る所で止める
    let c = [v[0] + v[2] / 2, v[1] + v[3] / 2];
    const n = Object.keys(DIORAMAS).map(県の中心).sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]))[0];
    c = c.map((x, i) => Math.max(n[i] - v[2 + i] * .3, Math.min(n[i] + v[2 + i] * .3, x)));
    svg.setAttribute('viewBox', [c[0] - v[2] / 2, c[1] - v[3] / 2, v[2], v[3]].join(' ')); 名前を書く();
  };
  svg.addEventListener('pointerdown', e => { if (busy) return; if (!指.size) { 地図を動かした = false; 始め = 指の位置 = [e.clientX, e.clientY]; } 指.set(e.pointerId, [e.clientX, e.clientY]); 前 = null; });
  addEventListener('pointermove', e => {
    if (!指.has(e.pointerId) || busy) return;
    指.set(e.pointerId, [e.clientX, e.clientY]); const a = [...指.values()], x = a.reduce((n, q) => n + q[0], 0) / a.length, y = a.reduce((n, q) => n + q[1], 0) / a.length, d = a[1] ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0;
    if (!地図を動かした && !a[1] && Math.hypot(x - 始め[0], y - 始め[1]) < 8) return;
    地図を動かした = true;
    if (前) { const v = いまの範囲(), u = v[2] / svg.getBoundingClientRect().width; 置く([v[0] - (x - 前[0]) * u, v[1] - (y - 前[1]) * u, v[2], v[3]]); if (d && 前[2]) 大きさ(d / 前[2], x, y); }
    前 = [x, y, d];
  });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => { 指.delete(e.pointerId); 前 = null; }));
  svg.addEventListener('wheel', e => { e.preventDefault(); if (!busy) 大きさ(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  ここを大きく = (x, y) => { const b = svg.getBoundingClientRect(), v = いまの範囲(), u = v[2] / b.width, w = Math.max(400, v[2] / 2.8), h = v[3] * w / v[2]; const c = [v[0] + (x - b.left) * u, v[1] + (y - b.top) * u * (v[3] / b.height) / u];
    busy = true; animateViewBox([c[0] - w / 2, c[1] - h / 2, w, h], 450).then(() => { busy = false; 名前を書く(); }); };
  const tool = document.createElement('div'); tool.className = 'map-tools';
  tool.innerHTML = '<button data-k="1.6" aria-label="地図を大きくする">＋<small>大きく</small></button><button data-k="0.625" aria-label="地図を小さくする">−<small>小さく</small></button>'; $('map-wrap').append(tool);
  tool.addEventListener('click', e => { const b = svg.getBoundingClientRect(), k = (e.target.closest('[data-k]') || { dataset: {} }).dataset.k; if (k && !busy) 大きさ(Number(k), b.left + b.width / 2, b.top + b.height / 2); });
  const dice = document.createElement('button'); dice.className = 'map-dice'; dice.textContent = 'おまかせで旅する'; $('mbar').append(dice);
  dice.addEventListener('click', () => おまかせで旅する());
}
// まだ行っていない県へ、おまかせで飛んでいく（同じ県ばかりにならないように）
function おまかせで旅する() {
  if (busy) return; const all = Object.keys(DIORAMAS), rest = all.filter(p => !visited.has(p)), L = rest.length ? rest : all, p = L[Math.floor(Math.random() * L.length)];
  APP.記録('おまかせで旅', p); 旅に出る(p);
}
function 見出し(trip, pref) {
  document.body.classList.toggle('trip', trip);
  $('map-title').textContent = trip ? 'あなたの1杯を探す旅' : '日本地図';
  $('store-badge').textContent = trip ? '行き先は、' + pref : 言葉['地図の案内'];
  $('map-hint').innerHTML = [1, 2, 3].map(i => 言葉['地図の説明' + i]).filter(Boolean).map(x => `<span>${x}</span>`).join('');
  document.querySelectorAll('#japan path.pref').forEach(p => p.classList.toggle('goal', trip && p.dataset.pref === pref));
}
function 地図の画面へ() {
  clearTimeout(autoT); clearTimeout(zoomT); ボトルをしまう(); closeSheet(); clearTownScene();
  $('town-screen').classList.add('hidden'); $('map-screen').classList.remove('hidden');
  $('particles').innerHTML = ''; $('flight').innerHTML = '';
  $('japan').classList.remove('zooming'); document.querySelectorAll('#japan .active').forEach(p => p.classList.remove('active'));
  renderMarks(); drawNames();
  if (!動いた) { 動いた = true; mapFx.start(); }
}
const pathOf = pref => $('japan').querySelector(`path.pref[data-pref="${pref}"]`);
function 地図から行く(pref) { APP.記録('産地を選んだ', pref); return openPrefecture(pathOf(pref)); }
window.地図を開く = () => { 地図の画面へ(); 見出し(false); APP.画面('地図'); };
window.旅に出る = async pref => {
  if (busy) return; busy = true;
  const 街から = !$('town-screen').classList.contains('hidden');
  if (街から) { $('curtain').classList.add('show'); await wait(240); }
  地図の画面へ(); 見出し(true, pref);
  $('curtain').classList.remove('show');
  await wait(450);
  await openPrefecture(pathOf(pref));
};

// 編集ページの見本：旅をせずに、すぐお酒の紹介を出す
window.見本 = (pref, ボトル, 部分) => { 地図の画面へ(); 見出し(!!ボトル, pref); showTown(SAKE_BY_PREF[pref]); $('map-screen').classList.add('hidden'); $('town-screen').classList.remove('hidden'); if (!ボトル) { openSheet(SAKE_BY_PREF[pref]); setTimeout(() => { const n = 部分 && document.querySelector(`[data-part="${部分}"]`); if (n) $('sheet').scrollTop = n.offsetTop - 60; }, 150); } };

// 街に着いたとき：リボンの言葉と、自動で開く
const showTown0 = showTown;
showTown = function (town) {
  showTown0(town);
  const trip = document.body.classList.contains('trip');
  $('gold-ribbon').textContent = 言葉['着いたとき']; $('gold-ribbon').hidden = !isFeatured(town.pref);
  $('town-hint-text').textContent = '「酒」のピンをタップ';
  APP.画面('街：' + town.pref); APP.記録('街に着いた', town.pref);
  clearTimeout(autoT); clearTimeout(zoomT); document.body.classList.add('arrive');
  zoomT = setTimeout(酒蔵に寄る, 550);
  autoT = setTimeout(() => ボトルを出す(town), isFeatured(town.pref) ? Math.max(.2, APP.設定().ボトル) * 1000 + 550 : 900);
};
// 待たずに画面に触ったら、すぐボトルを出す
$('town-screen').addEventListener('click', e => { if (document.body.classList.contains('arrive') && !e.target.closest('#back-btn')) ボトルを出す(current); });

// 県の中へ、まっすぐ飛んでいく（トラックを使わないとき）
async function 飛んでいく(path) {
  busy = true; const name = path.dataset.pref, d = DIORAMAS[name];
  if (d && d.img) { const pre = new Image(); pre.src = d.img; }
  path.classList.add('active'); $('labels').innerHTML = ''; clearTownScene();
  await wait(350);
  $('names').innerHTML = ''; $('japan').classList.add('zooming');
  const b = path.getBBox(), s = Math.max(b.width, b.height);
  const at = k => [b.x + b.width / 2 - s * k / 2, b.y + b.height / 2 - s * k / 2, s * k, s * k];
  await animateViewBox(at(1.5), 1250);
  $('curtain').classList.add('show'); animateViewBox(at(.5), 320); await wait(230);
  showTown(SAKE_BY_PREF[name]);
  $('map-screen').classList.add('hidden'); $('town-screen').classList.remove('hidden');
  $('dio-stage').classList.remove('dive'); void $('dio-stage').offsetWidth; $('dio-stage').classList.add('dive');
  $('curtain').classList.remove('show'); busy = false;
}
// 酒蔵に近づく
function 酒蔵に寄る() {
  if (!dioMode || !isFeatured(current.pref)) return;      // お酒のない県は、街の全体を見せる
  const [px, py] = DIORAMAS[current.pref].pin, size = $('dio-tilt').offsetWidth, z = 1.55;
  $('dio-tilt').classList.add('slow');
  Object.assign(view, { zoom: z, x: -(px - 50) / 100 * size * z, y: -(py - 50) / 100 * size * z - size * .1, rx: 0, ry: 0 }); applyView();
}
// 街の絵を隠さないように、下に小さなカードを出す。酒蔵は光る輪で示す
const pop = document.createElement('div'); pop.id = 'tcard'; pop.hidden = true; $('town-screen').appendChild(pop);
const 輪 = document.createElement('button'); 輪.id = 'ring'; 輪.hidden = true; 輪.setAttribute('aria-label', '中身を見る'); $('dio-tilt').appendChild(輪);
function ボトルを出す(town) {
  clearTimeout(autoT); clearTimeout(zoomT);
  if (current !== town || $('town-screen').classList.contains('hidden') || !pop.hidden) return;
  const L = APP.お酒(town.pref), d = L[0], n = 県の自然(town.pref);
  document.body.classList.remove('arrive');
  if (!dioMode) { openSheet(town); return; }     // 街の絵が読めないときは、そのまま紹介へ
  document.body.classList.add('popped'); 酒蔵に寄る();
  pop.innerHTML = d ? `<button class="tc-m" data-open><span class="tc-b">${APP.瓶(d, 92)}</span><span class="tc-t">${d.score ? `<em>${言葉['ボトルの上']}</em>` : `<em>${shortPref(town.pref)}の1杯</em>`}<strong class="mincho">${d.name.split(/\s+/)[0]}</strong><span>${d.catch}</span>${L[1] ? `<small>ほかに${L.length - 1}種類あります</small>` : ''}</span></button>
      <div class="tc-g"><button data-open>${言葉['くわしくボタン']}</button><button class="go" data-order="${d.name}">${言葉['注文ボタン']}</button></div>`
    : `<button class="tc-m" data-open><span class="tc-i">${絵((n.恵み[0] || {})['絵'])}</span><span class="tc-t"><em>${shortPref(town.pref)}の自然</em><strong class="mincho s">${n.まとめ}</strong><span>${n.恵み.map(x => x['見出し']).join('・')}</span></span></button>
      <div class="tc-g"><button data-open>${言葉['くわしくボタン']}</button><button class="go" data-dice>おまかせで次の県へ</button></div>`;
  pop.hidden = false; $('town-screen').style.setProperty('--ch', pop.offsetHeight + 'px');
  if (d) { const pin = DIORAMAS[town.pref].pin; Object.assign(輪.style, { left: pin[0] + '%', top: pin[1] + '%' }); 輪.hidden = false; APP.画面('ボトル：' + town.pref); APP.記録('お酒に出会った', d.name); }
}
[pop, 輪].forEach(x => ['pointerdown', 'pointerup'].forEach(n => x.addEventListener(n, e => e.stopPropagation())));
輪.addEventListener('click', e => { e.stopPropagation(); openSheet(current); });
pop.addEventListener('click', e => {
  e.stopPropagation(); const b = e.target.closest('button'); if (!b || busy) return;
  if (b.dataset.order) { APP.注文(b.dataset.order); setTimeout(() => { openSheet(current); 次の旅先を見せる(); }, 400); }   // 注文画面を閉じると「次の旅先」が見える
  else if ('dice' in b.dataset) おまかせで旅する(); else openSheet(current);
});
function ボトルをしまう() { pop.hidden = 輪.hidden = true; pop.innerHTML = ''; document.body.classList.remove('arrive', 'popped'); $('dio-tilt').classList.remove('slow'); }
function 次の旅先を見せる() { const n = document.querySelector('.tg'); if (n) $('sheet').scrollTop = n.offsetTop - 20; }


// ===== 商品ページ =====
const 線画 = {     // 自然・味わいの絵（data.json の「絵」の名前）
  山: '<path class="f" d="M4 52 24 16l10 17 7-10 19 29z"/><path d="m17 29 7 5 6-6"/>',
  水: '<path class="f" d="M32 6c10 14 18 22 18 33a18 18 0 0 1-36 0c0-11 8-19 18-33z"/><path d="M23 40a9 9 0 0 0 9 9"/>',
  川: '<path d="M22 6c-10 12 12 18 2 30S14 50 18 58M42 6c-8 12 12 18 4 30s-6 14-2 22M32 10c-8 12 11 17 2 28s-6 12-3 18"/>',
  米: '<path d="M32 58V24M32 48c-8 0-13-5-14-12M32 48c8 0 13-5 14-12"/><path class="f" d="M32 24c-5-5-5-11 0-17 5 6 5 12 0 17zM18 36c-6-2-9-7-8-14 7 2 9 8 8 14zM46 36c6-2 9-7 8-14-7 2-9 8-8 14z"/>',
  田んぼ: '<path class="f" d="M6 28h52v28H6z"/><path d="M6 38h52M6 47h52M24 28 16 56M40 28l8 28M14 20v-8M10 14l4 4 4-4M32 20v-8M28 14l4 4 4-4M50 20v-8M46 14l4 4 4-4"/>',
  森: '<path class="f" d="M22 6 8 30h7L5 46h34L29 30h7zM44 20l-6 10 6 16h15l-8-13h5z"/><path d="M22 46v12M48 46v12"/>',
  海: '<path d="M6 24c9-9 17-9 26 0s17 9 26 0M6 38c9-9 17-9 26 0s17 9 26 0M6 52c9-9 17-9 26 0s17 9 26 0"/>',
  雪: '<path d="M32 6v52M9 19l46 26M55 19 9 45M26 10l6 6 6-6M26 54l6-6 6 6M10 27l8-3-2-8M54 37l-8 3 2 8M54 27l-8-3 2-8M10 37l8 3-2 8"/>',
  太陽: '<circle class="f" cx="32" cy="32" r="13"/><path d="M32 5v8M32 51v8M5 32h8M51 32h8M13 13l6 6M45 45l6 6M51 13l-6 6M19 45l-6 6"/>',
  蔵: '<path class="f" d="M4 28 32 10l28 18v5H4z"/><path d="M10 33v23h44V33M25 56V42h14v14"/><circle cx="32" cy="24" r="4"/>',
  泡: '<circle class="f" cx="24" cy="40" r="14"/><circle class="f" cx="46" cy="26" r="9"/><circle cx="27" cy="13" r="5"/><circle cx="48" cy="48" r="5"/>',
  果実: '<path class="f" d="M32 16c4 10 16 14 16 27a16 16 0 0 1-32 0c0-13 12-17 16-27z"/><path d="M32 16c0-5 2-8 6-10M34 12c6 2 10 0 12-4"/>',
  流れ: '<path d="M6 22c9-8 17-8 26 0s17 8 26 0M6 34c9-8 17-8 26 0s17 8 26 0M6 46c9-8 17-8 26 0s17 8 26 0"/>',
  樽: '<path class="f" d="M18 8h28q8 24 0 48H18q-8-24 0-48z"/><path d="M15 18h34M15 46h34M27 8q-4 24 0 48M37 8q4 24 0 48"/>',
  キレ: '<path class="f" d="M36 5 14 36h16l-4 23 24-33H33z"/>',
  若葉: '<path class="f" d="M10 54C6 26 24 8 56 8c0 32-18 50-46 46z"/><path d="M10 54 42 22M24 40V26M31 33h13"/>',
  花: '<g class="f"><circle cx="32" cy="18" r="10"/><circle cx="46" cy="29" r="10"/><circle cx="41" cy="45" r="10"/><circle cx="23" cy="45" r="10"/><circle cx="18" cy="29" r="10"/></g><circle cx="32" cy="33" r="5"/>',
  すだち: '<circle class="f" cx="32" cy="34" r="22"/><circle cx="32" cy="34" r="16"/><path d="M32 18v32M18 26l28 16M46 26 18 42M32 12c1-5 5-7 10-7"/>',
  蜂蜜: '<path class="f" d="M32 40c6 8 8 11 8 14a8 8 0 0 1-16 0c0-3 2-6 8-14z"/><path d="M20 8h24l5 12-5 12H20l-5-12zM17 16h30M17 24h30"/>',
  冷酒: '<path class="f" d="M14 24h26l-3 30q0 4-4 4H21q-4 0-4-4z"/><path d="M16 36c6-4 11 4 22 0M50 6v18M42 10l16 10M58 10 42 20"/>',
  お燗: '<path class="f" d="M18 24h10v8c0 5 9 8 9 18v4q0 4-4 4H13q-4 0-4-4v-4c0-10 9-13 9-18z"/><path d="M16 24h14M20 17c-4-5 4-6 0-12M28 17c-4-5 4-6 0-12M42 42h16l-2 12q0 4-4 4h-4q-4 0-4-4z"/>',
  常温: '<path class="f" d="M12 26h40l-5 24q-1 6-7 6H24q-6 0-7-6z"/><path d="M15 36h34M24 56v4h16v-4"/>',
  ソーダ割り: '<path class="f" d="M18 10h28l-4 46q0 3-4 3H26q-4 0-4-3z"/><path d="M20 24h24"/><circle cx="28" cy="34" r="2.500"/><circle cx="36" cy="42" r="2.500"/><circle cx="29" cy="49" r="2.500"/>',
  ワイン: '<path class="f" d="M20 6h24c3 16 0 28-12 28S17 22 20 6z"/><path d="M19 18h26M32 34v22M22 57h20"/>',
  ジョッキ: '<path class="f" d="M12 22h30v34H12z"/><path d="M42 28h8q4 0 4 4v12q0 4-4 4h-8M12 22c-6-6 2-13 7-9 3-7 13-7 15 0 7-3 12 4 8 9M22 31v16M32 31v16"/>',
  ロック: '<path class="f" d="M12 16h40l-4 36q0 5-5 5H21q-5 0-5-5z"/><path d="m24 30 12-4 8 8-3 12-13 3-7-8zM24 30l9 7 11-3M33 37l-5 12"/>'
};
const 絵 = n => `<svg viewBox="0 0 64 64" aria-hidden="true">${線画[n] || 線画.水}</svg>`;
// 自然の説明は県ごと（nature-data.js）。お店で変えた県だけ data.json の「県の自然」を使う
const 県の自然 = p => { const n = APP.設定().自然[p] || NATURE[p] || {}; return { まとめ: n['まとめ'] || '', 恵み: (n['恵み'] || []).filter(x => x['見出し']) }; };
const 所 = v => Math.max(0, Math.min(1, (v - 1) / 4)) * 100;
function sakeHTML(d, first) {
  const p = d.name.split(/\s+/), main = p[0], sub = p.slice(1).join(' '), town = DIORAMAS[d.pref], img = d.scene || (town && town.img) || '';
  const nat = 県の自然(d.pref), f = APP.料理().filter((_, i) => d.food[i] === 3);
  return `<section class="sk">
    <div class="sk-hero">${img ? `<img class="sk-bg" src="${img}" alt="">` : ''}
      <p class="sk-for">${first ? (d.score ? `<b>${言葉['ボトルの上']}</b>` : `${d.pref}の1杯`) : `${d.pref}の、もう1杯`}</p>
      <div class="sk-btl">${APP.瓶(d, Math.round(Math.min(330, innerHeight * .4)))}</div></div>
    <h2 class="sk-name mincho${main.length > 7 ? ' long' : ''}">${main}${sub ? `<small>${sub}</small>` : ''}</h2>
    <p class="sk-from">${[d.pref, d.kura, d.grade || d.genre].filter(Boolean).join('｜')}</p>
    <p class="sk-catch mincho">${d.catch}</p><p class="sk-desc">${d.desc}</p>
    <div class="sk-nat" data-part="自然">${img ? `<img src="${img}" alt="${d.pref}の景色">` : ''}
      ${nat.恵み.length ? `<h3 class="mincho">${言葉['自然の見出し'].replace(/〇〇|○○/g, shortPref(d.pref))}</h3>${nat.まとめ ? `<p>${nat.まとめ}</p>` : ''}
      <ol>${nat.恵み.map(n => `<li><i>${絵(n['絵'])}</i><div><b>${n['見出し']}</b><span>${n['言葉'] || ''}</span></div></li>`).join('')}<li class="end"><i>${APP.瓶({ ...d, photo: '' }, 62)}</i><div><b>${main}</b><span>この土地で生まれた1杯</span></div></li></ol>`
      : `<h3 class="mincho">${d.pref}は、こんなところ</h3><p>${nat.まとめ || PREF_DESC[d.pref] || ''}</p>`}</div>
    <div data-part="味">${d.taste.length || d.kaori ? '<h3 class="sk-h mincho">どんな味？</h3>' : ''}
      ${d.taste.length ? `<div class="sk-aj">${d.taste.map(a => `<div><i>${絵(a['絵'])}</i><small>${a['見出し'] || ''}</small><b>${a['言葉']}</b></div>`).join('')}</div>` : ''}
      <div class="sk-mt"><span>穏やか</span><div><i style="left:${所(d.kaori)}%"></i></div><span>華やか</span><span>甘口</span><div><i style="left:${所(d.karakuchi)}%"></i></div><span>辛口</span></div></div>
    ${APP.設定().楽しみ方 && (d.how || f.length) ? `<div class="sk-how" data-part="飲み方"><h3 class="sk-h mincho">おいしい楽しみ方</h3>
      ${d.how ? `<div class="sk-row"><i>${絵(d.how['絵'])}</i><div><small>飲み方</small><b>${d.how['名前']}</b><span>${d.how['説明'] || ''}</span></div></div>` : ''}
      ${f.length ? `<div class="sk-row"><i><svg viewBox="0 0 64 64" aria-hidden="true"><path class="f" d="M6 34h52c0 13-10 22-26 22S6 47 6 34z"/><path d="M14 34c2-10 10-14 18-14s16 4 18 14M44 6 30 22M54 9 37 22"/></svg></i><div><small>よく合う料理</small><b>${f.map(x => x.note || x.name).join('・')}</b></div></div>` : ''}</div>` : ''}
    ${d.quiz.length ? `<div data-part="豆知識"><h3 class="sk-h mincho">タップで豆知識</h3><div class="sk-qz">${d.quiz.map(q => `<button aria-expanded="false" data-q><b>${q['問い']}</b><em>答えを見る</em><span><u>${q['答え']}</u></span></button>`).join('')}</div></div>` : ''}
    ${first ? '' : `<button class="bt-order" data-order="${d.name}">${言葉['注文ボタン']}</button>`}
  </section>`;
}
// お酒のない県の紹介（自然と街のこと）
function 県HTML(pref) {
  const n = 県の自然(pref), img = (DIORAMAS[pref] || {}).img;
  return `<section class="sk"><div class="sk-nat solo">${img ? `<img src="${img}" alt="${pref}の景色">` : ''}<h3 class="mincho">${pref}は、こんなところ</h3><p>${n.まとめ}</p>
    <ol>${n.恵み.map(x => `<li><i>${絵(x['絵'])}</i><div><b>${x['見出し']}</b><span>${x['言葉'] || ''}</span></div></li>`).join('')}</ol><p class="sk-town">${PREF_DESC[pref] || ''}</p></div>
    <div class="sk-go"><button class="bt-order" data-dice>おまかせで次の県へ</button><button class="bt-quiz" data-map>地図にもどる</button></div></section>`;
}
function nextHTML(ない) {
  const left = APP.県の順().filter(x => !visited.has(x.pref)), last = left.length === 1, 診断 = APP.診断した();
  const head = ない && left.length ? `<h3 class="mincho">お店の1杯がある県</h3><p>金色の県では、注文できる1杯に出会えます</p>` : !left.length ? `<h3 class="mincho">${産地.length}県すべて制覇！</h3><p>${APP.設定().店名}の1杯の産地を、全部旅しました</p>`
    : `<h3 class="mincho">次の旅先はこちら</h3><p>${last ? 'あと1県で、全部制覇です！' : '2杯目は、どの産地へ？ どんな1杯かは、着いてから'}</p>`;
  return `<section class="tg">${診断 ? '' : '<button class="bt-quiz" data-quiz>質問に答えて、オススメを見る</button>'}${head}${left.slice(0, 2).map((x, i) => `<button class="tg-c" data-next="${x.pref}"><svg aria-hidden="true"><path d="${PREF_SHAPES[x.pref]}" fill="#d6ab55"/></svg>
    <span>${診断 && !i && !last ? '<small>次のオススメ</small>' : ''}<b>${x.pref}</b></span><em>旅に出る</em></button>`).join('')}
    <button class="tg-top" data-home>TOPにもどる</button><p class="disclaimer">お酒は20歳になってから。</p></section>`;
}
const bar = document.createElement('div'); bar.id = 'sk-bar'; $('sheet').appendChild(bar);
openSheet = function (t) {
  clearTimeout(autoT); clearTimeout(zoomT);
  $('town-hint').style.display = 'none';
  const L = APP.お酒(t.pref);
  $('sheet-body').innerHTML = L.length ? L.map((d, i) => sakeHTML(d, i === 0)).join('') + nextHTML() : 県HTML(t.pref) + nextHTML(true);
  bar.hidden = !L.length; bar.innerHTML = !L.length ? '' : `<button class="bt-order" data-order="${L[0].name}">${言葉['注文ボタン']}</button>`;
  $('sheet-body').querySelectorAll('.tg-c svg').forEach(s => { const b = s.firstElementChild.getBBox(); s.setAttribute('viewBox', [b.x, b.y, b.width, b.height].join(' ')); });
  $('sheet').classList.add('m-sake', 'show'); $('sheet-bg').classList.add('show'); $('sheet').scrollTop = 0;
  APP.画面((L.length ? 'お酒の紹介：' : '県の紹介：') + t.pref);
};
const closeSheet0 = closeSheet;
closeSheet = function () { closeSheet0(); $('town-hint').style.display = ''; };
$('sheet').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.order) { APP.注文(b.dataset.order); setTimeout(次の旅先を見せる, 400); }   // 注文画面を閉じると「次の旅先」が見える
  else if (b.dataset.next) { APP.記録('次の旅先へ', b.dataset.next); 旅に出る(b.dataset.next); }
  else if ('q' in b.dataset) { const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); if (on) APP.記録('豆知識を見た', b.querySelector('b').textContent); }
  else if ('dice' in b.dataset) おまかせで旅する();
  else if ('map' in b.dataset) { if (!busy) 地図を開く(); }
  else if ('quiz' in b.dataset) APP.好みで選ぶ();
  else if ('home' in b.dataset) APP.TOPへ();
});
const backToMap0 = backToMap;
$('back-btn').removeEventListener('click', backToMap0);
$('back-btn').addEventListener('click', () => { if (!busy) 地図を開く(); });
$('sheet-close').removeEventListener('click', closeSheet0); $('sheet-close').addEventListener('click', closeSheet);
$('sheet-bg').removeEventListener('click', closeSheet0); $('sheet-bg').addEventListener('click', closeSheet);
$('map-help').addEventListener('click', () => APP.好みで選ぶ());
$('to-top').addEventListener('click', () => { if (!busy) APP.TOPへ(); });
addEventListener('resize', () => { if (!busy && !$('map-screen').classList.contains('hidden')) drawNames(); });
// 街の絵を先に読んでおく
産地.forEach(p => { const d = DIORAMAS[p]; if (d && d.img) { const i = new Image(); i.src = d.img; } });
見出し(false); drawNames();
addEventListener('load', () => parent.地図ができた(window));
