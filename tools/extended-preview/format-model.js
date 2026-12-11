// 2026年度第1回の公式大問配分を参考にした独立練習。公式問題・答案・採点規則は転載しない。
export const SOURCE={edition:'2026年度第1回',date:'2026-06-21',url:'https://www.kanken.or.jp/kanken/grades/sample/',pre1:'https://www.kanken.or.jp/kanken/grades/sample/data/outline_degree_example_j1m_3.pdf',one:'https://www.kanken.or.jp/kanken/grades/sample/data/outline_degree_example_1m_3.pdf'};
export const DURATION=3600000;
const u=(id,label,count,points,fields,note)=>({id,label,count,points,fields,note});
const s=(number,label,units)=>({number,label,units});
const read=()=>s(1,'読み',[u('on','音読み',20,1,['dict-on'],'単字の辞書音読み。公式の文章中の熟語読みとは異なる。'),u('kun','訓読み',10,1,['dict-kun'],'単字の辞書訓読み。文脈・送り仮名の公式形式は未再現。')]);
const idiom=(n)=>s(n,'四字熟語',[u('yoji-write','書き取り',10,2,['yoji-dict-write'],'既存の一字穴埋め。公式例の二字書き取りとは異なる。'),u('yoji-meaning','意味と読み',5,2,['yoji-recall'],'意味から熟語と読みを考える自己確認。語群・傍線読みの形式は未再現。')]);
const relation=n=>s(n,'対義語・類義語',[u('ant','対義語',5,2,['rel-ant'],'文脈に応じた対照語を思い出す。語群なし、校閲前。'),u('syn','類義語',5,2,['rel-syn'],'近い語を思い出す。語群なし、校閲前。')]);
const story=n=>s(n,'故事・成語・諺',[u('story','故事・成語・諺の書き取り',10,2,['story-write'],'全文または強調部分の書き取り案。個別出題形式・別解は未校閲。')]);
const passage=(n,w)=>s(n,'文章題',[u('pass-write','文章の書き取り',w,2,['classic-write','passage-write'],'古典抜粋・独自短文を使用。長文の連続問題ではない。'),u('pass-read','文章の読み',10,1,['classic-read','passage-read'],'古典抜粋・独自短文を使用。長文の連続問題ではない。')]);
export const BLUEPRINT={
 pre1:[read(),s(2,'表外の読み',[u('outside','常用漢字の表外読み',10,1,['format-outside'],'常用漢字表と辞書で照合した独自例文。')]),s(3,'熟語の読み・一字訓読み',[u('pair','熟語と訓読みの組',10,1,['format-pair'],'熟語の音読み・一字訓読みを5組10枠で出題。語義関係は校閲前。')]),s(4,'共通の漢字',[u('common','二つの文に共通する漢字',5,2,['format-common'],'二文共通の一字を読みの語群から考える独自例文。')]),s(5,'書き取り',[u('write','漢字の書き取り',20,2,['voc-write'],'一字穴埋めの見本確認。全文脈書き取り・同音異字群は未再現。')]),s(6,'誤字訂正',[u('correct','誤字訂正',5,2,['correction'],'一字置換した熟語の訂正。公式例の誤字・正字の二欄ではない。')]),idiom(7),relation(8),story(9),passage(10,5)],
 one:[read(),s(2,'書き取り',[u('write','漢字の書き取り',18,2,['voc-write'],'一字穴埋めの見本確認。全文脈書き取り・同音異字群は未再現。'),u('national','国字の書き取り',2,2,['kokuji-write'],'国字指定の文脈書き取り。例文の人的校閲前。')]),s(3,'語選択・書き取り',[u('word-bank','意味から語を選び書く',5,2,['format-wordbank'],'語群と語義から漢字を書く独自問題。')]),idiom(4),s(5,'熟字訓・当て字',[u('special','熟字訓・当て字の読み',10,1,['special-gikun','special-ateji','jukujikun'],'辞書タグ・付表から読みを確認。公式分類・出題範囲は未確認。')]),s(6,'熟語の読み・一字訓読み',[u('pair','熟語と訓読みの組',10,1,['format-pair'],'熟語の音読み・一字訓読みを5組10枠で出題。語義関係は校閲前。')]),relation(7),story(8),passage(9,10)]
};
const order=(a,b)=>a<b?-1:a>b?1:0;
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;};
export function blueprint(grade){
 const sections=BLUEPRINT[grade];if(!sections||!['pre1','one'].includes(grade))throw Error('級不正');
 const units=sections.flatMap(x=>x.units);
 if(new Set(units.map(x=>x.id)).size!==units.length||sections.some((x,i)=>x.number!==i+1)||units.reduce((n,x)=>n+x.count*x.points,0)!==200||units.reduce((n,x)=>n+x.count,0)!==130)throw Error('大問構成不正');
 return sections;
}
function eligible(q,unit,pool){
 if(!q||typeof q.id!=='string'||typeof q.word!=='string'||!q.word||!['source-matched','dictionary-matched','unreviewed'].includes(q.reviewStatus)||q.gradeScopeVerified!==false)return false;
 if(!unit.fields.some(f=>pool.specialGroups?.has(f)?pool.specialGroups.get(f).has(q.id):q.field===f))return false;
 if(['ant','syn'].includes(unit.id))return q.id.endsWith('-recall-0')||q.id.endsWith('-recall-1');
 return true;
}
function dedupKey(q){
 // 文章の別の設問が同じ本文で答えを見せないよう、同じ本文・同じ表記は同一回では再利用しない。
 return q.passageTitle&&['classical-original','essay','idiom'].includes(q.passageKind)?'passage:'+q.passageTitle:'word:'+q.word;
}
function candidates(pool,unit,seed){
 return [...pool.reference,...pool.drafts].filter(q=>eligible(q,unit,pool)).map(q=>({q,rank:hash(seed+'|'+q.id)})).sort((a,b)=>{
  // 原文のある問題を先に、他は固定シードで散らす。
  const classic=q=>q.field.startsWith('classic-')?0:1;
  return classic(a.q)-classic(b.q)||a.rank-b.rank||order(a.q.id,b.q.id);
 }).map(x=>x.q);
}
export function buildFormatPlan(pool,grade,seed,sectionNumber=null){
 if(typeof seed!=='string'||!seed||!Array.isArray(pool.reference)||!Array.isArray(pool.drafts))throw Error('抽出条件不正');
 const all=blueprint(grade),sections=sectionNumber===null?all:all.filter(x=>x.number===sectionNumber);
 if(!sections.length)throw Error('大問不正');
 const units=sections.flatMap(x=>x.units.map(y=>({...y,section:x.number})));
 const lists=new Map(units.map(x=>[x.id,candidates(pool,x,seed)]));
 const chosen=new Map(units.map(x=>[x.id,[]])),words=new Set(),keys=new Set(),ids=new Set();
 // 少ない候補から優先。配分を満たさない場合も他分野からの水増しはしない。
 const priority=[...units].sort((a,b)=>lists.get(a.id).length/listsize(a)-lists.get(b.id).length/listsize(b)||a.section-b.section);
 function listsize(x){return x.count;}
 for(const unit of priority){
  const out=chosen.get(unit.id);
  if(unit.id==='pair'){
   const groups=new Map();for(const q of lists.get(unit.id)){if(!q.formatPair)continue;if(!groups.has(q.formatPair))groups.set(q.formatPair,[]);groups.get(q.formatPair).push(q);}
   for(const group of groups.values()){
    const pair=['on','kun'].map(part=>group.find(q=>q.formatPairPart===part));
    if(pair.some(q=>!q)||new Set(pair.map(q=>q.word)).size!==2||pair.some(q=>words.has(q.word)||keys.has(dedupKey(q))||ids.has(q.id)))continue;
    for(const q of pair){words.add(q.word);keys.add(dedupKey(q));ids.add(q.id);out.push(q);}
    if(out.length===unit.count)break;
   }
   continue;
  }
  for(const q of lists.get(unit.id)){
   if(words.has(q.word)||keys.has(dedupKey(q))||ids.has(q.id))continue;
   words.add(q.word);keys.add(dedupKey(q));ids.add(q.id);out.push(q);if(out.length===unit.count)break;
  }
 }
 const rows=units.map(unit=>{const cards=chosen.get(unit.id);return {...unit,available:new Set(lists.get(unit.id).map(q=>q.word)).size,selected:cards.length,missing:unit.count-cards.length,cards,formatVerified:false};});
 const questions=rows.flatMap(row=>row.cards.map(q=>({card:q,unit:row.id,section:row.section,label:row.label})));
 return {grade,seed,sectionNumber,rows,questions,expected:units.reduce((n,x)=>n+x.count,0),officialPoints:units.reduce((n,x)=>n+x.count*x.points,0),missing:rows.reduce((n,x)=>n+x.missing,0),officialEquivalent:false};
}
export function summarize(plan,ratings){
 if(!Array.isArray(ratings)||ratings.length!==plan.questions.length||!ratings.every(r=>['good','again','blank'].includes(r)))throw Error('確認結果不正');
 const byUnit=new Map(plan.rows.map(r=>[r.id,{id:r.id,label:r.label,section:r.section,selected:r.selected,missing:r.missing,good:0,again:0,blank:0}]));
 plan.questions.forEach((q,i)=>byUnit.get(q.unit)[ratings[i]]++);
 return {rows:[...byUnit.values()],good:ratings.filter(r=>r==='good').length,again:ratings.filter(r=>r==='again').length,blank:ratings.filter(r=>r==='blank').length,total:ratings.length,missing:plan.missing};
}

