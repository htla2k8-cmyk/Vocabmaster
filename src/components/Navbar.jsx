import { useState, useRef } from 'react';
import {
  BookOpen,
  Sun,
  Moon,
  Volume2,
  Download,
  Upload,
  FileSpreadsheet,
  FileJson,
  ChevronDown,
  SlidersHorizontal,
} from 'lucide-react';
import {
  exportAllDataToJson,
  exportAllDataToXlsx,
  importBackupFromJson,
  importBackupFromXlsx,
} from '../db/database';

export default function Navbar({
  darkMode,
  onToggleDarkMode,
  speechSettings,
  onUpdateSpeechSettings,
  onGoHome,
  onDataChanged,
  onNotify,
}) {
  const [showSpeechMenu, setShowSpeechMenu] = useState(false);
  const [showBackupMenu, setShowBackupMenu] = useState(false);
  const fileInputRef = useRef(null);

  const handleExportJson = async () => {
    setShowBackupMenu(false);
    const data = await exportAllDataToJson();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vocabmaster-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Đã xuất file sao lưu JSON thành công!');
  };

  const handleExportXlsx = async () => {
    setShowBackupMenu(false);
    await exportAllDataToXlsx();
    onNotify('Đã xuất file Excel (.xlsx) thành công!');
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setShowBackupMenu(false);

    try {
      let result;
      if (file.name.toLowerCase().endsWith('.json')) {
        const text = await file.text();
        result = await importBackupFromJson(JSON.parse(text));
      } else if (file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        result = await importBackupFromXlsx(buffer);
      } else {
        throw new Error('Vui lòng chọn file .json hoặc .xlsx');
      }
      onDataChanged();
      onNotify(`Đã khôi phục ${result.importedDecks} bộ thẻ và ${result.importedCards} từ vựng!`);
    } catch (err) {
      onNotify(err.message || 'Lỗi khi nhập dữ liệu sao lưu.', 'error');
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm group-hover:bg-indigo-700 transition">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-white block leading-none">
              VocabMaster
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Học từ vựng thông minh
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2">
          {/* Speech Settings */}
          <div className="relative">
            <button
              onClick={() => {
                setShowSpeechMenu((v) => !v);
                setShowBackupMenu(false);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Cài đặt giọng đọc"
            >
              <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">
                {speechSettings.lang === 'en-US' ? 'Anh-Mỹ' : 'Anh-Anh'} · {speechSettings.rate}x
              </span>
              <SlidersHorizontal className="w-3.5 h-3.5 opacity-60 sm:hidden" />
            </button>

            {showSpeechMenu && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl p-4 z-50">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Cài đặt phát âm
                </p>

                <div className="mb-3">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5">
                    Giọng đọc
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'en-US', label: 'Anh - Mỹ (US)' },
                      { id: 'en-GB', label: 'Anh - Anh (UK)' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() =>
                          onUpdateSpeechSettings({ ...speechSettings, lang: opt.id })
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          speechSettings.lang === opt.id
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    <span>Tốc độ đọc</span>
                    <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      {speechSettings.rate}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.6"
                    max="1.5"
                    step="0.1"
                    value={speechSettings.rate}
                    onChange={(e) =>
                      onUpdateSpeechSettings({
                        ...speechSettings,
                        rate: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                    <span>Chậm (0.6x)</span>
                    <span>Chuẩn (1.0x)</span>
                    <span>Nhanh (1.5x)</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Backup / Restore Menu */}
          <div className="relative">
            <button
              onClick={() => {
                setShowBackupMenu((v) => !v);
                setShowSpeechMenu(false);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Sao lưu</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            {showBackupMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-2 z-50">
                <button
                  onClick={handleExportJson}
                  className="w-full px-4 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2.5 cursor-pointer"
                >
                  <FileJson className="w-4 h-4 text-amber-500" />
                  <span>Xuất toàn bộ (.json)</span>
                </button>
                <button
                  onClick={handleExportXlsx}
                  className="w-full px-4 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                  <span>Xuất toàn bộ (.xlsx)</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-4 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-indigo-500" />
                  <span>Khôi phục (.json / .xlsx)</span>
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.xlsx,.xls"
              onChange={handleImportBackup}
              className="hidden"
            />
          </div>

          {/* Dark/Light Toggle */}
          <button
            onClick={onToggleDarkMode}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title={darkMode ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
