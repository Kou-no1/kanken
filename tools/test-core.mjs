// 漢検4級アプリ — 依存追加なしで中核ロジックを回帰確認する
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
let passed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message);
  passed += 1;
}

function source(file) {
  return fs.readFileSync(path.join(rootDir, file), "utf8");
}

function dataUrl(code) {
  return `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
}

function replaceImport(code, request, url) {
  return code.replaceAll(`'${request}'`, `'${url}'`).replaceAll(`"${request}"`, `"${url}"`);
}

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
  clear() { this.values.clear(); }
}

globalThis.localStorage = new MemoryStorage();

const storeUrl = dataUrl(source("js/store.js"));
const srsUrl = dataUrl(replaceImport(source("js/srs.js"), "./store.js", storeUrl));
const scoringUrl = dataUrl(source("js/scoring.js"));
const stepPlanUrl = dataUrl(source("js/step-plan.js"));
let retryCode = replaceImport(source("js/retry24.js"), "./store.js", storeUrl);
retryCode = replaceImport(retryCode, "./srs.js", srsUrl);
const [store, srs, retry, gamify, scoring, stepPlan] = await Promise.all([
  import(storeUrl),
  import(srsUrl),
  import(dataUrl(retryCode)),
  import(dataUrl(source("js/gamify.js"))),
  import(scoringUrl),
  import(stepPlanUrl)
]);

// localStorageが空または破損していても既定状態へ戻る。
assert(store.loadState().version === 3, "空のlocalStorageを初期化できません");
localStorage.setItem(store.getStorageKey(), "{broken");
assert(store.loadState().version === 3, "壊れたlocalStorageを修復できません");
localStorage.setItem(store.getStorageKey(), JSON.stringify({ version: 3, diagnostic: { known: ['fast'], holes: ['slow'] } }));
const migratedDiagnostic = store.loadState().diagnostic;
assert(migratedDiagnostic.correctAnswers.includes('fast'), "旧診断の正解記録を移行できません");
assert(migratedDiagnostic.wrongAnswers.includes('slow'), "旧診断の穴記録を安全側で移行できません");
localStorage.clear();

// SRSの○・△・×を確認する。
const base = { level: 2, due: "2026-08-10", wrong: 0, seen: 1 };
assert(srs.calculateNext(base, "good", new Date("2026-08-10T12:00:00")).level === 3, "SRSの○で段階が上がりません");
assert(srs.calculateNext(base, "again", new Date("2026-08-10T12:00:00")).level === 2, "SRSの△で段階が変わりました");
assert(srs.calculateNext(base, "wrong", new Date("2026-08-10T12:00:00")).level === 0, "SRSの×で段階0に戻りません");

// 待機中のリトライと要注意を除外してから、級別の30/60件上限を適用する。
for (const limit of [30, 60]) {
  srs.configureSrsLimit(limit);
  const excluded = Array.from({ length: limit }, (_, index) => `question:waiting-${index}`);
  const pending = { srs: Object.fromEntries(excluded.map((id) => [id, { due: '2026-01-01', wrong: 9 }])) };
  pending.srs['question:due'] = { due: '2026-08-10', wrong: 1 };
  pending.srs['question:future'] = { due: '2026-08-11', wrong: 1 };
  const before = JSON.stringify(pending);
  const visible = srs.getDueItems(new Date('2026-08-10T12:00:00'), pending, { excludeIds: new Set(excluded) });
  assert(visible.length === 1 && visible[0].itemId === 'question:due', `${limit}件の保留後にある通常復習が隠れました`);
  assert(srs.getDueItems(new Date('2026-08-10T12:00:00'), pending).length === limit, '既存の復習上限が変わりました');
  assert(JSON.stringify(pending) === before, '復習候補を調べただけで記録が変わりました');
}
srs.configureSrsLimit(60);

// 24時間リトライは日付境界でなく86,400,000msを使う。
const wrongAt = Date.parse("2026-08-10T23:59:30+09:00");
retry.registerRetry("kanji:震", "kakitori", wrongAt);
assert(retry.getDueRetries(wrongAt + retry.RETRY_DELAY_MS - 1).length === 0, "24時間より前に期限到来しました");
assert(retry.getDueRetries(wrongAt + retry.RETRY_DELAY_MS).length === 1, "正確な24時間後に期限到来しません");
store.updateState((state) => { state.srs["kanji:震"] = { level: 5, due: "2026-08-10", wrong: 3, seen: 5 }; return state; });
retry.recordRetryResult("kanji:震", true, wrongAt + retry.RETRY_DELAY_MS);
assert(store.loadState().srs["kanji:震"].level === 1, "24時間リトライ正解がSRS段階1になりません");

retry.registerRetry("question:test", "yomi", wrongAt);
let dueAt = wrongAt + retry.RETRY_DELAY_MS;
for (let count = 0; count < 3; count += 1) {
  const result = retry.recordRetryResult("question:test", false, dueAt);
  if (count < 2) dueAt = result.item.dueAt;
}
assert(retry.getRequireRelearnItems().some((item) => item.itemId === "question:test"), "3回失敗が要注意リストへ移りません");

// スタンプはミッション未達で押さず、日付をまたいだ達成は別日にする。
let game = gamify.createGamifyState(new Date("2026-08-10T09:00:00"));
assert(!gamify.awardMissionStamp(game, { newStepDone: true, dueReviews: 1 }, new Date("2026-08-10T10:00:00")).awarded, "復習が残っているのに押印しました");
let award = gamify.awardMissionStamp(game, { newStepDone: true, dueReviews: 0 }, new Date("2026-08-10T23:59:00"));
assert(award.awarded && Object.keys(award.state.stamps).length === 1, "ミッション達成で押印できません");
award = gamify.awardMissionStamp(award.state, { newStepDone: true, dueReviews: 0 }, new Date("2026-08-11T00:01:00"));
assert(award.awarded && Object.keys(award.state.stamps).length === 2, "日付をまたいだ押印判定が不正です");
assert(gamify.getStampTier(2).id === "bronze" && gamify.getStampTier(3).id === "silver" && gamify.getStampTier(7).id === "gold" && gamify.getStampTier(14).id === "rainbow", "スタンプ色の段階が不正です");

// 昨日の完了記録で今日アプリを開いただけでは押印せず、要注意が残る間も復習完了にしない。
const gamifyDataStubUrl = dataUrl('export async function loadTitles() { return []; }');
const gradeRuntimeStubUrl = dataUrl('export function getGradeProfile() { return { injectTitlesIntoSrs: false }; }');
let gamifyRuntimeCode = replaceImport(source('js/gamify-runtime.js'), './data.js', gamifyDataStubUrl);
gamifyRuntimeCode = replaceImport(gamifyRuntimeCode, './gamify.js', dataUrl(source('js/gamify.js')));
gamifyRuntimeCode = replaceImport(gamifyRuntimeCode, './retry24.js', dataUrl(retryCode));
gamifyRuntimeCode = replaceImport(gamifyRuntimeCode, './srs.js', srsUrl);
gamifyRuntimeCode = replaceImport(gamifyRuntimeCode, './store.js', storeUrl);
gamifyRuntimeCode = replaceImport(gamifyRuntimeCode, './grade-runtime.js', gradeRuntimeStubUrl);
const gamifyRuntime = await import(dataUrl(gamifyRuntimeCode));
const now = new Date();
const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
const todayKey = gamify.localDateKey(now);
store.resetState();
store.updateState((state) => {
  state.learning.today = { date: gamify.localDateKey(yesterday), newStepDone: true };
  return state;
});
await gamifyRuntime.refreshGamification({ checkMission: true });
assert(!store.loadState().gamify.stamps[todayKey], '昨日の完了記録だけで今日の起動時に押印しました');
store.resetState();
store.updateState((state) => {
  state.learning.today = { date: todayKey, newStepDone: true };
  state.requireRelearn = [{ itemId: 'question:attention', field: 'yomi', tries: 3, failedAt: Date.now(), createdAt: Date.now(), lastWrongAt: Date.now() }];
  return state;
});
await gamifyRuntime.refreshGamification({ checkMission: true });
assert(!store.loadState().gamify.stamps[todayKey], '要注意問題が残っているのに復習完了として押印しました');
store.resetState();
store.updateState((state) => {
  state.learning.today = { date: todayKey, newStepDone: true };
  state.retryQueue = Array.from({ length: 60 }, (_, index) => ({
    itemId: `question:waiting-${index}`, field: 'yomi', tries: 0,
    dueAt: Date.now() + retry.RETRY_DELAY_MS, createdAt: Date.now(), lastWrongAt: Date.now()
  }));
  state.srs = Object.fromEntries(state.retryQueue.map((item) => [item.itemId, { due: '2000-01-01', wrong: 2 }]));
  state.srs['question:still-due'] = { due: todayKey, wrong: 1 };
  return state;
});
const reviewStateBefore = store.loadState();
await gamifyRuntime.refreshGamification({ checkMission: true });
const reviewStateAfter = store.loadState();
assert(!reviewStateAfter.gamify.stamps[todayKey], '保留60件の後ろに通常復習が残るのに押印しました');
assert(JSON.stringify(reviewStateAfter.srs) === JSON.stringify(reviewStateBefore.srs), '押印確認が復習記録を変更しました');
assert(JSON.stringify(reviewStateAfter.retryQueue) === JSON.stringify(reviewStateBefore.retryQueue), '押印確認が24時間の期限を変更しました');
localStorage.clear();

// 分野別配点をすべて正解したとき200点になる。
const allCorrect = Object.fromEntries(scoring.FIELD_DEFINITIONS.map((field) => [field.id, Array.from({ length: field.count }, () => ({ correct: true }))]));
assert(scoring.scoreMock(allCorrect).total === 200, "模試満点が200点になりません");

// 割り当て済みステップは最終9字まで出し切り、完了後に重複出題しない。
const assignedSteps = JSON.parse(source("data/steps.json")).steps;
const assignedKanji = assignedSteps.flatMap((step) => step.chars.map((char) => ({ char, step: step.id })));
assert(stepPlan.chooseStepItems(assignedKanji, 8, 38).items.length === 9, "Step 39の9字目が切り捨てられました");
assert(stepPlan.chooseStepItems(assignedKanji, 8, 39).items.length === 0, "Step 39完了後に重複出題しました");
assert(stepPlan.chooseStepItems(assignedKanji, 4, 0).items.length === 8, "割り当て済みStep 1が分割されました");

// 漢字復習では未確認の熟語読みを使わず、確認済みの用例を優先する。
const resolverDataStubUrl = dataUrl(`
  export async function loadKanji() { return [
    { char: '試', on: ['シ'], kun: ['こころ-みる'], bushuName: 'ごんべん', strokes: 13, words: [
      { w: '試着', r: 'シ', reading: '', confidence: 'check', usableForQuestions: false },
      { w: '試験', r: 'シ', reading: 'しけん', confidence: 'high', usableForQuestions: true }
    ] },
    { char: '謎', on: [], kun: ['なぞ'], bushuName: 'ごんべん', strokes: 16, words: [
      { w: '謎々', r: 'なぞ', reading: '', confidence: 'none', usableForQuestions: false }
    ] }
  ]; }
  export async function loadTitles() { return []; }
  export async function loadBaseYomiQuestions() { return []; }
  export async function loadQuestions(field) { return field === 'yomi' ? [{id:'test-yomi', field:'yomi', mode:'kana', prompt:'山の読み', answer:'やま', explanation:'山はやま'}] : []; }
`);
// 実際の分野定義を使い、通常のドリル教材の解決も検査する。
const resolverScoringStubUrl = scoringUrl;
let resolverCode = replaceImport(source('js/item-resolver.js'), './data.js', resolverDataStubUrl);
resolverCode = replaceImport(resolverCode, './scoring.js', resolverScoringStubUrl);
const resolver = await import(dataUrl(resolverCode));
const trustedReview = await resolver.resolveLearningItem('kanji:試');
assert(trustedReview.prompt.includes('□験') && !trustedReview.prompt.includes('試着'), '未確認の熟語より確認済み用例を優先できません');
assert(trustedReview.explanation.includes('しけん'), '確認済みの熟語全体読みを解説に表示できません');
const drillReview = await resolver.resolveLearningItem('question:test-yomi');
assert(drillReview?.field === 'yomi' && drillReview?.answer === 'やま', '現在の分野定義から復習教材を解決できません');
const fallbackReview = await resolver.resolveLearningItem('kanji:謎');
assert(fallbackReview.prompt.includes('常用漢字表の音訓「なぞ」') && !fallbackReview.prompt.includes('謎々'), '未確認読みしかない字を安全な音訓ヒントへ切り替えられません');

// 通信断で得られなかった教材だけは次の表示で再取得でき、正規の空教材は保持する。
const recoveryDataUrl = dataUrl(`
  export const fixture = { offline: true, empty: false, kanjiFailed: false, questionLoads: 0 };
  export async function loadKanji() { if (fixture.kanjiFailed) throw Error('offline kanji'); return []; }
  export async function loadTitles() { return []; }
  export async function loadBaseYomiQuestions() { return []; }
  export async function loadQuestions(field) {
    if (field !== 'yomi') return [];
    fixture.questionLoads += 1;
    if (fixture.offline) throw Error('offline questions');
    return fixture.empty ? [] : [{ id: 'recovered', field: 'yomi', mode: 'kana', answer: 'やま' }];
  }
`);
const recoveryData = await import(recoveryDataUrl);
const recoveryCode = replaceImport(replaceImport(source('js/item-resolver.js'), './data.js', recoveryDataUrl), './scoring.js', scoringUrl);
const recoveryResolver = await import(dataUrl(recoveryCode));
const resolverStorageBefore = JSON.stringify([...localStorage.values]);
assert(await recoveryResolver.resolveLearningItem('question:recovered') === null, '取得できなかった教材を出題しました');
recoveryData.fixture.offline = false;
assert((await recoveryResolver.resolveLearningItem('question:recovered'))?.answer === 'やま', '通信復帰後も空教材が固定されています');
const completeLoads = recoveryData.fixture.questionLoads;
await recoveryResolver.resolveLearningItem('question:recovered');
assert(recoveryData.fixture.questionLoads === completeLoads, '成功した教材キャッシュを再利用できません');
recoveryResolver.clearResolverCache();
recoveryData.fixture.empty = true;
assert(await recoveryResolver.resolveLearningItem('question:recovered') === null, '正規の0件教材を保持できません');
const emptyLoads = recoveryData.fixture.questionLoads;
recoveryData.fixture.empty = false;
assert(await recoveryResolver.resolveLearningItem('question:recovered') === null && recoveryData.fixture.questionLoads === emptyLoads, '正規の0件教材を取得失敗として扱いました');
recoveryResolver.clearResolverCache();
recoveryData.fixture.kanjiFailed = true;
let kanjiFailure = false;
try { await recoveryResolver.resolveLearningItem('question:recovered'); } catch (_error) { kanjiFailure = true; }
assert(kanjiFailure, '必須漢字教材の取得エラーが隠れました');
recoveryData.fixture.kanjiFailed = false;
assert((await recoveryResolver.resolveLearningItem('question:recovered'))?.answer === 'やま', '漢字教材の失敗promiseが固定されています');
assert(JSON.stringify([...localStorage.values]) === resolverStorageBefore, '教材の再取得が保存記録を変更しました');

// 実際のルーターでSTEPの教材待機中に別画面へ移り、遅れて戻った教材が上書きしないことを検査する。
const stepDataUrl = dataUrl(`
  export function loadKanji() { return globalThis.stepPendingMaterial; }
  export async function loadExamConfig() { return {}; }
`);
let stepCode = source('js/views/step.js');
for (const [request, url] of [
  ['../data.js', stepDataUrl], ['../store.js', storeUrl], ['../srs.js', srsUrl],
  ['../retry24.js', dataUrl(retryCode)], ['../gamify-runtime.js', dataUrl(gamifyRuntimeCode)],
  ['../step-plan.js', stepPlanUrl], ['../handwrite.js', dataUrl(source('js/handwrite.js'))]
]) stepCode = replaceImport(stepCode, request, url);
const { renderStep } = await import(dataUrl(stepCode));
const { createRouter } = await import(dataUrl(source('js/router.js')));
globalThis.window = new EventTarget();
window.location = { hash: '#/step' };
window.scrollTo = () => undefined;
globalThis.document = { querySelectorAll: () => [] };
const outlet = { innerHTML: '', setAttribute() {}, removeAttribute() {} };
const router = createRouter({ outlet, routes: {
  step: renderStep,
  home: () => { outlet.innerHTML = '<h1>ホーム</h1>'; },
  grades: () => { outlet.innerHTML = '<h1>級を選ぶ</h1>'; }
} });
for (const destination of ['home', 'grades']) {
  let releaseMaterial;
  globalThis.stepPendingMaterial = new Promise((resolve) => { releaseMaterial = resolve; });
  window.location.hash = '#/step';
  const savedBefore = JSON.stringify([...localStorage.values]);
  const pendingStep = router.render();
  assert(outlet.innerHTML.includes('教材を準備'), 'STEP待機画面へ入りませんでした');
  window.location.hash = `#/${destination}`;
  await router.render();
  const destinationHtml = outlet.innerHTML;
  releaseMaterial([]);
  await pendingStep;
  assert(outlet.innerHTML === destinationHtml, `教材の遅延読込が${destination}画面を上書きしました`);
  assert(JSON.stringify([...localStorage.values]) === savedBefore, '中断したSTEPが保存記録を変更しました');
}
globalThis.stepPendingMaterial = Promise.resolve([]);
await renderStep({ outlet, signal: new AbortController().signal });
assert(outlet.innerHTML.includes('追加分はすべて学びました'), '有効なSTEP画面を描画できません');
const aborted = new AbortController();
aborted.abort();
outlet.innerHTML = '<h1>移動済み</h1>';
await renderStep({ outlet, signal: aborted.signal });
assert(outlet.innerHTML === '<h1>移動済み</h1>', '中断済みのSTEPが待機画面を描画しました');
delete globalThis.stepPendingMaterial;

