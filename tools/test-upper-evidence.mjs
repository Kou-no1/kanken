// 上位級の出典集計・読み候補抽出の検証。
import assert from 'node:assert/strict';
import {buildEvidenceIndex,searchEvidence,cardEvidenceSummary,storedReadingParts} from './extended-preview/upper-evidence-model.js';
function tests(ok){
 const c=(id,word,field,answer,sourceEvidence='jmdict')=>({id,word,field,answer,sourceEvidence,gradeScopeVerified:false,reviewStatus:sourceEvidence==='kanjidic2'?'dictionary-matched':'source-matched',sourceIds:['123']});
 const a=c('a','只今','voc-read','しこん、ただいま'),b=c('b','只今','special-gikun','ただいま'),d=c('d','骨牌','voc-read','こっぱい、カルタ'),e=c('e','骨牌','yoji-dict-read','かるた'),f=c('f','只','dict-on','シ、タダ','kanjidic2'),g=c('g','曖昧','voc-read','あいまい（注記）'),h=c('h','學','voc-read','がく'),i=c('i','学','voc-read','がく'),j=c('j','只今','voc-write','只');
 const reference=[a,b,d,e,f,g,h,i,j],pool={reference,drafts:[],byId:new Map(reference.map(q=>[q.id,q]))};
 const before=JSON.stringify(reference),r=buildEvidenceIndex(pool,'pre1',{readingNotes:[a]});
 ok(r.total===9&&r.sourceCounts.jmdict===8&&r.sourceCounts.kanjidic2===1,'source counts');
 ok(r.readingCount===7&&r.multipleCount===2&&r.multipleWithoutContext===1,'reading group counts');
 ok(r.unparsed===1&&r.contextCount===1,'unparsed preserved');
 ok(r.byWord.get('骨牌').readingGroup.readingCount===2,'kana variant dedup');
 ok(r.byWord.has('學')&&r.byWord.has('学'),'exact orthography');
 ok(searchEvidence(r,{status:'multiple'}).length===2,'multiple filter');
 ok(searchEvidence(r,{status:'needs-context'}).map(x=>x.word).join('')==='骨牌','missing context');
 ok(searchEvidence(r,{status:'context',query:'ただいま'}).length===1,'reading search');
 ok(searchEvidence(r,{status:'all',query:'123',field:'voc-write'})[0].cards[0]===j,'source id and field filter');
 ok(searchEvidence(r,{status:'unparsed'}).length===1,'unparsed filter');
 ok(cardEvidenceSummary(r,a).multiple&&cardEvidenceSummary(r,a).contextCount===1,'card note');
 ok(!cardEvidenceSummary(r,j).multiple&&cardEvidenceSummary(r,j).readings.length===0,'writing not reading');
 ok(storedReadingParts(f)===null&&storedReadingParts(g)===null,'no guessing');
 let thrown=false;try{buildEvidenceIndex({...pool,drafts:[{}]},'pre1')}catch{thrown=true}ok(thrown,'reject draft');
 ok(JSON.stringify(reference)===before,'unchanged');
}
tests(assert.ok);console.log('upper evidence model checks passed');
