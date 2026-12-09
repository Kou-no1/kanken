// 漢検4級アプリ — config.jsonの既定値と端末設定を合成する
import { loadConfig } from './data.js';
import { updateState } from './store.js';
import { getGradeProfile } from './grade-runtime.js';
import { chooseExamDate } from './exam-plan.js';

export async function initializeConfiguration() {
  const config = await loadConfig();
  let result;
  updateState((state) => {
    state.settings = state.settings || {};
    state.examDate = chooseExamDate(state, config.examDate);
    if (!state.settings.dailyNewCountCustomized && getGradeProfile().dailyNewOptions.includes(Number(config.dailyNewCount))) {
      state.dailyNewCount = Number(config.dailyNewCount);
    }
    result = { ...config, examDate: state.examDate, dailyNewCount: state.dailyNewCount };
    return state;
  });
  return result;
}
