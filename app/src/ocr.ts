import type { CardInput, CheckInput } from './validation';

/**
 * Reads payment details from a photo taken with the camera. Screens only use this interface, so the
 * mock below can be swapped for real on-device OCR (e.g. ML Kit text recognition) in this file only.
 */
export interface OcrService {
  /** Card number and expiry from a photo of the front of a card; null if unreadable. */
  recognizeCard(photoUri: string): Promise<Pick<CardInput, 'number' | 'expiry'> | null>;
  /** Routing, account and check numbers from the MICR line of a check; null if unreadable. */
  recognizeCheck(photoUri: string): Promise<CheckInput | null>;
}

// Test cards that cycle on each scan. The last one is the processor's decline test card.
const SAMPLE_CARDS = [
  { number: '4242424242424242', expiry: '12/30' }, // Visa
  { number: '5555555555554444', expiry: '08/29' }, // Mastercard
  { number: '378282246310005', expiry: '03/31' }, // Amex
  { number: '6011111111111117', expiry: '11/28' }, // Discover
  { number: '4000000000000002', expiry: '06/30' }, // Visa: always declined
];

const SAMPLE_CHECKS = [
  { routingNumber: '021000021', accountNumber: '123456789', checkNumber: '1042' },
  { routingNumber: '011000015', accountNumber: '9876543210', checkNumber: '2087' },
  { routingNumber: '121000358', accountNumber: '55501234', checkNumber: '315' },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let cardScans = 0;
let checkScans = 0;

/** Mock OCR: ignores the photo and returns the next sample after a short "reading" delay. */
const mockOcr: OcrService = {
  async recognizeCard() {
    await wait(900);
    return SAMPLE_CARDS[cardScans++ % SAMPLE_CARDS.length];
  },
  async recognizeCheck() {
    await wait(1200);
    return SAMPLE_CHECKS[checkScans++ % SAMPLE_CHECKS.length];
  },
};

export const ocr: OcrService = mockOcr;
