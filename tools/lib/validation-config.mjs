// 漢検4級アプリ — データ検証で共有する分野・件数・称号の固定値
export const fieldByFile = new Map([
  ["q_yomi.json", "yomi"], ["q_yomi_base.json", "yomi"], ["q_doon.json", "doon"],
  ["q_shikibetsu.json", "shikibetsu"], ["q_kousei.json", "kousei"], ["q_bushu.json", "bushu"],
  ["q_taigi.json", "taigi"], ["q_okurigana.json", "okurigana"], ["q_yoji.json", "yoji"],
  ["q_goji.json", "goji"], ["q_kakitori.json", "kakitori"]
]);

export const generatedTargetCounts = new Map([
  ["q_yomi.json", 400], ["q_kakitori.json", 400], ["q_bushu.json", 313],
  ["q_okurigana.json", 80], ["q_shikibetsu.json", 60], ["q_doon.json", 150]
]);

export const knownTitles = new Map([
  ["初志貫徹", "しょしかんてつ"], ["一意専心", "いちいせんしん"],
  ["日進月歩", "にっしんげっぽ"], ["切磋琢磨", "せっさたくま"],
  ["不撓不屈", "ふとうふくつ"], ["温故知新", "おんこちしん"],
  ["有言実行", "ゆうげんじっこう"], ["七転八起", "しちてんはっき"],
  ["粉骨砕身", "ふんこつさいしん"], ["臥薪嘗胆", "がしんしょうたん"],
  ["大器晩成", "たいきばんせい"], ["完全無欠", "かんぜんむけつ"],
  ["電光石火", "でんこうせっか"], ["一騎当千", "いっきとうせん"]
]);
