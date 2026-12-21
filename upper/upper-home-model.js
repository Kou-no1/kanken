// 学習室の目的別ショートカット。既存の自己確認モデルを再利用し、記録を変更しない。
import {newState,studyMetrics,selectStudyCards} from './learn-state.js';
export const QUICK_LIMIT=10;
// 目的だけをURLへ保存する。学習記録・検定答案・未評価のカードは変更しない。
export const UPPER_VIEWS=Object.freeze({home:'学習ホーム','drill-review':'苦手の自動復習',homophones:'同音・同訓異字',relations:'対義語・類義語',correction:'誤字訂正',proverbs:'故事成語・ことわざ',classics:'古典的文章',variants:'旧字体・異体字',fields:'分野を選んで練習',words:'読み・意味・文脈を学ぶ',plan:'診断・学習計画','final-review':'受検直前の復習',paper:'紙の教材を作る',progress:'学習の振り返り','upper-scope':'収録分野と出典','corrected-appendix':'訂正した教材の確認'});
export function readUpperRoute(href){
 const url=new URL(href),key=url.hash.slice(1);
 return {grade:url.searchParams.get('grade')==='one'?'one':'pre1',view:Object.prototype.hasOwnProperty.call(UPPER_VIEWS,key)?key:'home'};
}
export function upperRouteHref(href,grade,view){
 if(!['pre1','one'].includes(grade)||!Object.prototype.hasOwnProperty.call(UPPER_VIEWS,view))throw Error('学習ナビの行き先不正');
 const url=new URL(href);url.searchParams.set('grade',grade);url.hash=view;return url.href;
}
export function upperHomePlan(pool,grade,state,now=Date.now()){
 const initial=newState(grade);
 if(!Array.isArray(pool?.reference)||!(pool.byId instanceof Map)||!Number.isSafeInteger(now)||now<0||state!==null&&state?.grade!==grade)throw Error('学習ナビの条件不正');
 const current=state||initial,metrics=state?studyMetrics(pool.reference,current,now):null;
 const select=mode=>selectStudyCards(pool.reference,current,{mode,limit:QUICK_LIMIT,now,groups:pool.specialGroups});
 const today=select(state?'recommended':'free'),review=state?select('review'):[];
 for(const q of [...today,...review])if(pool.byId.get(q.id)!==q||!['dictionary-matched','source-matched'].includes(q.reviewStatus)||q.gradeScopeVerified!==false)throw Error('出典付きカード以外の抽出');
 return {grade,metrics,recordAvailable:!!state,today,review,todayMode:state?'recommended':'free',hasNew:metrics?metrics.newCount>0:null};
}
