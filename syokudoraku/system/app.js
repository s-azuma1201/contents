/* 画面の骨組み */
document.getElementById('root').innerHTML = `
<div class="app" id="app">
  <div class="sea on" id="sea"><div class="drift"><div class="pat"></div></div><div class="zabun z2"></div><div class="zabun"></div></div>
  <div class="dust" id="dust" hidden></div>

  <!-- ============ イントロ ============ -->
  <section class="screen active" id="intro">
    <div class="top-head"><img class="top-logo" id="topLogo" alt=""><div class="brand"><h1 id="introTitle"></h1></div></div>
    <p class="top-catch" id="topCatch"></p>
    <div class="stage" id="stage"><div class="pic on" id="hero"></div><div class="pic" id="miniMap"></div></div>
    <div class="ents" id="ents">${['startBtn', 'mapBtn'].map((id, i) => `<div class="ent${i ? '' : ' on'}" role="tabpanel"><span class="pill"></span><h2></h2><p></p><button class="ent-go" id="${id}"></button></div>`).join('')}</div>
    <p class="tab-cap" id="tabCap"></p>
    <div class="top-tabs" id="topTabs" role="tablist"><button role="tab" aria-selected="true"></button><button role="tab" aria-selected="false"></button></div>
  </section>

  <!-- ============ 質問 ============ -->
  <section class="screen" id="question">
    <div class="q-head">
      <button class="q-back" id="backBtn">← 戻る</button>
      <div class="steps" id="steps"></div>
    </div>
    <div class="q-body">
      <div class="q-no" id="qNo">Question 1</div>
      <h2 class="q-title" id="qTitle"></h2>
      <p class="q-sub" id="qSub"></p>
    </div>
    <div class="tiles" id="tiles"></div>
  </section>

  <!-- ============ 分析中 ============ -->
  <section class="screen" id="analyze">
    <div class="kicker" style="margin-bottom:18px">診断中…</div>
    <div class="mix" id="mix"><div class="swirl"></div><div class="swirl"></div><div class="wheel" id="wheel"></div><div class="core"></div></div>
    <div class="an-text" id="anText"></div>
    <div class="an-bar"><i id="anBar"></i></div>
  </section>

  <!-- ============ 産地の発表（お酒の名前はまだ出さない） ============ -->
  <section class="screen" id="sanchi">
    <p class="s-type" id="sPre"></p>
    <h2 class="s-name"><b id="sType"></b><small id="sPost"></small></h2>
    <div class="s-art" id="sArt"></div>
    <p class="s-desc" id="sDesc"></p>
    <div class="s-card"><svg id="sShape" aria-hidden="true"></svg><p><span id="sLead"></span><b id="sPref"></b><span id="sLead2"></span></p></div>
    <button class="btn-main s-go" id="goBtn"><i id="goBar"></i><span id="goText"></span></button>
    <button class="s-stay" id="stayBtn"></button>
  </section>

  <!-- ============ 地図と街（tabi.html を先に読み込んでおき、必要なときに見せる） ============ -->
  <div class="tabi" id="tabi"></div>
  <canvas id="confetti"></canvas>
  <div class="react" id="react"></div>
</div>

<!-- スタッフに見せる画面 -->
<div class="staff" id="staff">
  <div class="box">
    <div class="hd">ORDER</div>
    <div class="ttl">ご注文はこちらです</div>
    <div class="sbtl" id="sBtl"></div>
    <div class="nm" id="sName"></div>
    <div class="kd" id="sKind"></div>
    <div class="msg">この画面をスタッフにお見せください</div>
    <button class="close" id="sClose">× 閉じる</button>
  </div>
</div>

<!-- 記録（スプレッドシートへ一括）-->
`;
/* ▼ このページを直した日（記録の「版」の列に付きます。直したら日付を変えてください） */
const 版 = '2026-12-23';
window.記録 = window.記録 || (function(){ const f = () => {}; f.はじめる = f; f.店舗 = '';
  f.リンク = (u) => u; f.移動 = u => location.href = u; return f; })();

/* =========================================================
   TOP・質問・産地の発表・注文画面（全店舗で共通。ふだんは変えません）
   お店ごとの文字と画像は、各店舗フォルダの data.json と photo/ にあります
   ========================================================= */
