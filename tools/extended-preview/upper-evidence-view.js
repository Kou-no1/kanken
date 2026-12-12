// 出典付き上位級の教材を検索・比較し、公式の別解と混同しない。
import {GRADE_LABELS,FIELD_LABELS} from './learn-state.js';
import {readingContextCards,readingContextNote} from './upper-reading-context.js';
import {idiomContextCards,idiomContextNote} from './upper-idiom-context.js';
import {SOURCE_LABELS,buildEvidenceIndex,searchEvidence,cardEvidenceSummary} from './upper-evidence-model.js';
const cache=new WeakMap();
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const fmt=n=>n.toLocaleString('ja-JP');
function btn(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;}
function sourceLink(){const a=el('a','出典・利用条件（固定版の参照先）');a.href='sources.html';return a;}
function evidenceIndex(pool,grade){
 if(!cache.has(pool))cache.set(pool,buildEvidenceIndex(pool,grade,{readingNotes:readingContextCards(pool,grade),idiomNotes:idiomContextCards(pool,grade)}));
 return cache.get(pool);
}
function detailFor(q,index,grade,{withContext=false}={}){
 const info=cardEvidenceSummary(index,q),card=el('article',undefined,'upper-evidence-card');
 if(!info)return card;
 card.dataset.evidenceCard=q.id;card.append(el('h4',FIELD_LABELS[q.field]||q.field),el('p',q.prompt),el('strong',q.answer),el('small',info.source+'／'+(info.reviewStatus==='dictionary-matched'?'辞書項目照合':'出典照合'),'hint'));
 if(info.sourceIds.length)card.append(el('p','JMdict項目ID：'+info.sourceIds.join('・'),'upper-evidence-id'));
 if(info.referenceUrl){const a=el('a','個別の参照先');a.href=info.referenceUrl;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
 card.append(el('p','カードID：'+info.cardId,'upper-evidence-id'));
 if(withContext){const note=readingContextNote(q,grade)||idiomContextNote(q,grade);if(note)card.append(note);}
 return card;
}
export function upperEvidenceNote(q,pool,grade){
 const details=el('details',undefined,'diagnostic-details upper-evidence-note');details.dataset.upperEvidenceNote='';
 details.append(el('summary','このカードの出典と読みの確認状況'));
 let loaded=false;
 details.addEventListener('toggle',()=>{
  if(!details.open||loaded)return;
  loaded=true;
  try{
   const index=evidenceIndex(pool,grade),info=cardEvidenceSummary(index,q);
   if(!info)throw Error('card mismatch');
   const box=el('div',undefined,'upper-evidence-card');box.append(el('p',info.source),el('p','カードID：'+info.cardId,'upper-evidence-id'));
   if(info.sourceIds.length)box.append(el('p','JMdict項目ID：'+info.sourceIds.join('・'),'upper-evidence-id'));
   if(info.multiple)box.append(el('strong','同じ表記に複数の収録読みがあります'),el('p',info.readings.join(' ／ ')),el('p',info.contextCount?'一部に意味・用例の補足があります。':'読み分けの意味・用例は補足未収録です。','hint'));
   if(info.unparsed)box.append(el('p','読みを自動分割できない収録表記もあります。','hint'));
   box.append(el('p','収録読みは辞書・付表からの参照情報です。すべての読みや公式の許容解答を保証しません。','learn-note'),sourceLink());details.append(box);
  }catch{details.append(el('p','出典を照合できませんでした。既存の記録は変更していません。','hint'));}
 });
 return details;
}
export function upperEvidencePanel({pool,grade}){
 const panel=el('section',undefined,'panel upper-evidence');panel.dataset.upperEvidence='';
 panel.append(el('h2','教材の出典・読み分けを確認する'),el('p','収録されている表記・読み・出典を集計します。カード数と漢字数は別です。公式範囲・許容解答・人的校閲の完了は保証しません。','learn-note'));
 let index;
 try{index=evidenceIndex(pool,grade);}catch{panel.append(el('p','出典付き教材の整合性を確認できません。','error'));return panel;}
 const metrics=el('div',undefined,'upper-evidence-metrics');
 for(const [name,value,key] of [['出典付きカード',index.total,'total'],['語の読みカード',index.readingCount,'reading'],['複数の収録読みがある表記',index.multipleCount,'multiple'],['複数読み・補足未収録の表記',index.multipleWithoutContext,'missing'],['意味・用例の補足カード',index.contextCount,'context']]){
  const box=el('div',undefined,'diagnostic-row');box.append(el('small',name),el('strong',fmt(value)));box.dataset.evidenceMetric=key;metrics.append(box);
 }
 panel.append(metrics);
 const sources=el('div',undefined,'upper-evidence-source-grid');
 for(const [key,label] of Object.entries(SOURCE_LABELS)){const b=el('div',undefined,'diagnostic-row');b.append(el('span',label),el('strong',fmt(index.sourceCounts[key])+'枚'));sources.append(b);}
 panel.append(el('h3','出典別の内訳'),sources,sourceLink(),el('p','読みは収録カードに書かれた語の読みだけを対象とし、音訓・画数・書き取りを混ぜません。同じ字形で比較し、ひらがな・カタカナの違いだけでは別の読みと数えません。','hint'));
 if(index.unparsed)panel.append(el('p','読みの自動分割ができないカード '+fmt(index.unparsed)+'枚は、元の見本を確認できます。推測で読みを補いません。','hint'));
 let status='multiple',source='all',field='all',query='',limit=24,selected=null;
 const filters=el('div',undefined,'buttons'),sourceFilters=el('div',undefined,'buttons'),fieldFilters=el('div',undefined,'buttons');
 for(const [g,label] of [[filters,'読みの確認状態'],[sourceFilters,'出典'],[fieldFilters,'分野']]){g.setAttribute('role','group');g.setAttribute('aria-label',label);}
 const statusItems=[['multiple','複数の読み'],['needs-context','読み分け補足なし'],['context','意味・用例の補足あり'],['unparsed','元表記の確認'],['all','全カード']];
 const label=el('label','表記・読み・カードID・JMdict項目IDで検索','upper-evidence-search'),input=el('input');input.type='search';input.placeholder='例：只今、ただいま';input.maxLength=80;input.dataset.evidenceQuery='';label.append(input);
 const notice=el('p',undefined,'hint');notice.setAttribute('role','status');notice.dataset.evidenceStatus='';
 const results=el('div',undefined,'upper-evidence-results'),detail=el('div',undefined,'upper-evidence-detail');detail.hidden=true;
 const more=btn('さらに表示',()=>{limit+=24;render(false);});more.hidden=true;
 const stateButtons=[];
 function option(parent,key,value,name,change){const b=btn(name,()=>{change(value);limit=24;render();b.focus({preventScroll:true});});b.setAttribute('data-evidence-'+key,value);parent.append(b);stateButtons.push({b,key,value});}
 for(const [key,name] of statusItems)option(filters,'filter',key,name,v=>status=v);
 for(const [key,name] of [['all','全出典'],...Object.entries(SOURCE_LABELS)])option(sourceFilters,'source',key,name,v=>source=v);
 const fields=el('details',undefined,'diagnostic-details');fields.append(el('summary','分野で絞る'),fieldFilters);
 option(fieldFilters,'field','all','全分野',v=>field=v);
 for(const f of index.fields)option(fieldFilters,'field',f.id,FIELD_LABELS[f.id]||f.id,v=>field=v);
 function show(row){
  selected=row.word;detail.hidden=false;const h=el('h3',row.word);h.tabIndex=-1;
  detail.replaceChildren(h);
  if(row.readingGroup?.readings.length)detail.append(el('p','同じ表記の収録読み：'+row.readingGroup.readings.join(' ／ ')));
  if(row.readingGroup?.multiple)detail.append(el('p',row.readingGroup.contextCount?'一部に意味・用例の補足があります。読みごとの意味が一致するとは限りません。':'意味・用例による読み分けの補足は未収録です。','hint'));
  detail.append(el('p','以下は現在の出典・分野条件に一致するカードです。読みの候補は辞書情報で、公式の別解ではありません。','learn-note'));
  const list=el('div',undefined,'upper-evidence-detail-list');let count=0;
  const next=btn('この語のカードをさらに見る',()=>append());
  function append(){for(const q of row.cards.slice(count,count+12))list.append(detailFor(q,index,grade,{withContext:true}));count=Math.min(count+12,row.cards.length);next.hidden=count>=row.cards.length;}
  append();detail.append(list,next);h.focus({preventScroll:true});detail.scrollIntoView({block:'nearest'});
  for(const b of results.querySelectorAll('[data-evidence-word]'))b.setAttribute('aria-pressed',String(b.dataset.evidenceWord===selected));
 }
 function render(clear=true){
  if(!panel.isConnected&&clear===false)return;
  for(const {b,key,value} of stateButtons)b.setAttribute('aria-pressed',String(value===({filter:status,source,field})[key]));
  const rows=searchEvidence(index,{query,source,field,status});
  notice.textContent=fmt(rows.length)+'表記・'+fmt(rows.reduce((n,r)=>n+r.cards.length,0))+'枚（現在の条件）';
  if(clear){selected=null;detail.hidden=true;detail.replaceChildren();}
  results.replaceChildren();
  if(!rows.length)results.append(el('p','この条件に一致する教材はありません。'));
  for(const row of rows.slice(0,limit)){
   const b=btn('',()=>show(row));b.className='upper-evidence-tile';b.dataset.evidenceWord=row.word;b.setAttribute('aria-pressed',String(row.word===selected));
   b.append(el('strong',row.word),el('span',row.readingGroup?.readings.slice(0,4).join(' ／ ')||'読み以外のカード'),el('small',row.cards.length+'枚'+(row.readingGroup?.multiple?'・複数読み':'')));results.append(b);
  }more.hidden=rows.length<=limit;
 }
 input.addEventListener('input',()=>{query=input.value;limit=24;render();});
 panel.append(el('h3','教材を検索・比較'),filters,sourceFilters,fields,label,notice,results,more,detail);
 render();return panel;
}
