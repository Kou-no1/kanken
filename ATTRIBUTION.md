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
