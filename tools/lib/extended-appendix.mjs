// 上位級の付表転記補正。文化庁の平成22年内閣告示PDFの付表（PDF 162・163ページ、1始まり）を照合。
export const APPENDIX_SOURCE='https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/pdf/joyokanjihyo_20101130.pdf';
export const APPENDIX_CHECKED='2026-12-11';
export const APPENDIX_CORRECTIONS=Object.freeze([
 {row:21,beforeWord:'神楽',beforeReading:'かじ',word:'神楽',reading:'かぐら'},
 {row:23,beforeWord:'鍛治',beforeReading:'かじ',word:'鍛冶',reading:'かじ'},
 {row:33,beforeWord:'玄人',beforeReading:'くろう',word:'玄人',reading:'くろうと'},
 {row:38,beforeWord:'今年',beforeReading:'こじ',word:'今年',reading:'ことし'}
].map(Object.freeze));
// 元転記は保存する。行順を固定し、想定外の変更を黙って補正しない。
export function correctedUpperAppendix(rows){
 if(!Array.isArray(rows)||rows.length!==116)throw Error('付表の行数不一致');
 const result=rows.map(r=>({...r,'語':[...r['語']],'読み':[...r['読み']]}));
 for(const c of APPENDIX_CORRECTIONS){
  const r=result[c.row-1];
  if(r['語'].length!==1||r['読み'].length!==1||r['語'][0]!==c.beforeWord||r['読み'][0]!==c.beforeReading)throw Error('付表転記補正の前提不一致 '+c.row);
  r['語']=[c.word];r['読み']=[c.reading];
 }
 return result;
}
