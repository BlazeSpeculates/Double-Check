import { useCallback, useEffect, useRef, useState } from 'react';
import type { EngineProgress, GameReview, ParsedGame, Side, VoiceMode } from './types';
import { APP_VERSION } from './version';
import {
  loadSavedBoardTheme,
  loadSavedColorScheme,
  loadSavedPieceSet,
  loadSavedShowCoords,
  loadSavedShowKeyHints,
  preloadPieceSetAssets,
  resolveColorScheme,
  saveBoardTheme,
  saveColorScheme,
  savePieceSet,
  saveShowCoords,
  saveShowKeyHints,
  type BoardThemeId,
  type ColorSchemePreference,
  type PieceSetId,
} from './data/appearance';
import {
  loadSavedSoundSet,
  loadSavedSoundVolume,
  preloadSoundSet,
  previewSoundSet,
  saveSoundSet,
  saveSoundVolume,
  type SoundSetId,
} from './utils/sounds';
import { getGameOpeningMatch } from './data/openingBook';
import {
  buildPgnFromParsedGame,
  createGameId,
  deleteSavedGame,
  formatSavedGameFilename,
  loadActiveTab,
  loadSavedGames,
  saveActiveTab,
  triggerPgnDownload,
  upsertSavedGame,
  type SavedGameRecord,
} from './data/gameStorage';
import { parsePgnGame } from './analysis/pgnParser';
import { buildGameReview } from './analysis/reviewPipeline';
import { DEFAULT_ENGINE_CONFIG, StockfishAnalyzer } from './engine/stockfishWorker';
import { HomeScreen } from './components/HomeScreen';
import { PlayScreen } from './components/PlayScreen';
import { ReviewWorkspace } from './components/ReviewWorkspace';
import { AnalysisProgressScreen } from './components/AnalysisProgressScreen';
import { AppearancePicker } from './components/AppearancePicker';

type AppTab = 'play' | 'review';
type ReviewView = 'home' | 'scanning' | 'workspace';

