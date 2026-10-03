/** 漢検4〜10級学習アプリの保護者向けHTMLメールを生成・送信する。 */
function sendDailyReport() {
  assertMailConfig_();
  const info = gradeInfo_();
  const today = todayIso_();
  const allDaily = records_('daily_log');
  const todayData = allDaily.find(function (row) { return row.date === today; });
  const latest = latestByDate_(allDaily) || {};
  const progress = todayData || latest;
  const learned = hasStudy_(todayData);
  const noStudyDays = consecutiveNoStudyDays_(today, allDaily);
  const correct = number_(todayData && todayData.correct);
  const wrong = number_(todayData && todayData.wrong);
  const accuracy = correct + wrong ? Math.round(correct * 100 / (correct + wrong)) : 0;
  const mastered = number_(progress.masteredKanji);
  const countdown = countdownInfo_(today, mastered);
  const notice = learned
    ? '<p style="color:#245b4a">今日の学習、おつかれさまでした。</p>'
    : '<p>今日はまだ学習記録がありません。</p>';
  const warning = !learned && noStudyDays >= 3
    ? '<p style="padding:10px;background:#fff3cd">学習記録が3日以上ありません。無理のない1セットから再開しましょう。</p>' : '';
  const metrics = todayData || {};
  const body = notice + warning + metricTable_([
    ['学習時間', number_(metrics.studyMinutes) + '分'], ['新出漢字', number_(metrics.newKanji) + '字'],
    ['問題数', (correct + wrong) + '問'], ['正答率', accuracy + '%'],
    ['連続日数', number_(progress.streak) + '日'], ['現在の称号', progress.title || '未取得']
  ]) + progressHtml_(mastered, countdown) + '<h3>いま苦手な漢字 トップ10</h3>' + weakListHtml_(10);
  sendHtmlMail_('【漢検' + info.label + '】' + today + ' 学習レポート',
    learned ? '今日の学習記録をお送りします。' : '今日はまだ学習記録がありません。',
    reportShell_('デイリー学習レポート', today, body));
}

function sendWeeklyReport() {
  assertMailConfig_();
  const info = gradeInfo_();
  const today = todayIso_();
  const dates = [];
  for (let i = 6; i >= 0; i -= 1) dates.push(shiftIso_(today, -i));
  const daily = records_('daily_log');
  const byDate = {};
  daily.forEach(function (row) { byDate[row.date] = row; });
  const week = dates.map(function (date) { return byDate[date] || { date: date }; });
  const sums = week.reduce(function (total, row) {
    total.days += hasStudy_(row) ? 1 : 0;
    total.minutes += number_(row.studyMinutes); total.newKanji += number_(row.newKanji);
    total.correct += number_(row.correct); total.wrong += number_(row.wrong); return total;
  }, { days: 0, minutes: 0, newKanji: 0, correct: 0, wrong: 0 });
  const latest = latestByDate_(daily) || {};
  const mastered = number_(latest.masteredKanji);
  const countdown = countdownInfo_(today, mastered);
  const requiredRate = countdown.days > 0 ? countdown.remaining / countdown.days : countdown.remaining;
  const recentRate = sums.newKanji / 7;
  const pace = countdown.remaining === 0 || recentRate >= requiredRate ? '順調です' : '少し遅れ気味です';
  const accuracy = sums.correct + sums.wrong
    ? Math.round(sums.correct * 100 / (sums.correct + sums.wrong)) : 0;
  const body = metricTable_([
    ['学習日数', sums.days + '/7日'], ['合計時間', sums.minutes + '分'],
    ['新出漢字', sums.newKanji + '字'], ['正答率', accuracy + '%'], ['ペース判定', pace]
  ]) + progressHtml_(mastered, countdown) + '<h3>7日間の学習時間</h3>' + studyGraph_(week)
    + '<h3>模試スコアの推移</h3>' + mockGraph_()
    + '<h3>苦手な漢字</h3>' + weakListHtml_(15);
  sendHtmlMail_('【漢検' + info.label + '】' + dates[0] + '〜' + today + ' 週次レポート',
    '今週の学習状況: ' + pace, reportShell_('ウィークリー学習レポート', dates[0] + '〜' + today, body));
}

