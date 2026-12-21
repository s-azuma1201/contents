// =============================================================
//  一鶴乃鳥 メニューデータ（ひと皿めぐり・酒診断で共通に使う）
//  お店から届いたメニューを、届いた順にためていくファイルです。
//
//  id      : 画像ファイル名（images/<id>.webp）と同じ
//  name    : メニュー名（お店の表記どおり）
//  price   : 税込価格（円）
//  note    : お店のコメント（届いたものだけ・原文のまま）
//  desc    : ひと皿めぐりのカードの紹介文（1〜2文）
//  aji     : 味付け  "shio"（塩） | "tare"（タレ） | "both"（塩・タレ選べる） | null（塩・タレ以外）
//  ajiFrom : "store" = お店の指定 ／ "photo" = 写真から推定した仮の値（お店に確認する）
//  rare    : 希少部位
//  fat     : 脂の多さ（0〜100）  rich : 味の濃さ（0〜100）… 酒診断の相性計算に使う（仮の値。お店と調整）
// =============================================================

// ---- お店のこだわり（ひと皿めぐりのカード・ページ下部で使う） ----
const KODAWARI = {
  sumi: { title: "備長炭", text: "備長炭でじっくり、ジュワ〜っと丁寧に焼き上げています。" },
  tare: { title: "秘蔵のタレ", text: "選りすぐりの材料をベースに、時間を惜しまず吟味を重ねた秘蔵の醤油だれ。" },
  shio: { title: "オリジナルの塩", text: "国内各地の天然塩を何種類もブレンドした、旨みを引き出すオリジナルの塩。" },
};

