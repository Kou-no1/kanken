/**
 * 漢検4級学習アプリ用 Google Apps Script バックエンド。
 * スプレッドシートにバインドし、CONFIGを設定してsetup()を一度実行する。
 */
const CONFIG = Object.freeze({
  TOKEN: '',
  REPORT_TO: '',
  EXAM_DATE: '2026-10-24',
  TIME_ZONE: 'Asia/Tokyo',
  SPREADSHEET_ID: '',
  MAIL_SENDER_NAME: '漢検4級 学習レポート',
  TOTAL_KANJI: 313,
  MAX_POST_CHARS: 200000
});

const HEADERS = Object.freeze({
  daily_log: ['date', 'studyMinutes', 'newKanji', 'reviewCount', 'correct', 'wrong',
    'masteredKanji', 'byField', 'streak', 'title', 'stamps', 'badges', 'updatedAt'],
  session_log: ['id', 'receivedAt', 'at', 'type', 'field', 'count', 'correct', 'wrong', 'seconds'],
  mock_log: ['id', 'receivedAt', 'date', 'total', 'byField'],
  weak_items: ['key', 'char', 'field', 'wrong', 'lastWrong', 'level', 'updatedAt']
});

const FIELD_INFO = Object.freeze([
  ['yomi', '漢字の読み', 30], ['doon', '同音・同訓異字', 30],
  ['shikibetsu', '漢字識別', 10], ['kousei', '熟語の構成', 20],
  ['bushu', '部首・部首名', 10], ['taigi', '対義語・類義語', 20],
  ['okurigana', '漢字と送りがな', 10], ['yoji', '四字熟語', 20],
  ['goji', '誤字訂正', 10], ['kakitori', '書き取り', 40]
]);

function setup() {
  validateSetupConfig_();
  setupSheets();
  setupTriggers();
}

function setupSheets() {
  const ss = CONFIG.SPREADSHEET_ID
    ? SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('スプレッドシートにバインドしてからsetup()を実行してください。');
  const properties = PropertiesService.getScriptProperties();
  properties.setProperty('SPREADSHEET_ID', ss.getId());
  if (!properties.getProperty('INSTALL_DATE')) properties.setProperty('INSTALL_DATE', todayIso_());
  ss.setSpreadsheetTimeZone(CONFIG.TIME_ZONE);
  Object.keys(HEADERS).forEach(function (name) { ensureSheet_(ss, name, HEADERS[name]); });
}

function setupTriggers() {
  ['sendDailyReport', 'sendWeeklyReport'].forEach(function (handler) {
    ScriptApp.getProjectTriggers().filter(function (trigger) {
      return trigger.getHandlerFunction() === handler;
    }).forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });
  });
  ScriptApp.newTrigger('sendDailyReport').timeBased().atHour(21).nearMinute(30)
    .everyDays(1).inTimezone(CONFIG.TIME_ZONE).create();
  ScriptApp.newTrigger('sendWeeklyReport').timeBased().atHour(20).nearMinute(0)
    .everyWeeks(1).onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .inTimezone(CONFIG.TIME_ZONE).create();
}

function doPost(e) {
  try {
    const raw = e && e.postData ? String(e.postData.contents || '') : '';
    if (!raw || raw.length > CONFIG.MAX_POST_CHARS) throw new Error('リクエスト本文が空、または大きすぎます。');
    const payload = JSON.parse(raw);
    if (!isPlainObject_(payload) || !secureEquals_(payload.token, CONFIG.TOKEN)) {
      throw new Error('認証に失敗しました。');
    }
    const clean = normalizePayload_(payload);
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    let result;
    try { result = savePayload_(clean); } finally { lock.releaseLock(); }
    if (clean.mock && result.mock) {
      try { sendMockReport(clean.mock); } catch (mailError) {
        result.mailWarning = '記録は保存しましたが、模試メールを送信できませんでした。';
      }
    }
    return jsonResponse_(Object.assign({ ok: true }, result));
  } catch (error) {
    return jsonResponse_({ ok: false, error: safeText_(error && error.message, 160) || '処理に失敗しました。' });
  }
}

function doGet(e) {
  try {
    const token = e && e.parameter ? e.parameter.token : '';
    if (!secureEquals_(token, CONFIG.TOKEN)) throw new Error('認証に失敗しました。');
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    let summary;
    try { summary = buildSummary_(); } finally { lock.releaseLock(); }
    return jsonResponse_({ ok: true, summary: summary });
  } catch (error) {
    return jsonResponse_({ ok: false, error: safeText_(error && error.message, 160) || '処理に失敗しました。' });
  }
}