const STORE_URL = location.href.split(/[?#]/)[0].replace(/[^\/]*$/, '');               // 店舗フォルダ
const SYSTEM_URL = document.currentScript.src.split(/[?#]/)[0].replace(/[^\/]*$/, '');   // system フォルダ
const R = p => p ? new URL(p, STORE_URL).href : '';                                     // data.json のパス → 実際の場所
const TEST = new URLSearchParams(location.search).get('test') === '1';
/* 編集ページ（edit.html）の見本として開かれたとき：書きかけの内容で表示し、記録は送らない */
const 編集 = parent !== window && parent.編集中 || null;
let QUESTIONS = [], TYPES = {}, SAKE = [], DRINKS = [], TYPE_AT = {};
const MOTION = { 'さざなみ':'m-sazanami', 'しらなみ':'m-shiranami', 'うずしお':'m-uzushio', 'あらなみ':'m-aranami' };
const to01 = v => Math.max(0, Math.min(1, (Number(v) - 1) / 4));   // 1〜5 を 0〜1 に

let PROFILE = [], ASK = [];      // ASK … 実際に出す「はじめの質問」（2つなら1画面にまとめる）
let phase = 'profile', pstep = 0, profile = [];
let CONF = {}, WORDS = {};
const 気づき = [];                 // 書きまちがいのお知らせ（?test=1 で開くと画面に出ます）
function お知らせ(msg){ const a = document.createElement('div'); a.className = 'alert'; a.textContent = msg; a.onclick = () => a.remove(); document.body.appendChild(a); }
// 「熊本」と書いても「熊本県」として扱う
function 県名(s){ s = String(s || '').trim(); return PREF_SHAPES[s] ? s : Object.keys(PREF_SHAPES).find(p => s && p.replace(/[都府県]$/, '') === s) || ''; }
const 写真を確かめる = u => new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = u; });
async function loadData(){
  const D = 編集 ? 編集.内容() : await (await fetch(STORE_URL + 'data.json', { cache:'no-store' })).json();
  const S = D['お店'] || {}, C = D['設定'] || {};
  document.title = (S['店名'] || '') + '｜' + (S['キャッチ'] || 'ドリンク');
  $('introTitle').textContent = S['店名'] || ''; $('topCatch').textContent = S['キャッチ'] || '';
  // TOPの2つの入口（下のボタンで切り替わる）。「TOPの入口」がない前の形の data.json も読める
  const 入口 = S['TOPの入口'] || [
    { 切り替えボタン:'気分・好み', 小さい説明:S['好みのボタンの説明'] || '', 見出し:S['好みのボタン'] || '気分・好みで選ぶ', 色をつける言葉:'', 説明:'質問に答えるだけで、<br>あなたに合う1杯が見つかります', ボタン:'診断をはじめる', 画像:S['好みの画像'] || S['TOPの写真'] || '' },
    { 切り替えボタン:'日本地図', 小さい説明:S['地図のボタンの説明'] || '', 見出し:S['地図のボタン'] || '日本地図から選ぶ', 色をつける言葉:'', 説明:'行きたい県をタップすると、<br>街の景色とお店の1杯が見られます', ボタン:'地図を見る', 画像:S['地図の画像'] || '' }];
  入口.slice(0, 2).forEach((e, i) => {
    const b = $('ents').children[i], w = e['色をつける言葉'], q = c => b.querySelector(c);
    q('.pill').textContent = e['小さい説明'] || ''; q('p').innerHTML = e['説明'] || ''; q('button').textContent = e['ボタン'] || 'はじめる';
    q('h2').innerHTML = w ? (e['見出し'] || '').replace(w, () => `<em>${w}</em>`) : e['見出し'] || ''; $('topTabs').children[i].textContent = e['切り替えボタン'] || `${i + 1}`;
  });
  $('tabCap').textContent = S['切り替えの案内'] == null ? '遊び方は2つ。押すと切り替わります' : S['切り替えの案内'];
  $('intro').classList.toggle('only', S['TOPの見せ方'] === '画像だけ');
  $('topLogo').src = R(S['ロゴ']); $('topLogo').alt = S['店名'] || '';
  WORDS = Object.assign({ タイプの前:'あなたは', タイプの後:'タイプ', 近いとき:'このタイプに近い1杯は', 産地の前:'このタイプの1杯は', 産地の後:'にあります', 見に行くボタン:'見に行く', 着いたとき:'産地に着きました', ボトルの上:'あなたにオススメ', 注文ボタン:'これを注文する', 吹き出し:'ここをタップ', 地図の案内:'行きたい県をタップ！', 性別と年齢の質問:'あなたに近いのは<br>どれですか？', くわしくボタン:'くわしく見る', 自然の見出し:'〇〇の自然が、この1杯に', 地図の説明1:'金色の県：お店の1杯があります', 地図の説明2:'ほかの県：街の景色を楽しめます', 地図の説明3:'' }, D['流れの言葉']);
  CONF = { 言葉:WORDS, 楽しみ方:C['おいしい楽しみ方'] === '見せる', 自動:C['発表のあと自動で出発するまでの秒数'] == null ? 3 : Number(C['発表のあと自動で出発するまでの秒数']), 自然:D['県の自然'] || {}, 飛ぶ:!/トラック/.test(C['産地への行き方'] || ''), ボトル:C['街に着いてからボトルが出るまでの秒数'] == null ? 1.6 : Number(C['街に着いてからボトルが出るまでの秒数']), 出発地:県名(C['トラックの出発地']) || '東京都', トラック:R(C['トラックの絵']), 店名:S['店名'] || '', TOPの街:県名(S['TOPの街']), 好みの画像:R(入口[0]['画像']), 地図の画像:R((入口[1] || {})['画像']) };
  // はじめに聞く「あなたについての質問」（結果には使わない。いらなければ [] にする）
  PROFILE = (D['あなたについての質問'] || []).map(q => ({ step:q['見出し'], title:q['質問文'], sub:q['補足'] || '',
    options:(q['選択肢'] || []).map(o => ({ label:o['名前'], note:'', img:R(o['画像']), big:o['画像'] ? '' : (o['文字'] || o['名前']), react:o['ひとこと'] || 'ありがとうございます！' })) }));
  // 性別と年齢のように2つ×2つなら、1回のタップで答えられるように4枚にまとめる（記録は別々に残す）
  const [A, B] = PROFILE;
  ASK = PROFILE.length === 2 && A.options.length * B.options.length === 4
    ? [{ step:`${A.step}・${B.step}`, title:WORDS['性別と年齢の質問'], sub:A.sub, まとめ:true, options:B.options.flatMap(b => A.options.map(a => ({ label:a.label, 帯:b.label, img:a.img, big:a.big, note:'', react:a.react, 答え:[a.label, b.label] }))) }] : PROFILE;
  // タイプ：香り（華やか／穏やか）× 味（甘口／辛口）の4つ
  TYPES = {}; TYPE_AT = {};
  (D['タイプ'] || []).forEach((t, i) => {
    const key = 't' + i, hana = t['香り'] === '華やか', kara = t['味'] === '辛口';
    TYPES[key] = { name:t['名前'], kanji:t['漢字'] || '', feel:t['ひとこと'] || '', desc:t['説明'] || '', img:R(t['画像']),
                   motion: MOTION[t['動き']] || 'm-sazanami', color:'#d6ab55', rgb:'214,171,85' };
    TYPE_AT[(hana ? 'H' : 'O') + (kara ? 'K' : 'A')] = key;
  });
  // 質問
  const Q = D['質問'] || [];
  QUESTIONS = Q.map((q, qi) => ({ key:['kaori', 'aji', 'ryouri'][qi], step:q['見出し'], title:q['質問文'], sub:q['補足'] || '', wide: qi === 2,
    options:(q['選択肢'] || []).map(o => ({ label:o['名前'], note:o['説明'] || '', img:R(o['画像']), react:o['ひとこと'] || '',
      y: o['香りの華やかさ'] != null ? to01(o['香りの華やかさ']) : undefined, x: o['辛口度'] != null ? to01(o['辛口度']) : undefined })) }));
  // 日本酒
  const foodNames = (Q[2] && Q[2]['選択肢'] || []).map(o => o['名前']);
  SAKE = (D['メニュー'] || D['日本酒'] || []).map(s => ({ name:s['銘柄'], grade:s['種類'] || s['特定名称'] || '', genre:s['ジャンル'] || (D['メニュー'] ? '' : '日本酒'), label:s['ラベル（大きい文字）'] || '', labelSub:s['ラベル（小さい文字）'], glass: /茶|brown/.test(s['瓶の色'] || '') ? 'brown' : 'green',
    kaori:Number(s['香り']), karakuchi:Number(s['甘辛']), food: foodNames.map(n => Number((s['料理との相性'] || {})[n] || 2)),
    catch:s['ひとこと'] || '', desc:s['説明'] || '', quiz:(Array.isArray(s['豆知識']) ? s['豆知識'] : s['豆知識'] ? [{ 問い:'この1杯の豆知識', 答え:s['豆知識'] }] : []).filter(q => q['問い'] && q['答え']),
    taste:(s['味わい'] || []).filter(n => n['言葉']), how:(s['飲み方'] || {})['名前'] ? s['飲み方'] : null, scene:R(s['景色']), pref:県名(s['産地']), area:s['産地'] || '', photo:R(s['写真']), kura:s['作り手'] || s['蔵'] || '' }));
  SAKE.forEach(s => {
    if (!s.pref) 気づき.push(`「${s.name}」の産地「${s.area}」が見つかりません。「熊本県」のように書いてください。`);
    ['kaori', 'karakuchi'].forEach(k => { if (!(s[k] >= 1 && s[k] <= 5)){ 気づき.push(`「${s.name}」の「${k === 'kaori' ? '香り' : '甘辛'}」は 1〜5 の数字で書いてください。`); s[k] = 3; } });
  });
  SAKE = SAKE.filter(s => s.pref);
  if (!SAKE.length) throw new Error('メニューが1つもありません');
  // 写真のファイルが見つからないときは、瓶の絵にもどす
  await Promise.all(SAKE.filter(s => s.photo).map(async s => { if (!await 写真を確かめる(s.photo)){ 気づき.push(`「${s.name}」の写真が見つかりません：${decodeURI(s.photo.split('/').slice(-2).join('/'))}`); s.photo = ''; } }));
  DRINKS = SAKE.map(s => ({ ...s, kind: [s.pref, s.grade].filter(Boolean).join('・'), x: to01(s.karakuchi), y: to01(s.kaori) }));
  DRINKS.forEach(d => d.type = typeOf(d.x, d.y));
  TOPの絵();
}
const WEIGHT = { kaori:.36, aji:.38, ryouri:.26 }; // オススメの順番を決める重み

/* ========================================================= */
const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, reduce ? Math.min(ms, 60) : ms));
const typeOf = (x, y) => TYPE_AT[(y >= .5 ? 'H' : 'O') + (x >= .5 ? 'K' : 'A')] || Object.keys(TYPES)[0];
const MARK = { 3:'◎', 2:'○', 1:'△' };
let step = 0, answers = [], busy = false, runId = 0;

const 画面名 = { intro:'はじめの画面', analyze:'分析中', sanchi:'産地の発表' };
function show(id){
  記録.画面 = id === 'question' ? '質問' : (画面名[id] || id);
  document.querySelectorAll('.screen.active').forEach(s => { s.classList.remove('active'); s.classList.add('leave'); setTimeout(() => s.classList.remove('leave'), 500); });
  const s = $(id); s.scrollTop = 0; s.classList.add('active'); $('app').scrollTop = 0; $('app').scrollLeft = 0;
}

