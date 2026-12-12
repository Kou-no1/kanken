// 自己採点の回別比較と、学習室の未解消問題への導線。保存処理は持たない。
import {SECTIONS} from './mock-model.js';
import {mockResultAnalysis,mockReviewLink,mockReviewFilter,filterMockReview} from './mock-analysis-model.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const signed=n=>(n>0?'+':'')+n;
export function mockAnalysisPanel(book,id){
 const report=mockResultAnalysis(book,id),s=el('section',undefined,'diagnostic-row mock-analysis');s.dataset.mockAnalysis='';
 s.append(el('h3','第'+report.number+'回｜分野別の自己採点'));
 const comparison=el('p',report.previousNumber?'前回（第'+report.previousNumber+'回）'+report.previousScore+'点 → 今回 '+report.score+'点（'+signed(report.delta)+'点）':'初回の検定です。次回から前回との比較を表示します。','learn-note');comparison.dataset.mockComparison='';s.append(comparison);
 s.append(el('p','毎回問題が異なる参考換算点の比較です。学力の変化や公式の合格可能性を判定するものではありません。','hint'));
 const rows=el('div',undefined,'mock-result');
 for(const row of report.rows){
  const c=el('article');c.dataset.mockAnalysisSection=row.id;
  c.append(el('strong',row.label),el('p','合っていた '+row.good+' / '+row.count+'問・要復習 '+row.again+'問・未解答 '+row.blank+'問'));
  const p=el('progress');p.max=row.count;p.value=row.good;p.setAttribute('aria-label',row.label+'の自己評価');c.append(p);
  if(row.delta!==null)c.append(el('p','前回との差：'+signed(row.delta)+'問','hint'));
  if(row.review){const a=el('a','この分野の未解消問題を復習','mock-final-link');a.href=mockReviewLink(book.grade,row.id);a.dataset.mockSectionLink=row.id;c.append(a);}
  rows.append(c);
 }
 s.append(rows,el('p','復習リンクは選択した分野について完了履歴全体の最新状態を使います。既に解消した問題は含めません。','hint'));return s;
}
export function mockTargetReviewPanel({pool,grade,rows,budget,onStart,search='',unavailable=false,selection=null}){
 const s=el('section',undefined,'diagnostic-row');s.dataset.mockTargetReview='';
 s.append(el('h3','検定の苦手分野を集中復習'));
 if(unavailable){s.append(el('p','検定履歴を安全に読み込めないため、絞り込み復習は表示しません。','hint'));return s;}
 const initial=mockReviewFilter(search,grade);let section=initial.section,reason=initial.reason,limit=budget;
 if(selection){filterMockReview(rows,pool,selection);({section,reason,limit}=selection);}
 const controls=[],status=el('p','','hint');status.setAttribute('role','status');status.dataset.mockTargetCount='';
 function choices(title,items,key,get,set){
  const wrap=el('div'),grid=el('div',undefined,'buttons');grid.setAttribute('role','group');grid.setAttribute('aria-label',title);wrap.append(el('h4',title),grid);
  for(const [id,label] of items){const b=el('button',label);b.type='button';b.dataset[key]=String(id);b.addEventListener('click',()=>{set(id);refresh();});grid.append(b);controls.push({b,id,get});}
  return wrap;
 }
 const start=el('button','集中復習を始める','learn-action');start.type='button';start.dataset.mockTargetStart='';
 start.addEventListener('click',()=>{const selected=filterMockReview(rows,pool,{section,reason,limit});if(selected.cards.length)onStart(selected.cards,'mock-review',{section,reason,limit});});
 function refresh(){
  for(const {b,id,get} of controls)b.setAttribute('aria-pressed',String(id===get()));
  const selected=filterMockReview(rows,pool,{section,reason,limit});status.textContent='未解消 '+selected.available+'問（要復習 '+selected.wrong+'・未解答 '+selected.blank+'）／今回 '+selected.cards.length+'枚';start.disabled=!selected.cards.length;
 }
 const details=el('details',undefined,'diagnostic-details');details.dataset.mockTargetDetails='';details.append(el('summary','出題分野・要復習／未解答で選ぶ'));
 details.append(choices('出題分野',[['all','すべて'],...SECTIONS.map(x=>[x.id,x.label])],'mockTargetSection',()=>section,v=>section=v),
 choices('復習の種類',[['all','両方'],['wrong','要復習'],['blank','未解答']],'mockTargetReason',()=>reason,v=>reason=v),
 choices('練習枚数',[[5,'5枚'],[10,'10枚'],[20,'20枚'],[30,'30枚']],'mockTargetLimit',()=>limit,v=>limit=v),status,start,
 el('p','完了履歴全体から重複を除き、後の検定で合っていた問題、検定後に「思い出せた」と評価した問題を除外します。通常学習の復習記録のみ更新し、過去の得点・答案は変更しません。','hint'));
 details.open=!!selection||initial.section!=='all'||initial.reason!=='all';s.append(details);refresh();return s;
}
