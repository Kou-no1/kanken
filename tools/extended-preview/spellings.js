// 読み取り専用の異表記資料室。辞書パックと既存カードを照合し、外部アクセスや保存を行わない。
import {anchorsFrom,verifySpellings,filterSpellings} from './spelling-model.js';
const $=id=>document.getElementById(id),el=(tag,v,cls)=>{const e=document.createElement(tag);if(v!==undefined)e.textContent=v;if(cls)e.className=cls;return e;};
const params=new URLSearchParams(location.search),labels={pre1:'準1級側',one:'1級側'},kinds={all:'すべて',vocab:'一般語彙',yoji:'四字熟語',special:'特殊読み'};
let grade=params.get('grade')==='one'?'one':'pre1',query=params.get('q')||'',exact=params.get('exact')==='1',kind='all',page=0,serial=0,pack=null;
const cache=new Map(),size=16,fmt=n=>n.toLocaleString('ja-JP');
function buttons(host,options,active,onClick){host.replaceChildren();for(const [key,title] of Object.entries(options)){const b=el('button',title);b.type='button';b.dataset.spellingFilter=key;b.setAttribute('aria-pressed',String(key===active));b.addEventListener('click',()=>onClick(key));host.append(b);}}
function render(){
 if(!pack)return;
 buttons($('spelling-kinds'),kinds,kind,k=>{kind=k;page=0;render();});
 const results=filterSpellings(pack.groups,{query,kind,exact}),pages=Math.max(1,Math.ceil(results.length/size));page=Math.max(0,Math.min(page,pages-1));
 $('spelling-count').textContent='該当 '+fmt(results.length)+'組 / 全'+fmt(pack.groups.length)+'組　'+(page+1)+' / '+pages+'ページ';
 $('spelling-prev').disabled=page===0;$('spelling-next').disabled=page>=pages-1;
 const list=$('spelling-list');list.replaceChildren();
 if(!results.length)list.append(el('p','該当する比較組はありません。この固定資料で確認できないことを意味し、異表記が存在しないという意味ではありません。','hint'));
 for(const r of results.slice(page*size,(page+1)*size)){
  const card=el('article',undefined,'spelling-row');card.dataset.spellingId=r.id;card.append(el('h3','共通読み：'+r.reading));
  const forms=el('div',undefined,'spelling-forms');
  for(const f of r.forms){
   const item=el('div',undefined,'spelling-form');item.append(el('strong',f.word,'spelling-word'),el('small',f.anchorKinds.length?'既存教材：'+f.anchorKinds.map(k=>kinds[k]).join('・'):'比較用の辞書掲載表記'),el('small',f.common?'辞書の一般語フラグあり':'辞書の一般語フラグなし'));
   if(f.tags.length)item.append(el('small','辞書タグ：'+f.tags.join('、')));
   forms.append(item);
  }
  card.append(forms,el('p','同一項目の共通する語義適用範囲で掲載。正式な別解・許容字体は未確認。','hint'));
  const d=el('details');d.append(el('summary','出典・符号位置を見る'),el('p','JMdict ID：'+r.entryId+'／共通語義番号：'+r.senseNumbers.join('、')));
  for(const f of r.forms)d.append(el('p',f.word+'：'+Array.from(f.word).map(c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join(' '),'hint'));
  card.append(d);list.append(card);
 }
}
async function load(g){
 const token=++serial;grade=g;pack=null;page=0;buttons($('spelling-grades'),labels,grade,load);
 $('spelling-controls').hidden=true;$('spelling-results').hidden=true;$('spelling-retry').hidden=true;$('spelling-status').textContent='固定資料を確認しています。';
 try{
  if(!cache.has(g)){
   const [vocabulary,yoji,special,data]=await Promise.all(['vocab','yoji','special','spellings'].map(async p=>{const r=await fetch('data/'+p+'-'+g+'.json');if(!r.ok)throw Error('資料取得失敗');return r.json();}));
   cache.set(g,verifySpellings(data,anchorsFrom({vocabulary,yoji,special},g),g));
  }
  if(token!==serial)return;pack=cache.get(g);const metrics=$('spelling-metrics');metrics.replaceChildren();
  for(const [label,value] of [['比較組',pack.metrics.groups],['辞書掲載項目',pack.metrics.entries],['表記（重複除く）',pack.metrics.spellings],['四字熟語の比較組',pack.metrics.yojiGroups]]){const tile=el('div');tile.append(el('strong',fmt(value)),el('span',label));metrics.append(tile);}
  $('spelling-status').textContent='固定辞書 '+fmt(pack.metrics.sourceEntries)+'項目から抽出した開発用資料。';$('spelling-controls').hidden=false;$('spelling-results').hidden=false;render();
 }catch(e){if(token!==serial)return;$('spelling-status').textContent='資料を安全に読み込めませんでした。';$('spelling-retry').hidden=false;}
}
$('spelling-query').value=query;$('spelling-exact').checked=exact;
$('spelling-form').addEventListener('submit',e=>{e.preventDefault();query=$('spelling-query').value;page=0;render();});
$('spelling-exact').addEventListener('change',()=>{exact=$('spelling-exact').checked;page=0;render();});
$('spelling-clear').addEventListener('click',()=>{query='';exact=false;kind='all';page=0;$('spelling-query').value='';$('spelling-exact').checked=false;render();});
$('spelling-prev').addEventListener('click',()=>{page--;render();});$('spelling-next').addEventListener('click',()=>{page++;render();});
$('spelling-retry').addEventListener('click',()=>load(grade));load(grade);