function test_post() {
  const payload = {
    token: CONFIG.TOKEN,
    sessions: [{ at: Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'yyyy-MM-dd HH:mm:ss'),
      type: 'connection_test', field: 'system', count: 0, correct: 0, wrong: 0, seconds: 0 }]
  };
  const response = doPost({ postData: { contents: JSON.stringify(payload), type: 'text/plain' } });
  Logger.log(response.getContent());
}

function test_sendDaily() { sendDailyReport(); }

function normalizePayload_(payload) {
  const daily = payload.daily == null ? null : normalizeDaily_(payload.daily);
  if (payload.progress != null && !isPlainObject_(payload.progress)) throw new Error('progressの形式が不正です。');
  const progress = payload.progress == null ? null : {
    masteredKanji: integer_(payload.progress.masteredKanji, 0, CONFIG.TOTAL_KANJI),
    byField: numericMap_(payload.progress.byField, 0, 1)
  };
  if (payload.gamify != null && !isPlainObject_(payload.gamify)) throw new Error('gamifyの形式が不正です。');
  const gamify = payload.gamify == null ? null : {
    streak: integer_(payload.gamify.streak, 0, 10000), title: safeText_(payload.gamify.title, 40),
    stamps: integer_(payload.gamify.stamps, 0, 100000), badges: integer_(payload.gamify.badges, 0, 30)
  };
  if (payload.sessions != null && !Array.isArray(payload.sessions)) throw new Error('sessionsの形式が不正です。');
  const sessions = Array.isArray(payload.sessions) ? payload.sessions.slice(0, 100).map(normalizeSession_) : [];
  const mock = payload.mock == null ? null : normalizeMock_(payload.mock);
  const hasWeakItems = Object.prototype.hasOwnProperty.call(payload, 'weakItems');
  if (hasWeakItems && !Array.isArray(payload.weakItems)) throw new Error('weakItemsの形式が不正です。');
  const weakItems = hasWeakItems && Array.isArray(payload.weakItems)
    ? payload.weakItems.slice(0, 30).map(normalizeWeak_) : [];
  return { daily: daily, progress: progress, gamify: gamify, sessions: sessions,
    mock: mock, hasWeakItems: hasWeakItems, weakItems: weakItems };
}

function normalizeDaily_(value) {
  if (!isPlainObject_(value)) throw new Error('dailyの形式が不正です。');
  return { date: isoDate_(value.date), studyMinutes: integer_(value.studyMinutes, 0, 1440),
    newKanji: integer_(value.newKanji, 0, 313), reviewCount: integer_(value.reviewCount, 0, 10000),
    correct: integer_(value.correct, 0, 10000), wrong: integer_(value.wrong, 0, 10000) };
}

function normalizeSession_(value) {
  if (!isPlainObject_(value)) throw new Error('sessionsの形式が不正です。');
  const row = { at: dateTime_(value.at), type: safeRequired_(value.type, 40),
    field: safeRequired_(value.field, 40), count: integer_(value.count, 0, 10000),
    correct: integer_(value.correct, 0, 10000), wrong: integer_(value.wrong, 0, 10000),
    seconds: integer_(value.seconds, 0, 86400) };
  if (row.correct + row.wrong > row.count) throw new Error('セッションの正誤数が問題数を超えています。');
  row.id = stableId_('session', row); return row;
}

function normalizeMock_(value) {
  if (!isPlainObject_(value)) throw new Error('mockの形式が不正です。');
  const row = { date: isoDate_(value.date), total: integer_(value.total, 0, 200),
    byField: numericMap_(value.byField, 0, 200) };
  FIELD_INFO.forEach(function (field) {
    if (Object.prototype.hasOwnProperty.call(row.byField, field[0]) && row.byField[field[0]] > field[2]) {
      throw new Error(field[1] + 'の得点が配点を超えています。');
    }
  });
  row.id = stableId_('mock', row); return row;
}

function normalizeWeak_(value) {
  if (!isPlainObject_(value)) throw new Error('weakItemsの形式が不正です。');
  const row = { char: safeRequired_(value.char, 12), field: safeRequired_(value.field, 40),
    wrong: integer_(value.wrong, 0, 10000), lastWrong: isoDate_(value.lastWrong),
    level: integer_(value.level, 0, 6) };
  row.key = row.char + '|' + row.field; return row;
}

function savePayload_(payload) {
  const ss = spreadsheet_();
  const result = { daily: 0, sessions: 0, mock: 0, weakItems: 0 };
  if (payload.daily) { upsertDaily_(ss, payload); result.daily = 1; }
  result.sessions = appendSessions_(ss, payload.sessions);
  if (payload.mock) result.mock = appendMocks_(ss, [payload.mock]);
  if (payload.hasWeakItems) { replaceWeakItems_(ss, payload.weakItems); result.weakItems = payload.weakItems.length; }
  return result;
}

