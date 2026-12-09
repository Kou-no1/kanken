// 漢字図鑑の検索検査。
import assert from 'node:assert/strict';import {searchKanji,summarizePools,normalizeSearch,characterCoverage} from '../js/catalog.js';import {writingCharacters} from '../js/handwrite-grid.js';
const items=[{char:'議',on:['ギ'],words:[{w:'会議',reading:'かいぎ'}]},{char:'桜',kun:['さくら']}];
assert.equal(normalizeSearch('ギ'),'ぎ');assert.equal(searchKanji(items,'カイギ')[0].char,'議');assert.equal(searchKanji(items,'','known',{'kanji:議':{level:5}}).length,1);assert.deepEqual(writingCharacters('一石二鳥'),['一','石','二','鳥']);assert.equal(summarizePools([{id:'yomi',label:'読み',count:2}],{yomi:[{sourceEvidence:'original-draft'}]})[0].short,true);const cv=characterCoverage([{char:'挨'},{char:'拶'},{char:'弥'}],{yomi:[{targetChar:'挨',word:'挨拶',answer:'あいさつ'}],kakitori:[{targetChar:'挨',answer:'挨'},{targetChar:'弥',answer:'生'}]});
assert.equal(cv.reading.count,2);assert.deepEqual(cv.reading.missing,['弥']);assert.equal(cv.writing.count,1);assert.deepEqual(cv.writing.missing,['拶','弥']);assert.equal(characterCoverage(items,{yomi:null,kakitori:[]}).reading,null);assert.equal(summarizePools([{id:'yomi',count:2}],{yomi:null})[0].available,false);
process.stdout.write('catalog tests passed\n');
