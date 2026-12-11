// Phase 18B：既存固定JMdict語彙とKANJIDIC2に照合する独立追加教材。旧問題・校閲IDは維持。
import {vocabularyCards} from './vocab-model.js';
const data={
 "pre1": {
  "pairs": [
   [
    "煽動",
    "せんどう",
    "煽",
    "あお.る",
    "人の気持ちをあおり、ある行動へ向かわせること。"
   ],
   [
    "編輯",
    "へんしゅう",
    "輯",
    "あつ.める",
    "資料や文章を集め、整理してまとめること。"
   ],
   [
    "叩打",
    "こうだ",
    "叩",
    "たた.く",
    "物を打ちたたくこと。"
   ],
   [
    "捧呈",
    "ほうてい",
    "捧",
    "ささ.げる",
    "敬意を込めて物を差し出すこと。"
   ],
   [
    "輔佐",
    "ほさ",
    "輔",
    "たす.ける",
    "人を助けて仕事を支えること。"
   ],
   [
    "横溢",
    "おういつ",
    "溢",
    "あふ.れる",
    "あるものが満ちあふれること。"
   ],
   [
    "蔓延",
    "まんえん",
    "蔓",
    "はびこ.る",
    "あるものが広い範囲に広がること。"
   ],
   [
    "凌駕",
    "りょうが",
    "凌",
    "しの.ぐ",
    "他のものを上回ること。"
   ]
  ],
  "common": [
   [
    "煽",
    "せん",
    [
     "煽動",
     "せんどう",
     "群衆を□動する。"
    ],
    [
     "煽情",
     "せんじょう",
     "□情的な見出しを避けて報道する。"
    ],
    "人の感情や行動をあおるという意味に関係する。"
   ],
   [
    "諜",
    "ちょう",
    [
     "諜報",
     "ちょうほう",
     "□報活動について歴史資料を読む。"
    ],
    [
     "防諜",
     "ぼうちょう",
     "機密情報を守る防□の対策を学ぶ。"
    ],
    "秘密の情報を探ることに関係する。"
   ],
   [
    "捺",
    "なつ",
    [
     "捺印",
     "なついん",
     "必要な箇所に□印した。"
    ],
    [
     "押捺",
     "おうなつ",
     "指定の用紙に印章を押□する。"
    ],
    "印を押すという意味に関係する。"
   ],
   [
    "砦",
    "さい",
    [
     "城砦",
     "じょうさい",
     "山の城□の跡を訪ねた。"
    ],
    [
     "山砦",
     "さんさい",
     "兵たちは山□を守った。"
    ],
    "防御のためのとりでに関係する。"
   ],
   [
    "槍",
    "そう",
    [
     "槍兵",
     "そうへい",
     "古い絵巻に□兵が描かれている。"
    ],
    [
     "槍術",
     "そうじゅつ",
     "武術の歴史で□術を調べた。"
    ],
    "やりに関係する。"
   ],
   [
    "輯",
    "しゅう",
    [
     "編輯",
     "へんしゅう",
     "原稿を編□して冊子にまとめる。"
    ],
    [
     "輯録",
     "しゅうろく",
     "古い記録を□録した資料を読む。"
    ],
    "集めてまとめるという意味に関係する。"
   ]
  ],
  "bank": []
 },
 "one": {
  "pairs": [
   [
    "喘息",
    "ぜんそく",
    "喘",
    "あえ.ぐ",
    "呼吸が苦しくなる状態や病気を表す語。"
   ],
   [
    "滲出",
    "しんしゅつ",
    "滲",
    "にじ.む",
    "液体などが内部からしみ出ること。"
   ],
   [
    "瞠目",
    "どうもく",
    "瞠",
    "みは.る",
    "驚きなどで目を大きく見開くこと。"
   ],
   [
    "顫動",
    "せんどう",
    "顫",
    "ふる.える",
    "細かく震え動くこと。"
   ],
   [
    "慟哭",
    "どうこく",
    "哭",
    "な.く",
    "深い悲しみで声をあげて泣くこと。"
   ],
   [
    "睥睨",
    "へいげい",
    "睨",
    "にら.む",
    "横目でにらみつけること。"
   ],
   [
    "涕泣",
    "ていきゅう",
    "涕",
    "な.く",
    "涙を流して泣くこと。"
   ]
  ],
  "common": [],
  "bank": [
   [
    "恬淡",
    "てんたん",
    "欲や名利に執着せず、あっさりしていること。"
   ],
   [
    "憤懣",
    "ふんまん",
    "心に怒りや不満がたまること。"
   ],
   [
    "瀟洒",
    "しょうしゃ",
    "すっきりとして洗練され、趣があること。"
   ],
   [
    "諧謔",
    "かいぎゃく",
    "気の利いた冗談やしゃれ。"
   ],
   [
    "陥穽",
    "かんせい",
    "落とし穴。転じて、人を陥れるためのわな。"
   ],
   [
    "齟齬",
    "そご",
    "意見や事情などが食い違い、うまくかみ合わないこと。"
   ],
   [
    "倨傲",
    "きょごう",
    "おごり高ぶって人を見下す態度。"
   ],
   [
    "誣告",
    "ぶこく",
    "事実でないことを申し立てて人を罪に陥れようとすること。"
   ]
  ]
 }
};
const kana=s=>typeof s==='string'&&/^[ぁ-ゖ]+$/u.test(s);
const han=s=>typeof s==='string'&&/^\p{Script=Han}$/u.test(s);
const code=s=>Array.from(s).map(c=>c.codePointAt(0).toString(16)).join('-');
const hira=s=>Array.from(s).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');
const text=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=180;
export function reserveCards(vocabulary,dict,grade){
 if(!['pre1','one'].includes(grade)||!dict)throw Error('補強教材の級不正');
 vocabularyCards(vocabulary,grade);
 const lookup=new Map(vocabulary.items.map(r=>[r.word,r])),part=data[grade],cards=[],ids=new Set();
 const base={reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',gradeScopeVerified:false},prefix='extended-'+(grade==='pre1'?1.5:1)+'-format-extra-reserve-';
 const note='独自編集・校閲前。級別出題範囲・語義・文脈・別解・許容字体は未確認。';
 function source(word,reading){
  const q=lookup.get(word);
  if(!q||q.readings.length!==1||q.readings[0]!==reading||!kana(reading)||!Array.isArray(q.sourceIds)||!q.sourceIds.length||new Set(q.sourceIds).size!==q.sourceIds.length)throw Error('固定語彙との照合不一致 '+word);
  return [...q.sourceIds];
 }
 function add(id,q){if(ids.has(id))throw Error('補強ID重複 '+id);ids.add(id);cards.push({...base,id:prefix+id,...q});}
 const evidence=ids=>'固定JMdict派生語彙の項目ID：'+ids.join('、')+'。';
 for(const [compound,reading,character,kun,meaning] of part.pairs){
  const sourceIds=source(compound,reading),d=dict[character];
  if(!/^\p{Script=Han}{2}$/u.test(compound)||!han(character)||!compound.includes(character)||!text(meaning)||!d?.kun?.includes(kun)||!Array.isArray(d.on)||!d.on.some(on=>reading.includes(hira(on)))||!/^[ぁ-ゖ]+(?:\.[ぁ-ゖ]+)?$/u.test(kun))throw Error('音訓対の根拠不正 '+compound);
  const kunWord=character+(kun.split('.')[1]||''),kunReading=kun.replace('.',''),pair='reserve-pair-'+code(compound)+'-'+code(character);
  const explanation='熟語：'+compound+'（'+reading+'）／一字訓の見本：'+kunWord+'（'+kunReading+'）。意味の関連：'+meaning+evidence(sourceIds)+'固定KANJIDIC2掲載訓：'+kun+'。他の掲載読み・表記を誤りと断定しません。'+note;
  add(pair+'-on',{field:'format-pair',word:compound,mode:'flashcard',sourceIds,formatPair:pair,formatPairPart:'on',prompt:'「'+compound+'」の音読みをひらがなで答えましょう。対応する一字訓：'+kunWord+'。',answer:reading,explanation});
  add(pair+'-kun',{field:'format-pair',word:kunWord,mode:'flashcard',sourceIds,formatPair:pair,formatPairPart:'kun',prompt:'「'+compound+'」に含まれる「'+kunWord+'」を、送り仮名を含めてひらがなで読みましょう。',answer:kunReading,explanation});
 }
 const commonBank=part.common.map(r=>r[1]).sort().join('・');
 for(const [character,reading,a,b,meaning] of part.common){
  if(!han(character)||!kana(reading)||!dict[character]?.on?.some(on=>hira(on)===reading)||a[0]===b[0]||!text(meaning))throw Error('共通漢字の根拠不正');
  const sources=[a,b].map(([word,r,example])=>{
   if(!/^\p{Script=Han}{2}$/u.test(word)||word.split(character).length!==2||!r.includes(reading)||!text(example)||example.split('□').length!==2||example.includes(character)||!example.replace('□',character).includes(word))throw Error('共通漢字例文不正 '+word);
   return source(word,r);
  });
  const sourceIds=[...new Set(sources.flat())].sort(),completedPassage=[a,b].map(t=>t[2].replace('□',character)).join('\n');
  add('common-'+code(character),{field:'format-common',word:character,mode:'writing',sourceIds,prompt:'二つの文の□に共通する漢字を一字書きましょう。\n① '+a[2]+'\n② '+b[2]+'\n読みの語群：'+commonBank,answer:character,completedPassage,explanation:a[0]+'（'+a[1]+'）／'+b[0]+'（'+b[1]+'）。'+meaning+evidence(sourceIds)+'他の適切な表記は排除しません。'+note});
 }
 const bank=part.bank.map(r=>r[1]).sort().join('・');
 for(const [word,reading,meaning] of part.bank){
  if(!text(meaning)||meaning.includes(word)||!kana(reading))throw Error('語選択の条件不正 '+word);
  const sourceIds=source(word,reading);
  add('bank-'+code(word),{field:'format-wordbank',word,mode:'writing',sourceIds,prompt:'次の意味に合う語を読みの語群から選び、漢字で書きましょう。\n意味：'+meaning+'\n読みの語群：'+bank,answer:word,explanation:word+'（'+reading+'）。'+meaning+evidence(sourceIds)+note});
 }
 return {cards,metrics:{pairs:part.pairs.length,common:part.common.length,wordbank:part.bank.length,cards:cards.length}};
}
