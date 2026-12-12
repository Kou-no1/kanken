// 独自商品の下書きだけを検証・レンダリングする。公開や販売は行わない。
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const dir='products/kanken-g5-mini-7d-01';
const get=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const product=await get(dir+'/content.json'),catalog=await get('products/catalog.json'),master=await get('data/grades/5/kanji.json');
const types=['reading','writing','meaning','contrast','transfer'],typeLabels={reading:'読む',writing:'書く',meaning:'意味',contrast:'使い分け',transfer:'文づくり'};
const han=new Set((master.items||master.kanji||master).map(x=>x.char)),ids=new Set(),targets=new Set(),prompts=new Set();
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
assert.equal(product.saleAllowed,false);assert.equal(product.reviewStatus,'human-review-required');assert.equal(product.grade,5);assert.equal(product.schoolYear,6);assert.equal(product.days.length,7);
const entry=catalog.products.find(x=>x.productId===product.productId);
assert.ok(entry);assert.equal(entry.saleAllowed,false);assert.equal(entry.salesUrl,null);assert.equal(entry.sampleUrl,null);assert.equal(entry.version,product.version);
for(const [i,d] of product.days.entries()){
 assert.equal(d.day,i+1);assert.equal(d.tasks.length,5);assert.equal(d.targets.length,3);assert.ok(nonempty(d.parent)&&nonempty(d.goal)&&nonempty(d.title));
 for(const c of d.targets){assert.ok(han.has(c),c+' は対象学年の正本にない');assert.ok(!targets.has(c));targets.add(c);}
 for(const [j,q] of d.tasks.entries()){
  assert.equal(q.type,types[j]);assert.equal(q.id,'G5-M01-D'+String(i+1).padStart(2,'0')+'-Q'+(j+1));assert.ok(!ids.has(q.id));ids.add(q.id);
  assert.ok(nonempty(q.prompt)&&nonempty(q.answer)&&nonempty(q.explanation));assert.ok(q.prompt.length<=140);assert.ok(!prompts.has(q.prompt));prompts.add(q.prompt);
  if(q.type==='writing'){assert.ok(d.targets.includes(q.answer));assert.ok(!d.tasks.some(t=>t.prompt.includes(q.answer)),'書き取りの正字が問題面に露出：'+q.id);}
  if(q.type==='reading')assert.match(q.prompt,/【.+】/u);
  if(q.type==='transfer'){assert.equal(q.grading,'example-self-check');assert.ok(q.answer.startsWith('例：'));}
 }
}
assert.equal(ids.size,35);assert.equal(targets.size,21);assert.deepEqual(entry.contentIds,[...ids]);assert.equal(entry.worksheetIds.length,7);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const foot=(num,kind)=>'<footer><span>まなびたね｜校閲前の制作見本・販売不可</span><span>'+e(kind)+' '+num+'</span></footer>';
function page(kind,num,html){return '<section class="sheet" data-page-kind="'+e(kind)+'" data-page="'+num+'">'+html+foot(num,kind)+'</section>';}
function cover(){return page('cover',1,'<div class="brand">まなびたね　家庭学習シリーズ</div><p class="small">小学6年生向け・7日間</p><h1>まちがいから覚える<br>漢字</h1><p class="sub">読み・書き・意味・使い分け</p><div class="cover-count"><strong>7日</strong><strong>35課題</strong><strong>21対象字</strong></div><p class="cover-note">毎日5課題。漢字を覚えるだけでなく、言葉の意味を考えて自分の文で使ってみよう。</p><p class="name">名前（任意）　　　　　　　　　　</p><p class="small">独自参考教材。公式問題・合格保証ではありません。</p>');}
function guide(){return page('guide',2,'<div class="brand">おうちの方へ</div><h2>7日間の進め方</h2><div class="steps"><p><b>1　自分で考える</b><br>まず答えを見ず、上から順に取り組みます。</p><p><b>2　見本で確かめる</b><br>迷った問題に「もう一度」を付けます。</p><p><b>3　言葉で説明する</b><br>例と同じ文にする必要はありません。意味が伝わるかを確かめます。</p></div><h3>学習チェック</h3><table><thead><tr><th>日</th><th>学ぶこと</th><th>取り組んだ</th></tr></thead><tbody>'+product.days.map(d=>'<tr><td>'+d.day+'</td><td>'+e(d.title)+'</td><td>□</td></tr>').join('')+'</tbody></table><p class="small">書き取りが難しいときは、答えを見たあとで紙にもう一度書きます。時間の目安は家庭で調整してください。</p>');}
function problem(d,num){
 const rows=d.tasks.map((q,j)=>'<article class="task" data-task-id="'+e(q.id)+'"><div class="task-title"><span>'+String(j+1).padStart(2,'0')+'</span><b>'+e(typeLabels[q.type])+'</b></div><p>'+e(q.prompt)+'</p><div class="response '+(q.type==='writing'?'square':q.type==='transfer'?'long':'line')+'"></div><div class="checks">□ できた　　□ もう一度</div></article>').join('');
 return page('problem',num,'<div class="brand">第'+d.day+'日　｜　こども用</div><h2>'+e(d.title)+'</h2><p class="small">【　】の中は読みをひらがなで書きます。ほかは指示に合わせて答えよう。</p>'+rows);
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
const html=pages=>'<!doctype html>\n<!-- 校閲前の制作見本。販売不可。 -->\n<html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+e(product.title)+'（制作見本）</title><style>'+css+'</style><body>'+pages.join('')+'</body></html>\n';
const all=[cover(),guide(),...product.days.map((d,i)=>problem(d,i+3)),...product.days.map((d,i)=>answer(d,i+10))],sample=[cover(),guide(),problem(product.days[0],3),answer(product.days[0],4)];
assert.equal(all.length,16);assert.equal(sample.length,4);assert.equal((html(all).match(/data-task-id=/g)||[]).length,35);assert.equal((html(all).match(/data-answer-id=/g)||[]).length,35);
const out=resolve(root,'tools/out/note-mini-pack-draft');await mkdir(out,{recursive:true});
await writeFile(resolve(out,'mini-pack-full-DRAFT.html'),html(all));await writeFile(resolve(out,'mini-pack-sample-DRAFT.html'),html(sample));
console.log('NOTE MINI PACK PASS: 7 days, 35 original draft tasks, 21 verified assigned characters, 16 full/4 sample HTML pages; saleAllowed=false');
