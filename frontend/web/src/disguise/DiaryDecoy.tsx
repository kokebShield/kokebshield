import { useState } from 'react';
import './EthCalendar/cycle.css';

type DiaryEntry = {
  id: string;
  date: string;
  savedAt?: string;
  mood: string;
  title: string;
  body: string;
};

const DIARY_KEY = 'cycle_diary_entries_v1';
const MOODS = ['Calm', 'Grateful', 'Busy', 'Tired', 'Hopeful'];

const SAMPLE_DIARY: DiaryEntry[] = [
  {
    id: 'd-1',
    date: '2026-12-03',
    mood: 'Grateful',
    title: 'Morning buna & errands',
    body: 'Stopped by the market for fresh coffee beans and Shiro, then walked home before the sun got too strong.',
  },
  {
    id: 'd-2',
    date: '2026-12-01',
    mood: 'Calm',
    title: 'Quiet evening reading',
    body: 'Made ginger tea after dinner and finished two chapters before sleeping early.',
  },
];

function formatSavedAt(entry: DiaryEntry): string {
  const value = entry.savedAt ?? `${entry.date}T12:00:00`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return entry.date;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function loadDiary(): DiaryEntry[] {
  try {
    const raw = localStorage.getItem(DIARY_KEY);
    if (!raw) return SAMPLE_DIARY;
    const parsed = JSON.parse(raw) as DiaryEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SAMPLE_DIARY;
  } catch {
    return SAMPLE_DIARY;
  }
}

export function DiaryDecoy({ onBack }: { onBack: () => void }) {
  const [theme, setTheme] = useState<'light' | 'night'>(() => {
    try {
      return localStorage.getItem('cycle_theme') === 'night' ? 'night' : 'light';
    } catch {
      return 'light';
    }
  });
  const [entries, setEntries] = useState<DiaryEntry[]>(loadDiary);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState('Calm');
  const [savedNotice, setSavedNotice] = useState('');

  const toggleTheme = () => {
    const next = theme === 'light' ? 'night' : 'light';
    setTheme(next);
    try {
      localStorage.setItem('cycle_theme', next);
    } catch {
      // Ignore storage errors
    }
  };

  const saveEntry = () => {
    if (!title.trim() && !body.trim()) return;
    const nextEntry: DiaryEntry = {
      id: `d-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      savedAt: new Date().toISOString(),
      mood,
      title: title.trim() || 'Daily note',
      body: body.trim(),
    };
    const next = [nextEntry, ...entries];
    setEntries(next);
    try {
      localStorage.setItem(DIARY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    setTitle('');
    setBody('');
    setSavedNotice('Note saved to your diary.');
  };

  return (
    <div className="cycle-shell" data-theme={theme}>
      <div className="cycle-layout">
        <aside className="cycle-sidebar">
          <div className="cycle-sidebar-top">
            <div className="cycle-brand">
              <span className="cycle-brand-mark" aria-hidden="true" />
              <span className="cycle-brand-name">My Diary</span>
            </div>
            <nav className="cycle-nav" aria-label="Diary navigation">
              <button type="button" className="cycle-nav-item active" aria-current="page">
                Writing dashboard
              </button>
              <button type="button" className="cycle-nav-item" onClick={toggleTheme}>
                {theme === 'light' ? 'Night mode' : 'Light mode'}
              </button>
              <button type="button" className="cycle-nav-item" onClick={onBack}>
                Back to calendar
              </button>
            </nav>
          </div>
          <span className="cycle-sidebar-foot">Private on this device</span>
        </aside>

        <main className="cycle-main">
        <header className="cycle-topbar">
          <div>
            <p className="cycle-eyebrow">PERSONAL JOURNAL</p>
            <h1 className="cycle-date-heading">My Diary</h1>
            <p className="cycle-eth-sub">Private daily notes and reflections</p>
          </div>
        </header>

        <div className="cycle-dashboard-grid">
          <section className="cycle-card cycle-entry-card" aria-label="Write diary entry">
            <p className="cycle-eyebrow">WRITE TODAY</p>
            <div className="cycle-chips-wrap">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`cycle-choice-chip${mood === m ? ' active' : ''}`}
                  onClick={() => setMood(m)}
                >
                  {m}
                </button>
              ))}
            </div>
            <input
              type="text"
              aria-label="Diary title"
              placeholder="Title (e.g. Today's thoughts)"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setSavedNotice('');
              }}
              style={{
                width: '100%',
                minHeight: '42px',
                padding: '0 12px',
                borderRadius: '10px',
                border: '1px solid var(--c-border)',
                background: 'var(--c-input-bg)',
                color: 'var(--c-text)',
                font: 'inherit',
              }}
            />
            <textarea
              aria-label="Diary notes"
              className="cycle-textarea"
              rows={5}
              placeholder="Write whatever is on your mind today..."
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setSavedNotice('');
              }}
            />
            <button type="button" className="cycle-btn-primary" onClick={saveEntry}>
              Save to diary
            </button>
            {savedNotice && (
              <p className="cycle-eth-sub" role="status">
                {savedNotice}
              </p>
            )}
          </section>

          <aside className="cycle-right-col" aria-label="Recent diary notes">
            {entries.map((entry) => (
              <article key={entry.id} className="cycle-card cycle-entry-card">
                <div className="cycle-avg-row" style={{ borderTop: 0, paddingTop: 0 }}>
                  <time className="cycle-eyebrow" dateTime={entry.savedAt ?? entry.date}>
                    Saved {formatSavedAt(entry)}
                  </time>
                  <span className="cycle-chip-tag">{entry.mood}</span>
                </div>
                <h2 className="cycle-countdown-title">{entry.title}</h2>
                <p className="cycle-eth-sub">{entry.body}</p>
              </article>
            ))}
          </aside>
        </div>
        </main>
      </div>
    </div>
  );
}
