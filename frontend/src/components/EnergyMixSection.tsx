import { useState } from 'react';
import { AlertTriangle, Award, Leaf, RefreshCw } from 'lucide-react';
import {
  CLEAN_FUEL_KEYS,
  FUEL_COLORS,
  FUEL_LABELS,
  formatDateOnly,
  formatDateTime,
  formatTimeOnly,
} from '../i18n/translations';
import type { Language, TranslationDict } from '../i18n/translations';
import type { CleanSlot, DailyEnergyMix, EnergyMixResponse, OptimalWindowResponse } from '../types/api';

interface EnergyMixSectionProps {
  mixData: EnergyMixResponse | null;
  optimalWindow: OptimalWindowResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  lang: Language;
  t: TranslationDict;
}

export function EnergyMixSection({
  mixData,
  optimalWindow,
  loading,
  error,
  onRetry,
  lang,
  t,
}: EnergyMixSectionProps) {
  const [hoveredSlot, setHoveredSlot] = useState<CleanSlot | null>(null);

  const dayLabel = (day: DailyEnergyMix): string => {
    if (day.dayOffset === 0) return t.dayToday;
    if (day.dayOffset === 1) return t.dayTomorrow;
    return t.dayAfterTomorrow;
  };

  return (
    <section id="energy-mix" className="section-block">
      <div className="section-head">
        <div>
          <h2>
            <Leaf size={20} className="section-icon" />
            {t.mixHeading}
          </h2>
          <p className="section-desc">{t.mixSubheading}</p>
        </div>
      </div>

      {mixData?.notice && (
        <div className="banner banner-warning" role="status">
          <AlertTriangle size={16} />
          <span>{mixData.notice}</span>
        </div>
      )}

      {error && !mixData && (
        <div className="card error-card" role="alert">
          <div className="error-card-body">
            <AlertTriangle size={20} />
            <div>
              <strong>{t.mixErrorTitle}</strong>
              <p>{error}</p>
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
            <RefreshCw size={14} />
            {t.retry}
          </button>
        </div>
      )}

      {loading && !mixData ? (
        <div className="grid-3">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="card skeleton-card" aria-busy="true" />
          ))}
        </div>
      ) : (
        mixData && (
          <>
            <div className="grid-3">
              {mixData.days.map((day) => {
                const sortedFuels = Object.entries(day.averageMix).sort((a, b) => {
                  const aClean = CLEAN_FUEL_KEYS.has(a[0]) ? 0 : 1;
                  const bClean = CLEAN_FUEL_KEYS.has(b[0]) ? 0 : 1;
                  if (aClean !== bClean) return aClean - bClean;
                  return b[1] - a[1];
                });

                const fossilPct = Math.max(0, Math.round((100 - day.cleanEnergyPercentage) * 100) / 100);

                return (
                  <article
                    key={day.date}
                    className={`card day-card ${day.cleanestDay ? 'day-card-cleanest' : ''}`}
                    data-testid={`day-card-${day.dayOffset}`}
                  >
                    <div className="day-card-top">
                      <div>
                        <span className="day-eyebrow">{dayLabel(day)}</span>
                        <h3>{formatDateOnly(day.date, lang)}</h3>
                      </div>
                      {day.cleanestDay && (
                        <span className="badge badge-cleanest">
                          <Award size={14} />
                          {t.cleanestBadge}
                        </span>
                      )}
                    </div>

                    {day.intervalCount === 0 ? (
                      <p className="muted-empty">{t.noIntervalsDay}</p>
                    ) : (
                      <>
                        <div className="clean-metric-row">
                          <div>
                            <div className="clean-pct-value">{day.cleanEnergyPercentage.toFixed(1)}%</div>
                            <div className="clean-pct-label">{t.cleanEnergyLabel}</div>
                          </div>
                          <div className="interval-pill" title={`${day.intervalCount}/${day.expectedIntervalCount}`}>
                            {day.partialData ? `${t.partialDayNotice} · ` : ''}
                            {day.intervalCount}/{day.expectedIntervalCount} {t.intervalsCount}
                          </div>
                        </div>

                        <div
                          className="split-bar"
                          role="img"
                          aria-label={`${t.cleanEnergyLabel} ${day.cleanEnergyPercentage}%`}
                        >
                          <div
                            className="split-bar-clean"
                            style={{ width: `${Math.min(100, day.cleanEnergyPercentage)}%` }}
                          />
                          <div
                            className="split-bar-fossil"
                            style={{ width: `${Math.min(100, fossilPct)}%` }}
                          />
                        </div>
                        <div className="split-legend">
                          <span className="legend-clean">
                            {t.cleanEnergyLabel}: {day.cleanEnergyPercentage.toFixed(1)}%
                          </span>
                          <span className="legend-fossil">
                            {t.fossilOtherLabel}: {fossilPct.toFixed(1)}%
                          </span>
                        </div>

                        <ul className="fuel-list">
                          {sortedFuels.map(([fuel, pct]) => {
                            const isClean = CLEAN_FUEL_KEYS.has(fuel);
                            const label = FUEL_LABELS[lang][fuel] ?? fuel;
                            const color = FUEL_COLORS[fuel] ?? '#64748b';
                            return (
                              <li key={fuel} className="fuel-item">
                                <div className="fuel-item-header">
                                  <span className="fuel-name">
                                    <span className="fuel-dot" style={{ backgroundColor: color }} />
                                    {label}
                                    {isClean && <span className="clean-tag">★</span>}
                                  </span>
                                  <span className="fuel-pct">{pct.toFixed(1)}%</span>
                                </div>
                                <div className="fuel-track">
                                  <div
                                    className="fuel-fill"
                                    style={{
                                      width: `${Math.min(100, pct)}%`,
                                      backgroundColor: color,
                                    }}
                                  />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                  </article>
                );
              })}
            </div>

            {mixData.slots.length > 1 && (
              <div className="card chart-card">
                <div className="chart-header">
                  <div>
                    <h3>{t.timelineTitle}</h3>
                    <p className="chart-hint">{t.timelineHint}</p>
                  </div>
                  <div className="chart-legends">
                    <span className="chart-legend-item">
                      <span className="swatch swatch-line" />
                      {t.cleanShareLegend}
                    </span>
                    {optimalWindow && (
                      <span className="chart-legend-item">
                        <span className="swatch swatch-band" />
                        {t.optimalBandLegend}
                      </span>
                    )}
                  </div>
                </div>

                <CleanTimelineChart
                  slots={mixData.slots}
                  optimalWindow={optimalWindow}
                  hoveredSlot={hoveredSlot}
                  onHoverSlot={setHoveredSlot}
                  lang={lang}
                  t={t}
                />
              </div>
            )}
          </>
        )
      )}
    </section>
  );
}

interface CleanTimelineChartProps {
  slots: CleanSlot[];
  optimalWindow: OptimalWindowResponse | null;
  hoveredSlot: CleanSlot | null;
  onHoverSlot: (slot: CleanSlot | null) => void;
  lang: Language;
  t: TranslationDict;
}

function CleanTimelineChart({
  slots,
  optimalWindow,
  hoveredSlot,
  onHoverSlot,
  lang,
  t,
}: CleanTimelineChartProps) {
  const width = 920;
  const height = 220;
  const padL = 40;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const minMs = new Date(slots[0].from).getTime();
  const maxMs = new Date(slots[slots.length - 1].to).getTime();
  const spanMs = Math.max(1, maxMs - minMs);

  const xForMs = (ms: number) => padL + ((ms - minMs) / spanMs) * plotW;
  const yForPct = (pct: number) => padT + (1 - Math.max(0, Math.min(100, pct)) / 100) * plotH;

  const linePoints = slots
    .map((s) => {
      const midMs = (new Date(s.from).getTime() + new Date(s.to).getTime()) / 2;
      return `${xForMs(midMs).toFixed(1)},${yForPct(s.cleanEnergyPercentage).toFixed(1)}`;
    })
    .join(' ');

  const areaPoints = [
    `${xForMs((new Date(slots[0].from).getTime() + new Date(slots[0].to).getTime()) / 2).toFixed(1)},${padT + plotH}`,
    linePoints,
    `${xForMs((new Date(slots[slots.length - 1].from).getTime() + new Date(slots[slots.length - 1].to).getTime()) / 2).toFixed(1)},${padT + plotH}`,
  ].join(' ');

  const optStartX = optimalWindow ? xForMs(new Date(optimalWindow.startTime).getTime()) : null;
  const optEndX = optimalWindow ? xForMs(new Date(optimalWindow.endTime).getTime()) : null;

  // Day tick boundaries (every 00:00 local/UTC visible marker)
  const dayTicks: { x: number; label: string }[] = [];
  let lastDay = '';
  for (const s of slots) {
    const dayKey = new Date(s.from).toLocaleDateString();
    if (dayKey !== lastDay) {
      lastDay = dayKey;
      dayTicks.push({
        x: xForMs(new Date(s.from).getTime()),
        label: formatDateOnly(s.from, lang),
      });
    }
  }

  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="timeline-svg"
        role="img"
        aria-label={t.timelineTitle}
        onMouseLeave={() => onHoverSlot(null)}
      >
        <defs>
          <linearGradient id="cleanAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-green)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--accent-green)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((tick) => {
          const y = yForPct(tick);
          return (
            <g key={tick}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} className="chart-grid-line" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                {tick}%
              </text>
            </g>
          );
        })}

        {optStartX !== null && optEndX !== null && optEndX > optStartX && (
          <rect
            x={Math.max(padL, optStartX)}
            y={padT}
            width={Math.min(width - padR, optEndX) - Math.max(padL, optStartX)}
            height={plotH}
            className="chart-optimal-band"
            rx={4}
          />
        )}

        {dayTicks.map((tick, idx) => (
          <g key={idx}>
            <line x1={tick.x} x2={tick.x} y1={padT} y2={padT + plotH} className="chart-day-divider" />
            <text x={tick.x + 6} y={height - 10} className="chart-axis-text">
              {tick.label}
            </text>
          </g>
        ))}

        <polygon points={areaPoints} fill="url(#cleanAreaGrad)" />
        <polyline points={linePoints} fill="none" className="chart-clean-line" strokeWidth="2.5" />

        {slots.map((slot) => {
          const x1 = xForMs(new Date(slot.from).getTime());
          const x2 = xForMs(new Date(slot.to).getTime());
          const midX = (x1 + x2) / 2;
          const isHovered = hoveredSlot?.from === slot.from;
          return (
            <g key={slot.from}>
              {isHovered && (
                <circle
                  cx={midX}
                  cy={yForPct(slot.cleanEnergyPercentage)}
                  r={5}
                  className="chart-hover-dot"
                />
              )}
              <rect
                x={x1}
                y={padT}
                width={Math.max(4, x2 - x1)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => onHoverSlot(slot)}
              />
            </g>
          );
        })}
      </svg>

      <div className="chart-tooltip-bar" aria-live="polite">
        {hoveredSlot ? (
          <span>
            <strong>{formatDateTime(hoveredSlot.from, lang)} – {formatTimeOnly(hoveredSlot.to, lang)}</strong>
            {' · '}
            {t.cleanEnergyLabel}: <strong>{hoveredSlot.cleanEnergyPercentage.toFixed(1)}%</strong>
            {' · '}
            {FUEL_LABELS[lang].wind}: {(hoveredSlot.fuelMix.wind ?? 0).toFixed(1)}%,{' '}
            {FUEL_LABELS[lang].solar}: {(hoveredSlot.fuelMix.solar ?? 0).toFixed(1)}%,{' '}
            {FUEL_LABELS[lang].nuclear}: {(hoveredSlot.fuelMix.nuclear ?? 0).toFixed(1)}%
          </span>
        ) : (
          <span className="muted-text">{t.timelineHint}</span>
        )}
      </div>
    </div>
  );
}
