import {categories,decisions,buildQueue,filterQueue,pageOf,gradeLabel,safeReference,reviewCsv} from './review-queue.js';
function startReview(){
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
  const label=(node,caption,value)=>{node.append(el("dt",caption),el("dd",value||"—"));};
  const records=new Map();
  let model=null,page=0,selected=null,criteria={grade:"all",category:"all",status:"all",query:""};
  let matches=[];
  const gradeOptions={all:"全級",pre1:"準1級",one:"1級"};
  const categoryOptions={all:"すべて",...categories};
  const statusOptions={all:"すべて",...decisions};
  const instruction={
    "parent-glyph":"参照資料で正しい字形を確認する。画像しかない場合は文字を推測しない。",
    "variant-glyph":"旧字・異体字の実際の字形と親字の関係を確認する。",
    "variant-dictionary":"辞書の完全一致がない理由を調べる。互換文字を勝手に同一視しない。",
    "variant-equivalence":"漢検の採点基準・字体資料を確認する。同値と断定しない。",
    "question-review":"問題文・正答・別解・説明・分野・級の出題範囲を確認する。",
    "question-scope":"付表掲載と検定範囲を区別し、級別の対象か確認する。"
  };
  function buttons(host,options,name){
    host.replaceChildren();
    for(const [key,caption] of Object.entries(options)){
      const b=el("button",caption);b.type="button";b.dataset.filter=key;
      b.setAttribute("aria-pressed",String(criteria[name]===key));
      b.addEventListener("click",()=>{criteria[name]=key;page=0;update();});
      host.append(b);
    }
  }
  function updatePressed(){
    for(const [id,key] of [["grade-options","grade"],["category-options","category"],["status-options","status"]]){
      $(id).querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===criteria[key])));
    }
  }
  function updateMetrics(){
    $("metrics").replaceChildren();
    for(const [key,caption] of Object.entries(categories)){
      const tile=el("div");
      tile.append(el("strong",String(model.counts[key]||0)),el("span",caption));
      $("metrics").append(tile);
    }
    const recorded=[...records.values()].filter(r=>r.status!=="pending"||r.note.trim()).length;
    $("record-count").textContent=recorded+"件に作業記録（この画面内のみ）";
    $("export-notes").disabled=recorded===0;
  }
  function update(){
    if(!model)return;
    updatePressed();updateMetrics();
    matches=filterQueue(model.rows,criteria,records);
    const p=pageOf(matches,page);page=p.page;
    $("result-count").textContent=`該当 ${matches.length}件 / 全${model.rows.length}件、${page+1} / ${p.pages}ページ`;
    $("list").replaceChildren();
    $("prev-page").disabled=page===0;$("next-page").disabled=page>=p.pages-1;$("export-filtered").disabled=!matches.length;
    if(!p.items.length)$("list").append(el("p","該当する項目はありません。条件を変更してください。","hint"));
    for(const r of p.items){
      const card=el("article",undefined,"entry review-card");
      const b=el("button",r.word||r.character||(r.parent?`字形未解決 → ${r.parent}`:"字形未解決"),"review-open");
      b.type="button";b.setAttribute("aria-pressed",String(selected?.key===r.key));
      b.setAttribute("aria-label",`校閲メモを開く：${r.word||r.character||r.id} ${categories[r.category]}`);
      b.addEventListener("click",()=>{selected=r;renderDetail();$("list").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));$("detail-title").focus();});
      card.append(b,el("strong",categories[r.category]),el("small",`${gradeLabel(r.grade)} / ${r.id}`),el("small",decisions[records.get(r.key)?.status||"pending"]));
      $("list").append(card);
    }
    // 絞り込みによって非表示になった項目を誤編集しない。
    if(selected&&!matches.some(r=>r.key===selected.key)){selected=null;renderDetail();}
  }
  function renderDetail(){
    $("detail").replaceChildren();
    if(!selected){$("detail").append(el("p","一覧から項目を選ぶと、確認する内容とメモ欄が表示されます。","hint"));return;}
    const r=selected;
    const stored=records.get(r.key)||{status:"pending",note:""};
    const title=el("h3",`${r.word||r.character||r.id}｜${categories[r.category]}`);
    title.id="detail-title";title.tabIndex=-1;
    $("detail").append(title,el("p",instruction[r.category]));
    const details=el("dl",undefined,"review-facts");
    label(details,"級",gradeLabel(r.grade));label(details,"元ID",r.id);
    if(r.group)label(details,"グループ",r.group);
    if(r.parentId)label(details,"親字",(r.parent||"未解決")+"（"+r.parentId+"）");
    if(r.kind)label(details,"種類",r.kind);
    if(r.prompt){label(details,"問題",r.prompt);label(details,"解答候補",r.answer);label(details,"解説候補",r.explanation);label(details,"出典区分",r.source);}
    $("detail").append(details);
    const url=safeReference(r.reference);
    if(url){const a=el("a","参照先（漢字ペディア）を別タブで開く");a.href=url;a.target="_blank";a.rel="noopener noreferrer";$("detail").append(a);}
    const noteLabel=el("label","確認メモ（根拠資料・修正案など。個人情報は入力しない）");
    noteLabel.htmlFor="review-note";
    const note=el("textarea");note.id="review-note";note.rows=5;note.maxLength=2000;note.value=stored.note;
    const group=el("div",undefined,"buttons");group.setAttribute("role","group");group.setAttribute("aria-label","作業状態");
    function save(status){
      records.set(r.key,{status,note:note.value});updateMetrics();
      group.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.decision===status)));
      // メモの入力中はフォーカスや一覧を移動させない。
    }
    note.addEventListener("input",()=>save(records.get(r.key)?.status||"pending"));
    for(const [status,caption] of Object.entries(decisions)){
      const b=el("button",caption);b.type="button";b.dataset.decision=status;b.setAttribute("aria-pressed",String(stored.status===status));
      b.addEventListener("click",()=>{save(status);update();});group.append(b);
    }
    $("detail").append(noteLabel,note,group,el("p","作業状態は根拠整理用です。問題の承認・公開・正答変更は行いません。","hint"));
  }
  function download(rows,name){
    const url=URL.createObjectURL(new Blob([reviewCsv(rows,records,model)],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function init(){
    $("load-state").textContent="教材台帳を読み込んでいます。";$("retry").hidden=true;
    $("controls").hidden=true;$("results").hidden=true;$("detail-panel").hidden=true;
    try{
      const names=["pre1","one","variants","pre1-practice","one-practice","dictionary-summary","summary"];
      const loaded=await Promise.all(names.map(async n=>{const r=await fetch("./data/"+n+".json");if(!r.ok)throw Error("HTTP "+r.status);return r.json();}));
      const [pre1,one,variants,pre1Practice,onePractice,dictionarySummary,summary]=loaded;
      model=buildQueue({pre1,one,variants,pre1Practice,onePractice,dictionarySummary,summary});
      $("load-state").textContent=`${model.rows.length}件の確認作業を整理しました。複数の確認種別に同一の文字が含まれます。`;
      $("controls").hidden=false;$("results").hidden=false;$("detail-panel").hidden=false;
      buttons($("grade-options"),gradeOptions,"grade");buttons($("category-options"),categoryOptions,"category");buttons($("status-options"),statusOptions,"status");
      update();renderDetail();
    }catch(e){$("load-state").textContent="台帳を読み込めませんでした。開発用HTTPサーバーから開き、教材ファイルを確認してください。";$("retry").hidden=false;}
  }
  $("search-form").addEventListener("submit",e=>{e.preventDefault();criteria.query=$("query").value;page=0;update();});
  $("reset").addEventListener("click",()=>{criteria={grade:"all",category:"all",status:"all",query:""};$("query").value="";page=0;update();});
  $("prev-page").addEventListener("click",()=>{page--;update();});
  $("next-page").addEventListener("click",()=>{page++;update();});
  $("export-filtered").addEventListener("click",()=>download(matches,"kanken-review-filtered.csv"));
  $("export-notes").addEventListener("click",()=>download(model.rows.filter(r=>{const m=records.get(r.key);return m&&(m.status!=="pending"||m.note.trim());}),"kanken-review-notes.csv"));
  $("retry").addEventListener("click",init);
  window.addEventListener("beforeunload",e=>{if([...records.values()].some(m=>m.status!=="pending"||m.note.trim())){e.preventDefault();e.returnValue="";}});
  init();
}
startReview();
