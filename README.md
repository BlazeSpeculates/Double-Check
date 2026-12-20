# Double Check ++

*Your Post-Game Chess Coach* — Wave 1 (MVP: Post-Game Review)

A fast, mobile-friendly post-game chess review web app that turns raw **Stockfish** analysis into clear, human-readable, deterministic coaching feedback—with **zero LLM/AI API calls** at runtime.

## Features (Wave 1)

- **100% Local Stockfish Web Worker:** Runs single-threaded Stockfish WebAssembly (`stockfish.js` v10.0.2, ~2.2 MB total) inside a Web Worker with an automatic pure-JS fallback. Requires **no `SharedArrayBuffer`**, **no `COOP`/`COEP` headers**, and no backend.
- **10 Move Grades & Accuracy %:** `Brilliant (!!)`, `Great (!)`, `Best (★)`, `Excellent (✓)`, `Good (○)`, `Book`, `Inaccuracy (?!)`, `Mistake (?)`, `Miss (✗)`, and `Blunder (??)`, plus separate White/Black accuracy scores, badge count grid, and clickable evaluation graph.
- **Deterministic Coaching Engine:** Strict priority ordering across mate threats (missed mate in 1, allowed mate in 1, back-rank mate), tactical motifs (brilliant sacrifice, discovered attack, fork, pin, skewer, removing the defender), material swings (hanging piece, missed capture), positional habits (great/only move, passed pawn push, early castling reminder, repeated opening piece), and honest fallback messaging.
- **Live Voice Toggle:** Switch instantly between **Warm & Encouraging** and **Short & Direct** explanations, with 3 deterministic wording variations on everyday quiet moves.
- **3-Try Rescue:** On your own `Mistake`, `Blunder`, or `Miss`, prompts you to find the better move yourself or reveal it. Try 2 highlights *only* the origin square with a gold pulse; Try 3 reveals the answer and full explanation gently.
- **Show Me Why Animation:** Smoothly replays 2–4 predicted follow-up PV moves (~800ms per move) with a **Back to Move** button.
- **Built-in Opening Book & 2 Sample Games:** 29 classic opening lines and 2 verified sample PGNs covering book moves, solid moves, pins, forks, hanging pieces, castling delays, and missed mate in 1.

## Project Structure

```text
public/stockfish/     # Single-threaded Stockfish WASM + pure-JS fallback + GPL-3.0 Copying.txt
src/
  engine/             # Stockfish Web Worker wrapper (UCI queue, MultiPV=2, depth 12, 450ms cap)
  analysis/           # Win-chance math, move grading, accuracy %, PGN parser, review pipeline
  tactics/            # SEE helper + deterministic motif detectors + priority selector
  coach/              # Warm/Direct templates + rotating variations + rescue copy
  data/               # Compact opening book + 2 verified sample PGNs
  components/         # Inline SVG chess pieces/board/arrows, advantage bar, eval graph, coach UI
  App.tsx             # App shell, persistent header, voice toggle, view state machine
```

## Local Development

```bash
npm install
npm run dev
```

Run the pure-logic unit tests (Node built-in test runner via `tsx`):

```bash
npx --yes tsx --test src/analysis/winChance.test.ts src/analysis/grading.test.ts src/tactics/motifs.test.ts src/coach/coachEngine.test.ts src/data/sampleGames.test.ts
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