function sendMockReport(mock) {
  assertMailConfig_();
  const info = gradeInfo_();
  const value = mock || latestMock_();
  if (!value) throw new Error('送信できる模試結果がありません。');
  const details = mockDetails_(value);
  const fields = details.fields;
  const total = number_(value.total);
  const passed = details.complete && total >= info.passScore;
  const denominator = details.complete ? details.possible : details.availablePoints;
  let fieldHtml = '';
  info.fields.forEach(function (field) {
    fieldHtml += '<div style="margin:10px 0"><b>' + escapeHtml_(field[1]) + '</b> '
      + number_(fields[field[0]]) + '/' + field[2] + barHtml_(number_(fields[field[0]]), field[2], '#315b7d') + '</div>';
  });
  const result = !details.complete ? '練習検定のため合否判定はありません'
    : passed ? '合格圏です' : '合格目安まであと' + (info.passScore - total) + '点です';
  const body = '<p style="font-size:24px"><b>' + total + '/' + denominator + '点</b> — ' + result + '</p>'
    + barHtml_(total, denominator, !details.complete ? '#6688a3' : passed ? '#2f7d62' : '#b87333')
    + metricTable_([['実施区分', details.complete ? '本番形式の模試' : '練習検定'],
      ['本番満点', details.possible + '点'], ['今回の配点', details.availablePoints + '点'],
      ['全分野完了', details.complete ? 'はい' : 'いいえ']])
    + '<h3>分野別得点</h3>' + fieldHtml;
  const kind = details.complete ? '模試結果' : '練習検定結果';
  sendHtmlMail_('【漢検' + info.label + '】' + kind + ' ' + total + '点',
    kind + ': ' + total + '/' + denominator + '点。' + result,
    reportShell_(details.complete ? '模試レポート' : '練習検定レポート', safeText_(value.date, 10), body));
}

function progressHtml_(mastered, info) {
  const grade = gradeInfo_();
  return '<h3>' + grade.totalKanji + '字の進捗</h3><p><b>' + mastered + '/' + grade.totalKanji + '字</b></p>'
    + barHtml_(mastered, grade.totalKanji, '#2f7d62')
    + '<p>受検日まであと<b>' + info.days + '日</b>。残り' + info.remaining
    + '字（1日あたり約' + info.perDay + '字）です。</p>';
}

function studyGraph_(week) {
  const max = Math.max.apply(null, week.map(function (row) { return number_(row.studyMinutes); }).concat([1]));
  return week.map(function (row) {
    return '<div style="margin:8px 0"><span style="display:inline-block;width:58px">'
      + escapeHtml_(String(row.date).slice(5).replace('-', '/')) + '</span><span style="display:inline-block;width:55px;text-align:right;margin-right:8px">'
      + number_(row.studyMinutes) + '分</span><span style="display:inline-block;width:60%;vertical-align:middle">'
      + barHtml_(number_(row.studyMinutes), max, '#6688a3') + '</span></div>';
  }).join('');
}

function mockGraph_() {
  const info = gradeInfo_();
  const rows = records_('mock_log').slice(-8);
  if (!rows.length) return '<p>模試の記録はまだありません。</p>';
  return rows.map(function (row) {
    const details = mockDetails_(row);
    const maximum = details.complete ? details.possible : details.availablePoints;
    const kind = details.complete ? '' : '（練習）';
    return '<div style="margin:8px 0">' + escapeHtml_(String(row.date)) + kind + '　<b>' + number_(row.total)
      + '/' + maximum + '点</b>' + barHtml_(number_(row.total), maximum || info.totalPoints, '#8b6f47') + '</div>';
  }).join('');
}

function weakListHtml_(limit) {
  const rows = weakItems_().slice(0, limit);
  if (!rows.length) return '<p>苦手項目はまだありません。</p>';
  return '<table style="border-collapse:collapse;width:100%"><tr><th>漢字</th><th>分野</th><th>誤答</th><th>最終誤答</th></tr>'
    + rows.map(function (row) { return '<tr><td>' + escapeHtml_(row.char) + '</td><td>'
      + escapeHtml_(row.field) + '</td><td>' + row.wrong + '回</td><td>'
      + escapeHtml_(row.lastWrong) + '</td></tr>'; }).join('') + '</table>';
}

function metricTable_(items) {
  return '<table style="border-collapse:collapse;width:100%">' + items.map(function (item) {
    return '<tr><th style="text-align:left;padding:7px;border-bottom:1px solid #ddd">' + escapeHtml_(item[0])
      + '</th><td style="padding:7px;border-bottom:1px solid #ddd">' + escapeHtml_(String(item[1])) + '</td></tr>';
  }).join('') + '</table>';
}

function barHtml_(value, max, color) {
  const percent = max > 0 ? Math.max(0, Math.min(100, value * 100 / max)) : 0;
  return '<div style="height:14px;background:#e8e5df;border-radius:7px;overflow:hidden">'
    + '<div style="height:14px;width:' + percent.toFixed(1) + '%;background:' + color + '"></div></div>';
}

function reportShell_(title, subtitle, body) {
  const info = gradeInfo_();
  return '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:#24323c;max-width:680px;margin:auto">'
    + '<div style="background:#244b67;color:white;padding:18px;border-radius:10px 10px 0 0"><h2 style="margin:0">'
    + escapeHtml_(title) + '</h2><div>' + escapeHtml_(subtitle) + '</div></div><div style="padding:18px;border:1px solid #ddd">'
    + body + '</div><p style="color:#777;font-size:12px">このメールは漢検' + escapeHtml_(info.label)
    + '学習アプリの記録から自動送信されました。</p></div>';
}

function sendHtmlMail_(subject, plain, html) {
  MailApp.sendEmail({ to: CONFIG.REPORT_TO, subject: subject, body: plain,
    htmlBody: html, name: CONFIG.MAIL_SENDER_NAME });
}
