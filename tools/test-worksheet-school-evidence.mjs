// 現行の小学校級・正本の完全照合。教材や保存記録は一切更新しない。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {schoolWorksheetEvidence,eligibleQuestion,worksheetAnswerStyle} from '../js/worksheet.js';
for(let grade=5;grade<=10;grade++){
 const load=async p=>JSON.parse(await readFile(new URL('../data/grades/'+grade+'/'+p,import.meta.url),'utf8'));
 const master=(await load('kanji.json')).items;
 const rows=(await load('questions/q_kakitori.json')).questions;
 const old=JSON.stringify(rows),restored=schoolWorksheetEvidence(rows,grade,master),eligible=restored.filter(eligibleQuestion);
 assert.equal(JSON.stringify(rows),old);assert.ok(eligible.length>=20,'書き取り候補が不足：'+grade);
 assert.ok(eligible.every(q=>worksheetAnswerStyle(q)==='single'));
 assert.deepEqual(restored.map(q=>q.id),rows.map(q=>q.id));
 console.log('SCHOOL WORKSHEET SOURCE CHECK',grade,eligible.length,'/',rows.length);
}
