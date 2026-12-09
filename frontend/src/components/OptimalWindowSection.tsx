import { AlertTriangle, CalendarPlus, Clock, Sparkles } from 'lucide-react';
import { formatDateTime, formatTimeOnly } from '../i18n/translations';
import type { Language, TranslationDict } from '../i18n/translations';
import type { OptimalWindowResponse } from '../types/api';

interface OptimalWindowSectionProps {
  hours: number;
  onChangeHours: (hours: number) => void;
  optimalWindow: OptimalWindowResponse | null;
  loading: boolean;
  error: string | null;
  onReserveWindow: (window: OptimalWindowResponse) => void;
  lang: Language;
  t: TranslationDict;
}

const HOUR_OPTIONS = [1, 2, 3, 4, 5, 6];

export function OptimalWindowSection({
  hours,
  onChangeHours,
  optimalWindow,
  loading,
  error,
  onReserveWindow,
  lang,
  t,
}: OptimalWindowSectionProps) {
  const crossesMidnight =
    optimalWindow !== null &&
    new Date(optimalWindow.startTime).toDateString() !== new Date(optimalWindow.endTime).toDateString();

  return (
    <section id="optimal-window" className="section-block">
      <div className="section-head">
        <div>
          <h2>
            <Sparkles size={20} className="section-icon" />
            {t.windowHeading}
          </h2>
          <p className="section-desc">{t.windowSubheading}</p>
        </div>
      </div>

      <div className="card window-card">
        <div className="duration-picker-row">
          <span className="duration-label">
            <Clock size={16} />
            {t.durationLabel}:
          </span>
          <div className="duration-pills" role="group" aria-label={t.durationLabel}>
            {HOUR_OPTIONS.map((h) => (
              <button
                key={h}
                type="button"
                className={`pill-btn ${hours === h ? 'pill-btn-active' : ''}`}
                onClick={() => onChangeHours(h)}
                aria-pressed={hours === h}
              >
                {h} {t.hoursUnit}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="banner banner-warning" role="alert">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {loading && !optimalWindow ? (
          <p className="muted-text">{t.calculatingWindow}</p>
        ) : (
          optimalWindow && (
            <div className="window-result">
              {optimalWindow.notice && (
                <div className="banner banner-info" role="status">
                  <AlertTriangle size={15} />
                  <span>{optimalWindow.notice}</span>
                </div>
              )}

              <div className="window-stats-grid">
                <div className="stat-box">
                  <span className="stat-label">{t.windowStart}</span>
                  <strong className="stat-value" data-testid="optimal-start">
                    {formatDateTime(optimalWindow.startTime, lang)}
                  </strong>
                </div>

                <div className="stat-box">
                  <span className="stat-label">
                    {t.windowEnd}
                    {crossesMidnight && (
                      <span className="badge badge-subtle">{t.crossMidnightBadge}</span>
                    )}
                  </span>
                  <strong className="stat-value" data-testid="optimal-end">
                    {formatDateTime(optimalWindow.endTime, lang)}
                  </strong>
                </div>

                <div className="stat-box stat-box-highlight">
                  <span className="stat-label">{t.windowAvgClean}</span>
                  <strong className="stat-value stat-value-green" data-testid="optimal-clean-pct">
                    {optimalWindow.averageCleanEnergyPercentage.toFixed(1)}%
                  </strong>
                </div>

                <div className="stat-action">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onReserveWindow(optimalWindow)}
                  >
                    <CalendarPlus size={16} />
                    {t.reserveOptimalBtn}
                  </button>
                </div>
              </div>

              <div className="window-slots-wrap">
                <div className="window-slots-title">{t.slotBreakdown}</div>
                <div className="window-slots-grid">
                  {optimalWindow.slots.map((slot) => (
                    <div key={slot.from} className="mini-slot">
                      <span className="mini-slot-time">
                        {formatTimeOnly(slot.from, lang)}–{formatTimeOnly(slot.to, lang)}
                      </span>
                      <div className="mini-slot-bar-track">
                        <div
                          className="mini-slot-bar-fill"
                          style={{ width: `${Math.min(100, slot.cleanEnergyPercentage)}%` }}
                        />
                      </div>
                      <span className="mini-slot-pct">{slot.cleanEnergyPercentage.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </section>
  );
}
