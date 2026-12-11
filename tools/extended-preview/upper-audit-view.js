// 校閲室の公開前監査。必要時に計算し、結果の書き出しはローカルのみ。
import {auditUpperGrade} from './upper-audit-model.js';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const labels={P1:'抽出不足・候補不足',P2:'校閲前のみ',P3:'候補の余裕が少ない',P4:'抽出候補あり・公式未確認'};
export function renderUpperAudit(host,pools){
 const area=el('section',undefined,'coverage-gates upper-audit');area.dataset.upperAudit='';
 area.append(el('h3','公開前の詳細品質監査'),el('p','大問別の抽出候補・固定5パターンでの不足・校閲依存を確認します。公式の網羅率・合格判定ではありません。','hint'));
 const results=el('div'),status=el('p','','hint');status.setAttribute('role','status');
 const button=el('button','準1級・1級の詳細監査を実行');button.type='button';button.dataset.auditRun='';
 const download=el('button','監査結果をJSON保存');download.type='button';download.dataset.auditDownload='';download.disabled=true;
 let report=null;
 button.addEventListener('click',()=>{
  button.disabled=true;download.disabled=true;results.replaceChildren();status.textContent='教材を監査しています。';
  // 操作状態を描画してから計算。永続化はしない。
  setTimeout(()=>{
   try{
    report={version:1,releaseAllowed:false,grades:Object.fromEntries(['pre1','one'].map(g=>[g,auditUpperGrade(pools[g],g)]))};
    for(const [grade,g] of Object.entries(report.grades)){
     const box=el('details',undefined,'coverage-details');box.dataset.auditGrade=grade;
     box.append(el('summary',(grade==='pre1'?'準1級':'1級')+'｜不足 '+g.gaps.missingUnits+'分野・校閲前のみ '+g.gaps.draftOnlyUnits+'分野・候補余裕不足 '+g.gaps.lowReserveUnits+'分野'),el('p','出典付き '+g.reference.toLocaleString('ja-JP')+'枚 ／ 校閲前 '+g.drafts.toLocaleString('ja-JP')+'枚 ／ 紙教材 '+g.paper.uniqueWords.toLocaleString('ja-JP')+'語','hint'));
     box.append(el('p','練習検定100問の抽出成功 '+g.runs.filter(r=>r.mockCount===100).length+' / '+g.runs.length+'回。大問別130枠の最少抽出 '+Math.min(...g.runs.map(r=>r.formatCount))+'枠。','hint'));
     const list=el('div',undefined,'coverage-grid');
     for(const u of g.units){
      const card=el('article',undefined,'coverage-item');card.dataset.auditUnit=u.id;
      card.append(el('strong','第'+u.section+'問｜'+u.label),el('p',labels[u.priority],u.priority==='P1'?'coverage-gap':'hint'),el('p','必要 '+u.required+'枠／最少抽出 '+u.minSelected+'枠／最大不足 '+u.maxMissing+'枠'+(u.lowReserve?'／候補余裕不足':'')),el('small','出典付き候補 '+u.referenceWords+'語・校閲前候補 '+u.draftWords+'語（重複あり）。'+(u.completePairs===null?'':'完全な音訓対 '+u.completePairs+'組。')),el('small','抽出時の校閲前カード：最大 '+u.maxDraftSelected+'枚。'+u.note));list.append(card);
     }
     box.append(list);const gates=el('ul');for(const gate of g.gates)gates.append(el('li',gate.label+'：'+gate.status));box.append(el('h4','公開の残課題'),gates);results.append(box);
    }
    status.textContent='監査完了。公開判定：未承認。';download.disabled=false;
   }catch(e){report=null;status.textContent='監査を完了できません。教材や検証条件を確認してください。';}
   finally{button.disabled=false;}
  },0);
 });
 download.addEventListener('click',()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));const a=el('a');a.href=url;a.download='kanken-upper-quality-audit.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 area.append(button,download,status,results);host.append(area);
}
