// 実教材の四字熟語研究室を検証。辞書ID・校閲状態・両方向の比較・級の隔離。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {yojiCards} from './extended-preview/yoji-model.js';
import {contextCards} from './extended-preview/yoji-context-model.js';
import {deepCards} from './extended-preview/yoji-deep-model.js';
import {buildYojiStudio,searchYojiStudio,yojiStudyRoute} from './extended-preview/yoji-studio-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const [context,deep]=await Promise.all([json('yoji-context-drafts.json'),json('yoji-deep-drafts.json')]);
let total=0;
for(const grade of ['pre1','one']){
 const pack=await json('yoji-'+grade+'.json'),reference=yojiCards(pack,grade),drafts=[...contextCards(context,pack,grade).cards,...deepCards(deep,context,pack,grade).cards],pool={reference,drafts},snapshot=JSON.stringify(pool);
 const s=buildYojiStudio(pool,grade);
 assert.equal(s.items.length,context.grades[grade].length);assert.equal(s.dictionaryCount,pack.items.length);
 assert.equal(s.pairCount,deep.grades[grade].pairs.length);assert.equal(s.storyCount,deep.grades[grade].stories.length);assert.equal(s.structureCount,deep.grades[grade].structures.length);
 assert.equal(new Set(s.items.map(r=>r.word)).size,s.items.length);
 for(const row of s.items){
  const basic=yojiStudyRoute(row,'basic');
  assert.equal(basic[0].field,'yoji-dict-read');assert.equal(basic.at(-1).field,'yoji-recall');
  assert.ok(basic.every(q=>q.word===row.word&&[...q.sourceIds].sort().join() === [...row.cards.read.sourceIds].sort().join()));
  assert.ok(basic.every(q=>reference.includes(q)||drafts.includes(q)));
  assert.ok(basic.filter(q=>q.reviewStatus==='unreviewed').every(q=>drafts.includes(q)));
  for(const key of ['story','structure']){const route=yojiStudyRoute(row,key);assert.equal(route.length,row.cards[key]?3:0);if(route.length)assert.ok(route.every(q=>q.reviewStatus==='unreviewed'));}
 }
 for(const p of deep.grades[grade].pairs){
  const a=s.items.find(r=>r.word===p.a),b=s.items.find(r=>r.word===p.b),one=yojiStudyRoute(a,'compare',p.id),two=yojiStudyRoute(b,'compare',p.id);
  assert.deepEqual(one,two);assert.deepEqual(one.map(q=>q.field),['yoji-choice','yoji-choice','yoji-compare']);assert.equal(one[0].answer,p.a);assert.equal(one[1].answer,p.b);
 }
 const first=s.items[0];
 assert.ok(searchYojiStudio(s,{query:first.word}).items.some(r=>r.word===first.word));
 assert.ok(searchYojiStudio(s,{query:first.reading.split('、')[0]}).total>0);
 assert.ok(searchYojiStudio(s,{query:first.cards.meaning.answer}).total>0);
 assert.equal(searchYojiStudio(s,{filter:'story'}).total,s.storyCount);
 assert.equal(searchYojiStudio(s,{filter:'structure'}).total,s.structureCount);
 assert.equal(searchYojiStudio(s,{filter:'compare',pageSize:20}).total,new Set(deep.grades[grade].pairs.flatMap(p=>[p.a,p.b])).size);
 assert.equal(searchYojiStudio(s,{query:'NO_SUCH_WORD'}).total,0);assert.equal(searchYojiStudio(s,{page:999}).page,Math.ceil(s.items.length/6)-1);
 assert.throws(()=>searchYojiStudio(s,{filter:'unknown'}));assert.throws(()=>searchYojiStudio(s,{query:'あ'.repeat(81)}));
 assert.throws(()=>buildYojiStudio(pool,grade==='pre1'?'one':'pre1'));assert.throws(()=>buildYojiStudio({...pool,reference:[...reference,reference[0]]},grade));
 const changed=drafts.map(q=>q.id===first.cards.meaning.id?{...q,sourceIds:['999999999999']}:q);
 assert.ok(!buildYojiStudio({...pool,drafts:changed},grade).items.some(r=>r.word===first.word));
 assert.equal(JSON.stringify(pool),snapshot);total+=s.items.length;
}
console.log('YOJI STUDIO PASS: '+total+' connected idioms, both grades, sources, search, routes and symmetric comparisons');
