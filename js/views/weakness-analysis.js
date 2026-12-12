// 記録から次の学習を選ぶための誤答分析と漢字マップ。
import {analyzeDrillTrends,collectMapEntries,buildWeakMap} from '../weakness-analysis.js';
import {getFocusCandidates} from '../focus-training.js';
import {normalizeRetryState} from '../retry24.js';
import {resolveLearningItems} from '../item-resolver.js';
const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
const link=(t,href)=>{const a=el('a',t,'secondary-button');a.href=href;return a;};
const button=(t)=>{const b=el('button',t,'secondary-button');b.type='button';return b;};
const percent=n=>n===null?'記録なし':Math.round(n*100)+'%';
export function mountWeaknessAnalysis(root,{state,sessions,definitions,signal}){
 if(!root)return ()=>{};
 let disposed=false;const alive=()=>!disposed&&!signal?.aborted&&root.isConnected;
 const trends=el('article',undefined,'card chart-card weakness-analysis');
 const h=el('h2','誤答傾向を調べる');h.id='weakness-trends-title';trends.setAttribute('aria-labelledby',h.id);
 const periods=el('div',undefined,'plan-options');periods.setAttribute('role','group');periods.setAttribute('aria-label','誤答の集計期間');
 const content=el('div');content.dataset.weakTrends='';content.setAttribute('aria-live','polite');
 const daysButtons=new Map();
 for(const n of [7,14,30]){const b=button(n+'日間');b.dataset.weakDays=n;daysButtons.set(n,b);periods.append(b);b.onclick=()=>drawTrends(n);}
 trends.append(h,el('p','通常ドリルの初回回答を、同じ長さの前期間と比較します。手書きは自己評価です。','source-note'),periods,content);
 function drawTrends(days){
  const r=analyzeDrillTrends(sessions,definitions,days);
  for(const [n,b] of daysButtons)b.setAttribute('aria-pressed',String(n===days));
  const date=el('p',r.start+' ～ '+r.end,'source-note'),list=el('div',undefined,'weakness-trend-list');
  const priority=r.priorities[0],recommend=el('div',undefined,'weakness-next');
  if(priority){recommend.append(el('strong','見直し候補：'+priority.label),el('p','この期間 '+priority.correct+' / '+priority.count+'問。正答率が低かった分野を見直しましょう。'),link('この分野を苦手特訓','#/focus?field='+encodeURIComponent(priority.id)),link('総合練習で確認','#/adaptive'));}
  else recommend.append(el('p','比較に十分な誤答記録がありません。まず好きな分野を練習しましょう。'),link('分野別ドリル','#/drill'));
  for(const f of r.rows){
   const row=el('div',undefined,'weakness-trend-row');row.dataset.weakField=f.id;
   row.append(el('strong',f.label),el('span',f.count?f.correct+' / '+f.count+'問・誤答 '+f.wrong+'問':'まだ練習記録がありません'));
   if(f.count){const meter=el('meter');meter.min=0;meter.max=1;meter.value=f.accuracy;meter.setAttribute('aria-label',f.label+'の初回正答率 '+percent(f.accuracy));row.append(meter);}
   const comparison=f.delta===null?(f.evidence==='limited'?'記録が少ないため判定しません':'前期間との比較に必要な記録が不足'):'前期間 '+percent(f.previousAccuracy)+' → 今回 '+percent(f.accuracy)+'（'+(f.delta>0?'+':'')+f.delta+'ポイント）';
   row.append(el('small',f.count?comparison:'未練習を0点とみなしません'));
   list.append(row);
  }
  content.replaceChildren(date,recommend,list,el('p','各期間10問以上のときだけ差を表示します。問題の難しさや手書きの自己評価も異なるため、能力・合格・苦手の原因を判定するものではありません。','source-note'));
 }
 const map=el('article',undefined,'card chart-card weakness-analysis');
 const mh=el('h2','苦手漢字マップ');mh.id='weakness-map-title';map.setAttribute('aria-labelledby',mh.id);
 const status=el('p','記録を確認しています。','source-note');status.setAttribute('role','status');status.dataset.weakMapStatus='';
 const controls=el('div',undefined,'plan-options');controls.setAttribute('role','group');controls.setAttribute('aria-label','漢字の状態');
 const grid=el('div',undefined,'weakness-kanji-grid');grid.dataset.weakKanjiGrid='';
 const detail=el('div',undefined,'weakness-kanji-detail');detail.hidden=true;
 const more=button('さらに表示');more.hidden=true;
 map.append(mh,el('p','今の級の誤答・惜しい記録と、24時間リトライ・学び直しの対象字を集めています。文字の対象が明記された教材だけを表示します。','source-note'),status,controls,grid,more,detail);
 root.replaceChildren(trends,map);drawTrends(14);
 const labels=new Map(definitions.map(f=>[f.id,f.label]));
 let result=null,filter='all',limit=30,selected='';
 const filters=[['all','すべて'],['focus','特訓できる'],['due','復習・学び直し'],['waiting','時間待ち']];
 const matches=(r,f)=>f==='all'||(f==='due'?r.due+r.relearn>0:r[f]>0);
 const fb=new Map();
 for(const [key,title] of filters){const b=button(title);b.dataset.weakFilter=key;b.disabled=true;fb.set(key,b);controls.append(b);b.onclick=()=>{filter=key;limit=30;selected='';detail.hidden=true;drawMap();};}
 function drawDetail(row){
  detail.hidden=false;const h=el('h3',row.char+' の学習メモ');h.tabIndex=-1;
  const lines=el('p','対象 '+row.items+'件・記録上の累計誤答 '+row.wrong+'回');
  const kinds=el('p','特訓 '+row.focus+'件／期限到来 '+row.due+'件／学び直し '+row.relearn+'件／時間待ち '+row.waiting+'件');
  const fields=el('p','分野：'+(row.fields.map(f=>labels.get(f)||'その他').join('・')||'記録なし'));
  const actions=el('div',undefined,'button-row');
  if(row.due||row.relearn)actions.append(link('今日の復習へ','#/review'));
  if(row.focus){actions.append(link('この漢字を特訓','#/focus?char='+encodeURIComponent(row.char)),link('この漢字のプリント','#/worksheet?char='+encodeURIComponent(row.char)));}
  actions.append(link('図鑑で調べる','#/catalog?scope=all&q='+encodeURIComponent(row.char)),link('音読み・訓読みを確認','#/reading-lab?char='+encodeURIComponent(row.char)));
  detail.replaceChildren(h,lines,kinds,fields,actions,el('p','時間待ちの問題は予約時刻まで通常の特訓に含めません。','source-note'));h.focus({preventScroll:true});
 }
 function drawMap(){
  if(!alive()||!result)return;
  for(const [key,title] of filters){const b=fb.get(key);b.disabled=false;b.textContent=title+'（'+result.rows.filter(r=>matches(r,key)).length+'字）';b.setAttribute('aria-pressed',String(filter===key));}
  const rows=result.rows.filter(r=>matches(r,filter));
  grid.replaceChildren();
  if(!rows.length)grid.append(el('p','この条件の漢字はありません。'));
  for(const row of rows.slice(0,limit)){
   const b=button();b.className='weakness-kanji-card';b.dataset.weakChar=row.char;b.setAttribute('aria-pressed',String(selected===row.char));
   b.append(el('strong',row.char),el('small',row.items+'件'),el('span',row.due||row.relearn?'復習・学び直し':row.focus?'特訓できる':'時間待ち'));
   b.onclick=()=>{selected=row.char;for(const x of grid.querySelectorAll('[data-weak-char]'))x.setAttribute('aria-pressed',String(x.dataset.weakChar===selected));drawDetail(row);};
   grid.append(b);
  }
  more.hidden=rows.length<=limit;
  status.textContent='対象 '+result.rows.length+'字・'+result.totalItems+'件'+(result.unresolved?'／教材未取得・未解決 '+result.unresolved+'件':'')+(result.withoutChar?'／対象字の明記なし '+result.withoutChar+'件':'');
 }
 more.onclick=()=>{limit+=30;drawMap();};
 async function load(){
  try{
   const q=normalizeRetryState(state),entries=collectMapEntries(state,getFocusCandidates(state),q.retryQueue,q.requireRelearn);
   const items=entries.length?await resolveLearningItems(entries):[];
   if(!alive())return;result=buildWeakMap(entries,items);drawMap();
  }catch(_error){if(alive()){status.textContent='教材を取得できませんでした。記録がないとは判定しません。';const retry=button('もう一度読み込む');retry.onclick=()=>{retry.remove();status.textContent='読み込み中…';load();};map.append(retry);}}
 }
 load();
 return ()=>{disposed=true;};
}
