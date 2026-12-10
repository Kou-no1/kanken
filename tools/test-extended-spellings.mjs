// 同一項目・共通読み・共通語義制限と、既存教材の出典照合を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {anchorsFrom,collectSpellings,verifySpellings,filterSpellings} from './extended-preview/spelling-model.js';
import {SOURCE} from './extended-preview/vocab-model.js';
const ks=(text,tags=[])=>({text,tags,common:true}),ka=(text,appliesToKanji=['*'],tags=[])=>({text,tags,appliesToKanji}),sense=(appliesToKanji=['*'],appliesToKana=['*'],misc=[])=>({appliesToKanji,appliesToKana,misc,partOfSpeech:[]});
const entry=(id,kanji,kana,sense)=>({id,kanji,kana,sense});
const words=[
 entry('1',[ks('宏大'),ks('弘大'),ks('広大')],[ka('こうだい')],[sense(['宏大','弘大']),sense(['弘大','広大'])]),
 entry('2',[ks('宏大'),ks('広大')],[ka('こうだい',['宏大']),ka('ひろだい',['広大'])],[sense()]),
 entry('3',[ks('宏大'),ks('広大')],[ka('こうだい')],[sense(['宏大']),sense(['広大'])]),
 entry('4',[ks('宏大'),ks('広大',['iK'])],[ka('こうだい')],[sense()]),
 entry('5',[ks('宏大'),ks('広大')],[ka('こうだい')],[sense(['*'],['*'],['vulg'])]),
 entry('6',[ks('宏大'),ks('広大')],[ka('こうだい')],[sense()])
];
const anchor=new Map([['宏大',[{kind:'vocab',readings:['こうだい'],sourceIds:['1','2','3','4','5']}]]]);
const fixture=collectSpellings(words,{pre1:anchor,one:new Map()});
assert.equal(fixture.pre1.groups.length,1);assert.deepEqual(fixture.pre1.groups[0].forms.map(f=>f.word),['宏大','弘大']);
assert.equal(fixture.pre1.groups[0].senseNumbers[0],1);assert.equal(fixture.one.groups.length,0);
assert.equal(verifySpellings(fixture.pre1,anchor,'pre1',words.length),fixture.pre1);
assert.equal(filterSpellings(fixture.pre1.groups,{query:'コウダイ',exact:true}).length,1);
assert.equal(filterSpellings(fixture.pre1.groups,{query:'広大'}).length,0);
assert.throws(()=>collectSpellings([...words,words[0]],{pre1:anchor,one:new Map()}));
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
for(const grade of ['pre1','one']){
 const [vocabulary,yoji,special,pack]=await Promise.all(['vocab','yoji','special','spellings'].map(p=>json(p+'-'+grade+'.json')));
 const anchors=anchorsFrom({vocabulary,yoji,special},grade);
 const result=verifySpellings(pack,anchors,grade);
 assert.ok(result.groups.length>0);assert.ok(result.metrics.yojiGroups>0);
 assert.equal(result.metrics.sourceEntries,SOURCE.entries);
 const sample=result.groups[0],form=sample.forms.find(f=>f.anchorKinds.length);
 assert.ok(filterSpellings(result.groups,{query:form.word,exact:true}).some(r=>r.id===sample.id));
 assert.ok(result.groups.every(r=>r.forms.length>=2&&r.forms.some(f=>f.anchorKinds.length)));
 assert.throws(()=>verifySpellings({...result,metadata:{...result.metadata,answerEquivalenceVerified:true}},anchors,grade));
 assert.throws(()=>verifySpellings({...result,groups:[{...sample,forms:sample.forms.map(f=>({...f,anchorKinds:[]}))},...result.groups.slice(1)]},anchors,grade));
 console.log('SPELLINGS PASS '+grade+' '+JSON.stringify(result.metrics)+' examples '+JSON.stringify(result.groups.filter(r=>r.forms.some(f=>f.anchorKinds.includes('yoji'))).slice(0,3).map(r=>({reading:r.reading,words:r.forms.map(f=>f.word)}))));
}
