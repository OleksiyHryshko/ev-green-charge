import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  MapPin,
  PlugZap,
  Trash2,
} from 'lucide-react';
import {
  formatDateTime,
  formatTimeOnly,
  translateErrorCode,
} from '../i18n/translations';
import type { Language, TranslationDict } from '../i18n/translations';
import type {
  Charger,
  CreateReservationPayload,
  OptimalWindowResponse,
  Reservation,
} from '../types/api';
import {
  buildReservationsCsv,
  buildReservationsIcs,
  triggerFileDownload,
} from '../utils/export';
import { ReservationCalendar, todayLocalYmd } from './ReservationCalendar';

interface ReservationSectionProps {
  chargers: Charger[];
  reservations: Reservation[];
  optimalWindow: OptimalWindowResponse | null;
  includeCancelled: boolean;
  onToggleIncludeCancelled: (val: boolean) => void;
  onCreateReservation: (payload: CreateReservationPayload) => Promise<void>;
  onCancelReservation: (id: string) => Promise<void>;
  prefillRequest: { chargerId?: string; startIso: string; durationHours?: number; nonce: number } | null;
  lang: Language;
  t: TranslationDict;
}

function toLocalDateAndTime(iso: string): { date: string; time: string } {
  const dt = new Date(iso);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return { date: `${yy}-${mm}-${dd}`, time: `${hh}:${min}` };
}

function nextFullHourIso(): string {
  const dt = new Date();
  dt.setMinutes(0, 0, 0);
  dt.setHours(dt.getHours() + 1);
  return dt.toISOString();
}

