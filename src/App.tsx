import { useCallback, useEffect, useRef, useState } from 'react';
import type { EngineProgress, GameReview, ParsedGame, Side, VoiceMode } from './types';
import { parsePgnGame } from './analysis/pgnParser';
import { buildGameReview } from './analysis/reviewPipeline';
import { DEFAULT_ENGINE_CONFIG, StockfishAnalyzer } from './engine/stockfishWorker';
import { HomeScreen } from './components/HomeScreen';
import { ScanningScreen } from './components/ScanningScreen';
import { ReviewWorkspace } from './components/ReviewWorkspace';

type AppView = 'home' | 'scanning' | 'review';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [voice, setVoice] = useState<VoiceMode>('warm');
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
      {/* Persistent Top Bar: Logo + Tagline + Warm / Direct Voice Toggle */}
      <header className="w-full border-b border-[#20252C] bg-[#121518]/95 sticky top-0 z-30 backdrop-blur-sm">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleNewGame}
            className="flex items-baseline gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A24C] rounded"
          >
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F5F2EB]">
              Double Check{' '}
              <span className="font-mono text-[#D4A24C] font-semibold">++</span>
            </span>
            <span className="hidden sm:inline text-xs text-[#8D97A5]">
              Your Post-Game Chess Coach
            </span>
          </button>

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
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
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
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                voice === 'direct'
                  ? 'bg-[#D4A24C] text-[#121518]'
                  : 'text-[#9AA4B2] hover:text-[#EDEFF2]'
              }`}
            >
              Direct
            </button>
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
            onNewGame={handleNewGame}
          />
        )}
      </div>

      {/* Subtle FOSS Attribution Footer */}
      <footer className="w-full border-t border-[#1D2229] mt-8">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7D8796]">
          <span>
            Double Check ++ · All analysis runs locally in your browser. Zero runtime AI APIs.
          </span>
          <span>
            Powered by{' '}
            <a
              href="https://stockfishchess.org/"
              target="_blank"
              rel="noreferrer"
              className="text-[#9AA4B2] hover:text-[#EDEFF2] underline underline-offset-2"
            >
              Stockfish (GPL-3.0)
            </a>{' '}
            and{' '}
            <a
              href="https://github.com/jhlywa/chess.js"
              target="_blank"
              rel="noreferrer"
              className="text-[#9AA4B2] hover:text-[#EDEFF2] underline underline-offset-2"
            >
              chess.js
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