/* ---------- 背景の金粉とタイトル ---------- */
(function(){
  const d = $('dust');
  for (let i = 0; i < 26; i++){
    const s = document.createElement('i');
    s.style.cssText = `--s:${4 + Math.random()*10}px;--x:${Math.random()*100}%;--d:${9 + Math.random()*10}s;--dl:${-Math.random()*18}s;--dx:${(Math.random()-.5)*60}px`;
    d.appendChild(s);
  }
})();
/* TOPの入口を切り替える */
function 入口を選ぶ(n){
  [$('stage'), $('ents')].forEach(b => [...b.children].forEach((x, i) => x.classList.toggle('on', i === n)));
  [...$('topTabs').children].forEach((x, i) => x.setAttribute('aria-selected', i === n));
}
[...$('topTabs').children].forEach((x, i) => x.onclick = () => { if (x.getAttribute('aria-selected') === 'true') return; 入口を選ぶ(i); 記録('TOPの切り替え', x.textContent); });
$('hero').onclick = () => $('startBtn').click(); $('miniMap').onclick = () => $('mapBtn').click();
/* 1つ目の絵：産地の街と、小さな丸い吹き出し（画像を入れたときはその画像） */
function TOPの絵(){
  const box = $('hero');
  if (CONF.好みの画像){ box.innerHTML = `<img class="ph" src="${CONF.好みの画像}" alt="">`; return; }
  const d = DIORAMAS[CONF.TOPの街 || DRINKS[0].pref]; if (!d) return;
  box.innerHTML = `<div class="hero-in"><img src="${SYSTEM_URL + d.img}" alt=""><span class="maru" style="left:${d.pin[0]}%;top:${d.pin[1]}%"><span>${bottle({ name:'？', label:'？', labelSub:'', glass:'green' }, 46)}<b>${WORDS['吹き出し']}</b></span></span></div>`;
}
/* 店名が長くても1行に収める */
function fitTitle(){ const t = $('introTitle'); t.style.whiteSpace = 'nowrap'; t.style.display = 'inline-block'; const w = t.scrollWidth, max = $('intro').clientWidth - 36; if (w > max) t.style.setProperty('font-size', Math.floor(parseFloat(getComputedStyle(t).fontSize) * max / w * 10) / 10 + 'px', 'important'); }
function splitTitle(){
  const t = $('introTitle'), txt = t.textContent; t.textContent = '';
  [...txt].forEach((c, i) => { const s = document.createElement('span'); s.textContent = c; s.style.animationDelay = (.15 + i*.12) + 's'; t.appendChild(s); });
}

function burst(x, y){
  if (reduce) return;
  for (let i = 0; i < 16; i++){
    const b = document.createElement('i');
    b.className = 'burst' + (i % 3 === 0 ? ' star' : '');
    const a = Math.PI * 2 * i / 16 + Math.random()*.4, r = 50 + Math.random()*55;
    b.style.cssText = `left:${x}px;top:${y}px;--tx:${Math.cos(a)*r}px;--ty:${Math.sin(a)*r}px;--c:${i%2 ? '#f2e9d8' : '#d6ab55'}`;
    document.body.appendChild(b); setTimeout(() => b.remove(), 800);
  }
}

/* ---------- 質問 ---------- */
function renderQuestion(){
  const pro = phase === 'profile', q = pro ? ASK[pstep] : QUESTIONS[step];
  const total = ASK.length + QUESTIONS.length, no = pro ? pstep + 1 : ASK.length + step + 1;
  $('qNo').textContent = `質問 ${no} / ${total}`;
  $('qTitle').innerHTML = q.title;
  $('qSub').textContent = q.sub;
  $('steps').innerHTML = pro ? ASK.map((qq, i) => `<span class="${i < pstep ? 'done' : i === pstep ? 'now' : ''}"><i>${i + 1}</i>${qq.step}</span>`).join('') : QUESTIONS.map((qq, i) => {
    const done = i < step && answers[i] != null;
    const icon = done ? `<i style="background-image:url(${qq.options[answers[i]].img})"></i>` : `<i>${i + 1}</i>`;
    return `<span class="${done ? 'done' : i === step ? 'now' : ''}">${icon}${qq.step}</span>`;
  }).join('');
  const t = $('tiles'); t.className = 'tiles' + (q.wide ? ' wide' : '') + (pro ? q.まとめ ? ' combo' : ' two' : ''); t.innerHTML = '';
  q.options.forEach((o, i) => {
    const b = document.createElement('button');
    b.className = 'tile';
    b.innerHTML = `<div class="im${o.big ? ' bigtx' : ''}">${o.big ? `<span>${o.big}</span>` : `<img src="${o.img}" alt="">`}${o.帯 ? `<em class="obi">${o.帯}</em>` : ''}</div><div class="tx"><b>${o.label}</b>${o.note ? `<small>${o.note}</small>` : ''}</div>`;
    b.addEventListener('click', e => pick(i, b, e));
    t.appendChild(b);
  });
}

async function pick(i, tileEl, e){
  if (busy) return; busy = true;
  const pro = phase === 'profile', o = (pro ? ASK[pstep] : QUESTIONS[step]).options[i], r = tileEl.getBoundingClientRect();
  burst(e.clientX || r.left + r.width/2, e.clientY || r.top + r.height/2);
  tileEl.classList.add('picked'); $('tiles').classList.add('locked');
  if (o.答え){ profile = [...o.答え]; PROFILE.forEach((q, k) => 記録('回答', q.step + '：' + profile[k])); }
  else { if (pro) profile[pstep] = o.label; else answers[step] = i; 記録('回答', (pro ? ASK[pstep] : QUESTIONS[step]).step + '：' + o.label); }
  if (navigator.vibrate) try { navigator.vibrate(12); } catch(_){}
  toast(o.react);
  await sleep(1050);
  busy = false;
  if (pro){ pstep++; if (pstep >= ASK.length){ phase = 'main'; step = 0; } renderQuestion(); return; }
  step++;
  step < QUESTIONS.length ? renderQuestion() : runAnalyze();
}

let toastT;
function toast(msg){
  const r = $('react'); r.textContent = msg; r.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => r.classList.remove('show'), 1300);
}

/* ---------- 分析中：選んだ3枚がくるくる回って1つに ---------- */
async function runAnalyze(){
  show('analyze');
  const mix = $('mix'); mix.classList.remove('merge');
  const labels = ['香り', '味', '料理'];
  $('wheel').innerHTML = answers.map((a, i) => `<div class="o"><div><img src="${QUESTIONS[i].options[(a + 1) % QUESTIONS[i].options.length].img}" alt=""><span class="lb">${labels[i]}</span></div></div>`).join('');
  const wh = $('wheel'); wh.style.animation = 'none'; void wh.offsetWidth; wh.style.animation = ''; // 回転のタイミングをそろえる
  const os = [...$('wheel').children];
  const msgs = ['香りの好みを読みとっています', '味の好みを合わせています', '料理との相性を見ています', 'ぴったりの産地を探しています…'];
  const bar = $('anBar'); bar.style.width = '0';
  let mi = 0; const setMsg = () => { $('anText').textContent = msgs[mi]; bar.style.width = ((mi + 1) / msgs.length * 100) + '%'; };
  setMsg();
  // 3つの丸のイラストが、ころころ入れ替わってから、選んだ答えで止まる（香り→味→料理の順）
  const roll = async (o, qi) => {
    const opts = QUESTIONS[qi].options, img = o.querySelector('img'), inner = o.querySelector('div');
    let wait = 55, k = answers[qi] + 1;
    const stopAt = 170 + qi * 55;
    while (wait < stopAt){
      img.src = opts[k++ % opts.length].img;
      img.classList.remove('tick'); void img.offsetWidth; img.classList.add('tick');
      await sleep(wait); wait *= 1.18;
    }
    img.src = opts[answers[qi]].img;
    o.classList.add('settled');
    mi = Math.min(qi + 1, msgs.length - 1); setMsg();
  };
  await Promise.all(os.map((o, i) => roll(o, i)));
  await sleep(300);
  mix.classList.add('merge');
  await sleep(450);
  showResult();
}
function calc(){
  const ky = QUESTIONS[0].options[answers[0]].y;
  const ax = QUESTIONS[1].options[answers[1]].x;
  const fi = answers[2];
  const toMark = d => d < .13 ? 3 : d < .3 ? 2 : 1;
  const list = DRINKS.map(d => {
    const dk = Math.abs(d.y - ky), da = Math.abs(d.x - ax);
    const sk = Math.max(0, 1 - dk * 1.5), sa = Math.max(0, 1 - da * 1.5);
    const sf = { 3:1, 2:.68, 1:.3 }[d.food[fi]];
    const total = WEIGHT.kaori * sk + WEIGHT.aji * sa + WEIGHT.ryouri * sf;
    return { ...d, mk:[toMark(dk), toMark(da), d.food[fi]], total, score: Math.round(52 + total * 46), type: typeOf(d.x, d.y) };
  }).sort((a, b) => b.total - a.total);
  return { list, type: typeOf(ax, ky) };
}

