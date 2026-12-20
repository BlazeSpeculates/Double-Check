import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameReview, ParsedGame, PositionAnalysis, Side, VoiceMode } from './types';
import { APP_VERSION } from './version';
import {
  loadSavedBoardTheme,
  loadSavedPieceSet,
  loadSavedShowCoords,
  loadSavedShowKeyHints,
  preloadPieceSetAssets,
  saveBoardTheme,
  savePieceSet,
  saveShowCoords,
  saveShowKeyHints,
  type BoardThemeId,
  type PieceSetId,
} from './data/appearance';
import { parsePgnGame } from './analysis/pgnParser';
import { buildProgressiveGameReview } from './analysis/reviewPipeline';
import { AnalysisPriorityQueue } from './analysis/analysisQueue';
import { DEFAULT_ENGINE_CONFIG, StockfishAnalyzer } from './engine/stockfishWorker';
import { HomeScreen } from './components/HomeScreen';
import { PlayScreen } from './components/PlayScreen';
import { ReviewWorkspace } from './components/ReviewWorkspace';
import { AppearancePicker } from './components/AppearancePicker';

type AppTab = 'play' | 'review';
type ReviewView = 'home' | 'workspace';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('review');
  const [reviewView, setReviewView] = useState<ReviewView>('home');
  const [voice, setVoice] = useState<VoiceMode>('warm');
  const [pieceSet, setPieceSet] = useState<PieceSetId>(() => loadSavedPieceSet());
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>(() => loadSavedBoardTheme());
  const [showCoords, setShowCoords] = useState<boolean>(() => loadSavedShowCoords());
  const [showKeyHints, setShowKeyHints] = useState<boolean>(() => loadSavedShowKeyHints());
  const [validationError, setValidationError] = useState<string | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [review, setReview] = useState<GameReview | null>(null);
  const [reviewSessionId, setReviewSessionId] = useState<number>(0);

  const analyzerRef = useRef<StockfishAnalyzer | null>(null);
  const activeQueueRef = useRef<AnalysisPriorityQueue | null>(null);
  const jobIdRef = useRef<number>(0);
  const lastJobRef = useRef<{ game: ParsedGame; side: Side } | null>(null);
  const initialPieceSetRef = useRef<PieceSetId>(pieceSet);

  const handlePieceSetChange = useCallback((next: PieceSetId) => {
    setPieceSet(next);
    savePieceSet(next);
  }, []);

  const handleBoardThemeChange = useCallback((next: BoardThemeId) => {
    setBoardTheme(next);
    saveBoardTheme(next);
  }, []);

  const handleToggleShowCoords = useCallback(() => {
    setShowCoords((prev) => {
      const next = !prev;
      saveShowCoords(next);
      return next;
    });
  }, []);

  const handleToggleShowKeyHints = useCallback(() => {
    setShowKeyHints((prev) => {
      const next = !prev;
      saveShowKeyHints(next);
      return next;
    });
  }, []);

  const cleanupAnalyzer = useCallback(() => {
    if (analyzerRef.current) {
      analyzerRef.current.cancel();
      analyzerRef.current = null;
    }
  }, []);

  // Silently preload all 6 local FOSS piece sets (~72 tiny SVGs) after initial paint
  useEffect(() => {
    let idleId: number | null = null;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const timerId = window.setTimeout(() => {
      const runPreload = () => {
        preloadPieceSetAssets(initialPieceSetRef.current);
      };
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(runPreload, { timeout: 1500 });
      } else {
        runPreload();
      }
    }, 300);

    return () => {
      window.clearTimeout(timerId);
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      jobIdRef.current += 1;
      cleanupAnalyzer();
    };
  }, [cleanupAnalyzer]);

  const runAnalysis = useCallback(
    async (game: ParsedGame, side: Side) => {
      jobIdRef.current += 1;
      const jobId = jobIdRef.current;

      cleanupAnalyzer();
      lastJobRef.current = { game, side };
      setEngineError(null);

      const queue = new AnalysisPriorityQueue(game.plies.length);
      activeQueueRef.current = queue;
      const positions: Array<PositionAnalysis | null> = new Array<PositionAnalysis | null>(
        game.plies.length + 1
      ).fill(null);

      // Open Review workspace immediately (0ms wait) with board, moves, and CC0 openings ready
      const initialReview = buildProgressiveGameReview(
        game,
        positions,
        side,
        DEFAULT_ENGINE_CONFIG.depth,
        'stockfish-19-lite',
        true
      );
      setReview(initialReview);
      setReviewSessionId((id) => id + 1);
      setActiveTab('review');
      setReviewView('workspace');

      const analyzer = new StockfishAnalyzer();
      analyzerRef.current = analyzer;

      try {
        await analyzer.analyzeGameProgressive(
          game,
          queue,
          (posIndex, analysis) => {
            if (jobIdRef.current !== jobId) return;
            positions[posIndex] = analysis;

            let maxDepth = 0;
            for (const p of positions) {
              if (p && p.depth > maxDepth) maxDepth = p.depth;
            }
            const computedDepth = maxDepth || DEFAULT_ENGINE_CONFIG.depth;
            const isDone = queue.isAllDone();

            setReview(
              buildProgressiveGameReview(
                game,
                positions,
                side,
                computedDepth,
                analyzer.engineSource,
                !isDone
              )
            );

            if (isDone && analyzerRef.current === analyzer) {
              analyzer.cancel();
              analyzerRef.current = null;
              activeQueueRef.current = null;
            }
          },
          DEFAULT_ENGINE_CONFIG
        );
      } catch (err) {
        if (jobIdRef.current !== jobId) return;
        const msg = err instanceof Error ? err.message : 'Unexpected engine error';
        if (msg === 'Analysis cancelled') {
          return;
        }
        cleanupAnalyzer();
        activeQueueRef.current = null;
        setEngineError(msg);
        setReview((prev) => (prev ? { ...prev, isAnalyzing: false } : prev));
      }
    },
    [cleanupAnalyzer]
  );

  const handlePrioritizePly = useCallback((ply: number) => {
    activeQueueRef.current?.prioritizePly(ply);
  }, []);

  const handleStopAnalysis = useCallback(() => {
    jobIdRef.current += 1;
    cleanupAnalyzer();
    activeQueueRef.current = null;
    setReview((prev) => (prev ? { ...prev, isAnalyzing: false } : prev));
  }, [cleanupAnalyzer]);

  const handleSubmitPgn = useCallback(
    (rawPgn: string, side: Side) => {
      const parsed = parsePgnGame(rawPgn);
      if (!parsed.ok) {
        setValidationError(parsed.error);
        return;
      }
      setValidationError(null);
      void runAnalysis(parsed.game, side);
    },
    [runAnalysis]
  );

  const handleSwitchTab = useCallback(
    (tab: AppTab) => {
      if (tab === 'play') {
        // Cancel any active review analysis so two Stockfish workers never compete
        jobIdRef.current += 1;
        cleanupAnalyzer();
        activeQueueRef.current = null;
        setReview((prev) => (prev && prev.isAnalyzing ? { ...prev, isAnalyzing: false } : prev));
      }
      setActiveTab(tab);
    },
    [cleanupAnalyzer]
  );

  const handleRetry = useCallback(() => {
    if (lastJobRef.current) {
      void runAnalysis(lastJobRef.current.game, lastJobRef.current.side);
    } else {
      setReviewView('home');
    }
  }, [runAnalysis]);

  const handleNewReview = useCallback(() => {
    jobIdRef.current += 1;
    cleanupAnalyzer();
    activeQueueRef.current = null;
    setReview(null);
    setValidationError(null);
    setEngineError(null);
    setActiveTab('review');
    setReviewView('home');
  }, [cleanupAnalyzer]);

  const handleReviewPlayedGame = useCallback(
    (pgn: string, side: Side) => {
      const parsed = parsePgnGame(pgn);
      if (!parsed.ok) {
        setActiveTab('review');
        setReviewView('home');
        setValidationError(parsed.error);
        return;
      }
      setValidationError(null);
      void runAnalysis(parsed.game, side);
    },
    [runAnalysis]
  );

  return (
    <div
      className="min-h-screen flex flex-col bg-[#161512] text-[#edeae3]"
      data-tab={activeTab}
      data-view={activeTab === 'play' ? 'play' : reviewView}
    >
      {/* Lichess-Inspired Minimal, Flat Top Bar */}
      <header className="w-full border-b border-[#2a2722] bg-[#161512]/95 sticky top-0 z-50 backdrop-blur-sm">
        <div className="max-w-[1380px] mx-auto px-2.5 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Wordmark + Primary Tabs (Play | Review) */}
          <div className="flex items-center gap-2 sm:gap-5 min-w-0 shrink">
            <button
              type="button"
              onClick={handleNewReview}
              aria-label="Double Check ++ home"
              className="flex items-baseline gap-1 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a24c] rounded"
            >
              <span className="sm:hidden font-display text-sm font-bold tracking-tight text-[#f5f2eb]">
                DC<span className="font-mono text-[#d4a24c] font-semibold">++</span>
              </span>
              <span className="hidden sm:inline font-display text-lg font-bold tracking-tight text-[#f5f2eb]">
                Double Check{' '}
                <span className="font-mono text-[#d4a24c] font-semibold">++</span>
              </span>
            </button>

            <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Primary navigation">
              <button
                type="button"
                onClick={() => handleSwitchTab('play')}
                aria-current={activeTab === 'play' ? 'page' : undefined}
                data-testid="nav-play"
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'play'
                    ? 'text-[#f5f2eb] bg-[#2a2722]'
                    : 'text-[#9e998f] hover:text-[#f5f2eb] hover:bg-[#22201c]'
                }`}
              >
                Play
              </button>
              <button
                type="button"
                onClick={() => handleSwitchTab('review')}
                aria-current={activeTab === 'review' ? 'page' : undefined}
                data-testid="nav-review"
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'review'
                    ? 'text-[#f5f2eb] bg-[#2a2722]'
                    : 'text-[#9e998f] hover:text-[#f5f2eb] hover:bg-[#22201c]'
                }`}
              >
                Review
              </button>
            </nav>
          </div>

          {/* Right: Warm | Direct toggle + Appearance Picker */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="inline-flex items-center p-0.5 rounded-lg bg-[#23211d] border border-[#312e29] shrink-0"
              role="group"
              aria-label="Coaching voice mode"
            >
              <button
                type="button"
                onClick={() => setVoice('warm')}
                aria-pressed={voice === 'warm'}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap min-h-[28px] ${
                  voice === 'warm'
                    ? 'bg-[#d4a24c] text-[#161512]'
                    : 'text-[#9e998f] hover:text-[#f5f2eb]'
                }`}
              >
                Warm
              </button>
              <button
                type="button"
                onClick={() => setVoice('direct')}
                aria-pressed={voice === 'direct'}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap min-h-[28px] ${
                  voice === 'direct'
                    ? 'bg-[#d4a24c] text-[#161512]'
                    : 'text-[#9e998f] hover:text-[#f5f2eb]'
                }`}
              >
                Direct
              </button>
            </div>

            <AppearancePicker
              pieceSet={pieceSet}
              boardTheme={boardTheme}
              showCoords={showCoords}
              showKeyHints={showKeyHints}
              onChangePieceSet={handlePieceSetChange}
              onChangeBoardTheme={handleBoardThemeChange}
              onToggleShowCoords={handleToggleShowCoords}
              onToggleShowKeyHints={handleToggleShowKeyHints}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {activeTab === 'play' && (
          <PlayScreen
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            showCoords={showCoords}
            onReviewGame={handleReviewPlayedGame}
          />
        )}

        {activeTab === 'review' && reviewView === 'home' && (
          <HomeScreen
            onSubmitPgn={handleSubmitPgn}
            onGoToPlay={() => handleSwitchTab('play')}
            validationError={validationError}
            onClearError={() => setValidationError(null)}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            showCoords={showCoords}
          />
        )}

        {activeTab === 'review' && reviewView === 'workspace' && review && (
          <ReviewWorkspace
            key={reviewSessionId}
            review={review}
            voice={voice}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            showCoords={showCoords}
            showKeyHints={showKeyHints}
            onNewGame={handleNewReview}
            onPrioritizePly={handlePrioritizePly}
            onStopAnalysis={handleStopAnalysis}
            engineError={engineError}
            onRetryAnalysis={handleRetry}
          />
        )}
      </div>

      {/* Subtle FOSS Attribution Footer with Version Pill */}
      <footer className="w-full border-t border-[#24221e] mt-6">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#837e75]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span>
              Double Check ++ · Local browser analysis · Zero runtime AI APIs.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
            <span
              className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#23211d] border border-[#312e29] text-[#b9b4aa]"
              data-testid="app-version"
            >
              v{APP_VERSION}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <a
                href="https://stockfishchess.org/"
                target="_blank"
                rel="noreferrer"
                className="text-[#a8a399] hover:text-[#f5f2eb] underline underline-offset-2"
              >
                Stockfish 19 Lite (GPL-3.0)
              </a>
              {', '}
              <a
                href="https://github.com/lichess-org/chessground"
                target="_blank"
                rel="noreferrer"
                className="text-[#a8a399] hover:text-[#f5f2eb] underline underline-offset-2"
              >
                Chessground (GPL-3.0)
              </a>
              {', '}
              <a
                href="https://github.com/jhlywa/chess.js"
                target="_blank"
                rel="noreferrer"
                className="text-[#a8a399] hover:text-[#f5f2eb] underline underline-offset-2"
              >
                chess.js
              </a>
              {', '}
              <a
                href="https://github.com/lichess-org/chess-openings"
                target="_blank"
                rel="noreferrer"
                className="text-[#a8a399] hover:text-[#f5f2eb] underline underline-offset-2"
              >
                Lichess Openings (CC0)
              </a>
              {' & '}
              <a
                href="https://github.com/lichess-org/lila/tree/master/public/piece"
                target="_blank"
                rel="noreferrer"
                className="text-[#a8a399] hover:text-[#f5f2eb] underline underline-offset-2"
              >
                FOSS pieces
              </a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
