// 漢検4級アプリ — 新出漢字のステップ単位の出題計画
export function chooseStepItems(kanji, count, completedSteps) {
  const currentStep = Math.max(1, Number(completedSteps) + 1);
  const exact = kanji.filter((item) => Number(item.step) === currentStep);

  // 割り当て済みデータでは全字を出す。最終Step 39の9字も切り捨てない。
  if (kanji.some((item) => Number.isInteger(item.step) && item.step > 0)) {
    return { step: currentStep, items: exact };
  }

  const safeCount = Math.max(1, Number(count) || 8);
  const offset = Number(completedSteps) * safeCount;
  return { step: currentStep, items: kanji.slice(offset, offset + safeCount) };
}
