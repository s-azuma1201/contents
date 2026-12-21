// =============================================================
//  串 × お酒 の相性計算（sindan.html と hitosara.html で共通）
//  menu-data.js と drinks-data.js のあとに読み込みます。
//
//  考え方
//   ・脂の多い串 … キレのあるお酒が脂をすっと流す
//   ・味の濃い串 … コクのあるお酒が寄り添う（濃さが近いほどよい）
//   ・あっさりした串 … 香りのよいお酒が旨みを引き立てる
// =============================================================

const PAIRING = {
  // 串とお酒の相性（だいたい 40〜110 の点数）
  score(d, s) {
    let v = 100 - .45 * Math.abs(d.koku - s.rich);
    v += .30 * (d.kire - 50) * (s.fat - 50) / 50;
    if (s.fat < 35) v += .20 * (d.kaori - 50);
    return v;
  },
  // 点数を、見せるための％（60〜96）にそろえる
  toPct(list) {
    const vals = list.map(x => x.score), lo = Math.min(...vals), hi = Math.max(...vals);
    return list.map(x => ({ ...x, pct: Math.round(60 + 36 * (hi === lo ? 1 : (x.score - lo) / (hi - lo))) }));
  },
  // このお酒に合う串（aji: "shio" | "tare" を渡すと、その味付けの串を少し優先）
  skewersFor(d, aji) {
    const list = YAKITORI.map(s => {
      let v = PAIRING.score(d, s);
      if (aji && (s.aji === aji || s.aji === "both")) v += 6;
      if (aji && s.aji && s.aji !== aji && s.aji !== "both") v -= 6;
      return { item: s, score: v };
    }).sort((a, b) => b.score - a.score);
    return PAIRING.toPct(list);
  },
  // この串に合う理由のひとこと（how: 酒診断で選んだ楽しみ方 "nagasu" | "yorisou"）
  reason(d, s, how) {
    if (how === "nagasu") return `${s.name}の脂や味わいを、${d.name}のキレがすっと流してくれます。`;
    if (how === "yorisou") return `${s.name}の旨みに、${d.name}のコクがやさしく寄り添います。`;
    if (s.fat >= 65 && d.kire >= 65) return `${s.name}のたっぷりの脂を、${d.name}のキレがすっと流してくれます。`;
    if (s.rich >= 70 && d.koku >= 60) return `${s.name}の濃い味わいを、${d.name}のコクがやさしく包み込みます。`;
    if (s.fat < 35 && d.kaori >= 60) return `あっさりした${s.name}の旨みを、${d.name}の香りが引き立てます。`;
    if (d.fizz) return `${d.name}の爽やかな炭酸が、焼きたての${s.name}の香ばしさを引き立てます。`;
    return `${s.name}と${d.name}は、味の濃さがちょうどよく釣り合う組み合わせです。`;
  },
};
