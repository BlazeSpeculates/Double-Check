# Double Check ++

*Your Post-Game Chess Coach* — **v1.3.0** (Lichess 10/20/30 Grading, Bigger Play Board, Native Board Drawing, Chessground, Stockfish 19 Lite & CC0 Opening Book)

A fast, minimalist, mobile-friendly chess coach and play workspace that runs **Stockfish 19 Lite** completely locally in your browser—with **zero LLM/AI API calls**, zero accounts, and zero server uploads.

## Features (`v1.3.0`)

- **Clean Upfront Full-Game Stockfish Scan:**
  - Clicking **Review Game** (from Home, a Sample Game, or **Review This Game →** after playing the computer) displays a calm **Scanning Progress Screen** with player matchup, detected Lichess CC0 ECO/opening name, live progress bar (`Analyzing move X of Y...`), and a **Cancel** button that safely aborts the scan and returns to Home or Play.
  - Stockfish 19 Lite (`MultiPV = 2`, depth 12, balanced 500ms safety cap) scans all plies upfront before opening the 3-zone Review workspace—so White/Black Accuracy %, the complete Evaluation Graph, all move badges, **Next Key**, and every Coach Card / **3-Try Rescue** prompt are 100% ready from frame one.
- **Zero-Flicker Piece Set Preloading:** Silently prefetches all **72 local FOSS piece SVGs** across all 6 bundled piece sets ~300ms after initial page paint (prioritizing the active set and all **Theme** preview silhouettes) so switching sets feels instantaneous.
- **Lichess-Inspired Minimalist Layout & Navigation:**
  - Compact top bar cleanly separating **`Play`** and **`Review`** with **`Warm | Direct`** voice toggle and **`Theme`** Appearance popover on the right.
  - **Viewport-Fitted 2-Column Play Board:** On desktop (`>= 1024px`), Play pairs a viewport-sized square board (up to `900px`) with a single `340px` right panel matching the board height—eliminating vertical page scrolling to view the whole board.
  - **Classic 3-Zone Desktop Review:** Left rail (match card, ECO + opening name, White/Black Accuracy %, clickable Evaluation Graph, clickable 9-grade summary grid + **Grade Guide** legend), Center (slim vertical advantage bar + Chessground board), and **Right rail** (pinned Coach Card / 3-Try Rescue + full-height scrollable tabular move list + docked playback bar `|<< < > >>|`, Flip, `Next Key`).
  - **Instant Wheel, Trackpad & Keyboard Navigation:** Native `passive: false` wheel handler (`overscroll-behavior: contain` + `preventDefault`/`stopPropagation` with precomputed per-ply positions and leading-edge accumulation so scrolling over the board never scrolls the webpage), `←` / `→` (previous / next move in Review & Play history), `↑` / `↓` / `Home` / `End` (start / end), `F` (flip board), and `Space` (jump to next key moment).
- **Official `@lichess-org/chessground` v10.5.0 Board + Native Drawing:** Crisp 8px-snapped square grid (`ResizeObserver`), smooth `135ms` piece-sliding animations, drag-and-drop and click/tap-to-move, legal destination dots, last-move highlights, red king-in-check halo, snapping coaching arrows, pawn promotion picker dialog, tucked corner move-grade badges, and Chessground's native desktop right-click arrow/circle drawing (Shift/Ctrl = red, Alt = blue, Alt+Shift = yellow; repeat to erase; left-click or move to clear).
- **Play vs. Computer (8 Lichess-Style Levels):** Choose White, Random, or Black across 8 levels (*Total Beginner* through *Boss Mode*, weighted `MultiPV` on Levels 1–3 and UCI `Skill Level` `2–20` on Levels 4–8). Includes live opening detection, move history browsing via wheel or clickable move list, **Takeback**, **Flip**, **Resign**, **New Game**, and 1-click **`Review This Game →`** straight into full-game Post-Game Review. No mid-game eval bars or hints.
- **100% Local Stockfish 19 Lite WASM Engine:** Single-threaded **Stockfish 19 Lite NNUE** (~1.8 MB in `public/stockfish/`) with automatic fallback to Stockfish 10 WASM and pure-JS builds. Requires **no `SharedArrayBuffer`** and **no `COOP`/`COEP` headers**.
- **Bundled Lichess CC0 Opening Database:** All **3,865 openings** (`public/openings/a.tsv`–`e.tsv`, **3,864 unique positions**, CC0 1.0 Public Domain) compiled into a transposition-safe `O(1)` local FEN lookup (`src/data/lichessOpenings.json`, ~61 KB gzipped) for instant offline ECO + opening names in both Play and Review.
- **6 Local Piece Sets, 6 CSS Board Themes & Preferences:** Instant switching via the **Theme** button (`localStorage` persisted):
  - **Piece sets:** **Classic (Cburnett)** *(default)*, **Merida**, **Chessnut**, **Spatial**, **Celtic**, and **Rhosgfx** (zero non-commercial sets).
  - **Board themes:** **Brown / Wood** *(default)*, **Green**, **Blue**, **Grey**, **Olive**, and **Marble**.
  - **Toggles:** **Show Coordinates** and **Keyboard Hints**.
