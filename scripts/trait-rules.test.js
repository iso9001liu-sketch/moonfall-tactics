// 在项目根目录运行 node scripts/trait-rules.test.js，无需安装依赖。
'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../engine.js');

const { combat, traits, units, rules } = MistData;
const { simulate, synergy } = MistGame;
const belongs = (unit, id) => unit.faction === id || unit.role === id;

function side(types, id, star = 1) {
  const board = Array(rules.size ** 2).fill(null);
  const positions = [35, 52, 51, 53, 50, 58, 59, 60];
  assert.ok(types.length <= rules.maxLevel);
  types.forEach((type, i) => { board[positions[i]] = { type, id: i + 1, star }; });
  return { id, seed: id + 1, board };
}

// 每次只断言正在测试的羁绊字段，避免同阵容中的其他羁绊干扰预期值。
const effects = {
  ember: (p, u, n) => [p.attack, u.attack * (1 + n / 100)],
  veil: (p, u, n) => [p.shield, Math.round(p.maxHp * n / 100)],
  wild: (p, u, n) => [p.maxHp, Math.round(u.hp * (1 + n / 100))],
  astral: (p, u, n) => [p.mana, n],
  stone: (p, u, n) => [p.spellReduction, n / 100],
  tide: (p, u, n) => [p.attackMana, combat.attackMana + n],
  goblin: (p, u, n) => [p.spring, n],
  guard: (p, u, n) => [p.armor, u.armor + n],
  blade: (p, u, n) => [p.critChance, n / 100],
  hunter: (p, u, n) => [p.interval, u.interval * (1 - n / 100)],
  mage: (p, u, n) => [p.skillDamage, 1 + n / 100],
  healer: (p, u, n) => [p.healingReceived, 1 + n / 100],
  hex: (p, u, n) => [p.slowPower, (n || (u.role === 'hex' ? combat.slowPercent : 0)) / 100],
};

let battles = 0;
for (const [id, trait] of Object.entries(traits)) {
  const members = Object.values(units).filter(u => belongs(u, id)).map(u => u.id);
  const guest = Object.values(units).find(u => !belongs(u, id)).id;
  const max = trait.tiers.at(-1)[0];
  assert.ok(members.length + (trait.masters?.length ?? 0) >= max, `${trait.name} 无法达到满档`);
  for (let count = 0; count <= max; count++) {
    // 额外上阵一枚同名棋子，不能提前升档，但也应获得相同加成。
    const types = members.slice(0, count);
    if (types.length < rules.maxLevel) types.unshift(guest);
    if (count && types.length < rules.maxLevel) types.push(members[0]);
    const upgraded = trait.masters?.slice(0, Math.max(0, count - members.length)) ?? [];
    const starFor = type => upgraded.includes(type) ? 2 : 1;
    const reached = trait.tiers.filter(([threshold]) => count >= threshold);
    const value = reached.at(-1)?.[1] ?? 0;
    const name = `${trait.name} × ${count}`;
    const actual = synergy(types.map(type => ({ type, star: starFor(type) })))[id];
    assert.equal(actual.count, count, name);
    assert.equal(actual.level, reached.length, name);
    assert.equal(actual.value, value, name);
    const teamwide = count >= (trait.teamFrom ?? max);
    assert.equal(actual.teamwide, teamwide, name);

    for (const team of ['player', 'enemy']) {
      const a = side(team === 'player' ? types : [members[0]], 0);
      const b = side(team === 'enemy' ? types : [members[0]], 1);
      for (const p of (team === 'enemy' ? b : a).board.filter(Boolean)) p.star = starFor(p.type);
      const start = simulate(a, b).frames[0].units;
      battles++;
      for (const piece of start) {
        const unit = units[piece.type];
        const eligible = piece.team === team && (teamwide || belongs(unit, id));
        const [result, expected] = effects[id](piece, unit, eligible ? value : 0);
        assert.equal(result, expected, `${name} · ${piece.team} · ${unit.name}`);
        if (id === 'healer') assert.equal(piece.firstCastHeal, piece.team === team && count === max);
        if (id === 'hex') assert.equal(piece.curse, piece.team === team && count === max);
        assert.equal(piece.power, unit.skillPowers[piece.star], `${name} 不应修改技能基础值`);
      }
    }
  }
}

