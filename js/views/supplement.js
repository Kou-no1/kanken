// 独立参考練習の問題選択と自己確認。
import {loadKanjiForProfile,loadSupplementDrafts,loadContextSources,loadContextSupplementDrafts} from '../data.js';
import {getGradeProfile,getGradeProfiles} from '../grade-runtime.js';
import {makeAtlas} from '../atlas.js';
import {buildSupplement,pickQuestions} from '../supplement.js';
import {buildContextSupplement} from '../supplement-context.js';

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(text,handler,primary=false)=>{const n=el('button',text,primary?'primary-button':'secondary-button');n.type='button';n.addEventListener('click',handler);return n;};
const modes={addYomi:['読みを完成させる','ひらがなの □ を考える'],pair:['対になることば','反対・対応する意味を考える'],structure:['熟語の組み立て','二字の意味の関係を考える'],yojiBlank:['四字熟語・四字のことば','□ に入る漢字を考える'],yojiMeaning:['四字熟語の意味','意味と使う場面を確かめる'],goji:['文の漢字を直す','文に合う正しい一字を考える']};
export async function renderSupplement({outlet,signal}){
 const profile=getGradeProfile(),root=el('section',undefined,'supplement-page'),seen=new Set();
 outlet.replaceChildren(root);
 let pool=null,field='addYomi',limit=10,showDraft=false,session=[],index=0,revealed=false;
 const active=()=>!signal?.aborted&&root.isConnected;
 function header(title){
  const head=el('div',undefined,'page-heading'),box=el('div');
  box.append(el('p',profile.label+'｜追加の自己確認','page-eyebrow'),el('h1',title));
  const a=el('a','通常ドリルに戻る','secondary-button');a.href='#/drill';head.append(box,a);root.append(head);
 }
 function picker(){
  if(!active())return;
  root.replaceChildren();header('もっと練習する');
  root.append(el('p','答えを考え、見本を確認する追加練習です。学習記録・模試・称号には入りません。'));
  const strokeLink=el('a','書きじゅんを見て書く（小学校の漢字）','primary-button');strokeLink.href='#/strokes';root.append(strokeLink);
  root.append(el('p','漢字の配当を目安にした参考練習です。正式な級別出題範囲や読みの習得学年は未確認です。','source-note'));
  const settings=el('article',undefined,'card supplement-settings');
  const toggle=btn(showDraft?'校閲前の問題を隠す':'校閲前の参考問題も練習する',()=>{showDraft=!showDraft;if(!showDraft&&field!=='addYomi')field='addYomi';picker();root.querySelector('[data-toggle]')?.focus();});toggle.dataset.toggle='';toggle.setAttribute('aria-pressed',String(showDraft));
  settings.append(el('h2','1. 練習する内容'),el('p','読みは高信頼度の既存用例を使用。対語・構成・四字熟語・一字訂正は校閲前の参考練習です。','source-note'),toggle);
  const grid=el('div',undefined,'supplement-grid');
  for(const [key,[title,desc]] of Object.entries(modes)){
   if(key!=='addYomi'&&!showDraft)continue;
   const b=btn('',()=>{field=key;picker();root.querySelector('[data-mode="'+key+'"]')?.focus();});b.dataset.mode=key;b.classList.add('supplement-mode');b.setAttribute('aria-pressed',String(field===key));
   b.append(el('strong',title),el('span',desc),el('small',pool[key].length+'問・'+(key==='addYomi'?'辞書参照':'校閲前')));
   b.disabled=!pool[key].length;grid.append(b);
  }
  settings.append(grid,el('h2','2. 問題数'));
  const sizes=el('div',undefined,'catalog-filters');
  for(const n of [5,10,20,30]){const b=btn(n+'問',()=>{limit=n;picker();root.querySelector('[data-size="'+n+'"]')?.focus();});b.dataset.size=n;b.setAttribute('aria-pressed',String(limit===n));sizes.append(b);}
  settings.append(sizes,el('p','現在の候補：'+pool[field].length+'問。少ないときは実数で練習し、同じセット内で複製しません。','source-note'));
  const start=btn(Math.min(limit,pool[field].length)+'問をはじめる',()=>{session=pickQuestions(pool[field],limit,seen);index=0;revealed=false;question();},true);start.disabled=!pool[field].length;
  settings.append(start);root.append(settings);
 }
 function question(){
  if(!active())return;
  root.replaceChildren();header(modes[field][0]);
  const q=session[index],card=el('article',undefined,'card supplement-question');
  if(!q){
   const h=el('h2','確認を終えました');h.tabIndex=-1;
   card.append(h,el('p',session.length+'問の見本を確認しました。正誤・得点・記録は保存しません。'),btn('別の問題を練習する',()=>{session=pickQuestions(pool[field],limit,seen);index=0;revealed=false;question();},true),btn('練習内容を選び直す',picker));root.append(card);h.focus();return;
  }
  card.append(el('p',(index+1)+' / '+session.length+'問｜'+(q.review==='unreviewed'?'校閲前・参考':'辞書参照'),'page-eyebrow'));
  const titles={addYomi:'よみの □ に入る ひらがなは？',pair:'対になることばを考えよう',structure:'熟語の組み立てを考えよう',yojiBlank:'□ に入る漢字を一字考えよう',yojiMeaning:'このことばはどんな意味？',goji:'文に合う漢字に一字直そう'};
  const title=el('h2',titles[field]);title.tabIndex=-1;card.append(title);
  card.append(el('p',q.display||q.word,field==='goji'?'supplement-sentence':'supplement-word'));
  if(field==='addYomi')card.append(el('p',q.shown,'supplement-word'));
  else if(field!=='goji'&&q.reading)card.append(el('p',q.reading));
  if(field==='pair')card.append(el('p','関係：'+q.relation+'。ほかの言い方もあるため、見本で確かめます。'));
  if(field==='goji')card.append(el('p','この文の意味に合う表記を考えてください。'));
  const answer=el('div',undefined,'supplement-answer');answer.hidden=!revealed;
  answer.append(el('h3','見本'),el('p',q.answer+(q.answerReading?'（'+q.answerReading+'）':''),field==='yojiMeaning'?'supplement-sentence':'supplement-word'));
  if(q.answerWord)answer.append(el('p','正しいことば：'+q.answerWord+(q.reading?'（'+q.reading+'）':'')));
  if(q.corrected)answer.append(el('p',q.corrected,'supplement-sentence'));
  if(field==='yojiMeaning'){
   answer.append(el('p',(q.sceneKind||'場面')+'：'+q.scene));
  }else{
   answer.append(el('p',q.explanation));
   if(q.scene)answer.append(el('p',(q.sceneKind||'場面')+'：'+q.scene));
  }
  if(q.source)answer.append(el('p',q.source+'｜校閲前・参考','source-note'));
  const next=btn(index===session.length-1?'確認を終える':'次の問題',()=>{seen.add(q.id);index++;revealed=false;question();},true);next.hidden=!revealed;
  const reveal=btn(revealed?'見本を隠す':'見本と説明を見る',()=>{revealed=!revealed;answer.hidden=!revealed;next.hidden=!revealed;reveal.textContent=revealed?'見本を隠す':'見本と説明を見る';reveal.setAttribute('aria-expanded',String(revealed));},true);reveal.setAttribute('aria-expanded',String(revealed));
  card.append(reveal,answer,next,btn('練習内容を選び直す',picker));root.append(card);title.focus();
 }
 async function load(){
  root.replaceChildren();header('もっと練習する');root.append(el('p','教材を読み込んでいます。'));
  try{
   const [draft,contextDraft,sources,sets]=await Promise.all([loadSupplementDrafts(),loadContextSupplementDrafts(),loadContextSources(),Promise.all(getGradeProfiles().map(async profile=>({profile,items:await loadKanjiForProfile(profile)})))]);
   if(!active())return;
   const atlas=makeAtlas(sets);
   pool={...buildSupplement(draft,atlas,profile.grade),...buildContextSupplement(contextDraft,sources,atlas,profile.grade)};picker();
  }catch(e){if(!active())return;root.replaceChildren();header('教材を開けませんでした');root.append(el('p','全級のマスターを確認できないため、練習を開始しません。オンラインで再読み込みしてください。'),btn('もう一度読み込む',load,true));}
 }
 await load();
}
