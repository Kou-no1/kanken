// 専用比較画面。学習記録や承認フラグは変更せず、確認材料だけを表示する。
import {auditRelations,RELATION_LABELS,FLAG_LABELS,CHECKS} from './relation-audit-model.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const gradeName=g=>g==='pre1'?'準1級':'1級';
export function renderRelationAudit(host,packs){
 const area=el('section',undefined,'coverage-gates');area.dataset.relationAudit='';
 area.append(el('h3','語彙ペアの校閲・使い分け確認'),el('p','対義・類義・同音異義語を、語義・読み・例文・辞書IDで並べて確認します。自動の注意表示は誤りの確定ではなく、全ペアが人的校閲前です。','hint'));
 const button=el('button','全語彙ペアを比較する');button.type='button';button.dataset.relationRun='';
 const download=el('button','比較台帳をJSON保存');download.type='button';download.dataset.relationDownload='';download.disabled=true;
 const filters=el('div'),body=el('div'),status=el('p','','hint');status.setAttribute('role','status');
 let report=null,grade='all',kind='all',priority='all';
 const controls=[];
 function choiceGroup(label,items,value,set,key){
  const block=el('div'),group=el('div',undefined,'buttons');group.setAttribute('role','group');group.setAttribute('aria-label',label);
  for(const [id,name] of items){const b=el('button',name);b.type='button';b.dataset[key]=id;b.addEventListener('click',()=>{set(id);draw();});group.append(b);controls.push({b,id,value});}
  block.append(el('h4',label),group);filters.append(block);
 }
 choiceGroup('級',[['all','両級'],['pre1','準1級'],['one','1級']],()=>grade,v=>grade=v,'relationGrade');
 choiceGroup('関係',[['all','すべて'],...Object.entries(RELATION_LABELS)],()=>kind,v=>kind=v,'relationKind');
 choiceGroup('優先確認',[['all','全件'],['flagged','注意あり']],()=>priority,v=>priority=v,'relationPriority');
 function draw(){
  if(!report)return;
  for(const {b,id,value} of controls)b.setAttribute('aria-pressed',String(id===value()));
  const rows=report.rows.filter(r=>(grade==='all'||r.grade===grade)&&(kind==='all'||r.kind===kind)&&(priority==='all'||r.flags.length));
  body.replaceChildren();status.textContent='表示 '+rows.length+' / '+report.counts.pairs+'組・全'+report.counts.cards+'枚／注意表示 '+report.counts.flagged+'組。公開判定：未承認。';
  for(const r of rows){
   const details=el('details',undefined,'coverage-details');details.dataset.relationPair=r.key;
   details.append(el('summary',gradeName(r.grade)+'｜'+RELATION_LABELS[r.kind]+'｜'+r.terms.map(t=>t.word).join(' ／ ')+(r.flags.length?'（優先確認）':'')));
   details.addEventListener('toggle',()=>{
    if(!details.open||details.childElementCount>1)return;
    details.append(el('p','比較の観点：'+r.contrast));
    if(r.flags.length)details.append(el('p','注意：'+r.flags.map(f=>FLAG_LABELS[f]).join('／'),'coverage-gap'));
    const grid=el('div',undefined,'coverage-grid');
    for(const [i,t] of r.terms.entries()){
     const d=r.details[i],card=el('article',undefined,'coverage-item');
     card.append(el('strong',t.word+'（'+t.reading+'）'),el('p',t.meaning),el('p','見本文：'+t.exampleAnswer),el('small','JMdict ID：'+t.sourceIds.join('、')));
     if(t.alternative!==null)card.append(el('p','もう一方の語を入れた文：'+t.alternative,'hint'));
     if(d.otherHomophones.length)card.append(el('small','他の同音語：'+d.otherHomophones.join('、')));
     if(d.sharedSourceSpellings.length)card.append(el('small','同一辞書IDに対応する別表記：'+d.sharedSourceSpellings.join('、')));
     if(d.otherMeanings.length)card.append(el('small','他のペアでの語義表現：'+d.otherMeanings.join('／')));
     grid.append(card);
    }
    details.append(grid);
    if(r.related.length)details.append(el('p','関連ペアID：'+r.related.join('、'),'hint'));
    const list=el('ul');for(const check of CHECKS)list.append(el('li',check+'：要確認'));
    details.append(el('h4','人的校閲の確認項目'),list,el('small','対象カード：'+r.cards.join('、')));
   });
   body.append(details);
  }
  if(!rows.length)body.append(el('p','該当するペアはありません。','hint'));
 }
 filters.hidden=true;
 button.addEventListener('click',()=>{
  try{report=auditRelations(packs);filters.hidden=false;download.disabled=false;draw();}
  catch{report=null;filters.hidden=true;download.disabled=true;body.replaceChildren();status.textContent='語彙ペアの照合に失敗しました。';}
 });
 download.addEventListener('click',()=>{
  if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'})),a=el('a');a.href=url;a.download='kanken-relation-audit.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 area.append(button,download,status,filters,body);host.append(area);
}
