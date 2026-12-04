import { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileText,
  Sparkles,
  Trash2,
  Plus,
  Loader2,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  extractRawTextFromFile,
  parseVocabText,
  SEPARATORS,
} from '../utils/fileParser';
import { enrichVocabList } from '../utils/vocabApi';
import { addCardsToDeck } from '../db/database';

export default function ImportModal({ deckId, onClose, onImported, onNotify }) {
  const [rawText, setRawText] = useState('');
  const [separator, setSeparator] = useState('auto');
  const [previewItems, setPreviewItems] = useState([]);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isEnriching, setIsEnriching] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef(null);

  const handleParseText = (textToParse = rawText, sep = separator) => {
    setError('');
    const parsed = parseVocabText(textToParse, sep);
    setPreviewItems(parsed);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setIsParsingFile(true);
    try {
      const extracted = await extractRawTextFromFile(file);
      setRawText(extracted);
      const parsed = parseVocabText(extracted, separator);
      setPreviewItems(parsed);
      onNotify(`Đã trích xuất ${parsed.length} dòng từ "${file.name}".`);
    } catch (err) {
      setError(err.message || 'Không thể đọc nội dung file.');
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleAutoEnrich = async () => {
    if (previewItems.length === 0) return;
    setIsEnriching(true);
    setEnrichProgress({ done: 0, total: previewItems.length });
    setError('');

    try {
      const enriched = await enrichVocabList(previewItems, (done, total) => {
        setEnrichProgress({ done, total });
      });
      setPreviewItems(enriched);
      onNotify('Đã tự động dịch nghĩa, lấy phiên âm IPA & câu ví dụ!');
    } catch {
      setError('Có lỗi kết nối API dịch/từ điển. Vui lòng thử lại.');
    } finally {
      setIsEnriching(false);
    }
  };

  const handleUpdateRow = (id, field, value) => {
    setPreviewItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveRow = (id) => {
    setPreviewItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddEmptyRow = () => {
    setPreviewItems((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        term: '',
        definition: '',
        phonetic: '',
        example: '',
      },
    ]);
  };

  const handleSaveToDeck = async () => {
    const valid = previewItems.filter((i) => i.term.trim() && i.definition.trim());
    if (valid.length === 0) {
      setError('Cần ít nhất 1 từ có đủ "Từ tiếng Anh" và "Nghĩa tiếng Việt" để lưu.');
      return;
    }

    setIsSaving(true);
    try {
      const count = await addCardsToDeck(deckId, valid);
      onNotify(`Đã thêm ${count} từ vựng vào bộ thẻ!`);
      onImported();
      onClose();
    } catch (err) {
      setError(err.message || 'Lỗi khi lưu từ vựng.');
    } finally {
      setIsSaving(false);
    }
  };

  const missingMeaningCount = previewItems.filter((i) => i.term.trim() && !i.definition.trim()).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Upload className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Nhập & Trích xuất từ vựng thông minh
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hỗ trợ .txt, .csv, .xlsx, .docx, .pdf hoặc dán văn bản trực tiếp
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Upload & Paste Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* File Dropzone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 bg-slate-50 dark:bg-slate-800/40 p-5 flex flex-col items-center justify-center text-center cursor-pointer transition"
            >
              {isParsingFile ? (
                <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-2" />
              ) : (
                <FileText className="w-8 h-8 text-indigo-600 dark:text-indigo-400 mb-2" />
              )}
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {isParsingFile ? 'Đang trích xuất nội dung...' : 'Chọn file để tải lên'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                .TXT, .CSV, .XLSX, .DOCX, .PDF
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,.xlsx,.xls,.docx,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Paste Area */}
            <div className="lg:col-span-2 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Hoặc dán văn bản thô (mỗi dòng một từ / cặp từ):
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={separator}
                    onChange={(e) => {
                      setSeparator(e.target.value);
                      if (rawText.trim()) handleParseText(rawText, e.target.value);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none"
                  >
                    {SEPARATORS.map((s) => (
                      <option key={s.id} value={s.id}>
                        Phân cách: {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleParseText()}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800 transition cursor-pointer"
                  >
                    Phân tích văn bản
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={`Ví dụ:\naccomplish - hoàn thành\ncollaborate : hợp tác\nresilient\ninnovative`}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
              />
            </div>
          </div>

          {/* Preview & Auto-Enrich Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Bảng xem trước ({previewItems.length} từ)
              </span>
              {missingMeaningCount > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-medium">
                  {missingMeaningCount} từ chưa có nghĩa
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm dòng
              </button>

              <button
                type="button"
                disabled={previewItems.length === 0 || isEnriching}
                onClick={handleAutoEnrich}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white shadow-sm disabled:opacity-50 cursor-pointer transition"
              >
                {isEnriching ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Đang xử lý ({enrichProgress.done}/{enrichProgress.total})...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Tự động dịch & lấy phiên âm
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Preview Table */}
          {previewItems.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2.5 px-3 w-10">#</th>
                    <th className="py-2.5 px-3">Từ tiếng Anh *</th>
                    <th className="py-2.5 px-3">Nghĩa tiếng Việt *</th>
                    <th className="py-2.5 px-3 w-36">Phiên âm IPA</th>
                    <th className="py-2.5 px-3">Câu ví dụ</th>
                    <th className="py-2.5 px-3 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {previewItems.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-2 px-3 text-xs text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={item.term}
                          onChange={(e) => handleUpdateRow(item.id, 'term', e.target.value)}
                          placeholder="English word"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-indigo-500 bg-transparent text-slate-900 dark:text-white font-medium focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={item.definition}
                          onChange={(e) => handleUpdateRow(item.id, 'definition', e.target.value)}
                          placeholder="Nghĩa tiếng Việt..."
                          className={`w-full px-2.5 py-1.5 rounded-lg border focus:border-indigo-500 bg-transparent text-slate-900 dark:text-white focus:outline-none ${
                            !item.definition.trim()
                              ? 'border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20'
                              : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700'
                          }`}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={item.phonetic}
                          onChange={(e) => handleUpdateRow(item.id, 'phonetic', e.target.value)}
                          placeholder="/.../"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-indigo-500 bg-transparent text-slate-600 dark:text-slate-300 font-mono text-xs focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={item.example}
                          onChange={(e) => handleUpdateRow(item.id, 'example', e.target.value)}
                          placeholder="Example sentence..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-indigo-500 bg-transparent text-slate-600 dark:text-slate-300 text-xs focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(item.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Xóa dòng"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-10 text-center text-sm text-slate-400">
              Tải file lên hoặc dán danh sách từ ở trên rồi nhấn <strong>Phân tích văn bản</strong> để xem trước.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Hợp lệ để lưu:{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {previewItems.filter((i) => i.term.trim() && i.definition.trim()).length}
            </strong>{' '}
            từ
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={isSaving || previewItems.length === 0}
              onClick={handleSaveToDeck}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Lưu vào bộ thẻ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
