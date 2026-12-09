# Phase 13E｜四字熟語の意味・逆引き・用例

準1級側32語・1級側32語、計64語を選び、意味・意味からの逆引き・用例穴埋めの各3枚（計192枚）を独自編集した。対象語はPhase 13Dの固定辞書パックと完全一致させ、読みと辞書項目IDを既存データから参照する。意味・用例は辞書の英訳や日本語辞書の転載ではなく独自の案で、専門家の校閲前。正式な出題範囲や別解は未確認。文脈穴埋め・逆引きは解答例の確認であり、一意の正解とは断定しない。

上位級学習室に直接導線を設置。教材は既存の校閲前モードで学び、保存・採点・通常のSRSと分離する。出典付き自己確認29,998枚のカードIDと保存版は不変。通常級レジストリ・本番配信・GASは変更しない。

- tools/extended-preview/data/yoji-context-drafts.json: 独自編集案
- tools/extended-preview/yoji-context-model.js: 辞書語と完全一致照合し3種類のカードを生成
- tools/extended-preview/learn-model.js / learn.js: 既存の開発限定学習室に追加
- tools/test-extended-yoji-context.mjs: 語の一致、件数、空欄、重複、解答漏えい、旧記録・保存分離のテスト

検証: node tools/test-extended-yoji-context.mjs、node tools/validate.mjs、既存Node回帰、node tools/build-release.mjs --check。人的校閲・端末実機は別工程。四字熟語の構成・故事由来については根拠を別途確認して次段階で追加する。

Phase 13Fで各級32語を追加し、合計128語・384枚とした。既存64語・192枚は内容とIDを維持。詳細は DESIGN-EXTENDED-YOJI-DEEP.md。
