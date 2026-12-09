import {loadStrokePacks,loadKanjiForProfile} from '../data.js';
import {getGradeProfiles} from '../grade-runtime.js';
import {createStrokeIndex,searchStrokes,strokeCount,SOURCE_REVISION} from '../stroke-reference.js';
import {drawStrokeModel,drawTraceGuide} from '../stroke-drawing.js';
import {createHandwriteCanvas} from '../handwrite.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(text,handler,primary=false)=>{const n=el('button',text,primary?'primary-button':'secondary-button');n.type='button';n.addEventListener('click',handler);return n;};
function link(text,href){const a=el('a',text,'secondary-button');a.href=href;return a;}
export async function renderStrokes({outlet,signal}){
 const root=el('section',undefined,'stroke-page');outlet.replaceChildren(root);
 let index=null,selected=null,count=0,guide=true,trace=true,api=null,timer=null,parts=null;
 let query='';
 const active=()=>!signal?.aborted&&root.isConnected;
 function stop(){if(timer!==null){clearInterval(timer);timer=null;}if(parts){parts.play.textContent='順番に見る';parts.play.setAttribute('aria-pressed','false');}}
 function destroyInk(){if(api){api.destroy();api=null;}}
 function cleanup(){stop();destroyInk();document.removeEventListener('visibilitychange',onVisibility);}
 function onVisibility(){if(document.hidden)stop();}
 document.addEventListener('visibilitychange',onVisibility);
 function header(title){
  const h=el('div',undefined,'page-heading'),box=el('div');
  box.append(el('p','漢検10級｜小学1年生の漢字','page-eyebrow'),el('h1',title));
  h.append(box,link('漢字図鑑へ','#/catalog'));root.append(h);
 }
 function renderModel(){
  if(!active()||!selected||!parts)return;
  const total=selected.strokes.length;count=strokeCount(count,total);
  drawStrokeModel(parts.model,selected,count,guide);
  parts.model.setAttribute('aria-label',selected.char+'の筆順見本、全'+total+'画中'+count+'画まで表示');
  parts.status.textContent=count===0?'0 / '+total+'画　1画目の始点':count+' / '+total+'画　'+(count===total?'最後の画（完成）':count+'画目');
  parts.prev.disabled=count===0;parts.next.disabled=count===total;
  if(count===total)stop();
 }
 function move(delta){stop();count=strokeCount(count+delta,selected.strokes.length);renderModel();}
 function play(){
  if(timer!==null){stop();return;}
  if(count>=selected.strokes.length)count=0;
  parts.play.textContent='とめる';parts.play.setAttribute('aria-pressed','true');
  // 1画ずつ切り替える。動きを減らす設定でも利用者が明示的に再生した場合のみ進める。
  timer=setInterval(()=>{if(!active()){stop();return;}count++;renderModel();},800);
  renderModel();
 }
 function showCharacter(item){
  if(!active())return;
  stop();destroyInk();selected=item;count=0;guide=true;trace=true;
  const panel=root.querySelector('[data-stroke-panel]');panel.replaceChildren();
  const title=el('h2',item.char+'　'+item.strokes.length+'画');title.tabIndex=-1;
  panel.append(title,el('p','音：'+(item.on.join('・')||'—')+'　訓：'+(item.kun.join('・')||'—'),'source-note'));
  const cols=el('div',undefined,'stroke-columns');
  const modelCard=el('article',undefined,'card stroke-card'),writeCard=el('article',undefined,'card stroke-card');
  modelCard.append(el('h3','1. 書きじゅんを見る'),el('p','丸と数字が書き始め。今の画は太く表示します。'));
  const model=el('canvas',undefined,'stroke-model');model.width=436;model.height=436;model.textContent='筆順見本。対応ブラウザでご利用ください。';
  const status=el('p','','stroke-status');status.setAttribute('aria-live','polite');
  const buttons=el('div',undefined,'stroke-buttons');
  const prev=btn('一画もどす',()=>move(-1)),next=btn('一画すすむ',()=>move(1),true),playButton=btn('順番に見る',play);
  playButton.setAttribute('aria-pressed','false');
  buttons.append(prev,next,playButton,btn('はじめから',()=>{stop();count=0;renderModel();}));
  const guideButton=btn('うすい見本を隠す',()=>{guide=!guide;guideButton.textContent=guide?'うすい見本を隠す':'うすい見本を表示';guideButton.setAttribute('aria-pressed',String(!guide));renderModel();});
  guideButton.setAttribute('aria-pressed','false');
  modelCard.append(model,status,buttons,guideButton);
  writeCard.append(el('h3','2. 指やペンで書く'),el('p','なぞってから、見本を隠してもう一度書こう。'));
  const stage=el('div',undefined,'stroke-write-stage'),under=el('canvas',undefined,'stroke-underlay'),ink=el('canvas',undefined,'handwrite-canvas stroke-ink');
  under.width=436;under.height=436;under.setAttribute('aria-hidden','true');ink.setAttribute('aria-label',item.char+'の手書き練習欄');ink.textContent='手書き欄。対応ブラウザでご利用ください。';
  stage.append(under,ink);writeCard.append(stage);
  const traceButton=btn('見本を隠して書く',()=>{trace=!trace;drawTraceGuide(under,item,trace);traceButton.textContent=trace?'見本を隠して書く':'なぞり書きに戻す';traceButton.setAttribute('aria-pressed',String(!trace));});
  traceButton.setAttribute('aria-pressed','false');
  const inkButtons=el('div',undefined,'stroke-buttons');inkButtons.append(btn('一画もどす',()=>api?.undo()),btn('全部消す',()=>api?.clear()));
  writeCard.append(traceButton,inkButtons,el('p','自動採点や筆順の判定は行いません。見本と見比べて確かめましょう。','source-note'));
  cols.append(modelCard,writeCard);panel.append(cols);
  const nav=el('div',undefined,'stroke-buttons'),at=index.items.indexOf(item);
  const back=btn('前の漢字',()=>showCharacter(index.items[at-1])),forward=btn('次の漢字',()=>showCharacter(index.items[at+1]),true);
  back.disabled=at===0;forward.disabled=at===index.items.length-1;nav.append(back,forward);panel.append(nav);
  parts={model,status,prev,next,play:playButton};
  try{renderModel();drawTraceGuide(under,item,true);api=createHandwriteCanvas(ink,{color:'#173f5f'});}
  catch(e){stop();destroyInk();panel.replaceChildren(el('p','この端末では筆順の描画を利用できません。対応ブラウザで開いてください。','source-note'));}
  drawPicker();title.focus();
 }
 function drawPicker(){
  const grid=root.querySelector('[data-stroke-grid]'),status=root.querySelector('[data-stroke-count]');
  if(!grid||!index)return;
  const results=searchStrokes(index,query);
  status.textContent=results.length+' / 80字';
  grid.replaceChildren();
  for(const item of results){
   const b=btn('',()=>showCharacter(item));b.classList.add('stroke-tile');
   b.setAttribute('aria-pressed',String(selected===item));b.setAttribute('aria-label',item.char+'、'+item.strokes.length+'画');
   b.append(el('strong',item.char),el('small',item.strokes.length+'画'));grid.append(b);
  }
  if(!results.length)grid.append(el('p','見つかりません。ほかの漢字や読みを入力してください。'));
 }
 function ready(){
  root.replaceChildren();header('書きじゅんの練習室');
  root.append(el('p','10級の80字。書きじゅんを見て、なぞって、見本を隠して書く練習です。学習中の級や記録は変わりません。'));
  const panel=el('section',undefined,'stroke-panel');panel.dataset.strokePanel='';root.append(panel);
  const picker=el('article',undefined,'card stroke-card');
  picker.append(el('h2','3. 練習する漢字を選ぶ'));
  const label=el('label','漢字・読みで探す','catalog-search'),input=el('input');input.type='search';input.placeholder='例：山、やま';input.autocomplete='off';label.append(input);
  input.addEventListener('input',()=>{query=input.value;drawPicker();});
  const status=el('p');status.dataset.strokeCount='';status.setAttribute('role','status');
  const grid=el('div',undefined,'stroke-grid');grid.dataset.strokeGrid='';picker.append(label,status,grid);root.append(picker);
  const credits=el('p','筆順見本：KanjiVG / Ulrich Apel（r20250816）。線を元の順番のままCanvas表示。公式検定の採点基準や字形の許容範囲とは別の参考資料です。','source-note');
  const source=el('a','KanjiVG');source.href='https://kanjivg.tagaini.net/';source.target='_blank';source.rel='noopener noreferrer';
  const licence=el('a','CC BY-SA 3.0');licence.href='https://creativecommons.org/licenses/by-sa/3.0/';licence.target='_blank';licence.rel='noopener noreferrer';credits.append(document.createTextNode(' 出典：'),source,document.createTextNode('／'),licence);
  root.append(credits,link('通常ドリルへ','#/drill'));
  const hash=window.location.hash.split('?')[1]||'',requested=new URLSearchParams(hash).get('char');
  showCharacter(index.byChar.get(requested)||index.items[0]);
 }
 async function load(){
  root.replaceChildren();header('書きじゅんの練習室');root.append(el('p','筆順資料を確認しています。'));
  try{
   const profile=getGradeProfiles().find(p=>p.grade===10);
   if(!profile)throw Error('配当データ未取得');
   const [packs,master]=await Promise.all([loadStrokePacks(),loadKanjiForProfile(profile)]);
   if(!active())return;
   index=createStrokeIndex(packs,master);ready();
  }catch(e){
   if(!active())return;
   root.replaceChildren();header('筆順資料を開けませんでした');root.append(el('p','資料の版や画数を確認できないため、筆順の表示を中止しました。オンラインで再読み込みしてください。'),btn('もう一度読み込む',load,true));
  }
 }
 if(signal)signal.addEventListener('abort',cleanup,{once:true});
 await load();
 return cleanup;
}
