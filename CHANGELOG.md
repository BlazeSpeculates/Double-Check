# Changelog

All notable changes to **Double Check ++** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.4.0] - 2026-12-25

### Added
- **Open-Source License & Attributions (`LICENSE`, `CREDITS.md`):** Added the GNU Affero General Public License v3.0 (`LICENSE`) and a comprehensive `CREDITS.md` covering Stockfish 19 Lite / Stockfish 10, Chessground, sound sets, 2D board textures, all 14 piece sets, Lichess CC0 opening data, `chess.js`, and explicit non-commercial exclusions.
- **Light / Dark / Device Color Schemes (`src/data/appearance.ts`, `src/index.css`, `index.html`, `src/App.tsx`):** Added `dc_color_scheme` persistence with `matchMedia('(prefers-color-scheme: dark)')` live syncing, a pre-paint anti-flash script, semantic `dc-*` CSS custom properties, and Light/Dark-aware styling for the evaluation graph and promotion dialog.
- **Lichess Sound Sets & Volume Slider (`public/sounds/`, `src/utils/sounds.ts`):** Replaced the previous sounds with 4 AGPLv3+ sets (**SFX** default, **Piano**, **NES**, **Futuristic** — 24 local MP3s by Enigmahack; `Standard` not copied and `lisp` excluded) plus **Silent** and a `0–100%` volume slider powered by Web Audio `GainNode` for reliable iOS Safari volume control. Defers `AudioContext` creation until the first user gesture to avoid browser autoplay warnings. *(Note: in all four Lichess sets, `Checkmate.mp3` symlinks to `Check.mp3`, and separate `Castle` / `Promote` files do not exist; castling and non-capturing promotions play `Move.mp3`, capturing promotions play `Capture.mp3`, checks play `Check.mp3`, and endings play `Victory.mp3`, `Defeat.mp3`, or `Draw.mp3`.)*
- **Lichess-Inspired Theme Menu (`src/components/AppearancePicker.tsx`):** Organized settings into **Appearance** (`Light` / `Dark` / `Device`), **Sound**, **Board** (2D only), and **Piece set** sections alongside **Show Coordinates** and **Keyboard Hints** toggles (no roundness slider or background image picker).
- **14 Free Piece Sets (168 SVGs) & 12 2D Board Themes (`public/pieces/`, `public/boards/`, `src/data/appearance.ts`, `src/index.css`):** Added 8 free piece sets (`fantasy`, `firi`, `kiwen-suwi`, `mpchess`, `pirouetti`, `pixel`, `letter`, `shapes`) and 4 AGPLv3+ Lichess 2D boards (`wood`, `maple`, `blue-marble`, `newspaper`). Excluded all `CC BY-NC-SA` / non-free assets (`chessboart.svg`, `horsey`, `totoy`, `papercut`, `california`, etc.).
- **Premoves in Play vs. Computer (`src/components/PlayScreen.tsx`, `src/components/ChessgroundBoard.tsx`):** Enabled Chessground premove queueing during Stockfish's turn with automatic execution when legal and clean cancellation on takeback, new game, or game end.
- **Autosave, Saved Games History & PGN Export (`src/data/gameStorage.ts`, `src/components/HomeScreen.tsx`, `src/components/PlayScreen.tsx`, `src/components/ReviewWorkspace.tsx`, `src/App.tsx`):** Persists the active Play match (resuming after reload), active tab, finished Play games, and reviewed user PGNs in `localStorage` (`dc_saved_games`), with one-click Review, PGN download export, and delete controls.
- **Checkmate, Stalemate & Draw Coaching Motifs (`src/types.ts`, `src/analysis/pgnParser.ts`, `src/analysis/reviewPipeline.ts`, `src/tactics/motifs.ts`, `src/coach/templates.ts`, `src/coach/coachEngine.test.ts`):** Added `checkmate`, `stalemate`, `draw_repetition`, `draw_insufficient`, `draw_fifty_move`, and `draw` motifs in both Warm and Direct voices plus unit tests covering Scholar's Mate, Fool's Mate, stalemate, threefold repetition, insufficient material, and the 50-move rule.
- **Fact-Only Coaching Verification Tests (`src/coach/coachEngine.test.ts`, `src/tactics/motifs.test.ts`):** Added regression checks ensuring zero banned generic claims across every motif × grade combination and verifying `Good` moves (`7%` delta) are not flagged as `missed_capture`.

