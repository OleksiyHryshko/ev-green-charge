import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateOnly, formatTimeOnly } from '../i18n/translations';
import type { Language, TranslationDict } from '../i18n/translations';
import type { Charger, Reservation } from '../types/api';

interface ReservationCalendarProps {
  chargers: Charger[];
  reservations: Reservation[];
  selectedDate: string;
  onChangeDate: (date: string) => void;
  onSelectEmptySlot: (chargerId: string, startIso: string) => void;
  lang: Language;
  t: TranslationDict;
}

const HOURS = Array.from({ length: 24 }, (_, idx) => idx);

function addDaysToYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function todayLocalYmd(): string {
  const dt = new Date();
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function ReservationCalendar({
  chargers,
  reservations,
  selectedDate,
  onChangeDate,
  onSelectEmptySlot,
  lang,
  t,
}: ReservationCalendarProps) {
  const [inspectedReservation, setInspectedReservation] = useState<Reservation | null>(null);

  const activeReservations = useMemo(
    () => reservations.filter((r) => r.status === 'ACTIVE'),
    [reservations],
  );

  const [y, m, d] = selectedDate.split('-').map(Number);

  const findReservationForHour = (chargerId: string, hour: number): Reservation | undefined => {
    const slotStartMs = new Date(y, m - 1, d, hour, 0, 0, 0).getTime();
    const slotEndMs = new Date(y, m - 1, d, hour + 1, 0, 0, 0).getTime();

    return activeReservations.find((r) => {
      if (r.chargerId !== chargerId) return false;
      const rStart = new Date(r.startTime).getTime();
      const rEnd = new Date(r.endTime).getTime();
      return rStart < slotEndMs && rEnd > slotStartMs;
    });
  };

  const nowMs = Date.now();

  return (
    <div className="card calendar-card">
      <div className="calendar-header">
        <div>
          <h3>
            <CalendarDays size={18} className="section-icon" />
            {t.calendarTitle}
          </h3>
          <p className="chart-hint">{t.calendarHint}</p>
        </div>

        <div className="calendar-controls">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChangeDate(addDaysToYmd(selectedDate, -1))}
            aria-label={t.prevDay}
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChangeDate(todayLocalYmd())}
          >
            {t.todayBtn}
          </button>

          <input
            type="date"
            className="input-control input-date-compact"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onChangeDate(e.target.value);
            }}
            aria-label={t.dateField}
          />

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChangeDate(addDaysToYmd(selectedDate, 1))}
            aria-label={t.nextDay}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="calendar-date-banner">
        <strong>{formatDateOnly(`${selectedDate}T12:00:00`, lang)}</strong>
        <div className="calendar-legend">
          <span className="cal-legend-item">
            <span className="cal-box cal-box-free" />
            {t.slotFree}
          </span>
          <span className="cal-legend-item">
            <span className="cal-box cal-box-booked" />
            {t.slotBooked}
          </span>
        </div>
      </div>

      <div className="calendar-scroll">
        <table className="calendar-grid" aria-label={t.calendarTitle}>
          <thead>
            <tr>
              <th className="cal-charger-col">{t.chargerField}</th>
              {HOURS.map((h) => (
                <th key={h} className="cal-hour-col">
                  {String(h).padStart(2, '0')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chargers.map((charger) => (
              <tr key={charger.id}>
                <th scope="row" className="cal-charger-cell">
                  <span className="cal-charger-code">{charger.code}</span>
                  <span className="cal-charger-kw">{charger.maxPowerKw} kW</span>
                </th>
                {HOURS.map((hour) => {
                  const booking = findReservationForHour(charger.id, hour);
                  const slotDate = new Date(y, m - 1, d, hour, 0, 0, 0);
                  const isPast = slotDate.getTime() < nowMs;

                  if (booking) {
                    const label = `${booking.chargerCode}: ${formatTimeOnly(booking.startTime, lang)}–${formatTimeOnly(booking.endTime, lang)} (${booking.driverName})`;
                    return (
                      <td key={hour} className="cal-cell">
                        <button
                          type="button"
                          className={`cal-slot cal-slot-booked ${
                            inspectedReservation?.id === booking.id ? 'cal-slot-selected' : ''
                          }`}
                          title={label}
                          aria-label={label}
                          onClick={() => setInspectedReservation(booking)}
                        />
                      </td>
                    );
                  }

                  return (
                    <td key={hour} className="cal-cell">
                      <button
                        type="button"
                        className={`cal-slot ${isPast ? 'cal-slot-past' : 'cal-slot-free'}`}
                        disabled={isPast}
                        title={`${charger.code} · ${String(hour).padStart(2, '0')}:00`}
                        aria-label={`${charger.code} ${String(hour).padStart(2, '0')}:00 ${t.slotFree}`}
                        onClick={() => onSelectEmptySlot(charger.id, slotDate.toISOString())}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {inspectedReservation && (
        <div className="calendar-inspector" role="status">
          <span>
            <strong>{inspectedReservation.chargerCode}</strong> ({inspectedReservation.chargerName}) ·{' '}
            {formatTimeOnly(inspectedReservation.startTime, lang)} –{' '}
            {formatTimeOnly(inspectedReservation.endTime, lang)} ({inspectedReservation.durationHours}h) ·{' '}
            {inspectedReservation.driverName}
            {inspectedReservation.vehicleLabel ? ` · ${inspectedReservation.vehicleLabel}` : ''}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setInspectedReservation(null)}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
