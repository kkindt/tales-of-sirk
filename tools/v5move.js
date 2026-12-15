/* Where each class's Energy goes in bot fights (careful bot, plain Tier 5 kits, 2 potions, all 15 pairs), and why it moves.
   Every move is put in one bucket: reach (starts away from the boss, ends next to it), dodge (forecast threat drops), rear (ends in
   the boss's rear from outside it), passive only (next to the boss before and after, no dodge, no rear gained), or other.
   Run from tools/: node v5move.js <boss> [n per pair] [seed]   (2026-12-15) */
'use strict';
process.env.V5 = '1';
var ARGS = process.argv.slice(2), path = require('path'); process.argv = [process.argv[0], path.join(__dirname, 'cli.js'), 'noop'];
global.window = global;
global.document = { getElementById: function () { return { innerHTML: '', scrollTop: 0, scrollHeight: 0 }; }, addEventListener: function () {} };
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
['data.js', 'bench.js', 'v5data.js', 'app.js'].forEach(function (f) { require(path.join(__dirname, '..', f)); });
var S = global.SIRK, A = S.actions, B = global.SIRKBENCH, APP = global.SIRKAPP;
var bid = ARGS[0] || 'peak_tyrant', n = +(ARGS[1] || 6), seed = +(ARGS[2] || 1);
var CL = ['Rogue', 'Warrior', 'Archer', 'Mage', 'Cleric', 'Barbarian'];
var pot = Object.keys(A).filter(function (id) { return A[id].type === 'Cons' && /Healing Potion/.test(A[id].n) && A[id].tier === 5; })[0];
function pc(c) { var l = S.v5kit(c, 5); return { name: c, cls: c, bg: c, inv: l.concat([pot, pot]), load: l.concat([pot, pot]), mods: { hp: 0, power: 0, armor: 0, speed: 0, int: 0 }, pool: 'RRRRRYYYYYBBBBB'.split(''), bought: {} }; }
var st = {}; CL.forEach(function (c) { st[c] = { rounds: 0, e: 0, act: {}, mv: { reach: 0, dodge: 0, rear: 0, passive: 0, other: 0 }, mvE: { reach: 0, dodge: 0, rear: 0, passive: 0, other: 0 }, hexes: 0 }; });
var C = APP.state().C;
for (var i = 0; i < 6; i++) for (var j = i + 1; j < 6; j++) {
  Math.random = B.rng(seed + i * 10 + j);
  for (var k = 0; k < n; k++) {
    var T = []; APP.trace(T); C.party = [pc(CL[i]), pc(CL[j])]; var r = APP.botOne(bid, false); APP.trace(null);
    var alive = {}; T.forEach(function (x) { alive[x.ci + ':' + x.round] = 1; });
    Object.keys(alive).forEach(function (key) { st[[CL[i], CL[j]][+key.split(':')[0]]].rounds++; });
    var last = {};
    T.forEach(function (x) {
      var s = st[x.cls];
      if (x.k === 'use') { s.e += x.e; var nm = A[x.aid].n; s.act[nm] = s.act[nm] || { uses: 0, e: 0 }; s.act[nm].uses++; s.act[nm].e += x.e; last[x.ci] = x; return; }
      var u = last[x.ci] && last[x.ci].round === x.round ? last[x.ci] : null, why;
      if (!x.adjB && x.adjA) why = 'reach'; else if (x.thA < x.thB - 0.5) why = 'dodge'; else if (x.rearA && !x.rearB) why = 'rear'; else if (x.adjB && x.adjA) why = 'passive'; else why = 'other';
      s.mv[why]++; s.hexes += x.d;
      if (u && A[u.aid].n === 'Fleet Boots') s.mvE[why] += u.e;      // Energy spent on a pure move (Fleet Boots); Twin Fangs moves come with a hit
    });
  }
}
console.log(bid + ' v5, careful bot, Tier 5 kits, n ' + n + '/pair, seed ' + seed);
CL.forEach(function (c) {
  var s = st[c], R = s.rounds || 1, mvT = Object.keys(s.mv).reduce(function (a, b) { return a + s.mv[b]; }, 0) || 1;
  console.log('\n' + c + ': ' + (s.e / R).toFixed(2) + ' Energy a round over ' + R + ' hero-rounds; ' + (mvT / R).toFixed(2) + ' moves a round (' + (s.hexes / R).toFixed(2) + ' hexes)');
  console.log('  Energy a round by action: ' + Object.keys(s.act).sort(function (a, b) { return s.act[b].e - s.act[a].e; }).map(function (a) { return a + ' ' + (s.act[a].e / R).toFixed(2); }).join(', '));
  console.log('  why it moved: ' + Object.keys(s.mv).map(function (w) { return w + ' ' + Math.round(100 * s.mv[w] / mvT) + '%'; }).join(', '));
  console.log('  Fleet Boots Energy a round by why: ' + Object.keys(s.mvE).map(function (w) { return w + ' ' + (s.mvE[w] / R).toFixed(2); }).join(', '));
});
