/* ===== look.js の中身（index.html だけで動くように、ここに入れています） ===== */
// =============================================================
//  季節（春夏秋冬）と夜：ジオラマの写真そのものを描き変える
//   ・木を見つけて色を変える（春＝桜、夏＝濃い緑、秋＝紅葉、冬＝雪化粧）
//   ・夜は全体を暗くして、窓・提灯・街灯から温かい光がにじむように
//   ・花びらや葉は木から、雪は空から、ジオラマの中だけに舞う
//   ・夜空には月と星、ときどき花火（水面と街に光が映る）
// =============================================================
const LookFX = (() => {
  const S = 1024, N = S * S;
  const SEASON_JP = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
  const state = { season: seasonOfMonth(), night: false, key: '', info: null, cache: {}, raf: 0, fwTimer: 0, parts: [], fireworks: [], flash: null };

  function seasonOfMonth(m = new Date().getMonth() + 1) {
    return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
  }
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // 3回の箱ぼかし ≒ ガウスぼかし（Float32 のまま計算）
  function blur(src, sigma) {
    const w = Math.sqrt(4 * sigma * sigma + 1), r = Math.max(1, Math.round((w - 1) / 2));
    let a = Float32Array.from(src), b = new Float32Array(N);
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < S; y++) {               // 横
        const o = y * S; let acc = 0;
        for (let x = -r; x <= r; x++) acc += a[o + Math.min(S - 1, Math.max(0, x))];
        for (let x = 0; x < S; x++) {
          b[o + x] = acc / (2 * r + 1);
          acc += a[o + Math.min(S - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < S; x++) {               // 縦
        let acc = 0;
        for (let y = -r; y <= r; y++) acc += b[Math.min(S - 1, Math.max(0, y)) * S + x];
        for (let y = 0; y < S; y++) {
          a[y * S + x] = acc / (2 * r + 1);
          acc += b[Math.min(S - 1, y + r + 1) * S + x] - b[Math.max(0, y - r) * S + x];
        }
      }
    }
    return a;
  }
  function noiseField(cell, seed) {
    const r = rng(seed), n = Math.ceil(S / cell) + 2, g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = r();
    const out = new Float32Array(N);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = x / cell, fy = y / cell, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[iy * n + ix], b = g[iy * n + ix + 1], c = g[(iy + 1) * n + ix], d = g[(iy + 1) * n + ix + 1];
      out[y * S + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
    }
    return out;
  }

  // 画像ごとに一度だけ：色・木・道・壁などを調べる
  function analyze(img) {
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, S, S);
    const d = ctx.getImageData(0, 0, S, S).data;      // 読めない環境ではここで失敗 → 呼び出し側で元の表示に
    const h = new Float32Array(N), s = new Float32Array(N), v = new Float32Array(N), al = new Uint8Array(N), lum = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), dd = mx - mn + 1e-6;
      let hh = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; hh *= 60; if (hh < 0) hh += 360;
      h[i] = hh; s[i] = dd / (mx + 1e-6); v[i] = mx; lum[i] = (r + g + b) / 3; al[i] = d[i * 4 + 3] > 128 ? 1 : 0;
    }
    // 台座の上面（石垣は除く）
    const top = new Uint8Array(N);
    for (let x = 0; x < S; x++) {
      let yb = -1; for (let y = S - 1; y >= 0; y--) if (al[y * S + x]) { yb = y; break; }
      for (let y = 0; y < yb - 0.12 * S; y++) if (al[y * S + x]) top[y * S + x] = 1;
    }
    const folRaw = new Float32Array(N);
    for (let i = 0; i < N; i++) folRaw[i] = (h[i] > 55 && h[i] < 170 && s[i] > .22 && v[i] > .12 && al[i]) ? 1 : 0;
    const fol = blur(folRaw, 1.2);
    const n1 = noiseField(26, 1), n2 = noiseField(9, 2);
    // 葉・花びらの出発点（木の上）
    const r = rng(9), leafPts = [];
    for (let k = 0; k < 6000 && leafPts.length < 600; k++) { const i = (r() * N) | 0; if (folRaw[i] && top[i]) leafPts.push([i % S, (i / S) | 0, n1[i]]); }
    return { d, h, s, v, al, lum, top, folRaw, fol, n1, n2, leafPts };
  }

  function seasonPixels(info, kind) {
    const { d, s, v, al, lum, fol, n1, n2 } = info, out = new Float32Array(N * 3);
    let up = null;
    if (kind === 'winter') {
      const gy = new Float32Array(N);
      for (let i = S; i < N; i++) gy[i] = -(v[i] - v[i - S]);
      up = blur(gy, 1);
    }
    for (let i = 0; i < N; i++) {
      let r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255; const L = lum[i], f = fol[i];
      const mix = (tr, tg, tb, w) => { const k = .45 + L * 1.1; r += (tr * k - r) * w; g += (tg * k - g) * w; b += (tb * k - b) * w; };
      if (kind === 'spring') {
        const sak = Math.min(1, Math.max(0, (n1[i] - .45) * 4));
        mix(1, .78, .86, f * .85 * sak); mix(.62, .88, .45, f * .35 * (1 - sak));
      } else if (kind === 'summer') {
        mix(.2, .62, .25, f * .35);
        r = (r - .5) * 1.08 + .52; g = (g - .5) * 1.08 + .52; b = (b - .5) * 1.08 + .52;
      } else if (kind === 'autumn') {
        const m = n1[i] * .7 + n2[i] * .3, w = f * .85 * Math.min(1, Math.max(.4, n2[i] * 1.6));
        if (m < .4) mix(.95, .32, .15, w); else if (m < .65) mix(1, .58, .15, w); else mix(1, .82, .25, w);
      } else if (kind === 'winter') {
        const gr = (r + g + b) / 3; r = r * .55 + gr * .45; g = g * .55 + gr * .45; b = b * .55 + gr * .45;
        let sn = (s[i] < .35 ? Math.min(1, Math.max(0, (v[i] - .45) * 2.2)) : 0) + f * .55 + Math.min(1, Math.max(0, up[i] * 8)) * .4;
        sn = Math.min(.92, Math.max(0, sn * (.55 + n2[i] * .6))) * al[i];
        r = (r + (.93 - r) * sn) * .96; g = (g + (.95 - g) * sn) * .98; b = (b + (1 - b) * sn) * 1.04;
      }
      out[i * 3] = r; out[i * 3 + 1] = g; out[i * 3 + 2] = b;
    }
    return out;
  }

  function nightPixels(info, rgb) {
    const { h, s, v, top, folRaw } = info, r = rng(3);
    const warmRaw = new Float32Array(N), win = new Float32Array(N), lamp = new Float32Array(N);
    const walls = [], roads = [];
    for (let i = 0; i < N; i++) {
      if (!top[i]) continue;
      if ((h[i] < 45 || h[i] > 335) && s[i] > .5 && v[i] > .45) warmRaw[i] = 1;
      if (!folRaw[i] && s[i] < .16 && v[i] > .6) walls.push(i);
      if (!folRaw[i] && s[i] < .1 && v[i] > .32 && v[i] < .7) roads.push(i);
    }
    // 大きな暖色のかたまり（紅葉の木など）は光らせない
    const dens = blur(warmRaw, 10), warm = new Float32Array(N);
    for (let i = 0; i < N; i++) warm[i] = warmRaw[i] && dens[i] < .3 ? 1 : 0;
    for (let k = 0; k < 520 && walls.length; k++) {
      const i = walls[(r() * walls.length) | 0], x = i % S, y = (i / S) | 0, val = .6 + r() * .4;
      for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 2; dx++) if (y + dy < S && x + dx < S) win[(y + dy) * S + x + dx] = val;
    }
    for (let k = 0; k < 70 && roads.length; k++) lamp[roads[(r() * roads.length) | 0]] = 1;
    const lampSharp = blur(lamp, 1.2), pools = blur(lamp, 9);
    const spark = new Float32Array(N);
    for (let i = 0; i < N; i++) spark[i] = win[i] + warm[i] + lampSharp[i] * 12;
    const h1 = blur(spark, 14), h2 = blur(spark, 45);
    const out = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const R = rgb[i * 3], G = rgb[i * 3 + 1], B = rgb[i * 3 + 2], L = (R + G + B) / 3;
      const pool = pools[i] * 60, haze = top[i] ? Math.min(1.2, h1[i] * 3.5 + h2[i] * 9 + pool) : 0, sp = Math.min(1, spark[i]);
      out[i * 3] = R * .24 + L * .04 + haze * .46 + L * pool * .9 + sp;
      out[i * 3 + 1] = G * .28 + L * .05 + haze * .29 + L * pool * .63 + sp * .84;
      out[i * 3 + 2] = B * .46 + L * .09 + haze * .13 + L * pool * .36 + sp * .55;
    }
    return out;
  }

  function toCanvas(info, rgb) {
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const ctx = cv.getContext('2d'), id = ctx.createImageData(S, S);
    for (let i = 0; i < N; i++) {
      id.data[i * 4] = Math.min(255, rgb[i * 3] * 255); id.data[i * 4 + 1] = Math.min(255, rgb[i * 3 + 1] * 255);
      id.data[i * 4 + 2] = Math.min(255, rgb[i * 3 + 2] * 255); id.data[i * 4 + 3] = info.d[i * 4 + 3];
    }
    ctx.putImageData(id, 0, 0); return cv;
  }

  function getLook(season, night) {
    const id = season + (night ? '-night' : '');
    if (!state.cache[id]) {
      const sp = state.cache['px-' + season] || (state.cache['px-' + season] = seasonPixels(state.info, season));
      state.cache[id] = toCanvas(state.info, night ? nightPixels(state.info, sp) : sp);
    }
    return state.cache[id];
  }

  /* ---- 描画 ---- */
  function render() {
    const scene = $('dio-scene'), img = $('dio-img'), dio = $('diorama');
    dio.dataset.season = state.season; dio.classList.toggle('night', state.night); dio.classList.toggle('day', !state.night);
    document.querySelectorAll('#dio-modes [data-season]').forEach(b => b.classList.toggle('on', b.dataset.season === state.season));
    const nb = document.querySelector('#dio-modes [data-act="night"]'); if (nb) nb.innerHTML = state.night ? '☀<small>朝へ</small>' : '🌙<small>夜へ</small>';
    if (!state.info) { scene.style.opacity = 0; img.style.opacity = 1; dio.classList.add('fallback'); return; }
    dio.classList.remove('fallback');
    const cv = getLook(state.season, state.night), ctx = scene.getContext('2d');
    ctx.clearRect(0, 0, S, S); ctx.drawImage(cv, 0, 0);
    scene.style.opacity = 1; img.style.opacity = 0;
    if (typeof startWater === 'function') startWater(state.key, cv);
    startParticles(); setupSky();
  }

  function load(img, key) {
    stop(); state.key = key; state.cache = {}; state.info = null;
    state.night = false;                    // 県に着いたときは、いつも朝（夜はボタンで選んだときだけ）
    // 元の絵は見せずに、季節の色を作ってから表示する（緑→秋色に変わる途中を見せない）
    const scene = $('dio-scene'); scene.style.opacity = 0; img.style.opacity = 0;
    setTimeout(() => {                      // 画面の切り替えを先に見せてから計算する
      try { state.info = analyze(img); } catch (e) { state.info = null; }
      render();
    }, 60);
  }

  /* ---- ジオラマの中だけに舞う：花びら・葉・雪・ホタル ---- */
  function startParticles() {
    cancelAnimationFrame(state.raf);
    const cv = $('dio-part'), ctx = cv.getContext('2d'), img = $('dio-img'), info = state.info;
    ctx.clearRect(0, 0, S, S);
    const R = Math.random, season = state.season, night = state.night;
    const pts = info ? info.leafPts : [];
    const pick = cond => { for (let k = 0; k < 30; k++) { const p = pts[(R() * pts.length) | 0]; if (p && (!cond || cond(p))) return p; } return pts[0] || [S / 2, S / 3, .5]; };
    const make = () => {
      if (season === 'winter') return { x: R() * S, y: -20 - R() * S * .3, vx: (R() - .5) * .4, vy: .7 + R() * .9, r: 1.2 + R() * 2.6, life: 0, max: 900, kind: 'snow' };
      if (season === 'summer' && night) { const p = pick(); return { x: p[0], y: p[1], vx: 0, vy: 0, r: 2.2, life: 0, max: 300 + R() * 300, kind: 'firefly', ph: R() * 6 }; }
      if (season === 'summer') return null;
      const p = season === 'spring' ? pick(q => q[2] > .5) : pick();
      return { x: p[0], y: p[1], vx: (R() - .3) * .6, vy: .35 + R() * .5, r: 3 + R() * 2.5, life: 0, max: 160 + R() * 200, kind: season, rot: R() * 6, vr: (R() - .5) * .15,
        col: season === 'spring' ? ['#FFD3E0', '#FFC2D4', '#FFE6EE'][(R() * 3) | 0] : ['#D9572B', '#E58A2B', '#C9402F', '#E2B13C'][(R() * 4) | 0] };
    };
    const count = season === 'winter' ? 140 : season === 'summer' ? (night ? 40 : 0) : 46;
    state.parts = []; for (let i = 0; i < count; i++) { const p = make(); if (p) { p.life = (R() * p.max) | 0; if (p.kind === 'snow') p.y = R() * S; state.parts.push(p); } }
    let last = 0;
    const frame = t => {
      state.raf = requestAnimationFrame(frame);
      if (t - last < 33) return; last = t;
      ctx.clearRect(0, 0, S, S);
      for (let i = 0; i < state.parts.length; i++) {
        const p = state.parts[i]; p.life++;
        if (p.kind === 'firefly') { p.x += Math.sin(t / 900 + p.ph) * .5; p.y += Math.cos(t / 1300 + p.ph) * .35; }
        else { p.x += p.vx + Math.sin((p.life + i * 13) / 30) * .35; p.y += p.vy; }
        if (p.rot !== undefined) p.rot += p.vr;
        if (p.life > p.max || p.y > S) { state.parts[i] = make() || p; continue; }
        const fade = Math.min(1, p.life / 25, (p.max - p.life) / 40);
        if (p.kind === 'snow') { ctx.fillStyle = `rgba(255,255,255,${.85 * fade})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
        else if (p.kind === 'firefly') {
          const a = (.5 + .5 * Math.sin(t / 280 + p.ph)) * fade, g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
          g.addColorStop(0, `rgba(230,255,140,${a})`); g.addColorStop(1, 'rgba(230,255,140,0)'); ctx.fillStyle = g; ctx.fillRect(p.x - 10, p.y - 10, 20, 20);
        } else {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = fade * .95; ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * .55, 0, 0, 7); ctx.fill(); ctx.restore();
        }
      }
      // ジオラマの形の中だけに見せる
      ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(img, 0, 0, S, S); ctx.globalCompositeOperation = 'source-over';
      drawFireworks(t);
    };
    state.raf = requestAnimationFrame(frame);
  }

  /* ---- 夜空：月・星・花火 ---- */
  function setupSky() {
    clearTimeout(state.fwTimer); state.fireworks = [];
    const sky = $('dio-sky'); sky.innerHTML = '';
    const fw = $('dio-fireworks');
    // 表示サイズどおりの比率で描く（引き伸ばされて楕円にならないように）
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    fw.width = Math.max(1, fw.clientWidth * dpr); fw.height = Math.max(1, fw.clientHeight * dpr);
    fw.getContext('2d').clearRect(0, 0, fw.width, fw.height);
    if (!state.night) return;
    let html = '';
    for (let i = 0; i < 70; i++) html += `<i class="star" style="left:${Math.random() * 100}%;top:${Math.random() * 55}%;animation-delay:-${(Math.random() * 4).toFixed(1)}s;opacity:${(.3 + Math.random() * .7).toFixed(2)}"></i>`;
    const phase = ['full', 'half', 'crescent'][(Math.random() * 3) | 0], left = Math.random() < .5;
    html += `<div class="moon ${phase}" style="${left ? 'left' : 'right'}:${8 + Math.random() * 10}%;top:${6 + Math.random() * 8}%"></div>`;
    sky.innerHTML = html;
    // 花火：夏はよく、ほかの季節はたまに
    const on = state.season === 'summer' || Math.random() < .4;
    if (!on) return;
    const next = () => { launch(); state.fwTimer = setTimeout(next, (state.season === 'summer' ? 1600 : 4500) + Math.random() * 3500); };
    state.fwTimer = setTimeout(next, 900);
  }
  function launch() {
    const fw = $('dio-fireworks'), W = fw.width, H = fw.height;
    const cols = ['#FFD36E', '#FF7A7A', '#8FD3FF', '#C9A2FF', '#9DFFB0', '#FFFFFF'];
    const col = cols[(Math.random() * cols.length) | 0], x = W * (.2 + Math.random() * .6), y = H * (.08 + Math.random() * .22);
    const col2 = cols[(Math.random() * cols.length) | 0], parts = [], R = Math.min(W, H) / 260;
    // 外側と内側の、きれいな丸い輪
    for (const [n, sp, c] of [[64, 2.9 * R, col], [36, 1.6 * R, col2]])
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; parts.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c }); }
    state.fireworks.push({ parts, col, life: 0, rise: 28, sx: x, sy: H * .62, r: R });
    state.flash = { col, t: performance.now() };
  }
  function drawFireworks(t) {
    const fw = $('dio-fireworks'), ctx = fw.getContext('2d');
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, 0, fw.width, fw.height);
    ctx.globalCompositeOperation = 'lighter';
    state.fireworks = state.fireworks.filter(f => f.life < f.rise + 75);
    for (const f of state.fireworks) {
      f.life++;
      if (f.life < f.rise) {                         // 打ち上げ
        const k = f.life / f.rise, y = f.sy + (f.parts[0].y - f.sy) * k;
        ctx.fillStyle = 'rgba(255,230,180,.9)'; ctx.fillRect(f.parts[0].x - 1.5, y, 3, 6); continue;
      }
      const age = f.life - f.rise, a = Math.max(0, 1 - age / 75);
      ctx.globalAlpha = a; ctx.lineCap = 'round';
      for (const p of f.parts) {
        p.px = p.x; p.py = p.y;
        p.x += p.vx; p.y += p.vy; p.vx *= .965; p.vy = p.vy * .965 + (age > 35 ? .02 * f.r : 0);   // しばらくは丸いまま広がり、最後に少し垂れる
        ctx.strokeStyle = p.c; ctx.lineWidth = 2.2 * f.r;
        ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6 * f.r, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
    // 街を一瞬照らす
    const fl = $('dio-flash');
    if (state.flash) {
      const age = (t - state.flash.t) / 1000 - .9;   // 打ち上げのあと
      const a = age < 0 ? 0 : Math.max(0, .5 - age * .6);
      fl.style.background = state.flash.col; fl.style.opacity = a.toFixed(3);
      if (age > 1) state.flash = null;
    } else fl.style.opacity = 0;
  }
  function flashColor() {
    if (!state.flash) return null;
    const age = (performance.now() - state.flash.t) / 1000 - .9;
    return age < 0 || age > 1 ? null : { col: state.flash.col, a: Math.max(0, .45 - age * .45) };
  }

  function stop() { cancelAnimationFrame(state.raf); clearTimeout(state.fwTimer); state.fireworks = []; state.flash = null; }

  function setSeason(sz) { state.season = sz; render(); }
  function toggleNight() { state.night = !state.night; render(); }

  // 遊び方の3コマ目用：春夏秋冬の見本を作る（少しずつ計算して、画面を止めない）
  const previewCache = {};
  function preview(src, cb) {
    if (previewCache[src]) return cb(previewCache[src]);
    const im = new Image();
    im.onload = () => setTimeout(() => {
      let info; try { info = analyze(im); } catch (e) { return; }
      const out = {}, list = ['spring', 'summer', 'autumn', 'winter'];
      const next = i => {
        if (i >= list.length) { previewCache[src] = out; return cb(out); }
        out[list[i]] = toCanvas(info, seasonPixels(info, list[i])).toDataURL('image/webp', .82);
        setTimeout(() => next(i + 1), 30);
      };
      next(0);
    }, 80);
    im.src = src;
  }

  return { load, render, stop, setSeason, toggleNight, flashColor, preview, state, SEASON_JP };
})();

