import { loadKanji } from '../data.js';
import { getGradeProfile } from '../grade-runtime.js';
import { loadState } from '../store.js';
import { searchKanji } from '../catalog.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function renderCatalog({outlet}) {
 const items=await loadKanji(),profile=getGradeProfile(),learned=loadState().srs||{};
 let mode='all',limit=48,selected=null;
 outlet.innerHTML=`<section class="catalog-page"><div class="page-heading"><div><p class="page-eyebrow">漢検${esc(profile.label)}・新出漢字</p><h1>漢字・熟語図鑑</h1></div><a class="secondary-button" href="#/home">ホーム</a></div>
 <p>漢字・音訓・部首名・熟語から探せます。この級の新出漢字を収録しています。</p>
 <label class="catalog-search">漢字や読みで検索<input type="search" placeholder="例：議、ぎ、言" autocomplete="off"></label>
 <div class="catalog-filters" role="group" aria-label="習得状況"><button type="button" data-mode="all" aria-pressed="true">すべて</button><button type="button" data-mode="unknown" aria-pressed="false">未習得</button><button type="button" data-mode="known" aria-pressed="false">習得済み</button></div>
 <p data-count aria-live="polite"></p><div class="catalog-grid" data-grid></div><button class="secondary-button" type="button" data-more>さらに表示</button><article class="card catalog-detail" data-detail hidden></article></section>`;
 const input=outlet.querySelector('input'),grid=outlet.querySelector('[data-grid]'),detail=outlet.querySelector('[data-detail]'),more=outlet.querySelector('[data-more]');
 function draw(){
 const found=searchKanji(items,input.value,mode,learned);
 outlet.querySelector('[data-count]').textContent=found.length+'字';
 grid.innerHTML=found.slice(0,limit).map(x=>`<button type="button" class="catalog-tile" data-char="${esc(x.char)}" aria-pressed="${selected===x.char}"><strong>${esc(x.char)}</strong><small>${esc((x.on||[])[0]||(x.kun||[])[0]||'—')}</small></button>`).join('');
 more.hidden=found.length<=limit;
 if(selected&&!found.some(x=>x.char===selected)){selected=null;detail.hidden=true;}
 }
 input.addEventListener('input',()=>{limit=48;draw();});
 outlet.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;limit=48;outlet.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();}));
 more.addEventListener('click',()=>{limit+=48;draw();});
 grid.addEventListener('click',event=>{
 const button=event.target.closest('[data-char]');if(!button)return;
 selected=button.dataset.char;const x=items.find(i=>i.char===selected);if(!x)return;
 detail.hidden=false;detail.innerHTML=`<h2 tabindex="-1">${esc(x.char)}</h2><dl><dt>音読み</dt><dd>${esc((x.on||[]).join('・')||'—')}</dd><dt>訓読み</dt><dd>${esc((x.kun||[]).join('・')||'—')}</dd><dt>部首・画数</dt><dd>${esc(x.bushuName)}（${esc(x.bushu)}）・${esc(x.strokes)}画</dd></dl><h3>用例</h3><ul>${(x.words||[]).map(w=>`<li><strong>${esc(w.w)}</strong> — ${esc(w.reading||w.r||'未確認')}${w.confidence!=='high'?'（語全体の読みは確認中）':''}</li>`).join('')||'<li>用例は準備中</li>'}</ul><p class="source-note">配当字と個別の読みの検定範囲は異なります。</p>`;
 draw();detail.querySelector('h2').focus();detail.scrollIntoView({block:'nearest'});
 });draw();
}
