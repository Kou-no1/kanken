// 学習室の目的別ショートカット。既存の自己確認モデルを再利用し、記録を変更しない。
import {newState,studyMetrics,selectStudyCards} from './learn-state.js';
export const QUICK_LIMIT=10;
export function upperHomePlan(pool,grade,state,now=Date.now()){
 const initial=newState(grade);
 if(!Array.isArray(pool?.reference)||!(pool.byId instanceof Map)||!Number.isSafeInteger(now)||now<0||state!==null&&state?.grade!==grade)throw Error('学習ナビの条件不正');
 const current=state||initial,metrics=state?studyMetrics(pool.reference,current,now):null;
 const select=mode=>selectStudyCards(pool.reference,current,{mode,limit:QUICK_LIMIT,now,groups:pool.specialGroups});
 const today=select(state?'recommended':'free'),review=state?select('review'):[];
 for(const q of [...today,...review])if(pool.byId.get(q.id)!==q||!['dictionary-matched','source-matched'].includes(q.reviewStatus)||q.gradeScopeVerified!==false)throw Error('出典付きカード以外の抽出');
 return {grade,metrics,recordAvailable:!!state,today,review,todayMode:state?'recommended':'free',hasNew:metrics?metrics.newCount>0:null};
}
