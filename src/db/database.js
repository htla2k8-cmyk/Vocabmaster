import Dexie from 'dexie';
import * as XLSX from 'xlsx';

export const db = new Dexie('VocabMasterDB');

db.version(1).stores({
  decks: '++id, title, createdAt, updatedAt',
  cards: '++id, deckId, term, mastered, createdAt',
});

db.version(2).stores({
  decks: '++id, title, createdAt, updatedAt',
  cards: '++id, deckId, term, mastered, createdAt',
  studyProgress: '&key, deckId, mode, updatedAt',
});

const SAMPLE_CARDS = [
  {
    term: 'accomplish',
    definition: 'hoàn thành, đạt được',
    phonetic: '/əˈkʌmplɪʃ/',
    example: 'She accomplished all her goals ahead of schedule.',
  },
  {
    term: 'collaborate',
    definition: 'hợp tác, cộng tác',
    phonetic: '/kəˈlæbəreɪt/',
    example: 'Our engineering teams collaborate closely on new features.',
  },
  {
    term: 'deadline',
    definition: 'hạn chót',
    phonetic: '/ˈdɛdlaɪn/',
    example: 'We must submit the project proposal before Friday’s deadline.',
  },
  {
    term: 'efficient',
    definition: 'hiệu quả, năng suất cao',
    phonetic: '/ɪˈfɪʃənt/',
    example: 'The new software provides a much more efficient workflow.',
  },
  {
    term: 'negotiate',
    definition: 'đàm phán, thương lượng',
    phonetic: '/nɪˈɡoʊʃieɪt/',
    example: 'Both companies agreed to negotiate a fair contract.',
  },
  {
    term: 'strategy',
    definition: 'chiến lược',
    phonetic: '/ˈstrætədʒi/',
    example: 'They developed a long-term marketing strategy for Asia.',
  },
];

export async function seedInitialDataIfNeeded() {
  const seededFlag = localStorage.getItem('vocabmaster_seeded_v1');
  if (seededFlag) return;

  const deckCount = await db.decks.count();
  if (deckCount === 0) {
    const now = Date.now();
    const deckId = await db.decks.add({
      title: 'Từ vựng Công sở & TOEIC (Mẫu)',
      description: 'Bộ thẻ mẫu giúp bạn trải nghiệm ngay Flashcards, Quiz và Ghép thẻ.',
      createdAt: now,
      updatedAt: now,
    });

    await db.cards.bulkAdd(
      SAMPLE_CARDS.map((card, idx) => ({
        deckId,
        term: card.term,
        definition: card.definition,
        phonetic: card.phonetic,
        example: card.example,
        mastered: idx < 2,
        reviewCount: idx < 2 ? 1 : 0,
        lastReviewedAt: idx < 2 ? now : null,
        createdAt: now + idx,
      }))
    );
  }

  localStorage.setItem('vocabmaster_seeded_v1', '1');
}

export async function getDecksWithStats() {
  const [decks, cards] = await Promise.all([
    db.decks.orderBy('updatedAt').reverse().toArray(),
    db.cards.toArray(),
  ]);

  const statsMap = new Map();
  for (const card of cards) {
    const entry = statsMap.get(card.deckId) || { total: 0, mastered: 0 };
    entry.total += 1;
    if (card.mastered) entry.mastered += 1;
    statsMap.set(card.deckId, entry);
  }

  return decks.map((deck) => {
    const stats = statsMap.get(deck.id) || { total: 0, mastered: 0 };
    return {
      ...deck,
      totalCards: stats.total,
      masteredCards: stats.mastered,
    };
  });
}

export async function createDeck(title, description = '') {
  const now = Date.now();
  return db.decks.add({
    title: title.trim(),
    description: description.trim(),
    createdAt: now,
    updatedAt: now,
  });
}

export async function updateDeck(deckId, { title, description }) {
  return db.decks.update(deckId, {
    title: title.trim(),
    description: (description ?? '').trim(),
    updatedAt: Date.now(),
  });
}

