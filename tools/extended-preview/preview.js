// 上位級の開発用教材確認と検索。
import {dictionaryCards} from './dictionary-cards.js';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={yomi:'難読語',kakitori:'書き取り',jukujikun:'付表・熟字訓候補',ateji:'当て字候補',kokuji:'国字候補',variant:'字体',kotowaza:'故事成語・諺',classical:'文語・文章語',yoji:'四字熟語','dict-on':'音読み','dict-kun':'訓読み','dict-strokes':'画数','dict-radical':'部首'};
const cache=new Map(),cardCache=new Map();
const get=path=>{if(!cache.has(path))cache.set(path,fetch('./data/'+path).then(r=>{if(!r.ok)throw Error('読み込み失敗');return r.json();}).catch(e=>{cache.delete(path);throw e;}));return cache.get(path);};
let grade='pre1',mode='practice',field='all',query='',filter='all',page=0,index=0,revealed=false,serial=0;
function pressed(selector,key,value){document.querySelectorAll(selector).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===value)));}
function searchText(value){return Array.from(String(value??'')).map(c=>c>='ァ'&&c<='ヶ'?String.fromCodePoint(c.codePointAt(0)-96):c).join('');}
function dictionaryDetails(k){
 if(!k)return '<p class="hint dictionary-missing">辞書未照合</p>';
 const rad=k.radical?(k.radical.glyph?esc(k.radical.glyph)+'（'+esc(k.radical.name||'名称未確認')+'）':'分類番号 '+k.radical.number+'・名称未確認'):'未確認';
 return '<dl class="dict-details"><div><dt>音</dt><dd>'+esc(k.on.join('・')||'記載なし')+'</dd></div><div><dt>訓</dt><dd>'+esc(k.kun.join('・')||'記載なし')+'</dd></div><div><dt>画数</dt><dd>'+esc(k.strokes===null?'未確認':k.strokes+'画')+(k.alternateStrokes.length?'（別画数 '+esc(k.alternateStrokes.join('・'))+'）':'')+'</dd></div><div><dt>古典部首</dt><dd>'+rad+'</dd></div></dl><p class="hint">辞書参照・級別読み範囲未確認</p>';
}
function reset(){page=0;index=0;revealed=false;}
function metric(n,label){return '<div><strong>'+esc(n)+'</strong>'+esc(label)+'</div>';}
async function render(){
 const token=++serial,host=$('#content');pressed('[data-grade]','grade',grade);pressed('[data-mode]','mode',mode);
 host.innerHTML='<p>教材を読み込んでいます。</p>';
 try{
 const [summary,dictSummary]=await Promise.all([get('summary.json'),get('dictionary-summary.json')]);if(token!==serial)return;
 const g=summary.grades[grade==='pre1'?'1.5':'1'];
 $('#metrics').innerHTML='<div class="metrics">'+metric(g.parentRows,'親字の候補件数')+metric(g.textCandidates,'文字データあり')+metric(g.unresolvedGlyphs,'未解決字形')+metric(g.questionCount,'練習素材')+metric(dictSummary.coverage[grade].matched,'辞書照合済み親字')+metric(dictSummary.coverage.cards[grade].total,'辞書確認カード')+'</div><p class="hint">候補件数は公式の対象漢字数ではありません。採点に使える字体も未確定です。</p>';
 $('#notes').innerHTML=[...summary.notes,...dictSummary.metadata.notes].map(n=>'<li>'+esc(n)+'</li>').join('');
 if(mode==='practice'||mode==='dict'){
  let pool;
  if(mode==='dict'){
   const selectedGrade=grade;
   if(!cardCache.has(selectedGrade)){
    const [indexData,dict]=await Promise.all([get(selectedGrade+'.json'),get('dictionary-'+selectedGrade+'.json')]);
    cardCache.set(selectedGrade,dictionaryCards(indexData.items,dict,selectedGrade));
   }
   pool=cardCache.get(selectedGrade);
  }else pool=(await get(grade+'-practice.json')).questions;
  if(token!==serial)return;
  const active=['all',...Object.keys(names).filter(f=>pool.some(q=>q.field===f))];if(!active.includes(field))field='all';
  const items=pool.filter(q=>(field==='all'||q.field===field)&&(mode!=='dict'||!query||q.word.includes(query)));
  index=Math.min(index,Math.max(0,items.length-1));const q=items[index];
  host.innerHTML='<p class="hint">'+(mode==='dict'?'辞書の内容を思い出す確認カードです。音訓、画数、部首を選んで練習できます。検定の出題範囲や採点基準は未確認です。':'自主練習です。級別の出題範囲、別解、読みの分類は未確認。紙に書くか頭の中で考え、見本を確認してください。')+' 正誤や得点は保存しません。</p><div class="buttons" role="group" aria-label="分野">'+active.map(f=>'<button type="button" data-field="'+esc(f)+'" aria-pressed="'+(f===field)+'">'+esc(f==='all'?'すべて':names[f])+' '+pool.filter(q=>f==='all'||q.field===f).length+'</button>').join('')+'</div>';
  if(mode==='dict')host.innerHTML+='<div class="filters"><label for="dict-query">漢字で絞り込む</label><input type="search" id="dict-query" value="'+esc(query)+'" placeholder="例：鞍"><button type="button" id="dict-search">検索</button><button type="button" id="dict-clear">絞り込み解除</button></div><p class="hint">該当カード '+items.length+'枚</p>';
  if(q){host.innerHTML+='<article class="practice-card"><p class="eyebrow">'+(index+1)+' / '+items.length+'問｜'+esc(names[q.field])+'｜'+(q.reviewStatus==='dictionary-matched'?'KANJIDIC2 参照':q.reviewStatus==='source-matched'?'付表参照':'独自問題・校閲前')+'</p><h3>'+esc(q.prompt)+'</h3>'+(q.mode==='writing'?'<div class="paper-space" aria-label="紙に書いて練習"></div>':'')+'<button type="button" id="reveal" aria-expanded="'+revealed+'">'+(revealed?'見本を隠す':'見本と説明を見る')+'</button>'+(revealed?'<div class="answer"><strong>'+esc(q.answer)+'</strong><p>'+esc(q.explanation)+'</p></div>':'')+'<div class="pager"><button type="button" id="prev" '+(index===0?'disabled':'')+'>前の問題</button><button type="button" id="next" '+(index>=items.length-1?'disabled':'')+'>次の問題</button></div></article>';}
  else host.innerHTML+='<p>'+ (mode==='dict'?'該当するカードがありません。分野・漢字の絞り込みを変更してください。':'この分野の素材は準備中です。')+'</p>';
  if(mode==='dict'&&items.length)host.innerHTML+='<div class="filters card-jump"><label for="card-number">カード番号</label><input type="number" id="card-number" min="1" max="'+items.length+'" required value="'+(index+1)+'"><button type="button" id="card-go">移動</button><button type="button" id="card-ten" '+(index>=items.length-1?'disabled':'')+'>10枚先へ</button></div>';
  const dictSearch=()=>{query=$('#dict-query').value.trim();reset();render();};
  $('#dict-search')?.addEventListener('click',dictSearch);
  $('#dict-query')?.addEventListener('keydown',e=>{if(e.key==='Enter')dictSearch();});
  $('#dict-clear')?.addEventListener('click',()=>{query='';reset();render();});
  const jump=()=>{const input=$('#card-number'),n=Number(input.value);if(!Number.isInteger(n)||n<1||n>items.length){input.reportValidity();return;}index=n-1;revealed=false;render();};
  $('#card-go')?.addEventListener('click',jump);
  $('#card-number')?.addEventListener('keydown',e=>{if(e.key==='Enter')jump();});
  $('#card-ten')?.addEventListener('click',()=>{index=Math.min(index+10,items.length-1);revealed=false;render();});
  host.querySelectorAll('[data-field]').forEach(b=>b.addEventListener('click',()=>{field=b.dataset.field;reset();render();}));
  $('#reveal')?.addEventListener('click',()=>{revealed=!revealed;render();});
  $('#prev')?.addEventListener('click',()=>{index--;revealed=false;render();});
  $('#next')?.addEventListener('click',()=>{index++;revealed=false;render();});
 }else{
  const key=mode==='variants'?'variants':grade;
  const [data,dict]=await Promise.all([get(key+'.json'),get('dictionary-'+key+'.json')]);if(token!==serial)return;
  const rows=mode==='variants'?data.filter(v=>grade==='one'||v.label!=='1級'):data.items;
  const matches=rows.filter(x=>(filter==='all'||(filter==='missing'?x.char===null:x.char!==null))&&(!query||[x.char,x.parentChar,x.id,x.group,...(dict[x.char]?.on||[]),...(dict[x.char]?.kun||[]),dict[x.char]?.radical?.name,dict[x.char]?.radical?.glyph].some(v=>searchText(v).includes(searchText(query)))));
  const total=Math.max(1,Math.ceil(matches.length/40));page=Math.min(page,total-1);
  host.innerHTML='<p class="hint">'+(mode==='variants'?'字体の関係候補を表示します。同値採点には使用しません。':'字形が未解決の項目はIDを残し、推測で補いません。')+'</p><div class="filters"><label for="query">漢字・読み・部首・ID</label><input id="query" type="search" placeholder="例：鞍、アン、革"  value="'+esc(query)+'"><button type="button" id="search">検索</button></div><div class="buttons" role="group" aria-label="字形の状態">'+[['all','すべて'],['text','文字あり'],['missing','字形未解決']].map(([k,label])=>'<button type="button" data-filter="'+k+'" aria-pressed="'+(filter===k)+'">'+label+'</button>').join('')+'</div><p>'+matches.length+'件｜'+(page+1)+' / '+total+'ページ</p><div class="result-list">'+matches.slice(page*40,page*40+40).map(x=>'<article class="entry"><div class="glyph">'+(x.char?esc(x.char):'未解決')+(mode==='variants'?' → '+(x.parentChar?esc(x.parentChar):'未解決'):'')+'</div><strong>'+esc(x.kind)+'・'+esc(x.label)+'</strong><small>'+esc(x.id)+'</small><small>'+esc(x.group)+'</small>'+(mode==='variants'?'<small>同値関係：未確認</small>':'')+dictionaryDetails(dict[x.char])+'</article>').join('')+'</div><div class="pager"><button id="prev" type="button" '+(page===0?'disabled':'')+'>前へ</button><button id="next" type="button" '+(page>=total-1?'disabled':'')+'>次へ</button></div>';
  const search=()=>{query=$('#query').value.trim();page=0;render();};
  $('#search').addEventListener('click',search);$('#query').addEventListener('keydown',e=>{if(e.key==='Enter')search();});
  host.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;page=0;render();}));
  $('#prev').addEventListener('click',()=>{page--;render();});$('#next').addEventListener('click',()=>{page++;render();});
 }
 }catch(e){if(token!==serial)return;host.innerHTML='<p class="error" role="alert">教材を読み込めませんでした。HTTPサーバーから開いてください。</p><button id="retry" type="button">再試行</button>';$('#retry').addEventListener('click',render);}
}
document.querySelectorAll('[data-grade]').forEach(b=>b.addEventListener('click',()=>{grade=b.dataset.grade;field='all';query='';filter='all';reset();render();}));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;field='all';query='';filter='all';reset();render();}));
render();
