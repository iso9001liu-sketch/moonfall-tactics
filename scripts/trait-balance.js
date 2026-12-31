// node scripts/trait-balance.js [pairs per tier] [game directory] [seed]
// Compare a trait against its previous tier with exactly the same opponents and positions.
const path = require('node:path');
const root = path.resolve(process.argv[3] || path.join(__dirname, '..'));
require(path.join(root, 'data.js'));
require(path.join(root, 'engine.js'));
const { units, traits } = MistData;
const roster = Object.values(units);
const pairs = Number(process.argv[2] || 240);
const seed = Number(process.argv[4] || 94721);
if (!Number.isSafeInteger(pairs) || pairs <= 0 || !Number.isSafeInteger(seed)) throw Error('Expected a positive sample count and integer seed');
let state = seed;
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
}
function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function side(types, stars, id) {
  const board = Array(64).fill(null);
  const lanes = [3, 4, 2, 5, 1, 6, 0, 7];
  const slots = [lanes.slice(), lanes.slice()];
  const mirror = random() < .5;
  const shift = Math.floor(random() * 3) - 1;
  const back = 5 + Math.floor(random() * 3);
  for (const i of shuffle(types.map((_, k) => k))) {
    const ranged = Number(types[i].range > 1);
    const x = (slots[ranged].shift() + shift + 8) % 8;
    board[MistGame.cell(mirror ? 7 - x : x, ranged ? back : 4)] = { id: i + 1, type: types[i].id, star: stars[i] };
  }
  return { board, id, seed: Math.floor(random() * 4294967296) };
}
function contest(a, b, round) {
  const f = MistGame.simulate(a, b, false, round);
  const r = MistGame.simulate(b, a, false, round);
  return { wins: Number(f.win) + Number(!r.win), margin: f.margin - r.margin, timeouts: Number(f.timeout) + Number(r.timeout) };
}
function evaluate(id, tier, index) {
  const required = tier[0];
  const has = unit => unit.faction === id || unit.role === id;
  const members = roster.filter(has);
  const others = roster.filter(u => !has(u));
  let wins = 0, gain = 0, margin = 0, timeouts = 0;
  for (let i = 0; i < pairs; i++) {
    const size = Math.min(8, Math.max(required + 1, [4, 6, 8][i % 3]));
    let left, right, stars;
    const points = team => MistGame.synergy(team.map((u, j) => ({ type: u.id, star: stars[j] })))[id].count;
    // Same costs and stars on both sides. The opposing lineup must remain unaffected by the ablation.
    do {
      const core = shuffle(members).slice(0, required);
      left = [...core, ...shuffle(others).slice(0, size - core.length)];
      stars = left.map(() => random() < .45 ? 1 : random() < .91 ? 2 : 3);
      const pool = [1, 2, 3, 4].map(cost => shuffle(roster.filter(u => u.cost === cost)));
      right = left.map(u => pool[u.cost - 1].pop());
    } while (points(left) !== required || points(right) >= required);
    const a = side(left, stars, 0), b = side(right, stars, 2);
    const round = 1 + i % 20;
    const full = contest(a, b, round);
    let lower;
    try {
      tier[0] = Infinity;
      lower = contest(a, b, round);
    } finally {
      tier[0] = required;
    }
    wins += full.wins;
    gain += full.wins - lower.wins;
    margin += full.margin - lower.margin;
    timeouts += full.timeouts;
  }
  const n = 2 * pairs;
  const pct = value => (100 * value / n).toFixed(1);
  const label = required + (index === traits[id].tiers.length - 1 ? '*' : '');
  console.log([id, label, pct(wins), pct(gain), Math.round(margin / n), pct(timeouts)].join('\t'));
}
// Compare complete builds in a round robin. Each side gets 8 two-star units,
// the same budget and at least two melee and two ranged units.
function finals() {
  const ids = Object.keys(traits);
  const draft = process.argv.includes('--draft');
  const scores = Object.fromEntries(ids.map(id => [id, 0]));
  const cache = new Map();
  function team(id, cost, seat) {
    const key = id + cost;
    if (!cache.has(key)) {
      const core = roster.filter(u => u.role === id || u.faction === id);
      const pool = roster.filter(u => !core.includes(u));
      const builds = [];
      // 17–18 金币组无法同时购买八种迅刃，保留原有的五点基准。
      const threshold = traits[id].teamFrom ?? traits[id].tiers.at(-1)[0];
      // 迅刃和灵医的可选棋子多于最高档所需种数，枚举每种合法核心组合。
      function fill(group, start, budget) {
        const pickingCore = group.length < threshold;
        const list = pickingCore ? core : pool;
        const needed = 8 - group.length;
        if (budget < needed || budget > needed * 4) return;
        if (!needed) {
          const melee = group.filter(u => u.range === 1).length;
          const points = MistGame.synergy(group.map(u => ({type:u.id,star:2})))[id].count;
          if (melee >= 2 && melee <= 6 && points === threshold) builds.push(group);
          return;
        }
        const remaining = pickingCore ? threshold - group.length : needed;
        for (let i = start; i <= list.length - remaining; i++) {
          fill([...group, list[i]], pickingCore && remaining === 1 ? 0 : i + 1, budget - list[i].cost);
        }
      }
      fill([], 0, cost);
      if (!builds.length) throw Error('Check available builds for ' + key);
      cache.set(key, builds);
    }
    const choices = cache.get(key);
    const pick = () => choices[Math.floor(random() * choices.length)];
    let chosen = pick();
    if (draft) {
      // A shorter core leaves more room to collect additional traits. Give every
      // build the same number of chances to pick a coherent supporting lineup.
      const score = team => Object.entries(MistGame.synergy(team.map(u => ({ type: u.id, star: 2 }))))
        .reduce((total, [key, t]) => total + t.level + Number(t.level === traits[key].tiers.length), 0);
      let best = score(chosen);
      for (let i = 1; i < 12; i++) {
        const option = pick(), value = score(option);
        if (value > best) { chosen = option; best = value; }
      }
    }
    return side(chosen, Array(8).fill(2), seat);
  }
  let timeouts = 0;
  for (const [i, a] of ids.entries()) {
    for (const b of ids.slice(i + 1)) {
      for (let j = 0; j < pairs; j++) {
        const cost = 17 + j % 2;
        const result = contest(team(a, cost, 0), team(b, cost, 2), 16 + j % 5);
        scores[a] += result.wins;
        scores[b] += 2 - result.wins;
        timeouts += result.timeouts;
      }
    }
  }
  const n = (ids.length - 1) * 2 * pairs;
  console.log('seed', seed, 'battles', n * ids.length / 2, 'per trait', n, 'timeouts', timeouts);
  for (const id of ids) console.log(traits[id].teamFrom ? id + '-' + traits[id].teamFrom : id, (100 * scores[id] / n).toFixed(1) + '%');
}
if (process.argv.includes('--finals')) {
  finals();
} else {
  console.log('pairs/tier', pairs, 'seed', seed, 'battles', 4 * pairs * Object.values(traits).reduce((s, t) => s + t.tiers.length, 0));
  console.log('trait\ttier\twin%\t+pp\t+HP\ttimeout%');
  for (const [id, trait] of Object.entries(traits)) trait.tiers.forEach((tier, index) => evaluate(id, tier, index));
}
