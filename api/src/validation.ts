import { z } from 'zod';

export const MAX_AMOUNT_CENTS = 1_000_000; // $10,000 per payment

export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'discover';

const CARD_LENGTHS: Record<CardBrand, number[]> = {
  visa: [13, 16, 19],
  mastercard: [16],
  amex: [15],
  discover: [16, 17, 18, 19],
};

/** Detects the card brand from its prefix (IIN ranges). */
export function cardBrand(number: string): CardBrand | null {
  const p2 = +number.slice(0, 2);
  const p3 = +number.slice(0, 3);
  const p6 = +number.slice(0, 6);
  if (p2 === 34 || p2 === 37) return 'amex';
  if (number.startsWith('4')) return 'visa';
  if ((p2 >= 51 && p2 <= 55) || (p6 >= 222100 && p6 <= 272099)) return 'mastercard';
  if (number.startsWith('6011') || p2 === 65 || (p3 >= 644 && p3 <= 649)) return 'discover';
  return null;
}

/** Luhn checksum: catches typos in card numbers. */
export function luhn(number: string): boolean {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let digit = +number[number.length - 1 - i];
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** US ABA routing number: valid Federal Reserve prefix and 3-7-1 weighted checksum. */
export function isRoutingNumber(routing: string): boolean {
  if (!/^\d{9}$/.test(routing)) return false;
  const prefix = +routing.slice(0, 2);
  const validPrefix =
    prefix <= 12 || (prefix >= 21 && prefix <= 32) || (prefix >= 61 && prefix <= 72) || prefix === 80;
  const d = [...routing].map(Number);
  const checksum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8]);
  return validPrefix && checksum % 10 === 0;
}

/** "MM/YY": the card is valid through the end of that month, and at most 20 years ahead. */
export function isValidExpiry(expiry: string, now = new Date()): boolean {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  if (!match) return false;
  const months = (2000 + +match[2]) * 12 + +match[1] - 1;
  const nowMonths = now.getFullYear() * 12 + now.getMonth();
  return months >= nowMonths && months <= nowMonths + 20 * 12;
}

const personName = z
  .string()
  .trim()
  .min(2, 'At least 2 characters')
  .max(60, 'At most 60 characters')
  .regex(/^\p{L}[\p{L} '.-]*$/u, "Only letters, spaces and ' - .");

const card = z
  .object({
    number: z.string().regex(/^\d{13,19}$/, 'Card number must be 13-19 digits'),
    expiry: z
      .string()
      .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use MM/YY')
      .refine((e) => isValidExpiry(e), 'Card is expired or the date is invalid'),
    cvv: z.string().regex(/^\d{3,4}$/, 'CVV must be 3 or 4 digits'),
    holderName: personName,
  })
  .superRefine((c, ctx) => {
    const brand = cardBrand(c.number);
    if (!brand) {
      ctx.addIssue({ code: 'custom', path: ['number'], message: 'Unsupported card type' });
      return;
    }
    if (!CARD_LENGTHS[brand].includes(c.number.length) || !luhn(c.number)) {
      ctx.addIssue({ code: 'custom', path: ['number'], message: 'Invalid card number' });
    }
    const cvvLength = brand === 'amex' ? 4 : 3;
    if (c.cvv.length !== cvvLength) {
      ctx.addIssue({ code: 'custom', path: ['cvv'], message: `CVV must be ${cvvLength} digits` });
    }
  });

const check = z.object({
  routingNumber: z.string().refine(isRoutingNumber, 'Invalid routing number'),
  accountNumber: z.string().regex(/^\d{4,17}$/, 'Account number must be 4-17 digits'),
  checkNumber: z.string().regex(/^\d{1,10}$/, 'Check number must be 1-10 digits'),
});

const paymentBase = {
  amountCents: z
    .number()
    .int('Amount must be in whole cents')
    .min(1, 'Amount must be more than $0')
    .max(MAX_AMOUNT_CENTS, 'Amount can be at most $10,000'),
  customerName: personName,
};

export const createPaymentSchema = z.discriminatedUnion('method', [
  z.object({ ...paymentBase, method: z.literal('card'), card }),
  z.object({ ...paymentBase, method: z.literal('check'), check }),
]);
export type CreatePayment = z.infer<typeof createPaymentSchema>;

export const loginSchema = z.object({
  email: z.email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
});

export const METHODS = ['card', 'check'] as const;
export const STATUSES = ['approved', 'declined', 'pending'] as const;

// Epoch ms, inclusive. An empty value ("?to=") means "not set", not 0 (January 1970).
const epochMs = z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().int().optional());

export const listQuerySchema = z.object({
  from: epochMs,
  to: epochMs,
  method: z.enum(METHODS).optional(),
  status: z.enum(STATUSES).optional(),
});
export type ListQuery = z.infer<typeof listQuerySchema>;

function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const statsQuerySchema = z.object({
  tz: z.string().refine(isTimeZone, 'Unknown time zone').default('UTC'),
});

/** Turns Zod issues into { "card.number": "Invalid card number" }: one message per field. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.') || '_';
    errors[path] ??= issue.message;
  }
  return errors;
}
