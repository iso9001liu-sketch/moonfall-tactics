export const COLS = 7;
export const ROWS = 6;
export const FACTIONS = {
  moon: {name:'月裔', icon:'☾', color:'#bfa8ff', thresholds:[2,3], effect:'攻击力 +8% / +16%', atk:[0,.08,.16]},
  sun: {name:'烬盟', icon:'✹', color:'#ffae77', thresholds:[2,3], effect:'技能伤害 +10% / +20%', spell:[0,.10,.20]},
  wild: {name:'森灵', icon:'❖', color:'#79e1bd', thresholds:[2,3], effect:'最大生命 +8% / +16%', hp:[0,.08,.16]},
  frost: {name:'霜庭', icon:'✧', color:'#8fd5ff', thresholds:[2,3], effect:'受到的伤害 −7% / −13%', armor:[0,.07,.13]},
  star: {name:'星裔', icon:'✶', color:'#ffe28a', thresholds:[2,3], effect:'每次攻击额外获得 4 / 7 点法力', manaGain:[0,4,7]},
  abyss: {name:'渊裔', icon:'◉', color:'#70cbd5', thresholds:[2,3], effect:'造成实际生命伤害的 5% / 9% 转化为治疗', lifesteal:[0,.05,.09]},
};
export const ROLES = {
  guard: {name:'先锋', icon:'⬟', color:'#e7be83', thresholds:[2,3,4], effect:'最大生命 +8% / +16% / +24%', hp:[0,.08,.16,.24]},
  mage: {name:'秘术', icon:'✦', color:'#c9afff', thresholds:[2,3], effect:'开场法力 +15 / +30', mana:[0,15,30]},
  scout: {name:'游侠', icon:'➶', color:'#8ae8cb', thresholds:[2,3,4], effect:'攻击力 +8% / +15% / +22%', atk:[0,.08,.15,.22]},
  shade: {name:'影刃', icon:'✥', color:'#ff9fc8', thresholds:[2,3], effect:'攻击力 +8% / +16%，开场法力 +10 / +20', atk:[0,.08,.16], mana:[0,10,20]},
  priest: {name:'司祭', icon:'✚', color:'#83d9ff', thresholds:[2], effect:'治疗与护盾效果 +25%', support:[0,.25]},
  breaker: {name:'破阵', icon:'⚒', color:'#ff9c83', thresholds:[2], effect:'攻击无视目标 10% 伤害减免', penetration:[0,.10]},
};
const unit = (name,faction,role,cost,hp,atk,range,skill,description,ability) =>
  ({name,faction,role,cost,hp,atk,range,skill,description,ability});
