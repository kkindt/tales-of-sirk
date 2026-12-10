/* v5 class drops (2026-12-10): the old fourth Skills, Tier 5 versions only (Rulebook 6.7), measured in the v5 damage test.
   They drop from Tier 4-5 bosses for the hero's class and the General Store's Tier 5 roll sells them.
   (a) Drop test: in the class's own Tier 1 kit, replacing its best-to-lose action (v5drops.js yardstick):
       ratio = gain / ((5 - 1) / 2 x the average best single Tier 3 upgrade). 1.00 = on the curve for a Tier 5 item.
   (b) Tier 5 kit: added as the fifth action of the class's Tier 5 kit, against the class's best on-curve Tier 5.5 Boss Tier
       drop (the built Tier 4 drops) added the same way, scaled to Tier 5 (x 2 / 2.25). 1.00 = on the curve.
   Actives off in both, as every drop test. Rally Cry's ally Energy is worth ALLY_E: what +1 Energy every round adds to an
   average kit of the same Tier, per round.  Run: node v5classdrops.js [N] [id,id]   (env OV2 = JSON overrides of the drops)  */
'use strict';
var B = require('./v5bench.js'), A = B.A, N = +(process.argv[2] || 400), only = process.argv[3] ? process.argv[3].split(',') : null;
B.set('DIE_VALUE', 0.55);
var CDROP = {
  slice_and_dice: { cls: 'Rogue', n: 'Slice and Dice', c: 'any', pre: 'split', text: '[Any], no Energy, once a round: the die becomes two dice that sum to it (a [1] becomes two 1s).' },
  rally_cry: { cls: 'Warrior', n: 'Rally Cry', c: 'pair7', pre: 'rally', text: '[Pair 7], no Energy: an ally within 3 gains 1 Energy this round.' },
  steady_aim: { cls: 'Archer', n: 'Steady Aim', c: 'cd_6', pre: 'six', need: 6, text: '[6!]: add a [6] to your hand; the action it pays costs no Energy.' },
  equilibrium: { cls: 'Mage', n: 'Equilibrium', c: 'any', pre: 'adjust', by: 2, text: '[Any], no Energy, once a round: raise or lower a die by 2; it stays in your hand.' },
  divine_focus: { cls: 'Cleric', n: 'Divine Focus', c: 'cd_7', pre: 'focus', need: 7, mult: 3, text: '[7!]: your next action this round has triple effect, bonuses included.' },
  rage: { cls: 'Barbarian', n: 'Rage', c: 'any', pre: 'reroll', times: 2, self: 1, text: '[Any], no Energy, twice a round: reroll a die, take 1 damage.' }
};
if (process.env.OV2) { var ov = JSON.parse(process.env.OV2); for (var k in ov) { CDROP[k] = CDROP[k] || {}; for (var f in ov[k]) CDROP[k][f] = ov[k][f]; } }
var REF = {      // the built Tier 4 boss drops (Tier 5.5) in bench terms
  shadow_pair: { n: 'Shadow Pair', c: 'doubles', d: 4, r: 4, rearMul: 2 }, backstab: { n: 'Backstab', c: 'lte3', d: 2, r: 4, rearMul: 3 },
  low_blow: { n: 'Low Blow', c: 'lte2', d: 5, r: 4, e: 0 }, arcane_surge: { n: 'Arcane Surge', c: 'sum15', d: 8, r: 4, ranged: 4 },
  long_draw: { n: 'Long Draw', c: 'eq6', d: 3, r: 4, ranged: 5, perHex: 3 }, sweeping_arc: { n: 'Sweeping Arc', c: 'gte4', d: 4, r: 4 },
  earthsplitter: { n: 'Earthsplitter', c: 'diff3', dump: 4, r: 4 }
};
for (var r in REF) A['ref_' + r] = REF[r];
var CL = Object.keys(B.KIT), CO = { n: N, active: false };
function kit(cls, swap) { return B.KIT[cls].map(function (id) { return swap && swap[id] ? swap[id] : id; }); }
/* yardstick (a): average best single Tier 3 upgrade in the Tier 1 kits */
var base1 = {}, UP = 0;
CL.forEach(function (c) {
  base1[c] = B.run(kit(c), c, CO).score; var up = 0;
  B.KIT[c].forEach(function (id) { if (!B.GEAR[3][id]) return; var nid = id + '_t3'; A[nid] = B.GEAR[3][id]; var sw = {}; sw[id] = nid; up = Math.max(up, B.run(kit(c, sw), c, CO).score - base1[c]); });
  UP += up / CL.length;
});
/* ally Energy, per round, at Tiers 1 and 5 */
function allyE(tier) { var t = 0; CL.forEach(function (c) { var ids = B.kitIds(c, tier); t += (B.run(ids, c, { n: N, active: false, bonusEn: 1 }).score - B.run(ids, c, CO).score) / 5 / CL.length; }); return t; }
var AE1 = allyE(1), AE5 = allyE(5);
console.log('Yardstick: average best Tier 3 upgrade +' + UP.toFixed(1) + ' over 5 rounds, so a Tier 5 drop should add +' + (2 * UP).toFixed(1) + '. Ally +1 Energy: ' + AE1.toFixed(2) + ' a round (Tier 1 kits), ' + AE5.toFixed(2) + ' (Tier 5).\n');
var out = [];
Object.keys(CDROP).filter(function (id) { return !only || only.indexOf(id) >= 0; }).forEach(function (id) {
  var d = CDROP[id], c = d.cls, did = 'cd_' + id; A[did] = d;
  /* (a) */
  B.set('ALLY_E', AE1);
  var bestA = 0, swapped = '';
  B.KIT[c].forEach(function (x) { var sw = {}; sw[x] = did; var g = B.run(kit(c, sw), c, CO).score - base1[c]; if (g > bestA) { bestA = g; swapped = A[x].n; } });
  var addA = B.run(kit(c).concat([did]), c, CO), useA = (addA.uses[did] || 0);
  /* (b) */
  B.set('ALLY_E', AE5);
  var k5 = B.kitIds(c, 5), b5 = B.run(k5, c, CO).score, w = B.run(k5.concat([did]), c, CO), g5 = w.score - b5, ref = 0, refN = '';
  for (var rr in REF) { var g = B.run(k5.concat(['ref_' + rr]), c, CO).score - b5; if (g > ref) { ref = g; refN = REF[rr].n; } }
  var tgt5 = ref * 2 / 2.25;
  console.log(d.n.padEnd(15) + c.padEnd(10) + ' (a) Tier 1 kit: +' + bestA.toFixed(1) + ' (for ' + swapped + '), ratio ' + (bestA / (2 * UP)).toFixed(2) +
    '   (b) Tier 5 kit, 5th slot: +' + g5.toFixed(1) + ' vs ' + refN + ' +' + ref.toFixed(1) + ', ratio ' + (g5 / tgt5).toFixed(2) + '   used ' + (w.uses[did] || 0).toFixed(2) + ' a round');
  out.push({ id: id, cls: c, a: +(bestA / (2 * UP)).toFixed(2), b: +(g5 / tgt5).toFixed(2), gA: +bestA.toFixed(1), g5: +g5.toFixed(1), ref: refN, refG: +ref.toFixed(1), use: +(w.uses[did] || 0).toFixed(2), useT1: +useA.toFixed(2) });
});
require('fs').writeFileSync(process.env.OUTF || '/tmp/classdrops.json', JSON.stringify({ UP: UP, AE1: AE1, AE5: AE5, out: out }, null, 1));
