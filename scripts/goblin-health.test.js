// node scripts/goblin-health.test.js
'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../engine.js');
require('../miniatures.js');
const { units } = MistData;
const { create, simulate, refresh, synergy } = MistGame;
const goblins = ['saboteur', 'tinker'];
for (const id of goblins) {
  assert.equal(units[id].cost, 4);
  assert.equal(units[id].faction, 'goblin');
  for (const distant of [false,true]) {
    const mesh = MistFigures.build(id, distant);
    assert.ok(mesh.length && mesh.length % 33 === 0 && mesh.every(Number.isFinite));
  }
}
assert.equal(synergy([{ type:'tinker' }, { type:'tinker' }]).goblin.level, 0);
assert.ok(synergy(goblins.map(type => ({type}))).goblin.teamwide);
for (const level of [5,6,7,8]) {
  const state = create(5);
  state.level = level;
  state.gold = 1000;
  const seen = new Set();
  for (let i=0; i<500; i++) {
    assert.ok(refresh(state).ok);
    state.shop.forEach(id => seen.add(id));
  }
  for (const type of goblins) assert.equal(seen.has(type), level >= 6);
}

function side(id, types, star) {
  const board = Array(64).fill(null);
  types.forEach((type,i) => { board[[33,35,37,39,49,51,53,55][i]] = {type,star,id:i+1}; });
  return {id,seed:558,board};
}
const mechanics = new Set();
let damageChecks=0, distinctPatients=false, absorbed=false, lethal=false;
for (const star of [1,2,3]) {
  const a=side(0,['warden','lancer','golem','saboteur','ranger','frost','tinker','oracle'],star);
  const b=side(1,['stoneguard','sentinel','cinder','tideguard','mistbow','tinker','void','tidesage'],star);
  for (const [left,right] of [[a,b],[b,a]]) {
    const fight=simulate(left,right);
    assert.equal(fight.margin, simulate(left,right,false).margin);
    const hp=new Map(fight.frames[0].units.map(p=>[p.id,p.hp]));
    const max=new Map(hp);
    const used=new Set(), bees=new Map();
    for(const frame of fight.frames) {
      for(const e of frame.events) {
        if (e.kind==='hit') {
          const loss=e.damage-e.absorbed;
          assert.ok(loss>=0 && loss<=hp.get(e.target));
          hp.set(e.target,hp.get(e.target)-loss);
          absorbed ||= e.absorbed>0;
          lethal ||= hp.get(e.target)===0;
          damageChecks++;
        }
        if (e.kind==='heal') hp.set(e.target,hp.get(e.target)+e.amount);
        if (e.visual) mechanics.add(e.visual);
        if (e.visual==='spring') {
          assert.ok(!used.has(e.target));
          used.add(e.target);
          assert.equal(fight.frames[0].units.find(p=>p.id===e.target).spring,25);
        }
        if (e.label==='哑火') {
          assert.ok(!frame.events.some(other=>other.kind==='skill' && other.actor===e.target));
          mechanics.add('jammed');
        }
        if(e.type==='tinker' && e.kind==='skill') bees.set(e.actor,{start:frame.time, targets:[]});
        if(e.visual==='aid') {
          const bee=bees.get(e.actor);
          assert.ok(bee.targets.length<2 && frame.time-bee.start<=5);
          const heal=frame.events.find(h=>h.kind==='heal' && h.actor===e.actor && h.target===e.target);
          assert.ok(heal && hp.get(e.target)-heal.amount<=max.get(e.target)/2);
          if (bee.targets.length) {
            assert.ok(frame.time-bee.first>=1);
            distinctPatients ||= bee.targets[0]!==e.target;
          } else bee.first=frame.time;
          bee.targets.push(e.target);
        }
      }
      const current = new Map(frame.units.map(p=>[p.id,p.hp]));
      for(const [id,value] of hp) assert.equal(current.get(id)??0,value);
    }
  }
}
for(const effect of ['aid','jammed','burst','spring']) assert.ok(mechanics.has(effect),effect);
assert.ok(distinctPatients && absorbed && lethal);
console.log('通过 · 地精招募、双向实战、机关打断、机蜂转移、应急发条和',damageChecks,'次伤害的逐帧血量核对');
