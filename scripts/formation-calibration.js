// node scripts/formation-calibration.js [对局数] [种子]
'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../engine.js');
const g = MistGame, units = Object.values(MistData.units);
const count = Number(process.argv[2] || 600);
let seed = Number(process.argv[3] || 20261217);
assert.ok(Number.isSafeInteger(count) && count>0 && Number.isSafeInteger(seed));
const random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
function shuffle(input) {
  const a = [...input];
  for (let i=a.length-1; i>0; i--) {
    const j = Math.floor(random()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}
function fill(player, roster, stars) {
  const used = [0,0], cols = [3,4,2,5,1,6,0,7].map(x=>(x+player.id%3+7)%8);
  player.board.fill(null);
  player.level = roster.length;
  for (const i of shuffle(roster.keys())) {
    const rear = Number(roster[i].range>1);
    player.board[(rear?48:32)+cols[used[rear]++]] = {id:i+1,type:roster[i].id,star:stars[i]};
  }
}
const bin = () => ({n:0,predicted:0,wins:0});
const bins = Array.from({length:5},bin), total = bin();
let before = 0;
for (let i=0; i<count; i++) {
  const n = i%6+3, s = g.create(Math.floor(random()*2**32)), rival = g.opponent(s);
  s.round = n*2-5+Math.floor(random()*3);
  s.pairs = [];
  s.openingDraftPending = false;
  const ours = shuffle(units.filter(u=>u.cost<=n-2)).slice(0,n);
  const pools = [1,2,3,4].map(c=>shuffle(units.filter(u=>u.cost===c)));
  const theirs = ours.map(u=>pools[u.cost-1].pop());
  const stars = ours.map(()=>1+Number(n>3 && random()<(n-2)*.115));
  fill(s,ours,stars);
  fill(rival,theirs,stars);
  assert.ok(g.lockRosters(s).ok);
  before += Number(g.simulate(s,rival,false).win);
  const {winRate} = g.arrangeFormation(s);
  const repeat = g.arrangeFormation(s);
  assert.ok(!repeat.changed && repeat.winRate===winRate);
  assert.equal(g.allies(s).length,n);
  assert.equal(g.allies(rival).length,n);
  const battle = g.beginBattle(s);
  for (const row of [total,bins[Math.min(4,Math.floor(winRate/20))]]) {
    row.n++;
    row.wins += Number(battle.win);
    row.predicted += winRate;
  }
}
console.table([...bins,total].map(({n,predicted,wins},i)=>({
  预计区间: i===5?'总体':i*20+'% 起', 场次:n,
  平均预计:n?(predicted/n).toFixed(1)+'%':'—', 实际胜率:n?(100*wins/n).toFixed(1)+'%':'—',
})));
console.log('同一对手下我方未整理时胜率', (100*before/count).toFixed(1)+'%');
