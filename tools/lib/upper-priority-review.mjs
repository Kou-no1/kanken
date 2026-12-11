// 出典照合のフラグから、重複のない優先校閲台帳を作る。人的確認済みにはしない。
import {upperUnicodeEvidence} from '../extended-preview/upper-unicode-note.js';
const rules=Object.freeze([
 ['same-prompt-different-answer','P1','同一提示と解答の食い違いを個別照合'],
 ['unicode-form-review','P1','符号位置・原典字形・許容字体を区別して確認'],
 ['editorial-context-unreviewed','P1','独自説明・例文を辞書原典と照合'],
 ['same-prompt-same-answer','P2','同一提示の重複意図と保存IDを確認'],
 ['multiple-readings','P2','辞書の各読み・用法・出題範囲・別解を確認'],
 ['alternate-strokes','P2','字体別画数と検定の採点基準を確認'],
 ['historical-geography','P2','歴史的表記・旧称・現代名称と出題範囲を区別'],
 ['dictionary-tag-not-official-category','P2','辞書分類と漢検の分類を区別'],
 ['writing-accepted-forms-unverified','P3','書き取り見本・異表記・採点上の許容を確認'],
 ['classical-radical-not-official','P3','辞書の古典部首と検定基準の違いを確認']
]);
const rank={P0:0,P1:1,P2:2,P3:3};
const ruleMap=new Map(rules.map(r=>[r[0],r]));
const order=(a,b)=>a<b?-1:a>b?1:0;
export function buildUpperPriorityReview(rows,pools){
 if(!Array.isArray(rows)||!pools)throw Error('監査台帳不正');
 const ids=new Set(),queue=[],counts={P0:0,P1:0,P2:0,P3:0},grades={pre1:{P0:0,P1:0,P2:0,P3:0},one:{P0:0,P1:0,P2:0,P3:0}};let clean=0,unicodeEvidenceCount=0;
 for(const row of rows){
  const pool=pools[row.grade],q=pool?.byId.get(row.id),key=row.grade+'|'+row.id;
  if(!q||!grades[row.grade]||ids.has(key)||q.word!==row.word||q.answer!==row.answer||q.field!==row.field||!Array.isArray(row.flags)||!Array.isArray(row.errors)||row.humanReview!=='pending'||row.officialScope!=='unverified'||row.acceptedForms!=='unverified')throw Error('監査行不正 '+key);
  ids.add(key);
  if(new Set(row.flags).size!==row.flags.length||row.flags.some(f=>!ruleMap.has(f)))throw Error('未定義・重複フラグ '+key);
  if(!row.flags.length&&!row.errors.length){clean++;continue;}
  const selected=rules.filter(r=>row.flags.includes(r[0])),priority=row.errors.length?'P0':selected[0][1],primary=row.errors.length?'snapshot-mismatch':selected[0][0];
  const unicode=upperUnicodeEvidence(q,row.grade);
  if(unicode){if(!row.flags.includes('unicode-form-review'))throw Error('Unicodeフラグ欠落');unicodeEvidenceCount++;}
  counts[priority]++;grades[row.grade][priority]++;
  queue.push({...row,priority,primary,checks:[...(row.errors.length?['保存済み出典との不一致を解消']:[]),...selected.map(r=>r[2])],unicodeEvidence:unicode,reviewer:'',reviewNotes:'',humanReview:'pending',releaseAllowed:false});
 }
 queue.sort((a,b)=>rank[a.priority]-rank[b.priority]||order(a.grade,b.grade)||order(a.id,b.id));
 return {version:1,status:'priority-queue-not-human-review',releaseAllowed:false,total:rows.length,flagged:queue.length,noFlag:clean,counts,grades,unicodeEvidenceCount,queue};
}
