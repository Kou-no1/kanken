# 漢字マスタ一次データ

このフォルダの5ファイルは `tools/fetch-source.mjs` が、`mimneko/kanji-data` の固定コミットから取得します。取得コミットと各ファイルのSHA-256は `manifest.json` に記録されます。

## 必要な5ファイル

取得対象は次の5件です。

1. `漢検漢字辞典漢字.csv`
2. `部首一覧.csv`
3. `常用漢字表本表.json`
4. `常用漢字表付表.json`
5. `教育漢字.csv`

取得元: [mimneko/kanji-data](https://github.com/mimneko/kanji-data)
固定リビジョン: `0be3577f7939ec85d2b4e373a7a94262e7449e13`

```sh
node tools/fetch-source.mjs
```

Windows環境で証明書エラーになる場合は、OSの証明書ストアを使って実行します。

```sh
node --use-system-ca tools/fetch-source.mjs
```

## ライセンス

取得元リポジトリは、2026年8月10日の確認時点で [CC0 1.0 Universal](https://github.com/mimneko/kanji-data/blob/main/LICENSE) です。再利用・加工・再配布が可能ですが、データは無保証です。

生成後は、漢検公式の[級別漢字表](https://www.kanken.or.jp/kanken/outline/data/outline_degree_national_list20200217.pdf)とも313字を照合します。

## データ上の制約

- `部首一覧.csv` は214部首の一覧で、漢字から部首を引く対応表ではありません。
- 5ファイルには漢字ごとの総画数や「中学校で学習する読み」の印はありません。
- 部首・画数は検証済みの `data/kanji4.seed.json` をそのまま使い、`tools/build-kanji.mjs` は値を再生成せず `step` だけを割り当てます。
- `bushuConfidence: "check"` の52字は `data/bushu-check.csv` で目視確認します。

## 読み診断データの再生成

`常用漢字表本表.json` と `data/kanji_base1026.json` から、値を補完せず診断問題を再生成できます。`data/kanji4.seed.json` は、表示用例を1026字＋新出313字の範囲内に絞るためだけに使います。

```sh
node tools/build-yomi-base.mjs
node tools/test-diagnostic.mjs
```

元表で読み欄が空の項目は推測せず、`q_yomi_base.json` の `omittedEmptyReadings` に記録します。範囲外字を含む用例は問題から外し、`omittedOutOfRangeExamples` に記録します。

