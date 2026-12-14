# Source-bound result UI fixture

This runner renders the actual `OriginalResultScreen`, stylesheet, HUD scale
and keyboard helpers. It takes the result gate, click capture and keyboard
effect directly from Home. It stubs the world, store and engine. Callback
counts establish dispatch. See [the full game scenarios](../../decomp/research/result-space.md)
for mission progress, selector navigation and pause restoration.

Use a checkout with the dependencies and Chrome Headless Shell already installed.
Serialize the browser run with other heavy checks.

1. Set `POPULOUS_GAME_ROOT` to the checkout's absolute path.
2. Set `POPULOUS_FIXTURE_ROOT` and `POPULOUS_RESULT_OUTPUT` to separate fresh
   directories. Set `POPULOUS_BROWSER` to the Chrome Headless Shell executable.
3. Run `python3 -B scripts/result-ui-fixture/prepare.py --game-root "$POPULOUS_GAME_ROOT" --fixture-root "$POPULOUS_FIXTURE_ROOT"`.
4. Run `NODE_OPTIONS=--max-old-space-size=512 node scripts/result-ui-fixture/capture.mjs`.

The default `POPULOUS_RESULT_PORT` is 4190. The fixture has its own Vite
config, React plugin, bounded Tailwind scan base, `node_modules` symlink and
cache. It does not use the full-game Vite server, renderer overrides or
certificate bypass flags.

Preparation records 18 source and asset hashes, the Git commit and the
three Home fragment hashes. A missing fragment fails preparation. Capture
rechecks the hashes and records the browser, renderer, DPR and geometry.
The 25 checks include missing counters, a recorded Enemy Tribes Destroyed
count, Space on wins and losses, key repeat and focused button activation.
Keep the receipt and 19 screenshots with the prepared fixture and runner.
Review any additional production dependencies before relying on the result.

The earlier run on `73f3b74271850344b15fe996a456bd6153108b60` passed
24 checks and saved 19 screenshots. Cite that run only with its original
`prepare.py`, `main.tsx`, `source.json`, `capture-final.mjs`, receipt and images.
