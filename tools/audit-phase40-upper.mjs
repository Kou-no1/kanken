// 配信候補の全30,159枚に対する出典・読み集計と保存互換性を確認する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {hydrateReferencePool,CANDIDATE_COUNTS} from './out/phase40-candidate/upper/upper-candidate-pool.js';
import {readingContextCards} from './out/phase40-candidate/upper/upper-reading-context.js';
import {idiomContextCards} from './out/phase40-candidate/upper/upper-idiom-context.js';
import {newState,rateStudyCard,parseState} from './out/phase40-candidate/upper/learn-state.js';
import {buildEvidenceIndex,searchEvidence,cardEvidenceSummary,storedReadingParts} from './out/phase40-candidate/upper/upper-evidence-model.js';
for(const grade of ['pre1','one']){
 const data=JSON.parse(await readFile(new URL('./out/phase40-candidate/upper/data/reference-'+grade+'.json',import.meta.url),'utf8'));
 const pool=hydrateReferencePool(data,grade),before=JSON.stringify(data);
 const readingNotes=readingContextCards(pool,grade),idiomNotes=idiomContextCards(pool,grade);
 const index=buildEvidenceIndex(pool,grade,{readingNotes,idiomNotes});
 assert.equal(index.total,CANDIDATE_COUNTS[grade]);
 assert.equal(Object.values(index.sourceCounts).reduce((a,b)=>a+b,0),index.total);
 assert.equal(index.fields.reduce((a,b)=>a+b.count,0),index.total);
 assert.equal(index.words.reduce((a,b)=>a+b.cards.length,0),index.total);
 assert.equal(index.readingGroups.reduce((a,b)=>a+b.claims.length,0),index.readingCount);
 assert.ok(index.multipleCount>0);assert.ok(index.multipleWithoutContext>0);
 assert.equal(index.contextCount,readingNotes.length+idiomNotes.length);
 const multiple=searchEvidence(index,{status:'multiple'}),missing=searchEvidence(index,{status:'needs-context'}),unparsed=searchEvidence(index,{status:'unparsed'});
 assert.equal(multiple.length,index.multipleCount);assert.equal(missing.length,index.multipleWithoutContext);
 assert.ok(unparsed.every(r=>r.readingGroup.unparsed>0));
 for(const q of [...readingNotes,...idiomNotes]){const r=cardEvidenceSummary(index,q);assert.ok(r.contextCount>0);assert.ok(r.sourceIds.length>0);}
 const sample=readingNotes[0],match=searchEvidence(index,{query:sample.word,status:'all'}).find(r=>r.word===sample.word);
 assert.ok(match?.cards.includes(sample));
 const original=rateStudyCard(newState(grade),pool.byId,sample.id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(original),grade,pool.byId),original);
 assert.equal(JSON.stringify(data),before);
 console.log('UPPER EVIDENCE AUDIT '+JSON.stringify({grade,total:index.total,sources:index.sourceCounts,readingCards:index.readingCount,readingGroups:index.readingGroups.length,multiple:index.multipleCount,missingContext:index.multipleWithoutContext,contextCards:index.contextCount,readingContext:index.readingContextCount,idiomContext:index.idiomContextCount,unparsed:index.unparsed}));
}
