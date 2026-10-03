// 漢検4級アプリ — スタンプ・称号・分野別バッジの純粋ロジック
export let FIELD_IDS = Object.freeze([
  'yomi', 'doon', 'shikibetsu', 'kousei', 'bushu',
  'taigi', 'okurigana', 'yoji', 'goji', 'kakitori'
]);
let kanjiLimit = 313;

export function configureGamify(profile, fieldIds) {
  kanjiLimit = profile.newKanjiCount;
  FIELD_IDS = Object.freeze([...fieldIds]);
}

export const STAMP_TIERS = Object.freeze({
  bronze: Object.freeze({ id: 'bronze', label: '銅', color: '#b87333', background: '#b87333' }),
  silver: Object.freeze({ id: 'silver', label: '銀', color: '#a8a8a8', background: '#a8a8a8' }),
  gold: Object.freeze({ id: 'gold', label: '金', color: '#d4af37', background: '#d4af37' }),
  rainbow: Object.freeze({
    id: 'rainbow',
    label: '虹',
    color: '#8b5cf6',
    background: 'linear-gradient(135deg, #ef476f, #ffd166, #06d6a0, #118ab2, #8b5cf6)'
  })
});

export const BADGE_LEVELS = Object.freeze({
  none: Object.freeze({ id: 'none', label: '未獲得', rank: 0 }),
  bronze: Object.freeze({ id: 'bronze', label: '銅', rank: 1 }),
  silver: Object.freeze({ id: 'silver', label: '銀', rank: 2 }),
  gold: Object.freeze({ id: 'gold', label: '金', rank: 3 })
});

