// 直前対策の表示。練習検定の保存領域を変更せず、復習開始は利用者の操作で行う。
import {mockKey,parseBook} from './mock-model.js';
import {parseSettings,planSettingsKey,defaultSettings} from './diagnostic-model.js';
import {finalReviewPlan} from './final-review-model.js';
import {openFinalReviewPaper} from './final-review-print.js';
import {mockTargetReviewPanel} from './mock-analysis-view.js';
const el=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e;};
const button=(label,action)=>{const b=el('button',label,'learn-action');b.type='button';b.addEventListener('click',action);return b;};
const n=v=>v.toLocaleString('ja-JP');
export function finalReviewPanel({grade,pool,state,onStart,targetSelection=null}){
 const s=el('section',undefined,'panel final-review-panel');s.id='final-review';s.append(el('h2','受検直前7日間の集中対策'));
 s.append(el('p','完了した練習検定の要復習・未解答と、学習室の自己評価から復習対象を選びます。未解答は誤答と区別します。新規問題は追加しません。','learn-note'));
 if(!state){s.append(el('p','学習記録を安全に読み込めないため、集中対策を開始できません。','error'));return s;}
 let book=null,settings=defaultSettings(grade),mockError=false,settingsError=false;
 try{book=parseBook(localStorage.getItem(mockKey(grade)),grade,pool);}catch{mockError=true;}
 try{settings=parseSettings(localStorage.getItem(planSettingsKey(grade)),grade);}catch{settingsError=true;}
 if(mockError)s.append(el('p','練習検定の履歴を読み込めません。検定履歴を使わず、学習室の記録だけで計画を表示します。既存履歴は変更しません。','error'));
 if(settingsError)s.append(el('p','保存済み計画を読み込めません。受検日未設定・1日20枚の表示で試算します。既存計画は変更しません。','error'));
 const plan=finalReviewPlan(pool,state,book,{examDate:settings.examDate,budget:settings.budget});
 const w=plan.window;
 const headline=w.status==='final'?'受検日まであと'+w.days+'日':w.status==='early'?'受検まで'+w.left+'日。今日から7日間の練習計画':w.status==='elapsed'?'受検日が今日以前のため、今日から7日間の練習計画':'受検日未設定：今日から7日間の練習計画';
 s.append(el('h3',headline),el('p','保存した学習計画の受検日・一日枚数を使用します。今日を含み、受検日当日は含めません（直前期間内の場合）。','hint'));
 const tiles=el('div',undefined,'learn-metrics');
 for(const [label,count] of [['検定で要復習',plan.counts.wrong],['検定で未解答',plan.counts.blank],['学習で要再確認',plan.counts.again],['通常の期限到来',plan.counts.due]]){
  const c=el('div');c.append(el('strong',n(count)),el('span',label));tiles.append(c);
 }
 s.append(tiles,el('p','同じカードは一度だけ集計します。後の検定で合っていた問題、または検定終了後に「思い出せた」と自己評価した問題は、検定由来の未解消対象から外れます。通常の復習期限は別に扱います。','hint'));
 if(!mockError&&!book.history.length)s.append(el('p','まだ完了した練習検定はありません。学習室の記録だけで対策できます。','hint'));
 if(book?.active)s.append(el('p','進行中の検定は集計していません。完了後の履歴のみ使用します。','hint'));
 const retry=button('練習検定の未解消 '+n(plan.mock.length)+'枚から最大'+settings.budget+'枚を復習',()=>onStart(plan.mock.slice(0,settings.budget).map(r=>r.card),'mock-review'));
 retry.dataset.mockRetry='';retry.disabled=!plan.mock.length;s.append(retry,mockTargetReviewPanel({pool,grade,rows:plan.mock,budget:settings.budget,onStart,search:location.search,unavailable:mockError,selection:targetSelection}));
 const table=el('div',undefined,'final-days');table.dataset.finalDays='';
 for(const [i,day] of plan.schedule.entries()){
  const row=el('article',undefined,'final-day');row.dataset.finalDay=String(i);
  const breakdown=new Map();
  for(const r of day.cards)breakdown.set(r.domainLabel,(breakdown.get(r.domainLabel)||0)+1);
  row.append(el('strong',(i===0?'今日':i+1+'日目')+'｜'+day.date.replace(/-/g,'/')),el('span',n(day.cards.length)+' / '+settings.budget+'枚'));
  const progress=el('progress');progress.max=settings.budget;progress.value=day.cards.length;progress.setAttribute('aria-label',(i+1)+'日目の予定枚数');row.append(progress,el('small',[...breakdown].map(([label,count])=>label+' '+count).join('・')||'現在の記録では対象なし'));table.append(row);
 }
 s.append(table,el('p','期間内に期限が来るカード '+n(plan.counts.future)+'枚。現在の記録から一度ずつ割り当てた目安です。復習後の次回期限は再計算します。','hint'));
 if(plan.overflow.length)s.append(el('p','設定枚数では期間内に入りきらない復習が '+n(plan.overflow.length)+'枚あります。枚数を見直すか、別の練習も利用してください。','learn-note'));
 else if(!plan.rows.length)s.append(el('p','現在の復習対象はありません。未学習がないという意味ではありません。','learn-note'));
 const start=button('今日の直前対策 '+n(plan.todayRows.length)+'枚を始める',()=>onStart(plan.todayRows.map(r=>r.card),'final-review'));
 start.dataset.finalStart='';start.disabled=!plan.todayRows.length;s.append(start);
 const details=el('details',undefined,'final-details');details.append(el('summary','今日の問題と選ばれた理由'));
 for(const r of plan.todayRows){const row=el('p',r.card.prompt+' ｜ '+r.label);row.dataset.finalReason=r.reason;details.append(row);}
 if(!plan.todayRows.length)details.append(el('p','今日の対象カードはありません。'));
 // 一部の書き取りカードの提示には読みや語の一部が含まれるため、答案は一覧に出さない。
 s.append(details,el('p','復習の自己評価は学習室の通常記録に反映されます。練習検定の過去の得点・答案は変わりません。公式の合否・合格可能性は判定しません。','hint'));
 const printStatus=el('p','','hint');printStatus.setAttribute('role','status');
 const printPlan=button('直前計画を印刷・PDF保存（別画面）',()=>{
  printStatus.textContent='';
  try{openFinalReviewPaper(plan,grade);}
  catch(error){printStatus.textContent=error instanceof Error?error.message:'印刷用ページを開けませんでした。';}
 });
 printPlan.dataset.finalPrint='';
 s.append(printPlan,el('p','日別の予定・分野・実施枚数の記入欄を印刷できます。問題や解答、学習履歴そのものは印刷しません。','hint'),printStatus);
 return s;
}
