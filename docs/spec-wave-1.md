---
title: "Double Check ++ — Technical & Product Spec"
tagline: "Your Post-Game Chess Coach"
phase: "Wave 1 (MVP — Post-Game Review)"
status: "Ready to Build"
deployment: "Vercel (static SPA)"
tags:
  - chess
  - stockfish
  - web-app
  - coaching
  - foss
---

# Double Check ++

We are building **Double Check ++** (*"Your Post-Game Chess Coach"*), a fast, mobile-friendly post-game chess review web app. It translates raw Stockfish analysis into clear, human-understandable, deterministic coaching feedback—inspired by *Take Take Take* and *Learn Chess with Dr. Wolf*, without using any LLM/AI APIs at runtime.

This is a clean, maintainable, deployable web app built for real personal and friends-and-family use first, with architecture solid enough to scale into a public product later. **No hacks, no fragile shortcuts, no external image URLs that break, and zero hallucinated explanations.**

> [!IMPORTANT] Runtime AI Ban
> There must be **ZERO** LLM/AI API calls inside the running application. Every coaching message, grade, and hint is produced strictly by deterministic rules (`chess.js` board state + Stockfish evaluation/PV) mapped to original fill-in-the-blank templates.

---

## Dev Workflow

- Work autonomously and make pragmatic engineering decisions; ask questions only when genuinely blocked.
- Stay strictly within the project workspace—do not rely on external APIs, paid services, or copied third-party source code.
- **Wave discipline:** Build **ONLY Wave 1** features completely and solidly. Do **NOT** implement Wave 2 or Wave 3 features yet—only keep module boundaries clean so they plug in cleanly later.
- **Testing matters:** Put pure chess logic (win-chance math, move grading, accuracy calculation, tactical motif detection, template selection) in pure TypeScript modules decoupled from React UI, and write focused automated unit tests covering:
  - Centipawn → win-chance conversion & forced mate handling
  - Every move-grade boundary (`Brilliant`, `Great`, `Best`, `Excellent`, `Good`, `Book`, `Inaccuracy`, `Mistake`, `Miss`, `Blunder`)
  - Every single tactical/positional motif detector (verified with minimal legal FEN test positions)
  - Priority resolution (e.g., mate threat overrides hanging piece)
- **Built-in Showcase / Test Games:** Include 2 valid, fully verified PGN sample games (validated via `chess.js` so they parse with zero errors) that collectively exercise opening book tags, solid moves, a hanging piece, a fork, a pin, a missed mate, and a castling delay.
- **Self-review before finishing:** Verify TypeScript builds cleanly, unit tests pass, Stockfish Web Worker initializes reliably without `SharedArrayBuffer`, and no console errors occur.
- Maintain a concise `README.md` covering local run instructions, Vercel deployment notes, and FOSS attributions.

---

## Tech Stack

- **Framework:** React + TypeScript + Vite
- **Styling:** Tailwind CSS (mobile-first responsive layout)
- **Chess Logic:** `chess.js` (PGN parsing, legality, SAN, FEN, board queries)
- **Chess Engine:** Lightweight single-threaded WebAssembly build of **Stockfish** running inside a **Web Worker**
  - **MUST NOT** depend on `SharedArrayBuffer` or `COOP`/`COEP` headers so previews and standard Vercel deployments work out of the box.
- **Board Rendering:** Crisp responsive interactive chessboard using **clean inline SVG chess pieces** and an **SVG overlay layer** for arrows and square highlights (zero external image CDNs).
- **Testing:** Lightweight unit test runner (e.g., Vitest) for core pure-TS modules.
- **Deployment Target:** Static frontend build deployable cleanly on **Vercel**.

---

## Basic Architecture

Keep engine execution, deterministic analysis, coaching text, and UI cleanly separated:

```text
src/
  engine/        # Stockfish Web Worker wrapper (UCI queue, depth/time cap, cancellation, error states)
  analysis/      # Win-chance math, grading classifier, accuracy calculator, opening book matcher
  tactics/       # Pure deterministic motif detectors using chess.js + PV + SEE helper
  coach/         # Priority selector + template engine (2 tones + variations + fallback)
  data/          # Compact built-in opening book (~25–30 lines) + 2 verified sample PGNs
  components/    # Board + SVG arrows, Advantage Bar, Eval Graph, Move List, Coach Card, 3-Try UI
  App.tsx        # App shell, Home/Input view, Scanning view, Summary & Review workspace
```

> [!NOTE] Legal & Originality Guardrails
> - Include clear FOSS attribution in a subtle footer: **Stockfish (GPL-3.0)** and **chess.js**.
> - Do **not** copy text, jokes, puzzles, or examples from copyrighted chess books or competing apps.
> - Do **not** clone Chess.com logos, trademark badge art, or proprietary styling. All wording, icons, and colors are original.

