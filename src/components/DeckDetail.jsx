import { useState } from 'react';
import {
  ArrowLeft,
  Layers,
  HelpCircle,
  Grid2X2,
  Plus,
  Upload,
  Volume2,
  CheckCircle2,
  Circle,
  Pencil,
  Trash2,
  Search,
  Sparkles,
  Check,
  X,
  RotateCcw,
  ClipboardCheck,
} from 'lucide-react';
import {
  addCardsToDeck,
  updateCard,
  deleteCard,
  toggleCardMastered,
  resetDeckProgress,
} from '../db/database';
import { speakText } from '../utils/speech';
import { enrichSingleWord } from '../utils/vocabApi';
import ImportModal from './ImportModal';

export default function DeckDetail({
  deck,
  cards,
  speechSettings,
  onBack,
  onStartMode,
  onCardsChanged,
  onNotify,
}) {
  const [filter, setFilter] = useState('all'); // all | learning | mastered
  const [search, setSearch] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);

  // Quick Add state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [newDef, setNewDef] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newExample, setNewExample] = useState('');
  const [isAutoFilling, setIsAutoFilling] = useState(false);

  // Inline Edit state
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  const masteredCount = cards.filter((c) => c.mastered).length;
  const learningCount = cards.length - masteredCount;

  const filteredCards = cards.filter((c) => {
    if (filter === 'mastered' && !c.mastered) return false;
    if (filter === 'learning' && c.mastered) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.term.toLowerCase().includes(q) ||
      c.definition.toLowerCase().includes(q)
    );
  });

  const handleAutoFillNewCard = async () => {
    if (!newTerm.trim()) return;
    setIsAutoFilling(true);
    try {
      const enriched = await enrichSingleWord({
        term: newTerm,
        definition: newDef,
        phonetic: newPhonetic,
        example: newExample,
      });
      setNewDef(enriched.definition);
      setNewPhonetic(enriched.phonetic);
      setNewExample(enriched.example);
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handleAddCard = async (e) => {
    e.preventDefault();
    if (!newTerm.trim() || !newDef.trim()) return;
    await addCardsToDeck(deck.id, [
      {
        term: newTerm,
        definition: newDef,
        phonetic: newPhonetic,
        example: newExample,
      },
    ]);
    setNewTerm('');
    setNewDef('');
    setNewPhonetic('');
    setNewExample('');
    setShowAddForm(false);
    onCardsChanged();
    onNotify('Đã thêm từ vựng mới!');
  };

  const startEdit = (card) => {
    setEditingId(card.id);
    setEditDraft({
      term: card.term,
      definition: card.definition,
      phonetic: card.phonetic || '',
      example: card.example || '',
    });
  };

  const saveEdit = async (cardId) => {
    if (!editDraft.term?.trim() || !editDraft.definition?.trim()) return;
    await updateCard(cardId, editDraft);
    setEditingId(null);
    onCardsChanged();
    onNotify('Đã cập nhật thẻ từ vựng.');
  };

  const handleDeleteCard = async (cardId) => {
    await deleteCard(cardId);
    onCardsChanged();
    onNotify('Đã xóa thẻ.');
  };

  const handleToggleMastered = async (card) => {
    await toggleCardMastered(card.id, !card.mastered);
    onCardsChanged();
  };

  const handleResetDeck = async () => {
    if (
      !window.confirm(
        `Đặt lại toàn bộ tiến trình học của bộ "${deck.title}"? Tất cả từ sẽ về trạng thái "Chưa thuộc" và xóa phiên học dở.`
      )
    ) {
      return;
    }
    await resetDeckProgress(deck.id);
    onCardsChanged();
    onNotify('Đã reset tiến trình bộ từ vựng về ban đầu!');
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại danh sách bộ thẻ
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {deck.title}
          </h1>
          {deck.description && (
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {deck.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={cards.length === 0}
            onClick={handleResetDeck}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition disabled:opacity-50 cursor-pointer"
            title="Reset toàn bộ tiến trình học của bộ từ"
          >
            <RotateCcw className="w-4 h-4" />
            Reset bộ từ
          </button>
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm từ lẻ
          </button>
          <button
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Nhập từ File / Văn bản
          </button>
        </div>
      </div>

      {/* Study Modes Launchpad */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          disabled={cards.length === 0}
          onClick={() => onStartMode('flashcards', filter)}
          className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-left hover:border-indigo-500 dark:hover:border-indigo-400 hover:shadow-md transition disabled:opacity-50 cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">Flashcards</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Lật thẻ 3D · Phím tắt Space & Mũi tên
            </p>
          </div>
        </button>

        <button
          disabled={cards.length === 0}
          onClick={() => onStartMode('quiz', filter)}
          className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-left hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-md transition disabled:opacity-50 cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">Luyện tập (Quiz)</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Trắc nghiệm 4 đáp án & Gõ từ
            </p>
          </div>
        </button>

        <button
          disabled={cards.length < 2}
          onClick={() => onStartMode('match', filter)}
          className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-left hover:border-amber-500 dark:hover:border-amber-400 hover:shadow-md transition disabled:opacity-50 cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition">
            <Grid2X2 className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">Ghép thẻ (Match)</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Trò chơi nối từ tính giờ
            </p>
          </div>
        </button>

        <button
          disabled={cards.length === 0}
          onClick={() => onStartMode('test', filter)}
          className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-left hover:border-violet-500 dark:hover:border-violet-400 hover:shadow-md transition disabled:opacity-50 cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-violet-50 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400 flex items-center justify-center group-hover:scale-105 transition">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">Kiểm tra cuối cùng</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Thi tổng hợp & chấm điểm %
            </p>
          </div>
        </button>
      </div>

      {/* Quick Add Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCard}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Thêm từ vựng mới
            </h3>
            <button
              type="button"
              disabled={!newTerm.trim() || isAutoFilling}
              onClick={handleAutoFillNewCard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isAutoFilling ? 'Đang tra...' : 'Tự động điền nghĩa & IPA'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              placeholder="Từ tiếng Anh *"
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="text"
              required
              value={newDef}
              onChange={(e) => setNewDef(e.target.value)}
              placeholder="Nghĩa tiếng Việt *"
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="text"
              value={newPhonetic}
              onChange={(e) => setNewPhonetic(e.target.value)}
              placeholder="Phiên âm IPA (tùy chọn)"
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="text"
              value={newExample}
              onChange={(e) => setNewExample(e.target.value)}
              placeholder="Câu ví dụ (tùy chọn)"
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              Lưu thẻ
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 self-start">
          {[
            { id: 'all', label: `Tất cả (${cards.length})` },
            { id: 'learning', label: `Chưa thuộc (${learningCount})` },
            { id: 'mastered', label: `Đã thuộc (${masteredCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Lọc từ trong bộ thẻ..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Cards List */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {cards.length === 0
            ? 'Bộ thẻ này chưa có từ vựng nào. Hãy nhấn "Thêm từ lẻ" hoặc "Nhập từ File / Văn bản"!'
            : 'Không có từ vựng nào khớp với bộ lọc hiện tại.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredCards.map((card) => (
            <div
              key={card.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 transition hover:border-slate-300 dark:hover:border-slate-700"
            >
              {editingId === card.id ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <input
                      type="text"
                      value={editDraft.term}
                      onChange={(e) => setEditDraft({ ...editDraft, term: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                      placeholder="Từ tiếng Anh"
                    />
                    <input
                      type="text"
                      value={editDraft.definition}
                      onChange={(e) => setEditDraft({ ...editDraft, definition: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                      placeholder="Nghĩa tiếng Việt"
                    />
                    <input
                      type="text"
                      value={editDraft.phonetic}
                      onChange={(e) => setEditDraft({ ...editDraft, phonetic: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                      placeholder="Phiên âm IPA"
                    />
                    <input
                      type="text"
                      value={editDraft.example}
                      onChange={(e) => setEditDraft({ ...editDraft, example: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                      placeholder="Câu ví dụ"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Hủy
                    </button>
                    <button
                      onClick={() => saveEdit(card.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Lưu
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start sm:items-center">
                    <div className="sm:col-span-4 flex items-center gap-2.5">
                      <button
                        onClick={() => speakText(card.term, speechSettings)}
                        className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition shrink-0 cursor-pointer"
                        title="Phát âm"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{card.term}</p>
                        {card.phonetic && (
                          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                            {card.phonetic}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-8">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        {card.definition}
                      </p>
                      {card.example && (
                        <p className="text-xs italic text-slate-500 dark:text-slate-400 mt-0.5">
                          "{card.example}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      onClick={() => handleToggleMastered(card)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        card.mastered
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                      title={card.mastered ? 'Đánh dấu chưa thuộc' : 'Đánh dấu đã thuộc'}
                    >
                      {card.mastered ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Đã thuộc
                        </>
                      ) : (
                        <>
                          <Circle className="w-3.5 h-3.5" /> Chưa thuộc
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => startEdit(card)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="Sửa thẻ"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteCard(card.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      title="Xóa thẻ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showImportModal && (
        <ImportModal
          deckId={deck.id}
          onClose={() => setShowImportModal(false)}
          onImported={onCardsChanged}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
