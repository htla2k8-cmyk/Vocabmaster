import { useState, useEffect, useCallback } from 'react';
import {
  seedInitialDataIfNeeded,
  getDecksWithStats,
  getCardsByDeck,
} from './db/database';
import Navbar from './components/Navbar';
import DeckList from './components/DeckList';
import DeckDetail from './components/DeckDetail';
import FlashcardsMode from './components/FlashcardsMode';
import QuizMode from './components/QuizMode';
import MatchMode from './components/MatchMode';
import TestMode from './components/TestMode';

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('vocabmaster_theme');
    if (saved) return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [speechSettings, setSpeechSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('vocabmaster_speech');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return { lang: 'en-US', rate: 1.0 };
  });

  const [decks, setDecks] = useState([]);
  const [selectedDeckId, setSelectedDeckId] = useState(null);
  const [deckCards, setDeckCards] = useState([]);
  const [studyMode, setStudyMode] = useState(null); // null | 'flashcards' | 'quiz' | 'match' | 'test'
  const [studyFilter, setStudyFilter] = useState('all');
  const [quizInitialMode, setQuizInitialMode] = useState('choice');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('vocabmaster_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const handleUpdateSpeechSettings = (next) => {
    setSpeechSettings(next);
    localStorage.setItem('vocabmaster_speech', JSON.stringify(next));
  };

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);

  const loadDecks = useCallback(async () => {
    const data = await getDecksWithStats();
    setDecks(data);
  }, []);

  const loadSelectedCards = useCallback(async (deckId) => {
    if (!deckId) {
      setDeckCards([]);
      return;
    }
    const cards = await getCardsByDeck(deckId);
    setDeckCards(cards);
  }, []);

  useEffect(() => {
    (async () => {
      await seedInitialDataIfNeeded();
      await loadDecks();
    })();
  }, [loadDecks]);

  useEffect(() => {
    loadSelectedCards(selectedDeckId);
  }, [selectedDeckId, loadSelectedCards]);

  const handleDataChanged = async () => {
    await loadDecks();
    if (selectedDeckId) {
      await loadSelectedCards(selectedDeckId);
    }
  };

  const selectedDeck = decks.find((d) => d.id === selectedDeckId) || null;

  const getFilteredStudyCards = () => {
    if (studyFilter === 'learning') {
      const learning = deckCards.filter((c) => !c.mastered);
      return learning.length > 0 ? learning : deckCards;
    }
    if (studyFilter === 'mastered') {
      const mastered = deckCards.filter((c) => c.mastered);
      return mastered.length > 0 ? mastered : deckCards;
    }
    return deckCards;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        speechSettings={speechSettings}
        onUpdateSpeechSettings={handleUpdateSpeechSettings}
        onGoHome={() => {
          setStudyMode(null);
          setSelectedDeckId(null);
        }}
        onDataChanged={handleDataChanged}
        onNotify={showToast}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!selectedDeck ? (
          <DeckList
            decks={decks}
            onSelectDeck={(id) => {
              setSelectedDeckId(id);
              setStudyMode(null);
            }}
            onDataChanged={handleDataChanged}
            onNotify={showToast}
          />
        ) : studyMode === 'flashcards' ? (
          <FlashcardsMode
            deckId={selectedDeck.id}
            deckTitle={selectedDeck.title}
            cards={deckCards}
            initialFilter={studyFilter}
            speechSettings={speechSettings}
            onExit={() => setStudyMode(null)}
            onGoToPractice={() => {
              setQuizInitialMode('mixed');
              setStudyMode('quiz');
            }}
            onCardsChanged={handleDataChanged}
          />
        ) : studyMode === 'quiz' ? (
          <QuizMode
            deckId={selectedDeck.id}
            deckTitle={selectedDeck.title}
            cards={getFilteredStudyCards()}
            initialMode={quizInitialMode}
            speechSettings={speechSettings}
            onExit={() => setStudyMode(null)}
            onGoToTest={() => setStudyMode('test')}
            onCardsChanged={handleDataChanged}
          />
        ) : studyMode === 'match' ? (
          <MatchMode
            deckId={selectedDeck.id}
            deckTitle={selectedDeck.title}
            cards={getFilteredStudyCards()}
            onExit={() => setStudyMode(null)}
          />
        ) : studyMode === 'test' ? (
          <TestMode
            deckTitle={selectedDeck.title}
            cards={getFilteredStudyCards()}
            speechSettings={speechSettings}
            onExit={() => setStudyMode(null)}
            onCardsChanged={handleDataChanged}
          />
        ) : (
          <DeckDetail
            deck={selectedDeck}
            cards={deckCards}
            speechSettings={speechSettings}
            onBack={() => setSelectedDeckId(null)}
            onStartMode={(mode, filter) => {
              setStudyFilter(filter);
              if (mode === 'quiz') setQuizInitialMode('choice');
              setStudyMode(mode);
            }}
            onCardsChanged={handleDataChanged}
            onNotify={showToast}
          />
        )}
      </main>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl text-sm font-semibold text-white transition-all ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900 dark:bg-indigo-600'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
