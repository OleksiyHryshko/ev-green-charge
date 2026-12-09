import { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiRequestError } from './api/client';
import { EnergyMixSection } from './components/EnergyMixSection';
import { Header } from './components/Header';
import { OptimalWindowSection } from './components/OptimalWindowSection';
import { ReservationSection } from './components/ReservationSection';
import { translateErrorCode, translations } from './i18n/translations';
import type { Language } from './i18n/translations';
import type {
  Charger,
  CreateReservationPayload,
  EnergyMixResponse,
  OptimalWindowResponse,
  Reservation,
  SourceStatus,
} from './types/api';

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('greencharge_theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  const stored = window.localStorage.getItem('greencharge_lang');
  if (stored === 'pl' || stored === 'en') return stored;
  return navigator.language.toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

export function App() {
  const [lang, setLang] = useState<Language>(getInitialLanguage);
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);

  const [mixData, setMixData] = useState<EnergyMixResponse | null>(null);
  const [mixLoading, setMixLoading] = useState<boolean>(true);
  const [mixError, setMixError] = useState<string | null>(null);

  const [hours, setHours] = useState<number>(2);
  const [optimalWindow, setOptimalWindow] = useState<OptimalWindowResponse | null>(null);
  const [windowLoading, setWindowLoading] = useState<boolean>(true);
  const [windowError, setWindowError] = useState<string | null>(null);

  const [chargers, setChargers] = useState<Charger[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [includeCancelled, setIncludeCancelled] = useState<boolean>(false);

  const [prefillRequest, setPrefillRequest] = useState<{
    chargerId?: string;
    startIso: string;
    durationHours?: number;
    nonce: number;
  } | null>(null);

  const t = translations[lang];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('greencharge_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    window.localStorage.setItem('greencharge_lang', lang);
  }, [lang]);

  const loadEnergyMix = useCallback(async () => {
    setMixLoading(true);
    setMixError(null);
    try {
      const data = await apiClient.getEnergyMix();
      setMixData(data);
    } catch (err: unknown) {
      if (err instanceof ApiRequestError) {
        setMixError(translateErrorCode(err.code, err.message, translations[lang]));
      } else {
        setMixError(translations[lang].errExternalApi);
      }
    } finally {
      setMixLoading(false);
    }
  }, [lang]);

  const loadOptimalWindow = useCallback(
    async (selectedHours: number) => {
      setWindowLoading(true);
      setWindowError(null);
      try {
        const data = await apiClient.getOptimalWindow(selectedHours);
        setOptimalWindow(data);
      } catch (err: unknown) {
        if (err instanceof ApiRequestError) {
          setWindowError(translateErrorCode(err.code, err.message, translations[lang]));
        } else {
          setWindowError(translations[lang].errExternalApi);
        }
      } finally {
        setWindowLoading(false);
      }
    },
    [lang],
  );

  const loadChargersAndReservations = useCallback(async (showCancelled: boolean) => {
    try {
      const [chargerList, reservationList] = await Promise.all([
        apiClient.getChargers(),
        apiClient.getReservations({ includeCancelled: showCancelled }),
      ]);
      setChargers(chargerList);
      setReservations(reservationList);
    } catch {
      // handled in reservation actions if offline
    }
  }, []);

  useEffect(() => {
    void loadEnergyMix();
  }, [loadEnergyMix]);

  useEffect(() => {
    void loadOptimalWindow(hours);
  }, [hours, loadOptimalWindow]);

  useEffect(() => {
    void loadChargersAndReservations(includeCancelled);
  }, [includeCancelled, loadChargersAndReservations]);

  const handleRefreshAll = () => {
    void loadEnergyMix();
    void loadOptimalWindow(hours);
    void loadChargersAndReservations(includeCancelled);
  };

  const handleCreateReservation = async (payload: CreateReservationPayload) => {
    await apiClient.createReservation(payload);
    await loadChargersAndReservations(includeCancelled);
  };

  const handleCancelReservation = async (id: string) => {
    await apiClient.cancelReservation(id);
    await loadChargersAndReservations(includeCancelled);
  };

  const handleReserveOptimalWindow = (win: OptimalWindowResponse) => {
    setPrefillRequest({
      startIso: win.startTime,
      durationHours: win.durationHours,
      nonce: Date.now(),
    });
    const section = document.getElementById('reservations');
    if (section && typeof section.scrollIntoView === 'function') {
      section.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const effectiveSourceStatus: SourceStatus | null = mixError && !mixData
    ? 'UNAVAILABLE'
    : mixData?.sourceStatus ?? null;

  return (
    <div className="app-shell">
      <Header
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'pl' : 'en'))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        sourceStatus={effectiveSourceStatus}
        isRefreshing={mixLoading || windowLoading}
        onRefresh={handleRefreshAll}
        t={t}
      />

      <main className="container main-content">
        <EnergyMixSection
          mixData={mixData}
          optimalWindow={optimalWindow}
          loading={mixLoading}
          error={mixError}
          onRetry={loadEnergyMix}
          lang={lang}
          t={t}
        />

        <OptimalWindowSection
          hours={hours}
          onChangeHours={setHours}
          optimalWindow={optimalWindow}
          loading={windowLoading}
          error={windowError}
          onReserveWindow={handleReserveOptimalWindow}
          lang={lang}
          t={t}
        />

        <ReservationSection
          chargers={chargers}
          reservations={reservations}
          optimalWindow={optimalWindow}
          includeCancelled={includeCancelled}
          onToggleIncludeCancelled={setIncludeCancelled}
          onCreateReservation={handleCreateReservation}
          onCancelReservation={handleCancelReservation}
          prefillRequest={prefillRequest}
          lang={lang}
          t={t}
        />
      </main>

      <footer className="app-footer">
        <div className="container footer-inner">
          <span>GreenCharge UK · EV Charging &amp; Grid Intelligence</span>
          <span>Data: National Energy System Operator (carbonintensity.org.uk)</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
