'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../engine.js');
const g = MistGame;
function matchup(ours, theirs) {
  const state = g.create(61873);
  state.round = 12;
  state.openingDraftPending = false;
  state.pairs = []; // 只运行当前配对
  for (const [player, types] of [[state, ours], [g.opponent(state), theirs]]) {
    player.level = types.length;
    player.board.fill(null);
    types.forEach((type,i) => player.board[32+i] = { id:i+1, type, star:1+i%3 });
  }
  return state;
}
function check(state) {
  const rival = g.opponent(state);
  const lists = [state,rival].map(g.publicRoster);
  const seeds = [state.seed,rival.seed];
  const twin = structuredClone(state);
  // 完全更换初始阵型和对手私有种子，不能影响我方推荐或预计胜率。
  for (const player of [twin,g.opponent(twin)]) player.board = [...Array(32).fill(null),...player.board.slice(32).reverse()];
  g.opponent(twin).seed ^= 12345678;
  assert.ok(g.lockRosters(state).ok);
  const steps = g.lockSteps(twin);
  let part;
  do { part = steps.next(); } while (!part.done);
  assert.ok(part.value.ok);
  assert.equal(g.formationForecast(state), null);
  const result = g.arrangeFormation(state);
  assert.ok(result.winRate >= 0 && result.winRate <= 100);
  assert.equal(g.arrangeFormation(twin).winRate,result.winRate);
  assert.deepEqual(twin.board,state.board);
  assert.deepEqual([state,rival].map(g.publicRoster),lists);
  assert.deepEqual([state.seed,rival.seed],seeds);
  const copy = JSON.parse(JSON.stringify(state));
  assert.equal(g.formationForecast(copy),result.winRate);
  assert.equal(g.arrangeFormation(copy).changed,false);
  const from = { zone:'board', index:copy.board.findIndex(Boolean) };
  const to = { zone:'board', index:copy.board.indexOf(null,32) };
  assert.ok(g.move(copy,from,to).ok);
  assert.equal(g.formationForecast(copy),null);
  assert.ok(g.arrangeFormation(copy).changed);
  assert.deepEqual(copy.board,state.board);
  delete copy.formation;
  assert.equal(g.arrangeFormation(copy).changed,false);
  assert.equal(g.formationForecast(copy),result.winRate);
  g.conclude(copy,g.beginBattle(copy));
  assert.equal(copy.history.at(-1).forecast,result.winRate);
  assert.ok(g.advance(copy));
  assert.equal(g.formationForecast(copy),null);
}
check(matchup(['warden','lancer','sentinel'],['stoneguard','tideguard','warden']));
check(matchup(['warden','warden','smith','saboteur','ranger','frost','tinker','seer'],
  ['smith','dancer','cinder','crusher','shade','stonehex','mistbow','tinker']));
console.log('通过 · 近战完整性、重复棋子、隐藏站位、双方种子隔离、重复整理、手动换位和存档恢复');
