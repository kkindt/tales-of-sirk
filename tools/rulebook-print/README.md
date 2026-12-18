# Print rulebook

1. Export both tabs of the Player Rulebook doc as markdown: `play.md` (How to Play) and `lookup.md` (Look It Up).
2. `cd tools/rulebook-pics && node pics.js` (makes the pictures).
3. `cd tools/rulebook-print && node build.js play.md lookup.md out` (needs `marked`, `@fontsource/cinzel`, `@fontsource/alegreya-sans` and Playwright in NODE_PATH, Chrome at /usr/bin/google-chrome).
4. `python3 ribbons.py out/rulebook-raw.pdf "out/Tales of Sirk Rulebook.pdf"` (needs pypdf, reportlab, pdftotext).

Each `> **STOP!** ...` line in the doc marks a Tier page. The Tier pages go to the back of the book, one per page, and the page before each one gets a STOP ribbon in its bottom right corner.
