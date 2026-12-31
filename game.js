(() => {
  const { traits, units, rivals, rules, starMultipliers, describeSkill } = MistData;
  const game = MistGame;
  const byId = id => document.getElementById(id);
  const saveKey = 'mistbound-match-v2';
  const ui = Object.fromEntries([
    'stats', 'traits', 'trait-total', 'inspector', 'round-label', 'match-title', 'phase', 'board', 'fighters', 'board-banner',
    'enemy-roster', 'enemy-pieces', 'enemy-zone-cover', 'labels', 'gallery',
    'board-count', 'forecast', 'bench-count', 'bench', 'arrange', 'move-piece', 'move-hint', 'sell', 'alive-count', 'players', 'report', 'battle', 'speed', 'shop', 'odds',
    'lock', 'refresh', 'train', 'toast', 'modal', 'modal-title', 'modal-content',
    'combat-meter', 'meter-context', 'meter-table', 'meter-player', 'meter-enemy',
  ].map(id => [id, byId(id)]));
  const speeds = [1, 2, 4];
  const rankLetters = 'ABCDEFGH';
  let state = load();
  let selection = null;
  let inspected = null;
  let moving = false;
  let pieceDrag = null;
  let swallowDragClick = false;
  let speedIndex = 0;
  let playback = null;
  let timer = null;
  let toastTimer = null;
  let arranging = false;
  const fighterNodes = new Map();
  const codexFilter = { faction: null, role: null };
  let meterScope = 'round';

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(saveKey));
      if (saved?.version === 2 && ['prepare', 'result'].includes(saved.phase) && saved.bots?.length === rivals.length) {
        saved.startingHealth ??= 40; // Existing matches used 40 starting health.
        game.restoreOpeningLevel(saved);
        return saved;
      }
    } catch { /* A local file can run with storage disabled. */ }
    return game.create();
  }

  function save() {
    try { localStorage.setItem(saveKey, JSON.stringify(state)); } catch { /* Play remains available. */ }
  }

  function notice(message) {
    if (!message) return;
    clearTimeout(toastTimer);
    ui.toast.textContent = message;
    ui.toast.hidden = false;
    toastTimer = setTimeout(() => { ui.toast.hidden = true; }, 2100);
  }

  function heraldry(unit) {
    const faction = traits[unit.faction];
    return `--banner:${faction.banner};--light:${faction.color}`;
  }

  function portrait(unit) {
    return `<img class="portrait" src="assets/models/${unit.id}.webp?v=forge" alt="" draggable="false">`;
  }

  function token(piece, { enemy = false, labeled = false } = {}) {
    const unit = units[piece.type];
    const { faction, role } = unit;
    const caption = labeled ? `<span class="token-caption"><strong class="token-name">${unit.name}</strong>
      <span class="token-traits"><span style="--trait:${traits[faction].color}">${traits[faction].name}</span><span style="--trait:${traits[role].color}">${traits[role].name}</span></span></span>` : '';
    return `<span class="token ${enemy ? 'opponent' : 'ally'}${labeled ? ' labeled' : ''}" style="${heraldry(unit)}">
      <span class="model">${portrait(unit)}</span><span class="stars">${'★'.repeat(piece.star)}</span>${caption}</span>`;
  }

  function stat(icon, color, label, value, hint) {
    return `<div class="stat" style="--stat:${color}"><span class="stat-icon" aria-hidden="true">${icon}</span><div><span class="stat-label">${label}</span><strong>${value}</strong>${hint ? ` <small>${hint}</small>` : ''}</div></div>`;
  }

  function renderStats() {
    const xpTarget = rules.xpTargets[state.level];
    ui.stats.innerHTML = [
      stat('♡', '#e88b85', '生命', state.health, `/ ${state.startingHealth}`),
      stat('◉', '#e4bb79', '金币', state.gold, `+${game.interest(state)} 利息`),
      stat('◇', '#88caca', '等级', `Lv.${state.level}`, xpTarget ? `${state.xp}/${xpTarget} XP` : '满级'),
    ].join('');
  }

  function lineupTraits(pieces) {
    return Object.entries(game.synergy(pieces)).filter(([, value]) => value.count)
      .sort((a, b) => b[1].level - a[1].level || b[1].count - a[1].count);
  }

  function isMaxTrait(trait, level) {
    return level === trait.tiers.length;
  }

  function traitEffect(trait, level, value) {
    const scope = isMaxTrait(trait, level) ? '满级 · 全队'
      : trait.tiers[level - 1][0] >= trait.teamFrom ? '全队' : `仅${trait.name}成员`;
    return `${scope} · ${trait.describe(value)}`;
  }

  function traitHint(trait, value) {
    return value.level ? traitEffect(trait, value.level, value.value) : `凑齐 ${trait.tiers[0][0]} 点${trait.name}即可激活`;
  }

  function renderTraits() {
    const entries = lineupTraits(game.allies(state));
    ui['trait-total'].textContent = `${entries.filter(([, value]) => value.level).length} 激活`;
    const groups = ['种族', '职业'].map(kind => {
      const rows = entries.filter(([id]) => traits[id].kind === kind).map(([id, value]) => {
        const trait = traits[id];
        const title = traitHint(trait, value);
        const progress = isMaxTrait(trait, value.level) ? '<span class="reached">全队</span>'
          : trait.tiers.map(([required]) => `<span class="${value.count >= required ? 'reached' : ''}">${required}</span>`).join('<i></i>');
        return `<button type="button" class="trait ${value.level ? 'active' : ''}" data-trait="${id}" title="${title}" style="--trait:${trait.color}">
          <span class="trait-icon" aria-hidden="true">${trait.icon}</span><span class="trait-desc"><strong>${trait.name}${value.teamwide && !isMaxTrait(trait,value.level) ? ' · 全队' : ''}</strong>
          <small>${progress}</small></span>
          <b>${value.count}</b></button>`;
      }).join('');
      return rows ? `<div class="trait-group"><h3>${kind}</h3>${rows}</div>` : '';
    });
    ui.traits.innerHTML = groups.join('') || '<p class="empty-copy">部署不同棋子以激活羁绊。</p>';
  }

  function renderInspector() {
    const piece = selection ? state[selection.zone][selection.index] : inspected;
    if (!piece) {
      ui.inspector.innerHTML = '<div class="panel-head"><h2><span class="head-icon" aria-hidden="true">◇</span> 棋子详情</h2></div><div class="inspect-empty"><span aria-hidden="true">♞</span><p>点选棋子查看属性与技能</p></div>';
      return;
    }
    const unit = units[piece.type];
    const multiplier = starMultipliers[piece.star];
    ui.inspector.innerHTML = `<div class="inspect-title" style="${heraldry(unit)}">${figureButton(unit)}<div><h2>${unit.name}</h2><span>${'★'.repeat(piece.star)} <small>${traits[unit.faction].name} · ${traits[unit.role].name}</small></span></div></div>
      <div class="inspect-stats"><span title="基础生命">♡ ${Math.round(unit.hp * multiplier)}</span><span title="基础攻击">⚔ ${Math.round(unit.attack * multiplier)}</span><span title="射程">◎ ${unit.range}</span></div>
      <div class="inspect-skill"><b>${unit.skill} · ${piece.star} 星</b><p>${describeSkill(unit, piece.star)}</p></div>`;
  }

  function samePosition(a, b) {
    return a?.zone === b?.zone && a?.index === b?.index;
  }

  function renderSlots() {
    const preview = new Map(state.phase === 'result'
      ? game.lineup(game.opponent(state), true).map(piece => [game.cell(piece.x, piece.y), piece]) : []);
    const preparation = state.phase === 'prepare';
    const animate = state.phase === 'combat';
    const deployed = game.allies(state).length;
    const boardFull = selection?.zone === 'bench' && deployed >= state.level;
    for (const [zone, root] of [['board', ui.board], ['bench', ui.bench]]) {
      const slots = state[zone];
      root.innerHTML = slots.map((ownPiece, index) => {
        const row = Math.floor(index / rules.size);
        const col = index % rules.size;
        const foe = zone === 'board' && row < rules.firstPlayerRow;
        const piece = foe ? preview.get(index) : ownPiece;
        const playing = zone === 'board' && animate;
        const slotName = zone === 'bench' ? `备战位 ${index + 1}` : `${rankLetters[col]}${row + 1}`;
        const selected = samePosition(selection, { zone, index });
        const content = piece && !playing ? token(piece, { enemy: foe, labeled: true }) : zone === 'bench' ? `<span aria-hidden="true">${index + 1}</span>` : '';
        const unit = piece && units[piece.type];
        const label = unit ? `${unit.name}，种族 ${traits[unit.faction].name}，职业 ${traits[unit.role].name}，${piece.star} 星` : '空';
        const side = foe ? 'foe-cell' : 'ally-cell';
        const shade = (row + col) % 2 ? 'shade' : '';
        const target = moving && !foe && !selected && (zone === 'board' || !state.rostersLocked)
          && (zone === 'bench' || ownPiece || !boardFull);
        const classes = [zone === 'board' ? 'square' : 'bench-slot', side, shade, piece && !playing ? 'occupied' : '', selected ? 'selected' : '', target ? 'move-target' : ''].join(' ');
        const interactive = !animate && ((!foe && preparation) || Boolean(piece));
        const open = zone === 'board' && foe && !interactive ? '<div' : '<button type="button"';
        const close = zone === 'board' && foe && !interactive ? '</div>' : '</button>';
        const hiddenFoe = foe && preparation;
        const canDrag = piece && !foe && preparation && (zone === 'board' || !state.rostersLocked);
        return `${open} class="${classes}" data-zone="${zone}" data-index="${index}" ${hiddenFoe ? 'aria-hidden="true"' : `aria-label="${slotName}，${label}"`}
          ${!interactive && close === '</button>' ? 'disabled' : ''} ${canDrag ? 'data-drag-piece' : ''}>${content}${close}`;
      }).join('');
    }
    ui['board-count'].textContent = `${deployed} / ${state.level}`;
    if (preparation) Mist3D.prepare(state.board, selection?.zone === 'board' ? selection.index : null);
    ui['bench-count'].textContent = `${state.bench.filter(Boolean).length} / ${rules.benchSize}`;
    const forecast = preparation ? game.formationForecast(state) : null;
    ui.forecast.hidden = forecast == null;
    ui.forecast.textContent = forecast == null ? '' : game.formatForecast(forecast);
    ui.arrange.disabled = arranging || !preparation || !state.rostersLocked || !deployed || forecast != null;
    ui.arrange.title = state.rostersLocked ? '电脑已按相同规则整理。双方仅根据参战棋子和星级推演，不读取对方站位。' : '锁定出战棋子后开放';
    ui.arrange.textContent = forecast != null ? '已整理' : '一键整理';
    const selected = preparation && selection ? state[selection.zone][selection.index] : null;
    const sellable = game.canRecruit(state) && selected;
    ui.sell.disabled = !sellable;
    ui.sell.textContent = sellable ? `出售 · ◉ ${game.sellValue(sellable)}` : '出售棋子';
    ui['move-piece'].disabled = arranging || !selected || (state.rostersLocked && selection.zone !== 'board');
    ui['move-piece'].setAttribute('aria-pressed', moving);
    ui['move-piece'].textContent = moving ? '取消移动' : '移动棋子';
    ui['move-hint'].hidden = !moving;
  }

  function renderArena() {
    const opponent = rivals[state.opponent - 1];
    const outcome = game.outcome(state);
    const phaseLabel = { prepare: state.rostersLocked ? '布阵阶段' : '招募阶段', combat: '战斗进行中', result: outcome ? '对局结束' : '回合结算' };
    ui['round-label'].textContent = `第 ${String(state.round).padStart(2, '0')} 回合`;
    ui['match-title'].textContent = `对阵 · ${opponent.name}`;
    ui.phase.dataset.phase = state.phase;
    ui.phase.lastElementChild.textContent = phaseLabel[state.phase];
    ui['enemy-zone-cover'].hidden = state.phase !== 'prepare';
    const showRoster = state.phase === 'prepare' && state.rostersLocked;
    ui['enemy-roster'].hidden = !showRoster;
    ui['enemy-pieces'].innerHTML = showRoster ? game.publicRoster(game.opponent(state)).map(piece => {
      const unit = units[piece.type];
      return `<button type="button" class="enemy-piece" data-enemy-piece="${piece.id}" aria-label="${unit.name}，${piece.star} 星">${portrait(unit)}
        <span><strong>${unit.name}</strong><small>${'★'.repeat(piece.star)}</small></span></button>`;
    }).join('') : '';
    ui['board-banner'].hidden = !outcome;
    if (outcome) {
      const rank = game.standings(state).findIndex(player => player.id === 0) + 1;
      ui['board-banner'].innerHTML = `<span aria-hidden="true">${outcome === 'win' ? '♛' : '◇'}</span><strong>${outcome === 'win' ? '登顶雾境' : '对局结束'}</strong><small>第 ${rank} 名 · ${state.wins} 胜 ${state.losses} 负</small>`;
    }
    renderSlots();
  }

  function renderStandings() {
    const standings = game.standings(state);
    ui['alive-count'].textContent = `${standings.filter(player => player.health > 0).length} / ${standings.length} 存活`;
    ui.players.innerHTML = standings.map((player, index) => {
      const info = player.id ? rivals[player.id - 1] : { name: '你', icon: '♞', color: '#e4bd83', style: '玩家' };
      const current = player.id === state.opponent;
      return `<li><button type="button" class="player-row ${player.id ? '' : 'you'} ${current ? 'current' : ''} ${player.health ? '' : 'eliminated'}" data-player="${player.id}" style="--crest:${info.color}">
        <span class="rank">${index + 1}</span><span class="crest" aria-hidden="true">${info.icon}</span><span class="player-name"><strong>${info.name}</strong><small>${player.health ? current ? '本轮对手' : `Lv.${player.level}` : '已淘汰'}</small></span><span class="player-hp" aria-label="生命 ${player.health}">♡ ${player.health}</span>
      </button></li>`;
    }).join('');
  }

  const streakLabel = streak => `${Math.abs(streak)} ${streak > 0 ? '连胜' : '连败'}`;

  function renderReport() {
    const { phase, result } = state;
    const outcome = game.outcome(state);
    if (phase === 'prepare') {
      const streak = game.streakOf(state);
      const prompt = state.rostersLocked ? '对手已按公开阵容整理队形。双方站位在开战时揭晓。' : '挑好出战棋子后，锁定即可公开阵容。';
      ui.report.innerHTML = `<p>${prompt}${Math.abs(streak) >= 2 ? `<br>当前 ${streakLabel(streak)}` : ''}</p>`;
    } else if (phase === 'combat') {
      ui.report.innerHTML = '<p id="combat-event">棋子正在接近敌阵。</p>';
    } else {
      const verdict = result.win ? `胜利 · 对手 −${result.dealtHealth} 生命` : `战败 · −${result.lostHealth} 生命`;
      const breakdown = [
        `基础 ${rules.baseIncome}`,
        result.win ? `胜利 +${rules.winIncome}` : '',
        result.interest ? `利息 +${result.interest}` : '',
        result.streakBonus ? `${streakLabel(result.streak)}奖励 +${result.streakBonus}` : '',
      ].filter(Boolean).join(' · ');
      ui.report.innerHTML = `<p class="${result.win ? 'won' : 'lost'}"><b>${result.timeout ? '超时判定 · ' : ''}${verdict}</b><br>获得 ${result.income} 金币<br>${breakdown}</p>`;
    }
    const label = outcome ? '再来一局' : phase === 'prepare' ? (state.rostersLocked ? '开始战斗' : '锁定出战棋子')
      : phase === 'combat' ? '跳过演出' : '下一回合';
    ui.battle.innerHTML = `<span aria-hidden="true">${phase === 'prepare' ? '⚔' : phase === 'combat' ? '»' : '◈'}</span> ${label}`;
    ui.speed.textContent = `${speeds[speedIndex]}×`;
  }

  function renderShop() {
    const prepare = game.canRecruit(state);
    ui.odds.innerHTML = `<span>Lv.${state.level} 概率</span> ${rules.shopOdds[state.level].map((odd, index) => `<b class="tier-${index + 1}" title="${index + 1} 费" aria-label="${index + 1} 费 ${odd}%">${odd}%</b>`).join('')}`;
    ui.shop.innerHTML = state.shop.map((id, index) => {
      const unit = units[id];
      if (!unit) return '<div class="shop-empty"><span aria-hidden="true">◇</span><span>已招募</span></div>';
      const canAfford = state.gold >= unit.cost;
      const tags = [traits[unit.faction], traits[unit.role]].map(trait => `<span style="--tag:${trait.color}"><i>${trait.icon}</i> ${trait.name}</span>`).join('');
      return `<button type="button" class="shop-card tier-${unit.cost}" style="${heraldry(unit)}" data-buy="${index}" data-drag-piece title="${unit.skill} · ${unit.description} · 点按买入备战席，拖到棋盘直接上阵或替换" ${!prepare || !canAfford ? 'disabled' : ''}>
        <span class="card-art">${portrait(unit)}</span><span class="card-cost">◉ ${unit.cost}</span>
        <span class="card-name">${unit.name}</span><span class="card-tags">${tags}</span>
      </button>`;
    }).join('');
    ui.lock.disabled = !prepare;
    ui.lock.setAttribute('aria-pressed', state.locked);
    ui.lock.textContent = state.locked ? '◆ 已锁定' : '◇ 锁定';
    ui.refresh.disabled = !prepare || state.gold < rules.refreshCost;
    ui.train.disabled = !prepare || state.round === 1 || state.gold < rules.xpCost || state.level === rules.maxLevel;
    ui.train.title = state.round === 1 ? '首轮最多上阵 3 枚，第 2 回合开放购买经验' : '购买 4 点经验';
    ui.train.firstElementChild.textContent = state.round === 1 ? '第 2 回合开放经验' : '⇧ 经验';
  }

  function meterHeading(team, label, pieces) {
    const badges = lineupTraits(pieces).filter(([, value]) => value.level > 0).map(([id, value]) => {
      const trait = traits[id];
      const hint = `${trait.kind} · ${trait.name} ${value.count} 点 · ${traitHint(trait, value)}`;
      const scope = value.teamwide ? '全队' : '';
      return `<button type="button" class="meter-trait active" data-trait="${id}"
        style="--trait:${trait.color}" title="${hint}" aria-label="${hint}">${trait.name}<b>${value.count}</b>${scope}</button>`;
    }).join('');
    const markers = badges ? `<div class="meter-traits">${badges}</div>` : '';
    return `<tr><th scope="rowgroup" colspan="3" class="meter-team meter-${team}">
      <div class="meter-line">${label}${markers}</div></th></tr>`;
  }

  function renderCombatMeter({ statsOnly = false } = {}) {
    const live = playback && state.phase === 'combat'
      ? { stats: [...playback.stats.values()], opponent: state.opponent } : null;
    const latest = live ?? state.history.at(-1);
    const wholeMatch = meterScope === 'match';
    const summary = wholeMatch ? game.matchCombatStats(state.history, live) : latest?.stats ?? [];
    ui['meter-table'].hidden = !summary.length;
    if (!summary.length) {
      ui['meter-context'].textContent = '开战后显示统计。';
      return;
    }
    const round = live ? state.round : state.history.length;
    ui['meter-context'].textContent = wholeMatch ? `整局${live ? '实时' : '累计'} · 第 ${round} 轮羁绊`
      : `第 ${round} 轮 · ${live ? '实时' : '结算'}`;
    for (const [team, label] of [['enemy', '对手'], ['player', '我方']]) {
      const rows = summary.filter(piece => piece.team === team)
        .sort((a, b) => b.damage - a.damage || a.y - b.y || a.x - b.x || (a.owner ?? 0) - (b.owner ?? 0));
      const body = ui[`meter-${team}`];
      if (statsOnly) {
        // Keep the buttons in place while live damage and healing reorder the rows.
        while (body.rows.length > 1) body.deleteRow(-1);
      } else {
        // A match total can include several different opponents and formations.
        const pieces = (latest?.stats ?? []).filter(piece => piece.team === team);
        body.innerHTML = meterHeading(team, label, pieces);
      }
      const details = rows.map(piece => {
        const owner = wholeMatch && team === 'enemy' ? ` · ${rivals[piece.owner - 1].name}` : '';
        const slot = `${rankLetters[piece.x]}${piece.y + 1}`;
        return `<tr><th scope="row"><span>${units[piece.type].name}</span><small title="星级与开战站位">${piece.star} 星 · ${slot}${owner}</small></th>
          <td class="meter-damage">${piece.damage.toLocaleString('zh-CN')}</td><td class="meter-healing">${piece.healing.toLocaleString('zh-CN')}</td></tr>`;
      }).join('') || '<tr><td colspan="3" class="meter-empty">无参战棋子</td></tr>';
      body.insertAdjacentHTML('beforeend', details);
    }
  }

  function selectMeterScope(scope) {
    meterScope = scope;
    for (const button of ui['combat-meter'].querySelectorAll('[data-meter-scope]')) {
      button.setAttribute('aria-pressed', button.dataset.meterScope === scope);
    }
    renderCombatMeter();
  }

  function render() {
    renderStats();
    renderTraits();
    renderInspector();
    renderArena();
    renderStandings();
    renderReport();
    renderCombatMeter();
    renderShop();
  }

  function selectSlot(position) {
    const { zone, index } = position;
    const foe = zone === 'board' && index < game.cell(0, rules.firstPlayerRow);
    if (foe && state.phase !== 'result') return;
    if (foe || state.phase !== 'prepare' || (state.rostersLocked && zone === 'bench')) {
      selection = null;
      inspected = foe
        ? game.lineup(game.opponent(state), true).find(piece => game.cell(piece.x, piece.y) === index)
        : state[zone][index];
    } else if (moving && !samePosition(selection, position)) {
      const result = game.move(state, selection, position);
      if (!result.ok) return notice(result.message);
      selection = position;
      save();
      renderTraits();
    } else {
      selection = state[zone][index] ? position : null;
      inspected = null;
    }
    moving = false;
    renderSlots();
    renderInspector();
    const focused = document.querySelector(`[data-zone="${zone}"][data-index="${index}"]`);
    if (focused instanceof HTMLButtonElement) focused.focus({ preventScroll: true });
  }

  function runAction(result, clearSelection = false) {
    notice(result.message);
    if (!result.ok) return;
    moving = false;
    if (clearSelection || (selection && !state[selection.zone][selection.index])) selection = null;
    save();
    render();
  }

  function arrangeAction() {
    if (!state.rostersLocked || arranging) return;
    inspected = null;
    runAction(game.arrangeFormation(state), true);
  }

  async function lockAction() {
    if (arranging) return;
    arranging = true;
    finishPieceDrag();
    ui.battle.disabled = true;
    ui.battle.textContent = '正在推演双方阵型…';
    const steps = game.lockSteps(state);
    try {
      let part;
      do {
        await new Promise(resolve => setTimeout(resolve, 12));
        const until = performance.now() + 38;
        do { part = steps.next(); } while (!part.done && performance.now() < until);
      } while (!part.done);
      arranging = false;
      runAction(part.value, true);
    } finally {
      arranging = false;
      ui.battle.disabled = false;
      renderReport();
    }
  }

  function playFrame(frame, interval) {
    const zones = new Set(frame.zones);
    for (const [index, slot] of Array.from(ui.board.children).entries()) {
      slot.classList.toggle('hazard', zones.has(index));
    }
    const live = new Set();
    for (const piece of frame.units) {
      live.add(piece.id);
      let node = fighterNodes.get(piece.id);
      if (!node) {
        node = document.createElement('div');
        node.className = 'fighter';
        node.innerHTML = `${token(piece, { enemy: piece.team === 'enemy', labeled: true })}
          <span class="fighter-vitals">
            <span class="fighter-health" data-max="${piece.maxHp}"><i></i><b><span class="hp-current"></span><span class="hp-max">/${piece.maxHp}</span></b></span>
            <span class="fighter-mana"><i></i></span>
          </span>`;
        node.dataset.type = piece.type;
        ui.fighters.append(node);
        fighterNodes.set(piece.id, node);
      }
      MistArt.position(node, piece);
      MistArt.health(node, piece.hp);
      node.querySelector('.fighter-mana i').style.width = `${piece.mana}%`;
      node.classList.toggle('shielded', piece.shield > 0);
      node.classList.toggle('jammed', Boolean(piece.bomb));
      node.classList.toggle('slowed', piece.slowUntil > frame.time);
      node.classList.toggle('frozen', piece.frozenUntil > frame.time);
      node.classList.toggle('silenced', piece.silencedUntil > frame.time);
      node.classList.toggle('rooted', piece.rootedUntil > frame.time);
    }
    Mist3D.frame(frame, speeds[speedIndex], interval);
    if (frame.leap) {
      const log = byId('combat-event');
      if (log) log.textContent = '迅刃突袭敌方后排！';
    }
    MistSpells.frame(frame, speeds[speedIndex]);
    MistArt.effects(ui.fighters, fighterNodes, frame.events, speeds[speedIndex]);
    MistArt.feedback(fighterNodes, frame.events, speeds[speedIndex]);
    for (const event of frame.events) {
      if (event.kind === 'skill') {
        const log = byId('combat-event');
        if (log) log.textContent = `「${event.label}」发动！`;
      }
    }
    for (const [id, node] of fighterNodes) {
      if (live.has(id)) continue;
      fighterNodes.delete(id);
      // 回放只保留存活单位，在淡出前补上最后一次归零。
      MistArt.health(node, 0);
      node.classList.add('fallen');
      setTimeout(() => node.remove(), 350);
    }
  }

  function finishPlayback() {
    if (!playback) return;
    clearTimeout(timer);
    game.conclude(state, playback.battle);
    playback = null;
    Mist3D.stop();
    MistSpells.stop();
    fighterNodes.clear();
    ui.fighters.replaceChildren();
    save();
    render();
  }

  function step() {
    if (!playback) return;
    const frame = playback.battle.frames[playback.index++];
    if (!frame) return finishPlayback();
    const interval = frame.leap ? 390 / Math.sqrt(speeds[speedIndex]) : Math.max(24, 105 / speeds[speedIndex]);
    ui.fighters.style.setProperty('--step', `${interval}ms`);
    playFrame(frame, interval);
    if (game.tallyCombatStats(playback.stats, frame.events)) renderCombatMeter({ statsOnly: true });
    const ended = playback.index === playback.battle.frames.length;
    timer = setTimeout(step, ended ? Math.max(interval, 320 / Math.sqrt(speeds[speedIndex])) : interval);
  }

  function battleAction() {
    if (state.phase === 'combat') return finishPlayback();
    if (game.outcome(state)) return restart();
    if (state.phase === 'result') {
      game.advance(state);
      selection = null;
      inspected = null;
      save();
      render();
      return;
    }
    if (!state.rostersLocked) return lockAction();
    save();
    const battle = game.beginBattle(state);
    if (!battle) return notice('至少上阵 1 枚棋子才能开战。');
    clearTimeout(toastTimer);
    ui.toast.hidden = true;
    selection = null;
    inspected = null;
    moving = false;
    playback = { battle, index: 0, stats: game.combatStats(battle.frames[0].units) };
    render();
    step();
  }

  function showDialog(title, content) {
    if (moving) {
      moving = false;
      renderSlots();
    }
    ui['modal-title'].textContent = title;
    ui['modal-content'].innerHTML = content;
    if (!ui.modal.open) ui.modal.showModal();
  }

  function showGuide() {
    const streakTiers = rules.streakRewards.map(([rounds, gold]) => `${rounds} 场时 +${gold} 金币`).join('、');
    showDialog('玩法', `<div class="guide"><p>你和 7 名电脑玩家各有 ${state.startingHealth} 点初始生命。每轮先锁定参战棋子，然后公开双方阵容。最后存活的一方夺冠。</p>
      <ul><li><b>招募</b> · 每人开局随机获发两枚不同的 1 费棋子。商店从 3 级只出 1 费开始，4、5、6 级分别解锁 2、3、4 费。当前等级决定新商品的概率。凑齐 3 枚同星同名棋子会自动升星，最高 3 星。</li>
      <li><b>布阵</b> · 双方只看公开阵容，锁定时会自动推演多轮。点一次「一键整理」即可采用推荐站位。预计胜率考虑了电脑可能采用的阵型和暴击波动，单局仍可能出现意外。手动换位后估计会隐藏，再点可恢复推荐站位。</li>
      <li><b>羁绊</b> · 每种上阵棋子通常贡献 1 点，同名只算一次。每个羁绊只取已达成的最高档。满级覆盖全队，迅刃从 5 点起就覆盖全队。</li>
      <li><b>迅刃</b> · ${traits.blade.passive} 若所有落点都被占用，则正常移动。突袭不消耗能量。5 点起全队首次普攻必暴。${traits.blade.progression}</li>
      <li>${traits.blade.counter}</li>
      <li><b>升级</b> · 首轮最多上阵 3 枚。每轮获得 2 经验，第 2 回合起可花 4 金币买 4 经验。${rules.maxLevel} 级时最多上阵 ${rules.maxLevel} 枚棋子。</li>
      <li><b>理财</b> · 每轮基础收入 ${rules.baseIncome} 金币，获胜多 ${rules.winIncome} 金币。每攒 ${rules.interestStep} 金币多 1 利息，最多 ${rules.maxInterest} 利息。连胜和连败奖励为 ${streakTiers}。每轮取最高档，胜负反转时重新累计。锁定可把当前商品留到下一轮。选中己方棋子即可看到出售价格。</li>
      <li><b>统计</b> · 双方各自按伤害降序排列。伤害包含护盾吸收量，治疗按实际回复量计算。队名旁只列出开战时已激活的羁绊，数字表示羁绊点数。点按可查看效果。切到整局后，伤害和治疗累计，羁绊仍取最近一轮。</li>
      <li><b>战斗</b> · 棋子自行移动、攻击并积攒能量施法。超时时比较双方存活棋子的总生命与护盾。战败扣除玩家生命，降到 0 即出局。</li></ul></div>`);
  }

  function figureButton(unit) {
    return `<button type="button" class="figure-button" data-figure="${unit.id}" aria-label="放大查看${unit.name}" title="放大查看">${portrait(unit)}</button>`;
  }

  // Keep the codex, its scroll position and both filters intact under the viewer.
  function showFigure(id) {
    const unit = units[id];
    const faction = traits[unit.faction];
    const list = ui.modal.open ? [...ui.modal.querySelectorAll('[data-figure]')].map(button => button.dataset.figure) : [];
    const index = list.indexOf(id);
    const browse = index >= 0 && list.length > 1;
    const previousFocus = document.activeElement?.getAttribute('aria-label');
    ui.gallery.innerHTML = `<div class="figure-view" style="${heraldry(unit)}">
      <button type="button" data-action="close-figure" aria-label="关闭模型" class="quiet close-figure">×</button>
      <div class="figure-stage">${portrait(unit)}<canvas class="demo-spell" aria-hidden="true" hidden></canvas></div>
      <div class="figure-tools"><span>左右拖动旋转</span><button type="button" class="quiet" data-demo="${unit.id}">演示技能</button></div>
      <div class="figure-details">
        <p>${faction.icon} ${faction.name} · ${traits[unit.role].name} · ${unit.cost} 费</p>
        <h2 id="figure-name">${unit.name}</h2>
        <b>${unit.skill} · 1 星 → 2 星 → 3 星</b><p>${describeSkill(unit)}</p>
      </div>
      ${browse ? `<div class="figure-nav"><button type="button" class="quiet" data-figure="${list[(index + list.length - 1) % list.length]}" aria-label="上一个角色">‹</button>
        <span>${index + 1} / ${list.length}</span><button type="button" class="quiet" data-figure="${list[(index + 1) % list.length]}" aria-label="下一个角色">›</button></div>` : ''}
    </div>`;
    if (!ui.gallery.open) ui.gallery.showModal();
    else [...ui.gallery.querySelectorAll('button')].find(button => button.getAttribute('aria-label') === previousFocus)?.focus({ preventScroll: true });
    MistSpells.closeDemo();
    Mist3D.preview(ui.gallery.querySelector('.figure-stage'), id);
  }

  ui.gallery.addEventListener('close', () => {
    Mist3D.closeViewer();
    MistSpells.closeDemo();
  });

  function showCodex() {
    codexFilter.faction = codexFilter.role = null;
    const groups = ['种族', '职业'].map(kind => {
      const links = Object.entries(traits).filter(([, trait]) => trait.kind === kind).map(([id, trait]) =>
        `<button type="button" class="quiet" data-codex-trait="${id}" aria-pressed="false" aria-controls="codex-roster" style="--trait:${trait.color}"><span aria-hidden="true">${trait.icon}</span> ${trait.name}</button>`
      ).join('');
      return `<div><h3>${kind}羁绊</h3><div class="codex-links" role="group" aria-label="${kind}筛选">${links}</div></div>`;
    }).join('');
    showDialog('棋子与羁绊图鉴', `<div class="codex-traits">${groups}</div>
      <div class="codex-summary"><p id="codex-count" role="status"></p><div id="codex-effects" class="codex-effects"></div></div>
      <div id="codex-roster"></div>`);
    renderCodexRoster();
  }

  function renderCodexRoster() {
    const { faction, role } = codexFilter;
    const matches = Object.values(units).filter(unit => (!faction || unit.faction === faction) && (!role || unit.role === role));
    byId('codex-count').textContent = `共 ${matches.length} 枚棋子${matches.length ? ' · 技能数值按 1 星 → 2 星 → 3 星排列 · 点人物查看演示' : ''}`;
    byId('codex-effects').innerHTML = [faction, role].filter(Boolean).map(id => {
      const trait = traits[id];
      return `<details><summary style="--trait:${trait.color}">${trait.name}效果 · ${trait.teamFrom ?? trait.tiers.at(-1)[0]} 点起全队生效${id === 'blade' ? ' · 10 点满级' : ''}</summary><ul>${traitTierItems(trait)}</ul></details>`;
    }).join('');
    const roster = [1, 2, 3, 4].map(cost => {
      const list = matches.filter(unit => unit.cost === cost);
      if (!list.length) return '';
      const cards = list.map(unit => `<article class="codex-card tier-${unit.cost}" style="${heraldry(unit)}">${figureButton(unit)}<div><h4>${unit.name}</h4><p>${traits[unit.faction].name} · ${traits[unit.role].name}</p><small>${unit.skill} · ${describeSkill(unit)}</small></div></article>`).join('');
      return `<section class="codex-tier tier-${cost}"><h3>${cost} 费 · ${list.length} 枚</h3><div class="codex-grid">${cards}</div></section>`;
    }).join('');
    byId('codex-roster').innerHTML = roster || '<p class="codex-empty">当前组合没有符合条件的棋子。再点一次已选羁绊可取消。</p>';
  }

  function selectCodexTrait(id) {
    const dimension = traits[id].kind === '种族' ? 'faction' : 'role';
    codexFilter[dimension] = codexFilter[dimension] === id ? null : id;
    const active = Object.values(codexFilter);
    for (const button of ui.modal.querySelectorAll('[data-codex-trait]')) {
      button.setAttribute('aria-pressed', active.includes(button.dataset.codexTrait));
    }
    renderCodexRoster();
  }

  function traitTierItems(trait) {
    const passive = trait.passive ? `<li>${trait.passive}</li>` : '';
    const tiers = trait.tiers.map(([required, value], index) => `<li><b>${required} 点</b> · ${traitEffect(trait, index + 1, value)}</li>`).join('');
    return passive + (trait.progression ? `<li>${trait.progression}</li>` : '') + tiers + (trait.counter ? `<li>${trait.counter}</li>` : '');
  }

  function showTrait(id) {
    const trait = traits[id];
    const members = Object.values(units).filter(unit => unit.faction === id || unit.role === id).sort((a, b) => a.cost - b.cost);
    let progress = '';
    if (id === 'blade') {
      const team = game.allies(state);
      const count = game.synergy(team).blade.count;
      const missing = members.filter(u => !team.some(p => p.type === u.id));
      const upgrades = trait.masters.filter(type => !team.some(p => p.type === type && p.star >= 2));
      progress = `<p><b>我方迅刃 ${count} / 10</b>${count === 10 ? ' · 破锋已激活' : ''}
        ${missing.length ? '<br>待上阵 · ' + missing.map(u => u.name).join('、') : ''}
        ${upgrades.length ? '<br>需二星上阵 · ' + upgrades.map(type => units[type].name).join('、') : ''}</p>`;
    }
    showDialog(trait.name, `<div class="guide"><p>${trait.kind}羁绊 · 共 ${members.length} 种棋子 · 同名棋子只算一次</p>
      ${progress}
      <ul>${traitTierItems(trait)}</ul><p>${members.map(unit => `${unit.name}（${unit.cost} 费）`).join('、')}</p>
      <button type="button" class="quiet" data-action="codex">查看完整图鉴</button></div>`);
  }

  function showPlayer(id) {
    const player = id ? state.bots.find(bot => bot.id === id) : state;
    const title = id ? rivals[id - 1].name : '我的阵容';
    const stats = `<p>Lv.${player.level} · ${player.health} 生命 · ${player.wins} 胜 ${player.losses} 负</p>`;
    if (id && game.canRecruit(state)) return showDialog(title, `<div class="guide">${stats}<p>锁定出战棋子后公开阵容。</p></div>`);
    const lineup = game.publicRoster(player);
    const active = lineupTraits(lineup).filter(([, value]) => value.level).map(([key, value]) =>
      `${traits[key].name} ${value.count}${value.teamwide ? '（全队）' : ''}`);
    showDialog(title, `<div class="guide">${stats}
      <p>羁绊 · ${active.join(' / ') || '暂无激活'}</p><div class="scout-lineup">${lineup.map(piece => `<div>${token(piece, { enemy: Boolean(id) })}<small>${units[piece.type].name}</small></div>`).join('') || '没有上阵棋子'}</div></div>`);
  }

  function restart() {
    clearTimeout(timer);
    playback = null;
    selection = null;
    inspected = null;
    moving = false;
    state = game.create();
    Mist3D.stop();
    MistSpells.stop();
    fighterNodes.clear();
    ui.fighters.replaceChildren();
    if (ui.modal.open) ui.modal.close();
    save();
    render();
  }

  const actions = {
    guide: showGuide,
    codex: showCodex,
    close: () => ui.modal.close(),
    'close-figure': () => ui.gallery.close(),
    labels: () => {
      const hide = ui.board.parentElement.classList.toggle('hide-labels');
      ui.labels.setAttribute('aria-pressed', !hide);
      ui.labels.textContent = hide ? '显示标注' : '隐藏标注';
    },
    restart: () => showDialog('重开对局', '<div class="guide"><p>结束当前对局，并与 7 名电脑玩家开始新的一局。</p><button type="button" class="primary" data-action="confirm-restart">确认重开</button></div>'),
    'confirm-restart': restart,
    battle: battleAction,
    arrange: arrangeAction,
    'move-piece': () => {
      moving = !moving;
      renderSlots();
    },
    sell: () => runAction(game.sell(state, selection), true),
    refresh: () => runAction(game.refresh(state)),
    train: () => runAction(game.train(state)),
    lock: () => {
      if (!game.canRecruit(state)) return;
      state.locked = !state.locked;
      runAction({ ok: true, message: state.locked ? '剩余商品将保留到下一回合。' : '商店已解锁。' });
    },
    speed: () => {
      speedIndex = (speedIndex + 1) % speeds.length;
      ui.speed.textContent = `${speeds[speedIndex]}×`;
    },
  };

  const slotFrom = node => ({ zone: node.dataset.zone, index: Number(node.dataset.index) });
  // 手指、鼠标和触控笔共用同一手势。落点始终按指尖计算，预览在手指上方。
  function dragSourceValid(drag) {
    if (drag.match !== state || !drag.source.isConnected || arranging || state.phase !== 'prepare') return false;
    if (drag.from) return state[drag.from.zone][drag.from.index]?.id === drag.id;
    return game.canRecruit(state) && state.shop === drag.shop && state.shop[drag.index] === drag.unit.id;
  }

  function finishPieceDrag() {
    const drag = pieceDrag;
    if (!drag) return;
    pieceDrag = null;
    document.body.classList.remove('dragging-piece');
    if (drag.frame != null) cancelAnimationFrame(drag.frame);
    drag.preview?.remove();
    drag.target?.classList.remove('drag-over','drag-invalid');
    drag.source.classList.remove('drag-origin');
    if (drag.source.hasPointerCapture(drag.pointerId)) drag.source.releasePointerCapture(drag.pointerId);
    return drag;
  }

  function dropSlot(drag, x, y) {
    const node = document.elementFromPoint(x, y)?.closest('button[data-zone].ally-cell:not(:disabled)');
    if (!node || (!drag.from && node.dataset.zone !== 'board')) return null;
    return node;
  }

  function paintPieceDrag() {
    const drag = pieceDrag;
    if (!drag?.preview) return;
    drag.frame = null;
    if (!dragSourceValid(drag)) return finishPieceDrag();
    const { x, y, preview, from } = drag;
    const target = dropSlot(drag, x, y);
    if (target !== drag.target) {
      drag.target?.classList.remove('drag-over','drag-invalid');
      drag.target = target;
      let label = from ? '移动' : '拖到己方棋盘';
      if (target) {
        const to = slotFrom(target);
        const error = from ? game.moveError(state, from, to) : game.boardRecruitError(state, drag.index, to.index);
        const occupied = state[to.zone][to.index];
        label = error ? '不可放置' : target === drag.source ? '原位' : occupied
          ? (from ? '交换' : '替换 / 合成') : to.zone === 'bench' ? '备战' : from?.zone === 'board' ? '移动' : '上阵';
        target.classList.add(error ? 'drag-invalid' : 'drag-over');
      }
      preview.dataset.hint = label;
    }
    const px = Math.min(innerWidth-43, Math.max(43,x));
    preview.style.transform = `translate(${px}px, ${y}px) translate(-50%, ${y < 94 ? '23%' : '-123%'})`;
    // 商店拖买对准棋盘后停止滚动，换位时仍能拖过棋盘边缘去备战席。
    if (target && target !== drag.source && !from) return;
    const edge = Math.min(62, innerHeight*.12);
    const distance = y < edge ? y - edge : Math.max(0, y - (innerHeight - edge));
    if (!distance) return;
    const previous = window.scrollY;
    window.scrollBy({ top: Math.sign(distance)*Math.min(19, Math.ceil(Math.abs(distance)/3)), behavior: 'instant' });
    if (window.scrollY !== previous) drag.frame = requestAnimationFrame(paintPieceDrag);
  }

  document.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || pieceDrag) return;
    swallowDragClick = false;
    const source = event.target.closest('button[data-drag-piece]:not(:disabled)');
    if (!source || state.phase !== 'prepare' || arranging) return;
    const from = source.hasAttribute('data-zone') ? slotFrom(source) : null;
    const piece = from && state[from.zone][from.index];
    const index = Number(source.dataset.buy);
    const unit = units[from ? piece?.type : state.shop[index]];
    if (!unit || (!from && !game.canRecruit(state))) return;
    pieceDrag = {
      source, from, unit, id:piece?.id, index, shop:state.shop, match:state,
      pointerId:event.pointerId, startX:event.clientX, startY:event.clientY,
    };
    document.body.classList.add('dragging-piece');
    source.setPointerCapture(event.pointerId);
  });

  document.addEventListener('pointermove', event => {
    const drag = pieceDrag;
    if (drag?.pointerId !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!drag.preview) {
      if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 5) return;
      swallowDragClick = true;
      if (!dragSourceValid(drag)) return finishPieceDrag();
      ui.toast.hidden = true;
      drag.source.classList.add('drag-origin');
      drag.preview = document.createElement('div');
      drag.preview.className = 'piece-drag-preview';
      drag.preview.setAttribute('aria-hidden', 'true');
      drag.preview.innerHTML = portrait(drag.unit);
      document.body.append(drag.preview);
    }
    event.preventDefault();
    // 立即更新落点，在 3D 场景帧率较低时也能跟手。仅边缘滚动需要持续调度。
    if (drag.frame != null) cancelAnimationFrame(drag.frame);
    paintPieceDrag();
  });

  document.addEventListener('pointerup', event => {
    if (pieceDrag?.pointerId !== event.pointerId) return;
    const drag = finishPieceDrag();
    if (!drag.preview || !dragSourceValid(drag)) return;
    const target = dropSlot(drag, event.clientX, event.clientY);
    if (!target || target === drag.source) return;
    const to = slotFrom(target);
    const result = drag.from ? game.move(state, drag.from, to) : game.buy(state, drag.index, to.index);
    if (result.ok) {
      selection = to;
      inspected = null;
    }
    runAction(result);
  });

  document.addEventListener('pointercancel', event => {
    if (pieceDrag?.pointerId === event.pointerId) finishPieceDrag();
  });
  document.addEventListener('lostpointercapture', event => {
    if (pieceDrag?.pointerId === event.pointerId && (event.target === pieceDrag.source || !pieceDrag.source.isConnected)) finishPieceDrag();
  });
  document.addEventListener('contextmenu', event => {
    if (event.target.closest('[data-drag-piece]')) event.preventDefault();
  });
  window.addEventListener('blur', finishPieceDrag);

  document.addEventListener('click', event => {
    if (arranging) return;
    if (swallowDragClick && (event.detail || event.pointerType)) {
      swallowDragClick = false;
      event.preventDefault();
      return;
    }
    const node = event.target.closest('button');
    if (!node || node.disabled) return;
    const { action, buy, zone, player, trait, codexTrait, meterScope, enemyPiece, figure } = node.dataset;
    if (action) actions[action]();
    if (figure) showFigure(figure);
    if (node.dataset.demo) {
      Mist3D.demonstrate();
      MistSpells.demo(ui.gallery.querySelector('.demo-spell'), node.dataset.demo);
    }
    if (buy !== undefined) runAction(game.buy(state, Number(buy)));
    if (zone) selectSlot(slotFrom(node));
    if (enemyPiece !== undefined && state.phase === 'prepare' && state.rostersLocked) {
      selection = null;
      moving = false;
      inspected = game.publicRoster(game.opponent(state)).find(piece => piece.id === Number(enemyPiece));
      renderSlots();
      renderInspector();
    }
    if (player !== undefined) showPlayer(Number(player));
    if (trait) showTrait(trait);
    if (codexTrait) selectCodexTrait(codexTrait);
    if (meterScope) selectMeterScope(meterScope);
  });


  document.addEventListener('keydown', event => {
    if (arranging) return;
    if (ui.gallery.open) {
      const arrows = ui.gallery.querySelectorAll('[data-figure]');
      if (event.key === 'ArrowLeft') arrows[0]?.click();
      if (event.key === 'ArrowRight') arrows[1]?.click();
      return;
    }
    if (ui.modal.open || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') {
      finishPieceDrag();
      if (!moving) {
        selection = null;
        inspected = null;
      }
      moving = false;
      renderSlots();
      renderInspector();
    }
    if (event.key === ' ' && !event.target.closest('button')) {
      event.preventDefault();
      battleAction();
    }
    if (event.key.toLowerCase() === 'd' && !ui.refresh.disabled) actions.refresh();
    if (event.key.toLowerCase() === 'f' && !ui.train.disabled) actions.train();
  });

  render();
})();
