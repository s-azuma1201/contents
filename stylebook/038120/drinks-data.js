// =============================================================
//  一鶴乃鳥 お酒データ（酒診断 sindan.html で使う）
//  ※ いまは「種類」だけの仮データです。お店の実際の銘柄が届いたら、
//    name / style を書き換え、味の数値を調整してください。
//
//  id     : 半角英数字（URL の ?drink= で使う）
//  name   : 表示名
//  style  : ひとことの説明
//  kind   : 絵の種類  "sake"（徳利とおちょこ）| "rock"（ロックグラス）| "tall"（背の高いグラス）| "beer"（ジョッキ）
//  color  : 絵のお酒の色
//  kire   : キレ・すっきり感（0〜100）
//  koku   : コク・濃さ（0〜100）
//  kaori  : 香りの華やかさ（0〜100）
//  fizz   : 炭酸（true / false）
//  warm   : 温かい飲み方（燗・お湯割り）
// =============================================================

const DRINKS = [
  { id: "karakuchi",  name: "辛口純米酒（冷や）",   kind: "sake", color: "#f3ead2", kire: 75, koku: 55, kaori: 30,
    style: "キリッと辛口。脂ののった串の後味をすっと切ってくれる、焼き鳥の定番。" },
  { id: "ginjo",      name: "純米吟醸（冷酒）",     kind: "sake", color: "#eef0de", kire: 55, koku: 35, kaori: 85,
    style: "果実のような華やかな香り。塩で焼いた淡い串の上品な旨みを引き立てます。" },
  { id: "nurukan",    name: "純米酒（ぬる燗）",     kind: "sake", color: "#f0dfb4", kire: 30, koku: 80, kaori: 40, warm: true,
    style: "温めるとふくらむ米の旨み。タレの甘辛さや、レバーのコクにそっと寄り添います。" },
  { id: "imo_oyu",    name: "芋焼酎（お湯割り）",   kind: "rock", color: "#f2e2c0", kire: 25, koku: 85, kaori: 70, warm: true,
    style: "ふわりと立つ芋の甘い香り。濃いめのタレや脂の多い串と、じっくり楽しむ一杯。" },
  { id: "imo_soda",   name: "芋焼酎（ソーダ割り）", kind: "tall", color: "#f4ecd6", kire: 65, koku: 55, kaori: 65, fizz: true,
    style: "芋の香ばしさに、炭酸の爽快感。香ばしく焼けた皮やつくねとよく合います。" },
  { id: "mugi_rock",  name: "麦焼酎（ロック）",     kind: "rock", color: "#f1e6c8", kire: 70, koku: 45, kaori: 50,
    style: "麦の香ばしさと、すっきりした飲み口。どんな串にも合わせやすい万能選手。" },
  { id: "highball",   name: "ハイボール",          kind: "tall", color: "#e9b85a", kire: 90, koku: 30, kaori: 45, fizz: true,
    style: "ウイスキーの香りを炭酸でキリッと。塩の串も脂の串も、軽やかに流してくれます。" },
  { id: "beer",       name: "生ビール",            kind: "beer", color: "#e8a92e", kire: 85, koku: 40, kaori: 30, fizz: true,
    style: "まずはこれで乾杯。ほろ苦さと炭酸が、焼きたての串の香ばしさを引き立てます。" },
  { id: "lemon_sour", name: "レモンサワー",        kind: "tall", color: "#f3efbe", kire: 95, koku: 15, kaori: 40, fizz: true,
    style: "レモンの酸味でさっぱり。脂の多い串のあとの口直しにもぴったり。" },
  { id: "umeshu",     name: "梅酒（ロック）",       kind: "rock", color: "#d99a3e", kire: 20, koku: 65, kaori: 80,
    style: "梅のやさしい甘みと香り。チーズやつくねなど、こってりした串と相性よし。" },
];
