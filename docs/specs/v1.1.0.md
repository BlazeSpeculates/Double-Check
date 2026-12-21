---
title: "Double Check ++ — v1.1.0 Visual Polish, Themes & Grading Fix"
version: "1.1.0"
previous_version: "1.0.0"
status: "Ready to Build"
tags:
  - chess
  - ui-polish
  - semver
  - themes
---

# Double Check ++ — v1.1.0 Release Spec

Upgrade the existing Wave 1 (`v1.0.0`) codebase to **`v1.1.0`**. Preserve all working Wave 1 features (`Stockfish` Web Worker, `Warm/Direct` toggle, `3-Try Rescue`, `Show Me Why`, `Move List`, `Evaluation Graph`, unit tests) while shipping the visual upgrades, versioning setup, and review-quality fixes below.

> [!IMPORTANT] Scope & Legal Discipline
> - Do **NOT** build Wave 2 (`Play vs. Computer`) yet.
> - Use **original clean SVG badge icons** using familiar chess-review colors—do **NOT** copy Chess.com's proprietary SVG files or logo art.
> - Bundle **only** open-source piece sets that are GPL-compatible or permissively licensed (no `CC BY-NC-SA` non-commercial sets in the core bundle yet).
> - Zero runtime LLM/AI API calls.

---

## 1. Semantic Versioning & Changelog

- Update `package.json` `"version"` from current value to **`"1.1.0"`**.
- Add a single source of truth `src/version.ts` exporting `APP_VERSION = "1.1.0"` (or read directly from `package.json` via Vite config) and display a subtle **`v1.1.0`** pill in the app footer next to the FOSS credits.
- Create **`CHANGELOG.md`** following *Keep a Changelog* format:
  - `## [1.1.0] - 2026-12-21` summarizing Added / Changed / Fixed items from this spec.
  - `## [1.0.0] - 2026-12-21` summarizing the initial Wave 1 MVP release.
- Update `README.md` to mention `v1.1.0`, the Appearance picker, and new piece-set license attributions.

---

## 2. Piece Sets & Board Themes (Appearance Picker)

Replace the plain Unicode chess piece glyphs with **crisp vector SVG chess pieces** stored locally in `public/pieces/{set}/` (zero external CDN URLs at runtime, instant offline loading).

### Curated Piece Sets (Bundle 5–6 Clean FOSS Sets)
Default to **`cburnett`**, Lichess's classic crisp vector piece set. Include clean attribution in `README.md` and footer licenses:
1. **`cburnett`** *(Default — GPLv2+, by Colin M.L. Burnett)*
2. **`merida`** *(GPLv2+, classic tournament print style)*
3. **`chessnut`** *(Apache 2.0)*
4. **`spatial`** *(MIT)*
5. **`celtic`** *(MIT)*
6. **`rhosgfx`** *(CC0 / Public Domain)*

> [!NOTE] Piece Asset Loading
> Fetch/vendor valid SVG assets for all 12 pieces (`wK, wQ, wR, wB, wN, wP, bK, bQ, bR, bB, bN, bP`) locally inside `public/pieces/<setName>/` (or bundled React SVG modules). Verify every piece renders crisply with zero missing files or broken images, and provide a clean fallback to `cburnett` if a file fails to load. **Do NOT include** non-commercial sets (`california`, `caliente`, `maestro`, `fresca`, `horsey`) in this bundle so the repo remains clean for future commercial use.

### Board Themes (Bundle 6 Clean Themes)
Default to **`Brown / Wood`**. All implemented cleanly with CSS colors/subtle gradients/textures (no heavy image files):
1. **Brown / Wood** *(Warm classic default — `#f0d9b5` / `#b58863`)*
2. **Green** *(Classic tournament — `#eeeed2` / `#769656`)*
3. **Blue** *(Cool slate-blue — `#dee3e6` / `#8ca2ad`)*
4. **Grey** *(Minimalist monochrome — `#d9d9d9` / `#8c8c8c`)*
5. **Olive** *(Soft muted earth — `#e1ddc4` / `#939472`)*
6. **Marble** *(Subtle CSS marble-grain light/dark tones)*

### Appearance Picker UI
- Add a clean compact **Settings / Appearance icon button** (`Palette` / `Sliders`) in the top bar next to the `Warm / Direct` toggle.
- Opens a sleek popover/drawer showing:
  - Visual mini-swatches for **Piece Set** (previewing king/knight/pawn silhouettes)
  - Visual square-pair swatches for **Board Theme**
  - Persist user choices in `localStorage` so selections stay saved on refresh.

---

## 3. Familiar Move-Grade Icons, Colors & Mobile Arrow Polish

Upgrade all 10 move-grade badges (in the **move list**, **on the board corner**, and **summary count grid**) to **original, crisp circular SVG badges** matching the intuitive color language chess players expect:

