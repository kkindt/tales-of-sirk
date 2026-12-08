#!/usr/bin/env node
/* Tales of Sirk balance tools, one command each. Needs data.js, bench.js and app.js in the same folder.
   Run `node cli.js help`. What the numbers mean: claude/BALANCE.md in the Project docs. */
'use strict';
var path = require('path'), fs = require('fs');
global.window = global;
global.document = { getElementById: function () { return { innerHTML: '', scrollTop: 0, scrollHeight: 0 }; }, addEventListener: function () {} };
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
var ROOT = fs.existsSync(path.join(__dirname, 'data.js')) && !fs.existsSync(path.join(__dirname, '..', 'data.js')) ? __dirname : path.join(__dirname, '..');      // the repo keeps the game files one folder up (tools/ sits next to them)
function need(f) { var p = path.join(ROOT, f); if (!fs.existsSync(p)) { console.log('Missing ' + f + '. Run cli.js from the tools/ folder of the tales-of-sirk repo (the game files sit one folder up).'); process.exit(1); } require(p); }
need('data.js'); need('bench.js');
if (process.env.V5) { need('v5data.js'); global.SIRKBENCH.loadout = function (cls, t) { return global.SIRK.v5kit(cls, t); }; }      // V5=1: the v5.0 rules and data (branch v5); kits are the v5 starting kits at Tier 1 / 3 / 5
var S = global.SIRK, A = S.actions, B = global.SIRKBENCH;
if (process.env.DMUL) S.dmgMul = +process.env.DMUL;
if (process.env.BOV) { var BOV = JSON.parse(process.env.BOV); S.bosses.forEach(function (b) { var o = BOV[b.id]; if (!o) return; for (var k in o) if (k !== 'cards') b[k] = o[k]; if (o.cards) b.cards.forEach(function (c) { var p = o.cards[c.n]; if (p) for (var k2 in p) c[k2] = p[k2]; }); }); }      // sweeps: BOV='{"storm_herald":{"hp":56,"cards":{"Rolling Thunder":{"ops":[["ring",16,1,1]]}}}}'
if (process.env.HAND) S.hand = process.env.HAND === 'max' ? 'max' : +process.env.HAND;      // dice drawn per round: HAND=3 flat 3 + Int, HAND=max at least 3 (else the card's Energy)

var argv = process.argv.slice(2), cmd = argv[0], flags = {}, pos = [];
for (var i = 1; i < argv.length; i++) { if (argv[i].slice(0, 2) === '--') { var k = argv[i].slice(2); if (argv[i + 1] != null && argv[i + 1].slice(0, 2) !== '--') flags[k] = argv[++i]; else flags[k] = true; } else pos.push(argv[i]); }
function num(k, d) { return flags[k] != null ? +flags[k] : d; }
function f1(x) { return (Math.round(x * 10) / 10).toFixed(1); }
function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
function findAction(q) {
  if (A[q]) return q;
  var want = String(q).toLowerCase().replace(/[^a-z0-9]/g, ''), hit = Object.keys(A).filter(function (id) { return A[id].n.toLowerCase().replace(/[^a-z0-9]/g, '') === want; });
  if (hit.length === 1) return hit[0];
  console.log('No action called "' + q + '". Run: node cli.js actions ' + q); process.exit(1);
}
function findBoss(q) {
  var want = String(q).toLowerCase().replace(/[^a-z0-9]/g, ''), hit = S.bosses.filter(function (b) { return b.id === q || b.n.toLowerCase().replace(/[^a-z0-9]/g, '') === want; });
  if (hit.length === 1) return hit[0];
  console.log('No boss called "' + q + '". Run: node cli.js bosses'); process.exit(1);
}
var CLASSES = Object.keys(S.classes);
function potionFor(tier) { return Object.keys(A).filter(function (id) { return A[id].type === 'Cons' && A[id].fx.hl && A[id].tier === tier; })[0]; }
function withPotions(pcObj, tier, n) {      // half a stack of the Tier's healing potion (rulebook 9.1 assumption), or --potions N
  var pid = flags.cons ? findAction(flags.cons) : potionFor(tier); if (!pid || !n) return pcObj;
  pcObj.load.push(pid); for (var k = 0; k < n; k++) pcObj.inv.push(pid); return pcObj;
}
function withPips(pc) {      // V5 --pips: one Smith pip on every kit action, the colour it already uses (Tier 2 / 4 gear = the Tier below + one pip per action)
  if (!process.env.V5 || !flags.pips) return pc; pc.pips = {};
  pc.load.forEach(function (id) { var a = A[id], fx = a.fx || {}; if (a.type === 'Cons' || id === 'strike' || id === 'swift_step') return; pc.pips[id] = fx.r || (fx.nx && fx.nx[1]) ? 'R' : (fx.b ? 'B' : (fx.y ? 'Y' : 'R')); });
  return pc;
}
function classOf(id) {            // which kits to test an action in: its own class, or melee / ranged kits by its Range
  var a = A[id]; if (CLASSES.indexOf(a.cls) >= 0) return [a.cls];
  if (a.rg && a.rg[1] === 1) return ['Rogue', 'Warrior', 'Barbarian'];
  if (a.rg && a.rg[0] >= 2) return ['Archer', 'Mage', 'Cleric'];
  return CLASSES;
}

