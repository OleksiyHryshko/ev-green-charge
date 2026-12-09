import type { Reservation } from '../types/api';

function escapeCsvCell(value: string): string {
  const needsQuotes = /[",\n\r]/.test(value);
  const escaped = value.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function buildReservationsCsv(reservations: Reservation[]): string {
  const header = [
    'ID',
    'Charger Code',
    'Charger Name',
    'Location',
    'Start (ISO)',
    'End (ISO)',
    'Duration (h)',
    'Driver',
    'Vehicle',
    'Status',
    'Notes',
  ].join(',');

  const rows = reservations.map((r) =>
    [
      r.id,
      r.chargerCode,
      r.chargerName,
      r.chargerLocation,
      r.startTime,
      r.endTime,
      String(r.durationHours),
      r.driverName,
      r.vehicleLabel ?? '',
      r.status,
      r.notes ?? '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

function formatIcsTimestamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function buildReservationsIcs(reservations: Reservation[]): string {
  const events = reservations.map((r) => {
    const summary = `EV Charging · ${r.chargerCode} (${r.durationHours}h)`;
    const descriptionParts = [
      `Charger: ${r.chargerName}`,
      `Power: ${r.chargerMaxPowerKw} kW (${r.chargerConnectorType})`,
      `Driver: ${r.driverName}`,
      r.vehicleLabel ? `Vehicle: ${r.vehicleLabel}` : null,
      r.notes ? `Notes: ${r.notes}` : null,
    ].filter(Boolean);

    return [
      'BEGIN:VEVENT',
      `UID:${r.id}@greencharge.codibly`,
      `DTSTAMP:${formatIcsTimestamp(r.createdAt)}`,
      `DTSTART:${formatIcsTimestamp(r.startTime)}`,
      `DTEND:${formatIcsTimestamp(r.endTime)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `LOCATION:${escapeIcsText(r.chargerLocation)}`,
      `DESCRIPTION:${escapeIcsText(descriptionParts.join(' | '))}`,
      `STATUS:${r.status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED'}`,
      'END:VEVENT',
    ].join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GreenCharge UK//EV Charger Reservations//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