/* ---------- 結果 ---------- */
/* 一升瓶（ラベルの文字だけ変わる） */
const GLASS = ['green', 'brown', 'blue', 'brown', 'green', 'black'];
function bottle(d, h, 絵で){
  if (d.photo && !絵で) return `<img class="btl-ph" style="--h:${h}px" src="${d.photo}" alt="${d.name}">`;
  const w = h * .263, parts = d.name.split(/\s+/), main = d.label || parts[0], sub = d.labelSub != null ? d.labelSub : (parts.slice(1).join(' ') || d.grade || '');
  const fs = Math.min(h * .27 / Math.max(main.length, 2), w * .42);
  return `<div class="btl" style="--w:${w.toFixed(1)}px;--h:${h}px;--fs:${fs.toFixed(1)}px">
    <img src="${SYSTEM_URL}image/bottle_${d.glass}.png" alt="">
    <div class="lbl"><b>${main}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
}
function bottleOnWave(d, h, cw){
  return `<div class="bwrap ${TYPES[d.type].motion}" style="--cw:${cw}px;--chh:${Math.max(h + cw * .06, cw)}px">
    <div class="bc"><div class="tbg" style="background-image:url(${TYPES[d.type].img})"></div>${ART[TYPES[d.type].motion]}</div>${bottle(d, h)}</div>`;
}
const ART = {
  'm-sazanami': `<svg class="tart" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path class="l0" d="M0 28 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0"/><path class="l1" d="M0 42 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0"/><path class="l2" d="M0 56 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0"/><path class="l3" d="M0 70 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0"/><path class="l4" d="M0 84 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0 q10.0 -4 20.0 0 t20.0 0"/></svg>`,
  'm-shiranami': `<svg class="tart" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path class="b1" d="M0 46 q25.0 -9 50.0 0 t50.0 0 q25.0 -9 50.0 0 t50.0 0 q25.0 -9 50.0 0 t50.0 0 q25.0 -9 50.0 0 t50.0 0 V100 H0Z"/><path class="b2" d="M0 60 q20.0 -8 40.0 0 t40.0 0 q20.0 -8 40.0 0 t40.0 0 q20.0 -8 40.0 0 t40.0 0 q20.0 -8 40.0 0 t40.0 0 q20.0 -8 40.0 0 t40.0 0 V100 H0Z"/><path class="b3" d="M0 76 q15.0 -7 30.0 0 t30.0 0 q15.0 -7 30.0 0 t30.0 0 q15.0 -7 30.0 0 t30.0 0 q15.0 -7 30.0 0 t30.0 0 q15.0 -7 30.0 0 t30.0 0 q15.0 -7 30.0 0 t30.0 0 q15.0 -7 30.0 0 t30.0 0 V100 H0Z"/></svg>`,
  'm-uzushio': `<svg class="tart" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path class="sp" d="M52.0 50.0 L52.1 50.1 L52.2 50.2 L52.2 50.2 L52.3 50.3 L52.4 50.4 L52.5 50.5 L52.5 50.7 L52.6 50.8 L52.6 50.9 L52.7 51.0 L52.7 51.1 L52.8 51.3 L52.8 51.4 L52.8 51.6 L52.8 51.7 L52.8 51.9 L52.8 52.0 L52.8 52.2 L52.8 52.3 L52.8 52.5 L52.8 52.6 L52.7 52.8 L52.7 53.0 L52.6 53.1 L52.6 53.3 L52.5 53.4 L52.4 53.6 L52.3 53.8 L52.2 53.9 L52.1 54.1 L52.0 54.2 L51.9 54.4 L51.8 54.5 L51.6 54.7 L51.5 54.8 L51.3 55.0 L51.2 55.1 L51.0 55.2 L50.8 55.3 L50.7 55.4 L50.5 55.5 L50.3 55.6 L50.1 55.7 L49.9 55.8 L49.6 55.9 L49.4 56.0 L49.2 56.0 L49.0 56.1 L48.7 56.1 L48.5 56.2 L48.2 56.2 L48.0 56.2 L47.7 56.2 L47.5 56.2 L47.2 56.2 L47.0 56.2 L46.7 56.1 L46.4 56.1 L46.2 56.0 L45.9 55.9 L45.6 55.9 L45.4 55.8 L45.1 55.7 L44.8 55.5 L44.6 55.4 L44.3 55.3 L44.1 55.1 L43.8 55.0 L43.6 54.8 L43.3 54.6 L43.1 54.4 L42.9 54.2 L42.7 54.0 L42.4 53.7 L42.2 53.5 L42.0 53.2 L41.8 53.0 L41.6 52.7 L41.5 52.4 L41.3 52.1 L41.1 51.8 L41.0 51.5 L40.9 51.2 L40.7 50.9 L40.6 50.6 L40.5 50.2 L40.4 49.9 L40.4 49.5 L40.3 49.2 L40.2 48.8 L40.2 48.4 L40.2 48.1 L40.2 47.7 L40.2 47.3 L40.2 46.9 L40.2 46.6 L40.3 46.2 L40.4 45.8 L40.4 45.4 L40.5 45.0 L40.6 44.6 L40.8 44.3 L40.9 43.9 L41.1 43.5 L41.2 43.1 L41.4 42.8 L41.6 42.4 L41.8 42.0 L42.1 41.7 L42.3 41.3 L42.6 41.0 L42.9 40.7 L43.2 40.3 L43.5 40.0 L43.8 39.7 L44.1 39.4 L44.5 39.1 L44.8 38.9 L45.2 38.6 L45.6 38.4 L46.0 38.1 L46.4 37.9 L46.8 37.7 L47.2 37.5 L47.7 37.3 L48.1 37.2 L48.6 37.0 L49.0 36.9 L49.5 36.8 L50.0 36.7 L50.5 36.6 L51.0 36.6 L51.5 36.5 L52.0 36.5 L52.5 36.5 L53.0 36.5 L53.5 36.5 L54.0 36.6 L54.5 36.7 L55.0 36.7 L55.5 36.9 L56.0 37.0 L56.6 37.1 L57.1 37.3 L57.6 37.5 L58.1 37.7 L58.5 37.9 L59.0 38.2 L59.5 38.4 L60.0 38.7 L60.4 39.0 L60.9 39.4 L61.3 39.7 L61.8 40.1 L62.2 40.5 L62.6 40.8 L63.0 41.3 L63.4 41.7 L63.7 42.1 L64.1 42.6 L64.4 43.1 L64.8 43.6 L65.1 44.1 L65.3 44.6 L65.6 45.1 L65.9 45.7 L66.1 46.2 L66.3 46.8 L66.5 47.4 L66.7 48.0 L66.8 48.6 L66.9 49.2 L67.0 49.8 L67.1 50.4 L67.2 51.0 L67.2 51.7 L67.2 52.3 L67.2 52.9 L67.2 53.6 L67.1 54.2 L67.1 54.9 L67.0 55.5 L66.8 56.2 L66.7 56.8 L66.5 57.4 L66.3 58.1 L66.1 58.7 L65.8 59.3 L65.5 59.9 L65.2 60.5 L64.9 61.1 L64.6 61.7 L64.2 62.3 L63.8 62.9 L63.4 63.4 L63.0 64.0 L62.5 64.5 L62.0 65.0 L61.5 65.5 L61.0 66.0 L60.5 66.4 L59.9 66.9 L59.3 67.3 L58.8 67.7 L58.1 68.1 L57.5 68.5 L56.9 68.8 L56.2 69.1 L55.5 69.4 L54.9 69.7 L54.2 69.9 L53.4 70.2 L52.7 70.3 L52.0 70.5 L51.3 70.7 L50.5 70.8 L49.7 70.9 L49.0 70.9 L48.2 71.0 L47.5 71.0 L46.7 71.0 L45.9 70.9 L45.1 70.8 L44.4 70.7 L43.6 70.6 L42.8 70.4 L42.0 70.2 L41.3 70.0 L40.5 69.8 L39.8 69.5 L39.0 69.2 L38.3 68.8 L37.6 68.5 L36.9 68.1 L36.2 67.7 L35.5 67.2 L34.8 66.7 L34.1 66.2 L33.5 65.7 L32.9 65.2 L32.3 64.6 L31.7 64.0 L31.1 63.4 L30.6 62.7 L30.0 62.1 L29.5 61.4 L29.1 60.7 L28.6 59.9 L28.2 59.2 L27.8 58.4 L27.4 57.6 L27.1 56.8 L26.8 56.0 L26.5 55.2 L26.2 54.4 L26.0 53.5 L25.8 52.6 L25.6 51.8 L25.5 50.9 L25.4 50.0 L25.3 49.1 L25.3 48.2 L25.3 47.3 L25.3 46.4 L25.4 45.5 L25.5 44.6 L25.6 43.7 L25.7 42.8 L25.9 41.9 L26.2 41.0 L26.4 40.1 L26.7 39.2 L27.1 38.3 L27.4 37.4 L27.8 36.6 L28.2 35.7 L28.7 34.9 L29.2 34.1 L29.7 33.3 L30.3 32.5 L30.9 31.8 L31.5 31.0 L32.1 30.3 L32.8 29.6 L33.5 28.9 L34.2 28.3 L34.9 27.6 L35.7 27.0 L36.5 26.4 L37.3 25.9 L38.2 25.4 L39.1 24.9 L39.9 24.4 L40.8 24.0 L41.8 23.6 L42.7 23.2 L43.7 22.9 L44.6 22.6 L45.6 22.3 L46.6 22.1 L47.6 21.9 L48.6 21.8 L49.7 21.6 L50.7 21.6 L51.7 21.5 L52.8 21.5 L53.8 21.5 L54.8 21.6 L55.9 21.7 L56.9 21.9 L58.0 22.1 L59.0 22.3 L60.0 22.5 L61.1 22.8 L62.1 23.2 L63.1 23.6 L64.1 24.0 L65.0 24.4 L66.0 24.9 L67.0 25.4 L67.9 26.0 L68.8 26.6 L69.7 27.2 L70.6 27.9 L71.4 28.6 L72.2 29.3 L73.0 30.1 L73.8 30.9 L74.6 31.7 L75.3 32.6 L76.0 33.4 L76.6 34.3 L77.2 35.3 L77.8 36.2 L78.4 37.2 L78.9 38.2 L79.4 39.2 L79.9 40.3 L80.3 41.4 L80.7 42.4 L81.0 43.5 L81.3 44.7 L81.6 45.8 L81.8 46.9 L82.0 48.1 L82.1 49.2 L82.2 50.4 L82.2 51.6 L82.2 52.7 L82.2 53.9 L82.1 55.1 L82.0 56.3 L81.9 57.4 L81.6 58.6 L81.4 59.8 L81.1 60.9 L80.8 62.1 L80.4 63.2 L80.0 64.4 L79.5 65.5 L79.0 66.6 L78.5 67.7 L77.9 68.7 L77.2 69.8 L76.6 70.8 L75.9 71.8 L75.1 72.8 L74.3 73.8 L73.5 74.7 L72.7 75.6 L71.8 76.5 L70.9 77.3 L69.9 78.1 L68.9 78.9 L67.9 79.6 L66.9 80.3 L65.8 81.0 L64.7 81.6 L63.6 82.2 L62.4 82.8 L61.3 83.3 L60.1 83.8 L58.9 84.2 L57.6 84.6 L56.4 84.9 L55.1 85.2 L53.9 85.5 L52.6 85.7 L51.3 85.8 L50.0 85.9 L48.7 86.0 L47.4 86.0 L46.1 86.0 L44.8 85.9 L43.4 85.8 L42.1 85.6 L40.8 85.4 L39.5 85.1 L38.2 84.8 L37.0 84.4 L35.7 84.0 L34.4 83.5 L33.2 83.0 L31.9 82.5 L30.7 81.9 L29.5 81.2 L28.4 80.5 L27.2 79.8 L26.1 79.0 L25.0 78.2 L24.0 77.3 L22.9 76.4 L21.9 75.5 L20.9 74.5 L20.0 73.5 L19.1 72.4 L18.2 71.4 L17.4 70.2 L16.6 69.1 L15.9 67.9 L15.2 66.7 L14.5 65.5 L13.9 64.2 L13.3 62.9 L12.8 61.6 L12.3 60.3 L11.9 58.9 L11.5 57.5 L11.2 56.2 L10.9 54.8 L10.6 53.3 L10.5 51.9 L10.3 50.5 L10.3 49.0 L10.2 47.6 L10.3 46.1 L10.3 44.7 L10.5 43.2 L10.7 41.8 L10.9 40.4 L11.2 38.9 L11.5 37.5 L11.9 36.1 L12.4 34.7 L12.9 33.3 L13.4 31.9 L14.0 30.6 L14.7 29.2 L15.4 27.9 L16.1 26.6 L16.9 25.4 L17.8 24.1 L18.7 22.9 L19.6 21.7 L20.6 20.6 L21.6 19.5 L22.7 18.4 L23.8 17.4 L24.9 16.4 L26.1 15.4 L27.4 14.5 L28.6 13.6 L29.9 12.8 L31.2 12.0 L32.6 11.3 L34.0 10.6 L35.4 10.0 L36.8 9.4 L38.3 8.8 L39.7 8.4 L41.2 7.9 L42.8 7.6 L44.3 7.2 L45.8 7.0 L47.4 6.8 L49.0 6.6 L50.5 6.5 L52.1 6.5 L53.7 6.5 L55.3 6.6 L56.9 6.7 L58.4 6.9 L60.0 7.1 L61.6 7.4 L63.1 7.8 L64.7 8.2 L66.2 8.7 L67.8 9.2 L69.3 9.8 L70.7 10.5 L72.2 11.2 L73.6 11.9 L75.1 12.8 L76.4 13.6 L77.8 14.5 L79.1 15.5 L80.4 16.5 L81.7 17.6 L82.9 18.7 L84.1 19.8 L85.2 21.0 L86.3 22.3 L87.3 23.6 L88.3 24.9 L89.3 26.2 L90.2 27.6 L91.1 29.1 L91.9 30.5 L92.7 32.0 L93.4 33.6 L94.0 35.1 L94.6 36.7 L95.1 38.3 L95.6 39.9 L96.0 41.6 L96.4 43.2 L96.7 44.9 L96.9 46.6 L97.1 48.3"/><path class="sp s2" d="M52.0 50.0 L52.1 50.1 L52.2 50.2 L52.2 50.2 L52.3 50.3 L52.4 50.4 L52.5 50.5 L52.5 50.7 L52.6 50.8 L52.6 50.9 L52.7 51.0 L52.7 51.1 L52.8 51.3 L52.8 51.4 L52.8 51.6 L52.8 51.7 L52.8 51.9 L52.8 52.0 L52.8 52.2 L52.8 52.3 L52.8 52.5 L52.8 52.6 L52.7 52.8 L52.7 53.0 L52.6 53.1 L52.6 53.3 L52.5 53.4 L52.4 53.6 L52.3 53.8 L52.2 53.9 L52.1 54.1 L52.0 54.2 L51.9 54.4 L51.8 54.5 L51.6 54.7 L51.5 54.8 L51.3 55.0 L51.2 55.1 L51.0 55.2 L50.8 55.3 L50.7 55.4 L50.5 55.5 L50.3 55.6 L50.1 55.7 L49.9 55.8 L49.6 55.9 L49.4 56.0 L49.2 56.0 L49.0 56.1 L48.7 56.1 L48.5 56.2 L48.2 56.2 L48.0 56.2 L47.7 56.2 L47.5 56.2 L47.2 56.2 L47.0 56.2 L46.7 56.1 L46.4 56.1 L46.2 56.0 L45.9 55.9 L45.6 55.9 L45.4 55.8 L45.1 55.7 L44.8 55.5 L44.6 55.4 L44.3 55.3 L44.1 55.1 L43.8 55.0 L43.6 54.8 L43.3 54.6 L43.1 54.4 L42.9 54.2 L42.7 54.0 L42.4 53.7 L42.2 53.5 L42.0 53.2 L41.8 53.0 L41.6 52.7 L41.5 52.4 L41.3 52.1 L41.1 51.8 L41.0 51.5 L40.9 51.2 L40.7 50.9 L40.6 50.6 L40.5 50.2 L40.4 49.9 L40.4 49.5 L40.3 49.2 L40.2 48.8 L40.2 48.4 L40.2 48.1 L40.2 47.7 L40.2 47.3 L40.2 46.9 L40.2 46.6 L40.3 46.2 L40.4 45.8 L40.4 45.4 L40.5 45.0 L40.6 44.6 L40.8 44.3 L40.9 43.9 L41.1 43.5 L41.2 43.1 L41.4 42.8 L41.6 42.4 L41.8 42.0 L42.1 41.7 L42.3 41.3 L42.6 41.0 L42.9 40.7 L43.2 40.3 L43.5 40.0 L43.8 39.7 L44.1 39.4 L44.5 39.1 L44.8 38.9 L45.2 38.6 L45.6 38.4 L46.0 38.1 L46.4 37.9 L46.8 37.7 L47.2 37.5 L47.7 37.3 L48.1 37.2 L48.6 37.0 L49.0 36.9 L49.5 36.8 L50.0 36.7 L50.5 36.6 L51.0 36.6 L51.5 36.5 L52.0 36.5 L52.5 36.5 L53.0 36.5 L53.5 36.5 L54.0 36.6 L54.5 36.7 L55.0 36.7 L55.5 36.9 L56.0 37.0 L56.6 37.1 L57.1 37.3 L57.6 37.5 L58.1 37.7 L58.5 37.9 L59.0 38.2 L59.5 38.4 L60.0 38.7 L60.4 39.0 L60.9 39.4 L61.3 39.7 L61.8 40.1 L62.2 40.5 L62.6 40.8 L63.0 41.3 L63.4 41.7 L63.7 42.1 L64.1 42.6 L64.4 43.1 L64.8 43.6 L65.1 44.1 L65.3 44.6 L65.6 45.1 L65.9 45.7 L66.1 46.2 L66.3 46.8 L66.5 47.4 L66.7 48.0 L66.8 48.6 L66.9 49.2 L67.0 49.8 L67.1 50.4 L67.2 51.0 L67.2 51.7 L67.2 52.3 L67.2 52.9 L67.2 53.6 L67.1 54.2 L67.1 54.9 L67.0 55.5 L66.8 56.2 L66.7 56.8 L66.5 57.4 L66.3 58.1 L66.1 58.7 L65.8 59.3 L65.5 59.9 L65.2 60.5 L64.9 61.1 L64.6 61.7 L64.2 62.3 L63.8 62.9 L63.4 63.4 L63.0 64.0 L62.5 64.5 L62.0 65.0 L61.5 65.5 L61.0 66.0 L60.5 66.4 L59.9 66.9 L59.3 67.3 L58.8 67.7 L58.1 68.1 L57.5 68.5 L56.9 68.8 L56.2 69.1 L55.5 69.4 L54.9 69.7 L54.2 69.9 L53.4 70.2 L52.7 70.3 L52.0 70.5 L51.3 70.7 L50.5 70.8 L49.7 70.9 L49.0 70.9 L48.2 71.0 L47.5 71.0 L46.7 71.0 L45.9 70.9 L45.1 70.8 L44.4 70.7 L43.6 70.6 L42.8 70.4 L42.0 70.2 L41.3 70.0 L40.5 69.8 L39.8 69.5 L39.0 69.2 L38.3 68.8 L37.6 68.5 L36.9 68.1 L36.2 67.7 L35.5 67.2 L34.8 66.7 L34.1 66.2 L33.5 65.7 L32.9 65.2 L32.3 64.6 L31.7 64.0 L31.1 63.4 L30.6 62.7 L30.0 62.1 L29.5 61.4 L29.1 60.7 L28.6 59.9 L28.2 59.2 L27.8 58.4 L27.4 57.6 L27.1 56.8 L26.8 56.0 L26.5 55.2 L26.2 54.4 L26.0 53.5 L25.8 52.6 L25.6 51.8 L25.5 50.9 L25.4 50.0 L25.3 49.1 L25.3 48.2 L25.3 47.3 L25.3 46.4 L25.4 45.5 L25.5 44.6 L25.6 43.7 L25.7 42.8 L25.9 41.9 L26.2 41.0 L26.4 40.1 L26.7 39.2 L27.1 38.3 L27.4 37.4 L27.8 36.6 L28.2 35.7 L28.7 34.9 L29.2 34.1 L29.7 33.3 L30.3 32.5 L30.9 31.8 L31.5 31.0 L32.1 30.3 L32.8 29.6 L33.5 28.9 L34.2 28.3 L34.9 27.6 L35.7 27.0 L36.5 26.4 L37.3 25.9 L38.2 25.4 L39.1 24.9 L39.9 24.4 L40.8 24.0 L41.8 23.6 L42.7 23.2 L43.7 22.9 L44.6 22.6 L45.6 22.3 L46.6 22.1 L47.6 21.9 L48.6 21.8 L49.7 21.6 L50.7 21.6 L51.7 21.5 L52.8 21.5 L53.8 21.5 L54.8 21.6 L55.9 21.7 L56.9 21.9 L58.0 22.1 L59.0 22.3 L60.0 22.5 L61.1 22.8 L62.1 23.2 L63.1 23.6 L64.1 24.0 L65.0 24.4 L66.0 24.9 L67.0 25.4 L67.9 26.0 L68.8 26.6 L69.7 27.2 L70.6 27.9 L71.4 28.6 L72.2 29.3 L73.0 30.1 L73.8 30.9 L74.6 31.7 L75.3 32.6 L76.0 33.4 L76.6 34.3 L77.2 35.3 L77.8 36.2 L78.4 37.2 L78.9 38.2 L79.4 39.2 L79.9 40.3 L80.3 41.4 L80.7 42.4 L81.0 43.5 L81.3 44.7 L81.6 45.8 L81.8 46.9 L82.0 48.1 L82.1 49.2 L82.2 50.4 L82.2 51.6 L82.2 52.7 L82.2 53.9 L82.1 55.1 L82.0 56.3 L81.9 57.4 L81.6 58.6 L81.4 59.8 L81.1 60.9 L80.8 62.1 L80.4 63.2 L80.0 64.4 L79.5 65.5 L79.0 66.6 L78.5 67.7 L77.9 68.7 L77.2 69.8 L76.6 70.8 L75.9 71.8 L75.1 72.8 L74.3 73.8 L73.5 74.7 L72.7 75.6 L71.8 76.5 L70.9 77.3 L69.9 78.1 L68.9 78.9 L67.9 79.6 L66.9 80.3 L65.8 81.0 L64.7 81.6 L63.6 82.2 L62.4 82.8 L61.3 83.3 L60.1 83.8 L58.9 84.2 L57.6 84.6 L56.4 84.9 L55.1 85.2 L53.9 85.5 L52.6 85.7 L51.3 85.8 L50.0 85.9 L48.7 86.0 L47.4 86.0 L46.1 86.0 L44.8 85.9 L43.4 85.8 L42.1 85.6 L40.8 85.4 L39.5 85.1 L38.2 84.8 L37.0 84.4 L35.7 84.0 L34.4 83.5 L33.2 83.0 L31.9 82.5 L30.7 81.9 L29.5 81.2 L28.4 80.5 L27.2 79.8 L26.1 79.0 L25.0 78.2 L24.0 77.3 L22.9 76.4 L21.9 75.5 L20.9 74.5 L20.0 73.5 L19.1 72.4 L18.2 71.4 L17.4 70.2 L16.6 69.1 L15.9 67.9 L15.2 66.7 L14.5 65.5 L13.9 64.2 L13.3 62.9 L12.8 61.6 L12.3 60.3 L11.9 58.9 L11.5 57.5 L11.2 56.2 L10.9 54.8 L10.6 53.3 L10.5 51.9 L10.3 50.5 L10.3 49.0 L10.2 47.6 L10.3 46.1 L10.3 44.7 L10.5 43.2 L10.7 41.8 L10.9 40.4 L11.2 38.9 L11.5 37.5 L11.9 36.1 L12.4 34.7 L12.9 33.3 L13.4 31.9 L14.0 30.6 L14.7 29.2 L15.4 27.9 L16.1 26.6 L16.9 25.4 L17.8 24.1 L18.7 22.9 L19.6 21.7 L20.6 20.6 L21.6 19.5 L22.7 18.4 L23.8 17.4 L24.9 16.4 L26.1 15.4 L27.4 14.5 L28.6 13.6 L29.9 12.8 L31.2 12.0 L32.6 11.3 L34.0 10.6 L35.4 10.0 L36.8 9.4 L38.3 8.8 L39.7 8.4 L41.2 7.9 L42.8 7.6 L44.3 7.2 L45.8 7.0 L47.4 6.8 L49.0 6.6 L50.5 6.5 L52.1 6.5 L53.7 6.5 L55.3 6.6 L56.9 6.7 L58.4 6.9 L60.0 7.1 L61.6 7.4 L63.1 7.8 L64.7 8.2 L66.2 8.7 L67.8 9.2 L69.3 9.8 L70.7 10.5 L72.2 11.2 L73.6 11.9 L75.1 12.8 L76.4 13.6 L77.8 14.5 L79.1 15.5 L80.4 16.5 L81.7 17.6 L82.9 18.7 L84.1 19.8 L85.2 21.0 L86.3 22.3 L87.3 23.6 L88.3 24.9 L89.3 26.2 L90.2 27.6 L91.1 29.1 L91.9 30.5 L92.7 32.0 L93.4 33.6 L94.0 35.1 L94.6 36.7 L95.1 38.3 L95.6 39.9 L96.0 41.6 L96.4 43.2 L96.7 44.9 L96.9 46.6 L97.1 48.3" transform="rotate(180 50 50)"/></svg>`,
  'm-aranami': `<svg class="tart" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g class="crest"><path class="cw" d="M-6 84 C14 70 26 50 44 40 C60 31 78 34 84 46 C88 54 82 62 74 60 C68 58 68 50 74 48"/><path class="cw thin" d="M-6 94 C20 82 40 70 58 64 C72 60 86 64 96 72"/><circle class="fm" cx="80" cy="36" r="2.6"/><circle class="fm" cx="88" cy="42" r="2"/><circle class="fm" cx="72" cy="30" r="1.8"/><circle class="fm" cx="92" cy="52" r="1.6"/></g></svg>`
};
/* ---------- 結果：タイプと産地を発表。「見に行く」で産地へ ---------- */
let LIST = null, 行き先 = '';
function shapeSVG(svg, pref){
  svg.innerHTML = `<path d="${PREF_SHAPES[pref] || ''}" fill="#c49a4a" stroke="#ffe3a3" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
  const b = svg.firstChild.getBBox(); svg.setAttribute('viewBox', [b.x, b.y, b.width || 1, b.height || 1].join(' '));
}
function showResult(){
  const { list, type } = calc(), T = TYPES[type], d = list[0];
  LIST = list; 行き先 = d.pref;
  const 順位 = {}; list.slice(0, 3).forEach((x, k) => 順位[(k + 1) + '位'] = x.name);
  記録('結果', T.name, Object.assign({}, PROFILE.reduce((a, p, k) => (profile[k] && (a[p.step] = profile[k]), a), {}), 順位));
  const 同じ = d.type === type;      // 1位のお酒が別のタイプのときは「近い」と正直に出す
  $('sPre').textContent = WORDS['タイプの前']; $('sType').textContent = T.name; $('sPost').textContent = WORDS['タイプの後']; $('sDesc').innerHTML = T.desc;
  $('sLead').textContent = 同じ ? WORDS['産地の前'] : WORDS['近いとき']; $('sPref').textContent = d.pref; $('sLead2').textContent = WORDS['産地の後']; $('goText').textContent = WORDS['見に行くボタン'];
  const cw = Math.round(Math.min(290, innerHeight * (innerHeight < 700 ? .22 : .28)));
  $('sArt').innerHTML = `<div class="bwrap ${T.motion}" style="--cw:${cw}px;--chh:${cw}px"><div class="bc"><div class="tbg" style="background-image:url(${T.img})"></div>${ART[T.motion]}</div></div><span>${T.kanji}</span>`;
  shapeSVG($('sShape'), d.pref);
  const s = $('sanchi'); s.classList.remove('go'); show('sanchi'); void s.offsetWidth; requestAnimationFrame(() => s.classList.add('go'));
  setTimeout(() => confetti('#d6ab55', .3), 300);
  自動で出発();
}
/* 発表が出そろったら、ボタンに色が満ちて自動で出発する。「ゆっくり見る」で止められる */
let 出発T = 0;
function 自動を止める(){ clearTimeout(出発T); $('goBar').getAnimations().forEach(a => a.cancel()); $('stayBtn').style.visibility = 'hidden'; }
function 自動で出発(){
  自動を止める(); const 秒 = CONF.自動; if (!(秒 > 0) || 編集) return;
  $('stayBtn').textContent = `自動で出発します（止めて、ゆっくり見る）`; $('stayBtn').style.visibility = '';
  $('goBar').animate([{ transform:'scaleX(0)' }, { transform:'scaleX(1)' }], { duration:秒 * 1000, delay:1700, fill:'both' });
  出発T = setTimeout(() => { if ($('sanchi').classList.contains('active')) $('goBtn').click(); }, 1700 + 秒 * 1000);
}
$('stayBtn').onclick = 自動を止める;
function go(){ if (!$('sanchi').classList.contains('active') || $('tabi').classList.contains('on')) return; 旅へ(行き先); }
$('goBtn').onclick = () => { 自動を止める(); go(); };

