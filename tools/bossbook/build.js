/* Sirk playtest book: letter pages (816 x 1056 px) for the Design canvas "Tales of Sirk playtest book".
   Attacks, Health, drops and gear come from the game data (load.js); the setup, rules and tips below are written by hand. */
var S = require('./load.js'), A = S.actions, fs = require('fs'), OUT = __dirname + '/project/';
var W = 816, H = 1056, RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
var REG = { 0: 'The Proving Grounds', 1: 'The Color Lanes', 2: 'Stormreach Wilds', 3: 'The Molten Deep', 4: 'The Iron Marches', 5: 'The Summit Realms', 6: "The Wee Wizard’s Tower" };
var CLS = ['Rogue', 'Warrior', 'Archer', 'Mage', 'Cleric', 'Barbarian'];
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '’'); }
function lum(h) { return [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce(function (t, v, i) { return t + v * [.2126, .7152, .0722][i]; }, 0); }
function dark(h) { for (var k = 0; k < 40 && 1.05 / (lum(h) + .05) < 6; k++) h = '#' + [1, 3, 5].map(function (i) { return Math.round(parseInt(h.substr(i, 2), 16) * .94).toString(16).padStart(2, '0'); }).join(''); return h; }
function tint(h) { return '#' + [1, 3, 5].map(function (i) { return Math.round(255 - (255 - parseInt(h.substr(i, 2), 16)) * .07).toString(16).padStart(2, '0'); }).join(''); }
function chips(s) {      // (+2R) → a letter chip that also reads in black and white
  return s.replace(/\(\+(\d*)([RYB])\)/g, function (m, n, c) { return '<b class="ch ch' + c + '">+' + (n || 1) + c + '</b>'; }); }
function hero(s) { return s.replace(/characters'/g, "heroes'").replace(/character's/g, "hero's").replace(/characters/g, 'heroes').replace(/character/g, 'hero').replace(/Characters/g, 'Heroes'); }
function atkText(c) {
  var t = hero(c.t).replace(/^(Both\. )?Shuffle\. /, '$1').replace(/^Party Count\. /, '').replace(/ ?Linger\./g, '').replace(/ Opening \d+: (his|her|its) rear takes \+\d+ next round\./g, '').replace(/ Opening \d+\.$/, '').replace(/ ?Deal 0 damage to every hero\./, '')
    .replace(/(tentacle|hero) (rises|on)/g, '$1 $2').replace(/ \(players choose\)/g, ' (you pick)');
  t = t.replace(/^(When revealed|On reveal)(, and again when it resolves: |: |, )/, function (m, a, b) { return '@@On reveal' + (b.indexOf('again') > 0 ? ' and again when it acts' : '') + ':## '; });
  t = t.replace(/(## )([a-z])/, function (m, a, b) { return a + b.toUpperCase(); }).trim();
  t = t.replace(/ Orbit: (Sol|Luna) steps 1 toward the closest hero, turns to face them and deals 6 to every hero next to (him|her)\./, ' $1 Orbits.');
  t = t.replace(/colour/g, 'color').replace(/after each of his abilities/g, 'after each of his attacks').replace(/this card resolves/g, 'this attack resolves').replace(/before the card:/g, 'before the new attack:').replace(/ability/g, 'attack').replace(/towards/g, 'toward');
  return esc(t).replace('@@', '<b>').replace('##', '</b>').replace(/(\d+)( split)? damage/g, '<b>$1</b>$2 damage'); }
var TG = { closest: 'Closest', furthest: 'Furthest', ldd: 'Last to deal damage', lowest: 'Lowest Health', all: 'All heroes', adjacent: 'Next to it', self: 'Itself', shadow: 'Most Shadow', orb: 'Orb holder' };
function target(c) { if (c.tt) return hero(c.tt).replace(/^the Orb.*/, 'Orb holder, or furthest').replace(/^./, function (x) { return x.toUpperCase(); }); if (c.twin === 'both') return c.n === 'Twin Strike' ? 'Closest to each' : 'All heroes'; return TG[c.tg] || c.tg; }
function rgLine(c) { var r = range(c); return r === '–' ? '' : '<br><b>' + (r === 'Line' ? 'Marked line' : r === 'Any' ? 'Any range' : 'Range ' + r) + '</b>'; }
function range(c) { if (c.rg === 9) return 'Any'; if (c.mark === 'line' && !c.rg) return 'Line'; return c.rg ? String(c.rg) : '–'; }
function costTxt(a) { var c = a.c; if (!c) return ''; var m = { any: 'Any', even: 'Even', odd: 'Odd', doubles: 'Doubles', pair7: 'Pair 7', evenpair: 'Even pair', straight2: 'Straight 2', straight3: 'Straight 3+', diff3: 'Diff 3+', doubles2: 'Doubles 2-', straight4: 'Straight 4', diff5: 'Diff 5', sum15: 'Sum 15+', set13: 'Set 13' };
  return '[' + (m[c] || (c[0] === 'eq' ? c[1] : c[0] === 'lte' ? c[1] + '-' : c[0] === 'gte' ? c[1] + '+' : c[1] + '!')) + ']'; }
function rgTxt(a) { return a.rg ? 'Range ' + (a.rg[0] === a.rg[1] ? a.rg[0] : a.rg[0] + '–' + a.rg[1]) : ''; }
function actTxt(a) { return chips(esc(hero(a.t).replace(/colour/g, 'color').replace(/Target the boss within 1-3: deal (.*?) damage, and heal each hero next to the boss for (\d)\. Or target yourself or an ally within 1-3: heal them for (.*?), and deal/, 'Aim at the boss: deal $1 damage, and heal each hero next to it for $2. Or aim at a hero: heal them for $3, and deal').replace(/ ?Costs (no|0|2) Energy\.?/g, '').replace(/^Equipped: (.)/, function (m, x) { return x.toUpperCase(); }).replace(/^Capstone \((passive|active)\)\. /, '').replace(/within 1-3/g, 'within 3').replace('Chain, climbing: each repeat needs a die one higher than the last.', 'Chain, climbing.'))); }

/* ---------- hand-written: setup, rules, tips. map: hexes to colour; who: letters on hexes ---------- */
var RING = 'Heroes start on any hex of the outer ring.';
var FL = { flank: 'Of the 6 hexes around him, 3 are his front and 3 his rear.' };
var B = {
  slime: { setup: 'The Slime starts in the center. ' + RING, tip: 'Slam never moves, so step away. Leave the crosshair before Plop lands. Spread out for Acid Spray.', rules: [['FACING', 'It turns to face its target when an attack is revealed, and again when it attacks.']] },
  red_knight: { setup: 'He starts in the center. ' + RING, tip: 'Get behind him on Sweep, off the line on Rush, and punish the Opening.', rules: [['STEP OFF', 'Thrust and Rush hit everyone still on the marked line when he acts.']] },
  purple_mage: { setup: 'He starts in the center. ' + RING, tip: 'Step out of the Beam, spread out for Burst, and chase him after a Blip.', rules: [['BUMPING', 'Pull: a hero pushed into him or into terrain takes the 5 and stops.']] },
  green_troll: { setup: 'He starts in the center. ' + RING, tip: 'Hit him from behind while he regenerates, and step away from Stink.', rules: [['STINK', 'If Stink hits anyone, leave its card out. It acts again with his next attack, until it hits no one.'], ['REGENERATION', 'He heals 2 every time he takes damage. Hits from his rear don’t heal him. It ends at his next attack.']] },
  orange_monk: { setup: 'He starts in the center. ' + RING, tip: 'Armor beats his many small hits. Attack from his rear in Counter Stance.', rules: [['STANCES', 'Open Stance and Counter Stance last until his next attack.'], ['MANY HITS', 'Your Armor takes its full amount off every single hit of Flurry and Hundred Fists.']] },
  yellow_bandit: { setup: 'He starts in the center. ' + RING, tip: 'Chase him down, and get off the crosshair before Ambush.', rules: [['STEP OFF', 'Lunge marks a line and Ambush marks a hex. Leave them before he acts.']] },
  blue_golem: { setup: 'He starts in the center. ' + RING, tip: 'Get behind the Bulwark, and stay out of reach for Avalanche.', rules: [['BULWARK', 'It lasts until his next attack. Only hits from his front lose the 2 damage.']] },
  storm_herald: { setup: 'It starts in the center and never moves. ' + RING, tip: 'You face this ring and the last one. Find the hex that is safe from both.', rules: [['TURNING', 'It turns to face the closest hero when an attack is revealed.'], ['RINGS FEED IT', 'It heals 4 for every hero its rings hit.']] },
  gale_roc: { setup: 'It starts in the center. ' + RING + ' Roll a die for the wind.', tip: 'Fight from upwind. After a Dive, hit its rear.', wind: true, rules: [['WIND', 'Roll a die: 1 NE, 2 E, 3 SE, 4 SW, 5 W, 6 NW. At each reveal roll again: on a 6, the wind changes (roll its new direction).'], ['DOWNWIND', 'You are downwind if 1 step with the wind takes you further from the Roc.'], ['BLOWN AWAY', 'A hero hit downwind is pushed 2 with the wind and Staggered.'], ['THE WIND BLOWS', 'Gust and Tempest: every hero is pushed 1 with the wind.']] },
  cinder_wyrm: { setup: 'It starts in the center and never moves. ' + RING, tip: 'Read the marks and step out. Everything else is small.', rules: [['SCORCHED', 'A hero hit by marked hexes rolls 1 fewer die next round.']] },
  siege_ogre: { setup: 'It starts in the center and never moves. ' + RING, tip: 'Group up for Smash. Spread out for Earthshaker.', rules: [['EARTHSHAKER', 'It jumps from hero to hero while they stand next to each other. Each takes 8, plus 8 for every other hit hero next to them.']] },
  tusk_matriarch: { setup: 'She starts in the center with 3 boars next to her. ' + RING, who: [[0, -1, 'B'], [0, 1, 'B'], [1, -1, 'B']], legend: 'B = boar', tip: 'Clear the boars first. Get behind her on Tusk Sweep.', rules: [['BOARS', '5 Health each. After her attack, each boar moves 1 toward the closest hero and deals 3 if next to them.'], ['HARDENED', 'While any boar lives, every hit on her is halved, rounded down. A 1-damage hit does nothing.']] },
  rune_warden: { setup: 'It starts in the center and never moves. ' + RING, tip: 'Find a hex clear of both this round’s and last round’s runes.', rules: [['RUNES FEED IT', 'It heals 3 for every hero its marked hexes hit.'], ['TWO LAYERS', 'Every attack Lingers, so keep last round’s marks on the board until they explode again.']] },
  magma_colossus: { setup: 'It starts in the center. ' + RING, tip: 'Know your safe hex before you spend a single die.', rules: [['LAVA', 'When it acts, every hero not on a safe hex takes 23 and is Staggered. Safe hexes go away after that.'], ['TRAIL', 'Fault Line: move the furthest hero a long way, so everyone gets a safe hex.']] },
  comet_caller: { setup: 'It starts in the center and never moves. ' + RING, tip: 'Always soak, and take turns doing it.', rules: [['SOAK', 'A hero on the token takes the soak damage. Token empty: every hero takes the blast. You pick the token’s hex.'], ['STARSTRUCK', 'A soaker is Starstruck until the end of next round. If they soak again, they take double.']] },
  earth_juggernaut: { setup: 'It starts in the center. ' + RING, tip: 'Lead it onto its own fire, and keep off it yourself.', rules: [['HARDENED', 'Every hit from your attacks is halved, rounded down. A 1-damage hit does nothing.'], ['FIRE TOKENS', 'They stay until Detonate. Whenever an attack resolves, a hero standing on one takes 22. The Juggernaut takes 7, never halved.']] },
  crystal_sovereign: { setup: 'She starts in the center and never moves, with 2 crystal pillars: one next to her, one 3 hexes away. ' + RING, who: [[0, -1, 'P'], [0, 3, 'P']], legend: 'P = pillar', tip: 'Break every pillar, then hit her hard.', rules: [['PILLARS', 'They block movement and stop Crystal Lance. When an attack resolves, each deals 8 to every hero next to it.'], ['HARDENED', 'While any pillar stands, every hit on her is halved, rounded down.'], ['SHATTER [4+]', 'Every hero can do this for 1 Energy: remove a pillar next to you.']] },
  plague_abbot: { setup: 'He starts in the center. ' + RING, tip: 'Stand together for the splits, then apart for Miasma.', rules: [['BLIGHT', 'Your healing is halved. At 3 Blight you are Overcome: take 6, you are Staggered, and your Blight goes back to 0.'], ['ALONE', 'If a split hits a lone target, he heals 6.']] },
  eclipse_oracle: { setup: 'She starts in the center and never moves. ' + RING, tip: 'Share the Shadow. Clear it with Eclipse before it reaches 3.', rules: [['TURNING', 'On reveal she faces whoever has the most Shadow. Nobody has any: the closest hero.'], ['SHADOW', 'Every soak gives that hero 1 Shadow. At 3 you are Eclipsed: take 10, she heals 6, and your Shadow goes back to 0.'], ['SOAK', 'A hero on the token takes the soak damage. Token empty: every hero takes the blast.']] },
  powder_baron: { setup: 'He starts in the center. ' + RING, tip: 'Walk his own bombs into him. Keep Armor on whoever dealt damage last.', rules: [['BOMBS', 'After each of his attacks, every bomb crawls 1 hex toward the closest hero.'], ['BOOM', 'A bomb explodes at the end of the round after it was lit, or at once when an attack hits it: 16 to every hero next to it, and 16 to him if he is next to it. It sets off bombs next to it.']] },
  basilisk_matron: { setup: 'She starts in the center. ' + RING, tip: 'Her sides are the safe ground. Take turns being closest.', rules: [['STONE', 'It never fades. At 3 Stone you are Petrified: Staggered, and next round you can’t move yourself (allies can move you). Then it goes back to 0.'], ['TAIL', 'Tail Lash hits everyone in her rear within 2. She doesn’t turn for it.']] },
  iron_warlord: { setup: 'He starts in the center. Roll a die for a corner: one War Drum starts there. ' + RING, corners: true, tip: 'Break the drums, and rotate who deals damage last.', rules: [['WAR DRUMS', '6 Health each. Each one adds 1 more Sunder to every hit he lands, and heals him 1 at the end of the round.'], ['SUNDER', '2 less Armor per stack, up to 3 stacks. It fades by 1 in a round you gain none.']] },
  peak_tyrant: { setup: 'He starts on the summit in the center and never moves. Heroes start within 2 hexes of him.', near: true, cliff: true, tip: 'Never stand with your back to the cliff.', rules: [['CLIFF EDGE', 'The outer ring is the edge. A hero knocked past it falls and is defeated.'], ['KNOCKBACK 2', 'You are pushed 2 straight away from him. A hero or boulder in the way stops you: take 2.'], ['BOULDERS', 'Before each attack, every boulder rolls 1 hex down its line. Anyone in its way takes 46 and is knocked back 2. End of round: anyone next to a boulder is knocked back 2.']] },
  tide_leviathan: { setup: 'He starts in the center. Heroes start within 2 hexes. Place 2 rafts and roll a die for the current.', near: true, water: true, who: [[-4, 1, 'R'], [-4, 2, 'R'], [4, -1, 'R'], [4, -2, 'R']], legend: 'R = raft', phase: 'PHASE 1 · IN THE WATER', tip: 'Keep a hero in front of his mouth, and never stay behind him.', rules: [
      ['WATER', 'End the round in water and not on a raft: lose 6 Health past Armor, and you are Staggered.'], ['TIDE', 'It starts on the outer ring and never covers more than 3 rings. If no hero stands on the hex in front of his mouth at the end of a round, it rises 1 ring.'],
      ['RAFTS', 'They drift 1 hex with the current each round and carry whoever is on them. Current: 1 NE, 2 E, 3 SE, 4 SW, 5 W, 6 NW. At each reveal roll a die: on a 6 it changes (roll again).'], ['TENTACLES', '10 Health each. End of every round: each pulls the closest hero within 2 one hex, then lashes a hero next to it for 10.'], ['AT 0 HEALTH', 'The round ends and he rolls over. Turn to phase 2 and shuffle all the cards it uses.']] },
  twins: { setup: 'The twins start on opposite sides of the center, 2 hexes apart. ' + RING, who: [[0, -1, 'S'], [0, 1, 'L']], noBoss: true, legend: 'S = Sol, L = Luna', phase: 'BOTH TWINS', tip: 'Pull them apart, and don’t let the tether snap.', rules: [
      ['ORBIT', 'Each attack names Sol, Luna or both. A twin it doesn’t name Orbits: it steps 1 toward the closest hero, turns to face them and deals 6 to every hero next to it.'], ['BOND', 'While the twins are within 2 hexes of each other, every hit on them is halved.'], ['SUNDER', '2 less Armor per stack, up to 3. Fades by 1 in a round you gain none.'], ['SOAK', 'On the token: take the soak damage. Empty: every hero takes the blast.'], ['ONE FALLS', 'The round ends. Turn to the survivor’s page and shuffle all the cards it uses.']] },
  behemoth: { setup: 'He starts in the center with 2 plates. ' + RING, tip: 'Save a hit of 10 or more for Reinforce, and trade who deals damage last.', rules: [['PLATING', 'Each plate takes 1 off every hit on him. A hit of 10 or more (before Plating) cracks one.'], ['CRUSHED', 'His hits on you deal +6 per stack, up to 3. Fades by 1 in a round you gain none.'],
      ['AT 2/3 HEALTH', 'Shuffle the 9 into the deck. His plates grow back to 2. Attrition becomes 2.'], ['AT 1/3 HEALTH', 'Shuffle the 10 into the deck. His plates grow back to 2. Attrition becomes 3.']] }
};
/* tide_leviathan phase 2, the surviving twins, the Wee Wizard */
var X = {
  back: { setup: 'He is at one end of the strip. Only his back is dry: 3 hexes wide, along his spine. Move every hero to the closest back hex. Tentacles and rafts are gone.', back: true, phase: 'PHASE 2 · ON HIS BACK', tip: 'Stay on the spine for Deep Dive, and off it for Crest.', rules: [['REACH', 'Every attack from his back reaches him, whatever its Range.'], ['FALLING IN', 'Pushed off his back: lose 12 Health past Armor, and you are Staggered. Climb back on at the start of next round.'], ['NO TURNING', 'He doesn’t move or turn in this phase.']] },
  sol: { setup: 'Sol stays where he is and keeps his Health. Add 10 / 20 / 30 / 40 for 1 / 2 / 3 / 4 heroes.', setupOnly: true, phase: 'SOLAR ECLIPSE · LUNA HAS FALLEN', tip: 'Off the marks, and Armor for the Heavy.', rules: [['ATTRITION 1', 'Every hero loses 1 Health at the end of each round, past Armor.'], ['SUNDER', '2 less Armor per stack, up to 3. Fades by 1 in a round you gain none.']] },
  luna: { setup: 'Luna stays where she is and keeps her Health. Add 10 / 20 / 30 / 40 for 1 / 2 / 3 / 4 heroes.', setupOnly: true, phase: 'LUNAR ECLIPSE · SOL HAS FALLEN', tip: 'Decide who soaks before you attack.', rules: [['SOAK', 'A hero on the token takes the soak damage. Token empty: every hero takes the blast.']] },
  wiz: [
    { setup: 'He starts in the center and never moves. Roll a die for a corner: one crystal grows there. ' + RING, corners: true, phase: 'PHASE 1 · THE CHARGING', tip: 'Block the beams, break the crystals, soak every meteor.', rules: [['SPOILERS', 'Keep the next card of the deck face up. You always know what’s next, in every phase.'], ['CRYSTALS', '3 hits to break, whatever the damage. They grow in the corners.'], ['BEAMS', 'End of round: each crystal beams along the line to him. The first hero on it blocks it and takes 2 past Armor. Unblocked, he heals 16 and his hits deal +2 for the rest of the phase.'], ['ROCKS', 'An unsoaked meteor leaves a rock: terrain, 3 hits to break. A rock stops a beam.'], ['AT 0 HEALTH', 'The round ends. Remove the crystals, keep the rocks, and turn to phase 2.']] },
    { setup: 'Roll a die for his corner. The Orb lands in the opposite one. One Sentry rises next to him.', corners: true, phase: 'PHASE 2 · GET BACK THE ORB', tip: 'Seize the Orb, pass it on, and hide behind a Sentry.', rules: [['THE ORB', 'He takes half damage unless a hero holds it. Seize the Orb [Any], 1 Energy, on its hex. Putting it down is free.'], ['HOLDING IT', 'Only Items and Skills. It burns 3, 5, 7... past Armor at the end of each round you hold it.'], ['SENTRIES', '20 Health. After each attack they walk 1 toward the Orb or its holder. One that reaches it: 14 to every hero, and that Sentry is gone.'], ['ROCKS', 'They stay from phase 1: terrain, 3 hits to break. They stop the Annihilation Beam.'], ['AT 0 HEALTH', 'The round ends. Remove the Orb and the Sentries, keep the rocks, and turn to phase 3.']] },
    { setup: 'He stays where he is. Every other row is lava. Round 1 of this phase: the orange rows. Then the rows swap every round.', lava: true, phase: 'PHASE 3 · UNBOUND', tip: 'Get behind him on Sword Sweep, and lure him onto the meteors.', rules: [['LAVA', 'Entering a lava hex costs 2. Ending the round on one costs 4. Both past Armor.'], ['METEORS', 'They land at the end of the next round. A hero on it soaks 4. He is on it: he takes 16. Nobody: 16 to every hero and a rock.'], ['ROCKS', 'Every rock on the board adds +2 to his hits. 3 hits to break.'], ['BASTION', 'Its shield is 8 / 15 / 23 / 30 for 1 / 2 / 3 / 4 heroes. Hits from his rear count double against it.'], ['RAGE QUIT', 'Still standing after 12 rounds of this phase? He quits, and you lose.']] }]
};

var MECH = { storm_herald: ['TURNING', 'RINGS FEED IT'], gale_roc: ['WIND', 'DOWNWIND', 'BLOWN AWAY'], cinder_wyrm: ['SCORCHED'], tusk_matriarch: ['BOARS', 'HARDENED'], rune_warden: ['RUNES FEED IT', 'TWO LAYERS'], magma_colossus: ['LAVA'],
  comet_caller: ['STARSTRUCK'], earth_juggernaut: ['HARDENED', 'FIRE TOKENS'], crystal_sovereign: ['HARDENED', 'PILLARS', 'SHATTER [4+]'], plague_abbot: ['BLIGHT', 'ALONE'], eclipse_oracle: ['TURNING', 'SHADOW'], powder_baron: ['BOMBS', 'BOOM'], basilisk_matron: ['STONE'],
  iron_warlord: ['WAR DRUMS'], peak_tyrant: ['CLIFF EDGE', 'BOULDERS'], tide_leviathan: ['WATER', 'TIDE', 'RAFTS', 'TENTACLES', 'AT 0 HEALTH', 'REACH', 'FALLING IN', 'NO TURNING'], twins: ['ORBIT', 'BOND', 'ONE FALLS'],
  behemoth: ['PLATING', 'CRUSHED', 'AT 2/3 HEALTH', 'AT 1/3 HEALTH'], mad_mage: ['SPOILERS', 'CRYSTALS', 'BEAMS', 'ROCKS', 'AT 0 HEALTH', 'THE ORB', 'HOLDING IT', 'SENTRIES', 'LAVA', 'METEORS', 'BASTION', 'RAGE QUIT'] };
function isMech(p, k) { return k.indexOf('ATTRITION') === 0 || (MECH[p.id] || []).indexOf(k) >= 0; }
var FIT = {}; try { FIT = JSON.parse(fs.readFileSync(__dirname + '/fit.json', 'utf8')); } catch (e) { }
var LEVEL = ['.pg{font-size:18px;gap:20px}th,td{padding:10px 10px}thead th{font-size:14px}.an{font-size:19.5px}.k{font-size:20px}.sm{font-size:16px}.tip{font-size:18px!important}.rules{gap:11px 22px}.lg{font-size:15px}.tg{font-size:13px}',
  '.pg{font-size:16.5px;gap:17px}th,td{padding:8px 10px}thead th{font-size:13.5px}.an{font-size:18px}.k{font-size:19px}.sm{font-size:15px}.tip{font-size:16.5px!important}.rules{gap:9px 20px}.lg{font-size:14px}',
  '.pg{font-size:15.5px;gap:15px}th,td{padding:7px 9px}.sm{font-size:14.5px}.rules{gap:8px 18px}', '',
  '.pg{font-size:13.6px;line-height:1.25;gap:10px}th,td{padding:4px 8px}.sm{font-size:13px;line-height:1.22}.rules{gap:4px 16px}.rl{padding-top:3px}.an{font-size:15.5px}.tg{margin-top:2px}',
  '.pg{font-size:13px;line-height:1.2;gap:8px;padding-top:36px}th,td{padding:3px 7px}.sm{font-size:12.6px;line-height:1.17}.rules{gap:3px 16px}.rl{padding-top:2px}.an{font-size:15px}.tg{margin-top:1px}.w{width:21px;height:21px}'];
var PAGES = [];
S.bosses.forEach(function (b) {
  var hp = function (v, two) { return [1, 2, 3, 4].map(function (n) { return Math.round(two ? v * n / 2 : v * (1 + .5 * (n - 1))); }); };
  var base = { id: b.id, name: b.n.replace(/^The /, 'The '), tier: b.tier, color: dark(b.color), attr: b.attrition, drops: b.drops, facing: true };
  if (b.id === 'tide_leviathan') { PAGES.push(Object.assign({}, base, B[b.id], { file: 'TideLeviathan1', cards: b.cards, hp: hp(b.hp, 1), drops: null }), Object.assign({}, base, X.back, { file: 'TideLeviathan2', cards: b.back.cards, hp: hp(b.back.hp, 1) })); return; }
  if (b.id === 'twins') { PAGES.push(Object.assign({}, base, B.twins, { file: 'SolAndLuna', cards: b.cards, hps: [['SOL', hp(b.twins.sol.hp, 1)], ['LUNA', hp(b.twins.luna.hp, 1)]], drops: null }),
      Object.assign({}, base, X.sol, { name: 'Sol', color: dark(b.twins.sol.color), file: 'SolAlone', cards: b.twins.sol.grief, keep: true, attr: null }), Object.assign({}, base, X.luna, { name: 'Luna', color: dark(b.twins.luna.color), file: 'LunaAlone', cards: b.twins.luna.grief, keep: true })); return; }
  if (b.id === 'mad_mage') { b.phases.forEach(function (p, i) { PAGES.push(Object.assign({}, base, X.wiz[i], { file: 'WeeWizard' + (i + 1), cards: p.cards, hp: hp(p.hp, 1), drops: null, last: i === 2 })); }); return; }
  PAGES.push(Object.assign({}, base, B[b.id], { file: b.n.replace(/[^A-Za-z]/g, ''), cards: b.cards.concat((b.stages || []).map(function (s) { return s.card; })), hp: hp(b.hp, b.two) }));
});
PAGES.forEach(function (p, i) { p.no = i + 2; });
var LOOT = {}; [1, 2, 3, 4, 5].forEach(function (t, i) { LOOT[t] = PAGES.length + 2 + i; });

/* ---------- pieces ---------- */
function auto(p) {      // reminders for keywords this page's attacks use
  var r = [], t = p.cards.map(function (c) { return c.t; }).join(' '), op = p.cards.filter(function (c) { return c.opening; }), has = function (k) { return p.rules.some(function (x) { return x[0].indexOf(k) === 0; }); };
  if (/Hardened/.test(t) && !has('HARDENED')) r.push(['HARDENED', 'Every hit is halved, rounded down: 1 damage does nothing.']);
  if (p.cards.some(function (c) { return c.linger; })) r.push(['LINGER', 'Leave the card out. The attack happens again at the end of next round, after the new one.']);
  if (/split damage/.test(t)) r.push(['SPLIT', 'Shared evenly by the target and every hero next to them, rounded up. Alone: double.']);
  if (/Cleave/.test(t)) r.push(['CLEAVE', 'It also hits every other hero in the boss’s front, within its Range.']);
  if (/Heavy/.test(t)) r.push(['HEAVY', 'If more than half of it gets through your Armor, you are Staggered.']);
  if (op.length) { var ns = op.map(function (c) { return c.opening; }).filter(function (x, i, a) { return a.indexOf(x) === i; }); r.push(['OPENING ' + ns.join(' / '), 'Next round the boss doesn’t turn on reveal, and each hero’s first attack from the rear deals +' + ns.join(' or +') + '.']); }
  if (p.attr && !has('ATTRITION')) r.push(['ATTRITION ' + p.attr, 'Every hero loses ' + p.attr + ' Health at the end of each round, past Armor.']);
  if (/Stagger|Heavy/i.test(t + JSON.stringify(p.rules))) r.push(['STAGGERED', '1 less Energy next round. Never more than 1.']);
  return r;
}
function hexmap(p) {
  var s = p.cards.length > 6 ? 11.4 : 12.6, o = [], w = s * Math.sqrt(3) * 9 + 6, h = s * 1.5 * 8 + s * 2 + 6, C = { '4,-4': 1, '4,0': 2, '0,4': 3, '-4,4': 4, '-4,0': 5, '0,-4': 6 };
  for (var q = -4; q <= 4; q++) for (var r = -4; r <= 4; r++) { if (Math.abs(q + r) > 4) continue;
    var d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)), x = s * Math.sqrt(3) * (q + r / 2), y = s * 1.5 * r, f = '#fff', tx = null, tc = '#221C16';
    var ctr = p.back ? (q === 4 && r === 0) : d === 0 && !p.noBoss && !(p.corners && /PHASE 2/.test(p.phase || '')) && !p.lava;
    if (p.near ? d === 1 || d === 2 : d === 4 && !p.back && !p.lava && !(p.phase && /PHASE 2/.test(p.phase))) f = '#CFE3C2';
    if (d === 4 && p.cliff) f = '#F2C9BF'; if (d === 4 && p.water) f = '#BFD9EA'; if (p.back) f = Math.abs(r) <= 1 ? '#CFE3C2' : '#BFD9EA'; if (p.lava && Math.abs(r) % 2 === 1) f = '#F3C48E';
    if (ctr) { f = p.color; tx = '★'; tc = '#fff'; }
    (p.who || []).forEach(function (z) { if (z[0] === q && z[1] === r) { tx = z[2]; f = '#EADFC8'; } });
    if (p.corners && C[q + ',' + r]) { tx = C[q + ',' + r]; f = '#EADFC8'; }
    var pts = [0, 1, 2, 3, 4, 5].map(function (i) { var a = Math.PI / 180 * (60 * i - 30); return (x + s * Math.cos(a)).toFixed(1) + ',' + (y + s * Math.sin(a)).toFixed(1); }).join(' ');
    o.push('<polygon points="' + pts + '" fill="' + f + '" stroke="#8A7A60" stroke-width="1"/>'); if (tx) o.push('<text x="' + x.toFixed(1) + '" y="' + (y + 4.6).toFixed(1) + '" text-anchor="middle" font-size="13" font-weight="800" fill="' + tc + '">' + tx + '</text>'); }
  return '<svg style="flex:none" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" viewBox="' + [-w / 2, -h / 2, w, h].map(function (v) { return v.toFixed(1); }).join(' ') + '" aria-hidden="true">' + o.join('') + '</svg>';
}
function legend(p) { var l = [];
  if (p.back) l = [['#CFE3C2', 'His back'], ['#BFD9EA', 'Water']]; else if (p.lava) l = [['#F3C48E', 'Lava, round 1']]; else { if (!/PHASE 2/.test(p.phase || '')) l.push(['#CFE3C2', 'Heroes start here']); if (p.cliff) l.push(['#F2C9BF', 'Cliff edge']); if (p.water) l.push(['#BFD9EA', 'Water']); if (p.corners) l.push(['#EADFC8', 'Corner by die roll']); }
  if (p.legend) l.push(['#EADFC8', p.legend]);
  return l.map(function (x) { return '<div class="lg"><i style="background:' + x[0] + '"></i>' + x[1] + '</div>'; }).join(''); }
function dots(from, n) { var s = ''; for (var i = 0; i < n; i++) s += '<span class="w">' + (from + i) + '</span>'; return s; }
function track(rows) { return '<div class="trk">' + rows.map(function (r) { return '<div class="tr"><span class="trl">' + r[0] + '</span>' + dots(r[2] || 0, r[1]) + '</div>'; }).join('') + '</div>'; }
function pips(n) { var s = ''; for (var i = 0; i < n; i++) s += '<i class="pp"></i>'; return '<span class="pps" role="img" aria-label="' + n + ' Energy">' + s + '</span>'; }
function lab(t) { return '<h2 class="lab">' + t + '</h2>'; }
var CSS = `body{margin:0}
.pg{width:816px;height:1056px;box-sizing:border-box;background:#fff;color:#221C16;font-family:'Alegreya Sans',sans-serif;padding:42px 44px 40px;display:flex;flex-direction:column;gap:13px;position:relative;overflow:hidden;font-size:14.5px;line-height:1.32}
.band{flex:none;background:var(--c);color:#fff;border-radius:10px;padding:9px 20px 10px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.bn{margin:0;font-family:'Alegreya SC',serif;font-size:34px;font-weight:800;line-height:1}
.bs{font-size:13px;font-weight:700;letter-spacing:.08em;margin-top:3px}
.pill{flex:none;border:2px solid #fff;border-radius:99px;padding:4px 13px;font-size:13px;font-weight:800;letter-spacing:.08em;white-space:nowrap}
.lab{margin:0 0 6px;font-size:13px;font-weight:800;letter-spacing:.1em;color:var(--c);line-height:1.1}
.row{display:flex;gap:22px}
.hpt{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.hpc{border:1.5px solid #B9AA8C;border-radius:7px;padding:4px 2px 5px;text-align:center;font-size:12.5px;line-height:1.1}
.hpc b{display:block;font-size:25px;line-height:1}
.trk{display:flex;flex-direction:column;gap:6px}
.tr{display:flex;align-items:center;gap:4px}
.trl{width:66px;flex:none;font-size:13px;font-weight:700}
.w{width:23px;height:23px;flex:none;border-radius:50%;box-sizing:border-box;border:1.5px solid #8A7A60;display:flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:700;color:#5E5245}
.lg{display:flex;align-items:center;gap:7px;font-size:13px}
.lg i{width:13px;height:13px;border-radius:3px;border:1px solid #8A7A60;flex:none}
table{width:100%;border-collapse:separate;border-spacing:0;border:1.5px solid var(--c);border-radius:8px;overflow:clip}
th,td{text-align:left;vertical-align:top;padding:6px 9px;border-bottom:1px solid #CDBFA6;font-weight:400}
thead th{font-size:12.5px;font-weight:800;color:var(--c);padding:5px 9px;border-bottom:1.5px solid var(--c)}
tbody tr:last-child>*{border-bottom:0}
.k{font-size:17px;font-weight:800;color:var(--c);line-height:1.15;white-space:nowrap}
.an{font-size:16.5px;font-weight:800;line-height:1.1}
.tg{display:inline-block;border:1.5px solid var(--c);color:var(--c);border-radius:4px;font-size:12px;font-weight:800;letter-spacing:.03em;padding:0 5px;margin:4px 4px 0 0;line-height:1.35}
.pps{display:flex;gap:3px;padding-top:4px}
.pp{width:11px;height:11px;border-radius:50%;background:var(--c)}
.rules{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px}
.rl{border-top:1.5px solid #CDBFA6;padding-top:5px}
.rl b.r{color:var(--c);letter-spacing:.03em;margin-right:5px}
.pg>*{flex-shrink:0}
.mech{border:2px solid var(--c);border-radius:10px;overflow:hidden;background:var(--t)}
.mh{display:flex;justify-content:space-between;align-items:center;gap:12px;background:var(--c);color:#fff;padding:4px 13px 5px;font-size:13px;font-weight:700}
.mh h2{margin:0;font-size:15.5px;font-weight:800;letter-spacing:.08em;line-height:1.2}
.mg{columns:2;column-gap:24px;padding:9px 13px 4px;font-size:1.05em}
.mg>div{break-inside:avoid;padding-bottom:8px}
.mg.one{columns:1}
.mb{display:inline-block;background:var(--c);color:#fff;border-radius:4px;padding:0 7px;margin-right:7px;font-size:.9em;letter-spacing:.04em;line-height:1.4}
.kw{font-size:.92em}
.tip{font-size:16px;font-style:italic;line-height:1.3}
.note{border:1.5px dashed #8A7A60;border-radius:8px;padding:7px 12px}
.foot{position:absolute;left:44px;right:44px;bottom:20px;display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#5E5245}
.ch{border:1.5px solid;border-radius:4px;padding:0 3px;font-size:.88em;margin:0 1px;white-space:nowrap}
.chR{color:#A82A20}.chY{color:#7A5A00}.chB{color:#24529A}
.bx{display:inline-block;width:14px;height:14px;border:1.5px solid #221C16;border-radius:3px;vertical-align:-2px;margin-right:6px;box-sizing:border-box}
.sm{font-size:13.5px;line-height:1.28}`;
var FONTS = 'https://fonts.googleapis.com/css2?family=Alegreya+SC:wght@800&amp;family=Alegreya+Sans:ital,wght@0,400;0,500;0,700;0,800;1,400&amp;display=swap';
function page(file, title, color, body, extra) {
  var h = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="${FONTS}">
<style>
${CSS}
${extra || ''}
${LEVEL[FIT[file] == null ? 3 : FIT[file]]}
</style>
</helmet>
<div class="pg" style="--c:${color};--t:${tint(color)}">
${body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${W},"height":${H}}}'>
class Component extends DCLogic {
renderVals() { return {}; }
}
</script>
</body>
</html>
`;
  fs.writeFileSync(OUT + file + '.dc.html', h); }
function foot(l, n) { return '<div class="foot"><span>Tales of Sirk · ' + l + '</span><span>' + n + '</span></div>'; }

/* ---------- boss pages ---------- */
function bossPage(p) {
  var k = 0, total = p.cards.reduce(function (t, c) { return t + c.count; }, 0), stage = p.id === 'behemoth';
  var start = stage ? 8 : total;
  p.keys = [];
  var rows = p.cards.map(function (c) { var ks = RANK.slice(k, k + c.count); k += c.count; p.keys.push([c.n, ks]);
    var tags = (c.shuffle ? ['SHUFFLE'] : []).concat(c.linger ? ['LINGER'] : []).concat(c.opening ? ['OPENING ' + c.opening] : []);
    return '<tr><th scope="row"><span class="k">' + ks.join(' ') + '</span></th><td><div class="an">' + esc(c.n) + '</div>' + tags.map(function (t) { return '<span class="tg">' + t + '</span>'; }).join('') + '</td><td>' + pips(c.e) + '</td><td>' + esc(target(c)) + rgLine(c) + '</td><td>' + atkText(c) + '</td></tr>'; }).join('\n');
  if (k > 10) throw new Error(p.file + ' needs ' + k + ' cards');
  var hpBox = function (v) { return '<div class="hpt">' + v.map(function (x, i) { return '<div class="hpc"><b>' + x + '</b>' + (i + 1) + (i ? ' heroes' : ' hero') + '</div>'; }).join('') + '</div>'; };
  var big = p.hp && p.hp[3] >= 100, tr = function () { return track((big ? [['Hundreds', 4]] : []).concat([['Tens', 10], ['Ones', 10]])); };
  var left = p.hps ? p.hps.map(function (h) { return '<div>' + lab(h[0] + '’S HEALTH') + hpBox(h[1]) + '<div style="height:7px"></div>' + tr() + '</div>'; }).join('')
    : p.keep ? '<div>' + lab('HEALTH') + track([['Hundreds', 2], ['Tens', 10], ['Ones', 10]]) + '</div>' : '<div>' + lab('HEALTH') + hpBox(p.hp) + '</div><div>' + tr() + '</div>';
  var setup = p.setupOnly ? '<div style="flex:1">' + lab('SETUP') + '<div>' + esc(p.setup) + '</div><div class="tip" style="margin-top:9px">' + esc(p.tip) + '</div></div>'
    : '<div style="flex:1;min-width:0">' + lab('SETUP') + '<div style="display:flex;gap:14px;align-items:center">' + hexmap(p) + '<div style="display:flex;flex-direction:column;gap:6px;min-width:0">' + legend(p) + '<div class="sm">' + esc(p.setup) + '</div><div class="tip" style="font-size:15px">' + esc(p.tip) + '</div></div></div></div>';
  var all = p.rules.concat(auto(p)), mech = all.filter(function (r) { return isMech(p, r[0]); }), rem = all.filter(function (r) { return !isMech(p, r[0]); });
  var mechBox = !mech.length ? '' : '<section class="mech"><div class="mh"><h2>BOSS MECHANICS</h2><span>Know these before you start</span></div><div class="mg' + (mech.length === 1 ? ' one' : '') + '">' + mech.map(function (r) { return '<div><b class="mb">' + esc(r[0]) + '</b>' + esc(r[1]) + '</div>'; }).join('') + '</div></section>\n';
  var rules = rem.map(function (r) { return '<div class="rl"><b class="r">' + esc(r[0]) + '</b>' + esc(r[1]) + '</div>'; }).join('');
  var use = 'Use A to ' + RANK[start - 1] + ' (' + start + ' cards)' + (stage ? '. The 9 and 10 join later' : '');
  var drops = '';
  if (p.drops && p.drops.length && p.tier > 0) drops = '<div class="note"><b>Won?</b> Roll for loot on page ' + LOOT[p.tier] + '.</div>';
  else if (p.drops && p.drops.length) { var g = S.v5goldCard[p.tier];
    var loot = p.tier === 0 ? '<b>Loot:</b> the first time you win, every hero gets Acid Blast. After that, each hero rolls a die for a drop (5 or 6: roll again).' : '<b>Loot:</b> each hero rolls a die. <b>1–2:</b> roll again for a drop (5 or 6: reroll' + (p.tier === 5 ? '; so is one your class can’t use' : '') + '). <b>3–6:</b> gain <b>' + g + ' Gold</b>.' + (p.tier === 5 ? ' Then every hero also draws a Relic.' : '');
    drops = '<div>' + lab('DROPS') + '<table class="sm"><thead><tr><th scope="col" style="width:7%">Roll</th><th scope="col" style="width:25%">Drop</th><th scope="col" style="width:14%">Cost</th><th scope="col" style="width:44%">Effect</th><th scope="col" style="width:10%">Sells for</th></tr></thead><tbody>' +
      p.drops.map(function (id, i) { var a = A[id], type = a.cap ? 'Capstone' : a.type === 'Wep' ? 'Weapon' : a.type, who = a.cls === 'boss' || a.cls === 'all' ? '' : ' · ' + a.cls;
        return '<tr><th scope="row"><span class="k">' + (i + 1) + '</span></th><td><b>' + esc(a.n) + '</b><br>' + type + who + '</td><td>' + (a.c ? '<b>' + costTxt(a) + '</b>' + (a.e === 0 ? '<br>Free' : '') : 'Always on') + (a.rg ? '<br>' + rgTxt(a) : '') + '</td><td>' + actTxt(a) + '</td><td><b>' + S.gold[a.tier] + '</b> Gold</td></tr>'; }).join('\n') + '</tbody></table><div style="margin-top:7px">' + loot + '</div></div>'; }
  else if (p.last) drops = '<div class="note tip">Beat him and the campaign is won. No loot, just glory!</div>';
  var body = '<header class="band"><div><h1 class="bn">' + esc(p.name) + '</h1><div class="bs">' + esc(REG[p.tier]) + (p.phase ? ' · ' + p.phase : '') + '</div></div><span class="pill">' + (p.tier === 6 ? 'FINAL BOSS' : 'TIER ' + p.tier + ' BOSS') + '</span></header>\n' +
    '<div class="row"><div style="width:336px;flex:none;display:flex;flex-direction:column;gap:9px">' + left + '</div>' + setup + '</div>\n' + mechBox +
    '<div>' + '<div style="display:flex;justify-content:space-between;align-items:baseline">' + lab('ATTACKS') + '<span style="font-weight:700">' + use + '</span></div><table><thead><tr><th scope="col" style="width:9%">Cards</th><th scope="col" style="width:18%">Attack</th><th scope="col" style="width:9%">Energy</th><th scope="col" style="width:14%">Target</th><th scope="col" style="width:50%">What it does</th></tr></thead><tbody>' + rows + '</tbody></table></div>\n' +
    (rem.length ? '<div class="kw">' + lab('KEYWORDS ON THIS PAGE') + '<div class="rules">' + rules + '</div></div>\n' : '') + drops + '\n' + foot(esc(p.name) + (p.phase ? ' · ' + p.phase.split(' · ')[0].toLowerCase().replace(/^./, function (x) { return x.toUpperCase(); }) : ''), 'Page ' + p.no);
  page(p.file, p.name.replace(/&/g, 'and'), p.color, body, p.dense || '');
}

/* ---------- loot pages, one per Tier ---------- */
function lootPage(t) {
  var bs = S.bosses.filter(function (b) { return b.tier === t; }), g = S.v5goldCard[t], sell = S.gold[A[bs[0].drops[0]].tier], c = '#5A4210';
  var blocks = bs.map(function (b) { return '<section style="--c:' + dark(b.color) + '">' + lab(esc(b.n).toUpperCase()) + '<table class="sm"><thead><tr><th scope="col" style="width:9%">Roll</th><th scope="col" style="width:32%">Drop</th><th scope="col" style="width:59%">Effect</th></tr></thead><tbody>' + b.drops.map(function (id, i) { var a = A[id], ty = a.cap ? 'Capstone' : a.type === 'Wep' ? 'Weapon' : a.type, who = a.cls === 'boss' || a.cls === 'all' ? '' : ', ' + a.cls;
      return '<tr><th scope="row"><span class="k">' + (i + 1) + '</span></th><td><b>' + esc(a.n) + '</b><br>' + ty + who + '<br>' + (a.c ? '<b>' + costTxt(a) + '</b>' + (a.e === 0 ? ' Free' : '') : a.cap ? 'Upgrade' : 'Always on') + (a.rg ? ', ' + rgTxt(a) : '') + '</td><td>' + actTxt(a) + (a.gvx || S.gold[a.tier] === sell ? '' : ' <b>Sells for ' + S.gold[a.tier] + '.</b>') + '</td></tr>'; }).join('\n') + '</tbody></table></section>'; });
  page('LootTier' + t, 'Tier ' + t + ' loot', c, '<header class="band"><div><h1 class="bn">Tier ' + t + ' loot</h1><div class="bs">' + esc(REG[t]) + '</div></div><span class="pill">EACH SELLS FOR ' + sell + ' GOLD</span></header>' +
    '<div style="font-size:15.5px;line-height:1.38"><b>After a win, each hero rolls a die.</b> <b>1–2:</b> roll again and take that drop from the boss you beat (5 or 6: reroll' + (t === 5 ? '; also reroll a drop your class can’t use' : '') + '). Write it on your player sheet. <b>3–6:</b> gain <b>' + g + ' Gold</b>.' + (t === 5 ? ' Then every hero also draws a Relic.' : '') + ' Last, roll for a Consumable: on a 4 or more, draw one.</div>' +
    '<div style="display:flex;gap:20px;align-items:flex-start">' + [0, 1].map(function (k) { return '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:13px">' + blocks.filter(function (x, i) { return (i % 2) === k; }).join('') + '</div>'; }).join('') + '</div>' + foot('Tier ' + t + ' loot', 'Page ' + LOOT[t])); }

/* ---------- opening page ---------- */
function intro() {
  var c = '#5A3420', by = {}; PAGES.forEach(function (p) { (by[p.tier] = by[p.tier] || []).push(p); });
  var toc = Object.keys(by).map(function (t) { var seen = {}; return '<div style="break-inside:avoid"><b style="color:var(--c)">' + (t === '6' ? 'Final boss' : 'Tier ' + t) + '</b>' + by[t].filter(function (p) { if (seen[p.id]) return false; seen[p.id] = 1; return true; }).map(function (p) { var l = by[t].filter(function (q) { return q.id === p.id; }), n = l[0].no + (l.length > 1 ? '–' + l[l.length - 1].no : ''); return '<div style="display:flex;justify-content:space-between;gap:8px"><span>' + esc(p.name) + '</span><span>' + n + '</span></div>'; }).join('') + '</div>'; }).join('') + '<div style="break-inside:avoid"><b style="color:var(--c)">Loot, Tiers 1–5</b><div style="display:flex;justify-content:space-between"><span>One page a Tier</span><span>' + LOOT[1] + '–' + LOOT[5] + '</span></div></div>';
  var step = function (n, h, t) { return '<div style="display:flex;gap:12px"><span class="n">' + n + '</span><div><b>' + h + '</b> ' + t + '</div></div>'; };
  var word = function (a, b) { return '<div class="rl"><b class="r">' + a + '</b>' + b + '</div>'; };
  page('Main', 'How to use the boss book', c, '<header class="band"><div><h1 class="bn">The Boss Book</h1><div class="bs">Playtest edition · one page per boss or phase</div></div><span class="pill">TALES OF SIRK</span></header>' +
    '<div class="row"><div style="flex:1">' + lab('WHAT YOU NEED') + '<div style="font-size:16px;line-height:1.4">Ace to 10 of one suit from a regular deck of cards, your dice, the hex board, and one player sheet per hero. Slip the pages into sheet protectors and you can mark Health and Gold with a dry-erase pen.</div></div></div>' +
    '<div>' + lab('BUILD THE BOSS DECK') + '<div style="font-size:16px;line-height:1.4">Each boss page says which cards it uses, like <b>A to 8</b>. Shuffle those and put the rest away. In the attack table, <b>A 2 3</b> means the Ace, the 2 and the 3 are all that attack. <b>Boss mechanics</b> are always in play, so read them before the fight. <b>Keywords</b> are only reminders.</div></div>' +
    '<div>' + lab('EACH ROUND') + '<div style="display:flex;flex-direction:column;gap:9px;font-size:16px;line-height:1.35">' +
    step(1, 'Reveal.', 'Flip the top card and find its attack. The dots are every hero’s Energy this round. If the target is the closest or furthest hero, the boss turns to face them. Do anything marked <b>On reveal</b>.') +
    step(2, 'Roll.', 'Each hero draws 4 dice, plus 1 for each Intellect, and rolls them.') + step(3, 'Act.', 'Spend dice and Energy on actions, in any order.') +
    step(4, 'Boss attacks.', 'Do what the table says. The boss moves only if it says so, and misses if its target is out of Range.') +
    step(5, 'Clean up.', 'Lingering attacks hit again, then end-of-round rules. Leftover dice go to Countdowns or your discard.') + '</div></div>' +
    '<div>' + lab('WORDS ON EVERY PAGE') + '<div class="rules">' + word('SHUFFLE', 'After this attack, shuffle the used cards back into the deck.') + word('LINGER', 'Leave the card out. The attack happens again at the end of next round. It stays out of a shuffle until then.') +
    word('FRONT AND REAR', 'The 3 hexes next to the boss on the side its arrow points to are its front. The 3 behind are its rear.') + word('MARKED', 'Anyone on a marked hex when the boss attacks is hit. The marks don’t move.') + word('LAST TO DEAL DAMAGE', 'The last hero to damage the boss this round. Nobody did? You choose.') + word('TIES', 'You choose.') + '</div></div>' +
    '<div>' + lab('GOLD, FOR PLAYTESTS') + '<div style="font-size:16px;line-height:1.4">No Gold cards. Mark Gold on your player sheet. Between fights, cross out an action to sell it for its Gold value, then pay exact prices. Heroes can pool their Gold.</div></div>' +
    '<div>' + lab('BOSSES') + '<div style="columns:4;column-gap:22px;font-size:13.5px;line-height:1.38">' + toc + '</div></div>' + foot('Boss book', 'Page 1'), '.n{flex:none;width:25px;height:25px;border-radius:50%;background:var(--c);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:15px}');
}

/* ---------- player sheets ---------- */
var P = {
  Rogue: ['#3D4150', 'Darts in, stabs, darts out. Deadliest from behind the boss.', 'After you move, your first attack this round deals +1 damage, and +1 more from the boss’s rear.', 'Reroll any number of dice in your hand. Your next action this round costs 0 Energy.'],
  Warrior: ['#8E2B23', 'The wall your team hides behind. Decides who the boss hits.', 'Armor you gain also covers one ally next to you.', 'Choose which hero the boss’s single-target attack hits this round, and gain 3 Armor this round.'],
  Archer: ['#2F5E3A', 'Picks the boss apart from across the board. The further, the harder.', 'Your ranged attacks deal +1 damage for each hex past 3 between you and the target.', 'Move up to 3. Your next attack this round deals +2 damage.'],
  Mage: ['#33408F', 'Saves up dice for one spectacular round.', 'Keep up to 2 unspent dice for next round.', 'Gain 1 Energy this round.'],
  Cleric: ['#7A5212', 'Keeps everyone standing, and shares dice with friends.', 'Once per round, give an ally one of the dice in your hand.', 'Heal yourself and each ally within 2 hexes for 4. Healing past full Health becomes Armor this round.'],
  Barbarian: ['#7D3F14', 'Gets hit, gets mad, hits back harder.', 'If you took damage last round, your first attack this round deals +1 damage.', 'Take 2 damage. Your next attack this round deals +3 damage.'] };
function player(cls) {
  var p = P[cls], act = S.backgrounds[cls].n, st = S.classes[cls].start, k3 = S.v5kit(cls, 3), k5 = S.v5kit(cls, 5), util = A[S.v5classDrops[cls]];
  var cell = function (a, bought, gone) { return gone ? '<td class="sm">–</td>' : '<td class="sm">' + (bought ? '<span class="bx"></span>' : '') + '<b>' + esc(a.n) + '</b>' + '<br>' + actTxt(a) + '</td>'; };
  var hdr = function (a, name) { return '<th scope="row"><b>' + costTxt(a) + '</b>' + (a.rg ? '<br><span class="sm">' + rgTxt(a) + '</span>' : '') + (a.e === 2 ? '<br><span class="sm">2 Energy</span>' : '') + '</th>'; };
  var gear = [0, 1, 2, 3].map(function (i) { var id = st[i], a1 = A[id], a3 = i === 3 ? A[id + '_s3'] : A[k3[i]], a5 = i === 3 ? A[id + '_s5'] : A[k5[i]], shoes = i === 2;
    if (shoes) return '<tr>' + '<th scope="row"><b>[Odd]</b><br><span class="sm">Tier 3: [Any]</span></th>' + cell(a1) + cell(a3, 1) + '<td class="sm"><span class="bx"></span><b>' + esc(util.n) + ' ' + costTxt(util) + '</b>' + (util.e === 0 ? ' Free' : '') + '<br>' + actTxt(util) + '</td></tr>';
    return '<tr>' + hdr(a1) + cell(a1) + cell(a3, 1) + cell(a5, 1) + '</tr>'; }).join('\n');
  var blank = ''; for (var i = 0; i < 6; i++) blank += '<tr style="height:27px"><td><br></td><td><br></td><td><br></td><td><br></td><td><br></td></tr>';
  var buy = function (t) { return '<div>' + t + '<br>' + [6, 12, 24].map(function (g) { return '<span style="white-space:nowrap;margin-right:12px"><span class="bx" style="margin-right:4px"></span>' + g + ' Gold</span>'; }).join('') + '</div>'; };
  page('Player' + cls, cls + ' player sheet', p[0], '<header class="band"><div><h1 class="bn">' + cls + '</h1><div class="bs" style="letter-spacing:.02em">' + p[1] + '</div></div><div style="flex:none;width:250px;border-bottom:2px solid #fff;font-size:13px;font-weight:700;padding-top:26px">Hero name</div></header>' +
    '<div class="row"><div style="flex:1">' + lab('HEALTH') + track([['Tens', 10], ['Ones', 10]]) + '<div class="sm" style="margin-top:6px">Start fights at 20. Tier 4: 30. Tier 5 and up: 40.</div></div><div style="flex:1">' + lab('GOLD') + track([['Tens', 10], ['Ones', 10]]) + '<div class="sm" style="margin-top:6px">Sell an action for its Gold value. Pay exact prices.</div></div></div>' +
    '<div>' + lab('STUCK ON YOU') + '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13.5px">' + ['Blight', 'Shadow', 'Stone', 'Sunder', 'Crushed'].map(function (n) { return '<span style="display:inline-flex;align-items:center;gap:3px"><b style="margin-right:3px">' + n + '</b>' + dots(1, 3) + '</span>'; }).join('') + '<b><span class="bx" style="margin-right:4px"></span>Staggered</b></div></div>' +
    '<div class="row"><div style="flex:1">' + lab('CLASS PASSIVE · ALWAYS ON') + '<div style="font-size:15.5px">' + p[2] + '</div><div class="sm" style="margin-top:8px"><b>Dice:</b> pool of 5 red, 5 yellow, 5 blue. Draw 4, plus 1 for each Intellect.<br><b>Strike</b> [Any]: 1 damage next to you. <b>Swift Step</b> [Any]: move 1.</div></div><div style="flex:1">' + lab('CLASS ACTIVE · ' + esc(act).toUpperCase() + ' [12!]') + '<div style="display:flex;gap:12px"><div style="flex:1;font-size:15.5px">' + p[3] + '</div><div style="flex:none;width:132px;height:62px;box-sizing:border-box;border:2px dashed var(--c);border-radius:8px;font-size:12.5px;display:flex;align-items:center;justify-content:center;text-align:center;padding:4px">Park dice here.<br>Use it at 12, for free.</div></div></div></div>' +
    '<div>' + lab('YOUR CLASS GEAR') + '<table><thead><tr><th scope="col" style="width:14%">Cost</th><th scope="col" style="width:28%">You start with (sells for 1)</th><th scope="col" style="width:29%">Tier 3: 6 Gold (sells for 4)</th><th scope="col" style="width:29%">Tier 5: 24 Gold (sells for 16)</th></tr></thead><tbody>' + gear + '</tbody></table></div>' +
    '<div>' + lab('YOUR LOOT') + '<table><thead><tr><th scope="col" style="width:25%">Name</th><th scope="col" style="width:13%">Cost, Range</th><th scope="col" style="width:42%">Effect</th><th scope="col" style="width:10%">Sells for</th><th scope="col" style="width:10%">Pip</th></tr></thead><tbody>' + blank + '</tbody></table></div>' +
    '<div class="row sm"><div style="flex:1.1"><b>Bring 5 actions</b> to a fight, with 1 Trinket and 1 Capstone at most.</div>' + '<div style="flex:1">' + '<b>Consumable:</b> ______________<br><span class="tr" style="display:inline-flex;gap:4px;margin-top:3px">' + dots(1, 4) + '</span></div><div style="flex:1.1">' + buy('<b>+10 Health</b>, for good') + '</div><div style="flex:1.1">' + buy('<b>+1 Intellect</b>, for good') + '</div></div>' + foot(cls + ' player sheet', 'Playtest edition'), p.dense || '');
}

intro(); PAGES.forEach(bossPage); [1, 2, 3, 4, 5].forEach(lootPage); CLS.forEach(player);
/* the canvas index: two pages, each exports as one PDF */
var idx = { v: 3, createdOnFiles: { v: 1, at: new Date().toISOString().replace(/\.\d+Z/, 'Z') }, title: 'Tales of Sirk playtest book', launch: { view: 'canvas', page: 'bosses' }, pages: [{ id: 'bosses', name: 'Boss book' }, { id: 'players', name: 'Player sheets' }], boards: {}, order: [], notes: {}, designSystems: [] };
function put(f, t, pg, i, cols) { idx.boards[f + '.dc.html'] = { x: (i % cols) * (W + 80), y: Math.floor(i / cols) * (H + 120), w: W, h: H, title: t, page: pg }; idx.order.push(f + '.dc.html'); }
put('Main', '1 · How to use this book', 'bosses', 0, 7); PAGES.forEach(function (p, i) { put(p.file, p.no + ' · ' + p.name + (p.phase ? ' · ' + p.phase.split(' · ')[0].toLowerCase() : ''), 'bosses', i + 1, 7); });
[1, 2, 3, 4, 5].forEach(function (t, i) { put('LootTier' + t, LOOT[t] + ' · Tier ' + t + ' loot', 'bosses', PAGES.length + 1 + i, 7); });
CLS.forEach(function (c, i) { put('Player' + c, c, 'players', i, 3); });
fs.writeFileSync(OUT + 'canvas.json', JSON.stringify(idx, null, 1));
fs.writeFileSync(__dirname + '/keys.json', JSON.stringify(PAGES.map(function (p) { return { f: p.file, no: p.no, k: p.keys, hp: p.hp }; })));
console.log(PAGES.length + 1, 'book pages,', CLS.length, 'player sheets');
