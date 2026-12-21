import {roundNumber,rounds,examKey,buildExam,newAttempt,restore,score,submit} from './exam-model.js';
import {loadReferenceCandidate} from './upper-candidate-pool.js';
import {el,action} from './practice-ui.js';
import {labels,renderSheets} from './exam-print.js';

const grade=new URLSearchParams(location.search).get('grade')==='one'?'one':'pre1';
const app=document.querySelector('#app'),sheets=document.querySelector('#sheets');
const round=roundNumber(location.search),key=examKey(grade,round);
const other=document.querySelector('#switch');
other.textContent=(grade==='one'?'準1級':'1級')+'へ';
other.href='exam.html?grade='+(grade==='one'?'pre1':'one')+'&round='+round;
document.querySelector('#back').href='learn.html?grade='+grade;
document.querySelector('#practice').href='mock.html?grade='+grade;
let exam,state,raw=null,unavailable=false,started=false,printKind='questions';
const warning=el('p',null,'warning');
warning.setAttribute('role','status');
function disableSaving(){
 unavailable=true;
 warning.textContent='答案を保存できません。既存の記録を保護し、この画面だけで続けます。移動すると入力は失われます。';
}
function save(){
 if(unavailable)return;
 try{
  if(localStorage.getItem(key)!==raw){disableSaving();return;}
  const next=JSON.stringify(state);
  localStorage.setItem(key,next);raw=next;
 }catch{disableSaving();}
}
function expire(){
 if(state?.mode!=='taking'||Date.now()<state.end)return false;
 submit(exam,state);save();
 if(started)work();else home();
 return true;
}
function clock(){
 if(expire()||state?.mode!=='taking')return;
 const timer=document.querySelector('#time');
 if(!timer)return;
 const remaining=Math.ceil((state.end-Date.now())/1000);
 timer.textContent='残り '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
 timer.classList.toggle('urgent',remaining<=300);
}
function printMenu(){
 const panel=el('section',null,'panel');
 const grid=el('div',null,'action-grid');
 panel.append(el('h2','紙で受ける・PDFに保存'),el('p','A4縦・倍率100％・ヘッダーとフッターなしを推奨。解答用紙は記入用の白紙です。問題6枚、解答用紙2枚、赤字解答付き6枚。'),grid);
 for(const kind of ['set','questions','answers','key']){
  const b=action(labels[kind],()=>{
   if(kind==='key'&&state?.mode==='taking')return;
   printKind=kind;
   renderSheets(exam,kind,sheets);
   window.print();
  });
  b.dataset.print=kind;
  b.disabled=kind==='key'&&state?.mode==='taking';
  grid.append(b);
 }
 if(state?.mode==='taking')panel.append(el('p','受検中は印刷している間も時計が進みます。解答例は提出後に印刷できます。'));
 return panel;
}
function home(){
 started=false;
 const panel=el('section',null,'panel');
 const title=el('h2',exam.label+'　／　60分・130問・200点');
 const chooser=el('nav',null,'rounds');
 chooser.setAttribute('aria-label','模擬検定の回を選ぶ');
 for(const n of rounds){
  const a=el('a','第'+n+'回');a.href='exam.html?grade='+grade+'&round='+n;
  if(n===round)a.setAttribute('aria-current','page');
  try{
   const saved=JSON.parse(localStorage.getItem(examKey(grade,n)));
   const name={taking:saved?.end>Date.now()?'受検中':'採点待ち',marking:'採点中',result:'採点済'};
   if(saved&&name[saved.mode])a.append(el('small',name[saved.mode]));
  }catch{}
  chooser.append(a);
 }
 panel.append(title,chooser,el('p','2026年度第2回の大問別配点を参考にした独自の記述式模試です。問題文や一部の解答方法、縦書きの紙面は独自構成です。公式合否は判定しません。'));
 panel.append(el('p','端末で受ける場合は入力欄に記入します。制限時間になると自動提出し、解答例と見比べて自己採点できます。'));
 const row=el('div',null,'row');
 if(state){
  const b=action({taking:'受検を再開',marking:'自己採点を続ける',result:'結果を確認'}[state.mode],()=>{if(!expire())work();},'primary');
  b.dataset.resume='';row.append(b);
  if(state.mode==='taking'){const timer=el('b');timer.id='time';row.append(timer);}
 }
 const start=action(state?'最初から受け直す':'60分で始める',()=>{
  if(state&&!confirm(exam.label+'の答案と得点を置き換えますか？ 問題は同じです。'))return;
  state=newAttempt(exam,Date.now());save();work();
 },state?'':'primary');
 start.dataset.begin='';row.append(start);panel.append(row,el('p','級・回ごとの最新答案をこのブラウザに保存します。画面を閉じても制限時間は進みます。既存の100問の練習検定とは別の記録です。'));
 const details=el('details');
 details.append(el('summary','大問と配点を見る'));
 for(const s of exam.sections)details.append(el('p','（'+s.kanji+'）'+s.name+'　'+s.questions.length+'問 ／ '+s.total+'点'));
 panel.append(details);
 const sources=el('p');
 for(const [label,href] of [['教材の出典・利用条件','sources.html'],['漢検公式の標準解答','https://www.kanken.or.jp/kanken/result/data/kanken_hyoujun_kaitou20261018.pdf']]){
  const a=el('a',label);a.href=href;sources.append(a,'　');
 }
 app.replaceChildren(warning,panel,printMenu(),sources);
 if(state?.mode==='taking')clock();
}
function work(){
 started=true;
 if(expire())return;
 if(state.mode==='result'){result();return;}
 const taking=state.mode==='taking';
 const bar=el('div',null,'toolbar'),timer=el('b',taking?'':'自己採点'),progress=el('span');
 timer.id='time';bar.append(timer,progress,action('模試トップ',home));
 const nav=el('div',null,'exam-nav'),panel=el('section',null,'panel'),s=exam.sections[state.section];
 const heading=el('h2','（'+s.kanji+'）'+s.name+'　'+s.total+'点');
 heading.id='work';heading.tabIndex=-1;
 function move(i){
  if(expire())return;
  state.section=i;save();work();
  const target=document.querySelector('#work');
  target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});
 }
 const done=q=>taking?!!state.answers[q.index].trim():state.marks[q.index]!==null;
 const buttons=exam.sections.map((section,i)=>{
  const b=action(section.kanji+'　'+section.name,()=>move(i));
  const count=el('small');b.append(count);b.dataset.section=i;
  if(i===state.section)b.setAttribute('aria-current','step');
  nav.append(b);return count;
 });
 const finish=action(taking?'答案を提出する':'得点を見る',()=>{
  if(expire())return;
  if(taking){
   const left=exam.items.filter(q=>!done(q)).length;
   if(!confirm('未記入は'+left+'問です。提出すると答案は変更できません。提出しますか？'))return;
   submit(exam,state);
  }else{
   if(state.marks.includes(null))return;
   state.mode='result';
  }
  save();work();window.scrollTo(0,0);
 },'primary');
 finish.dataset.finish='';
 const jump=action(taking?'未記入へ':'未判定へ',()=>{
  const i=exam.sections.findIndex(section=>section.questions.some(q=>!done(q)));
  if(i<0)return;
  move(i);document.querySelector('.item[data-open]')?.scrollIntoView({block:'center'});
 });
 function progressUpdate(){
  const count=exam.items.filter(done).length;
  progress.textContent=(taking?'記入 ':'判定 ')+count+' / 130';
  buttons.forEach((b,i)=>{const list=exam.sections[i].questions;b.textContent=list.filter(done).length+' / '+list.length;});
  jump.disabled=count===130;finish.disabled=!taking&&count<130;
 }
 panel.append(heading,el('p',s.guide));
 if(s.extra)panel.append(el('p',s.extra,'extra'));
 for(const q of s.questions){
  const i=q.index,row=el('div',null,'item');
  row.append(el('b',q.no),el('span',q.prompt));
  function update(){row.toggleAttribute('data-open',!done(q));progressUpdate();save();}
  row.toggleAttribute('data-open',!done(q));
  if(taking){
   const input=el('input');input.maxLength=40;input.autocomplete='off';input.spellcheck=false;input.value=state.answers[i];
   input.setAttribute('aria-label',q.no+' '+q.prompt);
   input.addEventListener('input',()=>{
    if(!row.isConnected||expire())return;
    state.answers[i]=input.value;update();
   });
   input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();row.nextElementSibling?.querySelector('input')?.focus();}
   });
   row.append(input);
  }else{
   row.append(el('span','自分　'+(state.answers[i]||'未記入')));
   const mark=el('div',null,'mark');
   row.children[1].append(el('strong','解答例　'+q.answer+(q.note?'（'+q.note+'）':'')+'　'+q.points+'点','red-answer'));
   for(const ok of [true,false]){
    const b=action(ok?'○ 正解':'× 誤答',()=>{
     state.marks[i]=ok;
     for(const btn of mark.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn===b));
     update();
    });
    b.setAttribute('aria-pressed',String(state.marks[i]===ok));mark.append(b);
   }
   row.append(mark);
  }
  panel.append(row);
 }
 const bottom=el('div',null,'row');
 if(state.section>0)bottom.append(action('前の大問',()=>move(state.section-1)));
 if(state.section+1<exam.sections.length)bottom.append(action('次の大問',()=>move(state.section+1)));
 bottom.append(jump,finish);panel.append(bottom);
 app.replaceChildren(warning,bar,el('p',exam.label+(taking?'　大問を選んで移動できます。':'　完全一致は○、空欄は×。ほかは解答例や別解を確認して判定してください。すべての判定を変更できます。')),nav,panel);
 progressUpdate();clock();
}
function result(){
 const scored=score(exam,state.marks),panel=el('section',null,'panel');
 panel.append(el('h2',exam.label+'　自己採点 '+scored.total+' / 200 点'),el('p','大問を押すと答案と判定を見直せます。合否の判定は行いません。'));
 const grid=el('div',null,'action-grid');
 exam.sections.forEach((s,i)=>grid.append(action(s.kanji+'　'+s.name+'　'+scored.bySection[i]+' / '+s.total+'点',()=>{
  state.mode='marking';state.section=i;save();work();
 })));
 panel.append(grid,action('模試トップ',home));
 const missed=exam.items.filter(q=>!state.marks[q.index]);
 const details=el('details');details.append(el('summary','間違い・未記入を確認（'+missed.length+'問）'));
 for(const q of missed){const p=el('p',q.no+'　'+q.prompt);p.append(el('strong','解答例　'+q.answer,'red-answer'));details.append(p);}
 panel.append(details);
 app.replaceChildren(warning,panel,printMenu());
}
window.addEventListener('beforeprint',()=>{
 if(exam)renderSheets(exam,printKind==='key'&&state?.mode==='taking'?'questions':printKind,sheets);
});
window.addEventListener('afterprint',()=>{printKind='questions';sheets.replaceChildren();});
try{
 exam=buildExam(grade,await loadReferenceCandidate(grade),round);
 try{raw=localStorage.getItem(key);state=restore(exam,raw);}catch{disableSaving();}
 home();setInterval(clock,500);
 window.addEventListener('pageshow',clock);
 document.addEventListener('visibilitychange',clock);
}catch(err){
 console.error(err);
 app.replaceChildren(el('p','問題を読み込めませんでした。通信状況を確認してください。'),action('再試行',()=>location.reload()));
}
