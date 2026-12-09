// 漢検まなび帖 — マスターv2.3に沿った目的別CTA。教材の文字はHTMLで表示する。
import {gradeReason} from './learning-nav.js';
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nonnegative = n => Math.max(0,Math.floor(Number(n)||0));

export function getHomeActions(profile, options={}) {
 const low = profile.grade>=8;
 const next=nonnegative(options.nextStepCount),due=nonnegative(options.dueCount);
 const urgent=nonnegative(options.urgentCount);
 const diag=Boolean(profile.diagnostic?.enabled&&profile.baseKanjiCount>0);
 const actions=[
  {id:'step',title:next?(low?'あたらしい かんじを おぼえる':'新しい漢字を覚える'):(low?'おぼえた かんじを たしかめる':'新出漢字の学習状況を見る'),detail:next?(low?'つぎの '+next+'字を かいてみよう':'次のSTEP '+nonnegative(options.stepNumber)+'・新出'+next+'字を練習'):(low?'おぼえた かんじを たしかめよう':'新出ステップ完了。復習・図鑑で定着させよう'),note:next?'手書き学習':'新出学習完了'},
  {id:'drill',title:low?'もんだいに チャレンジ':'分野別ドリルに挑戦する',detail:low?'よむ・かく などを れんしゅう':'読み・書き取り・熟語など、分野を選んで練習',note:'分野別・5／10／20問'},
  {id:'review',title:low?'まちがいを ふくしゅう':'苦手な問題を復習する',detail:due?(due+'問'+(urgent?'（うち学び直し '+urgent+'問）':'')):(low?'きょうの ふくしゅうは おわり':'今日の復習は完了。記録を確認できます'),note:due?'復習する問題あり':'今日の復習 0問'},
  {id:'catalog',title:low?'かんじを しらべる':'漢字・熟語を調べる',detail:low?'よみかた・ぶしゅ・ことばを さがそう':'今の級から10級〜2級まで、読み・部首・熟語を検索',note:'漢字・熟語大図鑑'},
  {id:'mock',title:options.mockInProgress?(low?'テストの つづきから':'練習検定を再開する'):(low?'テストに チャレンジ':'練習検定に挑戦する'),detail:options.mockInProgress?'保存した解答の続きから':nonnegative(options.durationMinutes)+'分・'+nonnegative(options.totalPoints)+'点満点を基準に練習',note:options.mockInProgress?'中断データあり':'時間を計って練習'}
 ];
 if(diag) actions.push({id:'diagnostic',title:options.diagnosticDone?'読みの診断結果を見る':options.diagnosedCount?'読みの診断を続ける':low?'よめる かんじを たしかめる':'読みの実力を確かめる',detail:options.diagnosticDone?'診断済みの問題と復習の状況':nonnegative(profile.diagnostic.durationMinutes)+'分・既習'+nonnegative(profile.baseKanjiCount)+'字の読みを確認',note:'読みの診断'});
 const primary=urgent?'review':!options.stepDone&&next?'step':due?'review':options.mockInProgress?'mock':diag&&!options.diagnosticDone&&!options.diagnosedCount?'diagnostic':'drill';
 return actions.map(a=>({...a,primary:a.id===primary})).sort((a,b)=>Number(b.primary)-Number(a.primary));
}
const previews={
 step:'<span class="cta-preview-label">書く</span><span class="cta-writing-cell">漢</span>',
 drill:'<span class="cta-preview-label">読みの例</span><strong class="cta-word">学校</strong><span class="cta-answer-line">よみ：＿＿</span>',
 review:'<span class="cta-preview-label">学び直し</span><span class="cta-review-line"><b>△</b> もう一度</span><span class="cta-review-line"><b>○</b> 思い出す</span>',
 catalog:'<span class="cta-preview-label">漢字の例</span><span class="cta-tile-grid"><b>木</b><b>林</b><b>森</b></span>',
 mock:'<span class="cta-preview-label">問題用紙</span><span class="cta-exam-lines"><b>1.</b><i></i><b>2.</b><i></i><b>3.</b><i></i></span>',
 diagnostic:'<span class="cta-preview-label">読みを確認</span><strong class="cta-word">山</strong><span class="cta-answer-line">やま</span>'
};
function actionHtml(a){
 return `<a class="study-action study-action--${a.id}${a.primary?' is-primary':''}" href="#/${a.id}" data-study-action="${a.id}">
 <span class="study-preview" aria-hidden="true">${previews[a.id]}</span>
 <span class="study-action-copy">${a.primary?'<span class="study-recommend">おすすめの学習</span>':''}<strong>${escape(a.title)}</strong><span class="study-detail">${escape(a.detail)}</span><small>${escape(a.note)}</small></span>
 <span class="study-arrow" aria-hidden="true">›</span></a>`;
}
export function renderHomeActions(profile, options) {
 return getHomeActions(profile,options).map(actionHtml).join('');
}
export function renderHomeGuide(profile,options){
 const actions=getHomeActions(profile,options),next=actions.find(a=>a.primary);
 if(!next)throw Error('おすすめ学習がありません');
 return `<section class="study-next" aria-labelledby="study-next-title">
 <h2 id="study-next-title">${profile.grade>=8?'きょうは これから！':'今日のおすすめ'}</h2>
 <p class="study-next-reason">${escape(gradeReason(next.id,options))}</p>
 ${actionHtml(next)}</section>
 <section class="study-choices" aria-labelledby="study-choices-title"><h2 id="study-choices-title">ほかの学習をえらぶ</h2>
 <div class="study-action-grid">${actions.filter(a=>!a.primary).map(actionHtml).join('')}</div></section>`;
}
const fieldExamples={
 yomi:['読みを答える','山 → やま'],kakitori:['漢字を書く','やま → □'],bushu:['部首を見分ける','海 → さんずい'],
 kousei:['熟語の組み立て','上下 → 対義'],taigi:['意味が反対・近い語','増加 ↔ 減少'],okurigana:['送り仮名を書く','走 → 走る'],
 yoji:['四字熟語を完成','一石□鳥'],yojiMeaning:['熟語の意味を選ぶ','一石二鳥 → 意味'],doon:['文に合う漢字','公園／講演'],
 goji:['誤った字を直す','回複 → 回復'],shikibetsu:['形の似た字を選ぶ','木／本'],strokes:['画数を数える','木 → 4画'],
 hitsujun:['書く順番を確認','一 → 1画'],sanji:['三字熟語を完成','□日記'],sameReading:['同じ字の読み','山 → やま'],
 onkun:['音読み・訓読み','山：サン／やま'],meaning:['熟語を作る','学＋校'],sameBushu:['同じ部首を探す','池・海'],
 readChoice:['正しい読みを選ぶ','山：やま／かわ'],addYomi:['読み仮名を補う','山 → や□'],
 jukujikun:['熟字訓を読む','今日 → きょう'],ateji:['当て字を読む','寿司 → すし'],kokuji:['国字を学ぶ','峠 → とうげ'],
 variant:['字体の違いを学ぶ','字体を比較'],kotowaza:['ことわざを学ぶ','文脈と意味'],classical:['古典の読みを学ぶ','語の読みを確認']
};
export function fieldPreview(field) {
 const example=fieldExamples[field.id]||[field.label,field.mode==='kana'?'読みを入力':field.mode==='choice'?'選択肢から選ぶ':'手書きで答える'];
 return {verb:example[0],example:example[1]};
}
export function fieldAvailability(count) {
 if(!Number.isInteger(count)||count<0)return {disabled:false,label:'最大10問・教材数確認中'};
 if(count===0)return {disabled:true,label:'準備中・出題できる問題がありません'};
 return {disabled:false,label:Math.min(10,count)+'問ずつ・全'+count+'問'};
}
