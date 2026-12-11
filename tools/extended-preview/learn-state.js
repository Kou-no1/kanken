// 上位級の保存形式と自己評価。開発版と出典付き公開候補で共用する。
export const VERSION='2026-12-09-fixed-1';
export const DAY=86400000;
export const GRADE_LABELS={pre1:'準1級',one:'1級'};
export const FIELD_LABELS={'dict-on':'音読み','dict-kun':'訓読み','dict-strokes':'基本画数','dict-radical':'古典部首','voc-read':'辞書の難読語','voc-write':'辞書の一字書き取り','voc-meaning':'難読語の意味','voc-recall':'意味から難読語','yoji-dict-read':'四字熟語の読み','yoji-dict-write':'四字熟語の一字書き取り','yoji-meaning':'四字熟語の意味','yoji-recall':'意味から四字熟語','yoji-context':'四字熟語の用例','yoji-compare':'似た熟語の比較','yoji-choice':'文脈から二択','yoji-structure':'四字熟語の構成','yoji-origin':'故事の由来','special-gikun':'義訓・熟字訓（辞書タグ）','special-ateji':'当て字（辞書タグ）','kokuji-read':'国字の読み','kokuji-write':'国字の書き取り','rel-ant':'対義語・対照語','rel-syn':'類義語・使い分け','rel-hom':'同音異義語','rel-context':'対義・類義語の文脈練習','rel-kun':'同訓異字','geo-name':'地名・国名の当て字','classic-read':'古典原文の読み','classic-write':'古典原文の書き取り','classic-meaning':'古典原文の意味','story-read':'故事成語・諺の読み','story-origin':'故事成語・諺の由来','story-write':'故事成語・諺の書き取り','format-outside':'常用漢字の表外読み','format-pair':'熟語と一字訓','format-common':'二文に共通する漢字','format-wordbank':'語選択・書き取り','passage-read':'文章の読み','passage-write':'文章の書き取り','passage-comprehension':'文章の内容理解','correction':'誤字訂正','glyph-compare':'旧字体・字体の比較',yomi:'難読語',kakitori:'書き取り',jukujikun:'付表・熟字訓候補',ateji:'当て字候補',kokuji:'国字候補',variant:'字体',kotowaza:'故事成語・諺',classical:'文語・文章語',yoji:'四字熟語'};
const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const owns=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
export function storageKey(grade){if(!owns(GRADE_LABELS,grade))throw Error('級不正');return 'kanken_extended_'+grade+'_selfcheck_v1';}
export function newState(grade){storageKey(grade);return {version:1,revision:VERSION,grade,ratings:{}};}
export function parseState(raw,grade,byId){
 if(raw===null||raw===undefined)return newState(grade);
 const data=JSON.parse(raw);
 if(!obj(data)||data.version!==1||data.revision!==VERSION||data.grade!==grade||!obj(data.ratings))throw Error('記録の版・級が不一致');
 for(const [id,r] of Object.entries(data.ratings)){
  if(!byId.has(id)||!obj(r)||!['good','again'].includes(r.rating)||!Number.isSafeInteger(r.seen)||r.seen<1||!Number.isInteger(r.streak)||r.streak<0||r.streak>5||!Number.isSafeInteger(r.lastAt)||r.lastAt<0||!Number.isSafeInteger(r.dueAt)||r.dueAt<r.lastAt)throw Error('記録の形式不正');
 }
 return data;
}
export function studyMetrics(pool,state,now){
 let seen=0,due=0,again=0;
 for(const q of pool){const r=state.ratings[q.id];if(r){seen++;if(r.dueAt<=now)due++;if(r.rating==='again')again++;}}
 return {total:pool.length,seen,newCount:pool.length-seen,due,again};
}
export function matchesStudyField(q,field,groups=null){return field==='all'||(groups?.has(field)?groups.get(field).has(q.id):q.field===field);}
export function selectStudyCards(pool,state,{field='all',mode='recommended',limit=10,now=Date.now(),exclude=[],groups=null}={}){
 if(!['recommended','review','new','free'].includes(mode)||![5,10,20,30].includes(limit)||field!=='all'&&!owns(FIELD_LABELS,field))throw Error('学習条件が不正');
 const excluded=new Set(exclude),items=pool.filter(q=>matchesStudyField(q,field,groups)&&!excluded.has(q.id)),due=[],fresh=[],later=[];
 for(const q of items){const r=state.ratings[q.id];if(!r)fresh.push(q);else if(r.dueAt<=now)due.push(q);else later.push(q);}
 due.sort((a,b)=>state.ratings[a.id].dueAt-state.ratings[b.id].dueAt||a.id.localeCompare(b.id));
 later.sort((a,b)=>state.ratings[a.id].dueAt-state.ratings[b.id].dueAt||a.id.localeCompare(b.id));
 const list=mode==='review'?due:mode==='new'?fresh:mode==='free'?[...due,...fresh,...later]:[...due,...fresh];
 return list.slice(0,limit);
}
export function rateStudyCard(state,byId,id,rating,now){
 if(!byId.has(id)||!['again','good'].includes(rating)||!Number.isSafeInteger(now)||now<0)throw Error('対象外の自己評価');
 const prev=state.ratings[id],last=Math.max(now,prev?.lastAt||0);
 const streak=rating==='again'?0:Math.min(5,(prev?.streak||0)+1);
 const days=[0,1,3,7,14,30][streak];
 const record={rating,seen:Math.min(Number.MAX_SAFE_INTEGER,(prev?.seen||0)+1),streak,lastAt:last,dueAt:last+days*DAY};
 return {...state,ratings:{...state.ratings,[id]:record}};
}