| Grade | Symbol / Icon | Color (Hex) |
| :--- | :--- | :--- |
| **Brilliant** | `!!` | `#1baca6` (Teal) |
| **Great** | `!` | `#5c8bb0` (Steel Blue) |
| **Best** | Crisp filled Star (`★`) | `#96bc4b` (Fresh Green) |
| **Excellent** | Crisp Checkmark (`✓`) | `#81b64c` (Lime Green) |
| **Good** | Clean Circle / Thumbs-style dot | `#95b776` (Soft Sage) |
| **Book** | Clean original Open Book SVG | `#a88865` (Warm Tan) |
| **Inaccuracy** | `?!` | `#f7c631` (Amber Yellow — dark crisp text for contrast) |
| **Mistake** | `?` | `#e58f2a` (Orange) |
| **Miss** | Crisp `×` icon | `#ff7769` (Coral Red) |
| **Blunder** | `??` | `#ca3431` (Deep Red) |

### Board Overlay Polish (Desktop & Mobile)
- **Tuck corner badges neatly** into the top-right corner of the destination square (smaller responsive diameter on mobile viewports, with subtle drop shadow & thin ring border) so the badge **never covers the knight or queen's face**.
- **Slim arrow shafts & clean arrowheads** slightly (~15–20% thinner, ~80% opacity, rendered *behind* corner badges and neatly centered between squares) so mobile boards stay uncluttered.
- Keep **Hint origin-square pulse** gold/amber and crystal clear.

---

## 4. Audit & Fix Observed Review / Grading Bugs

Inspect `src/analysis/`, `src/tactics/`, `src/coach/`, and `src/data/` directly and fix the following real issues observed in Wave 1 screenshots:

1. **Audit Harsh Opening Grading (`You vs Maya`: `4. Nc3 ?`, `5. d3 ?!`, `6. Bg5 ?!`, `6... h6 ?!`, `7. Bh4 ?`):**
   - Double-check **evaluation perspective sign** (White-relative vs side-to-move) before computing `deltaWinPct` between `score_before` and `score_after`. Ensure Black and White moves lose win-chance with consistent, correct sign math.
   - Check why `4. Nc3` and `5. d3` in a normal Italian Game (*Giuoco Piano*) lost >5–10% win chance—verify `stockfish.js` v10 isn't getting starved by the `450ms` cap on early moves (consider relaxing time cap slightly or waiting cleanly for `depth 12`, and ensuring `MultiPV` parses the exact line matching `depth` rather than early `depth 1–3` noise!).
   - Expand `src/data/` opening book coverage slightly for common Giuoco Piano / Italian Game / main-line continuations (moves 4–6 like `4. Nc3 Nf6 5. d3`, `4. Bc4 Bc5 5. d3 Nf6`, etc.) so textbook developing moves tag cleanly as **Book**.
2. **Fix Mixed-Message Coaching Copy on Bad Moves (`6. Bg5 ?! Inaccuracy` saying *"Nice idea—Bg5 pins..."*):**
   - Every tactical template (`Pin`, `Fork`, `Skewer`, `Discovered Attack`, `Passed Pawn`, etc.) must check whether `played_move` was graded positively (`Brilliant`, `Great`, `Best`, `Excellent`, `Good`) **or negatively** (`Inaccuracy`, `Mistake`, `Miss`, `Blunder`).
   - When the move is negative, **never** praise it with *"Nice idea—"* or *"Great skewer!"*. Reframe honestly:
     - *Warm example (`Pin` + Inaccuracy):* `"Bg5 tries to pin the knight on f6 to the queen on d8, though {best_move} was stronger here."`
     - *Direct example (`Pin` + Inaccuracy):* `"Pin on f6 knight, but {best_move} was stronger."`
3. **Minor Copy & Formatting Polish:**
   - Rename `"Punishment line:"` dynamically based on grade:
     - On `Mistake` / `Blunder` → **`"Punishment line:"`**
     - On `Miss` → **`"Winning line:"`**
     - On `Inaccuracy` / quiet moves → **`"Engine follow-up:"`**
   - Format castling moves consistently as **`O-O`** / **`O-O-O`** (letter `O`, not digit `0`) in displayed PV lines where appropriate.
   - In `Miss` / `Mate in 1` cards (e.g., `4. Nf3` missing `Qxf7#`), double-check `win chance` sign & text formatting reads clearly (e.g., `"-57% win chance"` or `"drops forced mate"` instead of confusing raw numbers).

---

## Acceptance Checklist for `v1.1.0`

- [ ] `package.json`, `src/version.ts`, footer pill, and `CHANGELOG.md` all reflect **`v1.1.0`** cleanly
- [ ] All 6 piece sets (default **`cburnett`**) and 6 board themes render crisply with zero broken SVG/image URLs and persist via `localStorage`
- [ ] Appearance picker works smoothly on both desktop and mobile viewports
- [ ] All 10 original move-grade badges use the new crisp color palette and tuck cleanly on mobile without hiding pieces
- [ ] `You vs Maya` Italian Game opening moves are graded sensibly (no bogus `?` Mistake on `4. Nc3`), and `6. Bg5` no longer says `"Nice idea—"` while wearing an `Inaccuracy` badge
- [ ] Dynamic PV label (`Punishment line` / `Winning line` / `Engine follow-up`) works across grades
- [ ] All existing + new unit tests pass (`npm run lint`, unit test command, and `npm run build` succeed cleanly)
