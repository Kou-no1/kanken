// 上位級の練習検定の抽出、期限、復元、自己採点、履歴隔離を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildStudyPool,storageKey} from './extended-preview/learn-model.js';
import {SECTIONS,DURATION,LIMIT,mockKey,newBook,parseBook,startMock,selectMock,sectionAt,sectionFor,setResponse,moveMock,expireMock,submitMock,markMock,resultFor,completeMock,remaining} from './extended-preview/mock-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8')),now=1700000000000;
const [summary,dictSummary,kokuji]=await Promise.all([json('summary.json'),json('dictionary-summary.json'),json('kokuji-reference.json')]);
for(const g of ['pre1','one']){
 const [index,dict,practice,vocabulary,yoji,special]=await Promise.all([json(g+'.json'),json('dictionary-'+g+'.json'),json(g+'-practice.json'),json('vocab-'+g+'.json'),json('yoji-'+g+'.json'),json('special-'+g+'.json')]);
 const pool=buildStudyPool(g,{index,dict,practice,summary,dictSummary,vocabulary,yoji,special,kokuji});
 const ids=selectMock(pool,'fixed');assert.equal(ids.length,LIMIT);assert.equal(new Set(ids).size,LIMIT);assert.equal(new Set(ids.map(id=>pool.byId.get(id).word)).size,LIMIT);
 assert.deepEqual(ids,selectMock(pool,'fixed'));
 ids.forEach((id,i)=>{assert.equal(sectionFor(pool.byId.get(id),pool),sectionAt(i).id);assert.ok(!pool.drafts.some(q=>q.id===id));});
 let b=startMock(newBook(g),pool,now,'first'),r=b.active;assert.equal(remaining(r,now),3600);assert.equal(remaining(r,now+DURATION),0);assert.equal(r.ids.length,100);
 assert.notEqual(mockKey(g),storageKey(g));assert.throws(()=>startMock(b,pool,now,'other'));
 const [first,second,third]=r.ids;
 b=setResponse(b,first,{text:'こたえ',paper:false,flag:true},now+1);b=setResponse(b,second,{text:'',paper:true,flag:false},now+2);b=setResponse(b,third,{text:'',paper:false,flag:true},now+2);b=moveMock(b,1);
 assert.deepEqual(parseBook(JSON.stringify(b),g,pool),b);
 assert.throws(()=>parseBook(JSON.stringify(b),g==='pre1'?'one':'pre1',pool));
 assert.throws(()=>markMock(b,first,'good'));assert.throws(()=>setResponse(b,first,{text:'late',paper:false,flag:false},now+DURATION));
 const timed=expireMock(b,now+DURATION+5000);assert.equal(timed.active.phase,'marking');assert.equal(timed.active.submittedAt,now+DURATION);
 b=submitMock(b,now+1000);assert.equal(b.active.phase,'marking');assert.throws(()=>setResponse(b,first,{text:'rewrite',paper:false,flag:false},now+2000));
 assert.equal(resultFor(b.active).pending,2);assert.equal(resultFor(b.active).blank,98);assert.equal(resultFor(b.active).score,null);
 assert.throws(()=>markMock(b,third,'good'));assert.throws(()=>completeMock(b,now+2000));
 b=markMock(b,first,'good');b=markMock(b,second,'again');assert.equal(resultFor(b.active).score,2);
 b=completeMock(b,now+2000);assert.equal(b.history.length,1);assert.equal(b.active,null);assert.equal(resultFor(b.history[0]).rows.reduce((n,x)=>n+x.count,0),100);
 assert.deepEqual(parseBook(JSON.stringify(b),g,pool),b);
 const bad={...b,history:[{...b.history[0],ids:[first,first,...r.ids.slice(2)]}]};assert.throws(()=>parseBook(JSON.stringify(bad),g,pool));
 assert.throws(()=>parseBook('broken',g,pool));assert.throws(()=>selectMock({...pool,reference:[]},'empty'));
 const newer=startMock(b,pool,now+3000,'second');assert.equal(newer.active.ids.length,100);assert.equal(new Set(newer.active.ids.map(id=>pool.byId.get(id).word)).size,100);
 assert.equal(SECTIONS.reduce((n,s)=>n+s.count,0),100);
}
console.log('ADVANCED MOCK PASS: both grades, 100 unique words, deadline, resume, self-mark, history separation');
