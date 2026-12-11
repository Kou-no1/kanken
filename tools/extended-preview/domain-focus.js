// 上位級の分野別重点練習。既存の出典付きカードと自己評価だけを利用する。
export function focusAdvice(row){
 if(!row||!Number.isSafeInteger(row.seen)||!Number.isSafeInteger(row.again)||!Number.isSafeInteger(row.due)||!Number.isSafeInteger(row.newCount)||[row.seen,row.again,row.due,row.newCount].some(n=>n<0)||row.again>row.seen||row.due>row.seen)throw Error('分野集計不正');
 if(row.again>0)return {kind:'again',label:'要再確認あり',hint:'前に「もう一度」としたカードを、見本を隠して思い出す。'};
 if(row.due>0)return {kind:'due',label:'復習期限到来',hint:'期限が来たカードを再確認する。'};
 if(row.seen<5&&row.newCount>0)return {kind:'sample',label:'記録不足',hint:'新しいカードを少し確認してから、学び方を決める。'};
 if(row.newCount>0)return {kind:'new',label:'未確認あり',hint:'新しいカードに進み、自己確認の記録を増やす。'};
 return {kind:'wait',label:row.seen?'次の復習期限待ち':'対象なし',hint:'現在の記録では新規・期限到来の対象がありません。'};
}
export function selectDomainFocus(cards,ratings,{mode='review',limit=10,now=Date.now()}={}){
 if(!Array.isArray(cards)||!ratings||typeof ratings!=='object'||Array.isArray(ratings)||!['review','new'].includes(mode)||![5,10,20].includes(limit)||!Number.isSafeInteger(now)||now<0)throw Error('重点練習条件不正');
 const seen=new Set(),due=[],fresh=[];
 for(const q of cards){
  if(!q||typeof q.id!=='string'||!q.id||seen.has(q.id)||q.gradeScopeVerified!==false||!(q.reviewStatus==='dictionary-matched'&&q.sourceEvidence==='kanjidic2'||q.reviewStatus==='source-matched'&&['joyo-appendix','jmdict','kanjipedia'].includes(q.sourceEvidence)))throw Error('重点練習対象外');
  seen.add(q.id);
  const r=Object.prototype.hasOwnProperty.call(ratings,q.id)?ratings[q.id]:null;
  if(!r){fresh.push(q);continue;}
  if(!['again','good'].includes(r.rating)||!Number.isSafeInteger(r.dueAt)||r.dueAt<0)throw Error('評価記録不正');
  if(r.dueAt<=now)due.push(q);
 }
 const order=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
 due.sort((a,b)=>Number(ratings[b.id].rating==='again')-Number(ratings[a.id].rating==='again')||ratings[a.id].dueAt-ratings[b.id].dueAt||order(a,b));
 fresh.sort(order);
 const list=mode==='review'?due:fresh;
 return {cards:list.slice(0,limit),available:list.length,reviewCount:due.length,newCount:fresh.length};
}
