/* 招募和战斗规则。该文件不依赖 DOM，可在 Node 中直接运行。 */
globalThis.MistGame = (() => {
  const { traits, units, rivals, rules, combat, critGuard, starMultipliers } = MistData;
  const roster = Object.values(units);
  const tiers = [1, 2, 3, 4].map(cost => roster.filter(unit => unit.cost === cost));
  const directions = [[0, 1], [-1, 0], [1, 0], [0, -1], [-1, 1], [1, 1], [-1, -1], [1, -1]];
  const tick = 0.16;
  const cell = (x, y) => y * rules.size + x;
  const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const allies = state => state.board.filter(Boolean);
  const canRecruit = state => state.phase === 'prepare' && !state.rostersLocked;
  const success = message => ({ ok: true, message });
  const failure = message => ({ ok: false, message });

  function random(state) {
    state.seed = (Math.imul(1664525, state.seed) + 1013904223) >>> 0;
    return state.seed / 4294967296;
  }

  function rollShop(state) {
    state.shop = Array.from({ length: 5 }, () => {
      let roll = random(state) * 100;
      const tier = rules.shopOdds[state.level].findIndex(weight => (roll -= weight) < 0);
      const options = tiers[tier];
      return options[Math.floor(random(state) * options.length)].id;
    });
  }

  function makePiece(state, type) {
    return { id: state.nextId++, type, star: 1 };
  }

  function createPlayer(id, seed) {
    const player = {
      id, seed: seed >>> 0, nextId: 1, phase: 'prepare',
      health: rules.startingHealth, gold: rules.startingGold, level: rules.startingLevel, xp: 0,
      board: Array(rules.size ** 2).fill(null), bench: Array(rules.benchSize).fill(null),
      shop: [], locked: false, wins: 0, losses: 0, streak: 0, eliminatedRound: 0, lastHealth: 0,
    };
    const pool = [...tiers[0]];
    for (const column of [3, 4]) {
      const [unit] = pool.splice(Math.floor(random(player) * pool.length), 1);
      const row = rules.firstPlayerRow + (unit.range === 1 ? 0 : 2);
      player.board[cell(column, row)] = makePiece(player, unit.id);
    }
    rollShop(player);
    return player;
  }

  function create(seed = Math.floor(Math.random() * 4294967296)) {
    const state = createPlayer(0, seed);
    state.version = 2;
    state.startingHealth = rules.startingHealth;
    state.round = 1;
    state.history = [];
    state.result = null;
    state.bots = rivals.map(bot => createPlayer(bot.id, seed + bot.id * 7919));
    state.openingDraftPending = true;
    state.rostersLocked = false;
    pairRound(state);
    return state;
  }

  function locations(state, type, star) {
    return ['board', 'bench'].flatMap(zone => state[zone].flatMap((piece, index) => (
      piece?.type === type && piece.star === star ? [{ zone, index, piece }] : []
    )));
  }

  function boardRecruitError(state, index, slot) {
    const unit = units[state.shop[index]];
    if (!canRecruit(state) || !unit) return '这个位置现在无法招募棋子。';
    if (state.gold < unit.cost) return '金币不足。';
    if (!validSlot(state, { zone: 'board', index: slot }) || state.board[slot]) return '请拖到己方棋盘的空格。';
    if (allies(state).length < state.level) return '';

    // At capacity, deploying a purchase is only possible if it upgrades a deployed piece.
    const oneStar = locations(state, unit.id, 1);
    if (oneStar.length >= 2) {
      const twoStar = locations(state, unit.id, 2);
      if (oneStar[0].zone === 'board' || (twoStar.length >= 2 && twoStar[0].zone === 'board')) return '';
    }
    return '已达到上阵上限。点按可将棋子买到备战席。';
  }

  function buy(state, index, boardSlot) {
    const deploy = boardSlot !== undefined;
    if (deploy) {
      const error = boardRecruitError(state, index, boardSlot);
      if (error) return failure(error);
    }
    const unit = units[state.shop[index]];
    if (!canRecruit(state) || !unit) return failure('这个位置现在无法招募棋子。');
    if (state.gold < unit.cost) return failure('金币不足。');
    const copies = locations(state, unit.id, 1);
    const slot = deploy ? boardSlot : state.bench.indexOf(null);
    if (slot < 0 && copies.length < 2) return failure('备战席已满，可以先上阵或出售棋子。');
    state.gold -= unit.cost;
    state.shop[index] = null;
    if (copies.length < 2) {
      state[deploy ? 'board' : 'bench'][slot] = makePiece(state, unit.id);
      return success(`已招募${unit.name}。`);
    }
    let upgraded;
    for (let star = 1; star <= 2; star++) {
      const group = star === 1 ? copies.slice(0, 2) : locations(state, unit.id, 2);
      if (star === 2 && group.length < 3) break;
      const [kept, ...consumed] = group.slice(0, 3);
      kept.piece.star++;
      upgraded = kept;
      for (const { zone, index: position } of consumed) state[zone][position] = null;
    }
    if (deploy) {
      state[upgraded.zone][upgraded.index] = null;
      state.board[boardSlot] = upgraded.piece;
    }
    return success(`${unit.name}升至 ${upgraded.piece.star} 星！`);
  }

  function addXp(state, amount) {
    if (state.level >= rules.maxLevel) return;
    state.xp += amount;
    while (state.level < rules.maxLevel && state.xp >= rules.xpTargets[state.level]) {
      state.xp -= rules.xpTargets[state.level++];
    }
    if (state.level === rules.maxLevel) state.xp = 0;
  }

  function train(state, round) {
    if (!canRecruit(state)) return failure('招募阶段才能购买经验。');
    if ((state.round ?? round) === 1) return failure('第 2 回合开放购买经验。');
    if (state.level >= rules.maxLevel) return failure('已达到最高等级。');
    if (state.gold < rules.xpCost) return failure('金币不足。');
    const level = state.level;
    state.gold -= rules.xpCost;
    addXp(state, rules.purchasedXp);
    return success(level === state.level ? `获得 ${rules.purchasedXp} 点经验。` : `升至 ${state.level} 级，上阵位已增加。`);
  }

  function refresh(state) {
    if (!canRecruit(state)) return failure('招募阶段才能刷新。');
    if (state.gold < rules.refreshCost) return failure('金币不足。');
    state.gold -= rules.refreshCost;
    state.locked = false;
    rollShop(state);
    return success('商店已刷新。');
  }

  function validSlot(state, position) {
    const { zone, index } = position;
    if (!Number.isInteger(index) || index < 0) return false;
    if (zone === 'bench') return index < state.bench.length;
    return zone === 'board' && index >= cell(0, rules.firstPlayerRow) && index < state.board.length;
  }

  function move(state, from, to) {
    if (state.phase !== 'prepare' || !validSlot(state, from) || !validSlot(state, to)) return failure('只可在己方区域布阵。');
    if (state.rostersLocked && (from.zone !== 'board' || to.zone !== 'board')) return failure('出战棋子已锁定，只能调整场上站位。');
    const piece = state[from.zone][from.index];
    const other = state[to.zone][to.index];
    if (!piece) return failure('请先选中一枚棋子。');
    if (to.zone === 'board' && from.zone === 'bench' && !other && allies(state).length >= state.level) {
      return failure('已达到上阵上限。可交换棋子或购买经验升级。');
    }
    state[from.zone][from.index] = other;
    state[to.zone][to.index] = piece;
    return success('');
  }

  function sellValue(piece) {
    return rules.sellPrices[units[piece.type].cost][piece.star - 1];
  }

  function sell(state, position) {
    if (!canRecruit(state)) return failure('招募阶段才能出售棋子。');
    if (!position || !validSlot(state, position)) return failure('请先选中己方棋子。');
    const piece = state[position.zone][position.index];
    if (!piece) return failure('请先选中己方棋子。');
    const unit = units[piece.type];
    const value = sellValue(piece);
    state.gold += value;
    state[position.zone][position.index] = null;
    return success(`已出售${unit.name}，获得 ${value} 金币。`);
  }

  function synergy(pieces) {
    const result = Object.fromEntries(Object.keys(traits).map(key => [key, { count: 0, level: 0, value: 0 }]));
    for (const type of new Set(pieces.map(piece => piece.type))) {
      result[units[type].faction].count++;
      result[units[type].role].count++;
    }
    for (const [id, entry] of Object.entries(result)) {
      const reached = traits[id].tiers.filter(([required]) => entry.count >= required);
      entry.level = reached.length;
      entry.value = reached.at(-1)?.[1] ?? 0;
      entry.teamwide = entry.level === traits[id].tiers.length;
    }
    return result;
  }

  // Finishing a trait also benefits slots outside the trait, including duplicate units.
  const botTraitScores = Array.from({ length: rules.maxLevel + 1 }, (_, size) => {
    function traitScore(trait, count) {
      const tier = trait.tiers.findLast(([required]) => count >= required);
      if (!tier) return 0;
      const coverage = tier === trait.tiers.at(-1) ? 0.65 * (size - count) : 0;
      return 1.5 * count * Math.sqrt(tier[1] / trait.tiers[0][1]) + coverage;
    }
    return Object.fromEntries(Object.entries(traits).map(([id, trait]) => [
      id, Array.from({ length: size + 1 }, (_, count) => traitScore(trait, count)),
    ]));
  });

  const botArmy = bot => [...allies(bot), ...bot.bench.filter(Boolean)];

  function bestBotLineup(pieces, level, preference) {
    const size = Math.min(pieces.length, level);
    const scores = botTraitScores[size];
    const choices = pieces.map(piece => {
      const { faction, role, cost, range, hp, attack, interval } = units[piece.type];
      const favored = faction === preference || role === preference;
      const strength = (2.4 + hp / 320 + attack / interval / 28 + 0.55 * cost) * starMultipliers[piece.star];
      return { piece, faction, role, front: Number(range === 1), power: strength + 0.45 * Number(favored) };
    }).sort((a, b) => b.power - a.power || a.piece.id - b.piece.id);
    const counts = Object.fromEntries(Object.keys(traits).map(id => [id, 0]));
    const copies = Object.create(null);
    const selected = [];
    let best = { pieces: [], score: -Infinity };

    // Count distinct units while comparing complete lineups, including pairs of changes.
    function search(start, power, frontline) {
      const remaining = size - selected.length;
      if (!remaining) {
        const score = power + 2 * Math.min(frontline, Math.ceil(size / 3));
        if (score > best.score) best = { pieces: [...selected], score };
        return;
      }
      for (let i = start; i <= choices.length - remaining; i++) {
        const { piece, faction, role, front, power: strength } = choices[i];
        const previous = copies[piece.type] ?? 0;
        let bonus = 0;
        if (!previous) {
          const factionCount = counts[faction]++;
          const roleCount = counts[role]++;
          bonus = scores[faction][factionCount + 1] - scores[faction][factionCount]
            + scores[role][roleCount + 1] - scores[role][roleCount];
        }
        copies[piece.type] = previous + 1;
        selected.push(piece);
        search(i + 1, power + strength + bonus, frontline + front);
        selected.pop();
        copies[piece.type] = previous;
        if (!previous) {
          counts[faction]--;
          counts[role]--;
        }
      }
    }
    search(0, 0, 0);
    return best;
  }

  function botLinkPotential(unit, deployedTraits, ownedTraits, alreadyOwned = false) {
    let score = 0;
    for (const id of [unit.faction, unit.role]) {
      const { count, level } = deployedTraits[id];
      const next = traits[id].tiers[level]?.[0];
      if (!count || next === undefined) continue;
      const missing = next - ownedTraits[id].count + Number(alreadyOwned);
      if (missing > 0) score += missing === 1 ? 1.8 : 0.65;
    }
    return score;
  }

  function draftBot(bot, round) {
    const { preference } = rivals[bot.id - 1];
    const targetLevel = Math.min(rules.maxLevel, 3 + Math.floor(round * 0.7));
    if (bot.level < targetLevel && (allies(bot).length >= bot.level - 1 || round >= 4)) train(bot, round);
    let army = botArmy(bot);
    let lineup = bestBotLineup(army, bot.level, preference);
    let refreshed = false;
    for (let purchases = 0; purchases < (round === 1 ? 2 : 5);) {
      const deployedTraits = synergy(lineup.pieces);
      const ownedTraits = synergy(army);
      const evaluated = new Set();
      let bestRecruit = null;
      for (const [index, id] of bot.shop.entries()) {
        if (!id || evaluated.has(id) || units[id].cost > bot.gold) continue;
        evaluated.add(id);
        const unit = units[id];
        const trial = {
          ...bot, shop: [...bot.shop],
          board: bot.board.map(piece => piece && { ...piece }),
          bench: bot.bench.map(piece => piece && { ...piece }),
        };
        if (!buy(trial, index).ok) continue;
        const nextArmy = botArmy(trial);
        const nextLineup = bestBotLineup(nextArmy, bot.level, preference);
        const copies = army.filter(piece => piece.type === id);
        const future = copies.length
          ? (1.65 + 0.18 * unit.cost) * Number(copies.some(piece => piece.star === 1) && lineup.pieces.some(piece => piece.type === id))
          : botLinkPotential(unit, deployedTraits, ownedTraits);
        const lowGold = round > 2 && lineup.pieces.length === bot.level && trial.gold < rules.xpCost;
        const score = nextLineup.score - lineup.score + future - 0.35 * unit.cost - 1.15 * Number(lowGold);
        if (score > (bestRecruit?.score ?? 0)) bestRecruit = { score, trial, nextArmy, nextLineup };
      }
      if (bestRecruit) {
        Object.assign(bot, bestRecruit.trial);
        army = bestRecruit.nextArmy;
        lineup = bestRecruit.nextLineup;
        purchases++;
      } else if (!refreshed && round > 1 && bot.gold >= rules.interestStep + rules.refreshCost) {
        refresh(bot);
        refreshed = true;
      } else {
        break;
      }
    }

    const picked = lineup.pieces;
    const columns = [3, 4, 2, 5, 1, 6, 0, 7].map(x => (x + (bot.id % 3) - 1 + 8) % 8);
    const used = { front: 0, back: 0 };
    bot.board.fill(null);
    for (const piece of picked) {
      const rank = units[piece.type].range === 1 ? 'front' : 'back';
      bot.board[cell(columns[used[rank]++], rank === 'front' ? 4 : 6)] = piece;
    }
    const reserves = army.filter(piece => !picked.includes(piece));
    if (reserves.length >= rules.benchSize) {
      const deployedTraits = synergy(picked);
      const ownedTraits = synergy(army);
      const counts = new Map();
      for (const piece of army) counts.set(piece.type, (counts.get(piece.type) ?? 0) + 1);
      const value = piece => {
        const unit = units[piece.type];
        const potential = counts.get(piece.type) > 1 ? 1.4 : botLinkPotential(unit, deployedTraits, ownedTraits, true);
        return 3 * piece.star + 0.5 * unit.cost + potential;
      };
      reserves.sort((a, b) => value(b) - value(a));
      // Keep an open slot for recruiting next round.
      for (const piece of reserves.splice(rules.benchSize - 1)) bot.gold += sellValue(piece);
    }
    bot.bench = Array.from({ length: rules.benchSize }, (_, index) => reserves[index] ?? null);
  }

  function pairRound(state) {
    const bots = state.bots.filter(bot => bot.health > 0);
    const rotation = (state.round - 1) % bots.length;
    const queue = [...bots.slice(rotation), ...bots.slice(0, rotation)];
    const meetings = id => state.history.filter(record => record.opponent === id).length;
    const previous = state.history.at(-1)?.opponent;
    const opponent = [...queue].sort((a, b) => Number(a.id === previous) - Number(b.id === previous) || meetings(a.id) - meetings(b.id))[0];
    state.opponent = opponent.id;
    const remaining = queue.filter(bot => bot !== opponent);
    state.pairs = [];
    while (remaining.length > 1) state.pairs.push({ left: remaining.shift().id, right: remaining.shift().id, ghost: false });
    if (remaining.length) state.pairs.push({ left: remaining[0].id, right: opponent.id, ghost: true });
  }

  function lineup(player, enemy = false) {
    return player.board.flatMap((piece, index) => {
      if (!piece) return [];
      const x = index % rules.size;
      const y = Math.floor(index / rules.size);
      return [{
        ...piece, id: enemy ? `enemy-${piece.id}` : piece.id,
        x: enemy ? rules.size - 1 - x : x, y: enemy ? rules.size - 1 - y : y,
      }];
    });
  }

  function publicRoster(player) {
    return allies(player).map(({ id, type, star }) => ({ id, type, star }))
      .sort((a, b) => b.star - a.star || units[b.type].cost - units[a.type].cost
        || a.type.localeCompare(b.type) || a.id - b.id);
  }

  function restoreOpeningLevel(state) {
    // Older saves allowed buying XP before the first battle.
    if (state.phase !== 'prepare' || state.round !== 1 || state.level <= rules.startingLevel) return;
    let spentXp = state.xp;
    for (let level = rules.startingLevel; level < state.level; level++) spentXp += rules.xpTargets[level];
    state.gold += Math.floor(spentXp / rules.purchasedXp) * rules.xpCost;
    state.level = rules.startingLevel;
    state.xp = 0;
    const slots = state.board.flatMap((piece, index) => piece ? [index] : []);
    for (const slot of slots.slice(rules.startingLevel)) {
      const spare = state.bench.indexOf(null);
      if (spare < 0) break;
      state.bench[spare] = state.board[slot];
      state.board[slot] = null;
    }
  }

  function opponent(state) {
    return state.bots.find(bot => bot.id === state.opponent);
  }

  function combatant(piece, team, bonuses) {
    const unit = units[piece.type];
    const multiplier = starMultipliers[piece.star];
    const bonus = trait => bonuses[trait].teamwide || unit.faction === trait || unit.role === trait
      ? bonuses[trait].value : 0;
    const hp = Math.round(unit.hp * multiplier * (1 + bonus('wild') / 100));
    const critChance = bonus('blade') / 100;
    return {
      ...piece, team, hp, maxHp: hp, range: unit.range,
      attack: unit.attack * multiplier * (1 + bonus('ember') / 100),
      armor: unit.armor + bonus('guard'),
      interval: unit.interval * (1 - bonus('hunter') / 100),
      shield: Math.round(hp * bonus('veil') / 100),
      mana: bonus('astral'),
      power: unit.skillPowers[piece.star],
      skillDamage: 1 + bonus('mage') / 100,
      healingReceived: 1 + bonus('healer') / 100,
      firstCastHeal: bonuses.healer.teamwide,
      spellReduction: bonus('stone') / 100,
      attackMana: combat.attackMana + bonus('tide'),
      critChance,
      critMultiplier: critChance ? traits.blade.tiers[bonuses.blade.level - 1][2] / 100 : 1,
      firstAttackCrit: bonuses.blade.teamwide,
      curse: bonuses.hex.teamwide,
      slowPower: (bonus('hex') || (unit.role === 'hex' ? combat.slowPercent : 0)) / 100,
      slow: 0, slowUntil: 0, cooldown: 0, stride: 0,
    };
  }

  function pathStep(actor, foes, occupied) {
    const start = cell(actor.x, actor.y);
    const visited = new Set([start]);
    const queue = [{ x: actor.x, y: actor.y, first: null }];
    const forward = actor.team === 'player' ? -1 : 1;
    for (let index = 0; index < queue.length; index++) {
      const position = queue[index];
      if (foes.some(enemy => distance(position, enemy) <= actor.range)) return position.first;
      for (const [dx, dy] of directions) {
        const next = { x: position.x + dx, y: position.y + dy * forward };
        if (next.x < 0 || next.x >= rules.size || next.y < 0 || next.y >= rules.size) continue;
        const key = cell(next.x, next.y);
        if (visited.has(key) || occupied.has(key)) continue;
        visited.add(key);
        queue.push({ ...next, first: position.first ?? next });
      }
    }
    return null;
  }

  function effect(actor, target, label, events) {
    events.push({ kind: 'effect', actor: actor.id, target: target.id, label });
  }

  function hit(actor, target, amount, events, time, kind = 'spell', critical = false) {
    // The smith's follow-up is physical skill damage and inherits the basic attack's critical roll.
    const magical = kind === 'spell';
    if (kind !== 'attack') amount *= actor.skillDamage * (1 - target.spellReduction);
    const buff = target.armorBuff?.until > time ? target.armorBuff.amount : 0;
    const shred = target.shatterUntil > time ? 18 : 0;
    const curse = target.cursed && target.slowUntil > time ? 0.5 : 1;
    const armor = Math.max(0, target.armor + buff - shred) * curse * (magical ? 0.35 : 1);
    const guarded = critical && armor >= critGuard.armor;
    if (critical) amount *= 1 + (actor.critMultiplier - 1) * (guarded ? 1 - critGuard.reduction / 100 : 1);
    const exposed = target.exposedUntil > time ? 1.2 : 1;
    const value = Math.max(1, Math.round(amount * exposed * 100 / (100 + armor)));
    const healthBefore = target.hp;
    const absorbed = Math.min(target.shield, value);
    target.shield -= absorbed;
    const hp = healthBefore - (value - absorbed);
    if (hp <= 0 && target.saveUntil > time) {
      target.hp = 1;
      target.saveUntil = 0;
      effect(target, target, '抵挡致命伤害', events);
    } else {
      target.hp = Math.max(0, hp);
    }
    target.mana = Math.min(100, target.mana + 8);
    const damage = absorbed + healthBefore - target.hp;
    events.push({ kind: 'hit', actor: actor.id, target: target.id, amount: value, damage, magical, critical, guarded });
  }

  function heal(source, target, amount, events, time) {
    const healing = amount * target.healingReceived * (target.mortalUntil > time ? 0.4 : 1);
    const actual = Math.min(target.maxHp - target.hp, Math.round(healing));
    target.hp += actual;
    if (actual) events.push({ kind: 'heal', actor: source.id, target: target.id, amount: actual });
  }

  function grantMana(actor, target, amount, events) {
    const gain = Math.min(100 - target.mana, amount);
    target.mana += gain;
    if (gain) effect(actor, target, `能量 +${gain}`, events);
  }

  function freeNeighbors(target, fighters) {
    const occupied = new Set(fighters.filter(piece => piece.hp > 0).map(piece => cell(piece.x, piece.y)));
    return directions.map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
      .filter(({ x, y }) => x >= 0 && y >= 0 && x < rules.size && y < rules.size && !occupied.has(cell(x, y)));
  }

  function displace(actor, target, fighters, direction) {
    const initial = distance(actor, target);
    const landing = freeNeighbors(target, fighters)
      .filter(position => direction * (distance(actor, position) - initial) > 0)
      .sort((a, b) => direction * (distance(actor, b) - distance(actor, a)))[0];
    if (landing) Object.assign(target, landing);
    return Boolean(landing);
  }

  // Decide eligibility on the untouched opening board. Never pursue another
  // assassin's vacated square or use a friendly deployment as an enemy target.
  function openingLeaps(fighters, record) {
    const jumping = fighters.filter(actor => units[actor.type].role === 'blade' &&
      !fighters.some(other => other.team !== actor.team && distance(actor, other) <= actor.range));
    if (!jumping.length) return [];
    const events = [];
    const occupied = new Set(fighters.map(p => cell(p.x, p.y)));
    const teams = ['player', 'enemy'].map(team => ({
      forward: team === 'player' ? -1 : 1,
      still: fighters.filter(p => p.team === team && !jumping.includes(p)),
      movers: jumping.filter(p => p.team === team),
    }));
    function land(actor, x, y) {
      if (record) events.push({ kind: 'leap', actor: actor.id, origin: [actor.x, actor.y], landing: [x, y] });
      actor.x = x;
      actor.y = y;
      occupied.add(cell(x, y));
    }
    // With no stationary targets on either side, meet across the centre line.
    if (teams.every(t => !t.still.length)) {
      if (teams.some(t => !t.movers.length)) return events;
      occupied.clear();
      for (const t of teams) {
        const lead = t.movers.shift();
        const middle = (rules.size - 1 + t.forward) / 2;
        land(lead, middle, middle);
        t.still.push(lead);
      }
    }
    function deploy(team, targets) {
      const spots = new Set();
      for (const target of targets) {
        for (const [dx, dy] of directions) {
          const x = target.x + dx, y = target.y + dy;
          if (x >= 0 && x < rules.size && y >= 0 && y < rules.size && !occupied.has(cell(x, y))) spots.add(cell(x, y));
        }
      }
      for (const actor of team.movers) {
        let best = -1, score = -Infinity;
        for (const slot of spots) {
          const x = slot % rules.size, y = Math.floor(slot / rules.size);
          // Deepest free row in reach first, then the closest file, with mirrored ties.
          const value = team.forward * y * rules.size - Math.abs(x - actor.x) + team.forward * x / rules.size;
          if (value > score) { best = slot; score = value; }
        }
        if (best < 0) break;
        spots.delete(best);
        land(actor, best % rules.size, Math.floor(best / rules.size));
      }
    }
    for (const [i, team] of teams.entries()) {
      const other = teams[1 - i];
      if (other.still.length && team.movers.length) deploy(team, other.still);
    }
    // A pure assassin army has already landed. Opposing assassins can now
    // engage it directly instead of leaping into an empty half of the board.
    for (const [i, team] of teams.entries()) {
      const other = teams[1 - i];
      if (!other.still.length && team.movers.length) deploy(team, other.movers);
    }
    return events;
  }

  function slow(actor, target, events, time) {
    if (target.hp <= 0) return;
    target.slow = target.slowUntil > time ? Math.max(target.slow, actor.slowPower) : actor.slowPower;
    target.slowUntil = time + combat.slowSeconds;
    target.cursed = actor.curse;
    effect(actor, target, '减速', events);
  }

  function cast(actor, target, fighters, events, time, zones, record) {
    const unit = units[actor.type];
    actor.mana = 0;
    const action = { kind: 'skill', actor: actor.id, target: target.id, label: unit.skill };
    events.push(action);
    // 保存施法当时的格子。击退、换位或击杀都会使帧末的站位发生变化。
    const location = piece => [piece.x, piece.y];
    if (record) {
      action.type = actor.type;
      action.origin = location(actor);
      action.focus = location(target);
      action.targets = [];
    }
    const show = piece => { if (record) action.targets.push(location(piece)); };
    const foes = () => fighters.filter(piece => piece.team !== actor.team && piece.hp > 0);
    const friends = () => fighters.filter(piece => piece.team === actor.team && piece.hp > 0)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    const cluster = origin => foes().filter(piece => distance(piece, origin) <= 1);
    const farthest = pieces => pieces.reduce((far, piece) => distance(actor, piece) > distance(actor, far) ? piece : far);
    const strike = piece => hit(actor, piece, actor.power, events, time);
    const note = (piece, label) => effect(actor, piece, label, events);
    let slowTarget = target;

    switch (unit.effect) {
      case 'rally': {
        const nearby = friends().filter(piece => piece !== actor && distance(actor, piece) <= 1).slice(0, 2);
        for (const friend of [actor, ...nearby]) {
          friend.shield += Math.round(actor.power);
          show(friend);
          note(friend, '护盾');
        }
        break;
      }
      case 'mark':
        target.mark = { source: actor.id, team: actor.team, hits: 3, power: actor.power, until: time + 5 };
        note(target, '标记');
        break;
      case 'freeze':
        for (const enemy of cluster(target)) {
          strike(enemy);
          enemy.frozenUntil = time + 0.8;
          if (enemy.hp > 0) note(enemy, '冻结');
        }
        break;
      case 'combo':
        actor.followups = 3;
        note(actor, '追砍 ×3');
        break;
      case 'rescue': {
        const friend = friends().find(piece => piece !== actor) ?? actor;
        show(friend);
        [actor.x, friend.x] = [friend.x, actor.x];
        [actor.y, friend.y] = [friend.y, actor.y];
        friend.armorBuff = { amount: actor.power, until: time + 3 };
        note(friend, '援护');
        break;
      }
      case 'taunt':
        actor.armorBuff = { amount: actor.power, until: time + 2.4 };
        for (const enemy of foes().filter(piece => distance(actor, piece) <= 2)) {
          enemy.taunt = { source: actor.id, until: time + 2.4 };
          note(enemy, '挑衅');
        }
        break;
      case 'blink': {
        const enemy = farthest(foes());
        const landing = freeNeighbors(enemy, fighters).sort((a, b) => distance(actor, a) - distance(actor, b))[0];
        if (landing) Object.assign(actor, landing);
        slowTarget = landing ? enemy : target;
        show(slowTarget);
        if (record) action.landing = location(actor);
        strike(slowTarget);
        break;
      }
      case 'regen':
        for (const friend of friends().slice(0, 2)) {
          show(friend);
          friend.regen = { source: actor.id, power: actor.power, next: time + 1, pulses: 3 };
          note(friend, '持续治疗');
        }
        break;
      case 'dodge':
        actor.dodge = { charges: actor.power, until: time + 3 };
        note(actor, '闪避');
        break;
      case 'root':
        strike(target);
        if (target.hp > 0) {
          target.rootedUntil = time + 2;
          note(target, '禁足');
        }
        break;
      case 'expose':
        for (const enemy of cluster(target)) {
          strike(enemy);
          enemy.exposedUntil = time + 3;
          if (enemy.hp > 0) note(enemy, '易伤');
        }
        break;
      case 'stomp':
        for (const enemy of cluster(actor)) {
          strike(enemy);
          if (enemy.hp > 0 && displace(actor, enemy, fighters, 1)) note(enemy, '震退');
        }
        break;
      case 'invigorate': {
        const friend = friends()[0];
        show(friend);
        heal(actor, friend, actor.power, events, time);
        grantMana(actor, friend, 18, events);
        break;
      }
      case 'mortal':
        target.shield = 0;
        strike(target);
        if (target.hp > 0) {
          target.mortalUntil = time + 3;
          note(target, '禁疗');
        }
        break;
      case 'aim': {
        const enemy = farthest(foes().filter(piece => distance(actor, piece) <= actor.range));
        slowTarget = enemy;
        show(enemy);
        actor.aim = { target: enemy.id, ready: time + 0.8 };
        note(enemy, '被瞄准');
        break;
      }
      case 'zone': {
        const cells = new Set();
        for (let y = Math.max(0, target.y - 1); y <= Math.min(rules.size - 1, target.y + 1); y++) {
          for (let x = Math.max(0, target.x - 1); x <= Math.min(rules.size - 1, target.x + 1); x++) cells.add(cell(x, y));
        }
        zones.push({ actor, cells, next: time + 0.8, pulses: 3 });
        note(target, '藤种地带');
        break;
      }
      case 'pull': {
        const moved = displace(actor, target, fighters, -1);
        const drain = Math.min(target.mana, actor.power);
        target.mana -= drain;
        if (moved) note(target, '牵引');
        if (drain) note(target, `能量 −${drain}`);
        break;
      }
      case 'counter':
        actor.counterUntil = time + 2.4;
        note(actor, '反震姿态');
        break;
      case 'save': {
        const friend = friends()[0];
        show(friend);
        friend.slowUntil = friend.rootedUntil = friend.frozenUntil = friend.silencedUntil = 0;
        heal(actor, friend, actor.power, events, time);
        friend.saveUntil = time + 2.5;
        note(friend, '净化 · 保命');
        break;
      }
      case 'silence':
        strike(target);
        if (target.hp > 0) {
          target.silencedUntil = time + 1.6;
          note(target, '沉默');
        }
        break;
      case 'shatter':
        strike(target);
        if (target.hp > 0) {
          target.shatterUntil = time + 4;
          note(target, '破甲');
        }
        break;
      case 'charge':
        for (const friend of friends().filter(piece => piece !== actor && distance(actor, piece) <= 2)
          .sort((a, b) => b.mana - a.mana).slice(0, 2)) {
          show(friend);
          grantMana(actor, friend, actor.power, events);
        }
        break;
      case 'push':
        strike(target);
        if (target.hp > 0 && displace(actor, target, fighters, 1)) note(target, '击退');
        break;
      case 'column':
        for (const enemy of foes().filter(piece => piece.x === target.x)) strike(enemy);
        break;
    }
    if (actor.firstCastHeal) {
      actor.firstCastHeal = false;
      const friend = friends()[0];
      heal(actor, friend, friend.maxHp * combat.firstCastHeal / 100, events, time);
    }
    // Curses trigger once per cast, including support spells, never per damage tick.
    if (actor.slowPower) {
      slow(actor, slowTarget, events, time);
      if (actor.curse) {
        const neighbor = cluster(slowTarget).filter(piece => piece !== slowTarget)
          .sort((a, b) => b.armor - a.armor)[0];
        if (neighbor) slow(actor, neighbor, events, time);
      }
    }
  }

  function attack(actor, target, fighters, events, time, rng) {
    actor.mana = Math.min(100, actor.mana + actor.attackMana);
    const followup = actor.followups > 0;
    if (followup) actor.followups--;
    const guaranteed = actor.firstAttackCrit;
    actor.firstAttackCrit = false;
    if (target.dodge?.until > time && target.dodge.charges > 0) {
      target.dodge = { ...target.dodge, charges: target.dodge.charges - 1 };
      effect(target, target, '闪避', events);
      return;
    }
    const critical = guaranteed || (actor.critChance > 0 && random(rng) < actor.critChance);
    const power = actor.attack;
    hit(actor, target, power, events, time, 'attack', critical);
    if (followup && target.hp > 0) hit(actor, target, power * actor.power / 100, events, time, 'followup', critical);
    const mark = target.mark;
    if (target.hp > 0 && mark?.until > time && mark.team === actor.team) {
      target.mark = mark.hits > 1 ? { ...mark, hits: mark.hits - 1 } : null;
      if (!target.mark) {
        const source = fighters.find(piece => piece.id === mark.source);
        effect(source, target, '标记引爆', events);
        hit(source, target, mark.power, events, time);
      }
    }
    if (target.hp > 0 && target.counterUntil > time && distance(actor, target) <= 1) {
      hit(target, actor, target.power, events, time);
    }
  }

  function periodic(fighters, zones, events, time) {
    for (const piece of fighters) {
      const regen = piece.regen;
      if (piece.hp <= 0 || !regen || time < regen.next - 1e-6) continue;
      heal(fighters.find(source => source.id === regen.source), piece, regen.power, events, time);
      piece.regen = regen.pulses > 1 ? { ...regen, next: regen.next + 1, pulses: regen.pulses - 1 } : null;
    }
    for (const zone of zones) {
      if (!zone.pulses || time < zone.next - 1e-6) continue;
      zone.pulses--;
      zone.next += 0.8;
      for (const piece of fighters) {
        if (piece.hp > 0 && piece.team !== zone.actor.team && zone.cells.has(cell(piece.x, piece.y))) {
          hit(zone.actor, piece, zone.actor.power, events, time);
        }
      }
    }
  }

  function combatStats(pieces) {
    return new Map(pieces.map(({ id, type, star, team, x, y }) => [
      id, { id, type, star, team, x, y, damage: 0, healing: 0 },
    ]));
  }

  function tallyCombatStats(stats, events) {
    let changed = false;
    for (const event of events) {
      const row = stats.get(event.actor);
      if (!row) continue;
      if (event.kind === 'hit' && event.damage > 0) {
        row.damage += event.damage;
        changed = true;
      } else if (event.kind === 'heal' && event.amount > 0) {
        row.healing += event.amount;
        changed = true;
      }
    }
    return changed;
  }

  function matchCombatStats(history, live) {
    const totals = new Map();
    const rounds = live ? [...history, live] : history;
    for (const round of rounds) {
      for (const row of round.stats ?? []) {
        const owner = row.team === 'enemy' ? round.opponent : 0;
        const key = `${owner}:${row.id}`;
        const earlier = totals.get(key);
        totals.set(key, {
          ...row, owner,
          damage: (earlier?.damage ?? 0) + row.damage,
          healing: (earlier?.healing ?? 0) + row.healing,
        });
      }
    }
    return [...totals.values()];
  }

  function simulate(left, right = opponent(left), record = true, round = left.round ?? 1, variation = 0) {
    // Battle rolls are reproducible without advancing either player's shop RNG.
    const battleRng = { seed: (Math.imul(left.seed ^ round, 0x9e3779b1) ^ right.seed ^ variation) >>> 0 };
    const friendly = lineup(left);
    const enemies = lineup(right, true);
    const playerBonus = synergy(friendly);
    const enemyBonus = synergy(enemies);
    const fighters = [
      ...friendly.map(piece => combatant(piece, 'player', playerBonus)),
      ...enemies.map(piece => combatant(piece, 'enemy', enemyBonus)),
    ];
    const stats = record ? combatStats(fighters) : null;
    let zones = [];
    const snapshot = (events, time) => ({
      units: fighters.filter(unit => unit.hp > 0).map(unit => ({ ...unit })),
      zones: [...new Set(zones.flatMap(zone => [...zone.cells]))],
      events, time,
    });
    const frames = record ? [snapshot([], 0)] : [];
    const leaps = openingLeaps(fighters, record);
    if (leaps.length) frames.push({ ...snapshot(leaps, 0), leap: true });
    let elapsed = 0;
    for (let step = 1; step <= Math.ceil(rules.timeLimit / tick); step++) {
      elapsed = step * tick;
      const events = [];
      if (zones.length || fighters.some(piece => piece.regen)) {
        periodic(fighters, zones, events, elapsed);
        zones = zones.filter(zone => zone.pulses > 0);
      }
      const order = (step + round + left.id) % 2 === 0 ? fighters : [...fighters].reverse();
      for (const actor of order) {
        if (actor.hp <= 0) continue;
        const slow = actor.slowUntil > elapsed ? actor.slow : 0;
        // Carry the fractional remainder so small interval reductions still affect sustained attacks.
        actor.cooldown = actor.cooldown > 0 ? actor.cooldown - tick / (1 + slow) : 0;
        actor.stride -= tick;
        if (actor.frozenUntil > elapsed) continue;
        const foes = fighters.filter(other => other.team !== actor.team && other.hp > 0);
        if (!foes.length) break;
        if (actor.aim) {
          if (elapsed < actor.aim.ready - 1e-6) continue;
          const aimed = foes.find(piece => piece.id === actor.aim.target);
          actor.aim = null;
          if (aimed && distance(actor, aimed) <= actor.range) hit(actor, aimed, actor.power, events, elapsed);
          actor.cooldown = Math.max(actor.cooldown, actor.interval * 0.5);
          continue;
        }
        const provoker = actor.taunt?.until > elapsed && foes.find(piece => piece.id === actor.taunt.source);
        const target = provoker || foes.sort((a, b) => distance(actor, a) - distance(actor, b) || a.hp - b.hp)[0];
        if (distance(actor, target) > actor.range) {
          if (actor.stride <= 0 && !(actor.rootedUntil > elapsed)) {
            const occupied = new Set(fighters.filter(unit => unit.hp > 0).map(unit => cell(unit.x, unit.y)));
            const next = pathStep(actor, provoker ? [provoker] : foes, occupied);
            if (next) Object.assign(actor, next);
            actor.stride = 0.42;
          }
          continue;
        }
        if (actor.cooldown > 0) continue;
        if (actor.mana >= 100 && !(actor.silencedUntil > elapsed)) {
          cast(actor, target, fighters, events, elapsed, zones, record);
        } else {
          attack(actor, target, fighters, events, elapsed, battleRng);
        }
        actor.cooldown += actor.interval;
      }
      if (record) {
        tallyCombatStats(stats, events);
        frames.push(snapshot(events, elapsed));
      }
      if (!fighters.some(unit => unit.hp > 0 && unit.team === 'player') || !fighters.some(unit => unit.hp > 0 && unit.team === 'enemy')) break;
    }

    const survivors = fighters.filter(unit => unit.hp > 0);
    const players = survivors.filter(unit => unit.team === 'player');
    const opponents = survivors.filter(unit => unit.team === 'enemy');
    const timeout = players.length > 0 && opponents.length > 0;
    const power = team => team.reduce((sum, unit) => sum + unit.hp + unit.shield, 0);
    const margin = power(players) - power(opponents);
    const win = timeout ? margin > 0 || (margin === 0 && (round + left.id + right.id) % 2 === 0) : players.length > 0;
    const winners = win ? players : opponents;
    const lostHealth = 2 + Math.floor(round / 4) + winners.reduce((sum, unit) => sum + unit.star, 0);
    return { frames, win, timeout, lostHealth, survivors: winners.length, seconds: elapsed, margin, stats: stats ? [...stats.values()] : [] };
  }

  const formationPatterns = [
    { lanes: [3, 4, 2, 5, 1, 6, 0, 7], back: 6, flank: true },
    { lanes: [4, 3, 5, 2, 6, 1, 7, 0], back: 5 },
    { lanes: [0, 1, 2, 3, 4, 5, 6, 7], back: 7, flank: true },
    { lanes: [7, 6, 5, 4, 3, 2, 1, 0], back: 7 },
    { lanes: [1, 6, 0, 7, 2, 5, 3, 4], back: 6, flank: true },
    { lanes: [6, 1, 7, 0, 5, 2, 4, 3], back: 7 },
  ];

  function formationBoard(roster, { lanes, back, flank }) {
    const board = Array(rules.size ** 2).fill(null);
    const used = [0, 0];
    const ordered = [...roster].sort((a, b) =>
      units[b.type].hp * starMultipliers[b.star] - units[a.type].hp * starMultipliers[a.star]);
    for (const piece of ordered) {
      const unit = units[piece.type];
      const ranged = Number(unit.range > 1 || (flank && unit.role === 'blade'));
      board[cell(lanes[used[ranged]++], ranged ? back : rules.firstPlayerRow)] = piece;
    }
    return board;
  }

  function blindFormation(player, rival, round, current) {
    // These boards and battle seeds are generated from public rosters, independently of the actual fight.
    const scenarios = formationPatterns.map((pattern, index) => ({
      id: rival.id,
      seed: Math.imul(index + 1, 0x85ebca6b),
      board: formationBoard(rival.roster, pattern),
    }));
    const variations = synergy(player.roster).blade.level || synergy(rival.roster).blade.level
      ? [0x6d2b79f5, 0x9e3779b1, 0x27d4eb2d] : [0x6d2b79f5];
    const tested = new Set();
    let best;
    function evaluate(board) {
      const key = board.map(piece => piece?.id ?? '').join(',');
      if (tested.has(key)) return;
      tested.add(key);
      const trial = { id: player.id, seed: 0x165667b1, board };
      let wins = 0;
      let margin = 0;
      for (const opponent of scenarios) {
        for (const variation of variations) {
          const battle = simulate(trial, opponent, false, round, variation);
          wins += Number(battle.win);
          margin += battle.margin;
        }
      }
      const result = { board, wins, margin };
      if (!best || wins > best.wins || (wins === best.wins && margin > best.margin)) best = result;
      return result;
    }

    const original = evaluate(current);
    for (const pattern of formationPatterns) evaluate(formationBoard(player.roster, pattern));
    {
      // Explore one more move from the strongest of the standard patterns or the current board.
      const anchor = best.board;
      const first = cell(0, rules.firstPlayerRow);
      for (let slot = first; slot < anchor.length; slot++) {
        if (!anchor[slot]) continue;
        for (const [dx, dy] of directions.slice(0, 4)) {
          const x = slot % rules.size + dx;
          const y = Math.floor(slot / rules.size) + dy;
          if (x < 0 || x >= rules.size || y < rules.firstPlayerRow || y >= rules.size) continue;
          const target = cell(x, y);
          if (anchor[target] && target < slot) continue;
          const board = [...anchor];
          [board[slot], board[target]] = [board[target], board[slot]];
          evaluate(board);
        }
      }
    }
    return { best, original, trials: scenarios.length * variations.length, tested: tested.size };
  }

  const formationRoster = player => ({ id: player.id, roster: publicRoster(player) });
  // Both seats use their own formation and only a coordinate-free snapshot of the rival.
  const planFormation = (player, publicRival, round) =>
    blindFormation(formationRoster(player), publicRival, round, player.board);

  function arrangeFormation(state) {
    if (state.phase !== 'prepare' || !state.rostersLocked) return failure('锁定参战棋子后才能一键整理。');
    const { best, original, trials, tested } = planFormation(state, formationRoster(opponent(state)), state.round);
    const changed = best.board !== original.board;
    if (changed) state.board = best.board;
    const message = changed
      ? `已整理队形。样本胜局 ${original.wins}/${trials} → ${best.wins}/${trials}。`
      : `已保留当前站位。样本胜局 ${original.wins}/${trials}。`;
    return { ...success(message), changed, beforeWins: original.wins, afterWins: best.wins, trials, tested };
  }

  function lockRosters(state) {
    if (!canRecruit(state)) return failure('参战棋子已经锁定。');
    restoreOpeningLevel(state);
    const deployed = allies(state).length;
    if (!deployed || deployed > state.level) return failure('请先按人口上限部署参战棋子。');
    if (state.openingDraftPending) {
      for (const bot of state.bots) draftBot(bot, state.round);
      state.openingDraftPending = false;
    }
    const players = new Map([state, ...state.bots].map(player => [player.id, player]));
    const matchups = [{ left: 0, right: state.opponent, ghost: false }, ...state.pairs];
    const publicTeams = new Map([...players].map(([id, player]) => [id, formationRoster(player)]));
    const plans = new Map();
    for (const { left, right, ghost } of matchups) {
      if (left) plans.set(left, planFormation(players.get(left), publicTeams.get(right), state.round).best.board);
      if (!ghost) plans.set(right, planFormation(players.get(right), publicTeams.get(left), state.round).best.board);
    }
    for (const [id, board] of plans) players.get(id).board = board;
    state.rostersLocked = true;
    return success('参战棋子已公开，可以开始调整站位。');
  }

  function beginBattle(state) {
    if (state.phase !== 'prepare' || !state.rostersLocked || !allies(state).length) return null;
    const battle = simulate(state);
    state.phase = 'combat';
    return battle;
  }

  function interest(state) {
    return Math.min(rules.maxInterest, Math.floor(state.gold / rules.interestStep));
  }

  function streakOf(player) {
    if (player.streak != null) return player.streak;
    // Older player saves contain round results. Older computer players only have totals.
    const history = player.history;
    if (!history?.length) return 0;
    const lastWin = history.at(-1).win;
    let length = 0;
    for (let i = history.length - 1; i >= 0 && history[i].win === lastWin; i--) length++;
    return lastWin ? length : -length;
  }

  function settle(player, win, damage, round) {
    const bonus = interest(player);
    const previous = streakOf(player);
    const direction = win ? 1 : -1;
    const streak = Math.sign(previous) === direction ? previous + direction : direction;
    const streakBonus = rules.streakRewards.findLast(([required]) => Math.abs(streak) >= required)?.[1] ?? 0;
    const income = rules.baseIncome + (win ? rules.winIncome : 0) + bonus + streakBonus;
    const lostHealth = win ? 0 : Math.min(player.health, damage);
    player.lastHealth = player.health;
    player.health -= lostHealth;
    player.gold += income;
    player.streak = streak;
    if (win) player.wins++;
    else player.losses++;
    if (player.health === 0) player.eliminatedRound = round;
    addXp(player, 2);
    return { income, interest: bonus, streak, streakBonus, lostHealth };
  }

  function conclude(state, battle) {
    if (state.phase !== 'combat') return;
    const result = settle(state, battle.win, battle.lostHealth, state.round);
    const opponentResult = settle(opponent(state), !battle.win, battle.lostHealth, state.round);
    for (const { left, right, ghost } of state.pairs) {
      const first = state.bots.find(bot => bot.id === left);
      const second = state.bots.find(bot => bot.id === right);
      // A ghost may have just completed its real matchup. Its board is still available.
      const other = simulate(first, second, false, state.round);
      settle(first, other.win, other.lostHealth, state.round);
      if (!ghost) settle(second, !other.win, other.lostHealth, state.round);
    }
    state.history.push({ win: battle.win, opponent: state.opponent, stats: battle.stats ?? [] });
    state.result = { ...result, dealtHealth: opponentResult.lostHealth, win: battle.win, timeout: battle.timeout };
    state.phase = 'result';
  }

  function outcome(state) {
    if (state.phase !== 'result') return null;
    if (state.health === 0) return 'lost';
    return state.bots.every(bot => bot.health === 0) ? 'win' : null;
  }

  function standings(state) {
    return [state, ...state.bots].sort((a, b) => b.health - a.health || b.eliminatedRound - a.eliminatedRound
      || (b.health ? b.wins - a.wins : b.lastHealth - a.lastHealth) || a.id - b.id);
  }

  function advance(state) {
    if (state.phase !== 'result' || outcome(state)) return false;
    state.round++;
    state.phase = 'prepare';
    state.result = null;
    state.rostersLocked = false;
    if (!state.locked) rollShop(state);
    state.locked = false;
    for (const bot of state.bots.filter(bot => bot.health > 0)) {
      rollShop(bot);
      draftBot(bot, state.round);
    }
    pairRound(state);
    return true;
  }

  return { create, allies, cell, canRecruit, buy, boardRecruitError, train, refresh, move, sell, sellValue, synergy, lineup, publicRoster, opponent, standings, simulate, arrangeFormation, lockRosters, restoreOpeningLevel, beginBattle, conclude, interest, streakOf, outcome, advance, combatStats, tallyCombatStats, matchCombatStats, tick };
})();
