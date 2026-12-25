# Double Check ++

*Your Post-Game Chess Coach* — **v1.4.0** (Light/Dark/Device Themes, Lichess Sound Sets, 14 Piece Sets, 12 2D Boards, Premoves, Autosave & Depth 14 Review)

A fast, minimalist, mobile-friendly chess coach and play workspace that runs **Stockfish 19 Lite** completely locally in your browser—with **zero LLM/AI API calls**, zero accounts, and zero server uploads.

## Features (`v1.4.0`)

- **Clean Upfront Full-Game Stockfish Scan (Depth 14):**
  - Clicking **Review Game** (from Home, a Sample Game, or **Review This Game →** after playing the computer) displays a calm **Scanning Progress Screen** with player matchup, detected Lichess CC0 ECO/opening name, live progress bar (`Analyzing move X of Y...`), and a **Cancel** button that safely aborts the scan and returns to Home or Play.
  - Stockfish 19 Lite (`MultiPV = 2`, **depth 14**, relaxed safety cap) scans all plies upfront before opening the 3-zone Review workspace—so White/Black Accuracy %, the complete Evaluation Graph, all move badges, **Next Key**, and every Coach Card / **3-Try Rescue** prompt are 100% ready from frame one.
- **Lichess-Inspired Theme Menu & Light/Dark/Device Mode:**
  - Compact **Theme** popover (`localStorage`-persisted) with **Appearance** (`Light` / `Dark` / `Device` with live system sync), **Sound**, **Board** (2D only), **Piece set**, **Show Coordinates**, and **Keyboard Hints**. No roundness slider or background image picker.
  - **4 Lichess Sound Sets + Silent + Volume Slider:** **SFX** *(default)*, **Piano**, **NES**, and **Futuristic** (24 local MP3s, AGPLv3+; `Standard` not copied) using Web Audio `GainNode` so volume works on iOS Safari as well as desktop and Android. Defers `AudioContext` creation until the first user gesture.
  - **14 Free Piece Sets (168 local SVGs, zero-flicker idle preload):** **Cburnett** *(default)*, **Merida**, **Chessnut**, **Spatial**, **Celtic**, **Rhosgfx**, **Fantasy**, **Firi**, **Kiwen-Suwi**, **MPChess**, **Pirouetti**, **Pixel**, **Letter**, and **Shapes** (zero non-commercial or non-free sets).
  - **12 Free 2D Board Themes:** **Brown** *(default)*, **Green**, **Blue**, **Grey**, **Olive**, **Purple**, **IC**, **Marble**, plus 4 local AGPLv3+ Lichess boards (**Wood**, **Maple**, **Blue Marble**, and **Newspaper**).
- **Autosave, Saved Games History & PGN Export:**
  - Active **Play vs. Computer** matches autosave every move in `localStorage` and resume seamlessly after a reload.
  - Finished computer games and user-pasted PGN reviews appear in **Saved games** on Home with 1-click **Review**, **PGN Export**, and **Delete** controls (built-in Sample Games do not duplicate into Saved games). PGN export is also available inside Play and Review.
