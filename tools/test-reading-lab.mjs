// 音訓と同じ読みの語を区別するモデルの検証。
import assert from 'node:assert/strict';
import {readingCards,confirmedReadingGroups,draftComparisonGroups,filterReadingGroups} from '../js/reading-lab.js';
function modelTests(ok){
 const a={char:'学',on:['ガク'],kun:['まな-ぶ'],words:[{w:'学校',r:'ガク',reading:'がっこう',confidence:'high'},{w:'学ぶ',r:'まなぶ',reading:'まなぶ',confidence:'high'},{w:'学問',r:'ガク',reading:'がくもん',confidence:'high',sourceEvidence:'original-reading-draft'}]};
 const b={char:'火',on:['カ'],kun:['か','ひ']};
 const before=JSON.stringify([a,b]);
 const mix=readingCards([a,b]);ok(mix.total===3,'ambiguous reading excluded');
 ok(mix.cards[0].kind==='on'&&mix.cards[0].reading==='がく'&&mix.cards[0].examples.length===1,'sound and source example');
 ok(mix.cards[1].kind==='kun'&&mix.cards[1].reading==='まなぶ'&&mix.cards[1].examples[0].word==='学ぶ','kun and okuri');
 ok(readingCards([a,b],{mode:'on',char:'学'}).cards[0].readings[0]==='ガク','targeted on');
 ok(readingCards([a,b],{char:'海'}).total===0,'no fallback');
 ok(readingCards([a,b],{offset:1}).cards[0].kind==='kun','rotation');
 ok(JSON.stringify([a,b])===before,'no mutation');
 const w=(word,reading,grade=4,extra={})=>({word,readings:[reading],unconfirmed:0,sources:[{confirmed:true,reading,grade,gradeLabel:grade+'級'}],...extra});
 const atlas={loaded:new Set([10,9,8,7,6,5,4,3,2.5,2]),words:[w('公演','こうえん'),w('講演','こうえん',3),w('公園','こうえん',5,{unconfirmed:1}),w('後援','こうえん',4,{readings:['こうえん','ごえん']})]};
 const g=confirmedReadingGroups(atlas,4);ok(g.length===1&&g[0].words.length===2,'exact confirmed group');
 ok(confirmedReadingGroups({...atlas,loaded:new Set([4])},4).length===0,'partial atlas');
 ok(confirmedReadingGroups(atlas,10).length===0,'scope');
 ok(filterReadingGroups(g,'コウエン').length===1&&filterReadingGroups(g,'講演').length===1,'search');
 const draft=(word,other,example)=>({kind:'homophone',review:'unreviewed',word,related:[other],reading:'ほしょう',meaning:'既存の説明',example});
 const d=draftComparisonGroups({entries:[draft('保障','保証','生活を保障する'),draft('保証','保障','品質を保証する'),draft('補償','無関係','損失を補償する')]});
 ok(d.length===1&&d[0].words.length===2&&d[0].kind==='draft','explicit pair only');
 ok(draftComparisonGroups({entries:[draft('保障','保証','生活を保障する')]}).length===0,'single entry excluded');
}
modelTests(assert.ok);console.log('reading lab checks passed');
