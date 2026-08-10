// 漢検4級アプリ — 誤答を正確に24時間後へ回す専用リトライトラック
import { loadState, updateState } from './store.js';
import { recordSrsResult } from './srs.js';

export const RETRY_DELAY_MS = 86_400_000;
export const MAX_RETRY_TRIES = 3;

function text(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function timestamp(value, fallback = NaN) {
  const source = value instanceof Date ? value.getTime()
    : typeof value === 'number' ? value : NaN;
  return Number.isFinite(source) && source >= 0 ? Math.trunc(source) : fallback;
}

function tries(value) {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) ? Math.max(0, Math.min(MAX_RETRY_TRIES, number)) : 0;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function compareQueue(left, right) {
  return left.dueAt - right.dueAt
    || left.createdAt - right.createdAt
    || left.itemId.localeCompare(right.itemId);
}

function compareRelearn(left, right) {
  return left.failedAt - right.failedAt
    || left.createdAt - right.createdAt
    || left.itemId.localeCompare(right.itemId);
}

/** 壊れた値を除外し、単一のリトライ項目へ正規化する純粋関数。 */
export function normalizeRetryEntry(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const itemId = text(value.itemId, 200);
  const dueAt = timestamp(value.dueAt);
  if (!itemId || !Number.isFinite(dueAt)) return null;
  const createdAt = timestamp(value.createdAt, Math.max(0, dueAt - RETRY_DELAY_MS));
  const lastWrongAt = timestamp(value.lastWrongAt, Math.max(0, dueAt - RETRY_DELAY_MS));
  return {
    itemId,
    field: text(value.field, 80),
    dueAt,
    tries: tries(value.tries),
    createdAt,
    lastWrongAt
  };
}

/** 重複itemIdもまとめ、期限順が常に安定するキューを返す純粋関数。 */
export function normalizeRetryQueue(queue) {
  if (!Array.isArray(queue)) return [];
  const byId = new Map();
  queue.forEach((raw) => {
    const item = normalizeRetryEntry(raw);
    if (!item) return;
    const previous = byId.get(item.itemId);
    if (!previous) {
      byId.set(item.itemId, item);
      return;
    }
    const latest = item.lastWrongAt >= previous.lastWrongAt ? item : previous;
    byId.set(item.itemId, {
      ...latest,
      field: latest.field || previous.field || item.field,
      dueAt: Math.max(previous.dueAt, item.dueAt),
      tries: Math.max(previous.tries, item.tries),
      createdAt: Math.min(previous.createdAt, item.createdAt),
      lastWrongAt: Math.max(previous.lastWrongAt, item.lastWrongAt)
    });
  });
  return [...byId.values()].sort(compareQueue);
}

/** 要注意リストの壊れた値と重複を修復する純粋関数。 */
export function normalizeRelearnList(list) {
  if (!Array.isArray(list)) return [];
  const byId = new Map();
  list.forEach((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const itemId = text(raw.itemId, 200);
    if (!itemId) return;
    const failedAt = timestamp(raw.failedAt, timestamp(raw.lastWrongAt, 0));
    const createdAt = timestamp(raw.createdAt, failedAt);
    const item = {
      itemId,
      field: text(raw.field, 80),
      tries: Math.max(MAX_RETRY_TRIES, tries(raw.tries)),
      requireRelearn: true,
      failedAt,
      createdAt,
      lastWrongAt: timestamp(raw.lastWrongAt, failedAt)
    };
    const previous = byId.get(itemId);
    if (!previous || item.failedAt >= previous.failedAt) byId.set(itemId, item);
  });
  return [...byId.values()].sort(compareRelearn);
}

/** retryQueueと要注意リストをまとめて修復する純粋関数。 */
export function normalizeRetryState(state = {}) {
  const retryQueue = [];
  const requireRelearn = normalizeRelearnList(state && state.requireRelearn);
  const relearnIds = new Set(requireRelearn.map((item) => item.itemId));
  normalizeRetryQueue(state && state.retryQueue).forEach((item) => {
    if (item.tries >= MAX_RETRY_TRIES) {
      if (!relearnIds.has(item.itemId)) {
        requireRelearn.push({
          ...item,
          tries: MAX_RETRY_TRIES,
          requireRelearn: true,
          failedAt: item.lastWrongAt
        });
        relearnIds.add(item.itemId);
      }
    } else if (!relearnIds.has(item.itemId)) {
      retryQueue.push(item);
    }
  });
  return {
    retryQueue: retryQueue.sort(compareQueue),
    requireRelearn: requireRelearn.sort(compareRelearn)
  };
}

/** 同一itemIdの新しい誤答を既存キューへ統合する純粋関数。 */
export function mergeRetry(queue, itemId, field = '', wrongAt = Date.now()) {
  const id = text(itemId, 200);
  const at = timestamp(wrongAt);
  if (!id || !Number.isFinite(at)) return normalizeRetryQueue(queue);
  const normalized = normalizeRetryQueue(queue);
  const previous = normalized.find((item) => item.itemId === id);
  const lastWrongAt = previous ? Math.max(previous.lastWrongAt, at) : at;
  const next = {
    itemId: id,
    field: text(field, 80) || (previous ? previous.field : ''),
    dueAt: lastWrongAt + RETRY_DELAY_MS,
    tries: previous ? previous.tries : 0,
    createdAt: previous ? previous.createdAt : at,
    lastWrongAt
  };
  return normalizeRetryQueue(normalized.filter((item) => item.itemId !== id).concat(next));
}

/** 指定時刻までに期限が来た項目だけを安定順で返す純粋関数。 */
export function selectDueRetries(queue, now = Date.now()) {
  const cutoff = timestamp(now, Date.now());
  return normalizeRetryQueue(queue).filter((item) => item.dueAt <= cutoff);
}

export function normalizeRetryAnswer(value) {
  if (value === true || value === 'correct' || value === 'good' || value === '○') return true;
  if (value === false || value === 'incorrect' || value === 'wrong' || value === '×') return false;
  return null;
}

/** 正誤によるキュー遷移を計算し、ストレージへ触れずに結果を返す。 */
export function transitionRetry(queue, relearnList, itemId, correct, answeredAt = Date.now()) {
  const id = text(itemId, 200);
  const at = timestamp(answeredAt);
  const normalized = normalizeRetryState({ retryQueue: queue, requireRelearn: relearnList });
  const current = normalized.retryQueue.find((item) => item.itemId === id);
  const answer = normalizeRetryAnswer(correct);
  if (!id || !Number.isFinite(at) || !current || answer === null) {
    return { status: 'not-found', retryQueue: normalized.retryQueue, requireRelearn: normalized.requireRelearn };
  }

  const retryQueue = normalized.retryQueue.filter((item) => item.itemId !== id);
  if (answer) {
    return { status: 'correct', item: current, retryQueue, requireRelearn: normalized.requireRelearn };
  }

  const nextTries = current.tries + 1;
  if (nextTries >= MAX_RETRY_TRIES) {
    const warning = {
      ...current,
      tries: MAX_RETRY_TRIES,
      requireRelearn: true,
      failedAt: at,
      lastWrongAt: at
    };
    return {
      status: 'require-relearn',
      item: warning,
      retryQueue,
      requireRelearn: normalizeRelearnList(normalized.requireRelearn
        .filter((item) => item.itemId !== id).concat(warning))
    };
  }

  const retry = {
    ...current,
    dueAt: at + RETRY_DELAY_MS,
    tries: nextTries,
    lastWrongAt: at
  };
  return {
    status: 'retry',
    item: retry,
    retryQueue: normalizeRetryQueue(retryQueue.concat(retry)),
    requireRelearn: normalized.requireRelearn
  };
}

function writeRetryState(state, normalized) {
  state.retryQueue = normalized.retryQueue;
  state.requireRelearn = normalized.requireRelearn;
  return state;
}

/** 通常の誤答を登録する。同一項目は最新の誤答時刻を基準に統合する。 */
export function registerRetry(itemId, field = '', wrongAt = Date.now()) {
  const id = text(itemId, 200);
  const at = timestamp(wrongAt);
  if (!id || !Number.isFinite(at)) return null;
  let saved = null;
  updateState((state) => {
    const normalized = normalizeRetryState(state);
    const warning = normalized.requireRelearn.find((item) => item.itemId === id);
    if (warning && at <= warning.failedAt) {
      saved = null;
      return writeRetryState(state, normalized);
    }
    normalized.requireRelearn = normalized.requireRelearn.filter((item) => item.itemId !== id);
    normalized.retryQueue = mergeRetry(normalized.retryQueue, id, field, at);
    saved = normalized.retryQueue.find((item) => item.itemId === id) || null;
    return writeRetryState(state, normalized);
  });
  return saved ? clone(saved) : null;
}

/** localStorage上で期限到来済みの24時間リトライを返す。 */
export function getDueRetries(now = Date.now(), state = loadState()) {
  return selectDueRetries(normalizeRetryState(state).retryQueue, now).map(clone);
}

/** 24時間リトライの結果を保存し、正解時だけ通常SRSへ合流する。 */
export function recordRetryResult(itemId, correct, answeredAt = Date.now()) {
  const at = timestamp(answeredAt);
  if (!Number.isFinite(at)) return { status: 'not-found', retryQueue: [], requireRelearn: [] };
  let result;
  updateState((state) => {
    const normalized = normalizeRetryState(state);
    result = transitionRetry(normalized.retryQueue, normalized.requireRelearn, itemId, correct, at);
    if (result.status === 'correct') {
      const currentSrs = state.srs[result.item.itemId] || {};
      state.srs[result.item.itemId] = { ...currentSrs, level: 0, source: 'retry24' };
    }
    return writeRetryState(state, result);
  });
  if (result.status === 'correct') {
    result.srs = recordSrsResult(result.item.itemId, 'good', new Date(at));
  }
  return clone(result);
}

export function markRetryCorrect(itemId, answeredAt = Date.now()) {
  return recordRetryResult(itemId, true, answeredAt);
}

export function markRetryWrong(itemId, answeredAt = Date.now()) {
  return recordRetryResult(itemId, false, answeredAt);
}

export function getRequireRelearnItems(state = loadState()) {
  return normalizeRetryState(state).requireRelearn.map(clone);
}

/** 次のステップへ再導入する要注意項目を取り出し、リストから消費する。 */
export function takeRequireRelearnItems(limit = 1) {
  const count = Math.max(0, Math.min(60, Math.trunc(Number(limit)) || 0));
  if (!count) return [];
  let taken = [];
  updateState((state) => {
    const normalized = normalizeRetryState(state);
    taken = normalized.requireRelearn.slice(0, count);
    normalized.requireRelearn = normalized.requireRelearn.slice(count);
    return writeRetryState(state, normalized);
  });
  return taken.map(clone);
}

export function markRelearnIntroduced(itemId) {
  const id = text(itemId, 200);
  if (!id) return null;
  let removed = null;
  updateState((state) => {
    const normalized = normalizeRetryState(state);
    removed = normalized.requireRelearn.find((item) => item.itemId === id) || null;
    normalized.requireRelearn = normalized.requireRelearn.filter((item) => item.itemId !== id);
    return writeRetryState(state, normalized);
  });
  return removed ? clone(removed) : null;
}

export const getAttentionList = getRequireRelearnItems;
export const resolveRetry = recordRetryResult;
