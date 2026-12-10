// 同訓異字の辞書照合、地名索引の既存ID共用、学習記録・検定の互換性を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {sameKunCards} from './extended-preview/samekun-model.js';
import {geoIndex} from './extended-preview/geo-model.js';
import {newState,rateStudyCard,parseState,selectStudyCards} from './extended-preview/learn-model.js';
import {selectMock} from './extended-preview/mock-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url);
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(new URL(n+'.json',dir),'utf8'))])));
const before=assembleReview({...data,'samekun-pre1':null,'samekun-one':null,'geo-names':null}),after=assembleReview(data);
for(const g of ['pre1','one']){
 const old=before.pools[g],next=after.pools[g],pack=data['samekun-'+g],kun=sameKunCards(pack,g);
 assert.equal(kun.metrics.pairs,6);assert.equal(kun.cards.length,18);
 assert.deepEqual(next.reference,old.reference);assert.deepEqual(next.byId,old.byId);
 // 後続分野の追加後も、同訓異字だけを除いた全カードの順序と内容が一致する。
 assert.deepEqual(next.drafts.filter(q=>!q.id.includes('-samekun-')),old.drafts);
 assert.equal(next.drafts.length,old.drafts.length+18);
 assert.equal(next.geo.words,g==='pre1'?24:16);
 const ids=next.specialGroups.get('geo-name');
 assert.ok([...ids].every(id=>old.byId.has(id)&&next.specialGroups.get('special-ateji').has(id)));
 assert.deepEqual(selectMock(old,'fixed'),selectMock(next,'fixed'));
 const state=rateStudyCard(newState(g),old.byId,[...ids][0],'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(state),g,next.byId),state);
 const chosen=selectStudyCards(next.reference,state,{field:'geo-name',groups:next.specialGroups,mode:'new',limit:5});
 assert.equal(chosen.length,5);assert.ok(chosen.every(q=>ids.has(q.id)));
 assert.ok(kun.cards.every(q=>q.field==='rel-kun'&&q.reviewStatus==='unreviewed'&&!next.byId.has(q.id)));
 assert.equal(geoIndex(data['geo-names'],data['special-'+g],old.reference,g).ids.size,ids.size);
 const bad={...data['geo-names'],grades:{...data['geo-names'].grades,[g]:[{...data['geo-names'].grades[g][0],readings:['不正']}]}};assert.throws(()=>geoIndex(bad,data['special-'+g],old.reference,g));
}
console.log('SAMEKUN GEO PASS: 12 pairs / 36 drafts; 40 existing geographic reading cards reused');
