import {
  COLS, ROWS, autoArrange, UNITS, FACTIONS, ROLES, xpNeeded, field, bench, roll,
  createGame, traits, buy, move, sellValue, addXp, enemies, begin, step, settle, advance,
} from './engine.mjs?v=skill-rework';

const $ = id => document.getElementById(id);
const saveKey = 'moonfall-tactics-v2';
const palette = ['','#7c8db6','#72c9a3','#a881ee','#e9ba6b'];
const allTraits = {...FACTIONS,...ROLES};
let state = load();
let selected = null;
let inspected = null;
let combat = null;
let timer = null;
let speed = 1;
let logs = state.history.slice().reverse().map((result, index)=>({
  message:`第 ${state.history.length-index} 轮 · ${result.won?'胜利':`战败，生命 −${result.damage}`}`,
  style:result.won?'positive':'negative',
}));
if (!logs.length) logs.push({message:'八人淘汰赛已开始。'});

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey));
    if (data && ['prep','result'].includes(data.phase) && data.pieces?.length >= 0 && data.history) {
      const oldMax=data.maxHp??40;
      if (oldMax!==100) {
        const scale=100/oldMax;
        data.hp=Math.min(100,Math.round(data.hp*scale));
        for (const bot of data.bots??[]) bot.hp=Math.min(100,Math.round(bot.hp*scale));
        data.maxHp=100;
        try { localStorage.setItem(saveKey,JSON.stringify(data)); } catch {}
      }
      return data;
    }
  } catch {}
  return createGame();
}
function save() {
  try { localStorage.setItem(saveKey,JSON.stringify(state)); } catch {}
}
const inBattle = () => combat !== null && state.phase !== 'result';
const final = () => state.rank!==null;
const last = () => state.history.at(-1);
const newUnitSigils = ['✧','☼','☄','♆','◉','◈'];
const art = type => {
  const color=FACTIONS[UNITS[type].faction].color;
  const isNew=type>=12;
  const portrait=isNew
    ? `radial-gradient(circle at 50% 28%,${color}88,transparent 42%),linear-gradient(145deg,#17132d,${color}66)`
    : `url('portraits/${type}.webp')`;
  const sigil=isNew?`'${newUnitSigils[type-12]}'`:'none';
  return `--fallback:${color}50;--portrait:${portrait};--sigil:${sigil};--sigil-color:${color}`;
};
const starText = star => '★'.repeat(star);
const html = (id,value) => { $(id).innerHTML=value; };
const note = message => { $('notice').textContent=message; };
const addLog = (message,style='') => { logs.unshift({message,style}); logs=logs.slice(0,35); };
const actionLabel = () => inBattle() ? '自动战斗中' : state.phase==='result' ? final()?'重新开局':'下一轮' : '⚔  开始战斗';
function renderResources() {
  const stats = [
    ['♥','生命',state.hp,'red'],['◉','金币',state.gold,'gold'],
    ['◇','等级',state.level,'accent-icon'],['▤','经验',state.level===7?'已满':state.xp+'/'+xpNeeded(state.level),'green'],
  ];
  html('resources',stats.map(([icon,label,value,color])=>`<div class="stat"><span class="icon ${color}" aria-hidden="true">${icon}</span><small>${label}</small><b>${value}</b></div>`).join(''));
}
function renderRound() {
  $('roundTitle').textContent=`第 ${state.round} 轮`;
  const opponent=state.bots.find(bot=>bot.id===state.opponent);
  const living=state.bots.filter(bot=>bot.hp>0).length+Number(state.hp>0);
  $('roundSub').textContent=`八人淘汰赛 · 剩余 ${living} 人`;
  $('phase').textContent=inBattle()?'战斗阶段':state.phase==='result'?'回合结算':'准备阶段';
  html('roundTrack',[{id:0,name:'你',hp:state.hp,rank:state.rank},...state.bots]
    .sort((a,b)=>b.hp-a.hp||(a.rank??0)-(b.rank??0))
    .map(player=>`<div class="standing ${player.id===state.opponent?'rival':''} ${player.hp===0?'out':''}"><span>${player.name}</span><b>${player.hp>0?'♥ '+player.hp:'第 '+player.rank+' 名'}</b></div>`).join(''));
  $('enemyLabel').textContent='◆  对手 · '+opponent.name;
  $('population').textContent=`人口 ${field(state).length} / ${state.level}`;
  $('speed').textContent=speed+'× 速度';
}
function renderTraits() {
  const list=traits(field(state));
  $('activeCount').textContent=list.filter(item=>item.tier).length+' 已激活';
  html('traits',list.map(({key,count,tier,thresholds},index)=>{
    const {name,icon,color,effect}=allTraits[key];
    const next=thresholds[tier]??thresholds.at(-1);
    return (index===Object.keys(FACTIONS).length?'<div class="trait-break"></div>':'')+
      `<div class="trait ${tier?'on':''}" title="激活门槛：${thresholds.join(' / ')} 种不同棋子 · ${effect}" style="--t:${color}"><span class="gem" aria-hidden="true">${icon}</span><span>${name}</span><span class="count" aria-label="已部署 ${count} 种，羁绊 ${tier} 级">${count} / ${next}</span></div>`;
  }).join(''));
  const interest=Math.min(3,Math.floor(state.gold/5));
  const bonus=Number(Math.abs(state.streak)>=2);
  const items=[['基础收入',5],['当前利息',interest],['当前连胜 / 连败奖励',bonus]];
  html('income',items.map(([label,value])=>`<div class="moneyline"><span>${label}</span><b class="gold">+${value}</b></div>`).join('')+
    `<div class="moneyline total"><span>${state.phase==='result'?'结算收入':'预计收入'}</span><b class="gold">◉ ${state.phase==='result'?last().income:5+interest+bonus}</b></div>`);
}
function token(piece,hit=false) {
  const name=UNITS[piece.type].name;
  return `<span class="unit ${piece.side==='enemy'?'enemy':''}"><span class="token-art sprite ${hit?'hit':''}" style="${art(piece.type)}"></span><span class="stars">${starText(piece.star)}</span><span class="unit-name">${name}</span>${
    piece.hp===undefined?'':`<span class="bars"><i style="width:${piece.hp/piece.max*100}%"></i></span><span class="bars mana"><i style="width:${piece.mana}%"></i></span>`
  }</span>`;
}
function renderBoard() {
  const pieces=combat?combat.fighters.filter(fighter=>fighter.hp>0):[
    ...field(state),...enemies(state).map(piece=>({...piece,side:'enemy'})),
  ];
  const cells=new Map(pieces.map(piece=>[piece.pos,piece]));
  const hits=new Map();
  const priority=event=>event?.critical?3:event?.note?2:event?.special?1:event?0:-1;
  for (const event of combat?.events??[]) {
    const previous=hits.get(event.pos);
    if (event.critical && previous?.critical && event.source===previous.source) {
      hits.set(event.pos,{...event,damage:event.damage+previous.damage});
    } else if (priority(event)>=priority(previous)) hits.set(event.pos,event);
  }
  const scorched=new Set(combat?.zones?.flatMap(zone=>zone.cells)??[]);
  html('board',Array.from({length:COLS*ROWS},(_,pos)=>{
    const p=cells.get(pos);
    const hit=hits.get(pos);
    const ally=pos>=COLS*ROWS/2;
    const name=p?`${UNITS[p.type].name}，${p.star} 星${p.hp===undefined?'':`，生命 ${p.hp}`}`:ally?'空格':'敌方阵地';
    const draggable=state.phase==='prep' && !inBattle() && p && p.side!=='enemy';
    return `<button class="cell ${ally?'':'enemy-half'} ${p?'occupied':''} ${p?.id===selected?'selected':''} ${ally && selected!==null?'target':''} ${scorched.has(pos)?'scorched':''}" data-area="field" data-pos="${pos}" ${p?`data-unit="${p.id}"`:''} ${draggable?'draggable="true"':''} ${!p&&!ally?'tabindex="-1"':''} aria-label="${Math.floor(pos/COLS)+1} 行 ${pos%COLS+1} 列，${name}${scorched.has(pos)?'，余烬地带':''}">${p?token(p,Boolean(hit)):''}${hit?`<span class="damage ${hit.critical?'critical':hit.note?'effect':hit.special?'special':''}" aria-hidden="true">${hit.note??`${hit.critical?'暴击 ':''}−${hit.damage}`}</span>`:''}</button>`;
  }).join(''));
}
function renderBench() {
  const pieces=bench(state);
  $('benchCount').textContent=pieces.length+' / 8';
  html('bench',Array.from({length:8},(_,pos)=>{
    const p=pieces.find(piece=>piece.pos===pos);
    return `<button class="slot ${p?'occupied':''} ${p?.id===selected?'selected':''} ${selected!==null?'target':''}" data-area="bench" data-pos="${pos}" ${p?`data-unit="${p.id}"`:''} ${p&&!inBattle()&&state.phase==='prep'?'draggable="true"':''} aria-label="备战席 ${pos+1}，${p?UNITS[p.type].name+'，'+p.star+' 星':'空位'}">${p?token(p):''}</button>`;
  }).join(''));
  const piece=state.pieces.find(p=>p.id===selected);
  $('sell').disabled=!piece || inBattle() || state.phase!=='prep';
  $('sell').textContent=piece?`出售 · ◉ ${sellValue(piece)}`:'出售';
}
function renderShop() {
  const blocked=state.phase!=='prep'||inBattle();
  $('reroll').disabled=blocked||state.gold<2;
  $('xp').disabled=blocked||state.gold<4||state.level===7;
  $('lock').disabled=blocked;
  $('lock').textContent=state.locked?'已锁定':'锁定';
  $('lock').setAttribute('aria-pressed',state.locked);
  html('shopCards',state.shop.map((type,index)=>{
    if(type==null) return '<div class="card empty-card">已招募</div>';
    const def=UNITS[type];
    const faction=FACTIONS[def.faction];
    const role=ROLES[def.role];
    const label=`${def.name} · ${faction.name} / ${role.name} · ${def.cost} 金币`;
    return `<button class="card" data-shop="${index}" data-type="${type}" style="--rarity:${palette[def.cost]}" aria-label="招募 ${label}" title="${label} · ${def.skill}：${def.description}" ${blocked||state.gold<def.cost?'disabled':''}><span class="card-art sprite" style="${art(type)}"></span><span class="price">◉ ${def.cost}</span><span class="card-info"><b>${def.name}</b><small><span style="color:${faction.color}">${faction.icon}</span> ${faction.name} · ${role.name}</small></span></button>`;
  }).join(''));
}
function renderLog() {
  html('journal',logs.map(({message,style})=>`<div class="log ${style}">${message}</div>`).join(''));
}
function renderInspect() {
  const unit=state.pieces.find(p=>p.id===selected);
  const piece=inspected??unit;
  const type=piece?.type;
  $('inspectHeading').textContent=type===undefined?'棋子详情':UNITS[type].name;
  if(type===undefined) {
    html('inspect','<p>点击棋盘或备战席上的棋子查看技能。鼠标悬停在商店卡牌上可预览。</p>');
    return;
  }
  const def=UNITS[type], faction=FACTIONS[def.faction], role=ROLES[def.role];
  const factor=[0,1,1.65,2.65][piece.star??1];
  html('inspect',`<div class="inspect-art sprite" style="${art(type)}"></div><span class="gold">${starText(piece.star??1)}</span><div class="inspect-tags"><span style="--t:${faction.color}">${faction.name}</span><span style="--t:${role.color}">${role.name}</span></div><div class="inspect-stats"><span>♥ ${piece.max??Math.round(def.hp*factor)}</span><span>⚔ ${Math.round(piece.atk??def.atk*factor)}</span><span>射程 ${def.range}</span></div><p><b>${def.skill}</b><br>${def.description}</p>`);
}
function renderResult() {
  $('autoArrange').disabled=inBattle() || state.phase!=='prep' || !field(state).length;
  $('action').disabled=inBattle() || (state.phase==='prep' && !field(state).length);
  $('action').textContent=actionLabel();
  const result=$('result');
  result.hidden=state.phase!=='result';
  if (result.hidden) return;
  const outcome=last();
  const title=final()?(state.rank===1?'月陨之夜 · 夺冠':`淘汰 · 第 ${state.rank} 名`):(outcome.won?'回合胜利':'回合失利');
  const summary=final()?`总战绩 ${state.wins} 胜 / ${state.history.length-state.wins} 负 · 剩余生命 ${state.hp}`:
    `${outcome.won?`存活棋子 ${outcome.survivors}`:`生命 −${outcome.damage}`} · 下轮金币 +${outcome.income}`;
  html('result',`<div class="result-box"><h2 class="${outcome.won?'green':'red'}">${title}</h2><p>${summary}</p><button class="primary" data-continue>${actionLabel()}</button></div>`);
  $('action').disabled=true;
}
function render() {
  renderResources(); renderRound(); renderTraits(); renderBoard(); renderBench();
  renderShop(); renderLog(); renderInspect(); renderResult();
}
function place(id,area,pos) {
  if(inBattle() || state.phase!=='prep') return;
  if(move(state,id,area,pos)) {
    selected=null; inspected=null; note('已调整站位');
    save(); render();
  } else {
    note(area==='field' && pos>=21?'人口已满。可提升等级，或与已部署棋子交换。':'请选择己方阵地或备战席。');
  }
}
function clickCell(event) {
  const cell=event.target.closest('[data-area]');
  if(!cell) return;
  const id=Number(cell.dataset.unit);
  const pos=Number(cell.dataset.pos);
  const area=cell.dataset.area;
  const piece=state.pieces.find(p=>p.id===id);
  if(state.phase==='prep' && !inBattle()) {
    if(selected!==null && id!==selected) {
      if(area==='bench'||pos>=21) {place(selected,area,pos);return;}
    }
    selected=piece&&selected!==id?id:null;
    inspected=piece?null:enemies(state).find(p=>p.id===id)??null;
    if(selected!==null) note('已选中 '+UNITS[piece.type].name+'。点击格子移动或交换。');
    renderBoard(); renderBench(); renderInspect();
    document.querySelector(`[data-area="${area}"][data-pos="${pos}"]`)?.focus();
  } else {
    inspected=combat?.fighters.find(p=>p.id===id)??piece??null;
    renderInspect();
  }
}
for (const id of ['board','bench']) {
  const area=$(id);
  area.addEventListener('click',clickCell);
  area.addEventListener('dragstart',event=>{
    const item=event.target.closest('[draggable="true"]');
    if(!item) return;
    event.dataTransfer.setData('text/plain',item.dataset.unit);
    event.dataTransfer.effectAllowed='move';
  });
  area.addEventListener('dragover',event=>{
    if(!inBattle() && state.phase==='prep' && event.target.closest('[data-area]')) event.preventDefault();
  });
  area.addEventListener('drop',event=>{
    event.preventDefault();
    const cell=event.target.closest('[data-area]');
    if(cell) place(Number(event.dataTransfer.getData('text/plain')),cell.dataset.area,Number(cell.dataset.pos));
  });
}
$('shopCards').addEventListener('click',event=>{
  const card=event.target.closest('[data-shop]');
  if(!card || inBattle()) return;
  const message=buy(state,Number(card.dataset.shop));
  if(!message) return;
  if(!state.pieces.some(p=>p.id===selected)) selected=null;
  inspected={type:Number(card.dataset.type)};
  note(message); save(); render();
});
$('shopCards').addEventListener('pointerover',event=>{
  const card=event.target.closest('[data-type]');
  if(!card || inBattle() || card.contains(event.relatedTarget)) return;
  inspected={type:Number(card.dataset.type)};
  renderInspect();
});
$('shopCards').addEventListener('focusin',event=>{
  if(event.target.dataset.type===undefined) return;
  inspected={type:Number(event.target.dataset.type)};
  renderInspect();
});
$('reroll').onclick=()=>{
  if($('reroll').disabled) return;
  state.gold-=2; state.shop=roll(state.level); inspected=null;
  note('商店已刷新'); save(); render();
};
$('xp').onclick=()=>{
  if($('xp').disabled) return;
  state.gold-=4;
  const previous=state.level;
  addXp(state,4);
  note(state.level>previous?`升至 ${state.level} 级，可部署更多棋子`:'已获得 4 经验');
  save(); render();
};
$('lock').onclick=()=>{
  if($('lock').disabled) return;
  state.locked=!state.locked;
  note(state.locked?'锁定当前商店，剩余卡牌将保留到下一轮。':'商店已解锁');
  save(); renderShop();
};
$('sell').onclick=()=>{
  if($('sell').disabled) return;
  const piece=state.pieces.find(p=>p.id===selected);
  if(!piece) return;
  state.gold+=sellValue(piece); state.pieces=state.pieces.filter(p=>p.id!==selected);
  note('已出售 '+UNITS[piece.type].name);
  selected=null; inspected=null; save(); render();
};
function tick() {
  step(combat);
  let updated=false;
  for(const event of combat.events) {
    const attacker=combat.fighters.find(p=>p.id===event.source);
    const target=combat.fighters.find(p=>p.id===event.target);
    if(event.special) {
      const detail=event.note??`−${event.damage}`;
      addLog(`${UNITS[attacker.type].name} · ${event.skill} → ${UNITS[target.type].name} · ${detail}`,'spell');
      updated=true;
    }
  }
  if(combat.result) {
    const result=combat.result;
    settle(state,result);
    addLog(result.won?`第 ${state.round} 轮获胜！`:`第 ${state.round} 轮战败，生命 −${result.damage}。`,result.won?'positive':'negative');
    for(const message of last().otherResults) addLog(message);
    note('战斗已结算'); save(); render();
    requestAnimationFrame(()=>$('result').querySelector('button')?.focus());
    return;
  }
  renderBoard();
  if(updated) renderLog();
  if(inspected) renderInspect();
  timer=setTimeout(tick,510/speed);
}
function restart() {
  clearTimeout(timer); combat=null; selected=null; inspected=null;
  state=createGame(); logs=[{message:'八人淘汰赛已开始。'}];
  note('购买棋子后，将其从备战席部署到己方半场。');
  save(); render();
}
function action() {
  if (inBattle()) return;
  if (state.phase==='result') {
    if(final()) {restart();return;}
    if(advance(state)) {
      combat=null; inspected=null;
      addLog(`第 ${state.round} 轮 · 对阵 ${state.bots.find(bot=>bot.id===state.opponent).name}。`);
      note('已到账回合收入。调整阵容后迎战。'); save(); render(); $('action').focus();
    }
  } else if (field(state).length) {
    selected=null; inspected=null; combat=begin(state);
    addLog(`第 ${state.round} 轮 · 开战`);
    note('战斗已开始，棋子会自动移动、攻击和施放技能。'); render();
    timer=setTimeout(tick,510/speed);
  }
}
$('autoArrange').onclick=()=>{
  if ($('autoArrange').disabled) return;
  if (autoArrange(state)) {
    selected=null;
    inspected=null;
    note('已按本轮对手的模拟结果调整站位。');
    save();
    render();
  } else {
    note('本轮试算没有找到比当前更好的站位。');
  }
};
$('action').onclick=action;
$('result').onclick=event=>{if(event.target.closest('[data-continue]'))action();};
$('speed').onclick=()=>{speed=speed===1?2:speed===2?4:1;renderRound();};
const codexUnits = UNITS.map((def,type)=>({def,type})).sort((a,b)=>a.def.cost-b.def.cost);
for (const [id,groups] of [['codexFaction',FACTIONS],['codexRole',ROLES]]) {
  for (const [key,{name}] of Object.entries(groups)) $(id).add(new Option(name,key));
  $(id).addEventListener('change',renderCodex);
}
function renderCodex() {
  const faction=$('codexFaction').value;
  const role=$('codexRole').value;
  const units=codexUnits.filter(({def})=>(!faction || def.faction===faction) && (!role || def.role===role));
  $('codexCount').textContent=`${units.length} / ${UNITS.length} 枚`;
  html('codexGrid',units.map(({def,type})=>`
    <article class="codex-card" style="--rarity:${palette[def.cost]}">
      <div class="codex-art sprite" style="${art(type)}">
        <h3>${def.name}</h3><span class="price">◉ ${def.cost} 金币</span>
      </div>
      <div class="codex-copy">
        <div class="inspect-tags">
          <span style="--t:${FACTIONS[def.faction].color}">${FACTIONS[def.faction].name}</span>
          <span style="--t:${ROLES[def.role].color}">${ROLES[def.role].name}</span>
        </div>
        <div class="inspect-stats" aria-label="一星基础属性"><span>生命 ${def.hp}</span><span>攻击 ${def.atk}</span><span>射程 ${def.range} 格</span></div>
        <p><strong>${def.skill}</strong><br>${def.description}</p>
      </div>
    </article>`).join('') || '<p>没有符合条件的棋子。</p>');
}
$('codexButton').onclick=()=>{
  renderCodex();
  $('unitCodex').showModal();
};
$('help').onclick=()=>$('guide').showModal();
$('reset').onclick=()=>$('restartDialog').showModal();
$('confirmReset').onclick=()=>{$('restartDialog').close();restart();};
for(const button of document.querySelectorAll('[data-close]')) button.onclick=()=>button.closest('dialog').close();
document.addEventListener('keydown',event=>{
  if(event.repeat || document.querySelector('dialog[open]') || event.ctrlKey || event.altKey || event.metaKey) return;
  const key=event.key.toLowerCase();
  if(key==='r') $('reroll').click();
  if(key==='e') $('xp').click();
  if(key===' ' && !event.target.closest('button')) {event.preventDefault();action();}
  if(key==='escape' && selected!==null) {
    selected=null; inspected=null; renderBoard(); renderBench(); renderInspect(); note('已取消选择');
  }
});
render();
