export type SourceStatus = 'LIVE' | 'PARTIAL' | 'CACHED_FALLBACK' | 'UNAVAILABLE';

export interface CleanSlot {
  from: string;
  to: string;
  cleanEnergyPercentage: number;
  fuelMix: Record<string, number>;
}

export interface DailyEnergyMix {
  date: string;
  dayOffset: number;
  cleanEnergyPercentage: number;
  averageMix: Record<string, number>;
  intervalCount: number;
  expectedIntervalCount: number;
  partialData: boolean;
  cleanestDay: boolean;
}

export interface EnergyMixResponse {
  generatedAt: string;
  timezone: string;
  cleanFuels: string[];
  cleanestDate: string | null;
  days: DailyEnergyMix[];
  slots: CleanSlot[];
  sourceStatus: SourceStatus;
  notice: string | null;
}

export interface OptimalWindowResponse {
  durationHours: number;
  startTime: string;
  endTime: string;
  averageCleanEnergyPercentage: number;
  intervalCount: number;
  slots: CleanSlot[];
  searchWindowStart: string;
  searchWindowEnd: string;
  partialData: boolean;
  sourceStatus: SourceStatus;
  notice: string | null;
}

export interface Charger {
  id: string;
  code: string;
  name: string;
  location: string;
  maxPowerKw: number;
  connectorType: string;
}

export type ReservationStatus = 'ACTIVE' | 'CANCELLED';

export interface Reservation {
  id: string;
  chargerId: string;
  chargerCode: string;
  chargerName: string;
  chargerLocation: string;
  chargerMaxPowerKw: number;
  chargerConnectorType: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  driverName: string;
  vehicleLabel: string | null;
  notes: string | null;
  status: ReservationStatus;
  createdAt: string;
  cancelledAt: string | null;
}

export interface CreateReservationPayload {
  chargerId: string;
  startTime: string;
  durationHours: number;
  driverName?: string;
  vehicleLabel?: string;
  notes?: string;
}

export interface ApiErrorPayload {
  timestamp?: string;
  status: number;
  error?: string;
  code?: string;
  message: string;
  details?: Record<string, string>;
}
