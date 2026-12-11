// 学習室内の紙教材入口。分野・枚数は大きな選択ボタンで操作する。
import {CARD_DOMAINS,CARD_MODES,makePocketCards} from './pocket-card-model.js';
import {openPocketCards} from './pocket-card-print.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
export function pocketCardPanel({pool,grade,state=null}){
 const s=el('section',undefined,'panel diagnostic-panel');s.dataset.pocketCards='';
 s.append(el('h2','紙で学ぶ｜持ち歩き暗記カード'),el('p','漢字の表記を見て読みを思い出すカード。A4片面で印刷し、切って折るだけで使えます。','learn-note'));
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','暗記カードを作る'));
 let domain='all',mode='basic',count=12,seed=0,plan=null,ready=false;
 const groups=[],summary=el('div',undefined,'diagnostic-plan-summary'),status=el('p','','hint');
 summary.dataset.cardsResult='';status.setAttribute('role','status');
 function choices(title,key,items,value,set){
  const block=el('div'),grid=el('div',undefined,'learn-grid'),buttons=[];
  grid.setAttribute('role','group');grid.setAttribute('aria-label',title);
  for(const [id,label,note] of items){
   const b=btn('',()=>{set(id);refresh();},'learn-choice');b.dataset[key]=String(id);if(key==='cardsMode'&&id!=='basic'&&!state)b.disabled=true;b.append(el('strong',label),el('small',note));grid.append(b);buttons.push([id,b]);
  }
  groups.push({buttons,value});block.append(el('h3',title),grid);return block;
 }
 const purpose=choices('1. 学習の目的','cardsMode',[["basic","基本練習","出典付きの読みを広く練習"],["again","苦手な読み","最後の自己評価が「もう一度」の語だけ"],["due","期限が来た復習","復習期限が来た語を優先"]],()=>mode,v=>mode=v);
 const subject=choices('2. 学習分野','cardsDomain',Object.entries(CARD_DOMAINS).map(([id,label])=>[id,label,{all:'3分野を順に配分',idiom:'四字熟語の読み',word:'辞書掲載の語の読み',special:'特殊読みの候補'}[id]]),()=>domain,v=>domain=v);
 const quantity=choices('3. カードの枚数','cardsCount',[[4,'4枚','お試し・A4 1枚'],[12,'12枚','A4 最大3枚'],[24,'24枚','A4 最大6枚']],()=>count,v=>count=v);
 const shuffle=btn('別のカードを選ぶ',()=>{seed++;refresh();});shuffle.dataset.cardsShuffle='';
 const print=btn('暗記カードを印刷・PDF保存',()=>{try{if(plan?.rows.length)openPocketCards(plan);}catch(e){status.textContent=e instanceof Error?e.message:'印刷用ページを開けません。';}},'learn-action');print.dataset.cardsPrint='';
 function refresh(){
  ready=true;status.textContent='';
  for(const g of groups)for(const [id,b] of g.buttons)b.setAttribute('aria-pressed',String(id===g.value()));
  try{
   plan=makePocketCards(pool,grade,{domain,count,mode,state,seed:'cards-'+seed});
   summary.replaceChildren(el('strong','収録 '+plan.rows.length+' / '+count+'枚'),el('p',CARD_MODES[mode]+' ／ A4片面 '+plan.pages+'ページ予定 ／ セット '+plan.code));
   if(plan.missing)summary.append(el('p','候補不足 '+plan.missing+'枚。重複や対象外の語で補いません。','hint'));
   if(plan.rows.length){
    const sample=el('div',undefined,'learn-grid'),q=plan.rows[0],a=el('div',undefined,'diagnostic-row'),b=el('div',undefined,'diagnostic-row');
    a.append(el('strong','表｜問題'),el('p',q.word,'learn-glyph'));
    b.append(el('strong','裏｜見本'),el('p',q.solution),el('small','切り取って中央を山折り'));
    sample.append(a,b);summary.append(sample);
   }else summary.append(el('p',mode==='basic'?'作成できるカードがありません。分野を選び直してください。':mode==='again'?'この分野に「もう一度」の読み記録がありません。学習室で自己評価してから利用してください。':'この分野に期限が来た読みカードがありません。','hint'));
  }catch{plan=null;summary.replaceChildren(el('p','カードの条件を確認できません。','error'));}
  print.disabled=!plan?.rows.length;shuffle.disabled=!plan?.rows.length||plan.available<2||mode!=='basic';
 }
 print.disabled=true;shuffle.disabled=true;
 details.addEventListener('toggle',()=>{if(details.open&&!ready)refresh();});
 details.append(purpose,...(!state?[el('p','学習記録を安全に読み込めないため基本練習だけ利用できます。既存記録は変更しません。','hint')]:[]),subject,quantity,summary,shuffle,print,status,el('p','語義は校閲前の資料を混ぜないため収録していません。辞書掲載の読みの自己確認用で、公式の出題級・別解は未確認です。苦手・期限の抽出は読みの自己評価だけを参照し、紙の記録は保存しません。','hint'));
 s.append(details);return s;
}