var HELP = [
  'Tales of Sirk balance tools',
  '',
  '  node cli.js kits                       Damage test for every class kit, Tiers 1-5 (the baseline table)',
  '  node cli.js dmg <action> [class]       Damage test: what the action adds to a kit, against its Tier target',
  '        --kit 1     Tier of the kit it is added to (default 1)      --int N   Intellect (default 0; 1 for Countdowns, Doubles, Store)',
  '  node cli.js def <action>               Defense test for an Armor or healing action, or a Health / Armor Trinket',
  '  node cli.js def2 <action>              Varied-hit defense test: big and small hits, healing restores earlier damage (use for color bonuses and big heals)',
  '  node cli.js bot <boss> [party]         Bot plays whole fights: win rate for a careful bot and a reckless bot',
  '  node cli.js roster <boss> [--n 40]     Every class pair against one boss (careful and reckless), with a by-class line (--gear, --potions)',
  '        party = Class:Background,Class:Background   (default Warrior:Berserker,Archer:Ranger)',
  '        --gear 2    Tier of the loadouts (default = the boss\'s Tier, at least 1)',
  '        --add id,id Runs the fights twice, without and with these extra actions on every character, and says if the change is real',
  '        --n 200     fights per bot     --potions 2   healing potions of the gear Tier per character (default 2, half a stack; 0 = none)',
  '        --cons id   bring this Consumable instead of the healing potion (count = --potions)',
  '        --pool RRRRRYYYYYBBBBB/RRRRRYYYYYLLSSB   dice pool per character (G T S L = special dice: High-lean, High, Low-lean, Low)',
  '  node cli.js actions [text]             List action ids (filter by text)',
  '  node cli.js bosses                     List boss ids',
  '  node cli.js check                      Self-test: confirms the files are complete and the numbers match the reference',
  '',
  '  Every command accepts --seed N (default 1) so a run can be repeated exactly, and --n for the sample size.',
  '  Names work with or without spaces: "Knight\'s Greatsword", knights_greatsword.'
].join('\n');

