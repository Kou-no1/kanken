// 漢検4級アプリ — 24時間リトライの許可制通知
import { getDueRetries } from './retry24.js';
import { loadState, updateState } from './store.js';
import { getGradeProfile } from './grade-runtime.js';

let watcher = 0;

function supported() {
  return 'Notification' in window && 'serviceWorker' in navigator;
}

export function notificationSupport() {
  return {
    supported: supported(),
    permission: supported() ? Notification.permission : 'unsupported',
    standalone: window.matchMedia('(display-mode: standalone)').matches || Boolean(navigator.standalone)
  };
}

export async function requestNotificationPermission() {
  if (!supported()) return { granted: false, reason: 'unsupported' };
  const permission = await Notification.requestPermission();
  updateState((state) => {
    state.settings = state.settings || {};
    state.settings.notificationsEnabled = permission === 'granted';
    return state;
  });
  return { granted: permission === 'granted', reason: permission };
}

async function showRetryNotification(count) {
  const registration = await navigator.serviceWorker.ready;
  await registration.showNotification('学び直しの時間です', {
    body: `昨日までにまちがえた${count}問を、もう一度確かめましょう。`,
    tag: `kanken${getGradeProfile().grade}-retry24`,
    renotify: false,
    data: { route: `?grade=${getGradeProfile().grade}#/review` }
  });
}

export async function checkRetryNotifications(now = Date.now()) {
  const state = loadState();
  if (!state.settings?.notificationsEnabled || !supported() || Notification.permission !== 'granted') return 0;
  const due = getDueRetries(now, state);
  if (!due.length) return 0;
  const signature = due.map((item) => `${item.itemId}:${item.dueAt}`).join('|');
  if (state.settings.lastRetryNotification === signature) return due.length;
  try {
    await showRetryNotification(due.length);
    updateState((current) => {
      current.settings = current.settings || {};
      current.settings.lastRetryNotification = signature;
      return current;
    });
  } catch (_error) {
    return 0;
  }
  return due.length;
}

export function startNotificationWatcher() {
  window.clearInterval(watcher);
  checkRetryNotifications();
  watcher = window.setInterval(() => checkRetryNotifications(), 60000);
  return () => window.clearInterval(watcher);
}
