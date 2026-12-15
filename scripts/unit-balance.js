// node scripts/unit-balance.js [每对棋子在每个阶段的样本组数] [种子] [游戏文件目录]
// 每组跑两场。棋子互换双方的名额，队友、站位方案、战斗随机数和对面星级均不变。
'use strict';
const path = require('node:path');
const groups = Number(process.argv[2] ?? 36);
const seed = Number(process.argv[3] ?? 131207);
const root = path.resolve(process.argv[4] ?? path.join(__dirname, '..'));
if (!Number.isSafeInteger(groups) || groups < 1 || !Number.isSafeInteger(seed)) {
  throw Error('样本组数须为正整数，种子须为整数');
}
require(path.join(root, 'data.js'));
require(path.join(root, 'engine.js'));
const { units, rules } = MistData;
const tiers = rules.shopOdds[8].map((_, i) => Object.values(units).filter(u => u.cost === i + 1));
let state = seed >>> 0;
const next = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0);
const random = () => next() / 4294967296;
const sample = arr => arr[Math.floor(random() * arr.length)];

function draw(pool) {
  return pool.splice(Math.floor(random() * pool.length), 1)[0];
}

function match(level, first, second) {
  // 每个队友位置按该人口的商店概率抽取费用，双方各抽不同于候选者的棋子。
  const pool = tiers.map(list => list.filter(u => u !== first && u !== second));
  const odds = rules.shopOdds[level];
  const costs = [];
  for (let i = 1; i < level; i++) {
    const available = pool.map((list, t) => list.length ? odds[t] : 0);
    let r = random() * available.reduce((a, b) => a + b);
    const tier = available.findIndex(w => (r -= w) < 0);
    costs.push(tier);
    pool[tier].pop();
  }
  // 测试用的星级分布。双方逐位同星，低费棋子更容易升星。
  const stars = [first.cost - 1, ...costs].map(t => {
    const roll = random();
    if (level === 8 && t < 2 && roll < 0.09) return 3;
    return roll < (level - 3) * 0.16 - 0.12 * t ? 2 : 1;
  });
  function side(id) {
    const seed = next();
    const pools = tiers.map(list => list.filter(u => u !== first && u !== second));
    const allies = costs.map(t => draw(pools[t]));
    const back = sample([5, 6, 7]);
    const lanes = sample([[3,4,2,5,1,6,0,7], [1,6,0,7,2,5,3,4], [0,1,2,3,4,5,6,7]]);
    const flip = random() < 0.5;
    const slot = Math.floor(random() * level);
    return candidate => {
      const board = Array(64).fill(null);
      const used = [0, 0];
      const order = allies.map((u, i) => ({ u, i: i + 1 }));
      order.splice(slot, 0, { u: candidate, i: 0 });
      for (const { u, i } of order) {
        const ranged = Number(u.range > 1);
        const lane = lanes[used[ranged]++];
        const index = MistGame.cell(flip ? 7 - lane : lane, ranged ? back : rules.firstPlayerRow);
        board[index] = { id: i + 1, type: u.id, star: stars[i] };
      }
      return { id, seed, board };
    };
  }
  const left = side(0), right = side(1);
  const round = level * 2 - 5 + Math.floor(random() * 3);
  const run = (a, b) => MistGame.simulate(left(a), right(b), false, round);
  const a = run(first, second), b = run(second, first);
  return Number(a.win) - Number(b.win);
}

const pct = v => (100 * v).toFixed(1) + '%';
let battles = 0;
for (const tier of tiers) {
  const cost = tier[0].cost;
  const levels = [cost + 2, Math.max(6, cost + 3), 8];
  const scores = new Map(tier.map(u => [u, [0, 0, 0]]));
  const count = groups * (tier.length - 1) * 2;
  for (const [i, a] of tier.entries()) {
    for (const b of tier.slice(i + 1)) {
      for (const [k, level] of levels.entries()) {
        for (let r = 0; r < groups; r++) {
          const result = match(level, a, b);
          scores.get(a)[k] += 1 + result;
          scores.get(b)[k] += 1 - result;
          battles += 2;
        }
      }
    }
  }
  console.log(`${cost} 费　每枚 ${count * levels.length} 场　平均　${levels.map(l => 'Lv' + l).join('　')}`);
  const average = row => row.reduce((a, b) => a + b) / (count * levels.length);
  for (const [unit, row] of [...scores].sort((a, b) => average(b[1]) - average(a[1]))) {
    console.log(unit.name, pct(average(row)), ...row.map(x => pct(x / count)));
  }
}
console.log(`种子 ${seed}，共 ${battles} 场同费替换测试。结果衡量随机配队中的相对表现，不代表实战胜率。`);
