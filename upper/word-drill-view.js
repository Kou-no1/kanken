import {prioritize,saveDrill,reviewPlan,reviewWarning} from './drill-review.js';
import {topics,textItems} from './text-drills.js';
import {wordDrills} from './word-drills.js';
import {el,action,shuffle} from './practice-ui.js';

export function wordDrillPanel({pool,grade,topic,reviewItems,returnReview}){
 const config=topics[topic];
 const items=config?textItems(grade,topic):wordDrills(pool,grade,topic);
 const relation=topic==='relations';
 const section=el('section',null,'panel homophones word-drill');
 section.dataset.drill=topic;
 const title=el('h2',config?config[0]:relation?'対義語・類義語':'誤字訂正');
 const body=el('div');
 section.append(title,body);
 function focus(node){
  node.tabIndex=-1;
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'nearest'});
 }
 function menu(){
  const buttons=el('div',null,'learn-grid');
  const guide=config?config[1]:relation?'反対の意味を持つ語、または意味が近い語を四つから選びます。':'文中の【　】には一字だけ誤りがあります。誤った字を見つけてから、正しい字を選びます。両方が合えば正解です。';
  body.replaceChildren(el('p',guide),buttons);
  body.append(el('p',reviewPlan(grade).error?reviewWarning:'苦手問題は級ごとにこの端末に保存します。期限の来た問題から優先して出題します。','hint'));
  if(!items.length){body.append(el('p','教材を確認できません。再読み込みしてください。'));return;}
  function add(label,list,n){
   const b=action('',()=>run(prioritize(shuffle(list),grade,topic).slice(0,n)),'learn-choice');
   b.append(el('strong',label),el('small',n+'問'));
   buttons.append(b);
  }
  if(config){
   for(const side of [0,1])add(config[side+2],items.filter(q=>q.side===side),items.length/2);
   const all=action('',()=>{
    const order=shuffle(items.filter(q=>q.side===0));
    run(prioritize(order.concat(order.map(q=>items.find(other=>other.side===1&&q.pair===other.pair))),grade,topic));
   },'learn-choice');
   all.append(el('strong','両方を練習'),el('small',items.length+'問'));
   buttons.append(all);
   body.append(el('p','各問の解説から出典を開けます。独自の練習です。','hint'));
   return;
  }
  if(relation){
   for(const kind of ['対義語','類義語'])add(kind+'だけ',items.filter(q=>q.kind===kind),items.length/2);
  }else add('短く練習',items,12);
  add(relation?'両方を練習':'全問に挑戦',items,items.length);
  add('まずはお試し',items,6);
  body.append(el('p','正答語の表記・読みはJMdict、問題と解説は独自編集です。カードや検定とは別の記録です。','hint'));
 }
 function reset(){if(returnReview)returnReview();else{menu();focus(title);}}
 function run(list){
  const missed=[];
  let index=0;
  function ask(){
   const q=list[index];
   const heading=el('h3',(index+1)+' / '+list.length+' 問　'+q.kind);
   const prompt=el('p',null,'context-line');
   const step=el('p'),options=el('div',null,'learn-grid'),feedback=el('div');
   body.replaceChildren(heading,prompt,step,options,feedback,action(returnReview?'苦手リストへ':'練習を選び直す',reset));
   function choices(values,fn){
    options.replaceChildren();
    for(const value of values){
     const b=action(value,()=>{if(body.contains(b))fn(value);},'word-choice');
     options.append(b);
    }
   }
   let earlyMiss='';
   function show(ok,message){
    if(!ok)missed.push(q);
    options.remove();
    step.remove();
    const result=el('h3',ok?'正解！':'もう一度確認しよう');
    feedback.append(result,el('p',message));
    const saved=earlyMiss||saveDrill(grade,topic,q,ok);
    if(saved)feedback.append(el('p',saved,'hint'));
    const note=el('p',null,'learn-note');
    const source=el('details');
    if(config){
     note.textContent=q.note;
     const link=el('a',q.source+'を開く（別タブ）');
     link.href=q.url;link.target='_blank';link.rel='noopener noreferrer';
     source.append(el('summary','出典と参考資料'),link);
    }else{
     note.append(el('strong',q.word+'（'+q.card.answer+'）'),el('br'),q.note);
     source.append(el('summary','正答語の表記・読みの出典'),el('p','JMdict #'+q.card.sourceIds.join('、#'),'hint'));
    }
    feedback.append(note,source,action(index+1===list.length?'結果を見る':'次の問題へ',()=>{
     if(!body.contains(feedback))return;
     if(++index<list.length)ask();else finish();
    },'learn-action'));
    focus(result);
   }
   if(config){
    prompt.textContent=q.prompt;
    if(topic==='classics')prompt.prepend(el('small',q.source),el('br'));
    step.textContent=topic==='variants'?'対応する一字を選ぼう。':topic==='classics'?'【　】の'+q.kind+'を選ぼう。':q.side?'読みを選ぼう。':'この意味に合う表現を選ぼう。';
    choices(shuffle(q.choices),selected=>{
     const ok=selected===q.answer;
     show(ok,(ok?'':'選んだ答えは「'+selected+'」。')+'答えは「'+q.answer+'」です。');
    });
   }else if(relation){
    prompt.append(el('strong',q.prompt));
    step.textContent=q.kind==='対義語'?'反対の意味の語を選ぼう。':'意味が最も近い語を選ぼう。';
    choices(shuffle(q.choices),selected=>{
     const ok=selected===q.word;
     show(ok,(ok?'':'選んだ語は「'+selected+'」。')+'「'+q.prompt+'」の'+q.kind+'は「'+q.word+'」です。');
    });
   }else{
    const [start,end]=q.line.split('＿');
    const gap=el('strong','【'+q.wrong+'】');
    prompt.append(start,gap,end);
    step.textContent='① 誤っている一字を選ぼう。';
    const bad=q.wrong[q.position],correct=q.word[q.position];
    choices([...q.wrong],letter=>{
     const found=letter===bad;
     if(!found)earlyMiss=saveDrill(grade,topic,q,false);
     gap.textContent='【'+q.wrong.replace(bad,'□')+'】';
     step.textContent=(found?'その通り！':'「'+letter+'」は合っています。')+'誤りは「'+bad+'」です。② □に入る字を選ぼう。';
     choices(shuffle(q.choices),replacement=>{
      gap.textContent='【'+q.word+'】';
      const fixed=replacement===correct;
      const report=(found?'① 誤字を発見。':'① 誤字は「'+bad+'」です。')+(fixed?'② 訂正できました。':'② 「'+replacement+'」を選びました。');
      show(found&&fixed,report+'　訂正「'+bad+'」→「'+correct+'」');
     });
     focus(step);
    });
   }
   focus(heading);
  }
  function finish(){
   const result=el('h3',list.length+'問中 '+(list.length-missed.length)+'問正解');
   body.replaceChildren(result);
   if(missed.length){
    body.append(action('間違えた'+missed.length+'問を解き直す',()=>run(shuffle(missed)),'learn-action'));
    for(const q of missed){
     if(config){
      body.append(el('p',q.kind+'　'+q.prompt+' → '+q.answer,'learn-note'));
      continue;
     }
     const text=relation?q.kind+'　'+q.prompt+' → '+q.word:q.line.replace('＿','【'+q.word+'】');
     body.append(el('p',text+'（'+q.card.answer+'）','learn-note'));
    }
   }else body.append(el('p','全問正解！'));
   body.append(action(returnReview?'苦手リストへ':'練習を選び直す',reset));
   focus(result);
  }
  ask();
 }
 if(reviewItems?.length)run(reviewItems);else menu();
 return section;
}
