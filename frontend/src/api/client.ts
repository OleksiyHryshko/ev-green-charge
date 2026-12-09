import type {
  ApiErrorPayload,
  Charger,
  CreateReservationPayload,
  EnergyMixResponse,
  OptimalWindowResponse,
  Reservation,
} from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, string>;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiRequestError';
    this.status = payload.status;
    this.code = payload.code ?? 'UNKNOWN_ERROR';
    this.details = payload.details ?? {};
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let payload: ApiErrorPayload = {
      status: response.status,
      code: 'HTTP_ERROR',
      message: `Request failed with status ${response.status}`,
    };
    try {
      const parsed = (await response.json()) as Partial<ApiErrorPayload>;
      payload = {
        status: parsed.status ?? response.status,
        code: parsed.code ?? 'HTTP_ERROR',
        message: parsed.message ?? payload.message,
        details: parsed.details ?? {},
      };
    } catch {
      // keep default payload
    }
    throw new ApiRequestError(payload);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  getEnergyMix(): Promise<EnergyMixResponse> {
    return request<EnergyMixResponse>('/api/energy/mix');
  },

  getOptimalWindow(hours: number): Promise<OptimalWindowResponse> {
    return request<OptimalWindowResponse>(`/api/energy/optimal-window?hours=${encodeURIComponent(hours)}`);
  },

  getChargers(): Promise<Charger[]> {
    return request<Charger[]>('/api/chargers');
  },

  getReservations(params?: { chargerId?: string; includeCancelled?: boolean }): Promise<Reservation[]> {
    const query = new URLSearchParams();
    if (params?.chargerId) {
      query.set('chargerId', params.chargerId);
    }
    if (params?.includeCancelled) {
      query.set('includeCancelled', 'true');
    }
    const qs = query.toString();
    return request<Reservation[]>(`/api/reservations${qs ? `?${qs}` : ''}`);
  },

  createReservation(payload: CreateReservationPayload): Promise<Reservation> {
    return request<Reservation>('/api/reservations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  cancelReservation(id: string): Promise<Reservation> {
    return request<Reservation>(`/api/reservations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
