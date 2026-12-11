// 最初に目的を選べる大きな入口。学習記録の更新は既存セッションだけで行う。
import {upperHomePlan,QUICK_LIMIT} from './upper-home-model.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const fmt=n=>n.toLocaleString('ja-JP');
export function upperHomePanel({pool,grade,state,host,onStart}){
 const plan=upperHomePlan(pool,grade,state),s=el('section',undefined,'panel upper-home');s.dataset.upperHome='';
 s.append(el('h2','今日は何を学ぶ？'),el('p','目的を選んで、すぐに学習を始めよう。','hint'));
 const tiles=el('div',undefined,'upper-home-grid');
 function content(b,tag,title,desc){b.append(el('span',tag,'upper-home-tag'),el('strong',title),el('small',desc));return b;}
 function button(id,tag,title,desc,fn,disabled=false){
  const b=content(el('button',undefined,'upper-home-choice'),tag,title,desc);b.type='button';b.dataset.homeAction=id;b.disabled=disabled;b.addEventListener('click',fn);tiles.append(b);return b;
 }
 function jump(selector,open=false){
  const target=host.querySelector(selector);if(!target)return;
  if(open){const details=target.querySelector('details');if(details)details.open=true;}
  const heading=target.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  target.scrollIntoView({block:'start'});
 }
 const todayCount=plan.today.length,reviewCount=plan.review.length;
 const todayNote=state?(todayCount?'復習期限が来た語から優先・最大'+QUICK_LIMIT+'枚':'今日のおすすめは確認済み。自由に練習できます。'):'記録なしで見本を確認・最大'+QUICK_LIMIT+'枚';
 button('today','01 今日の学習',todayCount?todayCount+'枚を始める':'今日の練習を終えました',todayNote,()=>onStart(plan.today,plan.todayMode),!todayCount);
 button('review','02 復習',state?'期限到来 '+fmt(plan.metrics.due)+'枚':'記録なし',state?(reviewCount?'今すぐ復習 '+reviewCount+'枚':'期限が来たカードはありません'):'保存済み記録を保護しています',()=>onStart(plan.review,'review'),!reviewCount);
 button('diagnostic','03 弱点診断','6分野の診断・計画',state?'自己評価をもとに学習計画を立てる':'記録を確認できないため利用不可',()=>jump('[data-diagnostic]'),!state);
 button('fields','04 分野別','好きな分野を練習','読み・書き取り・四字熟語など',()=>jump('[data-home-fields]'));
 button('final','05 直前対策','受検直前7日間',state?'検定履歴と自己評価から集中対策':'記録を確認できないため利用不可',()=>jump('#final-review'),!state);
 const a=content(el('a',undefined,'upper-home-choice pack-link'),'06 実力確認','60分の練習検定','100問の独自構成・自己採点');a.href='mock.html?grade='+encodeURIComponent(grade);a.dataset.homeAction='mock';tiles.append(a);
 button('paper','07 紙の教材','問題冊子・暗記カード','7日・30日学習パックを作る',()=>jump('[data-study-pack]',true));
 s.append(tiles,el('p','出典付きの自己確認教材のみ。公式の合格判定ではありません。','hint'));return s;
}
