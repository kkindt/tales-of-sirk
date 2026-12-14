/* Per-class outline for one boss under v5 (careful bot, plain Tier 5 kits, 2 potions, all 15 pairs): damage dealt, damage taken
   (after Armor) by source, Armor that stopped damage, healing received, deaths and the phase of death.
   Run from tools/: node v5cls.js [boss] [n per pair] [seed]   (env MGV as v5mg.js). */
'use strict';
process.env.V5 = '1';
var ARGS = process.argv.slice(2);
var path = require('path'); process.argv = [process.argv[0], path.join(__dirname, 'cli.js'), 'noop'];
global.window = global;
global.document = { getElementById: function () { return { innerHTML: '', scrollTop: 0, scrollHeight: 0 }; }, addEventListener: function () {} };
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
['data.js', 'bench.js', 'v5data.js', 'app.js'].forEach(function (f) { require(path.join(__dirname, '..', f)); });
var S = global.SIRK, A = S.actions, B = global.SIRKBENCH, APP = global.SIRKAPP;
var bid = ARGS[0] || 'mad_mage', n = +(ARGS[1] || 8), seed = +(ARGS[2] || 1);
var CL = ['Rogue', 'Warrior', 'Archer', 'Mage', 'Cleric', 'Barbarian'];
var pot = Object.keys(A).filter(function (id) { return A[id].type === 'Cons' && /Healing Potion/.test(A[id].n) && A[id].tier === 5; })[0];
function pc(cls) { var l = S.v5kit(cls, 5); return { name: cls, cls: cls, bg: cls, inv: l.concat([pot, pot]), load: l.concat([pot, pot]), mods: { hp: 0, power: 0, armor: 0, speed: 0, int: 0 }, pool: 'RRRRRYYYYYBBBBB'.split(''), bought: {} }; }
var st = {}; CL.forEach(function (c) { st[c] = { f: 0, w: 0, rounds: 0, dealt: 0, taken: 0, armor: 0, healed: 0, died: 0, diedPh: [0, 0, 0], src: {} }; });
var C = APP.state().C;
for (var i = 0; i < 6; i++) for (var j = i + 1; j < 6; j++) {
  Math.random = B.rng(seed + i * 10 + j);
  for (var k = 0; k < n; k++) {
    C.party = [pc(CL[i]), pc(CL[j])];
    var r = APP.botOne(bid, false), log = APP.lastLog() || [], card = '?', ph = 0, dead = {};
    [CL[i], CL[j]].forEach(function (c, x) { var s = st[c]; s.f++; s.rounds += r.rounds; if (r.won) s.w++; s.dealt += r.dealt[x] || 0; });
    log.forEach(function (l) {
      var t = typeof l === 'string' ? l : (l.t || l.text || l[1] || '');
      var m = /^Round \d+: ([^(]+?) \(Energy/.exec(t); if (m) card = m[1].trim();
      if (/PHASE 2|Phase 2:/.test(t)) ph = Math.max(ph, 1); if (/PHASE 3|Phase 3:/.test(t)) ph = Math.max(ph, 2);
      var h = /^\s*(Rogue|Warrior|Archer|Mage|Cleric|Barbarian) takes (\d+)(?: after (\d+) Armor)?/.exec(t);
      if (h) { var s = st[h[1]], src = /beam/i.test(t) ? 'beams' : /lava/i.test(t) ? 'lava' : card; s.taken += +h[2]; s.armor += Math.min(+(h[3] || 0), 46); s.src[src] = (s.src[src] || 0) + +h[2]; }
      var hb = /^\s*(Rogue|Warrior|Archer|Mage|Cleric|Barbarian) (?:blocks a crystal beam)/.exec(t); if (hb) { st[hb[1]].src.beams = st[hb[1]].src.beams || 0; }
      var hl = /^\s*(Rogue|Warrior|Archer|Mage|Cleric|Barbarian) heals (\d+)/.exec(t); if (hl) st[hl[1]].healed += +hl[2];
      var d = /^\s*(Rogue|Warrior|Archer|Mage|Cleric|Barbarian) is defeated/.exec(t); if (d && !dead[d[1]]) { dead[d[1]] = 1; st[d[1]].died++; st[d[1]].diedPh[r.phR ? ph : 0]++; }
    });
  }
}
console.log(bid + ' v5, careful bot, Tier 5 kits, n ' + n + '/pair, seed ' + seed + (process.env.MGV ? ', MGV' : ''));
console.log('class      win  dealt/fight dealt/round taken/fight armor-stopped healed died  died in ph1/2/3   top sources of damage taken (per fight)');
CL.forEach(function (c) {
  var s = st[c], f = s.f, top = Object.keys(s.src).sort(function (a, b) { return s.src[b] - s.src[a]; }).slice(0, 4).map(function (k) { return k + ' ' + (s.src[k] / f).toFixed(0); }).join(', ');
  console.log((c + '          ').slice(0, 10) + ' ' + (Math.round(100 * s.w / f) + '%   ').slice(0, 5) + (s.dealt / f).toFixed(0).padStart(6) + (s.dealt / s.rounds).toFixed(1).padStart(11) + (s.taken / f).toFixed(0).padStart(11) + (s.armor / f).toFixed(0).padStart(13) + (s.healed / f).toFixed(0).padStart(8) + (Math.round(100 * s.died / f) + '%').padStart(6) + '   ' + s.diedPh.map(function (x) { return Math.round(100 * x / f) + '%'; }).join(' / ').padEnd(16) + '  ' + top);
});