### Changed
- **Depth 14 Review Analysis (`src/engine/stockfishWorker.ts`):** Raised upfront review analysis to **depth 14** with a relaxed move-time safety cap.
- **Fact-Only Coaching Copy (`src/coach/templates.ts`):** Rewrote Warm and Direct templates so statements only reflect facts verified by the board or engine, removing filler claims like *"keeps maximum pressure"*, *"loses momentum"*, and *"breathing room"*.
- **Version Bump & Docs (`package.json`, `src/version.ts`, `README.md`, `CHANGELOG.md`, `src/v120.test.ts`):** Bumped release version from `1.3.0` to **`1.4.0`** and updated `README.md` to match current assets, features, license, and test count (72 unit tests).

### Fixed
- **Duplicate Sample Games in Saved History (`src/App.tsx`, `src/components/HomeScreen.tsx`):** Clicking built-in `SAMPLE_GAMES` now passes `{ skipSave: true }` so sample games no longer duplicate into `dc_saved_games`; user-pasted PGN reviews and finished Play vs. Computer matches continue to autosave normally.
- **Active Move Contrast in Light & Dark Modes (`src/components/MoveList.tsx`, `src/components/PlayScreen.tsx`):** Replaced translucent `bg-[#364e63]/65` active move highlighting with solid high-contrast `bg-[#2b4865] text-[#ffffff]` across both Light and Dark themes.
- **Saved-Game Delete Icon Hover (`src/components/HomeScreen.tsx`):** Changed `dark:text-[#fca5a5]` to `dark:hover:text-[#fca5a5]` on the delete `Trash2` button so it stays subtle until hovered in Dark mode.
- **`detectMissedCapture` Threshold Alignment (`src/tactics/motifs.ts`):** Updated the delta guard from hardcoded `6` to `GRADE_THRESHOLDS.inaccuracy` (`10`) so `Good` moves (`< 10%` drop) are never scolded as missed captures while `miss`, `mistake`, and `blunder` remain handled.
- **Stale `playerSide` Closure in Random Games (`src/components/PlayScreen.tsx`):** Passed `moverPlayerSide` explicitly into `triggerBotTurn` so `emitMoveSound` always uses the active game's side right after starting a new **Random** match.
- **Premature Takeback as Black (`src/components/PlayScreen.tsx`):** Disabled the **Takeback** button when `playerSide === 'b' && moves.length <= 1` before Black has played a move.
- **Light Mode Swatch & Coordinate Polish (`src/components/PlayScreen.tsx`, `src/components/ReviewWorkspace.tsx`, `src/components/SummaryPanel.tsx`, `src/index.css`):** Kept Black-side indicator dots dark charcoal in Light mode and darkened Wood board light-square coordinates for stronger contrast.

### Removed
- **Unused `ScanningScreen` Component:** Deleted unused `src/components/ScanningScreen.tsx` (replaced by `AnalysisProgressScreen.tsx`).
- **Stale `clean` Script Target (`package.json`):** Updated `"clean"` from `"rm -rf dist server.js"` to `"rm -rf dist"`.

## [1.3.0] - 2026-12-21

### Added
- **Board Arrow & Circle Drawing (`src/components/ChessgroundBoard.tsx`):** Enabled Chessground's native desktop drawing overlay via `allowDrawing` (`drawable.enabled`, default `true`). Right-click drag draws arrows, right-clicking a square draws circles (with Lichess modifiers: Shift/Ctrl = red, Alt = blue, Alt+Shift = yellow), repeating a shape erases it, and left-clicking or making a move clears drawings—while preserving Review coaching `autoShapes`.
- **`npm test` Script (`package.json`):** Added `"test": "tsx --test \"src/**/*.test.ts\""` so all unit test suites (including top-level `src/*.test.ts`) run with a single `npm test` command.
- **Expanded Grading Unit Tests (`src/analysis/grading.test.ts`):** Added threshold boundary tests (`10` / `20` / `30`), 8 Great/Best scenario tests, and 4 Miss rule tests (59 passing tests total).

