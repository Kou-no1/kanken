// 自己評価の分野別ダッシュボード。既存学習記録は読むだけで、計画設定のみ別キーに保存する。
import {DOMAINS,MIN_SAMPLE,BUDGETS,GOALS,domainBuckets,domainStats,diagnosticSample,dailyPlan,localDate,planSettingsKey,parseSettings,scheduleEstimate} from './diagnostic-model.js';
import {focusAdvice,selectDomainFocus} from './domain-focus.js';
const el=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e;};
const btn=(text,action,cls)=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',action);return b;};
const fmt=n=>n.toLocaleString('ja-JP');
const svg=(tag,attrs)=>{const s=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))s.setAttribute(k,String(v));return s;};
function radar(rows){
 const s=svg('svg',{viewBox:'0 0 300 270',role:'img','aria-label':'自己評価の分野別レーダー。未確認・記録不足の軸は点を表示しません。詳細は下の数値。',class:'diagnostic-radar'});
 const point=(i,f)=>[150+Math.cos((i*60-90)*Math.PI/180)*85*f,131+Math.sin((i*60-90)*Math.PI/180)*85*f];
 const polygon=(f)=>rows.map((_,i)=>point(i,f).join(',')).join(' ');
 for(const f of [.25,.5,.75,1])s.append(svg('polygon',{points:polygon(f),fill:'none',stroke:'currentColor','stroke-opacity':.19}));
 const labels=['音訓','語彙','書取','四字','特殊','部首'];
 rows.forEach((r,i)=>{
  const [x,y]=point(i,1),[lx,ly]=point(i,1.27);s.append(svg('line',{x1:150,y1:131,x2:x,y2:y,stroke:'currentColor','stroke-opacity':.22}));
  const label=svg('text',{x:lx,y:ly+4,'text-anchor':'middle','font-size':12,fill:'currentColor'});label.textContent=labels[i];s.append(label);
  if(r.recall!==null){const [px,py]=point(i,r.recall/100);s.append(svg('line',{x1:150,y1:131,x2:px,y2:py,stroke:'#267b9f','stroke-width':3}),svg('circle',{cx:px,cy:py,r:5,fill:'#267b9f',stroke:'currentColor','stroke-width':.5}));}
 });
 if(rows.every(r=>r.recall!==null))s.insertBefore(svg('polygon',{points:rows.map((r,i)=>point(i,r.recall/100).join(',')).join(' '),fill:'#267b9f','fill-opacity':.13,stroke:'#267b9f','stroke-width':2}),s.children[4]);
 return s;
}
export function diagnosticPanel({grade,pool,state,onStart,onSettingsChanged,onSettingsSaved,settingsCache}){
 const section=el('section',undefined,'panel diagnostic-panel');section.dataset.diagnostic='';
 section.append(el('h2','学習診断と今日の計画'),el('p','自己評価の記録から学習状況を整理します。合格可能性・正式な正答率ではありません。','learn-note'));
 if(!state){section.append(el('p','既存記録を安全に読めないため、診断・計画からの記録更新はできません。','error'));return section;}
 const now=Date.now(),rows=domainStats(pool,state,now),seen=rows.reduce((n,r)=>n+r.seen,0),newCount=rows.reduce((n,r)=>n+r.newCount,0);
 const start=btn('6分野の自己確認診断を始める（最大30枚）',()=>{const cards=diagnosticSample(pool,grade+'|'+Date.now(),5);if(cards.length)onStart(cards,'diagnostic');},'learn-action');start.dataset.diagnosticStart='';section.append(start,el('p','各分野から最大5枚を抽出し、見本を見て「思い出せた／もう一度」で評価します。通常の自己確認記録に反映されます。未校閲問題は含めません。','hint'));
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','分野別の状況・重点練習'));
 details.append(radar(rows),el('p','レーダーは各分野で確認済みのカードのうち、最後の自己評価が「思い出せた」の割合。'+MIN_SAMPLE+'枚未満の分野は記録不足として点を表示しません。','hint'));
 const buckets=domainBuckets(pool);
 let focusLimit=10;
 const focusButtons=[],countControls=el('div',undefined,'buttons');
 countControls.setAttribute('role','group');countControls.setAttribute('aria-label','重点練習の枚数');
 const focusStatus=el('p','','hint');focusStatus.setAttribute('role','status');
 function updateFocusButtons(){
  for(const {button,row,mode} of focusButtons){
   const available=mode==='review'?row.due:row.newCount;
   button.textContent=(mode==='review'?'期限到来の復習':'未確認のカード')+' '+Math.min(available,focusLimit)+'枚';
   button.disabled=available===0;
  }
 }
 for(const n of [5,10,20]){
  const b=btn(n+'枚',()=>{focusLimit=n;for(const other of countControls.children)other.setAttribute('aria-pressed',String(other===b));updateFocusButtons();});
  b.dataset.focusLimit=String(n);b.setAttribute('aria-pressed',String(n===focusLimit));countControls.append(b);
 }
 details.append(el('h3','分野別に重点練習'),el('p','要再確認のカードを優先して復習します。未確認のカードは別に選べます。記録不足は苦手と決めつけません。','hint'),countControls,focusStatus);
 const list=el('div',undefined,'diagnostic-rows');
 for(const r of rows){
  const item=el('article',undefined,'diagnostic-row');item.dataset.domain=r.id;
  const label=el('strong',r.label),status=el('span',r.recall===null?'記録不足（'+fmt(r.seen)+'枚）':'直近自己評価 '+r.recall+'%','diagnostic-status');
  const progress=el('progress');progress.max=r.total||1;progress.value=r.seen;progress.setAttribute('aria-label',r.label+'の確認済み枚数');
  const advice=focusAdvice(r);
  item.append(label,status,progress,el('small','確認済み '+fmt(r.seen)+' / '+fmt(r.total)+'枚 ・ 要再確認 '+fmt(r.again)+'枚 ・ 復習期限到来 '+fmt(r.due)+'枚'));
  item.append(el('strong',advice.label),el('p',advice.hint,'hint'));
  for(const mode of ['review','new']){
   const b=btn('',()=>{
    focusStatus.textContent='';
    try{
     const next=selectDomainFocus(buckets.get(r.id),state.ratings,{mode,limit:focusLimit,now:Date.now()});
     if(next.cards.length)onStart(next.cards,'domain-focus');
     else focusStatus.textContent='現在、この条件で練習できるカードはありません。';
    }catch{focusStatus.textContent='重点練習を開始できません。画面を再読み込みしてお試しください。';}
   },'learn-action');
   b.dataset.domainFocus=mode;
   focusButtons.push({button:b,row:r,mode});item.append(b);
  }
  list.append(item);
 }
 updateFocusButtons();details.append(list);section.append(details);
 let entry=settingsCache.get(grade);
 if(!entry){try{entry={settings:parseSettings(localStorage.getItem(planSettingsKey(grade)),grade),error:''};}catch{entry={settings:parseSettings(null,grade),error:'保存済みの計画を読めません。既存の計画は上書きしません。'};}settingsCache.set(grade,entry);}
 const settings=entry.settings;
 const plan=el('div',undefined,'diagnostic-plan'),heading=el('h3','受検までの学習計画'),dateLabel=el('label','受検日（任意）');
 const date=el('input');date.type='date';date.min='2000-01-01';date.max='2100-12-31';date.value=settings.examDate;date.dataset.planDate='';dateLabel.append(date);
 const summary=el('div',undefined,'diagnostic-plan-summary');summary.dataset.planSummary='';
 const launch=btn('',()=>{const p=dailyPlan(pool,state,{budget:settings.budget,now:Date.now()});if(p.cards.length)onStart(p.cards,'plan');},'learn-action');launch.dataset.planStart='';
 const status=el('p',entry.error||'計画設定は「保存」を押したときだけ端末へ保存します。','hint');status.dataset.planStatus='';
 function refresh(){
  const est=scheduleEstimate(settings,localDate(),newCount),todayPlan=dailyPlan(pool,state,{budget:settings.budget,now:Date.now()});
  summary.replaceChildren(el('strong','今日：復習 '+fmt(todayPlan.reviews)+'枚 ＋ 新規 '+fmt(todayPlan.newCards)+'枚'),el('p','期限の来た復習 '+fmt(todayPlan.dueTotal)+'枚。今回に入らない期限到来分 '+fmt(todayPlan.dueRemaining)+'枚。'));
  if(est.status==='active')summary.append(el('p','受検日まで '+fmt(est.days)+'日（今日を含み受検日を除く）。これから新規 '+fmt(est.target)+'枚を確認する目標：毎日最低 '+fmt(est.minimumNewPerDay)+'枚の新規確認が必要。'),el('p',est.possible?'復習を含まない単純計算では予算内です。今後の復習量によって調整してください。':'新規確認だけでも設定枚数では不足します。目標・受検日・一日の枚数を見直してください。','learn-note'));
  else if(est.status==='elapsed')summary.append(el('p','受検日が今日以前です。受検日を設定し直してください。','learn-note'));
  else summary.append(el('p','受検日を指定すると、新規確認目標に必要な一日の枚数を表示します。','hint'));
  launch.textContent=todayPlan.cards.length?todayPlan.cards.length+'枚の個別プランを始める':'今日の対象カードはありません';launch.disabled=!todayPlan.cards.length;
 }
 function controls(title,key,options,suffix){
  const wrap=el('div'),grid=el('div',undefined,'buttons');wrap.append(el('p',title));
  for(const n of options){const b=btn(n+suffix,()=>{settings[key]=n;for(const other of grid.children)other.setAttribute('aria-pressed',String(other===b));refresh();onSettingsChanged?.();});b.dataset[key==='budget'?'planBudget':'planGoal']=String(n);b.setAttribute('aria-pressed',String(settings[key]===n));grid.append(b);}
  wrap.append(grid);return wrap;
 }
 date.addEventListener('change',()=>{try{const next=parseSettings(JSON.stringify({...settings,examDate:date.value}),grade);settings.examDate=next.examDate;refresh();}catch{date.value=settings.examDate;status.textContent='有効な日付を選んでください。';}});
 const save=btn('計画設定を保存',()=>{try{if(entry.error)throw Error('既存計画を保護');parseSettings(localStorage.getItem(planSettingsKey(grade)),grade);const value=parseSettings(JSON.stringify(settings),grade);localStorage.setItem(planSettingsKey(grade),JSON.stringify(value));status.textContent='この級の計画設定を保存しました。';onSettingsSaved?.();}catch{status.textContent='計画設定を保存できません。既存の保存データは変更していません。';}});save.dataset.planSave='';save.disabled=!!entry.error;
 plan.append(heading,el('p','未確認 '+fmt(newCount)+'枚・確認済み '+fmt(seen)+'枚。目標は今後確認する新規カード枚数であり、全範囲の習得保証ではありません。','hint'),dateLabel,controls('1日の学習枚数','budget',BUDGETS,'枚'),controls('これから確認したい新規カード','goal',GOALS,'枚'),summary,launch,save,status);refresh();section.append(plan);return section;
}
export function appendDiagnosticResult(host,rows){
 const group=el('div',undefined,'diagnostic-results');group.append(el('h3','今回の分野別自己確認'),el('p','今回選んだ少数のカードの結果です。正式な正答率・合格判定ではありません。','hint'));
 for(const r of rows){if(!r.asked)continue;const row=el('p',r.label+'：思い出せた '+r.good+'枚 ／ もう一度 '+r.again+'枚 ／ 未確認 '+(r.asked-r.answered)+'枚');row.dataset.resultDomain=r.id;group.append(row);}host.append(group);
}
