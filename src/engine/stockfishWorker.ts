import { Chess } from 'chess.js';
import type {
  EngineConfig,
  EngineProgress,
  EvalScore,
  ParsedGame,
  PositionAnalysis,
  PVLine,
  Side,
} from '../types';
import { normalizeScoreToWhite } from '../analysis/winChance';

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  depth: 12,
  movetimeMs: 1000,
  multipv: 2,
};

/**
 * Selects consistent MultiPV lines from collected depth buckets, preferring
 * the highest depth that produced a full multipv 1 line and aligning secondary
 * lines to the same depth whenever available (avoiding shallow depth 1-3 noise).
 */
export function selectConsistentMultiPvLines(
  byDepth: Map<number, Map<number, PVLine>>,
  expectedMultiPv: number
): { lines: PVLine[]; depth: number } {
  const depths = Array.from(byDepth.keys()).sort((a, b) => b - a);
  if (depths.length === 0) return { lines: [], depth: 0 };

  // Prefer the deepest depth that completed all requested MultiPV lines cleanly
  for (const d of depths) {
    const bucket = byDepth.get(d);
    if (bucket && bucket.has(1) && bucket.size >= Math.min(expectedMultiPv, 2)) {
      const lines = Array.from(bucket.values()).sort((a, b) => a.multipv - b.multipv);
      return { lines, depth: d };
    }
  }

  // Otherwise take the deepest bucket that has multipv 1, supplementing pv2 from the latest completed depth
  const bestDepth = depths.find((d) => byDepth.get(d)?.has(1)) ?? depths[0];
  const merged = new Map<number, PVLine>();
  const topBucket = byDepth.get(bestDepth);
  if (topBucket) {
    for (const [k, v] of topBucket.entries()) merged.set(k, v);
  }
  for (const d of depths) {
    const bucket = byDepth.get(d);
    if (!bucket) continue;
    for (const [k, v] of bucket.entries()) {
      if (!merged.has(k)) merged.set(k, v);
    }
  }
  const lines = Array.from(merged.values()).sort((a, b) => a.multipv - b.multipv);
  return { lines, depth: bestDepth };
}

interface ParsedInfoLine {
  depth: number;
  multipv: number;
  score: EvalScore;
  uciMoves: string[];
}

/**
 * Parses a single UCI `info ...` line from Stockfish.
 * Skips upperbound/lowerbound aspiration lines so scores stay stable and accurate.
 */
export function parseUciInfoLine(line: string, sideToMove: Side): ParsedInfoLine | null {
  if (!line.startsWith('info ')) return null;
  if (!line.includes(' score ') || !line.includes(' pv ')) return null;
  if (line.includes(' upperbound ') || line.includes(' lowerbound ')) return null;

  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
  const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
  const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
  const pvMatch = line.match(/\bpv\s+(.+)$/);

  if (!pvMatch) return null;

  let rawScore: EvalScore | null = null;
  if (mateMatch) {
    rawScore = { mate: parseInt(mateMatch[1], 10) };
  } else if (cpMatch) {
    rawScore = { cp: parseInt(cpMatch[1], 10) };
  }
  if (!rawScore) return null;

  const uciMoves = pvMatch[1]
    .trim()
    .split(/\s+/)
    .filter((tok) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(tok));
  if (uciMoves.length === 0) return null;

  return {
    depth: depthMatch ? parseInt(depthMatch[1], 10) : 0,
    multipv: multipvMatch ? parseInt(multipvMatch[1], 10) : 1,
    score: normalizeScoreToWhite(rawScore, sideToMove),
    uciMoves,
  };
}

/**
 * Wraps the single-threaded Stockfish Web Worker (zero SharedArrayBuffer / COOP / COEP needed).
 * Tries `/stockfish/stockfish.wasm.js` first, then falls back cleanly to `/stockfish/stockfish.js`.
 */
export class StockfishAnalyzer {
  private worker: Worker | null = null;
  private source: 'stockfish-wasm' | 'stockfish-js' = 'stockfish-wasm';
  private cancelled = false;
  private currentListener: ((line: string) => void) | null = null;

