// 開発限定・7日/30日の冊子を、既存の安全な印刷候補だけから作る。
import {paperCandidates} from './study-paper-model.js';
export function makeStudyBooklet(pool,grade,{days=7,perDay=5,domain='all',seed='booklet-0'}={}){
 const domains=['character','word','write','idiom','special','radical'];
 if(!['pre1','one'].includes(grade)||![7,30].includes(days)||![5,10].includes(perDay)||!['all',...domains].includes(domain)||typeof seed!=='string'||!seed||seed.length>100)throw Error('冊子の条件不正');
 const candidates=paperCandidates(pool,grade).filter(q=>domain==='all'||q.domain===domain);
 const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;};
 const compare=(a,b)=>hash(seed+'|'+a.id)-hash(seed+'|'+b.id)||(a.id<b.id?-1:a.id>b.id?1:0);
 const groups=new Map(domains.map(d=>[d,candidates.filter(q=>q.domain===d).sort(compare)]));
 const cursor=new Map(domains.map(d=>[d,0])),available=new Set(candidates.map(q=>q.word)).size,target=days*perDay,total=Math.min(target,available),used=new Set(),selected=[];
 let next=0;
 // 分野が少ない日でも他の分野から水増しせず、選択範囲の中だけで順に配分する。
 while(selected.length<total){
  let found=false;
  for(let offset=0;offset<domains.length;offset++){
   const i=(next+offset)%domains.length,d=domains[i],list=groups.get(d);
   let at=cursor.get(d);
   while(at<list.length&&used.has(list[at].word))at++;
   if(at===list.length){cursor.set(d,at);continue;}
   const q=list[at];cursor.set(d,at+1);used.add(q.word);selected.push(q);next=(i+1)%domains.length;found=true;break;
  }
  if(!found)throw Error('冊子の抽出件数不一致');
 }
 const schedule=[];let at=0;
 // 不足時は前半だけに偏らせず、全日程に可能な限り均等に配分する。
 for(let day=1;day<=days;day++){
  const n=Math.floor(total/days)+(day<=total%days?1:0),rows=selected.slice(at,at+n);at+=n;
  schedule.push({day,rows,missing:perDay-rows.length});
 }
 const pages=schedule.reduce((n,d)=>n+Math.ceil(d.rows.length/5),0);
 return {grade,domain,days,perDay,seed,available,total,missing:target-total,schedule,questionPages:pages+1,answerPages:pages+1};
}

// 問題冊子と解答冊子、攻略ガイドが同じ番号を参照する。従来の番号算出は維持する。
export function bookletSetCode(plan){
 let hash=2166136261;
 for(const ch of JSON.stringify([plan.grade,plan.domain,plan.days,plan.perDay,plan.schedule.map(d=>d.rows.map(q=>[q.id,q.prompt,q.solution]))]))hash=Math.imul(hash^ch.codePointAt(0),16777619);
 return (hash>>>0).toString(16).toUpperCase().padStart(8,'0');
}