export function ReservationSection({
  chargers,
  reservations,
  optimalWindow,
  includeCancelled,
  onToggleIncludeCancelled,
  onCreateReservation,
  onCancelReservation,
  prefillRequest,
  lang,
  t,
}: ReservationSectionProps) {
  const initialDateTime = toLocalDateAndTime(nextFullHourIso());

  const [selectedChargerId, setSelectedChargerId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(initialDateTime.date);
  const [startTime, setStartTime] = useState<string>(initialDateTime.time);
  const [durationHours, setDurationHours] = useState<number>(2);
  const [driverName, setDriverName] = useState<string>('');
  const [vehicleLabel, setVehicleLabel] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [filterChargerId, setFilterChargerId] = useState<string>('ALL');
  const [calendarDate, setCalendarDate] = useState<string>(todayLocalYmd());

  useEffect(() => {
    if (!selectedChargerId && chargers.length > 0) {
      setSelectedChargerId(chargers[0].id);
    }
  }, [chargers, selectedChargerId]);

  useEffect(() => {
    if (!prefillRequest) return;
    const { date, time } = toLocalDateAndTime(prefillRequest.startIso);
    if (prefillRequest.chargerId) {
      setSelectedChargerId(prefillRequest.chargerId);
    }
    setStartDate(date);
    setStartTime(time);
    setCalendarDate(date);
    if (prefillRequest.durationHours) {
      setDurationHours(prefillRequest.durationHours);
    }
    setFormError(null);
    setFormSuccess(null);
  }, [prefillRequest]);

  const computedStartDate = new Date(`${startDate}T${startTime}:00`);
  const validStart = !Number.isNaN(computedStartDate.getTime());
  const computedEndIso = validStart
    ? new Date(computedStartDate.getTime() + durationHours * 3600_000).toISOString()
    : null;

  const handleApplyOptimal = () => {
    if (!optimalWindow) return;
    const { date, time } = toLocalDateAndTime(optimalWindow.startTime);
    setStartDate(date);
    setStartTime(time);
    setCalendarDate(date);
    setDurationHours(optimalWindow.durationHours);
    setFormError(null);
    setFormSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!selectedChargerId || !validStart) {
      setFormError(t.errGeneric);
      return;
    }

    if (computedStartDate.getTime() < Date.now()) {
      setFormError(t.errPast);
      return;
    }

    setSubmitting(true);
    try {
      await onCreateReservation({
        chargerId: selectedChargerId,
        startTime: computedStartDate.toISOString(),
        durationHours,
        driverName: driverName.trim() || undefined,
        vehicleLabel: vehicleLabel.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setFormSuccess(t.bookingSuccess);
      setCalendarDate(startDate);
      setNotes('');
    } catch (err: unknown) {
      const apiErr = err as { code?: string; message?: string };
      setFormError(translateErrorCode(apiErr.code, apiErr.message ?? '', t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    setCancellingId(id);
    setFormError(null);
    try {
      await onCancelReservation(id);
    } catch (err: unknown) {
      const apiErr = err as { code?: string; message?: string };
      setFormError(translateErrorCode(apiErr.code, apiErr.message ?? '', t));
    } finally {
      setCancellingId(null);
    }
  };

  const visibleReservations = reservations.filter(
    (r) => filterChargerId === 'ALL' || r.chargerId === filterChargerId,
  );

  return (
    <section id="reservations" className="section-block">
      <div className="section-head">
        <div>
          <h2>
            <PlugZap size={20} className="section-icon" />
            {t.bookingHeading}
          </h2>
          <p className="section-desc">{t.bookingSubheading}</p>
        </div>
      </div>

      <div className="chargers-strip" role="list" aria-label={t.selectChargerLabel}>
        {chargers.map((charger) => {
          const selected = charger.id === selectedChargerId;
          return (
            <button
              key={charger.id}
              type="button"
              role="listitem"
              className={`card charger-card ${selected ? 'charger-card-active' : ''}`}
              onClick={() => setSelectedChargerId(charger.id)}
            >
              <div className="charger-card-top">
                <span className="charger-code-badge">{charger.code}</span>
                <span className="charger-power-pill">{charger.maxPowerKw} kW</span>
              </div>
              <strong className="charger-name">{charger.name}</strong>
              <span className="charger-meta">
                <MapPin size={13} />
                {charger.location}
              </span>
              <span className="charger-connector">
                {t.connectorLabel}: {charger.connectorType}
              </span>
            </button>
          );
        })}
      </div>

      <div className="booking-layout">
        <form className="card booking-form" onSubmit={handleSubmit} noValidate>
          <div className="form-header-row">
            <h3>{t.newReservationTitle}</h3>
            {optimalWindow && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleApplyOptimal}
              >
                {t.useOptimalShortcut}
              </button>
            )}
          </div>

          {formError && (
            <div className="banner banner-error" role="alert">
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="banner banner-success" role="status">
              <CheckCircle2 size={16} />
              <span>{formSuccess}</span>
            </div>
          )}

          <div className="form-grid">
            <label className="field">
              <span>{t.chargerField}</span>
              <select
                className="input-control"
                value={selectedChargerId}
                onChange={(e) => setSelectedChargerId(e.target.value)}
                required
              >
                {chargers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name} ({c.maxPowerKw} kW)
                  </option>
                ))}
              </select>
            </label>

            <div className="field-row-2">
              <label className="field">
                <span>{t.dateField}</span>
                <input
                  type="date"
                  className="input-control"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span>{t.timeField}</span>
                <input
                  type="time"
                  step={1800}
                  className="input-control"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </label>
            </div>

            <div className="field">
              <span>{t.durationField}</span>
              <div className="duration-pills">
                {[1, 2, 3, 4, 5, 6].map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={`pill-btn ${durationHours === h ? 'pill-btn-active' : ''}`}
                    onClick={() => setDurationHours(h)}
                    aria-pressed={durationHours === h}
                  >
                    {h}h
                  </button>
                ))}
              </div>
              {computedEndIso && (
                <small className="field-hint">
                  {t.endPreview}: <strong>{formatDateTime(computedEndIso, lang)}</strong>
                </small>
              )}
            </div>

            <div className="field-row-2">
              <label className="field">
                <span>{t.driverField}</span>
                <input
                  type="text"
                  className="input-control"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder={t.driverPlaceholder}
                  maxLength={100}
                />
              </label>

              <label className="field">
                <span>{t.vehicleField}</span>
                <input
                  type="text"
                  className="input-control"
                  value={vehicleLabel}
                  onChange={(e) => setVehicleLabel(e.target.value)}
                  placeholder={t.vehiclePlaceholder}
                  maxLength={100}
                />
              </label>
            </div>

            <label className="field">
              <span>{t.notesField}</span>
              <input
                type="text"
                className="input-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.notesPlaceholder}
                maxLength={300}
              />
            </label>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting || chargers.length === 0}>
            {submitting ? t.bookingInProgress : t.bookSubmitBtn}
          </button>
        </form>

        <div className="card reservations-list-card">
          <div className="list-header">
            <h3>{t.listTitle}</h3>
            <div className="list-export-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={visibleReservations.length === 0}
                onClick={() =>
                  triggerFileDownload(
                    'ev-reservations.csv',
                    buildReservationsCsv(visibleReservations),
                    'text/csv;charset=utf-8',
                  )
                }
              >
                <Download size={14} />
                {t.exportCsv}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={visibleReservations.length === 0}
                onClick={() =>
                  triggerFileDownload(
                    'ev-reservations.ics',
                    buildReservationsIcs(visibleReservations),
                    'text/calendar;charset=utf-8',
                  )
                }
              >
                <Calendar size={14} />
                {t.exportIcsAll}
              </button>
            </div>
          </div>

          <div className="list-filters">
            <select
              className="input-control input-compact"
              value={filterChargerId}
              onChange={(e) => setFilterChargerId(e.target.value)}
              aria-label={t.chargerField}
            >
              <option value="ALL">{t.allChargers}</option>
              {chargers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={includeCancelled}
                onChange={(e) => onToggleIncludeCancelled(e.target.checked)}
              />
              <span>{t.showCancelled}</span>
            </label>
          </div>

          {visibleReservations.length === 0 ? (
            <p className="muted-empty">{t.noReservations}</p>
          ) : (
            <ul className="reservation-items">
              {visibleReservations.map((res) => {
                const isCancelled = res.status === 'CANCELLED';
                return (
                  <li
                    key={res.id}
                    className={`reservation-item ${isCancelled ? 'reservation-item-cancelled' : ''}`}
                  >
                    <div className="reservation-item-main">
                      <div className="reservation-item-top">
                        <span className="charger-code-badge">{res.chargerCode}</span>
                        <strong>{res.chargerName}</strong>
                        <span className={`badge ${isCancelled ? 'badge-muted' : 'badge-active'}`}>
                          {isCancelled ? t.cancelledStatus : t.activeStatus}
                        </span>
                      </div>
                      <div className="reservation-time-line">
                        {formatDateTime(res.startTime, lang)} → {formatTimeOnly(res.endTime, lang)} ({res.durationHours}h)
                      </div>
                      <div className="reservation-meta-line">
                        <span>{res.driverName}</span>
                        {res.vehicleLabel && <span> · {res.vehicleLabel}</span>}
                        {res.notes && <span> · {res.notes}</span>}
                      </div>
                    </div>

                    <div className="reservation-item-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        title={t.addToCalendar}
                        onClick={() =>
                          triggerFileDownload(
                            `ev-charging-${res.chargerCode}.ics`,
                            buildReservationsIcs([res]),
                            'text/calendar;charset=utf-8',
                          )
                        }
                      >
                        <Calendar size={14} />
                        {t.addToCalendar}
                      </button>

                      {!isCancelled && (
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          disabled={cancellingId === res.id}
                          onClick={() => handleCancel(res.id)}
                        >
                          <Trash2 size={14} />
                          {cancellingId === res.id ? t.cancellingBtn : t.cancelBtn}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <ReservationCalendar
        chargers={chargers}
        reservations={reservations}
        selectedDate={calendarDate}
        onChangeDate={setCalendarDate}
        onSelectEmptySlot={(chargerId, startIso) => {
          const { date, time } = toLocalDateAndTime(startIso);
          setSelectedChargerId(chargerId);
          setStartDate(date);
          setStartTime(time);
          setFormError(null);
          setFormSuccess(null);
        }}
        lang={lang}
        t={t}
      />
    </section>
  );
}