export async function deleteDeck(deckId) {
  await db.transaction('rw', db.decks, db.cards, db.studyProgress, async () => {
    await db.cards.where('deckId').equals(deckId).delete();
    await db.studyProgress.where('deckId').equals(deckId).delete();
    await db.decks.delete(deckId);
  });
}

export async function saveStudyProgress(deckId, mode, data) {
  if (!deckId || !mode) return;
  await db.studyProgress.put({
    key: `${deckId}_${mode}`,
    deckId,
    mode,
    data,
    updatedAt: Date.now(),
  });
}

export async function getStudyProgress(deckId, mode) {
  if (!deckId || !mode) return null;
  const record = await db.studyProgress.get(`${deckId}_${mode}`);
  return record?.data || null;
}

export async function clearStudyProgress(deckId, mode) {
  if (!deckId || !mode) return;
  await db.studyProgress.delete(`${deckId}_${mode}`);
}

export async function resetDeckProgress(deckId) {
  if (!deckId) return;
  await db.transaction('rw', db.cards, db.studyProgress, async () => {
    await db.cards.where('deckId').equals(deckId).modify({
      mastered: false,
      reviewCount: 0,
      lastReviewedAt: null,
    });
    await db.studyProgress.where('deckId').equals(deckId).delete();
  });
}

export async function getCardsByDeck(deckId) {
  return db.cards.where('deckId').equals(deckId).sortBy('createdAt');
}

export async function addCardsToDeck(deckId, cards) {
  const now = Date.now();
  const payload = cards
    .filter((c) => c.term?.trim() && c.definition?.trim())
    .map((c, idx) => ({
      deckId,
      term: c.term.trim(),
      definition: c.definition.trim(),
      phonetic: (c.phonetic || '').trim(),
      example: (c.example || '').trim(),
      mastered: Boolean(c.mastered),
      reviewCount: c.reviewCount || 0,
      lastReviewedAt: c.lastReviewedAt || null,
      createdAt: now + idx,
    }));

  if (payload.length === 0) return 0;

  await db.transaction('rw', db.decks, db.cards, async () => {
    await db.cards.bulkAdd(payload);
    await db.decks.update(deckId, { updatedAt: now });
  });

  return payload.length;
}

export async function updateCard(cardId, updates) {
  const card = await db.cards.get(cardId);
  if (!card) return;
  await db.transaction('rw', db.decks, db.cards, async () => {
    await db.cards.update(cardId, updates);
    await db.decks.update(card.deckId, { updatedAt: Date.now() });
  });
}

export async function deleteCard(cardId) {
  const card = await db.cards.get(cardId);
  if (!card) return;
  await db.transaction('rw', db.decks, db.cards, async () => {
    await db.cards.delete(cardId);
    await db.decks.update(card.deckId, { updatedAt: Date.now() });
  });
}

export async function toggleCardMastered(cardId, mastered) {
  return db.cards.update(cardId, {
    mastered,
    lastReviewedAt: Date.now(),
  });
}

export async function recordCardReview(cardId, isCorrect) {
  const card = await db.cards.get(cardId);
  if (!card) return;
  return db.cards.update(cardId, {
    reviewCount: (card.reviewCount || 0) + 1,
    mastered: isCorrect ? true : card.mastered,
    lastReviewedAt: Date.now(),
  });
}

export async function exportAllDataToJson() {
  const [decks, cards] = await Promise.all([db.decks.toArray(), db.cards.toArray()]);
  const cardsByDeck = new Map();
  for (const card of cards) {
    const list = cardsByDeck.get(card.deckId) || [];
    list.push({
      term: card.term,
      definition: card.definition,
      phonetic: card.phonetic || '',
      example: card.example || '',
      mastered: Boolean(card.mastered),
      reviewCount: card.reviewCount || 0,
    });
    cardsByDeck.set(card.deckId, list);
  }

  return {
    app: 'VocabMaster',
    version: 1,
    exportedAt: new Date().toISOString(),
    decks: decks.map((d) => ({
      title: d.title,
      description: d.description || '',
      cards: cardsByDeck.get(d.id) || [],
    })),
  };
}