- **Lichess-Aligned Deterministic Post-Game Coaching:** **9 clean flat 2D circular move-grade badges** (*Brilliant* `#26c2a3`, *Great* `#6c9bc2`, *Best* `#81b64c`, *Good* `#95b776`, *Book* `#c49e74`, *Inaccuracy* `#f7c631` with crisp `#1f1c18` dark charcoal ink, *Mistake* `#ffa459`, *Miss* `#ff7769`, *Blunder* `#fa412d`). Uses Lichess **10 / 20 / 30** win-chance drop thresholds (*Good* `< 10%`, *Inaccuracy* `10–20%`, *Mistake* `20–30%`, *Blunder* `>= 30%`), a stricter **Great** rule (≥20% PV1–PV2 gap across 30/70 outcome zones, excluding obvious recaptures and `<= 2`-move check escapes), sound non-pawn sacrifice **Brilliant** rule, single-legal-move **Best** protection, White/Black Accuracy %, **Warm / Direct** voice toggle, **3-Try Rescue**, and **Show Me Why** animated PV lines. Compared to `v1.2.1`, grading is more lenient: fewer moves are flagged, **3-Try Rescue** triggers less often, and **Great** moves are rarer and more meaningful.

## Project Structure

```text
docs/
  spec-wave-1.md      # Original Wave 1 MVP specification
  specs/              # Release specifications (v1.1.0, v1.2.0, v1.3.0)
public/
  openings/           # Lichess CC0 opening TSV files (a.tsv - e.tsv) + CC0 notice
  pieces/             # 6 local FOSS vector SVG piece sets (72 SVGs total)
  stockfish/          # Stockfish 19 Lite single-threaded WASM + Stockfish 10 fallbacks + GPL-3.0 notices
src/
  version.ts          # Single source of truth for APP_VERSION ("1.3.0")
  engine/             # Stockfish Web Worker wrapper + upfront full-game scan + 8-level bot config
  analysis/           # Win-chance math, Lichess 10/20/30 grading, accuracy %, PGN parser & review pipeline
  tactics/            # SEE helper + deterministic motif detectors + priority selector
  coach/              # Grade-aware Warm/Direct templates + rotating variations + rescue copy
  data/               # Lichess CC0 FEN index (3,864 positions), openingBook utils, 3 sample PGNs, themes & preload
  utils/              # Leading-edge wheel step accumulator & per-ply board state precomputer
  components/         # ChessgroundBoard, AnalysisProgressScreen, PlayScreen, ReviewWorkspace, HomeScreen, AppearancePicker
  App.tsx             # Lichess-style top bar (Play | Review), Warm|Direct, Theme, scan lifecycle, v1.3.0 footer
```

## Local Development

```bash
npm install
npm run dev
```

Run all unit tests (Node built-in test runner via `tsx`):

```bash
npm test
```

Type-check and build for production:

```bash
npm run lint
npm run build
```

## Engine & Static Hosting Note (Vercel Compatible)

The single-threaded **Stockfish 19 Lite WASM** worker (`public/stockfish/stockfish-19-lite-single.js` + `.wasm`, ~1.8 MB) runs without `SharedArrayBuffer` or `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` headers:

1. Push the repo to GitHub and import it into **Vercel**.
2. Framework Preset: **Vite**.
3. Build Command: `npm run build` · Output Directory: `dist`.
4. No environment variables or special headers are required.

## FOSS Attributions

- **Stockfish 19 Lite WASM** ([nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js), **GPL-3.0**) — https://stockfishchess.org/
- **Chessground** (`@lichess-org/chessground` v10.5.0, **GPL-3.0**) — https://github.com/lichess-org/chessground
- **chess.js** (**BSD-2-Clause**) — https://github.com/jhlywa/chess.js
- **Lichess Chess Openings** (**CC0 1.0 Public Domain**) — https://github.com/lichess-org/chess-openings
- **Chess Piece Sets** (vendored locally from [lichess-org/lila](https://github.com/lichess-org/lila/tree/master/public/piece) — zero non-commercial sets bundled):
  - **cburnett** — Colin M.L. Burnett (**GPLv2+**)
  - **merida** — Armando Hernandez Marroquin (**GPLv2+**)
  - **chessnut** — Alexis Luengas (**Apache 2.0**)
  - **spatial** — maurimo (**MIT**)
  - **celtic** — maurimo (**MIT**)
  - **rhosgfx** — Rhosgfx (**CC0 / Public Domain**)
