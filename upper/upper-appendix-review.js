// 訂正済み4枚の確認入口。旧記録の判定・上書き・消去は行わない。
import {APPENDIX_CORRECTIONS,APPENDIX_SOURCE,correctedAppendixCards,correctedAppendixHistoryCount} from './upper-appendix-corrections.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export function appendixReviewPanel({pool,grade,state,onStart}){
 const s=el('section',undefined,'panel');s.id='corrected-appendix';s.dataset.appendixReview='';
 s.append(el('h2','教材の訂正・再確認'));
 let cards;
 try{cards=correctedAppendixCards(pool,grade);}catch{s.append(el('p','訂正済み教材を確認できません。教材を読み直してください。','error'));return s;}
 const n=state?cards.filter(q=>Object.prototype.hasOwnProperty.call(state.ratings,q.id)).length:null;
 const note=el('p',n===null?'学習記録を確認できません。':n?'訂正対象のうち '+n+'枚に自己確認記録があります。':'訂正対象に自己確認記録はありません。','hint');note.dataset.appendixRecorded='';s.append(note);
 s.append(el('p','付表の転記誤りを4語訂正しました。記録には教材の個別版がないため、過去の確認が訂正前か後かは判定できません。以前の記録を消さず、必要に応じて見直しましょう。','learn-note'));
 const b=el('button','訂正した4枚を確認する','learn-action');b.type='button';b.dataset.appendixStart='';b.addEventListener('click',()=>onStart(cards));s.append(b);
 const d=el('details',undefined,'diagnostic-details');d.dataset.appendixDetails='';d.append(el('summary','訂正内容と原典を見る'));
 const list=el('ul');for(const c of APPENDIX_CORRECTIONS){const item=el('li',c.beforeWord+'（'+c.beforeReading+'） → '+c.word+'（'+c.reading+'）');list.append(item);}d.append(list);
 const a=el('a','文化庁・常用漢字表（PDF）');a.href=APPENDIX_SOURCE;a.target='_blank';a.rel='noopener noreferrer';d.append(a);s.append(d);return s;
}
export function appendixMockNotice(pool,grade,run){
 let count;try{count=correctedAppendixHistoryCount(correctedAppendixCards(pool,grade),run);}catch{return el('p','教材の訂正情報を確認できません。','hint');}
 if(!count)return null;
 const s=el('section',undefined,'diagnostic-row');s.dataset.appendixMockNotice='';
 s.append(el('h3','訂正対象を含む検定'),el('p','この回には訂正対象が '+count+'問あります。保存済みの教材版を特定できないため、当時の自己採点の正否を再判定しません。表示する見本は現在の教材です。過去の得点・答案は変更しません。','learn-note'));
 const a=el('a','訂正した教材を確認する','mock-final-link');a.href='learn.html?grade='+grade+'#corrected-appendix';s.append(a);return s;
}
