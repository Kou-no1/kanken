// 準1級・1級の直前計画を、問題・解答・個人情報を含めず印刷する。保存領域に触れない。
export function buildFinalReviewPaper(plan, grade) {
  const names={pre1:'準1級',one:'1級'};
  if(!Object.hasOwn(names,grade)||!plan||![10,20,30].includes(plan.budget)||!Array.isArray(plan.schedule)||plan.schedule.length<1||plan.schedule.length>7||!Array.isArray(plan.overflow))throw Error('印刷計画の条件不正');
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const count=v=>{if(!Number.isSafeInteger(v)||v<0)throw Error('予定枚数不正');return v;};
  const labels=['漢字の音訓','語彙の読み','書き取り','四字熟語','特殊読み・国字','部首・画数'];
  const reasons=[['wrong','検定で要復習'],['blank','検定で未解答'],['again','学習で要再確認'],['due','期限到来'],['future','期間内に期限到来']];
  const counts=reasons.map(([id,label])=>`<div><b>${count(plan.counts?.[id])}</b><span>${label}</span></div>`).join('');
  const planned=plan.schedule.reduce((n,d)=>n+count(d.cards?.length),0);
  const dates=new Set();
  const rows=plan.schedule.map((day,i)=>{
    if(typeof day.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day.date)||dates.has(day.date)||!Array.isArray(day.cards)||day.cards.length>plan.budget)throw Error('日別計画不正');
    dates.add(day.date);
    const groups=new Map();
    for(const r of day.cards){if(!labels.includes(r.domainLabel))throw Error('分野不正');groups.set(r.domainLabel,(groups.get(r.domainLabel)||0)+1);}
    const detail=labels.filter(label=>groups.has(label)).map(label=>`${escape(label)} ${groups.get(label)}`).join(' ／ ')||'現在の記録では対象なし';
    const blocks=Array.from({length:plan.budget/10},(_,j)=>{const n=Math.min(10,Math.max(0,day.cards.length-j*10));return `<span class="bar-part"><i style="width:${n*10}%"></i></span>`;}).join('');
    return `<tr><th scope="row">${i+1}日目<br><small>${escape(day.date)}</small></th><td><b>${day.cards.length} / ${plan.budget}枚</b><div class="bar" aria-hidden="true">${blocks}</div><small>${detail}</small></td><td class="write"><span class="blank"></span> 枚<br><span class="check"></span> 確認</td></tr>`;
  }).join('');
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${names[grade]} 直前集中対策｜印刷用</title><style>
  @page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{margin:0 auto;padding:12px;max-width:800px;background:#fff;color:#161616;font:14px/1.45 "BIZ UDPGothic","Yu Gothic",Meiryo,sans-serif}h1{font-size:23px;margin:3px 0}p{margin:5px 0}.eyebrow{font-size:12px;font-weight:700}.controls{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}.controls button{font:inherit;padding:10px 16px;border:1px solid #333;border-radius:5px;background:#fff;color:#161616;cursor:pointer}.metrics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:10px 0}.metrics div{border:1px solid #333;padding:5px;text-align:center;overflow-wrap:anywhere}.metrics b,.metrics span{display:block}.metrics b{font-size:19px}.metrics span{font-size:11px}.guide{border-left:3px solid #333;padding-left:8px;font-size:12px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:9px 0}th,td{border:1px solid #555;padding:5px 7px;vertical-align:middle;overflow-wrap:anywhere}thead th{background:#eee}thead th:first-child{width:22%}thead th:last-child{width:22%}tbody th{text-align:left;font-weight:600}small{font-size:11px}.bar{display:flex;gap:2px;max-width:125px;margin:3px 0}.bar-part{height:8px;border:1px solid #555;flex:1;position:relative}.bar-part i{display:block;height:100%;background:repeating-linear-gradient(135deg,#444,#444 1px,#ddd 1px,#ddd 3px);print-color-adjust:exact;-webkit-print-color-adjust:exact}.write{line-height:1.8;white-space:nowrap}.blank{display:inline-block;width:24px;height:1em;border-bottom:1px solid #333}.check{display:inline-block;width:11px;height:11px;border:1px solid #333}.reflection{border:1px solid #555;padding:6px 8px;margin-top:8px}.reflection-line{height:22px;border-bottom:1px dotted #666}.note{font-size:11px;margin-top:8px}tr,.reflection,.metrics{break-inside:avoid}@media(max-width:420px){body{padding:7px;font-size:12px}.metrics{grid-template-columns:repeat(3,minmax(0,1fr))}th,td{padding:4px}thead th:first-child{width:28%}thead th:last-child{width:24%}.write{white-space:normal}}@media print{body{padding:0;max-width:none;font-size:12px}.controls{display:none!important}.metrics{grid-template-columns:repeat(5,minmax(0,1fr))}thead th:first-child{width:22%}thead th:last-child{width:22%}.write{white-space:nowrap}}
  </style></head><body><div class="controls"><button id="paper-print" type="button">印刷・PDF保存</button></div><main><p class="eyebrow">まなびたね｜漢検まなび帖・${names[grade]}</p><h1>直前集中対策 学習計画</h1><p>${escape(plan.schedule[0].date)} から ${plan.schedule.length}日間 ／ 予定 ${planned}枚 ／ 枠外 ${count(plan.overflow.length)}枚</p><div class="metrics">${counts}</div><p class="guide">① その日の予定分野を確認　② アプリで自己確認　③ 実施した枚数を記入し、振り返る<br>棒の長さは予定枚数と1日の上限の比率です。達成度ではありません。</p><table><thead><tr><th scope="col">日付</th><th scope="col">予定枚数・分野</th><th scope="col">実施記録</th></tr></thead><tbody>${rows}</tbody></table><div class="reflection"><b>振り返り：次にもう一度確かめたい分野・学習の工夫</b><div class="reflection-line"></div><div class="reflection-line"></div></div><p class="note">出典付き自己確認教材の計画です。公式の出題範囲・合否は保証しません。印刷時点の予定であり、復習後はアプリの最新計画を優先してください。紙に記入した内容は学習記録へ自動反映されません。</p></main></body></html>`;
}
export function openFinalReviewPaper(plan,grade,parent=window){
  const html=buildFinalReviewPaper(plan,grade);
  const child=parent.open('','_blank');
  if(!child)throw Error('印刷用ページが開けません。ポップアップを許可してから再試行してください。');
  try{
    child.opener=null;
    child.document.open();child.document.write(html);child.document.close();
    const print=child.document.getElementById('paper-print');
    if(!print)throw Error('印刷ボタンの準備に失敗しました。');
    print.addEventListener('click',()=>child.print());
    child.focus();
  }catch(error){try{child.close();}catch{}throw error;}
}
