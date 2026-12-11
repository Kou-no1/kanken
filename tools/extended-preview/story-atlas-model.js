// 故事・意味・用例・参照先を分離して学ぶ。既存の校閲前カードだけを案内する。
import {storyReferenceNotes} from './classics-model.js';
const storyRef=url=>typeof url==='string'&&/^https:\/\/www\.kanjipedia\.jp\/kotoba\/\d+$/.test(url);
const validMeta=m=>m?.version===1&&m.reviewStatus==='unreviewed'&&m.gradeScopeVerified===false&&m.releaseStatus==='development-only';
const ownText=t=>typeof t==='string'&&t.trim().length>0;
const labels={pre1:'準1級側',one:'1級側'};
const comparisons=[
 {id:'fisher',words:['漁夫の利','鷸蚌の争い'],kind:'同じ故事・異なる視点',note:'漁師に当たる第三者が利益を得る点か、争った二者がともに損をする点かに注目する。'},
 {id:'dream',words:['邯鄲の夢','南柯の夢'],kind:'似た意味・異なる故事',note:'どちらも人生や栄華のはかなさを表す。前者は炊事が終わる前の夢、後者はアリの国での夢という場面で区別する。'}
];
export function makeStoryAtlas(classics,deep,context,yoji,grade,pool){
 if(!Object.prototype.hasOwnProperty.call(labels,grade)||!validMeta(classics?.metadata)||!Array.isArray(pool?.drafts)||!(pool.byId instanceof Map))throw Error('故事資料不正');
 const lookup=new Map(),rows=[],ids=new Set();
 const prefix='extended-'+(grade==='pre1'?1.5:1)+'-';
 function add(row,keys){
  if(!storyRef(row.url)||![row.word,row.reading,row.origin,row.story,row.meaning].every(ownText))throw Error('故事の参照・説明不正');
  if(ids.has(row.id)||keys.some(id=>!pool.drafts.some(q=>q.id===id&&q.word===row.word&&q.reviewStatus==='unreviewed'&&q.gradeScopeVerified===false&&q.referenceUrl===row.url)||pool.byId.has(id)))throw Error('故事カードの隔離不正');
  ids.add(row.id);rows.push({...row,grade,cards:keys,primaryTextVerified:false,reviewStatus:'unreviewed'});
 }
 for(const g of ['pre1','one']){
  if(!Array.isArray(classics.proverbs?.[g]))throw Error('故事の級不正');
  for(const r of classics.proverbs[g]){
   if(!storyRef(r.ref)||![r.word,r.reading,r.origin,r.meaning,r.story,r.example].every(ownText)||r.example.split('□').length!==2||lookup.has(r.word))throw Error('故事一覧不正');
   const {note,extra}=storyReferenceNotes(r);
   const row={usageNote:note,supplementalRef:extra,id:'proverb-'+r.id,word:r.word,reading:r.reading,origin:r.origin,meaning:r.meaning,story:r.story,example:r.example.replace('□',r.word),url:r.ref,kind:'proverb'};
   lookup.set(r.word,{...row,grade:g});
   if(g===grade)add(row,['read','origin','write'].map(s=>prefix+'classics-story-'+r.id+'-'+s));
  }
 }
 if(yoji&&deep&&context){
  if(!validMeta(deep.metadata)||!validMeta(context.metadata)||!Array.isArray(yoji.items)||!Array.isArray(deep.grades?.[grade]?.stories))throw Error('四字熟語故事資料不正');
  const words=new Map(yoji.items.map(r=>[r.word,r])),contexts=new Map(context.grades[grade].map(r=>[r.word,r]));
  for(const r of deep.grades[grade].stories){
   const w=words.get(r.word),c=contexts.get(r.word);if(!w||!c)throw Error('四字熟語の意味資料なし');
   add({id:'idiom-'+w.id,word:r.word,reading:w.readings.join('、'),origin:r.classic,meaning:c.meaning,lesson:r.lesson,story:r.story,example:c.context.replace('□',r.word),url:r.url,kind:'idiom'},[prefix+'yoji-deep-'+w.id+'-origin']);
  }
 }
 const related=comparisons.filter(c=>c.words.some(w=>lookup.get(w)?.grade===grade)).map(c=>({...c,rows:c.words.map(w=>{const r=lookup.get(w);if(!r)throw Error('比較対象なし');return r;})}));
 return {grade,label:labels[grade],rows,related,counts:{proverbs:rows.filter(r=>r.kind==='proverb').length,idioms:rows.filter(r=>r.kind==='idiom').length,cards:rows.reduce((n,r)=>n+r.cards.length,0)},releaseAllowed:false,primaryTextVerified:false,meaningVerified:false};
}
