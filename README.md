# Double Check ++

*Your Post-Game Chess Coach* — **v1.1.0** (Wave 1: Post-Game Review + Visual Polish, Themes & Grading Fixes)

A fast, mobile-friendly post-game chess review web app that turns raw **Stockfish** analysis into clear, human-readable, deterministic coaching feedback—with **zero LLM/AI API calls** at runtime.

## Features (`v1.1.0`)

- **100% Local Stockfish Web Worker:** Runs single-threaded Stockfish WebAssembly (`stockfish.js` v10.0.2, ~2.2 MB total) inside a Web Worker with an automatic pure-JS fallback. Requires **no `SharedArrayBuffer`**, **no `COOP`/`COEP` headers**, and no backend.
- **Appearance Picker (Piece Sets & Board Themes):** Switch instantly via the **Theme** button in the top bar—selections persist automatically in `localStorage`:
  - **6 local FOSS vector piece sets** (`public/pieces/`): **Classic (Cburnett)** *(default)*, **Merida**, **Chessnut**, **Spatial**, **Celtic**, and **Rhosgfx**. Zero external runtime CDN URLs, with automatic fallback to `cburnett` if an asset fails to load.
  - **6 CSS board themes:** **Brown / Wood** *(default)*, **Green**, **Blue**, **Grey**, **Olive**, and **Marble**.
- **10 Original Circular Move-Grade Badges & Accuracy %:** `Brilliant (!!)`, `Great (!)`, `Best (★)`, `Excellent (✓)`, `Good (•)`, `Book`, `Inaccuracy (?!)`, `Mistake (?)`, `Miss (×)`, and `Blunder (??)`, tucked cleanly into destination square corners with slimmer arrows rendered behind badges, plus separate White/Black accuracy scores, badge count grid, and clickable evaluation graph.
- **Deterministic Coaching Engine:** Strict priority ordering across mate threats, tactical motifs (brilliant sacrifice, discovered attack, fork, pin, skewer, removing the defender), material swings, positional habits, and honest fallback copy. Tactical explanations adapt automatically for negative grades so suboptimal moves never receive mixed-message praise.
- **Live Voice Toggle:** Switch instantly between **Warm & Encouraging** and **Short & Direct** explanations, with 3 deterministic wording variations on everyday quiet moves.
- **3-Try Rescue:** On your own `Mistake`, `Blunder`, or `Miss`, prompts you to find the better move yourself or reveal it. Try 2 highlights *only* the origin square with a gold pulse; Try 3 reveals the answer and full explanation gently.
- **Show Me Why Animation:** Smoothly replays 2–4 predicted follow-up PV moves (~800ms per move) with dynamic labels (**Punishment line**, **Winning line**, **Engine follow-up**, **Best line**), consistent `O-O` / `O-O-O` castling notation, and a **Back to Move** button.
- **Expanded Opening Book & 2 Sample Games:** Classic opening lines including extended Giuoco Piano / Italian Game continuations (moves 4–5) and 2 verified sample PGNs.

## Project Structure

```text
public/
  pieces/             # 6 local FOSS vector SVG piece sets (72 SVGs total)
  stockfish/          # Single-threaded Stockfish WASM + pure-JS fallback + GPL-3.0 Copying.txt
src/
  version.ts          # Single source of truth for APP_VERSION ("1.1.0")
  engine/             # Stockfish Web Worker wrapper (MultiPV=2, depth 12, 1000ms cap, depth-aligned PV)
  analysis/           # Win-chance math, move grading, accuracy %, PGN parser, review pipeline
  tactics/            # SEE helper + deterministic motif detectors + priority selector
  coach/              # Grade-aware Warm/Direct templates + rotating variations + rescue copy
  data/               # Opening book, 2 verified sample PGNs, piece sets & board themes config
  components/         # Local SVG board/pieces, AppearancePicker, GradeBadge, CoachCard, MoveList, SummaryPanel
  App.tsx             # App shell, persistent header, Theme picker, voice toggle, v1.1.0 footer pill
```

## Local Development

```bash
npm install
npm run dev
```

Run all unit tests (Node built-in test runner via `tsx`):

```bash
npx --yes tsx --test src/analysis/winChance.test.ts src/analysis/grading.test.ts src/tactics/motifs.test.ts src/coach/coachEngine.test.ts src/data/sampleGames.test.ts src/v110.test.ts
```

Type-check and build for production:

```bash
npm run lint
npm run build
```

## Stockfish Web Worker Setup

The static worker assets live in `public/stockfish/` (copied from `node_modules/stockfish.js`):

- `stockfish.wasm.js` (95 KB) — single-threaded WebAssembly loader
- `stockfish.wasm` (546 KB) — compiled single-threaded Stockfish engine
- `stockfish.js` (1.6 MB) — automatic pure-JavaScript fallback if WebAssembly is unavailable
- `Copying.txt` — GNU GPL v3.0 license notice

Because this build is single-threaded, it works directly on Vite dev servers, sandboxed iframes, and standard static Vercel deployments without `SharedArrayBuffer` or custom `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` headers.

## Deploying to Vercel

1. Push the repo to GitHub and import it into Vercel.
2. Framework Preset: **Vite**.
3. Build Command: `npm run build` · Output Directory: `dist`.
4. No environment variables or special response headers are required.

## FOSS Attributions

- **Stockfish** (`stockfish.js` by Niklas Fiekas, GPL-3.0) — https://stockfishchess.org/
- **chess.js** (BSD-2-Clause) — https://github.com/jhlywa/chess.js
- **Chess Piece Sets** (vendored locally from [lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/piece) — zero non-commercial sets bundled):
  - **cburnett** — Colin M.L. Burnett (**GPLv2+**)
  - **merida** — Armando Hernandez Marroquin (**GPLv2+**)
  - **chessnut** — Alexis Luengas (**Apache 2.0**)
  - **spatial** — maurimo (**MIT**)
  - **celtic** — maurimo (**MIT**)
  - **rhosgfx** — Rhosgfx (**CC0 / Public Domain**)