### Changed
- **Lichess 10 / 20 / 30 Move Thresholds (`src/analysis/grading.ts`, `src/analysis/winChance.ts`):** Exported `GRADE_THRESHOLDS = { inaccuracy: 10, mistake: 20, blunder: 30 }` with boundary-inclusive (`>=`) classification (*Good* `< 10%`, *Inaccuracy* `10–20%`, *Mistake* `20–30%`, *Blunder* `>= 30%` or forced checkmate), updated `GRADE_META` descriptions, and corrected the example accuracy values in the `moveAccuracyFromDelta` comment (`2% ≈ 91%`, `5% ≈ 80%`, `10% ≈ 64%`, `20% ≈ 40%`).
- **Stricter Great-Move Rule (`src/analysis/grading.ts`, `src/analysis/reviewPipeline.ts`, `src/tactics/motifs.ts`):** Exported `GREAT_MIN_GAP = 20`, `WINNING_ZONE = 70`, and `LOSING_ZONE = 30`. **Great** now requires a `>= 20` win% gap between PV1 and PV2 (`scoreToWinPct` only), a strictly better outcome zone (`winning >= 70`, `losing <= 30`, else `equal`), no obvious recapture on the opponent's just-captured square (`prevMove`), and no `<= 2`-legal-move escape from check.
- **Updated Miss Rule (`src/analysis/grading.ts`):** Exported `MISS_OPPONENT_SWING = 20` (up from `8`), requiring `deltaWinPct >= 10`, `evalAfter >= -120cp` (never Miss when left lost below `-120cp`), and either a dropped forced mate or a winning chance (`>= +150cp` / forced mate) after a `>= 20` win% opponent mistake.
- **Expected Grading Effect:** Grading is more lenient than `v1.2.1`. Fewer moves are flagged because Inaccuracy now starts at a 10-point win-chance drop (was 5), **3-Try Rescue** prompts (*Mistake*, *Miss*, *Blunder*) appear less often, and **Great** moves are rarer and more meaningful.
- **Bigger 2-Column Play Board (`src/components/PlayScreen.tsx`):** Converted the desktop (`lg:`) Play layout into a 2-column grid with `--board-size` fitted to viewport height/width (up to `900px`) and combined the Active Match/status/opening info into the top of the `340px` right panel aligned to the board height. Review layout remains unchanged.
- **Package Identity & Version Bump:** Renamed `package.json` from `"react-example"` to `"double-check"` and bumped `package.json`, `src/version.ts`, footer pill, `README.md`, and `src/v120.test.ts` to **`1.3.0`**.

### Fixed
- **False Great Grades on Won Positions & Recaptures (`src/analysis/grading.ts`):** Stopped awarding **Great** when multiple lines are already winning (e.g. `+9.0` vs `+6.5`, mate vs `+8.0`), on obvious recaptures, or on 2-move check escapes.
- **Blocked Right-Click Drawing (`src/components/ChessgroundBoard.tsx`):** Enabled `drawable.enabled` via `allowDrawing` so native Chessground arrows and circles work in Play and Review.
- **`npm install` Dependency Conflict (`package.json`, `package-lock.json`):** Removed leftover `esbuild` conflict with Vite 8 so `npm install` and `npm ci` succeed cleanly.

### Removed
- Removed unused dependencies (`@google/genai`, `express`, `dotenv`, `stockfish.js`, `autoprefixer`, `esbuild`, `@types/express`), dead custom board components (`ChessBoard.tsx`, `ChessPieces.tsx`), `.env.example`, and `bun.lock`.
- Moved spec markdown files out of `public/assets/aistudio/` into `docs/` (`docs/spec-wave-1.md`, `docs/specs/v1.1.0.md`, `docs/specs/v1.2.0.md`, `docs/specs/v1.3.0.md`) and removed `public/assets/`.

## [1.2.1] - 2026-12-21

