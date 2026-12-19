// ことばのたね test-studio.js の縦書き出力。A4 の印刷可能幅で列数を決定。
import {printWords, shuffle, generate, verticalLines, printColumnOptions} from '../kanji-print.js';
import {splitWorksheet} from '../worksheet.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formats = {mix:'読み＋書き取り', read:'読み', write:'書き取り'};
const sizes = {compact:'標準・50問／枚', roomy:'大きめ・20問／枚'};
const outputs = {both:'問題と解答', problems:'問題だけ', answers:'解答だけ'};

function choices(key, values) {
  return '<div class="plan-options">' + Object.entries(values).map(([value, label]) =>
    `<button type="button" data-option="${key}" value="${value}">${label}</button>`).join('') + '</div>';
}

function verticalHTML(text, key = false) {
  return verticalLines([{text}], 9).map(line => line.map(({ch}) =>
    ch === '□' ? `<span class="kp-cell">${key ? esc(key) : ''}</span>` :
      `<span class="kp-glyph">${ch === 'ー' ? '<span style="display:inline-block;transform:rotate(90deg)">ー</span>' : esc(ch)}</span>`).join('')).join('');
}

function questionHTML(q, i, answer) {
  const read = q.type === 'read';
  const prompt = read ? q.word.w : q.word.r;
  const response = read ? (answer ? verticalHTML(q.answer) : '') : verticalHTML(q.word.mask, answer && q.answer);
  return `<div class="kp-item">
    <span class="kp-number">${i+1}<b>${read?'読':'書'}</b></span>
    <div class="kp-prompt">${verticalHTML(prompt)}</div>
    <div class="kp-response ${read?'kp-line':''}">${response}</div>
  </div>`;
}

function makeSheet(page, index, answer, cfg) {
  const {grade, title, size, total, pageCount, perPage, columns, format} = cfg;
  return `<section class="worksheet-paper kp-paper ${size} ${answer?'kp-key':''}">
    <div class="kp-content" style="--columns:${columns}">
      <header><span>まなびたね　｜　漢検まなび帖　${esc(grade)}</span>
        <strong>${answer?'解答':'問題'}　${index+1} / ${pageCount}</strong></header>
      <div class="kp-title"><h2>${esc(title || '漢字練習')}</h2>
        <span>${answer ? '全'+total+'問' : '名前　　　　　　　　　　　／ '+total+' 問'}</span></div>
      <p>${format!=='write'?'読 … 語の読みをひらがなで書こう。':''}　${format!=='read'?'書 … 読みに合う漢字を□に一字書こう。':''}</p>
      <div class="kp-grid">${page.map((q,i)=>questionHTML(q,index*perPage+i,answer)).join('')}</div>
      <footer>右上から左へ進みます。　｜　自主学習用の独自教材です。漢検の公式問題ではありません。</footer>
    </div></section>`;
}

