import { useCallback, useEffect, useRef, useState } from 'react';
import type { EngineProgress, GameReview, ParsedGame, Side, VoiceMode } from './types';
import { APP_VERSION } from './version';
import {
  loadSavedBoardTheme,
  loadSavedPieceSet,
  saveBoardTheme,
  savePieceSet,
  type BoardThemeId,
  type PieceSetId,
} from './data/appearance';
import { parsePgnGame } from './analysis/pgnParser';
import { buildGameReview } from './analysis/reviewPipeline';
import { DEFAULT_ENGINE_CONFIG, StockfishAnalyzer } from './engine/stockfishWorker';
import { HomeScreen } from './components/HomeScreen';
import { ScanningScreen } from './components/ScanningScreen';
import { ReviewWorkspace } from './components/ReviewWorkspace';
import { AppearancePicker } from './components/AppearancePicker';

type AppView = 'home' | 'scanning' | 'review';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [voice, setVoice] = useState<VoiceMode>('warm');
  const [pieceSet, setPieceSet] = useState<PieceSetId>(() => loadSavedPieceSet());
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>(() => loadSavedBoardTheme());
  const [validationError, setValidationError] = useState<string | null>(null);
  const [progress, setProgress] = useState<EngineProgress>({
    completed: 0,
    total: 0,
    currentMoveLabel: 'Starting Stockfish engine...',
  });
  const [engineError, setEngineError] = useState<string | null>(null);
  const [review, setReview] = useState<GameReview | null>(null);

  const analyzerRef = useRef<StockfishAnalyzer | null>(null);
  const lastJobRef = useRef<{ game: ParsedGame; side: Side } | null>(null);

  const handlePieceSetChange = useCallback((next: PieceSetId) => {
    setPieceSet(next);
    savePieceSet(next);
  }, []);

  const handleBoardThemeChange = useCallback((next: BoardThemeId) => {
    setBoardTheme(next);
    saveBoardTheme(next);
  }, []);

  const cleanupAnalyzer = useCallback(() => {
    if (analyzerRef.current) {
      analyzerRef.current.cancel();
      analyzerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupAnalyzer();
    };
  }, [cleanupAnalyzer]);

  const runAnalysis = useCallback(
    async (game: ParsedGame, side: Side) => {
      cleanupAnalyzer();
      lastJobRef.current = { game, side };
      setEngineError(null);
      setProgress({
        completed: 0,
        total: game.plies.length,
        currentMoveLabel: 'Starting Stockfish engine...',
      });
      setView('scanning');

      const analyzer = new StockfishAnalyzer();
      analyzerRef.current = analyzer;

      try {
        const positionAnalyses = await analyzer.analyzeGame(
          game,
          (p) => setProgress(p),
          DEFAULT_ENGINE_CONFIG
        );
        const computedDepth =
          positionAnalyses.reduce((max, pos) => Math.max(max, pos.depth), 0) ||
          DEFAULT_ENGINE_CONFIG.depth;
        const built = buildGameReview(
          game,
          positionAnalyses,
          side,
          computedDepth,
          analyzer.engineSource
        );
        if (analyzerRef.current === analyzer) {
          analyzer.cancel();
          analyzerRef.current = null;
        }
        setReview(built);
        setView('review');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unexpected engine error';
        if (msg === 'Analysis cancelled') {
          return;
        }
        setEngineError(msg);
      }
    },
    [cleanupAnalyzer]
  );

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

  const handleCancel = useCallback(() => {
    cleanupAnalyzer();
    setEngineError(null);
    setView('home');
  }, [cleanupAnalyzer]);

  const handleRetry = useCallback(() => {
    if (lastJobRef.current) {
      void runAnalysis(lastJobRef.current.game, lastJobRef.current.side);
    } else {
      setView('home');
    }
  }, [runAnalysis]);

  const handleNewGame = useCallback(() => {
    cleanupAnalyzer();
    setReview(null);
    setValidationError(null);
    setEngineError(null);
    setView('home');
  }, [cleanupAnalyzer]);

  return (
    <div
      className="min-h-screen flex flex-col bg-[#121518] text-[#EDEFF2]"
      data-view={view}
    >
      {/* Persistent Top Bar: Logo + Tagline + Appearance Picker + Warm / Direct Voice Toggle */}
      <header className="w-full border-b border-[#20252C] bg-[#121518]/95 sticky top-0 z-50 backdrop-blur-sm">
        <div className="max-w-[1180px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={handleNewGame}
            className="flex items-baseline gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C] rounded"
          >
            <span className="font-display text-base sm:text-xl font-bold tracking-tight text-[#F5F2EB]">
              Double Check{' '}
              <span className="font-mono text-[#D4A24C] font-semibold">++</span>
            </span>
            <span className="hidden md:inline text-xs text-[#8D97A5]">
              Your Post-Game Chess Coach
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <AppearancePicker
              pieceSet={pieceSet}
              boardTheme={boardTheme}
              onChangePieceSet={handlePieceSetChange}
              onChangeBoardTheme={handleBoardThemeChange}
            />

            {/* Live Voice Mode Toggle (updates active Coach Card immediately) */}
            <div
              className="inline-flex items-center p-0.5 rounded-lg bg-[#191D22] border border-[#262C35] shrink-0"
              role="group"
              aria-label="Coaching voice mode"
            >
              <button
                type="button"
                onClick={() => setVoice('warm')}
                aria-pressed={voice === 'warm'}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[30px] ${
                  voice === 'warm'
                    ? 'bg-[#D4A24C] text-[#121518]'
                    : 'text-[#9AA4B2] hover:text-[#EDEFF2]'
                }`}
              >
                Warm
              </button>
              <button
                type="button"
                onClick={() => setVoice('direct')}
                aria-pressed={voice === 'direct'}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[30px] ${
                  voice === 'direct'
                    ? 'bg-[#D4A24C] text-[#121518]'
                    : 'text-[#9AA4B2] hover:text-[#EDEFF2]'
                }`}
              >
                Direct
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {view === 'home' && (
          <HomeScreen
            onSubmitPgn={handleSubmitPgn}
            validationError={validationError}
            onClearError={() => setValidationError(null)}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
          />
        )}

        {view === 'scanning' && (
          <ScanningScreen
            progress={progress}
            error={engineError}
            onCancel={handleCancel}
            onRetry={handleRetry}
          />
        )}

        {view === 'review' && review && (
          <ReviewWorkspace
            review={review}
            voice={voice}
            pieceSet={pieceSet}
            boardTheme={boardTheme}
            onNewGame={handleNewGame}
          />
        )}
      </div>

      {/* Subtle FOSS Attribution Footer with Version Pill */}
      <footer className="w-full border-t border-[#1D2229] mt-8">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7D8796]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span>
              Double Check ++ · All analysis runs locally in your browser. Zero runtime AI APIs.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
            <span
              className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#191D22] border border-[#262C35] text-[#9AA4B2]"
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
                className="text-[#9AA4B2] hover:text-[#EDEFF2] underline underline-offset-2"
              >
                Stockfish (GPL-3.0)
              </a>
              {', '}
              <a
                href="https://github.com/jhlywa/chess.js"
                target="_blank"
                rel="noreferrer"
                className="text-[#9AA4B2] hover:text-[#EDEFF2] underline underline-offset-2"
              >
                chess.js
              </a>
              {' & '}
              <a
                href="https://github.com/lichess-org/lila/tree/master/public/piece"
                target="_blank"
                rel="noreferrer"
                className="text-[#9AA4B2] hover:text-[#EDEFF2] underline underline-offset-2"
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
