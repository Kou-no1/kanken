// 学習室内の紙教材入口。分野・枚数は大きな選択ボタンで操作する。
import {CARD_DOMAINS,makePocketCards} from './pocket-card-model.js';
import {openPocketCards} from './pocket-card-print.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
export function pocketCardPanel({pool,grade}){
 const s=el('section',undefined,'panel diagnostic-panel');s.dataset.pocketCards='';
 s.append(el('h2','紙で学ぶ｜持ち歩き暗記カード'),el('p','漢字の表記を見て読みを思い出すカード。A4片面で印刷し、切って折るだけで使えます。','learn-note'));
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','暗記カードを作る'));
 let domain='all',count=12,seed=0,plan=null,ready=false;
 const groups=[],summary=el('div',undefined,'diagnostic-plan-summary'),status=el('p','','hint');
 summary.dataset.cardsResult='';status.setAttribute('role','status');
 function choices(title,key,items,value,set){
  const block=el('div'),grid=el('div',undefined,'learn-grid'),buttons=[];
  grid.setAttribute('role','group');grid.setAttribute('aria-label',title);
  for(const [id,label,note] of items){
   const b=btn('',()=>{set(id);refresh();},'learn-choice');b.dataset[key]=String(id);b.append(el('strong',label),el('small',note));grid.append(b);buttons.push([id,b]);
  }
  groups.push({buttons,value});block.append(el('h3',title),grid);return block;
 }
 const subject=choices('1. 学習分野','cardsDomain',Object.entries(CARD_DOMAINS).map(([id,label])=>[id,label,{all:'3分野を順に配分',idiom:'四字熟語の読み',word:'辞書掲載の語の読み',special:'特殊読みの候補'}[id]]),()=>domain,v=>domain=v);
 const quantity=choices('2. カードの枚数','cardsCount',[[4,'4枚','お試し・A4 1枚'],[12,'12枚','A4 最大3枚'],[24,'24枚','A4 最大6枚']],()=>count,v=>count=v);
 const shuffle=btn('別のカードを選ぶ',()=>{seed++;refresh();});shuffle.dataset.cardsShuffle='';
 const print=btn('暗記カードを印刷・PDF保存',()=>{try{if(plan?.rows.length)openPocketCards(plan);}catch(e){status.textContent=e instanceof Error?e.message:'印刷用ページを開けません。';}},'learn-action');print.dataset.cardsPrint='';
 function refresh(){
  ready=true;status.textContent='';
  for(const g of groups)for(const [id,b] of g.buttons)b.setAttribute('aria-pressed',String(id===g.value()));
  try{
   plan=makePocketCards(pool,grade,{domain,count,seed:'cards-'+seed});
   summary.replaceChildren(el('strong','収録 '+plan.rows.length+' / '+count+'枚'),el('p','A4片面 '+plan.pages+'ページ予定 ／ セット '+plan.code));
   if(plan.missing)summary.append(el('p','候補不足 '+plan.missing+'枚。重複や未確認の語で補いません。','hint'));
   if(plan.rows.length){
    const sample=el('div',undefined,'learn-grid'),q=plan.rows[0],a=el('div',undefined,'diagnostic-row'),b=el('div',undefined,'diagnostic-row');
    a.append(el('strong','表｜問題'),el('p',q.word,'learn-glyph'));
    b.append(el('strong','裏｜見本'),el('p',q.solution),el('small','切り取って中央を山折り'));
    sample.append(a,b);summary.append(sample);
   }else summary.append(el('p','作成できるカードがありません。分野を選び直してください。','hint'));
  }catch{plan=null;summary.replaceChildren(el('p','カードの条件を確認できません。','error'));}
  print.disabled=!plan?.rows.length;shuffle.disabled=!plan?.rows.length||plan.available<2;
 }
 print.disabled=true;shuffle.disabled=true;
 details.addEventListener('toggle',()=>{if(details.open&&!ready)refresh();});
 details.append(subject,quantity,summary,shuffle,print,status,el('p','語義は校閲前の資料を混ぜないため収録していません。辞書掲載の読みの自己確認用で、公式の出題級・別解は未確認です。','hint'));
 s.append(details);return s;
}