function upsertDaily_(ss, payload) {
  const sheet = requiredSheet_(ss, 'daily_log');
  const values = sheet.getLastRow() > 1
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.daily_log.length).getValues() : [];
  const index = values.findIndex(function (row) { return String(row[0]) === payload.daily.date; });
  const old = index >= 0 ? values[index] : [];
  const p = payload.progress;
  const g = payload.gamify;
  const row = [payload.daily.date, payload.daily.studyMinutes, payload.daily.newKanji,
    payload.daily.reviewCount, payload.daily.correct, payload.daily.wrong,
    p ? p.masteredKanji : number_(old[6]), p ? JSON.stringify(p.byField) : String(old[7] || '{}'),
    g ? g.streak : number_(old[8]), cellText_(g ? g.title : old[9], 40),
    g ? g.stamps : number_(old[10]), g ? g.badges : number_(old[11]), nowText_()];
  const rowNumber = index >= 0 ? index + 2 : sheet.getLastRow() + 1;
  sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
}

function appendSessions_(ss, sessions) {
  const rows = sessions.map(function (item) {
    return [item.id, nowText_(), cellText_(item.at, 32), cellText_(item.type, 40),
      cellText_(item.field, 40), item.count, item.correct, item.wrong, item.seconds];
  });
  return appendUniqueRows_(requiredSheet_(ss, 'session_log'), rows);
}

function appendMocks_(ss, mocks) {
  const rows = mocks.map(function (item) {
    return [item.id, nowText_(), item.date, item.total, JSON.stringify(item.byField)];
  });
  return appendUniqueRows_(requiredSheet_(ss, 'mock_log'), rows);
}

function appendUniqueRows_(sheet, rows) {
  if (!rows.length) return 0;
  const ids = {};
  if (sheet.getLastRow() > 1) sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues()
    .forEach(function (row) { ids[String(row[0])] = true; });
  const unique = rows.filter(function (row) {
    if (ids[row[0]]) return false; ids[row[0]] = true; return true;
  });
  if (unique.length) sheet.getRange(sheet.getLastRow() + 1, 1, unique.length, unique[0].length).setValues(unique);
  return unique.length;
}

function replaceWeakItems_(ss, items) {
  const sheet = requiredSheet_(ss, 'weak_items');
  if (sheet.getLastRow() > 1) sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.weak_items.length).clearContent();
  const rows = items.map(function (item) {
    return [cellText_(item.key, 60), cellText_(item.char, 12), cellText_(item.field, 40),
      item.wrong, item.lastWrong, item.level, nowText_()];
  });
  if (rows.length) sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

function buildSummary_() {
  const daily = records_('daily_log');
  const latest = latestByDate_(daily) || {};
  const mocks = records_('mock_log').sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).slice(-10);
  return { latestDaily: latest.date ? dailyPublic_(latest) : null,
    progress: { masteredKanji: number_(latest.masteredKanji), byField: parseJsonObject_(latest.byField) },
    gamify: { streak: number_(latest.streak), title: String(latest.title || ''),
      stamps: number_(latest.stamps), badges: number_(latest.badges) },
    mockScores: mocks.map(function (row) { return { date: row.date, total: number_(row.total), byField: parseJsonObject_(row.byField) }; }),
    weakItems: weakItems_().slice(0, 30), generatedAt: nowText_() };
}

function dailyPublic_(row) {
  return { date: row.date, studyMinutes: number_(row.studyMinutes), newKanji: number_(row.newKanji),
    reviewCount: number_(row.reviewCount), correct: number_(row.correct), wrong: number_(row.wrong) };
}

function records_(name) {
  const sheet = requiredSheet_(spreadsheet_(), name);
  if (sheet.getLastRow() < 2) return [];
  const headers = HEADERS[name];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues().map(function (row) {
    const record = {}; headers.forEach(function (header, i) { record[header] = row[i]; }); return record;
  });
}

function weakItems_() {
  return records_('weak_items').map(function (row) {
    return { char: String(row.char), field: String(row.field), wrong: number_(row.wrong),
      lastWrong: String(row.lastWrong), level: number_(row.level) };
  }).sort(function (a, b) { return b.wrong - a.wrong; });
}

function latestMock_() {
  const rows = records_('mock_log');
  if (!rows.length) return null;
  rows.sort(function (a, b) { return String(a.receivedAt).localeCompare(String(b.receivedAt)); });
  return rows[rows.length - 1];
}

function latestByDate_(rows) {
  return rows.slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).pop() || null;
}

