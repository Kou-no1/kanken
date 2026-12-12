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
export function mountDrillReview({host,toggle,rows}){
  if(!host||!toggle||!rows.length)return;
  const section=el('section',undefined,'drill-review');
  section.id='drill-review-panel';
  section.hidden=true;
  section.setAttribute('aria-labelledby','drill-review-title');
  const heading=el('h2','今回の間違いを見直す');
  heading.id='drill-review-title';
  heading.tabIndex=-1;
  section.append(heading,el('p','初回に間違えた問題・惜しかった問題です。解き直しの結果は別に表示します。見直しだけでは点数や学習記録は変わりません。','source-note'));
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
    card.append(body);
    section.append(card);
  }
  const next=el('a','今日の復習へ','secondary-button');
  next.href='#/review';
  section.append(el('p','登録済みの復習は、復習画面で期限や対象に応じて確認できます。','source-note'),next);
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
