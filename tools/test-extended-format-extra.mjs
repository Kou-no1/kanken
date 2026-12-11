// 表外読み・熟語と一字訓・共通漢字・語群の根拠と既存教材の非変更を確認する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleReview,names} from './extended-preview/review-expanded.js';
import {extraCards} from './extended-preview/format-extra-model.js';
import {rowSnapshot} from './extended-preview/review-handoff.js';
import {selectMock} from './extended-preview/mock-model.js';
import {buildFormatPlan} from './extended-preview/format-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const data=Object.fromEntries(await Promise.all(names.map(async n=>[n,await json(n+'.json')])));
const joyo=JSON.parse(await readFile(new URL('../data/source/常用漢字表本表.json',import.meta.url),'utf8'));
const map=new Map(joyo.map(r=>[r.漢字.通用字体,r.音訓.map(x=>x.読み)]));
const before=assembleReview({...data,'format-extra-pre1':null,'format-extra-one':null}),after=assembleReview(data),newRows=new Map(after.model.rows.map(r=>[r.key,r]));
assert.ok(before.model.rows.every(r=>rowSnapshot(newRows.get(r.key))===rowSnapshot(r)));
for(const g of ['pre1','one']){
 const pack=data['format-extra-'+g],old=before.pools[g],next=after.pools[g],out=extraCards(pack,data['dictionary-'+g],g);
 assert.deepEqual(old.reference,next.reference);assert.deepEqual(old.byId,next.byId);assert.deepEqual(old.drafts,next.drafts.filter(q=>!q.id.includes('-format-extra-')));assert.equal(next.drafts.length,old.drafts.length+out.cards.length+next.formatReserve.cards+next.formatLiteracy.cards);
 assert.deepEqual(selectMock(old,'fixed'),selectMock(next,'fixed'));
 assert.ok(out.cards.every(q=>!next.byId.has(q.id)&&q.reviewStatus==='unreviewed'));
 for(const r of pack.items.outside){assert.deepEqual(r.officialReadings,map.get(Array.from(r.word)[0]));assert.ok(!r.officialReadings.includes(r.reading));}
 for(const r of pack.items.pairs)assert.ok(data['dictionary-'+g][r.character].kun.includes(r.kun));
 for(const q of out.cards.filter(q=>q.field==='format-common'||q.field==='format-wordbank'))assert.ok(!q.prompt.includes(q.answer));
 const plan=buildFormatPlan(next,g,'fixed');assert.equal(plan.rows.find(r=>r.id==='pair').selected,10);
 if(g==='pre1'){assert.equal(plan.rows.find(r=>r.id==='outside').selected,10);assert.equal(plan.rows.find(r=>r.id==='common').selected,5);}
 else assert.equal(plan.rows.find(r=>r.id==='word-bank').selected,5);
 console.log('FORMAT EXTRA PASS '+g+' '+JSON.stringify({...out.metrics,selected:plan.questions.length,missing:plan.missing}));
}
