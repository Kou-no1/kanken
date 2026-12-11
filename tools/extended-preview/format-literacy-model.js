// 表外読み・故事の追加。固定資料の根拠を保持し、旧校閲カードを変更しない。
import {yojiCards} from './yoji-model.js';
export const OUTSIDE_ROWS=[
 {
  "word": "扇ぐ",
  "reading": "あおぐ",
  "example": "うちわで炭火を□。",
  "meaning": "風を送ること。",
  "officialReadings": [
   "セン",
   "おうぎ"
  ],
  "groupId": "1609000-3042-304a-3050-s1",
  "sourceIds": [
   "1609000"
  ]
 },
 {
  "word": "遇う",
  "reading": "あう",
  "example": "旅先で思いがけず旧友に□。",
  "meaning": "人などと出会うこと。",
  "officialReadings": [
   "グウ"
  ],
  "groupId": "1198180-3042-3046-s1",
  "sourceIds": [
   "1198180"
  ]
 },
 {
  "word": "飽く",
  "reading": "あく",
  "example": "景色を□ことなく眺め続けた。",
  "meaning": "十分に満たされて、これ以上は望まなくなること。",
  "officialReadings": [
   "ホウ",
   "あきる",
   "あかす"
  ],
  "groupId": "2083420-3042-304f-s1",
  "sourceIds": [
   "2083420"
  ]
 },
 {
  "word": "脅える",
  "reading": "おびえる",
  "example": "突然の大きな音に□子犬をなだめた。",
  "meaning": "恐怖を感じて不安になること。",
  "officialReadings": [
   "キョウ",
   "おびやかす",
   "おどす",
   "おどかす"
  ],
  "groupId": "1236630-304a-3073-3048-308b-s1",
  "sourceIds": [
   "1236630"
  ]
 },
 {
  "word": "趣く",
  "reading": "おもむく",
  "example": "使者として遠方へ□。",
  "meaning": "ある場所や方向へ向かうこと。",
  "officialReadings": [
   "シュ",
   "おもむき"
  ],
  "groupId": "1498190-304a-3082-3080-304f-s1",
  "sourceIds": [
   "1498190"
  ]
 },
 {
  "word": "択ぶ",
  "reading": "えらぶ",
  "example": "複数の道から一つを□。",
  "meaning": "いくつかのものから取り出して決めること。",
  "officialReadings": [
   "タク"
  ],
  "groupId": "1588730-3048-3089-3076-s1",
  "sourceIds": [
   "1588730"
  ]
 },
 {
  "word": "擦る",
  "reading": "かする",
  "example": "投げた球が肩を□ほど近くを通った。",
  "meaning": "物にわずかに触れて通り過ぎること。",
  "officialReadings": [
   "サツ",
   "する",
   "すれる"
  ],
  "groupId": "1636530-304b-3059-308b-s1",
  "sourceIds": [
   "1636530"
  ]
 },
 {
  "word": "蔽う",
  "reading": "おおう",
  "example": "厚い雲が空を□。",
  "meaning": "一面を包むように覆うこと。",
  "officialReadings": [
   "ヘイ"
  ],
  "groupId": "1588840-304a-304a-3046-s1",
  "sourceIds": [
   "1588840"
  ]
 },
 {
  "word": "食む",
  "reading": "はむ",
  "example": "牧場で羊が草を□。",
  "meaning": "草などを食べること。",
  "officialReadings": [
   "ショク",
   "ジキ",
   "くう",
   "くらう",
   "たべる"
  ],
  "groupId": "2145650-306f-3080-s1",
  "sourceIds": [
   "2145650"
  ]
 }
];
const STORY_ROWS=[
 {
  "word": "四面楚歌",
  "reading": "そ",
  "example": "周囲の協力を失い、孤立した状況になった。まさに□の状態だった。",
  "character": "楚"
 },
 {
  "word": "孟母三遷",
  "reading": "もう",
  "example": "子どもに適した学びの環境を選びたいと、□の故事を思い出した。",
  "character": "孟"
 },
 {
  "word": "羊頭狗肉",
  "reading": "く",
  "example": "宣伝と実際の商品がまるで違う。それは□といえる。",
  "character": "狗"
 }
];
const text=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=240;
const kana=s=>typeof s==='string'&&/^[ぁ-ゖ]+$/u.test(s);
const code=s=>Array.from(s).map(c=>c.codePointAt(0).toString(16)).join('-');
const hira=s=>Array.from(s).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');
const base={reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',gradeScopeVerified:false};
const note='独自編集・人的校閲前。級別範囲・語義・文脈・別解は未確認。辞書外の読みや適切な別表記を誤りと断定しません。';
export function literacyCards(grade,yoji,deep,dict){
 if(!['pre1','one'].includes(grade))throw Error('補強教材の級不正');
 if(grade==='one')return {cards:[],metrics:{outside:0,stories:0,cards:0}};
 const prefix='extended-1.5-format-extra-literacy-',cards=[];
 for(const r of OUTSIDE_ROWS){
  if(!/^\p{Script=Han}[ぁ-ゖ]+$/u.test(r.word)||!kana(r.reading)||!r.reading.endsWith(Array.from(r.word).slice(1).join(''))||!text(r.example)||!text(r.meaning)||r.example.split('□').length!==2||r.example.includes(r.word)||!Array.isArray(r.officialReadings)||r.officialReadings.includes(r.reading)||r.sourceIds.length!==1||!r.groupId.startsWith(r.sourceIds[0]+'-'))throw Error('表外読みの根拠不正 '+r.word);
  const [before,after]=r.example.split('□');
  cards.push({...base,id:prefix+'outside-'+code(r.word),field:'format-outside',word:r.word,mode:'flashcard',sourceIds:[...r.sourceIds],passageTitle:'表外読み',passageKind:'format-extra',passage:{before,focus:r.word,after},prompt:'強調された語の読みをひらがなで思い出しましょう。',answer:r.reading,explanation:'読みの見本：'+r.reading+'。意味：'+r.meaning+'　常用漢字表本表の掲載音訓：'+r.officialReadings.join('、')+'。この読みは本表に掲載されていません。固定JMdict異表記資料 ID '+r.sourceIds[0]+'（'+r.groupId+'）。'+note});
 }
 // 既存の故事典拠と四字熟語パックを同じ表記・項目IDで接続する。
 if(yoji&&deep){
  yojiCards(yoji,grade);
  for(const r of STORY_ROWS){
   const q=yoji.items.find(x=>x.word===r.word),story=deep.grades.pre1.stories.find(x=>x.word===r.word);
   if(!q||!story||q.readings.length!==1||q.writing?.character!==r.character||!q.readings[0].includes(r.reading)||!dict[r.character]?.on?.some(on=>hira(on)===r.reading)||!text(story.story)||!text(story.lesson)||!text(story.classic)||!/^https:\/\/www\.kanjipedia\.jp\/kotoba\/[0-9]+$/.test(story.url)||!text(r.example)||r.example.split('□').length!==2||r.example.includes(r.character)||r.word.split(r.character).length!==2)throw Error('故事資料の根拠不正 '+r.word);
   const focus='〔'+r.reading+'〕',complete=r.example.replace('□',r.word),modified=r.example.replace('□',r.word.replace(r.character,focus)),[before,after]=modified.split(focus);
   if(modified.includes(r.character)||modified.split(focus).length!==2)throw Error('解答漏れ '+r.word);
   cards.push({...base,id:prefix+'story-'+code(r.word),field:'story-write',word:r.word,mode:'writing',sourceIds:[...q.sourceIds],referenceUrl:story.url,passageTitle:'故事・成語・諺',passageKind:'format-story',passage:{before,focus,after},prompt:'強調部分を漢字で書きましょう。',answer:r.character,completedPassage:complete,explanation:'成語：'+r.word+'（'+q.readings[0]+'）。'+story.story+'　'+story.lesson+'　典拠：'+story.classic+'。参照：漢字ペディア '+story.url+'。固定JMdict ID '+q.sourceIds.join('、')+'。故事は既存の独自要約であり、原典の直接校合は未実施。'+note});
  }
 }
 return {cards,metrics:{outside:OUTSIDE_ROWS.length,stories:cards.length-OUTSIDE_ROWS.length,cards:cards.length}};
}
