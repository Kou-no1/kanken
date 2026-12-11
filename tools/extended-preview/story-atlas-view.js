// 読み、意味、由来、使い方を段階的に開いて確認する。成績や自己評価は保存しない。
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const label=g=>g==='pre1'?'準1級側':'1級側';
export function storyAtlasPanel(atlas){
 const s=el('section',undefined,'diagnostic-panel');s.dataset.storyAtlas='';
 s.append(el('h3','故事の背景から覚える'),el('p','意味を思い出してから、由来と例文を確認しよう。独自説明・校閲前。','learn-note'));
 const details=el('details',undefined,'diagnostic-details');details.append(el('summary','故事図鑑を開く（'+atlas.rows.length+'語）'));s.append(details);
 const contents=el('div'),grid=el('div',undefined,'learn-grid'),show=el('div');show.dataset.storyDetail='';let ready=false;
 const entries=[];
 function button(t,fn,cls){const b=el('button',t,cls);b.type='button';b.addEventListener('click',fn);return b;}
 function part(host,title,text){host.append(el('h4',title),el('p',text));}
 function source(host,r){const a=el('a','漢字ペディアの参照項目');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';host.append(el('p','伝えられる典拠：'+r.origin,'hint'),a);if(r.supplementalRef){const extra=el('a','関連項目の参照');extra.href=r.supplementalRef;extra.target='_blank';extra.rel='noopener noreferrer';const p=el('p');p.append(extra);host.append(p);}}
 function choose(r){
  for(const [id,b] of entries)b.setAttribute('aria-pressed',String(id===r.id));
  const card=el('article',undefined,'diagnostic-row');card.append(el('h3',r.word),el('p',r.reading));
  const answer=el('div');answer.hidden=true;answer.dataset.storyAnswer='';
  part(answer,'今の意味',r.meaning);if(r.lesson&&r.lesson!==r.meaning)part(answer,'故事とのつながり',r.lesson);part(answer,'由来・たとえ（独自要約）',r.story);part(answer,'使い方の例',r.example);if(r.usageNote)part(answer,'辞書の関連表記・語句',r.usageNote+'（公式の許容解答は未確認）');source(answer,r);
  answer.append(el('p','辞書の参照項目に基づく独自編集案です。原典の直接校合、別解、公式出題級は未確認です。','hint'));
  const b=button('意味・由来・例文を見る',()=>{answer.hidden=!answer.hidden;b.setAttribute('aria-expanded',String(!answer.hidden));b.textContent=answer.hidden?'意味・由来・例文を見る':'説明を閉じる';},'learn-action');b.dataset.storyReveal='';b.setAttribute('aria-expanded','false');
  card.append(b,answer);show.replaceChildren(card);
  const h=card.querySelector('h3');h.tabIndex=-1;h.focus({preventScroll:true});card.scrollIntoView({block:'nearest'});
 }
 details.addEventListener('toggle',()=>{
  if(!details.open||ready)return;ready=true;
  contents.append(el('p',atlas.label+'｜故事・諺 '+atlas.counts.proverbs+'語、由来付き四字熟語 '+atlas.counts.idioms+'語。公式対象の網羅数ではありません。','hint'));
  for(const r of atlas.rows){const b=button('',()=>choose(r),'learn-choice');b.dataset.storyWord=r.word;b.setAttribute('aria-pressed','false');b.append(el('strong',r.word),el('small',r.kind==='idiom'?'四字熟語':'故事・諺'));entries.push([r.id,b]);grid.append(b);}
  contents.append(grid,show);
  for(const compare of atlas.related){
   const d=el('details',undefined,'diagnostic-details');d.dataset.storyCompare=compare.id;d.append(el('summary',compare.kind+'｜'+compare.words.join('・')),el('p',compare.note));
   const g=el('div',undefined,'diagnostic-rows');for(const r of compare.rows){const a=el('article',undefined,'diagnostic-row');a.append(el('h4',r.word),el('small',label(r.grade)+'の教材・比較の補助'),el('p',r.reading));part(a,'意味',r.meaning);part(a,'故事',r.story);source(a,r);g.append(a);}d.append(g);contents.append(d);
  }
  details.append(contents);
 });
 return s;
}