export const UNITS = [
  unit('暮刃',   'moon','guard',1,650,66,1,'月弧斩','命中目标，造成 1.9 倍攻击伤害，并对目标旁一名敌人造成 0.85 倍伤害。','arc'),
  unit('焰语者', 'sun','mage',  2,475,69,3,'余烬爆裂','对目标造成 1.7 倍攻击伤害，并在接下来两拍各造成 0.5 倍灼烧伤害。','burn'),
  unit('苔影弓', 'wild','scout',1,440,68,3,'穿叶箭','对目标造成 2.35 倍攻击伤害，无视减伤。','pierce'),
  unit('月纺师', 'moon','mage', 2,485,66,3,'弦月潮','对目标造成 1.85 倍攻击伤害，并扣除其 30 点法力。','drain'),
  unit('冰誓卫', 'frost','guard',1,675,54,1,'寒铁壁','对目标造成 1.6 倍攻击伤害，并为自己生成相当于最大生命 16% 的护盾，持续三拍。','shield'),
  unit('熔鳞',   'sun','shade',2,565,83,1,'焚袭','对目标造成 2.2 倍攻击伤害。目标当前生命低于 40% 时，提升至 3.1 倍。','execute'),
  unit('银汐',   'moon','scout',3,535,92,4,'满月箭','优先射击射程内最远的敌人，造成 2.4 倍攻击伤害。','snipe'),
  unit('绿岩巨像','wild','guard',2,760,63,1,'古根庇护','对目标造成 1.55 倍攻击伤害，并为自身以外生命比例最低的队友回复 16% 最大生命。','heal'),
  unit('曜鬃',   'sun','scout',3,565,96,3,'日冕箭','对目标造成 2.2 倍攻击伤害，并对目标同列的至多两名其他敌人各造成 0.6 倍伤害。','column'),
  unit('棘羽',   'wild','shade',3,630,98,1,'荆羽刺','对目标造成 2.25 倍攻击伤害，并使其接下来两次攻击或施法的伤害降低 30%。','weaken'),
  unit('凛歌',   'frost','mage',3,545,80,3,'冰晶回响','对目标造成 1.65 倍攻击伤害，并使其跳过下一次行动。','freeze'),
  unit('夜凛侯', 'frost','shade',4,715,112,1,'霜狱突袭','对目标造成 2.55 倍攻击伤害，并按实际扣除生命的 32% 回复自身。','leech'),
  unit('星铸卫士','star','guard',2,720,58,1,'星铸壁垒','造成 1.6 倍攻击伤害，并为自身生成相当于最大生命 18% 的护盾，持续三拍。','shield'),
  unit('星轨祭司','star','priest',3,520,67,3,'星辉祈疗','造成 1.35 倍攻击伤害，并为生命比例最低的一名友军回复 18% 最大生命。','mend'),
  unit('陨星破阵者','star','breaker',4,625,94,2,'陨星破甲','造成 1.9 倍攻击伤害，并使目标的伤害减免降低 8 个百分点，持续三拍。','shatter'),
  unit('深潮猎手','abyss','scout',2,460,74,3,'深潮穿刺','造成 2.1 倍攻击伤害，无视伤害减免。','pierce'),
  unit('渊潮祭司','abyss','priest',3,560,68,3,'回潮护佑','造成 1.3 倍攻击伤害，并为生命比例最低的一名友军生成相当于最大生命 14% 的护盾，持续三拍。','ward'),
  unit('虚蚀裂刃','abyss','breaker',4,610,100,1,'蚀骨裂伤','造成 1.9 倍攻击伤害，并在接下来两拍各造成 0.35 倍攻击伤害。','rend'),
];
export const xpNeeded = level => [0,0,0,6,10,14,18][level];
export const field = state => state.pieces.filter(piece => piece.area === 'field');
export const bench = state => state.pieces.filter(piece => piece.area === 'bench');
export const roll = level => Array.from({length:5}, () => {
  const chance = Math.random();
  const cost = chance < (level <= 3 ? .58 : .33) ? 1
    : chance < (level <= 3 ? .91 : .70) ? 2
    : level < 5 || chance < .95 ? 3 : 4;
  const pool = UNITS.map((entry,id) => entry.cost === cost ? id : null).filter(id => id !== null);
  return pool[Math.floor(Math.random()*pool.length)];
});
const starterLineups = [];
for (const [a, first] of UNITS.entries()) {
  if (first.cost !== 1) continue;
  for (const [b, second] of UNITS.entries()) {
    if (second.cost !== 1 || b <= a) continue;
    for (const [c, third] of UNITS.entries()) {
      const lineup = [a,b,c];
      if (third.cost === 2 && lineup.some(type=>UNITS[type].range === 1) &&
        lineup.some(type=>UNITS[type].range > 1)) starterLineups.push(lineup);
    }
  }
}

function starterPieces() {
  const lineup=starterLineups[Math.floor(Math.random()*starterLineups.length)];
  const positions={front:[23,25],back:[31,33]};
  return lineup.map((type,index)=>({
    id:index+1,type,star:1,area:'field',
    pos:positions[UNITS[type].range===1?'front':'back'].shift(),
  }));
}

