// 誤答と解き直しを見直す画面。
import {mountRelatedReview} from './related-review.js';
import {summarizeDrillReview,filterDrillReview} from '../drill-review.js';
// 結果から誤答を見直す専用パネル。操作で学習記録は更新しない。
const el=(tag,content,cls)=>{
  const node=document.createElement(tag);
  if(content!==undefined)node.textContent=content;
  if(cls)node.className=cls;
  return node;
};
function labeled(label,value,cls){
  const box=el('div',undefined,cls);
  box.append(el('dt',label),el('dd',value));
  return box;
}
export function mountDrillReview({host,toggle,rows,signal}){
  if(!host||!toggle||!rows.length)return;
  const section=el('section',undefined,'drill-review');
  section.id='drill-review-panel';
  section.hidden=true;
  section.setAttribute('aria-labelledby','drill-review-title');
  const heading=el('h2','今回の間違いを見直す');
  heading.id='drill-review-title';
  heading.tabIndex=-1;
  section.append(heading,el('p','初回に間違えた問題・惜しかった問題です。解き直しの結果は別に表示します。見直しだけでは点数や学習記録は変わりません。','source-note'));
  const counts=summarizeDrillReview(rows);
  const filterGroup=el('div',undefined,'drill-review-filters');
  filterGroup.setAttribute('role','group');
  filterGroup.setAttribute('aria-label','見直す問題を選ぶ');
  const filters=[['pending','まだ確認したい'],['resolved','解き直せた'],['all','すべて']];
  const buttons=new Map();
  for(const [key,label] of filters){
    const button=el('button',label+'（'+counts[key]+'問）','secondary-button');
    button.type='button';
    button.dataset.reviewFilter=key;
    buttons.set(key,button);
    filterGroup.append(button);
  }
  const status=el('p',undefined,'drill-review-filter-status');
  status.setAttribute('role','status');
  const list=el('div',undefined,'drill-review-list');
  list.id='drill-review-list';
  for(const button of buttons.values())button.setAttribute('aria-controls',list.id);
  const empty=el('p','この条件の問題はありません。別のボタンで確認できます。','drill-review-empty');
  empty.hidden=true;
  section.append(filterGroup,status,list,empty,el('p','解き直せた問題も、予約された復習はそのままです。','source-note'));
  const cards=[];
  for(const [index,row] of rows.entries()){
    const card=el('details',undefined,'drill-review-card');
    card.dataset.reviewItem=row.id;
    card.open=index===0;
    const summary=el('summary',undefined,'drill-review-summary');
    summary.append(el('span','第'+row.number+'問・'+row.firstLabel,'drill-review-status'),el('strong',row.prompt||'問題'),el('small',row.retryLabel));
    card.append(summary);
    const body=el('div',undefined,'drill-review-body');
    if(row.instruction)body.append(el('p',row.instruction,'source-note'));
    if(row.context)body.append(el('p',row.context,'drill-review-context'));
    const answers=el('dl',undefined,'drill-review-answers');
    answers.append(labeled(row.writing?'自分の自己評価':'自分の答え',row.given||'記録なし','drill-review-given'),
      labeled('教材の答え',row.answers.join(' ／ ')||'未収録','drill-review-expected'));
    body.append(answers,el('h3','解説'),el('p',row.explanation||'この問題の解説は未収録です。教材の答えを確認しましょう。','drill-review-explanation'));
    if(row.draft)body.append(el('p','独自練習問題・校閲前','source-note'));
    if(row.needsReview)body.append(el('p','辞書の部首分類を使用。漢検での分類は確認中です。','source-note'));
    if(row.readingScopeUnverified)body.append(el('p','この級で扱う読みの範囲は確認中です。','source-note'));
    mountRelatedReview(body,row,signal);
    card.append(body);
    list.append(card);
    cards.push({row,card});
  }
  function applyFilter(key){
    const visible=new Set(filterDrillReview(rows,key));
    for(const [value,button] of buttons){
      button.setAttribute('aria-pressed',String(key===value));
    }
    const shown=[];
    for(const {row,card} of cards){
      card.hidden=!visible.has(row);
      if(!card.hidden)shown.push(card);
    }
    if(shown.length&&!shown.some(card=>card.open))shown[0].open=true;
    empty.hidden=shown.length>0;
    const label=filters.find(([value])=>value===key)?.[1]||'すべて';
    status.textContent=label+'：'+shown.length+'問を表示中';
  }
  for(const [key,button] of buttons)button.addEventListener('click',()=>applyFilter(key));
  applyFilter(counts.pending?'pending':'all');
  const next=el('a','今日の復習へ','secondary-button');
  next.href='#/review';
  section.append(el('p','登録済みの復習は、復習画面で期限や対象に応じて確認できます。','source-note'),next);
  const focus=el('a','この分野を苦手特訓','secondary-button');
  focus.href='#/focus?field='+encodeURIComponent(rows[0].field||'');
  section.append(focus);
  host.append(section);
  toggle.setAttribute('aria-controls',section.id);
  toggle.setAttribute('aria-expanded','false');
  toggle.addEventListener('click',()=>{
    section.hidden=!section.hidden;
    toggle.setAttribute('aria-expanded',String(!section.hidden));
    if(!section.hidden){
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start',behavior:'auto'});
    }
  });
}
