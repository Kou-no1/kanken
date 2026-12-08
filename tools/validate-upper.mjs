import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generateUpper} from './build-upper-data.mjs';
export async function validateUpperData(){
 const result=await generateUpper();
 for(const [p,c] of Object.entries(result.files))assert.deepEqual(JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8')),JSON.parse(c),p);
 assert.equal(result.summary.reduce((s,x)=>s+x.characters,0),797);
 assert.deepEqual(result.summary.map(x=>x.exam),[[120,200,140],[120,200,140],[120,200,160]]);
 return result.summary;
}