### Changed
- **Upfront Full-Game Stockfish Scan (`src/App.tsx`, `src/components/AnalysisProgressScreen.tsx`, `src/engine/stockfishWorker.ts`):** Switched Review back from incremental background streaming to a clean, full-game Stockfish 19 Lite upfront scan (`MultiPV = 2`, `depth 12`, balanced `500ms` move-time cap so typical games finish in ~10–25 seconds).
- **Calm Scanning Progress Screen (`src/components/AnalysisProgressScreen.tsx`):** Opening a PGN from Home, picking a Sample Game, or clicking **Review This Game →** after Play now shows a clean scanning card with matchup players, detected Lichess CC0 ECO/opening name, live progress bar + `Analyzing move X of Y...` counter, and a **Cancel** button that safely terminates the Stockfish worker and returns cleanly to Home or Play.
- **Complete Review From Frame One (`src/analysis/reviewPipeline.ts`, `src/components/ReviewWorkspace.tsx`, `src/components/EvalGraph.tsx`, `src/components/MoveList.tsx`, `src/components/CoachCard.tsx`):** The Review workspace now opens only once 100% of positions are analyzed, ensuring Accuracy %, the complete Evaluation Graph, all 9 flat 2D move badges, **Next Key**, Coach Cards, and **3-Try Rescue** prompts are complete immediately upon mount.
- **Version Bump:** Updated `package.json`, `src/version.ts`, footer version pill, `README.md`, and unit tests to **`v1.2.1`**.

### Removed
- Removed progressive priority-queue streaming (`src/analysis/analysisQueue.ts`, `analyzeGameProgressive`, `buildProgressiveGameReview`, and `"Analyzing this move..."` placeholders) while keeping all v1.2.0 board sharpness, native wheel navigation, Chessground v10.5.0, Play vs. Computer (8 levels), and 3,865 CC0 openings intact.

## [1.2.0] - 2026-12-21

### Added
- **Official `@lichess-org/chessground` v10.5.0 Board (`src/components/ChessgroundBoard.tsx`):** Replaced the custom SVG board with Lichess's official open-source board library (GPL-3.0), featuring crisp `135ms` piece-sliding animations, drag-and-drop and click/tap-to-move, legal move dots, last-move highlights, red king-in-check halo, snapping red/green arrows, pawn promotion picker dialog using the active piece set, gold pulse Try-2 origin hints, and a synced `pointer-events: none` corner grade-badge overlay.
- **Play vs. Computer (`src/components/PlayScreen.tsx`, `src/engine/botLevels.ts`):** Added a full Lichess-style **Play** mode with `White | Random | Black` side selector and **8 difficulty levels**:
  - Levels 1–3 (*Total Beginner*, *Learning*, *Casual*): `depth 1–2` with `MultiPV 3–5` weighted toward forgiving moves plus natural 400–700ms thinking delay.
  - Levels 4–8 (*Rising Beginner* through *Boss Mode*): UCI `Skill Level` `2 / 6 / 11 / 16 / 20` and `depth 4 / 6 / 8 / 10 / 13`.
  - Live opening name from the Lichess CC0 database, move history browsing via board mouse wheel or clickable move list (`Back to live →`), no mid-game eval bars/hints, **`Takeback`** (cancels thinking cleanly or undoes both replies), **`Flip`**, **`Resign`**, **`New Game`**, and 1-click **`Review This Game →`** handoff directly into instant-open Post-Game Review.
- **Instant-Open Progressive Review & Priority Queue (`src/analysis/analysisQueue.ts`, `src/analysis/reviewPipeline.ts`, `src/engine/stockfishWorker.ts`, `src/App.tsx`):**
  - Opens the Review workspace immediately (**0ms** wait) with Chessground board, full SAN move table, and CC0 opening book names ready right away—streaming Stockfish evaluations, move badges, Advantage Bar scores, segmented `EvalGraph` curves, and live Accuracy % updates alongside a non-blocking `Analyzing X / Y...` pill with **Stop**.
  - **Priority Queue Jump:** Clicking or scrolling to an unanalyzed ply jumps `[ply - 1, ply]` to the front of the Stockfish queue while showing an inline `"Analyzing this move..."` card inside `CoachCard` (suppressing incomplete `3-Try Rescue` prompts and arrows until ready).
