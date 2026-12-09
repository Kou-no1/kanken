# Phase 13D｜準1級・1級の四字熟語自己確認

- 固定版JMdict（Phase 13Cと同一SHA-256・CC BY-SA 4.0）から四字熟語タグのある4漢字の表記だけを抽出。対象級の候補字集合と完全一致し、新出候補を含むものを選ぶ。符号位置・異体字の自動同値化は行わない。
- 表記・読み・語義の適用制限を確認し、同一表記の読みを勝手に間引かない。俗語等・不規則な表記・読み・同音異表記の曖昧さを保守的に除外。読みと1字穴埋めは自己確認のみ、公式範囲・語義・許容字体は未確認。語義の英訳は転載しない。
- 既存の出典付き練習およびPhase 13Cの辞書語彙を重複収録しない。既存カードID、保存キー、保存版、通常級の教材・採点・配信・GASは変更しない。
- 生成済みパックがない段階では四字熟語の新分野を表示せず、既存の自己確認を維持する。破損資料・その他の通信失敗はエラーにし、既存記録を上書きしない。
- 生成・検証: `node tools/build-extended-vocab.mjs --check --fetch`、`node tools/build-extended-yoji.mjs --build`、`node tools/build-extended-yoji.mjs --check`、`node tools/test-extended-yoji.mjs`、`node tools/validate.mjs`、既存Node回帰と実機確認。固定フィクスチャのみの場合は `node tools/test-extended-yoji.mjs --fixture-only`。
- 配信許可リストに含めず、開発限定のままとする。人による語義・問題形式・公式範囲・字体確認は別工程。

実データ生成・全回帰・実機の結果は未記入。検証完了後に別途記録する。
