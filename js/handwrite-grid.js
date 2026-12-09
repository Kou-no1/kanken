// 熟語の各文字を独立したマスで練習する。正誤は従来通り自己採点。
import { createHandwriteCanvas } from './handwrite.js';
export function writingCharacters(answer) { return Array.from(String(answer ?? '').trim()).filter(c => !/\s/u.test(c)); }
export function mountWritingGrid(area, answer) {
  const chars = writingCharacters(answer);
  const original = area.querySelector('canvas');
  if (!original) throw new Error('手書き欄がありません');
  if (chars.length <= 1 || chars.length > 12) return createHandwriteCanvas(original);
  const grid = document.createElement('div');
  grid.className = 'compound-writing-grid';
  grid.setAttribute('role','group');
  grid.setAttribute('aria-label', chars.length+'文字の手書き回答欄');
  const entries = chars.map((char,i) => {
    const cell = document.createElement('div');
    const label = document.createElement('span');
    label.textContent = (i+1)+'文字目';
    const canvas = document.createElement('canvas');
    canvas.className = 'handwrite-canvas compound-canvas';
    canvas.setAttribute('aria-label',label.textContent+'の手書き欄');
    cell.append(label,canvas); grid.append(cell);
    return {char,canvas,api:null};
  });
  original.replaceWith(grid);
  let active = 0;
  entries.forEach((entry,i) => {
    entry.api = createHandwriteCanvas(entry.canvas);
    entry.activate = () => {active=i;};
    entry.canvas.addEventListener('pointerdown',entry.activate);
  });
  return {
    undo(){entries[active].api.undo();},
    clear(){entries.forEach(e=>e.api.clear());},
    showAnswer(){entries.forEach(e=>e.api.showAnswer(e.char));},
    hasInk(){return entries.every(e=>e.api.hasInk());},
    destroy(){entries.forEach(e=>{e.canvas.removeEventListener('pointerdown',e.activate);e.api.destroy();});}
  };
}
