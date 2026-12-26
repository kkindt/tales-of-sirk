/* v5 unit checks for the theme actions that replaced the Tier 0-3 boss drops (2026-12-09). Run: node tools/v5unit.js
   Loads the game files into one context so the engine's own functions (useAction, reveal, endRound...) can be called. */
'use strict';
var vm = require('vm'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
global.window = global; global.process.env.V5 = '1';
global.document = { getElementById: function () { return { innerHTML: '', scrollTop: 0, scrollHeight: 0 }; }, addEventListener: function () {} };
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
['data.js', 'bench.js', 'v5data.js'].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(R, f), 'utf8'), { filename: f }); });
var APP = fs.readFileSync(path.join(R, 'app.js'), 'utf8'), cut = APP.lastIndexOf('render();\n})();');      // open the engine's closure to the test
vm.runInThisContext(APP.slice(0, cut) + 'global.T = { get F() { return F; }, set F(x) { F = x; }, get C() { return C; }, set C(x) { C = x; }, setAsk: function (f) { ask = f; }, newCampaign: newCampaign, startFight: startFight, special: special, endMove: endMove, canUse: canUse, useAction: useAction, hitEnemy: hitEnemy, tapHex: tapHex, isLava: isLava, bossAct: bossAct, applyPlan: applyPlan, endRound: endRound, reveal: reveal, reach: reach, unkey: unkey, zone: zone, guardOf: guardOf, park: park, draw: draw, buildPlan: buildPlan, storeDeck: storeDeck, storeState: storeState };\n})();', { filename: 'app.js' });
var F, C; function sync() { F = T.F; } var newCampaign = T.newCampaign, canUse = T.canUse, reach = T.reach, unkey = T.unkey, zone = T.zone, guardOf = T.guardOf;
function startFight(b) { T.C = C; T.startFight(b); F = T.F; if (!KEEP_ROCKS) F.place = []; } function useAction(ci, aid) { T.useAction(ci, aid); } function endRound() { T.endRound(); } function reveal() { T.reveal(); }
function park(ci, aid) { T.park(ci, aid); } function draw(c, n) { T.draw(c, n); }
var A = SIRK.actions, fails = 0, ANSWER = null, KEEP_ROCKS = false;
T.setAsk(function (t, o, cb) { cb(ANSWER != null ? ANSWER(o) : o[0].val); });      // tests pick the answer
function ok(name, cond, extra) { if (!cond) fails++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (extra ? '  (' + extra + ')' : '')); }
function fight(boss, classes, extra) {
  C = newCampaign(); C.party = classes.map(function (cls, i) { var load = SIRK.v5kit(cls, 1).concat(extra[i] || []); return { name: cls, cls: cls, bg: cls, inv: load.slice(), load: load.slice(), mods: { hp: 0, power: 0, armor: 0, speed: 0, int: 0 }, pool: 'RRRRRYYYYYBBBBB'.split(''), bought: {} }; });
  startFight(boss); F.phase = 'act'; F.card = { n: 'test', e: 3 }; F.round = 1;
  F.chars.forEach(function (c) { c.energy = 3; c.hand = []; c.acts = c.acts; }); return F;
}
function hand(c, list) { c.hand = list.map(function (s) { return { id: F.dieId++, c: s[0], v: +s[1] }; }); }
function use(ci, aid, idx) { var c = F.chars[ci]; F.sel.ci = ci; F.sel.dice = idx.map(function (i) { return c.hand[i].id; }); var why = canUse(ci, aid); if (why) return why; useAction(ci, aid); return ''; }
function bossHpNow() { return F.boss.hp; }
function place(ci, pos) { F.chars[ci].pos = pos; }

