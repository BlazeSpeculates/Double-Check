# Changelog

All notable changes to **Double Check ++** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-21

### Added
- **Semantic versioning source of truth:** Added `src/version.ts` (`APP_VERSION = "1.1.0"`), updated `package.json` to `"1.1.0"`, and displayed a subtle **`v1.1.0`** pill in the footer beside FOSS credits.
- **Appearance Picker (`src/components/AppearancePicker.tsx`):** Added a compact **Theme** popover button in the top bar next to the `Warm / Direct` toggle, with mini piece-set previews, board-theme square swatches, Escape/outside-click dismissal, and `localStorage` persistence (`dc_piece_set`, `dc_board_theme`).
- **6 Local FOSS Vector Piece Sets (`public/pieces/{set}/`, 72 SVGs total, zero runtime CDN URLs, automatic fallback to `cburnett`):**
  - `cburnett` *(Default — GPLv2+, Colin M.L. Burnett)*
  - `merida` *(GPLv2+, Armando Hernandez Marroquin)*
  - `chessnut` *(Apache 2.0, Alexis Luengas)*
  - `spatial` *(MIT, maurimo)*
  - `celtic` *(MIT, maurimo)*
  - `rhosgfx` *(CC0 / Public Domain, Rhosgfx)*
  - Excluded non-commercial (`CC BY-NC-SA`) sets (`california`, `caliente`, `maestro`, `fresca`, `horsey`) so the bundle remains clean.
- **6 CSS-Only Board Themes (`src/data/appearance.ts`):** **Brown / Wood** *(default `#f0d9b5` / `#b58863`)*, **Green** (`#eeeed2` / `#769656`), **Blue** (`#dee3e6` / `#8ca2ad`), **Grey** (`#d9d9d9` / `#8c8c8c`), **Olive** (`#e1ddc4` / `#939472`), and **Marble** (subtle CSS gradient grain).
- **v1.1.0 Unit Test Suite (`src/v110.test.ts`):** Added tests verifying `APP_VERSION` sync, all 72 piece SVGs and license hygiene, expanded opening book matching, zero praise on negative-grade tactical copy, `O-O`/`O-O-O` normalization, consistent MultiPV depth selection, and dynamic `showMeWhy` labels.

### Changed
- **Move-Grade Badges & Palette (`src/analysis/grading.ts`, `src/components/GradeBadge.tsx`):** Upgraded all 10 move-grade badges (move list, board corner overlay, coach card, and summary count grid) to original crisp circular SVG icons with high-contrast ink colors:
  - Brilliant (`!!`) `#1baca6` · Great (`!`) `#5c8bb0` · Best (Star SVG) `#96bc4b` · Excellent (Checkmark SVG) `#81b64c` · Good (Dot SVG) `#95b776` · Book (Open Book SVG) `#a88865` · Inaccuracy (`?!`) `#f7c631` (dark ink) · Mistake (`?`) `#e58f2a` · Miss (`×` SVG) `#ff7769` · Blunder (`??`) `#ca3431`.
- **Board Overlay & Mobile Arrow Polish (`src/components/ChessBoard.tsx`):** Tucked corner grade badges neatly into the top-right corner of destination squares (responsive smaller `18px` diameter on mobile, `22px` on desktop, dark ring border & subtle shadow) so knight/queen silhouettes stay unobstructed; slimmed arrow shafts (`strokeWidth="1.5"`, `opacity="0.80"`) and smaller arrowheads rendered behind corner badges.
- **Stockfish Engine Depth & MultiPV Consistency (`src/engine/stockfishWorker.ts`):** Raised `DEFAULT_ENGINE_CONFIG.movetimeMs` from `450ms` to `1000ms` (with a `movetimeMs + 3000ms` safety guard) so opening positions settle closer to depth 12 without harsh shallow-depth swings. Added `selectConsistentMultiPvLines()` to bucket `info` lines by depth and avoid mixing `multipv 1` and `multipv 2` from different depths.
- **Expanded Opening Book (`src/data/openingBook.ts`):** Added common Giuoco Piano / Giuoco Pianissimo / Two Knights continuations through moves 4–5 (`4. Nc3 Nf6 5. d3 d6`, `4. d3 Nf6 5. Nc3`, `4. c3 Nf6 5. d3`, `4. O-O Nf6 5. d3`, etc.) plus **Bishop's Opening** (`1. e4 e5 2. Bc4`), while keeping `6. Bg5` outside the book so the Pin motif stays analyzed.
- **Dynamic PV Labels (`src/types.ts`, `src/analysis/reviewPipeline.ts`, `src/components/CoachCard.tsx`):** Replaced the hardcoded two-way label with grade-appropriate labels:
  - `Mistake` / `Blunder` → **`Punishment line:`** (plays from `fenAfter`)
  - `Miss` → **`Winning line:`** (plays the missed win from `fenBefore`)
  - `Inaccuracy` / quiet moves → **`Engine follow-up:`**
  - `Brilliant` / `Great` / `Best` → **`Best line:`**
