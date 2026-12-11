// 攻略ナビの画面・実PDFガイド・セット番号・保存不変性を両級で検証する。
import assert from 'node:assert/strict';
import {openHarness} from './lib/chrome-harness.mjs';
import {keepPrintEvidence} from './lib/visual-evidence.mjs';
import {mkdtemp,writeFile,readdir,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const b=await openHarness(process.argv[2]||'google-chrome'),{base,send,evaluate:ev,wait,errors}=b;
const dir=await mkdtemp(join(tmpdir(),'kanken-pack-'));
const click=async s=>{await wait('!!document.querySelector('+JSON.stringify(s)+')');await ev('document.querySelector('+JSON.stringify(s)+').click()');};
const size=async(w,h=844)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await wait('innerWidth==='+w);};
async function pdfGuide(name,html,days){
 await send('Emulation.setEmulatedMedia',{media:'print'});await size(703,1031);
 const frame=(await send('Page.getFrameTree')).frameTree.frame.id;
 await send('Page.setDocumentContent',{frameId:frame,html});await wait('!!document.querySelector(".tracker")');await ev('document.fonts.ready.then(()=>true)');
 assert.equal(await ev('document.querySelectorAll(".day").length'),days);
 assert.ok(await ev('document.querySelector("main").getBoundingClientRect().height<=273*96/25.4+1'),name+' guide fits');
 const result=await send('Page.printToPDF',{preferCSSPageSize:true,printBackground:false,displayHeaderFooter:false,scale:1}),file=join(dir,name+'.pdf');
 await writeFile(file,Buffer.from(result.data,'base64'));
 const info=execFileSync('pdfinfo',[file],{encoding:'utf8',env:{...process.env,LC_ALL:'C'}});
 assert.equal(Number(info.match(/^Pages:\s+(\d+)/m)?.[1]),1,name+' one page');
 const dims=info.match(/^Page size:\s+([\d.]+) x ([\d.]+) pts/m);
 assert.ok(dims&&Math.abs(Number(dims[1])-595.28)<3&&Math.abs(Number(dims[2])-841.89)<3);
 const text=execFileSync('pdftotext',[file,'-'],{encoding:'utf8'}).replace(/\s+/gu,'');
 assert.ok(text.includes(days+'日目')&&text.includes('同じセット番号'));
 for(const mode of ['color','gray']){
  const prefix=join(dir,name+'-'+mode);execFileSync('pdftoppm',['-r','100','-png',...(mode==='gray'?['-gray']:[]),file,prefix],{stdio:'pipe'});
  const files=(await readdir(dir)).filter(x=>x.startsWith(name+'-'+mode+'-')&&x.endsWith('.png'));assert.equal(files.length,1);assert.ok((await stat(join(dir,files[0]))).size>1000);
 }
 await send('Emulation.setEmulatedMedia',{media:''});
 console.log('PACK GUIDE PRINT CHECK',name,'1 A4 page; color/grayscale rendered');
}
try{
 for(const grade of ['pre1','one']){
  await send('Page.navigate',{url:base+'tools/extended-preview/learn.html?grade='+grade});await wait('!!document.querySelector("[data-study-pack] details")');
  const saved=await ev('JSON.stringify(Object.entries(localStorage).sort())');
  assert.ok((await ev('document.querySelector("[data-pack-nav=mock]").getAttribute("href")')).endsWith('grade='+grade));
  await click('[data-pack-nav=yoji]');assert.equal(await ev('document.querySelector("[data-yoji-studio] details").open'),true);
  await ev('document.querySelector("[data-study-pack] details").open=true');await wait('document.querySelector("[data-pack-result]").textContent.includes("35 / 35問")');
  for(const width of [320,390,768,1440]){await size(width);assert.ok(await ev('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),grade+' '+width);}
  await click('[data-pack-mode=again]');assert.ok(await ev('document.querySelector("[data-pack-card-summary]").textContent.includes("0 / 12枚")'));assert.equal(await ev('document.querySelector("[data-pack-print=cards]").disabled'),true);await click('[data-pack-mode=linked]');
  await ev('window.open=()=>({opener:window,document:{open(){},write(s){window.__packHtml=s;},close(){},getElementById(){return {addEventListener(){}};}},focus(){},close(){},print(){}})');
  const output=async part=>{await ev('window.__packHtml=""');await click('[data-pack-print='+part+']');const html=await ev('window.__packHtml');assert.ok(html.startsWith('<!doctype html>'));return html;};
  const guide=await output('guide'),questions=await output('questions'),answers=await output('answers'),cards=await output('cards');
  const code=questions.match(/セット ([0-9A-F]{8})/)[1],cardCode=cards.match(/セット ([0-9A-F]{8})/)[1];assert.ok(guide.includes(code)&&guide.includes(cardCode)&&answers.includes(code));
  assert.ok(questions.includes('7日間集中学習'));
  await click('[data-pack-days="30"]');await click('[data-pack-per-day="10"]');assert.ok(await ev('document.querySelector("[data-pack-result]").textContent.includes("300 / 300問")'));
  const long=await output('guide');assert.equal(await ev('JSON.stringify(Object.entries(localStorage).sort())'),saved);
  await pdfGuide(grade+'-7',guide,7);await pdfGuide(grade+'-30',long,30);
 }
 assert.deepEqual(errors,[]);
 await keepPrintEvidence('study-pack',dir);
 console.log('STUDY PACK BROWSER PASS: both grades, 4 widths, linked print sets, empty review, four A4 guides rendered, storage unchanged; visual check pending');
}finally{await b.close();await rm(dir,{recursive:true,force:true});}
