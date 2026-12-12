// A4縦・片面印刷。カード外枠を切って中央で山折りし、表裏を合わせる。
import {CARD_DOMAINS,CARD_GRADES,CARD_MODES,validatePocketCards} from './pocket-card-model.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const styles='@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{margin:0 auto;max-width:850px;padding:12px;background:#eee;color:#202020;font:15px/1.4 "BIZ UDPGothic","Yu Gothic",Meiryo,"Noto Sans CJK JP",sans-serif}.controls{background:white;padding:12px;margin-bottom:10px}.controls button{min-height:44px;font:inherit;padding:8px 16px;border:1px solid #222;background:white;color:#202020}.sheet{background:#fff;margin-bottom:12px;padding:6mm;min-width:0}header h1{font-size:21px;margin:0 0 2px}header p,footer{font-size:10px;margin:3px 0;overflow-wrap:anywhere}.cards{display:grid;gap:3mm;margin:3mm 0}.card{display:grid;grid-template-columns:1fr 1fr;border:1px dashed #333;min-width:0;break-inside:avoid;page-break-inside:avoid}.face{display:flex;flex-direction:column;justify-content:center;gap:2mm;padding:3mm;min-width:0;overflow-wrap:anywhere}.back{border-left:1.5px dotted #333}.label,.source,.check{font-size:10px}.label{font-weight:bold;display:flex;justify-content:space-between;gap:3px}.word,.reading{font-weight:bold;font-size:clamp(16px,4vw,24px);text-align:center;line-height:1.35;overflow-wrap:anywhere}.word{font-family:"Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif}.reading{font-size:clamp(13px,3vw,19px)}.source{line-height:1.3}.check{border-top:1px solid #777;padding-top:2px}footer{border-top:1px solid #555;padding-top:2mm}.fold{font-size:10px;font-weight:bold}.shortage{font-weight:bold}@media screen and (max-width:420px){body{padding:4px}.sheet{padding:3mm}.face{padding:2mm}.label{display:block}}@media print{body{background:#fff;max-width:none;padding:0}.controls{display:none!important}.sheet{padding:0;margin:0;break-after:page;page-break-after:always}.sheet:last-child{break-after:auto;page-break-after:auto}.card{height:51mm;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.word{font-size:22pt}.reading{font-size:14pt}.label,.check{font-size:8pt}.source{font-size:7pt;line-height:1.2}.label span{min-width:0;overflow-wrap:anywhere}header,footer{break-inside:avoid}.face{padding:2.5mm;gap:1.4mm}.face>*{flex-shrink:0}header h1{font-size:17pt}header p,footer{font-size:8pt}}';
export function buildPocketCardsHtml(plan){
 validatePocketCards(plan);
 const sections=[];
 for(let i=0;i<plan.rows.length;i+=4){
  const cards=plan.rows.slice(i,i+4).map((q,j)=>{
   const no=String(i+j+1).padStart(2,'0'),meta=esc(plan.code+'-'+no),source=q.source==='JMdict'?'JMdict ID '+q.sourceIds.join('、'):q.source;
   return '<article class="card" data-card-no="'+no+'"><div class="face front"><div class="label"><span>表・'+esc(CARD_DOMAINS[q.domain])+'</span><span>'+meta+'</span></div><div class="word">'+esc(q.word)+'</div><div class="check">読みを思い出して、裏を確認</div></div><div class="face back"><div class="label"><span>裏・読みの見本</span><span>'+meta+'</span></div><div class="reading">'+esc(q.solution)+'</div><div class="source">'+esc(source)+'</div><div class="check">□ 思い出せた　□ もう一度</div></div></article>';
  }).join('');
  sections.push('<section class="sheet"><header><h1>'+CARD_GRADES[plan.grade]+'｜持ち歩き暗記カード</h1><p>'+CARD_MODES[plan.mode]+' ／ '+CARD_DOMAINS[plan.domain]+' ／ 全'+plan.rows.length+'枚 ／ '+(i/4+1)+' / '+plan.pages+'ページ ／ セット '+plan.code+'</p><p class="fold">外側の破線を切る → 中央の点線で印刷面が外になるように山折り → 必要に応じて貼り合わせる</p>'+(plan.missing?'<p class="shortage">候補不足：希望'+plan.count+'枚中'+plan.rows.length+'枚（不足'+plan.missing+'枚）</p>':'')+'</header><div class="cards">'+cards+'</div><footer>漢検協会の公式教材ではありません。出題級・許容字体・別解は未確認。紙の結果は保存されません。<br>出典：JMdict / EDRDG（CC BY-SA 4.0、2026-12-07固定版）、文化庁「常用漢字表」付表。<br>www.edrdg.org/edrdg/licence.html ／ creativecommons.org/licenses/by-sa/4.0/ ／ www.bunka.go.jp</footer></section>');
 }
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>持ち歩き暗記カード｜漢検まなび帖</title><style>'+styles+'</style></head><body><div class="controls"><button type="button" id="cards-print">印刷・PDF保存</button><p>A4縦・片面・倍率100%を目安に設定。両面印刷は不要です。</p></div><main>'+sections.join('')+'</main></body></html>';
}
export function openPocketCards(plan,parent=window){
 const html=buildPocketCardsHtml(plan),child=parent.open('','_blank');
 if(!child)throw Error('印刷用ページを開けません。ポップアップを許可して再試行してください。');
 try{
  child.opener=null;child.document.open();child.document.write(html);child.document.close();
  const button=child.document.getElementById('cards-print');if(!button)throw Error('印刷ボタンの準備に失敗しました。');
  button.addEventListener('click',()=>child.print());child.focus();
 }catch(e){try{child.close();}catch{}throw e;}
}
