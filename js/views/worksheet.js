// 個別プリントのプレビュー・印刷。同期や採点、SRS更新は行わない。
import {loadState} from '../store.js';
import {getGradeProfile} from '../grade-runtime.js';
import {getFocusCandidates,localDay} from '../focus-training.js';
import {resolveLearningItems} from '../item-resolver.js';
import {loadQuestions,loadExamConfig} from '../data.js';
import {prepareWorksheet,splitWorksheet,dailyPracticeOrder} from '../worksheet.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={yomi:'読み',kakitori:'書き取り'};
function sheetHeader(title,grade,date,page,total,count){
  return '<header class="worksheet-heading"><p>まなびたね｜漢検まなび帖・'+esc(grade)+'</p><h2>'+esc(title)+'</h2><div>'+esc(date)+'　／　全'+count+'問　／　'+page+' / '+total+'ページ</div></header>';
}
function problemPage(rows,index,total,grade,date,count,title){
  return '<section class="worksheet-paper">'+sheetHeader(title,grade,date,index+1,total,count)
    +'<p class="worksheet-name">名前（任意）____________________　　得点 ______ / '+count+'</p><p>答えは解答欄へ。書き取りは丁寧な字で書きましょう。</p>'
    +'<ol class="worksheet-problems" start="'+(index*5+1)+'">'+rows.map(q=>'<li><div class="worksheet-question"><span class="worksheet-field">'+labels[q.field]+'</span><span>'+esc(q.prompt)+'</span></div>'+(q.context?'<p>'+esc(q.context)+'</p>':'')+'<div class="worksheet-answer-space" aria-label="解答欄"></div><span class="worksheet-self-mark">□ できた　□ もう一度</span></li>').join('')+'</ol>'
    +'<p class="worksheet-note">自主学習用の独自練習プリント。公式問題ではありません。級別の読み範囲・採点基準は確認中の場合があります。</p></section>';
}
function answerPage(rows,index,total,grade,date,count,title){
  return '<section class="worksheet-paper worksheet-key">'+sheetHeader(title+'｜解答',grade,date,index+1,total,count)
    +'<p>問題番号を合わせて、答えを確かめましょう。別解は「／」で表示します。</p><ol class="worksheet-key-list" start="'+(index*5+1)+'">'+rows.map(q=>'<li><strong>'+q.answers.map(esc).join('／')+'</strong>'+(q.explanation?'<p>'+esc(q.explanation)+'</p>':'')+'</li>').join('')+'</ol><p class="worksheet-note">自己採点用。プリント結果はアプリの学習記録・模試得点には反映されません。</p></section>';
}
export async function renderWorksheet({outlet,signal}){
  outlet.innerHTML='<section class="loading-card" role="status">プリント用の教材を集めています</section>';
  const date=localDay(),profile=getGradeProfile(),state=loadState();
  const [focus,reading,writing,exam]=await Promise.all([
    resolveLearningItems(getFocusCandidates(state)),
    loadQuestions('yomi').catch(()=>null),
    loadQuestions('kakitori').catch(()=>null),
    loadExamConfig()
  ]);
  if(signal?.aborted)return;
  const basics=dailyPracticeOrder([...(reading||[]),...(writing||[])],date);
  let mode=prepareWorksheet(focus).length?'focus':'basic',field='all',limit=10,withAnswers=true;
  outlet.innerHTML='<section class="plan-page worksheet-page" aria-labelledby="worksheet-title"><div class="worksheet-controls"><div class="page-heading"><div><p class="page-eyebrow">'+esc(profile.label)+'・紙で復習</p><h1 id="worksheet-title">わたしの復習プリント</h1></div><a class="secondary-button" href="#/home">ホームへ</a></div>'
    +'<p>間違えた問題から、自分だけの紙のプリントを作ろう。記録を外部へ送らず、端末内で作ります。</p>'
    +'<article class="card plan-controls"><h2>1. 何を練習する？</h2><div class="plan-options" role="group" aria-label="プリントの種類"><button type="button" data-sheet-mode="focus">苦手だけ<br>過去の誤答</button><button type="button" data-sheet-mode="basic">今日の基本<br>級別練習</button></div>'
    +'<h2>2. 分野を選ぶ</h2><div class="plan-options" role="group" aria-label="分野"><button type="button" data-sheet-field="all">読み＋書き</button><button type="button" data-sheet-field="yomi">読み</button><button type="button" data-sheet-field="kakitori">書き取り</button></div>'
    +'<h2>3. 何問にする？</h2><div class="plan-options" role="group" aria-label="問題数">'+[5,10,20].map(n=>'<button type="button" data-sheet-limit="'+n+'">'+n+'問</button>').join('')+'</div>'
    +'<h2>4. 解答用紙</h2><div class="plan-options" role="group" aria-label="解答の印刷"><button type="button" data-sheet-answers="yes">解答も印刷</button><button type="button" data-sheet-answers="no">問題だけ</button></div>'
    +'<p class="source-note">既存教材のうち辞書照合等で信頼度 high の読み・書き取りだけを使用します。未校閲の独自問題や要確認問題、24時間リトライ・要注意再導入は苦手プリントに含めません。問題が足りないときは実数で作成します。印刷結果はSRSに反映しません。</p>'
    +(exam.gradeReadingScopeVerified===false?'<p class="reading-scope-note">この級で扱う読みの出題範囲は確認中です。補充学習として活用してください。</p>':'')
    +((!reading||!writing)?'<p role="status">一部教材が取得できませんでした。取得できた教材のみ表示します。</p>':'')
    +'<p data-sheet-summary role="status"></p><button class="primary-button worksheet-print" type="button" data-sheet-print>プリントを印刷・PDF保存する</button><p class="source-note">印刷画面でA4縦、倍率100%、ヘッダーとフッターなしを推奨します。PDF保存は端末の印刷機能に依存します。</p><div class="button-row"><a class="secondary-button" href="#/focus">アプリで苦手特訓</a><a class="secondary-button" href="#/drill">分野別ドリル</a></div></article><h2>印刷プレビュー</h2></div><div data-sheet-preview class="worksheet-preview"></div></section>';
  const preview=outlet.querySelector('[data-sheet-preview]'),printButton=outlet.querySelector('[data-sheet-print]');
  function draw(){
    const rows=prepareWorksheet(mode==='focus'?focus:basics,{limit,field});
    const title=mode==='focus'?'苦手克服プリント':'今日の基本プリント';
    const pages=splitWorksheet(rows);
    for(const [key,value] of [['mode',mode],['field',field],['limit',String(limit)],['answers',withAnswers?'yes':'no']]){
      outlet.querySelectorAll('[data-sheet-'+key+']').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-sheet-'+key)===value)));
    }
    printButton.disabled=!rows.length;
    outlet.querySelector('[data-sheet-summary]').textContent=rows.length?rows.length+'問・問題 '+pages.length+'ページ'+(withAnswers?'＋解答 '+pages.length+'ページ':'')+(rows.length<limit?'（利用できる問題が少ないため実数で作成）':''):'この条件で出せる問題がありません。分野を変えるか、今日の基本プリントで学習できます。';
    preview.innerHTML=rows.length?pages.map((p,i)=>problemPage(p,i,pages.length,profile.label,date,rows.length,title)).join('')+(withAnswers?'<details class="worksheet-answers"><summary>解答用紙をプレビューする</summary>'+pages.map((p,i)=>answerPage(p,i,pages.length,profile.label,date,rows.length,title)).join('')+'</details>':''):'<p class="card plan-overview">問題を選ぶとここに印刷イメージが表示されます。</p>';
  }
  for(const [key,change] of [['mode',v=>mode=v],['field',v=>field=v],['limit',v=>limit=Number(v)],['answers',v=>withAnswers=v==='yes']]){
    outlet.querySelectorAll('[data-sheet-'+key+']').forEach(b=>b.addEventListener('click',()=>{change(b.getAttribute('data-sheet-'+key));draw();}));
  }
  printButton.addEventListener('click',()=>{
    if(printButton.disabled||signal?.aborted)return;
    const details=preview.querySelector('details'),wasOpen=details?.open;
    if(details)details.open=true;
    const restore=()=>{if(details&&!wasOpen)details.open=false;};
    window.addEventListener('afterprint',restore,{once:true});
    try{window.print();}catch(_error){window.removeEventListener('afterprint',restore);restore();outlet.querySelector('[data-sheet-summary]').textContent='印刷画面を開けませんでした。端末の印刷機能を確認してください。';}
  });
  document.body.classList.add('worksheet-route');
  draw();
  return ()=>document.body.classList.remove('worksheet-route');
}
