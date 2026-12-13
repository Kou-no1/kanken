// 級横断チェックの全境界・途中終了・未知回答・入力検証、既存台帳との照合。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {LEVEL_BANK,LEVELS,createLevelCheck,currentLevelQuestion,submitLevelAnswer,stopLevelCheck,levelCheckResult,MAX_QUESTIONS} from '../js/level-check.js';
assert.deepEqual(LEVELS,[10,9,8,7,6,5,4,3,2.5,2]);assert.equal(MAX_QUESTIONS,16);
const ids=new Set();
for(const level of LEVEL_BANK){
 const path=level.grade===4?'../data/kanji4.json':'../data/grades/'+level.grade+'/kanji.json';
 const raw=JSON.parse(await readFile(new URL(path,import.meta.url),'utf8')),assigned=new Set((raw.items||raw).map(x=>x.char));
 assert.equal(level.items.length,4);
 assert.deepEqual(level.items.map(q=>q.kind),['reading','reading','form','usage']);
 for(const q of level.items){assert.ok(!ids.has(q.id)&&assigned.has(q.target));ids.add(q.id);assert.equal(q.grade,level.grade);assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options.includes(q.answer)&&q.prompt);}
}
assert.equal(ids.size,40);
function run(fn){let s=createLevelCheck(),n=0;while(!s.done){const q=currentLevelQuestion(s);assert.ok(q);const next=submitLevelAnswer(s,fn(q,s));assert.notEqual(next,s);s=next;assert.ok(++n<=MAX_QUESTIONS);}return {s,n,r:levelCheckResult(s)};}
for(let boundary=0;boundary<=LEVELS.length;boundary++){
 const {r,n,s}=run(q=>LEVELS.indexOf(q.grade)<boundary?q.answer:q.options.find(x=>x!==q.answer));
 assert.equal(r.recommended,LEVELS[Math.min(boundary,LEVELS.length-1)]);assert.equal(r.provisional,false);assert.equal(r.answered,n);assert.equal(s.hi-s.lo,1);assert.ok(n>=12&&n<=16);assert.equal(new Set(r.checked.map(c=>c.grade)).size,r.checked.length);
}
const allUnknown=run(()=>null);assert.equal(allUnknown.r.recommended,10);assert.equal(allUnknown.r.allSkipped,true);assert.ok(allUnknown.r.checked.every(x=>x.skipped===4&&x.correct===0));
const borderline=run((q,s)=>s.answers.length===3?null:q.answer);assert.equal(borderline.r.recommended,2);assert.ok(borderline.r.checked.every(x=>x.correct===3&&x.skipped===1));
const initial=createLevelCheck();assert.equal(submitLevelAnswer(initial,'not-an-option'),initial);assert.equal(levelCheckResult(initial),null);assert.equal(levelCheckResult(stopLevelCheck(initial)).recommended,null);
let partial=submitLevelAnswer(initial,currentLevelQuestion(initial).answer);assert.equal(levelCheckResult(stopLevelCheck(partial)).recommended,null);assert.equal(levelCheckResult(stopLevelCheck(partial)).answered,1);
let s=initial;for(let i=0;i<4;i++)s=submitLevelAnswer(s,currentLevelQuestion(s).answer);let stopped=stopLevelCheck(s);assert.equal(levelCheckResult(stopped).provisional,true);assert.equal(levelCheckResult(stopped).answered,4);assert.equal(submitLevelAnswer(stopped,'x'),stopped);
assert.equal(initial.answers.length,0);assert.equal(initial.results.length,0);
console.log('LEVEL CHECK PASS: 40 items, all 11 monotone boundaries, unknown, partial, 3/4 threshold, invalid inputs, max 16; no persisted records');
