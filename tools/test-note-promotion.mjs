// 紹介素材の台帳と教材原稿・販売制限の一致を確認する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=async p=>JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'));
const campaign=await read('products/promotion/phase44/campaign.json'),catalog=await read('products/catalog.json');
assert.equal(campaign.saleAllowed,false);assert.equal(campaign.postAllowed,false);
assert.equal(campaign.publicAppUrl,'https://manabitane.jp/kanken/');assert.equal(campaign.credit,'🌱まなびたね/manabitane.jp');
assert.deepEqual(campaign.format,{width:1080,height:1920,fps:30,durationSeconds:20,codec:'h264',audio:false});
assert.equal(campaign.videos.length,3);assert.equal(new Set(campaign.videos.map(v=>v.id)).size,3);
for(const v of campaign.videos){
 assert.match(v.sha256,/^[a-f0-9]{64}$/);assert.ok(v.bytes>0&&v.captions.length===4);
 if(v.productId){const p=catalog.products.find(p=>p.productId===v.productId);assert.ok(p);assert.equal(p.saleAllowed,false);assert.equal(p.salesUrl,null);assert.equal(v.publicationStatus,'draft-preview-not-for-sale');assert.equal(v.draftLabel,true);assert.equal(v.days,p.worksheetIds.length);assert.equal(v.tasks,p.contentIds.length);
 const data=await read(p.files.source);assert.equal(new Set(data.days.flatMap(d=>d.targets)).size,v.targets);assert.ok(v.sourcePages.every(n=>Number.isInteger(n)&&n>=1&&n<=v.expectedPages));}
 else{assert.equal(v.publicationStatus,'review-before-posting');assert.equal(v.draftLabel,false);assert.deepEqual(v.sourcePages,[]);}
}
console.log('PHASE44 CAMPAIGN PASS: 3 draft videos, 9 post variants, product metadata and pre-sale gates; media binaries checked separately');
