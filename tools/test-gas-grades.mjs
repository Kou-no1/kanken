/** GAS級別バックエンドをNodeの隔離コンテキストで検証する。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODE_PATH = join(ROOT, 'gas', 'Code.gs');
const GRADES_PATH = join(ROOT, 'gas', 'Grades.gs');
const REPORTS_PATH = join(ROOT, 'gas', 'Reports.gs');
const GRADE_MARKER = 'GRADE: 4,';
const codeSource = readFileSync(CODE_PATH, 'utf8');
const gradesSource = readFileSync(GRADES_PATH, 'utf8');
const reportsSource = readFileSync(REPORTS_PATH, 'utf8');

assert.equal(codeSource.split(GRADE_MARKER).length - 1, 1,
  'Code.gsのCONFIG.GRADE初期値は4を1か所だけ定義してください。');

function formatDate(date, timeZone, pattern) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: pattern.includes('HH') ? '2-digit' : undefined,
    minute: pattern.includes('mm') ? '2-digit' : undefined,
    second: pattern.includes('ss') ? '2-digit' : undefined,
    hourCycle: 'h23'
  }).formatToParts(new Date(date));
  const value = (type) => parts.find((part) => part.type === type)?.value || '';
  const day = `${value('year')}-${value('month')}-${value('day')}`;
  return pattern === 'yyyy-MM-dd' ? day : `${day} ${value('hour')}:${value('minute')}:${value('second')}`;
}

function createRuntime(grade) {
  assert.ok([2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10].includes(grade), '対応級IDを指定します。');
  const mails = [];
  const configuredCode = codeSource
    .replace(GRADE_MARKER, `GRADE: ${grade},`)
    .replace("TOKEN: '',", "TOKEN: 'test-token-1234567890',")
    .replace("REPORT_TO: '',", "REPORT_TO: 'parent@example.test',");
  assert.match(configuredCode, new RegExp(`GRADE: ${grade},`), 'CONFIG.GRADEのテスト差し替えに失敗しました。');
  const expose = `
    globalThis.__gas = {
      appendMocks_, countdownInfo_, gradeInfo_, mockDetails_, normalizePayload_,
      normalizeSession_, progressHtml_, sendMockReport
    };
  `;
  const context = vm.createContext({
    Utilities: {
      Charset: { UTF_8: 'UTF-8' },
      DigestAlgorithm: { SHA_256: 'SHA-256' },
      computeDigest(_algorithm, value) {
        return Array.from(createHash('sha256').update(String(value)).digest());
      },
      formatDate
    },
    MailApp: {
      sendEmail(message) { mails.push({ ...message }); }
    }
  });
  vm.runInContext(`${configuredCode}\n${gradesSource}\n${reportsSource}\n${expose}`, context,
    { filename: `gas-grade-${grade}.js` });
  return { api: context.__gas, mails };
}

function createMemorySheet() {
  const rows = [['id', 'receivedAt', 'date', 'total', 'byField']];
  return {
    rows,
    getLastRow() { return rows.length; },
    getRange(row, column, rowCount, columnCount) {
      return {
        getValues() {
          return rows.slice(row - 1, row - 1 + rowCount)
            .map((values) => values.slice(column - 1, column - 1 + columnCount));
        },
        setValues(values) {
          values.forEach((valuesRow, rowOffset) => {
            const target = row - 1 + rowOffset;
            rows[target] ||= [];
            valuesRow.forEach((value, columnOffset) => { rows[target][column - 1 + columnOffset] = value; });
          });
        }
      };
    }
  };
}

function assertGradeRuntime(grade) {
  const runtime = createRuntime(grade);
  const { api, mails } = runtime;
  const info = api.gradeInfo_();
  assert.equal(info.label, grade === 2.5 ? '準2級' : `${grade}級`, `${grade}級設定を取得できる`);

  const otherGrade = grade === 4 ? 5 : 4;
  assert.throws(
    () => api.normalizePayload_({ grade: otherGrade, daily: '不正でも先に級を拒否する' }),
    /設定級と一致しません/,
    `${grade}級GASは異なる級を正規化前に拒否する`
  );

  const full = api.normalizePayload_({
    grade,
    mock: { date: '2026-10-03', total: info.passScore, byField: {} }
  }).mock;
  assert.equal(full.complete, true, `${grade}級の旧形式模試は完全模試として扱う`);
  assert.equal(full.possible, info.totalPoints, `${grade}級の本番満点を補完する`);
  assert.equal(full.availablePoints, info.totalPoints, `${grade}級の利用可能点を補完する`);

  api.sendMockReport(full);
  const fullMail = mails.at(-1);
  assert.match(fullMail.subject, new RegExp(`^【漢検${info.label}】模試結果`));
  assert.ok(fullMail.htmlBody.includes(`${info.passScore}/${info.totalPoints}点`),
    `${grade}級メールに正しい得点と満点を表示する`);
  assert.ok(fullMail.htmlBody.includes('合格圏です'), `${grade}級の完全模試だけ合否を表示する`);
  assert.ok(fullMail.htmlBody.includes(`漢検${info.label}学習アプリ`), `${grade}級名をフッターに表示する`);

  const availablePoints = Math.max(1, info.totalPoints - 20);
  const partial = api.normalizePayload_({
    grade,
    mock: {
      date: '2026-10-03', total: availablePoints,
      possible: info.totalPoints, availablePoints, complete: false,
      byField: { [info.fields[0][0]]: Math.min(info.fields[0][2], availablePoints) }
    }
  }).mock;
  const sheet = createMemorySheet();
  const spreadsheet = { getSheetByName(name) { return name === 'mock_log' ? sheet : null; } };
  assert.equal(api.appendMocks_(spreadsheet, [partial]), 1, `${grade}級の練習検定を保存する`);
  const storedFields = JSON.parse(sheet.rows[1][4]);
  assert.deepEqual(storedFields._meta, {
    grade, possible: info.totalPoints, availablePoints, complete: false
  }, `${grade}級の練習検定メタデータを既存列内に保存する`);

  const recovered = api.mockDetails_({ byField: sheet.rows[1][4] });
  assert.equal(recovered.complete, false, `${grade}級の練習区分を復元する`);
  assert.equal(recovered.possible, info.totalPoints, `${grade}級の本番満点を復元する`);
  assert.equal(recovered.availablePoints, availablePoints, `${grade}級の今回配点を復元する`);
  assert.ok(!Object.hasOwn(recovered.fields, '_meta'), '公開する分野別得点から内部メタデータを除く');

  api.sendMockReport(partial);
  const partialMail = mails.at(-1);
  assert.match(partialMail.subject, new RegExp(`^【漢検${info.label}】練習検定結果`));
  assert.match(partialMail.htmlBody,
    new RegExp(`本番満点</th><td[^>]*>${info.totalPoints}点</td>`));
  assert.match(partialMail.htmlBody,
    new RegExp(`今回の配点</th><td[^>]*>${availablePoints}点</td>`));
  assert.ok(partialMail.htmlBody.includes('練習検定のため合否判定はありません'));
  assert.ok(!partialMail.htmlBody.includes('合格圏です'), '練習検定に合格表示を出さない');
  assert.ok(!partialMail.htmlBody.includes('合格目安まであと'), '練習検定に不足点を出さない');

  const unanswered = api.normalizePayload_({
    grade,
    mock: {
      date: '2026-10-04', total: 0,
      possible: info.totalPoints, availablePoints: 0, complete: false, byField: {}
    }
  }).mock;
  assert.equal(unanswered.availablePoints, 0, `${grade}級の未回答練習検定を受け入れる`);
  const unansweredSheet = createMemorySheet();
  const unansweredSpreadsheet = {
    getSheetByName(name) { return name === 'mock_log' ? unansweredSheet : null; }
  };
  assert.equal(api.appendMocks_(unansweredSpreadsheet, [unanswered]), 1, '0点配点の練習検定を保存する');
  const unansweredRecovered = api.mockDetails_({ byField: unansweredSheet.rows[1][4] });
  assert.equal(unansweredRecovered.complete, false, '未回答でも練習検定区分を復元する');
  assert.equal(unansweredRecovered.availablePoints, 0, '未回答の今回配点0点を復元する');
  api.sendMockReport(unanswered);
  const unansweredMail = mails.at(-1);
  assert.ok(unansweredMail.htmlBody.includes('<b>0/0点</b>'));
  assert.ok(unansweredMail.htmlBody.includes('練習検定のため合否判定はありません'));
  assert.ok(!unansweredMail.htmlBody.includes('合格圏です'), '未回答の練習検定に合格表示を出さない');

  const mastered = Math.max(0, info.totalKanji - 8);
  const countdown = api.countdownInfo_('2026-10-23', mastered);
  assert.equal(countdown.remaining, 8, `${grade}級の対象字数から残りを計算する`);
  assert.equal(countdown.perDay, 8, `${grade}級の残り1日ペースを計算する`);
  const progress = api.progressHtml_(mastered, countdown);
  assert.ok(progress.includes(`<h3>${info.totalKanji}字の進捗</h3>`), `${grade}級の対象字数を表示する`);
  assert.ok(progress.includes(`${mastered}/${info.totalKanji}字`), `${grade}級の進捗分母を表示する`);

  return runtime;
}

const grade4 = createRuntime(4);
const legacy = grade4.api.normalizePayload_({
  sessions: [{ at: '2026-10-03 12:00:00', type: 'drill', field: 'yomi', count: 1, correct: 1, wrong: 0, seconds: 3 }]
});
assert.equal(legacy.grade, 4, 'grade省略の旧クライアントは4級として受け入れる');

const runtimes = [];
for (const grade of [4,5,6,7,8,9,10,3,2.5,2]) runtimes.push(assertGradeRuntime(grade));
const session = { at: '2026-10-03 12:00:00', type: 'drill', field: 'yomi', count: 1, correct: 1, wrong: 0, seconds: 3 };
const grade4Id = runtimes[0].api.normalizeSession_(session, 4).id;
const grade5Id = runtimes[1].api.normalizeSession_(session, 5).id;
assert.notEqual(grade4Id, grade5Id, '安定IDに級を含めて級間の衝突を防ぐ');

console.log('GAS級別テスト成功: 2〜10級・準2級・旧4級互換・級混線拒否・練習検定・メール・進捗ペース');
