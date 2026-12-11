// 実教材による冊子全56設定の回帰検証。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {paperCandidates} from './extended-preview/study-paper-model.js';
import {makeStudyBooklet} from './extended-preview/study-booklet-model.js';
import {buildStudyBookletHtml} from './extended-preview/study-paper-print.js';
const dir=new URL('./extended-preview/data/',import.meta.url);
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const {pools}=assembleReview(data);
const domains=['all','character','word','write','idiom','special','radical'];
const count=(html,regex)=>(html.match(regex)||[]).length;
const codes=html=>[...new Set([...html.matchAll(/セット ([0-9A-F]{8})/g)].map(m=>m[1]))];
for(const grade of ['pre1','one']){
 const pool=pools[grade],before=JSON.stringify([pool.reference,pool.drafts]),candidates=paperCandidates(pool,grade);
 let plans=0,documents=0;
 for(const domain of domains)for(const days of [7,30])for(const perDay of [5,10]){
  const p=makeStudyBooklet(pool,grade,{domain,days,perDay,seed:'real-data'});
  const available=new Set(candidates.filter(q=>domain==='all'||q.domain===domain).map(q=>q.word)).size;
  const flat=p.schedule.flatMap(d=>d.rows),pages=p.schedule.reduce((n,d)=>n+Math.ceil(d.rows.length/5),0);
  assert.equal(p.available,available);assert.equal(p.total,Math.min(available,days*perDay));
  assert.equal(p.missing,days*perDay-p.total);assert.equal(flat.length,p.total);
  assert.equal(new Set(flat.map(q=>q.word)).size,p.total);assert.equal(new Set(flat.map(q=>q.id)).size,p.total);
  assert.equal(p.schedule.length,days);
  assert.ok(p.schedule.every((d,i)=>d.day===i+1&&d.rows.length+d.missing===perDay));
  assert.ok(Math.max(...p.schedule.map(d=>d.rows.length))-Math.min(...p.schedule.map(d=>d.rows.length))<=1);
  assert.ok(flat.every(q=>pool.byId.has(q.id)&&!q.prompt.includes(q.solution)&&(domain==='all'||q.domain===domain)));
  assert.equal(p.questionPages,pages+1);assert.equal(p.answerPages,pages+1);
  if(domain==='all'){
   const sizes=domains.slice(1).map(d=>flat.filter(q=>q.domain===d).length);
   assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1);
  }
  const q=buildStudyBookletHtml(p,'questions'),a=buildStudyBookletHtml(p,'answers'),both=buildStudyBookletHtml(p,'both');
  assert.equal(count(q,/data-part="questions"/g),pages);assert.equal(count(a,/data-part="answers"/g),pages);
  assert.equal(count(q,/data-part="answers"|data-booklet-cover="answers"/g),0);
  assert.equal(count(a,/data-part="questions"|data-booklet-cover="questions"/g),0);
  assert.equal(count(q,/data-booklet-cover="questions"/g),1);assert.equal(count(a,/data-booklet-cover="answers"/g),1);
  assert.deepEqual(codes(q),codes(a));assert.deepEqual(codes(q),codes(both));assert.equal(codes(q).length,1);
  assert.equal(count(q,/class="cover-day"/g),days);assert.equal(count(a,/class="cover-day"/g),days);
  assert.ok(both.lastIndexOf('data-part="questions"')<both.indexOf('data-booklet-cover="answers"'));
  plans++;documents+=3;
 }
 assert.equal(JSON.stringify([pool.reference,pool.drafts]),before);
 console.log('BOOKLET DATA PASS '+grade+' '+JSON.stringify({plans,documents}));
}
