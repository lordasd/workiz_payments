import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import RedisMock from 'ioredis-mock';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { REDIS } from '../src/redis.js';

const card = {
  amountCents: 12_50,
  customerName: 'Jane Smith',
  method: 'card',
  card: { number: '4242424242424242', expiry: '12/30', cvv: '123', holderName: 'Jane Smith' },
};
const check = {
  amountCents: 99_00,
  customerName: 'Bob Lee',
  method: 'check',
  check: { routingNumber: '021000021', accountNumber: '123456789', checkNumber: '1042' },
};

describe('API (e2e)', () => {
  let app: INestApplication<App>;
  const redis = new RedisMock();
  let token: string;
  let keyCounter = 0;

  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const pay = (body: object, key = `test-key-${++keyCounter}`) =>
    http().post('/payments').set(auth()).set('Idempotency-Key', key).send(body);

  beforeEach(async () => {
    await redis.flushall();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(REDIS)
      .useValue(redis)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    const login = await http().post('/auth/login').send({ email: 'tech@workiz.com', password: 'Workiz123!' });
    token = login.body.token;
  });

  afterEach(() => app.close());

  it('GET /health needs no login', () => http().get('/health').expect(200, { ok: true }));

  describe('auth', () => {
    it('logs in, returns the user, and logs out', async () => {
      await http().get('/auth/me').set(auth()).expect(200, { user: { email: 'tech@workiz.com' } });
      await http().post('/auth/logout').set(auth()).expect(204);
      await http().get('/auth/me').set(auth()).expect(401);
    });

    it('rejects a wrong password and an invalid email', async () => {
      await http().post('/auth/login').send({ email: 'tech@workiz.com', password: 'nope' }).expect(401);
      const res = await http().post('/auth/login').send({ email: 'not-an-email', password: 'x' }).expect(400);
      expect(res.body.errors).toHaveProperty('email');
    });

    it('protects payment routes', async () => {
      await http().get('/payments').expect(401);
      await http().get('/payments').set('Authorization', 'Bearer made-up').expect(401);
    });
  });

  describe('POST /payments', () => {
    it('creates a card payment without storing the card number or CVV', async () => {
      const res = await pay(card).expect(201);
      expect(res.body).toMatchObject({ amountCents: 1250, method: 'card', status: 'approved' });
      expect(res.body.card).toEqual({ brand: 'visa', last4: '4242', expiry: '12/30', holderName: 'Jane Smith' });

      const keys = await redis.keys('*');
      const stored = (await Promise.all(keys.map((k) => redis.type(k).then((t) => (t === 'string' ? redis.get(k) : ''))))).join();
      expect(stored).not.toContain('4242424242424242');
      expect(stored).not.toContain('"123"');
    });

    it('creates a pending check payment with the account number masked', async () => {
      const res = await pay(check).expect(201);
      expect(res.body.status).toBe('pending');
      expect(res.body.check).toEqual({ routingNumber: '021000021', accountLast4: '6789', checkNumber: '1042' });
    });

    it('declines the test card ending in 0002', async () => {
      const res = await pay({ ...card, card: { ...card.card, number: '4000000000000002' } }).expect(201);
      expect(res.body.status).toBe('declined');
    });

    it('rejects invalid fields with a message per field', async () => {
      const res = await pay({ ...card, amountCents: 0, card: { ...card.card, number: '4242424242424241' } }).expect(400);
      expect(res.body.errors).toEqual({ amountCents: 'Amount must be more than $0', 'card.number': 'Invalid card number' });
    });

    it('requires an Idempotency-Key', async () => {
      await http().post('/payments').set(auth()).send(card).expect(400);
    });

    it('returns the original payment on a retry with the same key', async () => {
      const first = await pay(card, 'retry-key-1').expect(201);
      const retry = await pay(card, 'retry-key-1').expect(201);
      expect(retry.headers['idempotent-replayed']).toBe('true');
      expect(retry.body.id).toBe(first.body.id);
      expect(await redis.zcard('payments')).toBe(1);
    });

    it('rejects reusing a key for a different payment', async () => {
      await pay(card, 'retry-key-2').expect(201);
      await pay({ ...card, amountCents: 999 }, 'retry-key-2').expect(422);
    });
  });

  describe('GET /payments', () => {
    beforeEach(async () => {
      await pay(card);
      await pay(check);
      await pay({ ...card, amountCents: 5000, card: { ...card.card, number: '4000000000000002' } });
    });

    it('lists all payments, newest first, with totals', async () => {
      const res = await http().get('/payments').set(auth()).expect(200);
      expect(res.body.items).toHaveLength(3);
      expect(res.body.items[0].amountCents).toBe(5000);
      expect(res.body.totals).toMatchObject({
        count: 3,
        amountCents: 1250 + 9900 + 5000,
        byStatus: { approved: { count: 1, amountCents: 1250 }, declined: { count: 1, amountCents: 5000 } },
      });
    });

    it('filters by method and status', async () => {
      const checks = await http().get('/payments?method=check').set(auth()).expect(200);
      expect(checks.body.items.map((p: { method: string }) => p.method)).toEqual(['check']);
      const declined = await http().get('/payments?status=declined').set(auth()).expect(200);
      expect(declined.body.totals).toMatchObject({ count: 1, amountCents: 5000 });
    });

    it('filters by date range', async () => {
      const future = Date.now() + 60_000;
      const none = await http().get(`/payments?from=${future}`).set(auth()).expect(200);
      expect(none.body.items).toEqual([]);
      const all = await http().get(`/payments?from=0&to=${future}`).set(auth()).expect(200);
      expect(all.body.items).toHaveLength(3);
    });

    it('treats empty date filters as not set', async () => {
      const res = await http().get('/payments?from=&to=').set(auth()).expect(200);
      expect(res.body.items).toHaveLength(3);
    });

    it('rejects invalid filters', async () => {
      await http().get('/payments?method=cash').set(auth()).expect(400);
    });
  });

  describe('GET /payments/stats', () => {
    it('returns today, the last 7 days and the latest payments', async () => {
      await pay(card);
      await pay(check);
      const res = await http().get('/payments/stats?tz=Asia/Jerusalem').set(auth()).expect(200);
      expect(res.body.today).toEqual({ count: 2, amountCents: 1250 + 9900 });
      expect(res.body.last7Days).toHaveLength(7);
      expect(res.body.latest).toHaveLength(2);
    });

    it('rejects an unknown time zone', async () => {
      await http().get('/payments/stats?tz=Mars/Base').set(auth()).expect(400);
    });
  });
});
