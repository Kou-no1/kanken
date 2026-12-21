// 出典付き自己確認版の学習画面。級別保存を維持する。
import {reviewHub} from './drill-review-view.js';
import {wordDrillPanel} from './word-drill-view.js';
import {homophonePanel} from './homophone-view.js';
import {upperUnicodeNote} from './upper-unicode-note.js';
import {readingContextNote,readingContextPanel} from './upper-reading-context.js';
import {idiomContextNote,idiomContextPanel} from './upper-idiom-context.js';
// 出典付き自己確認版。校閲前教材の画面・データを読み込まない。
import {appendixReviewPanel} from './upper-appendix-review.js';
// 出典付き自己確認版。校閲前教材のUI・データは読み込まない。
import {GRADE_LABELS,FIELD_LABELS,storageKey,parseState,newState,selectStudyCards,matchesStudyField,rateStudyCard} from './learn-state.js';
import {loadReferenceCandidate} from './upper-candidate-pool.js';
import {diagnosticPanel,appendDiagnosticResult} from './diagnostic-view.js';
import {diagnosticResult} from './diagnostic-model.js';
import {finalReviewPanel} from './final-review-view.js';
import {studyPaperPanel} from './study-paper-view.js';
import {studyBookletPanel} from './study-booklet-view.js';
import {pocketCardPanel} from './pocket-card-view.js';
import {studyPackPanel} from './study-pack-view.js';
import {upperScopePanel} from './upper-scope-view.js';
import {upperEvidencePanel,upperEvidenceNote} from './upper-evidence-view.js';
import {upperHomePanel} from './upper-home-view.js';
import {UPPER_VIEWS,readUpperRoute,upperRouteHref} from './upper-home-model.js';
import {upperProgressPanel} from './upper-progress-view.js';
const host=document.querySelector('#learning'),el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
const button=(t,fn,cls)=>{const b=el('button',t,cls);b.type='button';b.addEventListener('click',fn);return b;};
const panel=t=>{const s=el('section',undefined,'panel');s.append(el('h2',t));return s;};
const fmt=n=>n.toLocaleString('ja-JP');
let grade='pre1',view='home',pool=null,state=null,error='',serial=0,field='all',mode='recommended',limit=10,session=[],position=0,results=[],kind='normal',saved=false,sessionSeen=new Set(),routeHref='',interactionSerial=0;
const settingsCache=new Map();let mockSelection=null;
const modes={recommended:['今日のおすすめ','期限の来た復習と新しい語'],review:['復習だけ','復習期限が来た語'],new:['新しいカード','未確認の語'],free:['自由に確認','確認済みも含める']};
function choice(name,note,active,fn){const b=button('',fn,'learn-choice');b.setAttribute('aria-pressed',String(active));b.append(el('strong',name),el('small',note));return b;}
function focusHeading(scroll=false){const h=host.querySelector('[data-upper-view] h2')||host.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});if(scroll)h.scrollIntoView({block:'start',behavior:'auto'});}}
// 同一文書の移動では、popstate後のブラウザ標準処理が旧リンクのsectionへ移動する。
// hashchange後に一度だけ確認し、別の操作・画面・教材へ移った場合はフォーカスを奪わない。
function restoreFragmentFocus(){
 const area=host.querySelector('[data-upper-view]'),heading=area?.querySelector('h2'),target=document.getElementById(location.hash.slice(1));
 if(!heading||!target||!area.contains(target))return;
 const href=location.href,token=serial,input=interactionSerial;
 requestAnimationFrame(()=>{
  if(href!==location.href||token!==serial||input!==interactionSerial||!heading.isConnected||!target.isConnected||host.querySelector('[data-upper-view] h2')!==heading)return;
  const active=document.activeElement;if(active===heading||active!==document.body&&active!==target)return;
  heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start',behavior:'auto'});
 });
}
function start(cards,type='normal'){if(!cards.length||cards.some(q=>pool.byId.get(q.id)!==q))return;session=cards;kind=type;position=0;results=[];saved=!!state;question();}
function navigate(nextView,{nextGrade=grade,replace=false}={}){
 const href=upperRouteHref(location.href,nextGrade,nextView);
 if(href!==location.href)history[replace?'replaceState':'pushState'](null,'',href);
 applyRoute(true);
}
function navigation(){
 const bar=el('div',undefined,'upper-navigation'),home=el('a','学習ホームへ','upper-home-link');home.href=upperRouteHref(location.href,grade,'home');home.dataset.upperHomeLink='';home.dataset.upperNav='home';
 const follow=(a,id)=>a.addEventListener('click',event=>{if(event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();navigate(id);}});follow(home,'home');
 const details=el('details',undefined,'upper-menu');details.dataset.upperMenu='';details.append(el('summary','ほかの学びを選ぶ'));
 const links=el('nav',undefined,'upper-menu-links');links.setAttribute('aria-label','学習の目的');
 for(const [id,label] of Object.entries(UPPER_VIEWS)){
  if(id==='home')continue;const a=el('a',label);a.href=upperRouteHref(location.href,grade,id);a.dataset.upperNav=id;if(id===view)a.setAttribute('aria-current','page');follow(a,id);links.append(a);
 }
 details.append(links);bar.append(home,el('p',GRADE_LABELS[grade]+' / '+UPPER_VIEWS[view],'upper-location'),details);return bar;
}
function redrawWithFocus(selector){draw();host.querySelector(selector)?.focus({preventScroll:true});}
function fieldPanels(){
 const choose=panel('分野を選んで練習する'),fields=el('div',undefined,'learn-grid');
 choose.append(el('p','1. 分野を選ぶ → 2. 練習の目的と枚数を決める → 3. 見本で確かめる。分野を決めずに始めても大丈夫です。','hint'));
 for(const id of ['all',...Object.keys(FIELD_LABELS).filter(f=>pool.reference.some(q=>matchesStudyField(q,f,pool.specialGroups)))]){
  const n=pool.reference.filter(q=>matchesStudyField(q,id,pool.specialGroups)).length,b=choice(id==='all'?'すべての分野から':FIELD_LABELS[id],fmt(n)+'枚',field===id,()=>{field=id;sessionSeen.clear();redrawWithFocus('[data-field="'+id+'"]');});b.dataset.field=id;fields.append(b);
 }
 choose.dataset.homeFields='';choose.append(fields);
 const plan=panel('練習の目的と枚数を決める');
 if(state){const row=el('div',undefined,'learn-grid');row.setAttribute('role','group');row.setAttribute('aria-label','練習の目的');for(const [id,[name,desc]] of Object.entries(modes)){const b=choice(name,desc,mode===id,()=>{mode=id;sessionSeen.clear();redrawWithFocus('[data-mode="'+id+'"]');});b.dataset.mode=id;row.append(b);}plan.append(row);}
 const sizes=el('div',undefined,'buttons');sizes.setAttribute('role','group');sizes.setAttribute('aria-label','練習する枚数');for(const n of [5,10,20,30]){const b=button(n+'枚',()=>{limit=n;redrawWithFocus('[data-size="'+n+'"]');});b.dataset.size=String(n);b.setAttribute('aria-pressed',String(limit===n));sizes.append(b);}plan.append(sizes);
 const cards=selectStudyCards(pool.reference,state||newState(grade),{field,mode:state?mode:'free',limit,exclude:[...sessionSeen],groups:pool.specialGroups});
 const launch=button(cards.length?cards.length+'枚を始める':'この条件のカードはありません',()=>start(cards),'learn-action');launch.dataset.start='';launch.disabled=!cards.length;plan.append(launch);
 if(!cards.length)plan.append(el('p','別の分野・練習の目的を選ぶと、ほかのカードを確認できます。','hint'));
 if(sessionSeen.size)plan.append(button('今回確認したカードも対象に戻す',()=>{sessionSeen.clear();redrawWithFocus('[data-start]');}));
 return [choose,plan];
}
function draw(){
 const picker=el('section',undefined,'panel upper-grade'),g=el('div',undefined,'learn-grid');g.setAttribute('role','group');g.setAttribute('aria-label','学習する級');
 for(const key of ['pre1','one']){const b=choice(GRADE_LABELS[key],'出典付きの自己確認版',grade===key,()=>navigate(view,{nextGrade:key}));b.dataset.grade=key;g.append(b);}
 picker.append(el('p','学習する級','upper-grade-label'),g);host.replaceChildren(picker);
 if(!pool){const p=panel('教材の読み込み');p.setAttribute('role','status');p.append(el('p',error||'教材を確認しています。'));if(error)p.append(button('再試行',()=>load(grade,true)));host.append(p);return;}
 if(view!=='home')host.append(navigation());
 const area=el('div',undefined,'upper-workspace');area.dataset.upperView=view;host.append(area);
 if(error)area.append(el('p',error,'error'));
 const begin=(cards,type,selection)=>{field='all';sessionSeen.clear();if(type==='mock-review')mockSelection=selection||null;start(cards,type);};
 const startWords=type=>cards=>{field='all';mode='free';sessionSeen.clear();start(cards,type);};
 if(view==='drill-review')area.append(reviewHub({pool,grade}));
 if(view==='home')area.append(upperHomePanel({pool,grade,state,host,onNavigate:navigate,onStart:(cards,nextMode)=>{field='all';mode=nextMode;limit=10;sessionSeen.clear();start(cards);}}));
 if(['relations','correction','proverbs','classics','variants'].includes(view))area.append(wordDrillPanel({grade,pool,topic:view}));
 if(view==='homophones')area.append(homophonePanel({pool,grade}));
 if(view==='fields')area.append(...fieldPanels());
 if(view==='words')area.append(readingContextPanel({pool,grade,onStart:startWords('reading-context')}),idiomContextPanel({pool,grade,onStart:startWords('idiom-context')}));
 if(view==='plan')area.append(diagnosticPanel({grade,pool,state,settingsCache,onStart:begin}));
 if(view==='final-review')area.append(finalReviewPanel({grade,pool,state,onStart:begin,targetSelection:mockSelection}));
 if(view==='paper'){
  const examLink=el('a','本番形式の模擬検定｜問題用紙・解答用紙・解答例を印刷','pack-link');
  examLink.href='exam.html?grade='+grade;area.append(examLink);
  const pack=studyPackPanel({pool,grade,state,host,referenceOnly:true,onNavigate:navigate});area.append(pack,studyBookletPanel({pool,grade}),pocketCardPanel({pool,grade,state}),studyPaperPanel({pool,grade,state}));
  const details=pack.querySelector('details');if(details)details.open=true;
 }
 if(view==='progress')area.append(upperProgressPanel({pool,grade,state,onStart:(cards,type)=>{field='all';mode=type==='goal'?'recommended':'review';sessionSeen.clear();start(cards);},onPlan:()=>navigate('plan')}));
 if(view==='corrected-appendix')area.append(appendixReviewPanel({pool,grade,state,onStart:startWords('appendix-review')}));
 if(view==='upper-scope'){
  const scope=upperScopePanel({pool,grade,onNavigate:navigate,onChoose:id=>{field=id;sessionSeen.clear();navigate('fields');const target=host.querySelector('[data-field="'+id+'"]');target?.focus({preventScroll:true});target?.scrollIntoView({block:'center',behavior:'auto'});}});
  area.append(scope,el('p','この自己確認版は公式の級別範囲・別解・採点を保証しません。意味・用例の校閲前カード、大問別の編集教材、校閲作業画面は含みません。国字の読み・表記は出典参照ですが、説明・例文は独自編集です。','learn-note'));
  const details=scope.querySelector('details');if(details)details.open=true;
  area.append(upperEvidencePanel({pool,grade}));
 }
 const heading=area.querySelector('h2');if(heading){heading.id='upper-view-heading';area.setAttribute('role','region');area.setAttribute('aria-labelledby',heading.id);}
}
function returnToSelection(){draw();focusHeading(true);}
function applyRoute(force=false){
 if(!force&&routeHref===location.href)return;routeHref=location.href;
 const next=readUpperRoute(location.href);view=next.view;
 if(grade!==next.grade||!pool){load(next.grade,true);return;}
 draw();focusHeading(true);
}
function returnToFinalReview(){
 navigate('final-review');const t=host.querySelector('#final-review');if(!t)return;
 const d=t.querySelector('[data-mock-target-details]');if(d)d.open=true;
 const h=t.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
 t.scrollIntoView({block:'start'});
}
function question(){
 host.replaceChildren();const q=session[position];
 if(!q){const s=panel('確認を終えました');s.append(el('p',results.length+'枚を確認しました。'+(saved?'自己評価を更新しました。':'記録には反映していません。')));
  if(kind==='diagnostic')appendDiagnosticResult(s,diagnosticResult(pool,session,results));
  if(kind==='mock-review'||kind==='final-review'){s.append(el('p','練習検定の答案・参考点は変更しません。次の復習対象は最新の自己評価から再計算されます。','learn-note'));const back=button('検定の復習へ戻る',returnToFinalReview,'learn-action');back.dataset.mockReviewReturn='';s.append(back);}
  if(error)s.append(el('p',error,'error'));s.append(button('次の練習を選ぶ',returnToSelection,kind==='mock-review'||kind==='final-review'?undefined:'learn-action'));host.append(s);focusHeading();return;}
 const s=panel(GRADE_LABELS[grade]+'｜'+(position+1)+' / '+session.length+'枚');s.classList.add('learn-review');
 s.append(el('p',FIELD_LABELS[q.field]+'｜'+({jmdict:'JMdict参照',kanjidic2:'KANJIDIC2参照','joyo-appendix':'常用漢字表付表',kanjipedia:'漢字ペディア参照'}[q.sourceEvidence]),'eyebrow'));
 if(q.field.startsWith('dict-'))s.append(el('p',q.word,'learn-glyph'));
 s.append(el('p',q.prompt));if(q.mode==='writing')s.append(el('p','紙に書いてから見本を見ましょう。','hint'));
 const answer=el('div',undefined,'learn-answer'),ratings=el('div',undefined,'learn-ratings');
 answer.hidden=true;ratings.hidden=true;answer.append(el('h3','見本'),el('strong',q.answer),el('p',q.explanation||''));
 const unicodeNote=upperUnicodeNote(q,grade);if(unicodeNote)answer.append(unicodeNote);
 const contextNote=readingContextNote(q,grade);if(contextNote)answer.append(contextNote);
 const idiomNote=idiomContextNote(q,grade);if(idiomNote)answer.append(idiomNote);
 answer.append(upperEvidenceNote(q,pool,grade));
 if(pool.specialNotes.has(q.id))answer.append(el('p',pool.specialNotes.get(q.id),'learn-note'));
 if(pool.specialGroups.get('geo-name')?.has(q.id))answer.append(el('p','旧称・歴史的表記を含む辞書掲載の地名・国名です。','hint'));
 if(q.referenceUrl){const a=el('a','出典を確認する');a.href=q.referenceUrl;a.target='_blank';a.rel='noopener noreferrer';answer.append(a);}
 function advance(rating){
  if(answer.hidden)return;
  if(saved&&state){try{const latest=parseState(localStorage.getItem(storageKey(grade)),grade,pool.byId),next=rateStudyCard(latest,pool.byId,q.id,rating,Date.now());localStorage.setItem(storageKey(grade),JSON.stringify(next));state=next;}catch{saved=false;state=null;error='記録を保存できません。既存記録は消していません。';}}
  results.push(rating);sessionSeen.add(q.id);position++;question();
 }
 if(saved)ratings.append(button('もう一度（復習へ）',()=>advance('again')),button('思い出せた',()=>advance('good')));
 else ratings.append(button('見本を確認した',()=>advance('again'),'learn-action'));
 const reveal=button('見本と説明を見る',()=>{answer.hidden=!answer.hidden;ratings.hidden=answer.hidden;reveal.textContent=answer.hidden?'見本と説明を見る':'見本を隠す';reveal.setAttribute('aria-expanded',String(!answer.hidden));},'learn-action');reveal.dataset.reveal='';reveal.setAttribute('aria-expanded','false');
 s.append(reveal,answer,ratings,button('学習内容を選び直す',returnToSelection));host.append(s);focusHeading();
}
async function load(key,focus=false){
 const token=++serial;grade=key;pool=null;mockSelection=null;state=null;error='';field='all';mode='recommended';sessionSeen.clear();settingsCache.delete(key);
 document.querySelector('[data-candidate-mock]').href='mock.html?grade='+key;draw();
 try{const loaded=await loadReferenceCandidate(key);if(token!==serial)return;pool=loaded;try{state=parseState(localStorage.getItem(storageKey(key)),key,pool.byId);}catch{error='保存済み記録を安全に読み込めないため、記録なしの確認だけ利用できます。既存記録は変更しません。';}}
 catch{if(token!==serial)return;error='教材を安全に読み込めませんでした。';}
 if(token===serial){draw();if(focus){focusHeading(true);restoreFragmentFocus();}}
}
for(const type of ['pointerdown','keydown','wheel'])window.addEventListener(type,()=>{interactionSerial++;},{capture:true,passive:true});
window.addEventListener('popstate',()=>applyRoute());
window.addEventListener('hashchange',()=>{applyRoute();restoreFragmentFocus();});
const initial=readUpperRoute(location.href);view=initial.view;routeHref=location.href;load(initial.grade,view!=='home');
