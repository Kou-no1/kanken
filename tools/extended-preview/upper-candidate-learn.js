// 出典付き自己確認版の学習画面。級別保存を維持する。
import {upperUnicodeNote} from './upper-unicode-note.js';
import {readingContextNote,readingContextPanel} from './upper-reading-context.js';
import {idiomContextNote,idiomContextPanel} from './upper-idiom-context.js';
// 出典付き自己確認版。校閲前教材の画面・データを読み込まない。
import {appendixReviewPanel} from './upper-appendix-review.js';
// 出典付き自己確認版。校閲前教材のUI・データは読み込まない。
import {GRADE_LABELS,FIELD_LABELS,storageKey,parseState,newState,studyMetrics,selectStudyCards,matchesStudyField,rateStudyCard} from './learn-state.js';
import {loadReferenceCandidate} from './upper-candidate-pool.js';
import {diagnosticPanel,appendDiagnosticResult} from './diagnostic-view.js';
import {diagnosticResult} from './diagnostic-model.js';
import {finalReviewPanel} from './final-review-view.js';
import {studyPaperPanel} from './study-paper-view.js';
import {studyBookletPanel} from './study-booklet-view.js';
import {pocketCardPanel} from './pocket-card-view.js';
import {studyPackPanel} from './study-pack-view.js';
import {upperScopePanel} from './upper-scope-view.js';
import {upperHomePanel} from './upper-home-view.js';
import {upperProgressPanel} from './upper-progress-view.js';
const host=document.querySelector('#learning'),el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
const button=(t,fn,cls)=>{const b=el('button',t,cls);b.type='button';b.addEventListener('click',fn);return b;};
const panel=t=>{const s=el('section',undefined,'panel');s.append(el('h2',t));return s;};
const fmt=n=>n.toLocaleString('ja-JP');
let grade='pre1',pool=null,state=null,error='',serial=0,field='all',mode='recommended',limit=10,session=[],position=0,results=[],kind='normal',saved=false,sessionSeen=new Set();
const settingsCache=new Map();let mockSelection=null;
const modes={recommended:['今日のおすすめ','期限の来た復習と新しい語'],review:['復習だけ','復習期限が来た語'],new:['新しいカード','未確認の語'],free:['自由に確認','確認済みも含める']};
function choice(name,note,active,fn){const b=button('',fn,'learn-choice');b.setAttribute('aria-pressed',String(active));b.append(el('strong',name),el('small',note));return b;}
function focusHeading(){const h=host.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}
function start(cards,type='normal'){if(!cards.length||cards.some(q=>pool.byId.get(q.id)!==q))return;session=cards;kind=type;position=0;results=[];saved=!!state;question();}
function draw(){
 const picker=panel('1. 学習する級'),g=el('div',undefined,'learn-grid');
 for(const key of ['pre1','one']){const b=choice(GRADE_LABELS[key],'出典付きの自己確認候補',grade===key,()=>load(key));b.dataset.grade=key;g.append(b);}
 picker.append(g);host.replaceChildren(picker);
 if(!pool){const p=panel('教材の読み込み');p.append(el('p',error||'教材を確認しています。'));if(error)p.append(button('再試行',()=>load(grade)));host.append(p);return;}
 const m=studyMetrics(pool.reference,state||newState(grade),Date.now()),meta=panel(GRADE_LABELS[grade]+'の学習状況'),tiles=el('div',undefined,'learn-metrics');
 for(const [label,n] of [['出典付きカード',m.total],['自己確認済み',m.seen],['復習期限到来',m.due],['未確認',m.newCount]]){const t=el('div');t.append(el('strong',!state&&label!=='出典付きカード'?'—':fmt(n)),el('span',label));tiles.append(t);}
 meta.append(tiles,el('p','この試用候補は公式の級別範囲・別解・採点を保証しません。意味・用例の校閲前カード、大問別の編集教材、校閲作業画面は含みません。国字の読み・表記は出典参照ですが、説明・例文は独自編集です。','learn-note'));
 if(error)meta.append(el('p',error,'error'));
 const begin=(cards,type,selection)=>{field='all';sessionSeen.clear();if(type==='mock-review')mockSelection=selection||null;start(cards,type);};
 const final=()=>finalReviewPanel({grade,pool,state,onStart:begin,targetSelection:mockSelection});
 const progress=()=>upperProgressPanel({pool,grade,state,onStart:(cards,type)=>{field='all';mode=type==='goal'?'recommended':'review';sessionSeen.clear();start(cards);},onPlan:()=>{const t=host.querySelector('[data-diagnostic]');t?.scrollIntoView({block:'start'});t?.querySelector('[data-plan-date]')?.focus();}});
 const onSettingsSaved=()=>{host.querySelector('#final-review')?.replaceWith(final());host.querySelector('[data-upper-progress]')?.replaceWith(progress());};
 host.append(upperHomePanel({pool,grade,state,host,onStart:(cards,nextMode)=>{field='all';mode=nextMode;limit=10;sessionSeen.clear();start(cards);}}));
 host.append(appendixReviewPanel({pool,grade,state,onStart:cards=>{field='all';mode='free';sessionSeen.clear();start(cards,'appendix-review');}}),readingContextPanel({pool,grade,onStart:cards=>{field='all';mode='free';sessionSeen.clear();start(cards,'reading-context');}}),idiomContextPanel({pool,grade,onStart:cards=>{field='all';mode='free';sessionSeen.clear();start(cards,'idiom-context');}}),upperScopePanel({pool,grade,onChoose:id=>{field=id;sessionSeen.clear();draw();const target=host.querySelector('[data-field="'+id+'"]');target?.focus();target?.scrollIntoView({block:'center'});}}),progress(),studyPackPanel({pool,grade,state,host,referenceOnly:true}),meta,diagnosticPanel({grade,pool,state,settingsCache,onStart:begin,onSettingsSaved}),final(),studyPaperPanel({pool,grade,state}),studyBookletPanel({pool,grade}),pocketCardPanel({pool,grade,state}));
 const choose=panel('2. 分野を選ぶ'),fields=el('div',undefined,'learn-grid');
 for(const id of ['all',...Object.keys(FIELD_LABELS).filter(f=>pool.reference.some(q=>matchesStudyField(q,f,pool.specialGroups)))]){
  const n=pool.reference.filter(q=>matchesStudyField(q,id,pool.specialGroups)).length,b=choice(id==='all'?'すべて':FIELD_LABELS[id],fmt(n)+'枚',field===id,()=>{field=id;sessionSeen.clear();draw();host.querySelector('[data-field="'+id+'"]')?.focus();});b.dataset.field=id;fields.append(b);
 }
 choose.dataset.homeFields='';choose.append(fields);
 const plan=panel('3. 今日の練習');
 if(state){const row=el('div',undefined,'learn-grid');for(const [id,[name,desc]] of Object.entries(modes)){const b=choice(name,desc,mode===id,()=>{mode=id;sessionSeen.clear();draw();});b.dataset.mode=id;row.append(b);}plan.append(row);}
 const sizes=el('div',undefined,'buttons');for(const n of [5,10,20,30]){const b=button(n+'枚',()=>{limit=n;draw();});b.dataset.size=String(n);b.setAttribute('aria-pressed',String(limit===n));sizes.append(b);}plan.append(sizes);
 const cards=selectStudyCards(pool.reference,state||newState(grade),{field,mode:state?mode:'free',limit,exclude:[...sessionSeen],groups:pool.specialGroups});
 const launch=button(cards.length?cards.length+'枚を始める':'この条件のカードはありません',()=>start(cards),'learn-action');launch.dataset.start='';launch.disabled=!cards.length;plan.append(launch);
 if(sessionSeen.size)plan.append(button('今回確認したカードも対象に戻す',()=>{sessionSeen.clear();draw();}));
 host.append(choose,plan);
}
function returnToFinalReview(){
 draw();const t=host.querySelector('#final-review');if(!t)return;
 const d=t.querySelector('[data-mock-target-details]');if(d)d.open=true;
 const h=t.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
 t.scrollIntoView({block:'start'});
}
function question(){
 host.replaceChildren();const q=session[position];
 if(!q){const s=panel('確認を終えました');s.append(el('p',results.length+'枚を確認しました。'+(saved?'自己評価を更新しました。':'記録には反映していません。')));
  if(kind==='diagnostic')appendDiagnosticResult(s,diagnosticResult(pool,session,results));
  if(kind==='mock-review'||kind==='final-review'){s.append(el('p','練習検定の答案・参考点は変更しません。次の復習対象は最新の自己評価から再計算されます。','learn-note'));const back=button('検定の復習へ戻る',returnToFinalReview,'learn-action');back.dataset.mockReviewReturn='';s.append(back);}
  if(error)s.append(el('p',error,'error'));s.append(button('次の練習を選ぶ',draw,'learn-action'));host.append(s);focusHeading();return;}
 const s=panel(GRADE_LABELS[grade]+'｜'+(position+1)+' / '+session.length+'枚');s.classList.add('learn-review');
 s.append(el('p',FIELD_LABELS[q.field]+'｜'+({jmdict:'JMdict参照',kanjidic2:'KANJIDIC2参照','joyo-appendix':'常用漢字表付表',kanjipedia:'漢字ペディア参照'}[q.sourceEvidence]),'eyebrow'));
 if(q.field.startsWith('dict-'))s.append(el('p',q.word,'learn-glyph'));
 s.append(el('p',q.prompt));if(q.mode==='writing')s.append(el('p','紙に書いてから見本を見ましょう。','hint'));
 const answer=el('div',undefined,'learn-answer'),ratings=el('div',undefined,'learn-ratings');
 answer.hidden=true;ratings.hidden=true;answer.append(el('h3','見本'),el('strong',q.answer),el('p',q.explanation||''));
 const unicodeNote=upperUnicodeNote(q,grade);if(unicodeNote)answer.append(unicodeNote);
 const contextNote=readingContextNote(q,grade);if(contextNote)answer.append(contextNote);
 const idiomNote=idiomContextNote(q,grade);if(idiomNote)answer.append(idiomNote);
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
 s.append(reveal,answer,ratings,button('学習内容を選び直す',draw));host.append(s);focusHeading();
}
async function load(key){
 const token=++serial;grade=key;pool=null;mockSelection=null;state=null;error='';field='all';mode='recommended';sessionSeen.clear();settingsCache.delete(key);
 document.querySelector('[data-candidate-mock]').href='mock.html?grade='+key;draw();
 try{const loaded=await loadReferenceCandidate(key);if(token!==serial)return;pool=loaded;try{state=parseState(localStorage.getItem(storageKey(key)),key,pool.byId);}catch{error='保存済み記録を安全に読み込めないため、記録なしの確認だけ利用できます。既存記録は変更しません。';}}
 catch{if(token!==serial)return;error='教材を安全に読み込めませんでした。';}
 if(token===serial){draw();if(location.hash==='#final-review')host.querySelector('#final-review')?.scrollIntoView({block:'start'});if(location.hash==='#corrected-appendix')host.querySelector('#corrected-appendix')?.scrollIntoView({block:'start'});if(location.hash==='#upper-scope'){const target=host.querySelector('#upper-scope'),d=target?.querySelector('details');if(d)d.open=true;target?.scrollIntoView({block:'start'});}}
}
load(new URLSearchParams(location.search).get('grade')==='one'?'one':'pre1');
