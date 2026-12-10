// 公式例の配分、独自抽出の重複・不足、記録非変更を確認する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {blueprint,buildFormatPlan,summarize} from './extended-preview/format-model.js';
import {selectMock} from './extended-preview/mock-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const {pools}=assembleReview(data);
for(const g of ['pre1','one']){
 const pool=pools[g],before=JSON.stringify(pool.reference),old=selectMock(pool,'fixed'),sections=blueprint(g),p=buildFormatPlan(pool,g,'fixed');
 assert.equal(sections.length,g==='pre1'?10:9);assert.equal(p.expected,130);assert.equal(p.officialPoints,200);assert.equal(p.officialEquivalent,false);
 assert.equal(p.questions.length+p.missing,130);
 assert.equal(new Set(p.questions.map(q=>q.card.word)).size,p.questions.length);assert.equal(new Set(p.questions.map(q=>q.card.id)).size,p.questions.length);
 assert.ok(p.rows.every(r=>r.selected<=r.count&&r.selected+r.missing===r.count&&r.formatVerified===false));
 assert.deepEqual(p,buildFormatPlan(pool,g,'fixed'));
 assert.ok(p.rows.filter(r=>!r.fields.length).every(r=>r.selected===0&&r.missing===r.count));
 for(const row of p.rows){assert.ok(row.cards.every(q=>row.fields.some(f=>pool.specialGroups.has(f)?pool.specialGroups.get(f).has(q.id):q.field===f)));}
 const r=summarize(p,p.questions.map((_,i)=>['good','again','blank'][i%3]));
 assert.equal(r.good+r.again+r.blank,p.questions.length);assert.ok(!('score' in r));
 assert.throws(()=>summarize(p,['good']));
 for(const s of sections){const sub=buildFormatPlan(pool,g,'fixed',s.number);assert.ok(sub.questions.every(q=>q.section===s.number));assert.equal(sub.questions.length+sub.missing,sub.expected);}
 assert.equal(JSON.stringify(pool.reference),before);assert.deepEqual(selectMock(pool,'fixed'),old);
 const filled=buildFormatPlan(pool,g,'fixed',g==='pre1'?2:3);assert.equal(filled.missing,0);
 const pair=p.rows.find(r=>r.id==='pair');assert.equal(pair.selected,10);for(let i=0;i<pair.cards.length;i+=2){assert.equal(pair.cards[i].formatPair,pair.cards[i+1].formatPair);assert.equal(pair.cards[i].formatPairPart,'on');assert.equal(pair.cards[i+1].formatPairPart,'kun');}
 console.log('FORMAT PASS '+g+' '+JSON.stringify({sections:sections.length,expected:p.expected,selected:p.questions.length,missing:p.missing,units:p.rows.map(r=>[r.id,r.selected,r.missing])}));
}
