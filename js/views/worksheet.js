// 既存教材から個別復習プリントを作る。
import {renderKanjiPrint} from './kanji-print.js';
import {worksheetTargets} from '../recovery-lab.js';
import {eligibleQuestion} from '../worksheet.js';
// 個別プリントのプレビュー・印刷。同期や採点、SRS更新は行わない。
import {loadState} from '../store.js';
import {getGradeProfile,getGradeProfiles} from '../grade-runtime.js';
import {getFocusCandidates,localDay} from '../focus-training.js';
import {resolveLearningItems} from '../item-resolver.js';
import {loadQuestionsForProfile,loadQuestions,loadExamConfig,loadKanji} from '../data.js';
import {prepareWorksheet,splitWorksheet,dailyPracticeOrder,worksheetAnswerStyle,schoolWorksheetEvidence} from '../worksheet.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={yomi:'読み',kakitori:'書き取り'};
function sheetHeader(title,grade,date,page,total,count,kind){
  return '<header class="worksheet-heading"><p>まなびたね｜漢検まなび帖・'+esc(grade)+'</p><h2>'+esc(title)+'</h2><div class="worksheet-header-meta"><span>'+esc(date)+'　／　全'+count+'問</span><strong>'+esc(kind)+' '+page+' / '+total+'</strong></div></header>';
}
function answerSpace(q){
  const kind=worksheetAnswerStyle(q),label=kind==='reading'?'ひらがなで書く':kind==='single'?'漢字を書く（1字）':'漢字・送りがなを書く';
  return '<div class="worksheet-response"><span class="worksheet-response-label">'+label+'</span><div class="worksheet-answer-space worksheet-space-'+kind+'" aria-label="解答欄"></div></div>';
}
export function problemPage(rows,index,total,grade,date,count,title){
  return '<section class="worksheet-paper">'+sheetHeader(title,grade,date,index+1,total,count,'問題')
    +'<div class="worksheet-person"><span>名前（任意）<i></i></span><span>できた数 <i></i> / '+count+'</span></div><p class="worksheet-instruction">① 問題を読む　② 鉛筆で書く　③ 解答を見て確かめる</p>'
    +'<ol class="worksheet-problems" start="'+(index*5+1)+'">'+rows.map((q,i)=>'<li><div class="worksheet-task"><span class="worksheet-number" aria-hidden="true">'+(index*5+i+1)+'</span><div class="worksheet-task-body"><div class="worksheet-question"><span class="worksheet-field">'+labels[q.field]+'</span><span>'+esc(q.prompt)+'</span></div>'+(q.context?'<p class="worksheet-context">'+esc(q.context)+'</p>':'')+answerSpace(q)+'<span class="worksheet-self-mark">□ できた　□ もう一度</span></div></div></li>').join('')+'</ol>'
    +'<p class="worksheet-note">自主学習用の独自練習。公式問題ではありません。級別の読み範囲・採点基準は確認中の場合があります。</p></section>';
}
export function answerPage(rows,index,total,grade,date,count,title){
  return '<section class="worksheet-paper worksheet-key">'+sheetHeader(title+'｜解答・復習',grade,date,index+1,total,count,'解答')
    +'<p class="worksheet-instruction">① 番号を合わせる　② 見本と比べる　③ もう一度書く</p><ol class="worksheet-key-list" start="'+(index*5+1)+'">'+rows.map((q,i)=>'<li><div class="worksheet-task"><span class="worksheet-number" aria-hidden="true">'+(index*5+i+1)+'</span><div class="worksheet-task-body"><div class="worksheet-key-heading"><span class="worksheet-field">'+labels[q.field]+'</span><strong>'+q.answers.map(esc).join('／')+'</strong></div>'+(q.explanation?'<p>'+esc(q.explanation)+'</p>':'')+'<div class="worksheet-retry"><span>もう一度</span><div class="worksheet-answer-space worksheet-space-'+worksheetAnswerStyle(q)+'" aria-label="もう一度書く欄"></div></div></div></div></li>').join('')+'</ol><p class="worksheet-note">別解は「／」で表示。紙の自己採点はアプリの学習記録・模試得点に反映されません。アプリの苦手特訓・分野別ドリルで続けて学べます。</p></section>';
}
export async function renderWorksheet({outlet,signal}){
  outlet.innerHTML='<section class="loading-card" role="status">プリント用の教材を集めています</section>';
  const profile = getGradeProfile();
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  if (!params.has('char') && params.get('mode') !== 'review') {
    const previous = profile.grade === 2 && getGradeProfiles().find(p => p.grade === 2.5);
    const [reading, writing, extra] = await Promise.all([
      loadQuestions('yomi').catch(() => []),
      loadQuestions('kakitori').catch(() => []),
      previous ? loadQuestionsForProfile(previous, 'yomi').catch(() => []) : []
    ]);
    if (signal?.aborted) return;
    if (!reading.length && !writing.length) throw new Error('プリント教材を取得できませんでした');
    return renderKanjiPrint(outlet, [...reading, ...writing], profile.label, signal, extra);
  }
  const date=localDay(),state=loadState();
  const [rawFocus,reading,rawWriting,exam,kanji]=await Promise.all([
    resolveLearningItems(getFocusCandidates(state)),
    loadQuestions('yomi').catch(()=>null),
    loadQuestions('kakitori').catch(()=>null),
    loadExamConfig(),
    profile.grade>=5&&profile.grade<=10?loadKanji().catch(()=>[]):Promise.resolve([])
  ]);
  if(signal?.aborted)return;
  const focus=schoolWorksheetEvidence(rawFocus,profile.grade,kanji);
  const writing=rawWriting===null?null:schoolWorksheetEvidence(rawWriting,profile.grade,kanji);
  const basics=dailyPracticeOrder([...(reading||[]),...(writing||[])],date);
  const rawChar=params.get('char')||'',requested=/^\p{Script=Han}$/u.test(rawChar)?rawChar:'';
  let mode=requested||prepareWorksheet(focus).length?'focus':'basic',field='all',limit=10,withAnswers=true,target=requested||'all';
  outlet.innerHTML='<section class="plan-page worksheet-page" aria-labelledby="worksheet-title"><div class="worksheet-controls"><div class="page-heading"><div><p class="page-eyebrow">'+esc(profile.label)+'・紙で復習</p><h1 id="worksheet-title">わたしの復習プリント</h1></div><a class="secondary-button" href="#/home">ホームへ</a></div>'
    +'<p>間違えた問題から、自分だけの紙のプリントを作ろう。記録を外部へ送らず、端末内で作ります。</p><a class="secondary-button" href="#/worksheet">50問・100問の漢字プリントを作る</a><a class="secondary-button" href="#/family-pack">7日・30日間の家庭学習パックを作る</a>'
    +'<article class="card plan-controls"><h2>1. 何を練習する？</h2><div class="plan-options" role="group" aria-label="プリントの種類"><button type="button" data-sheet-mode="focus">苦手だけ<br>過去の誤答</button><button type="button" data-sheet-mode="basic">今日の基本<br>級別練習</button></div>'
    +'<h2>2. 分野を選ぶ</h2><div class="plan-options" role="group" aria-label="分野"><button type="button" data-sheet-field="all">読み＋書き</button><button type="button" data-sheet-field="yomi">読み</button><button type="button" data-sheet-field="kakitori">書き取り</button></div>'
    +'<div data-sheet-target-host></div>'
    +'<h2>3. 何問にする？</h2><div class="plan-options" role="group" aria-label="問題数">'+[5,10,20].map(n=>'<button type="button" data-sheet-limit="'+n+'">'+n+'問</button>').join('')+'</div>'
    +'<h2>4. 解答用紙</h2><div class="plan-options" role="group" aria-label="解答の印刷"><button type="button" data-sheet-answers="yes">解答も印刷</button><button type="button" data-sheet-answers="no">問題だけ</button></div>'
    +'<p class="source-note">既存教材のうち辞書照合等で信頼度 high の読み・書き取りだけを使用します。未校閲の独自問題や要確認問題、24時間リトライ・要注意再導入は苦手プリントに含めません。問題が足りないときは実数で作成します。印刷結果はSRSに反映しません。</p>'
    +(exam.gradeReadingScopeVerified===false?'<p class="reading-scope-note">この級で扱う読みの出題範囲は確認中です。補充学習として活用してください。</p>':'')
    +((!reading||!writing)?'<p role="status">一部教材が取得できませんでした。取得できた教材のみ表示します。</p>':'')
    +'<p data-sheet-summary role="status"></p><button class="primary-button worksheet-print" type="button" data-sheet-print>プリントを印刷・PDF保存する</button><p class="source-note">印刷画面でA4縦、倍率100%、ヘッダーとフッターなしを推奨します。PDF保存は端末の印刷機能に依存します。</p><div class="button-row"><a class="secondary-button" href="#/focus">アプリで苦手特訓</a><a class="secondary-button" href="#/drill">分野別ドリル</a></div></article><h2>印刷プレビュー</h2></div><div data-sheet-preview class="worksheet-preview"></div></section>';
  const preview=outlet.querySelector('[data-sheet-preview]'),printButton=outlet.querySelector('[data-sheet-print]');
  function draw(){
    const pool=mode==='focus'?focus:basics;
    const targets=mode==='focus'?worksheetTargets(pool.filter(q=>field==='all'||q.field===field),eligibleQuestion):[];
    if(mode==='basic')target='all';
    if(mode==='focus'&&target!=='all'&&!targets.some(t=>t.char===target))targets.unshift({char:target,count:0});
    const host=outlet.querySelector('[data-sheet-target-host]');
    host.hidden=mode!=='focus'||!targets.length;
    host.innerHTML=host.hidden?'':'<h2>苦手漢字を選ぶ（任意）</h2><div class="plan-options recovery-targets" role="group" aria-label="苦手漢字">'+[{char:'all',count:null},...targets].map(t=>'<button type="button" data-sheet-target="'+esc(t.char)+'" aria-pressed="'+(target===t.char)+'">'+(t.char==='all'?'すべて':esc(t.char)+'（'+t.count+'問）')+'</button>').join('')+'</div>';
    host.querySelectorAll('[data-sheet-target]').forEach(b=>b.addEventListener('click',()=>{target=b.dataset.sheetTarget;draw();host.querySelector('[aria-pressed=true]')?.focus();}));
    const rows=prepareWorksheet(pool,{limit,field,target});
    const title=mode==='focus'?(target==='all'?'苦手克服プリント':target+' の苦手克服プリント'):'今日の基本プリント';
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
