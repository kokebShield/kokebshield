// OWNER: Sosi & Elsa | TASK: C1 / B2 / B4 / B6 / B7
import type { Language } from '@safe-path/shared';
import { useEffect, useState } from 'react';
import { KokebLogo, PasswordEyeIcon } from '../components/KokebLogo.js';
import { initAutoLock } from '../lib/autoLock.js';
import { getLocaleUi, isTranslationPending } from '../lib/i18n.js';
import {
  clearDualPinStore,
  hashPin,
  loadDualPinStore,
  saveDualPinStore,
  validatePinFormat,
} from '../lib/pinCrypto.js';
import { initShakeToExit, quickExit } from '../lib/quickExit.js';
import { wipeLocalData } from '../lib/wipe.js';
import { CarePage } from './care/CarePage.js';
import { DirectoryPage } from './directory/DirectoryPage.js';
import { HelperPage, type TimingStatus } from './helper/HelperPage.js';
import { PassportPage } from './passport/PassportPage.js';
import { RightsPage } from './rights/RightsPage.js';
import { PrivacyNotice } from './trust/PrivacyNotice.js';
import { VaultPage } from './vault/VaultPage.js';

type View = 'helper' | 'care' | 'directory' | 'more' | 'passport' | 'rights' | 'vault' | 'trust';

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem('cycle_lang') ?? localStorage.getItem('calc_plus_lang');
    if (saved === 'en' || saved === 'am' || saved === 'om' || saved === 'ti') {
      return saved;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'en';
}

function getInitialTheme(): 'night' | 'light' {
  try {
    return localStorage.getItem('cycle_theme') === 'night' ? 'night' : 'light';
  } catch {
    return 'light';
  }
}

