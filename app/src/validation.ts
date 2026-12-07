// The same rules the API enforces (api/src/validation.ts), checked on the phone first so the
// technician sees mistakes immediately. The server checks everything again.
import { z } from 'zod';
import { copy } from './copy';

const t = copy.validation;
export const MAX_AMOUNT_CENTS = 1_000_000; // $10,000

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
  const validPrefix = prefix <= 12 || (prefix >= 21 && prefix <= 32) || (prefix >= 61 && prefix <= 72) || prefix === 80;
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

/** "12.5" → 1250 cents, or null if it isn't a number with up to 2 decimals. Strings avoid float errors. */
export function parseAmount(text: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  return +match[1] * 100 + +(match[2] ?? '0').padEnd(2, '0');
}

const personName = z
  .string()
  .trim()
  .min(2, t.nameShort)
  .max(60, t.nameLong)
  .regex(/^\p{L}[\p{L} '.-]*$/u, t.nameChars);

const amountCents = z.number().int().min(1, t.amountMin).max(MAX_AMOUNT_CENTS, t.amountMax);

/** Step 1: amount and customer. */
export const detailsSchema = z.object({ amountCents, customerName: personName });

export const cardSchema = z
  .object({
    number: z.string().regex(/^\d{13,19}$/, t.cardDigits),
    expiry: z
      .string()
      .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, t.expiryFormat)
      .refine((e) => isValidExpiry(e), t.expiryInvalid),
    cvv: z.string().regex(/^\d{3,4}$/, t.cvvFormat),
    holderName: personName,
  })
  .superRefine((c, ctx) => {
    const brand = cardBrand(c.number);
    if (!brand) {
      ctx.addIssue({ code: 'custom', path: ['number'], message: t.cardUnsupported });
      return;
    }
    if (!CARD_LENGTHS[brand].includes(c.number.length) || !luhn(c.number)) {
      ctx.addIssue({ code: 'custom', path: ['number'], message: t.cardInvalid });
    }
    const cvvLength = brand === 'amex' ? 4 : 3;
    if (c.cvv.length !== cvvLength) {
      ctx.addIssue({ code: 'custom', path: ['cvv'], message: t.cvvLength(cvvLength) });
    }
  });

export const checkSchema = z.object({
  routingNumber: z.string().refine(isRoutingNumber, t.routingInvalid),
  accountNumber: z.string().regex(/^\d{4,17}$/, t.accountInvalid),
  checkNumber: z.string().regex(/^\d{1,10}$/, t.checkNumberInvalid),
});

export type CardInput = z.infer<typeof cardSchema>;
export type CheckInput = z.infer<typeof checkSchema>;

/** Validates and returns either the clean data or one message per field ({ "number": "Invalid card number" }). */
export function validate<T>(
  schema: z.ZodType<T>,
  value: unknown,
): { data: T; errors: null } | { data: null; errors: Record<string, string> } {
  const result = schema.safeParse(value);
  if (result.success) return { data: result.data, errors: null };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) errors[issue.path.join('.') || '_'] ??= issue.message;
  return { data: null, errors };
}
