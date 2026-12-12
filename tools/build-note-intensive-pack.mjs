// 30日間の独自編集教材を検証し、販売不可のHTML下書きを作る。
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),dir='products/kanken-g5-intensive-30d-01';
const get=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const [product,catalog,master,mini]=await Promise.all([get(dir+'/content.json'),get('products/catalog.json'),get('data/grades/5/kanji.json'),get('products/kanken-g5-mini-7d-01/content.json')]);
const types=['reading','writing','meaning','contrast','transfer'],typeLabels={reading:'読む',writing:'書く',meaning:'意味',contrast:'使い分け',transfer:'文づくり'};
const han=new Set((master.items||master.kanji||master).map(x=>x.char)),ids=new Set(),fresh=new Map(),miniTargets=new Set(mini.days.flatMap(d=>d.targets)),prompts=new Set(mini.days.flatMap(d=>d.tasks.map(q=>q.prompt)));
const nonempty=s=>typeof s==='string'&&s.trim().length>0,reviewDays=new Set([7,14,21,28,29,30]);
assert.equal(product.saleAllowed,false);assert.equal(product.reviewStatus,'human-review-required');assert.equal(product.grade,5);assert.equal(product.schoolYear,6);assert.equal(product.days.length,30);assert.equal(product.companionProductId,mini.productId);assert.equal(product.weeks.length,5);
const entry=catalog.products.find(x=>x.productId===product.productId);
assert.ok(entry);assert.equal(entry.saleAllowed,false);assert.equal(entry.sampleUrl,null);assert.equal(entry.salesUrl,null);assert.equal(entry.version,product.version);assert.equal(entry.priceProposalJPY,980);
assert.deepEqual(product.weeks.map(w=>[w.start,w.end,w.reflectionDay]),[[1,7,7],[8,14,14],[15,21,21],[22,28,28],[29,30,30]]);
assert.ok(product.weeks.every(w=>nonempty(w.title)&&nonempty(w.prompt)));
for(const [i,d] of product.days.entries()){
 const day=i+1,review=reviewDays.has(day);
 assert.equal(d.day,day);assert.equal(d.week,product.weeks.findIndex(w=>day>=w.start&&day<=w.end)+1);
 assert.equal(d.lessonType,review?'review':'new');assert.equal(d.tasks.length,5);assert.equal(d.targets.length,3);assert.equal(new Set(d.targets).size,3);
 assert.ok(nonempty(d.title)&&nonempty(d.goal)&&nonempty(d.parent));
 for(const c of d.targets){
  assert.ok(han.has(c)&&!miniTargets.has(c),'対象字の配当・重複 '+c);
  if(review)assert.ok(fresh.has(c)&&fresh.get(c)<day,'先行学習がない '+c);
  else{assert.ok(!fresh.has(c),'新出対象字の重複 '+c);fresh.set(c,day);}
 }
 assert.deepEqual(d.reviewOf,review?[...new Set(d.targets.map(c=>fresh.get(c)))].sort((a,b)=>a-b):[]);
 for(const [j,q] of d.tasks.entries()){
  assert.equal(q.id,'G5-I01-D'+String(day).padStart(2,'0')+'-Q'+(j+1));assert.equal(q.type,types[j]);
  assert.ok(!ids.has(q.id));ids.add(q.id);assert.ok(nonempty(q.prompt)&&q.prompt.length<=140&&nonempty(q.answer)&&nonempty(q.explanation));assert.ok(!prompts.has(q.prompt),'問題文の重複 '+q.id);prompts.add(q.prompt);
  if(q.type==='writing'){assert.ok(d.targets.includes(q.answer));assert.ok(!d.title.includes(q.answer)&&!d.tasks.some(t=>t.prompt.includes(q.answer)),'書き取りの正字が露出 '+q.id);}
  if(q.type==='reading'){assert.match(q.prompt,/【.+】/u);assert.match(q.answer,/^[ぁ-ゖー]+$/u);}
  if(q.type==='meaning'){assert.ok(['①','②'].includes(q.answer)&&q.prompt.includes('①')&&q.prompt.includes('②'));}
  if(q.type==='contrast')assert.equal(q.grading,'reference-self-check');
  if(q.type==='transfer'){assert.equal(q.grading,'example-self-check');assert.ok(q.answer.startsWith('例：'));}
 }
 for(const c of d.targets)if(c!==d.tasks[1].answer)assert.ok(d.tasks.some(q=>q.prompt.includes(c)),'対象字が設問にない '+c);
}
assert.equal(ids.size,150);assert.equal(fresh.size,72);assert.deepEqual(product.lessonCounts,{new:24,review:6,distinctTargets:72,tasks:150});
assert.deepEqual(entry.contentIds,[...ids]);assert.deepEqual(entry.worksheetIds,product.days.map(d=>'G5-I01-D'+String(d.day).padStart(2,'0')));
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const foot=(num,kind)=>'<footer><span>まなびたね｜校閲前の制作見本・販売不可</span><span>'+e(kind)+' '+num+'</span></footer>';
function page(kind,num,html){return '<section class="sheet" data-page-kind="'+e(kind)+'" data-page="'+num+'">'+html+foot(num,kind)+'</section>';}
function cover(){return page('cover',1,'<div class="brand">まなびたね　家庭学習シリーズ</div><p class="small">小学6年生向け・30日間</p><h1>まちがいから覚える<br>漢字</h1><p class="sub">30日間 集中学習パック</p><div class="cover-count"><strong>30日</strong><strong>150課題</strong><strong>72対象字</strong></div><p class="cover-note">24日間の新しい対象字と6日間の学び直し。読み、書き、意味、使い分け、自分の文づくりをつなげよう。</p><p class="name">名前（任意）　　　　　　　　　　</p><p class="small">独自参考教材。公式問題・合格保証ではありません。</p>');}
function guide(){return page('guide',2,'<div class="brand">おうちの方へ</div><h2>30日間の進め方</h2><div class="steps"><p><b>1　まず自分で考える</b><br>毎日1枚、5つの課題を上から順に。名前・結果は紙だけに残します。</p><p><b>2　見本で確認する</b><br>「できた」「もう一度」に印を付けます。分からない語は意味を話し合います。</p><p><b>3　言葉を使ってみる</b><br>一文づくりは、見本と同じでなくても意味が通れば構いません。</p><p><b>4　週末に見直す</b><br>学び直しの日は、前に学んだ漢字を別の場面で確認します。振り返り用紙では「もう一度」の課題を選びます。</p></div><h3>5つの学習ステージ</h3><div class="steps">'+product.weeks.map(w=>'<p><b>第'+w.start+'〜'+w.end+'日　'+e(w.title)+'</b></p>').join('')+'</div><p class="small">学習時間は家庭で調整してください。書けないときは見本を見て、別の紙でもう一度書きます。解答編は児童用と分けて印刷できます。</p>');}
function tracker(num){return page('tracker',num,'<div class="brand">学習チェック表</div><h2>30日間の学びの記録</h2><p class="small">取り組んだ日と、次に確かめたい課題を記録しよう。</p><div class="tracker-grid">'+[product.days.slice(0,15),product.days.slice(15)].map(list=>'<table><thead><tr><th>日</th><th>内容</th><th>完了</th></tr></thead><tbody>'+list.map(d=>'<tr><td>'+d.day+'</td><td>'+e(d.title)+'</td><td>□</td></tr>').join('')+'</tbody></table>').join('')+'</div><p class="small">7・14・21・28・29・30日目は前の漢字を別の文で学び直す日です。休んだ日があっても、できる日から再開しましょう。</p>');}
function reflection(w,num){return page('reflection',num,'<div class="brand">第'+w.start+'〜'+w.end+'日の振り返り</div><h2>'+e(w.title)+'｜学びの手帳</h2><p>'+e(w.prompt)+'</p><div class="reflection-block"><h3>1　もう一度見たい課題（日・番号）</h3><div class="response long"></div><h3>2　意味を自分の言葉で説明する</h3><div class="response long"></div><div class="response long"></div><h3>3　別の場面で一文を作る</h3><div class="response long"></div><div class="response long"></div><h3>4　次に取り組みたいこと</h3><div class="response long"></div></div><aside><h3>おうちの方へ</h3><p>言葉を説明できたことや、もう一度考えたことを具体的に伝えましょう。評価は紙の学習メモであり、アプリの得点には反映されません。</p></aside>');}
function problem(d,num){
 const rows=d.tasks.map((q,j)=>'<article class="task" data-task-id="'+e(q.id)+'"><div class="task-title"><span>'+String(j+1).padStart(2,'0')+'</span><b>'+e(typeLabels[q.type])+'</b></div><p>'+e(q.prompt)+'</p><div class="response '+(q.type==='writing'?'square':q.type==='transfer'?'long':'line')+'"></div><div class="checks">□ できた　　□ もう一度</div></article>').join('');
 return page('problem',num,'<div class="brand">第'+d.day+'日　｜　'+(d.lessonType==='review'?'学び直し':'こども用')+'</div><h2>'+e(d.title)+'</h2><p class="small">【　】の中は読みをひらがなで書きます。ほかは指示に合わせて答えよう。</p>'+rows);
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
const html=pages=>'<!doctype html>\n<!-- 校閲前の制作見本。販売不可。 -->\n<html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+e(product.title)+'（制作見本）</title><style>'+css+'</style><body>'+pages.join('')+'</body></html>\n';
const all=[cover(),guide(),tracker(3)];
for(const d of product.days){all.push(problem(d,all.length+1));const w=product.weeks.find(x=>x.reflectionDay===d.day);if(w)all.push(reflection(w,all.length+1));}
for(const d of product.days)all.push(answer(d,all.length+1));
const sample=[cover(),guide(),tracker(3),problem(product.days[0],4),reflection(product.weeks[0],5),answer(product.days[0],6)];
assert.equal(all.length,68);assert.equal(sample.length,6);assert.equal((html(all).match(/data-task-id=/g)||[]).length,150);assert.equal((html(all).match(/data-answer-id=/g)||[]).length,150);assert.equal((html(all).match(/data-page-kind="reflection"/g)||[]).length,5);
const out=resolve(root,'tools/out/note-intensive-pack-draft');await mkdir(out,{recursive:true});
await writeFile(resolve(out,'intensive-pack-full-DRAFT.html'),html(all));await writeFile(resolve(out,'intensive-pack-sample-DRAFT.html'),html(sample));
console.log('NOTE INTENSIVE PACK PASS: 30 days, 150 original draft tasks, 72 assigned characters disjoint from mini pack, 24 new / 6 review days, 5 reflections, 68 full/6 sample HTML pages; saleAllowed=false');
