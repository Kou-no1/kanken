// 既存の配列・辞書キーを維持する固定データ専用の構造検査。出典は各summaryとATTRIBUTION.mdを参照。
export function validateRawSourceShape(path,value){
 const record=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
 const char=s=>typeof s==="string"&&Array.from(s).length===1;
 const strings=a=>Array.isArray(a)&&a.every(v=>typeof v==="string");
 if(path==="data/source/upper-reading-drafts.json"){
  return record(value)&&Object.keys(value).length>0&&Object.entries(value).every(([word,reading])=>word.trim()!==""&&typeof reading==="string"&&/^[ぁ-ゖー]+$/.test(reading));
 }
 if(/^tools\/extended-preview\/data\/dictionary-(?:pre1|one|variants)\.json$/.test(path)){
  return record(value)&&Object.keys(value).length>0&&Object.entries(value).every(([key,row])=>char(key)&&record(row)&&row.char===key&&strings(row.on)&&strings(row.kun)&&(row.strokes===null||Number.isInteger(row.strokes)&&row.strokes>0)&&Array.isArray(row.alternateStrokes)&&row.alternateStrokes.every(n=>Number.isInteger(n)&&n>0)&&(row.radical===null||record(row.radical)&&Number.isInteger(row.radical.number)&&row.radical.number>=1&&row.radical.number<=214));
 }
 if(path==="tools/extended-preview/data/variants.json"){
  return Array.isArray(value)&&value.length>0&&new Set(value.map(r=>r?.id)).size===value.length&&value.every(row=>record(row)&&typeof row.id==="string"&&typeof row.parentId==="string"&&row.answerEquivalence==="unverified"&&(row.char===null||char(row.char)));
 }
 return null;
}
