// 教材の収録状況と確認範囲を表示する。
import {loadQuestions,loadExamConfig,loadKanji} from '../data.js';
import {DRILL_FIELD_DEFINITIONS} from '../scoring.js';
import {getGradeProfile} from '../grade-runtime.js';
import {summarizePools,characterCoverage} from '../catalog.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function renderQuality({outlet,signal}) {
 outlet.innerHTML='<section class="loading-card" role="status">教材の整備状況を確認しています</section>';
 const fields=DRILL_FIELD_DEFINITIONS,profile=getGradeProfile();
 const [exam,kanji,pools]=await Promise.all([loadExamConfig(),loadKanji(),Promise.all(fields.map(async f=>[f.id,await loadQuestions(f.id).catch(()=>null)]))]);
 if(signal?.aborted)return;
 const byField=Object.fromEntries(pools),rows=summarizePools(fields,byField),coverage=characterCoverage(kanji,byField);
 function metric(label,v){
  if(!v)return `<div><span>${label}</span><strong>—</strong><p>教材数を確認できませんでした。</p></div>`;
  return `<div><span>${label}</span><strong>${v.count}<small> / ${v.total}字</small></strong><p>${v.missing.length?'未網羅 '+v.missing.length+'字':'全新出字に対応問題あり'}</p><div class="plan-progress" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${Math.max(1,v.total)}" aria-valuenow="${v.count}"><span style="width:${v.total?v.count/v.total*100:0}%"></span></div>${v.missing.length?`<details><summary>未網羅の字を見る</summary><p class="quality-missing">${esc(v.missing.join(' '))}</p></details>`:''}</div>`;
 }
 outlet.innerHTML=`<section class="catalog-page"><div class="page-heading"><div><p class="page-eyebrow">漢検${esc(profile.label)}</p><h1>教材の整備状況</h1></div><a class="secondary-button" href="#/home">ホームへ</a></div>
 <article class="card plan-overview"><h2>新出漢字 ${kanji.length} / ${profile.newKanjiCount}字</h2><p>${exam.gradeReadingScopeVerified===false?'級別読み範囲は未確認。練習検定として利用します。':'級別設定を読み込みました。問題不足時は練習検定になります。'}</p>
 <h3>新出字の問題網羅</h3><div class="quality-character-grid">${metric('読み（単字・熟語）',coverage.reading)}${metric('書き取り（正答対象字）',coverage.writing)}</div>
 <p class="source-note">対応問題が1問以上ある字を集計します。すべての音訓・語彙・検定範囲を網羅したという意味ではありません。校閲前の問題も含みます。</p><p>校閲前・要確認の件数は教材の明示フラグを集計したものです。残りの問題がすべて校閲済みという意味ではありません。</p></article>
 <div class="quality-grid">${rows.map(r=>`<article class="card"><h2>${esc(r.label)}</h2><strong>${r.available?r.count+'問':'取得できません'}</strong>${r.available?`<p>校閲前・要確認：${r.drafts}問</p><p>${r.short?'基準問数に不足（必要 '+r.required+'問）':'基準問数を確保'}</p>`:'<p>未取得と0問は区別しています。再読み込みしてください。</p>'}</article>`).join('')}</div></section>`;
}
