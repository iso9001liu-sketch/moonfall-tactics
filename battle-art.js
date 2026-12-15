/* 只读取战斗回放。位移、朝向和特效都使用格子坐标，独立于对战计算。 */
globalThis.MistArt = (() => {
  const { units, traits, rules } = MistData;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const coord = (node, axis) => Number(node.style.getPropertyValue('--' + axis));

  function face(node, dx) {
    if (dx) node.style.setProperty('--facing', Math.sign(dx));
  }

  function position(node, piece) {
    if (node.style.getPropertyValue('--x')) {
      const dx = piece.x - coord(node, 'x');
      const dy = piece.y - coord(node, 'y');
      face(node, dx);
      if ((dx || dy) && !reduced.matches && !node.closest('.in-3d')) {
        node.querySelector('.model').animate([
          { translate: '0 0' }, { translate: '0 -9%' }, { translate: '0 0' },
        ], { duration: 140, easing: 'ease-in-out' });
      }
    }
    node.style.setProperty('--x', piece.x);
    node.style.setProperty('--y', piece.y);
    node.style.zIndex = 1 + piece.y;
  }

  function accent(target, kind, color, angle = 0) {
    const item = document.createElement('span');
    item.className = 'accent ' + kind;
    item.style.setProperty('--spark', color);
    item.style.rotate = angle + 'rad';
    item.addEventListener('animationend', () => item.remove(), { once: true });
    target.append(item);
    return item;
  }

  function shoot(layer, actor, dx, dy, color, arrow) {
    const percent = 100 / rules.size;
    const trail = accent(layer, 'missile' + (arrow ? ' arrow' : ''), color, Math.atan2(dy, dx));
    trail.style.left = (coord(actor, 'x') + 0.5) * percent + '%';
    trail.style.top = (coord(actor, 'y') + 0.45) * percent + '%';
    trail.style.width = Math.hypot(dx, dy) * percent + '%';
  }

  function effects(layer, nodes, events, speed) {
    if (!events.length || reduced.matches) return;
    const duration = 270 / Math.sqrt(speed);
    const modelView = layer.parentElement.classList.contains('in-3d');
    layer.style.setProperty('--burst', duration + 'ms');
    const acted = new Set();
    for (const event of events) {
      const actor = nodes.get(event.actor);
      const target = nodes.get(event.target);
      if (actor && event.kind === 'leap') {
        const color = traits[units[actor.dataset.type].faction].color;
        const ms = 390 / Math.sqrt(speed);
        if (!modelView) actor.querySelector('.model').animate([
          { transform: 'none' }, { transform: 'translateY(-65%) scale(1.18)' }, { transform: 'none' },
        ], { duration: ms });
        const ring = accent(actor, 'spell', color);
        ring.style.animationDelay = ms * .9 + 'ms';
        ring.style.animationFillMode = 'both';
        continue;
      }
      if (event.kind === 'heal' && target) accent(target, 'mend', '#94ffb9');
      if (!actor || !target || !['hit', 'skill'].includes(event.kind)) continue;
      const unit = units[actor.dataset.type];
      const color = traits[unit.faction].color;
      const dx = coord(target, 'x') - coord(actor, 'x');
      const dy = coord(target, 'y') - coord(actor, 'y');
      const casting = event.kind === 'skill';
      const melee = unit.range === 1;
      // One movement per action, even when a spell hits several targets.
      if (!acted.has(actor) && (casting || !event.magical || unit.effect === 'aim')) {
        acted.add(actor);
        face(actor, dx);
        const reach = (melee ? 26 : -7) / (Math.hypot(dx, dy) || 1);
        const move = casting ? '0 -12%' : `${dx * reach}% ${dy * reach}%`;
        if (!modelView) {
          actor.querySelector('.model').animate([
            { translate: '0 0' }, { translate: move, offset: 0.38 }, { translate: '0 0' },
          ], { duration, easing: 'ease-out' });
        }
        if (!casting && !melee) shoot(layer, actor, dx, dy, color, unit.role === 'hunter');
      }
      if (casting) continue;
      if (melee && (!event.magical || unit.role === 'blade')) {
        const angle = Math.atan2(dy, dx);
        accent(target, 'slash', event.critical ? '#ffb341' : color, angle - 0.55);
        if (unit.role === 'blade') accent(target, 'slash second', color, angle + 0.8);
      } else if (event.magical) {
        accent(target, 'impact', color);
      }
      if (!modelView) target.querySelector('.portrait').animate([
        { filter: 'brightness(1.9)' }, { filter: 'brightness(1)' },
      ], { duration: duration * 0.55, delay: duration * (melee ? 0.2 : 0.48) });
    }
  }
  return { position, effects };
})();
