// 漢検4級アプリ — ゲーミフィケーションを学習状態へ接続する
import { loadTitles } from './data.js';
import {
  awardMissionStamp,
  countGoldBadges,
  countMasteredKanji,
  evaluateTitleUnlocks,
  initializeGamify,
  localDateKey,
  normalizeGamifyState,
  recordDrillSet,
  refreshRestTickets,
  useRestTicket
} from './gamify.js';
import { getDueRetries, getRequireRelearnItems } from './retry24.js';
import { addToSrs, getDueItems } from './srs.js';
import { loadState, updateState } from './store.js';
import { getGradeProfile } from './grade-runtime.js';

function titleMetrics(state) {
  return {
    firstLaunch: Number(state.stats?.launchCount) <= 1,
    launchCount: Number(state.stats?.launchCount) || 1,
    streak: Number(state.gamify?.streak?.days) || Number(state.streak?.days) || 0,
    masteredKanji: countMasteredKanji(state.srs),
    retryCount: Number(state.gamify?.retryCompleted) || 0,
    mockCompleted: Array.isArray(state.mockScores) ? state.mockScores.filter((score) => score.complete !== false).length : 0,
    mockScores: Array.isArray(state.mockScores) ? state.mockScores : []
  };
}

function pendingFromEvents(events) {
  return (events || []).map((event) => {
    if (event.type === 'titleUnlocked') return { type: 'title', title: event.title, at: Date.now() };
    if (event.type === 'stampAwarded') return { type: 'stamp', stamp: { date: event.date, count: event.count, recovery: event.recovery, tier: event.tier }, at: Date.now() };
    if (event.type === 'weeklyStampAwarded') return { type: 'weekly', data: event, at: Date.now() };
    if (event.type === 'monthlyPerfectAwarded') return { type: 'monthly', data: event, at: Date.now() };
    if (event.type === 'badgePromoted') return { type: 'badge', data: event, at: Date.now() };
    return null;
  }).filter(Boolean);
}

function saveGamifyResult(state, gamifyState, events = []) {
  const pending = [...(Array.isArray(gamifyState.pendingCelebrations) ? gamifyState.pendingCelebrations : []), ...pendingFromEvents(events)];
  gamifyState.pendingCelebrations = pending.slice(-20);
  state.gamify = gamifyState;
  state.streak = {
    last: gamifyState.streak.lastLearningDate || state.streak?.last || '',
    days: Number(gamifyState.streak.days) || 0
  };
  state.stats.masteredKanji = countMasteredKanji(state.srs);
  return state;
}

function addUnlockedTitlesToSrs(events) {
  if (!getGradeProfile().injectTitlesIntoSrs) return;
  (events || []).filter((event) => event.type === 'titleUnlocked').forEach((event) => {
    addToSrs(`title:${event.title.word}`, { level: 0, source: 'title' });
  });
}

async function applyTitles(state, gamifyState, initial = false) {
  const titles = await loadTitles();
  return initial
    ? initializeGamify(gamifyState, { titles, metrics: titleMetrics(state) })
    : evaluateTitleUnlocks(gamifyState, titles, titleMetrics(state));
}

export async function initializeGamification() {
  let snapshot = loadState();
  updateState((state) => {
    state.stats.launchCount = (Number(state.stats.launchCount) || 0) + 1;
    snapshot = state;
    return state;
  });
  const titleResult = await applyTitles(snapshot, snapshot.gamify, true);
  updateState((state) => saveGamifyResult(state, titleResult.state, titleResult.events));
  addUnlockedTitlesToSrs(titleResult.events);
  return titleResult;
}

export async function refreshGamification(options = {}) {
  const snapshot = loadState();
  let gamifyState = refreshRestTickets(snapshot.gamify);
  let events = [];
  let stampResult = null;
  if (options.checkMission) {
    const requireRelearn = getRequireRelearnItems(snapshot);
    const blockedIds = new Set([...(snapshot.retryQueue || []).map((item) => item.itemId), ...requireRelearn.map((item) => item.itemId)]);
    const dueRegular = getDueItems(new Date(), snapshot, { excludeIds: blockedIds });
    const dueRetry = getDueRetries(Date.now(), snapshot);
    const todayLearning = snapshot.learning?.today || {};
    stampResult = awardMissionStamp(gamifyState, {
      newStepCompleted: todayLearning.date === localDateKey() && todayLearning.newStepDone === true,
      reviewQueueEmpty: dueRegular.length + dueRetry.length + requireRelearn.length === 0
    });
    gamifyState = stampResult.state;
    events.push(...stampResult.events);
  }
  const titleResult = await applyTitles({ ...snapshot, gamify: gamifyState }, gamifyState);
  gamifyState = titleResult.state;
  events.push(...titleResult.events);
  updateState((state) => saveGamifyResult(state, gamifyState, events));
  addUnlockedTitlesToSrs(titleResult.events);
  return { state: gamifyState, events, stampResult };
}

export async function recordDrillAchievement(field, summary) {
  const snapshot = loadState();
  const badgeResult = recordDrillSet(snapshot.gamify, field, summary);
  const titleResult = await applyTitles({ ...snapshot, gamify: badgeResult.state }, badgeResult.state);
  const events = [...badgeResult.events, ...titleResult.events];
  updateState((state) => saveGamifyResult(state, titleResult.state, events));
  addUnlockedTitlesToSrs(titleResult.events);
  return { badgeResult, titleResult, events };
}

export async function recordRetryPractice(count) {
  updateState((state) => {
    const gamify = normalizeGamifyState(state.gamify);
    gamify.retryCompleted = (Number(gamify.retryCompleted) || 0) + Math.max(0, Number(count) || 0);
    state.gamify = gamify;
    return state;
  });
  return refreshGamification({ checkMission: true });
}

export function useYesterdayRestTicket() {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  let result;
  updateState((state) => {
    result = useRestTicket(state.gamify, yesterday);
    return saveGamifyResult(state, result.state, result.events);
  });
  return result;
}

export function getGamifySummary(state = loadState()) {
  const gamify = normalizeGamifyState(state.gamify);
  return {
    gamify,
    streak: gamify.streak.days,
    masteredKanji: countMasteredKanji(state.srs),
    goldBadges: countGoldBadges(gamify)
  };
}

export function takePendingCelebrations() {
  let pending = [];
  updateState((state) => {
    const gamify = normalizeGamifyState(state.gamify);
    pending = Array.isArray(gamify.pendingCelebrations) ? gamify.pendingCelebrations : [];
    gamify.pendingCelebrations = [];
    state.gamify = gamify;
    return state;
  });
  return pending;
}
