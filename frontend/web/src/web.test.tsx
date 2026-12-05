import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ProtectedApp from './app/index.js';
import { CycleApp } from './disguise/EthCalendar/CycleApp.js';
import { toEthiopicDate } from './disguise/EthCalendar/ethiopic.js';
import { hashPin, loadDualPinStore } from './lib/pinCrypto.js';
import { CalcRoot } from './main.js';

describe('@safe-path/web', () => {
  afterEach(() => cleanup());

  it('converts Gregorian dates accurately to the 13-month Ethiopian calendar', () => {
    const eth = toEthiopicDate(new Date(2026, 8, 26)); // September 26, 2026
    expect(eth).toEqual({ year: 2019, month: 1, day: 16 });
  });

  it('rejects sequence/repeated PINs on setup without confirm fields, toggles password eye icon, and opens calendar', async () => {
    localStorage.clear();
    render(<CalcRoot />);
    expect(screen.getByText('Kokeb (ኮከብ)')).toBeTruthy();

    // Eye icon reveals hidden passcode
    const safeInput = screen.getByLabelText('Protected passcode (4–6 digits)') as HTMLInputElement;
    expect(safeInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show protected passcode' }));
    expect(safeInput.type).toBe('text');

    // Reject simple sequence 1234
    fireEvent.change(safeInput, {
      target: { value: '1234' },
    });
    fireEvent.change(screen.getByLabelText('Diary passcode — fake password (4–6 digits)'), {
      target: { value: '7391' },
    });
    fireEvent.click(screen.getByText('Save and open calendar'));
    expect(screen.getByRole('alert').textContent).toMatch(/sequence/i);

    // Valid distinct dual PINs
    fireEvent.change(safeInput, {
      target: { value: '2580' },
    });
    fireEvent.click(screen.getByText('Save and open calendar'));

    await waitFor(() => expect(screen.getByText('Calendar')).toBeTruthy());
    expect(screen.getByText('Period in 8 days')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'EN' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'አማ' })).toBeNull();

    // Verify plaintext PINs are NOT stored
    const store = loadDualPinStore();
    expect(store).not.toBeNull();
    expect(localStorage.getItem('calc_plus_pin')).toBeNull();
  });

  it('routes safe PIN to protected unlock and diary PIN to the harmless Diary page', async () => {
    const store = {
      safe: await hashPin('2580'),
      duress: await hashPin('7391'),
    };
    const onUnlockSafe = vi.fn();
    const onUnlockDecoy = vi.fn();

    render(
      <CycleApp
        initialLanguage="en"
        pinStore={store}
        onUnlockSafe={onUnlockSafe}
        onUnlockDecoy={onUnlockDecoy}
      />,
    );

    // Tap calendar days 2, 5, 8, 10 (10 -> 0) -> Safe PIN
    fireEvent.click(screen.getByRole('button', { name: 'Day 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Day 5' }));
    fireEvent.click(screen.getByRole('button', { name: 'Day 8' }));
    fireEvent.click(screen.getByRole('button', { name: 'Day 10' }));
    await waitFor(() => expect(onUnlockSafe).toHaveBeenCalledTimes(1));

    // Type diary PIN on keyboard -> Decoy Diary
    fireEvent.keyDown(window, { key: '7' });
    fireEvent.keyDown(window, { key: '3' });
    fireEvent.keyDown(window, { key: '9' });
    fireEvent.keyDown(window, { key: '1' });
    await waitFor(() => expect(onUnlockDecoy).toHaveBeenCalledTimes(1));
  });

  it('does not silently detect location on mount, supports explicit consent, 8 cards, Support rows, and More settings', async () => {
    localStorage.setItem('cycle_theme', 'light');
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({
        coords: { latitude: 7.05, longitude: 38.48 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition),
    );
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    render(<ProtectedApp />);

    expect(screen.getByRole('heading', { name: 'Has 72 hours passed?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'No — within 72 hours' }));
    expect(screen.getByRole('heading', { name: 'Help Chat' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Call 7711' })).toBeTruthy();
    expect(getCurrentPosition).not.toHaveBeenCalled();

    // All 8 survivor-support cards are rendered
    const expectedCards = [
      'How Safe Path works',
      'I need to feel safe',
      'Health and medical care',
      'Know my rights',
      'Find someone to help',
      'Protect my information',
      "My phone isn't safe",
      'Help someone I care about',
    ];
    for (const title of expectedCards) {
      expect(screen.getByRole('button', { name: new RegExp(title) })).toBeTruthy();
    }

    fireEvent.change(screen.getByLabelText('Message AI helper'), {
      target: { value: 'I feel unsafe at home' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, prepare report' }));
    expect(screen.getByText('Prepared Confidential Report')).toBeTruthy();
    expect(getCurrentPosition).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Use approximate city \(optional\)/i }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Hawassa, Ethiopia/)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Care (72h)' })[0]!);
    expect(screen.getByRole('heading', { name: 'Care & 72-Hour Guide' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Before you wash' })).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Support' })[0]!);
    expect(
      screen.getByRole('heading', { name: 'Gandhi Memorial Hospital One-Stop Center' }),
    ).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'More' })[0]!);
    fireEvent.change(screen.getByLabelText('Change protected passcode (4–6 digits)'), {
      target: { value: '4829' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save passcode' }));
    await waitFor(() => expect(screen.getByText('Protected passcode updated.')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Picture mode' })).toBeNull();
  });

  it('shows the green Partner Portal button on setup and calendar entry', async () => {
    localStorage.clear();
    const onOrgFromSetup = vi.fn();
    const { unmount } = render(<CalcRoot onOpenOrganization={onOrgFromSetup} />);
    fireEvent.click(screen.getByRole('button', { name: 'Partner Portal' }));
    expect(onOrgFromSetup).toHaveBeenCalledTimes(1);
    unmount();

    const store = {
      safe: await hashPin('2580'),
      duress: await hashPin('7391'),
    };
    const onOrgFromCalendar = vi.fn();
    render(
      <CycleApp
        initialLanguage="en"
        pinStore={store}
        onUnlockSafe={vi.fn()}
        onUnlockDecoy={vi.fn()}
        onOpenOrganization={onOrgFromCalendar}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Partner Portal' }));
    expect(onOrgFromCalendar).toHaveBeenCalledTimes(1);
  });

  it('explains How Safe Path works when clicked and shows translation-pending notice for non-English chat', () => {
    render(<ProtectedApp />);
    fireEvent.click(screen.getByRole('button', { name: 'No — within 72 hours' }));

    fireEvent.click(screen.getByRole('button', { name: /How Safe Path works/i }));
    expect(screen.getAllByText(/Cycle Care/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Evidence Vault/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Tell-once Passport/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('App language'), { target: { value: 'am' } });
    expect(screen.getByRole('heading', { name: 'የእገዛ ውይይት' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ውጣ' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Safe Path እንዴት ይሰራል/i }));
    expect(screen.getAllByText(/በተሸፈነ የቀን መቁጠሪያ ገጽ/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: 'ድጋፍ' })[0]!);
    expect(screen.getByRole('heading', { name: 'የኢትዮጵያ የድጋፍ እና One-Stop ማዕከላት' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('App language'), { target: { value: 'om' } });
    expect(screen.getAllByText(/Translation pending, showing English/).length).toBeGreaterThan(0);
    localStorage.clear();
  });

  it('supports voice input preview/edit/send, graceful text fallback when mic unavailable, and explicit-only TTS', () => {
    localStorage.clear();
    const speakSpy = vi.fn();
    const cancelSpy = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak: speakSpy, cancel: cancelSpy, pause: vi.fn(), resume: vi.fn() },
    });
    (window as unknown as Record<string, unknown>).SpeechSynthesisUtterance = class {
      text: string;
      lang = 'en-US';
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    };
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    render(<ProtectedApp />);
    fireEvent.click(screen.getByRole('button', { name: 'No — within 72 hours' }));

    // TTS must never auto-play
    expect(speakSpy).not.toHaveBeenCalled();

    // Mic unavailable shows non-blocking status and text chat still works
    fireEvent.click(screen.getByRole('button', { name: 'Speak' }));
    expect(screen.getByRole('status').textContent).toMatch(/not supported/i);

    // Explicit TTS trigger plays the welcome message
    fireEvent.click(screen.getByRole('button', { name: /Listen to message welcome/i }));
    expect(speakSpy).toHaveBeenCalledTimes(1);

    // Mock SpeechRecognition for recording -> editable transcript -> send flow
    let triggerResult: ((e: unknown) => void) | null = null;
    (window as unknown as Record<string, unknown>).SpeechRecognition = class {
      lang = 'en-US';
      continuous = false;
      interimResults = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        triggerResult = (e: unknown) => this.onresult?.(e);
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    };

    fireEvent.click(screen.getByRole('button', { name: 'Speak' }));
    expect(triggerResult).not.toBeNull();
    triggerResult!({
      results: [[{ transcript: 'I need medical help' }]],
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Stop recording' })[0]!);

    const preview = screen.getByLabelText(
      'Review and edit your voice transcript before sending:',
    ) as HTMLTextAreaElement;
    expect(preview.value).toBe('I need medical help');
    fireEvent.change(preview, { target: { value: 'I need medical help within 72 hours' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send transcript' }));

    expect(screen.getByText('I need medical help within 72 hours')).toBeTruthy();
  });
});
