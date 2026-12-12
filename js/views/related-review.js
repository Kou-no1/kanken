// 根拠付き既存教材による参考練習。保存・採点なし。
import {loadQuestions,loadKanji} from '../data.js';
import {getGradeProfile} from '../grade-runtime.js';
import {schoolWorksheetEvidence} from '../worksheet.js';
import {selectRelatedQuestions} from '../recovery-lab.js';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export function mountRelatedReview(host,row,signal){
 if(!row.char)return;
 const group=node('div',undefined,'recovery-related'),atlas=node('a',row.char+'を図鑑で調べる','secondary-button');
 atlas.href='#/catalog?q='+encodeURIComponent(row.char);group.append(atlas);
 if(row.word){const word=node('a',row.word+'の熟語・用例を調べる','secondary-button');word.href='#/catalog?tab=word&q='+encodeURIComponent(row.word);group.append(word);}
 const start=node('button','同じ漢字の類題を練習する','secondary-button');start.type='button';start.setAttribute('aria-expanded','false');
 const area=node('section',undefined,'recovery-related-panel');area.hidden=true;group.append(start,area);host.append(group);
 let busy=false;const alive=()=>host.isConnected&&!signal?.aborted;
 start.addEventListener('click',async()=>{
  if(busy||!alive())return;
  if(!area.hidden){area.hidden=true;start.setAttribute('aria-expanded','false');return;}
  busy=true;start.disabled=true;area.hidden=false;start.setAttribute('aria-expanded','true');area.replaceChildren(node('p','類題を探しています。'));
  try{
   const grade=getGradeProfile().grade;
   const [reading,writing,kanji]=await Promise.all([loadQuestions('yomi').catch(()=>null),loadQuestions('kakitori').catch(()=>null),grade>=5&&grade<=10?loadKanji().catch(()=>[]):Promise.resolve([])]);
   if(!alive())return;
   const rows=selectRelatedQuestions({...row,targetChar:row.char},[...(reading||[]),...schoolWorksheetEvidence(writing||[],grade,kanji)]);let index=0;
   function draw(){
    if(!alive())return;
    area.replaceChildren(node('p','参考練習：得点・復習予約には反映しません。級別の正式な出題範囲は未確認の場合があります。','source-note'));
    if(!rows.length){area.append(node('p',reading===null||writing===null?'一部教材を取得できませんでした。確認できる類題がありません。':'根拠を確認できる類題がありません。図鑑や今日の復習で確かめましょう。'));return;}
    const q=rows[index];
    if(!q){const done=node('h3','類題の確認が終わりました');done.tabIndex=-1;area.append(done);done.focus();return;}
    const h=node('h3',(index+1)+' / '+rows.length+'問　'+(q.relatedKind==='same-word'?'同じ語の別の練習':'同じ漢字の別の語'));h.tabIndex=-1;
    const reveal=node('button','答えを確認する','primary-button');reveal.type='button';
    const answer=node('div',undefined,'recovery-related-answer');answer.hidden=true;answer.append(node('strong',(Array.isArray(q.answer)?q.answer:[q.answer]).join(' ／ ')));
    if(q.explanation)answer.append(node('p',q.explanation));
    const next=node('button',index+1===rows.length?'確認を終える':'次の類題へ','secondary-button');next.type='button';answer.append(next);
    reveal.addEventListener('click',()=>{answer.hidden=false;reveal.hidden=true;next.focus();});
    next.addEventListener('click',()=>{index++;draw();});
    area.append(h,node('p',q.prompt,'recovery-related-question'),reveal,answer);h.focus({preventScroll:true});
   }draw();
  }catch(_e){if(alive())area.replaceChildren(node('p','類題を取得できませんでした。もう一度開き直してください。'));}
  finally{busy=false;start.disabled=false;}
 });
}
