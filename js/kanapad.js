// 漢検4級アプリ — OSの変換候補を出さない自作かな入力パッド
const KANA_KEYS = [
  'あ', 'い', 'う', 'え', 'お',
  'か', 'き', 'く', 'け', 'こ',
  'さ', 'し', 'す', 'せ', 'そ',
  'た', 'ち', 'つ', 'て', 'と',
  'な', 'に', 'ぬ', 'ね', 'の',
  'は', 'ひ', 'ふ', 'へ', 'ほ',
  'ま', 'み', 'む', 'め', 'も',
  'や', 'ゆ', 'よ',
  'ら', 'り', 'る', 'れ', 'ろ',
  'わ', 'を', 'ん', 'ー'
];

const DAKUTEN = {
  か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご',
  さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ',
  た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど',
  は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ', う: 'ゔ',
  が: 'か', ぎ: 'き', ぐ: 'く', げ: 'け', ご: 'こ',
  ざ: 'さ', じ: 'し', ず: 'す', ぜ: 'せ', ぞ: 'そ',
  だ: 'た', ぢ: 'ち', づ: 'つ', で: 'て', ど: 'と',
  ば: 'は', び: 'ひ', ぶ: 'ふ', べ: 'へ', ぼ: 'ほ', ゔ: 'う'
};

const HANDAKUTEN = {
  は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ',
  ば: 'ぱ', び: 'ぴ', ぶ: 'ぷ', べ: 'ぺ', ぼ: 'ぽ',
  ぱ: 'は', ぴ: 'ひ', ぷ: 'ふ', ぺ: 'へ', ぽ: 'ほ'
};

const SMALL = {
  あ: 'ぁ', い: 'ぃ', う: 'ぅ', え: 'ぇ', お: 'ぉ',
  や: 'ゃ', ゆ: 'ゅ', よ: 'ょ', つ: 'っ', わ: 'ゎ',
  ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お',
  ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', っ: 'つ', ゎ: 'わ'
};

function replaceLast(value, map) {
  if (!value) return value;
  const characters = Array.from(value);
  const last = characters[characters.length - 1];
  if (!map[last]) return value;
  characters[characters.length - 1] = map[last];
  return characters.join('');
}

export function createKanaPad(container, input, options = {}) {
  input.readOnly = true;
  input.setAttribute('inputmode', 'none');
  input.autocomplete = 'off';
  input.spellcheck = false;
  container.classList.add('kana-pad');
  // 五十音表の空きマスを残し、や・ゆ・よを各母音に揃える。
  const keys = options.vertical
    ? Array.from('あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもや ゆ よらりるれろわをんー ')
    : KANA_KEYS;
  container.innerHTML = `
    <div class="kana-grid" aria-label="50音かなパッド">
      ${keys.map((kana) => kana === ' ' ? '<span aria-hidden="true"></span>' : `<button type="button" data-kana="${kana}" aria-label="${kana}">${kana}</button>`).join('')}
    </div>
    <div class="kana-tools" aria-label="文字の変換と削除">
      <button type="button" data-convert="dakuten">゛<span>濁点</span></button>
      <button type="button" data-convert="handakuten">゜<span>半濁点</span></button>
      <button type="button" data-convert="small">小<span>小文字</span></button>
      <button type="button" data-action="delete">一字消す</button>
      <button type="button" data-action="clear">全部消す</button>
    </div>`;

  function emitChange() {
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (typeof options.onChange === 'function') options.onChange(input.value);
  }

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button || !container.contains(button) || button.disabled) return;
    if (button.dataset.kana) input.value += button.dataset.kana;
    if (button.dataset.convert === 'dakuten') input.value = replaceLast(input.value, DAKUTEN);
    if (button.dataset.convert === 'handakuten') input.value = replaceLast(input.value, HANDAKUTEN);
    if (button.dataset.convert === 'small') input.value = replaceLast(input.value, SMALL);
    if (button.dataset.action === 'delete') input.value = Array.from(input.value).slice(0, -1).join('');
    if (button.dataset.action === 'clear') input.value = '';
    emitChange();
  }

  container.addEventListener('click', onClick);
  return {
    clear() {
      input.value = '';
      emitChange();
    },
    setDisabled(disabled) {
      container.querySelectorAll('button').forEach((button) => { button.disabled = disabled; });
    },
    destroy() {
      container.removeEventListener('click', onClick);
    }
  };
}

