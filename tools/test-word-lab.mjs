// 熟語の構成・文脈自己確認のモデル検証。
import assert from 'node:assert/strict';
import {STRUCTURE_LABELS,wordLabMask,buildWordLab,filterWordLab,chooseWordLabSet} from '../js/word-lab.js';
function modelTests(ok){
 const base={source:'context',review:'unreviewed'};
 const entries=[{...base,id:'s',kind:'structure',word:'選択',relation:STRUCTURE_LABELS[0],breakdown:'選ぶ＋択ぶ。',meaning:'選ぶ意味'},{...base,id:'i',kind:'idiom',word:'一意専心',reading:'いちいせんしん',meaning:'集中する',scene:'一つのことだけに集中した。'},{...base,id:'h',kind:'homophone',word:'保証',reading:'ほしょう',meaning:'確かだと請け合う',example:'品質を保証する。',related:['保障']},{...base,id:'bad',kind:'spelling',word:'学校',example:'学校で学校のことを学ぶ。'},{id:'ref',source:'titles',review:'existing-reference',kind:'idiom',word:'初志貫徹',reading:'しょしかんてつ',meaning:'志を貫く',example:'初志貫徹の決意。'}];
 const supp={metadata:{status:'original-draft',version:1},idioms:[],corrections:[{id:'c1',word:'学校',reading:'がっこう',meaning:'勉強する場所',scene:'朝、【】へ行く。'}]};
 const q=[{id:'a',field:'kousei',word:'道路',answer:'同義',choices:['同義','対義'],explanation:'道と路は似た意味'},{id:'b',field:'kousei',word:'選択',answer:'対義',choices:['対義'],explanation:'既存の別分類',sourceEvidence:'original-draft'}];
 const input=JSON.stringify([entries,supp,q]),rows=buildWordLab({entries},supp,q);
 ok(rows.length===7,'source count');
 ok(rows.filter(r=>r.word==='選択').every(r=>r.conflict),'conflicting classifications');
 ok(rows.find(r=>r.word==='保証').prompt==='品質を【　】する。','exact masking');
 ok(rows.find(r=>r.word==='学校').prompt==='朝、【　】へ行く。','supplement masking');
 ok(rows.find(r=>r.word==='初志貫徹').review==='existing-reference','reference status');
 ok(filterWordLab(rows).length===2,'draft opt-in');
 ok(filterWordLab(rows,{includeDrafts:true,kind:'structure',mode:'practice'}).length===1,'conflict excluded');
 ok(filterWordLab(rows,{includeDrafts:true,query:'ホショウ'}).length===1,'kana normalization');
 ok(filterWordLab(rows,{includeDrafts:true,scope:new Set(['学','校'])}).length===1,'word scope');
 ok(filterWordLab(rows,{includeDrafts:true,query:'学',exact:true}).length===0,'exact target');
 ok(chooseWordLabSet([...rows,...rows]).total===5,'practice dedup');
 ok(wordLabMask('学校で学校のことを話す','学校')==='','ambiguous mask excluded');
 ok(JSON.stringify([entries,supp,q])===input,'read-only');
}
modelTests(assert.ok);console.log('word lab checks passed');
