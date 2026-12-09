import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { Charger, EnergyMixResponse, OptimalWindowResponse, Reservation } from '../types/api';

const futureStart = new Date(Date.now() + 4 * 3600_000);
futureStart.setMinutes(0, 0, 0);
const futureEnd = new Date(futureStart.getTime() + 2 * 3600_000);

const mockMix: EnergyMixResponse = {
  generatedAt: '2026-12-09T12:00:00Z',
  timezone: 'UTC',
  cleanFuels: ['biomass', 'nuclear', 'hydro', 'wind', 'solar'],
  cleanestDate: '2026-12-10',
  sourceStatus: 'LIVE',
  notice: null,
  days: [
    {
      date: '2026-12-09',
      dayOffset: 0,
      cleanEnergyPercentage: 45.0,
      averageMix: { wind: 30, nuclear: 15, gas: 55 },
      intervalCount: 48,
      expectedIntervalCount: 48,
      partialData: false,
      cleanestDay: false,
    },
    {
      date: '2026-12-10',
      dayOffset: 1,
      cleanEnergyPercentage: 82.5,
      averageMix: { wind: 60, nuclear: 22.5, gas: 17.5 },
      intervalCount: 48,
      expectedIntervalCount: 48,
      partialData: false,
      cleanestDay: true,
    },
    {
      date: '2026-12-11',
      dayOffset: 2,
      cleanEnergyPercentage: 61.0,
      averageMix: { wind: 40, solar: 21, gas: 39 },
      intervalCount: 30,
      expectedIntervalCount: 48,
      partialData: true,
      cleanestDay: false,
    },
  ],
  slots: [
    {
      from: '2026-12-10T01:00:00Z',
      to: '2026-12-10T01:30:00Z',
      cleanEnergyPercentage: 82.5,
      fuelMix: { wind: 60, nuclear: 22.5, gas: 17.5 },
    },
    {
      from: '2026-12-10T01:30:00Z',
      to: '2026-12-10T02:00:00Z',
      cleanEnergyPercentage: 84.0,
      fuelMix: { wind: 62, nuclear: 22, gas: 16 },
    },
  ],
};

const mockWindow2h: OptimalWindowResponse = {
  durationHours: 2,
  startTime: '2026-12-10T23:00:00Z',
  endTime: '2026-12-11T01:00:00Z',
  averageCleanEnergyPercentage: 88.4,
  intervalCount: 4,
  slots: [
    {
      from: '2026-12-10T23:00:00Z',
      to: '2026-12-10T23:30:00Z',
      cleanEnergyPercentage: 88.4,
      fuelMix: { wind: 70, nuclear: 18.4, gas: 11.6 },
    },
  ],
  searchWindowStart: '2026-12-10T00:00:00Z',
  searchWindowEnd: '2026-12-12T00:00:00Z',
  partialData: false,
  sourceStatus: 'LIVE',
  notice: null,
};

const mockWindow3h: OptimalWindowResponse = {
  ...mockWindow2h,
  durationHours: 3,
  averageCleanEnergyPercentage: 91.2,
  intervalCount: 6,
};

const mockChargers: Charger[] = [
  {
    id: 'chg-1',
    code: 'EV-HUB-01',
    name: 'Codibly Green Hub Alpha',
    location: 'Kraków · Zabłocie 43a',
    maxPowerKw: 150,
    connectorType: 'CCS2',
  },
  {
    id: 'chg-2',
    code: 'EV-HUB-02',
    name: 'Codibly Green Hub Beta',
    location: 'Kraków · Zabłocie 43a',
    maxPowerKw: 50,
    connectorType: 'Type 2',
  },
];

const mockReservations: Reservation[] = [
  {
    id: 'res-1',
    chargerId: 'chg-1',
    chargerCode: 'EV-HUB-01',
    chargerName: 'Codibly Green Hub Alpha',
    chargerLocation: 'Kraków · Zabłocie 43a',
    chargerMaxPowerKw: 150,
    chargerConnectorType: 'CCS2',
    startTime: futureStart.toISOString(),
    endTime: futureEnd.toISOString(),
    durationHours: 2,
    driverName: 'Alex Nowak',
    vehicleLabel: 'Tesla Model 3',
    notes: null,
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
    cancelledAt: null,
  },
];

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockFetch(overrides?: { postConflict?: boolean }) {
    const reservationsState = [...mockReservations];

    return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.includes('/api/energy/mix')) {
        return new Response(JSON.stringify(mockMix), { status: 200 });
      }
      if (url.includes('/api/energy/optimal-window?hours=3')) {
        return new Response(JSON.stringify(mockWindow3h), { status: 200 });
      }
      if (url.includes('/api/energy/optimal-window')) {
        return new Response(JSON.stringify(mockWindow2h), { status: 200 });
      }
      if (url.includes('/api/chargers')) {
        return new Response(JSON.stringify(mockChargers), { status: 200 });
      }
      if (url.includes('/api/reservations') && method === 'GET') {
        return new Response(JSON.stringify(reservationsState), { status: 200 });
      }
      if (url.includes('/api/reservations') && method === 'POST') {
        if (overrides?.postConflict) {
          return new Response(
            JSON.stringify({
              status: 409,
              code: 'RESERVATION_CONFLICT',
              message: 'Charger EV-HUB-01 is already reserved.',
            }),
            { status: 409 },
          );
        }
        return new Response(JSON.stringify(reservationsState[0]), { status: 201 });
      }
      if (url.includes('/api/reservations/') && method === 'DELETE') {
        reservationsState.splice(0, reservationsState.length);
        return new Response(
          JSON.stringify({ ...mockReservations[0], status: 'CANCELLED' }),
          { status: 200 },
        );
      }

      return new Response('Not Found', { status: 404 });
    });
  }

  it('renders 3-day mix with cleanest day badge and updates optimal window on duration click', async () => {
    mockFetch();
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Cleanest Day')).toBeInTheDocument();
    expect(screen.getByTestId('day-card-1')).toHaveTextContent('82.5%');
    expect(screen.getByTestId('optimal-clean-pct')).toHaveTextContent('88.4%');

    await user.click(screen.getByRole('button', { name: '3 h' }));

    await waitFor(() => {
      expect(screen.getByTestId('optimal-clean-pct')).toHaveTextContent('91.2%');
    });
  });

  it('toggles Polish language and dark theme, and shows friendly conflict error on 409', async () => {
    mockFetch({ postConflict: true });
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText('Cleanest Day');

    await user.click(screen.getByRole('button', { name: /Przełącz na język polski/i }));
    expect(screen.getByText('Najczystszy dzień')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tryb ciemny/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Zarezerwuj termin' }));

    expect(
      await screen.findByText(/Wybrana ładowarka jest już zajęta w tym terminie/i),
    ).toBeInTheDocument();
  });

  it('cancels an active reservation and refreshes list', async () => {
    const fetchSpy = mockFetch();
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Alex Nowak')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith('/api/reservations/res-1', expect.objectContaining({ method: 'DELETE' }));
    });
    expect(await screen.findByText('No reservations match the current filter.')).toBeInTheDocument();
  });
});
