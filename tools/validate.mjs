// 漢字マスタ・検定設定・問題データの整合性を依存なしで検証する。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validatePhase9Data } from "./validate-phase9.mjs";
import { fieldByFile, generatedTargetCounts, knownTitles } from "./lib/validation-config.mjs";
import { validateSchoolData } from "./validate-school.mjs";
import { validateUpperData } from "./validate-upper.mjs";
import { dateOrdinal } from "../js/exam-plan.js";
import { validateRawSourceShape } from "./lib/raw-source-shapes.mjs";
const rootDir = fileURLToPath(new URL("..", import.meta.url));
const errors = [];
const warnings = [];

const elementaryKanjiSource = `
一 右 雨 円 王 音 下 火 花 貝 学 気 九 休 玉 金 空 月 犬 見 五 口 校 左 三 山 子 四 糸 字 耳 七 車 手 十 出 女 小 上 森 人 水 正 生 青 夕 石 赤 千 川 先 早 草 足 村 大 男 竹 中 虫 町 天 田 土 二 日 入 年 白 八 百 文 木 本 名 目 立 力 林 六
毎 肉 通 前 場 矢 光 近 角 引 妹 馬 弟 組 色 姉 考 兄 楽 羽 万 売 店 走 食 思 行 形 活 雲 明 買 点 多 心 紙 高 計 間 園 鳴 麦 電 太 新 寺 黄 元 丸 遠 毛 半 刀 体 親 自 合 言 岩 何 門 番 冬 台 図 時 谷 原 顔 科 夜 父 当 地 数 室 国 戸 汽 夏 野 風 東 池 西 社 黒 古 記 家 友 分 答 知 声 弱 今 午 帰 歌 用 聞 頭 茶 星 首 才 後 弓 画 曜 米 同 昼 晴 秋 細 語 牛 回 来 歩 道 長 切 週 作 工 魚 会 里 母 読 鳥 雪 春 算 公 京 海 理 方 内 朝 船 書 止 広 強 絵 話 北 南 直 線 少 市 交 教 外
由 氷 湯 炭 真 拾 仕 銀 開 悪 油 表 登 短 深 終 死 区 階 安 有 秒 等 談 進 習 使 苦 寒 暗 遊 病 動 着 世 集 始 具 感 医 予 品 童 注 整 住 指 君 漢 委 羊 負 農 柱 昔 重 歯 係 館 意 洋 部 波 丁 全 宿 詩 軽 岸 育 葉 服 配 帳 相 所 次 血 起 員 陽 福 倍 調 送 暑 事 決 期 院 様 物 箱 追 想 助 持 研 客 飲 落 平 畑 定 息 昭 式 県 究 運 流 返 発 庭 速 消 実 庫 急 泳 旅 勉 反 笛 族 商 写 湖 級 駅 両 放 坂 鉄 他 章 者 向 宮 央 緑 味 板 転 打 勝 主 幸 球 横 礼 命 皮 都 対 乗 守 港 去 屋 列 面 悲 度 待 植 取 号 橋 温 練 問 美 投 代 申 酒 根 業 化 路 役 鼻 豆 第 身 受 祭 曲 荷 和 薬 筆 島 題 神 州 皿 局 界
民 票 典 然 唱 産 健 泣 械 愛 無 標 伝 争 焼 散 験 給 害 案 約 不 徒 倉 照 残 固 挙 街 以 勇 夫 努 巣 城 氏 功 漁 各 衣 要 付 灯 束 縄 司 好 共 覚 位 養 府 働 側 臣 試 香 協 潟 茨 浴 阜 特 続 信 児 候 鏡 完 印 利 富 徳 卒 井 治 康 競 官 英 陸 副 栃 孫 成 滋 佐 極 管 栄 良 兵 奈 帯 省 辞 差 熊 関 媛 料 別 梨 隊 清 鹿 菜 訓 観 塩 量 辺 熱 達 静 失 最 軍 願 岡 輪 変 念 単 席 借 埼 郡 岐 億 類 便 敗 置 積 種 材 群 希 加 令 包 梅 仲 折 周 崎 径 季 果 冷 法 博 沖 節 祝 昨 景 旗 貨 例 望 阪 兆 説 順 札 芸 器 課 連 牧 飯 低 浅 初 刷 欠 機 芽 老 末 飛 底 戦 松 察 結 議 賀 労 満 必 的 選 笑 参 建 求 改 録 未
暴 非 停 設 招 士 航 許 解 圧 脈 費 提 絶 証 支 鉱 境 格 囲 務 備 程 祖 象 史 構 均 確 移 夢 評 適 素 賞 志 興 禁 額 因 迷 貧 統 総 条 枝 講 句 刊 永 綿 布 堂 造 状 師 告 型 幹 営 輸 婦 銅 像 常 資 混 経 慣 衛 余 武 導 増 情 飼 査 潔 眼 易 容 復 得 則 織 示 再 件 紀 益 略 複 毒 測 職 似 災 険 基 液 留 仏 独 属 制 識 妻 検 寄 演 領 粉 任 率 性 質 採 限 規 応 歴 編 燃 損 政 舎 際 現 喜 往 弁 能 貸 勢 謝 在 減 技 桜 保 破 態 精 授 財 故 義 可 墓 犯 団 製 修 罪 個 逆 仮 報 判 断 税 述 殺 護 久 価 豊 版 築 責 術 雑 効 旧 河 防 比 貯 績 準 酸 厚 救 過 貿 肥 張 接 序 賛 耕 居 快
幼 並 糖 宅 誠 縦 策 憲 危 胃 欲 陛 届 担 舌 縮 冊 源 机 異 翌 閉 難 探 宣 熟 蚕 厳 揮 遺 乱 片 乳 誕 専 純 至 己 貴 域 卵 補 認 段 泉 処 私 呼 疑 宇 覧 暮 納 暖 洗 署 姿 誤 吸 映 裏 宝 脳 値 染 諸 視 后 供 延 律 訪 派 宙 銭 除 詞 孝 胸 沿 臨 亡 拝 忠 善 承 誌 皇 郷 恩 朗 忘 背 著 奏 将 磁 紅 勤 我 論 棒 肺 庁 窓 傷 射 降 筋 灰 枚 俳 頂 創 障 捨 鋼 系 拡 幕 班 腸 装 蒸 尺 刻 敬 革 密 晩 潮 層 針 若 穀 警 閣 盟 否 賃 操 仁 樹 骨 劇 割 模 批 痛 蔵 垂 収 困 激 株 訳 秘 敵 臓 推 宗 砂 穴 干 郵 俵 展 存 寸 就 座 券 巻 優 腹 討 尊 盛 衆 済 絹 看 預 奮 党 退 聖 従 裁 権 簡
`;

