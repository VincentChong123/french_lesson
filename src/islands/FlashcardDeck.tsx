import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Flashcard } from '../lib/extractCards';
import { initVoices, speakFrench } from '../lib/frenchTts';

type CardStatus = 'learning' | 'mastered';

interface Props {
  cards: Flashcard[];
  lessonId: string;
}

const STORAGE_KEY = 'french_lesson_progress_v1';
const USER_KEY = 'french_lesson_user_id';

function loadLocalProgress(): Record<string, Record<string, CardStatus>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalProgress(all: Record<string, Record<string, CardStatus>>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors
  }
}

export default function FlashcardDeck({ cards, lessonId }: Props) {
  const [order, setOrder] = useState<number[]>(() => cards.map((_, i) => i));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [onlyLearning, setOnlyLearning] = useState(false);
  const [progress, setProgress] = useState<Record<string, CardStatus>>({});
  const [userId, setUserId] = useState('');
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'synced' | 'offline'>('local');

  useEffect(() => {
    initVoices();
    const all = loadLocalProgress();
    setProgress(all[lessonId] ?? {});

    const savedUser = localStorage.getItem(USER_KEY) ?? '';
    setUserId(savedUser);

    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((authData: { user?: { email?: string } | null } | null) => {
        const email = authData?.user?.email ?? null;
        setSignedInEmail(email);

        if (!email && !savedUser) return null;
        const query = email
          ? `lessonId=${encodeURIComponent(lessonId)}`
          : `userId=${encodeURIComponent(savedUser)}&lessonId=${encodeURIComponent(lessonId)}`;

        return fetch(`/api/progress?${query}`, { credentials: 'same-origin' })
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { progress?: Record<string, CardStatus>; synced?: boolean } | null) => {
            if (data?.progress && Object.keys(data.progress).length > 0) {
              setProgress((prev) => {
                const merged = { ...prev, ...data.progress };
                const nextAll = loadLocalProgress();
                nextAll[lessonId] = merged;
                saveLocalProgress(nextAll);
                return merged;
              });
            }
            if (data?.synced) setSyncStatus('synced');
          });
      })
      .catch(() => {
        if (savedUser) setSyncStatus('offline');
      });
  }, [lessonId]);

  const visibleIndices = useMemo(() => {
    if (!onlyLearning) return order;
    const filtered = order.filter((idx) => progress[cards[idx]?.id] !== 'mastered');
    return filtered.length > 0 ? filtered : order;
  }, [order, onlyLearning, progress, cards]);

  const safeIndex = Math.min(index, Math.max(0, visibleIndices.length - 1));
  const currentCard = cards[visibleIndices[safeIndex]];

  const masteredCount = useMemo(
    () => cards.filter((c) => progress[c.id] === 'mastered').length,
    [cards, progress]
  );

  if (!cards.length || !currentCard) {
    return null;
  }

  const pct = Math.round((masteredCount / cards.length) * 100);
  const currentStatus = progress[currentCard.id];

  function updateCardStatus(status: CardStatus) {
    const nextLesson = { ...progress, [currentCard.id]: status };
    setProgress(nextLesson);

    const all = loadLocalProgress();
    all[lessonId] = nextLesson;
    saveLocalProgress(all);

    if (signedInEmail || userId.trim()) {
      fetch('/api/progress', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userId.trim() || undefined,
          lessonId,
          cardKey: currentCard.id,
          status,
        }),
      })
        .then((res) => res.json())
        .then((data: { synced?: boolean }) => {
          setSyncStatus(data.synced ? 'synced' : 'local');
        })
        .catch(() => setSyncStatus('offline'));
    }

    setFlipped(false);
    setIndex((prev) => (prev + 1) % visibleIndices.length);
  }

  function shuffleDeck() {
    const copy = [...order];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setOrder(copy);
    setIndex(0);
    setFlipped(false);
  }

  function handleUserIdChange(nextId: string) {
    setUserId(nextId);
    try {
      localStorage.setItem(USER_KEY, nextId);
    } catch {
      // ignore
    }
  }

  return (
    <section class="fc-deck" aria-label="Interactive Flashcards">
      <div class="fc-deck__top">
        <strong>Flashcards ({safeIndex + 1} / {visibleIndices.length})</strong>
        <div class="fc-deck__stats">
          <span>Mastered: {masteredCount} / {cards.length} ({pct}%)</span>
          <button
            type="button"
            class="btn"
            onClick={() => {
              setOnlyLearning((v) => !v);
              setIndex(0);
              setFlipped(false);
            }}
          >
            {onlyLearning ? 'Show All' : 'Filter: Unmastered'}
          </button>
          <button type="button" class="btn" onClick={shuffleDeck}>
            Shuffle
          </button>
        </div>
      </div>

      <div class="fc-progress" aria-label={`Mastery ${pct}%`}>
        <div class="fc-progress__bar" style={{ width: `${pct}%` }} />
      </div>

      <div
        class="fc-card"
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            setFlipped((f) => !f);
          } else if (e.key === 'ArrowRight') {
            setFlipped(false);
            setIndex((prev) => (prev + 1) % visibleIndices.length);
          } else if (e.key === 'ArrowLeft') {
            setFlipped(false);
            setIndex((prev) => (prev - 1 + visibleIndices.length) % visibleIndices.length);
          }
        }}
      >
        {currentStatus && (
          <span class={`fc-card__badge fc-card__badge--${currentStatus}`}>
            {currentStatus === 'mastered' ? 'Mastered' : 'Still Learning'}
          </span>
        )}

        <div class="fc-card__french">
          <span>{currentCard.french}</span>
          <button
            type="button"
            class="fc-card__tts"
            title={`Listen: ${currentCard.french}`}
            aria-label={`Pronounce ${currentCard.french} in French`}
            onClick={(e) => {
              e.stopPropagation();
              speakFrench(currentCard.french, e.currentTarget as HTMLElement);
            }}
          >
            🔊
          </button>
        </div>

        {flipped ? (
          <>
            {currentCard.phonics && <div class="fc-card__phonics">{currentCard.phonics}</div>}
            {currentCard.meaning && <div class="fc-card__meaning">{currentCard.meaning}</div>}
            {currentCard.extra && <div class="fc-card__extra">{currentCard.extra}</div>}
          </>
        ) : (
          <div class="fc-card__hint">Click card (or press Space) to reveal phonics &amp; meaning</div>
        )}
      </div>

      <div class="fc-controls">
        <div class="fc-controls__group">
          <button
            type="button"
            class="btn"
            onClick={() => {
              setFlipped(false);
              setIndex((prev) => (prev - 1 + visibleIndices.length) % visibleIndices.length);
            }}
          >
            ← Prev
          </button>
          <button
            type="button"
            class="btn"
            onClick={() => {
              setFlipped(false);
              setIndex((prev) => (prev + 1) % visibleIndices.length);
            }}
          >
            Next →
          </button>
        </div>

        <div class="fc-controls__group">
          <button
            type="button"
            class="btn fc-btn-learning"
            onClick={() => updateCardStatus('learning')}
          >
            Still Learning
          </button>
          <button
            type="button"
            class="btn fc-btn-mastered"
            onClick={() => updateCardStatus('mastered')}
          >
            ✓ Mastered
          </button>
        </div>
      </div>

      <div class="fc-sync">
        <span>
          Progress: saved locally
          {syncStatus === 'synced' ? ' & synced to Cloudflare D1' : ''}
          {syncStatus === 'offline' ? ' (sync offline)' : ''}
        </span>
        {signedInEmail ? (
          <span>Signed in as {signedInEmail}</span>
        ) : (
          <label>
            Sync ID:{' '}
            <input
              type="text"
              class="fc-sync__input"
              placeholder="optional username"
              value={userId}
              onInput={(e) => handleUserIdChange((e.target as HTMLInputElement).value)}
            />
          </label>
        )}
      </div>
    </section>
  );
}
