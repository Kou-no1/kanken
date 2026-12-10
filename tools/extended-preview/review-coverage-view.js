// 出典付き・校閲前・検定抽出可能を区別した公開前の確認表。承認操作は設けない。
import {OFFICIAL_URL} from './review-expanded.js';
const el=(tag,v,cls)=>{const e=document.createElement(tag);if(v!==undefined)e.textContent=v;if(cls)e.className=cls;return e;};
const fmt=n=>n.toLocaleString('ja-JP');
export function renderCoverage(host,report){
 host.replaceChildren();
 const source=el('a','漢検公式：各級の概要・審査基準・採点基準');source.href=OFFICIAL_URL;source.target='_blank';source.rel='noopener noreferrer';
 host.append(el('h2','出題分野の網羅性と公開前確認'),source,el('p','公式概要の領域と現在の教材を対応付けた確認表です。公式問題の完全再現・合格判定ではありません。同じ教材は複数分野に対応するため、分野の件数は合算しません。','hint'));
 for(const grade of ['pre1','one']){
  const g=report.grades[grade],details=el('details',undefined,'coverage-details');details.dataset.coverageGrade=grade;
  details.append(el('summary',(grade==='pre1'?'準1級':'1級')+'｜出典付き '+fmt(g.reference)+'枚・校閲前 '+fmt(g.drafts)+'枚'),el('p','候補親字 '+fmt(g.parentRows)+'件／辞書照合 '+fmt(g.matched)+'件／未解決 '+fmt(g.unresolved)+'件。公式対象字数ではありません。','hint'));
  const list=el('div',undefined,'coverage-grid');
  for(const r of g.fields){
   const card=el('article',undefined,'coverage-item');card.dataset.coverageField=r.id;
   card.append(el('strong',r.label),el('p','出典付き '+fmt(r.reference)+'枚／校閲前 '+fmt(r.drafts)+'枚'),el('small','独自練習検定の抽出候補 '+fmt(r.mockEligible)+'枚。'+r.note));
   if(!r.reference&&!r.drafts)card.append(el('p','専用教材未整備','coverage-gap'));
   list.append(card);
  }
  details.append(list);host.append(details);
 }
 const gates=el('div',undefined,'coverage-gates');gates.append(el('h3','公開前の確認事項'),el('p','未解決字形 '+report.glyph.unresolved+'件・辞書未照合異体字 '+report.glyph.missing+'件。字体の許容関係は未確認。','hint'));
 for(const r of report.gates)gates.append(el('p',r.label+'：'+r.status));
 gates.append(el('strong','公開判定：未承認（この画面から公開できません）'));host.append(gates);
}
