// 苦手特訓の選定・SRS更新ポリシー。通常の24時間リトライと区別する。
export function localDay(date=new Date()) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function count(value){return Math.max(0,Number(value)||0);}
function blockedItems(state){
  return new Set([...(Array.isArray(state.retryQueue)?state.retryQueue:[]),...(Array.isArray(state.requireRelearn)?state.requireRelearn:[])].map(x=>x?.itemId).filter(Boolean));
}
export function getFocusCandidates(state={},date=new Date()){
  const blocked=blockedItems(state),today=localDay(date);
  return Object.entries(state.srs||{}).filter(([id,item])=>
    /^(kanji:|question:|title:).+/.test(id)&&item&&typeof item==='object'&&!blocked.has(id)
    &&count(item.level)<5&&(count(item.wrong)>0||['wrong','again'].includes(item.lastRating))
  ).map(([itemId,item])=>({
    itemId,field:item.field||'',queueType:'focus',wrong:count(item.wrong),level:count(item.level),
    lastRating:item.lastRating||'',due:typeof item.due==='string'?item.due:'',
    practicedToday:item.lastFocusDay===today,
    reason:item.lastRating==='again'?'前回はあと少し':count(item.wrong)>0?'過去に'+count(item.wrong)+'回誤答':'前回は誤答'
  })).sort((a,b)=>Number(a.practicedToday)-Number(b.practicedToday)
    ||Number(['wrong','again'].includes(b.lastRating))-Number(['wrong','again'].includes(a.lastRating))
    ||b.wrong-a.wrong||a.level-b.level||a.due.localeCompare(b.due)||a.itemId.localeCompare(b.itemId));
}
export function chooseFocusSet(questions,limit){
  const size=[5,10,20].includes(Number(limit))?Number(limit):10,seen=new Set();
  return (questions||[]).filter(q=>q&&q.itemId&&!seen.has(q.itemId)&&(seen.add(q.itemId),true)).slice(0,size);
}
export function focusAnswerPolicy(state,itemId,rating,date=new Date()){
  if(blockedItems(state).has(itemId))return 'blocked';
  const item=state.srs?.[itemId];
  if(!item)return 'blocked';
  if(rating==='wrong'||!item.due||item.due<=localDay(date))return 'record';
  return 'practice-only'; // 期限前の正解・惜しい回答で次回復習日を先送りしない
}
export function markFocusPractice(state,itemId,rating,date=new Date()){
  const item=state.srs?.[itemId];if(!item)return state;
  state.srs[itemId]={...item,lastFocusDay:localDay(date),lastFocusRating:rating,focusSeen:count(item.focusSeen)+1};
  return state;
}
