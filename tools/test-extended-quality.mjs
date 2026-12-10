// 誤字訂正案と字体比較の構造・固定資料照合・既存記録の隔離を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compileCorrections,correctionCards} from './extended-preview/correction-model.js';
import {glyphStudyCards} from './extended-preview/glyph-study-model.js';
import {buildStudyPool,newState,rateStudyCard,parseState,selectStudyCards} from './extended-preview/learn-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const [drafts,glyphAudit,summary,dictSummary,kokuji,yojiContext,yojiDeep,passages]=await Promise.all([json('correction-drafts.json'),json('glyph-audit.json'),json('summary.json'),json('dictionary-summary.json'),json('kokuji-reference.json'),json('yoji-context-drafts.json'),json('yoji-deep-drafts.json'),json('passages-drafts.json')]);
const packs={},byGrade={};
for(const grade of ['pre1','one']){
 const [index,dict,practice,vocabulary,yoji,special,relations,corrections]=await Promise.all([json(grade+'.json'),json('dictionary-'+grade+'.json'),json(grade+'-practice.json'),json('vocab-'+grade+'.json'),json('yoji-'+grade+'.json'),json('special-'+grade+'.json'),json('relations-'+grade+'.json'),json('correction-'+grade+'.json')]);
 packs[grade]={vocabulary,yoji};
 const base={index,dict,practice,summary,dictSummary,vocabulary,yoji,special,kokuji,yojiContext,yojiDeep,relations,passages};
 const old=buildStudyPool(grade,base),next=buildStudyPool(grade,{...base,corrections,glyphAudit}),c=correctionCards(corrections,vocabulary,yoji,glyphAudit,grade),g=glyphStudyCards(glyphAudit,grade);
 assert.equal(c.cards.length,16);assert.equal(g.cards.length,grade==='pre1'?360:363);
 assert.deepEqual(next.reference,old.reference);assert.deepEqual(next.byId,old.byId);assert.deepEqual(next.drafts.slice(0,old.drafts.length),old.drafts);
 assert.equal(next.drafts.length,old.drafts.length+c.cards.length+g.cards.length);
 const state=rateStudyCard(newState(grade),old.byId,old.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(state),grade,next.byId),state);
 for(const q of [...c.cards,...g.cards]){assert.equal(q.reviewStatus,'unreviewed');assert.ok(!next.byId.has(q.id));assert.throws(()=>rateStudyCard(state,next.byId,q.id,'good',1700000000000));}
 for(const q of c.cards){assert.ok(![q.passage.before,q.passage.focus,q.passage.after,q.prompt].join('').includes(q.answer));assert.ok(q.completedPassage.includes(q.answer));}
 for(const q of g.cards){assert.ok(q.glyphPair.old!==q.glyphPair.parent);assert.equal(q.glyphPair.old,q.glyphQuestion);assert.equal(q.glyphPair.parent,q.answer);}
 for(const field of ['correction','glyph-compare'])assert.ok(selectStudyCards(next.drafts,state,{field,mode:'free',limit:5}).every(q=>q.field===field));
 assert.deepEqual(corrections.items.map(({change,sourceIds,readings,...r})=>r),drafts.grades[grade]);
 const first=corrections.items[0];
 assert.throws(()=>correctionCards({...corrections,items:[{...first,wrong:first.word},...corrections.items.slice(1)]},vocabulary,yoji,glyphAudit,grade));
 byGrade[grade]=g;
}
assert.equal(new Set([...byGrade.pre1.cards,...byGrade.one.cards].map(q=>q.glyphPair.old+'|'+q.glyphPair.parent)).size,363);
const fixture={...drafts,grades:{pre1:[drafts.grades.pre1[0]],one:[]}};
assert.throws(()=>compileCorrections(fixture,[{id:'1',kanji:[{text:fixture.grades.pre1[0].wrong}]}],packs,glyphAudit),/辞書掲載表記/);
console.log('QUALITY PASS: 32 correction cards; 363 unique verified glyph relations, 723 grade entries; existing records unchanged');
