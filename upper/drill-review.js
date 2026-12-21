// カードの自己評価と分離。解答内容は保存せず、復習中の設問だけを記録する。
const delays=[1,3,7];
const day=86400000;
export const reviewWarning='苦手記録を読み書きできません。元の記録は変更せず、保存なしで練習できます。';
export function reviewKey(grade){
 if(!['one','pre1'].includes(grade))throw Error('級が不正です');
 return 'kanken_extended_'+grade+'_drill_review_v1';
}
export function drillId(topic,q){
 // 表示順やシャッフルに依存しない。古典は同じ引用の読みと意味を別に扱う。
 return topic+':'+(q.word||q.side+':'+q.prompt);
}
function read(grade,storage){
 const raw=storage.getItem(reviewKey(grade));
 if(raw===null)return {version:1,grade,items:{}};
 const data=JSON.parse(raw);
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 if(!obj(data)||data.grade!==grade||data.version!==1||!obj(data.items))throw Error('復習記録が不正です');
 for(const [id,r] of Object.entries(data.items)){
  if(!/^(homophones|relations|correction|proverbs|classics|variants):.+$/.test(id)||
   !obj(r)||!Number.isInteger(r.stage)||r.stage<0||r.stage>delays.length||
   !Number.isSafeInteger(r.due)||r.due<0||r.due>8640000000000000)throw Error('復習予定が不正です');
 }
 return data;
}
export function reviewPlan(grade,storage,now=Date.now()){
 try{
  const {items}=read(grade,storage??localStorage);
  const all=Object.keys(items).sort((a,b)=>items[a].due-items[b].due);
  const due=all.filter(id=>items[id].due<=now);
  return {all,due,next:items[all[due.length]]?.due};
 }catch{return {all:[],due:[],error:true};}
}
export function saveDrill(grade,topic,q,ok,storage,now=Date.now()){
 try{
  storage??=localStorage;
  const data=read(grade,storage),id=drillId(topic,q),r=data.items[id];
  if(!ok)data.items[id]={stage:0,due:now};
  else if(!r)return '';
  else if(r.due>now)return '復習予定はそのままです。';
  else if(r.stage===delays.length)delete data.items[id];
  else data.items[id]={stage:r.stage+1,due:now+day*delays[r.stage]};
  storage.setItem(reviewKey(grade),JSON.stringify(data));
  if(!ok)return '苦手に登録しました。解き直すと次の復習を予約します。';
  return data.items[id]?'次の復習は'+delays[r.stage]+'日後です。':'復習完了！ 苦手リストから外れました。';
 }catch{return reviewWarning;}
}
export function orderedReview(items,topic,ids){
 const byId=new Map(items.map(q=>[drillId(topic,q),q]));
 return ids.map(id=>byId.get(id)).filter(Boolean);
}
export function prioritize(list,grade,topic){
 const first=orderedReview(list,topic,reviewPlan(grade).due);
 const used=new Set(first);
 return first.concat(list.filter(q=>!used.has(q)));
}
