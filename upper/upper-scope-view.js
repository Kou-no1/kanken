// 学習者が利用可能な練習と不足分野を見分けられるようにする。
import {upperScopeReport} from './upper-scope-model.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export function upperScopePanel({pool,grade,onNavigate,onChoose}){
 const s=el('section',undefined,'panel');s.dataset.upperScope='';s.id='upper-scope';s.append(el('h2','公式の出題分野と収録教材'));
 const details=el('details',undefined,'diagnostic-details'),body=el('div'),status=el('p','','hint');status.setAttribute('role','status');
 details.append(el('summary','何を練習できる？ 未収録の分野も確認する'),body,status);s.append(details);
 let ready=false;
 details.addEventListener('toggle',()=>{
  if(!details.open||ready)return;
  try{
   const r=upperScopeReport(pool,grade);
   body.append(el('p',r.label+'の公式対象字数は約'+r.targetApprox.toLocaleString('ja-JP')+'字。この候補は'+r.totalCards.toLocaleString('ja-JP')+'枚の出典付きカードを収録。字数とカード数は別の指標です。','learn-note'));
   const source=el('a','漢検協会の各級の概要・採点基準');source.href=r.source;source.target='_blank';source.rel='noopener noreferrer';
   const p=el('p');p.append(source,document.createTextNode('（概要確認日：'+r.checked+'）'));body.append(p,el('p','次の一覧は概要にある領域と実装の対応表で、網羅率・公式採点・合格保証ではありません。分野間でカードは重複するため、枚数は合算しないでください。','hint'));
   const grid=el('div',undefined,'learn-grid');
   for(const row of r.rows){
    const card=el('article',undefined,'diagnostic-row');card.dataset.scopeId=row.id;card.dataset.scopeStatus=row.status;
    card.append(el('h3',row.label),el('strong',row.questions?'例文練習 '+row.questions+'問':row.count?'出典付き練習 '+row.count.toLocaleString('ja-JP')+'枚':'この候補では未収録'),el('p',row.note,'hint'));
    if(row.questions){
     const b=el('button','同音・同訓異字を練習');b.type='button';
     b.addEventListener('click',()=>onNavigate('homophones'));card.append(b);
    }
    for(const f of row.fields){const b=el('button',f.label+'を練習（'+f.count.toLocaleString('ja-JP')+'枚）');b.type='button';b.dataset.scopeField=f.field;b.addEventListener('click',()=>onChoose(f.field));card.append(b);}
    grid.append(card);
   }
   body.append(grid);ready=true;
  }catch{body.replaceChildren();status.textContent='収録状況を確認できません。教材を読み直してください。';}
 });
 return s;
}
