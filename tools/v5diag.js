/* Which boss cards deal the damage, and which kill (v5 bots). Run: V5=1 node tools/v5diag.js <boss> [n] [gear] [Class,Class ...pairs]
   Uses the careful bot, all 15 class pairs unless pairs are given. */
'use strict';
process.env.V5 = '1';
var path = require('path'); process.argv = [process.argv[0], path.join(__dirname, 'cli.js'), 'noop'];
global.window = global;
global.document = { getElementById: function () { return { innerHTML: '', scrollTop: 0, scrollHeight: 0 }; }, addEventListener: function () {} };
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
['data.js', 'bench.js', 'v5data.js', 'app.js'].forEach(function (f) { require(path.join(__dirname, '..', f)); });
var S = global.SIRK, A = S.actions, B = global.SIRKBENCH, APP = global.SIRKAPP, a = process.argv.slice(2);
var args = process.env.DIAG ? process.env.DIAG.split(' ') : [];
var bid = args[0], n = +(args[1] || 6), gear = +(args[2] || 3), pips = process.env.PIPS !== '0', pots = +(process.env.POTS || 2);
var CL = ['Rogue', 'Warrior', 'Archer', 'Mage', 'Cleric', 'Barbarian'], pairs = [];
for (var i = 0; i < 6; i++) for (var j = i + 1; j < 6; j++) pairs.push([CL[i], CL[j]]);
var C = APP.state().C, dmg = {}, kills = {}, wins = 0, fights = 0;
pairs.forEach(function (p) {
  for (var k = 0; k < n; k++) {
    C.party = p.map(function (cls) {
      var load = S.v5kit(cls, gear), pc = { name: cls, cls: cls, bg: cls, inv: load.slice(), load: load.slice(), mods: { hp: 0, power: 0, armor: 0, speed: 0, int: 0 }, pool: 'RRRRRYYYYYBBBBB'.split(''), bought: {} };
      var pt = { 1: 'lesser', 3: 'greater', 5: 'supreme' }; var pot = Object.keys(A).filter(function (id) { return A[id].type === 'Cons' && /Healing Potion/.test(A[id].n) && A[id].tier === Math.min(5, S.bosses.filter(function (b) { return b.id === bid; })[0].tier); })[0];
      if (pot && pots) { for (var q = 0; q < pots; q++) pc.inv.push(pot); pc.load.push(pot); }
      if (pips) { pc.pips = {}; load.forEach(function (id) { pc.pips[id] = 'R'; }); }
      return pc;
    });
    var r = APP.bot(bid, 1, false); fights++; if (r.win > 0) wins++;
    var log = APP.lastLog() || [], card = '?';
    log.forEach(function (l) {
      var t = typeof l === 'string' ? l : (l.t || l.text || l[1] || '');
      var m = /^Round \d+: ([^(]+?) \(Energy/.exec(t); if (m) card = m[1].trim();
      var h = /takes (\d+)/.exec(t); if (h && !/Ember|boss|Boss/.test(t)) dmg[card] = (dmg[card] || 0) + +h[1];
      if (/is (defeated|down|knocked out)|falls|drops to 0/.test(t) && !/boss/i.test(t)) kills[card] = (kills[card] || 0) + 1;
    });
  }
});
console.log(bid + ': careful ' + Math.round(100 * wins / fights) + '% of ' + fights);
console.log('Damage to heroes by card (all fights):', JSON.stringify(dmg));
console.log('Hero deaths by card:', JSON.stringify(kills));
