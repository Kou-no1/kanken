// 漢検4級アプリ — JSON教材の取得とメモリキャッシュ
import { getDataRoot, getGradeProfile } from './grade-runtime.js';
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

export async function loadKanjiForProfile(profile) {
  if (!profile || typeof profile.dataRoot !== 'string' || typeof profile.masterFile !== 'string') throw new Error('級別教材の設定がありません');
  const data = await loadJson(`${profile.dataRoot}/${profile.masterFile}`);
  return Array.isArray(data) ? data : (data.kanji || data.items || []);
}

export async function loadKanji() {
  return loadKanjiForProfile(getGradeProfile());
}

export async function loadSteps() {
  const data = await loadJson(`${getDataRoot()}/steps.json`);
  return Array.isArray(data) ? data : (data.steps || data.items || []);
}

export async function loadExamConfig() {
  return loadJson(`${getDataRoot()}/exam_config.json`);
}

export async function loadConfig() {
  return loadJson(`${getDataRoot()}/config.json`);
}

export async function loadTitles() {
  const data = await loadJson(`${getDataRoot()}/titles.json`);
  return Array.isArray(data) ? data : (data.titles || data.items || []);
}

export function loadQuestions(field) {
  return loadQuestionsForProfile(getGradeProfile(), field);
}

export async function loadQuestionsForProfile(profile, field) {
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
    kakitori: 'q_kakitori.json',
    strokes: 'q_strokes.json',
    hitsujun: 'q_hitsujun.json',
    sanji: 'q_sanji.json',
    sameReading: 'q_sameReading.json',
    onkun: 'q_onkun.json',
    meaning: 'q_meaning.json',
    sameBushu: 'q_sameBushu.json',
    readChoice: 'q_readChoice.json',
    addYomi: 'q_addYomi.json',
    yojiMeaning: 'q_yojiMeaning.json', jukujikun: 'q_jukujikun.json', ateji: 'q_ateji.json',
    kokuji: 'q_kokuji.json', variant: 'q_variant.json', kotowaza: 'q_kotowaza.json', classical: 'q_classical.json'
  };
  if (!files[field]) throw new Error('不明な分野です');
  const data = await loadJson(`${profile.dataRoot}/questions/${files[field]}`);
  return Array.isArray(data) ? data : (data.questions || data.items || []);
}

export async function loadBaseYomiQuestions() {
  if (!getGradeProfile().diagnostic.enabled) return [];
  const data = await loadJson(`${getDataRoot()}/questions/q_yomi_base.json`);
  return Array.isArray(data) ? data : (data.questions || data.items || []);
}

export function clearDataCache() {
  cache.clear();
}

export async function loadCoverage() {
  if (getGradeProfile().grade === 4) return null;
  return loadJson(`${getDataRoot()}/coverage.json`);
}

// 既存の共通参考教材。級の保存設定を切り替えない。
export async function loadContextSources() {
  const [context, usage, titles] = await Promise.all([
    loadJson('./data/source/upper-context-drafts.json'),
    loadJson('./data/source/upper-usage-drafts.json'),
    loadJson('./data/titles.json')
  ]);
  return { context, usage, titles };
}

export async function loadSupplementDrafts(){ return loadJson('./data/source/supplemental-vocab-drafts.json'); }

export async function loadContextSupplementDrafts(){ return loadJson('./data/source/supplemental-context-drafts.json'); }

// 固定版KanjiVGの級別筆順資料。実行時に外部CDNへ接続しない。
export async function loadStrokeManifest(){
  const {validateStrokeManifest}=await import('./stroke-reference.js');
  return validateStrokeManifest(await loadJson('./data/strokes/manifest.json'));
}
export async function loadStrokePacks(grade=10,manifest=null){
  const data=manifest||await loadStrokeManifest();
  const {validateStrokeManifest}=await import('./stroke-reference.js');
  const record=validateStrokeManifest(data).grades.find(x=>x.grade===grade);
  if(!record)throw Error('この級の筆順資料は準備中です。');
  return Promise.all(record.paths.map(p=>loadJson('./'+p)));
}