const DAY_MS = 86400000;
const MAX_REST_TICKETS = 2;

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asLocalDate(value = new Date()) {
  if (value instanceof Date) return new Date(value.getTime());
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day, 12);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export function localDateKey(value = new Date()) {
  const date = asLocalDate(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateSerial(value) {
  const date = asLocalDate(value);
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

function shiftDate(value, amount) {
  const date = asLocalDate(value);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

export function mondayKey(value = new Date()) {
  const date = asLocalDate(value);
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return localDateKey(date);
}

function blankBadges() {
  return Object.fromEntries(FIELD_IDS.map((field) => [field, {
    setsCompleted: 0,
    atLeast80: 0,
    atLeast95: 0,
    level: 'none'
  }]));
}

export function createGamifyState(now = new Date()) {
  return {
    version: 1,
    stamps: {},
    totalStamps: 0,
    streak: { days: 0, best: 0, lastLearningDate: '', brokenOn: '' },
    restTickets: {
      available: 1,
      lastGrantedWeek: mondayKey(now),
      usedDates: []
    },
    titles: { unlockedRanks: [], unlockedAt: {}, currentRank: 0 },
    badges: blankBadges(),
    milestones: { weekly: [], monthlyPerfect: [] }
  };
}

export function normalizeGamifyState(candidate, now = new Date()) {
  const base = createGamifyState(now);
  if (!isObject(candidate)) return base;
  const state = clone(candidate);
  state.version = 1;
  state.stamps = isObject(state.stamps) ? state.stamps : {};
  state.totalStamps = Object.values(state.stamps)
    .reduce((total, stamp) => total + Math.max(1, Number(stamp?.count) || 1), 0);
  state.streak = {
    ...base.streak,
    ...(isObject(state.streak) ? state.streak : {})
  };
  const hasSavedTickets = isObject(state.restTickets);
  const savedTickets = hasSavedTickets ? state.restTickets : {};
  state.restTickets = {
    available: hasSavedTickets
      ? Math.min(MAX_REST_TICKETS, Math.max(0, Number(savedTickets.available) || 0))
      : base.restTickets.available,
    lastGrantedWeek: /^\d{4}-\d{2}-\d{2}$/.test(savedTickets.lastGrantedWeek)
      ? savedTickets.lastGrantedWeek
      : mondayKey(now),
    usedDates: Array.isArray(savedTickets.usedDates)
      ? [...new Set(savedTickets.usedDates.filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)))].sort()
      : []
  };
  const savedTitles = isObject(state.titles) ? state.titles : {};
  const unlockedRanks = Array.isArray(savedTitles.unlockedRanks)
    ? [...new Set(savedTitles.unlockedRanks.map(Number).filter((rank) => Number.isInteger(rank) && rank > 0))].sort((a, b) => a - b)
    : [];
  state.titles = {
    unlockedRanks,
    unlockedAt: isObject(savedTitles.unlockedAt) ? savedTitles.unlockedAt : {},
    currentRank: unlockedRanks.length ? Math.max(...unlockedRanks) : 0
  };
  const savedBadges = isObject(state.badges) ? state.badges : {};
  state.badges = blankBadges();
  for (const field of FIELD_IDS) {
    const saved = isObject(savedBadges[field]) ? savedBadges[field] : {};
    state.badges[field] = {
      setsCompleted: Math.max(0, Number(saved.setsCompleted) || 0),
      atLeast80: Math.max(0, Number(saved.atLeast80) || 0),
      atLeast95: Math.max(0, Number(saved.atLeast95) || 0),
      level: 'none'
    };
    state.badges[field].level = getBadgeLevel(state.badges[field]).id;
  }
  const milestones = isObject(state.milestones) ? state.milestones : {};
  state.milestones = {
    weekly: Array.isArray(milestones.weekly) ? milestones.weekly : [],
    monthlyPerfect: Array.isArray(milestones.monthlyPerfect) ? milestones.monthlyPerfect : []
  };
  state.streak.days = calculateStreakRaw(state, now);
  return state;
}

export function getStampTier(streakDays) {
  const days = Math.max(0, Number(streakDays) || 0);
  if (days >= 14) return STAMP_TIERS.rainbow;
  if (days >= 7) return STAMP_TIERS.gold;
  if (days >= 3) return STAMP_TIERS.silver;
  return STAMP_TIERS.bronze;
}

export function refreshRestTickets(gamifyState, now = new Date()) {
  const state = normalizeGamifyState(gamifyState, now);
  const currentWeek = mondayKey(now);
  const previousWeek = state.restTickets.lastGrantedWeek;
  const elapsedWeeks = Math.floor((dateSerial(currentWeek) - dateSerial(previousWeek)) / 7);
  if (elapsedWeeks > 0) {
    state.restTickets.available = Math.min(MAX_REST_TICKETS, state.restTickets.available + elapsedWeeks);
    state.restTickets.lastGrantedWeek = currentWeek;
  } else if (elapsedWeeks < 0) {
    state.restTickets.lastGrantedWeek = currentWeek;
  }
  return state;
}

function isCovered(state, date) {
  return Boolean(state.stamps[date]) || state.restTickets.usedDates.includes(date);
}

function calculateStreakRaw(state, referenceDate = new Date()) {
  let cursor = localDateKey(referenceDate);
  if (!isCovered(state, cursor)) cursor = shiftDate(cursor, -1);
  let learningDays = 0;
  while (isCovered(state, cursor)) {
    if (state.stamps[cursor]) learningDays += 1;
    cursor = shiftDate(cursor, -1);
  }
  return learningDays;
}

export function getCurrentStreak(gamifyState, referenceDate = new Date()) {
  const state = normalizeGamifyState(gamifyState, referenceDate);
  return calculateStreakRaw(state, referenceDate);
}

function latestCoveredBefore(state, date) {
  const targetSerial = dateSerial(date);
  const dates = [...Object.keys(state.stamps), ...state.restTickets.usedDates]
    .filter((item) => dateSerial(item) < targetSerial)
    .sort((left, right) => dateSerial(right) - dateSerial(left));
  return dates[0] || '';
}

function hasLearningBefore(state, date) {
  const target = dateSerial(date);
  return Object.keys(state.stamps).some((item) => dateSerial(item) < target);
}

function isMonthPerfect(state, date) {
  const target = asLocalDate(date);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  if (target.getDate() !== lastDay) return false;
  for (let day = 1; day <= lastDay; day += 1) {
    const key = localDateKey(new Date(target.getFullYear(), target.getMonth(), day, 12));
    if (!isCovered(state, key)) return false;
  }
  return true;
}

export function useRestTicket(gamifyState, date = new Date(), now = new Date()) {
  const state = refreshRestTickets(gamifyState, now);
  const targetDate = localDateKey(date);
  const today = localDateKey(now);
  const age = dateSerial(today) - dateSerial(targetDate);
  if (age < 0 || age > 1) return { state, used: false, reason: 'date-out-of-range', events: [] };
  if (isCovered(state, targetDate)) return { state, used: false, reason: 'already-covered', events: [] };
  if (state.restTickets.available < 1) return { state, used: false, reason: 'no-ticket', events: [] };
  if (Object.keys(state.stamps).some((item) => dateSerial(item) > dateSerial(targetDate))) {
    return { state, used: false, reason: 'later-learning-exists', events: [] };
  }
  state.restTickets.available -= 1;
  state.restTickets.usedDates.push(targetDate);
  state.restTickets.usedDates.sort();
  state.streak.days = calculateStreakRaw(state, now);
  return {
    state,
    used: true,
    reason: '',
    events: [{ type: 'restTicketUsed', date: targetDate, remaining: state.restTickets.available }]
  };
}

export function awardMissionStamp(gamifyState, mission, now = new Date()) {
  const state = refreshRestTickets(gamifyState, now);
  const date = localDateKey(now);
  const newStepDone = mission?.newStepCompleted === true || mission?.newStepDone === true;
  const reviewsEmpty = mission?.reviewQueueEmpty === true || Number(mission?.dueReviews) === 0;
  if (!newStepDone || !reviewsEmpty) return { state, awarded: false, reason: 'mission-incomplete', stamp: null, events: [] };
  if (state.stamps[date]) return { state, awarded: false, reason: 'already-stamped', stamp: clone(state.stamps[date]), events: [] };

  const usedTicketIndex = state.restTickets.usedDates.indexOf(date);
  const restoredTicket = usedTicketIndex >= 0;
  if (restoredTicket) {
    state.restTickets.usedDates.splice(usedTicketIndex, 1);
    state.restTickets.available = Math.min(MAX_REST_TICKETS, state.restTickets.available + 1);
  }

  const previousCovered = latestCoveredBefore(state, date);
  const recovery = Boolean(previousCovered)
    && dateSerial(date) - dateSerial(previousCovered) === 2
    && hasLearningBefore(state, date);
  state.stamps[date] = {
    date,
    count: recovery ? 2 : 1,
    kind: recovery ? 'recovery' : 'mission',
    awardedAt: asLocalDate(now).toISOString(),
    tier: 'bronze'
  };
  const streakDays = calculateStreakRaw(state, now);
  const tier = getStampTier(streakDays);
  state.stamps[date].tier = tier.id;
  state.totalStamps += state.stamps[date].count;
  state.streak.days = streakDays;
  state.streak.best = Math.max(Number(state.streak.best) || 0, streakDays);
  state.streak.lastLearningDate = date;
  if (recovery) state.streak.brokenOn = shiftDate(date, -1);

  const events = restoredTicket ? [{
    type: 'restTicketRestored',
    date,
    available: state.restTickets.available
  }] : [];
  events.push({
    type: 'stampAwarded',
    date,
    count: state.stamps[date].count,
    recovery,
    streakDays,
    tier
  });
  if (streakDays > 0 && streakDays % 7 === 0 && !state.milestones.weekly.some((item) => item.date === date)) {
    const milestone = { date, streakDays };
    state.milestones.weekly.push(milestone);
    events.push({ type: 'weeklyStampAwarded', ...milestone });
  }
  const month = date.slice(0, 7);
  if (isMonthPerfect(state, now) && !state.milestones.monthlyPerfect.includes(month)) {
    state.milestones.monthlyPerfect.push(month);
    events.push({ type: 'monthlyPerfectAwarded', month });
  }
  return { state, awarded: true, reason: '', stamp: clone(state.stamps[date]), events };
}

export function getBadgeLevel(stats = {}) {
  if ((Number(stats.atLeast95) || 0) >= 3) return BADGE_LEVELS.gold;
  if ((Number(stats.atLeast80) || 0) >= 3) return BADGE_LEVELS.silver;
  if ((Number(stats.setsCompleted) || 0) >= 3) return BADGE_LEVELS.bronze;
  return BADGE_LEVELS.none;
}

export function recordDrillSet(gamifyState, field, result, now = new Date()) {
  const state = normalizeGamifyState(gamifyState, now);
  if (!FIELD_IDS.includes(field)) return { state, recorded: false, reason: 'unknown-field', badge: BADGE_LEVELS.none, events: [] };
  const total = Math.max(0, Number(result?.total ?? result?.count) || 0);
  const correct = Math.min(total, Math.max(0, Number(result?.correct) || 0));
  const explicitAccuracy = Number(result?.accuracy);
  if (total < 1 && !Number.isFinite(explicitAccuracy)) {
    return { state, recorded: false, reason: 'invalid-result', badge: getBadgeLevel(state.badges[field]), events: [] };
  }
  let accuracy = Number.isFinite(explicitAccuracy) ? explicitAccuracy : correct / total;
  if (Number.isFinite(explicitAccuracy) && accuracy > 1) accuracy /= 100;
  accuracy = Math.min(1, Math.max(0, accuracy));
  const stats = state.badges[field];
  const previous = getBadgeLevel(stats);
  stats.setsCompleted += 1;
  if (accuracy >= 0.8) stats.atLeast80 += 1;
  if (accuracy >= 0.95) stats.atLeast95 += 1;
  const badge = getBadgeLevel(stats);
  stats.level = badge.id;
  const promoted = badge.rank > previous.rank;
  const events = promoted ? [{ type: 'badgePromoted', field, previous, badge, at: asLocalDate(now).toISOString() }] : [];
  return { state, recorded: true, reason: '', accuracy, badge, previousBadge: previous, promoted, events };
}

export function countGoldBadges(gamifyState) {
  const state = normalizeGamifyState(gamifyState);
  return FIELD_IDS.filter((field) => getBadgeLevel(state.badges[field]).id === 'gold').length;
}

export function countMasteredKanji(srs = {}, minimumLevel = 5) {
  const count = Object.entries(isObject(srs) ? srs : {})
    .filter(([itemId, item]) => itemId.startsWith('kanji:') && Number(item?.level) >= minimumLevel)
    .length;
  return Math.min(kanjiLimit, count);
}

function mockScores(metrics) {
  return Array.isArray(metrics.mockScores) ? metrics.mockScores.filter((item) => item.complete !== false) : [];
}

function conditionMet(condition, metrics, state) {
  const value = condition?.value;
  const scores = mockScores(metrics);
  const bestScore = Math.max(0, Number(metrics.mockScore) || 0, ...scores.map((item) => Number(item.total ?? item.score) || 0));
  switch (condition?.type) {
    case 'firstLaunch': return metrics.firstLaunch === true || Number(metrics.launchCount) >= Number(value);
    case 'streak': return Math.max(Number(metrics.streak) || 0, Number(state.streak.days) || 0) >= Number(value);
    case 'masteredKanji': return Number(metrics.masteredKanji) >= Number(value);
    case 'retryCount': return Number(metrics.retryCount ?? metrics.retryCompleted) >= Number(value);
    case 'mockCompleted': return Math.max(Number(metrics.mockCompleted) || 0, scores.length) >= Number(value);
    case 'mockScore': return bestScore >= Number(value);
    case 'mockTimeAndScore': {
      const minScore = Number(value?.minScore) || 140;
      const maxSeconds = Number(value?.maxSeconds) || 3000;
      return scores.some((item) => Number(item.total ?? item.score) >= minScore && Number(item.seconds) <= maxSeconds)
        || (Number(metrics.mockScore) >= minScore && Number(metrics.mockSeconds) <= maxSeconds);
    }
    default: return false;
  }
}

export function evaluateTitleUnlocks(gamifyState, titleData, metrics = {}, now = new Date()) {
  const state = normalizeGamifyState(gamifyState, now);
  const titles = Array.isArray(titleData) ? titleData : (titleData?.titles || []);
  const unlocked = [];
  const events = [];
  for (const title of [...titles].sort((left, right) => Number(left.rank) - Number(right.rank))) {
    const rank = Number(title.rank);
    if (!Number.isInteger(rank) || state.titles.unlockedRanks.includes(rank)) continue;
    if (!conditionMet(title.condition, metrics, state)) continue;
    state.titles.unlockedRanks.push(rank);
    state.titles.unlockedAt[String(rank)] = asLocalDate(now).toISOString();
    unlocked.push(clone(title));
    events.push({
      type: 'titleUnlocked',
      eventName: 'k4:title-unlocked',
      title: clone(title),
      srsItem: {
        itemId: `yoji:title:${rank}`,
        word: title.word,
        reading: title.reading,
        options: { level: 0, due: localDateKey(now), source: 'title' }
      }
    });
  }
  state.titles.unlockedRanks.sort((a, b) => a - b);
  state.titles.currentRank = state.titles.unlockedRanks.length ? Math.max(...state.titles.unlockedRanks) : 0;
  return { state, unlockedTitles: unlocked, events };
}

export function initializeGamify(candidate, options = {}) {
  const now = options.now || new Date();
  const firstLaunch = !isObject(candidate) || Number(candidate.version) !== 1;
  const state = refreshRestTickets(candidate, now);
  return evaluateTitleUnlocks(state, options.titles || [], {
    ...(options.metrics || {}),
    firstLaunch: options.metrics?.firstLaunch ?? firstLaunch
  }, now);
}

export function dispatchGamifyEvents(events, target = globalThis) {
  if (!target?.dispatchEvent || typeof CustomEvent !== 'function') return 0;
  let dispatched = 0;
  for (const event of events || []) {
    if (!event.eventName) continue;
    target.dispatchEvent(new CustomEvent(event.eventName, { detail: clone(event) }));
    dispatched += 1;
  }
  return dispatched;
}
