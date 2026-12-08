// 漢検4級アプリ — GAS連携とオフライン送信キュー
import { loadConfig, loadKanji, loadQuestions, loadTitles } from './data.js';
import { loadState, updateState } from './store.js';
import { FIELD_DEFINITIONS } from './scoring.js';

let QUEUE_KEY = 'k4_sendQueue';
let syncGrade = 4;
const BACKOFF = [60000, 300000, 1800000, 7200000, 86400000];
let flushPromise = null;
let initialized = false;

export function configureSyncForGrade(grade) {
  syncGrade = Number(grade);
  QUEUE_KEY = `k${syncGrade}_sendQueue`;
}

function safeQueue() {
  try {
    const value = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch (_error) {
    return [];
  }
}

function saveQueue(queue) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    window.dispatchEvent(new CustomEvent('k4:sync-status', { detail: { pending: queue.length } }));
    return true;
  } catch (_error) {
    return false;
  }
}

function queueId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `k4-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function localDateText(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function previousDateText() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return localDateText(date);
}

function sessionDate(session) {
  const date = new Date(session.at || 0);
  return Number.isNaN(date.getTime()) ? '' : localDateText(date);
}

function fieldProgress(sessions) {
  const byField = {};
  FIELD_DEFINITIONS.forEach((field) => {
    const matching = sessions.filter((session) => session.field === field.id);
    const count = matching.reduce((sum, session) => sum + (Number(session.count) || 0), 0);
    const correct = matching.reduce((sum, session) => sum + (Number(session.correct) || 0), 0);
    byField[field.id] = count ? Number((correct / count).toFixed(3)) : 0;
  });
  return byField;
}

function dailySummary(state, date) {
  const sessions = (state.stats.sessions || []).filter((session) => sessionDate(session) === date);
  return {
    date,
    studyMinutes: Math.round(sessions.reduce((sum, session) => sum + (Number(session.seconds) || 0), 0) / 60),
    newKanji: sessions.filter((session) => session.type === 'step').reduce((sum, session) => sum + (Number(session.count) || 0), 0),
    reviewCount: sessions.filter((session) => ['review', 'retry24', 'focus'].includes(session.type)).reduce((sum, session) => sum + (Number(session.count) || 0), 0),
    correct: sessions.reduce((sum, session) => sum + (Number(session.correct) || 0), 0),
    wrong: sessions.reduce((sum, session) => sum + (Number(session.wrong) || 0), 0)
  };
}

function currentTitle(state, titles) {
  const rank = Number(state.gamify?.titles?.currentRank) || 0;
  return titles.find((title) => Number(title.rank) === rank)?.word || '初志貫徹';
}

function stampCount(state) {
  const stamps = state.gamify?.stamps;
  if (Array.isArray(stamps)) return stamps.reduce((sum, stamp) => sum + (Number(stamp.count) || 1), 0);
  if (stamps && typeof stamps === 'object') return Object.values(stamps).reduce((sum, value) => sum + (Number(value?.count ?? value) || 0), 0);
  return Number(stamps) || 0;
}

function goldBadgeCount(state) {
  const badges = state.gamify?.badges || state.badges || {};
  if (Number.isFinite(Number(badges))) return Number(badges);
  return Object.values(badges).filter((badge) => badge === 'gold' || badge?.level === 'gold').length;
}

async function weakItems(state) {
  const [kanji, ...questionPools] = await Promise.all([
    loadKanji(),
    ...FIELD_DEFINITIONS.map((field) => loadQuestions(field.id).catch(() => []))
  ]);
  const questionMap = new Map(questionPools.flat().map((question) => [question.id, question]));
  const kanjiMap = new Map(kanji.map((item) => [item.char, item]));
  return Object.entries(state.srs || {})
    .filter(([, item]) => Number(item?.wrong) > 0)
    .map(([itemId, item]) => {
      let char = item.char || '';
      let field = item.field || '';
      if (itemId.startsWith('kanji:')) {
        char = itemId.slice(6);
        field = field || 'kakitori';
        if (!kanjiMap.has(char)) char = '';
      }
      if (itemId.startsWith('question:')) {
        const question = questionMap.get(itemId.slice(9));
        char = char || question?.targetChar || question?.answerChar || '';
        field = field || question?.field || '';
      }
      return {
        char: String(char || itemId).slice(0, 40),
        field: field || 'other',
        wrong: Number(item.wrong) || 0,
        lastWrong: String(item.lastAnsweredAt || localDateText()).slice(0, 10),
        level: Number(item.level) || 0
      };
    })
    .sort((left, right) => right.wrong - left.wrong)
    .slice(0, 30);
}

export async function getSyncSettings() {
  let defaults = { gasUrl: '', syncToken: '' };
  try { defaults = { ...defaults, ...(await loadConfig()) }; } catch (_error) { /* 設定ファイルがなくても学習は続ける */ }
  const state = loadState();
  const customized = state.sync?.customized === true;
  return {
    gasUrl: String(customized ? state.sync?.gasUrl || '' : defaults.gasUrl || '').trim(),
    syncToken: String(customized ? state.sync?.syncToken || '' : defaults.syncToken || '').trim()
  };
}

export async function buildPayload(options = {}) {
  const state = loadState();
  const settings = await getSyncSettings();
  const sessions = Array.isArray(state.stats.sessions) ? state.stats.sessions : [];
  const date = options.date || localDateText();
  const masteredKanji = Object.entries(state.srs || {}).filter(([id, item]) => id.startsWith('kanji:') && Number(item.level) >= 5).length;
  const titles = await loadTitles().catch(() => []);
  return {
    token: settings.syncToken,
    grade: syncGrade,
    daily: dailySummary(state, date),
    progress: { masteredKanji, byField: fieldProgress(sessions) },
    gamify: { streak: Number(state.streak?.days) || 0, title: currentTitle(state, titles), stamps: stampCount(state), badges: goldBadgeCount(state) },
    sessions: options.sessions || [],
    mock: options.mock || null,
    weakItems: await weakItems(state)
  };
}

export function getPendingCount() {
  return safeQueue().length;
}

export function clearSyncQueue() {
  saveQueue([]);
}

export function enqueuePayload(payload, autoFlush = true) {
  const queue = safeQueue();
  queue.push({ id: queueId(), payload, attempts: 0, nextAttemptAt: 0, createdAt: Date.now() });
  saveQueue(queue);
  if (autoFlush) setTimeout(() => flushQueue(), 0);
  return queue.length;
}

async function sendEntry(entry, settings) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeout = setTimeout(() => { if (controller) controller.abort(); }, 15000);
  try {
    const response = await fetch(settings.gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...entry.payload, token: settings.syncToken }),
      signal: controller ? controller.signal : undefined
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    let result;
    try { result = JSON.parse(text); } catch (_error) { throw new Error('GASから正しい応答がありません'); }
    if (!result || result.ok !== true) throw new Error(result?.error || '同期に失敗しました');
  } finally {
    clearTimeout(timeout);
  }
}

export function flushQueue(options = {}) {
  if (flushPromise) return flushPromise;
  flushPromise = (async () => {
    const settings = await getSyncSettings();
    if (!settings.gasUrl || !settings.syncToken || !navigator.onLine) return { sent: 0, pending: getPendingCount(), disabled: !settings.gasUrl };
    let sent = 0;
    const entries = [...safeQueue()];
    for (const entry of entries) {
      if (!options.force && Number(entry.nextAttemptAt) > Date.now()) continue;
      try {
        await sendEntry(entry, settings);
        saveQueue(safeQueue().filter((item) => item.id !== entry.id));
        sent += 1;
        updateState((state) => {
          state.sync = state.sync || {};
          state.sync.lastSyncAt = new Date().toISOString();
          return state;
        });
      } catch (_error) {
        const queue = safeQueue();
        const failed = queue.find((item) => item.id === entry.id);
        if (failed) {
          failed.attempts = (Number(failed.attempts) || 0) + 1;
          failed.nextAttemptAt = Date.now() + BACKOFF[Math.min(failed.attempts - 1, BACKOFF.length - 1)];
          saveQueue(queue);
        }
      }
    }
    return { sent, pending: getPendingCount(), disabled: false };
  })().finally(() => { flushPromise = null; });
  return flushPromise;
}

export async function testConnection(gasUrl, syncToken) {
  if (!gasUrl || !syncToken) throw new Error('URLとトークンを入力してください');
  const separator = gasUrl.includes('?') ? '&' : '?';
  const response = await fetch(`${gasUrl}${separator}token=${encodeURIComponent(syncToken)}&_=${Date.now()}`, { method: 'GET', cache: 'no-store' });
  if (!response.ok) throw new Error(`接続できませんでした（${response.status}）`);
  const result = await response.json();
  if (!result || result.ok !== true) throw new Error(result?.error || 'トークンまたはデプロイ設定を確認してください');
  return result.summary;
}

export async function syncAllNow() {
  const settings = await getSyncSettings();
  if (!settings.gasUrl || !settings.syncToken) return { sent: 0, pending: getPendingCount(), disabled: true };
  const state = loadState();
  const latestMock = state.mockScores.length ? state.mockScores[state.mockScores.length - 1] : null;
  const payload = await buildPayload({ sessions: (state.stats.sessions || []).slice(-100), mock: latestMock });
  enqueuePayload(payload, false);
  return flushQueue({ force: true });
}

async function queueDailyIfNeeded() {
  const settings = await getSyncSettings();
  if (!settings.gasUrl || !settings.syncToken) return;
  const yesterday = previousDateText();
  const state = loadState();
  if (state.sync?.lastDailyFinalized === yesterday) return;
  enqueuePayload(await buildPayload({ date: yesterday }), false);
  updateState((current) => {
    current.sync = current.sync || {};
    current.sync.lastDailyFinalized = yesterday;
    return current;
  });
}

export async function initSync() {
  if (!initialized) {
    initialized = true;
    window.addEventListener('online', () => flushQueue());
    window.addEventListener('k4:session-complete', async (event) => {
      const settings = await getSyncSettings();
      if (!settings.gasUrl || !settings.syncToken) return;
      const payload = await buildPayload({ sessions: event.detail ? [event.detail] : [] });
      enqueuePayload(payload);
    });
    window.addEventListener('k4:mock-complete', async (event) => {
      const settings = await getSyncSettings();
      if (!settings.gasUrl || !settings.syncToken) return;
      const detail = event.detail || {};
      const payload = await buildPayload({ mock: { date: detail.date, total: detail.score?.total || 0,
        byField: detail.score?.byField || {}, complete: detail.score?.complete !== false,
        possible: detail.score?.possible, availablePoints: detail.score?.availablePoints } });
      enqueuePayload(payload);
    });
  }
  await queueDailyIfNeeded();
  return flushQueue();
}
