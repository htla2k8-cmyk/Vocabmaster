import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import * as XLSX from 'xlsx';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export const SEPARATORS = [
  { id: 'auto', label: 'Tự động nhận diện' },
  { id: '-', label: 'Dấu gạch ngang ( - )' },
  { id: ':', label: 'Dấu hai chấm ( : )' },
  { id: '\t', label: 'Tab ( \\t )' },
  { id: ',', label: 'Dấu phẩy ( , )' },
];

export async function extractRawTextFromFile(file) {
  const name = file.name.toLowerCase();

  if (name.endsWith('.txt') || name.endsWith('.csv')) {
    return file.text();
  }

  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const lines = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      for (const row of rows) {
        const cleaned = row.map((cell) => String(cell ?? '').trim()).filter(Boolean);
        if (cleaned.length > 0) {
          lines.push(cleaned.join('\t'));
        }
      }
    }
    return lines.join('\n');
  }

  if (name.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return result.value || '';
  }

  if (name.endsWith('.pdf')) {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pageTexts = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      // Group text items by approximate Y position so each visual line stays on its own line
      const linesByY = new Map();
      for (const item of textContent.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 4) * 4;
        if (!linesByY.has(y)) linesByY.set(y, []);
        linesByY.get(y).push(item.str);
      }
      const sortedYs = Array.from(linesByY.keys()).sort((a, b) => b - a);
      for (const y of sortedYs) {
        pageTexts.push(linesByY.get(y).join(' ').replace(/\s+/g, ' ').trim());
      }
    }
    return pageTexts.join('\n');
  }

  throw new Error('Định dạng file không được hỗ trợ. Vui lòng chọn .txt, .csv, .xlsx, .docx hoặc .pdf.');
}

function detectLineSeparator(line) {
  if (line.includes('\t')) return '\t';
  if (/\s+-\s+/.test(line)) return ' - ';
  if (line.includes(':')) return ':';
  if (line.includes('-')) return '-';
  if (line.includes(',')) return ',';
  return null;
}

export function parseVocabText(rawText, separator = 'auto') {
  if (!rawText?.trim()) return [];

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results = [];

  for (const rawLine of lines) {
    // Strip common leading bullet/numbering like "1. ", "- ", "* "
    const line = rawLine.replace(/^\d+[.)]\s+/, '').replace(/^[•*]\s+/, '').trim();
    if (!line) continue;

    // Skip obvious CSV/Excel header rows
    const lower = line.toLowerCase();
    if (
      lower === 'term\tdefinition' ||
      lower === 'word,meaning' ||
      lower === 'từ tiếng anh\tnghĩa tiếng việt'
    ) {
      continue;
    }

    const activeSep = separator === 'auto' ? detectLineSeparator(line) : separator;

    let term = '';
    let definition = '';
    let phonetic = '';
    let example = '';

    if (activeSep && line.includes(activeSep.trim() === '' ? '\t' : activeSep)) {
      const splitParts =
        activeSep === ' - '
          ? line.split(/\s+-\s+/)
          : line.split(activeSep);

      term = (splitParts[0] || '').trim();
      definition = (splitParts[1] || '').trim();
      if (splitParts[2]) phonetic = splitParts[2].trim();
      if (splitParts[3]) example = splitParts[3].trim();
    } else {
      term = line;
    }

    // Extract inline IPA if embedded in term, e.g. "accomplish /əˈkʌmplɪʃ/"
    const ipaMatch = term.match(/(\/[^/]+\/)/);
    if (ipaMatch && !phonetic) {
      phonetic = ipaMatch[1];
      term = term.replace(ipaMatch[1], '').trim();
    }

    if (term) {
      results.push({
        id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
        term,
        definition,
        phonetic,
        example,
      });
    }
  }

  return results;
}
