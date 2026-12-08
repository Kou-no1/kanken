// 漢検まなび帖 — 級別レポート仕様。tools/build-grade-config.mjsで生成。
const GRADE_INFO = Object.freeze({
  "2": {
    "label": "2級",
    "totalKanji": 185,
    "totalPoints": 200,
    "passScore": 160,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        30
      ],
      [
        "onkun",
        "音訓読み",
        10
      ],
      [
        "kousei",
        "熟語の構成",
        20
      ],
      [
        "yoji",
        "四字熟語（書き取り）",
        20
      ],
      [
        "yojiMeaning",
        "四字熟語（意味）",
        10
      ],
      [
        "taigi",
        "対義語・類義語",
        20
      ],
      [
        "doon",
        "同音・同訓異字",
        20
      ],
      [
        "goji",
        "誤字訂正",
        10
      ],
      [
        "okurigana",
        "漢字と送り仮名",
        10
      ],
      [
        "kakitori",
        "書き取り",
        50
      ]
    ]
  },
  "3": {
    "label": "3級",
    "totalKanji": 284,
    "totalPoints": 200,
    "passScore": 140,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        30
      ],
      [
        "doon",
        "同音・同訓異字",
        30
      ],
      [
        "shikibetsu",
        "漢字識別",
        10
      ],
      [
        "kousei",
        "熟語の構成",
        20
      ],
      [
        "bushu",
        "部首・部首名",
        10
      ],
      [
        "taigi",
        "対義語・類義語",
        20
      ],
      [
        "okurigana",
        "漢字と送り仮名",
        10
      ],
      [
        "yoji",
        "四字熟語",
        20
      ],
      [
        "goji",
        "誤字訂正",
        10
      ],
      [
        "kakitori",
        "書き取り",
        40
      ]
    ]
  },
  "4": {
    "label": "4級",
    "totalKanji": 313,
    "totalPoints": 200,
    "passScore": 140,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        30
      ],
      [
        "doon",
        "同音・同訓異字",
        30
      ],
      [
        "shikibetsu",
        "漢字識別",
        10
      ],
      [
        "kousei",
        "熟語の構成",
        20
      ],
      [
        "bushu",
        "部首・部首名",
        10
      ],
      [
        "taigi",
        "対義語・類義語",
        20
      ],
      [
        "okurigana",
        "漢字と送りがな",
        10
      ],
      [
        "yoji",
        "四字熟語",
        20
      ],
      [
        "goji",
        "誤字訂正",
        10
      ],
      [
        "kakitori",
        "書き取り",
        40
      ]
    ]
  },
  "5": {
    "label": "5級",
    "totalKanji": 191,
    "totalPoints": 200,
    "passScore": 140,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        20
      ],
      [
        "bushu",
        "部首・部首名",
        10
      ],
      [
        "hitsujun",
        "筆順",
        5
      ],
      [
        "strokes",
        "総画数",
        5
      ],
      [
        "okurigana",
        "漢字と送り仮名",
        10
      ],
      [
        "onkun",
        "音読み・訓読み",
        20
      ],
      [
        "yoji",
        "四字熟語",
        20
      ],
      [
        "taigi",
        "対義語・類義語",
        20
      ],
      [
        "meaning",
        "熟語作り",
        10
      ],
      [
        "kousei",
        "熟語の構成",
        20
      ],
      [
        "doon",
        "同音・同訓異字",
        20
      ],
      [
        "kakitori",
        "書き取り",
        40
      ]
    ]
  },
  "6": {
    "label": "6級",
    "totalKanji": 193,
    "totalPoints": 200,
    "passScore": 140,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        20
      ],
      [
        "okurigana",
        "漢字と送り仮名",
        10
      ],
      [
        "bushu",
        "部首・部首名",
        10
      ],
      [
        "hitsujun",
        "筆順",
        5
      ],
      [
        "strokes",
        "総画数",
        5
      ],
      [
        "kousei",
        "熟語の構成",
        20
      ],
      [
        "sanji",
        "三字熟語",
        20
      ],
      [
        "taigi",
        "対義語・類義語",
        20
      ],
      [
        "meaning",
        "熟語作り",
        12
      ],
      [
        "onkun",
        "音読み・訓読み",
        20
      ],
      [
        "doon",
        "同音・同訓異字",
        18
      ],
      [
        "kakitori",
        "書き取り",
        40
      ]
    ]
  },
  "7": {
    "label": "7級",
    "totalKanji": 202,
    "totalPoints": 200,
    "passScore": 140,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        20
      ],
      [
        "sameReading",
        "同じ漢字の読み",
        10
      ],
      [
        "shikibetsu",
        "漢字選び",
        20
      ],
      [
        "hitsujun",
        "筆順",
        5
      ],
      [
        "strokes",
        "総画数",
        5
      ],
      [
        "onkun",
        "音読み・訓読み",
        20
      ],
      [
        "taigi",
        "対義語",
        10
      ],
      [
        "okurigana",
        "漢字と送り仮名",
        14
      ],
      [
        "sameBushu",
        "同じ部首の漢字",
        20
      ],
      [
        "doon",
        "同音異字",
        16
      ],
      [
        "meaning",
        "熟語作り",
        20
      ],
      [
        "kakitori",
        "書き取り",
        40
      ]
    ]
  },
  "8": {
    "label": "8級",
    "totalKanji": 200,
    "totalPoints": 150,
    "passScore": 120,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        30
      ],
      [
        "hitsujun",
        "筆順",
        10
      ],
      [
        "taigi",
        "反対の意味のことば",
        10
      ],
      [
        "sameBushu",
        "同じ部首の漢字",
        20
      ],
      [
        "doon",
        "同じ読みの漢字",
        20
      ],
      [
        "okurigana",
        "送り仮名",
        10
      ],
      [
        "onkun",
        "音読み・訓読み",
        10
      ],
      [
        "kakitori",
        "書き取り",
        40
      ]
    ]
  },
  "9": {
    "label": "9級",
    "totalKanji": 160,
    "totalPoints": 150,
    "passScore": 120,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        26
      ],
      [
        "hitsujun",
        "筆順",
        10
      ],
      [
        "addYomi",
        "読みがなの書き足し",
        8
      ],
      [
        "sameReading",
        "同じ漢字の読み",
        10
      ],
      [
        "shikibetsu",
        "形のよく似た漢字",
        6
      ],
      [
        "sameBushu",
        "同じ部首の漢字",
        20
      ],
      [
        "taigi",
        "反対・対応のことば",
        20
      ],
      [
        "kakitori",
        "書き取り",
        50
      ]
    ]
  },
  "10": {
    "label": "10級",
    "totalKanji": 80,
    "totalPoints": 150,
    "passScore": 120,
    "fields": [
      [
        "yomi",
        "かんじのよみ",
        40
      ],
      [
        "hitsujun",
        "かきじゅん",
        12
      ],
      [
        "sameReading",
        "いろいろなよみかた",
        16
      ],
      [
        "readChoice",
        "ただしいよみかた",
        10
      ],
      [
        "addYomi",
        "よみがなをたす",
        12
      ],
      [
        "taigi",
        "はんたい・たいおうのことば",
        20
      ],
      [
        "kakitori",
        "かんじをかく",
        40
      ]
    ]
  },
  "2.5": {
    "label": "準2級",
    "totalKanji": 328,
    "totalPoints": 200,
    "passScore": 140,
    "fields": [
      [
        "yomi",
        "漢字の読み",
        30
      ],
      [
        "onkun",
        "音訓読み",
        10
      ],
      [
        "kousei",
        "熟語の構成",
        20
      ],
      [
        "yoji",
        "四字熟語（書き取り）",
        20
      ],
      [
        "yojiMeaning",
        "四字熟語（意味）",
        10
      ],
      [
        "taigi",
        "対義語・類義語",
        20
      ],
      [
        "doon",
        "同音・同訓異字",
        20
      ],
      [
        "goji",
        "誤字訂正",
        10
      ],
      [
        "okurigana",
        "漢字と送り仮名",
        10
      ],
      [
        "kakitori",
        "書き取り",
        50
      ]
    ]
  }
});
function gradeInfo_() { const info = GRADE_INFO[CONFIG.GRADE]; if (!info) throw new Error("CONFIG.GRADEを対応級（準2級は2.5）に設定してください。"); return info; }