- **Bundled Lichess CC0 Opening Database (`public/openings/`, `src/data/lichessOpenings.json`, `src/data/openingBook.ts`):** Upgraded from the small starter book to all **3,865 openings** (`a.tsv`–`e.tsv`, **3,864 unique positions**, **CC0 1.0 Public Domain**, ~61 KB gzipped in bundle) with transposition-safe `O(1)` normalized-FEN lookup, ECO code display, TSV parser, contiguous opening-phase `Book` tagging, and fallback book safety net. Works 100% offline with zero runtime network requests.
- **Stockfish 19 Lite WASM Engine (`public/stockfish/stockfish-19-lite-single.{js,wasm}`):** Upgraded primary Web Worker engine from Stockfish 10 to **Stockfish 19 Lite single-threaded NNUE** (~1.8 MB, verified `uciok` / `readyok` / `MultiPV` / `Skill Level` / `depth` in headless Chromium). Runs with **zero `SharedArrayBuffer` / `COOP` / `COEP` headers**, keeping full compatibility with standard static Vercel hosting. Retains Stockfish 10 WASM and pure-JS builds as automatic fallbacks.
- **Zero-Lag Native Wheel Replay, Trackpad & Keyboard Navigation (`src/utils/wheelNavigation.ts`, `src/components/ReviewWorkspace.tsx`, `src/components/PlayScreen.tsx`, `src/components/AppearancePicker.tsx`):**
  - Attached native `passive: false` DOM `wheel` listeners with `overscroll-behavior: contain` and `preventDefault()`/`stopPropagation()` directly to Review & Play board wrappers so scrolling over the board never scrolls the page.
  - Added leading-edge `deltaY` accumulation (`>= 35` trackpad / `>= 50` or `deltaMode !== 0` discrete wheel ticks, `38ms` step guard), precomputed per-ply board states (`precomputeGameBoardStates`), and memoized `EvalGraph` / `MoveList` / `CoachCard` / `AdvantageBar` / `SummaryPanel` components so rapid scrubbing stays smooth.
  - Added `←` / `→` (step), `↑` / `↓` / `Home` / `End` (start/end), `F` (flip board), and `Space` (jump to next key moment) while ignoring inputs/textareas, plus persisted **Show Coordinates** and **Keyboard Hints** toggles inside the Appearance popover.
- **Idle Piece Set SVG Preloading (`src/data/appearance.ts`, `src/App.tsx`):** Silently warms all 72 local FOSS piece SVGs via `requestIdleCallback` ~300ms after initial paint so switching sets in **Theme** has zero flicker.
- **v1.2.0 Unit Test Suite (`src/v120.test.ts`, `src/analysis/grading.test.ts`):** Added tests verifying `1.2.0` version sync, Stockfish 19 Lite asset integrity, Level 1–8 bot selection weights & Skill Level mapping, real `c.tsv` parsing, transposition-safe FEN lookup, contiguous opening-phase `Book` bridging, 9-grade flat 2D palette & `#1f1c18` Inaccuracy contrast, updated `Brilliant` sacrifice & equal-trade rejection checks, single-legal-move `Best` handling, `AnalysisPriorityQueue`, `buildProgressiveGameReview`, `getPiecePreloadUrls`, and `wheelNavigation`.