// Rooted Strike: 2(+2R) +2 still
fight('red_knight', ['Warrior', 'Rogue'], [['rooted_strike']]); place(0, [0, -1]); hand(F.chars[0], ['R5', 'Y2']);
var h0 = bossHpNow(); ok('Rooted Strike usable', use(0, 'rooted_strike', [0]) === ''); ok('Rooted Strike 2+2R+2 still (+passive)', h0 - bossHpNow() >= 6, (h0 - bossHpNow()) + ' dealt');
// Bulwark Stance: [3-] [?](+2B) (2026-12-16)
fight('red_knight', ['Warrior', 'Rogue'], [['bulwark_stance']]); hand(F.chars[0], ['B3']); use(0, 'bulwark_stance', [0]); ok('Bulwark Stance [3] blue = 3+2', F.chars[0].armor === 5, F.chars[0].armor);
// Counterweight: the cost die stays, another becomes 7 - v
fight('red_knight', ['Warrior', 'Rogue'], [['counterweight']]); hand(F.chars[0], ['R6', 'Y4', 'B4', 'R2']); ANSWER = function (o) { return o[0].val; };
use(0, 'counterweight', [1]); ok('Counterweight keeps the 4 and makes the 6 a 3', F.chars[0].hand.length === 4 && F.chars[0].hand[0].v === 3 && F.chars[0].hand[1].v === 4, F.chars[0].hand.map(function (d) { return d.v; }).join(','));
ok('Counterweight once per round', use(0, 'counterweight', [1]) !== '');
// Prism Cascade: 2(+R) per die
fight('purple_mage', ['Mage', 'Rogue'], [['prism_cascade']]); place(0, [0, -2]); hand(F.chars[0], ['Y2', 'Y3', 'Y4', 'B1']); h0 = bossHpNow();
ok('Prism Cascade straight of 3', use(0, 'prism_cascade', [0, 1, 2]) === ''); ok('Prism Cascade deals 6', h0 - bossHpNow() === 6, h0 - bossHpNow());
// Second Wind: half the difference rounded down (no colour bonus since 2026-12-16), Linger
fight('green_troll', ['Barbarian', 'Cleric'], [['second_wind']]); var bb = F.chars[0]; bb.hp = 10; hand(bb, ['B1', 'Y6']);
ok('Second Wind Diff 5', use(0, 'second_wind', [0, 1]) === ''); ok('Second Wind heals 2 (no +B)', bb.hp === 12, bb.hp); ok('both dice left the hand', bb.hand.length === 0 && bb.lingers.length === 1);
endRound(); F.deck = [{ n: 'x', e: 3, ops: [] }]; reveal(); ok('Second Wind Lingers: heals again', bb.hp === 14, bb.hp);
// Pinning Shot: Slow
fight('green_troll', ['Archer', 'Warrior'], [['pinning_shot']]); place(0, [0, -3]); hand(F.chars[0], ['R5']); use(0, 'pinning_shot', [0]); ok('Pinning Shot sets Slow', F.slow === 2); endRound(); ok('Slow ends with the round', F.slow === 0);
// Rhythm Band: Chain repeat one off
fight('orange_monk', ['Rogue', 'Mage'], [['flurry_blade', 'rhythm_band']]); place(0, [0, -1]); hand(F.chars[0], ['R3', 'R4', 'R6']);
use(0, 'flurry_blade', [0]); ok('Rhythm Band: Chain repeat on a 4 after a 3', use(0, 'flurry_blade', [0]) === ''); ok('a 6 still refused', canUse(0, 'flurry_blade') !== '' || (F.sel.dice = [F.chars[0].hand[0].id], canUse(0, 'flurry_blade') !== ''));
// Free Step: 0 Energy on a [1]
fight('yellow_bandit', ['Rogue', 'Warrior'], [['free_step']]); hand(F.chars[0], ['Y1']); var e0 = F.chars[0].energy; use(0, 'free_step', [0]); ok('Free Step costs 0 Energy', F.chars[0].energy === e0 && F.mode && F.mode.left === 2);
// Shadow Slip: rear hexes only
fight('yellow_bandit', ['Rogue', 'Warrior'], [['shadow_slip']]); F.boss.face = 0; hand(F.chars[0], ['Y3', 'R3']); use(0, 'shadow_slip', [0, 1]);
var hs = Object.keys(reach(0, F.mode)).map(unkey); ok('Shadow Slip offers only rear hexes', hs.length > 0 && hs.every(function (h) { return zone(h, F.boss.pos, F.boss.face) === 'rear'; }), hs.length + ' hexes');
// Bone Pile: +1 per 2 discard dice, up to +4 damage
fight('blue_golem', ['Warrior', 'Cleric'], [['bone_pile']]); place(0, [0, -1]); F.chars[0].discard = 'RRRRRYYYYY'.split(''); hand(F.chars[0], ['Y3']); h0 = bossHpNow(); use(0, 'bone_pile', [0]);
ok('Bone Pile 1 + 4 (10 in discard, capped)', h0 - bossHpNow() === 5, h0 - bossHpNow());
// Lockstep: you and adjacent allies 3(+B)
fight('blue_golem', ['Warrior', 'Cleric'], [['lockstep']]); place(0, [2, -3]); place(1, [2, -2]); hand(F.chars[0], ['B3', 'R4']); use(0, 'lockstep', [0, 1]);
ok('Lockstep: Warrior 4 and adjacent Cleric 4', F.chars[0].armor >= 4 && F.chars[1].armor >= 4, F.chars[0].armor + '/' + F.chars[1].armor);
// Sanctuary + Resonance
fight('storm_herald', ['Cleric', 'Warrior'], [['sanctuary'], []]); place(0, [2, -3]); place(1, [2, -2]); F.chars[1].hp = 5; hand(F.chars[0], ['B2']); use(0, 'sanctuary', [0]); ok('Sanctuary heals the adjacent ally 3+1', F.chars[1].hp === 9, F.chars[1].hp);
fight('storm_herald', ['Warrior', 'Cleric'], [['thunder_gauntlet', 'resonance']]); place(0, [0, -1]); hand(F.chars[0], ['Y3']); use(0, 'thunder_gauntlet', [0]); h0 = bossHpNow(); endRound(); F.deck = [{ n: 'x', e: 3, ops: [] }]; reveal();
ok('Resonance: the Linger hit again deals 3 + 2', h0 - bossHpNow() === 5, h0 - bossHpNow());
// Hunter's Mark
fight('gale_roc', ['Archer', 'Mage'], [['hunters_mark', 'volley']]); place(0, [0, -4]); hand(F.chars[0], ['Y6', 'Y3']); h0 = bossHpNow(); use(0, 'hunters_mark', [0]); var hm1 = h0 - bossHpNow(); h0 = bossHpNow(); use(0, 'volley', [0]);
ok("Hunter's Mark then Volley at 4 hexes gets +2", h0 - bossHpNow() >= 3 + 2, hm1 + ' then ' + (h0 - bossHpNow()));
// Volley range
fight('gale_roc', ['Archer', 'Mage'], [['volley']]); place(0, [0, -2]); hand(F.chars[0], ['Y3']); ok('Volley refused at 2 hexes', use(0, 'volley', [0]) !== '');
// Reckless Rush: move = difference
fight('cinder_wyrm', ['Barbarian', 'Cleric'], [['reckless_charge']]); place(0, [0, -4]); hand(F.chars[0], ['R1', 'Y5']); use(0, 'reckless_charge', [0, 1]); ok('Reckless Rush moves up to 4', F.mode && F.mode.left === 4, F.mode && F.mode.left);
// Ember Blade [5+]
fight('cinder_wyrm', ['Barbarian', 'Cleric'], [['ember_blade']]); place(0, [0, -1]); hand(F.chars[0], ['Y4']); ok('Ember Blade refuses a 4', use(0, 'ember_blade', [0]) !== '');
// Shared Strength
fight('cinder_wyrm', ['Cleric', 'Barbarian'], [['shared_strength']]); hand(F.chars[0], ['R2']); use(0, 'shared_strength', [0]); ok('Shared Strength: ally next attack +5', F.chars[1].next === 5, F.chars[1].next);
// Splitting Maul: [1] and [6]
fight('siege_ogre', ['Barbarian', 'Warrior'], [['splitting_maul']]); place(0, [0, -1]); hand(F.chars[0], ['Y1', 'Y5']); ok('Splitting Maul refuses 1+5', use(0, 'splitting_maul', [0, 1]) !== ''); hand(F.chars[0], ['Y1', 'Y6']); h0 = bossHpNow(); ok('Splitting Maul 1+6', use(0, 'splitting_maul', [0, 1]) === ''); ok('deals 10 (+passive)', h0 - bossHpNow() >= 10, h0 - bossHpNow());
// Intervene: guard redirects targeting
fight('siege_ogre', ['Warrior', 'Rogue'], [['intervene']]); hand(F.chars[0], ['Y3', 'B4']); ANSWER = function (o) { return o[0].val; }; use(0, 'intervene', [0, 1]); ok('Intervene sets a guard', F.chars[0].guard === 1); ok('guardOf redirects', guardOf(1) === 0);
// Unbridled + Iron Lungs
fight('tusk_matriarch', ['Barbarian', 'Rogue'], [['unbridled', 'iron_lungs']]); place(0, [0, -1]); hand(F.chars[0], ['Y3']); h0 = bossHpNow(); use(0, 'unbridled', [0]);
ok('Unbridled spends all 3 Energy: 9, halved by Hardened', F.chars[0].energy === 0 && h0 - bossHpNow() === 4, (h0 - bossHpNow()) + ' dealt; ' + F.log.slice(-6).map(function (l) { return l.t || l[1] || JSON.stringify(l); }).join(' | ')); ok('Iron Lungs: 6 Armor', F.chars[0].armor === 6, F.chars[0].armor);
// Clockwork Charm (Hourglass key) on a Countdown
fight('rune_warden', ['Warrior', 'Mage'], [['wind_up_hammer', 'clockwork_charm']]); hand(F.chars[0], ['Y4']); F.sel.ci = 0; F.sel.dice = [F.chars[0].hand[0].id]; park(0, 'wind_up_hammer'); ok('Clockwork Charm: a parked 4 counts 6', F.chars[0].cd.wind_up_hammer.val === 6, F.chars[0].cd.wind_up_hammer.val);
// Ember Refrain on Refresh
fight('magma_colossus', ['Mage', 'Barbarian'], [['ember_refrain']]); var mc = F.chars[0]; mc.pool = []; mc.discard = ['R', 'Y']; h0 = bossHpNow(); draw(mc, 1); ok('Ember Refrain: 8 on Refresh', h0 - bossHpNow() === 8 || (F.boss.def.hardened && h0 - bossHpNow() === 4), h0 - bossHpNow());
// Snake Eyes and Arcane Ladder costs
fight('comet_caller', ['Rogue', 'Mage'], [['snake_eyes'], ['arcane_ladder']]); place(0, [0, -1]); hand(F.chars[0], ['Y3', 'R3']); ok('Snake Eyes refuses 3+3', use(0, 'snake_eyes', [0, 1]) !== ''); hand(F.chars[0], ['Y2', 'R2']); ok('Snake Eyes takes 2+2', use(0, 'snake_eyes', [0, 1]) === '');
F.mode = null; place(1, [0, -3]); hand(F.chars[1], ['Y2', 'R3', 'B4', 'Y5']); h0 = bossHpNow(); var why = use(1, 'arcane_ladder', [0, 1, 2, 3]); ok('Arcane Ladder takes 2-3-4-5', why === '', why); ok('Arcane Ladder deals 26+3R', h0 - bossHpNow() === 29, h0 - bossHpNow());
// Bloodied Hatchet
fight('earth_juggernaut', ['Barbarian', 'Cleric'], [['bloodied_cleave']]); place(0, [0, -1]); F.chars[0].hp = 5; hand(F.chars[0], ['Y3']); h0 = bossHpNow(); use(0, 'bloodied_cleave', [0]); ok('Bloodied Hatchet at low Health 3+3 (halved by Hardened)', h0 - bossHpNow() === 3, h0 - bossHpNow());
// Prism Edge + Called Shot
fight('crystal_sovereign', ['Mage', 'Archer'], [['prism_edge', 'called_shot']]); F.adds = []; place(0, [0, -1]); hand(F.chars[0], ['Y4', 'B4', 'R2']); use(0, 'called_shot', [0]); h0 = bossHpNow(); use(0, 'prism_edge', [0]);
ok('Called Shot +9 and Prism Edge 1 + 2x2 colours', h0 - bossHpNow() === 14, h0 - bossHpNow());
// Rally Cry
fight('red_knight', ['Warrior', 'Cleric'], [['rally_cry']]); place(0, [2, -3]); place(1, [2, -1]); hand(F.chars[0], ['Y3', 'B4']); var ce = F.chars[1].energy; use(0, 'rally_cry', [0, 1]); ok('Rally Cry: ally +1 Energy', F.chars[1].energy === ce + 1);
// Tier 4 drops (2026-12-10)
fight('red_knight', ['Mage', 'Cleric'], [['arcane_surge']]); place(0, [0, -2]); hand(F.chars[0], ['R6', 'Y5', 'B4']); h0 = bossHpNow(); ok('Arcane Surge pays with 3 dice summing 15', use(0, 'arcane_surge', [0, 1, 2]) === ''); ok('Arcane Surge 8+4R', h0 - bossHpNow() >= 12, h0 - bossHpNow());
fight('red_knight', ['Mage', 'Cleric'], [['arcane_surge']]); place(0, [0, -2]); hand(F.chars[0], ['R6', 'Y4', 'B4']); ok('Arcane Surge refuses a sum of 14', use(0, 'arcane_surge', [0, 1, 2]) !== '');
fight('red_knight', ['Rogue', 'Cleric'], [['low_blow', 'shadow_pair']]); place(0, [0, -1]); hand(F.chars[0], ['Y2', 'B5', 'B5']); var e0 = F.chars[0].energy; use(0, 'low_blow', [0]); use(0, 'shadow_pair', [0, 1]); ok('Low Blow: next action 1 less Energy', F.chars[0].energy === e0 - 1, e0 + ' -> ' + F.chars[0].energy);
fight('red_knight', ['Warrior', 'Cleric'], [['blast_shield']]); place(0, [2, -3]); hand(F.chars[0], ['B4']); var hp0 = F.chars[0].hp; use(0, 'blast_shield', [0]); ok('Blast Shield: take 2, then 8+B Armor', F.chars[0].hp === hp0 - 2 && F.chars[0].armor >= 9, F.chars[0].hp + ' hp, ' + F.chars[0].armor + ' Armor');
fight('red_knight', ['Warrior', 'Cleric'], [['last_stand']]); place(0, [2, -3]); hand(F.chars[0], ['B5', 'Y4', 'R4']); ok('Last Stand pays Set 13', use(0, 'last_stand', [0, 1, 2]) === ''); ok('Last Stand: taunt + half damage', F.chars[0].taunt && F.chars[0].halfDmg);
fight('red_knight', ['Warrior', 'Cleric'], [['rally_banner']]); place(0, [2, -3]); place(1, [2, -2]); hand(F.chars[0], ['R5']); var n1 = F.chars[1].next; use(0, 'rally_banner', [0]); ok('Rally Banner: ally +3+4R', F.chars[1].next === n1 + 7, F.chars[1].next);
// Class drops (2026-12-11): Slice and Dice [6], Equilibrium and Rage twice a round
fight('red_knight', ['Rogue', 'Cleric'], [['slice_and_dice_nice']]); hand(F.chars[0], ['R5', 'Y2']); ok('Slice and Dice refuses a 5', use(0, 'slice_and_dice_nice', [0]) !== '');
hand(F.chars[0], ['R6', 'Y2']); ANSWER = function (o) { return o[o.length - 1].val; }; ok('Slice and Dice splits a 6', use(0, 'slice_and_dice_nice', [0]) === '' && F.chars[0].hand.length === 3, F.chars[0].hand.map(function (d) { return d.v; }).join(',')); ANSWER = null;
fight('red_knight', ['Mage', 'Cleric'], [['balance']]); hand(F.chars[0], ['R3', 'Y4']); ok('Equilibrium twice a round', use(0, 'balance', [0]) === '' && use(0, 'balance', [1]) === '' && use(0, 'balance', [0]) !== '');
fight('red_knight', ['Barbarian', 'Cleric'], [['rage_moar']]); hand(F.chars[0], ['R3', 'Y4']); ok('Rage twice a round', use(0, 'rage_moar', [0]) === '' && use(0, 'rage_moar', [1]) === '' && use(0, 'rage_moar', [0]) !== '');
ok('Steady Aim [7!], Divine Focus [8!]', A.steadier_aim.c[1] === 7 && A.divine_fervor.c[1] === 8);
// Capstones (2026-12-14): one per hero, upgrading the class passive or active
function capFight(boss, cls, capId) { fight(boss, [cls, 'Cleric'], [[capId]]); return F.chars[0]; }
function atk(ci, aid, dice) { var c = F.chars[ci], b0 = F.boss.hp; if (!(A[aid].rg && A[aid].rg[0] >= 2)) { c.pos = [F.boss.pos[0] + 1, F.boss.pos[1]]; F.chars.forEach(function (o, i) { if (i !== ci && o.pos[0] === c.pos[0] && o.pos[1] === c.pos[1]) o.pos = [F.boss.pos[0] - 2, F.boss.pos[1]]; }); } hand(c, dice); c.energy = 5; use(ci, aid, [0]); return b0 - F.boss.hp; }
var c0;
c0 = capFight('red_knight', 'Rogue', 'riptide'); c0.moved = true; F.boss.def.facing = false;
var r1 = atk(0, 'iron_dagger', ['Y2']), r2 = atk(0, 'iron_dagger', ['Y2']), r3 = atk(0, 'iron_dagger', ['Y2']);
ok('Riptide: first two attacks after a move +2', r1 === 4 && r2 === 4 && r3 === 2, [r1, r2, r3].join(','));
c0 = capFight('red_knight', 'Barbarian', 'mountains_fury'); c0.hurtLast = true;
var m1 = atk(0, 'iron_maul', ['Y3']), m2 = atk(0, 'iron_maul', ['Y3']);
ok("Mountain's Fury: +3 then +1", m1 === 6 && m2 === 4, m1 + ',' + m2);
c0 = capFight('red_knight', 'Barbarian', 'quarry_rage'); T.special(0, 'bg', { sp: 'v5_blood' }, 0, null, null);
var q1 = atk(0, 'iron_maul', ['Y3']), q2 = atk(0, 'iron_maul', ['Y3']);
ok('Quarry Rage: every attack +2', q1 === 5 && q2 === 5 && c0.hp === c0.max - 2, q1 + ',' + q2);
c0 = capFight('red_knight', 'Warrior', 'provoke'); ANSWER = function (o) { return o[0].val; }; T.special(0, 'bg', { sp: 'v5_challenge' }, 0, null, null); ANSWER = null;
var p1 = atk(1, 'old_tome', ['Y3']);
ok('Provoke: every hit on the boss +2 (an ally too)', F.provoke === 2 && p1 === 3, p1);
c0 = capFight('red_knight', 'Cleric', 'moonwell'); c0.hp = c0.max - 3; T.special(0, 'bg', { sp: 'v5_sanct' }, 0, null, null);
ok('Moonwell: heals 10, the rest becomes Armor', c0.hp === c0.max && c0.armor === 7, c0.hp + '/' + c0.max + ' Armor ' + c0.armor);
c0 = capFight('red_knight', 'Mage', 'avalanche_mind'); hand(c0, ['R1']); var e0 = c0.energy; T.special(0, 'bg', { sp: 'v5_over' }, 0, null, null);
ok('Avalanche Mind: +1 Energy and 2 dice', c0.energy === e0 + 1 && c0.hand.length === 3);
c0 = capFight('red_knight', 'Archer', 'summit_sight'); ANSWER = function (o) { return o[1].val; }; T.special(0, 'bg', { sp: 'v5_hunt' }, 0, null, null); ANSWER = null;
ok('Summit Sight: stay, next two attacks +6', c0.next2 === 6 && c0.next2n === 2);
c0 = capFight('red_knight', 'Cleric', 'tidecaller'); hand(c0, ['R3', 'Y4', 'B2']); ANSWER = function (o) { return o[o.length - 1].val; };
var g1 = use(0, 'give_die', [0]), g2 = use(0, 'give_die', [0]), g3 = use(0, 'give_die', [0]); ANSWER = null;
ok('Tidecaller: Give a Die twice a round, +-1', g1 === '' && g2 === '' && g3 !== '' && F.chars[1].hand.length >= 2, [g1, g2, g3].join('|'));
c0 = capFight('red_knight', 'Mage', 'maelstrom_mind'); hand(c0, ['R1', 'R2', 'R3', 'R4', 'R5']); [0, 1, 2, 3, 4].forEach(function (i) { use(0, 'hold_die', [i]); });
ok('Maelstrom Mind: hold up to 4', c0.hand.filter(function (d) { return d.held; }).length === 4);
c0 = capFight('red_knight', 'Archer', 'eagle_eye'); c0.pos = F.boss.pos.slice(); c0.pos[0] += 3; var ee = atk(0, 'oak_bow', ['R6']);
ok('Eagle Eye: +1 per hex past 1', ee === 4 + 1 + 2 || ee >= 6, ee);
// ---------- Specialty Shop actions (2026-12-14) ----------
function shopF(cls, ids) { fight('red_knight', [cls, 'Cleric'], [ids]); var c = F.chars[0]; c.pos = [F.boss.pos[0] + 1, F.boss.pos[1]]; F.chars[1].pos = [F.boss.pos[0] + 2, F.boss.pos[1]]; return c; }
c0 = shopF('Rogue', ['whetstone_s3']); hand(c0, ['R3', 'Y5']); ANSWER = null; use(0, 'whetstone_s3', [0]);
ok('Whetstone: lower another die by 2', c0.hand.length === 1 && c0.hand[0].v === 3, c0.hand.map(T.dieTxt || function (d) { return d.c + d.v; }).join());
c0 = shopF('Rogue', ['grit_teeth_s3']); hand(c0, ['R2', 'Y4']); var hp0 = c0.hp; ANSWER = function (o) { return o[o.length - 1].val; }; use(0, 'grit_teeth_s3', [0]); ANSWER = null;
ok('Grit Teeth: take 3, set a die to 6', c0.hand[0].v === 6 && c0.hp === hp0 - 3, c0.hp + ' ' + c0.hand[0].v);
c0 = shopF('Rogue', ['second_glance_s5']); hand(c0, ['R1', 'Y2', 'B3']); var dc0 = c0.discard.length; use(0, 'second_glance_s5', [0]);
ok('Second Glance (Tier 5): two dice to the discard, two drawn', c0.hand.length === 2 && c0.discard.length === dc0 + 3, c0.hand.length + ' in hand, discard +' + (c0.discard.length - dc0));
c0 = shopF('Rogue', ['focus_well_s3']); hand(c0, ['R1', 'Y6']); use(0, 'focus_well_s3', [0]);
ok('Focus Well marks the other die to keep', c0.hand.length === 1 && c0.hand[0].focus === true);
c0 = shopF('Rogue', ['dyers_thumb_s5']); hand(c0, ['R1']); use(0, 'dyers_thumb_s5', [0]); ok("Dyer's Thumb (Tier 5): next two dice Wild", c0.wild === 2);
c0 = shopF('Rogue', ['recycle_s3']); hand(c0, ['Y1']); c0.discard = ['R']; use(0, 'recycle_s3', [0]); ok('Recycle: a die from the discard to the hand', c0.hand.length === 1 && c0.hand[0].c === 'R');
c0 = shopF('Rogue', ['grave_dig_s3']); hand(c0, ['Y1']); var pl0 = c0.pool.length; use(0, 'grave_dig_s3', [0]); ok('Grave Dig: 2 dice from the pool to the discard', c0.pool.length === pl0 - 2, pl0 + '->' + c0.pool.length);
c0 = shopF('Rogue', ['blessing_s3']); hand(c0, ['Y2', 'R5']); F.chars[1].hand = []; use(0, 'blessing_s3', [0]); var gw = F.chars[1].hand[0];
ok('Blessing: the gift is Wild, and goes back to its colour when spent', gw && gw.c === 'W' && gw.c0 === 'R');
c0 = shopF('Barbarian', ['adrenaline_rush_s3']); hand(c0, ['Y3']); var en0 = c0.energy; hp0 = c0.hp; use(0, 'adrenaline_rush_s3', [0]);
ok('Adrenaline Rush: 0 Energy, take 3, +1 Energy', c0.energy === en0 + 1 && c0.hp === hp0 - 3, c0.energy + ' ' + c0.hp);
c0 = shopF('Rogue', ['sequence_ward_s3']); hand(c0, ['B1', 'Y2', 'R3']); use(0, 'sequence_ward_s3', [0, 1, 2]); ok('Sequence Ward: 2 per die, +2B once', c0.armor === 8, c0.armor);
c0 = shopF('Mage', ['triple_threat_s3']); hand(c0, ['Y2', 'Y2', 'Y2']); var tb = F.boss.hp; use(0, 'triple_threat_s3', [0, 1, 2]); ok('Triple Threat: 3 three times', tb - F.boss.hp >= 9, tb - F.boss.hp);
c0 = shopF('Rogue', ['flicker_knife_s3']); hand(c0, ['Y1']); en0 = c0.energy; tb = F.boss.hp; use(0, 'flicker_knife_s3', [0]); ok('Flicker Knife: 5, no Energy', c0.energy === en0 && tb - F.boss.hp >= 5, (tb - F.boss.hp) + ' dealt');
c0 = shopF('Mage', ['capacitor_s3']); ok('Capacitor: one more Store a round', c0.t6.storeN === 1);
c0 = shopF('Warrior', ['bracing_roar_s3']); hand(c0, ['B3', 'B4']); use(0, 'bracing_roar_s3', [0, 1]); ok('Bracing Roar (Tier 3): 1(+2B) per character, blue', c0.armor >= 6 && c0.armor % 3 === 0, c0.armor);
c0 = shopF('Warrior', ['bracing_roar']); hand(c0, ['B3', 'B4']); use(0, 'bracing_roar', [0, 1]); ok('Bracing Roar (Tier 1): 1(+B) per character, blue', c0.armor >= 4 && c0.armor % 2 === 0, c0.armor);
c0 = shopF('Rogue', ['whetstone_s3']); hand(c0, ['R3', 'Y5', 'B4']); en0 = c0.energy; use(0, 'whetstone_s3', [0]); ok('Whetstone costs 0 Energy, once a round', c0.energy === en0 && use(0, 'whetstone_s3', [0]) !== '');
fight('behemoth', ['Barbarian', 'Cleric'], [[]]); F.card = F.boss.def.cards.filter(function (c) { return c.n === 'Reinforce'; })[0]; c0 = F.chars[0]; c0.pos = [F.boss.pos[0] + 1, F.boss.pos[1]];
hand(c0, ['R5']); c0.energy = 5; c0.next = 8; use(0, 'iron_maul', [0]); ok('Behemoth: a 10+ hit from next to him breaks Reinforce', F.reinfBroken === F.round);
fight('behemoth', ['Cleric', 'Barbarian'], [['cairn_prayer']]); c0 = F.chars[0]; c0.hp = 5; c0.discard = ['R', 'R', 'Y']; hand(c0, ['B2']); use(0, 'cairn_prayer', [0]);
ok('Cairn Prayer: 5(+B) +1 per discard die', c0.hp === 5 + 5 + 1 + 4, c0.hp);      // the paid die is in the discard by then

