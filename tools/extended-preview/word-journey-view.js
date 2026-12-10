// 語彙の読み・書き・意味・用例をつなぐ、記録しない学習ガイド。
import {buildWordJourneys,searchWordJourneys} from './word-journey.js';
import {WORD_THEMES} from './word-themes.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,action,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',action);return b;};
export function wordJourneyPanel({pool,grade,onStart}){
 const s=el('section',undefined,'panel diagnostic-panel');s.dataset.wordJourney='';
 s.append(el('h2','一つの語を深く学ぶ'),el('p','読み・書き取りから意味・用例・故事へ。同じ表記と辞書項目IDが一致する教材だけをつなぎます。','hint'));
 let rows;
 try{rows=buildWordJourneys(pool,grade);}catch{s.append(el('p','語彙の関連資料を確認できません。通常の学習は引き続き使えます。','error'));return s;}
 s.append(el('p','校閲前の意味・用例を含むため、ここでの確認は学習履歴・検定結果に保存しません。語の表記を先に見る学習用であり、理解度の測定ではありません。','learn-note'));
 if(!rows.length){s.append(el('p','現在、辞書と意味・用例を接続できる語はありません。','hint'));return s;}
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','関連教材のある '+rows.length.toLocaleString('ja-JP')+'語を探す'));
 const label=el('label','漢字または読みで探す'),input=el('input');input.type='search';input.maxLength=60;input.placeholder='例：あんど、四面楚歌';input.dataset.journeySearch='';label.append(input);
 const filters=el('div',undefined,'buttons');filters.setAttribute('role','group');filters.setAttribute('aria-label','語の種類');
 const status=el('p','','hint');status.setAttribute('role','status');
 const grid=el('div',undefined,'diagnostic-rows'),pager=el('div',undefined,'buttons');
 let kind='all',theme='all',page=0;
 const themes=el('div',undefined,'buttons');themes.setAttribute('role','group');themes.setAttribute('aria-label','語彙のテーマ');
 const themeLabels=new Map(WORD_THEMES);
 const classified=rows.filter(r=>r.kind==='vocab'&&themeLabels.has(r.theme)).length;
 const themeHint=el('p','テーマは学習のための編集上の分類です。分類済み '+classified+'語。四字熟語や未分類の語も「すべて」から学べます。','hint');
 for(const [key,name] of [['all','全テーマ'],...WORD_THEMES]){
  const count=key==='all'?null:rows.filter(r=>r.kind==='vocab'&&r.theme===key).length;
  const b=btn(name+(count===null?'':' '+count+'語'),()=>{theme=key;if(key!=='all')kind='vocab';page=0;draw();});b.dataset.journeyTheme=key;b.disabled=count===0;themes.append(b);
 }
 for(const [key,name] of [['all','すべて'],['yoji','四字熟語'],['vocab','その他の語']]){
  const b=btn(name,()=>{kind=key;theme='all';page=0;draw();});b.dataset.journeyKind=key;filters.append(b);
 }
 input.addEventListener('input',()=>{page=0;draw();});
 const prev=btn('前のページ',()=>{page=Math.max(0,page-1);draw();}),next=btn('次のページ',()=>{page++;draw();});
 prev.dataset.journeyPrev='';next.dataset.journeyNext='';pager.append(prev,next);
 function draw(){
  const r=searchWordJourneys(rows,{query:input.value,kind,theme,page,pageSize:8});page=r.page;
  for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.journeyKind===kind));
  for(const b of themes.children)b.setAttribute('aria-pressed',String(b.dataset.journeyTheme===theme));
  status.textContent=r.total?r.total+'語｜'+(page+1)+' / '+r.pages+'ページ':'該当する語はありません。テーマや読み・漢字を変えてみましょう。';
  grid.replaceChildren();
  for(const row of r.items){
   const card=el('article',undefined,'diagnostic-row');card.dataset.journeyWord=row.word;
   if(row.theme&&themeLabels.has(row.theme)){card.dataset.wordTheme=row.theme;card.append(el('small',themeLabels.get(row.theme)));}
   card.append(el('strong',row.word),el('small',row.steps.length+'段階の関連学習'));
   const list=el('ol',undefined,'journey-steps');
   for(const step of row.steps){const li=el('li',step.label);li.append(el('small',step.card.reviewStatus==='unreviewed'?'（校閲前）':'（辞書参照）'));list.append(li);}
   const start=btn(row.steps.length+'段階を学ぶ',()=>onStart(row),'learn-action');start.dataset.journeyStart='';
   card.append(list,start);grid.append(card);
  }
  prev.disabled=page===0;next.disabled=page+1>=r.pages;
 }
 details.append(label,filters,el('h3','テーマから選ぶ'),themes,themeHint,status,grid,pager);s.append(details);draw();return s;
}
