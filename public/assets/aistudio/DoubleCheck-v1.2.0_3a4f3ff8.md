---
title: "Double Check ++ — v1.2.0 Lichess-Inspired UI, Chessground, Play vs. Computer & Opening Book"
version: "1.2.0"
previous_version: "1.1.0"
status: "Ready to Build"
tags:
  - chess
  - lichess
  - chessground
  - play-ai
  - semver
---

# Double Check ++ — v1.2.0 Release Spec

Upgrade **Double Check ++** from **`v1.1.0`** to **`v1.2.0`**. This release adopts a **Lichess-inspired minimalist layout & menu** (with the move list anchored cleanly to the **right side** of the board), replaces the custom board with Lichess's official **`@lichess-org/chessground`**, adds **Play vs. Computer (8 Lichess-style levels)** wired straight into Post-Game Review, integrates Lichess's **CC0 opening database**, and safely checks upgrading Stockfish to **v19 Lite**.

> [!IMPORTANT] Scope & Stability Guardrails
> - Preserve **every working `v1.1.0` feature**: Move-by-move grading (all 10 badges), Accuracy %, `Warm / Direct` toggle, `3-Try Rescue` (ask first, origin-only gold hint on Try #2, auto-reveal on Try #3), `Show Me Why` animation, 6 piece sets (`cburnett` default), 6 board themes, `localStorage` persistence, and clean Vercel deployment.
> - **ZERO runtime LLM/AI API calls.**
> - Do **NOT** build live mid-game *Dr. Wolf* coaching pop-ups yet (keep those for Wave 3 / `v1.3.0+`).
> - Do **NOT** add `SharedArrayBuffer` / `COOP` / `COEP` requirements—must keep running cleanly on standard Vercel static hosting.

---

## 1. Lichess-Inspired Navigation & Layout Overhaul

Redesign menus and workspace chrome around Lichess's calm, fast, distraction-free aesthetic while keeping our dark slate identity and **Double Check `++`** branding.

### Top Navigation Bar (Minimal, Flat, Compact)
- **Left:** `Double Check ++` wordmark + two clean primary tabs:
  - **`Play`** (Play vs. Computer lobby / active match)
  - **`Review`** (PGN import, sample games, and active game review)
- **Right:** Compact **`Warm | Direct`** voice toggle + **`Appearance`** palette button (opens clean popover for Piece Set, Board Theme, and subtle toggles like Show Coordinates / Keyboard Hints).

### Review Workspace — Desktop (Classic Lichess 3-Zone Layout)
The move list **MUST sit on the right side of the board** (never buried below the board on desktop):
- **Left Rail (~230–260px):**
  - Match card: Players, result, ECO code + Opening Name, White & Black **Accuracy %**
  - Compact **Summary badge count grid** (clickable filter optional)
  - Compact **Evaluation Tug-of-War Graph** (clickable to jump to any move)
- **Center (Flexible square board + slim vertical eval bar):**
  - Crisp **`@lichess-org/chessground`** board with thin vertical **Advantage Bar** docked directly along its left edge (white bottom / black top when White perspective, flips smoothly with board).
- **Right Rail (~300–340px — Lichess Move Column):**
  - **Compact Coach Card / 3-Try Rescue banner** neatly pinned at the top of the right rail (so feedback and board stay visible side-by-side without scrolling).
  - **Scrollable tabular Move List (`1.  e4   e5`)** taking the core vertical body with crisp inline grade badges on every move; active move highlighted softly and auto-scrolled into view.
  - **Lichess-style playback control bar** docked cleanly at the bottom of the move column: `|<<` `<<` `>` `>>|`, **Flip Board**, and compact **`Next Key Moment`** button.

### Review Workspace — Mobile (`< 1024px`)
Clean vertical stack with zero horizontal overflow:
1. Slim top bar + compact game/eval strip
2. Full-width Chessground board (tap-to-move & drag-to-move, crisp badges tucked cleanly in square corners)
3. Coach Card / 3-Try Rescue + `Show Me Why`
4. Compact playback bar (`|<<` `<` `>` `>>|`, Flip, Next Key)
5. Tabbed panel below: **`Moves`** (default) | **`Summary & Graph`**

### Keyboard Shortcuts (Lichess Muscle Memory)
Ignore shortcuts while typing inside a PGN input box:
- `ArrowLeft` / `ArrowRight`: Previous / Next move
- `ArrowUp` / `ArrowDown`: Jump to Start / End
- `F`: Flip board orientation
- `Space`: Jump to **Next Key Moment** (during Review)

---

## 2. Board Upgrade: `@lichess-org/chessground`

Replace the custom board rendering engine with Lichess's official open-source UI library **`@lichess-org/chessground`** (GPL-3.0-or-later, latest stable e.g. `10.x`).

- Wrap Chessground inside a clean React component (`src/components/ChessgroundBoard.tsx`) synced strictly with `chess.js`.
- Enable smooth piece sliding animations, drag-and-drop **and** click/tap-to-move, legal destination dots (`movable.dests`), last-move square highlights, red king-in-check halo, and snapping SVG arrows (`drawable.autoShapes`) for coaching red/green arrows.
- **Keep ALL 6 existing local piece sets (`public/pieces/{set}/`) and 6 board themes!** Override `.cg-wrap cg-board` (board theme colors/textures) and `.cg-wrap piece.{role}.{color}` CSS cleanly via wrapper classes/data attributes—defaulting to **`cburnett`** + **Brown / Wood**.
- **Move-Grade Corner Badges:** Render our original crisp circular grade badges via a synced `pointer-events: none` overlay layer aligned to the destination square (respecting `orientation: 'white' | 'black'`), tucked neatly into the top-right corner so pieces stay clearly readable on desktop and mobile.
- **3-Try Rescue Integration:** Lock board movement to legal moves from the position *before* the player's blunder; on Fail #2 highlight **only** the origin square with a gold pulse ring/custom square class (do not reveal destination).
- **Show Me Why Integration:** Drive the 2–4 move preview cleanly through Chessground so pieces glide smoothly with animations, returning cleanly on **`Back to Move`**.

---

## 3. Play vs. Computer (8 Lichess-Style Levels)

Build a calm, Lichess-style **Play** mode directly inside the app and connect finished games straight into **Post-Game Review**.

### Pre-Game Setup Panel (Clean, Centered Card)
- **Side selector:** `White` | `Random` | `Black`
- **Difficulty Ladder (`1` to `8`)** with clean segmented buttons and short plain-English label:

| Level | Label | Engine Tuning |
| :---: | :--- | :--- |
| **1** | Total Beginner | `depth 1`, `MultiPV 5`, strongly weighted toward lower-ranked playable moves |
| **2** | Learning | `depth 1–2`, `MultiPV 4`, frequent human-like slips |
| **3** | Casual | `depth 2`, `MultiPV 3`, occasional missed threats |
| **4** | Rising Beginner | `Skill Level 2`, `depth 4` |
| **5** | Club Beginner | `Skill Level 6`, `depth 6` |
| **6** | Intermediate | `Skill Level 11`, `depth 8` |
| **7** | Tough Challenge | `Skill Level 16`, `depth 10` |
| **8** | Boss Mode (Max) | `Skill Level 20`, `depth 13` (full strength) |

- Add a subtle 400–700ms thinking delay on quick low levels so the computer's replies feel natural instead of jarring teleportation.
- **No mid-game coaching pop-ups or evaluation bars** during Play mode (keep it authentic—the magic happens when you finish and review!).

### Active Game Layout (Same Lichess 3-Zone Symmetry)
- **Left Rail:** Match card (`You vs Stockfish Level X`), live updating Opening Name (from Lichess CC0 opening book!), and game status indicator (`Your turn` / `Thinking...`).
- **Center:** Interactive Chessground board (supports drag, click/tap, pawn promotion picker dialog!).
- **Right Rail:** Live tabular Move List + docked action bar (**`Takeback`**, **`Flip`**, **`Resign`**, **`New Game`**).
  - `Takeback` cleanly undoes both the bot's reply and the player's last move (when it is the player's turn) or cancels thinking cleanly.
- **End-of-Game Banner:** On checkmate, stalemate, draw, or resignation, display result + prominent **`Review This Game →`** button that loads the finished game's PGN directly into the Review tab (and auto-starts scanning!).
- **Worker Hygiene:** Cleanly cancel/terminate any active search when switching between `Play` and `Review` tabs so two Stockfish workers never fight for CPU.

---

## 4. Lichess CC0 Opening Database

Upgrade from the small hardcoded ~30-line starter book to Lichess's public-domain **`lichess-org/chess-openings`** dataset (`a.tsv`–`e.tsv`, columns: `eco`, `name`, `pgn`, licensed **CC0 1.0**).

- Bundle locally inside `public/openings/` (or a compact generated JSON lookup inside `src/data/`) so opening lookup works **100% offline** with zero runtime GitHub requests or CORS issues.
- Match **by position (normalized FEN piece-placement + side + castling)** or deepest move-sequence prefix so transpositions still resolve cleanly to the right opening name + ECO code.
- Use it in **both** modes:
  - **Play:** Display the live opening name as moves unfold.
  - **Review:** Display the game's opening + ECO code and tag matching early moves cleanly as **`Book`**.
- Keep a clean, tested fallback if the TSV file fails to parse or load.

---

## 5. Safe Stockfish 19 Lite Upgrade Check

Currently `v1.1.0` uses `stockfish.js` v10.0.2 (classic ~2019 engine).

- **Attempt upgrade** to the **`stockfish` v19 Lite single-threaded** WebAssembly build (~1.7 MB, NO `SharedArrayBuffer` / COOP / COEP headers required) inside `public/stockfish/`.
- **Strict safety check:** Confirm the worker initializes, responds to `uciok` / `readyok`, supports `MultiPV`, `Skill Level`, and `depth`, AND works smoothly on static Vite `dist/` builds (Vercel-compatible).
- **Fallback rule:** If the sandbox or bundler rejects v19 Lite assets for any reason, **safely keep the proven `stockfish.js` v10.0.2 worker intact** without breaking the build—and clearly report which engine version shipped in `CHANGELOG.md` and `README.md`.

---

## 6. Semantic Versioning, Attribution & Testing

- Bump `package.json` and `src/version.ts` to **`1.2.0`**.
- Update subtle footer pill to **`v1.2.0`** and add FOSS credits for:
  - **Stockfish (GPL-3.0)** (exact shipped version)
  - **Chessground (GPL-3.0)**
  - **chess.js**
  - **Lichess Openings (CC0)**
  - All 6 piece sets + licenses
- Prepend a thorough **`## [1.2.0] - 2026-12-21`** entry to **`CHANGELOG.md`** (Keep a Changelog: `Added / Changed / Fixed`) covering every real change from `v1.1.0`, while keeping `[1.1.0]` and `[1.0.0]` entries intact underneath.
- Update `README.md` with the new Lichess-inspired layout, Play vs. Computer mode, opening book attribution, and Vercel deployment note.
- Add/update **unit tests** (Vitest) for:
  - Level 1–8 move-selection logic (weighted selection on Levels 1–3, Skill Level mapping on 4–8)
  - CC0 opening TSV parser + deepest-match lookup (including a Giuoco Piano / Italian Game line through move 5–6!)
  - All existing grading, accuracy, motif, and priority tests still passing.
- Verify `npm run lint` (or `tsc --noEmit`), unit tests, and `npm run build` pass with zero errors.

---

## Wave 3 / Future Roadmap (Do NOT Build Yet)
- [ ] Optional live in-game Coach Mode toggle (*Dr. Wolf* style) reusing the coaching rulebook during Play
- [ ] Optional Lichess public API import (fetch recent games by username)
- [ ] Tactic & `Brilliant` benchmarking against Lichess Puzzles (CC0)

---

## v1.2.0 Acceptance Checklist
- [ ] Desktop Review shows **Moves + playback buttons on the RIGHT side** of the Chessground board, Lichess-style
- [ ] Top menu cleanly separates **`Play`** and **`Review`** with **`Warm | Direct`** + **`Appearance`** on the right
- [ ] `@lichess-org/chessground` renders smoothly with drag-and-drop, tap-to-move, piece-slide animations, snapping arrows, and all 6 local piece sets + 6 board themes
- [ ] Mobile view stacks cleanly with zero overlapping arrows/badges and smooth touch play
- [ ] Keyboard shortcuts (`←`, `→`, `↑`, `↓`, `F`, `Space`) work cleanly
- [ ] Play vs. Computer supports all **8 levels**, promotion picker, Takeback, Resign, Flip, live opening name, and 1-click **`Review This Game →`**
- [ ] Lichess CC0 opening book bundles locally and tags opening moves accurately
- [ ] Stockfish worker runs cleanly (v19 Lite if verified, otherwise documented v10 fallback) with zero `SharedArrayBuffer` requirement
- [ ] `package.json`, `src/version.ts`, footer pill, `README.md`, and `CHANGELOG.md` all reflect **`v1.2.0`**
