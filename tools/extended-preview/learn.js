// 出典付きカードの自己評価・級別の復習計画。
import {upperUnicodeNote} from './upper-unicode-note.js';
import {readingContextNote,readingContextPanel} from './upper-reading-context.js';
import {idiomContextNote,idiomContextPanel} from './upper-idiom-context.js';
// 出典付きカードの自己評価・級別の復習計画。通常アプリの保存キーは使わない。
import {appendixReviewPanel} from './upper-appendix-review.js';
// 出典付きカードの自己評価・級別の復習計画。通常アプリの保存キーは使わない。
import {GRADE_LABELS,FIELD_LABELS,storageKey,buildStudyPool,parseState,newState,studyMetrics,selectStudyCards,matchesStudyField,rateStudyCard} from './learn-model.js';
import {diagnosticPanel,appendDiagnosticResult} from './diagnostic-view.js';
import {diagnosticResult} from './diagnostic-model.js';
import {finalReviewPanel} from './final-review-view.js';
import {wordJourneyPanel} from './word-journey-view.js';
import {studyPaperPanel} from './study-paper-view.js';
import {studyBookletPanel} from './study-booklet-view.js';
import {pocketCardPanel} from './pocket-card-view.js';
import {yojiStudioPanel} from './yoji-studio-view.js';
import {studyPackPanel} from './study-pack-view.js';
import {upperHomePanel} from './upper-home-view.js';
import {upperProgressPanel} from './upper-progress-view.js';
import {makeStoryAtlas} from './story-atlas-model.js';
import {storyAtlasPanel} from './story-atlas-view.js';
import {correctionCompare,glyphFinder} from './character-compare-view.js';
let storyAtlas=null;
const host=document.querySelector('#learning'),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,action,cls)=>{const e=el('button',label,cls);e.type='button';e.addEventListener('click',action);return e;};
const cache=new Map(),get=path=>{if(!cache.has(path))cache.set(path,fetch('data/'+path).then(r=>{if(!r.ok)throw Error('資料取得失敗');return r.json();}).catch(e=>{cache.delete(path);throw e;}));return cache.get(path);};
const optionalYoji=grade=>fetch('data/yoji-'+grade+'.json').then(r=>{if(r.status===404)return null;if(!r.ok)throw Error('四字熟語資料取得失敗');return r.json();});
const optionalSpecial=grade=>fetch('data/special-'+grade+'.json').then(r=>{if(r.status===404)return null;if(!r.ok)throw Error('特殊読み資料取得失敗');return r.json();});
const optionalRelations=grade=>fetch('data/relations-'+grade+'.json').then(r=>{if(r.status===404)return null;if(!r.ok)throw Error('語彙関係資料取得失敗');return r.json();});
const optionalCorrection=grade=>fetch('data/correction-'+grade+'.json').then(r=>{if(r.status===404)return null;if(!r.ok)throw Error('誤字訂正資料取得失敗');return r.json();});
const optionalKun=grade=>fetch('data/samekun-'+grade+'.json').then(r=>{if(r.status===404)return null;if(!r.ok)throw Error('同訓異字資料取得失敗');return r.json();});
let grade='pre1',pool=null,state=null,error='',serial=0,field='all',mode='recommended',limit=10,draft=false,session=[],position=0,revealed=false,results=[],sessionSeen=new Set(),saved=true;
let sessionKind='normal',mockSelection=null;const settingsCache=new Map();
function startSession(cards,kind='normal'){if(!cards.length)return;session=cards;sessionKind=kind;position=0;revealed=false;results=[];saved=!!state&&!draft&&kind!=='word-journey';question();}
const modes={recommended:['今日のおすすめ','期限が来た復習 → 未確認のカード'],review:['復習だけ','確認の期限が来たカード'],new:['新しいカード','まだ自己確認していないカード'],free:['自由に確認','確認済みも含めて学ぶ']};
const number=n=>n.toLocaleString('ja-JP');
function panel(title){const s=el('section',undefined,'panel'),h=el('h2',title);s.append(h);return s;}
function chooseButton(title,sub,selected,fn){
 const b=btn('',fn,'learn-choice');b.setAttribute('aria-pressed',String(selected));b.append(el('strong',title),el('small',sub));return b;
}
function focusHeading(){const h=host.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}
function gradePicker(){
 const s=panel('1. 学習する級を選ぶ'),grid=el('div',undefined,'learn-grid');
 for(const key of ['pre1','one']){
  const b=chooseButton(GRADE_LABELS[key],key==='pre1'?'約3,000字の検定｜準1級側の候補':'約6,000字の検定｜1級側の候補（準1級は別に練習）',grade===key,()=>load(key));b.dataset.grade=key;grid.append(b);
 }
 s.append(grid);return s;
}
function draw(){
 host.replaceChildren(gradePicker());
 if(!pool){const s=panel('教材の読み込み');s.append(el('p',error||'教材を確認しています。'));if(error)s.append(btn('再試行',()=>load(grade)));host.append(s);return;}
 const progress=()=>upperProgressPanel({pool,grade,state,onStart:(cards,type)=>{draft=false;field='all';mode=type==='goal'?'recommended':'review';sessionSeen.clear();startSession(cards);},onPlan:()=>{const t=host.querySelector('[data-diagnostic]');t?.scrollIntoView({block:'start'});t?.querySelector('[data-plan-date]')?.focus();}});
 if(!draft)host.append(upperHomePanel({pool,grade,state,host,onStart:(cards,nextMode)=>{draft=false;field='all';mode=nextMode;limit=10;sessionSeen.clear();startSession(cards);}}),appendixReviewPanel({pool,grade,state,onStart:cards=>{draft=false;field='all';mode='free';sessionSeen.clear();startSession(cards,'appendix-review');}}),readingContextPanel({pool,grade,onStart:cards=>{draft=false;field='all';mode='free';sessionSeen.clear();startSession(cards,'reading-context');}}),idiomContextPanel({pool,grade,onStart:cards=>{draft=false;field='all';mode='free';sessionSeen.clear();startSession(cards,'idiom-context');}}),progress(),studyPackPanel({pool,grade,state,host}));
 const meta=panel(GRADE_LABELS[grade]+'の学習状況'),metrics=studyMetrics(pool.reference,state||newState(grade),Date.now()),grid=el('div',undefined,'learn-metrics');
 for(const [label,n] of [['出典付きカード',metrics.total],['自己確認済み',metrics.seen],['今日の復習',metrics.due],['未確認',metrics.newCount]]){const c=el('div');c.append(el('strong',!state&&label!=='出典付きカード'?'—':number(n)),el('span',label));grid.append(c);}
 meta.append(grid,el('p','候補親字 '+number(pool.parentRows)+'件・辞書照合 '+number(pool.matched)+'件・未解決字形 '+number(pool.unresolved)+'件。公式の対象字数とは異なります。','learn-note'));
 if(pool.vocabulary)meta.append(el('p','新しい辞書語彙：'+number(pool.vocabulary.words)+'語／一字書き取り '+number(pool.vocabulary.writing)+'枚。候補字の語彙収録 '+number(pool.vocabulary.covered)+' / '+number(pool.vocabulary.focusTotal)+'字。','learn-note'));
 if(pool.yoji)meta.append(el('p','四字熟語：'+number(pool.yoji.words)+'語／一字書き取り '+number(pool.yoji.writing)+'枚。辞書参照・語義と出題級は未確認。','learn-note'));
 else meta.append(el('p','四字熟語の辞書参照教材は生成・検証中です。','learn-note'));
 if(pool.yojiContext)meta.append(el('p','意味・逆引き・用例：'+number(pool.yojiContext.words)+'語、'+number(pool.yojiContext.cards)+'枚（独自編集・校閲前）。','learn-note'));
 if(pool.yojiDeep)meta.append(el('p','使い分け '+number(pool.yojiDeep.pairs)+'組、構成 '+number(pool.yojiDeep.structures)+'語、故事 '+number(pool.yojiDeep.stories)+'語（校閲前）。','learn-note'));
 if(pool.special)meta.append(el('p','義訓・熟字訓 '+number(pool.special.gikun)+'語／当て字 '+number(pool.special.ateji)+'語（辞書タグ）。既存カード '+number(pool.special.reused)+'枚を共用。','learn-note'));
 if(pool.kokuji)meta.append(el('p','国字 '+number(pool.kokuji.characters)+'字／読み書き '+number(pool.kokuji.cards)+'枚。','learn-note'));
 if(pool.relations)meta.append(el('p','対義・対照 '+number(pool.relations.ant)+'組／類義 '+number(pool.relations.syn)+'組／同音異義 '+number(pool.relations.hom)+'組、計 '+number(pool.relations.cards)+'枚（校閲前）。','learn-note'));
 if(pool.passages)meta.append(el('p','文章教材 '+number(pool.passages.passages)+'篇／読み・書き取り '+number(pool.passages.words)+'語／計 '+number(pool.passages.cards)+'枚（独自短文・校閲前）。','learn-note'));
 if(pool.corrections)meta.append(el('p','誤字訂正 '+number(pool.corrections.words)+'語（校閲前）。','learn-note'));
 if(pool.glyphStudy)meta.append(el('p','字体関係の比較 '+number(pool.glyphStudy.pairs)+'組（資料照合済み・許容字体は未確認）。','learn-note'));
 if(pool.samekun)meta.append(el('p','同訓異字 '+number(pool.samekun.pairs)+'組／'+number(pool.samekun.cards)+'枚（校閲前）。','learn-note'));
 if(pool.geo)meta.append(el('p','地名・国名の当て字 '+number(pool.geo.words)+'語。既存の辞書カードを共用（旧称・歴史的表記を含む）。','learn-note'));
 if(pool.classics)meta.append(el('p','古典原文 '+number(pool.classics.classical)+'節／故事・諺 '+number(pool.classics.proverbs)+'語／'+number(pool.classics.cards)+'枚（独自解説は校閲前）。','learn-note'));
 if(pool.formatExtra)meta.append(el('p','大問別の追加教材 '+number(pool.formatExtra.cards)+'枚（表外読み・音訓対・共通漢字・語選択、校閲前）。','learn-note'));
 if(pool.formatReserve)meta.append(el('p','大問別の補強教材 '+number(pool.formatReserve.cards)+'枚（既存の固定辞書照合・独自編集、校閲前）。','learn-note'));
 if(pool.formatLiteracy?.cards)meta.append(el('p','表外読み・故事の補強 '+number(pool.formatLiteracy.cards)+'枚（固定辞書・常用漢字表・既存典拠、独自編集・校閲前）。','learn-note'));
 if(pool.formatCompletion)meta.append(el('p','文章題の補充 '+number(pool.formatCompletion.passages)+'篇／故事・成語・諺 '+number(pool.formatCompletion.stories)+'語／'+number(pool.formatCompletion.cards)+'枚（校閲前）。','learn-note'));
 if(pool.formatCompletion)meta.append(el('p','難読語の意味・逆引き '+number(pool.formatCompletion.passages)+'語、読み・書き取りと合わせて学べます（校閲前）。','learn-note'));
 if(error)meta.append(el('p',error,'error'));
 if(state){const p=el('progress',undefined,'learn-progress');p.max=metrics.total;p.value=metrics.seen;p.setAttribute('aria-label','自己確認したカード');meta.append(p);}
 host.append(meta);
 if(!draft){
  const begin=(cards,kind,selection)=>{draft=false;field='all';sessionSeen.clear();if(kind==='mock-review')mockSelection=selection||null;startSession(cards,kind);};
  const finalPanel=()=>finalReviewPanel({grade,pool,state,onStart:begin,targetSelection:mockSelection});
  host.append(diagnosticPanel({grade,pool,state,settingsCache,onStart:begin,onSettingsSaved:()=>{host.querySelector('#final-review')?.replaceWith(finalPanel());host.querySelector('[data-upper-progress]')?.replaceWith(progress());}}),finalPanel());
  host.append(wordJourneyPanel({pool,grade,onStart:row=>{draft=false;field='all';startSession(row.steps.map(s=>s.card),'word-journey');}}));
  host.append(yojiStudioPanel({pool,grade,onStart:cards=>{draft=false;field='all';startSession(cards,'word-journey');}}));
  host.append(studyPaperPanel({pool,grade,state}));
  host.append(studyBookletPanel({pool,grade}));
  host.append(pocketCardPanel({pool,grade,state}));
 }
 const s=panel('2. 学習内容を選ぶ');s.dataset.homeFields='';
 s.append(el('p','出典付きカードはKANJIDIC2・JMdict・常用漢字表付表の参照です。読みが複数ある語はすべての掲載読みを示します。書き取りは一字穴埋めの見本確認です。個々の級の出題範囲・許容字体は未確認。自己評価は合否・正答率ではありません。','hint'));
 if(pool.yojiContext&&!draft){const quick=btn('四字熟語の意味・用例を学ぶ（校閲前）',()=>{draft=true;field='yoji-meaning';mode='free';sessionSeen.clear();draw();host.querySelector('[data-field="yoji-meaning"]')?.focus();},'learn-action');quick.dataset.yojiContext='';s.append(quick);}
 if(pool.relations&&!draft){
  s.append(el('h3','似た言葉・反対の言葉を比べる'),el('p','意味の違いと使われる場面を学びます。独自教材・校閲前。類義語の別解は排除しません。','hint'));
  const compare=el('div',undefined,'learn-grid');
  for(const [key,label,hint] of [['rel-ant','対義・対照語','反対の意味や状態を比較'],['rel-syn','類義語','似た意味と使い分けを比較'],['rel-hom','同音異義語','同じ読みを文脈から選ぶ'],['rel-context','文脈で使い分け','読みのヒントから語を思い出す']]){
   const count=pool.drafts.filter(card=>card.field===key).length;if(!count)continue;
   const quick=chooseButton(label,hint+'・'+number(count)+'枚',false,()=>{draft=true;field=key;mode='free';sessionSeen.clear();draw();host.querySelector('[data-field="'+key+'"]')?.focus();});
   quick.dataset.relationField=key;if(key==='rel-hom')quick.dataset.relations='';compare.append(quick);
  }
  s.append(compare);
 }
 if(pool.formatCompletion&&!draft){const quick=btn('難読語の意味を学ぶ（校閲前）',()=>{draft=true;field='voc-meaning';mode='free';sessionSeen.clear();draw();host.querySelector('[data-field="voc-meaning"]')?.focus();},'learn-action');quick.dataset.vocabMeaning='';s.append(quick);}
 if(pool.passages&&!draft){const quick=btn('文章語・故事成語を文章で学ぶ（校閲前）',()=>{draft=true;field='passage-read';mode='free';sessionSeen.clear();draw();host.querySelector('[data-field="passage-read"]')?.focus();},'learn-action');quick.dataset.passages='';s.append(quick);}
 if(!draft){for(const [key,label,available] of [['correction','誤字訂正を練習する（校閲前）',pool.corrections],['glyph-compare','旧字体・字体を比較する（許容未確認）',pool.glyphStudy]]){if(!available)continue;const quick=btn(label,()=>{draft=true;field=key;mode='free';sessionSeen.clear();draw();host.querySelector('[data-field="'+key+'"]')?.focus();},'learn-action');quick.dataset.quality=key;s.append(quick);}}
 if(pool.glyphStudy&&!draft)s.append(glyphFinder({pool,grade,onStart:cards=>{draft=true;field='glyph-compare';mode='free';sessionSeen.clear();startSession(cards);}}));
 if(pool.samekun&&!draft){const quick=btn('同訓異字を学ぶ（校閲前）',()=>{draft=true;field='rel-kun';mode='free';sessionSeen.clear();draw();host.querySelector('[data-field="rel-kun"]')?.focus();},'learn-action');quick.dataset.samekun='';s.append(quick);}
 if(pool.classics&&!draft){
  s.append(el('h3','古典・故事成語を深く学ぶ'),el('p','底本付き原文と典拠を確認しながら学びます。現代語の説明・故事の要約は独自編集、校閲前です。','hint'));
  const classicGrid=el('div',undefined,'learn-grid');
  for(const [key,label,hint] of [['classic-read','古典原文の読み','本文中の漢字・語を読む'],['classic-write','古典原文の書き取り','底本の表記を思い出す'],['classic-meaning','古典原文の現代語理解','情景や筆者の考えを理解する'],['story-read','故事成語の読み','難しい熟語・慣用表現を読む'],['story-origin','故事成語の由来','故事と意味をつなぐ'],['story-write','故事成語の書き取り','読みと文脈から漢字を思い出す']]){
   const count=pool.drafts.filter(card=>card.field===key).length;if(!count)continue;
   const quick=chooseButton(label,hint+'・'+number(count)+'枚',false,()=>{draft=true;field=key;mode='free';sessionSeen.clear();draw();host.querySelector('[data-field="'+key+'"]')?.focus();});quick.dataset.classics=key;classicGrid.append(quick);
  }
  s.append(classicGrid);if(storyAtlas)s.append(storyAtlasPanel(storyAtlas));
 }
 const toggle=btn(draft?'出典付きカードに戻る':'校閲前の独自問題も確認する',()=>{draft=!draft;field='all';mode=draft?'free':'recommended';sessionSeen.clear();draw();});toggle.dataset.draft='';toggle.setAttribute('aria-pressed',String(draft));s.append(toggle);
 if(draft)s.append(el('p','校閲前の問題 '+number(pool.drafts.length)+'件。正答・別解・級別範囲は確認中です。このモードでは評価を保存しません。','learn-note learn-draft'));
 else if(!state)s.append(el('p','記録を安全に読み込めないため、出典付きカードは記録なしの確認に限ります。既存記録は上書きしません。','error'));
 const available=draft?pool.drafts:pool.reference,fields=el('div',undefined,'learn-grid');
 for(const key of ['all',...Object.keys(FIELD_LABELS).filter(k=>available.some(q=>matchesStudyField(q,k,pool.specialGroups)))]){
  const n=available.filter(q=>matchesStudyField(q,key,pool.specialGroups)).length,b=chooseButton(key==='all'?'すべての分野':FIELD_LABELS[key],number(n)+'枚',field===key,()=>{field=key;sessionSeen.clear();draw();host.querySelector('[data-field="'+key+'"]')?.focus();});b.dataset.field=key;fields.append(b);
 }
 s.append(fields);
 const plan=panel('3. 今日の練習');
 if(!draft&&state){const grid=el('div',undefined,'learn-grid');for(const [key,[title,sub]] of Object.entries(modes)){const b=chooseButton(title,sub,mode===key,()=>{mode=key;sessionSeen.clear();draw();host.querySelector('[data-mode="'+key+'"]')?.focus();});b.dataset.mode=key;grid.append(b);}plan.append(grid);}
 const sizes=el('div',undefined,'buttons');for(const n of [5,10,20,30]){const b=btn(n+'枚',()=>{limit=n;draw();host.querySelector('[data-size="'+n+'"]')?.focus();});b.dataset.size=n;b.setAttribute('aria-pressed',String(n===limit));sizes.append(b);}plan.append(sizes);
 const options={field,mode:draft||!state?'free':mode,limit,now:Date.now(),exclude:[...sessionSeen],groups:pool.specialGroups},next=selectStudyCards(available,state||newState(grade),options);
 const start=btn(next.length?next.length+'枚を始める':'この条件ではカードがありません',()=>startSession(next),'learn-action');start.dataset.start='';start.disabled=!next.length;plan.append(start);
 if(sessionSeen.size)plan.append(btn('今回確認したカードも対象に戻す',()=>{sessionSeen.clear();draw();}));
 if(!next.length)plan.append(el('p','復習の期限・分野を変えるか、自由に確認を選んでください。','hint'));
 host.append(s,plan);
}
function returnToFinalReview(){
 draw();const t=host.querySelector('#final-review');if(!t)return;
 const d=t.querySelector('[data-mock-target-details]');if(d)d.open=true;
 const h=t.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
 t.scrollIntoView({block:'start'});
}
function question(){
 const q=session[position];
 host.replaceChildren();
 if(!q){
  const s=panel('確認を終えました');
  s.append(el('p',results.length+'枚の見本を確認しました。'+(draft||!saved?'このセットは記録に反映していません。':'自己評価の記録を更新しました。')));
  if(!draft&&saved)s.append(el('p','思い出せた '+results.filter(x=>x==='good').length+'枚・もう一度 '+results.filter(x=>x==='again').length+'枚。合否判定ではありません。'));
  if(sessionKind==='word-journey')s.append(el('p','一つの語の読み・書き・意味や用例を確認しました。校閲前教材を含むため、今回の学習は記録しません。','learn-note'));
  if(sessionKind==='diagnostic')appendDiagnosticResult(s,diagnosticResult(pool,session,results));
  if(sessionKind==='mock-review'||sessionKind==='final-review')s.append(el('p','練習検定の答案・参考点は変更しません。次の直前対策は最新の自己評価から再計算されます。','learn-note'));
  if(sessionKind==='mock-review'||sessionKind==='final-review'){const back=btn('検定の復習へ戻る',returnToFinalReview,'learn-action');back.dataset.mockReviewReturn='';s.append(back);}
  if(error)s.append(el('p',error,'error'));
  s.append(btn('次の練習を選ぶ',draw,'learn-action'));host.append(s);focusHeading();return;
 }
 const s=panel(GRADE_LABELS[grade]+'｜'+(position+1)+' / '+session.length+'枚');s.classList.add('learn-review');
 if(sessionKind==='word-journey')s.append(el('p','関連学習｜同じ語を段階的に確認します。記録・採点は行いません。','learn-note'));
 s.append(el('p',(field!=='all'&&pool.specialGroups.has(field)?FIELD_LABELS[field]:FIELD_LABELS[q.field])+'｜'+(q.reviewStatus==='dictionary-matched'?'辞書参照':q.sourceEvidence==='jmdict'?'JMdict参照':q.sourceEvidence==='kanjipedia'?'漢字ペディア参照':q.reviewStatus==='source-matched'?'常用漢字表付表':q.sourceEvidence==='glyph-reference'?'常用漢字表参照・許容未確認':q.sourceEvidence==='editorial-draft'?'独自編集・意味と用例は校閲前':'校閲前・独自問題'),'eyebrow'));
 if(q.field.startsWith('dict-')||q.glyphQuestion)s.append(el('p',q.glyphQuestion||q.word,'learn-glyph'));
 if(q.passage){
  const block=el('div',undefined,'learn-passage');block.append(el('h3',q.passageTitle),el('p',q.passageKind==='format-story'?'故事・成語・諺の独自例文':q.passageKind==='format-extra'?'表外読みの独自例文':q.passageKind==='classical-original'?'底本付き古典原文（抜粋）':q.passageKind==='correction'?'一文字を意図的に置換した独自例文':q.passageKind==='idiom'?'故事・四字熟語を使った独自短文':'文章語を使った独自短文','learn-note'));
  if(q.classicSource)block.append(el('p',q.classicSource.author+'｜'+q.classicSource.edition+'｜'+q.classicSource.locator,'hint'));
  const line=el('p',undefined,'learn-passage-text');line.append(document.createTextNode(q.passage.before));if(q.passage.focus)line.append(el('mark',q.passage.focus,'learn-passage-target'));line.append(document.createTextNode(q.passage.after));block.append(line);s.append(block);
 }
 const prompt=el('p',q.prompt);prompt.style.whiteSpace='pre-wrap';s.append(prompt);
 if(q.mode==='writing')s.append(el('p','紙に書いてから見本を見ましょう。','hint'));
 const choiceGroup=el('div',undefined,'learn-grid');let selectedChoice=null;const feedback=el('p',undefined,'learn-note');
 const answer=el('div',undefined,'learn-answer');answer.hidden=!revealed;answer.append(el('h3','見本'),el('strong',q.answer),el('p',q.explanation||''));
 if(q.field==='correction'&&q.passageKind==='correction')answer.append(correctionCompare(q,grade));
 if(q.glyphPair){const comparison=el('div',undefined,'glyph-study-pair');for(const [label,char,cp] of [['康熙字典体',q.glyphPair.old,q.glyphPair.oldCodepoint],['通用字体',q.glyphPair.parent,q.glyphPair.parentCodepoint]]){const tile=el('div');tile.append(el('span',label),el('p',char,'learn-glyph'),el('small',cp));comparison.append(tile);}answer.append(comparison);const source=el('a','常用漢字表（文化庁）');source.href=q.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';answer.append(source);}
 if(q.classicSource){const s=q.classicSource,link=el('a','底本・原文（Wikisource）');link.href=s.url;link.target='_blank';link.rel='noopener noreferrer';answer.append(el('p',s.modification+'　原典の著作権保護期間満了。翻刻・編集情報の帰属：Wikisource寄稿者（CC BY-SA 4.0）。','hint'),link);}
 if(q.completedPassage){answer.append(el('h3','見本の文章'),el('p',q.completedPassage,'learn-passage-text'));}
 if(pool.specialGroups.get('geo-name')?.has(q.id))answer.append(el('p','地名・国名の当て字として選んだ辞書表記です。旧称・歴史的表記を含み、現代の正式名称とは限りません。','learn-note'));
 const unicodeNote=upperUnicodeNote(q,grade);if(unicodeNote)answer.append(unicodeNote);
 const contextNote=readingContextNote(q,grade);if(contextNote)answer.append(contextNote);
 const idiomNote=idiomContextNote(q,grade);if(idiomNote)answer.append(idiomNote);
 if(pool.specialNotes.has(q.id))answer.append(el('p',pool.specialNotes.get(q.id),'learn-note'));
 if(q.sourceEvidence==='jmdict'&&q.word){const link=el('a','この語の辞書異表記を調べる（掲載がある場合）');link.href='spellings.html?'+new URLSearchParams({grade,q:q.word,exact:'1'}).toString();answer.append(link);}
 if(q.referenceUrl){const link=el('a','参照先（漢字ペディア）');link.href=q.referenceUrl;link.target='_blank';link.rel='noopener noreferrer';answer.append(link);}
 if(q.mode==='choice')answer.prepend(feedback);
 const ratings=el('div',undefined,'learn-ratings');ratings.hidden=!revealed;
 function advance(rating){
  if(!revealed)return;
  if(!draft&&saved&&state){
   try{
    // 別タブの記録を再読み込みしてから、対象カードだけを更新。
    const fresh=parseState(localStorage.getItem(storageKey(grade)),grade,pool.byId);
    const next=rateStudyCard(fresh,pool.byId,q.id,rating,Date.now());
    localStorage.setItem(storageKey(grade),JSON.stringify(next));state=next;
   }catch(e){saved=false;state=null;error='記録を保存できませんでした。このセットの以後の評価は保存しません。既存記録は消していません。';}
  }
  results.push(rating);if(sessionKind!=='word-journey')sessionSeen.add(q.id);position++;revealed=false;question();
 }
 if(draft||!saved)ratings.append(btn('見本を確認した',()=>advance('again'),'learn-action'));
 else ratings.append(btn('もう一度（復習へ）',()=>advance('again')),btn('思い出せた',()=>advance('good')));
 const reveal=btn(revealed?'見本を隠す':'見本と説明を見る',()=>{revealed=!revealed;answer.hidden=!revealed;ratings.hidden=!revealed;reveal.textContent=revealed?'見本を隠す':'見本と説明を見る';reveal.setAttribute('aria-expanded',String(revealed));},'learn-action');reveal.dataset.reveal='';reveal.setAttribute('aria-expanded',String(revealed));
 if(q.mode==='choice'){
  for(const option of q.options){const b=chooseButton(option,q.passage?'この答えを選ぶ':'この語を選ぶ',false,()=>{selectedChoice=option;for(const other of choiceGroup.children)other.setAttribute('aria-pressed',String(other===b));feedback.textContent='選択：'+selectedChoice+' ／ 編集案の想定例：'+q.answer;reveal.disabled=false;});choiceGroup.append(b);}
  reveal.disabled=true;s.append(choiceGroup,el('p','どちらかを選んでから見本を確認できます。正誤や成績は保存しません。','hint'));
 }
 s.append(reveal,answer,ratings,btn('学習内容を選び直す',draw));
 if(error)s.append(el('p',error,'error'));
 host.append(s);focusHeading();
}
async function load(key){
 const token=++serial;grade=key;pool=null;storyAtlas=null;mockSelection=null;state=null;error='';field='all';mode='recommended';draft=false;sessionSeen.clear();draw();
 try{
  const [index,dict,practice,summary,dictSummary,vocabulary,yoji,yojiContext,yojiDeep,special,kokuji,relations,passages,corrections,glyphAudit,samekun,geo,classics,formatExtra,formatCompletion]=await Promise.all([get(key+'.json'),get('dictionary-'+key+'.json'),get(key+'-practice.json'),get('summary.json'),get('dictionary-summary.json'),get('vocab-'+key+'.json'),optionalYoji(key),get('yoji-context-drafts.json'),get('yoji-deep-drafts.json'),optionalSpecial(key),get('kokuji-reference.json'),optionalRelations(key),get('passages-drafts.json'),optionalCorrection(key),get('glyph-audit.json'),optionalKun(key),get('geo-names.json'),get('classics-drafts.json'),get('format-extra-'+key+'.json'),get('format-completion-'+key+'.json')]);
  if(token!==serial)return;
  pool=buildStudyPool(key,{index,dict,practice,summary,dictSummary,vocabulary,yoji,yojiContext:yoji?yojiContext:null,yojiDeep:yoji?yojiDeep:null,special,kokuji,relations,passages:yoji?passages:null,corrections:yoji?corrections:null,glyphAudit,samekun,geo:special?geo:null,classics,formatExtra,formatCompletion});
  if(classics)storyAtlas=makeStoryAtlas(classics,yojiDeep,yojiContext,yoji,key,pool);
  try{state=parseState(localStorage.getItem(storageKey(key)),key,pool.byId);}catch(e){error='保存済み記録の版または構造を確認できません。記録を変更せず、確認のみ利用できます。';mode='free';}
 }catch(e){if(token!==serial)return;pool=null;error='教材を確認できませんでした。再読み込みしてください。';}
 if(token===serial){draw();if(location.hash==='#corrected-appendix')host.querySelector('#corrected-appendix')?.scrollIntoView({block:'start'});if(location.hash==='#final-review'){const section=host.querySelector('#final-review');if(section)section.scrollIntoView({block:'start'});}}
}
load(new URLSearchParams(location.search).get('grade')==='one'?'one':'pre1');