// 满术士和满灵医同场。迅刃的技能吃到术士加成，非灵医获得强化治疗。
const mixed = side(['shade', 'frost', 'void', 'grove', 'tidesage', 'oracle', 'ashmed', 'stonemed'], 0, 2);
mixed.board[35].star = 3; // 让迅刃在密集的后排存活到首次施法。
const defense = side(['sentinel', 'golem', 'ranger', 'lancer', 'warden', 'stoneguard', 'smith', 'tideguard'], 1, 2);
const battle = simulate(mixed, defense);
const roster = new Map(battle.frames[0].units.map(p => [p.id, p]));
const events = battle.frames.flatMap(frame => frame.events);
const blink = events.find(e => e.kind === 'hit' && e.actor === 1 && e.magical);
assert.ok(blink, '雷幕行者应成功施放折跃');
const caster = roster.get(blink.actor);
const victim = roster.get(blink.target);
assert.equal(blink.amount, Math.round(caster.power * caster.skillDamage * 100 / (100 + victim.armor * 0.35)));
assert.ok(events.some(e => {
  if (e.kind !== 'heal') return false;
  const target = roster.get(e.target);
  return units[target.type].role !== 'healer' && e.amount === Math.round(roster.get(e.actor).power * target.healingReceived);
}), '满档灵医应强化非灵医受到的治疗');

// 满档咒使应让辅助技也附带减速，单个敌人不会被重复命中。
const support = simulate(side(['warden', 'seer', 'stonehex'], 0, 2), side(['sentinel'], 1, 3));
const rally = support.frames.find(f => f.events.some(e => e.kind === 'skill' && e.actor === 1));
assert.ok(rally, '铜铠守卫应成功施放护盾');
assert.equal(rally.events.filter(e => e.actor === 1 && e.label === '减速').length, 1);
assert.equal(rally.units.find(p => p.team === 'enemy').slow, traits.hex.tiers.at(-1)[1] / 100);

const packed = side(['sentinel', 'lancer', 'ranger'], 1, 2);
packed.board[34] = packed.board[52];
packed.board[36] = packed.board[51];
packed.board[51] = packed.board[52] = null;
const curseBattle = simulate(side(['warden', 'seer', 'stonehex'], 0, 2), packed);
const cast = curseBattle.frames.find(f => f.events.some(e => e.actor === 1 && e.kind === 'skill'));
assert.deepEqual(cast.events.filter(e => e.actor === 1 && e.label === '减速').map(e => e.target),
  ['enemy-3', 'enemy-1'], '主目标之外只诅咒相邻护甲最高者');

// 灵医满档也让无治疗技能的队友在第一次施法时治疗，计入施法者的统计。
const aid = simulate(side(['sentinel', 'oracle', 'ashmed', 'stonemed'], 0, 2),
  side(['golem', 'void', 'tidebow', 'stoneguard'], 1, 2));
const first = aid.frames.find(f => f.events.some(e => e.actor === 1 && e.kind === 'skill'));
const medic = first.units.find(p => p.id === 1);
assert.equal(medic.firstCastHeal, false);
const amount = Math.round(medic.maxHp * combat.firstCastHeal / 100 * medic.healingReceived);
assert.ok(first.events.some(e => e.kind === 'heal' && e.actor === 1 && e.target === 1 && e.amount === amount));
assert.equal(aid.stats.find(p => p.id === 1).healing, amount);

// 电脑布阵时省略战斗回放，结果须与正式对战一致。
const trial = simulate(mixed, defense, false);
for (const key of ['win', 'seconds', 'survivors', 'margin', 'lostHealth']) {
  assert.equal(trial[key], battle[key], key);
}
console.log(`通过 · ${Object.keys(traits).length} 个羁绊 · ${battles} 场双向开战检查 · 混合阵容实战与推演`);
