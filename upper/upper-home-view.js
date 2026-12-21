// 和紙の学習手帳を入口に、次の一歩と六つの目的を選ぶ。文字は実データから表示する。
import {reviewPlan,reviewWarning} from './drill-review.js';
import {upperHomePlan,QUICK_LIMIT} from './upper-home-model.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const fmt=n=>n.toLocaleString('ja-JP');
export function upperHomePanel({pool,grade,state,host,onStart,onNavigate}){
 const plan=upperHomePlan(pool,grade,state),s=el('section',undefined,'panel upper-home');s.dataset.upperHome='';
 const sample=pool.reference.find(q=>q.field==='voc-read'&&Array.from(q.word).length<=4)||pool.reference[0];
 const idiom=pool.reference.find(q=>q.field==='yoji-dict-read');
 s.append(el('h2','今日は何を学ぶ？'),el('p','読んで確かめる。意味につなげる。自分のペースで、一つずつ。','hint'));
 function preview(id){
  const p=el('span',undefined,'upper-home-preview upper-preview-'+id);p.setAttribute('aria-hidden','true');
  if(id==='today'||id==='fields'){
   p.append(el('span',id==='today'?'自己確認カード':'読みのカード','upper-preview-label'),el('b',sample?.word||'読みを確認','upper-preview-word'),el('span',id==='today'?'読む → 見本を見る':'よみ：＿＿＿＿','upper-preview-line'));
  }else if(id==='words'){
   p.append(el('span','ことばを深める','upper-preview-label'),el('b',idiom?.word||'意味・用例','upper-preview-word'),el('span','読み → 意味 → 用例','upper-preview-line'));
  }else if(id==='diagnostic'){
   p.append(el('span','6分野を確認','upper-preview-label'));const grid=el('span',undefined,'upper-preview-checks');
   for(const label of ['音訓','語彙','書取','熟語','特殊','部首'])grid.append(el('span',label));p.append(grid);
  }else if(id==='mock'||id==='paper'){
   p.append(el('span',id==='mock'?'練習検定':'問題と別冊解答','upper-preview-label'));const sheet=el('span',undefined,'upper-preview-sheet');
   for(const n of [1,2,3]){const row=el('span');row.append(el('b',String(n)+'.'),el('i'));sheet.append(row);}p.append(sheet);
  }else if(id==='progress'){
   p.append(el('span','自己確認の記録','upper-preview-label'),el('b',state?fmt(plan.metrics.seen)+'枚':'記録なし','upper-preview-number'),el('span','確認 → 振り返り → 復習','upper-preview-line'));
  }
  return p;
 }
 function content(b,id,title,desc,tag){
  const copy=el('span',undefined,'upper-home-copy');if(tag)copy.append(el('span',tag,'upper-home-tag'));
  copy.append(el('strong',title),el('small',desc));const arrow=el('span','›','upper-home-arrow');arrow.setAttribute('aria-hidden','true');
  b.append(preview(id),copy,arrow);return b;
 }
 function button(id,title,desc,fn,disabled=false,tag){
  const b=content(el('button',undefined,'upper-home-choice'),id,title,desc,tag);b.type='button';b.dataset.homeAction=id;b.disabled=disabled;b.addEventListener('click',fn);return b;
 }
 const selectors={fields:'[data-home-fields]',words:'[data-reading-context-panel]',plan:'[data-diagnostic]','final-review':'#final-review',paper:'[data-study-pack]',progress:'[data-upper-progress]','upper-scope':'#upper-scope','corrected-appendix':'#corrected-appendix'};
 function go(view){
  if(onNavigate){onNavigate(view);return;}
  const target=host.querySelector(selectors[view]);if(!target)return;
  if(view==='paper'||view==='upper-scope'){const details=target.querySelector('details');if(details)details.open=true;}
  const heading=target.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  target.scrollIntoView({block:'start',behavior:'auto'});
 }
 function destination(id,view,title,desc,disabled=false){const b=button(id,title,desc,()=>go(view),disabled);b.dataset.upperNav=view;return b;}
 function shortcut(id,title,desc,fn,disabled=false,view){
  const b=el('button',undefined,'upper-home-shortcut');b.type='button';if(id)b.dataset.homeAction=id;if(view)b.dataset.upperNav=view;
  b.append(el('strong',title),el('small',desc));b.disabled=disabled;b.addEventListener('click',fn);return b;
 }
 const todayCount=plan.today.length,reviewCount=plan.review.length;
 const todayNote=state?(todayCount?(plan.metrics.due?'復習期限が来た語から優先します。':'まだ確認していない語から始めます。'):'今日のおすすめは確認済みです。分野を選んで自由に練習できます。'):'記録を変更せず、見本を確認できます。';
 s.append(button('today',todayCount?'今日の'+todayCount+'枚を始める':'今日のおすすめは確認済み',todayNote,()=>onStart(plan.today,plan.todayMode),!todayCount,'まずはここから・最大'+QUICK_LIMIT+'枚'));
 const review=reviewPlan(grade);
 const reviewButton=shortcut('drill-review','苦手の自動復習　今 '+review.due.length+'問',review.error?reviewWarning:'選択式の苦手 '+review.all.length+'問を保存中。復習の時期が来た問題を優先します。',()=>go('drill-review'),false,'drill-review');
 reviewButton.style.width='100%';
 s.append(reviewButton);
 const exam=content(el('a',undefined,'upper-home-choice pack-link'),'mock','本番形式の模擬検定','全10回｜各60分・130問。縦書きの用紙と赤字解答を印刷できます。');
 exam.href='exam.html?grade='+grade;exam.dataset.homeAction='exam';s.append(exam);
 const quick=el('div',undefined,'upper-home-shortcuts');
 quick.append(shortcut('review',state?'期限が来た語を復習する（'+fmt(plan.metrics.due)+'枚）':'記録なしで確認中',state?(reviewCount?'最大'+reviewCount+'枚をすぐに確認':'期限が来たカードはありません'):'保存済み記録を保護しています',()=>onStart(plan.review,'review'),!reviewCount));
 quick.append(shortcut('homophones','同音・同訓異字を練習する','同じ読みの二語を文で使い分ける。6問から。',()=>go('homophones'),false,'homophones'));
 quick.append(
  shortcut('relations','対義語・類義語を練習する','反対の意味、近い意味の語を四択で探す。',()=>go('relations'),false,'relations'),
  shortcut('correction','誤字を見つけて直す','文中の一字を見つけて、正しい字に直す。',()=>go('correction'),false,'correction'),
  shortcut('proverbs','故事成語・ことわざ','場面に合う表現と、その読みを選ぶ。',()=>go('proverbs'),false,'proverbs'),
  shortcut('classics','古典の一節を読む',(grade==='one'?'『方丈記』':'『枕草子』')+'の読みと意味を確かめる。',()=>go('classics'),false,'classics'),
  shortcut('variants','旧字体・異体字','二つの字体を見比べて覚える。',()=>go('variants'),false,'variants')
 );
 quick.classList.add('upper-drill-links');
 s.append(quick,el('h3','目的から選ぶ'));
 const tiles=el('div',undefined,'upper-home-grid');
 tiles.append(destination('fields','fields','分野を選んで練習する','読み・書き取り・四字熟語から、好きな内容を。'),destination('words','words','読み・意味・文脈をつなぐ','難読語の用法、四字熟語の意味・故事を確かめる。'),destination('diagnostic','plan','学習の進め方を決める',state?'6分野の自己確認から、今日の練習と計画へ。':'記録を確認できないため診断・計画は利用できません。',!state));
 const mock=content(el('a',undefined,'upper-home-choice pack-link'),'mock','60分の練習検定に挑む','100問の独自構成。解き終わったら自己採点。');mock.href='mock.html?grade='+encodeURIComponent(grade);mock.dataset.homeAction='mock';tiles.append(mock);
 tiles.append(destination('paper','paper','紙に書いて確かめる','問題冊子・解答・暗記カード・7日／30日パック。'),destination('progress','progress','学びを振り返って復習する',state?'自己確認済み '+fmt(plan.metrics.seen)+'枚。今日の目標と「もう一度」を見る。':'記録の読み込み状態を確認する。'));
 s.append(tiles);
 const support=el('div',undefined,'upper-home-shortcuts');support.append(shortcut('final','受検直前7日間の復習へ',state?'検定履歴と自己評価から、次の復習を選ぶ':'記録を確認できないため利用できません',()=>go('final-review'),!state,'final-review'));s.append(support);
 const details=el('details',undefined,'diagnostic-details upper-home-details');details.append(el('summary','教材の範囲・出典・訂正について'));
 const links=el('div',undefined,'upper-home-shortcuts');
 links.append(shortcut(null,'収録分野・出典・読み分けを確認する','収録状況、複数の読み、意味・用例の補足',()=>go('upper-scope'),false,'upper-scope'),shortcut(null,'訂正した教材を確認する','常用漢字表付表の4枚をもう一度見る',()=>go('corrected-appendix'),false,'corrected-appendix'));
 details.append(links,el('p','出典付きの自己確認教材です。公式の出題範囲・許容解答・合格判定を保証するものではありません。','hint'));s.append(details);return s;
}