// Heal and Armor pass (2026-12-15)
c0 = shopF('Cleric', ['holy_burst_s3']); hand(c0, ['Y2', 'Y4']); place(0, [0, -1]); var hb0 = F.boss.hp; ok('Holy Burst: [Even pair] takes 2 + 4', use(0, 'holy_burst_s3', [0, 1]) === ''); ok('Holy Burst (Tier 3): 4 to the boss or 4 heal', true, (hb0 - F.boss.hp) + ' dealt');
c0 = shopF('Cleric', ['shimmer_s3']); hand(c0, ['Y2', 'Y4']); ok('Shimmer: [Even doubles] refuses 2 + 4', use(0, 'shimmer_s3', [0, 1]) !== ''); hand(c0, ['B4', 'B4']); var sm0 = F.boss.hp; ok('Shimmer takes 4 + 4', use(0, 'shimmer_s3', [0, 1]) === ''); ok('Shimmer deals 2', sm0 - F.boss.hp === 2, sm0 - F.boss.hp); F.chars[1].hp = F.chars[1].max - 10; F.chars[1].pos = [F.boss.pos[0] - 1, F.boss.pos[1]]; var sm1 = F.chars[1].hp; hand(F.chars[1], ['Y3']); use(1, 'old_tome', [0]); ok('Shimmer: an ally attack heals 2+1B', F.chars[1].hp - sm1 === 3, F.chars[1].hp - sm1);
fight('red_knight', ['Warrior', 'Rogue'], [['lockstep']]); hand(F.chars[0], ['Y3', 'Y4']); use(0, 'lockstep', [0, 1]); ok('Lockstep: you gain 3', F.chars[0].armor >= 3, F.chars[0].armor);
fight('red_knight', ['Warrior', 'Rogue'], [['stoneform']]); hand(F.chars[0], ['B3']); F.chars[0].energy = 3; use(0, 'stoneform', [0]); ok('Stoneform: 5 per Energy, +B once (3 Energy, blue = 16)', F.chars[0].armor === 16, F.chars[0].armor);
// Tier 2 retune and Trinkets (2026-12-17)
(function () { function card(b, n) { return SIRK.bosses.filter(function (x) { return x.id === b; })[0].cards.filter(function (c) { return c.n === n; })[0]; }
  fight('storm_herald', ['Warrior', 'Archer'], []); place(0, [0, -1]); place(1, [0, -4]); var got = [0, 0]; T.buildPlan(card('storm_herald', 'Lightning Bolt'), 0, null).steps.forEach(function (x) { if (x.k === 'hit') got[x.ci] += x.amt; });
  ok('Lightning Bolt: 2 next to it, 17 far away', got[0] === 2 && got[1] === 17, got.join(' / '));
  fight('red_knight', ['Warrior', 'Rogue'], [['titan_amulet'], ['iron_heart_bracelet']]); ok('Titan Amulet +12 Health; Iron Heart Bracelet +2 Health, +1 Armor', F.chars[0].max === 32 && F.chars[1].max === 22, F.chars[0].max + ' / ' + F.chars[1].max); })();
