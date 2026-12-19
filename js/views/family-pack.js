// 家庭学習用7日・30日パックのプレビューと印刷。端末内だけで組み立てる。
import {loadState} from '../store.js';
import {getGradeProfile} from '../grade-runtime.js';
import {getFocusCandidates} from '../focus-training.js';
import {resolveLearningItems} from '../item-resolver.js';
import {loadQuestions,loadKanji,loadExamConfig} from '../data.js';
import {schoolWorksheetEvidence,splitWorksheet} from '../worksheet.js';
import {buildFamilyPack,familyPackFingerprint} from '../family-pack.js';
import {problemPage,answerPage} from './worksheet.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const modes={mixed:'苦手＋基本',focus:'苦手だけ',basic:'基本だけ'};
const fields={all:'読み＋書き',yomi:'読み',kakitori:'書き取り'};
function button(text,action,cls='secondary-button'){const b=el('button',text,cls);b.type='button';b.addEventListener('click',action);return b;}
function link(text,href){const a=el('a',text,'secondary-button');a.href=href;return a;}
function group(label){const g=el('div',undefined,'plan-options');g.setAttribute('role','group');g.setAttribute('aria-label',label);return g;}
function dailyPages(day,grade,key=false){
 const pages=splitWorksheet(day.rows),title='家庭学習パック 第'+day.day+'日';
 return pages.map((p,i)=>(key?answerPage:problemPage)(p,i,pages.length,grade,day.date,day.rows.length,title)).join('');
}
function cover(pack,grade){
 return '<section class="worksheet-paper family-cover"><header class="worksheet-heading"><p>まなびたね｜漢検まなび帖・'+esc(grade)+'</p><h2>'+pack.days+'日間 家庭学習パック</h2><p>'+esc(pack.schedule[0].date)+' ～ '+esc(pack.schedule.at(-1).date)+'｜'+esc(modes[pack.mode])+'・'+esc(fields[pack.field])+'</p></header><p>名前（任意）＿＿＿＿＿＿＿＿　全'+pack.total+'問（苦手 '+pack.weakCount+'／基本 '+pack.basicCount+'）</p><p class="worksheet-instruction">1. 日ごとの問題を解く　2. 解答を確認　3. もう一度見たい問題を振り返る</p><p class="worksheet-note">候補が足りない日は空欄ではなく「教材なし」と表示します。学習日の記録は紙だけに残します。受検日やアプリの学習計画とは連動しません。</p><div class="family-cover-grid">'+pack.schedule.map(d=>'<div><strong>第'+d.day+'日</strong> '+esc(d.date)+'　'+(d.rows.length?d.rows.length+'問　□ 完了':'教材なし')+'</div>').join('')+'</div><p class="worksheet-note">紙での自己確認はアプリの成績・復習予約に反映しません。公式問題・公式採点ではありません。</p></section>';
}
export async function renderFamilyPack({outlet,signal}){
 outlet.innerHTML='<section class="loading-card" role="status">家庭用教材を確認しています</section>';
 const profile=getGradeProfile(),now=new Date(),initial=loadState(),params=new URLSearchParams(location.hash.split('?')[1]||'');
 let days=params.get('days')==='30'?30:7,perDay=5,mode='mixed',field='all',withAnswers=true,selected=1,printScope='all',pack=null,focus=[],basics=[],disposed=false,requesting=false;
 const alive=()=>!disposed&&!signal?.aborted;
 let reading,writing,master,exam,rawFocus;
 try{[reading,writing,master,exam,rawFocus]=await Promise.all([loadQuestions('yomi').catch(()=>null),loadQuestions('kakitori').catch(()=>null),profile.grade>=5&&profile.grade<=10?loadKanji().catch(()=>[]):Promise.resolve([]),loadExamConfig(),resolveLearningItems(getFocusCandidates(initial)).catch(()=>null)]);}
 catch{if(alive())outlet.innerHTML='<section class="empty-state" role="alert"><h1>教材を取得できませんでした</h1><a class="secondary-button" href="#/worksheet?mode=review">復習プリントへ</a></section>';return;}
 if(!alive())return;
 focus=schoolWorksheetEvidence(rawFocus||[],profile.grade,master);basics=[...(reading||[]),...schoolWorksheetEvidence(writing||[],profile.grade,master)];
 const root=el('section',undefined,'plan-page worksheet-page family-pack');outlet.replaceChildren(root);
 const controls=el('div',undefined,'worksheet-controls'),heading=el('div',undefined,'page-heading'),h=el('h1','家庭学習パック');h.id='family-pack-title';heading.append(h,link('1回分のプリントへ','#/worksheet'));controls.append(heading,el('p','今日から7日・30日間の読み書き練習を、今の級の照合済み教材から組み立てます。名前・結果は紙に書き、外部送信や新規保存を行いません。'));
 const settings=el('article',undefined,'card plan-controls'),options=[];
 function addOptions(title,key,items,get,set){settings.append(el('h2',title));const g=group(title);for(const [v,label] of items){const b=button(label,()=>{if(requesting)return;set(v);draw();});b.setAttribute('data-pack-'+key,String(v));options.push({b,v,get});g.append(b);}settings.append(g);}
 addOptions('期間','days',[[7,'7日間'],[30,'30日間']],()=>days,v=>{days=v;selected=Math.min(selected,days);});
 addOptions('1日あたり','size',[[5,'5問'],[10,'10問']],()=>perDay,v=>perDay=v);
 addOptions('内容','mode',Object.entries(modes),()=>mode,v=>mode=v);
 addOptions('分野','field',Object.entries(fields),()=>field,v=>field=v);
 addOptions('解答','answers',[[true,'解答も印刷'],[false,'問題だけ']],()=>withAnswers,v=>withAnswers=v);
 addOptions('印刷する範囲','print-scope',[['all','全日程'],['day','選択中の1日']],()=>printScope,v=>printScope=v);
 const status=el('p',undefined,'source-note');status.dataset.packSummary='';status.setAttribute('role','status');
 const notice=el('p','','source-note');notice.setAttribute('role','status');notice.dataset.packNotice='';
 const print=button('印刷・PDF保存する',printPack,'primary-button worksheet-print');print.dataset.packPrint='';
 settings.append(el('p','予約された24時間リトライ・要注意再導入は全コースで除外。未確認教材や同じ問題を使って不足分を埋めません。紙の自己評価は学習記録に加算しません。','source-note'),status,notice,print);
 if(!reading||!writing||rawFocus===null)settings.append(el('p','一部の教材を取得できませんでした。取得済み教材のみ対象にしています。','source-note'));
 if(exam.gradeReadingScopeVerified===false)settings.append(el('p','この級の読みの公式範囲は確認中です。補充学習用の教材です。','reading-scope-note'));
 controls.append(settings,el('h2','日ごとの学習内容'));
 const schedule=el('div',undefined,'family-pack-days');schedule.dataset.packSchedule='';controls.append(schedule,el('h2','選択した日のプレビュー'));
 const preview=el('div',undefined,'worksheet-preview family-pack-preview');preview.dataset.packPreview='';
 const output=el('div',undefined,'worksheet-preview family-pack-output');output.dataset.packOutput='';
 root.append(controls,preview,output);document.body.classList.add('worksheet-route','family-pack-route');
 function compute(){return buildFamilyPack(focus,basics,loadState(),{days,perDay,mode,field,now});}
 function draw(){
  if(!alive())return;pack=compute();notice.textContent='';
  for(const {b,v,get} of options)b.setAttribute('aria-pressed',String(v===get()));
  const day=pack.schedule[selected-1];
  status.textContent=pack.total+'問（苦手 '+pack.weakCount+'問／基本 '+pack.basicCount+'問）・教材なし '+pack.emptyDays+'日・少ない日 '+pack.partialDays+'日・予約除外 '+pack.blocked+'問';
  schedule.replaceChildren();
  for(const d of pack.schedule){const b=button('',()=>{if(requesting)return;selected=d.day;draw();schedule.querySelector('[data-pack-day="'+d.day+'"]')?.focus();},'family-pack-day');b.dataset.packDay=d.day;b.setAttribute('aria-pressed',String(selected===d.day));b.append(el('strong','第'+d.day+'日'),el('small',d.date),el('span',d.rows.length?d.rows.length+'問（苦手 '+d.focus+'）':'教材なし'));schedule.append(b);}
  preview.innerHTML=day.rows.length?dailyPages(day,profile.label)+(withAnswers?'<details class="worksheet-answers"><summary>選択中の日の解答を確認</summary>'+dailyPages(day,profile.label,true)+'</details>':''):'<p class="card plan-overview">この日の教材はありません。</p>';
  print.disabled=requesting||!(printScope==='all'?pack.total:day.rows.length);
  print.textContent=(printScope==='all'?'全日程':'第'+selected+'日')+'を印刷・PDF保存する';
 }
 function renderPrint(){
  const schedule=printScope==='all'?pack.schedule.filter(d=>d.rows.length):[pack.schedule[selected-1]].filter(d=>d.rows.length);
  output.innerHTML=(printScope==='all'?cover(pack,profile.label):'')+schedule.map(d=>dailyPages(d,profile.label)).join('')+(withAnswers?schedule.map(d=>dailyPages(d,profile.label,true)).join(''):'');
 }
 function afterPrint(){output.replaceChildren();}
 function beforePrint(){if(!alive())return;pack=compute();renderPrint();if(!output.children.length)output.append(el('p','この条件の教材はありません。画面に戻って条件を変更してください。'));}
 window.addEventListener('beforeprint',beforePrint);window.addEventListener('afterprint',afterPrint);
 async function printPack(){
  if(requesting||!alive()||print.disabled)return;requesting=true;print.disabled=true;
  const before=familyPackFingerprint(pack);
  try{
   const latest=await resolveLearningItems(getFocusCandidates(loadState()));
   if(!alive())return;focus=schoolWorksheetEvidence(latest,profile.grade,master);const next=compute();
   if(before!==familyPackFingerprint(next)){requesting=false;draw();notice.textContent='学習記録や復習予約が変わったため、内容を更新しました。確認してからもう一度印刷してください。';return;}
   pack=next;renderPrint();requesting=false;print.disabled=false;
   window.print();
  }catch{afterPrint();if(alive()){requesting=false;draw();notice.textContent='教材の再確認または印刷画面を開けませんでした。';}}
 }
 draw();
 return ()=>{disposed=true;window.removeEventListener('beforeprint',beforePrint);window.removeEventListener('afterprint',afterPrint);afterPrint();document.body.classList.remove('worksheet-route','family-pack-route');};
}
