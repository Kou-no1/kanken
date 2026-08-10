// 漢検4級アプリ — JSON教材の取得とメモリキャッシュ
const cache = new Map();

async function loadJson(path) {
  if (cache.has(path)) return cache.get(path);
  const request = fetch(path).then((response) => {
    if (!response.ok) throw new Error(`教材を取得できませんでした: ${response.status}`);
    return response.json();
  });
  cache.set(path, request);
  try {
    return await request;
  } catch (error) {
    cache.delete(path);
    throw error;
  }
}

export async function loadKanji() {
  const data = await loadJson('./data/kanji4.json');
  return Array.isArray(data) ? data : (data.kanji || data.items || []);
}

export async function loadSteps() {
  const data = await loadJson('./data/steps.json');
  return Array.isArray(data) ? data : (data.steps || data.items || []);
}

export async function loadExamConfig() {
  return loadJson('./data/exam_config.json');
}

export async function loadConfig() {
  return loadJson('./data/config.json');
}

export async function loadTitles() {
  const data = await loadJson('./data/titles.json');
  return Array.isArray(data) ? data : (data.titles || data.items || []);
}

export async function loadQuestions(field) {
  const files = {
    yomi: 'q_yomi.json',
    doon: 'q_doon.json',
    shikibetsu: 'q_shikibetsu.json',
    kousei: 'q_kousei.json',
    bushu: 'q_bushu.json',
    taigi: 'q_taigi.json',
    okurigana: 'q_okurigana.json',
    yoji: 'q_yoji.json',
    goji: 'q_goji.json',
    kakitori: 'q_kakitori.json'
  };
  if (!files[field]) throw new Error('不明な分野です');
  const data = await loadJson(`./data/questions/${files[field]}`);
  return Array.isArray(data) ? data : (data.questions || data.items || []);
}

export async function loadBaseYomiQuestions() {
  const data = await loadJson('./data/questions/q_yomi_base.json');
  return Array.isArray(data) ? data : (data.questions || data.items || []);
}

export function clearDataCache() {
  cache.clear();
}
