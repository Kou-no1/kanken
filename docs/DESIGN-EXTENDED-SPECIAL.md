# Phase 14A｜義訓・熟字訓、当て字、国字
- 漢検公式の審査基準 https://www.kanken.or.jp/kanken/grades/overview/ に両級の熟字訓・当て字・国字がある。個別の語の出題級までは保証しない。
- 固定版JMdictの読みタグ gikun（義訓または熟字訓）と表記タグ ateji（音を当てる表記）を使用。タグなしの語を推測で分類しない。同表記の全適用読みを保持し、不適切・不規則な項目を保守的に除外。既存常用漢字付表と四字熟語パックの語は除く。候補字集合との完全一致で分離。既存の辞書読みカードが同じ場合はIDを共用し、別の復習記録を作らない。
- 国字は漢字ペディアの個別ページで国字表示・読み・級を確認した準1級側9字と1級側14字。候補台帳の参照URLと一致。独自例文・説明を併記し、指定した国字の書き取り見本を表示。別解・公式許容字体の自動判定はしない。
- 開発限定の学習室に4分野を追加。出典付き自己評価・復習のみで、正式な合否判定・通常級の教材・GAS・保存版・既存ID・公開環境は不変。国字の説明・例文は人的校閲前。
- 生成: node tools/build-extended-vocab.mjs --check --fetch、node tools/build-extended-special.mjs --build、同 --check。検証: node tools/test-extended-special.mjs、node tools/validate.mjs、既存回帰。実機検証は別工程。
