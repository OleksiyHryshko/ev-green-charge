import { describe, expect, it } from 'vitest';
import type { Reservation } from '../types/api';
import { buildReservationsCsv, buildReservationsIcs } from '../utils/export';

const sampleReservation: Reservation = {
  id: 'res-123',
  chargerId: 'chg-1',
  chargerCode: 'EV-HUB-01',
  chargerName: 'Codibly Green Hub Alpha',
  chargerLocation: 'Kraków, Zabłocie 43a',
  chargerMaxPowerKw: 150,
  chargerConnectorType: 'CCS2',
  startTime: '2026-12-10T14:00:00Z',
  endTime: '2026-12-10T16:00:00Z',
  durationHours: 2,
  driverName: 'Jan Kowalski',
  vehicleLabel: 'Kia EV6',
  notes: 'Fast charge',
  status: 'ACTIVE',
  createdAt: '2026-12-09T12:00:00Z',
  cancelledAt: null,
};

describe('export utilities', () => {
  it('builds UTF-8 BOM CSV with escaped cells', () => {
    const csv = buildReservationsCsv([sampleReservation]);
    expect(csv.startsWith('\uFEFFID,Charger Code,')).toBe(true);
    expect(csv).toContain('EV-HUB-01');
    expect(csv).toContain('"Kraków, Zabłocie 43a"');
    expect(csv).toContain('Jan Kowalski');
  });

  it('builds valid RFC 5545 iCalendar ICS content', () => {
    const ics = buildReservationsIcs([sampleReservation]);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('DTSTART:20261210T140000Z');
    expect(ics).toContain('DTEND:20261210T160000Z');
    expect(ics).toContain('SUMMARY:EV Charging · EV-HUB-01 (2h)');
    expect(ics).toContain('END:VCALENDAR');
  });
});
