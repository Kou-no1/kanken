// 拡張級の辞書データとカードの検査。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {dictionaryCards,dictionaryFiles} from './extended-preview/dictionary-cards.js';
import {parseRadicalNames,buildDictionarySnapshots} from './lib/extended-dictionary.mjs';
const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root),'utf8'),json=async p=>JSON.parse(await read(p));
const dir='tools/extended-preview/data/';
const summary=await json(dir+'dictionary-summary.json');
const radicals=parseRadicalNames(await read('data/source/部首一覧.csv'));
assert.equal(Object.keys(radicals).length,213);assert.equal(radicals[35],undefined);
for(const name of ['pre1','one','variants']){
 const data=await json(dir+name+'.json'),rows=Array.isArray(data)?data:data.items,entries=await json(dir+'dictionary-'+name+'.json');
 const set=new Set(rows.map(x=>x.char).filter(Boolean));
 assert.ok(Object.keys(entries).every(c=>set.has(c)&&entries[c].char===c));
 assert.equal(rows.filter(x=>x.char&&entries[x.char]).length,summary.coverage[name].matched);
 for(const k of Object.values(entries)){
  assert.ok(k.on.every(x=>/^[ァ-ヶー]+$/u.test(x)));
  assert.ok(k.kun.every(x=>/^-?[ぁ-ゖー]+(?:\.[ぁ-ゖー]+)?-?$/u.test(x)));
  assert.ok(k.strokes===null||Number.isInteger(k.strokes)&&k.strokes>0);
  assert.ok(k.radical===null||k.radical.number>=1&&k.radical.number<=214);
  if(k.radical?.number===35){assert.equal(k.radical.name,null);assert.equal(k.radical.glyph,null);}
 }
 if(name!=='variants'){
  const cards=dictionaryCards(rows,entries,name);
  assert.equal(cards.length,summary.coverage.cards[name].total);
  assert.equal(new Set(cards.map(x=>x.id)).size,cards.length);
  assert.ok(cards.every(q=>q.gradeScopeVerified===false&&q.mode==='flashcard'&&q.answers.length));
 }
}
const registry=await json('data/grades.json');
assert.ok(!registry.grades.some(x=>x.grade<=1.5));
assert.ok(!/extended-preview/.test(await read('sw.js')));
assert.equal(summary.metadata.exactMatchOnly,true);
const mini={kanji:[{character:'甲',stroke_count:5,stroke_count_variants:[6],radical:{classical:35},readings:{on:['コウ','コウ','x'],kun:['か.る','x']}}]};
const r=buildDictionarySnapshots(mini,{items:[{id:'x',char:'甲'},{id:'y',char:null}]},{items:[]},[],radicals,{});
assert.deepEqual(r.entries['甲'].on,['コウ']);assert.deepEqual(r.entries['甲'].kun,['か.る']);
assert.equal(r.entries['甲'].radical.name,null);assert.equal(r.coverage.pre1.matched,1);
assert.equal(dictionaryCards([{id:'x',char:'甲'}],r.entries,'pre1').length,3);
process.stdout.write('extended dictionary checks passed\n');