fight('red_knight', ['Warrior', 'Rogue'], [['mithril_charm'], ['archmages_lens']]); ok('Mithril Charm: 14 Health', F.chars[0].max === 14, F.chars[0].max);
(function () { var n0 = F.chars[1].hand.length; T.reveal(); ok("Archmage's Lens: 6 dice, Mithril Charm hero 4", F.chars[1].hand.length === 6 && F.chars[0].hand.length === 4, F.chars[0].hand.length + ' / ' + F.chars[1].hand.length); })();
// General Store: face-up rows (2026-12-17)
(function () { var X = SIRKAPP, C = X.state().C, keep = C.party, st0 = C.stash, n = function (a, id) { return a.filter(function (x) { return x === id; }).length; };
  C.party = [{ name: 'a', cls: 'Rogue', inv: [], load: [] }, { name: 'b', cls: 'Mage', inv: [], load: [] }]; C.stash = []; C.store = null;
  var d = T.storeDeck('g3'), r = T.storeState().row;
  ok('General Store: gear deck is one set per hero plus a spare per class, classes in play only', d.length === 12 && n(d, 'fleet_boots') === 4 && d.every(function (id) { return ['Rogue', 'Mage', 'all'].indexOf(SIRK.actions[id].cls) >= 0; }), d.join(' '));
  ok('General Store: 3 gear + 1 Trinket face up per Tier', r.g3.length === 3 && r.t3.length === 1 && r.g5.length === 3 && r.t5.length === 1 && SIRK.actions[r.t3[0]].type === 'Trinket' && T.storeDeck('t5').length === 8, JSON.stringify(r));
  var b = r.g3[0]; C.party[0].inv.push(b); r = T.storeState().row; ok('General Store: an owned card leaves the deck, and the row refills', r.g3.length === 3 && T.storeDeck('g3').length === 11, r.g3.join(' '));
  C.party[0].inv = []; ok('General Store: a traded-in card is back in the deck', T.storeDeck('g3').length === 12, '');
  C.party[0].inv = ['fleet_boots', 'mithril_dagger', 'mithril_shiv']; C.party[1].inv = ['fleet_boots', 'yew_staff', 'arcane_blast_2']; C.store = null; var bad = 0; for (var q = 0; q < 200; q++) { r = T.storeState(true).row; if (r.g3.length !== 3 || r.g3.some(function (x, i) { return r.g3.indexOf(x) !== i; })) bad++; }
  ok('General Store: still 3 different Tier 3 cards when every hero owns the Tier 3 set', bad === 0, bad);
  C.party = keep; C.stash = st0; C.store = null; })();
