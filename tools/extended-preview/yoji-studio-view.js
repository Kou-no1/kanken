// 既存の学習室に四字熟語研究室を追加。校閲前の内容は採点・保存しない。
import {YOJI_FILTERS,buildYojiStudio,searchYojiStudio,yojiStudyRoute} from './yoji-studio-model.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
export function yojiStudioPanel({pool,grade,onStart}){
 const s=el('section',undefined,'panel diagnostic-panel yoji-studio');s.dataset.yojiStudio='';
 s.append(el('h2','四字熟語研究室'),el('p','読み・意味・用例をつなぎ、故事や二字ずつの構成、似た熟語の使い分けまで学びます。','learn-note'));
 let studio;
 try{studio=buildYojiStudio(pool,grade);}catch{s.append(el('p','四字熟語の関連資料を確認できません。通常学習は引き続き使えます。','error'));return s;}
 const metrics=el('div',undefined,'learn-metrics');
 for(const [label,n] of [['意味・用例のある語',studio.items.length],['故事・由来',studio.storyCount],['構成を学べる語',studio.structureCount],['使い分けの組',studio.pairCount]]){const c=el('div');c.append(el('strong',n.toLocaleString('ja-JP')),el('span',label));metrics.append(c);}
 s.append(metrics,el('p','辞書の読みは '+studio.dictionaryCount+'語。うち意味・用例等を接続した '+studio.items.length+'語を収録。語義・用例・故事の要約・比較は独自編集・校閲前です。公式の出題級は未確認。','hint'));
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','目的を選んで研究室を開く'));
 const label=el('label','漢字・読み・意味のキーワードで探す'),input=el('input');input.type='search';input.maxLength=80;input.placeholder='例：四面楚歌、こりつ';input.dataset.yojiStudioSearch='';label.append(input);
 const filters=el('div',undefined,'learn-grid');filters.setAttribute('role','group');filters.setAttribute('aria-label','学習目的');
 const descriptions={all:'読み・意味・用例・逆引き',story:'故事から意味を理解',structure:'前後の二字を読み解く',compare:'場面に合う語を選ぶ'};
 let filter='all',page=0;
 for(const [id,name] of Object.entries(YOJI_FILTERS)){
  const b=btn('',()=>{filter=id;page=0;draw();},'learn-choice');b.dataset.yojiStudioFilter=id;b.append(el('strong',name),el('small',descriptions[id]));filters.append(b);
 }
 const status=el('p','','hint');status.dataset.yojiStudioStatus='';status.setAttribute('role','status');
 const grid=el('div',undefined,'yoji-studio-grid'),pager=el('div',undefined,'buttons'),prev=btn('前のページ',()=>{page--;draw();}),next=btn('次のページ',()=>{page++;draw();});
 prev.dataset.yojiStudioPrev='';next.dataset.yojiStudioNext='';pager.append(prev,next);
 const launch=(row,kind,id)=>{const cards=yojiStudyRoute(row,kind,id);if(cards.length)onStart(cards);};
 function draw(){
  const r=searchYojiStudio(studio,{query:input.value,filter,page});page=r.page;
  for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.yojiStudioFilter===filter));
  status.textContent=r.total?r.total+'語｜'+(page+1)+' / '+r.pages+'ページ':'該当する語はありません。キーワードや目的を変えてください。';
  grid.replaceChildren();
  for(const row of r.items){
   const card=el('article',undefined,'diagnostic-row yoji-studio-card');card.dataset.yojiStudioWord=row.word;
   card.append(el('h3',row.word,'yoji-studio-word'));
   const guide=el('div',undefined,'yoji-studio-actions');
   const add=(kind,label,id)=>{const b=btn(label,()=>launch(row,kind,id),kind==='basic'?'learn-action':undefined);b.dataset.yojiStudioRoute=kind;if(id)b.dataset.yojiStudioPair=id;guide.append(b);};
   add('basic','読み・意味・用例を順に学ぶ');
   if(row.cards.story)add('story','故事から学ぶ');
   if(row.cards.structure)add('structure','二字ずつの構成を学ぶ');
   for(const p of row.pairs)add('compare',p.words.find(w=>w!==row.word)+' と使い分ける',p.id);
   card.append(guide);
   const preview=el('details',undefined,'diagnostic-details');preview.append(el('summary','読み・意味の見本を確認（校閲前）'),el('p',row.reading,'yoji-studio-reading'),el('p',row.cards.meaning.answer),el('small','辞書掲載の読み／意味は独自編集・校閲前'));
   const review=row.cards.meaning.dictionaryReview;
   if(review){
    const p=el('p',review.note+'（公式の許容解答は未確認）','hint');p.dataset.yojiDictionaryNote='';
    const a=el('a','語義の参照：漢字ペディア');a.href=review.url;a.target='_blank';a.rel='noopener noreferrer';a.dataset.yojiDictionaryLink='';
    preview.append(p,a);
   }
   card.append(preview);grid.append(card);
  }
  prev.disabled=page===0;next.disabled=page+1>=r.pages;
 }
 input.addEventListener('input',()=>{page=0;draw();});
 details.append(el('p','ここでの練習は理解を深めるための自己確認です。評価・採点・学習履歴には保存しません。','learn-note'),filters,label,status,grid,pager);
 s.append(details);draw();return s;
}