---

## Engine & Analysis Pipeline

- **Strength:** Always run Stockfish at **100% full playing strength** during review (no `Skill Level` nerfing).
- **Search config:** `MultiPV = 2`, moderate depth (**depth 12–13**), with a safety cap (~450ms per position) so a typical 40-move game completes in roughly 15–30 seconds.
- **Live scanning state:** Show progress while analyzing (e.g., *"Scanning move 14 of 36... checking for turning points"*), with a cancel button to return home cleanly.
- **Graceful failure:** If the Stockfish worker fails to initialize or load assets, display a clear, actionable status message—never hang silently on a spinner.
- **Win-chance formula:** Convert centipawn score `cp` (from the side-to-move's perspective, normalized consistently to White for graphs) using:
  - `winPct = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)`
  - Map forced mate scores cleanly near `100%` (winning mate) or `0%` (losing mate), prioritizing shorter mates.
- **Opening Book (Wave 1):** Compact built-in table of ~25–30 classic opening lines (Italian, Ruy Lopez, Sicilian, French, Caro-Kann, Queen's Gambit, London, Scotch, King's Indian, Petrov, Scandinavian, etc.) storing opening name + move sequence.

---

## Move Grading & Accuracy

Every move in the game receives a grade badge based on **win-chance loss** (`deltaWinPct`) and deterministic motif checks:

| Grade | Symbol | Trigger / Rule |
| :--- | :---: | :--- |
| **Brilliant** | `!!` | Initial move sacrifices material (negative static exchange) **AND** matches top engine move **AND** remains strong/winning (`>= +200cp` or forced mate). |
| **Great** | `!` | `MultiPV = 2` gap between `PV[0]` and `PV[1]` is `>= 200cp` (or `>= 20%` win swing) **AND** played move matches `PV[0]`. |
| **Best** | `★` | Played move matches Stockfish's top move (`PV[0]`). |
| **Excellent** | `✓` | Win-chance drop `<= 2%`. |
| **Good** | `○` | Win-chance drop `> 2%` and `<= 5%`. |
| **Book** | 📖 | Position/line matches built-in opening book table. |
| **Inaccuracy** | `?!` | Win-chance drop `> 5%` and `<= 10%`. |
| **Mistake** | `?` | Win-chance drop `> 10%` and `<= 20%`. |
| **Miss** | `✗` | Opponent's previous move left a winning tactical/material chance (`>= +150cp` or mate) and the player failed to seize it. |
| **Blunder** | `??` | Win-chance drop `> 20%` **OR** walks into a forced mate. |

- **Accuracy % (0–100%):** Compute separate overall scores for White and Black from average move win-chance retention across non-book moves (rounded cleanly).
- **Summary metrics:** Badge counts per side + clickable tug-of-war evaluation graph across all plies.

---

## Coaching Engine & Rulebook

### Priority Order (Stop at First Match)
1. **Mate threats:** Missed Mate in 1 → Allowed Mate in 1 → Back-Rank Mate Threat
2. **Tactical motifs:** Brilliant Tactical Sacrifice → Discovered Attack/Check → Fork → Pin → Skewer → Removing the Defender
3. **Material swings:** Hanging Piece → Missed Capture
4. **Move quality / Positional habits:** Great/Only Move → Passed Pawn Push → Early Castling Reminder → Repeated Piece in Opening
5. **Fallback:** Honest plain-English summary referencing `{played_move}` and `{best_move}` whenever no specific motif matches.

### Two Voice Modes (Live Header Toggle)
Every template must provide **both** voices. Switching the toggle updates the active card **immediately**. Include **2–3 slight wording variations** for quiet everyday grades (`Best`, `Excellent`, `Good`) rotated deterministically by move number so feedback never feels repetitive.

| Rule / Grade | Deterministic Trigger (Summary) | Warm & Encouraging (Example) | Short & Direct (Example) |
| :--- | :--- | :--- | :--- |
| **Book** | Matches built-in opening table | *"Right from the textbook! **Bc4** opens the classic Italian Game."* | *"Book move: Italian Game."* |
| **Best** | `played_move == PV[0]` | *"Spot on—**Nf3** was the strongest move on the board."* | *"Best move. Keeps maximum pressure."* |
| **Excellent** | Win drop `<= 2%` | *"Really nice choice! Nearly just as strong as the top engine move."* | *"Excellent. Virtually equal to the best move."* |
| **Good** | Win drop `2–5%` | *"Solid move—keeps things steady and playable."* | *"Good move. Minor edge lost."* |
| **Great (`!`)** | Only move gap `>= 200cp` (or `>= 20%` win) | *"What a find! **Qe7** was the only move that saved your position—everything else lost ground."* | *"Only move. **Qe7** holds the game; alternatives lose."* |
| **Brilliant (`!!`)** | Sacrifice (`SEE < 0`) + best move + winning | *"Bold and brilliant! Sacrificing your bishop with **Bxh7+** breaks open the king for a winning attack."* | *"Brilliant sacrifice. **Bxh7+** forces a winning attack."* |
| **Missed Mate in 1** | `score_before == #1`, played move is not mate | *"Checkmate was waiting right there! **Qxf7#** would have ended the game immediately."* | *"Missed mate in 1: **Qxf7#** wins on the spot."* |
| **Allowed Mate in 1** | `score_after == #-1` for opponent | *"Ooh, watch out—that move lets Black finish the game right away with **Qh4#**."* | *"Allows mate in 1 (**Qh4#**)."* |
| **Back-Rank Threat** | `score_after` mate `-1..-3` on rank 1/8, king trapped behind own pawns | *"Keep an eye on your back rank! Your king had no escape behind its pawns, allowing **Re1#**."* | *"Back-rank mate: **Re1#** catches the trapped king."* |
| **Discovered Attack / Check** | Moving piece vacates ray from slider to enemy king/undefended high-value target | *"Clever discovery! Moving your knight to **g6** uncovers a sneaky check from your rook on **e1** aimed straight at the **e8** king."* | *"Discovered check: **Ng6+** opens the **e1** rook onto the **e8** king."* |
| **Fork** | Moving piece attacks `>= 2` enemy targets (undefended, higher value, or king) | *"Sneaky tactic! **Nc7+** forks both the king on **e8** and the rook on **a8** at the same time."* | *"Fork: **Nc7+** attacks **e8** king and **a8** rook."* |
| **Pin** | Slider attacks enemy piece with king or higher-value piece directly behind on ray | *"Nice idea—**Bg5** pins the knight on **f6** to the queen on **d8**. If it moves, the queen falls."* | *"Pin: **Bg5** locks the **f6** knight to the **d8** queen."* |
| **Skewer** | Slider checks king or attacks higher-value piece with valuable target behind on ray | *"Great skewer! **Ra4+** forces the king out of the way so you can snatch the queen on **h4** right behind it."* | *"Skewer: **Ra4+** drives the **e4** king away to win the **h4** queen."* |
| **Removing the Defender** | `PV[0]` captures sole defender; next move in `PV[0]` wins target | *"Smart tactic—**Bxc6** clears away the knight guarding the rook on **e7**, leaving it ready to pick up next."* | *"Removes the defender: **Bxc6** eliminates the guard on the **e7** rook."* |
| **Hanging Piece** | Win drop `>= 20–25%`; opponent reply captures moved/left piece with positive SEE | *"Careful—**Nd5** left your pawn on **e4** undefended, letting Black pick it up with **Nxe4**."* | *"Hangs the **e4** pawn. Black wins it with **Nxe4**."* |
| **Missed Capture** | `best_move` captures positive SEE (`>= 1` pawn) and drop `>= 150cp` | *"So close! You had a chance to win a free knight on **c6** with **Bxc6**."* | *"Missed free knight: **Bxc6** wins material."* |
| **Passed Pawn Push** | Pawn moves with no enemy pawns ahead on same or adjacent files; strong eval | *"Big push! Your pawn on **a6** has no enemy pawns left to block it—it's marching straight toward promotion."* | *"Passed pawn: **a6** advances with no opposing pawns blocking its path."* |
| **Early Castling Reminder** | Moves 6–12, castling legal, `best_move` is `O-O`/`O-O-O`, delayed | *"Getting your king safe early makes everything easier! Castling with **O-O** tucks your king away and brings your rook into the game."* | *"King safety: **O-O** secures the king and activates the rook."* |
| **Repeated Opening Piece** | Move `<= 10`, piece moved before, `>= 2` minor pieces still on home squares | *"Try not to move the same knight twice so early. Bringing out a new piece like **Bc4** gets more of your team into the fight."* | *"Opening habit: avoid moving the same knight twice. Develop with **Bc4**."* |
| **Fallback** | No specific motif triggered | *"Not a big blunder, just gave Black a little more breathing room. **d4** would have grabbed more control of the center."* | *"Inaccuracy. Loses momentum; **d4** was stronger."* |

*(All sample squares/moves above are illustrative placeholders replaced dynamically by real board state values.)*

---

## UI & Interactive Flows

### Aesthetic Direction
- Clean, calm, high-contrast dark charcoal/slate UI paired with warm wooden or slate chessboard squares. Crisp readable badges with distinct accessible colors (avoid copying Chess.com artwork).
- Persistent top bar: **Double Check `++`** logo + tagline + **Warm / Direct** voice toggle.

### 1. Home / Input Screen
- Clean PGN paste box (Chess.com / Lichess compatible).
- Player side selector: **White** or **Black**.
- Primary button: **Review My Game**.
- Two 1-click **Try a Sample Game** buttons.
- Clear validation message if pasted PGN is invalid/empty.

### 2. Review Workspace (Responsive)
- **Desktop:** Side-by-side chessboard (with thin vertical Advantage Bar) + Review/Coach panel.
- **Mobile:** Stacked cleanly (Board on top → Coach Card → Controls → Move List).
- **Summary Header / Tab:** White & Black Accuracy %, badge count grid, clickable tug-of-war evaluation graph.
- **Board Interactions:**
  - Both click-to-move and tap-to-move (great on phones).
  - Flip board button (defaults to selected player's side).
  - SVG arrows: **Red** for played blunder / opponent threat, **Green** for best move, **Gold pulse highlight** for hint origin square.
- **Move List & Controls:**
  - Scrollable full move list showing color-coded grade badges on **every** move; clicking any move jumps straight to it.
  - Buttons: `First`, `Prev`, `Next`, `Last`, and prominent **`Next Key Moment`** (jumps to next `Brilliant`, `Great`, `Miss`, `Inaccuracy`, `Mistake`, or `Blunder`).

### 3. "3-Try Rescue" Flow (`Mistake`, `Blunder`, `Miss` for Selected Player)
When landing on one of the selected player's bad moves (before it has been revealed/solved):
- Hide the green best-move arrow and the full tactical explanation.
- Show prompt card:
  - *Warm:* `"There was a stronger move here! Want to try finding it, or should I show you?"`
  - *Direct:* `"Better move available. Find it yourself or reveal?"`
  - Buttons: **`[Try Finding It Myself]`** | **`[Show Me the Move]`**
- If user chooses **`[Try Finding It Myself]`**:
  - Enable making moves on the board from the position *before* the blunder; reset smoothly on wrong tries.
  - Accept top engine move (or any legal move within `30cp` of `PV[0]`) as **Solved!** → reveal celebratory confirmation, green arrow, and full coaching card.
  - **Fail 1:** *"Not quite — look again at checks, captures, or undefended pieces. (2 tries left)"*
  - **Fail 2:** Highlight **ONLY the origin square** of the best move's piece (gold pulse—do NOT show destination square) + *"Try moving your {piece} on {origin_sq}. (1 try left)"*
  - **Fail 3:** Reveal answer, green arrow, and full coaching card gently.
- Remember revealed/solved state per move while navigating back and forth within the same review session.

### 4. "Show Me Why" Animation
- On any coaching card with a principal variation (`PV`), show a **`Show Me Why`** button.
- Plays 2–4 predicted follow-up moves smoothly on the board (~800ms per move), with a **`Back to Move`** button to return cleanly to the reviewed move position.

---

## Wave 2 & Future Roadmap (Out of Scope for Wave 1)

> [!WARNING] Do NOT Build Yet
> Listed strictly for future architectural awareness so Wave 1 modules stay clean and extensible.

- [ ] **Wave 2 — Play vs. Computer (8 Lichess-style levels):** Preset ladder wired directly into Post-Game Review (Levels 1–3: shallow lookahead + weighted choice from top engine candidates for human-like slips; Levels 4–7: stepped `Skill Level` + depth; Level 8: Max strength).
- [ ] **Wave 2 — Expanded Opening Book:** Swap compact built-in list for a curated open-source **Lichess CC0** opening dataset.
- [ ] **Wave 2 — Tactic & `Brilliant` Tuning:** Benchmark detectors against public-domain **Lichess Puzzles (CC0)** and real user games.
- [ ] **Wave 3 — Optional Live Coach Mode (*Dr. Wolf* style):** Live in-game interruption toggle reusing the already-built coaching engine.

---

## Wave 1 Acceptance Checklist

- [ ] App compiles cleanly and works on desktop and mobile viewports with zero broken images
- [ ] Stockfish single-threaded WASM worker initializes cleanly with no `SharedArrayBuffer` requirement and displays clear progress/error states
- [ ] Both built-in sample PGNs parse cleanly and finish full move-by-move analysis
- [ ] All 10 grades, Accuracy % scores, badge counts, and clickable eval graph render correctly
- [ ] Voice toggle switches immediately between *Warm & Encouraging* and *Short & Direct*
- [ ] 3-Try Rescue enforces ask-first prompt, 3 tries, origin-square-only hint on Try 2, and auto-reveal on Try 3
- [ ] "Show Me Why" animates PV follow-up moves smoothly and resets cleanly
- [ ] Pure-logic unit tests pass for win-chance math, grading thresholds, motif detectors, and priority order
- [ ] Footer credits Stockfish (GPL-3.0) and `chess.js`; `README.md` documents running and deploying to Vercel
