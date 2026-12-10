// 大問別練習と60分通し練習。答案・自己評価は今回の画面のメモリだけに保持する。
import {assembleReview,names} from './review-expanded.js';
import {SOURCE,DURATION,blueprint,buildFormatPlan,summarize,answerOverview,nextPending} from './format-model.js';
import {buildFormatRetry,retryRecovery} from './format-retry.js';
const host=document.querySelector('#format'),el=(t,v,c)=>{const e=document.createElement(t);if(v!==undefined)e.textContent=v;if(c)e.className=c;return e;};
const btn=(text,key,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.dataset.formatAction=key;b.addEventListener('click',fn);return b;};
const panel=t=>{const s=el('section',undefined,'panel');s.append(el('h2',t));return s;};
const fmt=n=>n.toLocaleString('ja-JP'),gradeName=g=>g==='pre1'?'準1級':'1級';
let originalRun=null,retrySelection={mode:'all',section:null};
let pools=null,grade=new URLSearchParams(location.search).get('grade')==='one'?'one':'pre1',seed='initial',plan=null,run=null,timer=null,phase='home',error='';
function clearTimer(){if(timer!==null){clearInterval(timer);timer=null;}}
function link(label,url){const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function home(){
 const s=panel('学習する級'),buttons=el('div',undefined,'buttons');
 for(const g of ['pre1','one']){const b=btn(gradeName(g),'grade-'+g,()=>{grade=g;draw();});b.setAttribute('aria-pressed',String(g===grade));buttons.append(b);}s.append(buttons);host.append(s);
 if(!pools){host.append(el('p',error||'資料を確認しています。','learn-note'));if(error)host.append(btn('再試行','reload',load));return;}
 plan=buildFormatPlan(pools[grade],grade,seed);
 const summary=panel(gradeName(grade)+'｜公式過去回の構成と練習案');
 summary.append(el('p',SOURCE.edition+'（'+SOURCE.date+'）の公式問題を参照。大問数 '+blueprint(grade).length+'、公式配分 '+plan.officialPoints+'点・'+plan.expected+'解答欄相当。'),link('参照した公式問題PDF',SOURCE[grade]),el('p','通し練習は関連教材 '+fmt(plan.questions.length)+'枚、不足・未割当 '+fmt(plan.missing)+'枠。公式と同じ形式・難度・採点ではありません。','learn-note'),el('p','既存の辞書カードと校閲前の独自教材を使用。問題ごとの公式出題級は未確認。大問別と通し練習では重複回避のため抽出結果が変わります。','hint'));
 const launch=btn('60分の通し練習（'+plan.questions.length+'枚）','start-all',()=>start(plan,true),'learn-action');launch.disabled=!plan.questions.length;
 summary.append(launch,btn('問題の組み合わせを変える','shuffle',()=>{seed=String(Date.now());draw();}));host.append(summary);
 const grid=el('div',undefined,'format-grid');
 for(const section of blueprint(grade)){
  const p=buildFormatPlan(pools[grade],grade,seed,section.number),card=el('article',undefined,'format-section');card.dataset.section=String(section.number);
  card.append(el('h3','大問 '+section.number+'｜'+section.label),el('p','公式配分：'+p.expected+'枠・'+p.officialPoints+'点'),el('p','練習案：'+p.questions.length+'枚／不足 '+p.missing+'枠',p.missing?'format-gap':undefined));
  for(const r of p.rows){const row=el('div',undefined,'format-unit');row.dataset.unit=r.id;row.append(el('strong',r.label+' '+r.count+'枠 × '+r.points+'点'),el('small','抽出 '+r.selected+'枚／候補 '+r.available+'語。'+r.note));card.append(row);}
  const startButton=btn(p.questions.length?'この大問を練習（'+p.questions.length+'枚）':'専用教材の準備が必要','start-'+section.number,()=>start(p,false));startButton.disabled=!p.questions.length;card.append(startButton);grid.append(card);
 }
 host.append(grid,el('p','点数は公式過去回の配点の表示のみ。自己確認結果は枚数で表示し、200点換算しません。','hint'));
}
function start(p,timed){
 if(!p.questions.length)return;
 if(!p.retry){originalRun=null;retrySelection={mode:'all',section:null};}
 run={plan:p,timed,deadline:timed?Date.now()+DURATION:null,position:0,responses:p.questions.map(()=>({text:'',paper:false,flag:false})),ratings:p.questions.map(()=>null),confirm:false,navigatorOpen:false};
 phase='taking';draw();
}
const attempted=r=>!!r.text.trim()||r.paper;
function submit(){if(phase!=='taking'||!run)return;phase='marking';run.position=0;run.confirm=false;draw();}
function expire(){if(phase==='taking'&&run.timed&&Date.now()>=run.deadline){submit();return true;}return false;}
function move(i){if(expire()||!run||!Number.isInteger(i)||i<0||i>=run.plan.questions.length)return;run.position=i;run.confirm=false;draw();}
function passage(s,q){
 if(!q.passage)return;
 const b=el('div',undefined,'learn-passage');b.append(el('h3',q.passageTitle||'本文'));
 if(q.classicSource)b.append(el('p',q.classicSource.author+'｜'+q.classicSource.edition+'｜'+q.classicSource.locator,'hint'));
 const p=el('p',undefined,'learn-passage-text');p.append(document.createTextNode(q.passage.before));if(q.passage.focus)p.append(el('mark',q.passage.focus,'learn-passage-target'));p.append(document.createTextNode(q.passage.after));b.append(p);s.append(b);
}
function answerBox(q,r){
 const b=el('div',undefined,'format-answer');b.append(el('h3','自分の答案'),el('p',r.text||(r.paper?'紙に記入':'未解答')),el('h3','見本'),el('strong',q.answer),el('p',q.explanation||''));
 if(q.completedPassage)b.append(el('p',q.completedPassage));
 if(q.referenceUrl)b.append(link('参照資料',q.referenceUrl));
 if(q.classicSource)b.append(link('底本・原文（Wikisource）',q.classicSource.url),el('p','原文・翻刻の帰属はWikisource寄稿者（CC BY-SA 4.0）。','hint'));
 return b;
}

function navigation(){
 const d=el('details',undefined,'format-navigator');d.open=run.navigatorOpen;
 d.addEventListener('toggle',()=>{if(run&&d.isConnected)run.navigatorOpen=d.open;});
 const title=el('summary','答案一覧・見直し');title.dataset.formatNavTitle='';d.append(title);
 const status=el('p',undefined,'hint');status.dataset.formatProgress='';status.setAttribute('role','status');d.append(status);
 const map=new Map();run.plan.questions.forEach((entry,i)=>{
  if(!map.has(entry.section))map.set(entry.section,[]);
  map.get(entry.section).push(i);
 });
 for(const [section,indices] of map){
  const heading=el('h3','大問 '+section);const grid=el('div',undefined,'format-jump-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','大問 '+section);
  for(const i of indices){
   const b=btn(String(i+1),'jump-'+i,()=>move(i));b.dataset.formatJump=String(i);
   b.setAttribute('aria-current',i===run.position?'step':'false');grid.append(b);
  }
  d.append(heading,grid);
 }
 return d;
}
function refreshNavigation(){
 if(!run)return;
 const o=answerOverview(run.responses,run.ratings),taking=phase==='taking';
 const p=host.querySelector('[data-format-progress]'),summary=host.querySelector('[data-format-nav-title]');
 const progress=taking?'解答済み '+o.answered+' / '+o.total+'・未解答 '+o.unanswered+'・見直し '+o.flagged:'確認済み '+o.marked+' / '+o.total+'・未確認 '+o.pending;
 if(p)p.textContent=progress;if(summary)summary.textContent='答案一覧・見直し｜'+(taking?o.answered:o.marked)+' / '+o.total;
 for(const b of host.querySelectorAll('[data-format-jump]')){
  const i=Number(b.dataset.formatJump),x=o.items[i],state=taking?(x.answered?'解答済み':'未解答'):(x.marked?'確認済み':'未確認');
  b.textContent=String(i+1)+(taking?x.answered?' ✓':'':x.marked?' ✓':'')+(x.flagged?' ★':'');
  b.dataset.done=String(taking?x.answered:x.marked);b.dataset.flag=String(x.flagged);
  b.setAttribute('aria-label','第 '+(i+1)+' 枚・'+state+(x.flagged?'・見直し':''));
 }
}

function active(){
 if(expire())return;
 const i=run.position,entry=run.plan.questions[i],q=entry.card,r=run.responses[i],taking=phase==='taking';
 const s=panel(gradeName(grade)+'｜'+(run.plan.retry?'解き直し・':'')+(taking?'解答中':'見本で自己確認'));
 s.append(el('p','第 '+(i+1)+' / '+run.plan.questions.length+'枚｜大問 '+entry.section+' '+entry.label));
 if(run.plan.retry)s.append(el('p','初回 第'+(entry.originalIndex+1)+'枚｜'+(entry.originalMark==='blank'?'未解答':'もう一度')+'。時間制限なし・別の練習記録です。','hint'));
 if(taking&&run.timed){const clock=el('p',undefined,'format-clock');clock.dataset.formatClock='';const tick=()=>{const n=Math.max(0,Math.ceil((run.deadline-Date.now())/1000));clock.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');if(!n)expire();};s.append(clock);tick();if(phase!=='taking')return;timer=setInterval(tick,250);}
 s.append(el('p',q.reviewStatus==='unreviewed'?'独自教材・校閲前':'辞書・資料参照。公式範囲未確認。','eyebrow'));passage(s,q);s.append(el('p',q.prompt,'format-question'));
 if(taking){
  const input=el('input',undefined,'format-input');input.type='text';input.value=r.text;input.maxLength=160;input.autocomplete='off';input.setAttribute('aria-label','解答');input.dataset.formatAnswer='';
  const label=el('label',undefined,'format-paper'),check=el('input');check.type='checkbox';check.checked=r.paper;check.dataset.formatPaper='';label.append(check,el('span','紙に解答を書いた'));
  const flagLabel=el('label',undefined,'format-paper'),flag=el('input');flag.type='checkbox';flag.checked=r.flag;flag.dataset.formatFlag='';flagLabel.append(flag,el('span','あとで見直す'));
  input.spellcheck=false;
  input.addEventListener('input',()=>{if(!expire()){r.text=input.value;refreshNavigation();}});check.addEventListener('change',()=>{if(!expire()){r.paper=check.checked;refreshNavigation();}});flag.addEventListener('change',()=>{if(!expire()){r.flag=flag.checked;refreshNavigation();}});s.append(input,label,flagLabel);
 }else{
  s.append(answerBox(q,r));const marks=el('div',undefined,'format-nav');
  for(const [key,label] of [['good','思い出せた'],['again','もう一度'],['blank','未解答']]){
   const b=btn(label,'mark-'+key,()=>{run.ratings[i]=key;const next=nextPending(run.ratings,i);if(next<0){phase='result';draw();}else move(next);});b.disabled=key==='blank'?attempted(r):!attempted(r);b.setAttribute('aria-pressed',String(run.ratings[i]===key));marks.append(b);
  }s.append(marks);
 }
 const nav=el('div',undefined,'format-nav'),prev=btn('前の問題','prev',()=>move(i-1)),next=btn('次の問題','next',()=>move(i+1));prev.disabled=i===0;next.disabled=i===run.plan.questions.length-1;nav.append(prev,next);s.append(nav,navigation());
 if(taking){
  const counts=run.responses.filter(attempted).length;
  if(run.confirm)s.append(el('p','解答済み '+counts+'枚。提出後は答案を編集できません。','learn-note'),btn('提出して見本確認へ','confirm-submit',submit,'learn-action'),btn('解答に戻る','cancel-submit',()=>{run.confirm=false;draw();}));
  else s.append(btn('提出する','submit',()=>{run.confirm=true;draw();}));
 }
 const exit=btn('今回の練習を中止','exit',()=>{if(window.confirm(run.plan.retry?'解き直しを中止し、初回結果に戻りますか？':'今回の答案は保存されません。メニューに戻りますか？')){if(run.plan.retry&&originalRun){run=originalRun;originalRun=null;phase='result';}else{run=null;originalRun=null;phase='home';}draw();}});s.append(exit);host.append(s);refreshNavigation();
}
function results(){
 const result=summarize(run.plan,run.ratings),isRetry=!!run.plan.retry,s=panel(isRetry?'解き直しの自己確認結果':'自己確認結果');
 s.append(el('p','思い出せた '+result.good+'枚／もう一度 '+result.again+'枚／未解答 '+result.blank+'枚（練習 '+result.total+'枚'+(isRetry?'、初回の不足 '+run.plan.retry.originalMissing+'枠は別扱い':'、不足 '+result.missing+'枠')+'）','learn-note'),el('p','自己確認の枚数です。公式点数・合否判定・保存履歴ではありません。','hint'));
 const rows=el('div',undefined,'format-result');
 for(const r of result.rows){const x=el('article');x.append(el('strong','大問 '+r.section+'｜'+r.label),el('p','確認 '+r.selected+'枚：思い出せた '+r.good+'・もう一度 '+r.again+'・未解答 '+r.blank+'／不足 '+r.missing+'枠'));rows.append(x);}
 s.append(rows);
 if(isRetry){
  const recovery=retryRecovery(run.plan,run.ratings);
  const rec=el('div',undefined,'format-result');
  for(const [key,label] of [['again','初回「もう一度」'],['blank','初回「未解答」']]){
   const x=recovery[key];if(!x.total)continue;
   const article=el('article');article.append(el('strong',label),el('p','今回思い出せた '+x.good+' / '+x.total+'枚・もう一度 '+x.again+'枚・未解答 '+x.blank+'枚'));
   const progress=el('progress');progress.max=x.total;progress.value=x.good;progress.setAttribute('aria-label',label+'の再確認で思い出せた枚数');article.append(progress);rec.append(article);
  }
  s.append(rec,el('p','初回の自己評価・答案は上書きしていません。どちらも今回の画面だけの記録です。','learn-note'));
  if(originalRun)s.append(btn('初回の結果に戻る','retry-back',()=>{run=originalRun;originalRun=null;phase='result';draw();},'learn-action'));
 }else if(result.again+result.blank>0){
  const focus=el('section',undefined,'format-section');focus.append(el('h3','できなかった問題を解き直す'),el('p','初回答案を残したまま、もう一度・未解答の問題だけを時間制限なしで練習します。出題不足の枠は追加しません。','hint'));
  const modes=el('div',undefined,'buttons'),sections=el('div',undefined,'buttons'),status=el('p','','hint');status.setAttribute('role','status');
  modes.setAttribute('role','group');modes.setAttribute('aria-label','解き直しの種類');sections.setAttribute('role','group');sections.setAttribute('aria-label','解き直す大問');
  const sectionIds=[...new Set(run.plan.rows.map(r=>r.section))];
  const modeOptions=[['all','すべて'],['again','もう一度'],['blank','未解答']];
  for(const [key,label] of modeOptions){
   const b=btn(label,'retry-mode-'+key,()=>{retrySelection.mode=key;refresh();});b.dataset.retryMode=key;modes.append(b);
  }
  for(const id of [null,...sectionIds]){
   const key=id===null?'all':String(id),b=btn(id===null?'全大問':'大問 '+id,'retry-section-'+key,()=>{retrySelection.section=id;refresh();});b.dataset.retrySection=key;sections.append(b);
  }
  const launch=btn('','retry-start',()=>{const retry=buildFormatRetry(run.plan,run.ratings,retrySelection);if(retry.questions.length){originalRun=run;start(retry,false);}},'learn-action');
  function refresh(){
   for(const b of modes.children)b.setAttribute('aria-pressed',String(b.dataset.retryMode===retrySelection.mode));
   for(const b of sections.children)b.setAttribute('aria-pressed',String(b.dataset.retrySection===(retrySelection.section===null?'all':String(retrySelection.section))));
   const retry=buildFormatRetry(run.plan,run.ratings,retrySelection),count=retry.questions.length;
   status.textContent=count?'対象 '+count+'枚。初回で「もう一度」または「未解答」とした問題です。':'この条件に該当する問題はありません。';
   launch.textContent=count?count+'枚を解き直す':'対象の問題なし';launch.disabled=!count;
  }
  focus.append(el('p','対象を選ぶ'),modes,el('p','大問を選ぶ'),sections,status,launch);refresh();s.append(focus);
 }
 const review=el('div',undefined,'format-review-list');
 run.plan.questions.forEach((entry,i)=>{if(run.ratings[i]==='good')return;const d=el('details');d.append(el('summary','第'+(i+1)+'枚｜'+(run.ratings[i]==='blank'?'未解答':'もう一度')),el('p',entry.card.prompt));passage(d,entry.card);d.append(answerBox(entry.card,run.responses[i]));review.append(d);});s.append(review,btn('メニューへ','home',()=>{run=null;originalRun=null;phase='home';draw();},'learn-action'));host.append(s);
}
function draw(){clearTimer();host.replaceChildren();if(phase==='home')home();else if(phase==='result')results();else active();}
async function load(){error='';pools=null;draw();try{const data=Object.fromEntries(await Promise.all(names.map(async n=>{const r=await fetch('data/'+n+'.json');if(!r.ok)throw Error('資料取得失敗');return [n,await r.json()];})));pools=assembleReview(data).pools;}catch{error='教材を安全に読み込めません。'}draw();}
load();
