# Phase 14B｜対義・類義・同音異義語の学習室
- 各級24組（対義・対照8、類義8、同音異義8）、計48組・144枚。対義語は特定の観点における対照を含み、類義語は意味の重なりとニュアンスの差を説明する。比較1枚、相互の語を思い出す2枚（同音異義語は文脈二択2枚）。
- 各語の表記・読みを固定版JMdictと完全一致照合。読みと表記の適用制限を守る。候補字集合は累積、各組の少なくとも一字はその級側候補。辞書収録は公式配当を証明しない。意味・関係・用例は独自編集で人的校閲前。別の正答を排除しない。
- 上位級学習室に専用導線と3分野。通常の得点、復習記録、既存カードID、通常級、GAS、本番配信を変更しない。生成物がない場合は追加機能を隠す。
- 生成：node tools/build-extended-vocab.mjs --check --fetch、node tools/build-extended-relations.mjs --build、同 --check。検証：node tools/test-extended-relations.mjs、node tools/validate.mjs、既存回帰、node tools/qa-extended-relations.mjs。公式範囲・人的校閲・iPad等の端末実機は未確認。
