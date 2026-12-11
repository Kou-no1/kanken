// Chrome実機相当の画面とA4 PDFを検証。カラー・白黒の全ページを画像化する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
import {keepPrintEvidence} from './lib/visual-evidence.mjs';
import {mkdtemp,writeFile,readdir,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {makePocketCards} from './extended-preview/pocket-card-model.js';
import {buildPocketCardsHtml} from './extended-preview/pocket-card-print.js';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const dir=await mkdtemp(join(tmpdir(),'kanken-pocket-'));
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const size=async(width,height=844)=>{await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+width);};
const compact=s=>s.normalize('NFC').replace(/\s+/gu,'');
const pageInfo=file=>execFileSync('pdfinfo',[file],{encoding:'utf8',env:{...process.env,LC_ALL:'C'}});
let totalPages=0,totalSets=0;
async function printCheck(name,html,count){
 await send('Emulation.setEmulatedMedia',{media:'print'});
 // A4の左右余白12mmを除いた186mm相当のCSS幅で版面を検査。
 await size(703,1031);
 const frame=(await send('Page.getFrameTree')).frameTree.frame.id;
 await send('Page.setDocumentContent',{frameId:frame,html});
 await wait('!!document.querySelector(".sheet")');await ev('document.fonts.ready.then(()=>true)');
 const expected=Math.ceil(count/4);
 const sheets=await ev('Array.from(document.querySelectorAll(".sheet"),s=>{const top=s.getBoundingClientRect().top;const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top-top,width:r.width,height:r.height};};return Array.from(s.querySelectorAll(".card"),c=>({number:c.dataset.cardNo,labels:Array.from(c.querySelectorAll(".label span:last-child"),e=>e.textContent),word:c.querySelector(".word").textContent,reading:c.querySelector(".reading").textContent,wordRect:rect(c.querySelector(".word")),readingRect:rect(c.querySelector(".reading"))}));})');
 assert.equal(sheets.length,expected,name+' sheet count');
 assert.equal(sheets.flat().length,count,name+' card count');
 assert.ok(sheets.every((s,i)=>s.length===Math.min(4,count-4*i)),name+' page allocation');
 assert.equal(new Set(sheets.flat().map(c=>c.word)).size,count,name+' distinct words');
 for(const [i,c] of sheets.flat().entries()){
  assert.equal(c.number,String(i+1).padStart(2,'0'));
  assert.equal(c.labels.length,2);assert.equal(c.labels[0],c.labels[1]);
  assert.ok(c.labels[0].endsWith('-'+c.number));
 }
 const overflow=await ev('Array.from(document.querySelectorAll(".card")).flatMap(c=>{const r=c.getBoundingClientRect(),bad=[];if(Math.abs(r.height-51*96/25.4)>1)bad.push("height");const faces=c.querySelectorAll(".face");if(Math.abs(faces[0].getBoundingClientRect().width-faces[1].getBoundingClientRect().width)>1)bad.push("fold center");for(const f of faces){const a=f.getBoundingClientRect();for(const e of f.children){const t=e.getBoundingClientRect();if(t.top<a.top-1||t.bottom>a.bottom+1||t.left<a.left-1||t.right>a.right+1||e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)bad.push(e.className);}}return bad.map(x=>c.dataset.cardNo+":"+x);})');
 assert.deepEqual(overflow,[],name+' no text clipping / fold alignment');
 const sheetHeights=await ev('Array.from(document.querySelectorAll(".sheet"),s=>s.getBoundingClientRect().height)');
 assert.ok(sheetHeights.every(h=>h<=273*96/25.4+1),name+' page content height');
 const pdf=await send('Page.printToPDF',{preferCSSPageSize:true,printBackground:false,displayHeaderFooter:false,scale:1});
 const file=join(dir,name+'.pdf');await writeFile(file,Buffer.from(pdf.data,'base64'));
 const info=pageInfo(file),sizeMatch=info.match(/^Page size:\s+([\d.]+) x ([\d.]+) pts/m);
 assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),expected,name+' actual page count');
 assert.ok(sizeMatch&&Math.abs(Number(sizeMatch[1])-595.28)<3&&Math.abs(Number(sizeMatch[2])-841.89)<3,name+' A4 portrait');
 for(let i=1;i<=expected;i++){
  const text=compact(execFileSync('pdftotext',['-f',String(i),'-l',String(i),'-layout',file,'-'],{encoding:'utf8'}));
  assert.ok(text.length>30,name+' blank page '+i);
  const crop=(r,layout)=>{const x=Math.max(0,Math.floor(34.02+r.left*.75-2)),y=Math.max(0,Math.floor(34.02+r.top*.75-2)),w=Math.ceil(r.width*.75+4),h=Math.ceil(r.height*.75+4);return compact(execFileSync('pdftotext',['-f',String(i),'-l',String(i),layout,'-r','72','-x',String(x),'-y',String(y),'-W',String(w),'-H',String(h),file,'-'],{encoding:'utf8'}));};
  for(const c of sheets[i-1]){
   assert.equal(text.split(c.labels[0]).length-1,2,name+' paired card code '+c.number);
   // 各カードの語／読み欄だけを矩形で切り出す。複数行を原文順でも照合。
   for(const [key,r] of [['word',c.wordRect],['reading',c.readingRect]]){
    const raw=crop(r,'-raw'),layout=crop(r,'-layout'),expectedText=compact(c[key]);
    assert.ok(raw.includes(expectedText)||layout.includes(expectedText),name+' missing '+key+' '+c.number+' expected '+JSON.stringify(expectedText)+' raw '+JSON.stringify(raw)+' layout '+JSON.stringify(layout));
   }
  }
 }
 for(const mode of ['color','gray']){
  const prefix=join(dir,name+'-'+mode);
  execFileSync('pdftoppm',['-r','100','-png',...(mode==='gray'?['-gray']:[]),file,prefix],{stdio:'pipe'});
  const rasters=(await readdir(dir)).filter(x=>x.startsWith(name+'-'+mode+'-')&&x.endsWith('.png'));
  assert.equal(rasters.length,expected,name+' '+mode+' raster count');
  for(const p of rasters)assert.ok((await stat(join(dir,p))).size>1000,p+' raster exists');
 }
 totalPages+=expected;totalSets++;
 console.log('POCKET PRINT CHECK',name,expected,'A4 pages; card text, geometry, color/grayscale rendered');
 await send('Emulation.setEmulatedMedia',{media:''});
}
try{
 for(const grade of ['pre1','one']){
  await send('Page.navigate',{url:base+'tools/extended-preview/learn.html?grade='+grade});
  await wait('!!document.querySelector("[data-pocket-cards] details")');
  const saved=await ev('JSON.stringify(Object.entries(localStorage).sort())');
  await ev('document.querySelector("[data-pocket-cards] details").open=true');
  await wait('document.querySelector("[data-cards-result]").textContent.includes("12 / 12枚")');
  for(const width of [320,390,768,1440]){
   await size(width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),grade+' width '+width);
   assert.ok(await ev('Array.from(document.querySelectorAll("[data-pocket-cards] .learn-choice")).every(b=>b.getBoundingClientRect().height>=44)'));
  }
  await ev('window.open=()=>({opener:window,document:{open(){},write(s){window.__cardsHtml=s;},close(){},getElementById(){return {addEventListener(){}};}},focus(){},close(){},print(){}})');
  const samples=[];
  for(const [domain,count] of [['all',4],['all',12],['all',24],['idiom',4],['word',4],['special',4]]){
   await click('[data-cards-domain="'+domain+'"]');await click('[data-cards-count="'+count+'"]');
   assert.equal(await ev('document.querySelector("[data-cards-domain='+domain+']").getAttribute("aria-pressed")'),'true');
   const result=await ev('document.querySelector("[data-cards-result]").textContent');
   const actual=Number(result.match(/収録 (\d+) \//)?.[1]);assert.ok(Number.isInteger(actual)&&actual<=count);
   if(domain==='all')assert.equal(actual,count,grade+' all domains');
   if(actual<count)assert.ok(result.includes('候補不足'),grade+' shortage disclosure');
   if(!actual){assert.equal(await ev('document.querySelector("[data-cards-print]").disabled'),true);continue;}
   await ev('window.__cardsHtml=""');await click('[data-cards-print]');
   const html=await ev('window.__cardsHtml');assert.ok(html.includes('持ち歩き暗記カード'));
   samples.push({name:grade+'-'+domain+'-'+count,html,count:actual});
  }
  await click('[data-cards-domain=all]');await click('[data-cards-count="24"]');
  await click('[data-cards-print]');const old=await ev('window.__cardsHtml');
  await click('[data-cards-shuffle]');await click('[data-cards-print]');assert.notEqual(await ev('window.__cardsHtml'),old,grade+' alternate set');
  assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),saved,grade+' storage unchanged');
  for(const sample of samples)await printCheck(sample.name,sample.html,sample.count);
 }
 // 最大字数・最大出典数の境界値は架空のQA専用レコードで検証し、学習データには混ぜない。
 const boundary=Array.from({length:4},(_,i)=>{const word='甲乙丙丁戊己庚辛壬癸子'+['丑','寅','卯','辰'][i];return {id:'extended-pre1-boundary-'+i,word,field:'voc-read',answer:'あ'.repeat(21)+'、'+'い'.repeat(20),prompt:'「'+word+'」の読みを思い出しましょう。',mode:'flashcard',reviewStatus:'source-matched',sourceEvidence:'jmdict',sourceIds:Array.from({length:8},(_,j)=>String(100000000000+j)),gradeScopeVerified:false};});
 const pool={reference:boundary,byId:new Map(boundary.map(q=>[q.id,q]))};
 const stress=makePocketCards(pool,'pre1',{domain:'word',count:12});
 assert.equal(stress.missing,8);assert.equal(stress.rows.length,4);
 await printCheck('boundary-shortage',buildPocketCardsHtml(stress),4);
 assert.deepEqual(errors,[]);
 await keepPrintEvidence('pocket-cards',dir);
 console.log('POCKET CARDS BROWSER PASS:',totalSets,'sets,',totalPages,'A4 pages; all rasterized twice; human visual check pending');
}finally{await b.close();await rm(dir,{recursive:true,force:true});}
