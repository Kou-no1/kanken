// Phase48：既存12教材と独自補完原稿を照合し、全教育漢字の索引・読み書き教材を構成する。
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),read=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
const catalog=await read('products/catalog.json'),gates=await read('products/launch-gates.json');
assert.equal(catalog.products.length,12);assert.equal(gates.products.length,12);
const masters=new Map();
for(const grade of [10,9,8,7,6,5]){const m=await read('data/grades/'+grade+'/kanji.json');masters.set(grade,(m.items||m.kanji||m).map(x=>x.char));}
const totals={1:80,2:160,3:200,4:202,5:193,6:191};
const known=new Set(),allSupplementIds=new Set(),allExistingIds=new Set(),boxes=[];
for(const grade of [10,9,8,7,6,5]){
 const school=11-grade,master=masters.get(grade),assigned=new Set(master),allowed=new Set([...masters].filter(([g])=>g>=grade).flatMap(([,chars])=>chars));
 assert.equal(master.length,totals[school]);assert.equal(assigned.size,master.length);
 for(const c of master){assert.ok(!known.has(c),'学年配当重複 '+c);known.add(c);}
 const miniId='kanken-g'+grade+'-mini-7d-01',intensiveId='kanken-g'+grade+'-intensive-30d-01';
 const parts=await Promise.all([miniId,intensiveId].map(id=>read('products/'+id+'/content.json')));
 const coverage=new Map();
 for(const [j,product] of parts.entries()){
  const entry=catalog.products.find(p=>p.productId===product.productId),gate=gates.products.find(g=>g.productId===product.productId);
  assert.ok(entry&&gate);assert.equal(product.grade,grade);assert.equal(product.schoolYear,school);assert.equal(product.saleAllowed,false);assert.equal(entry.saleAllowed,false);assert.equal(gate.sale.approved,false);assert.equal(gate.sample.approved,false);assert.equal(entry.salesUrl,null);assert.equal(entry.sampleUrl,null);
  assert.equal(product.days.length,j===0?7:30);
  assert.deepEqual(entry.contentIds,product.days.flatMap(d=>d.tasks.map(q=>q.id)));
  for(const d of product.days){
   for(const q of d.tasks){assert.ok(!allExistingIds.has(q.id));allExistingIds.add(q.id);}
   for(const c of d.targets){
    assert.ok(assigned.has(c));
    if(coverage.has(c)){assert.equal(d.lessonType,'review','既存新出字の重複 '+c);continue;}
    assert.notEqual(d.lessonType,'review','未学習字の学び直し '+c);
    coverage.set(c,{char:c,part:j===0?'mini':'intensive',day:d.day,title:d.title});
   }
  }
 }
 const existing=coverage.size,missing=master.filter(c=>!coverage.has(c));
 const data=grade===10?{rows:[],grade,schoolYear:school,reviewStatus:'human-review-required'}:await read('products/complete-box/grade'+grade+'-editorial.json');
 assert.equal(data.grade,grade);assert.equal(data.schoolYear,school);assert.equal(data.reviewStatus,'human-review-required');
 assert.deepEqual(data.rows.map(r=>r.char),missing,'補完原稿と学年配当の差分');
 const rows=data.rows.map((r,i)=>{
  assert.equal(r.word.split(r.char).length,2,'対象字は語の中に1回 '+r.char);
  assert.ok(/^[ぁ-ゖー]+$/u.test(r.reading),r.char+' 読み表記');
  assert.ok(r.scene.length<=65&&r.word.length<=12&&r.reading.length<=20);
  assert.equal(r.scene.split('□').length,2,r.char+' 場面の空欄');
  assert.ok(!r.scene.includes(r.char),'場面中の正字 '+r.char);
  if(grade>=8)assert.ok([...(r.word+r.scene).match(/\p{Script=Han}/gu)||[]].every(c=>allowed.has(c)),r.char+' 学年外の字');
  const id='G'+grade+'-C'+String(i+1).padStart(3,'0'),masked=r.word.replace(r.char,'□');
  assert.ok(!allSupplementIds.has(id));allSupplementIds.add(id);
  assert.equal(masked.includes(r.char),false);
  coverage.set(r.char,{char:r.char,part:'supplement',id,word:r.word});
  return{...r,id,masked,readingPrompt:r.scene.replace('□','【'+r.word+'】'),writingPrompt:r.scene.replace('□','（ことば）')};
 });
 // 読み編と書き取り編は同じ小グループ。書き取り面で互いの対象字が答えとして露出しないよう分割。
 const groups=[],max=school<=2?6:8;
 for(const r of rows){
  const last=groups.at(-1);
  const conflicts=g=>g.some(q=>(q.masked+q.writingPrompt).includes(r.char)||(r.masked+r.writingPrompt).includes(q.char));
  if(last&&last.length<max&&!conflicts(last))last.push(r);else groups.push([r]);
 }
 for(const [i,group] of groups.entries()){
  const page=i+1;
  for(const r of group){assert.ok(group.every(q=>!(q.masked+q.writingPrompt).includes(r.char)));Object.assign(coverage.get(r.char),{group:page});}
 }
 assert.equal(coverage.size,master.length);
 const index=master.map(c=>coverage.get(c));
 const indexPages=Math.ceil(index.length/36),keyPages=Math.ceil(rows.length/12);
 const frontPages=1+indexPages,supplementPages=groups.length*2+keyPages;
 boxes.push({productId:'kanken-school'+school+'-complete-box-01',appId:'kanken',schoolYear:school,grade,version:'0.1.0-draft',reviewStatus:'human-review-required',rightsStatus:'original-editorial-draft-rights-review-required',saleAllowed:false,salesUrl:null,sampleUrl:null,priceProposalJPY:school===1?1280:1980,components:[miniId,intensiveId],targetCount:master.length,existingTargets:existing,supplementTargets:rows.length,existingTasks:185,supplementTasks:rows.length*2,frontPages,supplementPages,boxPages:frontPages+84+supplementPages,index,groups,rows});
 console.log('BOX COVERAGE '+JSON.stringify({school,assigned:master.length,existing,complement:rows.length,groups:groups.length,frontPages,supplementPages,boxPages:frontPages+84+supplementPages}));
}
assert.equal(known.size,1026);assert.equal(allExistingIds.size,1110);assert.equal(allSupplementIds.size,481);
assert.equal(boxes.reduce((n,b)=>n+b.existingTargets,0),545);assert.equal(boxes.reduce((n,b)=>n+b.targetCount,0),1026);
const out=resolve(root,'tools/out/note-complete-box-draft');await mkdir(out,{recursive:true});
await writeFile(resolve(out,'box-index.json'),JSON.stringify({schemaVersion:1,reviewStatus:'human-review-required',saleAllowed:false,coverage:{assigned:1026,existing:545,supplement:481,existingTasks:1110,supplementTasks:962},boxes},null,2)+'\n');
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,(i+1)*n));
const css=
'@page{size:A4 portrait;margin:13mm}*{box-sizing:border-box}body{margin:0;color:#20384a;background:#fff;font-family:"Noto Sans CJK JP","BIZ UDPGothic",sans-serif;line-height:1.5;font-size:11pt}.sheet{height:268mm;width:184mm;display:flex;flex-direction:column;gap:3mm;position:relative;break-inside:avoid;break-after:page}.sheet:last-child{break-after:auto}.brand{border-bottom:1.7pt solid #2a5265;padding:2mm 0;color:#2a5265;font-weight:700;font-size:10pt}h1,h2,h3,p{margin:0}h1{font-size:32pt;line-height:1.3;margin:12mm 0 3mm}h2{font-size:20pt;line-height:1.35}h3{font-size:12pt}.sub{font-size:15pt;color:#416d59;font-weight:700}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3mm;margin:8mm 0}.metrics>div{border:1pt solid #b9c2c6;border-top:2pt solid #416d59;border-radius:2mm;padding:5mm 2mm;text-align:center;background:#f5f3eb}.metrics strong{display:block;font-size:19pt}.muted{color:#4d6069;font-size:9.5pt}.guide{display:grid;gap:3mm}.guide p{padding:3mm;border:1pt solid #b9c2c6;border-radius:2mm}.index-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2mm}.index-card{border:1pt solid #b9c2c6;border-radius:2mm;padding:2mm;display:grid;grid-template-columns:13mm minmax(0,1fr);gap:2mm;min-height:22mm;align-items:center}.index-char{font-size:21pt;font-weight:700;color:#173f5f;text-align:center}.index-ref{font-size:9pt;line-height:1.35}.index-ref span{display:block;color:#4d6069;font-size:8pt}.rows{display:grid;grid-auto-rows:minmax(0,auto);gap:1.2mm;align-content:start}.row{border-top:.8pt solid #aab8bc;display:grid;grid-template-columns:15mm minmax(0,1fr);gap:2mm;min-width:0;padding:1.4mm 0;break-inside:avoid}.id{color:#2a5265;font-size:9pt;font-weight:700}.row p{font-size:11.8pt;line-height:1.35;overflow-wrap:anywhere}.response{height:7.5mm;border-bottom:.7pt solid #68727b;width:92%;margin-top:1.5mm}.write-row{grid-template-columns:15mm minmax(0,1fr) 20mm;align-items:center;min-height:25mm}.mask{font-size:16pt;font-weight:700;letter-spacing:.08em}.reading{font-size:10pt;color:#4d6069;margin-left:2mm}.square{width:18mm;height:18mm;border:1pt solid #68727b;position:relative;justify-self:center}.square:before,.square:after{content:"";position:absolute}.square:before{top:0;bottom:0;left:50%;border-left:.6pt dashed #9aa2a6}.square:after{left:0;right:0;top:50%;border-top:.6pt dashed #9aa2a6}.low .write-row{grid-template-columns:15mm minmax(0,1fr) 24mm;min-height:29mm}.low .square{width:22mm;height:22mm}.low .row p{font-size:13pt}.key-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3mm}.key{border:1pt solid #b9c2c6;border-radius:2mm;padding:3mm;min-height:28mm}.key strong{font-size:15pt}.key p{font-size:10pt}.footer{margin-top:auto;padding-top:2mm;border-top:.7pt solid #aaa;display:flex;justify-content:space-between;gap:2mm;font-size:8.5pt;color:#45535a}.tag{font-size:10pt;font-weight:700;color:#416d59}.small{font-size:9.5pt}.cover .guide{margin-top:3mm}.mark{white-space:nowrap}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
function page(b,kind,num,content){return '<section class="sheet '+(b.schoolYear<=2?'low ':'')+kind+'" data-kind="'+kind+'" data-page="'+num+'">'+content+'<footer class="footer"><span>まなびたね｜校閲前の制作見本・販売不可</span><span>'+e(kind)+' '+num+'</span></footer></section>';}
function header(b,label,title){return '<div class="brand">まなびたね｜小学'+b.schoolYear+'年生　'+e(label)+'</div><h2>'+e(title)+'</h2>';}
const html=pages=>'<!doctype html>\n<!-- 校閲前の制作見本。販売不可。 -->\n<html lang="ja"><head><meta charset="utf-8"><title>教育漢字コンプリートBOX 制作見本</title><style>'+css+'</style></head><body>'+pages.join('')+'</body></html>\n';
for(const b of boxes){
 const pages=[];
 pages.push(page(b,'cover',1,'<div class="brand">まなびたね　家庭学習シリーズ｜小学'+b.schoolYear+'年生</div><h1>教育漢字<br>コンプリートBOX</h1><p class="sub">学年配当の'+b.targetCount+'字を学ぶ手帳</p><div class="metrics"><div><strong>'+b.targetCount+'字</strong>対象漢字</div><div><strong>'+(b.existingTasks+b.supplementTasks)+'課題</strong>7日・30日＋補完</div><div><strong>'+b.boxPages+'頁</strong>本編構成</div></div><div class="guide"><p><b>1　字を探す</b><br>全字索引で練習したい漢字がどの教材にあるか確かめます。</p><p><b>2　順に学ぶ</b><br>7日間・30日間のワークから取り組みます。'+(b.supplementTargets?'残りの'+b.supplementTargets+'字は補完編で読みと書きを分けて練習します。':'この学年は既存2冊で全80対象字を扱うため、追加の問題はありません。')+'</p><p><b>3　できたか確かめる</b><br>紙の索引に印を付け、迷った字はもう一度見直します。</p></div><p class="muted">配当漢字を対象とした独自参考教材。字のすべての読み・書き方・語義、検定の出題範囲や合格を保証しません。索引のチェックは紙の中だけに記入します。</p>'));
 for(const [i,list] of chunks(b.index,36).entries()){
  const content=header(b,'全字索引','漢字の 学びチェック '+(i+1)+' / '+(b.frontPages-1))+'<p class="muted">取り組んだ字に印をつけよう。番号は各教材の中の日・補完編のグループです。</p><div class="index-grid">'+list.map(r=>'<div class="index-card" data-index-char="'+e(r.char)+'"><div class="index-char">'+e(r.char)+'</div><div class="index-ref">'+(r.part==='mini'?'7日編 '+r.day+'日':r.part==='intensive'?'30日編 '+r.day+'日':'補完編 '+r.group+'組')+'<span>□ できた</span></div></div>').join('')+'</div>';
  pages.push(page(b,'index',i+2,content));
 }
 const front=pages.slice();
 for(const [i,g] of b.groups.entries()){
  const n=i+1,items=g.map(r=>'<div class="row" data-read-id="'+r.id+'"><div class="id">'+e(r.id.split('-')[1])+'</div><div><p>'+e(r.readingPrompt)+'</p><div class="response"></div></div></div>').join('');
  pages.push(page(b,'read',pages.length+1,header(b,'補完編・よむ',n+'組　【 】の よみを かこう')+'<p class="small">【 】の ことばを ひらがなで かこう。こたえは あとで たしかめよう。</p><div class="rows">'+items+'</div>'));
 }
 for(const [i,g] of b.groups.entries()){
  const n=i+1,items=g.map(r=>'<div class="row write-row" data-write-id="'+r.id+'"><div class="id">'+e(r.id.split('-')[1])+'</div><div><p class="mask">'+e(r.masked)+'<span class="reading">（'+e(r.reading)+'）</span></p><p>'+e(r.writingPrompt)+'</p></div><div class="square" aria-label="かく ところ"></div></div>').join('');
  pages.push(page(b,'write',pages.length+1,header(b,'補完編・かく',n+'組　□の かん字を かこう')+'<p class="small">よみと ぶんを ヒントに、□の かん字ひと字を かこう。</p><div class="rows">'+items+'</div>'));
 }
 for(const [i,g] of chunks(b.rows,12).entries()){
  const items=g.map(r=>'<article class="key" data-key-id="'+r.id+'"><p class="id">'+e(r.id)+'</p><strong>'+e(r.word)+'</strong><p>'+e(r.reading)+'　｜　書く字：<b>'+e(r.char)+'</b></p><p>'+e(r.scene.replace('□',r.word))+'</p></article>').join('');
  pages.push(page(b,'answer',pages.length+1,header(b,'補完編・解答','答えと場面の確認 '+(i+1))+'<p class="muted">読みはここで扱う語の見本です。漢字に他の読みがある場合もあります。</p><div class="key-grid">'+items+'</div>'));
 }
 assert.equal(pages.length,b.frontPages+b.supplementPages);
 const full=html(pages);
 assert.equal((full.match(/data-index-char=/g)||[]).length,b.targetCount);
 for(const marker of ['data-read-id','data-write-id','data-key-id'])assert.equal((full.match(new RegExp(marker+'=','g'))||[]).length,b.supplementTargets);
 await writeFile(resolve(out,'school'+b.schoolYear+'-supplement-DRAFT.html'),full);
}
console.log('PHASE48 CONTENT PASS: all 1026 assigned characters indexed; 545 prior + 481 new; 1110 existing + 962 supplemental tasks; 6 boxes; saleAllowed=false');
