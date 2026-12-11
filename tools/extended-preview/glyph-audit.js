// 字体照合の検索と参照比較。正誤の保存・外部画像取得は行わない。
import {CATEGORIES,verifyGlyphAudit,filterGlyphAudit} from './glyph-audit-model.js';
import {renderGlyphTriage} from './glyph-triage-view.js';
const host=document.querySelector('#glyph-audit'),el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
const panel=title=>{const p=el('section',undefined,'panel');p.append(el('h2',title));return p;};
let data=null,mode='pairs',grade='all',category='all',query='',page=0,pairIndex=0,reveal=false;
const perPage=24,fmt=n=>n.toLocaleString('ja-JP');
function group(options,selected,change,attr){
 const row=el('div',undefined,'buttons');row.setAttribute('role','group');
 for(const [key,label] of Object.entries(options)){const b=btn(label,()=>{change(key);draw();host.querySelector('[data-'+attr+'="'+key+'"]')?.focus();});b.dataset[attr]=key;b.setAttribute('aria-pressed',String(key===selected));row.append(b);}return row;
}
function metric(n,label){const e=el('div');e.append(el('strong',fmt(n)),el('span',label));return e;}
function summary(){
 const p=panel('照合結果'),m=data.metrics,g=el('div',undefined,'audit-metrics');
 for(const [n,label] of [[m.exactJoyo,'常用漢字表で一致した字体関係'],[m.unresolved,'字形未解決'],[m.collision,'画像名と既存文字の重複'],[m.nonCollidingHint,'画像名からの候補・未確認'],[m.noHint,'文字候補を出せない項目'],[m.officialAlias,'公式の異体字欄を確認した親字']])g.append(metric(n,label));
 p.append(g,el('p','どの照合結果も、検定の許容字体・採点上の同値を確定するものではありません。','audit-note'));return p;
}
function cell(label,char,point,hidden=false){const c=el('div',undefined,'audit-cell');c.append(el('strong',label),el('span',hidden?'？':char||'未解決','audit-char'),el('small',hidden?'見本で確認':point||'文字コード未確定','audit-small'));return c;}
function pairsView(){
 const p=panel('常用漢字表の字体比較'),items=data.pairs.filter(r=>(grade==='all'||r.gradeLabel==='1/準1級'||r.gradeLabel===grade)&&(!query||[r.parent,r.old,r.rowId,r.parentCodepoint,r.oldCodepoint].some(v=>String(v).toUpperCase().includes(query.toUpperCase()))));
 p.append(el('p','固定済み常用漢字表の転記資料で完全一致した'+fmt(data.metrics.exactJoyo)+'組。通用字体と康熙字典体を確認する参考カードです。字体の表示は端末のフォントに依存します。','audit-note'));
 if(!items.length){p.append(el('p','該当する比較カードはありません。'));return p;}
 pairIndex=Math.max(0,Math.min(pairIndex,items.length-1));const item=items[pairIndex],g=el('div',undefined,'audit-pair');
 g.append(cell('通用字体',item.parent,item.parentCodepoint),cell('康熙字典体',item.old,item.oldCodepoint,!reveal));p.append(el('p',(pairIndex+1)+' / '+items.length+'組｜'+item.rowId),g);
 const b=btn(reveal?'見本を隠す':'康熙字典体を見る',()=>{reveal=!reveal;draw();host.querySelector('[data-reveal]')?.focus();},'audit-action');b.dataset.reveal='';b.setAttribute('aria-expanded',String(reveal));p.append(b);
 const nav=el('div',undefined,'audit-pager'),prev=btn('前の組',()=>{pairIndex--;reveal=false;draw();}),next=btn('次の組',()=>{pairIndex++;reveal=false;draw();});prev.disabled=pairIndex===0;next.disabled=pairIndex===items.length-1;nav.append(prev,next);p.append(nav);
 const a=el('a','文化庁の常用漢字表・索引');a.href=data.metadata.joyoSource;a.target='_blank';a.rel='noopener noreferrer';p.append(a);return p;
}
function detail(r,p){
 p.replaceChildren(el('h2',r.id+'｜'+r.kind),el('p','辞典掲載ページ：'+r.page+'／'+r.label));
 const g=el('div',undefined,'audit-pair');g.append(cell('親字・元の関係',r.parent,r.parentCodepoint),cell('台帳の文字',r.char,r.codepoint));p.append(g);
 if(r.type==='parent')p.append(el('p','見出し字形の文字コードは未確定です。','audit-note'));
 if(r.hint)p.append(el('p','画像ファイル名の候補：'+r.hint.char+'（'+r.hint.codepoint+'）。これは見出し字形・正答ではありません。','audit-note'));
 if(r.imageFilename)p.append(el('p','元画像名：'+r.imageFilename,'audit-small'));
 if(r.collision)p.append(el('p','同じ文字が元資料の別行にもあります：'+r.matchingRows.map(x=>x.id+'／'+x.label).join('、'),'audit-note'));
 if(r.joyoOld)p.append(el('p','常用漢字表の転記資料にある康熙字典体：'+r.joyoOld+(r.exactJoyo?'（この行の文字と完全一致）':'（この行の字形を確定するものではない）'),'audit-note'));
 if(r.dictionaryMissing)p.append(el('p','KANJIDIC2完全一致なし。別文字の読み・画数を代入しません。'));
 if(r.normalizationHint)p.append(el('p','NFKCでは親字に一致しますが、採点上の同値は未確認です。'));
 if(r.officialAlias)p.append(el('p','漢字ペディアの異体字欄で「'+r.officialAlias.alias+'」を確認。見出しの掲載画数 '+r.officialAlias.sourceStrokeCount+'画。見出し自体の字形は未確定です。','audit-note'));
 if(r.ref){const a=el('a','漢字ペディアの参照項目を開く');a.href=r.ref;a.target='_blank';a.rel='noopener noreferrer';p.append(a);}
 p.append(el('p','許容字体・出題範囲：未確認。採点・学習記録へは接続しません。','audit-small'));
 const h=p.querySelector('h2');h.tabIndex=-1;h.focus();
}
function auditView(){
 const p=panel('根拠照合台帳'),items=filterGlyphAudit(data.rows,{grade,category,query});p.append(group(CATEGORIES,category,k=>{category=k;page=0;},'category'));
 const pages=Math.max(1,Math.ceil(items.length/perPage));page=Math.max(0,Math.min(page,pages-1));const g=el('div',undefined,'audit-grid'),details=panel('確認する項目を選んでください');details.classList.add('audit-detail');details.id='audit-detail';
 for(const r of items.slice(page*perPage,(page+1)*perPage)){
  const entry=el('article',undefined,'entry audit-entry');entry.append(el('strong',r.char||'字形未解決','audit-char'),el('small',r.id+'｜'+r.label),el('p',r.exactJoyo?'常用漢字表で関係一致':r.unresolved?'字形未解決':'候補関係・採点未確認','audit-small'),btn('根拠を見る',()=>detail(r,details)));g.append(entry);
 }
 const nav=el('div',undefined,'audit-pager'),prev=btn('前のページ',()=>{page--;draw();}),next=btn('次のページ',()=>{page++;draw();});prev.disabled=page===0;next.disabled=page===pages-1;nav.append(prev,next);
 p.append(el('p','該当 '+fmt(items.length)+'件｜'+(page+1)+' / '+pages+'ページ'),g,nav,details);return p;
}
function draw(){
 host.replaceChildren(summary());
 const p=panel('見たい内容を選ぶ');
 p.append(group({pairs:'字体比較カード',audit:'根拠照合台帳',triage:'公開前の精査台帳'},mode,k=>{mode=k;query='';page=0;pairIndex=0;reveal=false;},'mode'),group({all:'全級','準1級':'準1級','1級':'1級'},grade,k=>{grade=k;page=0;pairIndex=0;reveal=false;},'grade'));
 const form=el('form',undefined,'audit-search'),input=el('input');input.type='search';input.placeholder='文字・CE-ID・U+番号';input.setAttribute('aria-label','漢字またはIDで検索');input.value=query;const go=el('button','検索');go.type='submit';form.append(input,go);form.addEventListener('submit',e=>{e.preventDefault();query=input.value.trim();page=0;pairIndex=0;reveal=false;draw();host.querySelector('input[type=search]')?.focus();});p.append(form);host.append(p,mode==='pairs'?pairsView():mode==='triage'?renderGlyphTriage(data):auditView());
}
async function load(){try{const r=await fetch('data/glyph-audit.json');if(!r.ok)throw Error('HTTP');data=verifyGlyphAudit(await r.json());draw();}catch(e){host.replaceChildren(el('p','照合台帳を開けませんでした。再生成・版の確認が必要です。'),btn('再試行',load));}}
load();
