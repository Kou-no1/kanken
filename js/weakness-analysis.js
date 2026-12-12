// 誤答傾向と対象漢字の集計。既存の記録を読み取り専用で扱う。
export function dayKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}

export function analyzeDrillTrends(sessions,definitions,days=14,now=new Date()){
 const size=[7,14,30].includes(days)?days:14;
 const start=dayKey(new Date(now.getFullYear(),now.getMonth(),now.getDate()-size+1,12));
 const previousStart=dayKey(new Date(now.getFullYear(),now.getMonth(),now.getDate()-2*size+1,12)),end=dayKey(now);
 const fields=new Map((definitions||[]).map(f=>[f.id,{id:f.id,label:f.label,count:0,correct:0,previousCount:0,previousCorrect:0}]));
 for(const s of Array.isArray(sessions)?sessions:[]){
  if(!s||s.type!=='drill'||!fields.has(s.field)||typeof s.at!=='string'||!Number.isFinite(Date.parse(s.at))||!Number.isSafeInteger(s.count)||s.count<1||!Number.isSafeInteger(s.correct)||s.correct<0||s.correct>s.count)continue;
  const date=dayKey(new Date(s.at));if(date<previousStart||date>end)continue;
  const f=fields.get(s.field);
  if(date>=start){f.count+=s.count;f.correct+=s.correct;}else{f.previousCount+=s.count;f.previousCorrect+=s.correct;}
 }
 const rows=[...fields.values()].map(f=>({...f,wrong:f.count-f.correct,accuracy:f.count?f.correct/f.count:null,previousAccuracy:f.previousCount?f.previousCorrect/f.previousCount:null,delta:f.count>=10&&f.previousCount>=10?Math.round(100*(f.correct/f.count-f.previousCorrect/f.previousCount)):null,evidence:f.count>=10?'enough':f.count?'limited':'none'}));
 const priorities=rows.filter(f=>f.evidence==='enough'&&f.wrong>0).sort((a,b)=>a.accuracy-b.accuracy||b.wrong-a.wrong||a.id.localeCompare(b.id));
 return {size,start,end,previousStart,rows,priorities};
}

export function mapTarget(q){
 const han=s=>typeof s==='string'&&/^\p{Script=Han}$/u.test(s);
 if(han(q?.targetChar))return q.targetChar;
 if(typeof q?.itemId==='string'&&q.itemId.startsWith('kanji:')&&han(q.itemId.slice(6)))return q.itemId.slice(6);
 return '';
}

export function collectMapEntries(state={},focus=[],retry=[],relearn=[],now=Date.now()){
 const byId=new Map(),srs=state.srs||{};
 const add=(entry,kind)=>{
  const id=entry?.itemId;
  if(typeof id!=='string'||!/^(kanji:|question:|title:).+/.test(id))return;
  const item=srs[id]||{},wrong=Number(item.wrong);
  byId.set(id,{itemId:id,field:typeof entry.field==='string'?entry.field:'',kind,wrong:Number.isSafeInteger(wrong)&&wrong>=0?wrong:0});
 };
 for(const f of focus||[])add(f,'focus');
 for(const r of retry||[])add(r,Number.isFinite(r.dueAt)&&r.dueAt<=now?'due':'waiting');
 for(const r of relearn||[])add(r,'relearn');
 return [...byId.values()];
}

export function buildWeakMap(entries,questions){
 const index=new Map((questions||[]).filter(q=>q&&typeof q.itemId==='string').map(q=>[q.itemId,q]));
 const byChar=new Map(),seen=new Set();let unresolved=0,withoutChar=0;
 for(const e of entries||[]){
  if(!e||seen.has(e.itemId))continue;seen.add(e.itemId);
  const q=index.get(e.itemId);if(!q){unresolved++;continue;}
  const char=mapTarget(q);if(!char){withoutChar++;continue;}
  const row=byChar.get(char)||{char,items:0,focus:0,due:0,waiting:0,relearn:0,wrong:0,fields:[]};
  if(!['focus','due','waiting','relearn'].includes(e.kind))continue;
  row.items++;row[e.kind]++;row.wrong+=e.wrong||0;
  const field=q.field||e.field;if(field&&!row.fields.includes(field))row.fields.push(field);
  byChar.set(char,row);
 }
 const rows=[...byChar.values()].sort((a,b)=>(b.due+b.relearn)-(a.due+a.relearn)||b.focus-a.focus||b.wrong-a.wrong||a.char.localeCompare(b.char,'ja'));
 return {rows,unresolved,withoutChar,totalItems:seen.size};
}
