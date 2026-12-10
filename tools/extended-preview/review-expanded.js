// 旧校閲台帳を保ったまま、追加学習カードと公式概要に対する網羅性の確認を整理する。
import {buildStudyPool,FIELD_LABELS,matchesStudyField} from './learn-model.js';
import {buildQueue} from './review-queue.js';
import {sectionFor} from './mock-model.js';
export const OFFICIAL_URL='https://www.kanken.or.jp/kanken/grades/overview/';
export const COVERAGE=[
 {id:'read',label:'漢字の読み・音訓',fields:['dict-on','dict-kun','voc-read','yomi','passage-read'],note:'単字・熟語の辞書参照と独自短文。公式範囲は未確認。'},
 {id:'outside',label:'常用漢字の表外読み',fields:['format-outside'],grades:['pre1'],note:'固定常用漢字表と辞書に照合した独自例文。公式出題級・別解は校閲前。'},
 {id:'pair',label:'熟語と一字訓',fields:['format-pair'],note:'音訓対の辞書照合・意味関係は校閲前。'},
 {id:'common',label:'二文に共通する漢字',fields:['format-common'],grades:['pre1'],note:'読みの語群から一字を選ぶ独自問題。'},
 {id:'wordbank',label:'語選択・書き取り',fields:['format-wordbank'],grades:['one'],note:'意味と読みの語群から書く独自問題。'},
 {id:'vocab-meaning',label:'難読語の意味・逆引き',fields:['voc-meaning','voc-recall'],note:'辞書の表記・読みと独自語義を接続。語義・別解は校閲前。'},
 {id:'write',label:'漢字の書き取り',fields:['voc-write','kakitori','passage-write'],note:'一字穴埋めと独自例文。全字の手書き・許容字体判定は未対応。'},
 {id:'special',label:'熟字訓・当て字',fields:['special-gikun','special-ateji','jukujikun','ateji'],note:'辞書タグと付表の参照。公式の分類・配当は未確認。'},
 {id:'national',label:'国字',fields:['kokuji-read','kokuji-write','kokuji'],note:'読み書き見本。全対象字の網羅は未確認。'},
 {id:'ant',label:'対義語',fields:['rel-ant'],note:'独自の対照語を含む。正式な問題形式・別解は未校閲。'},
 {id:'syn',label:'類義語',fields:['rel-syn'],note:'独自の語義・使い分け。人的校閲前。'},
 {id:'rel-context',label:'対義・類義語の文脈練習',fields:['rel-context'],note:'読みの手掛かり付き自己確認。別解・語義は校閲前。'},
 {id:'hom',label:'同音異字',fields:['rel-hom'],note:'同音異義語の文脈選択。正式な範囲は未確認。'},
 {id:'same-kun',label:'同訓異字',fields:['rel-kun'],note:'同じ訓を持つ動詞の比較と文脈二択。語義・例文・別解は校閲前。'},
 {id:'correction',label:'誤字訂正',fields:['correction'],note:'一字置換の独自案。誤字・別解の人的校閲前。'},
 {id:'idiom',label:'四字熟語',fields:['yoji-dict-read','yoji-dict-write','yoji-meaning','yoji-recall','yoji-context','yoji-compare','yoji-choice','yoji-structure','yoji-origin','yoji'],note:'読み・穴埋め・意味・構成等。公式配点と形式は未確認。'},
 {id:'proverb',label:'故事成語・諺',fields:['kotowaza','yoji-origin','story-read','story-origin','story-write'],note:'独自問題・典拠付き故事・諺。語義・例文・個別出題範囲の校閲前。'},
 {id:'forms',label:'複数の漢字表記',fields:['glyph-compare','variant'],note:'常用漢字表の字体関係を参照。熟語の異表記・要覧の許容字体は未確認。'},
 {id:'classical',label:'古典的文章',fields:['classical','passage-read','passage-write','passage-comprehension','classic-read','classic-write','classic-meaning'],note:'独自短文と底本付き古典原文抜粋。原文・現代語説明・読みの人的校閲と範囲拡充が必要。'},
 {id:'places',label:'地名・国名の漢字表記',fields:['geo-name'],note:'1級の審査基準に明記。準1級側は補助学習。既存当て字カードの共用。旧称・歴史的表記を含み、公式の個別範囲は未確認。'}
];
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const fmt=v=>typeof v==='string'?v:'';
export const names=['pre1','one','variants','pre1-practice','one-practice','dictionary-summary','summary','dictionary-pre1','dictionary-one','vocab-pre1','vocab-one','yoji-pre1','yoji-one','yoji-context-drafts','yoji-deep-drafts','special-pre1','special-one','kokuji-reference','relations-pre1','relations-one','passages-drafts','correction-pre1','correction-one','glyph-audit','samekun-pre1','samekun-one','geo-names','classics-drafts','format-extra-pre1','format-extra-one','format-completion-pre1','format-completion-one'];
export function assembleReview(data){
 const b=buildQueue({pre1:data.pre1,one:data.one,variants:data.variants,pre1Practice:data['pre1-practice'],onePractice:data['one-practice'],dictionarySummary:data['dictionary-summary'],summary:data.summary});
 const pools={};
 for(const grade of ['pre1','one']){
  pools[grade]=buildStudyPool(grade,{index:data[grade],dict:data['dictionary-'+grade],practice:data[grade+'-practice'],summary:data.summary,dictSummary:data['dictionary-summary'],vocabulary:data['vocab-'+grade],yoji:data['yoji-'+grade],yojiContext:data['yoji-context-drafts'],yojiDeep:data['yoji-deep-drafts'],special:data['special-'+grade],kokuji:data['kokuji-reference'],relations:data['relations-'+grade],passages:data['passages-drafts'],corrections:data['correction-'+grade],glyphAudit:data['glyph-audit'],samekun:data['samekun-'+grade]||null,geo:data['geo-names']||null,classics:data['classics-drafts']||null,formatExtra:data['format-extra-'+grade]||null,formatCompletion:data['format-completion-'+grade]||null});
 }
 return {base:b,pools,model:expandQueue(b,pools),coverage:coverageReport(pools,data['glyph-audit'])};
}
export function expandQueue(base,pools){
 const rows=[...base.rows],counts={...base.counts},keys=new Set(rows.map(r=>r.key)),previous=new Set(rows.filter(r=>r.category.startsWith('question-')).map(r=>r.grade+'|'+r.id));
 for(const grade of ['pre1','one']){
  const pool=pools[grade];
  if(!pool||!Array.isArray(pool.reference)||!Array.isArray(pool.drafts))throw Error('教材プール不正');
  const seen=new Set();
  for(const q of [...pool.reference,...pool.drafts]){
   if(!obj(q)||typeof q.id!=='string'||seen.has(q.id)||q.gradeScopeVerified!==false||!['unreviewed','source-matched','dictionary-matched'].includes(q.reviewStatus))throw Error('追加校閲カード不正');
   seen.add(q.id);
   if(previous.has(grade+'|'+q.id))continue;
   const category=q.field==='glyph-compare'?'extended-glyph':q.reviewStatus==='unreviewed'?'extended-content':'extended-scope';
   const key=category+':'+grade+':'+q.id;
   if(keys.has(key))throw Error('追加校閲ID重複');
   keys.add(key);
   const notes=pool.specialNotes.get(q.id)||'';
   const source=[q.sourceEvidence,Array.isArray(q.sourceIds)?'JMdict ID '+q.sourceIds.join('、'):'',notes].filter(Boolean).join('｜');
   const passage=q.passage?[q.passage.before,q.passage.focus,q.passage.after].join(''):'';
   const prompt=[q.passageTitle,passage,q.glyphQuestion,q.prompt,Array.isArray(q.options)?'選択肢：'+q.options.join('／'):''].filter(Boolean).join('\n');
   const explanation=[q.explanation,q.completedPassage?'見本文：'+q.completedPassage:'',q.glyphPair?'符号位置：'+q.glyphPair.oldCodepoint+' → '+q.glyphPair.parentCodepoint:''].filter(Boolean).join('\n');
   rows.push({key,category,grade,id:q.id,group:'',character:q.glyphQuestion||'',parent:q.glyphPair?.parent||'',parentId:'',word:q.word||'',field:FIELD_LABELS[q.field]||q.field,kind:q.mode||'',reference:q.referenceUrl||q.sourceUrl||'',prompt,answer:q.answer,explanation,source,scopeVerified:false,sourceSnapshot:JSON.stringify([q,notes])});
   counts[category]=(counts[category]||0)+1;
  }
 }
 return {...base,rows,counts};
}
export function coverageReport(pools,glyph){
 const grades={};
 for(const grade of ['pre1','one']){
  const pool=pools[grade],reference=pool.reference,drafts=pool.drafts;
  const fields=COVERAGE.filter(r=>!r.grades||r.grades.includes(grade)).map(r=>{
   const matches=q=>r.fields.some(f=>matchesStudyField(q,f,pool.specialGroups));
   const refs=reference.filter(matches),ds=drafts.filter(matches);
   return {...r,reference:refs.length,drafts:ds.length,mockEligible:refs.filter(q=>sectionFor(q,pool)!==null).length,verified:false};
  });
  grades[grade]={reference:reference.length,drafts:drafts.length,parentRows:pool.parentRows,matched:pool.matched,unresolved:pool.unresolved,fields};
 }
 return {grades,glyph:{unresolved:glyph.metrics.unresolved,exactPairs:glyph.metrics.exactJoyo,missing:glyph.metrics.dictionaryMissing},releaseAllowed:false,gates:[
 {label:'公式の級別漢字・語彙・全読みの範囲',status:'未確認'},
 {label:'漢検要覧の標準字体・許容字体・旧字体',status:'未確認'},
 {label:'独自問題の人的校閲・典拠・別解',status:'未完了'},
 {label:'公式大問構成・配点・採点との一致',status:'未対応'},
 {label:'実機（iPad・ChromeOS等）・字形表示',status:'未確認'},
 {label:'公開承認・配信と既存データの移行',status:'未承認'}
 ]};
}
