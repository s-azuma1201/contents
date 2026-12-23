/* =========================================================
   編集ページ（全店舗で共通）
   店舗フォルダの data.json を読み込み、入力欄で変えて、保存用のファイルを作ります。
   このページからGitHubへ直接は書き込みません（ダウンロード → アップロード）。
   ========================================================= */
const $ = id => document.getElementById(id);
const el = (tag, attr = {}, ...kids) => { const e = document.createElement(tag); for (const k in attr){ if (k.startsWith('on')) e[k] = attr[k]; else if (k in e && k !== 'list') e[k] = attr[k]; else e.setAttribute(k, attr[k]); } e.append(...kids.filter(x => x != null)); return e; };
const PREFS = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
const ID = (location.pathname.match(/\/(\d{6})\//) || [])[1] || '店舗';
let D = null, tab = 'お店', cur = 0, view = { 画面:'TOP' }, dirty = false, 結果 = { 気づき:[], 一位:{} }, 控え = null;
const 写真 = {};                       // 新しく選んだ写真  'photo/名前' → { blob, url }

$('root').innerHTML = `
<header><h1 id="ttl">編集ページ</h1><span class="st" id="st" role="status">読み込んでいます…</span><button class="save" id="save" disabled>保存用ファイルを作る</button></header>
<nav role="tablist" id="nav"></nav>
<main><section id="form"></section><aside><div class="phone"><iframe id="pv" title="お客さんのスマホでの見え方"></iframe></div><p>お客さんのスマホでの見え方です。入力すると少しあとに変わります。</p></aside></main>
<dialog id="dlg"></dialog>`;

/* ---------- 見本（右のスマホ） ---------- */
const 写真の場所 = p => 写真[p] ? 写真[p].url : p;
window.編集中 = {
  内容: () => JSON.parse(JSON.stringify(D), (k, v) => typeof v === 'string' && 写真[v] ? 写真[v].url : v),
  見る所: () => view,
  できた: r => { 結果 = r; 知らせる(); }
};
let pvT; const 見本 = (ms = 700) => { clearTimeout(pvT); pvT = setTimeout(() => $('pv').contentWindow.location.replace('index.html?preview=' + Date.now()), ms); };
const 見る = v => { if (JSON.stringify(v) !== JSON.stringify(view)){ view = v; 見本(150); } };
function 変えた(){ dirty = true; $('save').disabled = false; $('st').textContent = '変更があります（まだ保存されていません）'; 見本(); }
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

function 知らせる(){
  const n = $('note'); if (n) n.textContent = 結果.気づき.join('\n');
  document.querySelectorAll('[data-win]').forEach(x => { const c = 結果.一位[x.dataset.win]; x.textContent = c == null ? '' : c ? `1位になる答え方 ${c}通り` : '1位になりません'; x.className = c === 0 ? 'warn' : ''; });
  const w = $('winNote'), s = D['メニュー'][cur]; if (w && s) w.textContent = 結果.一位[s['銘柄']] === 0 ? 'このドリンクは、どの答え方でも1位になりません。お客さんが最初の行き先として出会えないので、「香り」や「甘辛」をほかのドリンクと離すと出やすくなります。' : '';
}

/* ---------- 入力の部品 ---------- */
const br = { 入: s => String(s || '').replace(/<br\s*\/?>/g, '\n'), 出: s => s.replace(/\n/g, '<br>') };
function 文字(o, k, 名, { 長い, 説明, 改行, 後, 名前が } = {}){
  const i = el(長い || 改行 ? 'textarea' : 'input', 長い || 改行 ? { rows:2 } : { type:'text' }); i.value = 改行 ? br.入(o[k]) : (o[k] || '');
  i.oninput = () => { const 前 = o[k]; o[k] = 改行 ? br.出(i.value) : i.value; 後 && 後(o[k], 前); 変えた(); };
  return el('label', { className:'f' }, el('span', {}, 名), i, 説明 ? el('small', {}, 説明) : null);
}
function 選ぶ(o, k, 名, 一覧, 説明, 後){
  const i = el('select', {}, ...(一覧.includes(o[k]) ? [] : [el('option', { value:o[k] || '' }, o[k] || '選んでください')]), ...一覧.map(x => el('option', { value:x }, x || 'おまかせ'))); i.value = o[k] || '';
  i.onchange = () => { o[k] = i.value; 後 && 後(); 変えた(); };
  return el('label', { className:'f' }, el('span', {}, 名), i, 説明 ? el('small', {}, 説明) : null);
}
function 目盛り(o, k, 名, 左, 右, min = 1, max = 5, 単位 = ''){
  const i = el('input', { type:'range', min, max, step:.1 }), n = el('output'); i.value = o[k]; n.textContent = o[k] + 単位;
  i.oninput = () => { o[k] = Number(i.value); n.textContent = o[k] + 単位; 変えた(); };
  return el('label', { className:'f' }, el('span', {}, 名), el('div', { className:'rg' }, 左, i, 右, n));
}
function 画像(o, k, 名, { 大きさ = 900, 消せる, 頭 = 'pic', 説明, 暗い } = {}){
  const box = el('div', { className:'pic' });
  const draw = () => {
    const p = o[k], f = el('input', { type:'file', accept:'image/*' });
    f.onchange = async () => { if (!f.files[0]) return; try { o[k] = await 写真を入れる(f.files[0], 大きさ, 頭); 変えた(); draw(); } catch (e) { alert('この画像は読み込めませんでした。JPG か PNG の画像を選んでください。'); } };
    box.replaceChildren(el('div', { className:'im' + (暗い ? ' dark' : '') }, p ? el('img', { src:写真の場所(p), alt:'' }) : '写真なし'),
      el('div', {}, el('b', {}, 名), 説明 ? el('small', { className:'hint' }, 説明) : null, el('div', { className:'row' }, el('label', {}, f, el('span', { className:'b' }, p ? '画像を変える' : '画像を選ぶ')), 消せる && p ? el('button', { className:'b', type:'button', onclick:() => { o[k] = ''; 変えた(); draw(); } }, '外す') : null)));
  };
  draw(); return box;
}
// 大きすぎる写真は自動で縮めて、軽い形式に変える
async function 写真を入れる(file, max, 頭){
  const u = URL.createObjectURL(file), im = new Image(); im.src = u; await im.decode();
  const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas', { width:Math.round(im.naturalWidth * s), height:Math.round(im.naturalHeight * s) });
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
  const blob = await new Promise(r => c.toBlob(r, 'image/webp', .85)); if (!blob) throw new Error('変換できません');
  const p = `photo/${頭}_${Date.now().toString(36)}.${blob.type === 'image/webp' ? 'webp' : 'png'}`;
  写真[p] = { blob, url:URL.createObjectURL(blob) }; return p;
}

/* ---------- 画面 ---------- */
const 料理名 = () => ((D['質問'][2] || {})['選択肢'] || []).map(o => o['名前']);
// 前の形の data.json でも編集できるように、足りない欄をそろえる
const ジャンル = ' 日本酒 焼酎 ワイン ビール ウイスキー 梅酒・果実酒 サワー・カクテル ノンアルコール'.split(' '), 自然の絵 = '山 水 川 米 田んぼ 森 海 雪 太陽 果実 蔵'.split(' '), 味の絵 = '果実 花 若葉 すだち 米 蜂蜜 泡 流れ 樽 キレ'.split(' '), 飲み方の絵 = '冷酒 常温 お燗 ロック ソーダ割り ワイン ジョッキ'.split(' ');
function そろえる(s){
  const n = (k, v) => { if (s[k] == null) s[k] = v; }; n('ジャンル', ''); n('作り手', s['蔵'] || ''); n('種類', s['特定名称'] || ''); ['蔵', '特定名称', '自然のひとこと', '自然の恵み'].forEach(k => delete s[k]); n('景色', ''); n('味わい', []); n('飲み方', { 絵:'冷酒', 名前:'', 説明:'' });
  if (!Array.isArray(s['豆知識'])) s['豆知識'] = s['豆知識'] ? [{ 問い:'この1杯の豆知識', 答え:s['豆知識'] }] : [];
  while (s['味わい'].length < 3) s['味わい'].push({ 見出し:['香り', '味', '余韻'][s['味わい'].length], 絵:['果実', '米', '流れ'][s['味わい'].length], 言葉:'' });
  while (s['豆知識'].length < 3) s['豆知識'].push({ 問い:'', 答え:'' });
}
// 前の形（「日本酒」）の data.json を、いまの形（「メニュー」）に直す
function 今の形に(d){ const t = d['お店']; const S = t; if (!t['TOPの入口']) t['TOPの入口'] = [
    { 切り替えボタン:'気分・好み', 小さい説明:S['好みのボタンの説明'] || '', 見出し:S['好みのボタン'] || '気分・好みで選ぶ', 色をつける言葉:'', 説明:'質問に答えるだけで、<br>あなたに合う1杯が見つかります', ボタン:'診断をはじめる', 画像:S['好みの画像'] || S['TOPの写真'] || '' },
    { 切り替えボタン:'日本地図', 小さい説明:S['地図のボタンの説明'] || '', 見出し:S['地図のボタン'] || '日本地図から選ぶ', 色をつける言葉:'', 説明:'行きたい県をタップすると、<br>街の景色とお店の1杯が見られます', ボタン:'地図を見る', 画像:S['地図の画像'] || '' }]; t['TOPの見せ方'] ||= '店名と画像'; t['切り替えの案内'] ??= '遊び方は2つ。押すと切り替わります'; ['TOPの写真', '3つの流れ', '好みのボタン', '好みのボタンの説明', '好みの画像', '地図のボタン', '地図のボタンの説明', '地図の画像'].forEach(k => delete t[k]); if (d['メニュー']) return d; const o = {}; for (const k in d) if (k === '日本酒') o['メニュー'] = d[k].map(s => ({ ジャンル:'日本酒', ...s })); else o[k] = d[k]; return o; }
function お酒のくわしい欄(s){
  const on = (部分, ...kids) => { const b = el('div', {}, ...kids); ['focusin', 'pointerdown'].forEach(n => b.addEventListener(n, () => 見る({ 画面:'お酒', 産地:s['産地'], 所:部分 }))); return b; };
  return [
    el('p', { className:'hint' }, `自然の説明は、産地（${s['産地']}）に合わせて自動で出ます。変えたいときは「県の自然」で変えられます`),
    on('味', el('h3', {}, '3つの味の絵'), ...s['味わい'].map(o => el('div', { className:'two' }, 選ぶ(o, '絵', `${o['見出し']}の絵`, 味の絵), 文字(o, '言葉', `${o['見出し']}の言葉`)))),
    on('飲み方', el('h3', {}, '飲み方（設定で「見せる」にしたときだけ出ます）'), el('div', { className:'two' }, 選ぶ(s['飲み方'], '絵', '絵', 飲み方の絵), 文字(s['飲み方'], '名前', '飲み方', { 説明:'例：冷やして' })), 文字(s['飲み方'], '説明', 'ひとこと説明')),
    on('豆知識', el('h3', {}, 'タップで開く豆知識'), el('p', { className:'hint' }, '問いと答えの両方が入っているものだけ出ます'), ...s['豆知識'].map((o, i) => el('div', { className:'op' }, 文字(o, '問い', `問い ${i + 1}`), 文字(o, '答え', '答え', { 長い:true }))))];
}
const TABS = {
  'お店'(){
    見る({ 画面:'TOP' }); const S = D['お店'];
    return [el('h2', {}, 'TOP画面'), el('p', { className:'hint' }, 'お客さんが最初に見る画面です'),
      文字(S, '店名', '店名', { 説明:'長い名前は自動で小さくなります' }), 文字(S, 'キャッチ', 'キャッチコピー'), 画像(S, 'ロゴ', 'ロゴ', { 大きさ:700, 頭:'logo', 暗い:true, 説明:'背景が透明な画像がきれいです' }),
      選ぶ(S, 'TOPの見せ方', 'TOPの見せ方', ['店名と画像', '画像だけ'], '「画像だけ」にすると、店名とキャッチコピーを消して、画像を上から大きく見せます。店名入りの画像を作ったときに選んでください'),
      文字(S, '切り替えの案内', '切り替えボタンの上の案内'),
      ...S['TOPの入口'].map((e, i) => { const b = el('div', {}, el('h3', {}, `${i + 1}つ目：${i ? '日本地図へ進む' : '質問の診断へ進む'}`),
        画像(e, '画像', '画像', { 大きさ:1600, 頭:'top' + (i + 1), 消せる:true, 説明:`縦長（横1200×縦1600くらい）がおすすめです。入れないときは${i ? '、産地が金色の日本地図' : '街の絵'}が出ます` }),
        i ? null : 選ぶ(S, 'TOPの街', '街の絵（画像を入れないとき）', ['', ...PREFS], 'おまかせなら、1つ目のドリンクの産地が出ます'),
        文字(e, '切り替えボタン', '下の切り替えボタン', { 説明:'7文字くらいまでがきれいです' }), 文字(e, '小さい説明', '見出しの上の小さい説明'),
        el('div', { className:'two' }, 文字(e, '見出し', '見出し', { 改行:true }), 文字(e, '色をつける言葉', '見出しで色をつける言葉', { 説明:'見出しと同じ言葉を入れてください' })), 文字(e, '説明', '説明', { 改行:true }), 文字(e, 'ボタン', '大きいボタンの言葉'));
        ['focusin', 'pointerdown'].forEach(n => b.addEventListener(n, () => 見る({ 画面:'TOP', 番号:i }))); return b; })];
  },
  'ドリンク'(){
    const L = D['メニュー']; cur = Math.min(cur, L.length - 1); const s = L[cur]; そろえる(s);
    見る({ 画面:'お酒', 産地:s['産地'] });
    const 動かす = d => { [L[cur], L[cur + d]] = [L[cur + d], L[cur]]; cur += d; 変えた(); 描く(); };
    const 新しい = 元 => { const n = JSON.parse(JSON.stringify(元)); L.push(n); cur = L.length - 1; 変えた(); 描く(); };
    return [el('h2', {}, `ドリンク（${L.length}種類）`), el('p', { className:'hint' }, '変えたいドリンクを選んでください'), el('div', { className:'note', id:'note' }),
      el('ul', { className:'list' }, ...L.map((x, i) => { const w = el('i'); w.dataset.win = x['銘柄']; return el('li', {}, el('button', { className:'it', type:'button', 'aria-current':i === cur, onclick:() => { cur = i; 描く(); } }, el('b', {}, x['銘柄'] || '（名前なし）'), el('i', {}, x['産地'] || '産地なし'), w)); })),
      el('div', { className:'row' }, el('button', { className:'b main', type:'button', onclick:() => 新しい({ 銘柄:'新しいドリンク', 産地:s['産地'], ジャンル:'', 作り手:'', 写真:'', 種類:'', 瓶の色:'緑', 'ラベル（大きい文字）':'', 'ラベル（小さい文字）':'', ひとこと:'', 説明:'', 香り:3, 甘辛:3, 料理との相性:Object.fromEntries(料理名().map(n => [n, 2])) }) }, 'ドリンクを足す')),
      el('h3', { id:'sakeH' }, s['銘柄'] || '（名前なし）'), el('div', { className:'note', id:'winNote' }),
      文字(s, '銘柄', '名前', { 説明:'スペースのあとは小さく出ます（例：長珍 特別純米）', 後:v => { $('sakeH').textContent = v; document.querySelector('[aria-current=true] b').textContent = v; document.querySelector('[aria-current=true] [data-win]').dataset.win = v; } }),
      el('div', { className:'two' }, 選ぶ(s, '産地', '産地', PREFS, '地図の行き先になります', () => { document.querySelector('[aria-current=true] i').textContent = s['産地']; view = { 画面:'お酒', 産地:s['産地'] }; }), 選ぶ(s, 'ジャンル', 'ジャンル', ジャンル, 'メニュー一覧の分け方になります'), 文字(s, '作り手', '作り手', { 説明:'酒蔵・ワイナリー・農園など' }), 文字(s, '種類', 'くわしい種類', { 説明:'例：純米大吟醸、芋焼酎（なくてもOK）' }), 選ぶ(s, '瓶の色', '瓶の色', ['緑', '茶'])),
      画像(s, '写真', '写真', { 頭:'drink', 消せる:true, 説明:'入れないときは、日本酒の瓶の絵にラベルの文字が出ます。ほかのドリンクは写真を入れるのがおすすめです' }),
      el('div', { className:'two' }, 文字(s, 'ラベル（大きい文字）', '瓶の絵のラベル（大）', { 説明:'空なら名前が入ります' }), 文字(s, 'ラベル（小さい文字）', '瓶の絵のラベル（小）')),
      文字(s, 'ひとこと', 'ひとこと', { 説明:'太い字で出る、おすすめの一言' }), 文字(s, '説明', '味の説明', { 長い:true }), 画像(s, '景色', '後ろの景色', { 頭:'keshiki', 消せる:true, 説明:'入れないときは、その県の街の絵が出ます' }), ...お酒のくわしい欄(s),
      el('h3', {}, '診断に使う味'), 目盛り(s, '香り', '香り', '穏やか', '華やか'), 目盛り(s, '甘辛', '甘辛', '甘口', '辛口'),
      el('p', { className:'hint' }, '料理との相性（◎ よく合う　○ 合う　△ ふつう）'),
      el('div', { className:'mk' }, ...料理名().map((n, a) => el('fieldset', {}, el('legend', {}, n), ...[[3, '◎'], [2, '○'], [1, '△']].map(([v, m]) => { const i = el('input', { type:'radio', name:'mk' + a, checked:((s['料理との相性'] ||= {})[n] || 2) === v }); i.onchange = () => { s['料理との相性'][n] = v; 変えた(); }; return el('label', {}, i, el('span', {}, m)); })))),
      el('h3', {}, 'このドリンクの操作'), el('div', { className:'row' }, el('button', { className:'b', type:'button', disabled:cur === 0, onclick:() => 動かす(-1) }, '上へ'), el('button', { className:'b', type:'button', disabled:cur === L.length - 1, onclick:() => 動かす(1) }, '下へ'),
        el('button', { className:'b', type:'button', onclick:() => { 新しい({ ...s, 銘柄:s['銘柄'] + ' コピー' }); } }, 'コピーして足す'),
        el('button', { className:'b del', type:'button', disabled:L.length < 2, onclick:() => { if (confirm(`「${s['銘柄']}」を消しますか？`)){ L.splice(cur, 1); 変えた(); 描く(); } } }, 'このドリンクを消す'))];
  },
  '県の自然'(){
    const 県 = [...new Set(D['メニュー'].map(s => s['産地']))].filter(p => NATURE[p]), 店 = D['県の自然'] ||= {};
    if (県[0]) 見る({ 画面:'お酒', 産地:県[0], 所:'自然' });
    return [el('h2', {}, '県の自然'), el('p', { className:'hint' }, 'どのドリンクにも使える、県ごとの説明です。47都道府県分が入っているので、そのままでも使えます。ここには、いまメニューにある県が出ます'),
      ...県.map(p => {
        const o = JSON.parse(JSON.stringify(店[p] || NATURE[p])), 後 = () => { 店[p] = o; 戻す.disabled = false; }; while (o['恵み'].length < 3) o['恵み'].push({ 絵:'山', 見出し:'', 言葉:'' });
        const 戻す = el('button', { className:'b', type:'button', disabled:!店[p], onclick:() => { delete 店[p]; 変えた(); 描く(); } }, '最初の文にもどす');
        const b = el('div', {}, el('h3', {}, p), 文字(o, 'まとめ', 'まとめのひとこと', { 後 }),
          ...o['恵み'].map((x, i) => el('div', { className:'op' }, el('div', { className:'two' }, 選ぶ(x, '絵', `${i + 1}つ目の絵`, 自然の絵, '', 後), 文字(x, '見出し', '名前', { 後 })), 文字(x, '言葉', '説明', { 後 }))), el('div', { className:'row' }, 戻す));
        ['focusin', 'pointerdown'].forEach(n => b.addEventListener(n, () => 見る({ 画面:'お酒', 産地:p, 所:'自然' }))); return b;
      })];
  },
  '質問'(){
    見る({ 画面:'質問', 番号:0 });
    const on = (box, v) => { box.addEventListener('focusin', () => 見る(v)); box.addEventListener('pointerdown', () => 見る(v)); return box; };
    const 使う = el('input', { type:'checkbox', checked:D['あなたについての質問'].length > 0 });
    使う.onchange = () => { if (使う.checked) D['あなたについての質問'] = 控え || []; else { 控え = D['あなたについての質問']; D['あなたについての質問'] = []; } 変えた(); };
    return [el('h2', {}, '質問'), el('p', { className:'hint' }, '言葉と画像を変えられます。さわった質問が右に出ます'),
      控え && 控え.length ? el('label', { className:'f row' }, 使う, ' はじめに性別・年齢を聞く') : null,
      ...D['質問'].map((q, n) => on(el('div', {}, el('h3', {}, `質問：${q['見出し']}`), 文字(q, '質問文', '質問', { 改行:true, 説明:'改行した所で、画面でも改行します' }), 文字(q, '補足', '小さい説明'),
        ...q['選択肢'].map(o => el('div', { className:'op' }, el('div', { className:'two' }, 文字(o, '名前', '答え', { 後:n === 2 ? (v, 前) => D['メニュー'].forEach(s => { const m = s['料理との相性']; if (m && 前 in m){ s['料理との相性'] = Object.fromEntries(Object.entries(m).map(([k, x]) => [k === 前 ? v : k, x])); } }) : null }), 文字(o, '説明', '小さい説明')),
          文字(o, 'ひとこと', '選んだときの一言'), 画像(o, '画像', '画像', { 頭:n === 2 ? 'ryouri' : 'q', 説明:n === 2 ? '横長の写真がきれいです' : '' }),
          '香りの華やかさ' in o ? 目盛り(o, '香りの華やかさ', '結びつく香り', '穏やか', '華やか') : null, '辛口度' in o ? 目盛り(o, '辛口度', '結びつく味', '甘口', '辛口') : null))), { 画面:'質問', 番号:n })),
    ];
  },
  '結果と産地'(){
    見る({ 画面:'発表', 番号:0 }); const W = D['流れの言葉'], C = D['設定'];
    const on = (v, ...kids) => { const box = el('div', {}, ...kids); ['focusin', 'pointerdown'].forEach(n => box.addEventListener(n, () => 見る(v))); return box; };
    return [el('h2', {}, '結果と産地'), el('p', { className:'hint' }, '質問に答えたあとの流れです。さわった所の画面が右に出ます'),
      on({ 画面:'発表', 番号:0 }, el('h3', {}, '1. タイプと産地の発表'), el('div', { className:'two' }, 文字(W, 'タイプの前', 'タイプ名の前'), 文字(W, 'タイプの後', 'タイプ名の後'), 文字(W, '産地の前', '県名の前', { 説明:'ぴったりの1杯があるとき' }), 文字(W, '産地の後', '県名の後'), 文字(W, '近いとき', '県名の前（近いとき）', { 説明:'ぴったりの1杯がないタイプのとき' })), 文字(W, '見に行くボタン', 'ボタンの言葉'), 目盛り(C, '発表のあと自動で出発するまでの秒数', '自動で出発するまで（0で自動にしない）', '0', '長い', 0, 10, '秒')),
      on({ 画面:'ボトル' }, el('h3', {}, '2. 産地とボトル'), 文字(W, '着いたとき', '産地に着いたときの言葉'), 文字(W, 'ボトルの上', 'オススメの言葉'), 文字(W, '吹き出し', 'TOPの丸い吹き出しの言葉'), 文字(W, '自然の見出し', '商品ページの自然の見出し', { 説明:'〇〇の所に県の名前が入ります' }), el('div', { className:'two' }, 文字(W, 'くわしくボタン', '下のカードの左のボタン'), 文字(W, '注文ボタン', '注文ボタン')),
        目盛り(C, '街に着いてからボトルが出るまでの秒数', '着いてからカードが出るまで', '短い', '長い', .5, 6, '秒')),
      on({ 画面:'地図' }, el('h3', {}, '3. 日本地図の使い方の案内'), 文字(W, '地図の案内', '上の大きな案内'), ...[1, 2, 3].map(i => 文字(W, '地図の説明' + i, `${i}つ目`))),
      el('h3', {}, '4つのタイプ'), ...D['タイプ'].map((t, i) => { const b = on({ 画面:'発表', 番号:i }, el('p', { className:'hint' }, `${t['香り']}な香り・${t['味']}の人`), el('div', { className:'two' }, 文字(t, '名前', 'タイプの名前'), 文字(t, '漢字', '絵の上の漢字')), 文字(t, '説明', '説明', { 改行:true }), 画像(t, '画像', '絵', { 大きさ:600, 頭:'type' })); b.className = 'op'; return b; })];
  },
  '設定'(){
    見る({ 画面:'TOP' }); const C = D['設定'];
    return [el('h2', {}, '設定'), el('p', { className:'hint' }, 'ふだんは変えなくて大丈夫です'),
      選ぶ(C, 'おいしい楽しみ方', '商品ページの「おいしい楽しみ方」（飲み方と、合う料理）', ['見せない', '見せる']),
      選ぶ(C, '産地への行き方', '産地への行き方', ['飛んでいく', 'トラックで走る'], 'トラックのときは、下の出発地から走ります'),
      選ぶ(C, 'トラックの出発地', 'トラックの出発地', PREFS), 画像(C, 'トラックの絵', 'トラックの絵', { 大きさ:480, 頭:'truck', 説明:'左向きで、背景が透明な横長の絵（横240：縦99くらい）' })];
  }
};
function 描く(){
  $('nav').replaceChildren(...Object.keys(TABS).map(t => el('button', { type:'button', role:'tab', 'aria-selected':t === tab, onclick:() => { tab = t; 描く(); scrollTo(0, 0); } }, t)));
  $('form').replaceChildren(...TABS[tab]().filter(Boolean)); 知らせる();
}

/* ---------- 保存用ファイル ---------- */
const CRC = Array.from({ length:256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
function zip(files){                       // 圧縮なしの簡単なZIP
  const te = new TextEncoder(), out = [], dir = []; let at = 0;
  files.forEach(([name, data]) => {
    let c = ~0; for (const b of data) c = CRC[(c ^ b) & 255] ^ c >>> 8; c = ~c >>> 0;
    const n = te.encode(name), head = (sig, extra) => { const h = new DataView(new ArrayBuffer(extra ? 46 : 30)); let p = 0; const w2 = v => { h.setUint16(p, v, true); p += 2; }, w4 = v => { h.setUint32(p, v, true); p += 4; };
      w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(0); w2(0x21); w4(c); w4(data.length); w4(data.length); w2(n.length); w2(0); if (extra){ w2(0); w2(0); w2(0); w4(0); w4(at); } return new Uint8Array(h.buffer); };
    dir.push(head(0x02014b50, true), n); const h = head(0x04034b50); out.push(h, n, data); at += h.length + n.length + data.length;
  });
  const size = dir.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...out, ...dir, new Uint8Array(e.buffer)], { type:'application/zip' });
}
function 落とす(blob, name){ const a = el('a', { href:URL.createObjectURL(blob), download:name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
$('save').onclick = async () => {
  const だめ = D['メニュー'].filter(s => !s['銘柄'].trim() || !PREFS.includes(s['産地'])), 名 = D['メニュー'].map(s => s['銘柄'].trim()), 同じ = 名.find((n, i) => 名.indexOf(n) !== i);
  if (だめ.length || 同じ){ alert(だめ.length ? 'お酒の名前か産地が入っていないものがあります。「お酒」の画面で入れてください。' : `「${同じ}」が2本あります。名前を変えてください。`); return; }
  const text = JSON.stringify(D, null, 2), 使った = Object.keys(写真).filter(p => text.includes(JSON.stringify(p)));
  if (使った.length){
    const files = [['data.json', new TextEncoder().encode(text)]]; for (const p of 使った) files.push([p, new Uint8Array(await 写真[p].blob.arrayBuffer())]);
    落とす(zip(files), `${ID}_henshu.zip`);
  } else 落とす(new Blob([text], { type:'application/json' }), 'data.json');
  dirty = false; $('st').textContent = 'ファイルを作りました。GitHubに入れると、お客さんの画面に出ます';
  const m = location.hostname.match(/^(.+)\.github\.io$/), dir = location.pathname.split('/').slice(1, -1), url = m ? `https://github.com/${m[1]}/${dir[0]}/upload/main/${dir.slice(1).join('/')}` : '';
  $('dlg').replaceChildren(el('h2', {}, 'あと少しで完了です'), el('p', {}, 'ダウンロードしたファイルを、GitHubに入れてください。'),
    el('ol', {}, 使った.length ? el('li', {}, `${ID}_henshu.zip を展開する`) : null, el('li', {}, url ? el('a', { href:url, target:'_blank', rel:'noopener' }, 'GitHubのアップロード画面を開く') : `GitHubで ${ID} フォルダを開き、「Add file」→「Upload files」を押す`),
      el('li', {}, 使った.length ? '展開して出てきた data.json と photo フォルダを、両方ドラッグする' : 'data.json をドラッグする（名前が data (1).json になっていたら、data.json に直す）'), el('li', {}, '「Commit changes」を押す。数分後に反映されます')),
    el('button', { className:'b main', type:'button', onclick:() => $('dlg').close() }, '閉じる')); $('dlg').showModal();
};

fetch('data.json', { cache:'no-store' }).then(r => r.json()).then(j => {
  D = 今の形に(j); D['設定']['発表のあと自動で出発するまでの秒数'] ??= 3; D['設定']['おいしい楽しみ方'] ??= '見せない'; D['流れの言葉']['地図の案内'] ??= '行きたい県をタップ！'; 控え = D['あなたについての質問'] || (D['あなたについての質問'] = []); $('ttl').textContent = `${D['お店']['店名']}の編集`; $('st').textContent = '入力して変えてください'; 描く(); 見本(0);
}).catch(e => { $('st').textContent = 'data.json を読み込めませんでした'; $('form').textContent = 'data.json の書き方がこわれているようです。前のファイルに戻してから、もう一度開いてください。（' + e.message + '）'; });