export function renderKanjiPrint(outlet, items, grade, signal, extra = []) {
  const cfg = {grade, format:'mix', count:50, size:'compact', output:'both'};
  let words = shuffle(printWords(items));
  let expanded = extra.length ? shuffle(printWords([...items, ...extra])) : [];
  outlet.innerHTML = `<section class="plan-page worksheet-page kp-page">
    <div class="worksheet-controls">
      <div class="page-heading"><div><p class="page-eyebrow">${esc(grade)}・紙で練習</p>
        <h1>漢字プリントを作る</h1></div><a class="secondary-button" href="#/home">ホームへ</a></div>
      <div class="button-row"><a class="secondary-button" href="#/worksheet?mode=review">苦手・今日の復習プリント</a>
        <a class="secondary-button" href="#/family-pack">家庭学習パック</a></div>
      <article class="card plan-controls">
        ${extra.length ? '<label><input type="checkbox" data-extra>準2級の復習も含める（50問以上におすすめ）</label>' : ''}
        <h2>1. 何を練習する？</h2>${choices('format', formats)}
        <h2>2. 何問にする？</h2>
        ${choices('count',{10:'10問',20:'20問',30:'30問',50:'50問',80:'80問',100:'100問'})}
        <label class="kp-custom">自由に指定（1〜100問）<input type="number" inputmode="numeric" min="1" max="100" value="50" required data-count>問</label>
        <details class="kp-settings"><summary>漢字やタイトルを指定する</summary>
          <label>練習する漢字（空欄なら級全体）<input data-targets maxlength="200" placeholder="例　海山川"></label>
          <label>タイトル（12文字まで）<input data-title maxlength="12" placeholder="漢字練習"></label></details>
        <h2>3. 文字とマスの大きさ</h2>${choices('size', sizes)}
        <h2>4. 印刷するもの</h2>${choices('output', outputs)}
        <p class="source-note">この級の教材から照合済みの語を使います。同じ語を重ねず、できるだけ多くの漢字を出します。級別の読みの範囲は確認中です。</p>
        <div class="plan-status" role="status" data-summary></div>
        <div class="button-row"><button type="button" class="secondary-button" data-remix>問題を入れ替える</button>
          <button type="button" class="primary-button" data-print>印刷・PDF保存</button></div>
        <p class="source-note">A4縦・倍率100％・ヘッダーとフッターなしがおすすめです。</p>
      </article><h2>印刷プレビュー</h2>
    </div>
    <div class="worksheet-preview" data-preview></div>
  </section>`;
  const get = selector => outlet.querySelector(selector);
  const preview = get('[data-preview]'), status = get('[data-summary]'), count = get('[data-count]');
  function draw() {
    cfg.count = count.valueAsNumber;
    cfg.title = get('[data-title]').value.trim();
    const raw = get('[data-targets]').value.trim();
    cfg.targets = [...new Set(raw.match(/\p{Script=Han}/gu) || [])];
    for (const b of outlet.querySelectorAll('[data-option]')) {
      b.setAttribute('aria-pressed', String(String(cfg[b.dataset.option]) === b.value));
    }
    preview.replaceChildren();
    get('[data-print]').disabled = true;
    if (!count.validity.valid) {
      status.textContent = '問題数を1〜100の整数で入力してください。';
      return;
    }
    if (raw && !cfg.targets.length) {
      status.textContent = '練習する漢字を入力するか、欄を空にしてください。';
      return;
    }
    const includeExtra = get('[data-extra]')?.checked;
    cfg.grade = includeExtra ? grade + '・準2級' : grade;
    const {questions, covered, uncovered} = generate(includeExtra ? expanded : words, cfg);
    const reads = questions.filter(q => q.type === 'read').length;
    cfg.total = questions.length;
    const compact = cfg.size === 'compact';
    // 断裁余白を除いた幅184mm。番号と読みを上下に置き、記入欄を左に確保。
    const layout = {direction:'vertical', density:'compact', cell:compact?16:30};
    cfg.columns = printColumnOptions(layout, 202, compact?50:20)[0];
    cfg.perPage = cfg.columns * (compact ? 5 : 4);
    const pages = splitWorksheet(questions, cfg.perPage);
    cfg.pageCount = pages.length;
    const shortage = cfg.total < cfg.count ? '　同じ語を除くと、この条件で作れるのは'+cfg.total+'問です。' : '';
    const missing = uncovered.length ? '　出題されない漢字　'+uncovered.join('・') : '';
    status.textContent = cfg.total
      ? `${cfg.total}問（読み${reads}・書き取り${cfg.total-reads}）／対象漢字${covered}字　A4 合計${pages.length*(cfg.output==='both'?2:1)}枚${shortage}${missing}`
      : 'この条件で出せる問題がありません。漢字や分野を変えてください。'+missing;
    if (!cfg.total) return;
    const section = answer => pages.map((page,i) => makeSheet(page,i,answer,cfg)).join('');
    preview.innerHTML = (cfg.output==='answers'?'':section(false)) + (cfg.output==='problems'?'':section(true));
    get('[data-print]').disabled = false;
  }
  for (const b of outlet.querySelectorAll('[data-option]')) b.onclick = () => {
    if (b.dataset.option === 'count') count.value = b.value;
    else cfg[b.dataset.option] = b.value;
    draw();
  };
  for (const input of outlet.querySelectorAll('input')) input.oninput = draw;
  get('[data-remix]').onclick = () => {words = shuffle(words); expanded = shuffle(expanded); draw();};
  get('[data-print]').onclick = () => {if (!signal?.aborted) window.print();};
  document.body.classList.add('worksheet-route');
  draw();
  return () => document.body.classList.remove('worksheet-route');
}
