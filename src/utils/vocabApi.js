async function fetchDictionaryInfo(word) {
  try {
    const cleanWord = encodeURIComponent(word.trim().toLowerCase());
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${cleanWord}`);
    if (!res.ok) return { phonetic: '', example: '' };

    const data = await res.json();
    const entry = Array.isArray(data) ? data[0] : null;
    if (!entry) return { phonetic: '', example: '' };

    let phonetic = entry.phonetic || '';
    if (!phonetic && Array.isArray(entry.phonetics)) {
      const found = entry.phonetics.find((p) => p.text);
      if (found) phonetic = found.text;
    }

    let example = '';
    if (Array.isArray(entry.meanings)) {
      for (const meaning of entry.meanings) {
        const defWithEx = meaning.definitions?.find((d) => d.example);
        if (defWithEx?.example) {
          example = defWithEx.example;
          break;
        }
      }
    }

    return { phonetic, example };
  } catch {
    return { phonetic: '', example: '' };
  }
}

async function fetchVietnameseTranslation(word) {
  try {
    const q = encodeURIComponent(word.trim());
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${q}&langpair=en|vi`
    );
    if (!res.ok) return '';
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (!translated || translated.toLowerCase() === word.trim().toLowerCase()) {
      return '';
    }
    return translated.trim();
  } catch {
    return '';
  }
}

export async function enrichSingleWord(item) {
  const needsMeaning = !item.definition?.trim();
  const needsDict = !item.phonetic?.trim() || !item.example?.trim();

  const [translated, dictInfo] = await Promise.all([
    needsMeaning ? fetchVietnameseTranslation(item.term) : Promise.resolve(item.definition),
    needsDict
      ? fetchDictionaryInfo(item.term)
      : Promise.resolve({ phonetic: item.phonetic, example: item.example }),
  ]);

  return {
    ...item,
    definition: item.definition?.trim() ? item.definition : translated || '',
    phonetic: item.phonetic?.trim() ? item.phonetic : dictInfo.phonetic || '',
    example: item.example?.trim() ? item.example : dictInfo.example || '',
  };
}

export async function enrichVocabList(items, onProgress) {
  const updated = [...items];
  const batchSize = 3;

  for (let i = 0; i < updated.length; i += batchSize) {
    const batch = updated.slice(i, i + batchSize);
    const enrichedBatch = await Promise.all(
      batch.map((item) => enrichSingleWord(item))
    );
    for (let j = 0; j < enrichedBatch.length; j += 1) {
      updated[i + j] = enrichedBatch[j];
    }
    if (onProgress) {
      onProgress(Math.min(i + batchSize, updated.length), updated.length);
    }
  }

  return updated;
}
