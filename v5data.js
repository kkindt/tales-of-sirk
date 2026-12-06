/* Tales of Sirk v5.0 data patch (branch v5, 2026-12-06). Loaded after data.js and bench.js, before app.js.
   Source: Rulebook v5.0 (Claude Doc ff002201, rev 31) and the v5.0 Vision doc. Everything here overrides v4.7 data.
   - S.v5 turns on the v5 rules in app.js / ui.js: 4 dice + Intellect a round, combo costs, 0-Energy actions once per round,
     no Power, Speed or backgrounds (each class has its own passive and a free [12!] active), the Smith (+1 colour pip).
   - New cost kinds: 'pair7' 'evenpair' 'straight2' 'straight3' 'diff3' 'triples' (and 'doubles' as before).
   - New fx: perDiff (damage per point of Dice Difference) · chainUp (Chain repeats need a die one higher) ·
     nxRng (next ranged attack +N) · drg (Range checked after a move-first) · sp 'roar' 'twinprayer' 'give' 'draw1'.
   - Boss card fields: leapReveal ('furthest' | 'lowest': a target-hex token on that character's hex on reveal) ·
     op ['leap', dmg, splash] (the boss leaps onto the token) · dmg target 'adjFront' (adjacent and in his front). */
(function () {
  var S = window.SIRK, A = S.actions;
  S.v5 = true;
  S.rules = 'Rulebook v5.0, rev 31';
  S.stage = 'v5 slice, pass 1: v5 rules, six classes, Tier 1/3/5 General Gear, the Smith; Giant Slime and Red Knight reworked (proposed)';
  S.hand = 4;                      /* 4 dice + Intellect every round (4) */
  S.activeNeed = 12;               /* class actives: free [12!] Countdowns (proposed) */

  function act(id, o) { A[id] = o; }
  function patch(id, o) { var a = A[id]; for (var k in o) a[k] = o[k]; }

  /* ---------- starting kits: three base actions + a Tier 1 combo piece (decided 2026-12-05) ---------- */
  S.classes = {
    Rogue:     { start: ['iron_dagger', 'iron_shiv', 'dashing_shoes', 'twin_fangs'] },
    Warrior:   { start: ['iron_sword', 'iron_shield', 'dashing_shoes', 'bracing_roar'] },
    Archer:    { start: ['oak_bow', 'quick_shot', 'dashing_shoes', 'disengage'] },
    Mage:      { start: ['oak_staff', 'arcane_blast', 'dashing_shoes', 'prism_shard'] },
    Cleric:    { start: ['old_tome', 'healing_light', 'dashing_shoes', 'twin_prayer'] },
    Barbarian: { start: ['iron_maul', 'bash', 'dashing_shoes', 'wild_swing'] }
  };

  /* ---------- the class passive and active live where the background did (keyed by class) ---------- */
  S.backgrounds = {
    Rogue:     { n: 'Shadow Dance', passive: "After you move, your first attack this round deals +1 damage, +1 more from the boss's rear.", active: 'Reroll any number of dice in your hand. Your next action this round costs 0 Energy.', sp: 'v5_shadow' },
    Warrior:   { n: 'Challenge', passive: 'Armor you gain also covers one adjacent ally.', active: "Choose which character this round's single-target boss ability targets, and gain 3 Armor this round.", sp: 'v5_challenge' },
    Archer:    { n: "Hunter's Dash", passive: 'Your ranged attacks deal +1 damage per hex past 3 between you and the target.', active: 'Move up to 3. Your next attack this round deals +2 damage.', sp: 'v5_hunt' },
    Mage:      { n: 'Overcharge', passive: 'At the end of the round, keep up to 2 unspent dice (the highest) for next round.', active: 'Gain 1 Energy this round.', sp: 'v5_over' },
    Cleric:    { n: 'Sanctify', passive: 'Once per round, give an ally one of the dice in your hand (Give a Die, 0 Energy).', active: 'Heal yourself and each ally within 2 for 4.', sp: 'v5_sanct' },
    Barbarian: { n: 'Blood Rage', passive: 'If you took damage last round, your first attack this round deals +1 damage.', active: 'Take 2 damage. Your next attack this round deals +3 damage.', sp: 'v5_blood' }
  };

  /* ---------- Tier 1 base actions (v5 numbers) ---------- */
  patch('iron_sword', { c: ['lte', 5], t: 'Deal [?](+R) damage.' });
  patch('quick_shot', { t: 'Deal 2 damage.', fx: { d: 2 } });
  patch('oak_staff', { t: 'Deal 2(+2R) damage. Chain, climbing: each repeat needs a die one higher than the last.', fx: { d: 2, r: 2, chain: true, chainUp: true } });
  patch('bash', { c: 'even', e: 2, t: 'Deal 6(+2R) damage. Costs 2 Energy.', fx: { d: 6, r: 2 } });
  patch('iron_shiv', { t: 'Deal 1 damage. Next attack this round deals +3(+R).' });

  /* ---------- Tier 1 combo pieces ---------- */
  act('twin_fangs',   { n: 'Twin Fangs', type: 'Skill', cls: 'Rogue', tier: 1, c: 'doubles', t: 'Move up to 2, then deal 1(+R) damage to an enemy next to you.', fx: { mv: 2, mvFirst: true, d: 1, r: 1, drg: [1, 1] } });
  act('bracing_roar', { n: 'Bracing Roar', type: 'Skill', cls: 'Warrior', tier: 1, c: 'pair7', t: 'Gain 2 Armor this round for each character within 2, the boss included (up to 4), +1 with a blue die.', fx: { sp: 'roar', arPer: 2, arCap: 4, b: 1 } });
  act('disengage',    { n: 'Disengage', type: 'Skill', cls: 'Archer', tier: 1, c: 'even', t: 'Move up to 3, ending further from the boss. Your next ranged attack this round deals +2 damage.', fx: { mv: 3, nxRng: 2 } });
  act('prism_shard',  { n: 'Prism Shard', type: 'Skill', cls: 'Mage', tier: 1, c: 'straight2', rg: [2, 4], t: 'Deal 3(+R) damage, then draw and roll 1 die.', fx: { d: 3, r: 1, sp: 'draw1' } });
  act('twin_prayer',  { n: 'Twin Prayer', type: 'Skill', cls: 'Cleric', tier: 1, c: 'evenpair', t: 'Heal yourself for 2(+B) and an ally within 1-3 for 1(+B).', fx: { sp: 'twinprayer', hlSelf: 2, hlAlly: 1, b: 1 } });
  act('wild_swing',   { n: 'Wild Swing', type: 'Skill', cls: 'Barbarian', tier: 1, c: 'diff3', rg: [1, 1], t: 'Deal 2 damage, +1 per point of Dice Difference (+R).', fx: { d: 2, perDiff: 1, r: 1 } });
  /* the Cleric's passive as a 0-Energy class action (not in a slot) */
  act('give_die',     { n: 'Give a Die', type: 'Base', cls: 'base', tier: 0, c: 'any', e: 0, t: 'Cleric passive, once per round: give the die to an ally. It goes into their hand.', fx: { sp: 'give', keep: true, flat: true } });

  /* ---------- General Gear: Tiers 1, 3 and 5 only (decided 2026-12-04; numbers 2026-12-05, Rulebook v5.0 9.3) ---------- */
  var T3 = {
    mithril_dagger:  { c: ['lte', 3], t: 'Deal [?]+1(+R) damage.', fx: { dv: 1, d: 1, r: 1 } },
    mithril_shiv:    { c: ['lte', 2], t: 'Deal 1 damage. Next attack this round deals +6(+2R).', fx: { d: 1, nx: [6, 2, 0] } },
    mithril_sword:   { c: ['lte', 5], t: 'Deal [?]+1(+R) damage.', fx: { dv: 1, d: 1, r: 1 } },
    mithril_shield:  { c: ['gte', 4], t: 'Gain 3(+B) Armor this round.', fx: { ar: 3, b: 1 } },
    yew_bow:         { c: ['eq', 6], t: 'Deal 5(+R) damage.', fx: { d: 5, r: 1 } },
    quick_shot_2:    { c: 'odd', t: 'Deal 4 damage.', fx: { d: 4 } },
    yew_staff:       { c: 'any', t: 'Deal 3(+2R) damage. Chain, climbing.', fx: { d: 3, r: 2, chain: true, chainUp: true } },
    arcane_blast_2:  { c: ['eq', 4], t: 'Deal 5(+2R) damage.', fx: { d: 5, r: 2 } },
    gilded_tome:     { c: 'even', t: 'Deal 3(+R) damage.', fx: { d: 3, r: 1 } },
    healing_light_2: { c: 'even', t: 'Heal yourself or an ally within 1-3 for 3(+B).', fx: { hl: 3, b: 1, hrg: 3 } },
    mithril_maul:    { c: 'odd', t: 'Deal [?]+2(+3R) damage.', fx: { dv: 1, d: 2, r: 3 } },
    bash_2:          { c: 'even', e: 2, t: 'Deal 7(+2R) damage. Costs 2 Energy.', fx: { d: 7, r: 2 } }
  };
  var T5 = {
    starmetal_dagger: { c: ['lte', 3], t: 'Deal [?]+2(+3R) damage.', fx: { dv: 1, d: 2, r: 3 } },
    starmetal_shiv:   { c: ['lte', 2], t: 'Deal 1 damage. Next attack this round deals +7(+3R).', fx: { d: 1, nx: [7, 3, 0] } },
    starmetal_sword:  { c: ['lte', 5], t: 'Deal [?]+2(+2R) damage.', fx: { dv: 1, d: 2, r: 2 } },
    starmetal_shield: { c: ['gte', 4], t: 'Gain 4(+B) Armor this round.', fx: { ar: 4, b: 1 } },
    elderwood_bow:    { c: ['eq', 6], t: 'Deal 7(+R) damage.', fx: { d: 7, r: 1 } },
    quick_shot_4:     { c: 'odd', t: 'Deal 5 damage.', fx: { d: 5 } },
    elderwood_staff:  { c: 'any', t: 'Deal 4(+2R) damage. Chain, climbing.', fx: { d: 4, r: 2, chain: true, chainUp: true } },
    arcane_blast_4:   { c: ['eq', 4], t: 'Deal 6(+4R) damage.', fx: { d: 6, r: 4 } },
    ancient_tome:     { c: 'even', t: 'Deal 4(+R) damage.', fx: { d: 4, r: 1 } },
    healing_light_4:  { c: 'even', t: 'Heal yourself or an ally within 1-3 for 4(+B).', fx: { hl: 4, b: 1, hrg: 3 } },
    starmetal_maul:   { c: 'odd', t: 'Deal [?]+4(+3R) damage.', fx: { dv: 1, d: 4, r: 3 } },
    bash_4:           { c: 'even', e: 2, t: 'Deal 10(+3R) damage. Costs 2 Energy.', fx: { d: 10, r: 3 } }
  };
  [T3, T5].forEach(function (T) { for (var id in T) patch(id, T[id]); });
  /* v4.7 General Gear at Tiers 2 and 4 and the Speed / Power Trinkets: gone in v5 (never dropped or sold) */
  ['swift_boots', 'steel_dagger', 'steel_shiv', 'steel_sword', 'steel_shield', 'willow_bow', 'quick_shot_1', 'willow_staff', 'arcane_blast_1', 'bound_tome', 'healing_light_1', 'steel_maul', 'bash_1',
   'adamant_dagger', 'adamant_shiv', 'adamant_sword', 'adamant_shield', 'ironwood_bow', 'quick_shot_3', 'ironwood_staff', 'arcane_blast_3', 'runed_tome', 'healing_light_3', 'adamant_maul', 'bash_3',
   'feather_anklet', 'might_ring'].forEach(function (id) { if (A[id]) A[id].v4only = true; });

  /* Testing kits ("Fight with Tier N kits"): the starting kit with its General Gear at the Tier below or equal (1, 3, 5) */
  var UP = { 3: { iron_dagger: 'mithril_dagger', iron_shiv: 'mithril_shiv', iron_sword: 'mithril_sword', iron_shield: 'mithril_shield', oak_bow: 'yew_bow', quick_shot: 'quick_shot_2', oak_staff: 'yew_staff', arcane_blast: 'arcane_blast_2', old_tome: 'gilded_tome', healing_light: 'healing_light_2', iron_maul: 'mithril_maul', bash: 'bash_2', dashing_shoes: 'fleet_boots' },
             5: { iron_dagger: 'starmetal_dagger', iron_shiv: 'starmetal_shiv', iron_sword: 'starmetal_sword', iron_shield: 'starmetal_shield', oak_bow: 'elderwood_bow', quick_shot: 'quick_shot_4', oak_staff: 'elderwood_staff', arcane_blast: 'arcane_blast_4', old_tome: 'ancient_tome', healing_light: 'healing_light_4', iron_maul: 'starmetal_maul', bash: 'bash_4', dashing_shoes: 'fleet_boots' } };
  S.v5kit = function (cls, tier) { var t = tier >= 5 ? 5 : tier >= 3 ? 3 : 1; return S.classes[cls].start.map(function (id) { return t > 1 && UP[t][id] ? UP[t][id] : id; }); };

  /* ---------- Town Hub: the Smith replaces the Fighter's Guild; the Training Gym is cut (decided 2026-12-03) ---------- */
  S.town = S.town.filter(function (x) { return x.id !== 'power' && x.id !== 'speed' && x.id !== 'store2' && x.id !== 'store4'; });
  S.smith = { colors: ['R', 'Y', 'B'] };      /* one pip per action: +1 colour bonus of the player's choice; cost = the action's Gold value (proposed) */

  /* ---------- bosses: Tier 0-1 reworks (draft 2026-12-06, Vision doc) ---------- */
  function boss(id) { return S.bosses.filter(function (b) { return b.id === id; })[0]; }
  var slime = boss('slime');
  slime.hp = 26; slime.facing = true;
  slime.blurb = 'Teaching boss. It faces and moves; Plop marks a hex with a crosshair, then the Slime leaps onto it.';
  slime.cards = [
    { n: 'Slam', e: 2, count: 2, tg: 'closest', rg: 1, t: 'Move up to 2 toward the closest character. Deal 4 damage.', ops: [['move', 2, 'toward'], ['dmg', 4, 'target']] },
    { n: 'Plop', e: 2, count: 2, tg: 'furthest', leapReveal: 'furthest', t: "On reveal, a crosshair marks the furthest character's hex. The Slime leaps onto it: a character still there takes 6 and is pushed 1; characters next to where it lands take 2.", ops: [['leap', 6, 2]] },
    { n: 'Acid Spray', e: 3, count: 1, shuffle: true, tg: 'closest', rg: 3, t: 'Deal 3 damage to the closest character and to every character next to them.', ops: [['dmg', 3, 'tAdj']] }
  ];
  var rk = boss('red_knight');
  rk.hp = 34; rk.facing = true;
  rk.blurb = 'He faces and charges. Get behind him on Sweep, off the line on Charge, and punish the Opening.';
  rk.cards = [
    { n: 'Slice', e: 2, count: 3, tg: 'closest', rg: 1, t: 'Move up to 2 toward the closest character. Deal 4 damage.', ops: [['move', 2, 'toward'], ['dmg', 4, 'target']] },
    { n: 'Thrust', e: 2, count: 2, tg: 'ldd', rg: 1, t: 'Move up to 3 toward whoever dealt damage last. Deal 4 damage.', ops: [['move', 3, 'toward'], ['dmg', 4, 'target']] },
    { n: 'Sweep', e: 1, count: 2, tg: 'adjacent', t: 'Deal 4 damage to each adjacent character in his front. His rear is safe.', ops: [['dmg', 4, 'adjFront']] },
    { n: 'Charge', e: 3, count: 1, shuffle: true, tg: 'furthest', mark: 'line', md: 5, opening: 2, t: 'On reveal, the line toward the furthest character is marked. He charges: 5 damage to everyone on the line, and he ends next to the target. Opening 2: his rear takes +2 next round.', ops: [['marks'], ['tpadj']] }
  ];
  /* the phone game's Rules sheet (ui.js RULES) for the reworked bosses */
  S.v5rules = {
    slime: { sum: 'The first boss. It faces the hero it attacks and moves toward them.', pts: ['Slam moves it up to 2 toward the closest hero and hits for 4.', 'Plop puts a crosshair on the furthest hero\'s hex. When it acts, the Slime leaps there: still on it, you take 6 and are pushed 1. Next to it, 2.', 'Acid Spray also hits everyone next to the target, so spread out.', 'Attacks from its rear (the green side) are where the Rogue shines.'] },
    red_knight: { sum: 'A charging knight. He faces his target, and his rear is safe.', pts: ['Slice and Thrust move him toward his target (up to 2 or 3) and hit for 4.', 'Sweep hits only the heroes next to him in his front. Stand behind him.', 'Charge marks the line to the furthest hero: everyone on it takes 5 and he ends next to the target.', 'After Charge he is Exposed (Opening 2): attacks from his rear deal 2 more next round.'] }
  };
  /* the other Tier 1 bosses keep their v4.7 cards until reworked; Health raised for 4-die hands (first guess) */
  ['purple_mage', 'green_troll', 'orange_monk', 'yellow_bandit', 'blue_golem'].forEach(function (id) { boss(id).hp = 40; });
})();