function Header({
  onExit,
  view,
  setView,
  theme,
  onToggleTheme,
  language,
  onChangeLanguage,
}: {
  onExit: () => void;
  view: View;
  setView: (view: View) => void;
  theme: 'night' | 'light';
  onToggleTheme: () => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
}) {
  const ui = getLocaleUi(language);
  const isMoreActive = ['more', 'passport', 'rights', 'vault', 'trust', 'picture_cards'].includes(
    view,
  );
  const links: [View, string, boolean][] = [
    ['helper', ui.helper.title, view === 'helper'],
    ['care', ui.nav.care, view === 'care'],
    ['directory', ui.nav.support, view === 'directory'],
    ['more', ui.nav.more, isMoreActive],
  ];

  return (
    <header className="site-header">
      <div className="brand">
        <KokebLogo size={28} />
        <strong>Kokeb (ኮከብ)</strong>
      </div>
      <nav className="top-nav" aria-label="Main navigation">
        {links.map(([target, label, active]) => (
          <button
            key={target}
            type="button"
            className={active ? 'selected' : ''}
            aria-current={active ? 'page' : undefined}
            onClick={() => setView(target)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        <select
          aria-label="App language"
          className="lang-select"
          value={language}
          onChange={(e) => onChangeLanguage(e.target.value as Language)}
        >
          <option value="en">EN</option>
          <option value="am">አማርኛ</option>
          <option value="om">Afaan Oromoo (Draft)</option>
          <option value="ti">ትግርኛ (Draft)</option>
        </select>
        <button
          type="button"
          className="sp-theme-btn"
          aria-label={theme === 'night' ? 'Switch to light mode' : 'Switch to night mode'}
          onClick={onToggleTheme}
        >
          {theme === 'night' ? 'Light' : 'Night'}
        </button>
        <button type="button" className="exit" onClick={onExit}>
          {ui.actions.exit}
        </button>
      </div>
    </header>
  );
}

function Footer({ view, setView }: { view: View; setView: (view: View) => void }) {
  const isMore = ['more', 'passport', 'rights', 'vault', 'trust'].includes(view);
  return (
    <>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={view === 'helper' ? 'selected' : ''}
          onClick={() => setView('helper')}
        >
          Chat
        </button>
        <button
          type="button"
          className={view === 'care' ? 'selected' : ''}
          onClick={() => setView('care')}
        >
          Care
        </button>
        <button
          type="button"
          className={view === 'directory' ? 'selected' : ''}
          onClick={() => setView('directory')}
        >
          Support
        </button>
        <button type="button" className={isMore ? 'selected' : ''} onClick={() => setView('more')}>
          More
        </button>
      </nav>
      <footer className="site-footer">
        <p>
          <strong>Kokeb (ኮከብ)</strong> · Private on-device support · Quick exit returns to the
          calendar, but does not erase browser history or device logs.
        </p>
      </footer>
    </>
  );
}

export default function ProtectedApp() {
  const [view, setView] = useState<View>('helper');
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  const [theme, setTheme] = useState<'night' | 'light'>(getInitialTheme);
  const [timingModalOpen, setTimingModalOpen] = useState(true);
  const [timingStatus, setTimingStatus] = useState<TimingStatus>(null);
  const [passportDraft, setPassportDraft] = useState('');
  const [passportTargetServiceId, setPassportTargetServiceId] = useState('');

  // Settings inside More Tools (moved out of calendar)
  const [newPin, setNewPin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [pinStatus, setPinStatus] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const setLanguage = (next: Language) => {
    setLanguageState(next);
    try {
      localStorage.setItem('cycle_lang', next);
      localStorage.removeItem('calc_plus_lang');
    } catch {
      // Ignore storage errors.
    }
  };

  const saveNewPin = async () => {
    const err = validatePinFormat(newPin);
    if (err) {
      setPinStatus(err);
      return;
    }
    const currentStore = loadDualPinStore();
    try {
      const nextSafe = await hashPin(newPin);
      if (currentStore) {
        saveDualPinStore({ safe: nextSafe, duress: currentStore.duress });
      } else {
        const fallbackDuress = await hashPin('7391');
        saveDualPinStore({ safe: nextSafe, duress: fallbackDuress });
      }
      localStorage.setItem('cycle_configured', '1');
      setNewPin('');
      setPinStatus('Protected passcode updated.');
    } catch {
      setPinStatus('Could not update passcode.');
    }
  };

  const resetAllPinsAndSettings = () => {
    clearDualPinStore();
    try {
      localStorage.removeItem('calc_plus_lang');
      localStorage.removeItem('cycle_theme');
      localStorage.removeItem('cycle_diary_entries_v1');
      localStorage.removeItem('cycle_care_reminders_v1');
    } catch {
      // Ignore storage errors.
    }
    setConfirmReset(false);
    quickExit();
  };

  const toggleTheme = () => {
    const next = theme === 'night' ? 'light' : 'night';
    setTheme(next);
    try {
      localStorage.setItem('cycle_theme', next);
    } catch {
      // Ignore storage errors.
    }
  };

  useEffect(() => {
    const stopAutoLock = initAutoLock(quickExit, 5 * 60 * 1000);
    const supportsMotion =
      'DeviceMotionEvent' in window &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const stopShakeExit = supportsMotion ? initShakeToExit(quickExit) : () => undefined;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') quickExit();
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      stopAutoLock();
      stopShakeExit();
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <main className="protected" data-theme={theme}>
      <Header
        onExit={quickExit}
        view={view}
        setView={setView}
        theme={theme}
        onToggleTheme={toggleTheme}
        language={language}
        onChangeLanguage={setLanguage}
      />

      {isTranslationPending(language) && (
        <p className="notice" role="status">
          {getLocaleUi(language).badges.translation_pending} ({language})
        </p>
      )}

      <div className="sp-content">
        {view === 'helper' && (
          <HelperPage
            language={language}
            timingStatus={timingStatus}
            onNavigate={(target) => setView(target)}
            onTalkToPerson={() => setView('directory')}
            onOpenCare={() => setView('care')}
            onOpenMore={() => setView('more')}
            onPreparePassport={(summaryText, serviceId) => {
              setPassportDraft(summaryText);
              setPassportTargetServiceId(serviceId ?? '');
              setView('passport');
            }}
          />
        )}

        {view === 'care' && (
          <CarePage language={language} onTalkToPerson={() => setView('directory')} />
        )}
        {view === 'directory' && (
          <DirectoryPage
            language={language}
            onRouteToOrg={(serviceId) => {
              setPassportTargetServiceId(serviceId);
              setView('passport');
            }}
          />
        )}

        {view === 'more' && (
          <section aria-label="More options">
            <h1>More tools</h1>
            <p className="notice">
              Manage your language, calendar passcode, and optional private tools.
            </p>

            <div className="sp-settings-card">
              <p className="card-kicker">LANGUAGE &amp; PASSCODE SETTINGS</p>
              <div className="sp-settings-row">
                <div className="sp-settings-field">
                  <label htmlFor="sp-lang">Language</label>
                  <select
                    id="sp-lang"
                    aria-label="Language"
                    className="lang-select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as Language)}
                  >
                    <option value="en">English</option>
                    <option value="am">አማርኛ (Amharic)</option>
                    <option value="om">Afaan Oromoo</option>
                    <option value="ti">ትግርኛ (Tigrinya)</option>
                  </select>
                </div>

                <div className="sp-settings-field">
                  <label htmlFor="sp-new-pin">Change protected passcode (4–6 digits)</label>
                  <div className="sp-pass-wrap">
                    <input
                      id="sp-new-pin"
                      type={showNewPin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="New 4–6 digit passcode"
                      value={newPin}
                      onChange={(e) => {
                        setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                        setPinStatus('');
                      }}
                    />
                    <button
                      type="button"
                      className="sp-pass-eye"
                      aria-label={showNewPin ? 'Hide new passcode' : 'Show new passcode'}
                      onClick={() => setShowNewPin((v) => !v)}
                    >
                      <PasswordEyeIcon visible={showNewPin} />
                    </button>
                  </div>
                </div>

                <button type="button" className="sp-chat-send" onClick={() => void saveNewPin()}>
                  Save passcode
                </button>
              </div>
              {pinStatus && (
                <p className="hint" role="status">
                  {pinStatus}
                </p>
              )}

              <div className="sp-msg-actions" style={{ paddingTop: '8px' }}>
                {!confirmReset ? (
                  <button
                    type="button"
                    className="sp-outline-pill"
                    onClick={() => setConfirmReset(true)}
                  >
                    Reset PINs and settings
                  </button>
                ) : (
                  <>
                    <span className="hint">Clear both PIN hashes and local settings?</span>
                    <button
                      type="button"
                      className="sp-chat-send"
                      onClick={resetAllPinsAndSettings}
                    >
                      Confirm reset
                    </button>
                    <button
                      type="button"
                      className="sp-outline-pill"
                      onClick={() => setConfirmReset(false)}
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="sp-more-grid">
              <button type="button" className="sp-more-card" onClick={() => setView('passport')}>
                <strong>Tell-once passport</strong>
                <span>Create a short referral code or QR card</span>
              </button>
              <button type="button" className="sp-more-card" onClick={() => setView('vault')}>
                <strong>Private record vault</strong>
                <span>Save encrypted notes on this device</span>
              </button>
              <button type="button" className="sp-more-card" onClick={() => setView('rights')}>
                <strong>Rights &amp; phone safety</strong>
                <span>Clear guides for digital privacy and rights</span>
              </button>
              <button type="button" className="sp-more-card" onClick={() => setView('trust')}>
                <strong>Privacy &amp; clear data</strong>
                <span>See what stays on your device or wipe data</span>
              </button>
            </div>
          </section>
        )}

        {view === 'passport' && (
          <>
            <button type="button" className="back" onClick={() => setView('more')}>
              ← Back
            </button>
            <PassportPage
              initialSummary={passportDraft}
              initialServiceId={passportTargetServiceId}
              initialTimingStatus={timingStatus}
            />
          </>
        )}
        {view === 'rights' && (
          <>
            <button type="button" className="back" onClick={() => setView('more')}>
              ← Back
            </button>
            <RightsPage />
          </>
        )}
        {view === 'vault' && (
          <>
            <button type="button" className="back" onClick={() => setView('more')}>
              ← Back
            </button>
            <VaultPage />
          </>
        )}
        {view === 'trust' && (
          <>
            <button type="button" className="back" onClick={() => setView('more')}>
              ← Back
            </button>
            <h1>Privacy &amp; device data</h1>
            <PrivacyNotice />
            <button type="button" className="secondary" onClick={wipeLocalData}>
              Delete local data
            </button>
          </>
        )}
      </div>

      {timingModalOpen && (
        <div className="sp-modal-backdrop" role="presentation">
          <section
            className="sp-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="timing-title"
          >
            <h2 id="timing-title">Has 72 hours passed?</h2>
            <p>
              This helps us highlight time-sensitive care first. You stay in control and can skip
              anytime.
            </p>
            <div className="sp-modal-choices">
              <button
                type="button"
                className="sp-modal-primary"
                onClick={() => {
                  setTimingStatus('within72');
                  setTimingModalOpen(false);
                }}
              >
                No — within 72 hours
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimingStatus('past72');
                  setTimingModalOpen(false);
                }}
              >
                Yes — more than 72 hours
              </button>
              <button
                type="button"
                className="sp-modal-skip"
                onClick={() => setTimingModalOpen(false)}
              >
                Skip for now
              </button>
            </div>
          </section>
        </div>
      )}

      <Footer view={view} setView={setView} />
    </main>
  );
}