/* ---------- 地図と街（tabi.html）とのやりとり ---------- */
let 地図の準備 = null;
function 地図を読む(){
  return 地図の準備 = 地図の準備 || new Promise(ok => {
    window.地図ができた = ok;
    const f = document.createElement('iframe'); f.src = SYSTEM_URL + 'tabi.html'; f.title = '日本地図と産地の街'; $('tabi').appendChild(f);
  });
}
async function 旅へ(pref){
  const m = await 地図を読む(); 記録.画面 = pref ? '街：' + pref : '地図';
  $('tabi').classList.add('on');
  pref ? m.旅に出る(pref) : m.地図を開く();
}
function 旅を閉じる(id){ $('tabi').classList.remove('on'); show(id); }
/* tabi.html から使うもの */
window.お店 = {
  設定: () => CONF,
  産地: () => [...new Set(DRINKS.map(d => d.pref))],
  全部: () => DRINKS,
  診断した: () => !!LIST,
  タイプ名: d => (TYPES[d.type] || {}).name || '',
  料理: () => (QUESTIONS[2] || { options:[] }).options.map(o => ({ name:o.label, note:o.note })),
  // その県のお酒（診断していれば、相性のよい順）
  お酒: pref => (LIST || DRINKS).filter(d => d.pref === pref),
  // 相性のよい順にならべた県（診断していなければ、データの順）
  県の順: () => { const m = new Map(); (LIST || DRINKS).forEach((d, i) => { if (!m.has(d.pref)) m.set(d.pref, { pref:d.pref, rank:i + 1, score:d.score }); }); return [...m.values()]; },
  瓶: (d, h) => bottle(d, h),
  注文: name => openStaff(DRINKS.find(d => d.name === name)),
  好みで選ぶ: () => { $('tabi').classList.remove('on'); startQuiz(); },
  TOPへ: () => { 旅を閉じる('intro'); },
  記録: (e, d) => 記録(e, d),
  画面: n => 記録.画面 = n
};

