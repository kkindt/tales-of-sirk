# Playtest boss book and player sheets
Writes the letter pages of the Design canvas "Tales of Sirk playtest book" (https://claude.ai/artifact/1hNLbtQpPUf3ivyTfKke8C) from the v5 game data.

- `mkdir -p project && node build.js`: writes `project/*.dc.html` and `project/canvas.json`. Attacks, Health, drops and class gear come from the game data; setup, rules and tips are written by hand in `build.js` (`B`, `X`). `MECH` says which rules go in the Boss mechanics box; the rest are keywords.
- `python3 fit.py`: picks the largest text size that fits each page (`fit.json`) and prints the spare pixels. Needs Playwright, Chrome and `npm i @fontsource/alegreya-sans @fontsource/alegreya-sc` here.
- Send only changed pages to the canvas. For a new page, read the canvas's own `canvas.json`, add the page to `boards` and `order`, and send that; never send the one written here.
- It also writes `../../companion/guide.js` (boss text and action wording for the companion app). `node build.js check` says whether that file is current: run it before a release.
- Town Hub pages (`town()`): Trinkets, potions, Consumables, dice, Specialty Shop and Relics come from the game data; the cards and die rolls that replace the app are set here.
- `node demos.js`: writes `../../companion/demos.js`, the attack pictures for the companion. It plays every attack with a shape, token, push or chain in the real engine from 90 placements and keeps the clearest. Run it after any boss change; `node demos.js check` before a release; `node demos.js <boss id>` prints one boss's captions.
