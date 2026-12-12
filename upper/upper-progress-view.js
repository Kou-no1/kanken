// 学習記録は読み取り専用。自己評価を更新するのは既存の練習画面だけ。
import {upperProgress,selectAgain} from './upper-progress-model.js';
import {planSettingsKey,parseSettings,DOMAINS} from './diagnostic-model.js';
import {FIELD_LABELS} from './learn-state.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
const fmt=n=>n.toLocaleString('ja-JP');
export function upperProgressPanel({pool,grade,state,onStart,onPlan}){
 const s=el('section',undefined,'panel diagnostic-panel');s.dataset.upperProgress='';s.append(el('h2','学習の記録・集中復習'));
 if(!state){s.append(el('p','記録を安全に読み込めないため、学習の集計・集中復習は表示しません。既存データは変更しません。','learn-note'));return s;}
 let settings=null,settingsError=false;
 try{settings=parseSettings(localStorage.getItem(planSettingsKey(grade)),grade);}catch{settingsError=true;}
 let report;
 try{report=upperProgress(pool,grade,state,{settings});}catch{s.append(el('p','学習状況を集計できません。記録は変更していません。','learn-note'));return s;}
 const grid=el('div',undefined,'learn-metrics');
 for(const [label,n,key] of [['確認済み',report.metrics.seen,'seen'],['未確認',report.metrics.newCount,'new'],['もう一度',report.metrics.again,'again'],['復習期限到来',report.metrics.due,'due']]){
  const tile=el('div');tile.dataset.progressMetric=key;tile.append(el('strong',fmt(n)+'枚'),el('span',label));grid.append(tile);
 }
 s.append(grid,el('p','カードごとの最新の自己評価です。「もう一度」と「復習期限到来」は重なる場合があります。正答率・公式合格率ではありません。','hint'));
 // 目標の表示は既存の計画と、今日が最終確認日である異なるカードの枚数から計算する。
 const daily=el('section',undefined,'diagnostic-row upper-daily');daily.dataset.dailyGoal='';
 daily.append(el('h3','今日の学習目標'));
 if(report.goal){
  const goal=report.goal,progress=el('progress');progress.max=goal.target;progress.value=Math.min(goal.count,goal.target);progress.setAttribute('aria-label','今日の確認カード数の目標');
  const amount=el('strong',fmt(goal.count)+' / '+goal.target+'枚');amount.dataset.dailyCount='';
  const status=el('p',goal.complete?'今日の目標を達成！':goal.cards.length?'あと '+goal.remaining+'枚で達成':'今すぐ確認できる期限到来・未確認カードがありません。自由練習も選べます。','hint');status.dataset.dailyStatus='';
  daily.append(amount,progress,status,el('p','今日が最終確認日の異なるカードを数えます。同じカードは1枚。目標は計画設定の1日枚数（未設定時20枚）です。','hint'));
  const launch=btn(goal.complete?'今日の目標達成':goal.cards.length?'目標に向けて '+goal.cards.length+'枚を始める':'対象カードなし',()=>{if(goal.cards.length)onStart(goal.cards,'goal');},'learn-action');launch.dataset.dailyStart='';launch.disabled=!goal.cards.length;daily.append(launch);
 }else daily.append(el('p','保存済み計画を安全に読み込めないため、目標を表示しません。','hint'));
 const edit=btn('1日の目標を設定',onPlan);edit.dataset.dailySettings='';daily.append(edit);s.append(daily);
 const badges=el('details',undefined,'diagnostic-details');badges.dataset.studyMilestones='';
 const earned=report.milestones.filter(m=>m.earned).length,next=report.milestones.find(m=>!m.earned);
 badges.append(el('summary','学習達成バッジ（'+earned+' / '+report.milestones.length+'）'));
 badges.append(el('p',next?'次の目標：'+next.label+'まであと '+fmt(next.target-next.current)+'枚':'現在の達成目標をすべて確認しました。','hint'));
 const badgeGrid=el('div',undefined,'upper-milestones');
 for(const m of report.milestones){
  const item=el('article',undefined,'upper-milestone');item.dataset.milestone=m.id;item.dataset.earned=String(m.earned);
  item.append(el('span',m.earned?'達成':'未達成','upper-milestone-status'),el('strong',m.label),el('p',fmt(m.current)+' / '+fmt(m.target)+'枚'));badgeGrid.append(item);
 }
 badges.append(badgeGrid,el('p','累計の異なる確認カード数から級別に判定します。学力・正答率・合格を保証するものではありません。別の保存領域や報酬は作りません。','hint'));s.append(badges);
 const quick=el('div',undefined,'diagnostic-row');quick.append(el('h3','「もう一度」を集中復習'));
 const note=el('p','','hint');note.dataset.againCount='';
 let domain='all',limit=10;
 const groups=[];
 function choices(label,items,value,set,key){
  const wrap=el('div'),g=el('div',undefined,'buttons');g.setAttribute('role','group');g.setAttribute('aria-label',label);
  wrap.append(el('h4',label),g);
  for(const [id,text] of items){const b=btn(text,()=>{set(id);refresh();});b.dataset[key]=String(id);g.append(b);groups.push({b,id,value});}
  return wrap;
 }
 const domains=choices('分野',[['all','すべて'],...DOMAINS],()=>domain,v=>domain=v,'againDomain');
 const sizes=choices('枚数',[[5,'5枚'],[10,'10枚'],[20,'20枚']],()=>limit,v=>limit=v,'againLimit');
 const start=btn('集中復習を始める',()=>{const plan=selectAgain(report,{domain,limit});if(plan.cards.length)onStart(plan.cards);},'learn-action');start.dataset.againStart='';
 function refresh(){
  for(const g of groups)g.b.setAttribute('aria-pressed',String(g.id===g.value()));
  const plan=selectAgain(report,{domain,limit});note.textContent='要再確認 '+fmt(plan.available)+'枚 ／ 今回 '+plan.cards.length+'枚';start.disabled=!plan.cards.length;
 }
 quick.append(domains,sizes,note,start);refresh();s.append(quick);
 const detail=el('details',undefined,'diagnostic-details');detail.append(el('summary','6分野の確認状況・最近の記録を見る'));
 const areas=el('div',undefined,'diagnostic-rows');
 for(const r of report.domains){
  const card=el('article',undefined,'diagnostic-row');card.dataset.progressDomain=r.id;
  const p=el('progress');p.max=r.total||1;p.value=r.seen;p.setAttribute('aria-label',r.label+'の確認済み枚数');
  card.append(el('h3',r.label),el('strong',fmt(r.seen)+' / '+fmt(r.total)+'枚'),p,el('p','もう一度 '+fmt(r.again)+'枚・期限到来 '+fmt(r.due)+'枚','hint'));areas.append(card);
 }
 detail.append(areas,el('h3','直近7日｜最終確認日別のカード枚数'),el('p','各カードの最終確認日を一度だけ数えます。繰り返した以前の学習日は保存されていないため、この表は日別の学習回数ではありません。','hint'));
 const bars=el('div',undefined,'upper-progress-days'),max=Math.max(1,...report.dates.map(d=>d.count));
 for(const d of report.dates){const row=el('div',undefined,'upper-progress-day');row.dataset.progressDate=d.date;const p=el('progress');p.max=max;p.value=d.count;p.setAttribute('aria-label',d.date+'が最終確認日のカード');row.append(el('span',d.date.slice(5)),p,el('strong',fmt(d.count)+'枚'));bars.append(row);}
 detail.append(bars);
 if(report.outsideCalendar)detail.append(el('p','日付として表示できない最終確認記録 '+report.outsideCalendar+'件を日付表示から除外しました。','hint'));
 detail.append(el('h3','最近確認したカード'));
 if(!report.recent.length)detail.append(el('p','まだ表示できる確認記録がありません。','hint'));
 else{
  const list=el('ul');for(const r of report.recent){const item=el('li',r.card.word+'｜'+FIELD_LABELS[r.card.field]+'｜'+(r.rating==='again'?'もう一度':'思い出せた'));list.append(item);}detail.append(list);
 }
 s.append(detail);
 const exam=el('div',undefined,'diagnostic-row');exam.dataset.progressExam='';exam.append(el('h3','受検日までの計画'));
 if(settingsError)exam.append(el('p','保存した計画を読み込めません。既存の設定は変更していません。','hint'));
 else if(report.schedule?.status==='active'){
  const t=report.schedule;
  exam.append(el('strong','受検まで '+t.days+'日'),el('p','受検日 '+t.examDate+' ／ 1日 '+t.budget+'枚'),el('p','今後の新規確認目標 '+fmt(t.target)+'枚：新規だけで1日約'+fmt(t.minimumNewPerDay)+'枚が必要。復習分は別に考慮してください。','hint'));
 }else exam.append(el('p',report.schedule?.status==='elapsed'?'設定した受検日は当日または経過しています。':'受検日を設定すると、残り日数と学習目安が表示されます。','hint'));
 exam.append(btn('受検日・学習枚数を設定',onPlan));s.append(exam);return s;
}