/* ---------- 金箔の紙吹雪 ---------- */
function confetti(accent, originY){
  if (reduce) return;
  const cv = $('confetti'), app = $('app'), dpr = devicePixelRatio;
  const W = cv.width = app.clientWidth * dpr, H = cv.height = app.clientHeight * dpr;
  cv.style.width = app.clientWidth + 'px'; cv.style.height = app.clientHeight + 'px';
  const ctx = cv.getContext('2d');
  const cols = ['#a88b5a', '#e9e7e1', '#a88b5a', '#e9e7e1', '#6f5a33'];
  const oy = Math.min(H * .9, (originY || .18) * app.clientHeight * dpr);
  const ps = Array.from({ length: 110 }, () => ({
    x: W/2 + (Math.random() - .5) * 60 * dpr, y: oy, vx: (Math.random() - .5) * 11 * dpr, vy: (-Math.random() * 9 - 3) * dpr,
    w: (5 + Math.random()*6) * dpr, h: (3 + Math.random()*5) * dpr, r: Math.random()*6, vr: (Math.random() - .5) * .35,
    c: cols[Math.random()*cols.length | 0], star: Math.random() < .25 }));
  const t0 = performance.now();
  (function frame(t){
    const e = t - t0; ctx.clearRect(0, 0, W, H);
    ps.forEach(p => {
      p.vy += .28 * dpr; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, 1 - e / 3200); ctx.fillStyle = p.c;
      if (p.star){ ctx.font = `${p.w*2}px serif`; ctx.fillText('✦', -p.w, p.w); } else ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h * Math.abs(Math.cos(p.r*2)) + 1);
      ctx.restore();
    });
    if (e < 3300) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
  })(t0);
}

