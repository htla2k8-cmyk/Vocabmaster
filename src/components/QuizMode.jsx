import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Volume2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Award,
  Keyboard,
  ListChecks,
  Shuffle,
  ClipboardCheck,
} from 'lucide-react';
import { speakText } from '../utils/speech';
import {
  recordCardReview,
  saveStudyProgress,
  getStudyProgress,
  clearStudyProgress,
} from '../db/database';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const MIXED_TYPES = ['choice-vi', 'choice-en', 'typing'];

function buildOptionsForCard(card, allCards, qType) {
  if (!card || qType === 'typing') return [];
  const distractors = shuffleArray(
    allCards.filter((c) => c.id !== card.id)
  ).slice(0, 3);
  return shuffleArray([card, ...distractors]);
}

function buildSessionItems(cardList, mode, allCards = cardList) {
  if (mode === 'mixed') {
    const doubled = [];
    for (const card of cardList) {
      const shuffledTypes = shuffleArray(MIXED_TYPES);
      doubled.push({
        card,
        qType: shuffledTypes[0],
        options: buildOptionsForCard(card, allCards, shuffledTypes[0]),
      });
      doubled.push({
        card,
        qType: shuffledTypes[1],
        options: buildOptionsForCard(card, allCards, shuffledTypes[1]),
      });
    }
    return shuffleArray(doubled);
  }
  const qType = mode === 'typing' ? 'typing' : 'choice-vi';
  return shuffleArray(cardList).map((card) => ({
    card,
    qType,
    options: buildOptionsForCard(card, allCards, qType),
  }));
}

