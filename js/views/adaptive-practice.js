// おすすめ総合練習。選択・かな・手書きを使い、既存記録を変更せず自己確認する。
import {loadQuestions,loadKanji,loadExamConfig} from '../data.js';
import {getGradeProfile} from '../grade-runtime.js';
import {DRILL_FIELD_DEFINITIONS,isAnswerCorrect} from '../scoring.js';
import {loadState} from '../store.js';
import {schoolWorksheetEvidence} from '../worksheet.js';
import {adaptiveBlocked,confirmSchoolReadingChoice,buildAdaptivePlan,summarizeAdaptiveResults} from '../adaptive-practice.js';
import {createKanaPad} from '../kanapad.js';
import {mountWritingGrid} from '../handwrite-grid.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn,cls='secondary-button')=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
const link=(text,href)=>{const a=el('a',text,'secondary-button');a.href=href;return a;};
const modes={balanced:'おすすめミックス',review:'苦手・復習中心',fresh:'初めての問題'};
const bucketNames={weak:'苦手',due:'通常復習の期限到来',fresh:'未練習',other:'定着確認'};
export async function renderAdaptivePractice({outlet,signal}){
 const profile=getGradeProfile(),defs=[...DRILL_FIELD_DEFINITIONS],params=new URLSearchParams(location.hash.split('?')[1]||'');
 let mode=['review','fresh'].includes(params.get('mode'))?params.get('mode'):'balanced',limit=10,target=defs.some(f=>f.id===params.get('field'))?params.get('field'):'all';
 const root=el('section',undefined,'plan-page adaptive-practice');root.setAttribute('aria-labelledby','adaptive-title');outlet.replaceChildren(root);
 let pools=null,exam=null,cleanupCurrent=null,serial=0,disposed=false,excluded=new Set();
 const alive=()=>!disposed&&!signal?.aborted&&root.isConnected;
 function cleanup(){if(cleanupCurrent)cleanupCurrent();cleanupCurrent=null;}
 function heading(){
  const head=el('div',undefined,'page-heading'),box=el('div'),h=el('h1','おすすめ総合練習');h.id='adaptive-title';h.tabIndex=-1;
  box.append(el('p','漢検'+profile.label+'・自分に合う練習','page-eyebrow'),h);head.append(box,link('分野別ドリルへ','#/drill'));return head;
 }
 function group(label){const g=el('div',undefined,'plan-options');g.setAttribute('role','group');g.setAttribute('aria-label',label);return g;}
 function reset(){cleanup();serial++;root.replaceChildren(heading());}
 function preview(){
  return buildAdaptivePlan(defs,pools,loadState(),{mode,limit,field:target,excludeIds:[...excluded]});
 }
 function picker(focusSelector=''){
  if(!alive()||!pools)return;reset();
  root.append(el('p','今までの記録から、複数分野の苦手・未練習・定着確認を組み合わせます。総合練習は自己確認用で、通常ドリル・模試・バッジ・復習予約に反映しません。','source-note'));
  const controls=el('article',undefined,'card plan-controls adaptive-controls'),modeGroup=group('練習の目的'),sizes=group('問題数'),fields=group('練習する分野');
  function option(parent,name,value,label,selected,change){const b=button(label,()=>{change();picker('[data-adaptive-'+name+'="'+value+'"]');});b.setAttribute('data-adaptive-'+name,value);b.setAttribute('aria-pressed',String(selected));parent.append(b);}
  for(const [id,label] of Object.entries(modes))option(modeGroup,'mode',id,label,mode===id,()=>{mode=id;excluded.clear();});
  for(const n of [5,10,20])option(sizes,'size',String(n),n+'問',n===limit,()=>{limit=n;});
  option(fields,'field','all','全分野',target==='all',()=>{target='all';excluded.clear();});
  for(const f of defs)option(fields,'field',f.id,f.label,target===f.id,()=>{target=f.id;excluded.clear();});
  controls.append(el('h2','1. 練習の目的'),modeGroup,el('h2','2. 問題数'),sizes,el('h2','3. 練習する分野'),fields);root.append(controls);
  const plan=preview(),card=el('article',undefined,'card adaptive-plan');
  const status=el('p',plan.cards.length?'今回 '+plan.cards.length+'問／候補 '+plan.available+'問':'この条件で練習できる問題がありません。');status.setAttribute('role','status');status.dataset.adaptivePlanStatus='';
  card.append(el('h2','今回の練習内容'),status);
  if(plan.cards.length){
   const counts=new Map();for(const c of plan.cards)counts.set(c.bucket,(counts.get(c.bucket)||0)+1);
   const chips=el('div',undefined,'adaptive-buckets');for(const [key,count] of counts){const p=el('span',bucketNames[key]+' '+count+'問');p.dataset.adaptiveBucket=key;chips.append(p);}card.append(chips);
   const list=el('div',undefined,'adaptive-plan-list');for(const field of plan.fields.filter(x=>x.selected)){
    const row=el('div',undefined,'adaptive-plan-row');row.append(el('strong',field.label),el('span',field.selected+'問'),el('small',field.history.accuracy===null?'通常ドリルの記録 '+field.history.count+'問（判定に不足）':'直近最大3セット '+field.history.correct+' / '+field.history.count+'問'));list.append(row);
   }card.append(list);
   const start=button('総合練習を始める',()=>{const fresh=preview();if(!fresh.cards.length){picker();return;}practice(fresh.cards,0,[]);},'primary-button');start.dataset.adaptiveStart='';card.append(start);
  }
  if(excluded.size){const b=button('今回の出題履歴をリセット',()=>{excluded.clear();picker();});b.dataset.adaptiveReset='';card.append(b);}
  card.append(el('p','予約済み・要注意の問題 '+plan.reserved+'問は除外。根拠・形式を確認できない教材 '+plan.sourceExcluded+'問は対象外です。', 'source-note'));
  if(plan.unavailable.length)card.append(el('p','取得できない分野があります。取得済み教材だけを表示しています。','source-note'));
  if(plan.cards.length<limit)card.append(el('p','候補が不足するときは実数だけ出題し、未確認の問題で補いません。','source-note'));
  card.append(link('予約された問題は今日の復習で','#/review'));root.append(card);
  if(focusSelector)root.querySelector(focusSelector)?.focus();
 }
 function practice(cards,index,results){
  if(!alive())return;reset();const run=serial;
  let i=index,nextResults=results.slice();
  const blocked=adaptiveBlocked(loadState());
  while(i<cards.length&&blocked.has(cards[i].id)){nextResults.push({status:'skipped',id:cards[i].id});i++;}
  const c=cards[i];if(!c){showResult(cards,nextResults);return;}
  const q=c.question;
  root.append(el('p',(i+1)+' / '+cards.length+'問・'+c.label,'page-eyebrow'),el('p','選ばれた理由：'+c.reason,'source-note'));
  const progress=el('progress');progress.max=cards.length;progress.value=i;progress.setAttribute('aria-label','練習の進み具合');root.append(progress);
  const box=el('article',undefined,'card question-card adaptive-question');const h=el('h2',q.prompt);h.tabIndex=-1;box.append(h);
  if(q.instruction)box.append(el('p',q.instruction,'question-instruction'));
  if(q.context)box.append(el('p',q.context,'question-context'));
  if(exam?.gradeReadingScopeVerified===false)box.append(el('p','この級の公式出題範囲は確認中です。参考練習として利用してください。','source-note'));
  const area=el('div',undefined,'answer-area'),feedback=el('div',undefined,'feedback');feedback.hidden=true;feedback.setAttribute('aria-live','polite');feedback.dataset.adaptiveFeedback='';box.append(area,feedback);root.append(box);
  const back=button('条件選択へ戻る',()=>picker());root.append(back);
  const answers=Array.isArray(q.answer)?q.answer:[q.answer];
  let answered=false,shown=false,advance=false;
  const valid=()=>alive()&&run===serial&&!answered;
  function skipIfReserved(){
   if(!adaptiveBlocked(loadState()).has(c.id))return false;
   answered=true;feedback.hidden=false;feedback.replaceChildren(el('p','この問題は復習予約に追加されたため、ここでは確認せず次へ進みます。'));
   const next=button('次へ',()=>{if(advance)return;advance=true;practice(cards,i+1,[...nextResults,{status:'skipped',id:c.id}]);},'primary-button');next.dataset.adaptiveNext='';feedback.append(next);next.focus();return true;
  }
  function finish(rating,given=''){
   if(!valid()||skipIfReserved())return;
   answered=true;excluded.add(c.id);feedback.hidden=false;
   feedback.className='feedback '+(rating==='good'?'is-correct':'is-wrong');
   feedback.append(el('strong',c.kind==='writing'?'自己評価：'+({good:'○ 確認できた',again:'△ あと少し',wrong:'× もう一度'})[rating]:rating==='good'?'正解です':'見本で確認しよう'),el('p','答え：'+answers.join(' ／ ')));
   if(given&&c.kind!=='writing')feedback.append(el('p','自分の答え：'+given));
   if(q.explanation)feedback.append(el('p',q.explanation));
   const next=button(i+1===cards.length?'今回の結果を見る':'次の問題へ',()=>{if(advance)return;advance=true;practice(cards,i+1,[...nextResults,{id:c.id,field:c.field,label:c.label,kind:c.kind,rating,question:q}]);},'primary-button');next.dataset.adaptiveNext='';feedback.append(next);next.focus();
  }
  if(c.kind==='choice'){
   const list=el('div',undefined,'choice-list'),buttons=[];
   for(const value of q.choices){
    const b=button(value,()=>{if(!valid()||skipIfReserved())return;for(const x of buttons)x.disabled=true;finish(isAnswerCorrect(value,q.answer)?'good':'wrong',value);});b.dataset.adaptiveChoice=value;buttons.push(b);list.append(b);
   }area.append(list);
  }else if(c.kind==='kana'){
   const label=el('label','よみを入力','kana-answer'),input=el('input');input.type='text';input.maxLength=20;input.dataset.adaptiveKana='';label.append(input);
   const padHost=el('div',undefined,'kana-pad-host'),submit=button('答える',()=>{if(!valid()||!input.value||skipIfReserved())return;pad.setDisabled(true);submit.disabled=true;finish(isAnswerCorrect(input.value,q.answer)?'good':'wrong',input.value);},'primary-button');submit.dataset.adaptiveSubmit='';
   area.append(label,padHost,submit);const pad=createKanaPad(padHost,input);cleanupCurrent=()=>pad.destroy();
  }else{
   const stage=el('div',undefined,'writing-stage'),canvas=el('canvas',undefined,'handwrite-canvas drill-canvas');canvas.width=320;canvas.height=320;canvas.setAttribute('aria-label','手書き回答欄');
   const tools=el('div',undefined,'canvas-tools'),undo=button('一画もどす',()=>api.undo()),clear=button('全部消す',()=>api.clear());tools.append(undo,clear);stage.append(canvas,tools);
   const rates=group('手書きの自己評価');rates.hidden=true;
   const reveal=button('見本を見る',()=>{if(!valid()||shown||skipIfReserved())return;shown=true;api.showAnswer(answers[0]);reveal.disabled=true;undo.disabled=true;clear.disabled=true;rates.hidden=false;rates.querySelector('button')?.focus();},'primary-button');reveal.dataset.adaptiveReveal='';
   for(const [id,label] of [['good','○ 確認できた'],['again','△ あと少し'],['wrong','× もう一度']]){const b=button(label,()=>{if(!valid()||!shown||skipIfReserved())return;for(const x of rates.querySelectorAll('button'))x.disabled=true;finish(id);});b.dataset.adaptiveRate=id;rates.append(b);}
   area.append(stage,reveal,rates);const api=mountWritingGrid(stage,answers[0]);cleanupCurrent=()=>api.destroy();
  }
  h.focus({preventScroll:true});
 }
 function showResult(cards,results){
  if(!alive())return;reset();const sum=summarizeAdaptiveResults(results),card=el('article',undefined,'card adaptive-plan'),h=el('h2','今回の総合練習');h.tabIndex=-1;card.dataset.adaptiveResult='';
  card.append(h,el('p','選択・読み：'+sum.correct+' / '+sum.automatic+'問'+(sum.automatic?'':'（該当なし）')),el('p','手書き自己評価：○ '+sum.good+'　△ '+sum.again+'　× '+sum.wrong+'（'+sum.writing+'問）'));
  if(sum.skipped)card.append(el('p','復習予約が変わったため '+sum.skipped+'問を見送りました。','source-note'));
  const list=el('div',undefined,'adaptive-plan-list');
  for(const r of sum.rows){const row=el('div',undefined,'adaptive-plan-row');row.append(el('strong',r.label),el('span',r.count+'問・見直し '+r.review+'問'));if(r.review)row.append(link('この分野を苦手特訓','#/focus?field='+encodeURIComponent(r.field)));list.append(row);}
  card.append(list,el('p','この結果は画面内の確認結果です。通常ドリルの記録・模試・復習予約には反映しません。','source-note'));
  const mistakes=results.filter(r=>r.rating&&r.rating!=='good');
  if(mistakes.length){const details=el('details');details.append(el('summary','見直しメモ（'+mistakes.length+'問）'));for(const r of mistakes){const note=el('div',undefined,'adaptive-mistake');const a=Array.isArray(r.question.answer)?r.question.answer:[r.question.answer];note.append(el('strong',r.question.prompt),el('p','見本：'+a.join(' ／ ')));if(r.question.explanation)note.append(el('p',r.question.explanation));details.append(note);}card.append(details);}
  const next=button('次のセットを選ぶ',()=>picker(),'primary-button');next.dataset.adaptiveAgain='';card.append(next,link('通常ドリルで記録を積む','#/drill'),link('誤答傾向を見る','#/stats'));root.append(card);h.focus({preventScroll:true});
 }
 reset();root.append(el('p','教材と学習記録を確認しています。','source-note'));
 try{
  const [sets,master,config]=await Promise.all([Promise.all(defs.map(async d=>[d.id,await loadQuestions(d.id).catch(()=>null)])),profile.grade>=5&&profile.grade<=10?loadKanji().catch(()=>[]):Promise.resolve([]),loadExamConfig()]);
  if(!alive())return;
  pools=Object.fromEntries(sets);exam=config;
  if(Array.isArray(pools.kakitori))pools.kakitori=schoolWorksheetEvidence(pools.kakitori,profile.grade,master);
  if(Array.isArray(pools.readChoice))pools.readChoice=confirmSchoolReadingChoice(pools.readChoice,profile.grade,master);
  picker();
 }catch(_error){if(alive()){reset();root.append(el('p','教材を取得できませんでした。通信を確認して開き直してください。'),link('分野別ドリルへ','#/drill'));}}
 return ()=>{disposed=true;cleanup();};
}