function consecutiveNoStudyDays_(today, rows) {
  const byDate = {}; rows.forEach(function (row) { byDate[row.date] = row; });
  const dates = Object.keys(byDate).sort();
  const installed = PropertiesService.getScriptProperties().getProperty('INSTALL_DATE');
  const boundaries = dates.concat(/^\d{4}-\d{2}-\d{2}$/.test(installed || '') ? [installed] : []);
  const earliest = boundaries.sort()[0] || today;
  let count = 0;
  for (let i = 0; i < 366; i += 1) {
    const date = shiftIso_(today, -i);
    if (date < earliest) break;
    const row = byDate[date];
    if (hasStudy_(row)) break; count += 1;
  }
  return Math.max(1, count);
}

function hasStudy_(row) {
  return !!row && (number_(row.studyMinutes) > 0 || number_(row.newKanji) > 0
    || number_(row.reviewCount) > 0 || number_(row.correct) + number_(row.wrong) > 0);
}

function countdownInfo_(today, mastered) {
  const days = Math.max(0, dayNumber_(CONFIG.EXAM_DATE) - dayNumber_(today));
  const remaining = Math.max(0, CONFIG.TOTAL_KANJI - mastered);
  return { days: days, remaining: remaining, perDay: days ? Math.ceil(remaining / days) : remaining };
}

function ensureSheet_(ss, name, headers) {
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  const actual = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
  if (actual.join('\t') !== headers.join('\t')) throw new Error(name + ' の見出しが想定と異なります。');
  sheet.setFrozenRows(1); sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
}

function spreadsheet_() {
  const id = CONFIG.SPREADSHEET_ID || PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('先にsetup()を実行してください。');
  return SpreadsheetApp.openById(id);
}

function requiredSheet_(ss, name) {
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error(name + ' がありません。setup()を実行してください。'); return sheet;
}

function validateSetupConfig_() {
  if (!CONFIG.TOKEN || CONFIG.TOKEN.length < 16) throw new Error('CONFIG.TOKENを16文字以上で設定してください。');
  if (!CONFIG.REPORT_TO || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(CONFIG.REPORT_TO)) {
    throw new Error('CONFIG.REPORT_TOに送信先メールアドレスを設定してください。');
  }
  isoDate_(CONFIG.EXAM_DATE);
}

function assertMailConfig_() { validateSetupConfig_(); }

function numericMap_(value, min, max) {
  if (value == null) return {};
  if (!isPlainObject_(value)) throw new Error('分野別データの形式が不正です。');
  const result = {};
  Object.keys(value).slice(0, 30).sort().forEach(function (key) {
    result[safeRequired_(key, 40)] = numberInRange_(value[key], min, max);
  });
  return result;
}

function integer_(value, min, max) { return Math.round(numberInRange_(value, min, max)); }

function numberInRange_(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw new Error('数値が許容範囲外です。');
  return number;
}

function isoDate_(value) {
  const text = safeRequired_(value, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match || Utilities.formatDate(new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])), 'UTC', 'yyyy-MM-dd') !== text) {
    throw new Error('日付はYYYY-MM-DD形式で指定してください。');
  }
  return text;
}

function dateTime_(value) {
  const text = safeRequired_(value, 32);
  isoDate_(text.slice(0, 10));
  if (!/^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(text)) {
    throw new Error('日時の形式が不正です。');
  }
  return text;
}

function safeRequired_(value, maxLength) {
  const text = safeText_(value, maxLength); if (!text) throw new Error('必須文字列が空です。'); return text;
}

function safeText_(value, maxLength) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLength);
}

function cellText_(value, maxLength) {
  const text = safeText_(value, maxLength); return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function secureEquals_(left, right) {
  const a = String(left == null ? '' : left); const b = String(right == null ? '' : right);
  if (!b) return false;
  let mismatch = a.length ^ b.length; const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) mismatch |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return mismatch === 0;
}

function stableId_(prefix, value) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify(value), Utilities.Charset.UTF_8);
  const hex = bytes.map(function (byte) { return ('0' + ((byte + 256) % 256).toString(16)).slice(-2); }).join('');
  return prefix + '_' + hex.slice(0, 24);
}

function parseJsonObject_(value) {
  try { const parsed = JSON.parse(String(value || '{}')); return isPlainObject_(parsed) ? parsed : {}; } catch (error) { return {}; }
}

function isPlainObject_(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
function number_(value) { const number = Number(value); return Number.isFinite(number) ? number : 0; }
function nowText_() { return Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'yyyy-MM-dd HH:mm:ss'); }
function todayIso_() { return Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'yyyy-MM-dd'); }
function dayNumber_(iso) { const p = iso.split('-').map(Number); return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000); }
function shiftIso_(iso, days) { return Utilities.formatDate(new Date((dayNumber_(iso) + days) * 86400000), 'UTC', 'yyyy-MM-dd'); }
function escapeHtml_(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
  return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
}); }
function jsonResponse_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