const YAKITORI = [
  // ---- 1回目（2026-12-21 受領） ----
  { id: "coachin_momo", fat: 60, rich: 55, name: "名古屋コーチンもも", price: 462, aji: "shio", ajiFrom: "photo",
    desc: "日本三大地鶏・名古屋コーチンのもも肉。しっかりとした歯ごたえと、噛むほどにあふれる濃い旨みをどうぞ。" },
  { id: "coachin_kawa", fat: 90, rich: 60, name: "名古屋コーチン皮", price: 412, aji: "shio", ajiFrom: "photo",
    note: "たっぷり脂の乗った絶品の旨さ",
    desc: "名古屋コーチンの皮を、余分な脂を落としながら香ばしく。とろける脂の甘みがクセになります。" },
  { id: "coachin_mune_wasabi", fat: 15, rich: 25, name: "名古屋コーチン胸わさび", price: 412, aji: "shio", ajiFrom: "photo",
    note: "わさびの風味がひときわ味を引き立たせます",
    desc: "しっとり焼き上げた名古屋コーチンの胸肉に、ツンと爽やかなわさびをのせて。胸肉の上品な旨みが際立つ、さっぱりとした一串です。" },
  { id: "shirokimo", fat: 85, rich: 85, name: "白肝", price: 319, aji: "shio", ajiFrom: "store",
    note: "人気の一串（塩がおすすめです）",
    desc: "脂がのった希少な白レバー。とろりとなめらかな舌ざわりと濃厚なコクは、まるでフォアグラのよう。" },
  { id: "negima", fat: 50, rich: 50, name: "ねぎま（塩・たれ）", price: 214, aji: "both", ajiFrom: "store",
    note: "人気の定番商品",
    desc: "ジューシーなもも肉と、焼いて甘みを増した長ねぎの名コンビ。迷ったらまずはこの一串から。" },
  { id: "seseri", fat: 65, rich: 60, name: "せせり", price: 214, aji: "tare", ajiFrom: "photo",
    note: "鶏のクビの部位です",
    desc: "よく動く首の肉なので、身がぷりっと締まって弾力たっぷり。噛むほどにじゅわっと脂の旨みが広がります。" },
  { id: "kawa", fat: 85, rich: 50, name: "皮", price: 126, aji: "shio", ajiFrom: "photo",
    desc: "じっくり焼いて、外はカリッ、中はもっちり。香ばしさと脂の甘みで、お酒がすすむ定番です。" },
  { id: "sunagimo", fat: 15, rich: 35, name: "砂肝", price: 170, aji: "shio", ajiFrom: "photo",
    desc: "コリコリと小気味よい歯ごたえが魅力。クセが少なく、噛むほどにあっさりとした旨みが出てきます。" },
  { id: "engawa", fat: 55, rich: 45, name: "えんがわ", price: 143, aji: "shio", ajiFrom: "photo",
    desc: "歯ごたえと脂のバランスがよく、噛むほどに旨みがにじむ通好みの一串。珍しい部位なので、ぜひ一度お試しを。" },
  { id: "nankotsu", fat: 20, rich: 35, name: "ナンコツ", price: 170, aji: "shio", ajiFrom: "photo",
    desc: "コリコリ、ポリポリと軽快な食感がたまらない。香ばしく焼き上げた、ビールにもハイボールにも合うおつまみ串です。" },
  { id: "kokoro", fat: 40, rich: 45, name: "こころ（心臓）", price: 170, aji: "shio", ajiFrom: "photo",
    desc: "鶏の心臓は、プリッと弾む歯ごたえとあっさりした味わい。クセが少なく、レバーが苦手な方にもおすすめです。" },
  { id: "harami", fat: 60, rich: 50, name: "ハラミ", price: 192, aji: "shio", ajiFrom: "photo",
    desc: "脂と赤身のバランスがよい、横隔膜まわりの部位。やわらかい身から、じゅわっと肉汁があふれます。" },
  { id: "tsunagi", fat: 60, rich: 75, name: "つなぎ", price: 291, aji: "tare", ajiFrom: "photo", rare: true,
    note: "心臓と砂肝をつなぐ希少部位です。ほろ苦さと脂が絶妙です。",
    desc: "心臓と砂肝のあいだの、ほんの少ししか取れない部位。ほろ苦さと脂の甘みが重なる、大人の味わいです。" },
  { id: "chochin", fat: 70, rich: 85, name: "ちょうちん", price: 275, aji: "tare", ajiFrom: "photo", rare: true,
    note: "希少部位です。",
    desc: "卵になる前の黄身と卵管をいっしょに焼いた希少部位。口の中でぷちっとはじける濃厚な黄身は、ちょうちんならではのおいしさです。" },
  { id: "namaham_cheese", fat: 70, rich: 70, name: "生ハムチーズ", price: 429, aji: null,
    desc: "とろけるチーズに、生ハムの塩気が好相性。焼き鳥の合間にうれしい、ワインや洋酒にも合う一串です。" },

  // ---- 2回目（2026-12-21 受領） ※写真は黒い無地の皿 ----
  { id: "tsukimi_tsukune", fat: 60, rich: 85, name: "月見つくね", price: 522, aji: "tare", ajiFrom: "photo",
    desc: "ふんわり焼き上げたつくねを、濃厚な卵黄にくぐらせて。タレと黄身がからむ、まろやかなおいしさです。" },
  { id: "cheesemayo_tsukune", fat: 85, rich: 90, name: "チーズマヨつくね", price: 506, aji: null,
    desc: "つくねにとろ〜りチーズとマヨネーズを重ねた、ボリューム満点の一串。こってり好きにはたまらない味です。" },
  { id: "sasami_umeshiso", fat: 10, rich: 30, name: "ささみ梅しそ", price: 220, aji: null,
    desc: "しっとりやわらかなささみに、梅の酸味と大葉の香りをたっぷりと。さっぱり食べられて、口直しにもぴったりです。" },
  { id: "yaki_tomato", fat: 5, rich: 20, name: "焼きトマト", price: 198, aji: null,
    desc: "焼くことで甘みがぎゅっと凝縮したプチトマト。あつあつジューシーで、焼き鳥の合間のひと休みにどうぞ。" },
];

// ---- 画面素材（assets/） ----
//   logo.jpg            ロゴ（69×47px。本番では大きいサイズが必要）
//   plates_overhead.jpg お皿がずらりと並ぶ俯瞰写真（480×480）… TOP・ひと皿めぐりの最初の画面用
//   obi_whisky.jpg      ウイスキーと串の写真（480×480）… 帯（バナー）用
//   wood.webp           ひと皿めぐりの背景の木のテーブル（tools/make_wood.py で作成）
//   plates/plate_01〜10.webp  俯瞰写真から切り抜いたお皿（背景透過・tools/cut_plates.py で作成）
