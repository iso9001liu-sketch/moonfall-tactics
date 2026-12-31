/* 阵容、羁绊和电脑玩家偏好。模型缩略图按棋子 id 存放在 assets/models 下。 */
globalThis.MistData = (() => {
  const starMultipliers = [0, 1, 1.68, 2.75];
  const combat = { attackMana: 22, slowPercent: 25, slowSeconds: 3, firstCastHeal: 7 };
  const critGuard = { armor: 7, reduction: 85 };

  const traits = {
    ember: { name: '烬盟', kind: '种族', icon: '✶', color: '#ffae85', banner: '#c73820', tiers: [[2, 6], [3, 10], [5, 14]], describe: value => `攻击力 +${value}%` },
    veil: { name: '霜雾', kind: '种族', icon: '❄', color: '#acdfff', banner: '#528fdb', tiers: [[2, 8], [4, 14]], describe: value => `开战获得等于自身生命上限 ${value}% 的护盾` },
    wild: { name: '森契', kind: '种族', icon: '✦', color: '#b5df86', banner: '#698f26', tiers: [[2, 8], [4, 14]], describe: value => `生命上限 +${value}%` },
    astral: { name: '星渊', kind: '种族', icon: '☾', color: '#d7b2ff', banner: '#8744ce', tiers: [[2, 18], [4, 38]], describe: value => `开战获得 ${value} 点能量` },
    stone: { name: '岩裔', kind: '种族', icon: '⬢', color: '#f4cc84', banner: '#ca8d31', tiers: [[2, 16], [4, 40]], describe: value => `受到的技能伤害 −${value}%` },
    tide: { name: '潮裔', kind: '种族', icon: '≈', color: '#83eee1', banner: '#159f9c', tiers: [[2, 3], [3, 9]], describe: value => `每次普攻额外获得 ${value} 点能量` },
    goblin: { name: '地精', kind: '种族', icon: '⚙', color: '#d9ed72', banner: '#797d24', tiers: [[2, 25]], describe: value => `应急发条 · 每枚友军首次受伤降至半血或以下且存活时，立刻获得 ${value} 点能量，并重置普攻与施法的等待时间` },
    guard: { name: '壁卫', kind: '职业', icon: '⬟', color: '#dfba79', tiers: [[2, 3], [4, 5], [6, 8]], describe: value => `护甲 +${value}` },
    // 每档依次为所需种数、普攻暴击率（%）、暴击总伤害（%）。
    blade: { name: '迅刃', kind: '职业', icon: '⚔', color: '#eca7a0',
      tiers: [[2, 15, 180], [3, 20, 220], [5, 40, 300], [8, 50, 320], [10, 70, 400]],
      teamFrom: 5, masters: ['briar', 'reef'], finalGuard: 70,
      progression: '棘冠猎刃和潮影镰客升到二星后各算 2 点迅刃，三星不再加点。同名只取最高星。上阵全部 8 种迅刃且这两枚均达到二星，即可凑齐 10 点。',
      counter: `抗暴 · 有效护甲达到 ${critGuard.armor} 点时，通常抵消暴击额外伤害的 ${critGuard.reduction}%。破甲可解除抗暴。`,
      describe(value) {
        const tier = this.tiers.find(t => t[1] === value);
        const opener = tier[0] >= this.teamFrom ? '每枚棋子首次普攻必定暴击，之后' : '';
        const pierce = tier === this.tiers.at(-1) ? `。破锋 · 敌方抗暴只能抵消 ${this.finalGuard}% 的额外暴击伤害` : '';
        return `${opener}普攻有 ${value}% 概率暴击，暴击伤害为 ${tier[2]}%${pierce}`;
      },
      passive: '开场突袭 · 迅刃开局若打不到敌人，会跳到能立即攻击的最靠后敌方空格。单枚也能触发。' },
    hunter: { name: '游猎', kind: '职业', icon: '➶', color: '#a6cf96', tiers: [[2, 6], [4, 14]], describe: value => `普攻与施法间隔缩短 ${value}%` },
    mage: { name: '术士', kind: '职业', icon: '✧', color: '#baa9ef', tiers: [[2, 9], [4, 24]], describe: value => `技能伤害 +${value}%` },
    healer: { name: '灵医', kind: '职业', icon: '✚', color: '#b6dca8', tiers: [[2, 25], [3, 45]], describe: value => `受到的技能治疗量 +${value}%${value === traits.healer.tiers.at(-1)[1] ? `。每名友军首次施法时，额外治疗生命比例最低的友军，基础治疗量为其生命上限的 ${combat.firstCastHeal}%` : ''}` },
    hex: { name: '咒使', kind: '职业', icon: '◈', color: '#cdb0e7', tiers: [[2, 40]], describe: value => `施法时诅咒目标及其相邻的基础护甲最高的 1 名敌人，护甲减半，普攻与施法间隔延长 ${value}%，持续 ${combat.slowSeconds} 秒。辅助技能以当前攻击目标为准` },
  };

  const roster = [
    ['warden', '铜铠守卫', 1, 'ember', 'guard', 455, 36, 18, 1, 1.1, '铜壁号令', 'rally', 51],
    ['ranger', '灰羽斥候', 1, 'ember', 'hunter', 315, 44, 5, 3, 1, '伏羽标记', 'mark', 120],
    ['frost', '雪语巫师', 2, 'veil', 'mage', 390, 54, 5, 3, 0.99, '霜环停步', 'freeze', 85],
    ['smith', '烬炉斗士', 2, 'ember', 'blade', 490, 59, 10, 1, 0.91, '烈炉连斩', 'combo', [55, 70, 90]],
    ['lancer', '苔纹枪士', 1, 'wild', 'guard', 470, 46, 15, 1, 1, '森槲援护', 'rescue', [22, 32, 45]],
    ['sentinel', '凛铁卫士', 2, 'veil', 'guard', 590, 47, 22, 1, 1.12, '凛壁挑衅', 'taunt', [24, 36, 50]],
    ['shade', '雷幕行者', 2, 'astral', 'blade', 420, 65, 7, 1, 0.8, '雷幕折跃', 'blink', 172],
    ['oracle', '晓冠祭司', 3, 'wild', 'healer', 500, 63, 8, 3, 1.03, '晨祷回春', 'regen', 70],
    ['dancer', '赤绡舞者', 3, 'veil', 'blade', 520, 73, 10, 1, 0.85, '赤绡幻步', 'dodge', [2, 3, 4]],
    ['thorn', '荆影猎手', 3, 'wild', 'hunter', 445, 68, 9, 4, 0.97, '缚足荆矢', 'root', 132],
    ['void', '裂星法师', 4, 'astral', 'mage', 570, 78, 10, 4, 0.92, '星坠裂阵', 'expose', 132],
    ['golem', '陨岩巨像', 4, 'astral', 'guard', 790, 65, 21, 1, 1.05, '陨岩震荡', 'stomp', 145],
    ['ashmed', '炉雀医师', 1, 'ember', 'healer', 355, 41, 6, 3, 1.07, '缝火提神', 'invigorate', 125],
    ['cinder', '熔冠骑士', 4, 'ember', 'blade', 630, 83, 15, 1, 0.96, '熔锋断愈', 'mortal', 215],
    ['mistbow', '冰棱射手', 2, 'veil', 'hunter', 385, 58, 6, 4, 1.04, '冰棱狙击', 'aim', 195],
    ['grove', '藤语者', 2, 'wild', 'mage', 390, 54, 7, 3, 1, '藤种地带', 'zone', 50],
    ['seer', '星灯巫祝', 3, 'astral', 'hex', 515, 76, 8, 3, 0.88, '牵星引线', 'pull', [40, 55, 70]],
    ['stoneguard', '石壳卫', 1, 'stone', 'guard', 505, 41, 14, 1, 1.13, '石壳反震', 'counter', 48],
    ['stonemed', '岩刻医师', 2, 'stone', 'healer', 440, 52, 11, 3, 1, '缀石救援', 'save', 118],
    ['stonehex', '碑文缚灵', 3, 'stone', 'hex', 505, 65, 10, 3, 0.96, '重碑封咒', 'silence', 100],
    ['crusher', '裂峰斗士', 3, 'stone', 'blade', 565, 69, 16, 1, 0.98, '崩脊破甲', 'shatter', 120],
    ['tideguard', '贝壳盾卫', 1, 'tide', 'guard', 500, 45, 16, 1, 1, '贝城共鸣', 'charge', [23, 30, 38]],
    ['tidebow', '潮汐弩手', 2, 'tide', 'hunter', 385, 57, 7, 4, 1.04, '退潮重弩', 'push', 135],
    ['tidesage', '渊潮咏者', 4, 'tide', 'mage', 565, 80, 9, 4, 0.95, '深潮贯阵', 'column', 190],
    ['saboteur', '发条窃贼', 4, 'goblin', 'blade', 630, 80, 10, 1, 0.82, '哑火机关', 'jam', 185],
    ['tinker', '地精医师', 4, 'goblin', 'healer', 580, 68, 9, 3, 0.95, '急救机蜂', 'drone', 148],
    ['briar', '棘冠猎刃', 3, 'wild', 'blade', 535, 71, 9, 1, 0.86, '荆棘锁腕', 'disarm', [1.2, 1.8, 2.4]],
    ['reef', '潮影镰客', 4, 'tide', 'blade', 585, 82, 10, 1, 0.84, '溺月追猎', 'reap', [25, 35, 45]],
  ];

  const skills = {
    disarm: power => `缴械当前目标 ${power} 秒，期间无法普攻，仍可移动和施法。`,
    reap: power => `向全场生命比例最低的敌人掷出飞镰，造成其已损生命值 ${power}% 的技能伤害。击杀后立即获得 60 能量并重置行动等待时间。`,
    rally: power => `为自身和相邻生命比例最低的至多 2 名友军各提供 ${power} 点护盾。`,
    mark: power => `标记目标 5 秒。被我方命中 3 次普攻后，标记引爆，造成 ${power} 点额外伤害。`,
    freeze: power => `对目标及相邻敌人各造成 ${power} 点伤害，并冻结 0.8 秒。`,
    combo: power => `接下来 3 次普攻各追加一次追砍，追砍造成当次普攻 ${power} 的伤害，并沿用该次暴击结果。`,
    rescue: power => `与生命比例最低的其他友军换位，并为其增加 ${power} 点护甲，持续 3 秒。独自作战时为自身加甲。`,
    taunt: power => `挑衅两格内的敌人，使他们优先攻击自己。自身获得 ${power} 点护甲，两项效果持续 2.4 秒。`,
    blink: power => `折跃到最远敌人身旁的空格并造成 ${power} 点伤害。无可用落点时攻击当前目标。`,
    regen: power => `为生命比例最低的至多 2 名友军施加持续治疗，接下来 3 秒每秒恢复 ${power} 点生命。`,
    dodge: power => `3 秒内闪避接下来的 ${power} 次普攻。`,
    root: power => `造成 ${power} 点伤害，并使目标 2 秒内无法步行。目标可以普攻和施法。`,
    expose: power => `对目标及相邻敌人各造成 ${power} 点伤害，再使其受到的伤害提高 20%，持续 3 秒。`,
    stomp: power => `震击自身周围的敌人，各造成 ${power} 点伤害，并将有落点的敌人震退一格。`,
    invigorate: power => `为生命比例最低的友军恢复 ${power} 点生命并补充 18 点能量。`,
    mortal: power => `击碎目标护盾后造成 ${power} 点伤害，并使其受到的治疗降低 60%，持续 3 秒。`,
    aim: power => `瞄准射程内最远的敌人。0.8 秒后，若目标仍在射程内，造成 ${power} 点伤害。`,
    zone: power => `在目标与相邻格布下藤种，接下来每隔 0.8 秒对仍站在其中的敌人造成 ${power} 点伤害，共 3 次。`,
    pull: power => `将目标向自身拉近一格并扣除 ${power} 点能量。落点须为空格。使目标的普攻与施法间隔延长 ${combat.slowPercent}%，持续 ${combat.slowSeconds} 秒，满级咒使取更高值。`,
    counter: power => `进入反震姿态 2.4 秒。受到相邻敌人的普攻时回击，造成 ${power} 点伤害。`,
    save: power => `净化生命比例最低友军的禁足、冻结、沉默、缴械与减速，恢复 ${power} 点生命。其在 2.5 秒内首次承受致命伤害时保留 1 点生命。`,
    silence: power => `造成 ${power} 点伤害并封印目标技能 1.6 秒，目标可以普攻。使目标的普攻与施法间隔延长 ${combat.slowPercent}%，持续 ${combat.slowSeconds} 秒，满级咒使取更高值。`,
    shatter: power => `造成 ${power} 点伤害，并使目标护甲降低 18 点，持续 4 秒。`,
    charge: power => `为两格内能量最高的至多 2 名其他友军各补充 ${power} 点能量。`,
    push: power => `造成 ${power} 点伤害，并将目标向远离自身的空格推一格。`,
    column: power => `对当前目标所在列的全部敌人各造成 ${power} 点伤害。`,
    jam: power => `给能量最高的未装机关敌人装上发条雷。4 秒内其下一次施法会失败，保留 50 能量并引爆，造成 ${power} 点伤害。超时自动引爆。若全员已有机关，直接引爆目标的机关。`,
    drone: power => `放出一只持续 5 秒的机蜂，自动飞向生命比例最低且不高于半血的友军，每次恢复 ${power} 点生命。共可救援 2 次，间隔至少 1 秒，能转向新目标。`,
  };

  function describeSkill(unit, star) {
    const format = n => unit.effect === 'disarm' ? String(n) : Math.round(n) + (unit.effect === 'combo' ? '%' : '');
    const value = star ? format(unit.skillPowers[star]) : unit.skillPowers.slice(1).map(format).join('→');
    const passive = traits[unit.role].passive;
    const extra = traits.blade.masters.includes(unit.id) ? ' 二星起算 2 点迅刃，同名不叠加。' : '';
    return skills[unit.effect](value) + (passive ? ' ' + passive : '') + extra;
  }

  const units = Object.fromEntries(roster.map(entry => {
    const [id, name, cost, faction, role, hp, attack, armor, range, interval, skill, effect, scaling] = entry;
    // Fixed progressions for utility skills and percentages. Keep full precision until combat resolves.
    const skillPowers = Array.isArray(scaling) ? [0, ...scaling] : starMultipliers.map(multiplier => scaling * multiplier);
    const unit = { id, name, cost, faction, role, hp, attack, armor, range, interval, skill, effect, skillPowers, power: skillPowers[1] };
    return [id, { ...unit, description: describeSkill(unit, 1) }];
  }));

  const rivals = [
    ['赤炉', '烬盟', 'ember', '✶', '#df9c6e'],
    ['白霜', '霜雾', 'veil', '❄', '#9bc9e4'],
    ['荆冠', '森契', 'wild', '✦', '#8fbf8f'],
    ['逐星', '星渊', 'astral', '☾', '#c1a4e9'],
    ['岩塔', '岩裔', 'stone', '⬢', '#d8b87d'],
    ['夜刃', '迅刃', 'blade', '⚔', '#de9da0'],
    ['青矢', '潮裔', 'tide', '≈', '#87c4b2'],
  ].map(([name, style, preference, icon, color], index) => ({ id: index + 1, name, style, preference, icon, color }));

  const rules = {
    size: 8, firstPlayerRow: 4, benchSize: 8, startingHealth: 100, startingGold: 8,
    startingLevel: 3, maxLevel: 8, refreshCost: 2, xpCost: 4, purchasedXp: 4,
    baseIncome: 5, winIncome: 1, maxInterest: 3, interestStep: 10, timeLimit: 32,
    streakRewards: [[2, 1], [4, 2], [6, 3]],
    xpTargets: { 3: 4, 4: 8, 5: 12, 6: 16, 7: 20 },
    shopOdds: {
      3: [100, 0, 0, 0],
      4: [75, 25, 0, 0],
      5: [55, 35, 10, 0],
      6: [38, 40, 19, 3],
      7: [26, 36, 30, 8],
      8: [18, 30, 36, 16],
    },
    sellPrices: {
      1: [1, 3, 9],
      2: [2, 5, 15],
      3: [3, 7, 21],
      4: [4, 9, 27],
    },
  };

  return { traits, units, rivals, rules, combat, critGuard, starMultipliers, describeSkill };
})();
