# 漢字マスタ一次データの配置先

フェーズ9では、ここへ `mimneko/kanji-data` の一次データを置いてから `tools/build-kanji.mjs` を作成・実行します。現在は元データが未配置のため、既存の20字サンプルを上書きしません。

## 必要な5ファイル

ファイル名を変更せず、UTF-8のまま配置してください。

1. `漢検漢字辞典漢字.csv`
2. `部首一覧.csv`
3. `常用漢字表本表.json`
4. `常用漢字表付表.json`
5. `教育漢字.csv`

取得元: [mimneko/kanji-data](https://github.com/mimneko/kanji-data)

## ライセンス

取得元リポジトリは、2026年8月10日の確認時点で [CC0 1.0 Universal](https://github.com/mimneko/kanji-data/blob/main/LICENSE) です。再利用・加工・再配布が可能ですが、データは無保証です。出典と取得時点を追跡できるよう、配置時に `manifest.json` の `revision` を取得元コミットIDへ更新してください。

生成後は、漢検公式の[級別漢字表](https://www.kanken.or.jp/kanken/outline/data/outline_degree_national_list20200217.pdf)とも313字を照合します。

## 配置後の進行

5ファイルを配置したら、Codexへ「一次データを配置した」と伝えてください。実ファイルの列名・JSON構造を確認してから、値を推測せずに次を実装します。

- `tools/build-kanji.mjs`
- 313字の `data/kanji4.json`
- 1026字の `data/kanji_base1026.json`
- 116語の `data/exceptions.json`
- 39ステップの `data/steps.json`

