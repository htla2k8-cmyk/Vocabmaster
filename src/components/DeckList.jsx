import { useState } from 'react';
import {
  Plus,
  Search,
  Layers,
  CheckCircle2,
  Pencil,
  Trash2,
  ArrowRight,
  Sparkles,
  X,
} from 'lucide-react';
import { createDeck, updateDeck, deleteDeck } from '../db/database';

export default function DeckList({ decks, onSelectDeck, onDataChanged, onNotify }) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const filteredDecks = decks.filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.title.toLowerCase().includes(q) ||
      (d.description || '').toLowerCase().includes(q)
    );
  });

  const totalCards = decks.reduce((sum, d) => sum + d.totalCards, 0);
  const totalMastered = decks.reduce((sum, d) => sum + d.masteredCards, 0);
  const masteryPct = totalCards > 0 ? Math.round((totalMastered / totalCards) * 100) : 0;

  const openCreateModal = () => {
    setEditingDeck(null);
    setTitle('');
    setDescription('');
    setModalOpen(true);
  };

  const openEditModal = (e, deck) => {
    e.stopPropagation();
    setEditingDeck(deck);
    setTitle(deck.title);
    setDescription(deck.description || '');
    setModalOpen(true);
  };

  const handleDelete = async (e, deck) => {
    e.stopPropagation();
    if (!window.confirm(`Xóa bộ thẻ "${deck.title}" và toàn bộ ${deck.totalCards} từ vựng bên trong?`)) {
      return;
    }
    await deleteDeck(deck.id);
    onDataChanged();
    onNotify(`Đã xóa bộ thẻ "${deck.title}".`);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editingDeck) {
      await updateDeck(editingDeck.id, { title, description });
      onNotify('Đã cập nhật bộ thẻ.');
    } else {
      const newId = await createDeck(title, description);
      onNotify('Đã tạo bộ thẻ mới!');
      setModalOpen(false);
      await onDataChanged();
      onSelectDeck(newId);
      return;
    }

    setModalOpen(false);
    onDataChanged();
  };

  return (
    <div className="space-y-6">
      {/* Stats Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng bộ thẻ</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{decks.length}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng từ vựng</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{totalCards}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Đã thuộc</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">
              {totalMastered}{' '}
              <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                ({masteryPct}%)
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Search & Create Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm bộ thẻ..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tạo bộ thẻ mới
        </button>
      </div>

      {/* Decks Grid */}
      {filteredDecks.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center bg-white/50 dark:bg-slate-900/40">
          <Layers className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
          <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
            {search ? 'Không tìm thấy bộ thẻ phù hợp' : 'Chưa có bộ thẻ nào'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
            {search
              ? 'Hãy thử từ khóa khác hoặc tạo bộ thẻ mới.'
              : 'Bắt đầu bằng cách tạo bộ thẻ đầu tiên và nhập từ vựng từ file hoặc văn bản.'}
          </p>
          {!search && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tạo bộ thẻ đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDecks.map((deck) => {
            const pct =
              deck.totalCards > 0
                ? Math.round((deck.masteredCards / deck.totalCards) * 100)
                : 0;
            return (
              <div
                key={deck.id}
                onClick={() => onSelectDeck(deck.id)}
                className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-bold text-base text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition line-clamp-1">
                      {deck.title}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => openEditModal(e, deck)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        title="Sửa bộ thẻ"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDelete(e, deck)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                        title="Xóa bộ thẻ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[2rem]">
                    {deck.description || 'Chưa có mô tả cho bộ thẻ này.'}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {deck.totalCards} thuật ngữ
                    </span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {deck.masteredCards}/{deck.totalCards} đã thuộc ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-end text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition">
                    Mở bộ thẻ <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingDeck ? 'Chỉnh sửa bộ thẻ' : 'Tạo bộ thẻ mới'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tên bộ thẻ *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: IELTS Reading Topic Environment"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Mô tả (tùy chọn)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi chú ngắn về chủ đề hoặc mục tiêu..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer"
                >
                  {editingDeck ? 'Lưu thay đổi' : 'Tạo bộ thẻ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
