import { describe, expect, it } from 'vitest';
import {
  cardBrand,
  cardSchema,
  checkSchema,
  detailsSchema,
  isRoutingNumber,
  isValidExpiry,
  luhn,
  parseAmount,
  validate,
} from './validation';

const card = { number: '4242424242424242', expiry: '12/30', cvv: '123', holderName: 'Jane Smith' };
const check = { routingNumber: '021000021', accountNumber: '123456789', checkNumber: '1042' };

describe('parseAmount', () => {
  it.each([
    ['12.50', 1250],
    ['12.5', 1250],
    ['12', 1200],
    ['0.07', 7],
    [' 3.10 ', 310],
  ])('%s → %s cents', (text, cents) => expect(parseAmount(text)).toBe(cents));

  it.each(['', '12.345', 'abc', '1,000', '-5', '.5'])('rejects "%s"', (text) => expect(parseAmount(text)).toBeNull());
});

describe('card checks', () => {
  it('Luhn accepts real test numbers and rejects a typo', () => {
    expect(luhn('4242424242424242')).toBe(true);
    expect(luhn('4242424242424241')).toBe(false);
  });

  it.each([
    ['4242424242424242', 'visa'],
    ['5555555555554444', 'mastercard'],
    ['2223003122003222', 'mastercard'],
    ['378282246310005', 'amex'],
    ['6011111111111117', 'discover'],
    ['9999999999999995', null],
  ])('%s is %s', (n, brand) => expect(cardBrand(n)).toBe(brand));

  it('expiry: current month is valid, last month and 20+ years ahead are not', () => {
    const now = new Date(2026, 5, 15);
    expect(isValidExpiry('06/26', now)).toBe(true);
    expect(isValidExpiry('05/26', now)).toBe(false);
    expect(isValidExpiry('07/46', now)).toBe(false);
  });

  it('accepts a valid card', () => expect(validate(cardSchema, card).errors).toBeNull());

  it('reports each problem under its field', () => {
    expect(validate(cardSchema, { ...card, number: '4242424242424241' }).errors).toEqual({
      number: 'Invalid card number',
    });
    expect(validate(cardSchema, { ...card, number: '378282246310005' }).errors).toEqual({
      cvv: 'CVV must be 4 digits',
    });
    expect(validate(cardSchema, { ...card, expiry: '01/20' }).errors).toHaveProperty('expiry');
  });
});

describe('check checks', () => {
  it('routing checksum and prefix', () => {
    expect(isRoutingNumber('021000021')).toBe(true);
    expect(isRoutingNumber('021000022')).toBe(false);
    expect(isRoutingNumber('131000000')).toBe(false);
  });

  it('validates every check field', () => {
    expect(validate(checkSchema, check).errors).toBeNull();
    expect(validate(checkSchema, { routingNumber: '021000022', accountNumber: '12', checkNumber: '' }).errors).toEqual({
      routingNumber: 'Invalid routing number',
      accountNumber: 'Account number must be 4-17 digits',
      checkNumber: 'Check number must be 1-10 digits',
    });
  });
});

describe('details', () => {
  it('needs an amount above $0 and up to $10,000, and a real name', () => {
    expect(validate(detailsSchema, { amountCents: 1250, customerName: 'Jane' }).errors).toBeNull();
    expect(validate(detailsSchema, { amountCents: 0, customerName: 'J4ne' }).errors).toEqual({
      amountCents: 'Amount must be more than $0',
      customerName: "Only letters, spaces and ' - .",
    });
    expect(validate(detailsSchema, { amountCents: 1_000_001, customerName: 'Jane' }).errors).toEqual({
      amountCents: 'Amount can be at most $10,000',
    });
  });
});