### Changed
- **9-Grade Flat 2D Classification System (`src/analysis/grading.ts`, `src/components/GradeBadge.tsx`, `src/components/GradeGuide.tsx`, `src/components/ChessgroundBoard.tsx`):** Removed `Forced`, `Excellent`, and `Interesting`/`Tricky` to streamline to 9 clear classifications (*Brilliant* `!!`, *Great* `!`, *Best* `★`, *Good* `✓` absorbing ≤5% drop, *Book*, *Inaccuracy* `?!` using dark charcoal `#1f1c18` ink on `#f7c631`, *Mistake* `?`, *Miss* `×`, *Blunder* `??`) rendered as crisp flat 2D solid circles with centered icons/glyphs (no 3D bevels, shadows, or shine arcs) plus a **Grade Guide** legend popover. Updated **Brilliant** (`!!`) to accept best or nearly best (≤2% drop) sound real/apparent non-pawn sacrifices (`eval_after ≥ -50cp` / ≥45% win chance, `score_before ≤ +600cp` and not already forced mate, rejecting equal 1-for-1 trades), and classified single-legal-move positions as **Best** (`deltaWinPct: 0`).
- **Lichess-Inspired Navigation & 3-Zone Desktop Layout (`src/App.tsx`, `src/components/ReviewWorkspace.tsx`, `src/components/MoveList.tsx`, `src/components/CoachCard.tsx`):**
  - Minimal, flat top bar with **`Play`** and **`Review`** tabs on the left and **`Warm | Direct`** + **`Theme`** Appearance button on the right.
  - Classic **3-zone desktop Review workspace**: Left rail (match card, ECO + opening name, White/Black Accuracy %, clickable Evaluation Graph, and clickable 9-grade badge count grid + Grade Guide), Center (slim vertical Advantage Bar docked to Chessground), and **Right rail** (pinned Coach Card / 3-Try Rescue + full-height scrollable tabular move list + docked playback bar `|<< < > >>|`, Flip, `Next Key` + optional keyboard hints strip).
  - Clean mobile vertical stack (`< 1024px`) with horizontal eval bar, full-width Chessground board, Coach Card, playback bar, and tabbed `Moves | Summary & Graph` panel.
  - Automatic Stockfish worker termination when switching between `Play` and `Review` tabs so two workers never compete for CPU.
- **Home Hero & 3 Sample Games (`src/components/HomeScreen.tsx`, `src/data/sampleGames.ts`):** Displayed clean caption-free **WCC 2026 Game 6** preview (`13... Rxf3!` with `f6 → f3` highlight and `!!` corner badge on `f3`) alongside 3 uniform dark charcoal sample game cards (*Club Rapid: Pins & Forks*, *Coffeehouse Blitz: Missed Mate & Fork*, and *WCC 2026: Gukesh vs. Sindarov*).
- **Warm Charcoal Palette & Semantic Versioning (`src/index.css`, `src/version.ts`, `package.json`):** Refreshed surfaces to a calm Lichess-inspired `#161512` dark palette while keeping all 6 local FOSS piece sets (`cburnett` default) and all 6 CSS board themes, bumped version to **`1.2.0`**, and added footer credits for Stockfish 19 Lite (GPL-3.0), Chessground (GPL-3.0), chess.js, Lichess Openings (CC0), and FOSS pieces.

### Fixed
- **Chessground checkerboard polarity & coordinate contrast (`src/index.css`):** Fixed `conic-gradient` quadrant ordering across all 6 board themes so `a8`/`h1` are light and `a1`/`h8` are dark, aligned left-side rank & bottom file coordinate ink colors across every theme, and centered `cg-container` with `box-shadow` framing so there is no uneven border gutter.
- **Duplicate `You (You)` label & ECO spacing (`src/components/ReviewWorkspace.tsx`, `src/components/PlayScreen.tsx`):** Prevented duplicating `(You)` when player header is already `"You"` and added explicit spacing after ECO codes for clean text/accessibility reading.
- **Mobile top-bar crowding (`src/App.tsx`):** Used a compact `DC++` wordmark on extra-small screens (`< 640px`) and tighter horizontal padding so `Play`, `Review`, `Warm | Direct`, and `Theme` fit cleanly on one row at `390px` with zero pointer interception.
- **Hidden mobile preview board SVG `NaN` console errors (`src/components/ChessgroundBoard.tsx`):** Guarded `autoShapes` via `ResizeObserver` until the board container has non-zero width/height so hidden responsive boards never trigger SVG `<line x1="NaN">` errors.
- **Stockfish 10 pre-NNUE opening bias resolved by Stockfish 19 Lite:** Verified starting position now scores `+0.22` (vs `+0.90` on Stockfish 10), yielding calmer, far more accurate evaluations (`Club Rapid`: White 95%, Black 94%).
- **Appearance drawer polish (`src/components/AppearancePicker.tsx`, `src/data/appearance.ts`, `src/components/ChessgroundBoard.tsx`):** Updated every Piece Set preview card to show all **6 unique piece silhouettes** (`wK`, `bQ`, `wR`, `bB`, `wN`, `bP`) on alternating mini light/dark squares, replaced leftover cool blue-slate colors across the Appearance popover and promotion dialog with the warm espresso-charcoal palette, and refined the **Marble** board swatch/texture with more distinct subtle veining.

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
