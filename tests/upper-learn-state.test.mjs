import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hydrateReferencePool} from '../upper/upper-candidate-pool.js';
import {VERSION, newState, parseState, rateStudyCard, selectStudyCards} from '../upper/learn-state.js';

const now = Date.UTC(2026, 0, 1);
const day = 86_400_000;
const missingId = 'missing-card';

for (const grade of ['pre1', 'one']) {
  const url = new URL('../upper/data/reference-' + grade + '.json', import.meta.url);
  const {reference, byId} = hydrateReferencePool(JSON.parse(readFileSync(url, 'utf8')), grade);
  const {id} = reference[0];
  const parse = raw => parseState(raw, grade, byId);
  const rated = () => rateStudyCard(newState(grade), byId, id, 'good', now);
  const review = (state, time) =>
    selectStudyCards(reference, state, {mode: 'review', now: time}).map(card => card.id);

  test(grade + ' 記録がないときは毎回新しい空の記録を返す', () => {
    const a = parse(null);
    const b = parse(undefined);
    assert.deepEqual(a, {version: 1, revision: VERSION, grade, ratings: {}});
    assert.deepEqual(b, a);
    assert.notEqual(a, b);
    assert.notEqual(a.ratings, b.ratings);
  });

  test(grade + ' 自己評価の記録をJSONから復元できる', () => {
    const state = rated();
    assert.deepEqual(parse(JSON.stringify(state)), state);
  });

  test(grade + ' 末尾が欠けたJSONを拒否する', () => {
    const broken = JSON.stringify(rated()).slice(0, -1);
    assert.throws(() => parse(broken), {name: 'SyntaxError', message: /JSON/i});
  });

  const mismatch = '記録の版・級が不一致';
  const invalid = '記録の形式不正';
  for (const [label, message, change] of [
    ['version', mismatch, s => { s.version++; }],
    ['revision', mismatch, s => { s.revision += '-other'; }],
    ['別の級', mismatch, s => { s.grade = grade === 'pre1' ? 'one' : 'pre1'; }],
    ['ratingsが数値', mismatch, s => { s.ratings = 1; }],
    ['未知のID', invalid, s => { s.ratings = {[missingId]: s.ratings[id]}; }],
    ['rating', invalid, s => { s.ratings[id].rating = 'easy'; }],
    ['seen=0', invalid, s => { s.ratings[id].seen = 0; }],
    ['streak=-1', invalid, s => { s.ratings[id].streak = -1; }],
    ['streak=6', invalid, s => { s.ratings[id].streak = 6; }],
    ['lastAtが負', invalid, s => { s.ratings[id].lastAt = -1; }],
    ['dueAtがlastAtより前', invalid, s => { s.ratings[id].dueAt = s.ratings[id].lastAt - 1; }],
  ]) {
    test(grade + ' 不正な記録を拒否する：' + label, () => {
      const copy = structuredClone(rated());
      change(copy);
      assert.throws(() => parse(JSON.stringify(copy)), {message});
    });
  }

  test(grade + ' もう一度で連続成功数がリセットされ、すぐ復習に出る', () => {
    const time = now + day;
    const state = rateStudyCard(rated(), byId, id, 'again', time);
    assert.equal(state.ratings[id].streak, 0);
    assert.equal(state.ratings[id].dueAt, time);
    assert.deepEqual(review(state, time), [id]);
  });

  test(grade + ' できたの復習間隔は1・3・7・14・30日で上限に達する', () => {
    let state = newState(grade);
    let time = now;
    for (const [index, days] of [1, 3, 7, 14, 30, 30, 30].entries()) {
      state = rateStudyCard(state, byId, id, 'good', time);
      time += days * day;
      assert.equal(state.ratings[id].streak, Math.min(index + 1, 5));
      assert.equal(state.ratings[id].dueAt, time, (index + 1) + '回目');
    }
  });

  test(grade + ' 復習は期限の1ミリ秒前には出ず、期限ちょうどに出る', () => {
    const state = rated();
    const {dueAt} = state.ratings[id];
    assert.deepEqual(review(state, dueAt - 1), []);
    assert.deepEqual(review(state, dueAt), [id]);
  });

  test(grade + ' 時計が巻き戻っても最終評価時刻は戻らない', () => {
    const state = rateStudyCard(rated(), byId, id, 'again', now - 1);
    assert.equal(state.ratings[id].lastAt, now);
  });

  test(grade + ' 初回評価でも再評価でも元の記録を変更しない', () => {
    for (const state of [newState(grade), rated()]) {
      const before = structuredClone(state);
      rateStudyCard(state, byId, id, 'again', now + day);
      assert.deepEqual(state, before);
    }
  });

  test(grade + ' 存在しないカードの評価を拒否する', () => {
    assert.equal(byId.has(missingId), false);
    assert.throws(() => rateStudyCard(rated(), byId, missingId, 'good', now),
      {message: '対象外の自己評価'});
  });

  test(grade + ' 5・10・20・30以外の枚数を拒否する', () => {
    const state = rated();
    for (const limit of [0, 4, 6, 15, 25, 31, '10']) {
      assert.throws(() => selectStudyCards(reference, state, {limit, now}),
        {message: '学習条件が不正'});
    }
  });

  test(grade + ' 未知のモードを拒否する', () => {
    const state = rated();
    assert.throws(() => selectStudyCards(reference, state, {mode: 'unknown', now}),
      {message: '学習条件が不正'});
  });
}
