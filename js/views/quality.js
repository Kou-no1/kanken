import {loadQuestions,loadExamConfig,loadKanji} from '../data.js';
import {DRILL_FIELD_DEFINITIONS} from '../scoring.js';
import {getGradeProfile} from '../grade-runtime.js';
import {summarizePools} from '../catalog.js';
export async function renderQuality({outlet}) {
 const fields=DRILL_FIELD_DEFINITIONS,profile=getGradeProfile();
 const [exam,kanji,pools]=await Promise.all([loadExamConfig(),loadKanji(),Promise.all(fields.map(async f=>[f.id,await loadQuestions(f.id).catch(()=>[])]))]);
 const rows=summarizePools(fields,Object.fromEntries(pools));
 outlet.innerHTML=`<section class="catalog-page"><div class="page-heading"><div><p class="page-eyebrow">漢検${profile.label}</p><h1>教材の整備状況</h1></div><a class="secondary-button" href="#/home">ホーム</a></div>
 <article class="card"><h2>新出漢字 ${kanji.length} / ${profile.newKanjiCount}字</h2><p>${exam.gradeReadingScopeVerified===false?'級別読み範囲は未確認。練習検定として利用します。':'級別設定を読み込みました。問題不足時は練習検定になります。'}</p><p>校閲前・要確認の件数は教材の明示フラグを集計したものです。残りの問題がすべて校閲済みという意味ではありません。</p></article>
 <div class="quality-grid">${rows.map(r=>`<article class="card"><h2>${r.label}</h2><strong>${r.count}問</strong><p>校閲前・要確認：${r.drafts}問</p><p>${r.short?'基準問数に不足（必要 '+r.required+'問）':'基準問数を確保'}</p></article>`).join('')}</div></section>`;
}
