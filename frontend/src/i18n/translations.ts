export type Language = 'en' | 'pl';

export const FUEL_COLORS: Record<string, string> = {
  wind: '#0ea5e9',
  solar: '#f59e0b',
  nuclear: '#8b5cf6',
  hydro: '#06b6d4',
  biomass: '#10b981',
  gas: '#64748b',
  coal: '#334155',
  imports: '#ec4899',
  other: '#94a3b8',
};

export const CLEAN_FUEL_KEYS = new Set(['biomass', 'nuclear', 'hydro', 'wind', 'solar']);

export const FUEL_LABELS: Record<Language, Record<string, string>> = {
  en: {
    wind: 'Wind',
    solar: 'Solar',
    nuclear: 'Nuclear',
    hydro: 'Hydro',
    biomass: 'Biomass',
    gas: 'Gas',
    coal: 'Coal',
    imports: 'Imports',
    other: 'Other',
  },
  pl: {
    wind: 'Wiatr',
    solar: 'Słońce',
    nuclear: 'Jądrowa',
    hydro: 'Woda',
    biomass: 'Biomasa',
    gas: 'Gaz',
    coal: 'Węgiel',
    imports: 'Import',
    other: 'Inne',
  },
};

export const translations = {
  en: {
    appTitle: 'GreenCharge UK',
    appSubtitle: 'Smart EV charging powered by Great Britain grid forecasts',
    navMix: 'Energy Mix',
    navWindow: 'Optimal Window',
    navReservations: 'Chargers & Booking',
    refreshData: 'Refresh forecast',
    statusLive: 'Live UK Grid',
    statusPartial: 'Partial Forecast',
    statusCached: 'Cached Fallback',
    statusUnavailable: 'Grid API Offline',
    themeLight: 'Light mode',
    themeDark: 'Dark mode',

    mixHeading: '3-Day UK Energy Mix',
    mixSubheading: 'Average generation breakdown across half-hour intervals. Clean energy = Biomass + Nuclear + Hydro + Wind + Solar.',
    dayToday: 'Today',
    dayTomorrow: 'Tomorrow',
    dayAfterTomorrow: 'Day After Tomorrow',
    cleanestBadge: 'Cleanest Day',
    cleanEnergyLabel: 'Clean Energy',
    fossilOtherLabel: 'Gas / Imports / Other',
    intervalsCount: 'intervals',
    partialDayNotice: 'Partial data',
    noIntervalsDay: 'No forecast intervals returned for this day yet.',
    timelineTitle: 'Half-Hourly Clean Energy Forecast',
    timelineHint: 'Hover over any 30-min slot to inspect details. Highlighted green band marks the optimal charging window.',
    optimalBandLegend: 'Optimal charging window',
    cleanShareLegend: 'Clean energy %',
    mixErrorTitle: 'Could not load UK Carbon Intensity data',
    retry: 'Retry',

    windowHeading: 'Best Charging Window Finder',
    windowSubheading: 'Select how many full hours you need to charge (1–6 h). We scan contiguous 30-minute forecast slots across the next two days — including overnight.',
    durationLabel: 'Charging duration',
    hoursUnit: 'h',
    windowStart: 'Recommended start',
    windowEnd: 'Estimated end',
    windowAvgClean: 'Avg. clean energy',
    crossMidnightBadge: 'Crosses midnight',
    reserveOptimalBtn: 'Reserve this optimal window',
    slotBreakdown: 'Half-hour intervals inside window',
    calculatingWindow: 'Calculating cleanest window...',

    bookingHeading: 'Chargers & Reservations',
    bookingSubheading: 'Pick a charging bay, inspect the schedule calendar, or manage your bookings.',
    selectChargerLabel: 'Available Chargers',
    powerLabel: 'Power',
    connectorLabel: 'Connector',
    newReservationTitle: 'New Charger Reservation',
    chargerField: 'Charger',
    dateField: 'Start date',
    timeField: 'Start time',
    durationField: 'Duration (hours)',
    driverField: 'Driver name',
    driverPlaceholder: 'e.g. Alex Nowak',
    vehicleField: 'Vehicle (optional)',
    vehiclePlaceholder: 'e.g. VW ID.4 / Tesla Model 3',
    notesField: 'Notes (optional)',
    notesPlaceholder: 'e.g. Target 80% SoC',
    bookSubmitBtn: 'Confirm Reservation',
    bookingInProgress: 'Booking...',
    bookingSuccess: 'Reservation confirmed!',
    useOptimalShortcut: 'Fill with optimal window',
    endPreview: 'Ends at',

    calendarTitle: 'Reservation Calendar',
    calendarHint: 'Click an empty future hour slot to pre-fill the reservation form, or click a booked block to inspect.',
    prevDay: 'Previous day',
    nextDay: 'Next day',
    todayBtn: 'Today',
    slotFree: 'Free',
    slotBooked: 'Reserved',

    listTitle: 'Reservations List',
    allChargers: 'All chargers',
    showCancelled: 'Show cancelled',
    exportCsv: 'Export CSV',
    exportIcsAll: 'Export .ics',
    addToCalendar: 'Add .ics',
    cancelBtn: 'Cancel',
    cancellingBtn: 'Cancelling...',
    cancelledStatus: 'Cancelled',
    activeStatus: 'Active',
    noReservations: 'No reservations match the current filter.',
    confirmCancelPrompt: 'Cancel this reservation?',

    errConflict: 'This charger is already reserved during the selected time window. Please choose another hour or charger.',
    errPast: 'Reservation cannot start in the past. Please choose a future date and time.',
    errInvalidDuration: 'Duration must be between 1 and 6 full hours.',
    errNotFound: 'The selected charger or reservation could not be found.',
    errExternalApi: 'The UK Carbon Intensity API is temporarily unavailable. Charger reservations still work normally.',
    errGeneric: 'Something went wrong. Please check your input and try again.',
  },
  pl: {
    appTitle: 'GreenCharge UK',
    appSubtitle: 'Inteligentne ładowanie EV na bazie prognoz miksu energetycznego Wielkiej Brytanii',
    navMix: 'Miks energetyczny',
    navWindow: 'Najlepsze okno',
    navReservations: 'Ładowarki i rezerwacje',
    refreshData: 'Odśwież prognozę',
    statusLive: 'Dane na żywo',
    statusPartial: 'Dane częściowe',
    statusCached: 'Kopia zapasowa',
    statusUnavailable: 'API sieci niedostępne',
    themeLight: 'Tryb jasny',
    themeDark: 'Tryb ciemny',

    mixHeading: 'Miks energetyczny UK (3 dni)',
    mixSubheading: 'Średni udział źródeł energii z interwałów 30-minutowych. Czysta energia = Biomasa + Jądrowa + Woda + Wiatr + Słońce.',
    dayToday: 'Dziś',
    dayTomorrow: 'Jutro',
    dayAfterTomorrow: 'Pojutrze',
    cleanestBadge: 'Najczystszy dzień',
    cleanEnergyLabel: 'Czysta energia',
    fossilOtherLabel: 'Gaz / Import / Inne',
    intervalsCount: 'interwałów',
    partialDayNotice: 'Niepełne dane',
    noIntervalsDay: 'Brak interwałów prognozy dla tego dnia.',
    timelineTitle: 'Prognoza czystej energii (co 30 min)',
    timelineHint: 'Najedź na dowolny interwał, aby zobaczyć szczegóły. Zielone tło oznacza optymalne okno ładowania.',
    optimalBandLegend: 'Optymalne okno ładowania',
    cleanShareLegend: 'Udział czystej energii %',
    mixErrorTitle: 'Nie udało się pobrać danych z UK Carbon Intensity API',
    retry: 'Spróbuj ponownie',

    windowHeading: 'Wyszukiwarka najlepszego okna ładowania',
    windowSubheading: 'Wybierz czas ładowania w pełnych godzinach (1–6 h). Analizujemy ciągłe przedziały 30-minutowe na przestrzeni dwóch kolejnych dni — także przez północ.',
    durationLabel: 'Czas ładowania',
    hoursUnit: 'h',
    windowStart: 'Zalecany start',
    windowEnd: 'Koniec ładowania',
    windowAvgClean: 'Śr. czysta energia',
    crossMidnightBadge: 'Przez północ',
    reserveOptimalBtn: 'Zarezerwuj to optymalne okno',
    slotBreakdown: 'Przedziały półgodzinne w tym oknie',
    calculatingWindow: 'Szukanie najczystszego okna...',

    bookingHeading: 'Ładowarki i rezerwacje',
    bookingSubheading: 'Wybierz stanowisko ładowania, sprawdź kalendarz zajętości i zarządzaj rezerwacjami.',
    selectChargerLabel: 'Dostępne ładowarki',
    powerLabel: 'Moc',
    connectorLabel: 'Złącze',
    newReservationTitle: 'Nowa rezerwacja ładowarki',
    chargerField: 'Ładowarka',
    dateField: 'Data rozpoczęcia',
    timeField: 'Godzina rozpoczęcia',
    durationField: 'Czas trwania (godziny)',
    driverField: 'Kierowca',
    driverPlaceholder: 'np. Anna Kowalska',
    vehicleField: 'Pojazd (opcjonalnie)',
    vehiclePlaceholder: 'np. VW ID.4 / Tesla Model 3',
    notesField: 'Notatki (opcjonalnie)',
    notesPlaceholder: 'np. Ładowanie do 80%',
    bookSubmitBtn: 'Zarezerwuj termin',
    bookingInProgress: 'Rezerwowanie...',
    bookingSuccess: 'Rezerwacja została utworzona!',
    useOptimalShortcut: 'Użyj optymalnego okna',
    endPreview: 'Zakończenie',

    calendarTitle: 'Kalendarz rezerwacji',
    calendarHint: 'Kliknij wolny przyszły przedział godzinowy, aby wstępnie wypełnić formularz, lub kliknij rezerwację, aby zobaczyć szczegóły.',
    prevDay: 'Poprzedni dzień',
    nextDay: 'Następny dzień',
    todayBtn: 'Dziś',
    slotFree: 'Wolne',
    slotBooked: 'Zajęte',

    listTitle: 'Lista rezerwacji',
    allChargers: 'Wszystkie ładowarki',
    showCancelled: 'Pokaż anulowane',
    exportCsv: 'Eksport CSV',
    exportIcsAll: 'Eksport .ics',
    addToCalendar: 'Dodaj .ics',
    cancelBtn: 'Anuluj',
    cancellingBtn: 'Anulowanie...',
    cancelledStatus: 'Anulowana',
    activeStatus: 'Aktywna',
    noReservations: 'Brak rezerwacji pasujących do wybranego filtra.',
    confirmCancelPrompt: 'Czy na pewno anulować tę rezerwację?',

    errConflict: 'Wybrana ładowarka jest już zajęta w tym terminie. Wybierz inną godzinę lub inną ładowarkę.',
    errPast: 'Rezerwacja nie może zaczynać się w przeszłości. Wybierz przyszły termin.',
    errInvalidDuration: 'Czas ładowania musi wynosić od 1 do 6 pełnych godzin.',
    errNotFound: 'Nie znaleziono wybranej ładowarki lub rezerwacji.',
    errExternalApi: 'Zewnętrzne API miksu energetycznego jest chwilowo niedostępne. Rezerwacje działają normalnie.',
    errGeneric: 'Wystąpił błąd. Sprawdź poprawność danych i spróbuj ponownie.',
  },
} as const;

export type TranslationDict = (typeof translations)[Language];

export function formatDateTime(iso: string, lang: Language): string {
  const locale = lang === 'pl' ? 'pl-PL' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatTimeOnly(iso: string, lang: Language): string {
  const locale = lang === 'pl' ? 'pl-PL' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatDateOnly(isoOrDate: string, lang: Language): string {
  const locale = lang === 'pl' ? 'pl-PL' : 'en-GB';
  const date = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00Z`) : new Date(isoOrDate);
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function translateErrorCode(code: string | undefined, fallbackMsg: string, t: TranslationDict): string {
  switch (code) {
    case 'RESERVATION_CONFLICT':
      return t.errConflict;
    case 'PAST_RESERVATION':
      return t.errPast;
    case 'INVALID_DURATION':
      return t.errInvalidDuration;
    case 'CHARGER_NOT_FOUND':
    case 'RESERVATION_NOT_FOUND':
      return t.errNotFound;
    case 'EXTERNAL_API_UNAVAILABLE':
      return t.errExternalApi;
    default:
      return fallbackMsg || t.errGeneric;
  }
}
