// 訂正の差分は見本を開いてから表示。字体の参照は採点・保存とは独立する。
import {correctionDifference,glyphIndex,searchGlyphIndex} from './character-compare-model.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
export function correctionCompare(card,grade){
 const d=correctionDifference(card),s=el('section',undefined,'character-compare');s.dataset.correctionCompare='';
 s.append(el('h3','どの一字が違う？'),el('p','左から'+(d.index+1)+'文字目を、この例文の見本と比べます。','hint'));
 const grid=el('div',undefined,'glyph-study-pair');
 for(const [key,label,chars,cp] of [['wrong','問題の置換表記',d.wrong,d.wrongCodepoint],['expected','見本の表記',d.expected,d.expectedCodepoint]]){
  const tile=el('div'),word=el('p',undefined,'correction-word');tile.dataset.correctionSide=key;
  for(const [i,c] of chars.entries()){
   const cell=el(i===d.index?'mark':'span',c);if(i===d.index)cell.dataset.changed='';word.append(cell);
  }
  tile.append(el('span',label),word,el('small',cp));grid.append(tile);
 }
 s.append(grid,el('p','ここでは意図的に置換された一字を比較します。異体字・別解の可否を判定する機能ではありません。','learn-note'));
 const a=el('a','熟語の辞書異表記を調べる');a.href='spellings.html?'+new URLSearchParams({grade,q:card.answer,exact:'1'}).toString();s.append(a);
 return s;
}
export function glyphFinder({pool,grade,onStart}){
 const rows=glyphIndex(pool,grade),s=el('section',undefined,'diagnostic-panel');s.dataset.glyphFinder='';
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','字体を探す・選んで練習（'+rows.length+'組）'));s.append(details);
 const form=el('form',undefined,'diagnostic-plan'),label=el('label','漢字1字または Unicode（例：亞、U+4E9E）'),input=el('input');
 input.type='search';input.maxLength=12;input.placeholder='漢字 または U+4E9E';input.dataset.glyphQuery='';label.append(input);
 const submit=el('button','検索');submit.type='submit';submit.dataset.glyphSearch='';
 const reset=btn('すべて表示',()=>{input.value='';query='';page=0;draw();});form.append(label,submit,reset);
 const body=el('div'),status=el('p','','hint');status.setAttribute('role','status');status.dataset.glyphResult='';
 const pages=el('div',undefined,'buttons'),prev=btn('前の24組',()=>{page--;draw();}),next=btn('次の24組',()=>{page++;draw();});
 prev.dataset.glyphPrev='';next.dataset.glyphNext='';pages.append(prev,next);
 const start=btn('表示中の字体を練習する',()=>{if(visible.length)onStart(visible.map(r=>r.card));},'learn-action');start.dataset.glyphStart='';
 let page=0,query='',visible=[],ready=false;
 function draw(){
  const matched=searchGlyphIndex(rows,query),pagesCount=Math.max(1,Math.ceil(matched.length/24));page=Math.max(0,Math.min(page,pagesCount-1));visible=matched.slice(page*24,page*24+24);body.replaceChildren();
  status.textContent=matched.length+'組 ／ '+(page+1)+' / '+pagesCount+'ページ';
  if(!matched.length)body.append(el('p','一致する資料上の関係はありません。未収録は誤字や不許容を意味しません。','hint'));
  const grid=el('div',undefined,'learn-grid');
  for(const r of visible){
   const b=btn('',()=>onStart([r.card]),'learn-choice');b.dataset.glyphPairId=r.id;
   const glyphs=el('strong',r.old+' → '+r.parent,'glyph-finder-pair');
   b.append(glyphs,el('small','康熙字典体 → 通用字体'),el('small',r.oldCodepoint+' → '+r.parentCodepoint));grid.append(b);
  }
  body.append(grid);prev.disabled=page===0;next.disabled=page+1>=pagesCount;start.disabled=!visible.length;
 }
 form.addEventListener('submit',e=>{e.preventDefault();query=input.value;page=0;draw();});
 details.addEventListener('toggle',()=>{if(!details.open||ready)return;ready=true;details.append(el('p','常用漢字表に対応関係が記録された組だけを表示。字形の表示は端末フォントに依存します。検定の許容字体は未確認です。検索した字体の練習は記録しません。','learn-note'),form,status,body,pages,start);draw();});
 return s;
}
