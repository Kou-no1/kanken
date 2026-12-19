// ことばのたね v0.63 (c6a2315) test-engine.js の出題・縦組みを移植。
// 学年辞書の代わりに、選択級の照合済み語だけを渡す。学習記録は参照しない。
import { eligibleQuestion } from './worksheet.js';

const chars = word => Array.from(word);
const unique = values => [...new Set(values)];

export function shuffle(items, rng = Math.random) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// 一字穴埋めは照合済みの語から作る。読みと残りの文字が同じで正解が
// 複数になるとき、または単独の漢字で文脈がないときは書き取りにしない。
export function printWords(items) {
  const words = new Map(), clues = new Map();
  for (const q of items) {
    if (!eligibleQuestion(q) || !q.id || q.context) continue;
    const {word: w, reading: r, targetChar: target} = q;
    if (typeof w !== 'string' || typeof r !== 'string' || typeof target !== 'string'
      || !/^\p{Script=Han}$/u.test(target) || !w.includes(target)
      || !/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ー]{1,6}$/u.test(w)
      || !/^[\p{Script=Hiragana}ー]{1,9}$/u.test(r)) continue;
    const read = q.field === 'yomi';
    if (read ? q.answer !== r : q.answer !== target && q.answer !== w) continue;
    const mask = chars(w).map(k => k === target ? '□' : k).join('');
    const clue = mask + '|' + r;
    if (!clues.has(clue)) clues.set(clue, new Set());
    clues.get(clue).add(w);
    const key = w + '|' + r + '|' + target;
    const word = words.get(key) || {w, r, target, mask, clue, read: false};
    if (read) word.read = true;
    words.set(key, word);
  }
  return [...words.values()].map(word => ({
    ...word, write: word.mask.length > 1 && word.mask.split('□').length === 2
      && clues.get(word.clue).size === 1
  }));
}

function typeList(count, format) {
  if (format !== 'mix') return Array(count).fill(format);
  const readCount = Math.floor(count / 2);
  return [...Array(readCount).fill('read'), ...Array(count - readCount).fill('write')];
}

// ことばのたね generate と同様、候補の少ない書き取り枠を先に確保。
// 同じ漢字の別の語は、まだ出していない漢字が尽きてから使う。
export function generate(words, {count, format, targets = []}) {
  if (!Number.isInteger(count) || count < 1 || count > 100 ||
      !['mix', 'read', 'write'].includes(format)) throw new RangeError('invalid test options');
  const options = targets.length ? words.filter(w => targets.includes(w.target)) : words;
  const available = unique(options.filter(w => format === 'mix' || w[format]).map(w => w.w)).length;
  const types = typeList(Math.min(count, available), format);
  const order = types.map((_, i) => i).sort((a,b) => Number(types[a] === 'read') - Number(types[b] === 'read'));
  const used = new Set(), covered = new Set(), out = Array(types.length).fill(null);
  const visible = new Set(), hidden = new Set();
  function take(i, type, fresh) {
    // 他の設問に書き取りの正解が見えない組み合わせを優先。
    const shown = w => chars(type === 'read' ? w.w : w.mask);
    const usable = w => w[type] && !used.has(w.w) && (!fresh || !covered.has(w.target));
    const word = options.find(w => usable(w) && !(type === 'write' && visible.has(w.target))
      && !shown(w).some(k => hidden.has(k))) || options.find(usable);
    if (!word) return;
    if (type === 'write') hidden.add(word.target);
    shown(word).forEach(k => visible.add(k));
    used.add(word.w);
    covered.add(word.target);
    out[i] = {type, word, answer: type === 'read' ? word.r : word.target};
  }
  for (const fresh of [true, false]) {
    for (const i of order) if (!out[i]) take(i, types[i], fresh);
    if (format === 'mix') {
      for (const i of order) if (!out[i]) take(i, types[i] === 'read' ? 'write' : 'read', fresh);
    }
  }
  const questions = out.filter(Boolean).sort((a,b) => Number(a.type === 'write') - Number(b.type === 'write'));
  return {questions, covered: covered.size, uncovered: unique(targets).filter(k => !covered.has(k))};
}
export function verticalLines(runs,maxChars){
  const n=Math.max(1,Math.min(200,Math.floor(Number(maxChars)||1))),glyphs=[];
  for(const run of Array.isArray(runs)?runs:[])for(const ch of chars(String(run.text??"")))glyphs.push({ch,focus:run.focus===true});
  const lines=[];
  for(let i=0;i<glyphs.length;i+=n){
   let end=Math.min(glyphs.length,i+n);
   // Avoid placing punctuation at a new column's head where possible.
   if(end<glyphs.length&&end-i>1&&"、。）」』】〉》".includes(glyphs[end].ch))end--;
   lines.push(glyphs.slice(i,end));i=end-n;
  }
  return lines;
 }
export function printColumnOptions(layout,paperWidth,n){
  const vertical=layout.direction==="vertical",compact=layout.density==="compact"&&!layout.support,available=Math.max(20,paperWidth-18),cell=Number(layout.cell)||13;
  const maximum=Math.max(1,Math.min(n,Math.floor((available+1)/(vertical?(compact?cell+2:cell+10):(compact?78:130)))));
  const conventional=Math.max(1,Math.min(maximum,Math.floor(available/(vertical?cell+(compact?8:15):(compact?91:140)))));
  const balanced=Math.max(1,Math.min(maximum,Math.ceil(n/Math.ceil(n/maximum))));
  const options=compact?unique([balanced,maximum,Math.max(1,maximum-1),conventional,Math.max(1,Math.floor(conventional/2)),1]):unique([conventional,maximum,Math.max(1,conventional-1),Math.max(1,Math.floor(conventional/2)),1]);
  return options.filter(c=>c>0&&c<=n);
 }
