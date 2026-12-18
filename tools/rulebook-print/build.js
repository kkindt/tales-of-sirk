/* Print version of the Player Rulebook (2026-12-17).
   Input: the two tabs of the Claude Doc exported as markdown (play.md = How to Play, lookup.md = Look It Up)
   and the pictures from ../rulebook-pics (run pics.js there first).
   Output: rulebook-raw.pdf; ribbons.py then stamps the STOP ribbons and writes the final PDF.
   Layout: How to Play, then Look It Up, then one page per Tier (2 to 5) at the back of the book.
   Each "> STOP! ... Tier N" line in the doc becomes a corner ribbon on the page before that Tier's page.
   Run: node build.js <play.md> <lookup.md> <out dir>   (needs marked and @fontsource in NODE_PATH, and Chrome) */
'use strict';
const fs = require('fs'), path = require('path');
const { marked } = require('marked');
const { chromium } = require('playwright');
const [playMd, lookMd, out] = process.argv.slice(2);
const PICS = path.join(__dirname, '..', 'rulebook-pics');
const FONTS = path.join(require.resolve('@fontsource/cinzel/package.json'), '..', 'files');
const FONTS2 = path.join(require.resolve('@fontsource/alegreya-sans/package.json'), '..', 'files');

// picture alt text (as the doc exports it) -> picture file and print width (inches)
const PIC = [['A fight:', 'fight', 5.6], ['A Rogue ready', 'setup', 4.6], ['The five steps', 'round', 4.2], ['A blue 3 on Iron Dagger', 'dice', 4.6],
  ['How to read an action card', 'card', 4.2], ['Hexes numbered', 'range', 4.2], ["The boss's front", 'zones', 3.6], ['How to read a boss card', 'bosscard', 4.2],
  ['A line of hexes', 'marked', 4.6]];

