// 四字熟語の編集案と辞書照合、旧カード・保存記録・校閲前の隔離を検証する。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {contextCards,CONTEXT_FIELDS,yojiDictionaryReview} from './extended-preview/yoji-context-model.js';
import {buildStudyPool,newState,rateStudyCard,parseState,selectStudyCards} from './extended-preview/learn-model.js';
const dir=new URL('./extended-preview/data/',import.meta.url),json=async p=>JSON.parse(await readFile(new URL(p,dir),'utf8'));
const [data,summary,dictSummary]=await Promise.all([json('yoji-context-drafts.json'),json('summary.json'),json('dictionary-summary.json')]);
const words=new Set();
for(const grade of ['pre1','one']){
 const [index,dict,practice,vocabulary,yoji]=await Promise.all([json(grade+'.json'),json('dictionary-'+grade+'.json'),json(grade+'-practice.json'),json('vocab-'+grade+'.json'),json('yoji-'+grade+'.json')]);
 const base={index,dict,practice,summary,dictSummary,vocabulary,yoji};
 const old=buildStudyPool(grade,base),next=buildStudyPool(grade,{...base,yojiContext:data}),c=contextCards(data,yoji,grade);
 const expected=grade==='pre1'?208:263;
 assert.equal(c.words,expected);assert.equal(c.cards.length,expected*3);
 assert.equal(yoji.items.length,expected);
 assert.deepEqual(data.grades[grade].map(r=>r.word).sort(),yoji.items.map(r=>r.word).sort());
 assert.equal(next.drafts.length,old.drafts.length+expected*3);
 assert.deepEqual(next.reference,old.reference);assert.deepEqual(next.byId,old.byId);
 const rated=rateStudyCard(newState(grade),old.byId,old.reference[0].id,'good',1700000000000);
 assert.deepEqual(parseState(JSON.stringify(rated),grade,next.byId),rated);
 for(const row of data.grades[grade]){assert.ok(!words.has(row.word));words.add(row.word);}
 for(const card of c.cards){
  assert.equal(card.reviewStatus,'unreviewed');assert.equal(card.sourceEvidence,'editorial-draft');
  assert.equal(card.gradeScopeVerified,false);assert.ok(!next.byId.has(card.id));
  assert.throws(()=>rateStudyCard(rated,next.byId,card.id,'good',1700000000000));
  if(card.field!=='yoji-meaning')assert.ok(!card.prompt.includes(card.word));
 }
 for(const field of CONTEXT_FIELDS){
  assert.equal(c.cards.filter(q=>q.field===field).length,expected);
  const s=selectStudyCards(next.drafts,rated,{field,mode:'free',limit:5});
  assert.equal(s.length,5);assert.ok(s.every(q=>q.field===field));
 }
 const checked=data.grades[grade].filter(r=>r.dictionaryReview);
 assert.equal(checked.length,grade==='pre1'?17:18);
 for(const row of checked){
  const review=yojiDictionaryReview(row),cards=c.cards.filter(q=>q.word===row.word);
  assert.equal(cards.length,3);assert.ok(cards.every(q=>q.dictionaryReview.url===review.url&&q.explanation.includes(review.url)&&q.explanation.includes('公式の許容解答は未確認')&&q.reviewStatus==='unreviewed'));
  assert.ok(cards.every(q=>!next.byId.has(q.id)));
 }
 const reviewedWords=grade==='pre1'?['牽強付会','自家撞着','甲論乙駁','鳩首協議','杓子定規','旧套墨守']:['侃侃諤諤','喧喧囂囂','拱手傍観','右顧左眄'];
 assert.ok(reviewedWords.every(w=>checked.some(r=>r.word===w)));
 if(grade==='pre1'){
  assert.ok(checked.find(r=>r.word==='鳩首協議').dictionaryReview.note.includes('見出しは鳩首凝議'));
  assert.ok(checked.find(r=>r.word==='自家撞着').dictionaryReview.note.includes('撞著'));
 }else assert.ok(checked.find(r=>r.word==='喧喧囂囂').dictionaryReview.note.includes('討論に限らない'));
 const newlyChecked=grade==='pre1'?['呆然自失','周章狼狽','獅子奮迅','猪突猛進','曖昧模糊','暗中摸索','意気軒昂','欣喜雀躍']:['一気呵成','勇往邁進','慇懃無礼','旁若無人','紆余曲折','波瀾万丈','意気沮喪','疲労困憊','茫然自失'];
 assert.ok(newlyChecked.every(w=>checked.some(r=>r.word===w)));
 if(grade==='pre1')assert.ok(checked.find(r=>r.word==='呆然自失').dictionaryReview.note.includes('見出しは茫然自失'));
 else assert.ok(checked.find(r=>r.word==='旁若無人').dictionaryReview.note.includes('見出しは傍若無人'));
 const bad=row=>({...data,grades:{...data.grades,[grade]:[row]}});
 const first=data.grades[grade][0];
 assert.throws(()=>contextCards(bad({...first,dictionaryReview:{url:'https://example.org',checkedAt:'2026-12-12',note:'外部確認用'}}),yoji,grade));
 assert.throws(()=>contextCards(bad({...first,dictionaryReview:{url:'https://www.kanjipedia.jp/kotoba/0001927000',checkedAt:'2026-12-12',note:''}}),yoji,grade));
 assert.throws(()=>contextCards(bad({...first,word:'存在しない'}),yoji,grade));
 assert.throws(()=>contextCards(bad({...first,context:first.word+'□'}),yoji,grade));
 assert.throws(()=>contextCards(bad({...first,context:'空欄が二個ある文□と□'}),yoji,grade));
 assert.throws(()=>contextCards({...data,metadata:{...data.metadata,reviewStatus:'reviewed'}},yoji,grade));
 assert.throws(()=>contextCards({...data,grades:{...data.grades,[grade]:[first,first]}},yoji,grade));
}
console.log('YOJI CONTEXT: 471 dictionary spellings / 1413 draft cards; existing source-backed records unchanged');
