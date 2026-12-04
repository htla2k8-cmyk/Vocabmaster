import { useState, useCallback } from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Volume2,
  Award,
} from 'lucide-react';
import { speakText } from '../utils/speech';
import { recordCardReview } from '../db/database';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const TEST_TYPES = ['choice-vi', 'choice-en', 'typing'];

function generateExamQuestions(cards) {
  const shuffled = shuffleArray(cards);
  return shuffled.map((card, idx) => {
    const qType = TEST_TYPES[idx % TEST_TYPES.length];
    const distractors = shuffleArray(cards.filter((c) => c.id !== card.id)).slice(0, 3);
    const options = qType === 'typing' ? [] : shuffleArray([card, ...distractors]);
    return {
      id: `${card.id}-${idx}`,
      card,
      qType,
      options,
    };
  });
}

export default function TestMode({
  deckTitle,
  cards,
  speechSettings,
  onExit,
  onCardsChanged,
}) {
  const [questions, setQuestions] = useState(() => generateExamQuestions(cards));
  const [answers, setAnswers] = useState({}); // { [questionId]: string | number }
  const [submitted, setSubmitted] = useState(false);

  const handleRestart = useCallback(() => {
    setQuestions(generateExamQuestions(cards));
    setAnswers({});
    setSubmitted(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [cards]);

  const setAnswer = (questionId, value) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const isQuestionCorrect = (q) => {
    const ans = answers[q.id];
    if (q.qType === 'typing') {
      return String(ans || '').trim().toLowerCase() === q.card.term.trim().toLowerCase();
    }
    return Number(ans) === q.card.id;
  };

  const handleSubmitExam = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    await Promise.all(
      questions.map((q) => recordCardReview(q.card.id, isQuestionCorrect(q)))
    );
    onCardsChanged();
  };

  const answeredCount = questions.filter((q) => {
    const val = answers[q.id];
    return val !== undefined && String(val).trim() !== '';
  }).length;

  const correctCount = submitted ? questions.filter(isQuestionCorrect).length : 0;
  const pct = submitted && questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  const getGradeLabel = (scorePct) => {
    if (scorePct >= 90) return { text: 'Xuất sắc!', color: 'text-emerald-600 dark:text-emerald-400' };
    if (scorePct >= 70) return { text: 'Khá tốt!', color: 'text-indigo-600 dark:text-indigo-400' };
    if (scorePct >= 50) return { text: 'Đạt yêu cầu', color: 'text-amber-600 dark:text-amber-400' };
    return { text: 'Cần ôn tập thêm', color: 'text-rose-600 dark:text-rose-400' };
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
          Thoát
        </button>

        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">
            Kiểm tra cuối cùng
          </p>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{deckTitle}</h2>
        </div>

        <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
          Đã làm: {answeredCount}/{questions.length}
        </span>
      </div>

      {/* Exam Result Banner */}
      {submitted && (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center mx-auto">
            <Award className="w-8 h-8" />
          </div>
          <div>
            <p className={`text-sm font-bold uppercase tracking-wider ${getGradeLabel(pct).color}`}>
              {getGradeLabel(pct).text}
            </p>
            <h3 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white mt-1">
              {pct}%{' '}
              <span className="text-base font-medium text-slate-500 dark:text-slate-400">
                ({correctCount}/{questions.length} câu đúng)
              </span>
            </h3>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              onClick={handleRestart}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Làm bài kiểm tra mới
            </button>
            <button
              onClick={onExit}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Quay về bộ thẻ
            </button>
          </div>
        </div>
      )}

      {/* Exam Form */}
      <form onSubmit={handleSubmitExam} className="space-y-4">
        {questions.map((q, idx) => {
          const isCorrect = submitted ? isQuestionCorrect(q) : null;
          const userAns = answers[q.id];

          return (
            <div
              key={q.id}
              className={`rounded-2xl bg-white dark:bg-slate-900 border p-5 sm:p-6 space-y-4 transition ${
                submitted
                  ? isCorrect
                    ? 'border-emerald-300 dark:border-emerald-800'
                    : 'border-rose-300 dark:border-rose-800'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Câu {idx + 1} ·{' '}
                    {q.qType === 'choice-vi'
                      ? 'Trắc nghiệm (Anh → Việt)'
                      : q.qType === 'choice-en'
                      ? 'Trắc nghiệm (Việt → Anh)'
                      : 'Tự luận (Gõ từ tiếng Anh)'}
                  </span>
                  <h4 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {q.qType === 'choice-vi' ? q.card.term : q.card.definition}
                  </h4>
                  {q.qType === 'choice-vi' && q.card.phonetic && (
                    <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
                      {q.card.phonetic}
                    </p>
                  )}
                </div>

                {(q.qType === 'choice-vi' || submitted) && (
                  <button
                    type="button"
                    onClick={() => speakText(q.card.term, speechSettings)}
                    className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 cursor-pointer shrink-0"
                    title="Phát âm"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {q.qType === 'typing' ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    disabled={submitted}
                    value={userAns || ''}
                    onChange={(e) => setAnswer(q.id, e.target.value)}
                    placeholder="Nhập từ tiếng Anh..."
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 ${
                      submitted
                        ? isCorrect
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-violet-500'
                    }`}
                  />
                  {submitted && !isCorrect && (
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      Đáp án đúng: {q.card.term}{' '}
                      {q.card.phonetic && (
                        <span className="font-mono font-normal opacity-80">
                          ({q.card.phonetic})
                        </span>
                      )}
                    </p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt) => {
                    const selected = Number(userAns) === opt.id;
                    const optCorrect = opt.id === q.card.id;

                    let style = selected
                      ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/50 text-violet-800 dark:text-violet-200'
                      : 'border-slate-200 dark:border-slate-700 hover:border-violet-300 text-slate-700 dark:text-slate-200';

                    if (submitted) {
                      if (optCorrect) {
                        style =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300';
                      } else if (selected && !optCorrect) {
                        style =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300';
                      } else {
                        style = 'border-slate-200 dark:border-slate-800 opacity-50';
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswer(q.id, opt.id)}
                        className={`px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition flex items-center justify-between gap-2 cursor-pointer ${style}`}
                      >
                        <span>{q.qType === 'choice-vi' ? opt.definition : opt.term}</span>
                        {submitted && optCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                        {submitted && selected && !optCorrect && (
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {!submitted && (
          <div className="sticky bottom-4 flex justify-center pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm shadow-xl cursor-pointer transition"
            >
              <ClipboardCheck className="w-5 h-5" />
              Nộp bài kiểm tra ({answeredCount}/{questions.length})
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
