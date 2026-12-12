// 上位級の付表転記補正。文化庁の平成22年内閣告示PDFの付表（PDF 162・163ページ、1始まり）を照合。
export const APPENDIX_SOURCE='https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/pdf/joyokanjihyo_20101130.pdf';
export const APPENDIX_CHECKED='2026-12-11';
export const APPENDIX_CORRECTIONS=Object.freeze([
 {row:21,beforeWord:'神楽',beforeReading:'かじ',word:'神楽',reading:'かぐら'},
 {row:23,beforeWord:'鍛治',beforeReading:'かじ',word:'鍛冶',reading:'かじ'},
 {row:33,beforeWord:'玄人',beforeReading:'くろう',word:'玄人',reading:'くろうと'},
 {row:38,beforeWord:'今年',beforeReading:'こじ',word:'今年',reading:'ことし'}
].map(Object.freeze));

// 過去の記録に教材版がないため、訂正前後を推定しない。
export function correctedAppendixCards(pool,grade){
 if(!['pre1','one'].includes(grade)||!(pool?.byId instanceof Map))throw Error('訂正教材の条件不正');
 return APPENDIX_CORRECTIONS.map(c=>{
  const id='extended-'+(grade==='pre1'?'1.5':'1')+'-appendix-'+c.row+'-1',q=pool.byId.get(id);
  if(!q||q.sourceEvidence!=='joyo-appendix'||q.word!==c.word||q.answer!==c.reading||q.gradeScopeVerified!==false||q.reviewStatus!=='source-matched')throw Error('訂正教材を確認できません '+id);
  return q;
 });
}
export function correctedAppendixHistoryCount(cards,run){
 if(!Array.isArray(cards)||!Array.isArray(run?.ids))throw Error('訂正対象の検定記録不正');
 const ids=new Set(cards.map(q=>q.id));
 return new Set(run.ids.filter(id=>ids.has(id))).size;
}
