'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../engine.js');
require('../miniatures.js');
const g = MistGame;
const blades = Object.values(MistData.units).filter(u => u.role === 'blade').map(u => u.id);
assert.equal(blades.length, 8);
const state = g.create(835);
Object.assign(state, { round: 16, level: 8, gold: 100, openingDraftPending: false, pairs: [] });
state.board.fill(null);
state.bench.fill(null);
function recruit(type, position) {
  state.shop[0] = type;
  assert.ok(g.buy(state, 0, position).ok);
}
const points = () => g.synergy(g.allies(state)).blade.count;
blades.forEach((type, i) => recruit(type, 32 + i));
assert.equal(points(), 8);
for (const [i, type] of ['briar', 'reef'].entries()) {
  for (const distant of [false, true]) {
    const mesh = MistFigures.build(type, distant);
    assert.ok(mesh.length && mesh.length % 33 === 0 && mesh.every(Number.isFinite));
  }
  recruit(type);
  assert.equal(points(), 8 + i);
  recruit(type);
  assert.equal(points(), 9 + i);
  const duplicate = [{type, star:1}, {type, star:3}, {type, star:2}];
  for (const list of [duplicate, duplicate.slice().reverse()]) {
    const traits = g.synergy(list);
    assert.equal(traits.blade.count, 2);
    assert.equal(traits[MistData.units[type].faction].count, 1);
  }
}
assert.equal(state.gold, 61);
const board = {zone:'board', index:32 + blades.indexOf('reef')};
const bench = {zone:'bench', index:0};
assert.ok(g.move(state, board, bench).ok);
assert.equal(points(), 8);
assert.ok(g.move(state, bench, board).ok);
assert.equal(points(), 10);
const enemy = g.opponent(state);
enemy.board.fill(null);
enemy.board[36] = {id:1, type:'sentinel', star:3};
const battle = g.simulate(state);
const roster = battle.frames[0].units;
for (const p of roster.filter(u => u.team === 'player')) {
  assert.equal(p.critChance, .7);
  assert.equal(p.critMultiplier, 4);
  assert.equal(p.critReduction, 70);
  assert.equal(p.firstAttackCrit, true);
}
const guard = roster.find(p => p.team === 'enemy');
const hit = battle.frames.flatMap(f => f.events).find(e => e.target === guard.id && e.kind === 'hit');
const actor = roster.find(p => p.id === hit.actor);
assert.ok(hit.critical && hit.guarded);
assert.equal(hit.amount, Math.round(actor.attack * 190 / (100 + guard.armor)));
assert.equal(g.simulate(state, enemy, false).margin, battle.margin);
assert.ok(g.lockRosters(state).ok);
assert.ok(g.arrangeFormation(state).ok);
assert.equal(points(), 10);
assert.equal(g.synergy(g.beginBattle(state).stats.filter(p => p.team === 'player')).blade.count, 10);
console.log('通过 · 8 人口 10 迅刃、双点升星、备战席、同名去重、破锋、自动布阵和战斗统计');
