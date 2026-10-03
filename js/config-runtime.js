// 漢検4級アプリ — config.jsonの既定値と端末設定を合成する
import { loadConfig } from './data.js';
import { updateState } from './store.js';
import { getGradeProfile } from './grade-runtime.js';

export async function initializeConfiguration() {
  const config = await loadConfig();
  let result;
  updateState((state) => {
    state.settings = state.settings || {};
    if (!state.settings.examDateCustomized && /^\d{4}-\d{2}-\d{2}$/.test(config.examDate || '')) {
      state.examDate = config.examDate;
    }
    if (!state.settings.dailyNewCountCustomized && getGradeProfile().dailyNewOptions.includes(Number(config.dailyNewCount))) {
      state.dailyNewCount = Number(config.dailyNewCount);
    }
    result = { ...config, examDate: state.examDate, dailyNewCount: state.dailyNewCount };
    return state;
  });
  return result;
}
