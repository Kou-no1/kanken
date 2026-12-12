// 漢検まなび帖 — 日程・目標・バックアップの設定画面
import { getDefaultState, loadState, resetState, saveState, updateState } from '../store.js';
import { getGradeProfile } from '../grade-runtime.js';
import { notificationSupport, requestNotificationPermission } from '../notifications.js';
import { clearSyncQueue, getPendingCount, getSyncSettings, initSync, syncAllNow, testConnection } from '../sync.js';
import { initializeConfiguration } from '../config-runtime.js';
import { dateOrdinal } from '../exam-plan.js';
import { stateFromBackup, BACKUP_LIMIT } from '../backup.js';

function escapeAttribute(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function showMessage(outlet, message, type = 'success') {
  const region = outlet.querySelector('[data-settings-message]');
  region.textContent = message;
  region.dataset.type = type;
  region.hidden = false;
}

function downloadState(state, profile) {
  const backup = {
    format: 'kanken-grade-backup',
    version: 1,
    grade: profile.grade,
    exportedAt: new Date().toISOString(),
    state
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `kanken${profile.grade}-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function renderSettings({ outlet, signal }) {
  const live=()=>!signal?.aborted;
  const profile = getGradeProfile();
  const state = loadState();
  const effectiveSync = await getSyncSettings();
  if(!live())return;
  const notification = notificationSupport();
  const pendingCount = getPendingCount();
  const lastSyncLabel = state.sync?.lastSyncAt
    ? new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(state.sync.lastSyncAt))
    : 'まだ同期していません';
  outlet.innerHTML = `
    <section class="settings-page" aria-labelledby="settings-title">
      <div class="page-heading"><div><p class="page-eyebrow">漢検${profile.label}を自分に合わせる</p><h1 id="settings-title">設定</h1></div><a class="grade-switch-link" href="#/grades">級を選ぶ</a></div>
      <p class="settings-message" data-settings-message role="status" hidden></p>
      <form class="card settings-card" data-study-settings>
        <div class="settings-heading"><span class="settings-index">一</span><div><h2>学習プラン</h2><p>受検日と1日の学習量の目安を変更できます。ステップの区切りは、教材ごとの覚えやすいまとまりで固定されています。</p></div></div>
        <label class="form-field"><span>受検日（任意）</span><input type="date" name="examDate" value="${escapeAttribute(state.examDate)}"><small>受検日が決まっていないときは空欄で保存できます。</small></label>
        <fieldset class="choice-field"><legend>1日の新出漢字の目安</legend><div>
          ${profile.dailyNewOptions.map((count) => `<label><input type="radio" name="dailyNewCount" value="${count}" ${state.dailyNewCount === count ? 'checked' : ''}><span>${count}字</span></label>`).join('')}
        </div></fieldset>
        <button type="submit" class="primary-button">変更を保存</button>
      </form>

      <section class="card settings-card" aria-labelledby="comfort-title">
        <div class="settings-heading"><span class="settings-index">二</span><div><h2 id="comfort-title">音と通知</h2><p>必要なものだけ、自分で有効にできます。</p></div></div>
        <div class="settings-action-row">
          <div><strong>スタンプの効果音</strong><p>押印時に短い音を鳴らします。</p></div>
          <label class="switch-label"><input type="checkbox" data-sound ${state.settings?.soundEnabled !== false ? 'checked' : ''}><span aria-hidden="true"></span><b>${state.settings?.soundEnabled !== false ? 'オン' : 'オフ'}</b></label>
        </div>
        <div class="settings-action-row">
          <div><strong>24時間後の学び直し通知</strong><p>${notification.supported ? notification.permission === 'granted' ? '通知は許可されています。' : 'ボタンを押したときだけ許可を求めます。' : 'このブラウザは通知に対応していません。'} iPadOSではホーム画面に追加したPWAでのみ利用できます。</p></div>
          <button type="button" class="secondary-button" data-notification ${!notification.supported || notification.permission === 'denied' ? 'disabled' : ''}>${notification.permission === 'granted' ? '許可済み' : notification.permission === 'denied' ? 'ブラウザ設定で拒否中' : '通知を許可'}</button>
        </div>
      </section>

      <form class="card settings-card" data-sync-settings>
        <div class="settings-heading"><span class="settings-index">三</span><div><h2>保護者レポート（GAS）</h2><p>設定した場合だけ、匿名の学習記録をGoogle Apps Scriptへ送ります。</p></div></div>
        <label class="form-field"><span>WebアプリURL</span><input type="url" inputmode="url" name="gasUrl" value="${escapeAttribute(effectiveSync.gasUrl)}" placeholder="https://script.google.com/macros/s/.../exec" autocomplete="off"></label>
        <label class="form-field"><span>共有トークン</span><input type="password" name="syncToken" value="${escapeAttribute(effectiveSync.syncToken)}" placeholder="GAS側と同じ文字列" autocomplete="new-password"></label>
        <p class="privacy-note">氏名・メールアドレスは送信しません。送信先メールはGAS側だけに設定します。URLを空にして保存すると同期は完全に無効になります。</p>
        <div class="sync-status-grid">
          <div><span>未送信</span><strong data-pending-count>${pendingCount}件</strong></div>
          <div><span>最終同期</span><strong>${lastSyncLabel}</strong></div>
        </div>
        <div class="button-row sync-buttons"><button type="submit" class="primary-button">同期設定を保存</button><button type="button" class="secondary-button" data-test-sync>接続テスト</button><button type="button" class="secondary-button" data-sync-now>今すぐ同期</button></div>
        <p class="inline-result" data-sync-result role="status" hidden></p>
      </form>

      <section class="card settings-card" aria-labelledby="backup-title">
        <div class="settings-heading"><span class="settings-index">四</span><div><h2 id="backup-title">バックアップ</h2><p>端末の移行や、もしものときに備えます。</p></div></div>
        <div class="settings-action-row">
          <div><strong>進捗を書き出す</strong><p>学習記録をJSONファイルに保存します。同期URLや共有トークンも含まれるため、第三者に渡さず保管してください。</p></div>
          <button type="button" class="secondary-button" data-export>書き出す</button>
        </div>
        <div class="settings-action-row">
          <div><strong>進捗を読み込む</strong><p>以前に書き出したファイルを復元します。</p></div>
          <label class="secondary-button file-button">ファイルを選ぶ<input type="file" data-import accept="application/json,.json"></label>
        </div>
      </section>

      <section class="card settings-card" aria-labelledby="attribution-title">
        <div class="settings-heading"><span class="settings-index">五</span><div><h2 id="attribution-title">出典とライセンス</h2><p>教材データの提供元と利用条件を確認できます。</p></div></div>
        <div class="settings-action-row">
          <div><strong>教材データの出典</strong><p>KANJIDIC2・JMdictなどの帰属表示を別ページで開きます。</p></div>
          <a class="secondary-button" href="./ATTRIBUTION.md" target="_blank" rel="noopener noreferrer">出典を開く</a>
        </div>
      </section>

      <section class="card settings-card" aria-labelledby="family-guide-heading">
        <div class="settings-heading"><span class="settings-index">家</span><div><h2 id="family-guide-heading">ご家庭の方へ</h2><p>無料の学習機能と紙教材の使い方を、保護者・成人の方にご案内します。</p></div></div>
        <div class="settings-row"><div><strong>家庭学習のご案内</strong><p>案内ページはオンラインで開きます。学習記録・氏名は送信しません。</p></div><a class="secondary-button" data-family-guide href="./family-guide.html" referrerpolicy="no-referrer">ご家庭の方への案内を開く</a></div>
      </section>
      <section class="card settings-card danger-zone" aria-labelledby="reset-title">
        <div class="settings-heading"><span class="settings-index">六</span><div><h2 id="reset-title">はじめからやり直す</h2><p>現在の漢検${profile.label}の学習記録と送信待ちだけを消去します。ほかの級は残ります。</p></div></div>
        <button type="button" class="secondary-button" data-reset-first>リセットを確認</button>
        <div class="reset-confirm" data-reset-confirm hidden>
          <p><strong>本当に漢検${profile.label}の記録を消しますか？</strong><br>先にバックアップを書き出すことをおすすめします。</p>
          <div class="button-row"><button type="button" class="danger-button" data-reset-final>すべて消去</button><button type="button" class="secondary-button" data-reset-cancel>やめる</button></div>
        </div>
      </section>
    </section>`;

  const form = outlet.querySelector('[data-study-settings]');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const examDate = String(data.get('examDate') || '');
    const dailyNewCount = Number(data.get('dailyNewCount'));
    if (examDate !== '' && dateOrdinal(examDate)===null) {
      showMessage(outlet, '受検日を確認してください。', 'error');
      return;
    }
    updateState((current) => {
      current.examDate = examDate;
      current.dailyNewCount = dailyNewCount;
      current.settings = current.settings || {};
      current.settings.examDateCustomized = true;
      current.settings.dailyNewCountCustomized = true;
      return current;
    });
    showMessage(outlet, '学習プランを保存しました。');
  });

  outlet.querySelector('[data-export]').addEventListener('click', () => {
    downloadState(loadState(), profile);
    showMessage(outlet, 'バックアップを書き出しました。');
  });

  const soundToggle = outlet.querySelector('[data-sound]');
  soundToggle.addEventListener('change', () => {
    updateState((current) => {
      current.settings = current.settings || {};
      current.settings.soundEnabled = soundToggle.checked;
      return current;
    });
    soundToggle.closest('label').querySelector('b').textContent = soundToggle.checked ? 'オン' : 'オフ';
  });

  const notificationButton = outlet.querySelector('[data-notification]');
  if (notificationButton && !notificationButton.disabled) notificationButton.addEventListener('click', async () => {
    notificationButton.disabled = true;
    const result = await requestNotificationPermission();
    await renderSettings({ outlet, signal });
    if(!live())return;
    showMessage(outlet, result.granted ? '学び直し通知を有効にしました。' : '通知は有効になりませんでした。ブラウザの設定を確認できます。', result.granted ? 'success' : 'error');
  });

  const syncForm = outlet.querySelector('[data-sync-settings]');
  const syncResult = outlet.querySelector('[data-sync-result]');
  const showSyncResult = (message, success) => {
    syncResult.textContent = message;
    syncResult.dataset.type = success ? 'success' : 'error';
    syncResult.hidden = false;
    outlet.querySelector('[data-pending-count]').textContent = `${getPendingCount()}件`;
  };
  const syncValues = () => {
    const formData = new FormData(syncForm);
    return { gasUrl: String(formData.get('gasUrl') || '').trim(), syncToken: String(formData.get('syncToken') || '').trim() };
  };
  const saveSyncValues = () => {
    const values = syncValues();
    updateState((current) => {
      current.sync = current.sync || {};
      current.sync.gasUrl = values.gasUrl;
      current.sync.syncToken = values.syncToken;
      current.sync.customized = true;
      return current;
    });
    return values;
  };
  syncForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = saveSyncValues();
    showSyncResult(values.gasUrl ? '同期設定を保存しました。' : '同期を無効にしました。学習機能はそのまま使えます。', true);
    if (values.gasUrl && values.syncToken) initSync().catch(() => undefined);
  });
  outlet.querySelector('[data-test-sync]').addEventListener('click', async (event) => {
    const values = syncValues();
    event.currentTarget.disabled = true;
    showSyncResult('接続を確認しています…', true);
    try {
      await testConnection(values.gasUrl, values.syncToken);
      showSyncResult('接続に成功しました。', true);
    } catch (error) {
      showSyncResult(error.message || '接続に失敗しました。', false);
    } finally {
      event.currentTarget.disabled = false;
    }
  });
  outlet.querySelector('[data-sync-now]').addEventListener('click', async (event) => {
    const values = saveSyncValues();
    if (!values.gasUrl || !values.syncToken) {
      showSyncResult('URLとトークンを入力してください。', false);
      return;
    }
    event.currentTarget.disabled = true;
    showSyncResult('バックグラウンドで送信しています…', true);
    const result = await syncAllNow();
    showSyncResult(result.pending ? `送信を試みました。未送信は${result.pending}件です。` : 'すべて同期しました。', result.pending === 0);
    event.currentTarget.disabled = false;
  });

  outlet.querySelector('[data-import]').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      if(file.size>BACKUP_LIMIT)throw Error('file-size');
      const imported = JSON.parse(await file.text());
      if(!live())return;
      const importedState = stateFromBackup(imported, profile);
      const confirmed = window.confirm('現在の進捗を、選んだバックアップで置き換えますか？');
      if (!confirmed || !live()) return;
      if (!saveState({ ...getDefaultState(), ...importedState })) throw new Error('save');
      await renderSettings({ outlet, signal });
    if(!live())return;
      showMessage(outlet, 'バックアップを読み込みました。');
    } catch (error) {
      if(!live())return;
      const gradeMismatch = String(error?.message || '').startsWith('grade:');
      showMessage(outlet, gradeMismatch
        ? `このバックアップは漢検${profile.label}用ではありません。同じ級のファイルを選んでください。`
        : 'このファイルは読み込めません。バックアップJSONを確認してください。', 'error');
    }
  });

  const confirmArea = outlet.querySelector('[data-reset-confirm]');
  outlet.querySelector('[data-reset-first]').addEventListener('click', (event) => {
    event.currentTarget.hidden = true;
    confirmArea.hidden = false;
  });
  outlet.querySelector('[data-reset-cancel]').addEventListener('click', () => {
    confirmArea.hidden = true;
    outlet.querySelector('[data-reset-first]').hidden = false;
  });
  outlet.querySelector('[data-reset-final]').addEventListener('click', async () => {
    if(!resetState()){showMessage(outlet,'記録を消去できませんでした。','error');return;}
    clearSyncQueue();
    await initializeConfiguration();
    await renderSettings({ outlet, signal });
    if(!live())return;
    showMessage(outlet, '学習記録を消去しました。新しい一歩を始められます。');
  });
}