/* ---------- スタッフ画面 ---------- */
function openStaff(d){
  記録('スタッフに見せた', d.name);
  $('sBtl').innerHTML = bottleOnWave(d, 190, 140); $('sName').textContent = d.name; $('sKind').textContent = d.kind + '｜' + TYPES[d.type].name + 'タイプ';
  $('staff').classList.add('open');
}
$('sClose').onclick = () => $('staff').classList.remove('open');
$('staff').addEventListener('click', e => { if (e.target.id === 'staff') $('staff').classList.remove('open'); });

/* ---------- ボタン ---------- */
function startQuiz(){ 記録('はじめた', '好みで選ぶ'); phase = ASK.length ? 'profile' : 'main'; pstep = 0; profile = []; step = 0; answers = []; renderQuestion(); show('question'); }
$('startBtn').onclick = e => { burst(e.clientX, e.clientY); setTimeout(startQuiz, 200); };
$('mapBtn').onclick = () => { 記録('はじめた', '地図から選ぶ'); LIST = null; 旅へ(''); };
$('backBtn').onclick = () => {
  if (busy) return;
  if (phase === 'profile'){ if (pstep === 0){ show('intro'); return; } pstep--; renderQuestion(); return; }
  if (step === 0 && !ASK.length){ show('intro'); return; }
  if (step === 0){ phase = 'profile'; pstep = ASK.length - 1; renderQuestion(); return; }
  step--; answers.length = step; renderQuestion();
};

