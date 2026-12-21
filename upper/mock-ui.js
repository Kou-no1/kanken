// 受検中は見本を表示せず、提出後に自己採点して独立した履歴を保存する。
import {readingContextNote} from './upper-reading-context.js';
import {idiomContextNote} from './upper-idiom-context.js';
import {appendixMockNotice} from './upper-appendix-review.js';
// 受検中は見本をDOMへ挿入しない。提出後に自己採点し、通常学習と独立した履歴を保存する。
import {GRADE_LABELS} from './learn-state.js';
import {mockAnalysisPanel} from './mock-analysis-view.js';
import {SECTIONS,LIMIT,HISTORY_LIMIT,mockKey,parseBook,startMock,remaining,expireMock,submitMock,setResponse,moveMock,markMock,resultFor,completeMock,attempted,sectionAt} from './mock-model.js';
export function startMockUI(loadPool){
const host=document.querySelector('#mock'),el=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e;};
const btn=(text,action,cls)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',action);return b;};
const panel=title=>{const s=el('section',undefined,'panel');s.append(el('h2',title));return s;};
let grade='pre1',pool=null,book=null,raw=null,error='',serial=0,timer=null,screen='home',selectedHistory=null,confirming=false;
const stopTimer=()=>{if(timer!==null){clearInterval(timer);timer=null;}};
function action(label,key,fn,cls){const b=btn(label,fn,cls);b.dataset.mockAction=key;return b;}
function status(text){error=text;const p=document.querySelector('#mock-status');if(p)p.textContent=text;}
// 提出後の自己採点と履歴の復習で、同じ補足・参照先を表示する。
function appendAnswerNotes(answer,q){
 const contextNote=readingContextNote(q,grade);if(contextNote)answer.append(contextNote);
 const idiomNote=idiomContextNote(q,grade);if(idiomNote)answer.append(idiomNote);
 if(pool.specialNotes?.has(q.id))answer.append(el('p',pool.specialNotes.get(q.id)));
 if(q.referenceUrl){const link=el('a','参照先（漢字ペディア）');link.href=q.referenceUrl;link.target='_blank';link.rel='noopener noreferrer';answer.append(link);}
}
function write(next){
 try{
  const key=mockKey(grade);
  if(localStorage.getItem(key)!==raw)throw Error('別タブ更新');
  const value=JSON.stringify(next);
  localStorage.setItem(key,value);raw=value;book=next;error='';const p=document.querySelector('#mock-status');if(p)p.textContent='';return true;
 }catch(e){status('保存できません。別タブでの変更や保存容量を確認してください。既存記録は上書きしていません。');return false;}
}
function guarded(fn,redraw=true){try{const next=fn();if(write(next)&&redraw)draw();}catch(e){status(e.message||'操作を完了できませんでした。');}}
function gradePicker(){const s=panel('学習する級'),g=el('div',undefined,'mock-grid');for(const key of ['pre1','one']){const b=action(GRADE_LABELS[key],'grade-'+key,()=>load(key));b.setAttribute('aria-pressed',String(grade===key));g.append(b);}s.append(g);return s;}
function stats(items){const g=el('div',undefined,'mock-stats');for(const [label,value] of items){const c=el('div');c.append(el('strong',String(value)),el('span',label));g.append(c);}return g;}
function home(){
 host.append(gradePicker());
 const s=panel(GRADE_LABELS[grade]+'｜練習検定');
 if(!pool||!book){s.append(el('p',error||'教材・履歴を確認しています。','learn-note'));if(error)s.append(action('再読み込み','reload',()=>load(grade)));host.append(s);return;}
 s.append(stats([['制限時間','60分'],['問題数','100問'],['参考換算','200点'],['保存済み履歴',book.history.length+'回']]));
 s.append(el('p','出典付きの自己確認カードから出題する独自構成です。対義・類義、故事、誤字訂正、古典文章などの公式大問を完全再現していません。1問2点の参考換算で、公式配点・合否・合格予測は表示しません。','learn-note'));
 const list=el('ul');for(const x of SECTIONS)list.append(el('li',x.label+'：'+x.count+'問'));s.append(list,el('p','答案は文字入力、または紙に書いて「紙に記入」を選択。提出前は見本を表示しません。時間はページを閉じている間も進みます。提出後は見本を見て自己採点します。','hint'));
 if(book.active){s.append(el('p',book.active.phase==='taking'?'途中の検定があります。':'自己採点の途中です。','learn-note'),action('途中から再開','resume',()=>{screen='active';draw();},'learn-action'));}
 else {const start=action('60分の練習検定を始める','start',()=>{guarded(()=>startMock(book,pool,Date.now(),Math.random().toString(36).slice(2,12)),false);if(book.active){screen='active';draw();}},'learn-action');start.disabled=book.history.length>=HISTORY_LIMIT;s.append(start);if(start.disabled)s.append(el('p','保存上限に達したため、新規開始できません。履歴は自動削除しません。','learn-note'));}
 host.append(s);
 const h=panel('練習検定の履歴');
 if(!book.history.length)h.append(el('p','まだ完了した検定はありません。'));
 else{
  const graph=el('div',undefined,'mock-chart');graph.append(el('p','直近最大10回の自己採点参考点（200点換算）','hint'));
  book.history.slice(-10).forEach(r=>{const score=resultFor(r).score,row=el('div',undefined,'mock-chart-row'),track=el('div',undefined,'mock-chart-track'),bar=el('span');bar.style.width=score/2+'%';track.append(bar);row.append(el('span','第'+(book.history.indexOf(r)+1)+'回'),track,el('strong',score+'点'));graph.append(row);});h.append(graph);
  const history=el('div',undefined,'mock-history');for(const r of [...book.history].reverse()){const n=book.history.indexOf(r)+1;const b=action('第'+n+'回　'+new Date(r.completedAt).toLocaleDateString('ja-JP')+'　'+resultFor(r).score+' / 200（参考）','history',()=>{selectedHistory=r.id;screen='result';draw();});history.append(b);}h.append(history);
 }
 host.append(h);
}
function currentResponse(r,id){return r.responses[id]||{text:'',paper:false,flag:false};}
function navigation(r){const s=el('details',undefined,'mock-detail');s.append(el('summary','問題一覧（✓ 解答あり・★ 見直し）'));const g=el('div',undefined,'mock-nav');r.ids.forEach((id,i)=>{const response=currentResponse(r,id),done=r.phase==='taking'?attempted(response):!attempted(response)||!!r.marks[id];const b=action((i+1)+(done?' ✓':'')+(response.flag?' ★':''),'jump-'+i,()=>guarded(()=>moveMock(book,i)));b.dataset.done=String(done);b.setAttribute('aria-pressed',String(i===r.position));g.append(b);});s.append(g);return s;}
function active(){
 const expired=expireMock(book,Date.now());if(expired!==book&&!write(expired)){host.append(el('p','時間切れですが提出状態を保存できません。再読み込みしてください。','error'));return;}
 const r=book.active;if(!r){screen='home';home();return;}
 const id=r.ids[r.position],q=pool.byId.get(id),response=currentResponse(r,id),result=resultFor(r),taking=r.phase==='taking';
 const s=panel(GRADE_LABELS[grade]+'｜'+(taking?'受検中':'自己採点'));
 s.append(stats([['問題',r.position+1+' / '+LIMIT],['解答済み',result.answered+' / '+LIMIT]]));
 if(taking){const clock=el('p',undefined,'mock-timer');clock.dataset.mockTimer='';clock.setAttribute('aria-label','残り時間');s.append(clock);const update=()=>{const n=remaining(r,Date.now());clock.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');if(n===0){stopTimer();draw();}};update();if(remaining(r,Date.now())>0)timer=setInterval(update,250);}
 else s.append(el('p','見本と比較し、自分で判断してください。字体や別解を機械で判定しません。未解答は別に集計します。','learn-note'),el('p','未採点 '+result.pending+'問'));
 s.append(el('p',sectionAt(r.position).label,'eyebrow'),el('p',q.prompt,'mock-prompt'));
 if(taking){
  const input=el('input',undefined,'mock-input');input.type='text';input.maxLength=120;input.value=response.text;input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label','解答');input.dataset.mockAnswer='';
  const paper=el('input');paper.type='checkbox';paper.checked=response.paper;paper.dataset.mockPaper='';
  const flag=el('input');flag.type='checkbox';flag.checked=response.flag;flag.dataset.mockFlag='';
  const wrap=(c,t)=>{const label=el('label',undefined,'mock-check');label.append(c,el('span',t));return label;};
  const save=()=>guarded(()=>setResponse(book,id,{text:input.value,paper:paper.checked,flag:flag.checked},Date.now()),false);
  input.addEventListener('input',save);paper.addEventListener('change',save);flag.addEventListener('change',save);
  s.append(el('p',q.mode==='writing'?'漢字を書きましょう。紙での書き取りも可能です。':'読みを記入しましょう。','hint'),input,wrap(paper,'紙に解答を書いた'),wrap(flag,'あとで見直す'));
 }else{
  const answer=el('div',undefined,'learn-answer');answer.append(el('h3','自分の答案'),el('p',response.text|| (response.paper?'紙に記入':'未解答')),el('h3','見本'),el('strong',q.answer),el('p',q.explanation||''));
  appendAnswerNotes(answer,q);
  s.append(answer);
  if(attempted(response)){const g=el('div',undefined,'mock-grid');for(const [mark,label] of [['good','合っていた'],['again','違った・要復習']]){const b=action(label,'mark-'+mark,()=>guarded(()=>{const next=markMock(book,id,mark);const j=next.active.ids.findIndex((x,i)=>i>r.position&&attempted(next.active.responses[x])&&!next.active.marks[x]);return j>=0?moveMock(next,j):next;}));b.setAttribute('aria-pressed',String(r.marks[id]===mark));g.append(b);}s.append(g);}
  else s.append(el('p','未解答として集計します。','learn-note'));
 }
 const nav=el('div',undefined,'mock-grid'),prev=action('前の問題','prev',()=>guarded(()=>moveMock(book,r.position-1))),next=action('次の問題','next',()=>guarded(()=>moveMock(book,r.position+1)));prev.disabled=r.position===0;next.disabled=r.position===LIMIT-1;nav.append(prev,next);s.append(nav,navigation(r));
 if(taking){
  if(confirming){s.append(el('p','解答済み '+result.answered+'問・未解答 '+result.blank+'問。提出すると答案の編集はできません。','learn-note'),action('提出して自己採点へ','confirm-submit',()=>{confirming=false;guarded(()=>submitMock(book,Date.now()));},'learn-action'),action('受検に戻る','cancel-submit',()=>{confirming=false;draw();}));}
  else s.append(action('提出する','submit',()=>{confirming=true;draw();}));
 }else {const finish=action('自己採点を完了して結果を見る','complete',()=>{const runId=r.id;guarded(()=>completeMock(book,Date.now()),false);if(!book.active){selectedHistory=runId;screen='result';draw();}},'learn-action');finish.disabled=result.pending>0;s.append(finish);}
 s.append(action('学習室メニューへ（保存して中断）','home',()=>{confirming=false;screen='home';draw();}));host.append(s);
}
function resultScreen(){
 const r=book.history.find(x=>x.id===selectedHistory);if(!r){screen='home';home();return;}
 const result=resultFor(r),s=panel(GRADE_LABELS[grade]+'｜自己採点結果');
 s.append(stats([['参考換算点',result.score+' / 200'],['合っていた',result.good+'問'],['要復習',result.again+'問'],['未解答',result.blank+'問']]),el('p','100問を1問2点で換算した自己採点の参考値。公式の採点・合否とは無関係です。','learn-note'));
 const correction=appendixMockNotice(pool,grade,r);if(correction)s.append(correction);
 s.append(mockAnalysisPanel(book,r.id));
 const review=el('details',undefined,'mock-detail');review.dataset.mockReview='';review.append(el('summary','要復習・未解答 '+(result.again+result.blank)+'問の解説を見る'));
 r.ids.forEach((id,i)=>{
  if(r.marks[id]==='good')return;
  const q=pool.byId.get(id),c=el('article',undefined,'learn-answer');c.dataset.mockReviewId=id;
  c.append(el('h3','第'+(i+1)+'問｜'+(attempted(r.responses[id])?'要復習':'未解答')),el('p',q.prompt),el('p','自分の答案：'+(r.responses[id]?.text||(r.responses[id]?.paper?'紙に記入':'未解答'))),el('strong',q.answer),el('p',q.explanation||''));
  appendAnswerNotes(c,q);review.append(c);
 });
 const retry=el('a','学習室で練習検定の未解消問題を復習','mock-final-link');retry.href='learn.html?grade='+grade+'#final-review';retry.dataset.mockFinal='';s.append(review,retry,action('検定メニューへ','home',()=>{screen='home';draw();},'learn-action'));host.append(s);
}
function draw(){
 stopTimer();host.replaceChildren();const p=el('p',error,'error');p.id='mock-status';p.setAttribute('role','status');host.append(p);
 if(screen==='active'&&pool&&book)active();else if(screen==='result'&&pool&&book)resultScreen();else home();
}
async function load(key){
 const token=++serial;grade=key;const exam=document.querySelector('[data-exam]');if(exam)exam.href='exam.html?grade='+grade;const back=document.querySelector('[data-back-to-learn]');if(back)back.href='learn.html?grade='+grade;const guide=document.querySelector('[data-guide-scope]');if(guide)guide.href='learn.html?grade='+grade+'#upper-scope';pool=null;book=null;raw=null;error='';screen='home';confirming=false;selectedHistory=null;draw();
 try{const loaded=await loadPool(key);if(token!==serial)return;pool=loaded;
  raw=localStorage.getItem(mockKey(key));book=parseBook(raw,key,pool);
 }catch(e){if(token!==serial)return;book=null;error='教材または履歴を安全に読み込めません。既存記録は変更していません。';}
 if(token===serial)draw();
}
load(new URLSearchParams(location.search).get('grade')==='one'?'one':'pre1');
}