// オフライン時は送信キューを保持し、オンライン復帰後に正常送信する。
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, "navigator", {
  value: { onLine: false },
  configurable: true
});
const dataStubUrl = dataUrl(`
  export async function loadConfig() {
    return { gasUrl: "https://example.invalid/gas", syncToken: "test-token" };
  }
  export async function loadKanji() { return []; }
  export async function loadQuestions() { return []; }
  export async function loadTitles() { return []; }
`);
let syncCode = replaceImport(source("js/sync.js"), "./data.js", dataStubUrl);
syncCode = replaceImport(syncCode, "./store.js", storeUrl);
syncCode = replaceImport(syncCode, "./scoring.js", scoringUrl);
const sync = await import(dataUrl(syncCode));
sync.enqueuePayload({ token: "test-token", sessions: [] }, false);
assert(sync.getPendingCount() === 1, "送信対象が一度キューへ積まれません");
let fetchCalls = 0;
globalThis.fetch = async () => {
  fetchCalls += 1;
  return { ok: true, text: async () => '{"ok":true}' };
};
await sync.flushQueue({ force: true });
assert(sync.getPendingCount() === 1 && fetchCalls === 0, "オフライン中に送信してしまいました");
navigator.onLine = true;
await sync.flushQueue({ force: true });
assert(sync.getPendingCount() === 0 && fetchCalls === 1, "オンライン復帰後にキューが空になりません");

process.stdout.write(`中核テスト成功: ${passed}件\n`);
