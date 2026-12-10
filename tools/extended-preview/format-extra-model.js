// 不足大問用の独自教材。固定辞書・常用漢字表・候補字の根拠を区別する。
import {SOURCE,GLYPH_REVISION} from './vocab-model.js';
const kana=s=>typeof s==='string'&&/^[ぁ-ゖ]+$/u.test(s);
const han=s=>typeof s==='string'&&/^\p{Script=Han}$/u.test(s);
const word=s=>typeof s==='string'&&s.length>0&&Array.from(s).length<=8&&/^[\p{Script=Han}ぁ-ゖ]+$/u.test(s)&&/\p{Script=Han}/u.test(s);
const text=(s,max=180)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max;
const key=(w,r)=>JSON.stringify([w,r]);
const code=s=>Array.from(s).map(c=>c.codePointAt(0).toString(16)).join('-');
const sort=a=>[...a].sort();
const types=['outside','pairs','common','wordbank'];
const validMeta=m=>m?.version===1&&m.reviewStatus==='unreviewed'&&m.gradeScopeVerified===false&&m.releaseStatus==='development-only';
function validIds(ids){return Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length&&ids.every(s=>typeof s==='string'&&/^\d+$/.test(s));}
function validateOutside(r){
 if(!word(r.word)||!kana(r.reading)||!text(r.example)||!text(r.meaning)||r.example.split('□').length!==2||r.example.includes(r.word)||!han(Array.from(r.word)[0])||!/^[ぁ-ゖ]+$/u.test(Array.from(r.word).slice(1).join(''))||!r.reading.endsWith(Array.from(r.word).slice(1).join('')))throw Error('表外読み案不正 '+r.word);
}
function validatePair(r,dict){
 if(!word(r.compound)||!kana(r.reading)||!han(r.character)||!r.compound.includes(r.character)||typeof r.kun!=='string'||!/^[ぁ-ゖ]+(?:\.[ぁ-ゖ]+)?$/.test(r.kun)||!dict[r.character]?.kun.includes(r.kun)||!text(r.meaning))throw Error('音訓対不正 '+r.compound);
 const kunWord=r.character+(r.kun.split('.')[1]||'');
 return {kunWord,kunReading:r.kun.replace('.','')};
}
function validateCommon(r){
 if(!han(r.character)||!kana(r.reading)||!Array.isArray(r.terms)||r.terms.length!==2||r.terms[0].word===r.terms[1].word||!text(r.meaning))throw Error('共通漢字案不正');
 for(const t of r.terms){
  if(!word(t.word)||!kana(t.reading)||!t.reading.includes(r.reading)||!text(t.example)||t.example.split('□').length!==2||t.example.includes(r.character)||t.word.split(r.character).length!==2||!t.example.replace('□',r.character).includes(t.word))throw Error('共通漢字の例文不正 '+t.word);
 }
}
function validateBank(r){if(!word(r.word)||!kana(r.reading)||!text(r.meaning)||r.meaning.includes(r.word))throw Error('語選択案不正 '+r.word);}
function joyoMap(rows){
 const m=new Map(rows.map(r=>[r['漢字']?.['通用字体'],r['音訓']?.map(x=>x['読み'])]));
 if(m.size!==2136||[...m].some(([c,r])=>!han(c)||!Array.isArray(r)||!r.every(x=>typeof x==='string')))throw Error('常用漢字表の形式不正');
 return m;
}
export function compileExtras(drafts,rawWords,joyo,dictionaries){
 if(!validMeta(drafts?.metadata)||!Array.isArray(rawWords))throw Error('追加教材案不正');
 const official=joyoMap(joyo),wanted=new Map(),result={};
 const demand=(w,r)=>{const k=key(w,r);if(!wanted.has(k))wanted.set(k,new Set());return k;};
 for(const g of ['pre1','one']){
  const grade=drafts.grades[g],dict=dictionaries[g];
  if(!grade||!types.every(t=>Array.isArray(grade[t])))throw Error('級別案不正');
  for(const r of grade.outside){validateOutside(r);const c=Array.from(r.word)[0],readings=official.get(c);if(!readings||readings.includes(r.reading))throw Error('表外読みの根拠不正 '+r.word);demand(r.word,r.reading);}
  for(const r of grade.pairs){validatePair(r,dict);demand(r.compound,r.reading);}
  for(const r of grade.common){validateCommon(r);r.terms.forEach(t=>demand(t.word,t.reading));}
  for(const r of grade.wordbank){validateBank(r);demand(r.word,r.reading);}
 }
 const ids=new Set();
 for(const entry of rawWords){
  if(!entry||typeof entry.id!=='string'||!(/^\d+$/.test(entry.id))||ids.has(entry.id)||!Array.isArray(entry.kanji)||!Array.isArray(entry.kana))throw Error('辞書項目不正');
  ids.add(entry.id);
  for(const k of entry.kanji)for(const r of entry.kana){
   const target=wanted.get(key(k.text,r.text));
   if(target&&Array.isArray(r.appliesToKanji)&&(r.appliesToKanji.includes('*')||r.appliesToKanji.includes(k.text)))target.add(entry.id);
  }
 }
 const sources=(w,r)=>sort(wanted.get(key(w,r))||[]);
 for(const g of ['pre1','one']){
  const d=drafts.grades[g],rejected=[],items={outside:[],pairs:[],common:[],wordbank:[]};
  const add=(type,row,checks,compiled)=>{
   const missing=checks.filter(([w,r])=>!sources(w,r).length);
   if(missing.length){rejected.push({type,word:row.word||row.compound||row.character,missing});return;}
   items[type].push(compiled());
  };
  for(const r of d.outside)add('outside',r,[[r.word,r.reading]],()=>({...r,officialReadings:official.get(Array.from(r.word)[0]),sourceIds:sources(r.word,r.reading)}));
  for(const r of d.pairs)add('pairs',r,[[r.compound,r.reading]],()=>({...r,...validatePair(r,dictionaries[g]),sourceIds:sources(r.compound,r.reading)}));
  for(const r of d.common)add('common',r,r.terms.map(t=>[t.word,t.reading]),()=>({...r,terms:r.terms.map(t=>({...t,sourceIds:sources(t.word,t.reading)}))}));
  for(const r of d.wordbank)add('wordbank',r,[[r.word,r.reading]],()=>({...r,sourceIds:sources(r.word,r.reading)}));
  const metrics={sourceEntries:ids.size,outside:items.outside.length,pairs:items.pairs.length,common:items.common.length,wordbank:items.wordbank.length,cards:items.outside.length+2*items.pairs.length+items.common.length+items.wordbank.length,rejected:rejected.length};
  result[g]={metadata:{...drafts.metadata,grade:g,source:SOURCE,glyphRevision:GLYPH_REVISION,answerEquivalenceVerified:false,joyoSource:'data/source/常用漢字表本表.json'},metrics,items,rejected};
 }
 return result;
}
export function extraCards(pack,dict,grade){
 const m=pack?.metadata,items=pack?.items;
 if(!['pre1','one'].includes(grade)||!validMeta(m)||m.grade!==grade||m.source?.sha256!==SOURCE.sha256||m.glyphRevision!==GLYPH_REVISION||m.answerEquivalenceVerified!==false||m.joyoSource!=='data/source/常用漢字表本表.json'||pack.metrics?.sourceEntries!==SOURCE.entries||!items||!types.every(t=>Array.isArray(items[t]))||!Array.isArray(pack.rejected))throw Error('不足大問パック不正');
 const base={reviewStatus:'unreviewed',sourceEvidence:'editorial-draft',gradeScopeVerified:false},prefix='extended-'+(grade==='pre1'?1.5:1)+'-format-extra-',cards=[],ids=new Set();
 const add=(id,q)=>{if(ids.has(id))throw Error('追加カードID重複');ids.add(id);cards.push({...base,id:prefix+id,...q});};
 const note='独自編集案。語義・文脈・別解・公式出題級は未校閲。';
 const evidence=ids=>'固定JMdictの掲載表記・読み：ID '+ids.join('、')+'。';
 for(const r of items.outside){
  validateOutside(r);if(!validIds(r.sourceIds)||!Array.isArray(r.officialReadings)||!r.officialReadings.length||r.officialReadings.includes(r.reading))throw Error('表外読み根拠不足');
  const [before,after]=r.example.split('□');
  add('outside-'+code(r.word),{field:'format-outside',word:r.word,mode:'flashcard',sourceIds:r.sourceIds,passageTitle:'表外読み',passageKind:'format-extra',passage:{before,focus:r.word,after},prompt:'強調された語の読みをひらがなで思い出しましょう。',answer:r.reading,explanation:'意味：'+r.meaning+'　常用漢字表本表の掲載音訓：'+r.officialReadings.join('、')+'。この読みは本表に掲載されていません。'+evidence(r.sourceIds)+note});
 }
 for(const r of items.pairs){
  const k=validatePair(r,dict);if(k.kunWord!==r.kunWord||k.kunReading!==r.kunReading||!validIds(r.sourceIds))throw Error('音訓対根拠不足');
  const id='pair-'+code(r.compound)+'-'+code(r.character),shared={sourceIds:r.sourceIds,formatPair:id};
  const explanation='熟語：'+r.compound+'（'+r.reading+'）／訓：'+r.kunWord+'（'+r.kunReading+'）。意味の関連：'+r.meaning+'　'+evidence(r.sourceIds)+'一字訓は固定KANJIDIC2：'+r.kun+'。'+note;
  add(id+'-on',{...shared,formatPairPart:'on',field:'format-pair',word:r.compound,mode:'flashcard',prompt:'「'+r.compound+'」の音読みをひらがなで答えましょう。対応する一字訓：'+r.kunWord+'。',answer:r.reading,explanation});
  add(id+'-kun',{...shared,formatPairPart:'kun',field:'format-pair',word:r.kunWord,mode:'flashcard',prompt:'「'+r.compound+'」に含まれる「'+r.kunWord+'」を、送り仮名を含めてひらがなで読みましょう。',answer:r.kunReading,explanation});
 }
 const commonBank=sort(new Set(items.common.map(r=>r.reading))).join('・');
 for(const r of items.common){
  validateCommon(r);if(!r.terms.every(t=>validIds(t.sourceIds)))throw Error('共通漢字根拠不足');
  const completed=r.terms.map(t=>t.example.replace('□',r.character)).join('\n'),allIds=sort(new Set(r.terms.flatMap(t=>t.sourceIds)));
  add('common-'+code(r.character),{field:'format-common',word:r.character,mode:'writing',sourceIds:allIds,prompt:'二つの文の□に共通する漢字を一字書きましょう。\n① '+r.terms[0].example+'\n② '+r.terms[1].example+'\n読みの語群：'+commonBank,answer:r.character,completedPassage:completed,explanation:r.terms.map(t=>t.word+'（'+t.reading+'）').join('／')+'。'+r.meaning+'　'+evidence(allIds)+note});
 }
 const bank=sort(new Set(items.wordbank.map(r=>r.reading))).join('・');
 for(const r of items.wordbank){
  validateBank(r);if(!validIds(r.sourceIds))throw Error('語選択根拠不足');
  add('bank-'+code(r.word),{field:'format-wordbank',word:r.word,mode:'writing',sourceIds:r.sourceIds,prompt:'次の意味に合う語を読みの語群から選び、漢字で書きましょう。\n意味：'+r.meaning+'\n読みの語群：'+bank,answer:r.word,explanation:r.word+'（'+r.reading+'）。'+r.meaning+'　'+evidence(r.sourceIds)+note});
 }
 const metrics={outside:items.outside.length,pairs:items.pairs.length,common:items.common.length,wordbank:items.wordbank.length,cards:cards.length,rejected:pack.rejected.length};
 if(Object.keys(metrics).some(k=>metrics[k]!==pack.metrics[k]))throw Error('追加教材集計不一致');
 return {cards,metrics};
}