// Phase 19A: 純粋な答案・確認状態の集計。
export function answerOverview(responses,ratings){
 if(!Array.isArray(responses)||!Array.isArray(ratings)||responses.length!==ratings.length)throw Error('答案・確認数不一致');
 const items=responses.map((r,i)=>{
  if(!r||typeof r.text!=='string'||typeof r.paper!=='boolean'||typeof r.flag!=='boolean')throw Error('答案形式不正');
  const answered=!!r.text.trim()||r.paper,mark=ratings[i];
  if(mark!==null&&!(answered?['good','again'].includes(mark):mark==='blank'))throw Error('確認結果不正');
  return {answered,flagged:r.flag,marked:mark!==null,mark};
 });
 return {items,total:items.length,answered:items.filter(x=>x.answered).length,flagged:items.filter(x=>x.flagged).length,marked:items.filter(x=>x.marked).length,unanswered:items.filter(x=>!x.answered).length,pending:items.filter(x=>!x.marked).length};
}
export function nextPending(ratings,position){
 if(!Array.isArray(ratings)||!Number.isInteger(position)||position<0||position>=ratings.length)throw Error('確認位置不正');
 const next=ratings.findIndex((v,i)=>v===null&&i>position);
 return next>=0?next:ratings.indexOf(null);
}

// 公開前監査用。同じ適格条件を使うが、候補数は採点可能性・公式範囲を意味しない。
export function formatInventory(pool,grade){
 return blueprint(grade).flatMap(section=>section.units.map(unit=>{
  const refs=pool.reference.filter(q=>eligible(q,unit,pool)),drafts=pool.drafts.filter(q=>eligible(q,unit,pool)),all=[...refs,...drafts];
  const words=qs=>new Set(qs.map(q=>q.word)).size;
  const pairs=new Map();
  if(unit.id==='pair')for(const q of all){if(!q.formatPair)continue;if(!pairs.has(q.formatPair))pairs.set(q.formatPair,[]);pairs.get(q.formatPair).push(q);}
  const completePairs=unit.id==='pair'?[...pairs.values()].filter(qs=>{const on=qs.find(q=>q.formatPairPart==='on'),kun=qs.find(q=>q.formatPairPart==='kun');return on&&kun&&on.word!==kun.word;}).length:null;
  return {section:section.number,sectionLabel:section.label,id:unit.id,label:unit.label,required:unit.count,points:unit.points,reference:refs.length,drafts:drafts.length,referenceWords:words(refs),draftWords:words(drafts),uniqueWords:words(all),completePairs,note:unit.note};
 }));
}
