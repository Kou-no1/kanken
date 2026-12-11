// 完了した自己採点結果と未解消の復習対象を区別する。公式の合否は判定しない。
import {SECTIONS,resultFor,sectionFor} from './mock-model.js';
const validSection=id=>id==='all'||SECTIONS.some(s=>s.id===id);
const validReason=id=>['all','wrong','blank'].includes(id);
export function mockResultAnalysis(book,id){
 if(!['pre1','one'].includes(book?.grade)||!Array.isArray(book.history))throw Error('検定履歴不正');
 const i=book.history.findIndex(r=>r.id===id);
 if(i<0)throw Error('完了履歴がありません');
 const run=book.history[i],prior=i?book.history[i-1]:null;
 if(run.phase!=='done'||run.grade!==book.grade||prior&&(prior.phase!=='done'||prior.grade!==book.grade))throw Error('未完了・級違いの履歴');
 const current=resultFor(run),previous=prior?resultFor(prior):null;
 if(current.pending||previous?.pending)throw Error('未採点の履歴');
 const rows=current.rows.map((r,n)=>({...r,review:r.again+r.blank,delta:previous?r.good-previous.rows[n].good:null}));
 return {number:i+1,previousNumber:prior?i:null,score:current.score,previousScore:previous?.score??null,delta:previous?current.score-previous.score:null,rows};
}
export function mockReviewFilter(search,grade){
 const q=new URLSearchParams(search);
 if(q.get('grade')!==grade)return {section:'all',reason:'all'};
 const section=q.get('reviewSection'),reason=q.get('reviewReason');
 return {section:validSection(section)?section:'all',reason:validReason(reason)?reason:'all'};
}
export function mockReviewLink(grade,section='all',reason='all'){
 if(!['pre1','one'].includes(grade)||!validSection(section)||!validReason(reason))throw Error('復習リンク条件不正');
 return 'learn.html?'+new URLSearchParams({grade,reviewSection:section,reviewReason:reason}).toString()+'#final-review';
}
export function filterMockReview(rows,pool,{section='all',reason='all',limit=20}={}){
 if(!Array.isArray(rows)||!(pool?.byId instanceof Map)||!validSection(section)||!validReason(reason)||![5,10,20,30].includes(limit))throw Error('検定復習条件不正');
 const seen=new Set(),matched=[];
 for(const r of rows){
  if(!r?.mockPending||!['wrong','blank'].includes(r.reason)||seen.has(r.id)||pool.byId.get(r.id)!==r.card)throw Error('検定復習の対象不正');
  seen.add(r.id);const id=sectionFor(r.card,pool);
  if(!id)throw Error('検定の出題分野不正');
  if((section==='all'||section===id)&&(reason==='all'||reason===r.reason))matched.push(r);
 }
 return {available:matched.length,wrong:matched.filter(r=>r.reason==='wrong').length,blank:matched.filter(r=>r.reason==='blank').length,cards:matched.slice(0,limit).map(r=>r.card)};
}