function playerStarters() {
  const pieces=starterPieces();
  const copy=pieces[Math.floor(Math.random()*pieces.length)];
  return [...pieces,{...copy,id:4,area:'bench',pos:0}];
}

export const createGame = () => pair({
  round:1, level:3, xp:0, gold:10, hp:100, maxHp:100, wins:0, streak:0, nextId:5, phase:'prep', locked:false,
  shop:[0,1,2,3,4],
  pieces:playerStarters(),
  history:[],
  bots:createBots(), matches:[], opponent:null, rank:null,
});
export function traits(pieces) {
  const types = [...new Set(pieces.map(piece => piece.type))];
  const groups = {...FACTIONS,...ROLES};
  return Object.entries(groups).map(([key,definition]) => {
    const faction = Object.hasOwn(FACTIONS,key);
    const count = types.filter(type => UNITS[type][faction ? 'faction':'role'] === key).length;
    const tier = definition.thresholds.reduce((level,required,index) =>
      count >= required ? index+1 : level,0);
    return {key,count,tier,thresholds:definition.thresholds};
  });
}
export function buy(state, slot) {
  const type = state.shop[slot];
  if (state.phase !== 'prep' || type == null) return '';
  if (state.gold < UNITS[type].cost) return '金币不足';
  const position = Array.from({length:8},(_,i)=>i).find(i => !bench(state).some(piece => piece.pos === i));
  const duplicates = state.pieces.filter(piece => piece.type === type && piece.star === 1);
  if (position === undefined && duplicates.length < 2) return '备战席已满';
  const piece = {id:state.nextId++,type,star:1,area:'bench',pos:position ?? 0};
  state.pieces.push(piece);
  state.gold -= UNITS[type].cost;
  state.shop[slot] = null;
  let highest = 1;
  for (const star of [1,2]) {
    const copies = state.pieces.filter(p => p.type === type && p.star === star);
    if (copies.length < 3) break;
    copies.sort((a,b) => Number(b.area==='field')-Number(a.area==='field') || a.id-b.id);
    const [keep,...used] = copies.slice(0,3);
    keep.star++;
    state.pieces = state.pieces.filter(p => !used.includes(p));
    highest = keep.star;
  }
  return highest > 1 ? UNITS[type].name+'升至 '+highest+' 星' : '已招募 '+UNITS[type].name;
}
export function move(state,id,area,pos) {
  if (state.phase !== 'prep' || !Number.isInteger(pos)) return false;
  if (area === 'field' ? pos < 21 || pos >= 42 : area !== 'bench' || pos < 0 || pos >= 8) return false;
  const piece = state.pieces.find(p=>p.id===id);
  if (!piece) return false;
  const other = state.pieces.find(p=>p.area===area && p.pos===pos);
  if (area==='field' && piece.area==='bench' && !other && field(state).length>=state.level) return false;
  if (other) Object.assign(other,{area:piece.area,pos:piece.pos});
  Object.assign(piece,{area,pos});
  return true;
}
export const sellValue = piece => UNITS[piece.type].cost * (piece.star === 3 ? 6 : piece.star === 2 ? 2 : 1);
export function addXp(state,amount) {
  if (state.level>=7) return;
  state.xp += amount;
  while (state.level < 7 && state.xp >= xpNeeded(state.level)) {
    state.xp -= xpNeeded(state.level++);
  }
  if (state.level===7) state.xp=0;
}
const botNames = ['灰烬旅人','荆棘女爵','白夜骑士','赤曜将军','银月猎手','霜庭术士','夜凛公爵'];

function createBots() {
  return botNames.map((name,index)=>{
    const bot={id:index+1,name,hp:100,level:3,xp:0,gold:10,phase:'prep',nextId:5,pieces:playerStarters(),shop:[],streak:0};
    prepareBot(bot,1);
    return bot;
  });
}