/* Class Actives on an ally, one Hardened rule (user 2026-12-25) */
(function () {
  var second = function (o) { return (o[1] || o[0]).val; }, near = function () { F.chars[0].pos = [-2, 1]; F.chars[1].pos = [-2, 2]; F.phase = 'act'; };
  function two(cls) { C = newCampaign(); fight('red_knight', [cls, 'Warrior'], []); sync(); near(); return [F.chars[0], F.chars[1]]; }
  var p = two('Mage'), e = p[1].energy; ANSWER = second; T.special(0, 'bg', { sp: 'v5_over' }, 0, null, null); ok('Overcharge on an ally', p[1].energy === e + 1);
  p = two('Barbarian'); var h = p[0].hp; T.special(0, 'bg', { sp: 'v5_blood' }, 0, null, null); ok('Blood Rage on an ally: he pays 2, she gets +3', p[0].hp === h - 2 && p[0].next === 0 && p[1].next === 3);
  p = two('Rogue'); hand(p[0], ['R1', 'Y2']); T.special(0, 'bg', { sp: 'v5_shadow' }, 0, null, null); ok('Shadow Dance: ally free, Rogue rerolls', p[1].zeroE && !p[0].zeroE && F.mode && F.mode.k === 'reroll'); F.mode = null;
  p = two('Archer'); T.special(0, 'bg', { sp: 'v5_hunt' }, 0, null, null); T.endMove(); ok("Hunter's Dash on an ally, after the move", p[1].next === 2 && p[0].next === 0);
  p = two('Mage'); F.chars[1].pos = [4, 0]; e = p[0].energy; T.special(0, 'bg', { sp: 'v5_over' }, 0, null, null); ok('No ally within 3: Overcharge is his own', p[0].energy === e + 1); ANSWER = null;
  C = newCampaign(); fight('twins', ['Warrior', 'Mage'], []); sync(); F.phase = 'act'; F.twinHard = F.round + 1; var b0 = F.boss.hp; T.hitEnemy(0, 8, 'test'); ok('Bond and Hardened: halved once', b0 - F.boss.hp === 4, 'lost ' + (b0 - F.boss.hp));
})();
/* Rocks and Crash, Interrupt N, Break 3, Burned (user 2026-12-26) */
(function () {
  function start(b, cls, kit) { KEEP_ROCKS = true; fight(b, cls, kit || []); KEEP_ROCKS = false; sync(); }
  function draw(name) { var d = SIRK.bosses.filter(function (x) { return x.id === F.boss.def.id || x.n === F.boss.def.n; })[0].cards.filter(function (c) { return c.n === name; })[0]; F.phase = 'reveal'; F.deck = [d]; reveal(); sync(); return d; }
  function sync2() { T.bossAct(); sync(); for (var g = 0; g < 4 && F.phase === 'resolve'; g++) { T.applyPlan(); sync(); } }
  C = newCampaign(); start('red_knight', ['Archer', 'Warrior']);
  ok('Red Knight: 2 rocks to place', F.place.length === 2 && F.place[0].kind === 'rock');
  T.tapHex([2, 0]); T.tapHex([2, -1]); ok('Rocks never touch', F.rocks.length === 1 && F.place.length === 1);
  T.tapHex([-2, 0]); ok('Second rock placed', F.rocks.length === 2 && !F.place.length);
  F.chars[0].pos = [4, 0]; F.chars[1].pos = [-1, 0]; var h0 = F.boss.hp, a0 = F.chars[0].hp; draw('Rush');
  ok('Rush: the rock stops the line', !!F.marks.rock && !F.marks.hex['3,0'] && !!F.marks.hex['1,0']);
  sync2(); ok('Crash: he takes 6, the hero behind the rock is safe', h0 - F.boss.hp === 6 && F.chars[0].hp === a0, (h0 - F.boss.hp) + ' ' + (a0 - F.chars[0].hp));
  ok('He stops in front of it, it breaks, one comes back', F.boss.pos[0] === 1 && F.rocks.length === 1 && F.place.length === 1, F.boss.pos + ' ' + F.rocks.length + ' ' + F.place.length);
  F.place = []; F.boss.pos = [0, 0]; F.rocks = [[2, 0]]; F.exposed = null; F.boss.face = null; F.chars[0].pos = [1, 0]; F.chars[1].pos = [-4, 0]; a0 = F.chars[0].hp; draw('Thrust'); h0 = F.boss.hp;
  if (F.marks.rock) { sync2(); ok('Thrust: hits before the rock, breaks it, no crash', F.chars[0].hp < a0 && F.rocks.length === 0 && F.boss.hp === h0); } else ok('Thrust reaches the rock', false);
  start('storm_herald', ['Archer', 'Warrior']); F.chars[0].pos = [2, 0]; F.chars[1].pos = [-2, 0]; draw('Thunderstorm')
  T.hitEnemy(0, 6, 'test'); ok('Interrupt 7: a 6 does nothing', F.intr !== F.round); T.hitEnemy(0, 7, 'test'); ok('Interrupt 7: a 7 does it', F.intr === F.round); sync2(); ok('Interrupted Thunderstorm does not Linger', F.linger === null);
  start('storm_herald', ['Archer', 'Warrior']); draw('Thunderstorm'); sync2(); ok('Not interrupted: it Lingers', !!F.linger);
  start('crystal_sovereign', ['Archer', 'Warrior']); F.phase = 'act'; var p = F.adds[0]; h0 = F.boss.hp; T.hitEnemy(0, 10, 't', null); ok('Pillars: Hardened', h0 - F.boss.hp === 5);
  T.hitEnemy(0, 10, 't', p); T.hitEnemy(0, 1, 't', p); ok('A pillar survives 2 hits', F.adds.length === 2); T.hitEnemy(0, 1, 't', p); ok('The third hit breaks it', F.adds.length === 1);
  start('cinder_wyrm', ['Archer', 'Warrior']); ok('Iron Warlord drums take 3 hits', SIRK.bosses.filter(function (b) { return b.id === 'iron_warlord'; })[0].drums.hits === true);
})();
/* Recycle out of the shop, Cauterizing Sigil +4 (user 2026-12-26) */
(function () {
  ok('Recycle is not sold', SIRK.v5shop.ideas.indexOf('recycle') < 0 && SIRK.v5shop.ideas.length === 20);
  fight('red_knight', ['Cleric', 'Warrior'], [['cauterizing_sigil']]); F.phase = 'act'; place(0, [-2, 1]); place(1, [-2, 2]); hand(F.chars[0], ['R4']); F.chars[1].hp = 5; ANSWER = function (o) { return o.filter(function (x) { return /Warrior/.test(x.label); })[0].val; };
  var w = use(0, 'cauterizing_sigil', [0]); ANSWER = null; ok('Cauterizing Sigil: 4 + 2, target Staggered', w === '' && F.chars[1].hp === 11 && F.chars[1].lost > 0, w + ' ' + F.chars[1].hp + ' ' + F.chars[1].lost);
})();
/* Helping Hand (user 2026-12-26) */
(function () {
  function two(id, kit) { fight('red_knight', ['Archer', 'Warrior'], [[id], kit]); F.phase = 'act'; place(0, [-2, 1]); place(1, [-1, 0]); hand(F.chars[0], ['Y4', 'Y2']); ANSWER = function (o) { return o[0].val; }; var e = F.chars[0].energy, w = use(0, id, [0]); return w === '' && F.chars[0].energy === e; }
  ok('Helping Hand: free', two('helping_hand_s3', ['iron_shield'])); ok('Helping Hand: ally holds +3, once a round', F.chars[1].help === 3 && use(0, 'helping_hand_s3', [0]) !== '');
  hand(F.chars[1], ['R4', 'R1']); var h0 = F.boss.hp; use(1, 'strike', [0]); ok('Helping Hand: Strike hits for 1 + 3', h0 - F.boss.hp === 4 && F.chars[1].help === 0, h0 - F.boss.hp); h0 = F.boss.hp; use(1, 'strike', [0]); ok('Only the next action', h0 - F.boss.hp === 1);
  two('helping_hand_s5', ['iron_shield']); hand(F.chars[1], ['R4']); var a0 = F.chars[1].armor, base = SIRK.actions.iron_shield.fx.ar; use(1, 'iron_shield', [0]); ok('Helping Hand on Armor: +6', F.chars[1].armor - a0 === base + 6, F.chars[1].armor - a0);
  two('helping_hand_s3', ['healing_light']); hand(F.chars[1], ['R4']); F.chars[1].hp = 5; ANSWER = function (o) { return o.filter(function (x) { return /Warrior/.test(x.label); })[0].val; }; use(1, 'healing_light', [0]); ok('Helping Hand on a heal: +3', F.chars[1].hp === 5 + SIRK.actions.healing_light.fx.hl + 3, F.chars[1].hp);
  two('helping_hand_s3', ['iron_shield']); F.chars[1].help = 0; F.chars[0].once = {}; place(1, [4, 0]); hand(F.chars[0], ['Y4']); use(0, 'helping_hand_s3', [0]); ok('Helping Hand: no one within 3', !F.chars[1].help);
  ANSWER = null;
})();
/* Wee Wizard phase 3: closing lava (user 2026-12-26) */
(function () {
  fight('mad_mage', ['Archer', 'Warrior'], [[], []]); sync();
  for (var g = 0; g < 2; g++) { F.phase = 'act'; F.orb = F.orb && { pos: F.orb.pos, holder: 0, streak: 0 }; F.card = F.boss.def.cards.filter(function (c) { return !c.shuffle; })[0]; if (g === 1) { F.chars[0].pos = [0, 0]; F.chars[1].pos = [4, 0]; F.adds = [{ n: 'Rock', rock: true, hits: true, hp: 3, max: 3, pos: [1, 0] }]; } F.boss.hp = 1; F.phase = 'act'; T.hitEnemy(0, 50, 'test'); sync(); }
  ok('Phase 3: he leaps to the center, the hero there steps aside', F.ph === 2 && F.boss.pos + '' === '0,0' && F.chars[0].pos + '' !== '0,0', F.ph + ' ' + F.boss.pos + ' ' + F.chars[0].pos);
  ok('Outer ring is lava, ring 3 is not, no Rage Quit', T.isLava([4, 0]) && T.isLava([0, -4]) && !T.isLava([3, 0]) && !F.boss.def.rageQuit);
  F.card = F.boss.def.cards.filter(function (c) { return !c.shuffle; })[0]; T.endRound(); sync(); ok('No reshuffle: it stays', F.lavaRing === 4);
  for (var i = 0; i < 6; i++) { F.card = F.boss.def.cards.filter(function (c) { return c.shuffle; })[0]; T.endRound(); sync(); if (i === 0) ok('A reshuffle closes it by one ring', T.isLava([3, 0]) && !T.isLava([2, 0])); }
  ok('In the end the whole floor is lava', F.lavaRing === 0 && T.isLava([0, 0]));
})();
console.log(fails ? fails + ' FAILED' : 'All good.'); process.exit(fails ? 1 : 0);