- **Play vs. Computer (8 Levels + Premoves):**
  - Choose White, Random, or Black across 8 levels (*Total Beginner* through *Boss Mode*, weighted `MultiPV` on Levels 1–3 and UCI `Skill Level` `2–20` on Levels 4–8).
  - Includes **premoves**, live sound effects & mute toggle, live opening detection, move history browsing via wheel or clickable move list, **Takeback** (disabled when Black hasn't moved yet), **Flip**, **Resign**, **New Game**, and 1-click **`Review This Game →`**. No mid-game eval bars or hints.
- **Official `@lichess-org/chessground` v10.5.0 Board + Native Drawing:** Crisp 8px-snapped square grid (`ResizeObserver`), smooth `135ms` piece-sliding animations, drag-and-drop and click/tap-to-move, legal destination dots, last-move highlights, red king-in-check halo, snapping coaching arrows, pawn promotion picker dialog, tucked corner move-grade badges, and desktop right-click arrow/circle drawing (Shift/Ctrl = red, Alt = blue, Alt+Shift = yellow; repeat to erase; left-click or move to clear).
- **Instant Wheel, Trackpad & Keyboard Navigation:** Native `passive: false` wheel handler (`overscroll-behavior: contain` + `preventDefault`/`stopPropagation` with precomputed per-ply positions and leading-edge accumulation so scrolling over the board never scrolls the webpage), `←` / `→` (step), `↑` / `↓` / `Home` / `End` (start / end), `F` (flip board), and `Space` (jump to next key moment).
- **100% Local Stockfish 19 Lite WASM Engine:** Single-threaded **Stockfish 19 Lite NNUE** (~1.8 MB in `public/stockfish/`) with automatic fallback to Stockfish 10 WASM and pure-JS builds. Requires **no `SharedArrayBuffer`** and **no `COOP`/`COEP` headers**.
- **Bundled Lichess CC0 Opening Database:** All **3,865 openings** (`public/openings/a.tsv`–`e.tsv`, **3,864 unique positions**, CC0 1.0 Public Domain) compiled into a transposition-safe `O(1)` local FEN lookup (`src/data/lichessOpenings.json`, ~61 KB gzipped).
- **Fact-Only Deterministic Post-Game Coaching:** **9 clean flat 2D circular move-grade badges** (*Brilliant* `#26c2a3`, *Great* `#6c9bc2`, *Best* `#81b64c`, *Good* `#95b776`, *Book* `#c49e74`, *Inaccuracy* `#f7c631` with `#1f1c18` ink, *Mistake* `#ffa459`, *Miss* `#ff7769`, *Blunder* `#fa412d`). Uses Lichess **10 / 20 / 30** win-chance drop thresholds, explicit **checkmate**, **stalemate**, and **draw** (*repetition*, *insufficient material*, *50-move rule*) coaching in both **Warm** and **Direct** voices, **3-Try Rescue**, and **Show Me Why** animated PV lines—with zero generic filler claims.

## Project Structure

```text
LICENSE               # GNU Affero General Public License v3.0 (AGPL-3.0)
CREDITS.md            # Full attributions & exclusions for engines, sounds, boards, pieces & openings
CHANGELOG.md          # Release history (v1.0.0 – v1.4.0)
docs/                 # Wave 1 & release specs (v1.1.0, v1.2.0, v1.3.0)
public/
  boards/             # 4 AGPLv3+ Lichess 2D board assets (wood, maple, blue-marble, newspaper)
  openings/           # Lichess CC0 opening TSV files (a.tsv - e.tsv) + CC0 notice
  pieces/             # 14 local free vector SVG piece sets (168 SVGs total)
  sounds/             # 4 AGPLv3+ Lichess MP3 sound sets (sfx, piano, nes, futuristic; 24 MP3s)
  stockfish/          # Stockfish 19 Lite single-threaded WASM + Stockfish 10 fallbacks + GPL-3.0 notices
src/
  version.ts          # Single source of truth for APP_VERSION ("1.4.0")
  engine/             # Stockfish Web Worker wrapper + upfront depth-14 scan + 8-level bot config
  analysis/           # Win-chance math, Lichess 10/20/30 grading, accuracy %, PGN parser & review pipeline
  tactics/            # SEE helper + deterministic motif detectors + priority selector
  coach/              # Fact-only Warm/Direct templates + rotating variations + rescue copy
  data/               # Lichess CC0 FEN index, gameStorage autosave/PGN export, 3 sample PGNs, themes & preload
  utils/              # Web Audio GainNode sound engine, wheel step accumulator & board state precomputer
  components/         # ChessgroundBoard, AnalysisProgressScreen, PlayScreen, ReviewWorkspace, HomeScreen, AppearancePicker
  App.tsx             # Top bar (Play | Review), Warm|Direct, Theme, Light/Dark/Device sync, v1.4.0 footer
```

## Local Development

```bash
npm install
npm run dev
```

Run all **72 unit tests** (Node built-in test runner via `tsx`):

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

## License & Credits

**Double Check ++** is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`LICENSE`](./LICENSE). Full attributions for Stockfish, Chessground, `chess.js`, Lichess CC0 openings, the 4 AGPLv3+ sound sets, 4 AGPLv3+ 2D boards, and 14 free piece sets (plus excluded non-commercial assets) are documented in [`CREDITS.md`](./CREDITS.md).
