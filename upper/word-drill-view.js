import {wordDrills} from './word-drills.js';
import {el,action,shuffle} from './practice-ui.js';

export function wordDrillPanel({pool,grade,topic}){
 const items=wordDrills(pool,grade,topic);
 const relation=topic==='relations';
 const section=el('section',null,'panel homophones word-drill');
 const title=el('h2',relation?'対義語・類義語':'誤字訂正');
 const body=el('div');
 section.append(title,body);
 function focus(node){
  node.tabIndex=-1;
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'nearest'});
 }
 function menu(){
  const buttons=el('div',null,'learn-grid');
  const guide=relation?'反対の意味を持つ語、または意味が近い語を四つから選びます。':'文中の【　】には一字だけ誤りがあります。誤った字を見つけてから、正しい字を選びます。両方が合えば正解です。';
  body.replaceChildren(el('p',guide),buttons);
  if(!items.length){body.append(el('p','教材を確認できません。再読み込みしてください。'));return;}
  function add(label,list,n){
   const b=action('',()=>run(shuffle(list).slice(0,n)),'learn-choice');
   b.append(el('strong',label),el('small',n+'問'));
   buttons.append(b);
  }
  if(relation){
   for(const kind of ['対義語','類義語'])add(kind+'だけ',items.filter(q=>q.kind===kind),12);
  }else add('短く練習',items,12);
  add(relation?'両方を練習':'全問に挑戦',items,24);
  add('まずはお試し',items,6);
  body.append(el('p','正答語の表記・読みはJMdict、問題と解説は独自編集です。結果はこの画面だけで確認でき、学習記録や検定には反映されません。','hint'));
 }
 function reset(){menu();focus(title);}
 function run(list){
  const missed=[];
  let index=0;
  function ask(){
   const q=list[index];
   const heading=el('h3',(index+1)+' / '+list.length+' 問　'+q.kind);
   const prompt=el('p',null,'context-line');
   const step=el('p'),options=el('div',null,'learn-grid'),feedback=el('div');
   body.replaceChildren(heading,prompt,step,options,feedback,action('練習を選び直す',reset));
   function choices(values,fn){
    options.replaceChildren();
    for(const value of values){
     const b=action(value,()=>{if(body.contains(b))fn(value);},'word-choice');
     options.append(b);
    }
   }
   function show(ok,message){
    if(!ok)missed.push(q);
    options.remove();
    step.remove();
    const result=el('h3',ok?'正解！':'もう一度確認しよう');
    feedback.append(result,el('p',message));
    const note=el('p',null,'learn-note');
    note.append(el('strong',q.word+'（'+q.card.answer+'）'),el('br'),q.note);
    const source=el('details');
    source.append(el('summary','正答語の表記・読みの出典'),el('p','JMdict #'+q.card.sourceIds.join('、#'),'hint'));
    feedback.append(note,source,action(index+1===list.length?'結果を見る':'次の問題へ',()=>{
     if(!body.contains(feedback))return;
     if(++index<list.length)ask();else finish();
    },'learn-action'));
    focus(result);
   }
   if(relation){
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
     const text=relation?q.kind+'　'+q.prompt+' → '+q.word:q.line.replace('＿','【'+q.word+'】');
     body.append(el('p',text+'（'+q.card.answer+'）','learn-note'));
    }
   }else body.append(el('p','全問正解！'));
   body.append(action('練習を選び直す',reset));
   focus(result);
  }
  ask();
 }
 menu();
 return section;
}
