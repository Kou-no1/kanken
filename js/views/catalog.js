// 級横断の漢字・熟語検索と参考練習。
import { loadKanjiForProfile } from '../data.js';
import { mountContext } from './atlas-context.js';
import { getGradeProfile, getGradeProfiles, gradeUrl } from '../grade-runtime.js';
import { loadState } from '../store.js';
import { makeAtlas, filterChars, filterWords, relatedCards, confirmedWord } from '../atlas.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const selectedAttr=v=>String(Boolean(v));
const btn=(value,label,group,on)=>`<button type="button" data-${group}="${esc(value)}" aria-pressed="${selectedAttr(on)}">${esc(label)}</button>`;
const gradeCaption=p=>p.schoolYear?`${p.label}（小${p.schoolYear}）`:p.label;
function drillLink(grade,current){
 if(grade===current)return '#/drill';
 const url=new URL(gradeUrl(grade));url.hash='#/drill';return url.href;
}

export async function renderCatalog({outlet,signal}){
 const profile=getGradeProfile(),current=profile.grade,profiles=[...getGradeProfiles()].sort((a,b)=>b.grade-a.grade);
 const learned=loadState().srs||{};
 const datasets=new Map(),errors=new Set();
 let atlas=null,scope='current',tab='char',mastery='all',wordStatus='confirmed',limit=48,selected=null,serial=0,loading=false;
 const entry=new URLSearchParams(location.hash.split('?')[1]||'');
 let query=(entry.get('q')||'').slice(0,60),strokes='',radical='';
 if(entry.get('tab')==='word')tab='word';
 if(entry.get('scope')==='all')scope='all';
 let cards=[],cardIndex=0,revealed=false;
 const alive=()=>!signal?.aborted;
 outlet.innerHTML=`<section class="catalog-page atlas-page" aria-labelledby="atlas-title">
 <div class="page-heading"><div><p class="page-eyebrow">まなびたね｜漢検まなび帖</p><h1 id="atlas-title">漢字・熟語大図鑑</h1></div><a class="secondary-button" href="#/home">ホーム</a></div>
 <p>漢字やことばを調べよう。今の級だけでなく、10級〜2級を横断して探せます。図鑑を開くだけでは学習の級や記録は変わりません。</p>
 <div class="atlas-choice"><h2>1. どこから探す？</h2><div class="catalog-filters" role="group" aria-label="級の範囲" data-scopes></div><p class="source-note" data-load-status role="status"></p><button class="secondary-button" type="button" data-retry hidden>教材を再読み込み</button></div>
 <div class="atlas-choice"><h2>2. 何を調べる？</h2><div class="atlas-mode-grid" data-tabs role="group" aria-label="図鑑の種類">
 <button type="button" data-tab="char" aria-pressed="true"><b>漢</b><strong>漢字を探す</strong><small>音読み・訓読み・部首・画数</small></button>
 <button type="button" data-tab="word" aria-pressed="false"><b>言葉</b><strong>熟語・用例を探す</strong><small>辞書と照合した読み</small></button></div><button class="secondary-button atlas-context-entry" type="button" data-open-context>意味と使い方を調べる　例：保障・保証・補償</button><a class="secondary-button atlas-context-entry" href="#/strokes">書きじゅんを見て書く（小学校の漢字）</a><a class="secondary-button atlas-context-entry" href="#/reading-lab">音読み・訓読みと同じ読みのことばを比べる</a></div>
 <label class="catalog-search">漢字・ことば・読みで検索<input type="search" data-query placeholder="例：海、かい、学校" autocomplete="off"></label>
 <div class="atlas-char-controls" data-char-controls><div class="atlas-numeric"><label>画数（空欄なら全画数）<input data-strokes type="number" min="1" max="64" inputmode="numeric" placeholder="例：8"></label><label>部首（名前・文字）<input data-radical type="search" placeholder="例：さんずい、氵"></label></div><div class="catalog-filters" data-mastery role="group" aria-label="現在の級の習得状況"></div></div>
 <div class="catalog-filters" data-word-status role="group" aria-label="読みの確認状況" hidden></div>
 <button class="secondary-button atlas-clear" type="button" data-clear>検索条件をクリア</button>
 <p data-count role="status"></p><div class="catalog-grid" data-grid></div><button class="secondary-button" type="button" data-more hidden>さらに表示</button><article class="card catalog-detail" data-detail hidden></article><section class="card atlas-practice" data-practice hidden></section>
 <section class="card atlas-context" data-context-host hidden></section>
 <p class="source-note">新出漢字マスターの音訓・部首・用例を参照します。語義、全読み、検定範囲は網羅していません。未確認の読みや部首は区別して表示します。準1級・1級は別途教材整備中です。</p></section>`;
 const root=outlet.querySelector('.atlas-page');
 const $=s=>root.querySelector(s),grid=$('[data-grid]'),detail=$('[data-detail]'),practice=$('[data-practice]');
 $('[data-query]').value=query;
 const context=mountContext($('[data-context-host]'),{signal});
 $('[data-open-context]').addEventListener('click',()=>context.show());
 function active(){return alive()&&root.isConnected;}
 function controlState(){
  $('[data-scopes]').innerHTML=btn('current','今の級 '+profile.label,'scope',scope==='current')+btn('all','10級〜2級すべて','scope',scope==='all')+profiles.map(p=>btn(String(p.grade),gradeCaption(p),'scope',scope===String(p.grade))).join('');
  $('[data-tabs]').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',selectedAttr(b.dataset.tab===tab)));
  $('[data-char-controls]').hidden=tab!=='char';
  $('[data-word-status]').hidden=tab!=='word';
  const showMastery=scope==='current'||scope===String(current);
  $('[data-mastery]').hidden=!showMastery;
  $('[data-mastery]').innerHTML=[['all','すべて'],['unknown','未習得'],['known','習得済み']].map(([v,label])=>btn(v,label,'mastery',mastery===v)).join('');
  $('[data-word-status]').innerHTML=[['confirmed','読み照合済み'],['pending','読み未確認'],['all','すべて']].map(([v,label])=>btn(v,label,'word-status-value',wordStatus===v)).join('');
  $('[data-load-status]').textContent=loading?'全級の教材を読み込んでいます。':errors.size?'読み込めなかった級：'+profiles.filter(p=>errors.has(p.grade)).map(p=>p.label).join('、')+'。未取得の級は検索結果に含まれません。':atlas?'読み込み済み '+datasets.size+'級・'+atlas.chars.length+'字（検索結果は選んだ級に限定）':'教材を読み込んでください。';
  $('[data-retry]').hidden=loading||!errors.size;
 }
 function clearDetail(){selected=null;cards=[];cardIndex=0;revealed=false;detail.hidden=true;practice.hidden=true;}
 function criteria(){return {scope,current,query,mastery,strokes,radical,wordStatus};}
 function draw(){
  if(!active())return;
  controlState();
  if(!atlas||loading){grid.innerHTML='';$('[data-more]').hidden=true;$('[data-count]').textContent=loading?'読み込み中…':'教材を読み込めませんでした。';return;}
  if(tab==='char'&&strokes!==''&&(!Number.isInteger(Number(strokes))||Number(strokes)<1||Number(strokes)>64)){
   grid.innerHTML='';$('[data-more]').hidden=true;$('[data-count]').textContent='画数は1〜64の整数を入力してください。';clearDetail();return;
  }
  const items=tab==='char'?filterChars(atlas,criteria(),learned):filterWords(atlas,criteria());
  if(selected&&!items.some(x=>(tab==='char'?x.char:x.word)===selected))clearDetail();
  $('[data-count]').textContent=items.length+(tab==='char'?'字':'語')+(errors.size?'（取得済み教材のみ）':'')+(items.length?'':'：条件を変えて探してみよう。');
  grid.classList.toggle('atlas-word-grid',tab==='word');
  grid.innerHTML=items.slice(0,limit).map((x,i)=>tab==='char'?`<button type="button" class="catalog-tile" data-item="${i}" aria-pressed="${selectedAttr(selected===x.char)}"><strong>${esc(x.char)}</strong><small>${esc(x.gradeLabel)}</small><small>${esc((x.on||[])[0]||(x.kun||[])[0]||'—')}</small></button>`:`<button type="button" class="catalog-tile atlas-word" data-item="${i}" aria-pressed="${selectedAttr(selected===x.word)}"><strong>${esc(x.word)}</strong><small>${esc(x.readings.join('・')||'読み未確認')}</small><small>${esc([...new Set(x.sources.map(s=>s.gradeLabel))].join('・'))}</small></button>`).join('');
  $('[data-more]').hidden=items.length<=limit;
  grid.onclick=e=>{const b=e.target.closest('[data-item]');if(!b)return;const x=items[Number(b.dataset.item)];if(!x)return;selected=tab==='char'?x.char:x.word;drawDetail(x);grid.querySelectorAll('[data-item]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));detail.querySelector('h2')?.focus();detail.scrollIntoView({block:'nearest'});};
 }
 function drawDetail(x){
  practice.hidden=true;cards=[];
  detail.hidden=false;
  if(tab==='char'){
   const wordRows=(x.words||[]).map(w=>`<li><strong>${esc(w.w)}</strong> — ${confirmedWord(w)?esc(w.reading):'語全体の読みは確認中'}${confirmedWord(w)&&w.usableForQuestions!==true?'（この級の問題には未使用）':''}</li>`).join('');
   const complete=atlas.loaded.size===profiles.length;
   const candidates=complete?relatedCards(atlas,x.char):[];
   detail.innerHTML=`<p class="page-eyebrow">${esc(x.gradeLabel)}${x.schoolYear?'・小学'+x.schoolYear+'年生':''}の新出漢字</p><h2 tabindex="-1">${esc(x.char)}</h2><dl><dt>音読み</dt><dd>${esc((x.on||[]).join('・')||'—')}</dd><dt>訓読み</dt><dd>${esc((x.kun||[]).join('・')||'—')}</dd><dt>部首・画数</dt><dd>${esc(x.bushuName||'未確認')}（${esc(x.bushu||'—')}）・${esc(x.strokes)}画${x.bushuConfidence!=='high'?'（部首は要確認）':''}</dd></dl><h3>熟語・用例</h3><ul>${wordRows||'<li>用例は準備中</li>'}</ul><div class="atlas-detail-actions"><a class="secondary-button" href="#/reading-lab?char=${encodeURIComponent(x.char)}">この漢字の音訓を確認</a>${x.grade>=5?`<a class="primary-button" href="#/strokes?grade=${x.grade}&amp;char=${encodeURIComponent(x.char)}">「${esc(x.char)}」の筆順・収録状況を見る</a>`:''}${candidates.length?`<button class="primary-button" type="button" data-start-cards>この漢字の読みを確認（${candidates.length}枚）</button>`:(complete?'<p class="source-note">単一の読みを安全に確認できるカードはありません。</p>':'<p class="source-note">すべての級の教材が読み込めるまで、読みの確認カードは利用できません。</p>')}<a class="secondary-button" href="${esc(drillLink(x.grade,current))}">${esc(x.gradeLabel)}の分野別ドリルを開く</a></div><p class="source-note">カードは自己確認用で記録・採点はしません。分野別ドリルはこの漢字に限定されません。${x.grade!==current?'ドリルを開くと学習する級が切り替わります。':''}</p>`;
   detail.querySelector('[data-start-cards]')?.addEventListener('click',()=>{cards=candidates;cardIndex=0;revealed=false;drawPractice();practice.querySelector('h3')?.focus();practice.scrollIntoView({block:'nearest'});});
  }else{
   const chars=[...new Set(x.sources.map(s=>s.char))];
   detail.innerHTML=`<p class="page-eyebrow">熟語・用例</p><h2 tabindex="-1">${esc(x.word)}</h2><p>${x.readings.length?'確認できた読み：'+esc(x.readings.join('・')):'語全体の読みは確認中です。'}</p>${x.unconfirmed?'<p class="source-note">選択範囲に未確認の用例もあります。読みを推測して表示しません。</p>':''}${x.allReadings.length>1?'<p class="source-note">全取得教材には複数の読みがあります。文脈によって使い分けます。</p>':''}<button type="button" class="secondary-button" data-word-context>この語の意味・使い方の参考教材を探す</button><a class="secondary-button atlas-context-entry" href="#/reading-lab?tab=homophone&amp;q=${encodeURIComponent(x.word)}">同じ読みのことばを比べる</a><a class="secondary-button atlas-context-entry" href="#/reading-lab?tab=word-study&amp;q=${encodeURIComponent(x.word)}">熟語の意味・構成を確認する</a><h3>関連する漢字・級</h3><div class="catalog-filters">${chars.map((c,i)=>btn(String(i),c+'（'+atlas.charMap.get(c).gradeLabel+'）','related',false)).join('')}</div><p class="source-note">級は用例の出典となる新出漢字の級です。熟語そのものの公式出題級を保証するものではありません。語義は一部の参考教材で確認できます。</p>`;
   detail.querySelector('[data-word-context]')?.addEventListener('click',()=>context.show(x.word));
   detail.querySelectorAll('[data-related]').forEach(b=>b.addEventListener('click',()=>{const ch=chars[Number(b.dataset.related)],item=atlas.charMap.get(ch);if(!item)return;tab='char';scope=String(item.grade);mastery='all';strokes='';radical='';query=ch;$('[data-query]').value=query;$('[data-strokes]').value='';$('[data-radical]').value='';limit=48;selected=ch;draw();drawDetail(item);detail.querySelector('h2')?.focus();}));
  }
 }
 function drawPractice(){
  practice.hidden=false;const c=cards[cardIndex];
  if(!c){practice.innerHTML='<h3 tabindex="-1">確認カードを見終わりました</h3><p>この練習は学習記録や模試の得点には入りません。</p><button class="secondary-button" type="button" data-close>閉じる</button>';practice.querySelector('[data-close]').onclick=()=>{practice.hidden=true;detail.querySelector('[data-start-cards]')?.focus();};return;}
  practice.innerHTML=`<p class="page-eyebrow">読みの確認 ${cardIndex+1} / ${cards.length}枚</p><h3 tabindex="-1">${esc(c.word)}</h3><p>読みを思い出してから答えを見よう。</p><button class="primary-button" type="button" data-reveal aria-expanded="${revealed}">${revealed?'答えを隠す':'読みを見る'}</button>${revealed?`<p class="atlas-answer">${esc(c.reading)}</p><button class="secondary-button" type="button" data-next>${cardIndex===cards.length-1?'確認を終える':'次のカード'}</button>`:''}<button class="secondary-button" type="button" data-close>確認をやめる</button>`;
  practice.querySelector('[data-reveal]').onclick=()=>{revealed=!revealed;drawPractice();practice.querySelector('[data-reveal]')?.focus();};
  practice.querySelector('[data-next]')?.addEventListener('click',()=>{cardIndex++;revealed=false;drawPractice();practice.querySelector('h3')?.focus();});
  practice.querySelector('[data-close]').onclick=()=>{practice.hidden=true;detail.querySelector('[data-start-cards]')?.focus();};
 }
 async function loadScope(){
  const token=++serial;clearDetail();loading=true;errors.clear();draw();
  // 全級の読みの重複を確認できるよう、検索範囲に関係なく全マスターを取得する。
  const needed=profiles;
  await Promise.all(needed.map(async p=>{
   if(datasets.has(p.grade))return;
   try{const items=await loadKanjiForProfile(p);if(items.length!==p.newKanjiCount)throw Error('件数不一致');datasets.set(p.grade,{profile:p,items});}
   catch(e){if(token===serial)errors.add(p.grade);}
  }));
  if(!active()||token!==serial)return;
  loading=false;
  try{atlas=makeAtlas([...datasets.values()]);}
  catch(e){atlas=null;needed.forEach(p=>errors.add(p.grade));needed.forEach(p=>datasets.delete(p.grade));}
  draw();
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.scope!==undefined){
   scope=b.dataset.scope;mastery='all';limit=48;clearDetail();
   if(atlas&&!loading){draw();$('[data-scopes]').querySelector('[aria-pressed=true]')?.focus();}
   else loadScope();
   return;
  }
  if(b.dataset.tab!==undefined){tab=b.dataset.tab;limit=48;clearDetail();draw();return;}
  if(b.dataset.mastery!==undefined){mastery=b.dataset.mastery;limit=48;clearDetail();draw();$('[data-mastery]').querySelector('[aria-pressed=true]')?.focus();return;}
  if(b.dataset.wordStatusValue!==undefined){wordStatus=b.dataset.wordStatusValue;limit=48;clearDetail();draw();$('[data-word-status]').querySelector('[aria-pressed=true]')?.focus();return;}
 });
 for(const [sel,save] of [['[data-query]',v=>query=v],['[data-strokes]',v=>strokes=v],['[data-radical]',v=>radical=v]])$(sel).addEventListener('input',e=>{save(e.target.value);limit=48;clearDetail();draw();});
 $('[data-more]').onclick=()=>{limit+=48;draw();};
 $('[data-clear]').onclick=()=>{query='';strokes='';radical='';mastery='all';wordStatus='confirmed';limit=48;for(const s of ['[data-query]','[data-strokes]','[data-radical]'])$(s).value='';clearDetail();draw();$('[data-query]').focus();};
 $('[data-retry]').onclick=loadScope;
 await loadScope();
 return ()=>{serial++;};
}
