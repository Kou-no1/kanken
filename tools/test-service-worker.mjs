// Service Worker — 現行キャッシュ参照と、このアプリの旧キャッシュだけの削除を確認。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
assert.match(source, /'\.\/js\/drill-review\.js'/);
assert.match(source, /'\.\/js\/views\/drill-review\.js'/);
const handlers = {};
const deleted = [];
const currentCacheName = 'kanken-manabicho-/kanken4/-v42';
assert.match(source, /'\.\/js\/family-pack\.js'/);
assert.match(source, /'\.\/js\/views\/family-pack\.js'/);
assert.match(source, /'\.\/js\/adaptive-practice\.js'/);
assert.match(source, /'\.\/js\/views\/adaptive-practice\.js'/);
assert.match(source, /'\.\/js\/word-lab\.js'/);
assert.match(source, /'\.\/js\/views\/word-lab\.js'/);
assert.match(source, /'\.\/js\/reading-lab\.js'/);
assert.match(source, /'\.\/js\/views\/reading-lab\.js'/);
assert.match(source, /'\.\/js\/weakness-analysis\.js'/);
assert.match(source, /'\.\/js\/views\/weakness-analysis\.js'/);
let cachedResponse;
let networkCount = 0;
let putCount = 0;

const currentCache = {
  match: async () => cachedResponse,
  put: async () => { putCount += 1; },
  addAll: async () => {}
};
const cacheNames = [
  currentCacheName,
  'kanken-manabicho-/kanken4/-v7',
  'kanken-manabicho-/kanken4/-v32',
  'kanken-manabicho-/kanken4/-v34',
  'kanken-manabicho-/kanken4/-v35',
  'kanken-manabicho-/kanken4/-v36',
  'kanken-manabicho-/kanken4/-v37',
  'kanken-manabicho-/kanken4/-v38',
  'kanken-manabicho-/kanken4/-v39',
  'kanken-manabicho-/kanken4/-v40',
  'kanken-manabicho-/kanken4/-v41',
  'kanken4-shell-v7',
  'kanken4-shell-v7-extra',
  'kanken4-shell-preview',
  'another-app-v1'
];
const caches = {
  keys: async () => cacheNames,
  delete: async (key) => { deleted.push(key); return true; },
  open: async (key) => {
    assert.equal(key, currentCacheName, '現行キャッシュだけを開く');
    return currentCache;
  },
  match: async () => { throw new Error('CacheStorage全体を検索してはいけない'); }
};
const self = {
  registration: { scope: 'https://example.test/kanken4/' },
  location: { origin: 'https://example.test' },
  clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} },
  addEventListener: (type, handler) => { handlers[type] = handler; },
  skipWaiting: () => {}
};
const fetch = async () => {
  networkCount += 1;
  return new Response('network');
};

vm.runInNewContext(source, { self, caches, fetch, URL, Response, Promise, Set }, { filename: 'sw.js' });

let activation;
handlers.activate({ waitUntil: (promise) => { activation = promise; } });
await activation;
assert.deepEqual(deleted.sort(), ['kanken-manabicho-/kanken4/-v7', 'kanken-manabicho-/kanken4/-v32', 'kanken-manabicho-/kanken4/-v34', 'kanken-manabicho-/kanken4/-v35', 'kanken-manabicho-/kanken4/-v36', 'kanken-manabicho-/kanken4/-v37', 'kanken-manabicho-/kanken4/-v38', 'kanken-manabicho-/kanken4/-v39', 'kanken-manabicho-/kanken4/-v40', 'kanken-manabicho-/kanken4/-v41', 'kanken4-shell-v7'].sort(), '現行系の旧版と既知の旧4級キャッシュだけを削除する');

const request = { method: 'GET', url: 'https://example.test/kanken4/js/main.js', mode: 'same-origin' };
cachedResponse = new Response('cached-current');
let responsePromise;
handlers.fetch({ request, respondWith: (promise) => { responsePromise = promise; } });
assert.equal(await (await responsePromise).text(), 'cached-current', '現行キャッシュの応答を返す');
assert.equal(networkCount, 0, '現行キャッシュ命中時は通信しない');

cachedResponse = undefined;
handlers.fetch({ request, respondWith: (promise) => { responsePromise = promise; } });
assert.equal(await (await responsePromise).text(), 'network', '現行キャッシュになければ通信する');
assert.equal(networkCount, 1);
await Promise.resolve();
assert.equal(putCount, 1, '取得した応答を現行キャッシュへ保存する');

// 別アプリ、開発プレビュー、同一ドメインのAPI等は処理しない。
for(const url of ['https://example.test/other-app/index.html','https://example.test/kanken4/tools/extended-preview/index.html','https://example.test/kanken4/api/user','https://example.test/kanken4/family-guide.html','https://example.test/kanken4/css/family-guide.css','https://other.test/kanken4/js/main.js']){
  let intercepted=false;
  handlers.fetch({request:{method:'GET',url,mode:'navigate'},respondWith:()=>{intercepted=true;}});
  assert.equal(intercepted,false,url);
  handlers.fetch({request:{method:'GET',url,mode:'same-origin'},respondWith:()=>{intercepted=true;}});
  assert.equal(intercepted,false,url);
}
for(const relative of ['level-check.html','level-check.html?from=4','js/level-check.js','js/level-check-ui.js','css/level-check.css']){
  let intercepted=false;
  cachedResponse=new Response('level-check-cache');
  handlers.fetch({request:{method:'GET',url:'https://example.test/kanken4/'+relative,mode:relative.startsWith('level-check')?'navigate':'same-origin'},respondWith:p=>{intercepted=true;responsePromise=p;}});
  assert.ok(intercepted,relative);assert.equal(await (await responsePromise).text(),'level-check-cache');
}
for(const path of ['level-check.html','js/level-check.js','js/level-check-ui.js','css/level-check.css'])assert.ok(source.includes("'./"+path+"'"));
let notifiedUrl = '';
let notificationWork;
self.clients.matchAll = async () => [
  { url: 'https://example.test/other-app/', navigate: () => { throw new Error('別アプリの画面を置き換えてはいけない'); } },
  { url: 'https://example.test/kanken4/?grade=4', navigate: async (url) => { notifiedUrl = url; }, focus: async () => {} }
];
handlers.notificationclick({ notification: { close: () => {}, data: { route: '?grade=5#/review' } }, waitUntil: (promise) => { notificationWork = promise; } });
await notificationWork;
assert.equal(notifiedUrl, 'https://example.test/kanken4/?grade=5#/review', 'このアプリの画面だけを対象級の復習へ戻す');

process.stdout.write('Service Workerテスト成功: 現行キャッシュ限定参照・既知旧キャッシュ限定削除を確認\n');
