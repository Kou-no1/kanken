// 漢検4級アプリ — localStorageの安全な読み書きと進捗モデル
let STORAGE_KEY = 'kanken4_progress_v2';
let activeGrade = 4;
let dailyOptions = [4, 8, 12];
let defaultDailyCount = 8;

const DEFAULT_STATE = Object.freeze({
  version: 3,
  examDate: '',
  dailyNewCount: 8,
  srs: {},
  retryQueue: [],
  requireRelearn: [],
  mockScores: [],
  streak: { last: '', days: 0 },
  learning: {
    completedSteps: 0,
    completedStepIds: [],
    today: {}
  },
  diagnostic: {
    cursor: 0,
    known: [],
    holes: [],
    correctAnswers: [],
    wrongAnswers: [],
    runElapsedMs: 0,
    runStartKnownCount: 0,
    runStartHoleCount: 0,
    runStartCorrectCount: 0,
    runStartWrongCount: 0,
    runs: 0,
    firstRunCompleted: false,
    completed: false,
    lastRunAt: ''
  },
  gamify: {
    stamps: {},
    unlockedTitles: [],
    currentTitle: '',
    restTickets: 0,
    badges: {},
    drillHistory: {}
  },
  settings: {
    soundEnabled: true,
    notificationsEnabled: false
  },
  sync: {
    gasUrl: '',
    syncToken: '',
    customized: false,
    lastSyncAt: '',
    lastDailyFinalized: ''
  },
  stats: {
    masteredKanji: 0,
    totalStudySeconds: 0,
    sessions: []
  }
});

const listeners = new Set();

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function mergeDefaults(defaults, saved) {
  if (!isPlainObject(defaults) || !isPlainObject(saved)) return saved ?? clone(defaults);
  const merged = clone(defaults);
  Object.keys(saved).forEach((key) => {
    if (key==='__proto__'||key==='constructor'||key==='prototype') return;
    merged[key] = isPlainObject(defaults[key]) && isPlainObject(saved[key])
      ? mergeDefaults(defaults[key], saved[key])
      : saved[key];
  });
  return merged;
}

function normalizeState(candidate) {
  const savedVersion = Number(candidate?.version) || 0;
  const savedDiagnostic = isPlainObject(candidate?.diagnostic) ? candidate.diagnostic : null;
  const state = mergeDefaults({ ...DEFAULT_STATE, dailyNewCount: defaultDailyCount }, isPlainObject(candidate) ? candidate : {});
  state.grade = activeGrade;
  state.version = DEFAULT_STATE.version;
  if (savedVersion > 0 && savedVersion < 3 && state.examDate === '2026-10-18') {
    state.examDate = DEFAULT_STATE.examDate;
  }
  state.dailyNewCount = dailyOptions.includes(Number(state.dailyNewCount))
    ? Number(state.dailyNewCount)
    : defaultDailyCount;
  if (state.examDate && !/^\d{4}-\d{2}-\d{2}$/.test(state.examDate)) state.examDate = DEFAULT_STATE.examDate;
  if (!Array.isArray(state.mockScores)) state.mockScores = [];
  if (!Array.isArray(state.retryQueue)) state.retryQueue = [];
  if (!Array.isArray(state.requireRelearn)) state.requireRelearn = [];
  if (!isPlainObject(state.srs)) state.srs = {};
  if (!isPlainObject(state.diagnostic)) state.diagnostic = clone(DEFAULT_STATE.diagnostic);
  if (!Array.isArray(state.diagnostic.known)) state.diagnostic.known = [];
  if (!Array.isArray(state.diagnostic.holes)) state.diagnostic.holes = [];
  if (!Array.isArray(savedDiagnostic?.correctAnswers)) state.diagnostic.correctAnswers = [...state.diagnostic.known];
  if (!Array.isArray(savedDiagnostic?.wrongAnswers)) state.diagnostic.wrongAnswers = [...state.diagnostic.holes];
  if (!Object.prototype.hasOwnProperty.call(savedDiagnostic || {}, 'runStartCorrectCount')) {
    state.diagnostic.runStartCorrectCount = Number(state.diagnostic.runStartKnownCount) || 0;
  }
  if (!Object.prototype.hasOwnProperty.call(savedDiagnostic || {}, 'runStartWrongCount')) {
    state.diagnostic.runStartWrongCount = Number(state.diagnostic.runStartHoleCount) || 0;
  }
  return state;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return normalizeState(raw ? JSON.parse(raw) : {});
  } catch (_error) {
    return normalizeState({});
  }
}

export function saveState(nextState) {
  if (nextState?.grade && Number(nextState.grade) !== activeGrade) return false;
  const normalized = normalizeState(nextState);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch (_error) {
    return false;
  }
  listeners.forEach((listener) => listener(clone(normalized)));
  return true;
}

export function updateState(updater) {
  const current = loadState();
  const next = typeof updater === 'function' ? updater(clone(current)) : updater;
  saveState(next);
  return loadState();
}

export function resetState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (_error) {
    return false;
  }
  listeners.forEach((listener) => listener(clone(DEFAULT_STATE)));
  return true;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDefaultState() {
  return { ...clone(DEFAULT_STATE), grade: activeGrade, dailyNewCount: defaultDailyCount };
}

export function getStorageKey() {
  return STORAGE_KEY;
}

export function configureStoreForGrade(profile) {
  activeGrade = Number(profile.grade);
  STORAGE_KEY = `kanken${activeGrade}_progress_v2`;
  dailyOptions = [...profile.dailyNewOptions];
  defaultDailyCount = profile.defaultDailyNewCount;
}
