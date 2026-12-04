import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Timer, RotateCcw, Trophy, Sparkles } from 'lucide-react';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function MatchMode({ deckId, deckTitle, cards, onExit }) {
  const [tiles, setTiles] = useState([]);
  const [selected, setSelected] = useState([]);
  const [matchedIds, setMatchedIds] = useState(new Set());
  const [wrongPair, setWrongPair] = useState([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [bestTime, setBestTime] = useState(() => {
    const saved = localStorage.getItem(`vocabmaster_best_match_${deckId}`);
    return saved ? Number(saved) : null;
  });

  const startNewGame = useCallback(() => {
    const chosen = shuffleArray(cards).slice(0, 6);
    const createdTiles = [];
    chosen.forEach((card) => {
      createdTiles.push({
        uid: `term-${card.id}`,
        cardId: card.id,
        type: 'term',
        text: card.term,
      });
      createdTiles.push({
        uid: `def-${card.id}`,
        cardId: card.id,
        type: 'def',
        text: card.definition,
      });
    });

    setTiles(shuffleArray(createdTiles));
    setSelected([]);
    setMatchedIds(new Set());
    setWrongPair([]);
    setElapsedMs(0);
    setMistakes(0);
    setIsFinished(false);
    setIsRunning(true);
  }, [cards]);

  useEffect(() => {
    startNewGame();
  }, [startNewGame]);

  useEffect(() => {
    if (!isRunning || isFinished) return undefined;
    const start = Date.now() - elapsedMs;
    const timer = setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    return () => clearInterval(timer);
  }, [isRunning, isFinished]);

  const handleTileClick = (tile) => {
    if (matchedIds.has(tile.cardId) || wrongPair.length > 0) return;
    if (selected.some((s) => s.uid === tile.uid)) {
      setSelected([]);
      return;
    }

    const nextSelected = [...selected, tile];
    setSelected(nextSelected);

    if (nextSelected.length === 2) {
      const [first, second] = nextSelected;
      if (first.cardId === second.cardId && first.type !== second.type) {
        const nextMatched = new Set(matchedIds);
        nextMatched.add(first.cardId);
        setMatchedIds(nextMatched);
        setSelected([]);

        if (nextMatched.size === tiles.length / 2) {
          setIsRunning(false);
          setIsFinished(true);
          const finalSec = elapsedMs / 1000;
          if (!bestTime || finalSec < bestTime) {
            setBestTime(finalSec);
            localStorage.setItem(`vocabmaster_best_match_${deckId}`, String(finalSec));
          }
        }
      } else {
        setMistakes((m) => m + 1);
        setWrongPair([first.uid, second.uid]);
        setTimeout(() => {
          setWrongPair([]);
          setSelected([]);
        }, 550);
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-600 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Thoát
        </button>

        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Ghép thẻ (Match)
          </p>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{deckTitle}</h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white">
            <Timer className="w-4 h-4 text-amber-500" />
            {(elapsedMs / 1000).toFixed(1)}s
          </div>
          <button
            onClick={startNewGame}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Chơi ván mới"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isFinished ? (
        <div className="max-w-lg mx-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-5 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center mx-auto">
            <Trophy className="w-9 h-9" />
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Hoàn thành xuất sắc!
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Thời gian của bạn:{' '}
              <strong className="text-amber-600 dark:text-amber-400 font-mono">
                {(elapsedMs / 1000).toFixed(1)} giây
              </strong>{' '}
              · Số lần chọn nhầm: <strong>{mistakes}</strong>
            </p>
            {bestTime && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-2 inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Kỷ lục tốt nhất: {bestTime.toFixed(1)}s
              </p>
            )}
          </div>
          <div className="flex justify-center gap-3">
            <button
              onClick={startNewGame}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Chơi ván mới
            </button>
            <button
              onClick={onExit}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Quay về bộ thẻ
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {tiles.map((tile) => {
            const isMatched = matchedIds.has(tile.cardId);
            const isSelected = selected.some((s) => s.uid === tile.uid);
            const isWrong = wrongPair.includes(tile.uid);

            return (
              <button
                key={tile.uid}
                disabled={isMatched}
                onClick={() => handleTileClick(tile)}
                className={`min-h-[6.5rem] p-4 rounded-2xl border-2 text-center flex items-center justify-center transition-all duration-200 select-none cursor-pointer ${
                  isMatched
                    ? 'opacity-0 scale-90 pointer-events-none'
                    : isWrong
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 scale-95'
                    : isSelected
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 shadow-md -translate-y-0.5'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-sm'
                }`}
              >
                <span
                  className={`text-sm sm:text-base leading-snug ${
                    tile.type === 'term' ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {tile.text}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
