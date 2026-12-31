'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../engine.js');
const { units, traits, describeSkill } = MistData;
const { simulate } = MistGame;

function side(types, id, star = 3) {
  const board = Array(64).fill(null);
  types.forEach((type, i) => {
    board[[35, 43, 34, 44, 36, 45, 37, 46][i]] = { type, id: i + 1, star };
  });
  return { id, board, seed: 2345 };
}

const custom = {
  lancer: [22, 32, 45], sentinel: [24, 36, 50], tideguard: [23, 30, 38],
  seer: [40, 55, 70], dancer: [2, 3, 4], smith: [55, 70, 90],
  briar: [1.2, 1.8, 2.4], reef: [25, 35, 45],
};
for (const u of Object.values(units)) {
  const [one, two, three] = u.skillPowers.slice(1);
  assert.ok(one > 0 && one < two && two < three, u.name);
  assert.equal(u.description, describeSkill(u, 1));
  for (const star of [1, 2, 3]) {
    const key = u.id;
    const team = side(key === 'tideguard' ? [key, 'warden'] : [key], 0, star);
    const { frames } = simulate(team, side(['sentinel'], 1));
    const actor = frames[0].units.find(p => p.id === 1);
    const expected = custom[key]?.[star - 1] ?? u.power * [0, 1, 1.68, 2.75][star];
    const label = u.name + ' ' + star;
    assert.equal(actor.power, expected, label);
    assert.ok(describeSkill(u, star).includes(String(custom[key] ? expected : Math.round(expected))), label);
    if (!custom[key]) continue;

    const first = frames.find(f => f.events.some(e => e.actor === 1 && e.kind === 'skill'));
    assert.ok(first, label);
    const caster = first.units.find(p => p.id === 1);
    if (key === 'briar') assert.equal(first.units.find(p => p.team === 'enemy').disarmedUntil, first.time + expected);
    if (key === 'reef') assert.ok(first.events.some(e => e.actor === 1 && e.kind === 'hit' && e.magical));
    if (key === 'lancer' || key === 'sentinel') assert.equal(caster.armorBuff.amount, expected, label);
    if (key === 'dancer') assert.equal(caster.dodge.charges, expected, label);
    if (key === 'tideguard' || key === 'seer') {
      const sign = key === 'seer' ? '−' : '+';
      assert.ok(first.events.some(e => e.actor === 1 && e.label === '能量 ' + sign + expected), label);
    }
    if (key === 'smith') {
      const frame = frames.find(f => f.events.filter(e => e.actor === 1 && e.kind === 'hit').length === 2);
      assert.ok(frame, label);
      const [, extra] = frame.events.filter(e => e.actor === 1 && e.kind === 'hit');
      const victim = frame.units.find(p => p.id === extra.target);
      const armor = victim.armor + (victim.armorBuff?.until > frame.time ? victim.armorBuff.amount : 0);
      assert.equal(extra.amount, Math.round(actor.attack * expected / (100 + armor)), label);
    }
  }
}

const blades = Object.values(units).filter(u => u.role === 'blade').map(u => u.id);
assert.deepEqual(traits.blade.tiers, [[2, 15, 180], [3, 20, 220], [5, 40, 300], [8, 50, 320], [10, 70, 400]]);
assert.match(traits.blade.describe(40), /首次普攻必定暴击.*40%.*300%/);
for (const count of [1, 2, 3, 4, 5]) {
  const team = side(['ranger', ...blades.slice(0, count)], 0, 1);
  const other = side(['sentinel', 'golem', 'lancer'], 1);
  const fight = simulate(team, other);
  const tier = traits.blade.tiers.findLast(([need]) => need <= count);
  for (const p of fight.frames[0].units) {
    const active = p.team === 'player' && (p.id !== 1 || count === 5) && tier;
    assert.equal(p.critChance, active ? tier[1] / 100 : 0);
    assert.equal(p.critMultiplier, active ? tier[2] / 100 : 1);
    assert.equal(p.firstAttackCrit, p.team === 'player' && count === 5);
  }
  if (count !== 5) continue;
  const hits = fight.frames.flatMap(f => f.events).filter(e => e.kind === 'hit' && !e.magical && typeof e.actor === 'number');
  for (let id = 1; id <= 6; id++) assert.equal(hits.find(e => e.actor === id)?.critical, true);
  assert.ok(hits.some(e => !e.critical), '首击后回到概率暴击');
  assert.equal(simulate(team, other, false).margin, fight.margin);
}
// 非迅刃同样获得五迅刃首击。对比普通护甲和达到门槛的抗暴护甲。
for (const [type, guarded, factor] of [['ranger', false, 3], ['tidebow', true, 1.3]]) {
  const fight = simulate(side(['ranger', ...blades.slice(0, 5)], 0, 1), side([type], 1));
  const attacker = fight.frames[0].units.find(p => p.id === 1);
  const hit = fight.frames.flatMap(f => f.events).find(e => e.actor === 1 && e.kind === 'hit');
  assert.equal(hit.critical, true);
  assert.equal(hit.guarded, guarded);
  assert.equal(hit.amount, Math.round(attacker.attack * factor * 100 / (100 + units[type].armor)));
}
console.log('通过 ·', Object.keys(units).length, '种棋子 × 3 星级、8 种特殊成长技能实战、迅刃各档、全队首击与护甲抗暴');