$('startBtn').disabled = $('mapBtn').disabled = true;
if (!編集) 記録.はじめる({ コンテンツ:'syokudoraku', 版 });
記録.画面 = 'はじめの画面';
loadData().then(() => {
  fitTitle(); splitTitle(); applyPhrase(); if (TEST && !編集 && 気づき.length) お知らせ('data.json の気になるところ\n・' + 気づき.join('\n・'));
  QUESTIONS.forEach(q => q.options.forEach(o => { const i = new Image(); i.src = o.img; }));
  $('startBtn').disabled = $('mapBtn').disabled = false;
  drawMini();
  if (編集){ 見本を出す(); return; }
  // TOPが出そろってから、裏で地図を読み込んでおく（途中で待たせないため）
  const 裏で = () => setTimeout(地図を読む, 400);
  document.readyState === 'complete' ? 裏で() : addEventListener('load', 裏で);
}).catch(err => {
  console.error(err); splitTitle();
  if (編集){ 編集.できた({ 気づき:[...気づき, err.message], 一位:{} }); return; }
  お知らせ('data.json を読み込めませんでした。\n" や , が消えていないか、最後に変えた所を見直してください。\n（' + err.message + '）');
});
["green", "brown"].forEach(g => { const i = new Image(); i.src = `${SYSTEM_URL}image/bottle_${g}.png`; });

/* 編集ページの見本：いま編集している所の画面を出す */
async function 見本を出す(){
  入口を選ぶ(編集.見る所().番号 === 1 ? 1 : 0);
  const v = 編集.見る所();                       // { 画面:'TOP' | '質問' | 'お酒', 番号, 産地 }
  if (v.画面 === '質問'){ phase = v.はじめ ? 'profile' : 'main'; pstep = step = v.番号; answers = [0, 0, 0].slice(0, v.はじめ ? 0 : v.番号); renderQuestion(); show('question'); }
  else if (v.画面 === '発表'){
    const [a, b] = QUESTIONS.map(q => q.options.length); let hit = [0, 0, 0];
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++){ answers = [i, j, 0]; if (calc().type === 't' + v.番号) hit = [i, j, 0]; }
    answers = hit; showResult();
  }
  else if (v.画面 === '地図'){ const m = await 地図を読む(); $('tabi').classList.add('on'); m.地図を開く(); }
  else if (v.画面 === 'ボトル'){ answers = [0, 0, 0]; LIST = calc().list; const m = await 地図を読む(); $('tabi').classList.add('on'); m.見本(県名(v.産地) || LIST[0].pref, true); }
  else if (v.画面 === 'お酒' && 県名(v.産地)){ const m = await 地図を読む(); $('tabi').classList.add('on'); m.見本(県名(v.産地), false, v.所); }
  編集.できた({ 気づき, 一位: 一位の数() });
}
/* 全部の答え方で、それぞれのお酒が何回1位になるか */
function 一位の数(){
  const keep = answers, n = {}; DRINKS.forEach(d => n[d.name] = 0);
  const [a, b, c] = QUESTIONS.map(q => q.options.length);
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) for (let k = 0; k < c; k++){ answers = [i, j, k]; n[calc().list[0].name]++; }
  answers = keep; return n;
}
/* 2つ目の絵：ドリンクのある県だけ金色の日本地図（画像を入れたときはその画像） */
function drawMini(){
  const has = お店.産地(), box = $('miniMap');
  if (CONF.地図の画像){ box.innerHTML = `<img class="ph" src="${CONF.地図の画像}" alt="">`; return; }
  box.innerHTML = `<svg aria-hidden="true">${Object.entries(PREF_SHAPES).sort((a, b) => has.includes(a[0]) - has.includes(b[0])).map(([n, d]) => `<path d="${d}" class="${has.includes(n) ? 'g' : ''}"/>`).join('')}</svg>`;
  const r = box.firstChild.getBBox(); box.firstChild.setAttribute('viewBox', [r.x - 12, r.y - 12, r.width + 24, r.height + 24].join(' '));
}

/* ---------- 文節ごとに区切って、言葉の途中で改行しない ---------- */
function phrase(html){
  return html.split(/(<[^>]+>)/).map(t => {
    if (!t || t.startsWith('<')) return t;
    const out = []; let cur = '';
    const isH = c => /[\u3041-\u309F]/.test(c), isP = c => /[、。！？!?）」』…・ 　]/.test(c);
    [...t].forEach((c, i, a) => {
      cur += c; const n = a[i + 1];
      if (n && (isP(c) && !isP(n) || isH(c) && !isH(n) && !/[ーっゃゅょ]/.test(n) && !isP(n) && !/[おご]/.test(c))){ out.push(cur); cur = ''; }
    });
    if (cur) out.push(cur);
    return out.length > 1 ? out.map(x => `<span class="ph">${x}</span>`).join('') : t;
  }).join('');
}
const PH_SEL = '.tipp,.tip p,.drk span,.pc .nm,.irow .nm,.dn,.q-title,.q-sub,.page-head p,.r-desc,.dcatch,.ddesc,.irow .ct2,.intro-sub,.catch,.tap-hint,.nx small';
function applyPhrase(root){
  (root || document).querySelectorAll(PH_SEL).forEach(el => { if (el.dataset.ph === el.innerHTML) return; el.innerHTML = phrase(el.innerHTML); el.dataset.ph = el.innerHTML; });
}
new MutationObserver(() => applyPhrase()).observe(document.getElementById('app').parentNode, { childList:true, subtree:true });
applyPhrase();
/* ダブルタップでの拡大を止める */
let lastT = 0, lastEl; document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastT < 320 && e.target === lastEl) e.preventDefault(); lastT = n; lastEl = e.target; }, { passive:false });
document.addEventListener('gesturestart', e => e.preventDefault());