function lineupScore(team) {
  const melee=team.filter(piece=>UNITS[piece.type].range===1).length;
  const guards=team.filter(piece=>UNITS[piece.type].role==='guard').length;
  const power=team.reduce((sum,piece)=>{
    const unit=UNITS[piece.type];
    return sum+(unit.hp*.08+unit.atk+unit.range*5)*[0,1,1.65,2.65][piece.star];
  },0);
  const synergy=traits(team).reduce((sum,t)=>sum+([0,22,42,58][t.tier]??0),0);
  return power+synergy+Math.min(guards,2)*13+Math.min(melee,team.length-melee)*14;
}

function selectBotLineup(bot) {
  let team=field(bot);
  while(team.length<bot.level && team.length<bot.pieces.length) {
    const choices=bot.pieces.filter(piece=>!team.includes(piece));
    choices.sort((a,b)=>lineupScore([...team,b])-lineupScore([...team,a]));
    team.push(choices[0]);
  }
  for(let pass=0;pass<2;pass++) {
    let best=team, score=lineupScore(team);
    for(const piece of bot.pieces.filter(candidate=>!team.includes(candidate))) {
      for(let i=0;i<team.length;i++) {
        const trial=team.slice();
        trial[i]=piece;
        const value=lineupScore(trial);
        if(value>score) {best=trial;score=value;}
      }
    }
    if(best===team) break;
    team=best;
  }
  const front=[24,23,25,22,26,21,27];
  const back=[31,30,32,38,37,39,33];
  team.sort((a,b)=>UNITS[a.type].range-UNITS[b.type].range || UNITS[b.type].hp-UNITS[a.type].hp);
  for(const piece of team) {
    piece.area='field';
    piece.pos=(UNITS[piece.type].range===1?front:back).shift();
  }
  bot.pieces.filter(piece=>!team.includes(piece)).forEach((piece,pos)=>{
    piece.area='bench';
    piece.pos=pos;
  });
}

function prepareBot(bot,round) {
  if(round>1) addXp(bot,2);
  const reserve=bot.hp<=12?0:bot.hp<=24?3:bot.id%2?5:7;
  const xpCost=bot.level<7 ? 4*Math.ceil((xpNeeded(bot.level)-bot.xp)/4) : Infinity;
  if(round>1 && bot.gold-xpCost>=reserve &&
    (xpCost<=4 || bot.hp<=12 || bench(bot).length>=2)) {
    bot.gold-=xpCost;
    addXp(bot,xpCost);
  }

  for(let refresh=0;refresh<3;refresh++) {
    const hasPair=bench(bot).some(piece=>bot.pieces.filter(other=>other.type===piece.type && other.star===1).length===2);
    const saveForLevels=bot.hp>20 && bot.level<7 && field(bot).length===bot.level && !hasPair;
    if(refresh && (bot.gold<reserve+4 || saveForLevels)) break;
    if(refresh) bot.gold-=2;
    bot.shop=roll(bot.level);
    for(let purchase=0;purchase<5;purchase++) {
      const team=field(bot);
      const current=lineupScore(team);
      const options=bot.shop.flatMap((type,slot)=>{
        if(type==null || UNITS[type].cost>bot.gold) return [];
        const copies=bot.pieces.filter(piece=>piece.type===type && piece.star===1).length;
        if(bench(bot).length>=8 && copies<2) return [];
        const piece={type,star:1};
        const score=team.length<bot.level ? lineupScore([...team,piece])-current :
          Math.max(...team.map((_,i)=>lineupScore(team.map((p,j)=>i===j?piece:p))))-current;
        const priority=score+([0,55,190][copies]??0)-UNITS[type].cost*8;
        return (copies>=2 || team.length<bot.level || bot.gold-UNITS[type].cost>=reserve) && priority>0 ?
          [{slot,priority}]:[];
      }).sort((a,b)=>b.priority-a.priority);
      if(!options.length) break;
      buy(bot,options[0].slot);
      selectBotLineup(bot);
      const spare=bench(bot);
      if(spare.length>=6) {
        const sell=spare.filter(piece=>piece.star===1).sort((a,b)=>
          bot.pieces.filter(p=>p.type===a.type).length-bot.pieces.filter(p=>p.type===b.type).length ||
          UNITS[a.type].cost-UNITS[b.type].cost)[0];
        if(sell) {
          bot.gold+=sellValue(sell);
          bot.pieces=bot.pieces.filter(piece=>piece!==sell);
          selectBotLineup(bot);
        }
      }
    }
  }
  selectBotLineup(bot);
}
export function pair(state) {
  const bots=state.bots.filter(bot=>bot.hp>0);
  const choices=bots.filter(bot=>bot.id!==state.opponent);
  const pool=choices.length?choices:bots;
  const rival=pool[Math.floor(Math.random()*pool.length)];
  state.opponent=rival?.id??null;
  const remaining=bots.filter(bot=>bot!==rival);
  for(let i=remaining.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [remaining[i],remaining[j]]=[remaining[j],remaining[i]];
  }
  state.matches=[];
  for(let i=0;i<remaining.length;i+=2) state.matches.push([remaining[i].id,remaining[i+1]?.id??null]);
  if(rival) optimizeFormation({...rival,round:state.round},state,2,true);
  for(let i=0;i+1<remaining.length;i+=2) {
    const [a,b]=[remaining[i],remaining[i+1]];
    optimizeFormation({...a,round:state.round},b,1);
    optimizeFormation({...b,round:state.round},a,1,true);
  }
  return state;
}
export function enemies(state,opponent=state.bots.find(bot=>bot.id===state.opponent)) {
  return opponent ? field(opponent).map(piece=>({...piece,id:100+piece.id,pos:COLS*ROWS-1-piece.pos})) : [];
}
const distance = (a,b) => Math.abs(a%COLS-b%COLS)+Math.abs(Math.floor(a/COLS)-Math.floor(b/COLS));
const neighbors = pos => [pos%COLS ? pos-1:-1,pos%COLS<COLS-1 ? pos+1:-1,pos-COLS,pos+COLS]
  .filter(next=>next>=0 && next<COLS*ROWS);
