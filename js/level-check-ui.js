// 級を選ぶ前にも使えるレベルチェック画面。端末・学習記録・同期への書き込みをしない。
import {createLevelCheck,currentLevelQuestion,submitLevelAnswer,stopLevelCheck,levelCheckResult,gradeLabel,levelGradeCaption,LEVELS,ITEMS_PER_LEVEL,MAX_QUESTIONS} from './level-check.js';
const root=document.querySelector('#level-check-main');
const params=new URLSearchParams(location.search);
const from=LEVELS.find(g=>String(g)===params.get('from'));
const gradeList='./index.html'+(from!==undefined?'?grade='+from:'')+'#/grades';
const home='./index.html'+(from!==undefined?'?grade='+from:'')+'#/home';
const e=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
const button=(text,fn,cls='lc-button')=>{const b=e('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
const link=(text,href,cls='lc-button lc-secondary')=>{const a=e('a',text,cls);a.href=href;return a;};
let state=null;
function heading(title,kicker){
 const h=e('h1',title,'lc-title');h.tabIndex=-1;h.id='lc-title';
 root.replaceChildren(e('p',kicker,'lc-kicker'),h);root.setAttribute('aria-labelledby','lc-title');h.focus({preventScroll:true});window.scrollTo(0,0);
}
function row(...nodes){const r=e('div',undefined,'lc-actions');r.append(...nodes);return r;}
function landing(){
 state=null;heading('どの級から 始めよう？','漢検まなび帖｜5分レベルチェック');
 root.append(e('p','今の自分に合う漢字の学び方を見つけよう。学年や級を選ばなくても始められるよ。','lc-lead'));
 const facts=e('div',undefined,'lc-facts');
 for(const [n,t] of [['約5分','時間は目安'],['最大16問','4問ずつ'],['10級〜2級','級をまたいで確認']]){const box=e('div',undefined,'lc-fact');box.append(e('strong',n),e('small',t));facts.append(box);}
 root.append(facts,e('p','1問ずつ、読み・漢字の選択・ことばの使い方を確かめます。分からないときは「わからない」を選んでね。時間制限はありません。','lc-note'));
 root.append(button('レベルチェックを 始める',()=>{state=createLevelCheck();question();},'lc-button lc-primary'),link('自分で 学年・級を選ぶ',gradeList),link('ホームへ戻る',home));
 root.append(e('p','公式の検定や合格判定ではありません。手書きの力は判定せず、答えはこのチェック中だけ使います。準1級・1級は対象外です。','lc-fine'));
}
function question(){
 const q=currentLevelQuestion(state);if(!q){result();return;}
 const total=state.results.length*ITEMS_PER_LEVEL+state.answers.length;
 heading('ことばを えらぼう','レベルチェック｜'+(total+1)+'問目');
 const info=e('p','最大'+MAX_QUESTIONS+'問・答えに合わせて難しさが変わります。','lc-fine');root.append(info);
 const progress=e('progress',undefined,'lc-progress');progress.max=MAX_QUESTIONS;progress.value=total;progress.setAttribute('aria-label','最大問題数に対する進み具合');root.append(progress);
 const panel=e('section',undefined,'lc-question');
 const label=q.kind==='reading'?'よみ':q.kind==='form'?'かん字を えらぶ':'ことばの いみ';
 panel.append(e('p',label,'lc-type'),e('p',q.prompt,'lc-prompt'));
 const options=e('div',undefined,'lc-options');let locked=false;
 function choose(value){
  if(locked||!state||currentLevelQuestion(state)?.id!==q.id)return;
  locked=true;state=submitLevelAnswer(state,value);
  if(state.done)result();else question();
 }
 const shuffled=q.options.slice();for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 for(const option of shuffled)options.append(button(option,()=>choose(option),'lc-button lc-option'));
 panel.append(options,button('わからない',()=>choose(null),'lc-button lc-unknown'));root.append(panel);
 root.append(row(button('ここまでで 結果を見る',()=>{if(locked)return;locked=true;state=stopLevelCheck(state);result();},'lc-button lc-secondary'),link('やめて 級を選ぶ',gradeList)));
 root.append(e('p','速さではなく、選んだ答えだけを使います。間違いを気にせず、分かるものから答えてね。','lc-fine'));
}
function result(){
 const r=levelCheckResult(state);if(!r){landing();return;}
 heading('きみの 学びのスタート','レベルチェック｜結果');
 if(r.recommended===null){
  root.append(e('p','まだ1つの級の4問を確認していないので、おすすめの級は決めません。','lc-lead'),row(button('もう一度チェックする',landing,'lc-button lc-primary'),link('自分で 学年・級を選ぶ',gradeList)));
 }else{
  const grade=r.recommended,card=e('section',undefined,'lc-recommend');
  card.append(e('p',r.provisional?'途中の結果からの目安':'まず試す おすすめの級','lc-kicker'),e('strong',gradeLabel(grade),'lc-grade'),e('p',levelGradeCaption(grade)));
  if(r.allSkipped)card.append(e('p','分からない答えが続いたので、やさしい級から試してみよう。','lc-note'));
  else card.append(e('p','今のチェックで見つけた学び始めの目安だよ。得意なところから進んで、迷う言葉を練習しよう。','lc-note'));
  card.append(link(gradeLabel(grade)+'で 学習を始める','./index.html?grade='+grade+'#/home','lc-button lc-primary'));root.append(card);
  if(r.alternatives.length){const alt=e('div',undefined,'lc-alternatives');for(const a of r.alternatives)alt.append(link((a.direction==='review'?'やさしい級から：':'少し難しい級へ：')+gradeLabel(a.grade),'./index.html?grade='+a.grade+'#/home'));root.append(alt);}
  const report=e('section',undefined,'lc-report');report.append(e('h2','チェックした級だけの結果'));
  for(const c of r.checked){const item=e('div',undefined,'lc-result-row');item.append(e('strong',gradeLabel(c.grade)),e('span','正解 '+c.correct+' / '+c.total+' 問'),e('small','わからない '+c.skipped+' 問'));report.append(item);}
  if(state.answers.length)report.append(e('p','途中の級の'+state.answers.length+'問は級のおすすめ判定には使っていません。','lc-fine'));
  const fieldStats=e('div',undefined,'lc-field-stats');
  fieldStats.append(e('h2','今回の出題分野'));
  const answers=r.checked.flatMap(c=>c.answers);
  for(const [kind,label] of [['reading','読み'],['form','漢字を選ぶ'],['usage','ことばの意味']]){
   const items=answers.filter(a=>a.kind===kind);
   fieldStats.append(e('p',label+'：'+items.filter(a=>a.correct).length+' / '+items.length+'問'));
  }
  fieldStats.append(e('p','まちがえた問題の分野は、選んだ級のドリルでもう一度練習しよう。','lc-fine'));
  report.append(fieldStats);root.append(report);
  root.append(row(link('自分で 別の級を選ぶ',gradeList),button('もう一度チェックする',landing,'lc-button lc-secondary')));
 }
 root.append(e('p','受けた問題は'+r.answered+'問です。各級の少数の選択問題による目安で、未確認の級や手書きの力・合格可能性は判定できません。前の級にも苦手な漢字があるかもしれません。','lc-fine'),link('ホームへ戻る',home));
}
landing();
