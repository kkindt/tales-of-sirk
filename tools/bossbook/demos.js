/* Pictures of how the trickier boss attacks work, for the companion app: companion/demos.js.
   Every picture is played by the real engine (app.js): three heroes on the board, the attack revealed, then resolved. Many placements are tried and
   the clearest one is kept, so the marks, moves and damage are always what the rules say.
   node demos.js            write ../../companion/demos.js
   node demos.js check      say whether that file is current (run it before a release) */
'use strict';
process.env.V5 = '1';
var fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'companion', 'demos.js'), CHECK = process.argv[2] === 'check', ONLY = CHECK ? null : process.argv[2];
global.window = global; global.document = { getElementById: function () { return { innerHTML: '', scrollTop: 0, scrollHeight: 0, style: {} }; }, addEventListener: function () { }, querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
global.localStorage = { getItem: function () { return null; }, setItem: function () { } };
['data.js', 'bench.js', 'v5data.js', 'app.js'].forEach(function (f) { require(path.join(ROOT, f)); });
var S = global.SIRK, APP = global.SIRKAPP, X = APP.X, H = APP.H, dist = X.dist, key = X.key;
var CL = ['Warrior', 'Archer', 'Rogue'], st = function () { return APP.state(); };
function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pc(c) { var l = S.v5kit(c, 1); return { name: c, cls: c, bg: c, inv: l, load: l, mods: { hp: 900, power: 0, armor: 0, speed: 0, int: 0 }, pool: 'RRRRRYYYYYBBBBB'.split(''), bought: {} }; }
function answer() { for (var g = 0; st().ASK && g < 20; g++) H.answer(0); }
function heroTxt(s) { return s.replace(/characters'/g, 'heroes’').replace(/character's/g, 'hero’s').replace(/characters/g, 'heroes').replace(/character/g, 'hero').replace(/\(players choose\)/g, '').replace(/'/g, '’').replace(/(^|[^e] )(Warrior|Archer|Rogue)\b/g, function (m, a, n) { return a + (a ? 'the ' : 'The ') + n; }).trim(); }

/* which attacks need a picture: anything with a shape, a token, a push or a chain of hits */
var PLAIN = ['move', 'heavy', 'bstatus', 'cflag', 'grind', 'note', 'audit', 'perCrystal', 'crushed', 'plate', 'bastion', 'sentries'];
function tricky(c) { return !!(c.mark || c.soak || c.soakN || c.safe || c.leapReveal || c.bombReveal || c.ahead || c.tetherReveal || c.boulderReveal || c.meteorReveal || c.crystalReveal) || c.ops.some(function (o) { return PLAIN.indexOf(o[0]) < 0 && !(o[0] === 'dmg' && (o[2] === 'target' || o[2] === 'all')) && o[0] !== 'summon'; }); }

function snap(F) {      // what is on the board right now, small enough to ship
  var f = { b: F.boss.pos.slice(), f: F.boss.face, h: F.chars.map(function (c) { return c.pos.slice(); }) }, has = function (o) { return o && Object.keys(o.hex).length; };
  if (F.twin && F.twin.hp > 0) f.t = F.twin.pos.slice().concat([F.twin.face, F.twin.tkey === 'sol' ? 'S' : 'L']); if (F.twin || F.p2) f.n = F.boss.tkey === 'sol' ? 'S' : 'L';
  if (has(F.marks)) f.m = Object.keys(F.marks.hex); if (F.tgthex) f.x = F.tgthex.slice(); if (F.safe) f.s = Object.keys(F.safe.hex);
  if (F.soaks && F.soaks.length) f.k = F.soaks.map(function (t) { return t.hex.slice(); }); if (F.meteors && F.meteors.length) f.k = F.meteors.map(function (t) { return t.hex.slice(); });
  if (X.pils().length) f.p = X.pils().map(function (p) { return p.slice(); }); if (F.boulders && F.boulders.length) f.o = F.boulders.map(function (o) { return o.pos.slice(); });
  if (Object.keys(F.fire).length) f.r = Object.keys(F.fire); if (F.orb) f.q = X.orbPos().slice();
  if (F.adds.some(function (a) { return !a.pillar; })) f.a = F.adds.filter(function (a) { return !a.pillar; }).map(function (a) { return a.pos.concat([a.bomb ? 'bomb' : a.drum ? 'drum' : a.crystal ? 'crystal' : a.sentry ? 'sentry' : a.rock ? 'rock' : 'boar']); });
  var d = F.boss.def; if (d.shore) f.w = 1; if (d.mountain) f.c = 1; if (d.lava) f.l = X.HEXES.filter(X.isLava).map(key); if (F.wind != null) f.wd = X.WIND[F.wind].slice();
  return JSON.parse(JSON.stringify(f));
}
function area(F, card, ti, bp, fc) {      // hexes an unmarked attack covers, from where the boss ends up
  var out = {}, tp = ti != null ? F.chars[ti].pos : null, on = function (t) { X.HEXES.forEach(function (h) { if (!X.same(h, bp) && t(h, dist(h, bp), fc != null ? X.zone(h, bp, fc) : '')) out[key(h)] = 1; }); };
  card.ops.forEach(function (o) {
    if (o[0] === 'dmg' && o[2] === 'adjB') on(function (h, d) { return d === 1; }); if (o[0] === 'dmg' && o[2] === 'adjFront') on(function (h, d, z) { return d === 1 && z === 'front'; });
    if (o[0] === 'dmg' && o[2] === 'tAdj' && tp) on(function (h) { return dist(h, tp) <= 1; }); if (o[0] === 'dmg' && o[2] === 'drumNear') on(function (h, d) { return d === 1 || F.adds.some(function (a) { return a.drum && dist(a.pos, h) === 1; }); });
    if (o[0] === 'cleave') on(function (h, d, z) { return d <= o[2] && z === 'front'; }); if (o[0] === 'bite') on(function (h, d, z) { return d === 1 && z === 'front'; });
    if (o[0] === 'zone') on(function (h, d, z) { return d <= o[3] && (z === o[1] || o[1] === 'both' && (z === 'front' || z === 'rear')); }); if (o[0] === 'ring' && o[1] >= 15) on(function (h, d) { return d >= o[2] && d <= o[3]; });
    if (o[0] === 'shorehit') on(function (h) { return dist(h, [0, 0]) >= X.R - 1; }); if (o[0] === 'wind') on(function (h, d) { return dist(X.add(h, X.WIND[F.wind]), bp) > d; }); if (o[0] === 'split' && tp) on(function (h) { return dist(h, tp) === 1; });
    if (o[0] === 'mswap') X.HEXES.forEach(function (h) { if (dist(h, bp) === 1 || F.twin && dist(h, F.twin.pos) === 1) out[key(h)] = 1; });
  });
  return Object.keys(out);
}
function setup(b, deck) {
  var C = st().C; C.party = CL.map(pc); C.wins = {}; H.fight ? 0 : 0; X.setPick(b.id); H.fight(); answer(); var F = st().F;
  F.card = { n: '', ops: [] };
  if (deck === 1 || deck === 2) for (var i = 0; i < deck; i++) { H.tool('bhp', -9999); answer(); }
  if (deck === 'sol' || deck === 'luna') { F.deck = [b.cards.filter(function (c) { return c.twin && c.twin !== 'both' && c.twin !== deck; })[0]]; H.reveal(); answer(); F.place = []; H.tool('bhp', -9999); answer(); F = st().F; F.soaks = []; F.marks = null; }
  return F;
}
function play(b, deck, card, seed) {
  Math.random = rng(seed); var r = rng(seed * 7 + 1), F = setup(b, deck); if (!F) throw new Error('no fight ' + b.id);
  if (deck === 'sol' || deck === 'luna') { if (F.p2 !== deck) return null; F.boss.pos = [0, 0]; }
  if (!card.crystalReveal && !b.drums) F.adds = F.adds.filter(function (a) { return a.pillar || a.sentry && /Beam/.test(card.n); });
  F.place = []; F.boss.face = null; F.exposed = null; F.tgthex = null; F.chars.forEach(function (c) { c.pos = [99, 99]; });
  if (b.id === 'twins' && F.twin && card.tetherReveal) F.twin.pos = [[0, 3], [-3, 3], [2, 1]][seed % 3].slice();
  var free = X.HEXES.filter(function (h) { return !X.occupied(h, -1) && dist(h, [0, 0]) <= (b.shore || b.mountain ? 3 : 4) && !(F.orb && X.same(h, F.orb.pos)); });
  F.chars.forEach(function (c) { var i = Math.floor(r() * free.length); c.pos = free.splice(i, 1)[0]; });
  if (F.orb) { F.orb.holder = 0; F.chars[0].pos = F.orb.pos.slice(); }
  if (/Shadow|Eclipse$/.test(card.n) && b.id === 'eclipse_oracle') F.chars[0].shadow = 2;
  if (/Detonate|Quake Stomp/.test(card.n)) { F.fire[key(F.chars[1].pos)] = 1; }
  F.deck = [card]; H.reveal(); answer(); F = st().F; if (F.card !== card) return null;
  var fr = [], mv = null, ti;
  if (F.place.length) { X.botPlace(); answer(); }
  fr.push(snap(F));
  if (F.soaks.length && !(F.meteors && F.meteors.length)) { var s0 = F.soaks[0].hex; if (F.chars.some(function (c, i) { return i && X.same(c.pos, s0); })) return null; F.chars[0].pos = s0.slice(); mv = 'soak'; }
  if (card.safe === 'trail') { var c0 = F.chars[F.trail], p = c0.pos.slice(), line = X.hexLine(p, [0, 0]).filter(function (h) { return !X.occupied(h, F.trail); }).slice(0, 2); if (line.length < 2) return null; line.forEach(function (h) { F.safe.hex[key(h)] = 1; }); c0.pos = line[1].slice(); var o1 = F.chars[(F.trail + 1) % 3]; o1.pos = line[0].slice(); mv = 'trail'; }
  else if (F.safe) { var sf = Object.keys(F.safe.hex).map(X.unkey); [0, 1].forEach(function (i) { var c = F.chars[i]; if (F.safe.hex[key(c.pos)]) return; var to = sf.filter(function (h) { return !X.occupied(h, i); }).sort(function (a, z) { return dist(a, c.pos) - dist(z, c.pos); })[0]; if (to) { c.pos = to.slice(); mv = 'safe'; } }); }
  if (mv) fr.push(snap(F));
  var from = F.boss.pos.slice(), hpos = F.chars.map(function (c) { return c.pos.slice(); });
  F.ldd = 0; H.boss(); answer(); F = st().F; if (!F.plan) return null; ti = F.target;
  var bp = F.boss.pos.slice(), fc = F.boss.face, dmg = [0, 0, 0], notes = [], steps = F.plan.steps, blocked = 0, moves = 0, swept = 0;
  steps.forEach(function (s) { if (s.k === 'bmove' && !/slides back/.test(s.text)) bp = s.to; if (s.k === 'mswap') { bp = s.b; } if (s.k === 'bface') fc = s.f; if (s.k === 'hit') { dmg[s.ci] += s.amt * s.times; if (s.tag === 'block') blocked++; } if (s.k === 'fallin' || s.k === 'water') { dmg[s.ci] += s.amt; swept++; } if (s.k === 'cmove') moves++; });
  var ar = F.marks || F.safe ? null : area(F, card, ti, bp, fc), shown = snap(F); H.apply(); answer(); F = st().F; var end = snap(F);
  delete end.m; delete end.s; delete end.x; delete end.k; if (shown.m) end.m = shown.m; if (shown.s) end.s = shown.s; if (shown.k && !(F.meteors && F.meteors.length)) end.k = shown.k; if (F.meteors && F.meteors.length) end.k = F.meteors.map(function (t) { return t.hex; }); if (ar && ar.length) end.z = ar;
  if (!X.same(from, end.b)) end.bm = from; end.hm = hpos; end.d = dmg; fr.push(end);
  /* how clear is it? */
  var uniq = dmg.filter(function (v, i) { return dmg.indexOf(v) === i; }).length, on = shown.m ? hpos.filter(function (h) { return shown.m.indexOf(key(h)) >= 0; }).length : null, sc = uniq * 2 - blocked * 3;
  if (on != null) sc += on === 1 || on === 2 ? 5 : -4; if (ar && ar.length) { var ina = hpos.filter(function (h) { return ar.indexOf(key(h)) >= 0; }).length; sc += ina === 1 || ina === 2 ? 4 : -3; }
  if (end.bm) sc += Math.min(3, dist(from, end.b)); if (moves) sc += 2; if (swept) sc += swept === 1 ? 2 : -3; if (card.ops.some(function (o) { return o[0] === 'kb'; }) && !moves) sc -= 6;
  if (card.ops.some(function (o) { return o[0] === 'split'; })) { var nb = [0, 1, 2].filter(function (i) { return i !== ti && ti != null && dist(hpos[i], hpos[ti]) === 1; }).length; sc += nb === 1 ? 6 : -6; }
  if (card.ops.some(function (o) { return o[0] === 'quake'; })) sc += dmg.filter(function (v) { return v; }).length === 2 ? 8 : -4; if (card.leapReveal) sc += dmg.filter(function (v) { return v; }).length === 2 ? 5 : 0;
  if (card.ops.some(function (o) { return o[0] === 'cleave'; }) && dmg.filter(function (v) { return v; }).length === 2) sc += 4; sc += Math.min(3, Math.max.apply(null, dmg) / 10); sc -= 5 * Math.max(0, steps.filter(function (s) { return s.k === 'fall'; }).length - 1);
  hpos.forEach(function (h) { if (dist(h, from) > 4) sc -= 1; }); if (card.n === 'Eclipse Tether') sc += on === 1 ? 4 : 0;
  return { sc: sc, fr: fr, mv: mv, dmg: dmg, steps: steps, ti: ti, card: card, moves: moves, bn: b.n };
}
function names(l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]; }
function captions(b, r) {
  var c = r.card, f = r.fr[0], e = r.fr[r.fr.length - 1], T = r.ti != null ? CL[r.ti] : null, cap = [], a, him = /Sol|Luna/.test(c.t) && b.id === 'twins';
  var onM = f.m ? CL.filter(function (n, i) { return f.m.indexOf(key(f.h[i])) >= 0; }) : [], place = [];
  if (f.x) a = 'The crosshair goes on the ' + CL[f.h.findIndex(function (h) { return X.same(h, f.x); })] + '’s hex.';
  else if (c.ahead) a = 'He swims to the next cove, toward the furthest hero. The line straight ahead of him is marked.';
  else if (c.tetherReveal) a = 'The hexes between the twins are marked. That is the tether.';
  else if (f.m) a = (c.mark === 'line' ? 'A line is marked' + (T ? ' through the ' + T : '') + ', all the way to the edge.' : 'The red hexes are marked.') + (onM.length ? ' The ' + names(onM) + (onM.length > 1 ? ' are' : ' is') + ' standing on ' + (c.mark === 'line' ? 'it.' : 'them.') : '');
  else if (f.s) a = c.safe === 'trail' ? 'The ' + CL[c.safe === 'trail' ? trailOf(r) : 0] + ' is furthest away, so they lay the trail.' : 'Only the green hexes are safe.';
  else if (c.meteorReveal) a = 'A meteor is marked on every hero’s hex. It lands at the end of next round.';
  else if (f.k) a = f.k.length > 1 ? 'You place ' + f.k.length + ' soak tokens.' : 'You place the soak token.';
  else if (c.bombReveal) a = 'He lights ' + ((f.a || []).length > 1 ? 'bombs' : 'a bomb') + ' next to ' + ((f.a || []).length > 1 ? 'the heroes.' : 'the target.');
  else if (c.crystalReveal) a = 'A crystal grows in a corner.'; else if (c.boulderReveal) a = 'A boulder appears on each of the three lines in front of him.';
  else if (b.phases && b.phases[0].coves && f.w && f.b[0] + '' !== '0') a = 'He faces the center from his cove.';
  else if (c.tailRev) a = 'He turns his tail toward the furthest hero.'; else if (c.faceRev || c.tg === 'closest' || c.tg === 'furthest') a = 'The boss turns to face the ' + (c.faceRev || (c.tg === 'closest' ? 'closest' : 'furthest')) + ' hero.'; else a = 'Nothing is marked, so check where everyone stands.';
  cap.push(['On reveal', a]);
  if (r.mv) cap.push(['Heroes move', r.mv === 'soak' ? 'The Warrior steps onto a token to soak it.' : r.mv === 'trail' ? 'Every hex they walk through turns safe, and a friend steps onto it.' : 'The Warrior and the Archer get onto green hexes. The Rogue doesn’t.']);
  var txt = r.steps.filter(function (s) { return s.text && ['hit', 'bface', 'cmove', 'water', 'fallin', 'shadowclear'].indexOf(s.k) < 0 && !/out of Range/.test(s.text); }).map(function (s) { return heroTxt(s.text); }).filter(function (x, i, l) { return l.indexOf(x) === i; }).slice(0, 3);
  var hit = CL.map(function (n, i) { return [n, r.dmg[i]]; }).filter(function (x) { return x[1]; }), miss = CL.filter(function (n, i) { return !r.dmg[i]; }), same = hit.length > 1 && hit.every(function (x) { return x[1] === hit[0][1]; });
  var h = same ? 'The ' + names(hit.map(function (x) { return x[0]; })) + ' each take ' + hit[0][1] + '.' : hit.map(function (x) { return 'The ' + x[0] + ' takes ' + x[1] + '.'; }).join(' '); if (miss.length && hit.length) h += ' The ' + names(miss) + (miss.length > 1 ? ' are' : ' is') + ' safe.';
  var sw = r.steps.filter(function (s) { return s.k === 'fallin' || s.k === 'water'; }).length;
  var pushed = CL.map(function (n, i) { return e.hm && !X.same(e.hm[i], e.h[i]) ? n : null; }).filter(Boolean); if (pushed.length && !/knocked|pulled|falls/.test(txt.join(' '))) h += ' The ' + names(pushed) + (pushed.length > 1 ? ' are' : ' is') + (c.ops.some(function (o) { return o[0] === 'pull' || o[0] === 'undertow'; }) ? ' pulled.' : ' pushed.');
  cap.push([r.mv ? 'The boss acts' : 'If nobody moves', txt.concat(h ? [h] : [], sw ? ['The water adds ' + (r.steps.filter(function (s) { return s.k === 'fallin' || s.k === 'water'; })[0].amt) + ' of that.'] : []).join(' ')]); return cap;
}
function trailOf(r) { var f = r.fr[0]; return f.h.findIndex(function (h) { return f.s.indexOf(key(h)) >= 0; }); }
function tip(c) {
  var has = function (k, v) { return c.ops.some(function (o) { return o[0] === k && (v == null || o[1] === v || o[2] === v); }); };
  if (c.n === 'Breach') return 'Step off the crosshair and away from its neighbors. Then get behind him while he is stranded.';
  if (c.leapReveal) return 'Step off the crosshair before the boss acts.'; if (c.tetherReveal) return 'Stand on the line. More heroes on it means less damage each.'; if (has('split')) return 'Stand next to the target to share the hit.'; if (has('quake')) return 'Spread out so it can’t jump between you.';
  if (c.soak || c.soakN) return 'One hero on every token. An empty one blasts everyone.'; if (c.safe) return 'Know your green hex before you spend a die.'; if (c.meteorReveal) return 'Leave a hero on it, or lure him onto it, before it lands.'; if (has('markfirst')) return 'Only the first hero on the line is hit, so someone tough can block for the rest.';
  if (c.ahead) return 'Step off the line. 8 damage beats 46.'; if (c.mark) return 'Leave the red hexes before the boss acts.'; if (c.bombReveal) return 'Walk away from the bombs, and lead them back to him.'; if (has('zone', 'rear')) return 'Get out from behind.'; if (has('zone', 'both')) return 'Stand at the boss’s side.'; if (has('zone', 'front') || has('dmg', 'adjFront') || has('cleave')) return has('cleave') ? 'Only the target should stand in front.' : 'Get behind the boss, or step away.';
  if (has('bite')) return 'One hero in front at most, and make it a tough one.'; if (has('undertow')) return 'Stand 2 hexes from the water, or closer to the middle.'; if (has('shorehit')) return 'Run for the middle.'; if (has('kb', 1) && c.n === 'Thrash') return 'Stay within 2 hexes of him, so the push can’t reach the water.'; if (has('kb')) return 'Check what is behind you before he acts.'; if (has('wind')) return 'Fight from upwind.'; if (has('ring')) return 'Find a hex outside the red.'; if (has('dmg', 'adjB') || has('dmg', 'drumNear')) return 'Step away before the boss acts.'; if (has('pull')) return 'Already next to the boss? Then the pull hits you instead.'; return '';
}

var res = {}, N = 90, t0 = Date.now(), n = 0;
S.bosses.forEach(function (b) {
  if (ONLY && ONLY !== b.id) return; var decks = b.phases ? b.phases.map(function (p, i) { return [i, p.cards]; }) : b.twins ? [[0, b.cards], ['sol', b.twins.sol.grief], ['luna', b.twins.luna.grief]] : [[0, b.cards.concat((b.stages || []).map(function (s) { return s.card; }))]];
  decks.forEach(function (dk, di) { dk[1].forEach(function (c, ci) {
    if (!tricky(c)) return; var best = null; for (var s = 1; s <= N; s++) { var r = play(b, dk[0], c, s * 31 + ci); if (r && (!best || r.sc > best.sc)) best = r; }
    if (!best) throw new Error('no picture for ' + b.id + ' ' + c.n);
    var cap = captions(b, best), fr = best.fr;
    if (c.n === 'Breach') { var l = JSON.parse(JSON.stringify(fr[fr.length - 1])); delete l.d; delete l.bm; delete l.hm; l.z = X.HEXES.filter(function (h) { return dist(h, l.b) === 1 && X.zone(h, l.b, l.f) === 'rear'; }).map(key); l.g = 1; fr.push(l); cap.push(['All next round', 'He is stranded on that hex. He still attacks, but he can’t swim or turn. Hit him from the green hexes behind him for +4. After his attack he slides back to the closest cove.']); }
    (res[b.id] = res[b.id] || {})[di + '/' + c.n] = { f: fr, c: cap, t: tip(c) }; n++;
  }); });
});
var txt = '/* Made by tools/bossbook/demos.js: every picture is played by the real engine. Do not edit by hand. */\nwindow.SIRK_DEMOS = ' + JSON.stringify(res) + ';\n';
if (CHECK) { var same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === txt; console.log(same ? 'Companion pictures are current.' : 'FAIL: companion/demos.js is out of date; run node tools/bossbook/demos.js'); process.exit(same ? 0 : 1); }
if (ONLY) console.log(JSON.stringify(res, function (k, v) { return k === 'f' ? undefined : v; }, 1)); else { fs.writeFileSync(OUT, txt); console.log(n + ' pictures, ' + Math.round(txt.length / 1024) + ' KB, ' + Math.round((Date.now() - t0) / 1000) + ' s'); }
process.exit(0);
