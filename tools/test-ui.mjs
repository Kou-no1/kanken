// 漢検まなび帖 — 導入済みのブラウザ確認環境で級別の画面・入力・オフラインを点検。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[2] || 'playwright');
const baseUrl = process.argv[3] || 'http://127.0.0.1:8127/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const closeCelebrations = async () => {
  while (await page.locator('[data-close-celebration]').count()) await page.locator('[data-close-celebration]').click();
};
async function navigate(grade, route) {
  await page.goto(`${baseUrl}?grade=${grade}#/${route}`);
  await page.locator('#app-main[aria-busy]').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => !document.querySelector('.loading-card'));
  await closeCelebrations();
  assert.equal(await page.locator('[data-grade-label]').first().textContent(), (grade === 2.5 ? '漢検準2級' : `漢検${grade}級`));
  assert.equal(await page.locator('#app-main').getAttribute('aria-busy'), null);
  assert.equal(await page.locator('#app-main [role="alert"]').count(), 0, `${grade}級/${route}の画面取得`);
}
async function checkWidth(grade, route) {
  const widths = await page.evaluate(() => ({ full: document.documentElement.scrollWidth, viewport: innerWidth }));
  assert.ok(widths.full <= widths.viewport + 1, `${grade}級/${route}の横はみ出し (${widths.full})`);
}
try {
  for (const viewport of [{ width: 1024, height: 768 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    for (const grade of [4, 5, 6, 7, 8, 9, 10, 3, 2.5, 2]) {
      for (const route of ['home', 'grades', 'step', 'drill', 'mock', 'catalog', 'quality', 'focus', 'plan', 'stats', 'settings']) {
        await navigate(grade, route);
        await checkWidth(grade, route);
      }
      await navigate(grade, 'drill');
      await page.locator('[data-field="yomi"]').click();
      await page.locator('.kana-pad-host button').first().waitFor();
      await page.locator('.kana-pad-host button').first().click();
      assert.ok(await page.locator('.kana-answer input').inputValue(), `${grade}級のかな入力`);
      await page.locator('.answer-submit').click();
      await page.locator('[data-next]').waitFor();
      assert.ok(await page.locator('.feedback').isVisible(), `${grade}級の解説`);
      await checkWidth(grade, '読みドリル');
    }
    process.stdout.write(`${viewport.width}×${viewport.height}: 7級種×全画面・かな入力に成功\n`);
  }
  // 第21段階：初回誤答の振り返りと既存記録の不変性を確認する。
  await page.setViewportSize({width:320,height:740});
  await navigate(4,'drill');
  await page.locator('[data-training-limit="5"]').click();
  await page.locator('[data-field="yomi"]').click();
  for(let i=0;i<10;i++){
    const input=page.locator('.kana-answer input');
    await input.waitFor();
    // 辞書語ではない文字列で確実に誤答にする。テスト専用入力。
    await input.evaluate(n=>{n.value='ああああああああああああああああああああ';});
    await page.locator('.answer-submit').click();
    await page.locator('[data-next]').click();
  }
  await page.locator('.drill-result').waitFor();
  assert.match(await page.locator('.drill-result h1').textContent(),/0\s*\/ 5問/);
  const reviewToggle=page.locator('[data-show-drill-review]');
  assert.match(await reviewToggle.textContent(),/5問/);
  const review=page.locator('#drill-review-panel');
  assert.equal(await review.isVisible(),false);
  const rawBefore=await page.evaluate(()=>localStorage.getItem('kanken4_progress_v2'));
  await reviewToggle.click();
  assert.equal(await review.isVisible(),true);
  assert.equal(await reviewToggle.getAttribute('aria-expanded'),'true');
  assert.equal(await review.locator('details').count(),5);
  assert.equal(await review.locator('details[open]').count(),1);
  assert.ok(await review.locator('h2').evaluate(n=>n===document.activeElement));
  await review.locator('summary').nth(1).click();
  assert.equal(await review.locator('details[open]').count(),2);
  const pending=review.locator('[data-review-filter="pending"]');
  const resolved=review.locator('[data-review-filter="resolved"]');
  const all=review.locator('[data-review-filter="all"]');
  assert.equal(await pending.getAttribute('aria-pressed'),'true');
  assert.match(await pending.textContent(),/5問/);
  assert.match(await resolved.textContent(),/0問/);
  await resolved.click();
  assert.equal(await resolved.getAttribute('aria-pressed'),'true');
  assert.equal(await review.locator('details:visible').count(),0);
  assert.equal(await review.locator('.drill-review-empty').isVisible(),true);
  await all.click();
  assert.equal(await review.locator('details:visible').count(),5);
  assert.equal(await review.locator('.drill-review-empty').isVisible(),false);
  await pending.click();
  assert.equal(await review.locator('details:visible').count(),5);
  assert.equal(await review.locator('.drill-review-filters button').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=48)),true);
  assert.equal(await page.evaluate(()=>localStorage.getItem('kanken4_progress_v2')),rawBefore);
  await checkWidth(4,'ドリル振り返り');
  await reviewToggle.click();
  assert.equal(await review.isVisible(),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('kanken4_progress_v2')),rawBefore);
  await page.locator('[data-fields]').click();
  await page.locator('[data-training-limit="5"]').waitFor();
  process.stdout.write('drill review browser checks passed\n');
  // v2.3：代表幅でトップの目的別カード・重複・主要タッチ領域を検査。
  for (const width of [320,375,390,768,1024,1440]) {
    await page.setViewportSize({width,height:width<600?740:900});
    await navigate(3,'home');await checkWidth(3,'home CTA');
    const cards=page.locator('[data-study-action]');assert.equal(await cards.count(),6);assert.equal(await page.locator('.study-action.is-primary').count(),1);
    const targets=await cards.evaluateAll(nodes=>nodes.map(n=>({href:n.getAttribute('href'),width:n.getBoundingClientRect().width,height:n.getBoundingClientRect().height})));
    assert.equal(new Set(targets.map(t=>t.href)).size,6);assert.ok(targets.every(t=>t.width>=48&&t.height>=48));
    await page.locator('[data-study-action="mock"]').focus();assert.ok(await page.locator('[data-study-action="mock"]').evaluate(n=>n===document.activeElement));
    await page.locator('[data-study-action="mock"]').click();await page.locator('[data-new], [data-resume]').first().waitFor();
    // 画面幅ごとに実際の読み問題へ進み、キーと横はみ出しを検査する。
    await navigate(10,'drill');
    await page.locator('[data-field="yomi"]').click();
    await page.locator('.kana-grid button').first().waitFor();
    await checkWidth(10,'kana CTA');
    const keys=await page.locator('.kana-grid button').evaluateAll(nodes=>nodes.map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})));
    assert.ok(keys.every(k=>k.w>=47.9&&k.h>=47.9),'かな入力キーの寸法');
    await navigate(3,'plan');await checkWidth(3,'plan');
    await page.locator('[data-pattern="weekdays"]').click();
    assert.equal(await page.locator('[data-pattern="weekdays"]').getAttribute('aria-pressed'),'true');
    await page.locator('[data-reserve="14"]').click();assert.equal(await page.locator('[data-reserve="14"]').getAttribute('aria-pressed'),'true');
    await navigate(3,'plan');assert.equal(await page.locator('[data-reserve="14"]').getAttribute('aria-pressed'),'true');
    await navigate(3,'focus');await checkWidth(3,'focus');
    await navigate(2,'quality');await checkWidth(2,'quality');
    assert.equal(await page.locator('.quality-character-grid [role="progressbar"][aria-valuenow="185"]').count(),2);
    await navigate(10,'home');assert.equal(await page.locator('[data-study-action]').count(),5);assert.equal(await page.locator('[data-study-action="diagnostic"]').count(),0);
  }
  await page.setViewportSize({width:768,height:1024});
  // 手書きは実際に一画入力し、提出後にも採点・次へが独立していることを確認。
  await navigate(5, 'step');
  const canvas = page.locator('.handwrite-canvas').first();
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + 60, box.y + 70);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 150, { steps: 10 });
  await page.mouse.up();
  await page.locator('[data-action="submit"]').click();
  await page.locator('[data-score="good"]').click();
  assert.ok(await page.locator('[data-action="next"]').isVisible(), '手書き採点後の次へ');
  await mkdir(new URL('./out/qa/', import.meta.url), { recursive: true });
  await page.screenshot({ path: fileURLToPath(new URL('./out/qa/grade5-portrait.png', import.meta.url)), fullPage: true });
  // 回答直後に中断しても、その回答は一度だけ記録され、再開時に再採点されない。
  await navigate(10, 'mock');
  await page.locator('[data-new]').click();
  await page.locator('[data-mock-timer]').waitFor();
  assert.match(await page.locator('[data-mock-timer]').textContent(), /^(40:00|39:5\d)$/, '10級は40分');
  await page.locator('.kana-pad-host button').first().click();
  await page.locator('.mock-confirm').click();
  await page.locator('[data-mock-next]').waitFor();
  await page.locator('[data-pause]').click();
  const paused = await page.evaluate(() => JSON.parse(localStorage.getItem('kanken10_progress_v2')).mockInProgress);
  assert.equal(paused.results.length, 1);
  assert.equal(paused.answered, true);
  await page.locator('[data-resume]').click();
  await page.locator('[data-mock-next]').waitFor();
  assert.equal(await page.locator('.mock-confirm').count(), 0, '解答済み問題を再採点しない');
  await page.locator('[data-mock-next]').click();
  await page.locator('[data-pause]').click();
  const resumed = await page.evaluate(() => JSON.parse(localStorage.getItem('kanken10_progress_v2')).mockInProgress);
  assert.equal(resumed.results.length, 1);
  assert.equal(resumed.index, 1);
  // 時間切れを再現し、未完答の記録が合格扱いにならないことを確認。
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('kanken10_progress_v2'));
    state.mockInProgress.remainingSeconds = 1;
    localStorage.setItem('kanken10_progress_v2', JSON.stringify(state));
  });
  await page.locator('[data-resume]').click();
  await page.locator('.mock-results').waitFor();
  assert.equal(await page.locator('.practice-label').textContent(), '練習検定');
  assert.match(await page.locator('.pass-label').textContent(), /合否を判定しません/);
  const score = await page.evaluate(() => JSON.parse(localStorage.getItem('kanken10_progress_v2')).mockScores.at(-1));
  assert.equal(score.complete, false);
  assert.equal(score.seconds, 2400);
  await navigate(5, 'mock');
  await page.locator('[data-new]').click();
  await page.locator('[data-mock-timer]').waitFor();
  assert.match(await page.locator('[data-mock-timer]').textContent(), /^(60:00|59:5\d)$/, '5級は60分');
  await page.locator('[data-pause]').click();
  process.stdout.write('模試: 40/60分・中断再開の一重採点・時間切れの合否停止に成功\n');
  // 他アプリのキャッシュを作ってからSWを更新し、削除されないことを確認。
  await page.evaluate(async () => { await caches.open('unrelated-app-test'); await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  for (const grade of [4, 5, 6, 7, 8, 9, 10, 3, 2.5, 2]) {
    await navigate(grade, 'home');
    await navigate(grade, 'step');
  }
  assert.ok(await page.evaluate(async () => (await caches.keys()).includes('unrelated-app-test')), '他のアプリのキャッシュを維持');
  await context.setOffline(false);
  assert.deepEqual(errors, [], '全画面で未捕捉エラーなし');
  process.stdout.write('画面テスト成功: 手書き・全級オフライン切替・他アプリのキャッシュ保持\n');
} finally { await browser.close(); }