- **Documentation (`README.md`):** Updated with `v1.1.0`, Appearance picker overview, updated project layout, and FOSS piece-set attributions.

### Fixed
- **Mixed-message coaching copy on negative tactical moves (`src/coach/templates.ts`, `src/tactics/motifs.ts`):** Previously, an `Inaccuracy` such as `6. Bg5` could receive positive copy (*"Nice idea—Bg5 pins..."*) and tactical detectors did not forward `bestMove` in motif params. Added `isPositiveGrade(grade)` branching across `pin`, `fork`, `skewer`, `discovered_attack`, `removing_defender`, and `passed_pawn_push` templates (both Warm and Direct voices) and attached `bestMove` / `opponentSide` to detected Priority 2 motifs so suboptimal tactics are framed honestly with the stronger alternative.
- **Harsh opening grading in `You vs Maya` & `Coffeehouse Blitz`:** Audited real Stockfish 10 WASM output and confirmed pre-NNUE Stockfish 10 carries a ~0.6–0.9 pawn side-to-move tempo swing at depth 12 (e.g. starting position `+0.90`, `2. Bc4` `-0.03`). Combining depth-aligned MultiPV selection (`selectConsistentMultiPvLines`), a relaxed `1000ms` move-time cap, and expanded opening book coverage (Giuoco Piano moves 4–5 and Bishop's Opening) eliminates bogus `?` Mistake / `?!` Inaccuracy evaluations on textbook developing moves (`4. Nc3`, `5. d3`, `2. Bc4`).
- **Mobile Appearance popover z-index overlap (`src/App.tsx`):** Raised the sticky header from `z-30` to `z-50` so destination-square grade badges on the chessboard never paint over the open Appearance dialog on mobile viewports.
- **Confusing forced-mate win-chance readout (`src/components/CoachCard.tsx`):** Previously, dropping a forced mate (e.g. `4. Nf3` missing `Qxf7#`) printed raw `−57.4% win chance`. It now displays **`drops forced mate`**, and non-mate drops round cleanly to whole percentages (e.g. `−14% win chance`).
- **Castling notation consistency (`src/analysis/reviewPipeline.ts`):** Added `normalizeCastlingNotation()` to guarantee displayed PV lines always use letter `O` (`O-O`, `O-O-O`), never digit `0`.

## [1.0.0] - 2026-12-21

### Added
- **Wave 1 MVP — Double Check ++:** Browser-local post-game chess coach with zero runtime LLM/AI API calls.
- **Local Stockfish Web Worker (`public/stockfish/`):** Single-threaded Stockfish WASM (`stockfish.js` v10.0.2) with automatic pure-JS fallback, zero `SharedArrayBuffer` / `COOP` / `COEP` requirement.
- **Move Grading & Accuracy (`src/analysis/`):** 10 move grades, logistic win-chance curve, White/Black accuracy percentages, PGN parser, clickable tug-of-war evaluation graph, advantage bar, and move list.
- **Deterministic Tactics & Coaching Engine (`src/tactics/`, `src/coach/`):** Static Exchange Evaluation (SEE), mate-threat detectors (missed mate in 1, allowed mate in 1, back-rank threat), tactical motifs (brilliant sacrifice, discovered attack, fork, pin, skewer, removing the defender), material/positional checks, and live **Warm / Direct** voice toggle with rotating variations.
- **3-Try Rescue & Show Me Why PV Animation:** Interactive blunder/mistake/miss rescue with Try-2 origin-square gold pulse hint and animated follow-up PV playback with **Back to Move**.
- **Built-in Opening Book & Sample Games (`src/data/`):** 29 classic opening lines and 2 verified sample PGNs (*Club Rapid: Pins & Forks* and *Coffeehouse Blitz: Missed Mate & Fork*).
- **Automated Unit Tests:** 33 passing unit tests across win-chance math, grading, tactical motifs, coaching engine, and sample games.
