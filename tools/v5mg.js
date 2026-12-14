/* The Wee Wizard (Final boss) for v5: win rates and where fights are lost, per phase. Plain Tier 5 kits (v5kit), 2 Supreme
   Healing Potions each, all 15 class pairs, careful and reckless bots.
   Run from tools/: node v5mg.js [n per pair] [seed]      env MGV='{"hp1":80,"split":24}' overrides the draft numbers (v5data.js);
   PIPS=1 adds a Smith pip on every kit action; POTS=n potions; START=2 starts the fight at phase 2 or 3 (phase check alone). */
'use strict';
process.env.V5 = '1';
var MGARGS = process.argv.slice(2);
var path = require('path'); process.argv = [process.argv[0], path.join(__dirname, 'cli.js'), 'noop'];
global.window = global;
global.document = { getElementById: function () { return { innerHTML: '', scrollTop: 0, scrollHeight: 0 }; }, addEventListener: function () {} };
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
['data.js', 'bench.js', 'v5data.js', 'app.js'].forEach(function (f) { require(path.join(__dirname, '..', f)); });
var S = global.SIRK, A = S.actions, B = global.SIRKBENCH, APP = global.SIRKAPP;
var real = MGARGS, n = +(real[0] || 8); var seed = +(real[1] || 1), pips = process.env.PIPS === '1', pots = +(process.env.POTS || 2);
var bid = 'mad_mage', bdef = S.bosses.filter(function (b) { return b.id === bid; })[0];
if (process.env.START) { var st = +process.env.START - 1; bdef.phases = bdef.phases.slice(st, process.env.ONLY ? st + 1 : 9); }
var CL = ['Rogue', 'Warrior', 'Archer', 'Mage', 'Cleric', 'Barbarian'];
var pot = Object.keys(A).filter(function (id) { return A[id].type === 'Cons' && /Healing Potion/.test(A[id].n) && A[id].tier === 5; })[0];
var C = APP.state().C;
function pc(cls) {
  var load = S.v5kit(cls, 5), p = { name: cls, cls: cls, bg: cls, inv: load.slice(), load: load.slice(), mods: { hp: 0, power: 0, armor: 0, speed: 0, int: 0 }, pool: 'RRRRRYYYYYBBBBB'.split(''), bought: {} };
  for (var q = 0; q < pots; q++) { p.inv.push(pot); p.load.push(pot); }
  if (pips) { p.pips = {}; load.forEach(function (id) { p.pips[id] = 'R'; }); }
  return p;
}
var DM = {}, KL = {};
function tally(log) { var card = '?'; log.forEach(function (l) { var t = typeof l === 'string' ? l : (l.t || l.text || l[1] || ''); var m = /^Round \d+: ([^(]+?) \(Energy/.exec(t); if (m) card = m[1].trim(); var src = /beam|Beam/.test(t) && !/Annihilation/.test(t) ? 'beams' : /lava/i.test(t) ? 'lava' : /burn|Orb/.test(t) && !/Surge/.test(t) ? card : /Surge/.test(t) ? 'Orb Surge' : /meteor|soak|blast/i.test(t) ? card + '*' : card; var h = /takes (\d+)/.exec(t); if (h && !/Wizard takes|boss|Sentry takes|rock/i.test(t)) DM[src] = (DM[src] || 0) + +h[1]; if (/is (defeated|down|knocked out)|falls|drops to 0/.test(t) && !/Wizard|Sentry/i.test(t)) KL[src] = (KL[src] || 0) + 1; }); }
var np = bdef.phases.length, tot = { c: blank(), r: blank() }, byc = {}, rows = [];
function blank() { return { f: 0, w: 0, rounds: 0, lostAt: [0, 0, 0], fd: [0, 0, 0], phR: [0, 0, 0], phRn: [0, 0, 0], hpAt: [0, 0, 0], hpAtN: [0, 0, 0] }; }
function add(t, r) {
  t.f++; if (r.won) t.w++; t.rounds += r.rounds;
  if (!r.won) t.lostAt[r.ph]++;
  if (r.fd != null) t.fd[r.fd]++;
  (r.phR || []).forEach(function (x, i) { if (x && (r.won || i < r.ph)) { t.phR[i] += x; t.phRn[i]++; } });
  (r.hpAt || []).forEach(function (x, i) { if (x != null) { t.hpAt[i] += x; t.hpAtN[i]++; } });
}
for (var i = 0; i < 6; i++) for (var j = i + 1; j < 6; j++) {
  var w = [0, 0];
  [false, true].forEach(function (reck, bi) {
    Math.random = B.rng(seed + i * 10 + j + (reck ? 1000 : 0));
    for (var k = 0; k < n; k++) { C.party = [pc(CL[i]), pc(CL[j])]; var r = APP.botOne(bid, reck); add(reck ? tot.r : tot.c, r); if (!reck && process.env.DMG) tally(APP.lastLog() || []); if (r.won) w[bi]++; }
  });
  [CL[i], CL[j]].forEach(function (c) { byc[c] = (byc[c] || 0) + w[0] / n / 5; });
  rows.push(CL[i] + '+' + CL[j] + ' ' + Math.round(100 * w[0] / n) + '/' + Math.round(100 * w[1] / n));
}
function pct(x, t) { return Math.round(100 * x / t.f) + '%'; }
var c = tot.c, r = tot.r;
console.log('Wee Wizard v5' + (process.env.MGV ? ' ' + process.env.MGV : '') + (pips ? ' +pips' : '') + (process.env.START ? ' from phase ' + process.env.START : '') + ', n ' + n + '/pair, seed ' + seed);
console.log('careful ' + pct(c.w, c) + '  reckless ' + pct(r.w, r) + '  rounds ' + (c.rounds / c.f).toFixed(1));
console.log('careful lost in phase 1/2/3: ' + c.lostAt.slice(0, np).map(function (x) { return pct(x, c); }).join(' / ') + '   first death in phase: ' + c.fd.slice(0, np).map(function (x) { return pct(x, c); }).join(' / '));
console.log('careful rounds per phase (cleared): ' + c.phR.slice(0, np).map(function (x, i) { return c.phRn[i] ? (x / c.phRn[i]).toFixed(1) : '-'; }).join(' / ') + '   party Health entering phase 2/3: ' + c.hpAt.slice(1, np).map(function (x, i) { return c.hpAtN[i + 1] ? Math.round(100 * x / c.hpAtN[i + 1]) + '%' : '-'; }).join(' / '));
console.log('reckless lost in phase 1/2/3: ' + r.lostAt.slice(0, np).map(function (x) { return pct(x, r); }).join(' / '));
console.log('by class: ' + CL.map(function (k) { return k + ' ' + Math.round(100 * byc[k]) + '%'; }).join(', '));
if (process.env.ROWS) console.log(rows.join('  '));
if (process.env.DMG) { var tf = tot.c.f; console.log('careful damage to heroes per fight by source: ' + Object.keys(DM).sort(function (a, b) { return DM[b] - DM[a]; }).map(function (k) { return k + ' ' + (DM[k] / tf).toFixed(1); }).join(', ')); console.log('deaths by source: ' + JSON.stringify(KL)); }
