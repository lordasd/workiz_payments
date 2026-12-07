// Talks to the NestJS API. The URL is fixed into the app at build time.
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://workizpayments-production.up.railway.app';

export type Status = 'approved' | 'declined' | 'pending';
export type Method = 'card' | 'check';

export interface Payment {
  id: string;
  amountCents: number;
  customerName: string;
  method: Method;
  status: Status;
  createdAt: string;
  card?: { brand: 'visa' | 'mastercard' | 'amex' | 'discover'; last4: string; expiry: string; holderName: string };
  check?: { routingNumber: string; accountLast4: string; checkNumber: string };
}

export interface Stats {
  today: { count: number; amountCents: number };
  week: { count: number; amountCents: number };
  last7Days: { date: string; amountCents: number }[];
  byMethod: { card: number; check: number };
  successRate: number | null;
  avgTicketCents: number;
  latest: Payment[];
}

/** An error to show the technician, with per-field messages when the server rejected the input. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

let token: string | null = null;
let onUnauthorized = () => {};

export const setToken = (value: string | null) => (token = value);
export const setUnauthorizedHandler = (handler: () => void) => (onUnauthorized = handler);

export async function api<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE_URL + path, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError('No connection to the server. Check your internet and try again.', 0);
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized(); // session expired or logged out elsewhere
    const message = typeof data.message === 'string' ? data.message : 'Something went wrong, please try again.';
    throw new ApiError(message, res.status, data.errors ?? {});
  }
  return data as T;
}
