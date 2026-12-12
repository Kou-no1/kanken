// 学習室内の紙教材メニュー。利用者の保存領域は変更しない。
import {makeStudyPaper} from './study-paper-model.js';
import {openStudyPaper} from './study-paper-print.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(label,action,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',action);return b;};
export function studyPaperPanel({pool,grade,state}){
 const s=el('section',undefined,'panel diagnostic-panel');s.dataset.studyPaper='';
 s.append(el('h2','紙で学ぶ｜学習プリント'),el('p','辞書・常用漢字表に根拠があるカードから、A4縦の問題用紙と別紙解答を作ります。独自例文や校閲前の問題は含めません。公式の出題範囲は未確認です。','learn-note'));
 let domain='all',mode='basic',count=10,seed=0,plan=null;
 const status=el('p','','hint');status.setAttribute('role','status');
 const result=el('div',undefined,'diagnostic-plan-summary'),buttons=el('div',undefined,'buttons');
 const groups=[];
 function choices(title,key,items,selected,set){
  const section=el('div'),grid=el('div',undefined,'learn-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label',title);section.append(el('h3',title),grid);
  const values=[];
  for(const [id,label,note,disabled] of items){
   const b=btn('',()=>{set(id);refresh();},'learn-choice');
   b.dataset[key]=String(id);b.append(el('strong',label),el('small',note));b.disabled=!!disabled;grid.append(b);values.push([id,b]);
  }
  groups.push({values,selected});return section;
 }
 const domainPicker=choices('1. 分野を選ぶ','paperDomain',[
  ['all','全分野','分野を限定しない'],['character','漢字の音訓','単字の読み'],['word','語彙の読み','難読語を読む'],['write','書き取り','漢字一字を記入'],['idiom','四字熟語','読み・一字書き取り'],['special','特殊読み','熟字訓・当て字等'],['radical','部首・画数','辞書の古典部首・基本画数']
 ],()=>domain,v=>domain=v);
 const modePicker=choices('2. 学習方法','paperMode',[
  ['basic','基本練習','記録にかかわらず抽出'],['due','期限到来の復習','要再確認を優先',!state],['again','苦手克服','期限到来の要再確認のみ',!state]
 ],()=>mode,v=>mode=v);
 const countPicker=choices('3. 問題数','paperCount',[[5,'5問','問題1ページ'],[10,'10問','問題2ページ'],[20,'20問','問題4ページ']],()=>count,v=>count=v);
 const shuffle=btn('別の組み合わせにする',()=>{seed++;refresh();});shuffle.dataset.paperShuffle='';
 const prints=[];
 for(const [part,label] of [['questions','問題用紙のみ'],['answers','解答・見本のみ'],['both','問題と解答を印刷']]){
  const b=btn(label,()=>{try{if(plan?.rows.length)openStudyPaper(plan,part);}catch(e){status.textContent=e instanceof Error?e.message:'印刷用ページを開けません。';}},'learn-action');
  b.dataset.paperPart=part;buttons.append(b);prints.push(b);
 }
 function refresh(){
  for(const g of groups)for(const [id,b] of g.values)b.setAttribute('aria-pressed',String(id===g.selected()));
  status.textContent='';
  try{
   plan=makeStudyPaper(pool,grade,state,{domain,mode,count,seed:'paper-'+seed});
   const pages=Math.ceil(plan.rows.length/5);
   result.replaceChildren(el('strong','作成できる問題：'+plan.rows.length+' / '+count+'問'),el('p','候補 '+plan.available.toLocaleString('ja-JP')+'語（同じ語は重複しません）。問題 '+pages+'ページ、別紙解答 '+pages+'ページ。'));
   if(plan.missing)result.append(el('p','希望数より '+plan.missing+'問少ないため、問題を水増しせず作成します。','learn-note'));
   if(!plan.rows.length)result.append(el('p','対象のカードがありません。分野・学習方法を変更してください。','hint'));
  }catch(e){plan=null;result.replaceChildren(el('p','教材または記録の条件を確認できません。','error'));}
  for(const b of prints)b.disabled=!plan?.rows.length;
  shuffle.disabled=!plan||plan.available<=plan.rows.length;
 }
 s.append(domainPicker,modePicker,countPicker,result,shuffle,el('p','4. 印刷する内容を選ぶ。別画面で印刷・PDF保存ができます。問題用紙のみには解答を含めません。','hint'),buttons,status,el('p','紙の練習結果は保存しません。書き取りは一字を記入し、別紙には熟語全体の見本も示します。','hint'));refresh();return s;
}