function relative(filePath) {
  return path.relative(rootDir, filePath).split("\\").join("/");
}

function locate(text, needle) {
  const index = Math.max(0, text.indexOf(needle));
  const before = text.slice(0, index);
  return { line: before.split(/\r?\n/).length, column: index - before.lastIndexOf("\n") };
}

function report(collection, filePath, text, message, needle = "") {
  const place = locate(text, needle);
  collection.push(`${relative(filePath)}:${place.line}:${place.column} ${message}`);
}

function readJson(relativePath, required = true) {
  const filePath = path.join(rootDir, relativePath);
  if (!fs.existsSync(filePath)) {
    if (required) errors.push(`${relativePath}:1:1 ファイルがありません`);
    return null;
  }
  const text = fs.readFileSync(filePath, "utf8");
  try {
    return { filePath, text, data: JSON.parse(text) };
  } catch (error) {
    const match = String(error.message).match(/position\s+(\d+)/i);
    const index = match ? Number(match[1]) : 0;
    const before = text.slice(0, index);
    const line = before.split(/\r?\n/).length;
    const column = index - before.lastIndexOf("\n");
    errors.push(`${relativePath}:${line}:${column} JSONとして解析できません: ${error.message}`);
    return null;
  }
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function kanjiChars(value) {
  return String(value ?? "").match(/[\u3400-\u9fff\uf900-\ufaff]/g) || [];
}

function normalizeChoice(choice) {
  if (!isObject(choice)) return String(choice);
  return String(choice.value ?? choice.id ?? choice.text ?? choice.label ?? "");
}

function answerValues(answer) {
  return (Array.isArray(answer) ? answer : [answer]).map((value) => String(value));
}

function furiganaText(furigana) {
  if (Array.isArray(furigana)) return furigana.map((item) => isObject(item) ? item.text : "").join("");
  if (isObject(furigana)) return Object.keys(furigana).join("");
  return "";
}

function katakanaToHiragana(value) {
  return String(value).replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
}

function validateKanjiMaster(record) {
  if (!record) return { items: [], chars: new Set(), words: new Map() };
  const items = Array.isArray(record.data) ? record.data : record.data.kanji;
  if (!Array.isArray(items)) {
    report(errors, record.filePath, record.text, "ルートは配列、または kanji 配列を持つオブジェクトにしてください");
    return { items: [], chars: new Set(), words: new Map() };
  }
  const chars = new Set();
  const words = new Map();
  for (const [index, item] of items.entries()) {
    const marker = isObject(item) && typeof item.char === "string" ? `"char": "${item.char}"` : "\"kanji\"";
    if (!isObject(item)) {
      report(errors, record.filePath, record.text, `kanji[${index}] はオブジェクトではありません`, marker);
      continue;
    }
    const requiredStrings = ["char", "bushu", "bushuName"];
    for (const key of requiredStrings) {
      if (typeof item[key] !== "string" || item[key].length === 0) {
        report(errors, record.filePath, record.text, `${item.char || `kanji[${index}]`} の ${key} は空でない文字列が必要です`, marker);
      }
    }
    if (kanjiChars(item.char).length !== 1 || [...item.char].length !== 1) {
      report(errors, record.filePath, record.text, `${item.char || `kanji[${index}]`} の char は漢字1字にしてください`, marker);
    }
    if (chars.has(item.char)) report(errors, record.filePath, record.text, `char「${item.char}」が重複しています`, marker);
    chars.add(item.char);
    if (!Array.isArray(item.on) || item.on.length === 0 || item.on.some((reading) => !/^[ァ-ヶー]+$/.test(reading))) {
      report(errors, record.filePath, record.text, `「${item.char}」の on はカタカナ読みを1件以上持つ配列にしてください`, marker);
    }
    if (record.data.metadata?.scope?.includes("シ") && !item.on?.some((reading) => reading.startsWith("シ"))) {
      report(errors, record.filePath, record.text, `「${item.char}」には「シ」で始まる音読みがありません`, marker);
    }
    if (!Array.isArray(item.kun) || item.kun.some((reading) => !/^[ぁ-ゖー]+(?:-[ぁ-ゖー]+)?$/.test(reading))) {
      report(errors, record.filePath, record.text, `「${item.char}」の kun はひらがな（送り仮名は-区切り）の配列にしてください`, marker);
    }
    if (!Number.isInteger(item.strokes) || item.strokes < 1 || item.strokes > 64) {
      report(errors, record.filePath, record.text, `「${item.char}」の strokes が不正です`, marker);
    }
    if (!Number.isInteger(item.step) || item.step < 1 || item.step > 39) {
      report(errors, record.filePath, record.text, `「${item.char}」の step は1〜39の整数にしてください`, marker);
    }
    if (!Array.isArray(item.words) || item.words.length !== 3) {
      report(errors, record.filePath, record.text, `「${item.char}」の words は3件必要です`, marker);
      continue;
    }
    for (const word of item.words) {
      if (!isObject(word) || typeof word.w !== "string" || typeof word.r !== "string") {
        report(errors, record.filePath, record.text, `「${item.char}」の熟語は {w, r} 形式にしてください`, marker);
        continue;
      }
      const wordChars = kanjiChars(word.w);
      if (wordChars.length !== 2 || wordChars.join("") !== word.w) {
        report(errors, record.filePath, record.text, `「${word.w}」は漢字2字の熟語ではありません`, `"w": "${word.w}"`);
      }
      if (!word.w.includes(item.char)) {
        report(errors, record.filePath, record.text, `熟語「${word.w}」に対象字「${item.char}」がありません`, `"w": "${word.w}"`);
      }
      if (!/^[ぁ-ゖー]+$/.test(word.r)) {
        report(errors, record.filePath, record.text, `熟語「${word.w}」の読みはひらがなで指定してください`, `"r": "${word.r}"`);
      }
      if (!words.has(word.w)) words.set(word.w, new Set());
      words.get(word.w).add(word.r);
    }
  }
  const expected = record.data.metadata?.sampleCount;
  if (Number.isInteger(expected) && expected !== items.length) {
    report(errors, record.filePath, record.text, `metadata.sampleCount (${expected}) と実件数 (${items.length}) が一致しません`, "\"sampleCount\"");
  }
  return { items, chars, words };
}

function validateScope(record, master) {
  const allowed = new Set([...elementaryKanji, ...master.chars]);
  for (const item of master.items) {
    for (const word of item.words || []) {
      for (const char of kanjiChars(word.w)) {
        if (!allowed.has(char)) report(errors, record.filePath, record.text, `熟語「${word.w}」の「${char}」は小学校配当または現在の4級マスタにありません`, `"w": "${word.w}"`);
      }
    }
  }
  return allowed;
}

function validateExamConfig(record) {
  if (!record) return new Set();
  const fields = record.data.fields;
  if (!Array.isArray(fields) || fields.length !== 10) {
    report(errors, record.filePath, record.text, "fields は10分野の配列にしてください", "\"fields\"");
    return new Set();
  }
  const ids = new Set();
  let questions = 0;
  let points = 0;
  for (const field of fields) {
    const marker = `"id": "${field.id}"`;
    if (!fieldByFile.has(`q_${field.id}.json`)) report(errors, record.filePath, record.text, `未知の分野ID「${field.id}」です`, marker);
    if (ids.has(field.id)) report(errors, record.filePath, record.text, `分野ID「${field.id}」が重複しています`, marker);
    ids.add(field.id);
    if (!Number.isInteger(field.questionCount) || field.questionCount < 1) report(errors, record.filePath, record.text, `「${field.id}」の questionCount が不正です`, marker);
    if (!Number.isInteger(field.pointsPerQuestion) || field.pointsPerQuestion < 1) report(errors, record.filePath, record.text, `「${field.id}」の pointsPerQuestion が不正です`, marker);
    if (field.maxPoints !== field.questionCount * field.pointsPerQuestion) report(errors, record.filePath, record.text, `「${field.id}」の maxPoints が問数×配点と一致しません`, marker);
    questions += field.questionCount || 0;
    points += field.maxPoints || 0;
  }
  if (questions !== record.data.totalQuestions || questions !== 120) report(errors, record.filePath, record.text, `分野別の合計問数が120ではありません（${questions}問）`, "\"totalQuestions\"");
  if (points !== record.data.totalPoints || points !== 200) report(errors, record.filePath, record.text, `合計点が200ではありません（${points}点）`, "\"totalPoints\"");
  if (record.data.passScore !== 140) report(errors, record.filePath, record.text, "passScore は140にしてください", "\"passScore\"");
  return ids;
}

function validateSteps(record, master) {
  if (!record) return;
  const steps = record.data.steps;
  if (!Array.isArray(steps) || steps.length !== 39) {
    report(errors, record.filePath, record.text, "steps は39件必要です", "\"steps\"");
    return;
  }
  const assigned = new Map();
  for (const [index, step] of steps.entries()) {
    const marker = `"id": ${step.id}`;
    if (step.id !== index + 1) report(errors, record.filePath, record.text, `step id は連番にしてください（位置${index + 1}）`, marker);
    const expectedCapacity = step.id === 39 ? 9 : 8;
    if (step.capacity !== expectedCapacity) report(errors, record.filePath, record.text, `Step ${step.id} の capacity は${expectedCapacity}です`, marker);
    if (!Array.isArray(step.chars) || step.chars.length > expectedCapacity) report(errors, record.filePath, record.text, `Step ${step.id} の chars が不正です`, marker);
    for (const char of step.chars || []) {
      if (!master.chars.has(char)) report(errors, record.filePath, record.text, `Step ${step.id} の「${char}」はkanji4.jsonにありません`, marker);
      if (assigned.has(char)) report(errors, record.filePath, record.text, `「${char}」がStep ${assigned.get(char)}とStep ${step.id}に重複しています`, marker);
      assigned.set(char, step.id);
    }
  }
  for (const item of master.items) {
    if (!assigned.has(item.char)) report(errors, record.filePath, record.text, `「${item.char}」がどのStepにも割り当てられていません`);
    if (assigned.get(item.char) !== item.step) report(errors, record.filePath, record.text, `「${item.char}」のstep値とsteps.jsonの割り当てが一致しません`);
  }
  if (record.data.metadata?.populatedCount !== assigned.size) report(errors, record.filePath, record.text, `metadata.populatedCount (${record.data.metadata?.populatedCount}) と割当数 (${assigned.size}) が一致しません`, "\"populatedCount\"");
}

function validateExceptions(record, allowed, knownWords) {
  if (!record) return;
  const readings = record.data.readings;
  if (!Array.isArray(readings)) {
    report(errors, record.filePath, record.text, "readings は配列にしてください", "\"readings\"");
    return;
  }
  const seen = new Set();
  for (const entry of readings) {
    const marker = `"word": "${entry.word}"`;
    if (!isObject(entry) || typeof entry.word !== "string" || typeof entry.reading !== "string" || !["熟字訓", "当て字"].includes(entry.type)) {
      report(errors, record.filePath, record.text, "例外は {word, reading, type} 形式で、typeは熟字訓または当て字にしてください", marker);
      continue;
    }
    const key = `${entry.word}:${entry.reading}`;
    if (seen.has(key)) report(errors, record.filePath, record.text, `例外「${key}」が重複しています`, marker);
    seen.add(key);
    if (!/^[ぁ-ゖー]+$/.test(entry.reading)) report(errors, record.filePath, record.text, `例外「${entry.word}」の読みはひらがなにしてください`, marker);
    for (const char of kanjiChars(entry.word)) {
      if (!allowed.has(char)) report(errors, record.filePath, record.text, `例外「${entry.word}」の「${char}」は学習範囲外です`, marker);
    }
    if (!knownWords.has(entry.word)) knownWords.set(entry.word, new Set());
    knownWords.get(entry.word).add(entry.reading);
  }
}

function validateQuestionFile(record, expectedField, fieldIds, allowed, master, knownWords) {
  const questions = Array.isArray(record.data) ? record.data : record.data.questions;
  const diagnostic = path.basename(record.filePath) === "q_yomi_base.json";
  const radicalChars = expectedField === "bushu"
    ? new Set(master.items.flatMap((item) => kanjiChars(item.bushu)))
    : new Set();
  const isAllowedAnswerChar = (char) => allowed.has(char) || radicalChars.has(char);
  if (!Array.isArray(questions)) {
    report(errors, record.filePath, record.text, "ルートは配列、または questions 配列を持つオブジェクトにしてください");
    return;
  }
  const seenIds = new Set();
  const correctPositions = [];
  for (const [index, question] of questions.entries()) {
    const marker = isObject(question) && question.id ? `"id": "${question.id}"` : "\"questions\"";
    if (!isObject(question)) {
      report(errors, record.filePath, record.text, `questions[${index}] はオブジェクトではありません`, marker);
      continue;
    }
    for (const key of ["id", "field", "prompt", "explanation"]) {
      if (typeof question[key] !== "string" || question[key].length === 0) report(errors, record.filePath, record.text, `問題${index + 1}の ${key} は空でない文字列が必要です`, marker);
    }
    if (!(typeof question.answer === "string" || (Array.isArray(question.answer) && question.answer.length > 0))) report(errors, record.filePath, record.text, `問題「${question.id || index + 1}」に answer がありません`, marker);
    if (diagnostic && katakanaToHiragana(question.sourceReading || "").split("-").join("") !== question.answer) report(errors, record.filePath, record.text, `診断問題「${question.id}」のanswerがsourceReadingと一致しません`, marker);
    if (seenIds.has(question.id)) report(errors, record.filePath, record.text, `問題ID「${question.id}」が重複しています`, marker);
    seenIds.add(question.id);
    if (!fieldIds.has(question.field) || question.field !== expectedField) report(errors, record.filePath, record.text, `問題「${question.id}」の field は「${expectedField}」にしてください`, marker);
    if (question.targetChar !== undefined && !allowed.has(question.targetChar)) report(errors, record.filePath, record.text, `問題「${question.id}」の targetChar「${question.targetChar}」は学習範囲にありません`, marker);

    const covered = furiganaText(question.furigana);
    for (const char of kanjiChars(question.prompt)) {
      if (!allowed.has(char) && !covered.includes(char)) report(errors, record.filePath, record.text, `問題「${question.id}」の範囲外字「${char}」にふりがな指定がありません`, marker);
    }
    for (const answer of answerValues(question.answer)) {
      for (const char of kanjiChars(answer)) {
        if (!isAllowedAnswerChar(char)) report(errors, record.filePath, record.text, `問題「${question.id}」の解答字「${char}」は学習範囲外です`, marker);
      }
    }
    if (!diagnostic && question.field === "yomi" && typeof question.answer === "string") {
      const explicitWord = question.word ?? question.targetWord ?? question.term;
      const mentionedWords = [...knownWords.keys()].filter((word) => question.prompt.includes(word));
      const targetWord = explicitWord || mentionedWords.find((word) => !question.targetChar || word.includes(question.targetChar));
      if (targetWord && knownWords.has(targetWord) && !knownWords.get(targetWord).has(question.answer)) {
        report(errors, record.filePath, record.text, `問題「${question.id}」の「${targetWord}」の読み「${question.answer}」はマスタまたは例外表と一致しません`, marker);
      } else if (targetWord && [...targetWord].length === 1 && master.chars.has(targetWord)) {
        const item = master.items.find((entry) => entry.char === targetWord);
        const readings = new Set([
          ...(item.on || []).map(katakanaToHiragana),
          ...(item.kun || []).map((reading) => reading.split("-").join(""))
        ]);
        if (!readings.has(question.answer)) report(errors, record.filePath, record.text, `問題「${question.id}」の読み「${question.answer}」は「${targetWord}」の音訓表にありません`, marker);
      }
    }

    if (question.choices !== undefined) {
      if (!Array.isArray(question.choices) || question.choices.length < 2) {
        report(errors, record.filePath, record.text, `問題「${question.id}」の choices は2件以上必要です`, marker);
      } else {
        const normalized = question.choices.map(normalizeChoice);
        if (new Set(normalized).size !== normalized.length) report(errors, record.filePath, record.text, `問題「${question.id}」の選択肢が重複しています`, marker);
        for (const value of normalized) {
          for (const char of kanjiChars(value)) {
            if (!isAllowedAnswerChar(char)) report(errors, record.filePath, record.text, `問題「${question.id}」の選択肢「${value}」に範囲外字「${char}」があります`, marker);
          }
        }
        const flags = question.choices.map((choice) => isObject(choice) && choice.correct === true);
        const flagged = flags.reduce((count, value) => count + Number(value), 0);
        let correctIndex = Number.isInteger(question.correctIndex) ? question.correctIndex : -1;
        if (flagged > 0) {
          if (flagged !== 1) report(errors, record.filePath, record.text, `問題「${question.id}」の correct:true は1件だけにしてください`, marker);
          correctIndex = flags.indexOf(true);
        } else {
          const matches = normalized.map((value) => answerValues(question.answer).includes(value));
          const count = matches.reduce((sum, value) => sum + Number(value), 0);
          if (count !== 1 && correctIndex < 0) report(errors, record.filePath, record.text, `問題「${question.id}」の正解が選択肢内でちょうど1件になっていません`, marker);
          if (count === 1) correctIndex = matches.indexOf(true);
        }
        if (correctIndex < 0 || correctIndex >= question.choices.length) report(errors, record.filePath, record.text, `問題「${question.id}」の正解位置が不正です`, marker);
        else correctPositions.push(correctIndex);
      }
    }
  }
  if (Number.isInteger(record.data.metadata?.count) && record.data.metadata.count !== questions.length) report(errors, record.filePath, record.text, `metadata.count と問題実数が一致しません`, "\"count\"");
  if (correctPositions.length >= 5) {
    const counts = new Map();
    for (const position of correctPositions) counts.set(position, (counts.get(position) || 0) + 1);
    const max = Math.max(...counts.values());
    if (max > Math.ceil(correctPositions.length / 2)) report(errors, record.filePath, record.text, `正解位置が偏っています（${correctPositions.length}問中${max}問が同じ位置）`);
  }
}

function validateQuestions(fieldIds, allowed, master, knownWords) {
  const questionDir = path.join(rootDir, "data", "questions");
  if (!fs.existsSync(questionDir)) {
    warnings.push("data/questions: 問題データはまだありません（追加時に自動検証します）");
    return;
  }
  const files = fs.readdirSync(questionDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"));
  for (const entry of files) {
    const record = readJson(path.join("data", "questions", entry.name));
    if (!record) continue;
    const expectedField = fieldByFile.get(entry.name);
    if (!expectedField) {
      report(warnings, record.filePath, record.text, "既定外の問題JSONなので共通検証を省略しました");
      continue;
    }
    validateQuestionFile(record, expectedField, fieldIds, allowed, master, knownWords);
    const targetCount = generatedTargetCounts.get(entry.name);
    const questions = Array.isArray(record.data) ? record.data : record.data.questions;
    if (targetCount && Array.isArray(questions) && questions.length !== targetCount) {
      report(errors, record.filePath, record.text, `${entry.name}は${targetCount}問必要です（${questions.length}問）`, '"questions"');
    }
  }
  for (const fileName of fieldByFile.keys()) {
    if (!files.some((entry) => entry.name === fileName)) warnings.push(`data/questions/${fileName}: 問題ファイルはまだありません`);
  }
}

function validateTitles(record) {
  if (!record) return;
  const titles = Array.isArray(record.data) ? record.data : record.data.titles;
  if (!Array.isArray(titles)) {
    report(errors, record.filePath, record.text, "ルートは配列、または titles 配列を持つオブジェクトにしてください");
    return;
  }
  if (titles.length !== 14) report(errors, record.filePath, record.text, `称号は14段必要です（${titles.length}段）`, "\"titles\"");
  const ranks = new Set();
  const words = new Set();
  const conditions = new Set();
  const allowedTypes = new Set(["firstLaunch", "streak", "masteredKanji", "retryCount", "mockCompleted", "mockScore", "mockTimeAndScore"]);
  for (const [index, title] of titles.entries()) {
    const marker = isObject(title) && title.word ? `"word": "${title.word}"` : "\"titles\"";
    if (!isObject(title)) { report(errors, record.filePath, record.text, `titles[${index}] はオブジェクトではありません`, marker); continue; }
    const rank = Number(title.rank);
    if (!Number.isInteger(rank) || rank < 1 || rank > 14 || ranks.has(rank)) report(errors, record.filePath, record.text, `称号「${title.word || index + 1}」のrankが不正または重複しています`, marker);
    ranks.add(rank);
    if ([...String(title.word || "")].length !== 4 || kanjiChars(title.word).length !== 4) report(errors, record.filePath, record.text, `称号「${title.word || index + 1}」は四字熟語にしてください`, marker);
    if (!knownTitles.has(title.word)) report(errors, record.filePath, record.text, `称号「${title.word}」は検証済み四字熟語一覧にありません`, marker);
    else if (knownTitles.get(title.word) !== title.reading) report(errors, record.filePath, record.text, `称号「${title.word}」の読みは「${knownTitles.get(title.word)}」です`, marker);
    if (words.has(title.word)) report(errors, record.filePath, record.text, `称号「${title.word}」が重複しています`, marker);
    words.add(title.word);
    for (const key of ["meaning", "example"]) if (typeof title[key] !== "string" || !title[key].trim()) report(errors, record.filePath, record.text, `称号「${title.word}」の${key}が空です`, marker);
    const condition = title.condition;
    if (!isObject(condition) || !allowedTypes.has(condition.type)) { report(errors, record.filePath, record.text, `称号「${title.word}」の獲得条件が不正です`, marker); continue; }
    const signature = JSON.stringify(condition);
    if (conditions.has(signature)) report(errors, record.filePath, record.text, `称号「${title.word}」の獲得条件が他と重複しています`, marker);
    conditions.add(signature);
    const value = condition.value;
    if (condition.type === "firstLaunch" && Number(value) !== 1) report(errors, record.filePath, record.text, "firstLaunchの値は1にしてください", marker);
    if (condition.type === "masteredKanji" && (!Number.isFinite(Number(value)) || Number(value) < 1 || Number(value) > 313)) report(errors, record.filePath, record.text, `称号「${title.word}」の習得字数は1〜313にしてください`, marker);
    if (condition.type === "mockScore" && (!Number.isFinite(Number(value)) || Number(value) < 1 || Number(value) > 200)) report(errors, record.filePath, record.text, `称号「${title.word}」の模試得点は1〜200にしてください`, marker);
    if (["streak", "retryCount", "mockCompleted"].includes(condition.type) && (!Number.isFinite(Number(value)) || Number(value) < 1)) report(errors, record.filePath, record.text, `称号「${title.word}」の条件値は正の数にしてください`, marker);
    if (condition.type === "mockTimeAndScore" && (!isObject(value) || Number(value.minScore) < 1 || Number(value.minScore) > 200 || Number(value.maxSeconds) < 1 || Number(value.maxSeconds) > 3600)) report(errors, record.filePath, record.text, `称号「${title.word}」の時間・得点条件は到達可能な値にしてください`, marker);
  }
  for (let rank = 1; rank <= 14; rank += 1) if (!ranks.has(rank)) report(errors, record.filePath, record.text, `称号rank ${rank} がありません`, "\"titles\"");
  if (titles.find((title) => Number(title.rank) === 14)?.word !== "一騎当千") report(errors, record.filePath, record.text, "14段は一騎当千にしてください", "\"rank\": 14");
}

function validateAppConfig(record) {
  if (!record) return;
  const config = record.data;
  if (!isObject(config)) { report(errors, record.filePath, record.text, "config.jsonはオブジェクトにしてください"); return; }
  if (config.examDate !== "") {
    if (dateOrdinal(config.examDate)===null) report(errors, record.filePath, record.text, "examDateは未設定（空文字）または実在するYYYY-MM-DDの日付にしてください", "\"examDate\"");
    else {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const exam = new Date(config.examDate+"T00:00:00");
      if (exam < today) report(errors, record.filePath, record.text, "既定のexamDateが過ぎています。未設定にしてください", "\"examDate\"");
    }
  }
  for (const key of ["gasUrl", "syncToken"]) if (typeof config[key] !== "string") report(errors, record.filePath, record.text, `${key}は文字列にしてください`, `"${key}"`);
  if (Number(config.totalKanji) !== 313) report(errors, record.filePath, record.text, "totalKanjiは313にしてください", "\"totalKanji\"");
}

function validateHeaderComments() {
  const roots = ["css", "js", "data", "gas", "tools"];
  const files = ["index.html", "manifest.json", "sw.js", ".gitignore", "AGENTS.md", "README.md"];
  function collect(directory) {
    for (const entry of fs.readdirSync(path.join(rootDir, directory), { withFileTypes: true })) {
      const name = path.join(directory, entry.name);
      if (entry.isDirectory()) { if (entry.name!=='.cache' && entry.name!=='out') collect(name); } else files.push(name);
    }
  }
  roots.forEach((directory) => { if (fs.existsSync(path.join(rootDir, directory))) collect(directory); });
  for (const file of files) {
    if (["data/kanji4.json", "data/kanji4.seed.json", "data/kanji_base1026.json", "data/jukugo_readings.json", "data/exceptions_jukujikun.json", "data/source/常用漢字表本表.json", "data/source/常用漢字表付表.json"].includes(file.split("\\").join("/"))) continue;
    const extension = path.extname(file).toLowerCase();
    if (![".js", ".mjs", ".css", ".html", ".json", ".gs", ".md", ""].includes(extension)) continue;
    const text = fs.readFileSync(path.join(rootDir, file), "utf8");
    let valid = false;
    if ([".js", ".mjs", ".css", ".gs"].includes(extension)) valid = /^\s*\/[/\*]/.test(text);
    else if (extension === ".html") valid = text.slice(0, 200).includes("<!--");
    else if (extension === ".json") {
      try {
        const data = JSON.parse(text),raw=validateRawSourceShape(file.split("\\").join("/"),data);
        valid = raw===null ? isObject(data) && (typeof data._comment === "string" || isObject(data.metadata)) : raw;
      } catch { valid = false; }
    } else valid = /^\s*#/.test(text);
    if (!valid) errors.push(`${file}:1:1 簡潔な日本語のヘッダーコメントまたはメタデータがありません`);
  }
}

function validateServiceWorkerAssets() {
  const file = "sw.js";
  const text = fs.readFileSync(path.join(rootDir, file), "utf8");
  const block = text.match(/const APP_SHELL\s*=\s*\[([\s\S]*?)\];/);
  if (!block) { errors.push(`${file}:1:1 APP_SHELLが見つかりません`); return; }
  const assets = [...block[1].matchAll(/['"](\.\/[^'"]*)['"]/g)].map((match) => match[1]);
  if (new Set(assets).size !== assets.length) errors.push(`${file}:1:1 APP_SHELLに重複があります`);
  for (const asset of assets) {
    const target = path.join(rootDir, asset.replace(/^\.\//, ""));
    if (!fs.existsSync(target)) errors.push(`${file}:1:1 キャッシュ対象がありません: ${asset}`);
  }
}

const kanjiRecord = readJson(path.join("data", "kanji4.json"));
const examRecord = readJson(path.join("data", "exam_config.json"));
const stepsRecord = readJson(path.join("data", "steps.json"));
const exceptionsRecord = readJson(path.join("data", "exceptions.json"));
const titlesRecord = readJson(path.join("data", "titles.json"));
const configRecord = readJson(path.join("data", "config.json"));
const baseRecord = readJson(path.join("data", "kanji_base1026.json"));
const seedRecord = readJson(path.join("data", "kanji4.seed.json"));
const jukujikunRecord = readJson(path.join("data", "exceptions_jukujikun.json"));
const jukugoRecord = readJson(path.join("data", "jukugo_readings.json"));
const { master, allowed, baseCount, jukugoCounts } = validatePhase9Data({
  kanjiRecord, seedRecord, baseRecord, jukujikunRecord, jukugoRecord, errors, warnings, report, kanjiChars
});
const fieldIds = validateExamConfig(examRecord);
validateSteps(stepsRecord, master);
validateExceptions(exceptionsRecord, allowed, master.words);
validateQuestions(fieldIds, allowed, master, master.words);
validateTitles(titlesRecord);
validateAppConfig(configRecord);
validateHeaderComments();
validateServiceWorkerAssets();
try { const school = await validateSchoolData(); process.stdout.write(`学校級検証: ${school.summary.join(" / ")}\n`); }
catch (error) { errors.push(`data/grades:1:1 ${error.message}`); }
try { const upper = await validateUpperData(); process.stdout.write(`上位級検証: ${upper.map(x => x.grade).join(" / ")}\n`); }
catch (error) { errors.push(`data/grades/upper:1:1 ${error.message}`); }

process.stdout.write(`範囲基準: ${baseCount}字 / 熟語読み: ${master.readingStats.fullReadings}件 / 問題利用可: ${master.readingStats.usable}件 / 範囲外除外: ${master.readingStats.outOfRange}件\n`);
process.stdout.write(`読みconfidence: high ${jukugoCounts.high} / check ${jukugoCounts.check} / none ${jukugoCounts.none} / exclude ${jukugoCounts.exclude}\n`);
process.stdout.write(`要確認部首 (${master.checkChars.length}字): ${master.checkChars.join(" ") || "なし"}\n`);
for (const warning of warnings) process.stderr.write(`警告: ${warning}\n`);
if (errors.length > 0) {
  for (const error of errors) process.stderr.write(`エラー: ${error}\n`);
  process.stderr.write(`検証失敗: エラー ${errors.length}件、警告 ${warnings.length}件\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`検証成功: エラー 0件、警告 ${warnings.length}件（漢字 ${master.items.length}字）\n`);
}
