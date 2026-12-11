// 校閲作業の検索・メモ・引継ぎ。
import {glyphInfo,hasRecord,cleanRecord,makeHandoff,mergeHandoff,qualitySummary} from './review-handoff.js';
import {categories,decisions,filterQueue,pageOf,gradeLabel,safeReviewReference,reviewCsv} from './review-queue.js';
import {assembleReview,names} from './review-expanded.js';
import {renderCoverage} from './review-coverage-view.js';
import {renderUpperAudit} from './upper-audit-view.js';
import {renderRelationAudit} from './relation-audit-view.js';
function startReview(){
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
  const label=(node,caption,value)=>{node.append(el("dt",caption),el("dd",value||"—"));};
  const records=new Map();
  let model=null,page=0,selected=null,criteria={grade:"all",category:"all",status:"all",query:(new URLSearchParams(location.search).get("q")||"").slice(0,120)};
  $("query").value=criteria.query;
  let matches=[];
  let dirty=false;
  const empty=()=>({status:'pending',note:'',sourceTitle:'',sourceLocator:'',proposal:''});
  const gradeOptions={all:"全級",pre1:"準1級",one:"1級"};
  const categoryOptions={all:"すべて",...categories};
  const statusOptions={all:"すべて",...decisions};
  const instruction={
    "parent-glyph":"参照資料で正しい字形を確認する。画像しかない場合は文字を推測しない。",
    "variant-glyph":"旧字・異体字の実際の字形と親字の関係を確認する。",
    "variant-dictionary":"辞書の完全一致がない理由を調べる。互換文字を勝手に同一視しない。",
    "variant-equivalence":"漢検の採点基準・字体資料を確認する。同値と断定しない。",
    "question-review":"問題文・正答・別解・説明・分野・級の出題範囲を確認する。",
    "question-scope":"付表掲載と検定範囲を区別し、級別の対象か確認する。",
    "extended-content":"本文・選択肢・正答例・解説・出典・別解を確認する。メモは承認ではない。",
    "extended-glyph":"資料上の字形関係、端末の字体差、公式許容字体を区別して確認する。",
    "extended-scope":"辞書の掲載と級別出題範囲、読み・字体・採点の許容を区別して確認する。"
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
    const recorded=[...records.values()].filter(hasRecord).length;
    $("record-count").textContent=recorded+"件に作業記録（この画面内のみ）";
    $("export-notes").disabled=recorded===0;
    $("export-handoff").disabled=recorded===0;
    $("handoff-dirty").textContent=dirty?"未書き出しの変更があります。JSONで引き継いでください。":"未書き出しの変更はありません。";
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
    const stored=records.get(r.key)||empty();
    const title=el("h3",`${r.word||r.character||r.id}｜${categories[r.category]}`);
    title.id="detail-title";title.tabIndex=-1;
    $("detail").append(title,el("p",instruction[r.category]));
    const details=el("dl",undefined,"review-facts");
    label(details,"級",gradeLabel(r.grade));label(details,"元ID",r.id);
    if(r.group)label(details,"グループ",r.group);
    if(r.parentId)label(details,"親字",(r.parent||"未解決")+"（"+r.parentId+"）");
    if(r.kind)label(details,"種類",r.kind);
    if(r.category.includes("glyph")||r.category.startsWith("variant-")){
      const g=glyphInfo(r.character,r.parent);
      label(details,"Unicode",g.points||"未解決");
      if(g.parentPoints)label(details,"親字のUnicode",g.parentPoints);
      if(g.normalized)label(details,"NFKC参考",g.normalized+(g.matchesParent?"（親字と一致・採点上の同値は未確認）":"（同値未確認）"));
    }
    if(r.field)label(details,"学習分野",r.field);
    if(r.prompt){label(details,"問題",r.prompt);label(details,"解答候補",r.answer);label(details,"解説候補",r.explanation);label(details,"出典区分",r.source);}
    $("detail").append(details);
    const url=safeReviewReference(r.reference);
    if(url){const a=el("a","参照資料を別タブで開く");a.href=url;a.target="_blank";a.rel="noopener noreferrer";$("detail").append(a);}
    const noteLabel=el("label","確認メモ（根拠資料・修正案など。個人情報は入力しない）");
    noteLabel.htmlFor="review-note";
    const note=el("textarea");note.id="review-note";note.rows=5;note.maxLength=2000;note.value=stored.note;
    
    function field(id,caption,max,value){
      const l=el("label",caption);l.htmlFor=id;
      const input=el("input");input.id=id;input.type="text";input.maxLength=max;input.value=value;
      input.className="review-evidence";$("detail").append(l,input);return input;
    }
    const sourceTitle=field("source-title","根拠資料名（資料名・版など）",300,stored.sourceTitle);
    const sourceLocator=field("source-locator","参照箇所（ページ・URL・項目番号など）",500,stored.sourceLocator);
    const proposal=field("proposal","修正候補（採用はしません）",500,stored.proposal);
    const group=el("div",undefined,"buttons");group.setAttribute("role","group");group.setAttribute("aria-label","作業状態");
    const notice=el("p","","hint");notice.setAttribute("role","status");
    function save(status,editing=false){
      if(status==="memo"&&(!sourceTitle.value.trim()||!sourceLocator.value.trim())){
        if(!editing){notice.textContent="根拠メモありにするには資料名と参照箇所が必要です。";return false;}
        status="pending";notice.textContent="根拠欄が空のため、未着手に戻しました。";
      }else notice.textContent="";
      const record=cleanRecord({status,note:note.value,sourceTitle:sourceTitle.value,sourceLocator:sourceLocator.value,proposal:proposal.value});
      if(hasRecord(record))records.set(r.key,record);else records.delete(r.key);
      dirty=true;$("mark-saved").hidden=true;updateMetrics();
      group.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.decision===status)));
      return true;
    }
    for(const input of [note,sourceTitle,sourceLocator,proposal])input.addEventListener("input",()=>save(records.get(r.key)?.status||"pending",true));
    for(const [status,caption] of Object.entries(decisions)){
      const b=el("button",caption);b.type="button";b.dataset.decision=status;b.setAttribute("aria-pressed",String(stored.status===status));
      b.addEventListener("click",()=>{if(save(status))update();});group.append(b);
    }
    $("detail").append(noteLabel,note,group,notice,el("p","資料名・参照箇所を入力しても、公式確認や問題の承認にはなりません。","hint"));
  }
  function downloadText(content,name,type){
    const url=URL.createObjectURL(new Blob([content],{type}));
    const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function download(rows,name){downloadText(reviewCsv(rows,records,model),name,"text/csv;charset=utf-8");}
  async function init(){
    $("load-state").textContent="教材台帳を読み込んでいます。";$("retry").hidden=true;
    $("controls").hidden=true;$("results").hidden=true;$("detail-panel").hidden=true;$("coverage").hidden=true;
    try{
      const loaded=await Promise.all(names.map(async n=>{const r=await fetch("./data/"+n+".json");if(!r.ok)throw Error("HTTP "+r.status);return [n,await r.json()];}));
      const data=Object.fromEntries(loaded),expanded=assembleReview(data);model=expanded.model;
      renderCoverage($("coverage"),expanded.coverage);renderUpperAudit($("coverage"),expanded.pools);renderRelationAudit($("coverage"),{pre1:data["relations-pre1"],one:data["relations-one"]});$("coverage").hidden=false;
      const quality=qualitySummary(data.variants,data["pre1-practice"],data["one-practice"],data["dictionary-summary"]);
      $("quality").textContent="機械検査：字体の正規化で親字と一致する候補 "+quality.normalizationCandidates+"件（辞書未照合内 "+quality.missingNormalizationCandidates+"件）。準1級：同一問題文 "+quality.practice.pre1.duplicatePrompts.length+"組、読み候補の相違 "+quality.practice.pre1.readingConflicts.length+"組。1級：同一問題文 "+quality.practice.one.duplicatePrompts.length+"組、読み候補の相違 "+quality.practice.one.readingConflicts.length+"組。教材の正しさを保証する検査ではありません。";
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
  $("export-notes").addEventListener("click",()=>download(model.rows.filter(r=>hasRecord(records.get(r.key))),"kanken-review-notes.csv"));
  $("export-handoff").addEventListener("click",()=>{
    downloadText(JSON.stringify(makeHandoff(model,records),null,2),"kanken-review-handoff.json","application/json;charset=utf-8");
    $("handoff-message").textContent="JSONのダウンロードを開始しました。端末に保存されたことを確認してください。";
    // ダウンロード完了はブラウザから確認できないので、明示確認まで未保存警告を残す。
    $("mark-saved").hidden=false;
  });
  $("mark-saved").addEventListener("click",()=>{dirty=false;$("mark-saved").hidden=true;updateMetrics();});
  $("import-handoff").addEventListener("change",async()=>{
    const input=$("import-handoff"),file=input.files[0];if(!file)return;
    input.disabled=true;
    try{
      if(file.size>8*1024*1024)throw Error("8MB以下のJSONを選んでください。");
      const parsed=JSON.parse(await file.text());
      const result=mergeHandoff(model,records,parsed);
      records.clear();for(const [k,v] of result.records)records.set(k,v);
      if(result.added){dirty=true;$("mark-saved").hidden=true;}
      update();renderDetail();
      $("handoff-message").textContent="追加 "+result.added+"件、同一記録 "+result.same+"件。元教材は変更していません。";
    }catch(e){$("handoff-message").textContent="読み込み中止："+(e instanceof SyntaxError?"JSONの形式が不正です。":e.message);}
    finally{input.value="";input.disabled=false;}
  });
  $("retry").addEventListener("click",init);
  window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
  init();
}
startReview();
