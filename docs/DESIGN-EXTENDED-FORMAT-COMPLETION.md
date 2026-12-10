# Phase 18C｜故事・諺と文章題の補充
- 各級16篇の独自短文。各篇の指定語は固定版JMdict語彙パックの完全一致する単一読み・出典IDに照合し、読み・書き取りを各1枚作る。原文引用ではない。既存古典教材と区別し、意味・例文・別解は人的校閲前。
- 故事・成語・諺は独自例文の表現の一部分を読みへ置換する。固定版JMdictの適用表記・読み・諺または四字熟語タグと、書き取り対象語の適用表記・読みが一致した案だけ採用。故事の由来や公式級の保証はしない。照合不一致の案は除外台帳に残す。
- 大問別練習と学習室・校閲室へ接続する。既存本文・カードID・記録・100問模試・校閲行の内容とスナップショットを変更しない。通し練習は同じ表記・本文を二度出さない。公式採点・合否・形式完全再現ではなく自己確認の練習枚数。通常級・GAS・公開不変。
- 生成: node tools/build-extended-vocab.mjs --check --fetch、node tools/build-extended-format-completion.mjs --build / --check。検証: tools/test-extended-format-completion.mjs（26シード）、tools/qa-extended-format-completion.mjs、既存回帰。公式出題級・許容字体・別解・難度・原典・人的校閲・実機は未確認。