  get engineSource(): 'stockfish-wasm' | 'stockfish-js' {
    return this.source;
  }

  private async trySpawnWorker(
    scriptUrl: string,
    sourceLabel: 'stockfish-wasm' | 'stockfish-js',
    config: EngineConfig
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let worker: Worker;

      try {
        worker = new Worker(scriptUrl);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to construct Web Worker'));
        return;
      }

      const timeoutId = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          worker.terminate();
          reject(new Error(`Timed out initializing ${sourceLabel}`));
        }
      }, 9000);

      const handleMessage = (event: MessageEvent) => {
        const text = typeof event.data === 'string' ? event.data : String(event.data ?? '');
        if (this.currentListener) {
          this.currentListener(text);
        }
        if (!settled && text.includes('uciok')) {
          worker.postMessage(`setoption name MultiPV value ${config.multipv}`);
          worker.postMessage('setoption name Hash value 32');
          worker.postMessage('isready');
        } else if (!settled && text.includes('readyok')) {
          settled = true;
          window.clearTimeout(timeoutId);
          this.worker = worker;
          this.source = sourceLabel;
          resolve();
        }
      };

      const handleError = (event: ErrorEvent) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeoutId);
          worker.terminate();
          reject(new Error(event.message || `Worker failed to load ${scriptUrl}`));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.addEventListener('error', handleError);
      worker.postMessage('uci');
    });
  }

  async init(config: EngineConfig = DEFAULT_ENGINE_CONFIG): Promise<void> {
    if (this.worker) return;
    if (typeof Worker === 'undefined') {
      throw new Error(
        'Your browser does not support Web Workers, which are required to run Stockfish locally.'
      );
    }

    const canUseWasm = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
    if (canUseWasm) {
      try {
        await this.trySpawnWorker('/stockfish/stockfish.wasm.js', 'stockfish-wasm', config);
        return;
      } catch {
        // Gracefully fall back to pure-JS single-threaded Stockfish build
      }
    }

    try {
      await this.trySpawnWorker('/stockfish/stockfish.js', 'stockfish-js', config);
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'unknown worker error';
      throw new Error(
        `Could not start the Stockfish engine (${detail}). Make sure /stockfish/stockfish.wasm.js and stockfish.wasm are served correctly and reload the page.`
      );
    }
  }

  /**
   * Analyzes a single FEN position at full strength with depth + movetime cap.
   */
  async analyzePosition(
    fen: string,
    config: EngineConfig = DEFAULT_ENGINE_CONFIG
  ): Promise<PositionAnalysis> {
    if (this.cancelled) {
      throw new Error('Analysis cancelled');
    }

    // Handle terminal positions (checkmate / stalemate / draw) immediately without calling engine
    const board = new Chess(fen);
    const sideToMove = board.turn() as Side;
    if (board.isCheckmate()) {
      return {
        fen,
        lines: [{ multipv: 1, score: { mate: 0 }, depth: 0, uciMoves: [] }],
        depth: 0,
        bestMoveUci: null,
      };
    }
    if (board.isStalemate() || board.isDraw()) {
      return {
        fen,
        lines: [{ multipv: 1, score: { cp: 0 }, depth: 0, uciMoves: [] }],
        depth: 0,
        bestMoveUci: null,
      };
    }

    if (!this.worker) {
      await this.init(config);
    }
    const worker = this.worker;
    if (!worker) throw new Error('Stockfish worker is unavailable');

    return new Promise((resolve, reject) => {
      const byDepth = new Map<number, Map<number, PVLine>>();
      let bestDepth = 0;
      let finished = false;

      // Hard safety guard so a weird position can never hang the review
      const safetyTimer = window.setTimeout(() => {
        if (!finished) {
          worker.postMessage('stop');
        }
      }, config.movetimeMs + 3000);

      this.currentListener = (line: string) => {
        if (finished) return;
        if (this.cancelled) {
          finished = true;
          window.clearTimeout(safetyTimer);
          this.currentListener = null;
          reject(new Error('Analysis cancelled'));
          return;
        }

        if (line.startsWith('info ')) {
          const parsed = parseUciInfoLine(line, sideToMove);
          if (parsed && parsed.depth >= 1) {
            let bucket = byDepth.get(parsed.depth);
            if (!bucket) {
              bucket = new Map<number, PVLine>();
              byDepth.set(parsed.depth, bucket);
            }
            bucket.set(parsed.multipv, {
              multipv: parsed.multipv,
              score: parsed.score,
              depth: parsed.depth,
              uciMoves: parsed.uciMoves,
            });
            if (parsed.depth > bestDepth) bestDepth = parsed.depth;
          }
        } else if (line.startsWith('bestmove ')) {
          finished = true;
          window.clearTimeout(safetyTimer);
          this.currentListener = null;

          const parts = line.trim().split(/\s+/);
          const rawBest = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
          const selected = selectConsistentMultiPvLines(byDepth, config.multipv);
          const lines = selected.lines;
          const finalDepth = selected.depth || bestDepth;

          // If Stockfish finished super fast without emitting a full MultiPV line, synthesize a fallback entry
          if (lines.length === 0 && rawBest) {
            lines.push({
              multipv: 1,
              score: { cp: 0 },
              depth: finalDepth,
              uciMoves: [rawBest],
            });
          }

          resolve({
            fen,
            lines,
            depth: finalDepth,
            bestMoveUci: rawBest ?? lines[0]?.uciMoves[0] ?? null,
          });
        }
      };

      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${config.depth} movetime ${config.movetimeMs}`);
    });
  }

  /**
   * Analyzes every position of a parsed game sequentially (initial FEN + each ply's resulting FEN).
   */
  async analyzeGame(
    game: ParsedGame,
    onProgress: (progress: EngineProgress) => void,
    config: EngineConfig = DEFAULT_ENGINE_CONFIG
  ): Promise<PositionAnalysis[]> {
    this.cancelled = false;
    await this.init(config);
    if (this.cancelled) throw new Error('Analysis cancelled');

    if (this.worker) {
      this.worker.postMessage('ucinewgame');
      await new Promise<void>((resolve) => {
        const w = this.worker;
        if (!w) {
          resolve();
          return;
        }
        const onReady = (e: MessageEvent) => {
          const text = typeof e.data === 'string' ? e.data : String(e.data ?? '');
          if (text.includes('readyok')) {
            w.removeEventListener('message', onReady);
            resolve();
          }
        };
        w.addEventListener('message', onReady);
        w.postMessage('isready');
      });
    }

    const totalPlies = game.plies.length;
    const totalPositions = totalPlies + 1;
    const results: PositionAnalysis[] = [];

    // Position 0: initial position
    onProgress({
      completed: 0,
      total: totalPlies,
      currentMoveLabel: 'Evaluating starting position...',
    });
    results.push(await this.analyzePosition(game.initialFen, config));

    // Positions 1..N: after each move
    for (let i = 0; i < totalPlies; i++) {
      if (this.cancelled) throw new Error('Analysis cancelled');
      const ply = game.plies[i];
      const prefix = ply.side === 'w' ? `${ply.moveNumber}.` : `${ply.moveNumber}...`;
      onProgress({
        completed: i + 1,
        total: totalPlies,
        currentMoveLabel: `Scanning move ${i + 1} of ${totalPlies} (${prefix} ${ply.san})... checking for turning points`,
      });
      results.push(await this.analyzePosition(ply.fenAfter, config));
    }

    // Ensure progress finishes at 100%
    if (results.length === totalPositions) {
      onProgress({
        completed: totalPlies,
        total: totalPlies,
        currentMoveLabel: 'Building your coaching report...',
      });
    }

    return results;
  }

  cancel(): void {
    this.cancelled = true;
    this.currentListener = null;
    if (this.worker) {
      try {
        this.worker.postMessage('stop');
        this.worker.terminate();
      } catch {
        // Ignore termination errors
      }
      this.worker = null;
    }
  }
}
