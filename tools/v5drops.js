/* v5 boss drops on the curve (2026-12-06). Each drop is measured in every class's Tier 1 kit (v5bench.js rules):
   it replaces each of the kit's actions in turn and the best gain counts. The target for a Boss Tier drop at Tier T is
   the average (over classes) gain of the best single General Gear upgrade scaled to T on the linear curve: (T - 1) / 2 of the way from a
   Tier 1 line to its Tier 3 line (Tier 1.5: 25%, Tier 2.5: 75%). Defensive drops: Armor / healing a round against the
   Tier's hit (0.588 x hit, as the curve check). Run: node v5drops.js [N] [id,id,...]   (env OVD = JSON overrides) */
'use strict';
var B = require('./v5bench.js'), A = B.A, N = +(process.argv[2] || 600), only = process.argv[3] ? process.argv[3].split(',') : null;
B.set('DIE_VALUE', 0.55);
var D = {      // the v4.7 drops in bench terms (Tier 1.5: Giant Slime; Tier 2.5: Tier 1 bosses)
  goo_toss: { t: 1.5, n: 'Goo Toss', c: 'even', d: 2, ranged: 3 },
  acid_blast: { t: 1.5, n: 'Acid Blast', c: 'cd_10', d: 4 },
  knights_greatsword: { t: 2.5, n: "Knight's Greatsword", c: 'eq6', d: 6, r: 1 },
  charge: { t: 2.5, n: 'Bull Rush', c: 'eq5', mv: 3, y: 1, mvFirst: true, d: 5, r: 2 },
  sweep: { t: 2.5, n: 'Sweep', c: 'even', d: 4, r: 2, selfDmg: 1 },
  amethyst_staff: { t: 2.5, n: 'Amethyst Staff', c: 'any', d: 2, chain: true, still: 1, ranged: 4 },
  void_orb: { t: 2.5, n: 'Void Orb', c: 'sum2_8', d: 3, r: 1, arMix: 3, b: 1, ranged: 3 },
  beam: { t: 2.5, n: 'Beam', c: 'sum2_10', d: 8, r: 1, ranged: 4 },
  troll_club: { t: 2.5, n: 'Troll Club', c: 'any', d: 2, ifv: { v: 6, d: 6, r: 1 } },
  rock_toss: { t: 2.5, n: 'Rock Toss', c: 'any', d: 1, ranged: 4 },
  monks_knuckles: { t: 2.5, n: "Monk's Knuckles", c: 'any', d: 2, r: 1, mv: 1, y: 1, chain: true },
  flurry: { t: 2.5, n: 'Flurry', c: 'any', d: 3, r: 1, chain: true, grow: 1 },
  hundred_fists: { t: 2.5, n: 'Hundred Fists', c: 'doubles', d: 2, r: 1, refund: 1, repFree: true },      // v5 (user, 2026-12-07)
  hooked_dagger: { t: 2.5, n: 'Hooked Dagger', c: 'lte3', dv: 1, d: 1, r: 2, movedB: 1, movedY: 1 },
  hit_and_run: { t: 2.5, n: 'Hit and Run', c: 'odd', d: 3, r: 1, mv: 1, y: 1 },
  hand_wraps: { t: 2.5, n: 'Hand Wraps', c: 'any', mv: 2, y: 1, nx: 3, nxR: 1, selfDmg: 1 },
  bandit_boots: { t: 2.5, n: 'Bandit Boots', c: 'any', mv: 3, y: 1, nx: 2 },
  ambush: { t: 2.5, n: 'Ambush', c: 'cd_6', mv: 4, nx: 3 },
  blip: { t: 2.5, n: 'Blip', c: 'odd', mv: 3, flat: true },
  golem_fist: { t: 2.5, n: 'Golem Fist', c: 'even', d: 3, arMix: 1, b: 1 },
  // Tier 2 bosses (Tier 3.5 drops; v4.7 numbers). Linger = resolves again next round: x1.8 as in v4.7 bench.js
  storm_rod: { t: 3.5, n: 'Storm Rod', c: 'even', d: 3, times: 1.8, ranged: 4 },
  thunder_gauntlet: { t: 3.5, n: 'Thunder Gauntlet', c: 'lte3', dv: 1, d: 1, times: 1.8 },
  rolling_thunder: { t: 3.5, n: 'Rolling Thunder', c: 'any', d: 2, times: 1.8 },
  roc_talon: { t: 3.5, n: 'Roc Talon', c: 'any', d: 2, r: 2, mv: 1, y: 1 },
  wind_bow: { t: 3.5, n: 'Wind Bow', c: 'odd', d: 4, mv: 1, y: 1, ranged: 4 },
  tailwind: { t: 3.5, n: 'Tailwind', c: 'any', mv: 3, y: 1, nx: 3, nxR: 1 },
  ember_blade: { t: 3.5, n: 'Ember Blade', c: 'any', d: 2, r: 2, movedB: 3 },
  flare_wand: { t: 3.5, n: 'Flare Wand', c: 'any', d: 2, r: 1, movedB: 3, ranged: 4 },
  flame_burst: { t: 3.5, n: 'Flame Burst', c: 'any', d: 3, r: 2, ranged: 2 },
  siege_hammer: { t: 3.5, n: 'Siege Hammer', c: 'gte5', dv: 1, r: 2 },
  boulder_sling: { t: 3.5, n: 'Boulder Sling', c: 'even', d: 5, r: 1, ranged: 4 },
  shoulder_charge: { t: 3.5, n: 'Shoulder Rush', c: 'any', mv: 2, y: 1, nx: 3 },
  boar_spear: { t: 3.5, n: 'Boar Spear', c: 'even', d: 4, r: 2, ranged: 2 },
  hunting_bow: { t: 3.5, n: 'Hunting Bow', c: 'odd', d: 4, r: 1, ranged: 4 },
  tusk_charge: { t: 3.5, n: 'Tusk Rush', c: 'any', mv: 3, y: 1, mvFirst: true, d: 2, r: 1 },
  // Tier 3 bosses (Tier 4.5 drops; v4.7 numbers). 'stay' marks count as about +2; 'if the target moves' as half
  runic_blade: { t: 4.5, n: 'Runic Blade', c: 'gte5', d: 6, r: 2 },
  rune_staff: { t: 4.5, n: 'Rune Staff', c: 'doubles', d: 9, r: 2, ranged: 4 },
  rune_step: { t: 4.5, n: 'Rune Step', c: 'cd_7', mv: 3, nx: 6 },
  magma_maul: { t: 4.5, n: 'Magma Maul', c: 'eq6', d: 9, r: 15 },
  fire_bolt: { t: 4.5, n: 'Fire Bolt', c: 'cd_8', d: 7, ranged: 4 },
  molten_burst: { t: 4.5, n: 'Molten Burst', c: 'doubles', d: 11, r: 2, ranged: 2 },
  meteor_fist: { t: 4.5, n: 'Meteor Fist', c: 'lte2', d: 5, r: 10 },
  star_bow: { t: 4.5, n: 'Star Bow', c: 'sum2_10', d: 6, r: 10, ranged: 4 },
  nova: { t: 4.5, n: 'Nova', c: 'cd_12', d: 11, ranged: 2 },
  branding_iron: { t: 4.5, n: 'Branding Iron', c: 'odd', d: 7.5 },
  eruption_strike: { t: 4.5, n: 'Eruption Strike', c: 'cd_11', d: 10 },
  shard_knife: { t: 4.5, n: 'Shard Knife', c: 'lte3', d: 7, r: 1, chain: true },
  prism_lance: { t: 4.5, n: 'Prism Lance', c: 'eq6', d: 9, r: 15, ranged: 4 },
  shatterpoint: { t: 4.5, n: 'Shatterpoint', c: 'cd_8', nx: 9 }
};
var DEF = {
  gelatin_guard: { t: 1.5, n: 'Gelatin Guard', c: 'any', ar: 1, b: 1 },
  knights_plate: { t: 2.5, n: "Knight's Plate", c: 'gte5', ar: 5, b: 1, note: '+4 Health equipped' },
  troll_hide: { t: 2.5, n: 'Troll Hide', c: 'any', ar: 2, b: 1, ifv: { v: 4, ar: 6 } },
  regrowth: { t: 2.5, n: 'Regrowth', c: 'any', hl: 3, b: 1, ifv: { v: 4, hl: 6 } },
  golem_core: { t: 2.5, n: 'Golem Core', c: 'any', ar: 3, b: 1, note: '2(+B), +2 with 4+ dice in the discard: about 3' },
  bulwark: { t: 2.5, n: 'Bulwark', c: 'gte4', ar: 4, b: 1, note: '+2 Armor to each adjacent ally' },
  static_cloak: { t: 3.5, n: 'Static Cloak', c: 'any', ar: 3.6, b: 1, note: '2(+B), Linger (x1.8)' },
  feather_cloak: { t: 3.5, n: 'Feather Cloak', c: 'any', ar: 4, b: 1, note: '+ no pushes' },
  fireproof_cloak: { t: 3.5, n: 'Fireproof Cloak', c: 'any', ar: 4, b: 1, note: '+ immune to marked hexes' },
  stone_buckler: { t: 3.5, n: 'Stone Buckler', c: 'any', ar: 4, b: 1, note: '+2 Armor to each adjacent ally' },
  thick_hide: { t: 3.5, n: 'Thick Hide', c: 'any', ar: 4, b: 1, note: '3(+B) +1 per adjacent enemy: about 4' },
  warding_rune: { t: 4.5, n: 'Warding Rune', c: 'gte5', ar: 5.4, b: 1.8, note: '3(+B), Linger (x1.8)' },
  obsidian_plate: { t: 4.5, n: 'Obsidian Plate', c: 'any', ar: 3.5, b: 1, note: '1(+B) +1 per 2 discard dice (up to 4): about 3.5' },
  star_aegis: { t: 4.5, n: 'Star Aegis', c: 'lte3', ar: 4, b: 1, note: '+ no Starstruck' },
  cauterizing_sigil: { t: 4.5, n: 'Cauterizing Sigil', c: 'gte3', hl: 8.5, b: 1, note: '[?]+4(+B), range 3, target Staggered' },
  juggernaut_plate: { t: 4.5, n: 'Juggernaut Plate', c: 'odd', ar: 5, b: 1 },
  mirror_shard: { t: 4.5, n: 'Mirror Shard', c: 'gte4', ar: 4, b: 1, note: 'or an ally within 3' }
};
if (process.env.OVD) { var ov = JSON.parse(process.env.OVD); for (var k in ov) { var tgt = D[k] || DEF[k]; for (var f in ov[k]) tgt[f] = ov[k][f]; } }
var CL = Object.keys(B.KIT), CO = { n: N, active: false };
function kit(cls, swap) { return B.KIT[cls].map(function (id) { return swap && swap[id] ? swap[id] : id; }); }
var base = {}, upT3 = {};
CL.forEach(function (c) {
  base[c] = B.run(kit(c), c, CO).score; upT3[c] = 0;
  B.KIT[c].forEach(function (id) { if (!B.GEAR[3][id]) return; var nid = id + '_t3'; A[nid] = B.GEAR[3][id]; var sw = {}; sw[id] = nid; upT3[c] = Math.max(upT3[c], B.run(kit(c, sw), c, CO).score - base[c]); });
});
var UP = CL.reduce(function (t, c) { return t + upT3[c]; }, 0) / CL.length;      // one yardstick for every class: the average best Tier 3 upgrade
console.log('Average best single Tier 3 upgrade: +' + UP.toFixed(1) + '. Per class (gain over 5 rounds): ' + CL.map(function (c) { return c + ' +' + upT3[c].toFixed(1); }).join(', '));
console.log('Damage drops: ratio = best gain / target (1.00 = on the curve), per class, best three classes averaged\n');
Object.keys(D).filter(function (id) { return !only || only.indexOf(id) >= 0; }).forEach(function (id) {
  var d = D[id], frac = (d.t - 1) / 2, rs = {};
  A['drop_' + id] = d;
  CL.forEach(function (c) {
    var best = 0; B.KIT[c].forEach(function (x) { var sw = {}; sw[x] = 'drop_' + id; best = Math.max(best, B.run(kit(c, sw), c, CO).score - base[c]); });
    rs[c] = best / (UP * frac);
  });
  var srt = CL.slice().sort(function (x, y) { return rs[y] - rs[x]; }), top2 = (rs[srt[0]] + rs[srt[1]] + rs[srt[2]]) / 3;      // niche drops: the three classes it suits best
  console.log(d.n.padEnd(20) + ' T' + d.t + '  top two ' + top2.toFixed(2) + '   ' + srt.map(function (c) { return c.slice(0, 4) + ' ' + rs[c].toFixed(2); }).join('  '));
});
console.log('\nDefensive drops: Armor or healing a round (target 0.588 x the Tier hit)');
Object.keys(DEF).filter(function (id) { return !only || only.indexOf(id) >= 0; }).forEach(function (id) {
  var d = DEF[id], hit = 4.1 * (1 + (d.t - 1) * 0.125), tg = 0.588 * hit; A['drop_' + id] = d;
  var v = B.guardRun('drop_' + id, { hit: hit });
  console.log(d.n.padEnd(20) + ' T' + d.t + '  ' + v.toFixed(2) + ' a round, target ' + tg.toFixed(2) + '  (x' + (v / tg).toFixed(2) + ')' + (d.note ? '  ' + d.note : ''));
});
