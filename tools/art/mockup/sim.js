global.NF = require('./engine.js'); const makeFlow = require('./flow.js');
let wins = {}, turns = [], stuck = 0;
for (let g = 0; g < 300; g++) {
  const np = 3 + (g % 4);
  const names = ['A','B','C','D','E','F'].slice(0, np);
  const s = NF.create(names, names.map(()=>true), { seed: g + 1 });
  const q = []; let steps = 0;
  const f = makeFlow(s, { render(){}, wait(ms, fn){ q.push(fn); } });
  f.start();
  while (q.length && steps < 200000) { q.shift()(); steps++; }
  if (s.winner < 0) { stuck++; if (stuck < 3) console.log('stuck', g, np, s.phase, s.turnNo, s.players.map((p,i)=>NF.vp(s,i,true))); continue; }
  wins[np] = (wins[np]||0)+1; turns.push(s.turnNo);
  // invariants
  NF.RES.forEach(r => { let t = s.bank[r]; s.players.forEach(p => { t += p.res[r]; if (p.res[r] < 0) throw 'neg'; }); if (t !== (s.big?24:19)) throw 'bank ' + r + t; });
}
turns.sort((a,b)=>a-b);
console.log('wins', wins, 'stuck', stuck, 'median turns', turns[turns.length>>1], 'max', turns[turns.length-1]);
const s = NF.create(['a','b','c','d'],[1,1,1,1],{seed:5});
console.log('hexes', s.hexes.length, 'verts', s.verts.length, 'edges', s.edges.length, 'coast', s.coast.length);
const b = NF.create(['a','b','c','d','e','f'],[1,1,1,1,1,1],{seed:5});
console.log('big hexes', b.hexes.length, 'verts', b.verts.length, 'edges', b.edges.length, 'coast', b.coast.length, b.ports.length);
console.log(s.spiral.map(i=>s.hexes[i].num).join(','));
console.log(turns.slice(-8));