export async function exportAllDataToXlsx() {
  const [decks, cards] = await Promise.all([db.decks.toArray(), db.cards.toArray()]);
  const deckMap = new Map(decks.map((d) => [d.id, d]));

  const rows = cards.map((card) => {
    const deck = deckMap.get(card.deckId);
    return {
      'Bộ thẻ (Deck)': deck?.title || 'Chưa phân loại',
      'Mô tả bộ thẻ': deck?.description || '',
      'Từ tiếng Anh': card.term,
      'Nghĩa tiếng Việt': card.definition,
      'Phiên âm IPA': card.phonetic || '',
      'Câu ví dụ': card.example || '',
      'Đã thuộc': card.mastered ? 'Có' : 'Chưa',
    };
  });

  if (rows.length === 0) {
    rows.push({
      'Bộ thẻ (Deck)': 'Ví dụ',
      'Mô tả bộ thẻ': '',
      'Từ tiếng Anh': 'example',
      'Nghĩa tiếng Việt': 'ví dụ',
      'Phiên âm IPA': '/ɪɡˈzæmpəl/',
      'Câu ví dụ': 'This is an example.',
      'Đã thuộc': 'Chưa',
    });
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'VocabMaster');
  XLSX.writeFile(workbook, `vocabmaster-backup-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function importBackupFromJson(jsonData) {
  if (!jsonData || !Array.isArray(jsonData.decks)) {
    throw new Error('File JSON không đúng định dạng sao lưu của VocabMaster.');
  }

  let importedDecks = 0;
  let importedCards = 0;
  const now = Date.now();

  await db.transaction('rw', db.decks, db.cards, async () => {
    for (const deckData of jsonData.decks) {
      if (!deckData.title) continue;
      const deckId = await db.decks.add({
        title: String(deckData.title).trim(),
        description: String(deckData.description || '').trim(),
        createdAt: now,
        updatedAt: now,
      });
      importedDecks += 1;

      if (Array.isArray(deckData.cards) && deckData.cards.length > 0) {
        const validCards = deckData.cards
          .filter((c) => c.term && c.definition)
          .map((c, idx) => ({
            deckId,
            term: String(c.term).trim(),
            definition: String(c.definition).trim(),
            phonetic: String(c.phonetic || '').trim(),
            example: String(c.example || '').trim(),
            mastered: Boolean(c.mastered),
            reviewCount: Number(c.reviewCount) || 0,
            lastReviewedAt: null,
            createdAt: now + idx,
          }));
        if (validCards.length > 0) {
          await db.cards.bulkAdd(validCards);
          importedCards += validCards.length;
        }
      }
    }
  });

  return { importedDecks, importedCards };
}

export async function importBackupFromXlsx(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) throw new Error('File Excel không có dữ liệu.');

  const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
  if (!rows.length) throw new Error('File Excel trống.');

  const grouped = new Map();
  for (const row of rows) {
    const deckTitle = String(row['Bộ thẻ (Deck)'] || row['Deck'] || 'Bộ thẻ nhập từ Excel').trim();
    const deckDesc = String(row['Mô tả bộ thẻ'] || row['Description'] || '').trim();
    const term = String(row['Từ tiếng Anh'] || row['Term'] || row['Word'] || '').trim();
    const definition = String(row['Nghĩa tiếng Việt'] || row['Definition'] || row['Meaning'] || '').trim();
    const phonetic = String(row['Phiên âm IPA'] || row['Phonetic'] || row['IPA'] || '').trim();
    const example = String(row['Câu ví dụ'] || row['Example'] || '').trim();
    const masteredVal = String(row['Đã thuộc'] || row['Mastered'] || '').toLowerCase();
    const mastered = ['có', 'yes', 'true', '1'].includes(masteredVal);

    if (!term || !definition) continue;

    if (!grouped.has(deckTitle)) {
      grouped.set(deckTitle, { title: deckTitle, description: deckDesc, cards: [] });
    }
    grouped.get(deckTitle).cards.push({ term, definition, phonetic, example, mastered });
  }

  return importBackupFromJson({ decks: Array.from(grouped.values()) });
}
