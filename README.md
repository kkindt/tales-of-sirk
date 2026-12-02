# Tales of Sirk

A dice boss battler for phones. Everyone plays from one phone. Plain HTML and JavaScript: no build step.

## Branches and sites
| Branch | Site | What it is |
| --- | --- | --- |
| `main` | https://tales-of-sirk.kristopher-kindt.workers.dev | Live game for players |
| `dev`  | https://dev-tales-of-sirk.kristopher-kindt.workers.dev | Test version: every change lands here first |

Hosted as a Cloudflare Worker (static files only, `wrangler.jsonc`) connected to this repo with Workers Builds: pushes to `main` deploy the live site (`npx wrangler deploy`), pushes to `dev` update its Worker Preview (`npx wrangler preview`, named after the branch). `.assetsignore` keeps repo-only files off the site. A bad release is rolled back from the Cloudflare dashboard (the Worker, Deployments).

The two sites keep separate saves (different addresses). Move a save across with the title screen: Campaign, then Backups (copy, then paste).

## Releasing
1. Change the game on `dev` and bump `version.js` (for example `2026.12.02-1` → `2026.12.02-2`). The service worker caches the game under that version, so the bump is what makes installed copies offer "A new version of Tales of Sirk is ready. Reload".
2. Test on the dev site.
3. Merge `dev` into `main`. The live site offers the update to players the next time they open the game.

## Files
- `index.html` (styles), `ui.js` (screens), `app.js` (rules engine and bot), `data.js` (all classes, actions and bosses), `bench.js` (balance test, used by the bot).
- `version.js`, `sw.js` (offline play and updates), `pwa.js` (registers the service worker, update banner, DEV tag), `manifest.webmanifest` and `icons/` (installing to the home screen), `_headers` (Cloudflare caching), `wrangler.jsonc` and `.assetsignore` (Cloudflare Worker setup).

## Run it on a computer
`python3 -m http.server 8000` in this folder, then open http://localhost:8000 (localhost counts as the dev site).

Rules source of truth: the Tales of Sirk Rulebook (v4.7) in the Claude Project.