if (!cmd || cmd === 'help') console.log(HELP);
else if (cmd === 'actions') {
  var q = (pos[0] || '').toLowerCase();
  Object.keys(A).forEach(function (id) { var a = A[id]; if (!q || (id + ' ' + a.n + ' ' + a.cls + ' ' + a.type).toLowerCase().indexOf(q) >= 0) console.log(pad(id, 22) + pad(a.n, 22) + pad('Tier ' + a.tier, 10) + pad(a.cls, 10) + pad(a.rg ? 'Range ' + (a.rg[0] === a.rg[1] ? a.rg[0] : a.rg[0] + '-' + a.rg[1]) : '', 11) + a.t); });
}
else if (cmd === 'bosses') S.bosses.forEach(function (b) { console.log(pad(b.id, 20) + pad(b.n, 20) + 'Tier ' + b.tier + '   Health ' + b.hp + (b.two ? ' for two' : ' solo')); });
else if (cmd === 'kits') {
  var t = B.kitTable({ n: num('n', 3000), seed: num('seed', 3) });
  console.log('Damage test, 5 rounds, Intellect 0. Target: Tier 1 about 22, +6 per Tier (28 / 34 / 40).');
  console.log(pad('Class', 11) + [1, 2, 3, 4, 5].map(function (x) { return pad('Tier ' + x, 9); }).join(''));
  CLASSES.forEach(function (c) { console.log(pad(c, 11) + [1, 2, 3, 4, 5].map(function (x) { return pad(f1(t[x][c]), 9); }).join('')); });
}
else if (cmd === 'dmg') {
  if (!pos[0]) { console.log('Usage: node cli.js dmg <action> [class]'); process.exit(1); }
  var id = findAction(pos[0]), list = pos[1] ? [pos[1].charAt(0).toUpperCase() + pos[1].slice(1).toLowerCase()] : classOf(id), rows = [];
  list.forEach(function (c) { rows.push(B.damageTest(id, c, { kit: num('kit', 1), intel: flags.int != null ? +flags.int : null, n: num('n', 3000), seed: num('seed', 3) })); });
  var r0 = rows[0];
  console.log(r0.action + ' (Tier ' + r0.tier + '): ' + A[id].t);
  console.log('Damage test: ' + (r0.swap ? 'swapped into its line in' : 'added to') + ' a Tier ' + r0.kitTier + ' kit, Intellect ' + r0.intel + (r0.move ? ', movement counted' : '') + '. Target gain +' + f1(r0.target) + ' (6 per Tier step).');
  rows.forEach(function (r) { console.log('  ' + pad(r.cls, 10) + 'kit ' + pad(f1(r.base), 6) + 'with it ' + pad(f1(r.with), 6) + 'gain +' + pad(f1(r.gain), 6) + '(' + f1(r.steps) + ' steps)  ' + r.verdict + ' (within 2.5 counts as on target)'); });
  if (rows.length > 1) { var g = rows.map(function (r) { return r.gain; }).sort(function (a, b) { return a - b; }), h = g.length >> 1, med = g.length % 2 ? g[h] : (g[h - 1] + g[h]) / 2; console.log('  Median gain +' + f1(med) + ' against +' + f1(r0.target) + ': ' + (med > r0.target + 2.5 ? 'ABOVE target' : med < r0.target - 2.5 ? 'BELOW target' : 'on target')); }
}
else if (cmd === 'def') {
  if (!pos[0]) { console.log('Usage: node cli.js def <action>'); process.exit(1); }
  var d = B.defenseTest(findAction(pos[0]), { n: num('n', 20000), seed: num('seed', 5) });
  console.log(d.action + ' (Tier ' + d.tier + '): ' + A[d.id].t);
  console.log('Defense test at ' + f1(d.steps) + ' Tier steps: takes ' + d.taken.toFixed(2) + ' over 5 rounds. Target ' + d.target + ' (lower = stronger). ' + d.verdict + ' (within 0.8 counts as on target).');
  console.log('It holds the line up to about ' + f1(d.worthSteps) + ' steps, so it plays like a Tier ' + f1(d.worthSteps + 1) + ' defense.');
}
else if (cmd === 'def2') {        // varied-hit defense test (big and small hits, banked healing): BALANCE.md section 2
  if (!pos[0]) { console.log('Usage: node cli.js def2 <action>'); process.exit(1); }
  var d2 = B.defenseTest2(findAction(pos[0]), { n: num('n', 20000), seed: num('seed', 5) });
  console.log(d2.action + ' (Tier ' + d2.tier + '): ' + A[d2.id].t);
  console.log('Varied-hit defense test at ' + f1(d2.steps) + ' Tier steps: takes ' + d2.taken.toFixed(2) + ' over 5 rounds. Target ' + d2.target.toFixed(2) + ' (the Iron Shield here; lower = stronger). ' + d2.verdict + '.');
  console.log('It holds the line up to about ' + f1(d2.worthSteps) + ' steps, so it plays like a Tier ' + f1(d2.worthSteps + 1) + ' defense.');
}
else if (cmd === 'bot') {
  need('app.js'); if (process.env.STILL) S.stillMult = +process.env.STILL;      // STILL=2: test the stand-still bonus
  if (!pos[0]) { console.log('Usage: node cli.js bot <boss> [Class:Background,Class:Background]'); process.exit(1); }
  var boss = findBoss(pos[0]); if (flags.hp) boss.hp = +flags.hp; var spec = (pos[1] || 'Warrior:Berserker,Archer:Ranger').split(','), gear = Math.min(5, Math.max(1, num('gear', boss.tier))), n = num('n', 200), C = global.SIRKAPP.state().C;
  var add = flags.add ? String(flags.add).split(',').map(findAction) : [];
  function party(extra) { return spec.map(function (s, si) {
    var p = s.split(':'), cls = p[0].charAt(0).toUpperCase() + p[0].slice(1).toLowerCase(), bg = p[1] ? p[1].charAt(0).toUpperCase() + p[1].slice(1).toLowerCase() : (process.env.V5 ? cls : 'Ranger');
    if (!S.classes[cls] || !S.backgrounds[bg]) { console.log('Unknown class or background in "' + s + '". Classes: ' + CLASSES.join(', ') + '. Backgrounds: ' + Object.keys(S.backgrounds).join(', ')); process.exit(1); }
    var load = B.loadout(cls, gear).concat(extra.filter(function (x) { return !A[x].cap || A[x].cls === cls || A[x].cls === 'all'; }));      // Capstones only on their class
    return withPips(withPotions({ name: cls, cls: cls, bg: bg, inv: load.slice(), load: load.slice(), mods: { hp: num('hpboost', 0), power: 0, armor: 0, speed: 0, int: 0 }, pool: (flags.pool ? String(flags.pool).split('/')[si] || 'RRRRRYYYYYBBBBB' : 'RRRRRYYYYYBBBBB').split(''), bought: {} }, gear, num('potions', S.potionAssume || 0)));
  }); }
  function run(extra, reckless) { C.party = party(extra); Math.random = B.rng(num('seed', 1) + (reckless ? 1000 : 0)); var r = global.SIRKAPP.bot(boss.id, n, reckless); r.noise = Math.sqrt(Math.max(r.win * (1 - r.win), 0.01) / n) * 200; return r; }
  function line(label, r) { console.log('  ' + pad(label, 38) + pad(Math.round(r.win * 100) + '% wins', 11) + '(give or take ' + Math.round(r.noise) + ')   ' + f1(r.rounds) + ' rounds per fight'); }
  C.party = party([]);
  console.log(boss.n + ' (Tier ' + boss.tier + ') against ' + C.party.map(function (p) { return p.cls + ' (' + p.bg + ')'; }).join(' + ') + ', Tier ' + gear + ' loadouts, ' + n + ' fights each.');
  C.party.forEach(function (p) { console.log('  ' + p.cls + ' brings: ' + p.load.map(function (x) { return A[x].type === 'Cons' ? A[x].n + ' ×' + p.inv.filter(function (y) { return y === x; }).length : A[x].n; }).join(', ')); });
  var c0 = run([], false), r0 = run([], true);
  line('Careful bot (handles the mechanic):', c0); line('Reckless bot (ignores the mechanic):', r0);
  if (add.length) {
    console.log('With ' + add.map(function (x) { return A[x].n; }).join(', ') + ' added to every character:');
    var c1 = run(add, false), r1 = run(add, true);
    line('Careful bot:', c1); line('Reckless bot:', r1);
    [['Careful', c0, c1], ['Reckless', r0, r1]].forEach(function (t) {
      var diff = Math.round((t[2].win - t[1].win) * 100), nz = Math.round(Math.sqrt(t[1].noise * t[1].noise + t[2].noise * t[2].noise));
      console.log('  ' + t[0] + ' change: ' + (diff >= 0 ? '+' : '') + diff + ' points, noise ' + nz + ': ' + (Math.abs(diff) > nz ? 'REAL difference' : 'NO clear difference (run again with a bigger --n to be sure)'));
    });
  }
  var tg = { 2: 80, 3: 75, 4: 70, 5: 65 }[boss.tier];
  if (tg) console.log('  Rulebook target for a skilled pair with Tier ' + boss.tier + ' gear: about ' + tg + '%; ignoring the mechanic: under 10%. The bot is a plain player: see BALANCE.md.');
}
else if (cmd === 'roster') {        // every class pair against one boss, careful and reckless bot
  need('app.js'); if (process.env.STILL) S.stillMult = +process.env.STILL;      // STILL=2: test the stand-still bonus
  if (!pos[0]) { console.log('Usage: node cli.js roster <boss> [--n 40] [--gear N]'); process.exit(1); }
  var rb = findBoss(pos[0]); if (flags.hp) rb.hp = +flags.hp; var rg = Math.min(5, Math.max(1, num('gear', rb.tier))), rn = num('n', 40), RC = global.SIRKAPP.state().C;
  var RBG = { Rogue: 'Thief', Warrior: 'Berserker', Archer: 'Ranger', Mage: 'Mystic', Cleric: 'Mystic', Barbarian: 'Berserker' };
  var rpots = num('potions', S.potionAssume || 0);
  function rpc(cls) { var load = B.loadout(cls, rg); return withPips(withPotions({ name: cls, cls: cls, bg: RBG[cls], inv: load.slice(), load: load.slice(), mods: { hp: num('hpboost', 0), power: 0, armor: 0, speed: 0, int: 0 }, pool: 'RRRRRYYYYYBBBBB'.split(''), bought: {} }, rg, rpots)); }
  var tot = [0, 0], rows = [], rds = 0, byc = {};
  console.log(rb.n + ' (Tier ' + rb.tier + ', Health ' + rb.hp + (rb.two ? ' for two' : '') + '), Tier ' + rg + ' loadouts, every class pair, ' + rn + ' fights each per bot, ' + rpots + ' ' + (flags.cons ? A[findAction(flags.cons)].n : A[potionFor(rg)] ? A[potionFor(rg)].n : 'potion') + (rpots === 1 ? '' : 's') + ' each. Backgrounds: ' + CLASSES.map(function (c) { return c + ' ' + RBG[c]; }).join(', ') + '.');
  for (var ri = 0; ri < CLASSES.length; ri++) for (var rj = ri + 1; rj < CLASSES.length; rj++) {
    RC.party = [rpc(CLASSES[ri]), rpc(CLASSES[rj])];
    Math.random = B.rng(num('seed', 7) + ri * 10 + rj); var ra = global.SIRKAPP.bot(rb.id, rn, false);
    Math.random = B.rng(num('seed', 7) + 1000 + ri * 10 + rj); var rr = global.SIRKAPP.bot(rb.id, rn, true);
    tot[0] += ra.win; tot[1] += rr.win; rds += ra.rounds;
    [CLASSES[ri], CLASSES[rj]].forEach(function (c) { byc[c] = (byc[c] || 0) + ra.win / (CLASSES.length - 1); });
    rows.push('  ' + pad(CLASSES[ri] + ' + ' + CLASSES[rj], 22) + pad(Math.round(ra.win * 100) + '%', 7) + Math.round(rr.win * 100) + '%');
  }
  var np = CLASSES.length * (CLASSES.length - 1) / 2;
  console.log('  ' + pad('Pair', 22) + pad('Careful', 7) + 'Reckless'); rows.forEach(function (r) { console.log(r); });
  console.log('Average: careful ' + Math.round(tot[0] / np * 100) + '%, reckless ' + Math.round(tot[1] / np * 100) + '% (each pair give or take about ' + Math.round(Math.sqrt(0.25 / rn) * 200) + '; the average about ' + Math.round(Math.sqrt(0.25 / rn / np) * 200) + '). ' + f1(rds / np) + ' rounds per careful fight.');
  console.log('Careful win rate by class (average of its 5 pairs): ' + CLASSES.map(function (c) { return c + ' ' + Math.round(byc[c] * 100) + '%'; }).join(', ') + '.');
  var rt = { 2: 80, 3: 75, 4: 70, 5: 65 }[rb.tier];
  if (rt) console.log('Rulebook target with Tier ' + rb.tier + ' gear: skilled about ' + rt + '%, ignoring under 10%.');
}
else if (cmd === 'check') {
  var ref = { Rogue: 22.1, Warrior: 21.4, Archer: 19.7, Mage: 17.4, Cleric: 15.9, Barbarian: 22.0 }, kt = B.kitTable({ n: 3000, seed: 3 }), ok = true;
  CLASSES.forEach(function (c2) { var got = kt[1][c2], good = Math.abs(got - ref[c2]) < 0.3; ok = ok && good; console.log((good ? 'ok   ' : 'FAIL ') + pad(c2, 10) + 'Tier 1 kit ' + f1(got) + ' (reference ' + ref[c2] + ')'); });
  var sh = B.defenseTest('iron_shield', { n: 20000, seed: 5 }), good2 = Math.abs(sh.taken - 11.96) < 0.2; ok = ok && good2;
  console.log((good2 ? 'ok   ' : 'FAIL ') + 'Iron Shield defense test ' + sh.taken.toFixed(2) + ' (reference 11.96)');
  need('app.js'); if (process.env.STILL) S.stillMult = +process.env.STILL;      // STILL=2: test the stand-still bonus Math.random = B.rng(1);
  var rk = global.SIRKAPP.bot('red_knight', 20, false), good3 = rk.win >= 0.8; ok = ok && good3;
  console.log((good3 ? 'ok   ' : 'FAIL ') + 'Bot beats the Red Knight in ' + Math.round(rk.win * 100) + '% of 20 fights (expects 80% or more)');
  console.log(ok ? 'All good: ' + Object.keys(A).length + ' actions, ' + S.bosses.length + ' bosses, rules ' + S.rules + '.' : 'Something is off: fetch the four files again (BALANCE.md, step 1).');
}
else { console.log('Unknown command "' + cmd + '".\n'); console.log(HELP); }
