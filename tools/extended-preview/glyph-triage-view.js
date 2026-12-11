// 根拠の確認作業だけを支援。表示・JSON保存は元の台帳や学習記録に反映しない。
import {TRIAGE,buildGlyphTriage,filterGlyphTriage} from './glyph-triage-model.js';
const el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
const button=(name,fn)=>{const b=el('button',name);b.type='button';b.addEventListener('click',fn);return b;};
const rel={'exact-hint':'画像名と文字が一致（元字形は未確定）','normalized-hint':'NFKC後のみ一致（別符号位置・許容未確認）','different-hint':'画像名と常用漢字表の関連字体が不一致','no-hint':'画像名からの文字候補なし','not-compared':'常用漢字表との関連なし','known-text':'元台帳には文字あり'};
export function renderGlyphTriage(data){
 const report=buildGlyphTriage(data),p=el('section',undefined,'panel');p.dataset.glyphTriage='';
 p.append(el('h2','字形・許容字体の精査台帳'),el('p','字形未解決 '+report.unresolved+'件と、文字が判明している辞書未照合 '+report.knownDictionaryMissing+'件を分類します。複数の根拠がある場合は最優先の一群にだけ集計し、詳細では全根拠を確認できます。','audit-note'));
 const metrics=el('div',undefined,'audit-metrics');
 for(const [id,name] of Object.entries(TRIAGE)){const m=el('div');m.dataset.triageMetric=id;m.append(el('strong',String(report.counts[id])),el('span',name));metrics.append(m);}p.append(metrics);
 p.append(el('p','常用漢字表に関連する未解決字形 '+report.counts.joyo+'件：画像名の一致 '+report.relations['exact-hint']+'件、正規化後のみ一致 '+report.relations['normalized-hint']+'件、不一致 '+report.relations['different-hint']+'件、画像名候補なし '+report.relations['no-hint']+'件。いずれも元字形は未確定です。','audit-note'));
 let category='all',grade='all',page=0,query='';
 const categories=el('div',undefined,'buttons'),grades=el('div',undefined,'buttons'),results=el('div'),status=el('p');status.setAttribute('role','status');status.dataset.triageStatus='';
 for(const [k,v] of Object.entries({all:'全項目',...TRIAGE})){const b=button(v,()=>{category=k;page=0;draw();});b.dataset.triageCategory=k;categories.append(b);}
 for(const k of ['all','準1級','1級']){const b=button(k==='all'?'全級':k,()=>{grade=k;page=0;draw();});b.dataset.triageGrade=k;grades.append(b);}
 const form=el('form',undefined,'audit-search'),input=el('input');input.type='search';input.maxLength=120;input.placeholder='漢字・CE-ID・U+番号';input.setAttribute('aria-label','精査項目検索');input.dataset.triageSearch='';const go=el('button','検索');go.type='submit';form.append(input,go);form.addEventListener('submit',e=>{e.preventDefault();query=input.value;page=0;draw();});
 const pager=el('div',undefined,'audit-pager'),prev=button('前のページ',()=>{page--;draw();}),next=button('次のページ',()=>{page++;draw();});pager.append(prev,next);
 const save=button('表示条件の確認台帳をJSON保存',()=>{
  const filtered=filterGlyphTriage(report,{category,grade,query}),exportData={...report,filter:{category,grade,query},filteredCount:filtered.length,rows:filtered};
  const url=URL.createObjectURL(new Blob([JSON.stringify(exportData,null,2)+'\n'],{type:'application/json'})),a=el('a');a.href=url;a.download='kanken-glyph-triage.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });save.dataset.triageExport='';
 function draw(){
  const items=filterGlyphTriage(report,{category,grade,query}),pages=Math.max(1,Math.ceil(items.length/12));page=Math.min(Math.max(page,0),pages-1);
  for(const b of categories.children)b.setAttribute('aria-pressed',String(b.dataset.triageCategory===category));for(const b of grades.children)b.setAttribute('aria-pressed',String(b.dataset.triageGrade===grade));
  status.textContent='該当 '+items.length+'件 ／ '+(page+1)+' / '+pages+'ページ';results.replaceChildren();const grid=el('div',undefined,'audit-grid');
  for(const r of items.slice(page*12,(page+1)*12)){
   const item=el('article',undefined,'entry audit-entry');item.dataset.triageRow=r.id;item.append(el('strong',r.id+'｜'+r.gradeLabel),el('p',TRIAGE[r.category]),el('p',r.glyphUnresolved?'見出し字形：未確定':'台帳の文字：'+r.knownChar+'（'+r.knownCodepoint+'）','audit-note'));
   const detail=el('details');detail.append(el('summary','照合根拠・次の作業'),el('p','親字：'+(r.parent||'未確定')+'／辞典掲載：'+(r.page||'未記録')),el('p','画像名候補：'+(r.hint?r.hint+'（'+r.hintCodepoint+'）':'なし')),el('p','常用漢字表の関連字体：'+(r.joyoForms.join('・')||'なし')),el('p',rel[r.relation]));
   if(r.collision)detail.append(el('p','重複行：'+r.matchingRows.map(x=>x.id+'／'+x.label).join('、'),'audit-small'));
   if(r.officialAlias)detail.append(el('p','異体字欄の参照文字：'+r.officialAlias.alias+'。見出し字形の確定ではありません。'));
   detail.append(el('p',r.next,'audit-note'));
   if(r.reference){const a=el('a','辞典の参照項目');a.href=r.reference;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);}
   const review=el('a','校閲室でIDを検索');review.href='review.html?q='+encodeURIComponent(r.id);detail.append(review,el('p','出題範囲・許容字体：未確認。','audit-small'));item.append(detail);grid.append(item);
  }
  if(!items.length)grid.append(el('p','該当項目はありません。'));
  results.append(grid);prev.disabled=page===0;next.disabled=page===pages-1;save.disabled=!items.length;
 }
 p.append(categories,grades,form,status,results,pager,save,el('p','この台帳の書き出しは確認用です。採点・字形確定・公開承認は行いません。','audit-note'));draw();return p;
}
