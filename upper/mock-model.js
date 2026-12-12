// 上位級の開発限定練習検定。独自配分・自己採点。既存の学習記録には一切書き込まない。
export const DURATION=3600000, LIMIT=100, HISTORY_LIMIT=50;
export const SECTIONS=[{id:'read',label:'語彙の読み',count:30},{id:'character',label:'漢字の音訓',count:10},{id:'write',label:'一字書き取り',count:20},{id:'yoji-write',label:'四字熟語の書き取り',count:10},{id:'yoji-read',label:'四字熟語の読み',count:10},{id:'special',label:'義訓・熟字訓・当て字',count:14},{id:'kokuji-read',label:'国字の読み',count:3},{id:'kokuji-write',label:'国字の書き取り',count:3}];
const allocation=['kokuji-write','kokuji-read','special','yoji-write','yoji-read','write','read','character'];
const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const timestamp=v=>Number.isSafeInteger(v)&&v>=0;
const ref=q=>q&&['source-matched','dictionary-matched'].includes(q.reviewStatus)&&q.gradeScopeVerified===false;
const order=(a,b)=>a<b?-1:a>b?1:0;
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;}
export function mockKey(grade){if(!['pre1','one'].includes(grade))throw Error('級不正');return 'kanken_extended_'+grade+'_mock_v1';}
export function newBook(grade){mockKey(grade);return {version:1,grade,active:null,history:[]};}
function special(q,pool){return ['special-gikun','special-ateji'].some(f=>q.field===f||pool.specialGroups?.get(f)?.has(q.id));}
export function sectionFor(q,pool){
 if(!ref(q)||typeof q.word!=='string'||!q.word||typeof q.prompt!=='string'||typeof q.answer!=='string')return null;
 if(q.field==='kokuji-read'||q.field==='kokuji-write')return q.field;
 if(special(q,pool))return /^[\p{Script=Han}]{2,8}$/u.test(q.word)?'special':null;
 if(q.field==='yoji-dict-read')return 'yoji-read';
 if(q.field==='yoji-dict-write')return 'yoji-write';
 if(q.field==='voc-read')return 'read';
 if(q.field==='voc-write')return 'write';
 if(q.field==='dict-on'||q.field==='dict-kun')return 'character';
 return null;
}
export function selectMock(pool,seed,history=[]){
 if(typeof seed!=='string'||!seed)throw Error('抽出条件不正');
 const recent=new Set(history.slice(-2).flatMap(r=>r.ids)),used=new Set(),chosen=new Map();
 for(const id of allocation){
  const count=SECTIONS.find(s=>s.id===id).count;
  const candidates=pool.reference.filter(q=>sectionFor(q,pool)===id).map(q=>({q,rank:hash(seed+'|'+q.id)})).sort((a,b)=>Number(recent.has(a.q.id))-Number(recent.has(b.q.id))||a.rank-b.rank||order(a.q.id,b.q.id));
  const list=[];
  for(const {q} of candidates){if(used.has(q.word))continue;used.add(q.word);list.push(q.id);if(list.length===count)break;}
  if(list.length!==count)throw Error('教材不足：'+id+' '+list.length+'/'+count);
  chosen.set(id,list);
 }
 return SECTIONS.flatMap(s=>chosen.get(s.id));
}
export function sectionAt(i){let end=0;for(const s of SECTIONS){end+=s.count;if(i<end)return s;}return null;}
function validateIds(ids,pool){
 if(!Array.isArray(ids)||ids.length!==LIMIT||new Set(ids).size!==LIMIT)throw Error('問題ID不正');
 const words=new Set();
 ids.forEach((id,i)=>{const q=pool.byId.get(id);if(!q||sectionFor(q,pool)!==sectionAt(i).id||words.has(q.word))throw Error('問題の級・分野・重複不正');words.add(q.word);});
}
export function attempted(response){return !!response&&(!!response.text.trim()||response.paper);}
function validateResponse(r){return obj(r)&&typeof r.text==='string'&&r.text.length<=120&&typeof r.paper==='boolean'&&typeof r.flag==='boolean';}
function validateRun(run,pool,grade){
 if(!obj(run)||run.grade!==grade||typeof run.id!=='string'||!run.id||run.id.length>100||!timestamp(run.startedAt)||run.deadline!==run.startedAt+DURATION||!['taking','marking','done'].includes(run.phase)||!Number.isInteger(run.position)||run.position<0||run.position>=LIMIT||!obj(run.responses)||!obj(run.marks))throw Error('練習検定の保存形式不正');
 validateIds(run.ids,pool);const ids=new Set(run.ids);
 for(const [id,r] of Object.entries(run.responses))if(!ids.has(id)||!validateResponse(r))throw Error('答案不正');
 for(const [id,m] of Object.entries(run.marks))if(!ids.has(id)||!attempted(run.responses[id])||!['good','again'].includes(m))throw Error('自己採点不正');
 if(run.phase==='taking'&&(run.submittedAt!==null||run.completedAt!==null||Object.keys(run.marks).length))throw Error('受検中の記録不正');
 if(run.phase!=='taking'&&(!timestamp(run.submittedAt)||run.submittedAt<run.startedAt||run.submittedAt>run.deadline))throw Error('提出時刻不正');
 if(run.phase==='marking'&&run.completedAt!==null)throw Error('採点中の記録不正');
 if(run.phase==='done'&&(!timestamp(run.completedAt)||run.completedAt<run.submittedAt||run.ids.some(id=>attempted(run.responses[id])&&!owns(run.marks,id))))throw Error('完了記録不正');
 return run;
}
export function parseBook(raw,grade,pool){
 if(raw===null||raw===undefined)return newBook(grade);
 const b=JSON.parse(raw);
 if(!obj(b)||b.version!==1||b.grade!==grade||!Array.isArray(b.history)||b.history.length>HISTORY_LIMIT)throw Error('履歴の版・級不正');
 const ids=new Set();
 for(const r of b.history){validateRun(r,pool,grade);if(r.phase!=='done'||ids.has(r.id))throw Error('履歴重複・未完了');ids.add(r.id);}
 if(b.active!==null){validateRun(b.active,pool,grade);if(b.active.phase==='done'||ids.has(b.active.id)||b.history.length>=HISTORY_LIMIT)throw Error('再開記録不正');}
 return b;
}
export function startMock(book,pool,now,seed){
 if(book.active||book.history.length>=HISTORY_LIMIT||!timestamp(now))throw Error('開始条件不正');
 const id='mock-'+now+'-'+seed;
 if(id.length>100||book.history.some(r=>r.id===id))throw Error('検定ID不正');
 const run={id,grade:book.grade,phase:'taking',ids:selectMock(pool,seed,book.history),startedAt:now,deadline:now+DURATION,submittedAt:null,completedAt:null,position:0,responses:{},marks:{}};
 return {...book,active:run};
}
export function remaining(run,now){return Math.max(0,Math.ceil((run.deadline-now)/1000));}
export function submitMock(book,now){
 const r=book.active;if(!r||r.phase!=='taking'||!timestamp(now))throw Error('提出条件不正');
 return {...book,active:{...r,phase:'marking',submittedAt:Math.min(r.deadline,Math.max(now,r.startedAt)),position:0}};
}
export function expireMock(book,now){return book.active?.phase==='taking'&&now>=book.active.deadline?submitMock(book,now):book;}
export function setResponse(book,id,response,now){
 const r=book.active;if(!r||r.phase!=='taking'||now>=r.deadline||!r.ids.includes(id)||!validateResponse(response))throw Error('解答を保存できません');
 const next={...r.responses};if(response.text||response.paper||response.flag)next[id]={...response};else delete next[id];
 return {...book,active:{...r,responses:next}};
}
export function moveMock(book,position){
 const r=book.active;if(!r||!Number.isInteger(position)||position<0||position>=LIMIT)throw Error('移動不正');
 return {...book,active:{...r,position}};
}
export function markMock(book,id,mark){
 const r=book.active;if(!r||r.phase!=='marking'||!r.ids.includes(id)||!attempted(r.responses[id])||!['good','again'].includes(mark))throw Error('自己採点条件不正');
 return {...book,active:{...r,marks:{...r.marks,[id]:mark}}};
}
export function resultFor(run){
 const rows=SECTIONS.map(s=>({...s,good:0,again:0,blank:0,pending:0}));const lookup=new Map(rows.map(r=>[r.id,r]));
 run.ids.forEach((id,i)=>{const r=lookup.get(sectionAt(i).id);if(!attempted(run.responses[id]))r.blank++;else if(!owns(run.marks,id))r.pending++;else r[run.marks[id]]++;});
 const sum=k=>rows.reduce((n,r)=>n+r[k],0),good=sum('good'),again=sum('again'),blank=sum('blank'),pending=sum('pending');
 return {rows,good,again,blank,pending,answered:good+again+pending,score:pending===0?good*2:null,maximum:200};
}
export function completeMock(book,now){
 const r=book.active;if(!r||r.phase!=='marking'||resultFor(r).pending||!timestamp(now)||book.history.length>=HISTORY_LIMIT)throw Error('未採点の答案があります');
 return {...book,active:null,history:[...book.history,{...r,phase:'done',completedAt:Math.max(now,r.submittedAt)}]};
}
