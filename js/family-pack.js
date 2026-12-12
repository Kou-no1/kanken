// 既存の照合済み問題から家庭学習パックを作る。保存・採点は変更しない。
import {eligibleQuestion,prepareWorksheet,dailyPracticeOrder} from './worksheet.js';
import {getFocusCandidates} from './focus-training.js';
import {localDateKey} from './recovery-lab.js';
export function packItemId(q){if(typeof q?.itemId==='string'&&/^(question:|kanji:|title:).+/.test(q.itemId))return q.itemId;return typeof q?.id==='string'&&q.id?'question:'+q.id:'';}

export function buildFamilyPack(focus,basics,state={},options={}){
 const days=options.days===30?30:7,perDay=options.perDay===10?10:5,mode=['mixed','focus','basic'].includes(options.mode)?options.mode:'mixed',field=['yomi','kakitori'].includes(options.field)?options.field:'all';
 const now=options.now instanceof Date&&Number.isFinite(options.now.getTime())?options.now:new Date();
 const reserved=new Set([...(state.retryQueue||[]),...(state.requireRelearn||[])].map(q=>q?.itemId).filter(Boolean));
 const allowedFocus=new Set(getFocusCandidates(state,now).map(x=>x.itemId)),seen=new Set(),prompts=new Set(),blocked=new Set();
 const collect=(pool,kind)=>{
  const rows=[];
  for(const q of pool||[]){
   const id=packItemId(q);
   if(!id||!eligibleQuestion(q)||field!=='all'&&q.field!==field)continue;
   if(reserved.has(id)){blocked.add(id);continue;}
   if(kind==='focus'&&!allowedFocus.has(id))continue;
   const key=q.field+'|'+q.prompt.trim().replace(/\s+/g,' ')+'|'+(q.context||'').trim();
   if(seen.has(id)||prompts.has(key))continue;
   const row=prepareWorksheet([q])[0];if(!row)continue;
   seen.add(id);prompts.add(key);rows.push({...row,id,kind});
  }
  return rows;
 };
 const dayKey=localDateKey(now),focusRows=mode==='basic'?[]:collect(focus,'focus'),basicRows=mode==='focus'?[]:collect(dailyPracticeOrder(basics,dayKey),'basic');
 let fi=0,bi=0,total=0,weakCount=0,basicCount=0;
 const schedule=[];
 for(let i=0;i<days;i++){
  const date=localDateKey(new Date(now.getFullYear(),now.getMonth(),now.getDate()+i,12)),rows=[];
  for(let j=0;j<perDay;j++){
   // 混合時は毎日、苦手と基本の両方を優先し、残数で調整する。重複で穴埋めしない。
   const preferFocus=mode==='focus'||mode==='mixed'&&j%2===0;
   const next=preferFocus?(focusRows[fi]||basicRows[bi]):(basicRows[bi]||focusRows[fi]);
   if(!next)break;if(next.kind==='focus'){fi++;weakCount++;}else{bi++;basicCount++;}rows.push(next);
  }
  total+=rows.length;schedule.push({day:i+1,date,rows,focus:rows.filter(r=>r.kind==='focus').length,basic:rows.filter(r=>r.kind==='basic').length});
 }
 return {days,perDay,mode,field,schedule,total,weakCount,basicCount,blocked:blocked.size,emptyDays:schedule.filter(d=>!d.rows.length).length,partialDays:schedule.filter(d=>d.rows.length>0&&d.rows.length<perDay).length};
}

export function familyPackFingerprint(pack){return JSON.stringify([pack.days,pack.perDay,pack.mode,pack.field,pack.schedule.map(d=>[d.date,d.rows.map(r=>[r.id,r.kind,r.prompt,r.answers])])]);}
