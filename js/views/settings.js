// 漢検4級アプリ — 日程・目標・バックアップの設定画面
import { getDefaultState, loadState, resetState, saveState, updateState } from '../store.js';
import { notificationSupport, requestNotificationPermission } from '../notifications.js';

function showMessage(outlet, message, type = 'success') {
  const region = outlet.querySelector('[data-settings-message]');
  region.textContent = message;
  region.dataset.type = type;
  region.hidden = false;
}

function downloadState(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `kanken4-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function renderSettings({ outlet }) {
  const state = loadState();
  const notification = notificationSupport();
  outlet.innerHTML = `
    <section class="settings-page" aria-labelledby="settings-title">
      <div class="page-heading"><div><p class="page-eyebrow">自分に合わせる</p><h1 id="settings-title">設定</h1></div></div>
      <p class="settings-message" data-settings-message role="status" hidden></p>
      <form class="card settings-card" data-study-settings>
        <div class="settings-heading"><span class="settings-index">一</span><div><h2>学習プラン</h2><p>受検日と1日の学習量を変更できます。</p></div></div>
        <label class="form-field"><span>受検日</span><input type="date" name="examDate" value="${state.examDate}" required></label>
        <fieldset class="choice-field"><legend>1日の新出漢字</legend><div>
          ${[4, 8, 12].map((count) => `<label><input type="radio" name="dailyNewCount" value="${count}" ${state.dailyNewCount === count ? 'checked' : ''}><span>${count}字</span></label>`).join('')}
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

      <section class="card settings-card" aria-labelledby="backup-title">
        <div class="settings-heading"><span class="settings-index">三</span><div><h2 id="backup-title">バックアップ</h2><p>端末の移行や、もしものときに備えます。</p></div></div>
        <div class="settings-action-row">
          <div><strong>進捗を書き出す</strong><p>学習記録をJSONファイルに保存します。</p></div>
          <button type="button" class="secondary-button" data-export>書き出す</button>
        </div>
        <div class="settings-action-row">
          <div><strong>進捗を読み込む</strong><p>以前に書き出したファイルを復元します。</p></div>
          <label class="secondary-button file-button">ファイルを選ぶ<input type="file" data-import accept="application/json,.json"></label>
        </div>
      </section>

      <section class="card settings-card danger-zone" aria-labelledby="reset-title">
        <div class="settings-heading"><span class="settings-index">四</span><div><h2 id="reset-title">はじめからやり直す</h2><p>端末内の学習記録をすべて消去します。</p></div></div>
        <button type="button" class="secondary-button" data-reset-first>リセットを確認</button>
        <div class="reset-confirm" data-reset-confirm hidden>
          <p><strong>本当にすべて消しますか？</strong><br>先にバックアップを書き出すことをおすすめします。</p>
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
    if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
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
    downloadState(loadState());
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
    renderSettings({ outlet });
    showMessage(outlet, result.granted ? '学び直し通知を有効にしました。' : '通知は有効になりませんでした。ブラウザの設定を確認できます。', result.granted ? 'success' : 'error');
  });

  outlet.querySelector('[data-import]').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!imported || typeof imported !== 'object' || Array.isArray(imported)) throw new Error('invalid');
      const confirmed = window.confirm('現在の進捗を、選んだバックアップで置き換えますか？');
      if (!confirmed) return;
      saveState({ ...getDefaultState(), ...imported });
      renderSettings({ outlet });
      showMessage(outlet, 'バックアップを読み込みました。');
    } catch (_error) {
      showMessage(outlet, 'このファイルは読み込めません。バックアップJSONを確認してください。', 'error');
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
  outlet.querySelector('[data-reset-final]').addEventListener('click', () => {
    resetState();
    renderSettings({ outlet });
    showMessage(outlet, '学習記録を消去しました。新しい一歩を始められます。');
  });
}
