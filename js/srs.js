// 漢検4級アプリ — 段階式の間隔反復ロジック
import { loadState, updateState } from './store.js';

export const SRS_INTERVALS = Object.freeze([0, 1, 2, 4, 7, 15, 30]);
export let DAILY_REVIEW_LIMIT = 60;

export function configureSrsLimit(limit) {
  DAILY_REVIEW_LIMIT = Math.max(1, Math.min(60, Number(limit) || 60));
}

function localDateText(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(date, amount) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + amount);
  return result;
}

export function normalizeRating(rating) {
  const aliases = { perfect: 'good', close: 'again', miss: 'wrong', '○': 'good', '△': 'again', '×': 'wrong' };
  return aliases[rating] || rating;
}

export function calculateNext(item = {}, rating, answeredAt = new Date()) {
  const normalized = normalizeRating(rating);
  const currentLevel = Math.min(6, Math.max(0, Number(item.level) || 0));
  let level = currentLevel;
  let intervalDays = 1;

  if (normalized === 'good') {
    level = Math.min(6, currentLevel + 1);
    intervalDays = SRS_INTERVALS[level];
  } else if (normalized === 'again') {
    intervalDays = 1;
  } else {
    level = 0;
    intervalDays = 0;
  }

  return {
    ...item,
    level,
    due: localDateText(addDays(answeredAt, intervalDays)),
    wrong: (Number(item.wrong) || 0) + (normalized === 'wrong' ? 1 : 0),
    seen: (Number(item.seen) || 0) + 1,
    lastRating: normalized,
    lastAnsweredAt: answeredAt.toISOString()
  };
}

export function recordSrsResult(itemId, rating, answeredAt = new Date()) {
  let saved;
  updateState((state) => {
    const current = state.srs[itemId] || { level: 0, due: localDateText(answeredAt), wrong: 0, seen: 0 };
    saved = calculateNext(current, rating, answeredAt);
    state.srs[itemId] = saved;
    return state;
  });
  return saved;
}

export function addToSrs(itemId, options = {}) {
  updateState((state) => {
    if (!state.srs[itemId]) {
      state.srs[itemId] = {
        level: Number(options.level) || 0,
        due: options.due || localDateText(),
        wrong: Number(options.wrong) || 0,
        seen: Number(options.seen) || 0,
        source: options.source || 'study'
      };
    }
    return state;
  });
}

export function getDueItems(date = new Date(), state = loadState(), { excludeIds = [] } = {}) {
  const cutoff = localDateText(date);
  const excluded = new Set(excludeIds);
  return Object.entries(state.srs)
    // 保留中の項目で上限が埋まり、その後の復習が隠れないよう先に除外する。
    .filter(([itemId, item]) => !excluded.has(itemId) && item && item.due && item.due <= cutoff)
    .sort((left, right) => {
      const dueOrder = left[1].due.localeCompare(right[1].due);
      if (dueOrder !== 0) return dueOrder;
      return (Number(right[1].wrong) || 0) - (Number(left[1].wrong) || 0);
    })
    .slice(0, DAILY_REVIEW_LIMIT)
    .map(([itemId, item]) => ({ itemId, ...item }));
}

export function isMastered(item) {
  return Boolean(item) && Number(item.level) >= 5;
}
