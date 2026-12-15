// node scripts/blade-leap.test.js
'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../engine.js');
const { cell, simulate } = MistGame;
const blades = Object.values(MistData.units).filter(unit => unit.role === 'blade').map(u => u.id);
const near = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
function side(pieces, id) {
  const board = Array(64).fill(null);
  pieces.forEach(([type, x, y], i) => { board[cell(x, y)] = { id: i + 1, type, star: 1 }; });
  return { board, id, seed: 19 + id };
}
function opening(ours, theirs) {
  const a = side(ours, 0), b = side(theirs, 1);
  const original = JSON.stringify([a, b]);
  const battle = simulate(a, b, true, 8);
  const trial = simulate(a, b, false, 8);
  assert.equal(JSON.stringify([a, b]), original);
  for (const field of ['win', 'margin', 'seconds', 'lostHealth']) assert.equal(trial[field], battle[field]);
  const [start, next] = battle.frames;
  const leaps = battle.frames.flatMap(f => f.events.filter(e => e.kind === 'leap'));
  const positions = next.leap ? next.units : start.units;
  assert.equal(new Set(positions.map(p => cell(p.x, p.y))).size, positions.length);
  assert.equal(new Set(leaps.map(e => e.actor)).size, leaps.length);
  for (const p of positions) {
    const before = start.units.find(u => u.id === p.id);
    const stats = battle.stats.find(u => u.id === p.id);
    assert.deepEqual([stats.x, stats.y], [before.x, before.y]);
    if (!leaps.some(e => e.actor === p.id)) continue;
    assert.equal(next.time, 0);
    assert.equal(p.mana, before.mana);
    assert.equal(p.hp, before.hp);
    assert.ok(positions.some(target => p.team !== target.team && near(p, target)));
  }
  return { leaps, positions };
}

for (const type of blades) {
  const single = [[type, 2, 7]];
  const enemy = [['warden', 5, 4], ['oracle', 3, 6]];
  const left = opening(single, enemy);
  const right = opening(enemy, single);
  assert.deepEqual(left.leaps.map(e => e.landing), [[3, 0]]);
  assert.deepEqual(right.leaps.map(e => e.landing), [[4, 7]]);
  // A diagonally adjacent frontliner prevents the leap even with an exposed back row.
  assert.equal(opening([[type, 3, 4]], enemy).leaps.length, 0);
}
assert.equal(opening([['warden', 3, 7]], [['void', 4, 7]]).leaps.length, 0);
const trio = blades.slice(0, 3).map((type, i) => [type, i + 2, 7]);
assert.equal(opening(trio, [['void', 4, 6]]).leaps.length, 3);
assert.equal(opening(trio, trio).leaps.length, 6);
const mixed = [...trio, ['oracle', 4, 6]];
assert.equal(opening(mixed, mixed).leaps.length, 6);
assert.equal(opening(mixed, trio).leaps.length, 6);
// Only three adjacent spots exist around an enemy in the corner.
assert.equal(opening(blades.map((type, i) => [type, i, 7]), [['void', 7, 7]]).leaps.length, 3);
console.log('开场突袭通过 ·', blades.length, '种迅刃 · 双向后排、贴身、拥挤、纯迅刃和推演一致性');
