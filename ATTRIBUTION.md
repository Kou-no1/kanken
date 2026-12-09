# 出典

## 漢字の級区分・音訓・用例

mimneko/kanji-data — CC0 1.0 Universal
https://github.com/mimneko/kanji-data
（原典：日本漢字能力検定協会『漢検漢字辞典』／文化庁「常用漢字表」）

## 部首・画数

KANJIDIC2 — Electronic Dictionary Research and Development Group
CC BY-SA 4.0 / https://www.edrdg.org/

KANJIDIC2の辞書値を抽出し、部首文字を端末で表示できる通常字形へ変換しています。4級はユーザー提供の検証済みseed、5〜10級は `data/source/school_kanjidic.json` の固定スナップショットを使用します。

## 熟語の読み

JMdict — Electronic Dictionary Research and Development Group
CC BY-SA 4.0 / https://www.edrdg.org/

4級はユーザー提供の読み解決データ、5〜10級は `data/source/school_jmdict.json` の候補から、一意に読める語のみ問題生成に使います。ひらがな表示へ正規化しています。読み・部首・画数を含む派生教材データは同じ [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 条件で提供し、アプリコードのライセンスとは区別します。

5〜10級向け辞書資料の取得URL・取得時刻・圧縮ファイルのSHA-256は [school_manifest.json](data/source/school_manifest.json) に記録しています。mimneko/kanji-dataの固定リビジョンは [一次資料の記録](data/source/README.md) を参照してください。

## 級の概要・検定構成

日本漢字能力検定協会 — [各級の概要](https://www.kanken.or.jp/kanken/grades/overview/)・[問題例](https://www.kanken.or.jp/kanken/grades/sample/)

対象字数、制限時間、満点、合格目安と2026年度第1回の分野別配点を設定値に用いています。問題文や図版の転載は行っていません。将来の出題構成を保証するものではありません。

## 上位級の字形・部首・画数

KANJIDIC2 (Electronic Dictionary Research and Development Group) を scriptin/jmdict-simplified および jkindrix/japanese-language-data の固定リビジョンから取得したデータに基づきます。CC BY-SA 4.0。抽出元: https://github.com/jkindrix/japanese-language-data/blob/04014e06019fc9d4af76e6dbb64ec709fe863c4d/data/core/kanji-joyo.json 。出典・ライセンス情報: https://www.edrdg.org/edrdg/licence.html 。自作問題は公式過去問の本文を転載せず、未校閲の練習教材として区別します。

## 上位級の不足字用の読み参照（2026-12-08）

日本漢字能力検定協会「漢字ペディア」 https://www.kanjipedia.jp/ の個別項目で13字の読みを照合しました。項目URL、確認日、読みの種類は `data/source/upper-reference-readings.json` に記録。用語の読みという事実のみ参照し、辞書本文・図版・検定問題は転載せず問題文は独自作成。個別の級別読み範囲・商用利用条件・全教材の校閲は未確認です。

## Phase 8B 開発用辞書
KANJIDIC2 (EDRDG) via scriptin/jmdict-simplified and jkindrix/japanese-language-data、固定リビジョン `04014e06019fc9d4af76e6dbb64ec709fe863c4d` の [data/core/kanji.json](https://github.com/jkindrix/japanese-language-data/blob/04014e06019fc9d4af76e6dbb64ec709fe863c4d/data/core/kanji.json) から日本語音訓・画数・部首番号を抽出。辞書派生物・カードは [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) / [EDRDG license](https://www.edrdg.org/edrdg/licence.html)。名乗り・SKIPコード・他言語語義は取り込まない。漢検の採点基準との一致を保証しない。

## 筆順見本（Phase 10C）
KanjiVG — Copyright (C) 2009/2010/2011 Ulrich Apel、[KanjiVG](https://kanjivg.tagaini.net/) / [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。固定版 [r20250816](https://github.com/KanjiVG/kanjivg/tree/bd13ffbcc9d85cb86ae98bbbf001d9069220b901) の標準字形のSVGから、原資料の path の d 属性のみを順番のまま抽出し、JSON化してCanvasに描画します。形状や順序は変更していません。派生する筆順データ `data/strokes/grade10-*.json` は同じCC BY-SA 3.0で提供します。元字形へのリンクとblob SHAを各項目に記録しています。検定協会の公式採点基準ではありません。

Phase 10D：9級160字を同じ固定版・同じライセンスで追加。data/strokes/grade9-*.json はCC BY-SA 3.0。収録台帳 manifest.json に完全取得した級だけを登録します。

Phase 10D-B：小学1〜6年生（10〜5級）の教育漢字1,026字・9,662画を収録。全66パック `data/strokes/grade*.json` に同じ固定版KanjiVGの出典、blob SHA、CC BY-SA 3.0を適用します。
