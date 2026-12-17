'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../engine.js');
const { create, buy, move, boardRecruitError, allies } = MistGame;
const piece = (s, type, star = 1) => ({ type, star, id: s.nextId++ });
function match(full = false) {
  const s = create(42);
  s.shop[0] = 'ranger';
  s.board.fill(null);
  s.board[32] = piece(s, 'lancer');
  s.board[33] = piece(s, 'ashmed');
  if (full) s.board[34] = piece(s, 'warden');
  return s;
}
function reject(s, slot) {
  const before = structuredClone(s);
  assert.ok(boardRecruitError(s, 0, slot));
  assert.equal(buy(s, 0, slot).ok, false);
  assert.deepEqual(s, before);
}
function deploy(s, slot, star = 1) {
  const gold = s.gold;
  assert.equal(boardRecruitError(s, 0, slot), '');
  assert.ok(buy(s, 0, slot).ok);
  assert.equal(s.gold, gold - 1);
  assert.equal(s.shop[0], null);
  assert.equal(s.board[slot].type, 'ranger');
  assert.equal(s.board[slot].star, star);
  assert.ok(allies(s).length <= s.level);
  assert.ok(!Object.hasOwn(s.bench, '-1'));
}
{
  const s = match();
  reject(s, 31);
  reject(s, 64);
  deploy(s, 48);
  assert.ok(s.bench.every(p => !p));
  assert.ok(move(s, {zone:'board',index:48}, {zone:'bench',index:0}).ok);
  assert.ok(move(s, {zone:'bench',index:0}, {zone:'board',index:32}).ok);
  assert.equal(s.bench[0].type, 'lancer');
  s.rostersLocked = true;
  s.shop[0] = 'ranger';
  reject(s, 32);
  assert.ok(!move(s, {zone:'bench',index:0}, {zone:'board',index:32}).ok);
  assert.ok(move(s, {zone:'board',index:32}, {zone:'board',index:33}).ok);
}
{
  const s = match(true), previous = s.board[33];
  reject(s, 63);
  deploy(s, 33);
  assert.equal(s.bench[0], previous);
}
{
  const s = match(true);
  s.bench = s.bench.map(() => piece(s, 'warden'));
  reject(s, 32);
  s.board[33] = piece(s, 'ranger');
  s.board[34] = piece(s, 'ranger');
  reject(s, 32);
  deploy(s, 34, 2);
  assert.equal(s.board[33], null);
}
{
  const s = match(true), previous = s.board[32];
  s.bench = s.bench.map((_, i) => piece(s, i < 2 ? 'ranger' : 'warden'));
  s.board[33] = piece(s, 'ranger', 2);
  s.board[34] = piece(s, 'ranger', 2);
  deploy(s, 32, 3);
  assert.ok(s.bench.includes(previous));
  assert.equal(allies(s).length, 1);
}
{
  const s = match();
  s.gold = 0;
  reject(s, 33);
  s.gold = 8;
  assert.ok(buy(s, 0).ok);
  assert.equal(s.bench[0].type, 'ranger');
}
console.log('通过 · 拖买上阵、满人口替换、满备战席、连升三星、锁阵及无效落点');
