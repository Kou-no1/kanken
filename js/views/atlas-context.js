// 意味・文脈付き参考教材の図鑑表示。
import {loadContextSources} from '../data.js';
import {compileContext,searchContext,contextForWord,homophoneGroup,labels} from '../atlas-context.js';

const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn)=>{const b=node('button',text,'secondary-button');b.type='button';b.addEventListener('click',fn);return b;};
const sourceNames={titles:'既存の称号教材（data/titles.json）',context:'独自の文脈教材（upper-context-drafts.json）',usage:'独自の用法教材（upper-usage-drafts.json）'};
export function mountContext(host,{signal}={}){
 let model=null,pending=null,query='',kind='all',includeDrafts=false,limit=18,exact=false;
 const active=()=>!signal?.aborted&&host.isConnected;
 host.innerHTML=`<div class="atlas-context-head"><h2 tabindex="-1">意味と使い方の図鑑</h2><button type="button" class="secondary-button" data-context-close>閉じる</button></div>
 <p>四字熟語や同じ読みのことばを、意味・場面・組み合わせから学びます。級別の出題範囲ではなく、全級共通の参考教材です。</p>
 <p class="source-note">既存の称号教材を初期表示します。独自教材は校閲前のため、必要な場合に参考資料として表示できます。新たな採点・記録・称号獲得は行いません。</p>
 <div class="catalog-filters" data-context-status role="group" aria-label="参照教材の範囲"><button type="button" data-context-mode="reference" aria-pressed="true">既存の称号教材</button><button type="button" data-context-mode="all" aria-pressed="false">校閲前の参考教材も見る</button></div>
 <div class="catalog-filters" data-context-kinds role="group" aria-label="ことばの分野"></div>
 <label class="catalog-search">ことば・意味・読みで探す<input type="search" data-context-query placeholder="例：ほしょう、努力、反対" autocomplete="off"></label>
 <div class="catalog-filters"><button type="button" data-context-clear>検索条件をクリア</button></div>
 <p data-context-count role="status"></p><div class="atlas-context-list" data-context-list></div><button type="button" class="secondary-button" data-context-more hidden>さらに表示</button><button type="button" class="secondary-button" data-context-retry hidden>参考教材を再読み込み</button>`;
 const $=s=>host.querySelector(s);
 function relatedLink(word){
  const b=button(word+'を調べる',()=>show(word));b.classList.add('atlas-related-link');return b;
 }
 function addFact(card,title,value){if(!value)return;card.append(node('h4',title),node('p',value));}
 function cardFor(entry){
  const card=node('article',undefined,'card atlas-context-card');
  const heading=entry.kind==='pair'?entry.word+' ↔ '+entry.related[0]:entry.word;
  card.append(node('p',labels[entry.kind]+'｜'+(entry.review==='unreviewed'?'校閲前・参考':'既存教材・参考'),'page-eyebrow'),node('h3',heading));
  addFact(card,'読み',entry.reading);
  if(entry.otherReading)addFact(card,entry.related[0]+'の読み',entry.otherReading);
  addFact(card,entry.kind==='pair'?'関係':'構成',entry.relation);
  addFact(card,'意味・説明',entry.meaning);
  addFact(card,'組み立て',entry.breakdown);
  addFact(card,'例文',entry.example);
  addFact(card,'使う場面',entry.scene);
  const group=homophoneGroup(model,entry,includeDrafts);
  if(group.length){
   const compare=node('div',undefined,'atlas-context-compare');
   compare.append(node('h4','同じ読み・違う意味'));
   for(const g of group){const item=node('div',undefined,'atlas-context-compare-item');item.append(node('strong',g.word),node('p',g.meaning),node('p',g.example,'source-note'),relatedLink(g.word));compare.append(item);}
   card.append(compare);
  }
  if(entry.kind==='pair'){
   const links=node('div',undefined,'catalog-filters');
   for(const w of [entry.word,...entry.related])if(contextForWord(model,w,includeDrafts).some(e=>e.id!==entry.id))links.append(relatedLink(w));
   if(links.children.length)card.append(links);
  }
  card.append(node('p',sourceNames[entry.source]+'｜級別範囲・全義未確認','source-note'));
  return card;
 }
 function draw(){
  if(!active()||host.hidden)return;
  $('[data-context-status]').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.contextMode==='all')===includeDrafts)));
  const kinds=$('[data-context-kinds]');
  kinds.replaceChildren();
  for(const [k,caption] of [['all','すべて'],...Object.entries(labels)]){
   const b=button(caption,()=>{kind=k;exact=false;limit=18;draw();kinds.querySelector('[aria-pressed=true]')?.focus();});
   b.setAttribute('aria-pressed',String(kind===k));
   b.hidden=!includeDrafts&&k!=='all'&&k!=='idiom';kinds.append(b);
  }
  const list=$('[data-context-list]');list.replaceChildren();
  $('[data-context-more]').hidden=true;
  if(!model)return;
  const entries=exact?contextForWord(model,query,includeDrafts).filter(e=>kind==='all'||e.kind===kind):searchContext(model,{query,kind,includeDrafts});
  $('[data-context-count]').textContent=entries.length+'件の参考項目'+(exact?'（語句の完全一致）':'')+'。件数は異なる語の総数ではありません。';
  if(!entries.length)list.append(node('p',includeDrafts?'該当する参考教材はありません。条件を変えて探してください。':'既存の称号教材には見つかりません。必要なら「校閲前の参考教材も見る」を選んでください。','source-note'));
  for(const e of entries.slice(0,limit))list.append(cardFor(e));
  $('[data-context-more]').hidden=entries.length<=limit;
 }
 async function load(){
  if(model||pending)return pending;
  $('[data-context-count]').textContent='参考教材を読み込んでいます。';
  $('[data-context-retry]').hidden=true;
  pending=(async()=>{try{const input=await loadContextSources();if(!active())return;model=compileContext(input);draw();}catch(e){if(!active())return;$('[data-context-count]').textContent='参考教材を読み込めません。通信環境を確認して再試行してください。';$('[data-context-retry]').hidden=false;}finally{pending=null;}})();
  return pending;
 }
 async function show(word=''){
  if(!active())return;
  host.hidden=false;query=word;exact=Boolean(word);kind='all';limit=18;$('[data-context-query]').value=query;draw();
  if(!model)await load();
  if(!active()||host.hidden)return;
  draw();host.querySelector('h2').focus();host.scrollIntoView({block:'nearest'});
 }
 $('[data-context-close]').addEventListener('click',()=>{host.hidden=true;const previous=document.querySelector('[data-open-context]');previous?.focus();});
 $('[data-context-status]').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{includeDrafts=b.dataset.contextMode==='all';kind='all';limit=18;draw();}));
 $('[data-context-query]').addEventListener('input',e=>{query=e.target.value;exact=false;limit=18;draw();});
 $('[data-context-clear]').addEventListener('click',()=>{query='';exact=false;kind='all';limit=18;$('[data-context-query]').value='';draw();$('[data-context-query]').focus();});
 $('[data-context-more]').addEventListener('click',()=>{limit+=18;draw();});
 $('[data-context-retry]').addEventListener('click',load);
 return {show};
}
