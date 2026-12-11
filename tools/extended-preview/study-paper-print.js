// A4縦・5問単位。問題と解答を分離し、外部通信や保存領域への書き込みを行わない。
function renderPaperSections(plan,part='both',booklet=null){
 const grades={pre1:'準1級',one:'1級'},domains={all:'全分野',character:'漢字の音訓',word:'語彙の読み',write:'書き取り',idiom:'四字熟語',special:'熟字訓・当て字等',radical:'部首・画数'},modes={basic:'基本練習',due:'期限到来の復習',again:'要再確認の復習'};
 if(!plan||!Object.hasOwn(grades,plan.grade)||!Object.hasOwn(domains,plan.domain)||!Object.hasOwn(modes,plan.mode)||!['questions','answers','both'].includes(part)||![5,10,20].includes(plan.count)||!Array.isArray(plan.rows)||!plan.rows.length||plan.rows.length>plan.count||!Number.isSafeInteger(plan.available)||plan.available<plan.rows.length||plan.missing!==plan.count-plan.rows.length)throw Error('印刷セットの条件不正');
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const clean=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>0&&Array.from(s).length<=max;
 const seen=new Set(),words=new Set();
 for(const q of plan.rows){
  if(!q||!clean(q.id,160)||seen.has(q.id)||!clean(q.word,30)||words.has(q.word)||!Object.hasOwn(domains,q.domain)||q.domain==='all'||plan.domain!=='all'&&q.domain!==plan.domain||!clean(q.prompt,150)||!clean(q.solution,160)||typeof q.writing!=='boolean'||!['KANJIDIC2','JMdict','常用漢字表付表'].includes(q.source)||!Array.isArray(q.sourceIds)||q.sourceIds.some(x=>typeof x!=='string'||!/^\d+$/.test(x))||q.source==='JMdict'&&!q.sourceIds.length||q.source!=='JMdict'&&q.sourceIds.length)throw Error('印刷問題の構造不正');
  if(q.writing){
   if(!['voc-write','yoji-dict-write'].includes(q.field)||!/^\p{Script=Han}$/u.test(q.solution)||q.fullAnswer!==q.word||q.prompt.includes(q.fullAnswer))throw Error('書き取りの解答形式不正');
   const mask=Array.from(q.prompt.match(/「([^」]+)」/u)?.[1]||''),word=Array.from(q.fullAnswer),i=mask.indexOf('□');
   if(i<0||mask.lastIndexOf('□')!==i||mask.length!==word.length||mask.some((c,j)=>j!==i&&c!==word[j])||word[i]!==q.solution||mask.includes(q.solution)||q.prompt.includes(q.solution))throw Error('伏字と一字解答の不一致');
  }else if(q.fullAnswer!==null||q.prompt.includes(q.solution))throw Error('解答の混入');
  seen.add(q.id);words.add(q.word);
 }
 let setHash=2166136261;for(const ch of JSON.stringify([plan.grade,plan.domain,plan.mode,plan.rows.map(q=>[q.id,q.prompt,q.solution])]))setHash=Math.imul(setHash^ch.codePointAt(0),16777619);
 const setCode=booklet?booklet.code:(setHash>>>0).toString(16).toUpperCase().padStart(8,'0');
 const split=[];for(let i=0;i<plan.rows.length;i+=5)split.push(plan.rows.slice(i,i+5));
 const heading=(kind,page)=>`<header><div class="eyebrow">まなびたね｜漢検まなび帖　開発版・自己確認教材</div><h1>${grades[plan.grade]}　${kind==='questions'?'学習プリント':'解答・見本'}</h1><div class="meta">${booklet?booklet.day+'日目 / '+booklet.days+'日間 ／ ':''}${esc(domains[plan.domain])} ／ ${esc(modes[plan.mode])} ／ 全${plan.rows.length}問　${page+1} / ${split.length} ページ　・　セット ${setCode}</div><p class="guide">${kind==='questions'?'読みや画数は解答線へ、一字書き取りは枠内へ。複数の辞書掲載読みがある場合は一つを思い出しましょう。':'見本と照らし合わせて自己確認しましょう。別の適切な表記や読みを誤りと断定するものではありません。'}</p>${plan.missing?`<p class="shortage">対象不足：希望${plan.count}問のうち${plan.rows.length}問を収録（不足${plan.missing}問）。重複で補っていません。</p>`:''}</header>`;
 const footer=`<footer>漢検協会の公式教材ではありません。出題級・許容字体・採点基準との一致は未確認。紙の結果は保存されません。<br>出典：KANJIDIC2 / JMdict（EDRDG、CC BY-SA 4.0、JMdict固定版 2026-12-07）・文化庁「常用漢字表」付表。<br><span class="url">www.edrdg.org/edrdg/licence.html ／ creativecommons.org/licenses/by-sa/4.0/ ／ www.bunka.go.jp</span></footer>`;
 const sections=[];
 for(const kind of part==='both'?['questions','answers']:[part]){
  for(const [page,chunk] of split.entries()){
   const rows=chunk.map((q,i)=>{
    const n=page*5+i+1;
    if(kind==='questions')return `<li class="question"><div class="number">${n}</div><div class="content"><span class="field">${esc(domains[q.domain])}</span><p>${esc(q.prompt)}</p><div class="response">${q.writing?'<span class="write-box" aria-label="漢字一字記入欄"></span>':'<span class="answer-line" aria-label="解答記入欄"></span>'}<span class="check-box" aria-label="自己確認欄"></span><small>見直し</small></div></div></li>`;
    const source=q.source==='JMdict'?'JMdict ID '+q.sourceIds.join('、'):q.source;
    return `<li class="solution"><div class="number">${n}</div><div class="content"><span class="field">${esc(domains[q.domain])}</span><p class="word">${esc(q.word)}</p><p class="value">${esc(q.solution)}${q.writing?` <small>（熟語の見本：${esc(q.fullAnswer)}）</small>`:''}</p><p class="evidence">${esc(source)}</p></div></li>`;
   }).join('');
   sections.push(`<section class="paper-page" data-part="${kind}" data-page="${page+1}"${booklet?` data-day="${booklet.day}"`:``}>${heading(kind,page)}<ol class="items">${rows}</ol>${kind==='questions'?'<div class="reflection">振り返り：次に復習したい語・分野 <span></span></div>':''}${footer}</section>`);
  }
 }
 return sections;
}
function paperDocument(grade,sections,booklet=false){
 const grades={pre1:"準1級",one:"1級"};
 return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${grades[grade]} ${booklet?'集中学習冊子':'学習プリント'}｜印刷用</title><style>
 .booklet-cover h1{font-size:30px;margin:8px 0}.cover-lead{font-size:17px;font-weight:700;margin:8px 0}.cover-note{font-size:12px;margin:6px 0}.cover-tracker{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2mm;margin:5mm 0}.cover-day{border:1px solid #777;padding:2mm;min-width:0;break-inside:avoid;font-size:10px}.cover-day b,.cover-day span{display:block}.cover-day b{font-size:12px;margin-bottom:2px}.cover-day .mark{display:inline-block;border:1px solid #333;width:3mm;height:3mm;margin-right:1mm}.cover-day .done{border-bottom:1px solid #777;height:5mm}.cover-field{font-size:11px;margin:5mm 0;line-height:1.7}.cover-field strong{display:block}.cover-start{border-bottom:1px solid #777;display:inline-block;min-width:38mm;height:6mm}.cover-tracker,.cover-lead{break-inside:avoid}@media screen and (max-width:420px){.cover-tracker{grid-template-columns:repeat(3,minmax(0,1fr))}}@media print{.cover-tracker{grid-template-columns:repeat(5,minmax(0,1fr))}.booklet-cover h1{font-size:26px}}
 @page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{margin:0 auto;padding:12px;max-width:850px;background:#eee;color:#171717;font:15px/1.45 "BIZ UDPGothic","Yu Gothic",Meiryo,sans-serif}.controls{margin:0 0 12px;padding:10px;background:#fff;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.controls button{min-height:44px;font:inherit;border:1px solid #333;background:#fff;color:#171717;padding:8px 16px;border-radius:4px;cursor:pointer}.controls span{font-size:12px}.paper-page{background:#fff;padding:10mm;margin:0 0 12px;border:1px solid #888;min-width:0;overflow-wrap:anywhere}.eyebrow{font-size:10px;font-weight:700;letter-spacing:.03em}h1{font-size:23px;margin:4px 0}.meta{border-bottom:2px solid #222;padding-bottom:5px;font-size:13px;font-weight:700}.guide,.shortage{margin:5px 0;font-size:11px}.shortage{border-left:3px solid #333;padding-left:6px}.items{list-style:none;padding:0;margin:8px 0}.items li{display:grid;grid-template-columns:9mm minmax(0,1fr);gap:3mm;padding:3mm 0;border-bottom:1px solid #777;break-inside:avoid}.number{font-weight:700;font-variant-numeric:tabular-nums;font-size:17px}.field{font-size:10px;border:1px solid #777;padding:1px 4px}.content p{margin:4px 0}.question .content p{font-size:16px;white-space:pre-wrap}.response{display:flex;align-items:flex-end;gap:3mm;margin-top:2mm}.write-box{display:block;width:17mm;height:17mm;border:1.5px solid #222;flex:none;background:linear-gradient(to right,transparent 49.5%,#aaa 50%,transparent 50.5%),linear-gradient(to bottom,transparent 49.5%,#aaa 50%,transparent 50.5%);print-color-adjust:exact;-webkit-print-color-adjust:exact}.answer-line{display:block;flex:1;min-width:20mm;height:12mm;border-bottom:1px solid #333}.check-box{width:4mm;height:4mm;border:1px solid #333;flex:none;margin-left:auto}.response small{font-size:10px;white-space:nowrap}.word{font-size:13px}.value{font-size:17px;font-weight:700;overflow-wrap:anywhere}.value small{font-size:12px;font-weight:400}.evidence{font-size:10px;overflow-wrap:anywhere}.reflection{font-size:11px;margin-top:5mm;display:flex;gap:2mm;align-items:baseline}.reflection span{flex:1;border-bottom:1px solid #666;height:7mm}footer{font-size:9px;line-height:1.45;margin-top:5mm;border-top:1px solid #999;padding-top:2mm;overflow-wrap:anywhere}.url{font-size:8px}@media(max-width:420px){body{padding:4px}.paper-page{padding:5mm}.items li{grid-template-columns:7mm minmax(0,1fr);gap:2mm}}@media print{body{background:#fff;padding:0;max-width:none}.controls{display:none!important}.paper-page{border:0;margin:0;padding:0;break-after:page;page-break-after:always}.paper-page:last-child{break-after:auto;page-break-after:auto}.items li{break-inside:avoid;page-break-inside:avoid}header,footer,.reflection{break-inside:avoid;page-break-inside:avoid}}
 </style></head><body><div class="controls"><button id="paper-print" type="button">印刷・PDF保存</button><span>印刷設定でA4縦・倍率100%を選択してください。端末によって調整が必要です。</span></div><main>${sections.join('')}</main></body></html>`;
}
export function buildStudyPaperHtml(plan,part='both'){
 const sections=renderPaperSections(plan,part);return paperDocument(plan.grade,sections);
}
function openPaperDocument(html,parent){
 const child=parent.open('','_blank');
 if(!child)throw Error('印刷用ページを開けません。ポップアップを許可してから再試行してください。');
 try{child.opener=null;child.document.open();child.document.write(html);child.document.close();
  const print=child.document.getElementById('paper-print');if(!print)throw Error('印刷ボタンの準備に失敗しました。');print.addEventListener('click',()=>child.print());child.focus();
 }catch(e){try{child.close();}catch{}throw e;}
}

export function openStudyPaper(plan,part='both',parent=window){return openPaperDocument(buildStudyPaperHtml(plan,part),parent);}
export function buildStudyBookletHtml(plan,part='both'){
 const grades={pre1:'準1級',one:'1級'},domains={all:'全分野',character:'漢字の音訓',word:'語彙の読み',write:'書き取り',idiom:'四字熟語',special:'熟字訓・当て字等',radical:'部首・画数'};
 if(!plan||!Object.hasOwn(grades,plan.grade)||!Object.hasOwn(domains,plan.domain)||![7,30].includes(plan.days)||![5,10].includes(plan.perDay)||!['questions','answers','both'].includes(part)||!Number.isSafeInteger(plan.available)||plan.available<0||!Number.isSafeInteger(plan.total)||plan.total<1||plan.total!==Math.min(plan.available,plan.days*plan.perDay)||plan.missing!==plan.days*plan.perDay-plan.total||!Array.isArray(plan.schedule)||plan.schedule.length!==plan.days)throw Error('集中学習冊子の条件不正');
 const words=new Set(),ids=new Set(),all=[];let pages=0;
 for(const [i,d] of plan.schedule.entries()){
  if(!d||d.day!==i+1||!Array.isArray(d.rows)||d.rows.length>plan.perDay||d.missing!==plan.perDay-d.rows.length)throw Error('冊子の日別配分不正');
  for(const q of d.rows){
   if(!q||typeof q.id!=='string'||typeof q.word!=='string'||ids.has(q.id)||words.has(q.word))throw Error('冊子の重複問題');
   ids.add(q.id);words.add(q.word);all.push(q);
  }
  pages+=Math.ceil(d.rows.length/5);
 }
 if(all.length!==plan.total||plan.questionPages!==pages+1||plan.answerPages!==pages+1)throw Error('冊子の集計不一致');
 let hash=2166136261;
 for(const ch of JSON.stringify([plan.grade,plan.domain,plan.days,plan.perDay,plan.schedule.map(d=>d.rows.map(q=>[q.id,q.prompt,q.solution]))]))hash=Math.imul(hash^ch.codePointAt(0),16777619);
 const code=(hash>>>0).toString(16).toUpperCase().padStart(8,'0');
 const fieldCounts=Object.keys(domains).filter(k=>k!=='all').map(k=>[domains[k],all.filter(q=>q.domain===k).length]).filter(([,n])=>n);
 const cover=kind=>{
  const questions=kind==='questions';
  const cells=plan.schedule.map(d=>`<div class="cover-day"><b>${d.day}日目</b><span>予定 ${d.rows.length}問${d.missing?'・不足'+d.missing+'問':''}</span>${questions?'<span class="done"></span><span><i class="mark"></i>確認</span>':''}</div>`).join('');
  return `<section class="paper-page booklet-cover" data-booklet-cover="${kind}"><header><div class="eyebrow">まなびたね｜漢検まなび帖　開発版・自己確認教材</div><h1>${grades[plan.grade]} ${plan.days}日間集中学習</h1><div class="meta">${questions?'学習冊子':'別冊解答・見本'} ／ ${domains[plan.domain]} ／ セット ${code}</div></header><p class="cover-lead">1日 ${plan.perDay}問を目安に　全${plan.total}問</p><p class="cover-note">予定：${plan.days*plan.perDay}問 ／ 収録：${plan.total}問 ／ 不足：${plan.missing}問 ／ 本冊${pages+1}ページ（表紙を含む予定）</p>${questions?'<p class="cover-note">開始日：<span class="cover-start"></span>　日ごとに解き、別冊で自己確認。空欄には実施枚数や日付を書き込めます。</p>':'<p class="cover-note">問題冊子のセット番号と日番号を照合してから、見本を確認してください。</p>'}${plan.missing?'<p class="shortage">候補不足のため、同じ語を繰り返さず全日程に配分しました。0問の日は追加ページを設けていません。</p>':''}<div class="cover-field"><strong>分野別の収録数</strong>${fieldCounts.map(([label,n])=>label+' '+n+'問').join(' ／ ')}</div><div class="cover-tracker">${cells}</div><footer>公式の出題級・許容字体・採点基準は未確認です。紙の結果はアプリに保存されません。出典：KANJIDIC2 / JMdict（EDRDG、CC BY-SA 4.0）・文化庁「常用漢字表」付表。</footer></section>`;
 };
 const sections=[];
 for(const kind of part==='both'?['questions','answers']:[part]){
  sections.push(cover(kind));
  for(const d of plan.schedule){
   if(!d.rows.length)continue;
   sections.push(...renderPaperSections({grade:plan.grade,domain:plan.domain,mode:'basic',count:plan.perDay,available:plan.available,rows:d.rows,missing:d.missing},kind,{day:d.day,days:plan.days,code}));
  }
 }
 return paperDocument(plan.grade,sections,true);
}
export function openStudyBooklet(plan,part='both',parent=window){return openPaperDocument(buildStudyBookletHtml(plan,part),parent);}
