// 熟語の成り立ちと場面から思い出す練習。得点・SRSを更新しない。
import {loadContextSources,loadContextSupplementDrafts,loadQuestions,loadKanjiForProfile} from '../data.js';
import {getGradeProfile,getGradeProfiles} from '../grade-runtime.js';
import {compileContext} from '../atlas-context.js';
import {makeAtlas} from '../atlas.js';
import {validateContextDrafts} from '../supplement-context.js';
import {STRUCTURE_LABELS,buildWordLab,filterWordLab,chooseWordLabSet} from '../word-lab.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(label,action,cls='secondary-button')=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',action);return b;};
const link=(label,href)=>{const a=el('a',label,'secondary-button');a.href=href;return a;};
const labels={all:'すべて',structure:'熟語の構成',idiom:'四字熟語',homophone:'同音異義語',spelling:'文に合う表記',okuri:'送りがな',pair:'対義・類義語'};
const sources={titles:'既存の称号教材',context:'独自文脈教材',usage:'独自用法教材',supplement:'追加独自教材',drill:'現級の既存ドリル'};
function group(label){const g=el('div',undefined,'plan-options');g.setAttribute('role','group');g.setAttribute('aria-label',label);return g;}
export function mountWordLab(host,{signal,mode='study',query='',isActive=()=>true,initialKind='all'}={}){
 const root=el('section',undefined,'word-lab');host.replaceChildren(root);
 const alive=()=>!signal?.aborted&&root.isConnected&&isActive();
 let rows=null,scopeSet=null,includeDrafts=false,scope=query?'all':'current',kind=Object.hasOwn(labels,initialKind)?initialKind:'all',exact=Boolean(query),limit=5,offset=0,visibleLimit=24,loadError='',activeRun=0;
 const current=getGradeProfile().grade;
 const title=mode==='practice'?'文脈からことばを思い出す':'熟語の意味・組み立て';
 const titleNode=el('h2',title);titleNode.tabIndex=-1;
 function header(){root.replaceChildren(titleNode,el('p',mode==='study'?'熟語の構成や意味、使われる場面を確認します。字の歴史的な由来とは別です。':'場面や空欄、熟語の構成を手がかりに考え、見本で確かめます。別の表現もあり得るため、採点はしません。','source-note'));}
 async function load(){
  header();const status=el('p','教材を確認しています。','source-note');status.setAttribute('role','status');root.append(status);
  try{
   const profiles=getGradeProfiles(),[input,supplement,sets,questions]=await Promise.all([loadContextSources(),loadContextSupplementDrafts(),Promise.all(profiles.map(async p=>({profile:p,items:await loadKanjiForProfile(p)}))),loadQuestions('kousei').catch(()=>null)]);
   validateContextDrafts(supplement);const atlas=makeAtlas(sets);
   if(atlas.loaded.size!==10)throw Error('級別教材が不足');
   if(!alive())return;
   scopeSet=new Set(atlas.chars.filter(c=>c.grade>=current).map(c=>c.char));
   rows=buildWordLab(compileContext(input),supplement,questions||[]);
   loadError=questions===null?'現級の熟語構成ドリルは取得できませんでした。共通参考教材だけを表示します。':'';
   draw();
  }catch(_error){if(alive()){status.textContent='教材を取得できませんでした。確認できない内容を推測で補いません。';root.append(button('もう一度読み込む',load));}}
 }
 function selection(){
  return filterWordLab(rows,{kind,mode,includeDrafts,scope:scope==='current'?scopeSet:null,query,exact});
 }
 function meta(r){return (r.review==='unreviewed'?'校閲前・':'既存参考・')+(sources[r.source]||'既存教材')+'／公式範囲未確認';}
 function draw(){
  if(!alive()||!rows)return;
  ++activeRun;header();
  const evidence=group('教材の確認状態'),range=group('対象語の漢字範囲'),types=group('学習内容');
  function choice(parent,key,label,value,selected,change){
   const b=button(label,()=>{change(value);draw();root.querySelector('[data-word-lab-'+key+'="'+value+'"]')?.focus();});b.setAttribute('data-word-lab-'+key,value);b.setAttribute('aria-pressed',String(value===selected));parent.append(b);
  }
  choice(evidence,'evidence','既存参考教材','reference',includeDrafts?'all':'reference',v=>{includeDrafts=v==='all';offset=0;visibleLimit=24;});
  choice(evidence,'evidence','校閲前教材も含める','all',includeDrafts?'all':'reference',v=>{includeDrafts=v==='all';offset=0;visibleLimit=24;});
  choice(range,'scope','今の級までの漢字','current',scope,v=>{scope=v;offset=0;visibleLimit=24;});
  choice(range,'scope','全通常級の参考','all',scope,v=>{scope=v;offset=0;visibleLimit=24;});
  for(const [key,label] of Object.entries(labels))choice(types,'kind',label,key,kind,v=>{kind=v;offset=0;visibleLimit=24;});
  root.append(evidence,range,types,el('p','範囲は対象語に含まれる漢字の配当を基準にします。文例には先の学年の漢字が含まれる場合があります。','source-note'));
  if(includeDrafts)root.append(el('p','校閲前の独自教材も表示しています。採点・公式出題範囲・学力判定には使用しません。','reading-scope-note'));
  if(loadError)root.append(el('p',loadError,'source-note'));
  const label=el('label','熟語・意味・読みを検索','catalog-search'),input=el('input');input.type='search';input.value=query;input.placeholder='例：選択、保障、努力';input.dataset.wordLabQuery='';label.append(input);root.append(label);
  const results=el('div',undefined,'word-lab-results');results.dataset.wordLabResults='';root.append(results);
  function renderResults(){
   if(!alive())return;
   const selected=selection(),status=el('p',selected.length+'件の参考項目'+(exact?'（対象語の完全一致）':''),'source-note');status.setAttribute('role','status');results.replaceChildren(status);
   if(!selected.length){results.append(el('p','この条件の教材はありません。校閲前教材を表示するか、検索条件を変更できます。'));return;}
   if(mode==='practice'){
    const sizes=group('練習する枚数');for(const n of [5,10,20]){const b=button(n+'枚',()=>{limit=n;renderResults();results.querySelector('[data-word-lab-size="'+n+'"]')?.focus();});b.dataset.wordLabSize=n;b.setAttribute('aria-pressed',String(limit===n));sizes.append(b);}
    const set=chooseWordLabSet(selected,limit,offset);
    const start=button('今回 '+set.cards.length+'枚を練習',()=>practice(set.cards,0,[],set.total),'primary-button');start.dataset.wordLabStart='';
    results.append(sizes,start,el('p','構成分類が一致しない教材は練習に含めません。','source-note'));return;
   }
   const grid=el('div',undefined,'word-lab-study-grid');for(const r of selected.slice(0,visibleLimit)){
    const card=el('article',undefined,'word-lab-card');
    card.dataset.wordLabWord=r.word;card.append(el('h3',r.word),el('small',labels[r.kind]+'・'+meta(r),'source-note'));
    if(r.reading)card.append(el('p',r.reading));
    if(r.kind==='structure'){
     const parts=el('div',undefined,'word-lab-parts'),chars=Array.from(r.word);parts.append(el('strong',chars[0]),el('span','＋'),el('strong',chars[1]));card.append(parts,el('strong',r.relation));
     if(r.breakdown)card.append(el('p',r.breakdown));
    }
    if(r.meaning)card.append(el('p',r.meaning));
    if(r.kind==='pair')card.append(el('p',r.relation+'語：'+r.answer));
    if(r.example)card.append(el('p',r.example,'reading-compare-example'));
    if(r.conflict)card.append(el('p','収録教材間で構成分類が一致しないため、練習には出しません。','reading-scope-note'));
    card.append(link('図鑑の用例を探す','#/catalog?scope=all&tab=word&q='+encodeURIComponent(r.word)));
    grid.append(card);
   }results.append(grid);
   if(selected.length>visibleLimit)results.append(button('さらに表示',()=>{visibleLimit+=24;renderResults();}));
  }
  input.oninput=()=>{query=input.value.slice(0,60);exact=false;offset=0;visibleLimit=24;renderResults();};renderResults();
 }
 function practice(cards,index,again,total){
  if(!alive())return;const run=++activeRun,q=cards[index];header();
  if(!q){
   root.append(el('h3','今回の確認が終わりました'),el('p',cards.length+'枚を確認しました。もう一度見たいカード '+again.length+'枚。記録や得点には加えません。'));
   if(again.length)root.append(button('もう一度見たいカードだけ確認',()=>practice(again,0,[],total),'primary-button'));
   root.append(button('次のセットを選ぶ',()=>{offset+=cards.length;draw();}));return;
  }
  root.append(el('p',(index+1)+' / '+cards.length+'枚・'+labels[q.kind],'page-eyebrow'),el('p',meta(q),'source-note'));
  if(q.kind==='structure')root.append(el('div',q.word,'word-lab-question'));
  root.append(el('p',q.prompt,'word-lab-question'));
  if(q.kind==='homophone'&&q.reading)root.append(el('p','読み：'+q.reading));
  const choices=group('考えた答え'),answer=el('div',undefined,'reading-lab-answer');answer.hidden=true;answer.dataset.wordLabAnswer='';
  let response=null;const controls=[];
  function reveal(value){
   if(!alive()||run!==activeRun||!answer.hidden)return;
   response=value;for(const b of controls)b.disabled=true;answer.hidden=false;
   if(typeof response==='string'&&response.trim())answer.append(el('p','自分の考え：'+response));
   answer.append(el('h3','教材の見本'),el('strong',q.answer));
   if(q.reading)answer.append(el('p',q.reading));
   if(q.breakdown)answer.append(el('p',q.breakdown));
   if(q.meaning)answer.append(el('p',q.meaning));
   if(q.example)answer.append(el('p',q.example,'reading-compare-example'));
   answer.append(el('p','見本と比べて確認しましょう。別の表現や解釈もあり得るため、正誤の自動判定はしません。','source-note'));
   const rate=group('自分の確認結果');
   for(const [flag,label] of [[false,'確認できた'],[true,'もう一度見たい']]){
    const b=button(label,()=>{if(run!==activeRun)return;practice(cards,index+1,flag?[...again,q]:again,total);});b.dataset.wordLabRate=flag?'again':'done';rate.append(b);
   }answer.append(rate);rate.querySelector('button')?.focus();
  }
  if(q.kind==='structure'){
   for(const name of STRUCTURE_LABELS){const b=button(name,()=>reveal(name));b.dataset.wordLabChoice='';controls.push(b);choices.append(b);}
  }else{
   const label=el('label','考えたことば（入力は任意）','catalog-search'),input=el('input');input.type='text';input.maxLength=60;input.autocomplete='off';input.dataset.wordLabResponse='';label.append(input);root.append(label);
   const b=button('見本を見る',()=>{input.disabled=true;reveal(input.value);},'primary-button');b.dataset.wordLabReveal='';controls.push(b);choices.append(b);
  }
  root.append(choices,answer,button('条件選択へ戻る',draw));titleNode.focus({preventScroll:true});
 }
 load();
}
