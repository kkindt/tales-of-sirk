# Tales of Sirk

A dice boss battler for phones. Everyone plays from one phone. Plain HTML and JavaScript: no build step.

## Branches and sites
| Branch | Site | What it is |
| --- | --- | --- |
| `main` | https://tales-of-sirk.kristopher-kindt.workers.dev | Live game for players: **v5** since 2026-12-22 |
| `dev`  | https://dev-tales-of-sirk.kristopher-kindt.workers.dev | Test version: every change lands here first |
| `v47` | https://v47-tales-of-sirk.kristopher-kindt.workers.dev | The old v4.7 game, kept playable; no further changes |
| `v5` | https://v5-tales-of-sirk.kristopher-kindt.workers.dev | The v5 preview from before the switch; kept for the saves on it, work now goes to `dev` |

Hosted as a Cloudflare Worker (static files only, `wrangler.jsonc`) connected to this repo with Workers Builds: pushes to `main` deploy the live site (`npx wrangler deploy`), pushes to `dev` update its Worker Preview (`npx wrangler preview`, named after the branch). `.assetsignore` keeps repo-only files off the site. A bad release is rolled back from the Cloudflare dashboard (the Worker, Deployments).

The sites keep separate saves (different addresses). Move a save across with the title screen: Campaign, then Backups (copy, then paste).

## Playtest Table
`table/` is the Sirk Playtest Table: a desktop page over the same engine (`../app.js`, `../data.js`, `../bench.js`), with every boss, Tier kits, the auto-play bot and fix-by-hand tools. It is served at `/table/` on both sites (saves are separate from the phone game's).

## Companion
`companion/` is the table companion: team gear and Gold, the Town Hub, loot rolls and the boss guide, for games played on a real board. Served at `/companion/`, works offline, installs on its own, and saves as `sirk-companion-v1`. It reads prices and items from `data.js` + `v5data.js`; its wording (`guide.js`) is made by `tools/bossbook/build.js`. "See how it works" on an attack opens step-by-step pictures from `companion/demos.js`, played by the real engine: `node tools/bossbook/demos.js` writes it and `node tools/bossbook/demos.js check` says whether it is current. Opened from "Table Companion" on the game's title screen; "Phone game" goes back.

## Balance tools
`tools/` holds the command-line balance tests (not served on the site). From `tools/`: `node cli.js help`, `node cli.js check`, `node cli.js bot <boss> --n 100`, `node cli.js roster <boss>`. They load the game files one folder up. Older one-off scripts from the Claude Project (`claude/sim/*.js`) run unchanged when copied into `tools/`: the stand-ins `tools/app.js`, `data.js` and `bench.js` load the real files.

## Releasing
1. Change the game on `dev` and bump `version.js` (for example `2026.12.02-1` → `2026.12.02-2`). The service worker caches the game under that version, so the bump is what makes installed copies offer "A new version of Tales of Sirk is ready. Reload".
2. Test on the dev site.
3. Merge `dev` into `main`. The live site offers the update to players the next time they open the game.

## Files
- `index.html` (styles), `ui.js` (screens), `app.js` (rules engine and bot), `data.js` (the v4.7 classes, actions and bosses), `v5data.js` (turns on the v5 rules and patches `data.js`), `bench.js` (balance test, used by the bot).
- `version.js`, `sw.js` (offline play and updates), `pwa.js` (registers the service worker, update banner, DEV tag), `manifest.webmanifest` and `icons/` (installing to the home screen), `_headers` (Cloudflare caching), `wrangler.jsonc` and `.assetsignore` (Cloudflare Worker setup).

## Run it on a computer
`python3 -m http.server 8000` in this folder, then open http://localhost:8000 (localhost counts as the dev site).

Rules source of truth: the Tales of Sirk Rulebook (v5.0) in the Claude Project.