interface ScanningState {
  game: ParsedGame;
  side: Side;
  openingEco: string | null;
  openingName: string | null;
  returnTo: 'home' | 'play';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => loadActiveTab());
  const [reviewView, setReviewView] = useState<ReviewView>('home');
  const [voice, setVoice] = useState<VoiceMode>('warm');
  const [pieceSet, setPieceSet] = useState<PieceSetId>(() => loadSavedPieceSet());
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>(() => loadSavedBoardTheme());
  const [colorScheme, setColorScheme] = useState<ColorSchemePreference>(() =>
    loadSavedColorScheme()
  );
  const [showCoords, setShowCoords] = useState<boolean>(() => loadSavedShowCoords());
  const [showKeyHints, setShowKeyHints] = useState<boolean>(() => loadSavedShowKeyHints());
  const [soundSet, setSoundSet] = useState<SoundSetId>(() => loadSavedSoundSet());
  const [soundVolume, setSoundVolume] = useState<number>(() => loadSavedSoundVolume());
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>(() => loadSavedGames());
  const [validationError, setValidationError] = useState<string | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [scanningGame, setScanningGame] = useState<ScanningState | null>(null);
  const [scanProgress, setScanProgress] = useState<EngineProgress>({
    completed: 0,
    total: 0,
    currentMoveLabel: 'Preparing Stockfish 19 Lite...',
  });
  const [review, setReview] = useState<GameReview | null>(null);
  const [reviewSessionId, setReviewSessionId] = useState<number>(0);

  const analyzerRef = useRef<StockfishAnalyzer | null>(null);
  const jobIdRef = useRef<number>(0);
  const initialPieceSetRef = useRef<PieceSetId>(pieceSet);

  const handlePieceSetChange = useCallback((next: PieceSetId) => {
    setPieceSet(next);
    savePieceSet(next);
  }, []);

  const handleBoardThemeChange = useCallback((next: BoardThemeId) => {
    setBoardTheme(next);
    saveBoardTheme(next);
  }, []);

  const handleColorSchemeChange = useCallback((next: ColorSchemePreference) => {
    setColorScheme(next);
    saveColorScheme(next);
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = resolveColorScheme(colorScheme, media ? media.matches : true);
      const root = document.documentElement;
      root.classList.toggle('dark', resolved === 'dark');
      root.classList.toggle('light', resolved === 'light');
      root.style.colorScheme = resolved;
    };

    apply();
    if (colorScheme === 'device' && media) {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
    return undefined;
  }, [colorScheme]);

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

  const handleSoundSetChange = useCallback(
    (next: SoundSetId) => {
      setSoundSet(next);
      saveSoundSet(next);
      preloadSoundSet(next);
      previewSoundSet(next, soundVolume);
    },
    [soundVolume]
  );

  const handleSoundVolumeChange = useCallback((next: number) => {
    setSoundVolume(next);
    saveSoundVolume(next);
  }, []);

  useEffect(() => {
    preloadSoundSet(soundSet);
  }, [soundSet]);

  const cleanupAnalyzer = useCallback(() => {
    if (analyzerRef.current) {
      analyzerRef.current.cancel();
      analyzerRef.current = null;
    }
  }, []);

  // Silently preload all 14 local free piece sets (168 tiny SVGs) after initial paint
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
    async (
      game: ParsedGame,
      side: Side,
      returnTo: 'home' | 'play',
      options?: { skipSave?: boolean }
    ) => {
      jobIdRef.current += 1;
      const jobId = jobIdRef.current;

      cleanupAnalyzer();
      setEngineError(null);
      setReview(null);

      const isStandardStart =
        game.initialFen === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      const openingMatch = isStandardStart
        ? getGameOpeningMatch(game.plies.map((p) => p.san))
        : null;

      setScanningGame({
        game,
        side,
        openingEco: openingMatch?.eco ?? null,
        openingName: openingMatch?.name ?? null,
        returnTo,
      });
      setScanProgress({
        completed: 0,
        total: game.plies.length,
        currentMoveLabel: 'Evaluating starting position...',
      });
      setActiveTab('review');
      setReviewView('scanning');

      const analyzer = new StockfishAnalyzer();
      analyzerRef.current = analyzer;

      try {
        const positions = await analyzer.analyzeGame(
          game,
          (progress) => {
            if (jobIdRef.current !== jobId) return;
            setScanProgress(progress);
          },
          DEFAULT_ENGINE_CONFIG
        );
        if (jobIdRef.current !== jobId) return;

        let maxDepth = 0;
        for (const p of positions) {
          if (p.depth > maxDepth) maxDepth = p.depth;
        }
        const computedDepth = maxDepth || DEFAULT_ENGINE_CONFIG.depth;

        const completedReview = buildGameReview(
          game,
          positions,
          side,
          computedDepth,
          analyzer.engineSource
        );

        if (analyzerRef.current === analyzer) {
          analyzer.cancel();
          analyzerRef.current = null;
        }

        if (returnTo === 'home' && !options?.skipSave) {
          const pgn = buildPgnFromParsedGame(game);
          const next = upsertSavedGame({
            id: createGameId('review'),
            createdAt: Date.now(),
            whiteName: game.headers.White || 'White',
            blackName: game.headers.Black || 'Black',
            playerSide: side,
            result: game.result || '*',
            reason: 'Reviewed game',
            moveCount: game.plies.length,
            openingEco: completedReview.openingEco,
            openingName: completedReview.openingName,
            pgn,
            source: 'review',
          });
          setSavedGames(next);
        }

        setReview(completedReview);
        setReviewSessionId((id) => id + 1);
        setScanningGame(null);
        setReviewView('workspace');
      } catch (err) {
        if (jobIdRef.current !== jobId) return;
        const msg = err instanceof Error ? err.message : 'Unexpected engine error';
        if (msg === 'Analysis cancelled') {
          return;
        }
        cleanupAnalyzer();
        setEngineError(msg);
      }
    },
    [cleanupAnalyzer]
  );

  const handleCancelAnalysis = useCallback(() => {
    jobIdRef.current += 1;
    cleanupAnalyzer();
    const target = scanningGame?.returnTo ?? 'home';
    setScanningGame(null);
    setEngineError(null);
    if (target === 'play') {
      setReviewView('home');
      setActiveTab('play');
    } else {
      setReviewView('home');
    }
  }, [cleanupAnalyzer, scanningGame]);

  const handleSubmitPgn = useCallback(
    (rawPgn: string, side: Side, options?: { skipSave?: boolean }) => {
      const parsed = parsePgnGame(rawPgn);
      if (!parsed.ok) {
        setValidationError(parsed.error);
        return;
      }
      setValidationError(null);
      void runAnalysis(parsed.game, side, 'home', options);
    },
    [runAnalysis]
  );

  const handleGameSaved = useCallback((record: SavedGameRecord) => {
    setSavedGames(upsertSavedGame(record));
  }, []);

  const handleReviewSavedGame = useCallback(
    (record: SavedGameRecord) => {
      const parsed = parsePgnGame(record.pgn);
      if (!parsed.ok) {
        setValidationError(parsed.error);
        return;
      }
      setValidationError(null);
      void runAnalysis(parsed.game, record.playerSide, 'home');
    },
    [runAnalysis]
  );

  const handleExportSavedGame = useCallback((record: SavedGameRecord) => {
    triggerPgnDownload(
      record.pgn,
      formatSavedGameFilename(record.whiteName, record.blackName, record.createdAt)
    );
  }, []);

  const handleDeleteSavedGame = useCallback((id: string) => {
    setSavedGames(deleteSavedGame(id));
  }, []);

  const handleSwitchTab = useCallback(
    (tab: AppTab) => {
      if (tab === 'play' && reviewView === 'scanning') {
        jobIdRef.current += 1;
        cleanupAnalyzer();
        setScanningGame(null);
        setEngineError(null);
        setReviewView('home');
      }
      saveActiveTab(tab);
      setActiveTab(tab);
    },
    [cleanupAnalyzer, reviewView]
  );

  const handleRetry = useCallback(() => {
    if (scanningGame) {
      void runAnalysis(scanningGame.game, scanningGame.side, scanningGame.returnTo);
    } else {
      setReviewView('home');
    }
  }, [runAnalysis, scanningGame]);

  const handleNewReview = useCallback(() => {
    jobIdRef.current += 1;
    cleanupAnalyzer();
    setScanningGame(null);
    setReview(null);
    setValidationError(null);
    setEngineError(null);
    saveActiveTab('review');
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
      void runAnalysis(parsed.game, side, 'play');
    },
    [runAnalysis]
  );

  return (
    <div
      className="min-h-screen flex flex-col bg-dc-canvas text-dc-ink"
      data-tab={activeTab}
      data-view={activeTab === 'play' ? 'play' : reviewView}
    >
      {/* Lichess-Inspired Minimal, Flat Top Bar */}
      <header className="w-full border-b border-dc-border-subtle bg-dc-canvas/95 sticky top-0 z-50 backdrop-blur-sm">
        <div className="max-w-[1380px] mx-auto px-2.5 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Wordmark + Primary Tabs (Play | Review) */}
          <div className="flex items-center gap-2 sm:gap-5 min-w-0 shrink">
            <button
              type="button"
              onClick={handleNewReview}
              aria-label="Double Check ++ home"
              className="flex items-baseline gap-1 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a24c] rounded"
            >
              <span className="sm:hidden font-display text-sm font-bold tracking-tight text-dc-ink">
                DC<span className="font-mono text-dc-accent-text font-semibold">++</span>
              </span>
              <span className="hidden sm:inline font-display text-lg font-bold tracking-tight text-dc-ink">
                Double Check{' '}
                <span className="font-mono text-dc-accent-text font-semibold">++</span>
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
                    ? 'text-dc-ink bg-dc-surface-raised'
                    : 'text-dc-ink-muted hover:text-dc-ink hover:bg-dc-surface'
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
                    ? 'text-dc-ink bg-dc-surface-raised'
                    : 'text-dc-ink-muted hover:text-dc-ink hover:bg-dc-surface'
                }`}
              >
                Review
              </button>
            </nav>
          </div>

          {/* Right: Warm | Direct toggle + Appearance Picker */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="inline-flex items-center p-0.5 rounded-lg bg-dc-surface border border-dc-border shrink-0"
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
                    : 'text-dc-ink-muted hover:text-dc-ink'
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
                    : 'text-dc-ink-muted hover:text-dc-ink'
                }`}
              >
                Direct
              </button>
            </div>

            <AppearancePicker
              pieceSet={pieceSet}
              boardTheme={boardTheme}
              colorScheme={colorScheme}
              showCoords={showCoords}
              showKeyHints={showKeyHints}
              soundSet={soundSet}
              soundVolume={soundVolume}
              onChangePieceSet={handlePieceSetChange}
              onChangeBoardTheme={handleBoardThemeChange}
              onChangeColorScheme={handleColorSchemeChange}
              onToggleShowCoords={handleToggleShowCoords}
              onToggleShowKeyHints={handleToggleShowKeyHints}
              onChangeSoundSet={handleSoundSetChange}
              onChangeSoundVolume={handleSoundVolumeChange}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {(activeTab === 'play' ||
          (activeTab === 'review' &&
            reviewView === 'scanning' &&
            scanningGame?.returnTo === 'play')) && (
          <div className={activeTab === 'play' ? 'flex-1 flex flex-col' : 'hidden'}>
            <PlayScreen
              pieceSet={pieceSet}
              boardTheme={boardTheme}
              showCoords={showCoords}
              soundSet={soundSet}
              soundVolume={soundVolume}
              onChangeSoundSet={handleSoundSetChange}
              onReviewGame={handleReviewPlayedGame}
              onGameSaved={handleGameSaved}
            />
          </div>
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
            savedGames={savedGames}
            onReviewSavedGame={handleReviewSavedGame}
            onExportSavedGame={handleExportSavedGame}
            onDeleteSavedGame={handleDeleteSavedGame}
          />
        )}

        {activeTab === 'review' && reviewView === 'scanning' && scanningGame && (
          <AnalysisProgressScreen
            game={scanningGame.game}
            playerSide={scanningGame.side}
            openingEco={scanningGame.openingEco}
            openingName={scanningGame.openingName}
            progress={scanProgress}
            engineError={engineError}
            onCancel={handleCancelAnalysis}
            onRetry={handleRetry}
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
          />
        )}
      </div>

      {/* Subtle FOSS Attribution Footer with Version Pill */}
      <footer className="w-full border-t border-dc-border-subtle mt-6">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-dc-ink-subtle">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span>
              Double Check ++ · Local browser analysis · Zero runtime AI APIs.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
            <span
              className="font-mono text-[11px] px-2 py-0.5 rounded bg-dc-surface border border-dc-border text-dc-ink-muted"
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
                className="text-dc-ink-muted hover:text-dc-ink underline underline-offset-2"
              >
                Stockfish 19 Lite (GPL-3.0)
              </a>
              {', '}
              <a
                href="https://github.com/lichess-org/chessground"
                target="_blank"
                rel="noreferrer"
                className="text-dc-ink-muted hover:text-dc-ink underline underline-offset-2"
              >
                Chessground (GPL-3.0)
              </a>
              {', '}
              <a
                href="https://github.com/jhlywa/chess.js"
                target="_blank"
                rel="noreferrer"
                className="text-dc-ink-muted hover:text-dc-ink underline underline-offset-2"
              >
                chess.js
              </a>
              {', '}
              <a
                href="https://github.com/lichess-org/chess-openings"
                target="_blank"
                rel="noreferrer"
                className="text-dc-ink-muted hover:text-dc-ink underline underline-offset-2"
              >
                Lichess Openings (CC0)
              </a>
              {' & '}
              <a
                href="https://github.com/lichess-org/lila/tree/master/public/piece"
                target="_blank"
                rel="noreferrer"
                className="text-dc-ink-muted hover:text-dc-ink underline underline-offset-2"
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
