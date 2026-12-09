/* =========================================================
   記録の部品（全コンテンツ・全店舗で共通）
   ---------------------------------------------------------
   置き場所：contents の一番上（このファイル1つだけ）
   各コンテンツは <script src="../../kiroku.js"></script> で読み込みます。

   ★ 編集するのは、下の 受付URL だけです ★
     受付（GAS）を公開したときの「ウェブアプリのURL」を貼ってください。
     空のままだと、何も送りません（画面の動きには影響しません）。

   コンテンツ側での使い方：
     記録.はじめる({ コンテンツ:'beer', 版:'2026-12-08' });   ← 1回だけ（「開いた」を送る）
     記録('最後まで');                                         ← イベントだけ
     記録('スタッフに見せた', '彗〜シャア〜');                 ← イベント＋内容
     記録('結果', '日輪', { 性別:'女性', 年齢:'35歳未満' });  ← 右の列を足したいとき
     記録.画面 = '質問3';                                      ← いまの画面（閉じたときに送る）
     記録.リンク('../../000TOP/' + 記録.店舗 + '/', { back:'beer' })  ← 記録の情報を引きつぐURL

   自動で付くもの：店舗ID（フォルダ名）・訪問ID・端末ID・端末・来た道・経過秒・版
   テスト：URLの最後に ?test=1 を付けて開くと「テスト」タブに入ります（次のページにも引きつぎます）
   ========================================================= */
(function () {
  var 受付URL = 'https://script.google.com/macros/s/AKfycbxcP8tfKy_wlWDPhncn2p_g57OXGoMDSxqnecgyqd6e7Na4TTKdI8WxUq3PObwbT4cv/exec';

  var q = new URLSearchParams(location.search);
  var t0 = Date.now();

  // 店舗ID：自分のフォルダ名（6桁の数字）。なければQRの #店舗ID や ?shop_id=
  var 店舗 = (function () {
    var seg = location.pathname.split('/').filter(function (s) { return /^\d{6}$/.test(s); });
    if (seg.length) return seg[seg.length - 1];
    var h = location.hash.replace('#', '').trim(), s = q.get('shop_id') || q.get('cd') || '';
    return /^\d{6}$/.test(h) ? h : /^\d{6}$/.test(s) ? s : '';
  })();

  // 端末ID：QRアンケートから来た ?device_id= を引きつぐ。なければこの端末で1つ作って覚えておく
  var 端末ID = q.get('device_id') || '';
  try {
    if (端末ID) localStorage.setItem('device_id', 端末ID);
    else 端末ID = localStorage.getItem('device_id') || '';
    if (!端末ID) { 端末ID = 'dev_' + rnd(10); localStorage.setItem('device_id', 端末ID); }
  } catch (e) { if (!端末ID) 端末ID = 'dev_' + rnd(10); }

  // 訪問ID：TOPから来たら引きつぐ。なければ新しく作る（QRを読むたびに新しい訪問）
  var 訪問ID = q.get('v') || ('v_' + rnd(8));

  // テスト：?test=1 で開いたら、このあとのページも全部テスト扱い
  var テスト = q.get('test') === '1';

  var ua = navigator.userAgent;
  var 端末 = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad'
    : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'Mac' : 'その他';
  if (/Line\//.test(ua)) 端末 += '（LINE）'; else if (/Instagram/.test(ua)) 端末 += '（Instagram）';

  var 設定 = { コンテンツ: '', 版: '', 来た道: '' };
  var 閉じた済み = false, 移動中 = false;

  function rnd(n) {
    var c = 'abcdefghijkmnpqrstuvwxyz23456789', s = '';
    for (var i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  }

  function 中身(event, detail, extra) {
    return JSON.stringify({
      content: 設定.コンテンツ, shop_id: 店舗, test: テスト ? 1 : 0,
      visit_id: 訪問ID, device_id: 端末ID, device: 端末, via: 設定.来た道,
      sec: Math.round((Date.now() - t0) / 1000), version: 設定.版,
      event: event, detail: detail == null ? '' : String(detail), extra: extra || {}
    });
  }

  // 送る（お客さんの画面は待たせない。ページを移るときも届くように keepalive）
  function 記録(event, detail, extra) {
    if (!設定.コンテンツ) return;
    var body = 中身(event, detail, extra);
    if (テスト && window.console) console.log('[記録]', event, detail || '', extra || '');
    if (!受付URL) return;
    try {
      fetch(受付URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: body })
        .catch(function () {});
    } catch (e) {}
  }

  // 最初に1回：コンテンツ名と版を決めて「開いた」を送る
  記録.はじめる = function (o) {
    設定.コンテンツ = o.コンテンツ;
    設定.版 = o.版 || '';
    設定.来た道 = o.来た道 || (q.get('from') === 'top' ? 'TOP経由' : 'QR直接');
    if (o.開いた !== false) 記録(o.開いたの名前 || '開いた', o.内容 || '');
  };

  // ページを閉じた・ほかのアプリに移ったときに、最後にいた画面を送る（1回だけ）
  記録.画面 = '';
  function 閉じた() {
    if (閉じた済み || 移動中 || !設定.コンテンツ || !受付URL) return;
    閉じた済み = true;
    var body = 中身('閉じた', 記録.画面);
    try {
      if (navigator.sendBeacon) navigator.sendBeacon(受付URL, new Blob([body], { type: 'text/plain' }));
      else 記録('閉じた', 記録.画面);
    } catch (e) {}
  }
  addEventListener('pagehide', 閉じた);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') 閉じた(); });
  // 戻るボタンなどで、このページにもう一度戻ってきたとき
  addEventListener('pageshow', function (e) { if (e.persisted) { 閉じた済み = false; 移動中 = false; } });

  // ほかのコンテンツ・TOPへのURL（端末ID・訪問ID・テストを引きつぐ）
  記録.リンク = function (url, add) {
    var p = new URLSearchParams();
    p.set('device_id', 端末ID);
    p.set('v', 訪問ID);
    if (テスト) p.set('test', '1');
    if (add) Object.keys(add).forEach(function (k) { p.set(k, add[k]); });
    return url + (url.indexOf('?') < 0 ? '?' : '&') + p.toString() + (店舗 ? '#' + 店舗 : '');
  };
  // 自分でページを移るとき（閉じた、を送らないため）
  記録.移動 = function (url) { 移動中 = true; location.href = url; };
  記録.置きかえ = function (url) { 移動中 = true; location.replace(url); };

  記録.店舗 = 店舗;
  記録.訪問ID = 訪問ID;
  記録.テスト = テスト;
  window.記録 = 記録;
})();
