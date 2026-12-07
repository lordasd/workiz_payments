import { cardBrand, createPaymentSchema, fieldErrors, isRoutingNumber, isValidExpiry, luhn } from './validation.js';

const validCard = {
  amountCents: 12_50,
  customerName: 'Jane Smith',
  method: 'card',
  card: { number: '4242424242424242', expiry: '12/30', cvv: '123', holderName: 'Jane Smith' },
};
const validCheck = {
  amountCents: 99_00,
  customerName: "Mary O'Neil",
  method: 'check',
  check: { routingNumber: '021000021', accountNumber: '123456789', checkNumber: '1042' },
};

const errorsFor = (input: unknown) => {
  const result = createPaymentSchema.safeParse(input);
  return result.success ? {} : fieldErrors(result.error);
};

describe('luhn', () => {
  it.each(['4242424242424242', '378282246310005', '6011111111111117'])('accepts %s', (n) => {
    expect(luhn(n)).toBe(true);
  });
  it('rejects a single-digit typo', () => expect(luhn('4242424242424241')).toBe(false));
});

describe('cardBrand', () => {
  it.each([
    ['4242424242424242', 'visa'],
    ['5555555555554444', 'mastercard'],
    ['2223003122003222', 'mastercard'],
    ['378282246310005', 'amex'],
    ['6011111111111117', 'discover'],
    ['9999999999999995', null],
  ])('%s is %s', (n, brand) => expect(cardBrand(n)).toBe(brand));
});

describe('isRoutingNumber', () => {
  it.each(['021000021', '011000015', '121000358'])('accepts %s', (r) => expect(isRoutingNumber(r)).toBe(true));
  it.each([
    ['021000022', 'bad checksum'],
    ['131000000', 'invalid prefix'],
    ['02100002', 'too short'],
    ['02100002a', 'not digits'],
  ])('rejects %s (%s)', (r) => expect(isRoutingNumber(r)).toBe(false));
});

describe('isValidExpiry', () => {
  const now = new Date(2026, 5, 15); // June 2026
  it('accepts the current month', () => expect(isValidExpiry('06/26', now)).toBe(true));
  it('rejects last month', () => expect(isValidExpiry('05/26', now)).toBe(false));
  it('accepts 20 years ahead', () => expect(isValidExpiry('06/46', now)).toBe(true));
  it('rejects more than 20 years ahead', () => expect(isValidExpiry('07/46', now)).toBe(false));
  it('rejects month 13', () => expect(isValidExpiry('13/27', now)).toBe(false));
});

describe('createPaymentSchema', () => {
  it('accepts a valid card and a valid check', () => {
    expect(errorsFor(validCard)).toEqual({});
    expect(errorsFor(validCheck)).toEqual({});
  });

  it('trims the customer name', () => {
    const result = createPaymentSchema.parse({ ...validCard, customerName: '  Jane  ' });
    expect(result.customerName).toBe('Jane');
  });

  it.each([
    [0, 'Amount must be more than $0'],
    [12.5, 'Amount must be in whole cents'],
    [1_000_001, 'Amount can be at most $10,000'],
  ])('rejects amountCents %s', (amountCents, message) => {
    expect(errorsFor({ ...validCard, amountCents })).toEqual({ amountCents: message });
  });

  it('rejects names with digits or too short', () => {
    expect(errorsFor({ ...validCard, customerName: 'J4ne' })).toHaveProperty('customerName');
    expect(errorsFor({ ...validCard, customerName: 'J' })).toHaveProperty('customerName');
  });

  it('rejects a card number that fails Luhn', () => {
    const card = { ...validCard.card, number: '4242424242424241' };
    expect(errorsFor({ ...validCard, card })).toEqual({ 'card.number': 'Invalid card number' });
  });

  it('rejects a wrong length for the brand', () => {
    const card = { ...validCard.card, number: '37828224631000' }; // Amex with 14 digits
    expect(errorsFor({ ...validCard, card })).toHaveProperty(['card.number']);
  });

  it('requires a 4-digit CVV for Amex and 3 digits for others', () => {
    const amex = { ...validCard.card, number: '378282246310005', cvv: '123' };
    expect(errorsFor({ ...validCard, card: amex })).toEqual({ 'card.cvv': 'CVV must be 4 digits' });
    const visa = { ...validCard.card, cvv: '1234' };
    expect(errorsFor({ ...validCard, card: visa })).toEqual({ 'card.cvv': 'CVV must be 3 digits' });
  });

  it('rejects an expired card', () => {
    const card = { ...validCard.card, expiry: '01/20' };
    expect(errorsFor({ ...validCard, card })).toHaveProperty(['card.expiry']);
  });

  it('validates check fields', () => {
    const check = { routingNumber: '021000022', accountNumber: '12', checkNumber: '' };
    expect(errorsFor({ ...validCheck, check })).toEqual({
      'check.routingNumber': 'Invalid routing number',
      'check.accountNumber': 'Account number must be 4-17 digits',
      'check.checkNumber': 'Check number must be 1-10 digits',
    });
  });

  it('rejects an unknown method', () => {
    expect(errorsFor({ ...validCard, method: 'cash' })).toHaveProperty('method');
  });
});