function pathStep(fighter, targets, occupied) {
  const visited = new Set([fighter.pos]);
  const queue = neighbors(fighter.pos).map(pos=>({pos,first:pos}));
  for (let i=0;i<queue.length;i++) {
    const {pos,first} = queue[i];
    if (occupied.has(pos) || visited.has(pos)) continue;
    if (targets.some(target=>distance(pos,target.pos)<=fighter.range)) return first;
    visited.add(pos);
    queue.push(...neighbors(pos).filter(next=>!visited.has(next) && !occupied.has(next)).map(next=>({pos:next,first})));
  }
  return fighter.pos;
}
export function begin(state, opponent) {
  const build = (team,side) => {
    const tiers = Object.fromEntries(traits(team).map(trait=>[trait.key,trait.tier]));
    return team.map(piece=>{
      const def = UNITS[piece.type];
      const faction = FACTIONS[def.faction];
      const role = ROLES[def.role];
      const factionTier = tiers[def.faction];
      const roleTier = tiers[def.role];
      const bonus = stat => (faction[stat]?.[factionTier] ?? 0) + (role[stat]?.[roleTier] ?? 0);
      const scale = [0,1,1.65,2.65][piece.star];
      const max = Math.round(def.hp*scale*(1+bonus('hp')));
      return {...piece,side,max,hp:max,
        atk:def.atk*scale*(1+bonus('atk')),
        armor:bonus('armor'),
        spell:1+bonus('spell'),
        mana:bonus('mana'),
        manaGain:bonus('manaGain'),
        lifesteal:bonus('lifesteal'),
        support:bonus('support'),
        penetration:bonus('penetration'),
        range:def.range,
      };
    });
  };
  return {fighters:[...build(field(state),'ally'),...build(enemies(state,opponent),'enemy')],round:state.round,tick:0,events:[],result:null};
}
function hit(combat, fighter, target, raw, special, pierce=false) {
  const armorBreak = target.armorBreakUntil > combat.tick ? (target.armorBreak ?? 0) : 0;
  const effectiveArmor = Math.max(0,(target.armor ?? 0)-(fighter.penetration ?? 0)-armorBreak);
  const incoming = Math.round(raw * (pierce ? 1 : 1-effectiveArmor));
  const shield = target.shieldUntil > combat.tick ? target.shield : 0;
  const absorbed = Math.min(incoming, shield);
  if (absorbed) target.shield -= absorbed;
  const damage = Math.min(target.hp, incoming-absorbed);
  target.hp -= damage;
  if (damage) {
    target.mana = Math.min(100,target.mana+9);
    if (fighter.hp>0 && fighter.lifesteal) heal(fighter,fighter,damage*fighter.lifesteal);
  }
  combat.events.push({source:fighter.id,target:target.id,pos:target.pos,damage,special,skill:UNITS[fighter.type].skill});
  return damage;
}
function heal(source,target,amount) {
  target.hp = Math.min(target.max,target.hp+Math.round(amount*(1+(source?.support??0))));
}
function cast(combat, fighter, targets, power) {
  const ability = UNITS[fighter.type].ability;
  const [first,...others] = targets;
  const strike = (target,ratio,pierce) => hit(combat,fighter,target,power*ratio,true,pierce);
  switch (ability) {
    case 'arc': {
      strike(first,1.9);
      const adjacent=others.find(target=>distance(first.pos,target.pos)===1);
      if (adjacent) strike(adjacent,.85);
      break;
    }
    case 'burn':
      strike(first,1.7);
      if (first.hp>0) first.burn={source:fighter.id,amount:Math.max(first.burn?.amount??0,power*.5),end:combat.tick+2};
      break;
    case 'pierce':
      strike(first,2.35,true);
      break;
    case 'drain':
      strike(first,1.85);
      first.mana=Math.max(0,first.mana-30);
      break;
    case 'shield':
      strike(first,1.6);
      fighter.shield=Math.round(fighter.max*.16*(1+(fighter.support??0)));
      fighter.shieldUntil=combat.tick+3;
      break;
    case 'execute':
      strike(first,first.hp/first.max<.4 ? 3.1 : 2.2);
      break;
    case 'snipe':
      strike(targets.filter(target=>distance(fighter.pos,target.pos)<=fighter.range).at(-1),2.4);
      break;
    case 'heal': {
      strike(first,1.55);
      const ally=combat.fighters.filter(unit=>unit!==fighter && unit.side===fighter.side && unit.hp>0 && unit.hp<unit.max)
        .sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
      if (ally) heal(fighter,ally,ally.max*.16);
      break;
    }
    case 'column':
      strike(first,2.2);
      for (const target of others.filter(unit=>unit.pos%COLS===first.pos%COLS).slice(0,2)) strike(target,.6);
      break;
    case 'weaken':
      strike(first,2.25);
      first.weakened=2;
      break;
    case 'freeze':
      strike(first,1.65);
      first.frozen=true;
      break;
    case 'leech':
      heal(fighter,fighter,strike(first,2.55)*.32);
      break;
    case 'mend': {
      strike(first,1.35);
      const ally=combat.fighters.filter(unit=>unit.side===fighter.side && unit.hp>0 && unit.hp<unit.max)
        .sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
      if (ally) heal(fighter,ally,ally.max*.18);
      break;
    }
    case 'ward': {
      strike(first,1.3);
      const ally=combat.fighters.filter(unit=>unit.side===fighter.side && unit.hp>0)
        .sort((a,b)=>a.hp/a.max-b.hp/b.max)[0] ?? fighter;
      const shield=Math.round(ally.max*.14*(1+(fighter.support??0)));
      ally.shield=Math.max(ally.shield??0,shield);
      ally.shieldUntil=combat.tick+3;
      break;
    }
    case 'shatter':
      strike(first,1.9);
      if (first.hp>0) {
        first.armorBreak=.08;
        first.armorBreakUntil=combat.tick+3;
      }
      break;
    case 'rend':
      strike(first,1.9);
      if (first.hp>0) first.burn={source:fighter.id,amount:Math.max(first.burn?.amount??0,power*.35),end:combat.tick+2};
      break;
  }
}
export function step(combat) {
  if (combat.result) return;
  combat.tick++;
  combat.events=[];
  const living = () => combat.fighters.filter(fighter=>fighter.hp>0);
  for (const fighter of living()) {
    const burn=fighter.burn;
    if (!burn || burn.end < combat.tick) continue;
    const source=combat.fighters.find(unit=>unit.id===burn.source);
    hit(combat,source,fighter,burn.amount,false);
  }
  const order = living().sort((a,b)=>((a.id+combat.tick)%2)-((b.id+combat.tick)%2));
  for (const fighter of order) {
    if (fighter.hp<=0) continue;
    if (fighter.frozen) {
      fighter.frozen=false;
      continue;
    }
    const targets = living().filter(other=>other.side!==fighter.side)
      .sort((a,b)=>distance(fighter.pos,a.pos)-distance(fighter.pos,b.pos) || a.hp-b.hp);
    const target = targets[0];
    if (!target) break;
    if (distance(fighter.pos,target.pos) > fighter.range) {
      fighter.pos = pathStep(fighter,targets,new Set(living().map(other=>other.pos)));
      continue;
    }
    const special = fighter.mana>=100;
    fighter.mana=special?0:Math.min(100,fighter.mana+24+(fighter.manaGain??0));
    const power=fighter.atk*(fighter.weakened ? .7 : 1);
    if (fighter.weakened) fighter.weakened--;
    if (special) cast(combat,fighter,targets,power*fighter.spell);
    else hit(combat,fighter,target,power,false);
  }
  const allies=living().filter(f=>f.side==='ally');
  const foes=living().filter(f=>f.side==='enemy');
  if (!allies.length || !foes.length || combat.tick>=90) {
    const vitality = team=>team.reduce((total,f)=>total+f.hp/f.max,0);
    const won=allies.length>0 && (!foes.length || vitality(allies)>vitality(foes));
    combat.result={won,damage:won?0:3+Math.max(1,foes.length)+Math.floor((combat.round-1)/2),survivors:won?allies.length:foes.length};
  }
}
export function autoArrange(state) {
  const rival = state.bots.find(bot=>bot.id===state.opponent && bot.hp>0);
  if (state.phase!=='prep' || !rival) return false;
  return optimizeFormation(state,rival,2);
}
function optimizeFormation(state,rival,passes,asEnemy=false) {
  const deployed=field(state);
  if (!deployed.length || !field(rival).length) return false;

  const first = COLS*ROWS/2;
  const slots = Array.from({length:first},(_,i)=>first+i);
  const trial = {...state,pieces:deployed.map(piece=>({...piece}))};
  let best = deployed.map(piece=>piece.pos);
  let bestScore = -Infinity;
  function evaluate(positions) {
    trial.pieces.forEach((piece,i)=>{piece.pos=positions[i];});
    const battle = asEnemy ? begin({...rival,round:state.round},trial) : begin(trial,rival);
    while (!battle.result) step(battle);
    const vitality = battle.fighters.reduce((sum,fighter)=>
      sum+((fighter.side==='enemy')===asEnemy?1:-1)*fighter.hp/fighter.max,0);
    const won = battle.result.won!==asEnemy;
    const {survivors} = battle.result;
    const score = (won?100:0)+(won?1:-1)*survivors*4+vitality+(won?-battle.tick/200:0);
    if (score<=bestScore) return;
    best = positions;
    bestScore = score;
  }
  evaluate(best);

  // Seed searches from front-line and back-line formations across the board.
  const order = deployed.map((_,i)=>i).sort((a,b)=>{
    const left=UNITS[deployed[a].type], right=UNITS[deployed[b].type];
    return left.range-right.range || right.hp*deployed[b].star-left.hp*deployed[a].star;
  });
  for (const center of [0,1,2,3,4,5,6]) {
    const positions=[];
    const free=new Set(slots);
    for (const i of order) {
      const unit=UNITS[deployed[i].type];
      const row=(ROWS/2)+(unit.range===1?0:unit.range>=4?2:1);
      const pos=[...free].sort((a,b)=>
        distance(a,row*COLS+center)-distance(b,row*COLS+center))[0];
      positions[i]=pos;
      free.delete(pos);
    }
    evaluate(positions);
  }

  // Try both empty squares and swaps against the best formation in each pass.
  for (let pass=0;pass<passes;pass++) {
    const start=best;
    for (let i=0;i<deployed.length;i++) {
      for (const slot of slots) {
        const other=start.indexOf(slot);
        if (other>=0 && other<=i) continue;
        const positions=start.slice();
        positions[i]=slot;
        if (other>=0) positions[other]=start[i];
        evaluate(positions);
      }
    }
    if (start===best) break;
  }
  const changed=deployed.some((piece,i)=>piece.pos!==best[i]);
  if (changed) deployed.forEach((piece,i)=>{piece.pos=best[i];});
  return changed;
}
export function settle(state,result) {
  state.phase='result';
  state.hp=Math.max(0,state.hp-result.damage);
  if (result.won) state.wins++;
  state.streak=result.won?Math.max(1,state.streak+1):Math.min(-1,state.streak-1);
  const interest=Math.min(3,Math.floor(state.gold/5));
  const bonus=Number(Math.abs(state.streak)>=2);
  const income=5+interest+Number(result.won)+bonus;
  const aliveBefore=state.bots.filter(bot=>bot.hp>0).length+1;
  const rival=state.bots.find(bot=>bot.id===state.opponent);
  const damageFor=survivors=>3+Math.max(1,survivors)+Math.floor((state.round-1)/2);
  const updateBot=(bot,won,damage=0)=>{
    bot.hp=Math.max(0,bot.hp-damage);
    bot.streak=won?Math.max(1,bot.streak+1):Math.min(-1,bot.streak-1);
    bot.gold+=5+Number(won)+Math.min(3,Math.floor(bot.gold/5))+Number(Math.abs(bot.streak)>=2);
  };
  updateBot(rival,!result.won,result.won?damageFor(result.survivors):0);
  const otherResults=[];
  for(const [left,right] of state.matches) {
    const a=state.bots.find(bot=>bot.id===left), b=state.bots.find(bot=>bot.id===right);
    if(!b) {a.gold+=5; otherResults.push(a.name+'轮空');continue;}
    const battle=begin({...a,round:state.round},b);
    while(!battle.result) step(battle);
    const winner=battle.result.won?a:b;
    const loser=battle.result.won?b:a;
    updateBot(winner,true);
    updateBot(loser,false,damageFor(battle.result.survivors));
    otherResults.push(winner.name+'击败'+loser.name);
  }
  let rank=aliveBefore;
  for(const bot of state.bots.filter(bot=>bot.hp===0 && bot.rank==null)) bot.rank=rank--;
  if(state.hp===0) state.rank=rank;
  else if(state.bots.every(bot=>bot.hp===0)) state.rank=1;
  state.history.push({...result,income,interest,bonus,opponent:rival.name,otherResults});
}
export function advance(state) {
  if(state.phase!=='result' || state.rank!==null) return false;
  state.gold+=state.history.at(-1).income;
  state.round++;
  for(const bot of state.bots.filter(bot=>bot.hp>0)) prepareBot(bot,state.round);
  pair(state);
  addXp(state,2);
  if (!state.locked) state.shop=roll(state.level);
  state.locked=false;
  state.phase='prep';
  return true;
}
