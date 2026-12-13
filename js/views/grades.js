// 学年・受検級の目的別選択。選んだ級だけを通常の学習画面で初期化する。
import {getGradeProfile,getGradeProfiles,getPlannedGradeProfiles,getRecordedGrades,gradeUrl} from '../grade-runtime.js';
import {gradeGroups,initialChoiceMode,gradeCaption} from '../learning-nav.js';
import {mountHero} from '../hero.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
function button(title,detail,mode,change){
 const b=el('button',undefined,'grade-mode-card');b.type='button';b.dataset.gradeMode=mode;
 b.append(el('strong',title),el('span',detail));b.addEventListener('click',()=>change(mode));return b;
}
function gradeCard(p,{mode,current,recorded}){
 const a=el('a',undefined,'card grade-card');
 const selected=current===p.grade;
 a.href=gradeUrl(p.grade);a.dataset.gradeChoice=String(p.grade);
 if(selected){a.classList.add('is-current');a.setAttribute('aria-current','page');}
 const mark=el('span',mode==='school'?String(p.schoolYear):p.mark,'grade-seal');mark.setAttribute('aria-hidden','true');
 const copy=el('div');
 copy.append(el('h3',gradeCaption(p,mode)),el('p',mode==='school'?'漢検'+p.label+'・この学年の漢字':p.levelLabel||(p.schoolYear?'小学'+p.schoolYear+'年生修了程度':'中学校在学程度')));
 copy.append(el('small','新しく学ぶ '+p.newKanjiCount+'字／対象 '+p.scopeKanjiCount+'字'));
 if(recorded.has(p.grade))copy.append(el('small','この端末に学習記録あり','grade-record-note'));
 const call=el('strong',selected?'今の学習を続ける ›':'この'+(mode==='school'?'学年':'級')+'で学ぶ ›');
 a.append(mark,copy,call);return a;
}
export function renderGrades({outlet,initial=false}){
 const current=initial?null:getGradeProfile(),profiles=getGradeProfiles(),groups=gradeGroups(profiles);
 const recorded=new Set(getRecordedGrades()),planned=getPlannedGradeProfiles();
 let mode=location.hash==='#/grades?mode=exam'?'exam':initialChoiceMode(current,initial);
 const root=el('section',undefined,'grade-page grade-guide');
 root.setAttribute('aria-labelledby','grade-title');outlet.replaceChildren(root);
 const head=el('div',undefined,'page-heading'),copy=el('div');
 copy.append(el('p','まなびたね｜漢検まなび帖','page-eyebrow'));
 const h=el('h1',initial?'どの学年の漢字を学ぶ？':'学年・受検級を選ぼう');h.id='grade-title';h.tabIndex=-1;copy.append(h);head.append(copy);root.append(head);
 root.append(el('p',initial?'自分の学年や復習したい学年、受けたい漢検の級から選べます。':'学ぶ級を選び直せます。今までの記録は級ごとに残ります。'));
 if(current){
  const keep=el('a','漢検'+current.label+'の学習を続ける','secondary-button grade-continue');keep.href='#/home';root.append(keep);
 }
 const check=el('a',undefined,'level-check-entry');check.dataset.levelCheckLink='';check.href='./level-check.html'+(current?'?from='+current.grade:'');const mark=el('span','5分','lc-entry-mark');mark.setAttribute('aria-hidden','true');const words=el('span');words.append(el('strong','どの級から学べばいい？'),el('small','レベルチェックで おすすめの級を見つける（10級〜2級）'));const arrow=el('span','›','lc-entry-arrow');arrow.setAttribute('aria-hidden','true');check.append(mark,words,arrow);root.append(check);
 const modes=el('div',undefined,'grade-mode-grid');modes.setAttribute('role','group');modes.setAttribute('aria-label','選び方');
 const results=el('div',undefined,'grade-guide-results');
 function change(next){
  mode=next;draw();
  modes.querySelector('[data-grade-mode="'+mode+'"]')?.focus();
 }
 modes.append(button('学年でえらぶ','学校の漢字を学ぶ・前の学年を復習する','school',change),button('漢検の級でえらぶ','受検する級や自分の目標から選ぶ','exam',change));
 root.append(modes,results);
 function draw(){
  modes.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gradeMode===mode)));
  results.replaceChildren();
  const shown=mode==='school'?groups.filter(g=>g.id==='primary'):groups;
  results.append(el('p',mode==='school'?'学年のカードを押すと、その学年の漢字の学習を始められます。':'受検したい級のカードを選んでください。','grade-guide-hint'));
  for(const g of shown){
   results.append(el('h2',mode==='school'?'小学1〜6年生':g.label));
   const grid=el('div',undefined,'grade-grid');
   for(const p of g.profiles)grid.append(gradeCard(p,{mode,current:current?.grade,recorded}));
   results.append(grid);
  }
  if(mode==='school'){
   const extra=el('button','中学生・高校生以上の漢字を学ぶ','secondary-button');extra.type='button';extra.addEventListener('click',()=>change('exam'));results.append(extra);
  }else if(planned.length){
   results.append(el('h2','準1級・1級（自己確認版）'),el('p','出典付き教材の自己確認版。通常級の学習・採点とは別の仕組みです。上位級はオンラインで利用してください。','source-note'));
   const grid=el('div',undefined,'grade-grid');
   for(const p of planned){
    const card=el('a',undefined,'card grade-card'),seal=el('span',p.mark,'grade-seal'),d=el('div');
    const key=p.grade===1.5?'pre1':'one';card.href='./upper/learn.html?grade='+key;card.dataset.upperGradeChoice=key;
    seal.setAttribute('aria-hidden','true');d.append(el('h3','漢検'+p.label),el('p','対象 '+p.scopeLabel),el('small','出典付き自己確認・公式範囲は未確認'));
    card.append(seal,d,el('strong','自己確認版へ ›'));grid.append(card);
   }
   results.append(grid);
  }
  results.append(el('p','学年と級の対応は新出漢字の目安です。読み・熟語の正式な出題範囲や合格を保証するものではありません。','source-note'));
 }
 draw();const disposeHero=mountHero(root,'grades');h.focus({preventScroll:true});return disposeHero;
}
