import {el} from './practice-ui.js';

export const labels={questions:'問題用紙',answers:'解答用紙',key:'赤字解答付き問題用紙',set:'問題用紙＋解答用紙'};
function vertical(tag,text,cls){
 const node=el(tag,null,cls+' vertical');
 for(const part of text.split(/(\d+)/)){
  if(/^\d+$/.test(part))node.append(el('span',part,'digits'));
  else node.append(part);
 }
 return node;
}
function band(section,questions,key,guide,extra){
 const line=el('div',null,'band');
 if(section.name==='書き取り')line.classList.add('dictation');
 const heading=vertical('h2','（'+section.kanji+'）'+section.name+'　'+section.total+'点','band-title');
 line.append(heading,vertical('p',guide,'instruction'));
 if(extra)line.append(vertical('p',extra,'choices'));
 const cells=el('div',null,'exam-columns');
 for(const q of questions){
  const cell=el('div',null,'column');
  cell.dataset.number=q.no;
  cell.append(el('b',q.no,'number'),vertical('div',q.prompt,'stem'));
  if(key){
   const answer=vertical('div',q.answer,'solution');
   if(q.note)answer.append(el('small','（'+q.note+'）'));
   cell.append(answer);
  }
  cells.append(cell);
 }
 line.append(cells);
 return line;
}
function questionPage(exam,i,body,key){
 const sections=exam.sections.filter(s=>s.page===i);
 for(const s of sections){
  const list=s.questions;
  if(i===6){
   const passage=el('div',null,'band passage');
   passage.append(vertical('h2','（'+s.kanji+'）文章題　'+s.total+'点','band-title'),vertical('p',s.guide,'instruction'),vertical('p',s.extra,'essay'));
   body.append(passage,band(s,list,key,'本文の番号に合わせて解答する。'));
  }else if(s.name==='四字熟語'){
   const [a,b]=s.extra.split('\n');
   body.append(band(s,list.slice(0,10),key,'語群Ａから選び、□□を漢字二字で埋める。各2点。',a),
    band(s,list.slice(10),key,'意味に合う語をＢから選び、四字すべての読みを書く。各2点。',b));
  }else if(s.name==='読み'){
   body.append(band(s,list.slice(0,15),key,'【　】の音読みを現代仮名遣いで書く。各1点。'),
    band(s,list.slice(15),key,'16〜20は音読み、21〜30は訓読みを書く。各1点。'));
  }else body.append(band(s,list,key,s.guide,s.extra));
 }
 const splits=sections.length===3?'1.2fr .8fr 1fr':sections[0].name==='書き取り'?'1.55fr 1fr':i===6?'1.28fr 1fr':'1fr 1fr';
 body.style.gridTemplateRows=splits;
}
export function renderSheets(exam,kind,root){
 root.replaceChildren();
 function page(type,n,count){
  const sheet=el('section',null,'sheet '+type+' page-'+n);
  const header=el('div',null,'folio');
  header.append(el('strong','漢検まなび帖　模擬検定　'+exam.label),el('b',labels[type]+'　'+n+' / '+count));
  const foot=el('div',null,'sheet-foot');
  foot.append(el('span','まなびたね　独自問題 ／ 日本漢字能力検定協会の公式問題ではありません。'),el('span',exam.id));
  const info=type==='answers'?'氏名　　　　　　　　　　　　　　　実施日　　　月　　　日　　　得点　　　　／ 200':
   type==='key'?'赤字は解答例です。別の表記や読みがある場合は、辞書などで確認してください。':'60分　200点満点　　各段の右から左へ進み、別紙の同じ番号の欄に記入してください。';
  const body=el('div',null,'sheet-body');
  sheet.append(header,el('p',info,'meta'),body,foot);
  root.append(sheet);return body;
 }
 if(['questions','key','set'].includes(kind)){
  for(let i=1;i<=6;i++)questionPage(exam,i,page(kind==='key'?'key':'questions',i,6),kind==='key');
 }
 if(kind==='answers'||kind==='set'){
  for(let i=0;i<2;i++){
   const grid=page('answers',i+1,2);
   for(const q of exam.items.slice(i*65,(i+1)*65)){
    const row=el('div',null,'answer-slot');
    row.dataset.number=q.no;
    row.append(el('b',q.no,'number'),vertical('div','','writing-space'));
    grid.append(row);
   }
  }
 }
}
