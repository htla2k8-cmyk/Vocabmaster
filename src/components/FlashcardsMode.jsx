import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Shuffle,
  CheckCircle2,
  RotateCcw,
  Filter,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { speakText } from '../utils/speech';
import {
  toggleCardMastered,
  saveStudyProgress,
  getStudyProgress,
  clearStudyProgress,
} from '../db/database';

export default function FlashcardsMode({
  deckId,
  deckTitle,
  cards,
  initialFilter = 'all',
  speechSettings,
  onExit,
  onGoToPractice,
  onCardsChanged,
}) {
  const [onlyLearning, setOnlyLearning] = useState(initialFilter === 'learning');
  const [deckOrder, setDeckOrder] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const buildOrder = useCallback(
    (shuffle = false, learningOnly = onlyLearning) => {
      const pool = learningOnly ? cards.filter((c) => !c.mastered) : [...cards];
      if (shuffle) {
        for (let i = pool.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
      }
      setDeckOrder(pool.map((c) => c.id));
      setCurrentIndex(0);
      setIsFlipped(false);
    },
    [cards, onlyLearning]
  );

  // Restore saved progress on mount
  useEffect(() => {
    let active = true;
    (async () => {
      const saved = await getStudyProgress(deckId, 'flashcards');
      if (!active) return;

      if (saved && Array.isArray(saved.deckOrder) && saved.deckOrder.length > 0) {
        const useLearning =
          initialFilter === 'learning' ? true : Boolean(saved.onlyLearning);
        const pool = useLearning ? cards.filter((c) => !c.mastered) : cards;
        const poolIds = new Set(pool.map((c) => c.id));
        const restoredOrder = saved.deckOrder.filter((id) => poolIds.has(id));
        const restoredSet = new Set(restoredOrder);
        for (const c of pool) {
          if (!restoredSet.has(c.id)) restoredOrder.push(c.id);
        }

        setOnlyLearning(useLearning);
        setDeckOrder(restoredOrder);
        setCurrentIndex(
          Math.min(
            Math.max(0, Number(saved.currentIndex) || 0),
            Math.max(0, restoredOrder.length - 1)
          )
        );
      } else {
        buildOrder(false, initialFilter === 'learning');
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, [deckId]);

  // Auto-save progress whenever position, order, or filter changes
  useEffect(() => {
    if (!hydrated || !deckId) return;
    saveStudyProgress(deckId, 'flashcards', {
      onlyLearning,
      deckOrder,
      currentIndex,
    });
  }, [hydrated, deckId, onlyLearning, deckOrder, currentIndex]);

  const cardMap = new Map(cards.map((c) => [c.id, c]));
  const activeCards = deckOrder.map((id) => cardMap.get(id)).filter(Boolean);
  const currentCard = activeCards[currentIndex];

  const handleNext = useCallback(() => {
    if (activeCards.length === 0) return;
    setIsFlipped(false);
    if (currentIndex + 1 >= activeCards.length) {
      setIsCompleted(true);
      clearStudyProgress(deckId, 'flashcards');
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  }, [activeCards.length, currentIndex, deckId]);

  const handlePrev = useCallback(() => {
    if (activeCards.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 >= 0 ? prev - 1 : activeCards.length - 1));
  }, [activeCards.length]);

  const toggleFlip = useCallback(() => {
    const nextFlipped = !isFlipped;
    setIsFlipped(nextFlipped);
    if (!nextFlipped && currentCard) {
      speakText(currentCard.term, speechSettings);
    }
  }, [isFlipped, currentCard, speechSettings]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggleFlip();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleFlip, handleNext, handlePrev]);

  const handleMarkMastered = async (mastered) => {
    if (!currentCard) return;
    await toggleCardMastered(currentCard.id, mastered);
    await onCardsChanged();
    if (onlyLearning && mastered) {
      // Card will leave learning pool; keep index bounded
      setIsFlipped(false);
      setCurrentIndex((prev) => (prev >= activeCards.length - 1 ? 0 : prev));
    } else {
      handleNext();
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-600 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Thoát Flashcards
        </button>

        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Flashcards
          </p>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{deckTitle}</h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const next = !onlyLearning;
              setOnlyLearning(next);
              buildOrder(false, next);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              onlyLearning
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            {onlyLearning ? 'Đang lọc: Chưa thuộc' : 'Tất cả thẻ'}
          </button>

          <button
            onClick={() => buildOrder(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Trộn ngẫu nhiên"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Trộn
          </button>

          <button
            onClick={() => {
              clearStudyProgress(deckId, 'flashcards');
              buildOrder(false, onlyLearning);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Học lại từ thẻ đầu tiên"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isCompleted ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 sm:p-12 text-center space-y-5 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center mx-auto">
            <Sparkles className="w-9 h-9" />
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Hoàn thành toàn bộ Flashcards!
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
              Bạn đã xem hết {activeCards.length} thẻ. Hãy chuyển sang chế độ <strong>Luyện tập tổng hợp</strong> (mỗi từ lặp lại 2 lần ngẫu nhiên) để ghi nhớ sâu hơn!
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {onGoToPractice && (
              <button
                onClick={onGoToPractice}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
              >
                Chuyển sang Luyện tập
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => {
                setIsCompleted(false);
                buildOrder(false, onlyLearning);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Học lại Flashcards
            </button>
          </div>
        </div>
      ) : activeCards.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center space-y-4">
          <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            Tuyệt vời! Bạn đã thuộc hết tất cả thẻ!
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Chuyển sang chế độ "Tất cả thẻ" để ôn tập lại toàn bộ bộ thẻ.
          </p>
          <button
            onClick={() => setOnlyLearning(false)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Ôn lại tất cả thẻ
          </button>
        </div>
      ) : (
        <>
          {/* Progress */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>
                Thẻ {currentIndex + 1} / {activeCards.length}
              </span>
              <span>{currentCard?.mastered ? 'Đã thuộc' : 'Chưa thuộc'}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${((currentIndex + 1) / activeCards.length) * 100}%` }}
              />
            </div>
          </div>

          {/* 3D Flip Card */}
          <div
            onClick={toggleFlip}
            className="perspective-1000 w-full h-80 sm:h-96 cursor-pointer select-none"
          >
            <div
              className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-8 flex flex-col items-center justify-center text-center">
                <span className="absolute top-5 left-6 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Mặt trước · Tiếng Anh
                </span>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    speakText(currentCard.term, speechSettings);
                  }}
                  className="absolute top-4 right-5 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition cursor-pointer"
                  title="Phát âm"
                >
                  <Volume2 className="w-5 h-5" />
                </button>

                <h3 className="text-3xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight break-words max-w-full">
                  {currentCard.term}
                </h3>

                {currentCard.phonetic && (
                  <p className="mt-3 text-lg font-mono text-indigo-600 dark:text-indigo-400">
                    {currentCard.phonetic}
                  </p>
                )}

                <p className="absolute bottom-5 text-xs text-slate-400">
                  Nhấn vào thẻ hoặc phím <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">Space</kbd> để lật
                </p>
              </div>

              {/* Back */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white shadow-lg p-8 flex flex-col items-center justify-center text-center">
                <span className="absolute top-5 left-6 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                  Mặt sau · Nghĩa tiếng Việt
                </span>

                <h3 className="text-2xl sm:text-4xl font-bold leading-snug max-w-full">
                  {currentCard.definition}
                </h3>

                {currentCard.example && (
                  <div className="mt-6 max-w-lg rounded-2xl bg-white/15 backdrop-blur-xs px-4 py-3 text-sm text-indigo-50">
                    <p className="italic">"{currentCard.example}"</p>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(currentCard.example, speechSettings);
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-white/90 hover:text-white cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Nghe câu ví dụ
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Navigation & Spaced Repetition Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrev}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-xs cursor-pointer"
                title="Thẻ trước (Mũi tên trái)"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={handleNext}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-xs cursor-pointer"
                title="Thẻ tiếp theo (Mũi tên phải)"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                onClick={() => handleMarkMastered(false)}
                className="flex-1 sm:flex-none px-5 py-3 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold text-sm hover:bg-amber-100 dark:hover:bg-amber-950/70 transition cursor-pointer"
              >
                Chưa thuộc
              </button>
              <button
                onClick={() => handleMarkMastered(true)}
                className="flex-1 sm:flex-none px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Đã thuộc
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
