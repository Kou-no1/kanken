import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SOURCE_REVISION,SCHOOL_COUNTS,packPaths,validateStrokeManifest,pickStrokeGrade,createStrokeIndex,sourceStart,searchStrokes} from '../js/stroke-reference.js';
const root=new URL('../',import.meta.url),json=async path=>JSON.parse(await readFile(new URL(path,root),'utf8'));
const manifest=validateStrokeManifest(await json('data/strokes/manifest.json'));
const reports=[];
assert.equal(manifest.sourceRevision,SOURCE_REVISION);
assert.equal(Object.values(SCHOOL_COUNTS).reduce((a,b)=>a+b,0),1026);
assert.ok(manifest.grades.some(g=>g.grade===9));
assert.equal(packPaths(9).length,10);assert.equal(packPaths(5).length,12);
assert.equal(pickStrokeGrade(manifest,9,10),9);
assert.equal(pickStrokeGrade(manifest,null,4),10);
assert.equal(pickStrokeGrade(manifest,5,9),manifest.grades.some(g=>g.grade===5)?5:9);
assert.throws(()=>validateStrokeManifest({...manifest,grades:[...manifest.grades,manifest.grades[0]]}));
assert.throws(()=>validateStrokeManifest({...manifest,sourceRevision:'invalid'}));
assert.throws(()=>validateStrokeManifest({...manifest,grades:[{...manifest.grades[0],paths:['../outside.json']},...manifest.grades.slice(1)]}));
for(const record of manifest.grades){
 const data=await json('data/grades/'+record.grade+'/kanji.json'),master=Array.isArray(data)?data:data.items||data.kanji;
 const packs=await Promise.all(record.paths.map(json)),index=createStrokeIndex(packs,master,record.grade);
 assert.equal(index.items.length,SCHOOL_COUNTS[record.grade]);
 assert.equal(index.items.length,record.characters);
 assert.equal(index.items.reduce((s,x)=>s+x.strokes.length,0),record.strokes);
 assert.equal(index.byChar.size,record.characters);
 assert.throws(()=>createStrokeIndex(packs.slice(1),master,record.grade));
 for(const item of index.items){
  assert.equal(item.strokes.length,master.find(m=>m.char===item.char).strokes);
  assert.equal(item.starts.length,item.strokes.length);
  assert.ok(searchStrokes(index,item.char).some(x=>x.char===item.char));
  for(const stroke of item.strokes){const point=sourceStart(stroke);assert.ok(point.x>=0&&point.x<=109&&point.y>=0&&point.y<=109);}
 }
 reports.push({grade:record.grade,characters:record.characters,strokes:record.strokes});
}
assert.equal(reports.find(r=>r.grade===10).strokes,400);
assert.equal(reports.find(r=>r.grade===9).strokes,1318);
const view=await readFile(new URL('js/views/strokes.js',root),'utf8'),sw=await readFile(new URL('sw.js',root),'utf8');
assert.ok(view.includes('pickStrokeGrade')&&view.includes('loadStrokePacks(grade,manifest)'));
assert.ok(!/localStorage|sessionStorage|saveState|updateState|recordSrsResult|sendBeacon/.test(view));
assert.ok(sw.includes('data/strokes/manifest.json')&&sw.includes('grade.paths.map'));
process.stdout.write('school stroke checks passed: '+JSON.stringify(reports)+'\n');
