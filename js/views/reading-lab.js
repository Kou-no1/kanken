// 音読み・訓読みの自己確認と同音異義語の比較学習。保存や採点は行わない。
import {loadKanji,loadKanjiForProfile,loadContextSources} from '../data.js';
import {getGradeProfile,getGradeProfiles} from '../grade-runtime.js';
import {makeAtlas} from '../atlas.js';
import {compileContext} from '../atlas-context.js';
import {mountWordLab} from './word-lab.js';
import {readingCards,confirmedReadingGroups,draftComparisonGroups,filterReadingGroups} from '../reading-lab.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(label,action,cls='secondary-button')=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',action);return b;};
const link=(label,href)=>{const a=el('a',label,'secondary-button');a.href=href;return a;};
function group(label){const g=el('div',undefined,'plan-options');g.setAttribute('role','group');g.setAttribute('aria-label',label);return g;}
const typeLabel={mixed:'音訓を見分ける',on:'音読みを思い出す',kun:'訓読みを思い出す'};
export async function renderReadingLab({outlet,signal}){
 const profile=getGradeProfile(),params=new URLSearchParams(location.hash.split('?')[1]||''),raw=params.get('char')||'';
 const target=/^\p{Script=Han}$/u.test(raw)?raw:'';
 const root=el('section',undefined,'catalog-page reading-lab'),header=el('div',undefined,'page-heading'),head=el('div');
 head.append(el('p','漢検'+profile.label+'・意味と読みをつなぐ','page-eyebrow'));
 const h=el('h1','読み方・ことばの研究室');h.id='reading-lab-title';head.append(h);header.append(head,link('図鑑へ','#/catalog'));root.append(header);outlet.replaceChildren(root);
 let tab=['homophone','word-study','word-practice'].includes(params.get('tab'))?params.get('tab'):'reading',mode='mixed',limit=10,offset=0,items=null,atlas=null,drafts=null,draftMode=false,scope=params.get('q')?'all':'current',query=(params.get('q')||'').slice(0,60),serial=0;
 const alive=()=>!signal?.aborted&&root.isConnected;
 const tabs=group('学習する内容'),body=el('div',undefined,'reading-lab-body'),tabButtons=new Map();
 for(const [key,label] of [['reading','音読み・訓読み'],['homophone','同じ読みのことば'],['word-study','熟語の意味・構成'],['word-practice','文脈で練習']]){
  const b=button(label,()=>{tab=key;draw();});b.dataset.readLabTab=key;tabButtons.set(key,b);tabs.append(b);
 }
 root.append(tabs,el('p','参考学習です。既存の得点・学習記録・復習予約は変更しません。','source-note'),body);
 function sectionTitle(text){const h=el('h2',text);h.tabIndex=-1;return h;}
 function draw(){
  if(!alive())return;
  for(const [k,b] of tabButtons)b.setAttribute('aria-pressed',String(k===tab));
  if(tab==='reading')drawReading();else if(tab==='homophone')drawHomophones();else{const token=++serial;mountWordLab(body,{signal,mode:tab==='word-practice'?'practice':'study',query:params.get('q')||'',initialKind:params.get('kind')||'all',isActive:()=>token===serial});}
 }
 async function getReadingItems(){
  if(items)return items;
  if(!target){items=await loadKanji();return items;}
  // 対象字の級が異なる場合も、学習する級そのものは変えず参照する。
  const all=await getAtlas();items=all.chars.filter(x=>x.char===target);return items;
 }
 function drawReading(){
  const token=++serial;body.replaceChildren(sectionTitle(target?target+' の音読み・訓読み':'今の級の音読み・訓読み'));
  if(target)body.append(link('今の級の漢字から選び直す','#/reading-lab'));
  body.append(el('p','常用漢字表に記載された音訓を学びます。語中の読みは音の変化や送りがなで異なる場合があります。この級での正式な出題範囲とは別です。','source-note'));
  const modes=group('練習方法'),sizes=group('問題数'),selection=el('div',undefined,'reading-lab-selection');selection.dataset.readLabSelection='';
  for(const [k,label] of Object.entries(typeLabel)){const b=button(label,()=>{mode=k;offset=0;drawReading();body.querySelector('[data-read-lab-mode="'+k+'"]')?.focus();});b.dataset.readLabMode=k;b.setAttribute('aria-pressed',String(mode===k));modes.append(b);}
  for(const n of [5,10,20]){const b=button(n+'枚',()=>{limit=n;drawReading();body.querySelector('[data-read-lab-size="'+n+'"]')?.focus();});b.dataset.readLabSize=n;b.setAttribute('aria-pressed',String(limit===n));sizes.append(b);}
  body.append(modes,sizes,selection);
  const status=el('p','教材を確認しています。');status.setAttribute('role','status');selection.append(status);
  getReadingItems().then(rows=>{
   if(!alive()||token!==serial)return;
   const selected=readingCards(rows,{mode,char:target,limit,offset});
   status.textContent=selected.total?'確認できるカード '+selected.total+'枚。今回 '+selected.cards.length+'枚。':'この条件で確認できる音訓はありません。別の練習方法を選べます。';
   if(selected.cards.length){const start=button('練習を始める',()=>practice(selected.cards,0,selected.total),'primary-button');start.dataset.readLabStart='';selection.append(start);}
  }).catch(()=>{if(alive()&&token===serial)status.textContent='教材を取得できませんでした。画面を開き直してください。';});
 }
 function practice(cards,index,total){
  if(!alive())return;const token=++serial,q=cards[index];
  body.replaceChildren(sectionTitle(q?typeLabel[mode]:'今回の確認が終わりました'));
  if(!q){offset=(offset+cards.length)%Math.max(1,total);body.append(el('p',cards.length+'枚を確認しました。自己確認のため成績には加算しません。'),button('次のカードを選ぶ',drawReading,'primary-button'));return;}
  const progress=el('p',(index+1)+' / '+cards.length+'枚','page-eyebrow'),character=el('div',q.char,'reading-lab-character'),prompt=el('p',mode==='mixed'?'「'+q.reading+'」は、どちらの読み方？':(mode==='on'?'音読み':'訓読み')+'を思い出してみよう。'),actions=group('答えを確認する'),answer=el('div',undefined,'reading-lab-answer');
  answer.dataset.readLabAnswer='';answer.hidden=true;
  const controls=[];
  function reveal(choice){
   if(!alive()||token!==serial||!answer.hidden)return;
   for(const b of controls)b.disabled=true;answer.hidden=false;
   const name=q.kind==='on'?'音読み':'訓読み';
   answer.append(el('h3',mode==='mixed'?(choice===q.kind?'そのとおり！':'見本で確認しよう')+' — '+name:name),el('strong',q.readings.join('・')));
   if(q.examples.length){const list=el('ul');for(const w of q.examples)list.append(el('li',w.word+'（'+w.reading+'）'));answer.append(el('p','辞書照合済みの用例'),list);}
   else answer.append(el('p','対応する照合済み用例は未収録です。','source-note'));
   const next=button(index+1===cards.length?'確認を終える':'次のカード',()=>practice(cards,index+1,total),'primary-button');next.dataset.readLabNext='';answer.append(next);next.focus();
  }
  if(mode==='mixed'){for(const k of ['on','kun']){const b=button(k==='on'?'音読み':'訓読み',()=>reveal(k));b.dataset.readLabChoice=k;controls.push(b);actions.append(b);}}
  else{const b=button('読みを見る',()=>reveal(mode),'primary-button');b.dataset.readLabReveal='';controls.push(b);actions.append(b);}
  body.append(progress,character,prompt,actions,answer,button('練習方法を選び直す',drawReading));
  body.querySelector('h2')?.focus({preventScroll:true});
 }
 async function getAtlas(){
  if(atlas)return atlas;
  const profiles=getGradeProfiles(),sets=await Promise.all(profiles.map(async p=>({profile:p,items:await loadKanjiForProfile(p)})));
  atlas=makeAtlas(sets);return atlas;
 }
 async function getDrafts(){
  if(!drafts)drafts=draftComparisonGroups(compileContext(await loadContextSources()));return drafts;
 }
 function drawHomophones(){
  const token=++serial;body.replaceChildren(sectionTitle('同じ読みのことばを比べる'));
  body.append(el('p','同じ読みでも表記が違う語を並べます。読みの照合は意味の違いの校閲を保証しません。','source-note'));
  const types=group('教材の確認状態');
  for(const [key,label] of [[false,'読み照合済みの語'],[true,'校閲前の意味・文例']]){const b=button(label,()=>{draftMode=key;drawHomophones();body.querySelector('[data-read-lab-draft="'+(key?'yes':'no')+'"]')?.focus();});b.dataset.readLabDraft=key?'yes':'no';b.setAttribute('aria-pressed',String(draftMode===key));types.append(b);}
  body.append(types);
  if(draftMode)body.append(el('p','校閲前の独自参考教材です。文例の使い分けを確かめるための見本であり、公式範囲・正誤・合否は判定しません。','reading-scope-note'));
  else{const scopes=group('語の出典範囲');for(const [k,label] of [['current','今の級を含むグループ'],['all','全通常級']]){const b=button(label,()=>{scope=k;drawHomophones();body.querySelector('[data-read-lab-scope="'+k+'"]')?.focus();});b.dataset.readLabScope=k;b.setAttribute('aria-pressed',String(scope===k));scopes.append(b);}body.append(scopes);}
  const label=el('label','読み・ことばを検索','catalog-search'),input=el('input');input.type='search';input.placeholder='例：こうえん、ほしょう';input.value=query;input.dataset.readLabQuery='';label.append(input);
  const status=el('p','教材を確認しています。','source-note');status.setAttribute('role','status');
  const results=el('div',undefined,'reading-group-grid'),detail=el('div',undefined,'reading-lab-detail');detail.hidden=true;results.dataset.readLabGroups='';
  body.append(label,status,results,detail);let groups=[],max=24;
  function show(g){
   detail.hidden=false;detail.replaceChildren(sectionTitle(g.reading+' のことば'));
   const words=el('div',undefined,'reading-compare-grid');
   for(const w of g.words){
    const card=el('article',undefined,'reading-compare-card');card.append(el('h3',w.word),el('p',w.reading,'source-note'));
    if(g.kind==='draft')card.append(el('p',w.meaning),el('p',w.example,'reading-compare-example'),el('small','校閲前・独自文例'));
    else card.append(el('small','用例の出典：'+w.labels.join('・')),link('熟語・用例を図鑑で見る','#/catalog?scope=all&tab=word&q='+encodeURIComponent(w.word)));
    words.append(card);
   }
   detail.append(words);
   if(g.kind==='draft'){
    const w=g.words.find(x=>x.example.split(x.word).length===2);
    if(w){const check=el('div',undefined,'reading-lab-answer'),a=el('p',w.example.replace(w.word,'【　】')),reveal=button('文例の見本を確認する',()=>{a.textContent=w.example;reveal.disabled=true;});check.append(el('h3','どのことばが入るかな？'),a,reveal);detail.append(check);}
   }else detail.append(el('p','読みが一致する収録語です。意味が違うことや、その級で出題されることを保証するものではありません。','source-note'));
   detail.querySelector('h2')?.focus({preventScroll:true});detail.scrollIntoView({block:'nearest'});
  }
  function renderGroups(){
   if(!alive()||token!==serial)return;const filtered=filterReadingGroups(groups,query);status.textContent=filtered.length+'グループ'+(filtered.length?'':'：条件を変えて探してみよう。');results.replaceChildren();detail.hidden=true;
   for(const g of filtered.slice(0,max)){const b=button('',()=>show(g));b.className='reading-group-tile';b.dataset.readLabGroup=g.reading;b.append(el('strong',g.reading),el('span',g.words.slice(0,3).map(w=>w.word).join('・')+(g.words.length>3?' ほか':'')),el('small',g.words.length+'語'));results.append(b);}
   if(filtered.length>max)results.append(button('さらに表示',()=>{max+=24;renderGroups();}));
  }
  input.addEventListener('input',()=>{query=input.value.slice(0,60);max=24;renderGroups();});
  (draftMode?getDrafts():getAtlas().then(a=>confirmedReadingGroups(a,scope==='all'?'all':profile.grade))).then(g=>{if(!alive()||token!==serial)return;groups=g;renderGroups();}).catch(()=>{if(alive()&&token===serial)status.textContent='教材を取得できませんでした。確認できない語を推測して表示しません。';});
 }
 draw();
}
