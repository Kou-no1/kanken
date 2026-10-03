// 漢検5〜10級データ生成 — 生成直前に級別教材の整合性を検査する
const REQUIRED_QUESTION_FILES = Object.freeze([
  'q_yomi', 'q_kakitori', 'q_bushu', 'q_strokes', 'q_okurigana', 'q_doon',
  'q_sameReading', 'q_onkun', 'q_sameBushu', 'q_readChoice', 'q_yomi_base',
  'q_kousei', 'q_taigi', 'q_yoji', 'q_goji', 'q_sanji', 'q_hitsujun', 'q_addYomi', 'q_meaning',
  'q_shikibetsu'
]);
const MANUAL_TEMPLATE_FIELDS = Object.freeze([
  'kousei', 'taigi', 'yoji', 'goji', 'sanji', 'hitsujun', 'addYomi', 'meaning', 'shikibetsu'
]);

function fail(profile, message) {
  throw new Error(`${profile.grade}級の生成検証: ${message}`);
}

export function validateGeneratedGrade(profile, characters, built, questions) {
  const items = built.internalItems;
  if (items.length !== profile.newKanjiCount) fail(profile, `新出字が${items.length}字です`);
  const chars = new Set(items.map((item) => item.char));
  if (chars.size !== items.length) fail(profile, '新出字が重複しています');
  if (characters.base.some((char) => chars.has(char))) fail(profile, '新出字と既習字が重複しています');
  if (new Set([...characters.base, ...chars]).size !== profile.scopeKanjiCount) fail(profile, '累計字数が不正です');

  const stepChars = built.steps.steps.flatMap((step) => step.chars);
  if (stepChars.length !== items.length || new Set(stepChars).size !== items.length) fail(profile, 'ステップの字が重複または不足しています');
  if (items.some((item) => !Number.isInteger(item.step) || item.step < 1)) fail(profile, 'stepが未設定です');
  for (const item of items) {
    for (const key of ['bushu', 'bushuRadical', 'bushuName']) if (!item[key]) fail(profile, `${item.char}の${key}が空です`);
    if (!Number.isInteger(item.strokes) || item.strokes < 1) fail(profile, `${item.char}の画数が不正です`);
    for (const word of item.words) {
      if (!['high', 'check', 'none', 'exclude'].includes(word.confidence)) fail(profile, `${word.w}のconfidenceが不正です`);
      if (word.confidence === 'high' && !/^[ぁ-ゖー]+$/.test(word.reading)) fail(profile, `${word.w}の一意読みが不正です`);
      const expectedUsable = word.confidence === 'high' && word.outside.length === 0;
      if (word.usableForQuestions !== expectedUsable) fail(profile, `${word.w}の使用可否が不正です`);
    }
  }

  for (const name of REQUIRED_QUESTION_FILES) if (!questions[name]) fail(profile, `${name}.jsonがありません`);
  const ids = new Set();
  for (const [name, data] of Object.entries(questions)) {
    if (!Array.isArray(data.questions)) fail(profile, `${name}.jsonのquestionsが配列ではありません`);
    for (const question of data.questions) {
      if (!question.id || ids.has(question.id)) fail(profile, `${name}.jsonの問題IDが空または重複です`);
      ids.add(question.id);
      if (question.mode === 'choice') {
        if (!Array.isArray(question.choices) || !question.choices.includes(question.answer)) fail(profile, `${question.id}の正解が選択肢にありません`);
        if (new Set(question.choices).size !== question.choices.length) fail(profile, `${question.id}の選択肢が重複しています`);
      }
    }
  }
  if (profile.baseKanjiCount === 0 && questions.q_yomi_base.questions.length !== 0) fail(profile, '基礎0字なのに読み診断があります');
  if (profile.baseKanjiCount > 0 && questions.q_yomi_base.questions.length === 0) fail(profile, '既習字の補充読み診断が空です');
  for (const name of ['q_sameReading', 'q_onkun', 'q_yomi_base']) {
    for (const question of questions[name].questions) {
      if (!question.prompt.includes('常用漢字表の音訓')) fail(profile, `${question.id}が用例中の表層音と常用漢字表の音訓を区別していません`);
    }
  }
  for (const field of MANUAL_TEMPLATE_FIELDS) {
    const data = questions[`q_${field}`];
    if (data.questions.length !== 0) fail(profile, `${field}の手作業テンプレートに問題が混入しています`);
    if (!data.schema || typeof data.schema !== 'object' || !data.example || typeof data.example !== 'object') fail(profile, `${field}のschemaまたはexampleがありません`);
    for (const key of ['id', 'field', 'mode', 'prompt', 'answer', 'explanation']) {
      if (!data.schema[key] || !data.example[key]) fail(profile, `${field}のテンプレートに${key}がありません`);
    }
    if (data.metadata.status !== 'manual-entry-template' || data.metadata.exampleIsQuestion !== false) fail(profile, `${field}のexample非出題設定がありません`);
    if (!data.metadata.note.includes('出題されません')) fail(profile, `${field}のexample非出題注記がありません`);
  }
}
