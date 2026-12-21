import {el} from './practice-ui.js';
export const labels={questions:'問題用紙',answers:'解答用紙',key:'解答例・配点',set:'問題用紙＋解答用紙'};
export function renderSheets(exam,kind,root){
 root.replaceChildren();
 function page(type,n,count){
  const sheet=el('section',null,'sheet '+type+' page-'+n);
  const header=el('div',null,'folio');
  header.append(el('strong','漢検まなび帖　模擬検定　'+exam.label),el('b',labels[type]+'　'+n+' / '+count));
  const foot=el('div',null,'sheet-foot');
  foot.append(el('span','まなびたね　独自問題 ／ 日本漢字能力検定協会の公式問題ではありません。'),el('span',exam.id));
  sheet.append(header,foot);
  root.append(sheet);return sheet;
 }
 if(kind==='questions'||kind==='set'){
  for(let i=1;i<=6;i++){
   const sheet=page('questions',i,6);
   if(i===1)sheet.append(el('p','60分　200点満点　／　別紙の同じ番号の欄に記入してください。','instructions'));
   for(const s of exam.sections.filter(s=>s.page===i)){
    sheet.append(el('h2','（'+s.kanji+'）'+s.name+'　'+s.total+'点'),el('p',s.guide,'guide'));
    if(s.extra)sheet.append(el('p',s.extra,i===6?'passage':'bank'));
    if(i===6)continue;
    const grid=el('div',null,'print-list');
    if(s.questions.length>=10&&s.name!=='四字熟語'&&i!==5)grid.classList.add('two');
    for(const q of s.questions){
     const row=el('div');
     row.append(el('b',q.no),el('span',q.prompt));grid.append(row);
    }
    sheet.append(grid);
   }
  }
 }
 for(const type of ['answers','key']){
  if(kind!==type&&!(kind==='set'&&type==='answers'))continue;
  for(let i=0;i<2;i++){
   const sheet=page(type,i+1,2);
   sheet.append(el('p',type==='answers'?'氏名　　　　　　　　　　　　　　　　実施日　　　　月　　　日　　　　得点　　　　／ 200':'各欄の右端が配点。別の表記や読みは辞書等で確認してください。','instructions'));
   const grid=el('div',null,'answer-grid');
   for(const q of exam.items.slice(i*65,(i+1)*65)){
    const row=el('div');
    row.append(el('b',q.no));
    if(type==='key'){
     row.append(el('span',q.answer),el('small',String(q.points)));
    }
    grid.append(row);
   }
   sheet.append(grid);
  }
 }
}