export default function QuizMode({
  deckId,
  deckTitle,
  cards,
  initialMode = 'choice',
  speechSettings,
  onExit,
  onGoToTest,
  onCardsChanged,
}) {
  const [quizType, setQuizType] = useState(initialMode); // 'mixed' | 'choice' | 'typing'
  const [sessionItems, setSessionItems] = useState(() =>
    buildSessionItems(cards, initialMode)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [needsRetype, setNeedsRetype] = useState(false);
  const [retypeInput, setRetypeInput] = useState('');
  const [retypeSuccess, setRetypeSuccess] = useState(false);
  const [results, setResults] = useState([]); // { card, correct }
  const [finished, setFinished] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Restore saved unfinished quiz session on mount (unless explicitly launched in mixed from Flashcards)
  useEffect(() => {
    let active = true;
    (async () => {
      const saved = await getStudyProgress(deckId, 'quiz');
      if (!active) return;

      if (
        saved &&
        !saved.finished &&
        Array.isArray(saved.sessionEntries) &&
        saved.sessionEntries.length > 0 &&
        saved.quizType === initialMode
      ) {
        const cardMap = new Map(cards.map((c) => [c.id, c]));
        const restoredItems = saved.sessionEntries
          .map((e) => {
            const card = cardMap.get(e.cardId);
            if (!card) return null;
            return {
              card,
              qType: e.qType,
              options: buildOptionsForCard(card, cards, e.qType),
            };
          })
          .filter(Boolean);

        if (restoredItems.length > 0 && (saved.nextIdx || 0) < restoredItems.length) {
          const restoredResults = (saved.results || [])
            .map((r) => ({ card: cardMap.get(r.cardId), correct: r.correct }))
            .filter((r) => r.card);

          setQuizType(saved.quizType);
          setSessionItems(restoredItems);
          setCurrentIdx(Math.max(0, saved.nextIdx || 0));
          setResults(restoredResults);
        }
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, [deckId, initialMode]);

  // Auto-save quiz progress
  useEffect(() => {
    if (!hydrated || !deckId) return;
    if (finished) {
      clearStudyProgress(deckId, 'quiz');
      return;
    }
    const nextIdx = isSubmitted ? currentIdx + 1 : currentIdx;
    if (nextIdx >= sessionItems.length && isSubmitted) {
      clearStudyProgress(deckId, 'quiz');
      return;
    }
    saveStudyProgress(deckId, 'quiz', {
      quizType,
      sessionEntries: sessionItems.map((item) => ({
        cardId: item.card.id,
        qType: item.qType,
      })),
      nextIdx,
      results: results.map((r) => ({ cardId: r.card.id, correct: r.correct })),
      finished: false,
    });
  }, [hydrated, deckId, quizType, sessionItems, currentIdx, isSubmitted, results, finished]);

  const currentItem = sessionItems[currentIdx];
  const currentCard = currentItem?.card;
  const currentQType = currentItem?.qType || 'choice-vi';
  const options = currentItem?.options || [];

  const restartSession = (customList = cards, modeOverride = quizType) => {
    setSessionItems(buildSessionItems(customList, modeOverride, cards));
    setCurrentIdx(0);
    setSelectedOption(null);
    setTypedAnswer('');
    setIsSubmitted(false);
    setNeedsRetype(false);
    setRetypeInput('');
    setRetypeSuccess(false);
    setResults([]);
    setFinished(false);
  };

  const handleSelectChoice = async (option) => {
    if (isSubmitted) return;
    setSelectedOption(option);
    setIsSubmitted(true);
    const isCorrect = option.id === currentCard.id;
    setResults((prev) => [...prev, { card: currentCard, correct: isCorrect }]);
    await recordCardReview(currentCard.id, isCorrect);
    onCardsChanged();
  };

  const handleSubmitTyping = async (e) => {
    e.preventDefault();
    if (isSubmitted || !typedAnswer.trim()) return;
    setIsSubmitted(true);
    const isCorrect =
      typedAnswer.trim().toLowerCase() === currentCard.term.trim().toLowerCase();
    if (!isCorrect) {
      setNeedsRetype(true);
      setRetypeInput('');
      setRetypeSuccess(false);
    }
    setResults((prev) => [...prev, { card: currentCard, correct: isCorrect }]);
    await recordCardReview(currentCard.id, isCorrect);
    onCardsChanged();
  };

  const handleNext = () => {
    if (needsRetype && !retypeSuccess) return;
    if (currentIdx + 1 >= sessionItems.length) {
      setFinished(true);
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
      setTypedAnswer('');
      setIsSubmitted(false);
      setNeedsRetype(false);
      setRetypeInput('');
      setRetypeSuccess(false);
    }
  };

  const handleRetypeChange = (val) => {
    setRetypeInput(val);
    if (
      currentCard &&
      val.trim().toLowerCase() === currentCard.term.trim().toLowerCase()
    ) {
      setRetypeSuccess(true);
    }
  };

  const correctCount = results.filter((r) => r.correct).length;
  const wrongCardsUnique = Array.from(
    new Map(
      results.filter((r) => !r.correct).map((r) => [r.card.id, r.card])
    ).values()
  );

  if (finished) {
    const pct = sessionItems.length > 0 ? Math.round((correctCount / sessionItems.length) * 100) : 0;
    return (
      <div className="max-w-xl mx-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-6 shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <Award className="w-9 h-9" />
        </div>

        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Hoàn thành bài luyện tập!
          </h2>
          <div className="mt-3 inline-flex items-baseline gap-2 px-4 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50">
            <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {pct}%
            </span>
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              ({correctCount}/{sessionItems.length} câu đúng)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          {onGoToTest && (
            <button
              onClick={onGoToTest}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              Kiểm tra cuối cùng
            </button>
          )}
          {wrongCardsUnique.length > 0 && (
            <button
              onClick={() => restartSession(wrongCardsUnique, quizType)}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold cursor-pointer"
            >
              Ôn lại {wrongCardsUnique.length} từ sai
            </button>
          )}
          <button
            onClick={() => restartSession(cards, quizType)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Làm lại từ đầu
          </button>
          <button
            onClick={onExit}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Quay về bộ thẻ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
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
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Luyện tập
          </p>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{deckTitle}</h2>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {[
            { id: 'mixed', label: 'Tổng hợp (2x)', icon: Shuffle },
            { id: 'choice', label: 'Trắc nghiệm', icon: ListChecks },
            { id: 'typing', label: 'Gõ từ', icon: Keyboard },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setQuizType(tab.id);
                  restartSession(cards, tab.id);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  quizType === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Progress */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span>
            Câu {currentIdx + 1} / {sessionItems.length}
          </span>
          <span>Đúng: {correctCount}</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${((currentIdx + 1) / sessionItems.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      {currentCard && (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
          {currentQType === 'choice-vi' || currentQType === 'choice-en' ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {currentQType === 'choice-vi'
                      ? 'Trắc nghiệm (Anh → Việt) · Chọn nghĩa đúng:'
                      : 'Trắc nghiệm (Việt → Anh) · Chọn từ tiếng Anh đúng:'}
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {currentQType === 'choice-vi'
                      ? currentCard.term
                      : currentCard.definition}
                  </h3>
                  {currentQType === 'choice-vi' && currentCard.phonetic && (
                    <p className="text-sm font-mono text-indigo-600 dark:text-indigo-400 mt-1">
                      {currentCard.phonetic}
                    </p>
                  )}
                </div>
                {currentQType === 'choice-vi' && (
                  <button
                    onClick={() => speakText(currentCard.term, speechSettings)}
                    className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 cursor-pointer"
                    title="Phát âm"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {options.map((opt) => {
                  const isThisSelected = selectedOption?.id === opt.id;
                  const isThisCorrect = opt.id === currentCard.id;

                  let style =
                    'border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200';
                  if (isSubmitted) {
                    if (isThisCorrect) {
                      style =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300';
                    } else if (isThisSelected) {
                      style =
                        'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300';
                    } else {
                      style = 'border-slate-200 dark:border-slate-800 opacity-50';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      disabled={isSubmitted}
                      onClick={() => handleSelectChoice(opt)}
                      className={`w-full text-left px-4 py-3.5 rounded-2xl border-2 font-medium text-sm transition flex items-center justify-between cursor-pointer ${style}`}
                    >
                      <span>
                        {currentQType === 'choice-vi' ? opt.definition : opt.term}
                      </span>
                      {isSubmitted && isThisCorrect && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                      )}
                      {isSubmitted && isThisSelected && !isThisCorrect && (
                        <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmitTyping} className="space-y-5">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Tự luận · Gõ từ tiếng Anh tương ứng với nghĩa:
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-2">
                  {currentCard.definition}
                </h3>
                {currentCard.example && (
                  <p className="text-xs italic text-slate-500 dark:text-slate-400 mt-2">
                    Gợi ý ngữ cảnh: "
                    {currentCard.example.replace(
                      new RegExp(currentCard.term, 'gi'),
                      '_____'
                    )}
                    "
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  autoFocus
                  disabled={isSubmitted}
                  value={typedAnswer}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  placeholder="Nhập từ tiếng Anh..."
                  className="flex-1 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {!isSubmitted && (
                  <button
                    type="submit"
                    className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm cursor-pointer"
                  >
                    Kiểm tra
                  </button>
                )}
              </div>

              {isSubmitted && (
                <div
                  className={`rounded-2xl p-4 text-sm flex items-center justify-between ${
                    typedAnswer.trim().toLowerCase() ===
                    currentCard.term.trim().toLowerCase()
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  <div>
                    <p className="font-bold">
                      {typedAnswer.trim().toLowerCase() ===
                      currentCard.term.trim().toLowerCase()
                        ? 'Chính xác!'
                        : `Chưa đúng. Đáp án đúng là: ${currentCard.term}`}
                    </p>
                    {currentCard.phonetic && (
                      <p className="text-xs font-mono opacity-80 mt-0.5">
                        {currentCard.phonetic}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(currentCard.term, speechSettings)}
                    className="p-2 rounded-xl bg-white/70 dark:bg-slate-800 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </form>
          )}

          {isSubmitted && needsRetype && (
            <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Gõ lại từ đúng để tiếp tục
                  </p>
                  <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {currentCard.term}{' '}
                    {currentCard.phonetic && (
                      <span className="text-xs font-mono font-normal text-slate-500 dark:text-slate-400 ml-1">
                        {currentCard.phonetic}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => speakText(currentCard.term, speechSettings)}
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs cursor-pointer"
                  title="Phát âm"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  autoFocus
                  disabled={retypeSuccess}
                  value={retypeInput}
                  onChange={(e) => handleRetypeChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && retypeSuccess) {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  placeholder={`Nhập lại: ${currentCard.term}`}
                  className={`flex-1 px-3.5 py-2.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 ${
                    retypeSuccess
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 focus:ring-emerald-500'
                      : 'border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-amber-500'
                  }`}
                />
                {retypeSuccess && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-4 h-4" /> Chính xác!
                  </span>
                )}
              </div>
            </div>
          )}

          {isSubmitted && (!needsRetype || retypeSuccess) && (
            <div className="flex justify-end pt-2">
              <button
                onClick={handleNext}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm cursor-pointer"
              >
                {currentIdx + 1 >= sessionItems.length ? 'Xem kết quả' : 'Câu tiếp theo'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
