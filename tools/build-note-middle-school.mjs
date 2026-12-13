// Phase49：中学生向け独自教材の正本・級別対象字・出題語・版面を検証し、印刷用HTMLを生成する。
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),read=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const [base,m4,m3,catalog]=await Promise.all([read('data/kanji_base1026.json'),read('data/kanji4.json'),read('data/grades/3/kanji.json'),read('products/middle-school/catalog.json')]);
const chars=v=>(v.items||v).map(x=>typeof x==='string'?x:x.char),reviewDays=new Set([7,14,21,28,29,30]),weekBounds=[[1,7,7],[8,14,14],[15,21,21],[22,28,28],[29,30,30]];
const skills=['doon','okurigana','kousei','taigi','yoji','goji'],typeLabels={yomi:'読み',kakitori:'書き取り',usage:'語の使い分け',doon:'同音異義語',okurigana:'送り仮名',kousei:'熟語の構成',taigi:'対義語',yoji:'四字熟語',goji:'誤字訂正',transfer:'一文づくり'};
const allIds=new Set();
assert.equal(catalog.schemaVersion,1);assert.equal(catalog.products.length,2);
for(const grade of [4,3]){
 const id='kanken-g'+grade+'-middle-30d-01',prefix='G'+grade+'-J01';
 const entry=catalog.products.find(p=>p.productId===id),product=await read('products/'+id+'/content.json'),raw=await read('products/middle-school/grade'+grade+'-editorial.json');
 const assigned=new Set(chars(grade===4?m4:m3)),allowed=new Set([...chars(base),...chars(m4),...(grade===3?chars(m3):[]),'々']);
 assert.equal(assigned.size,grade===4?313:284);
 assert.equal(product.grade,grade);assert.equal(product.productId,id);assert.equal(product.version,entry.version);assert.equal(product.reviewStatus,'human-review-required');assert.equal(product.rightsStatus,entry.rightsStatus);assert.equal(product.reviewStatus,entry.reviewStatus);assert.equal(product.officialScopeVerified,false);assert.equal(product.acceptedAnswerVerified,false);
 for(const p of [product,entry]){assert.equal(p.saleAllowed,false);assert.equal(p.sampleUrl,null);assert.equal(p.salesUrl,null);}
 assert.equal(raw.grade,grade);assert.equal(raw.rows.length,24);assert.equal(raw.reviewRows.length,6);assert.equal(raw.skills.length,30);assert.deepEqual(product.lessonCounts,{new:24,review:6,distinctTargets:72,tasks:150});assert.deepEqual(product.weeks.map(w=>[w.start,w.end,w.reflectionDay]),weekBounds);
 assert.equal(product.days.length,30);
 const seen=new Map(),ids=[],prompts=new Set(),counts={},kanjiCheck=s=>assert.ok((s.match(/\p{Script=Han}/gu)||[]).every(c=>allowed.has(c)),'級別収録字以外 '+s);
 let n=0,r=0;
 for(const [i,d] of product.days.entries()){
  const day=i+1,review=reviewDays.has(day),row=review?raw.reviewRows[r++]:raw.rows[n++],skill=raw.skills[i];
  const [target,title,rw,rk,rs,ww,wk,ws,uw,foil,us,explain,example]=row,[a,b,c]=target;
  assert.equal(row.length,13);assert.equal(d.day,day);assert.equal(d.week,weekBounds.findIndex(([s,e])=>day>=s&&day<=e)+1);assert.equal(d.title,title);assert.equal(d.lessonType,review?'review':'new');assert.deepEqual(d.targets,[...target]);assert.equal(new Set(d.targets).size,3);
  for(const ch of d.targets){assert.ok(assigned.has(ch));if(review)assert.ok(seen.has(ch)&&seen.get(ch)<day);else{assert.ok(!seen.has(ch));seen.set(ch,day);}}
  assert.deepEqual(d.reviewOf,review?[...new Set(d.targets.map(ch=>seen.get(ch)))].sort((x,y)=>x-y):[]);
  assert.ok(rw.includes(a)&&ww.includes(b)&&uw.includes(c)&&example.includes(rw));assert.ok(rw!==ww&&uw!==ww&&uw!==foil);
  for(const s of [rw,ww,uw,foil,skill[1],skill[2]])kanjiCheck(s);
  for(const s of [rs,ws,us])assert.equal(s.split('□').length,2);
  assert.match(rk,/^[ぁ-ゖー]+$/u);assert.match(wk,/^[ぁ-ゖー]+$/u);
  assert.equal(d.tasks.length,5);assert.deepEqual(d.tasks.map(q=>q.field),['yomi','kakitori','usage',skill[0],'transfer']);
  assert.equal(d.tasks[0].answer,rk);assert.equal(d.tasks[1].answer,ww);assert.equal(d.tasks[2].answer,(i%2===0?'①':'②')+uw);assert.equal(d.tasks[3].answer,skill[2]);assert.equal(d.tasks[4].answer,'例：'+example);
  assert.ok(d.tasks[0].prompt.includes('【'+rw+'】')&&d.tasks[1].prompt.includes('【'+wk+'】')&&d.tasks[2].prompt.includes(uw)&&d.tasks[2].prompt.includes(foil));assert.ok(d.tasks[3].prompt.endsWith(skill[1]));
  assert.equal(d.tasks[2].explanation,explain);assert.equal(d.tasks[3].explanation,skill[3]);
  assert.equal(skill[0],skills[i%6]);
  if(skill[0]==='goji'){const wrong=skill[1].match(/【([^】]+)】/)?.[1],correct=skill[2];assert.ok(wrong&&wrong.length===correct.length&&[...wrong].filter((ch,j)=>ch!==correct[j]).length===1,'誤字一字 '+day);}
  if(skill[0]==='okurigana'){const stem=skill[1].match(/「(.)」を使う/)?.[1];assert.ok(stem&&/^[ぁ-ゖ]+$/u.test(skill[2]));assert.ok(!skill[1].includes(stem+skill[2]),'送り仮名の答え露出');}
  if(['doon','yoji','kousei'].includes(skill[0])){assert.ok(skill[1].includes('①')&&skill[1].includes('②')&&/^[①②]/u.test(skill[2]));}
  for(const [j,q] of d.tasks.entries()){
   assert.equal(q.id,prefix+'-D'+String(day).padStart(2,'0')+'-Q'+(j+1));assert.equal(q.type,q.field);assert.ok(!allIds.has(q.id));allIds.add(q.id);ids.push(q.id);
   assert.ok(q.prompt&&q.prompt.length<=180&&q.answer&&q.explanation);assert.ok(!prompts.has(q.prompt));prompts.add(q.prompt);assert.ok(!q.prompt.includes(b)&&!d.title.includes(b),'書き取り正字の露出 '+q.id);
   assert.equal(q.grading,q.field==='transfer'?'example-self-check':'reference-answer');
   assert.ok(['kana','write','choice','sentence'].includes(q.response));if(q.response==='write'){assert.equal(q.writeLength,[...q.answer].length);assert.ok(q.writeLength>=1&&q.writeLength<=5);}
   counts[q.field]=(counts[q.field]||0)+1;
  }
  assert.equal(d.tasks[1].response,'write');
 }
 assert.equal(seen.size,72);assert.equal(ids.length,150);assert.deepEqual(entry.contentIds,ids);assert.deepEqual(entry.worksheetIds,product.days.map(d=>prefix+'-D'+String(d.day).padStart(2,'0')));
 for(const field of ['yomi','kakitori','usage','transfer'])assert.equal(counts[field],30);
 for(const field of skills)assert.equal(counts[field],5);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const foot=(num,kind)=>'<footer><span>まなびたね｜校閲前の制作見本・販売不可</span><span>'+e(kind)+' '+num+'</span></footer>';
function page(kind,num,html){return '<section class="sheet" data-page-kind="'+e(kind)+'" data-page="'+num+'">'+html+foot(num,kind)+'</section>';}
function cover(){return page('cover',1,'<div class="brand">まなびたね　家庭学習シリーズ</div><p class="small">'+product.grade+'級向け・中学生の学び</p><h1>まちがいから覚える<br>漢字</h1><p class="sub">30日間 分野別対策ワーク</p><div class="cover-count"><strong>30日</strong><strong>150課題</strong><strong>72対象字</strong></div><p class="cover-note">24日間の新しい対象字と6日間の学び直し。文章中の読み書き、語の使い分け、分野別課題、一文づくりをつなげよう。</p><p class="name">名前（任意）　　　　　　　　　　</p><p class="small">独自参考教材。公式問題・公式範囲・全分野の網羅・合格保証ではありません。</p>');}
function guide(){return page('guide',2,'<div class="brand">学習者・保護者の方へ</div><h2>30日間の進め方</h2><div class="steps"><p><b>1　まず自分で考える</b><br>毎日1枚、読み・書き取り・使い分け・分野別対策・文づくりの5課題。名前と結果は紙だけに残します。</p><p><b>2　見本で確認する</b><br>「できた」「もう一度」に印を付けます。分からない語は意味を話し合います。</p><p><b>3　言葉を使ってみる</b><br>一文づくりは、見本と同じでなくても意味が通れば構いません。</p><p><b>4　週末に見直す</b><br>学び直しの日は、前に学んだ漢字を別の場面で確認します。振り返り用紙では「もう一度」の課題を選びます。</p></div><h3>5つの学習ステージ</h3><div class="steps">'+product.weeks.map(w=>'<p><b>第'+w.start+'〜'+w.end+'日　'+e(w.title)+'</b></p>').join('')+'</div><p class="small">分野別課題は同音異義語、送り仮名、熟語の構成、対義語、四字熟語、誤字訂正です。部首・識別などを含む全分野の模擬検定ではありません。解答編は問題と分けて印刷できます。</p>');}
function tracker(num){return page('tracker',num,'<div class="brand">学習チェック表</div><h2>30日間の学びの記録</h2><p class="small">取り組んだ日と、次に確かめたい課題を記録しよう。</p><div class="tracker-grid">'+[product.days.slice(0,15),product.days.slice(15)].map(list=>'<table><thead><tr><th>日</th><th>内容</th><th>完了</th></tr></thead><tbody>'+list.map(d=>'<tr><td>'+d.day+'</td><td>'+e(d.title)+'</td><td>□</td></tr>').join('')+'</tbody></table>').join('')+'</div><p class="small">7・14・21・28・29・30日目は前の漢字を別の文で学び直す日です。休んだ日があっても、できる日から再開しましょう。</p>');}
function reflection(w,num){return page('reflection',num,'<div class="brand">第'+w.start+'〜'+w.end+'日の振り返り</div><h2>'+e(w.title)+'｜学びの手帳</h2><p>'+e(w.prompt)+'</p><div class="reflection-block"><h3>1　もう一度見たい課題（日・番号）</h3><div class="response long"></div><h3>2　意味を自分の言葉で説明する</h3><div class="response long"></div><div class="response long"></div><h3>3　別の場面で一文を作る</h3><div class="response long"></div><div class="response long"></div><h3>4　次に取り組みたいこと</h3><div class="response long"></div></div><aside><h3>おうちの方へ</h3><p>言葉を説明できたことや、もう一度考えたことを具体的に伝えましょう。評価は紙の学習メモであり、アプリの得点には反映されません。</p></aside>');}
function problem(d,num){
 const space=q=>q.response==='write'?'<div class="response-row" data-write-length="'+q.writeLength+'" aria-label="記入欄">'+Array.from({length:q.writeLength},()=>'<div class="response square"></div>').join('')+'</div>':'<div class="response '+(q.response==='sentence'?'long':'line')+'"></div>';
 const rows=d.tasks.map((q,j)=>'<article class="task" data-task-id="'+e(q.id)+'"><div class="task-title"><span>'+String(j+1).padStart(2,'0')+'</span><b>'+e(typeLabels[q.field])+'</b></div><p>'+e(q.prompt)+'</p>'+space(q)+'<div class="checks">□ できた　　□ もう一度</div></article>').join('');
 return page('problem',num,'<div class="brand">'+product.grade+'級向け｜第'+d.day+'日　'+(d.lessonType==='review'?'学び直し':'今日のワーク')+'</div><h2>'+e(d.title)+'</h2><p class="small">5課題に取り組み、答えは解答編で確かめよう。</p>'+rows);
}
function answer(d,num){
 const rows=d.tasks.map((q,j)=>'<article class="key" data-answer-id="'+e(q.id)+'"><h3>'+String(j+1).padStart(2,'0')+' '+e(typeLabels[q.field])+'　<span>'+e(q.answer)+'</span></h3><p>'+e(q.explanation)+'</p></article>').join('');
 return page('answer',num,'<div class="brand">第'+d.day+'日　｜　解答・保護者用</div><h2>'+e(d.title)+'</h2><p class="small">対象字：'+e(d.targets.join('・'))+'　／　'+e(d.goal)+'</p>'+(d.reviewOf.length?'<p class="small">対象字の初出：第'+d.reviewOf.join('・')+'日</p>':'')+rows+'<aside><h3>おうちの声かけ</h3><p>'+e(d.parent)+'</p><p class="small">解答は独自教材の見本です。一文づくりは意味が伝わる表現を認めましょう。</p></aside>');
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
.response-row{display:flex;gap:2mm;align-items:center;min-height:18mm}.response-row .square{flex:0 0 auto;margin:0}.task{overflow-wrap:anywhere}
@media print{body{background:white}.sheet{max-width:none;min-height:0;height:270mm;margin:0;padding:0;break-after:page;break-inside:avoid}.sheet:last-child{break-after:auto}.brand,h3 span{color:#111!important}}
`;
const html=pages=>'<!doctype html>\n<!-- 校閲前の制作見本。販売不可。 -->\n<html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+e(product.title)+'（制作見本）</title><style>'+css+'</style><body>'+pages.join('')+'</body></html>\n';
const all=[cover(),guide(),tracker(3)];
for(const d of product.days){all.push(problem(d,all.length+1));const w=product.weeks.find(x=>x.reflectionDay===d.day);if(w)all.push(reflection(w,all.length+1));}
for(const d of product.days)all.push(answer(d,all.length+1));
const sample=[cover(),guide(),tracker(3),problem(product.days[0],4),reflection(product.weeks[0],5),answer(product.days[0],6)];
assert.equal(all.length,68);assert.equal(sample.length,6);assert.equal((html(all).match(/data-task-id=/g)||[]).length,150);assert.equal((html(all).match(/data-answer-id=/g)||[]).length,150);assert.equal((html(all).match(/data-page-kind="reflection"/g)||[]).length,5);

assert.equal(entry.fullPages,all.length);assert.equal(entry.samplePages,sample.length);
const out=resolve(root,'tools/out/note-middle-school-draft/'+id);await mkdir(out,{recursive:true});await writeFile(resolve(out,'full-DRAFT.html'),html(all));await writeFile(resolve(out,'sample-DRAFT.html'),html(sample));
console.log('MIDDLE PACK PASS '+JSON.stringify({grade,targets:seen.size,days:30,tasks:ids.length,fields:counts,fullPages:all.length,samplePages:sample.length,saleAllowed:false}));
}
assert.equal(allIds.size,300);console.log('PHASE49 CONTENT PASS: 2 independent workbooks / 144 assigned target characters / 300 tasks / 148 HTML pages; NOT FOR SALE');
