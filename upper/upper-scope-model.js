// 公式概要に示された領域と、この出典付き候補の収録分野を区別する。
import {GRADE_LABELS,FIELD_LABELS,matchesStudyField} from './learn-state.js';
export const OFFICIAL_OVERVIEW='https://www.kanken.or.jp/kanken/grades/overview/';
export const OVERVIEW_CHECKED='2026-12-11';
import {topics,textItems} from './text-drills.js';
import {wordDrills} from './word-drills.js';
import {homophoneItems} from './homophones.js';
const definitions=[
 ['reading','漢字・漢語の読み',['dict-on','dict-kun','voc-read'],'辞書の読みを自己確認。文章中での使い分け・級別範囲は未確認。'],
 ['writing','漢字・漢語の書き取り',['voc-write'],'一字書き取りの見本を確認。全字・許容字体・採点は未確認。'],
 ['idioms','四字熟語',['yoji-dict-read','yoji-dict-write'],'表記・読みを練習。一部の読みカードに辞書参照付きの意味・用例・由来の補足があります。意味・文脈・比較・故事・構成の限定的な自己確認も収録（採点・保存なし）。公式形式の意味問題は未確認。'],
 ['special','熟字訓・当て字',['jukujikun','special-gikun','special-ateji'],'辞書・付表の読み候補。公式出題対象は未確認。'],
 ['kokuji','国字',['kokuji-read','kokuji-write'],'読み・表記の出典参照。独自説明・例文は人的校閲未完了。'],
 ['relations','対義語・類義語',[],'対義語と類義語を各12問。四択で意味の関係を確認できます。'],
 ['homophones','同音・同訓異字',[],'同じ読みの二語を例文で比較。独自の二択練習で、結果は保存しません。'],
 ['correction','誤字訂正',[],'文中の誤った一字を見つけ、正しい字に直す二段階の練習です。'],
 ['proverbs','故事成語・諺',[],'故事成語とことわざの意味・読みを三択で確認。'],
 ['classics','古典的文章',[],'短い一節から読みと意味を選びます。古典の書き取りは未収録です。'],
 ['variants','複数の漢字表記・字体',[],'旧字体と異体字の対応を双方向で練習。検定での許容字体は未確認です。'],
 ['geo','地名・国名の漢字表記',['geo-name'],'辞書の地名・国名候補。旧称・歴史的表記を含み、公式対象は未確認。']
];
export function upperScopeReport(pool,grade){
 if(!['pre1','one'].includes(grade)||!Array.isArray(pool?.reference)||!Array.isArray(pool?.drafts)||pool.drafts.length||!(pool.byId instanceof Map)||pool.byId.size!==pool.reference.length)throw Error('出典付き候補のみ集計できます');
 for(const q of pool.reference)if(pool.byId.get(q.id)!==q||q.gradeScopeVerified!==false||!['source-matched','dictionary-matched'].includes(q.reviewStatus))throw Error('出典付き候補の整合性不正');
 const rows=definitions.filter(d=>grade==='one'||d[0]!=='geo').map(([id,label,fields,note])=>{
  const counts=fields.map(field=>({field,label:FIELD_LABELS[field],count:pool.reference.filter(q=>matchesStudyField(q,field,pool.specialGroups)).length})).filter(f=>f.count>0);
  const count=pool.reference.filter(q=>fields.some(f=>matchesStudyField(q,f,pool.specialGroups))).length;
  if(Object.hasOwn(topics,id)||['homophones','relations','correction'].includes(id)){
   const questions=Object.hasOwn(topics,id)?textItems(grade,id).length:id==='homophones'?homophoneItems(pool,grade).length:wordDrills(pool,grade,id).length;
   if(questions)return {id,label,count,questions,status:'context-practice',fields:counts,note};
  }
  return {id,label,count,status:count?'reference-practice':'not-included',fields:counts,note};
 });
 return {grade,label:GRADE_LABELS[grade],targetApprox:grade==='one'?6000:3000,totalCards:pool.reference.length,source:OFFICIAL_OVERVIEW,checked:OVERVIEW_CHECKED,officialScopeVerified:false,acceptedAnswerVerified:false,releaseAllowed:false,rows};
}