function prep(md) {
  // the doc export splits back-to-back bold runs ("**Class **Passive:****"): join them again
  md = md.replace(/\*\*([^*\n]+?) \*\*([^*\n]+?)\*\*\*\*/g, '**$1 $2**').replace(/\*\*([^*\n]+?) \*\*([^*\n]+?), \*\*/g, '**$1 $2, ');
  md = md.replace(/&#91;image: ([^\n]*?)\\\]/g, function (m, alt) {
    const alt2 = alt.replace(/&#39;|’/g, "'");
    const p = PIC.find(x => alt2.startsWith(x[0]));
    if (!p) throw new Error('no picture for: ' + alt);
    return '<figure style="width:' + p[2] + 'in"><img src="file://' + path.join(PICS, p[1] + '.png') + '" alt="' + alt2.replace(/"/g, '&quot;') + '"></figure>';
  });
  return md;
}
let play = prep(fs.readFileSync(playMd, 'utf8')), look = prep(fs.readFileSync(lookMd, 'utf8'));
play = play.replace(/^[^\n]*\n\n(?:[^\n]*·[^\n]*\n\n)?/, '');      // the doc's title line and its date / author line: the cover replaces them
look = look.replace(/^# Look It Up\n/, '');
// split How to Play at the first STOP: the Tier pages go to the back
const cut = play.search(/^> \*\*STOP!\*\*/m);
const main = play.slice(0, cut), tiers = play.slice(cut).split(/^> \*\*STOP!\*\*[^\n]*\n/m).filter(s => s.trim());
const H = s => marked.parse(s);
const ff = (fam, file, w, st) => `@font-face{font-family:'${fam}';src:url('file://${file}') format('woff2');font-weight:${w};font-style:${st || 'normal'}}`;
const css = [
  ff('Cinzel', path.join(FONTS, 'cinzel-latin-600-normal.woff2'), 600), ff('Cinzel', path.join(FONTS, 'cinzel-latin-700-normal.woff2'), 700),
  ff('Alegreya Sans', path.join(FONTS2, 'alegreya-sans-latin-400-normal.woff2'), 400), ff('Alegreya Sans', path.join(FONTS2, 'alegreya-sans-latin-400-italic.woff2'), 400, 'italic'),
  ff('Alegreya Sans', path.join(FONTS2, 'alegreya-sans-latin-500-normal.woff2'), 500), ff('Alegreya Sans', path.join(FONTS2, 'alegreya-sans-latin-700-normal.woff2'), 700),
  ff('Alegreya Sans', path.join(FONTS2, 'alegreya-sans-latin-800-normal.woff2'), 800),
  `@page{size:letter;margin:0.65in 0.7in 0.75in 0.7in}
  html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font-family:'Alegreya Sans',sans-serif;font-size:12pt;line-height:1.38;color:#2a2116;margin:0}
  h1,h2,h3{font-family:'Cinzel',serif;color:#6b2d0f;break-after:avoid;page-break-after:avoid;margin:0}
  h1{font-size:30pt;text-align:center} h2{font-size:17pt;margin:18pt 0 6pt;border-bottom:2px solid #c9a35a;padding-bottom:2pt} h3{font-size:13pt;margin:12pt 0 4pt;color:#7a3b12}
  p{margin:0 0 7pt} ul,ol{margin:0 0 8pt;padding-left:20pt} li{margin:0 0 3pt}
  figure{margin:8pt auto 10pt;break-inside:avoid;page-break-inside:avoid} figure img{width:100%;display:block;border-radius:8px}
  table{border-collapse:collapse;width:100%;margin:4pt 0 10pt;font-size:10.5pt;break-inside:auto} tr{break-inside:avoid;page-break-inside:avoid}
  th{background:#6b2d0f;color:#fff;text-align:left;padding:3pt 6pt;font-weight:700} td{padding:3pt 6pt;border-bottom:1px solid #e0d2ae;vertical-align:top}
  tr:nth-child(even) td{background:#faf4e4}
  thead{display:table-header-group}
  .part{break-before:page;page-break-before:always}
  .cover{height:9.4in;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;break-after:page}
  .cover .sub{font-family:'Cinzel',serif;font-size:16pt;color:#7a3b12;margin-top:8pt} .cover p{max-width:5in;font-size:13pt;margin-top:20pt}
  .cover img{width:6.2in;border-radius:12px;margin-top:22pt}
  .tier{break-before:page;page-break-before:always} .tier h2{font-size:22pt;border:none;text-align:center;margin-top:0}
  .tier h2:after{content:'';display:block;width:2.2in;margin:6pt auto 0;border-bottom:3px double #c9a35a}
  .gate{font-family:'Cinzel',serif;text-align:center;color:#7a3b12;font-size:11pt;margin:0 0 12pt}
  .parttitle{font-size:26pt;text-align:center;border:none;margin:0 0 8pt}`].join('\n');
const intro = main.match(/^([^\n]+)\n/)[1];
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="cover"><h1>Tales of Sirk</h1><div class="sub">The Rulebook</div>
<img src="file://${path.join(PICS, 'fight.png')}"><p>${marked.parseInline(intro)}</p></div>
<div>${H(main.replace(/^[^\n]+\n/, '').replace(/<figure[^\n]*fight\.png[^\n]*<\/figure>/, ''))}</div>
<div class="part"><h1 class="parttitle">Look It Up</h1>${H(look)}</div>
${tiers.map(t => `<div class="tier"><div class="gate">You made it! Read this page now.</div>${H(t)}</div>`).join('\n')}
</body></html>`;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'rulebook.html'), html);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
  const p = await b.newPage();
  await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  await p.goto('file://' + path.join(out, 'rulebook.html')); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: path.join(out, 'rulebook-raw.pdf'), format: 'Letter', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;text-align:center;font-size:9pt;color:#8a7a5a;font-family:Georgia,serif"><span class="pageNumber"></span></div>' });
  await b.close();
  console.log('tiers:', tiers.length, 'written', path.join(out, 'rulebook-raw.pdf'));
})();
