import React, { useEffect, useState } from 'react';
import { limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { ArrowLeft, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import {
  type Flashcard,
  type FlashcardDeck,
  getTrackInfo,
  type UserProfile,
} from '../types/fedprep';
import { generateAiFlashcards } from '../lib/api';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import {
  addCardToDeck,
  collectionRef,
  createFlashcardDeck,
  deleteFlashcardDeck,
  recordStudyProgress,
  reviewFlashcardSM2,
} from '../lib/firestoreSync';

interface FlashcardsViewProps {
  uid: string;
  profile: UserProfile;
  decks: FlashcardDeck[];
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({ uid, profile, decks }) => {
  const trackInfo = getTrackInfo(profile.examTrack);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // Create Deck form
  const [deckTitle, setDeckTitle] = useState('');
  const [deckSubject, setDeckSubject] = useState(trackInfo.subjects[0] || 'Physics');
  const [deckTopic, setDeckTopic] = useState('');
  const [creating, setCreating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Add manual card
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newHint, setNewHint] = useState('');
  const [addingCard, setAddingCard] = useState(false);

  const selectedDeck = decks.find((d) => d.id === selectedDeckId) || null;

  useEffect(() => {
    if (!trackInfo.subjects.includes(deckSubject)) {
      setDeckSubject(trackInfo.subjects[0] || 'Physics');
    }
  }, [trackInfo.subjects, deckSubject]);

  useEffect(() => {
    if (!selectedDeckId) {
      setCards([]);
      return;
    }
    const path = `users/${uid}/flashcardDecks/${selectedDeckId}/cards`;
    const q = query(
      collectionRef(uid, `flashcardDecks/${selectedDeckId}/cards`),
      where('ownerId', '==', uid),
      orderBy('nextReviewAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setCards(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Flashcard, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [uid, selectedDeckId]);

  const handleCreateManualDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deckTitle.trim() || creating) return;
    setCreating(true);
    setGenError(null);
    try {
      const id = await createFlashcardDeck({
        uid,
        title: deckTitle.trim(),
        subject: deckSubject,
        description: `${deckSubject} active-recall deck`,
      });
      setDeckTitle('');
      setSelectedDeckId(id);
    } finally {
      setCreating(false);
    }
  };

  const handleGenerateAiDeck = async () => {
    const topicText = (deckTopic.trim() || deckTitle.trim());
    if (!topicText || creating) {
      setGenError('Enter a deck title or topic first.');
      return;
    }
    setCreating(true);
    setGenError(null);
    try {
      const { cards: generated } = await generateAiFlashcards({
        examTrack: profile.examTrack,
        subject: deckSubject,
        topic: topicText,
        count: 6,
      });
      if (generated.length === 0) {
        setGenError('No cards returned. Please try another topic.');
        return;
      }
      const id = await createFlashcardDeck({
        uid,
        title: deckTitle.trim() || `${deckSubject}: ${topicText}`,
        subject: deckSubject,
        description: `AI-generated ${deckSubject} deck for ${topicText}`,
        initialCards: generated,
      });
      setDeckTitle('');
      setDeckTopic('');
      setSelectedDeckId(id);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Failed to generate flashcards.');
    } finally {
      setCreating(false);
    }
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeckId || !newFront.trim() || !newBack.trim() || addingCard) return;
    setAddingCard(true);
    try {
      await addCardToDeck({
        uid,
        deckId: selectedDeckId,
        front: newFront.trim(),
        back: newBack.trim(),
        hint: newHint.trim(),
      });
      setNewFront('');
      setNewBack('');
      setNewHint('');
    } finally {
      setAddingCard(false);
    }
  };

  const handleRate = async (quality: 1 | 3 | 4 | 5) => {
    const card = cards[reviewIdx % Math.max(1, cards.length)];
    if (!selectedDeckId || !card) return;
    await reviewFlashcardSM2({
      uid,
      deckId: selectedDeckId,
      cardId: card.id,
      currentReps: card.repetitions,
      currentInterval: card.intervalDays,
      currentEase: card.easeFactor,
      quality,
    });
    await recordStudyProgress(uid, profile, { addMinutes: 1 });
    setFlipped(false);
    setShowHint(false);
    setReviewIdx((i) => (cards.length > 0 ? (i + 1) % cards.length : 0));
  };

  // Active Deck Study Mode
  if (selectedDeck) {
    const currentCard = cards[reviewIdx % Math.max(1, cards.length)] || null;
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setSelectedDeckId(null);
              setReviewIdx(0);
              setFlipped(false);
              setShowHint(false);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            All Decks
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {selectedDeck.subject} &middot; {cards.length} cards
          </span>
        </div>

        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {selectedDeck.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {selectedDeck.description}
          </p>
        </div>

        {currentCard ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>Card {(reviewIdx % cards.length) + 1} of {cards.length}</span>
              <span>Interval: {currentCard.intervalDays}d &middot; Reps: {currentCard.repetitions}</span>
            </div>

            <div
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
              className="perspective-1000 cursor-pointer select-none"
            >
              <div
                className={`relative min-h-[260px] w-full transition-transform duration-500 transform-style-3d ${
                  flipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front */}
                <div className="absolute inset-0 backface-hidden rounded-3xl border-2 border-blue-200 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-8 flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-semibold text-blue-600 dark:text-sky-400 mb-3">
                    Question / Prompt
                  </span>
                  <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
                    {currentCard.front}
                  </p>
                  {showHint && currentCard.hint && (
                    <p className="mt-4 text-xs font-medium text-amber-600 dark:text-amber-400">
                      Hint: {currentCard.hint}
                    </p>
                  )}
                  <span className="mt-6 text-xs text-slate-400">
                    Click card to reveal answer
                  </span>
                </div>

                {/* Back */}
                <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl border-2 border-teal-300 dark:border-teal-700 bg-teal-50/90 dark:bg-[#0E2429] card-3d p-8 flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-semibold text-teal-700 dark:text-teal-300 mb-3">
                    Answer
                  </span>
                  <p className="text-base sm:text-lg text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                    {currentCard.back}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {currentCard.hint && !flipped && (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="btn-3d btn-3d-amber rounded-xl px-3.5 py-2 text-xs font-semibold"
                  >
                    Show Hint
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="btn-3d btn-3d-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Flip
                </button>
              </div>

              {flipped && (
                <div className="grid grid-cols-4 gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => handleRate(1)}
                    className="btn-3d btn-3d-rose rounded-xl px-3.5 py-2 text-xs font-bold"
                  >
                    Again
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRate(3)}
                    className="btn-3d btn-3d-amber rounded-xl px-3.5 py-2 text-xs font-bold"
                  >
                    Hard
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRate(4)}
                    className="btn-3d btn-3d-teal rounded-xl px-3.5 py-2 text-xs font-bold"
                  >
                    Good
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRate(5)}
                    className="btn-3d btn-3d-primary rounded-xl px-3.5 py-2 text-xs font-bold"
                  >
                    Easy
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-blue-200 dark:border-slate-700 p-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              This deck has no cards yet. Add your first flashcard below.
            </p>
          </div>
        )}

        {/* Add card form */}
        <form
          onSubmit={handleAddCard}
          className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Add card to deck
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newFront}
              onChange={(e) => setNewFront(e.target.value)}
              placeholder="Front (question or formula)"
              className="h-10 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={newBack}
              onChange={(e) => setNewBack(e.target.value)}
              placeholder="Back (concise answer)"
              className="h-10 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newHint}
              onChange={(e) => setNewHint(e.target.value)}
              placeholder="Optional hint"
              className="h-10 flex-1 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={addingCard || !newFront.trim() || !newBack.trim()}
              className="btn-3d btn-3d-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Card
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Spaced-Repetition Flashcards
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          SM-2 review intervals sync automatically between Android and Web.
        </p>
      </div>

      {/* Create / Generate Deck */}
      <form
        onSubmit={handleCreateManualDeck}
        className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Create or generate a deck
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            type="text"
            value={deckTitle}
            onChange={(e) => setDeckTitle(e.target.value)}
            placeholder="Deck title (e.g., Organic Reactions)"
            className="h-10 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
          />
          <select
            aria-label="Subject"
            value={deckSubject}
            onChange={(e) => setDeckSubject(e.target.value)}
            className="h-10 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
          >
            {trackInfo.subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <input
            type="text"
            value={deckTopic}
            onChange={(e) => setDeckTopic(e.target.value)}
            placeholder="Topic for AI cards (optional)"
            className="h-10 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={creating}
            onClick={handleGenerateAiDeck}
            className="btn-3d btn-3d-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold"
          >
            <RefreshCw className={`h-4 w-4 ${creating ? 'animate-spin' : ''}`} />
            Generate 6 Cards with AI
          </button>
          <button
            type="submit"
            disabled={creating || !deckTitle.trim()}
            className="btn-3d btn-3d-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            Create Empty Deck
          </button>
          {genError && <p className="text-xs text-rose-600 dark:text-rose-400">{genError}</p>}
        </div>
      </form>

      {/* Decks Grid */}
      {decks.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-blue-200 dark:border-slate-700 p-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No flashcard decks yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Generate your first AI deck above or load the Starter Pack from the Home dashboard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {decks.map((d) => (
            <div
              key={d.id}
              onClick={() => {
                setSelectedDeckId(d.id);
                setReviewIdx(0);
                setFlipped(false);
              }}
              className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5 cursor-pointer hover:border-blue-400 dark:hover:border-sky-500 transition-colors flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-blue-600 dark:text-sky-400 tabular-nums">
                    {d.subject} &middot; {d.cardCount} cards
                  </p>
                  <button
                    type="button"
                    aria-label="Delete deck"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteFlashcardDeck(uid, d.id);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-white">
                  {d.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {d.description}
                </p>
              </div>
              <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
                Open deck &rarr;
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
