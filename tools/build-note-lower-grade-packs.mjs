// 小1〜3の各7日間・30日間教材を検証し、校閲前の印刷用HTMLを出力する。
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),read=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const types=['reading','writing','meaning','contrast','transfer'],typeLabels={reading:'よむ',writing:'かく',meaning:'いみ',contrast:'つかいわけ',transfer:'ぶんづくり'};
const catalog=await read('products/catalog.json'),gates=await read('products/launch-gates.json');
assert.equal(catalog.products.length,12);assert.equal(gates.products.length,12);
const reviewDays=new Set([7,14,21,28,29,30]),allIds=new Set();
function renderMini(product){
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const foot=(num,kind)=>'<footer><span>まなびたね｜校閲前の制作見本・販売不可</span><span>'+e(kind)+' '+num+'</span></footer>';
function page(kind,num,html){return '<section class="sheet" data-page-kind="'+e(kind)+'" data-page="'+num+'">'+html+foot(num,kind)+'</section>';}
function cover(){return page('cover',1,'<div class="brand">まなびたね　家庭学習シリーズ</div><p class="small">小学'+product.schoolYear+'年生向け・7日間</p><h1>まちがいから覚える<br>漢字</h1><p class="sub">読み・書き・意味・使い分け</p><div class="cover-count"><strong>7日</strong><strong>35課題</strong><strong>21対象字</strong></div><p class="cover-note">毎日5課題。漢字を覚えるだけでなく、言葉の意味を考えて自分の文で使ってみよう。</p><p class="name">名前（任意）　　　　　　　　　　</p><p class="small">独自参考教材。公式問題・合格保証ではありません。</p>');}
function guide(){return page('guide',2,'<div class="brand">おうちの方へ</div><h2>7日間の進め方</h2><div class="steps"><p><b>1　自分で考える</b><br>まず答えを見ず、上から順に取り組みます。</p><p><b>2　見本で確かめる</b><br>迷った問題に「もう一度」を付けます。</p><p><b>3　言葉で説明する</b><br>例と同じ文にする必要はありません。意味が伝わるかを確かめます。</p></div><h3>学習チェック</h3><table><thead><tr><th>日</th><th>学ぶこと</th><th>取り組んだ</th></tr></thead><tbody>'+product.days.map(d=>'<tr><td>'+d.day+'</td><td>'+e(d.title)+'</td><td>□</td></tr>').join('')+'</tbody></table><p class="small">書き取りが難しいときは、答えを見たあとで紙にもう一度書きます。時間の目安は家庭で調整してください。</p>');}
function problem(d,num){
 const rows=d.tasks.map((q,j)=>'<article class="task" data-task-id="'+e(q.id)+'"><div class="task-title"><span>'+String(j+1).padStart(2,'0')+'</span><b>'+e(typeLabels[q.type])+'</b></div><p>'+e(q.prompt)+'</p><div class="response '+(q.type==='writing'?'square':q.type==='transfer'?'long':'line')+'"></div><div class="checks">□ できた　　□ もういちど</div></article>').join('');
 return page('problem',num,'<div class="brand">'+d.day+'日め　｜　こども</div><h2>'+e(d.title)+'</h2><p class="small">【　】の よみは ひらがなで かこう。</p>'+rows);
}
function answer(d,num){
 const rows=d.tasks.map((q,j)=>'<article class="key" data-answer-id="'+e(q.id)+'"><h3>'+String(j+1).padStart(2,'0')+' '+e(typeLabels[q.type])+'　<span>'+e(q.answer)+'</span></h3><p>'+e(q.explanation)+'</p></article>').join('');
 return page('answer',num,'<div class="brand">第'+d.day+'日　｜　解答・保護者用</div><h2>'+e(d.title)+'</h2><p class="small">対象字：'+e(d.targets.join('・'))+'　／　'+e(d.goal)+'</p>'+rows+'<aside><h3>おうちの声かけ</h3><p>'+e(d.parent)+'</p><p class="small">見本以外の表現もあり得ます。一文づくりは自分の表現を認めながら確認してください。</p></aside>');
}
const css=`
@page{size:A4 portrait;margin:13mm}
*{box-sizing:border-box}body{margin:0;background:#e8e6e0;color:#202b36;font-family:"BIZ UDPGothic","Noto Sans CJK JP","Hiragino Sans","Yu Gothic",Meiryo,sans-serif;line-height:1.5}
.sheet{background:white;max-width:184mm;min-height:270mm;margin:8mm auto;padding:7mm;display:flex;flex-direction:column;gap:2.3mm;overflow-wrap:anywhere}
.brand{font-weight:700;color:#25465f;border-bottom:1.6px solid #25465f;padding-bottom:2mm}
h1,h2,h3,p{margin:0}h1{font-size:32pt;line-height:1.35;margin:19mm 0 5mm}h2{font-size:19pt;line-height:1.35}h3{font-size:11pt}
.sub{font-size:16pt}.cover-count{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;margin:12mm 0}.cover-count strong{padding:5mm 2mm;text-align:center;border:1px solid #25465f;font-size:16pt}
.cover-note{font-size:13pt}.name{margin:8mm 0;border-bottom:1px solid #555}.small{font-size:9pt}
.steps{display:grid;gap:2mm}.steps p,aside{padding:3mm;border:1px solid #85919a;border-radius:2mm}
table{border-collapse:collapse;width:100%;font-size:10pt}td,th{border:1px solid #8a9199;padding:2mm;text-align:left}th:last-child,td:last-child{text-align:center}
.task{border-top:1px solid #adb4ba;padding:2mm 0;break-inside:avoid;display:grid;gap:1.2mm}.task-title{display:flex;align-items:center;gap:3mm;font-size:10pt}.task-title span{border:1px solid #25465f;padding:.5mm 2mm;font-weight:700}.task p{font-size:11pt}
.response{width:100%;height:9mm;border-bottom:1px solid #555}.response.square{width:14mm;height:14mm;border:1px solid #555;background:linear-gradient(to right,transparent 49.5%,#b9b9b9 50%,transparent 50.5%),linear-gradient(to bottom,transparent 49.5%,#b9b9b9 50%,transparent 50.5%)}.response.long{height:18mm;background:repeating-linear-gradient(to bottom,transparent 0,transparent 8.7mm,#888 8.8mm,#888 9mm)}
.checks{font-size:8.5pt;color:#333}.key{padding:2mm 0;border-top:1px solid #aeb8c0;break-inside:avoid}.key h3 span{font-weight:700;color:#25465f}.key p{font-size:10pt}
footer{margin-top:auto;border-top:1px solid #aaa;padding-top:2mm;font-size:8pt;display:flex;justify-content:space-between;gap:4mm;color:#444}
@media print{body{background:white}.sheet{max-width:none;min-height:0;height:270mm;margin:0;padding:0;break-after:page;break-inside:avoid}.sheet:last-child{break-after:auto}.brand,h3 span{color:#111!important}}
`;
const html=pages=>'<!doctype html>\n<!-- 校閲前の制作見本。販売不可。 -->\n<html lang="ja" data-school-year="' + product.schoolYear + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+e(product.title)+'（制作見本）</title><style>'+css+'</style><body>'+pages.join('')+'</body></html>\n';
const all=[cover(),guide(),...product.days.map((d,i)=>problem(d,i+3)),...product.days.map((d,i)=>answer(d,i+10))],sample=[cover(),guide(),problem(product.days[0],3),answer(product.days[0],4)];
assert.equal(all.length,16);assert.equal(sample.length,4);assert.equal((html(all).match(/data-task-id=/g)||[]).length,35);assert.equal((html(all).match(/data-answer-id=/g)||[]).length,35);

return {full:html(all),sample:html(sample),fullPages:all.length,samplePages:sample.length};
}
function renderIntensive(product){
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const foot=(num,kind)=>'<footer><span>まなびたね｜校閲前の制作見本・販売不可</span><span>'+e(kind)+' '+num+'</span></footer>';
function page(kind,num,html){return '<section class="sheet" data-page-kind="'+e(kind)+'" data-page="'+num+'">'+html+foot(num,kind)+'</section>';}
function cover(){return page('cover',1,'<div class="brand">まなびたね　家庭学習シリーズ</div><p class="small">小学'+product.schoolYear+'年生向け・30日間</p><h1>まちがいから覚える<br>漢字</h1><p class="sub">30日間 集中学習パック</p><div class="cover-count"><strong>30日</strong><strong>150課題</strong><strong>'+product.lessonCounts.distinctTargets+'対象字</strong></div><p class="cover-note">'+product.lessonCounts.new+'日間の新しい対象字と'+product.lessonCounts.review+'日間の学び直し。読み、書き、意味、使い分け、自分の文づくりをつなげよう。</p><p class="name">名前（任意）　　　　　　　　　　</p><p class="small">独自参考教材。公式問題・合格保証ではありません。</p>');}
function guide(){return page('guide',2,'<div class="brand">おうちの方へ</div><h2>30日間の進め方</h2><div class="steps"><p><b>1　まず自分で考える</b><br>毎日1枚、5つの課題を上から順に。名前・結果は紙だけに残します。</p><p><b>2　見本で確認する</b><br>「できた」「もう一度」に印を付けます。分からない語は意味を話し合います。</p><p><b>3　言葉を使ってみる</b><br>一文づくりは、見本と同じでなくても意味が通れば構いません。</p><p><b>4　週末に見直す</b><br>学び直しの日は、前に学んだ漢字を別の場面で確認します。振り返り用紙では「もう一度」の課題を選びます。</p></div><h3>5つの学習ステージ</h3><div class="steps">'+product.weeks.map(w=>'<p><b>第'+w.start+'〜'+w.end+'日　'+e(w.title)+'</b></p>').join('')+'</div><p class="small">学習時間は家庭で調整してください。書けないときは見本を見て、別の紙でもう一度書きます。解答編は児童用と分けて印刷できます。</p>');}
function tracker(num){return page('tracker',num,'<div class="brand">学習チェック表</div><h2>30日間の学びの記録</h2><p class="small">取り組んだ日と、次に確かめたい課題を記録しよう。</p><div class="tracker-grid">'+[product.days.slice(0,15),product.days.slice(15)].map(list=>'<table><thead><tr><th>日</th><th>内容</th><th>完了</th></tr></thead><tbody>'+list.map(d=>'<tr><td>'+d.day+'</td><td>'+e(d.title)+'</td><td>□</td></tr>').join('')+'</tbody></table>').join('')+'</div><p class="small">'+product.days.filter(d=>d.lessonType==='review').map(d=>d.day).join('・')+'日目は前の漢字を別の文で学び直す日です。休んだ日があっても、できる日から再開しましょう。</p>');}
function reflection(w,num){return page('reflection',num,'<div class="brand">第'+w.start+'〜'+w.end+'日の振り返り</div><h2>'+e(w.title)+'｜学びの手帳</h2><p>'+e(w.prompt)+'</p><div class="reflection-block"><h3>1　もう一度見たい課題（日・番号）</h3><div class="response long"></div><h3>2　意味を自分の言葉で説明する</h3><div class="response long"></div><div class="response long"></div><h3>3　別の場面で一文を作る</h3><div class="response long"></div><div class="response long"></div><h3>4　次に取り組みたいこと</h3><div class="response long"></div></div><aside><h3>おうちの方へ</h3><p>言葉を説明できたことや、もう一度考えたことを具体的に伝えましょう。評価は紙の学習メモであり、アプリの得点には反映されません。</p></aside>');}
function problem(d,num){
 const rows=d.tasks.map((q,j)=>'<article class="task" data-task-id="'+e(q.id)+'"><div class="task-title"><span>'+String(j+1).padStart(2,'0')+'</span><b>'+e(typeLabels[q.type])+'</b></div><p>'+e(q.prompt)+'</p><div class="response '+(q.type==='writing'?'square':q.type==='transfer'?'long':'line')+'"></div><div class="checks">□ できた　　□ もういちど</div></article>').join('');
 return page('problem',num,'<div class="brand">'+d.day+'日め　｜　'+(d.lessonType==='review'?'ふりかえり':'こども')+'</div><h2>'+e(d.title)+'</h2><p class="small">【　】の よみは ひらがなで かこう。</p>'+rows);
}
function answer(d,num){
 const rows=d.tasks.map((q,j)=>'<article class="key" data-answer-id="'+e(q.id)+'"><h3>'+String(j+1).padStart(2,'0')+' '+e(typeLabels[q.type])+'　<span>'+e(q.answer)+'</span></h3><p>'+e(q.explanation)+'</p></article>').join('');
 return page('answer',num,'<div class="brand">第'+d.day+'日　｜　解答・保護者用</div><h2>'+e(d.title)+'</h2><p class="small">対象字：'+e(d.targets.join('・'))+'　／　'+e(d.goal)+'</p>'+(d.reviewOf.length?'<p class="small">対象字の初出：第'+d.reviewOf.join('・')+'日</p>':'')+rows+'<aside><h3>おうちの声かけ</h3><p>'+e(d.parent)+'</p><p class="small">見本以外の表現もあり得ます。一文づくりは自分の表現を認めながら確認してください。</p></aside>');
}
const css=`
@page{size:A4 portrait;margin:13mm}
*{box-sizing:border-box}body{margin:0;background:#e8e6e0;color:#202b36;font-family:"BIZ UDPGothic","Noto Sans CJK JP","Hiragino Sans","Yu Gothic",Meiryo,sans-serif;line-height:1.5}
.sheet{background:white;max-width:184mm;min-height:270mm;margin:8mm auto;padding:7mm;display:flex;flex-direction:column;gap:2.3mm;overflow-wrap:anywhere}
.brand{font-weight:700;color:#25465f;border-bottom:1.6px solid #25465f;padding-bottom:2mm}
h1,h2,h3,p{margin:0}h1{font-size:32pt;line-height:1.35;margin:19mm 0 5mm}h2{font-size:19pt;line-height:1.35}h3{font-size:11pt}
.sub{font-size:16pt}.cover-count{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;margin:12mm 0}.cover-count strong{padding:5mm 2mm;text-align:center;border:1px solid #25465f;font-size:16pt}
.cover-note{font-size:13pt}.name{margin:8mm 0;border-bottom:1px solid #555}.small{font-size:9pt}
.steps{display:grid;gap:2mm}.steps p,aside{padding:3mm;border:1px solid #85919a;border-radius:2mm}
table{border-collapse:collapse;width:100%;font-size:10pt}td,th{border:1px solid #8a9199;padding:2mm;text-align:left}th:last-child,td:last-child{text-align:center}
.task{border-top:1px solid #adb4ba;padding:2mm 0;break-inside:avoid;display:grid;gap:1.2mm}.task-title{display:flex;align-items:center;gap:3mm;font-size:10pt}.task-title span{border:1px solid #25465f;padding:.5mm 2mm;font-weight:700}.task p{font-size:11pt}
.response{width:100%;height:9mm;border-bottom:1px solid #555}.response.square{width:14mm;height:14mm;border:1px solid #555;background:linear-gradient(to right,transparent 49.5%,#b9b9b9 50%,transparent 50.5%),linear-gradient(to bottom,transparent 49.5%,#b9b9b9 50%,transparent 50.5%)}.response.long{height:18mm;background:repeating-linear-gradient(to bottom,transparent 0,transparent 8.7mm,#888 8.8mm,#888 9mm)}
.checks{font-size:8.5pt;color:#333}.key{padding:2mm 0;border-top:1px solid #aeb8c0;break-inside:avoid}.key h3 span{font-weight:700;color:#25465f}.key p{font-size:10pt}
footer{margin-top:auto;border-top:1px solid #aaa;padding-top:2mm;font-size:8pt;display:flex;justify-content:space-between;gap:4mm;color:#444}
 .tracker-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3mm}.tracker-grid table{font-size:9pt;line-height:1.3}.tracker-grid td,.tracker-grid th{padding:1.6mm 1mm}.reflection-block{display:grid;gap:3mm}.reflection-block h3{margin-top:2mm}.reflection-block .response.long{height:14mm}
@media print{body{background:white}.sheet{max-width:none;min-height:0;height:270mm;margin:0;padding:0;break-after:page;break-inside:avoid}.sheet:last-child{break-after:auto}.brand,h3 span{color:#111!important}}
`;
const html=pages=>'<!doctype html>\n<!-- 校閲前の制作見本。販売不可。 -->\n<html lang="ja" data-school-year="' + product.schoolYear + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+e(product.title)+'（制作見本）</title><style>'+css+'</style><body>'+pages.join('')+'</body></html>\n';
const all=[cover(),guide(),tracker(3)];
for(const d of product.days){all.push(problem(d,all.length+1));const w=product.weeks.find(x=>x.reflectionDay===d.day);if(w)all.push(reflection(w,all.length+1));}
for(const d of product.days)all.push(answer(d,all.length+1));
const sample=[cover(),guide(),tracker(3),problem(product.days[0],4),reflection(product.weeks[0],5),answer(product.days[0],6)];
assert.equal(all.length,68);assert.equal(sample.length,6);assert.equal((html(all).match(/data-task-id=/g)||[]).length,150);assert.equal((html(all).match(/data-answer-id=/g)||[]).length,150);assert.equal((html(all).match(/data-page-kind="reflection"/g)||[]).length,5);

return {full:html(all),sample:html(sample),fullPages:all.length,samplePages:sample.length};
}
let totalTasks=0,totalTargets=0,totalPages=0;
for(const grade of [8,9,10]){
 const master=await read('data/grades/'+grade+'/kanji.json'),assigned=new Set((master.items||master.kanji||master).map(x=>x.char)),fresh=new Set(),prompts=new Set(),allowed=new Set((await Promise.all(Array.from({length:11-grade},(_,i)=>read('data/grades/'+(grade+i)+'/kanji.json')))).flatMap(m=>(m.items||m.kanji||m).map(x=>x.char))),reviewDays=new Set(grade===10?[4,7,11,14,18,21,25,28,29,30]:[7,14,21,28,29,30]);
 for(const intensive of [false,true]){
  const n=intensive?30:7,expectedTargets=intensive?(grade===10?59:72):21,id='kanken-g'+grade+'-'+(intensive?'intensive-30d':'mini-7d')+'-01',prefix='G'+grade+'-'+(intensive?'I':'M')+'01';
  const entry=catalog.products.find(p=>p.productId===id),gate=gates.products.find(p=>p.productId===id),p=await read('products/'+id+'/content.json');
  assert.ok(entry&&gate);assert.equal(p.productId,id);assert.equal(p.grade,grade);assert.equal(p.schoolYear,11-grade);assert.equal(p.saleAllowed,false);assert.equal(entry.saleAllowed,false);assert.equal(p.reviewStatus,'human-review-required');assert.equal(entry.reviewStatus,p.reviewStatus);assert.equal(p.rightsStatus,entry.rightsStatus);
  assert.equal(entry.sampleUrl,null);assert.equal(entry.salesUrl,null);assert.equal(gate.sample.approved,false);assert.equal(gate.sale.approved,false);assert.equal(gate.sample.url,null);assert.equal(gate.sale.url,null);
  assert.equal(p.days.length,n);assert.equal(p.version,entry.version);assert.equal(p.version,gate.version);assert.equal(gate.publicCopy.title,p.title);assert.equal(gate.publicCopy.targets,expectedTargets);
  const ids=[],targets=new Map(),weekly=[[1,7,7],[8,14,14],[15,21,21],[22,28,28],[29,30,30]];
  if(intensive){assert.deepEqual(p.lessonCounts,{new:grade===10?20:24,review:grade===10?10:6,distinctTargets:expectedTargets,tasks:150});assert.deepEqual(p.weeks.map(w=>[w.start,w.end,w.reflectionDay]),weekly);assert.equal(p.companionProductId,'kanken-g'+grade+'-mini-7d-01');}
  for(const [i,d] of p.days.entries()){
   const day=i+1,review=intensive&&reviewDays.has(day);
   assert.equal(d.day,day);assert.ok(d.targets.length===3||grade===10&&intensive&&!review&&d.targets.length===2);assert.equal(new Set(d.targets).size,d.targets.length);assert.equal(d.tasks.length,5);
   for(const c of d.targets){assert.ok(assigned.has(c),id+' 配当字 '+c);if(review)assert.ok(targets.has(c)&&targets.get(c)<day,id+' 復習対象 '+c);else{assert.ok(!fresh.has(c),id+' 新出対象重複 '+c);fresh.add(c);targets.set(c,day);}}
   if(intensive){assert.equal(d.lessonType,review?'review':'new');assert.equal(d.week,weekly.findIndex(([a,b])=>day>=a&&day<=b)+1);assert.deepEqual(d.reviewOf,review?[...new Set(d.targets.map(c=>targets.get(c)))].sort((a,b)=>a-b):[]);}
   const [a,b,c=a]=d.targets;
   assert.ok(d.tasks[0].prompt.match(/【[^】]+】/u)?.[0].includes(a));assert.equal(d.tasks[1].answer,b);assert.ok(d.tasks[3].answer.includes(c));assert.ok(d.tasks[4].answer.includes(d.tasks[3].answer));
   for(const [j,q] of d.tasks.entries()){
    assert.equal(q.type,types[j]);assert.equal(q.id,prefix+'-D'+String(day).padStart(2,'0')+'-Q'+(j+1));assert.ok(!allIds.has(q.id));allIds.add(q.id);ids.push(q.id);
    assert.ok(!prompts.has(q.prompt),q.id+' 問題重複');prompts.add(q.prompt);
    assert.ok(q.prompt&&q.answer&&q.explanation&&q.prompt.length<=140);assert.ok([...(q.prompt.match(/\p{Script=Han}/gu)||[]),...(d.title.match(/\p{Script=Han}/gu)||[])].every(c=>allowed.has(c)),q.id+' 学年外の漢字');
    assert.ok(!d.title.includes(b)&&!q.prompt.includes(b),q.id+' 書き取り正字の露出 '+b);
    if(q.type==='reading')assert.match(q.answer,/^[ぁ-ゖー]+$/u);
    if(q.type==='meaning')assert.ok(['①','②'].includes(q.answer)&&q.prompt.includes('①')&&q.prompt.includes('②'));
    if(q.type==='contrast')assert.equal(q.grading,'reference-self-check');
    if(q.type==='transfer')assert.ok(q.answer.startsWith('例：')&&q.grading==='example-self-check');
   }
  }
  assert.equal(targets.size,expectedTargets);assert.equal(ids.length,n*5);assert.deepEqual(entry.contentIds,ids);assert.deepEqual(entry.worksheetIds,p.days.map(d=>prefix+'-D'+String(d.day).padStart(2,'0')));
  const rendered=intensive?renderIntensive(p):renderMini(p);
  assert.equal(rendered.fullPages,intensive?68:16);assert.equal(rendered.samplePages,intensive?6:4);assert.equal(gate.publicCopy.fullPages,rendered.fullPages);assert.equal(gate.publicCopy.samplePages,rendered.samplePages);
  const out=resolve(root,'tools/out/note-lower-grade-packs-draft/'+id);await mkdir(out,{recursive:true});await writeFile(resolve(out,'full-DRAFT.html'),rendered.full);await writeFile(resolve(out,'sample-DRAFT.html'),rendered.sample);
  totalTasks+=ids.length;totalTargets+=targets.size;totalPages+=rendered.fullPages+rendered.samplePages;
  console.log('SCHOOL PACK PASS '+JSON.stringify({id,schoolYear:p.schoolYear,days:n,tasks:ids.length,targets:targets.size,fullPages:rendered.fullPages,samplePages:rendered.samplePages,saleAllowed:false}));
 }
 assert.equal(fresh.size,grade===10?80:93);if(grade===10)assert.deepEqual([...fresh].sort(),[...assigned].sort());
}
assert.equal(totalTasks,555);assert.equal(totalTargets,266);assert.equal(totalPages,282);console.log('PHASE47 LOWER PACKS PASS: 6 products / 555 tasks / 266 assigned target characters / 282 draft HTML pages');
