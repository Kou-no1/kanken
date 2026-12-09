// 10級の固定筆順資料と描画前の座標検査の回帰テスト。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createStrokeIndex,sourceStart,strokeCount,searchStrokes,SOURCE_REVISION} from '../js/stroke-reference.js';
const root=new URL('../',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const j=await json('data/grades/10/kanji.json'),master=Array.isArray(j)?j:j.items||j.kanji;
const packs=await Promise.all([1,2,3,4,5].map(i=>json('data/strokes/grade10-0'+i+'.json')));
function checks(assert,packs,master){
 const index=createStrokeIndex(packs,master);
 assert.equal(index.items.length,80);
 assert.equal(index.byChar.size,80);
 assert.equal(index.items.reduce((n,x)=>n+x.strokes.length,0),400);
 assert.equal(index.items.every(x=>x.strokes.length===master.find(m=>m.char===x.char).strokes),true);
 assert.equal(index.byChar.get("一").strokes.length,1);
 assert.equal(index.byChar.get("森").strokes.length,12);
 assert.equal(searchStrokes(index,"森").length,1);
 assert.equal(searchStrokes(index,"モリ").some(x=>x.char==="森"),true);
 assert.equal(searchStrokes(index,"").length,80);
 assert.equal(searchStrokes(index,"abcdef").length,0);
 assert.equal(strokeCount(-1,5),0);
 assert.equal(strokeCount(9,5),5);
 assert.equal(strokeCount(2.9,5),2);
 assert.equal(strokeCount("bad",5),0);
 assert.throws(()=>createStrokeIndex(packs.slice(1),master));
 assert.throws(()=>createStrokeIndex([...packs.slice(0,4),packs[0]],master));
 assert.throws(()=>createStrokeIndex([{...packs[0],metadata:{...packs[0].metadata,revision:"wrong"}},...packs.slice(1)],master));
 assert.throws(()=>createStrokeIndex([{...packs[0],items:[{...packs[0].items[0],strokes:[]},...packs[0].items.slice(1)]},...packs.slice(1)],master));
 assert.throws(()=>sourceStart("M1000 0 L1 1"));
 assert.throws(()=>sourceStart("M1 1 X1 1"));
 for(const item of index.items){
  assert.equal(item.starts.length,item.strokes.length);
  for(let i=0;i<item.strokes.length;i++){
   assert.ok(Number.isFinite(item.starts[i].x)&&Number.isFinite(item.starts[i].y));
   assert.ok(item.starts[i].x>=0&&item.starts[i].x<=109&&item.starts[i].y>=0&&item.starts[i].y<=109);
  }
 }
 return index;
}
const snapshot=JSON.stringify([packs,master]);const index=checks(assert,packs,master);assert.equal(JSON.stringify([packs,master]),snapshot);
const view=await readFile(new URL('js/views/strokes.js',root),'utf8');assert.ok(!/localStorage|sessionStorage|saveState|updateState|recordSrsResult|sendBeacon/.test(view));
const sw=await readFile(new URL('sw.js',root),'utf8');for(const p of ['js/stroke-reference.js','js/stroke-drawing.js','js/views/strokes.js','css/strokes.css','data/strokes/README.md',...[1,2,3,4,5].map(i=>'data/strokes/grade10-0'+i+'.json')])assert.ok(sw.includes("'./"+p+"'"));
process.stdout.write('stroke reference checks passed: '+index.items.length+' characters / '+index.items.reduce((n,x)=>n+x.strokes.length,0)+' strokes\n');
