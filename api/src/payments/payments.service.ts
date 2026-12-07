import { ConflictException, Inject, Injectable, UnprocessableEntityException } from '@nestjs/common';
import { Redis } from 'ioredis';
import { createHmac } from 'node:crypto';
import { maybeFail } from '../chaos.js';
import { REDIS } from '../redis.js';
import type { CreatePayment, ListQuery } from '../validation.js';
import { type Payment, stats, toPayment, totals } from './payment.js';

const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60;
// The chart covers 7 local calendar days; 8 days of payments always include them, even on a daylight-saving day.
const STATS_LOOKBACK_MS = 8 * 24 * 60 * 60 * 1000;
// Fingerprints are keyed so a stored hash can't be brute-forced back into a card number.
const SECRET = process.env.HASH_SECRET ?? 'dev-only-secret';

/**
 * Redis data model:
 *   payment:{id}      JSON of a Payment
 *   payments          sorted set of payment ids, scored by createdAt (ms): date range queries
 *   idem:{key}        { fingerprint, paymentId? } for 24h: duplicate protection on retry
 */
@Injectable()
export class PaymentsService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  /** Creates a payment once per Idempotency-Key; a retry with the same key returns the original. */
  async create(key: string, input: CreatePayment): Promise<{ payment: Payment; replayed: boolean }> {
    const idemKey = `idem:${key}`;
    const fingerprint = createHmac('sha256', SECRET).update(JSON.stringify(input)).digest('hex');

    // Atomically claim the key; only the first request gets through. The claim expires on its own
    // after a minute, so a crash mid-request can't block retries for long.
    const claimed = await this.redis.set(idemKey, JSON.stringify({ fingerprint }), 'EX', 60, 'NX');
    if (!claimed) {
      const previous = JSON.parse((await this.redis.get(idemKey)) ?? '{}');
      if (previous.fingerprint !== fingerprint) {
        throw new UnprocessableEntityException('This Idempotency-Key was already used for a different payment');
      }
      if (!previous.paymentId) throw new ConflictException('This payment is still processing, please retry');
      return { payment: JSON.parse((await this.redis.get(`payment:${previous.paymentId}`))!), replayed: true };
    }

    let saved = false;
    try {
      maybeFail('before saving');
      const payment = toPayment(input);
      await this.redis
        .multi()
        .set(`payment:${payment.id}`, JSON.stringify(payment))
        .zadd('payments', Date.parse(payment.createdAt), payment.id)
        .set(idemKey, JSON.stringify({ fingerprint, paymentId: payment.id }), 'EX', IDEMPOTENCY_TTL_SECONDS)
        .exec();
      saved = true;
      maybeFail('after saving'); // the client retries and gets this same payment back
      return { payment, replayed: false };
    } catch (error) {
      if (!saved) await this.redis.del(idemKey); // nothing was saved: let a retry start over
      throw error;
    }
  }

  async list(query: ListQuery) {
    const ids = await this.redis.zrevrangebyscore('payments', query.to ?? '+inf', query.from ?? '-inf');
    const items = (await this.load(ids)).filter(
      (p) => (!query.method || p.method === query.method) && (!query.status || p.status === query.status),
    );
    return { items, totals: totals(items) };
  }

  async stats(tz: string) {
    const now = Date.now();
    const [recentIds, latestIds] = await Promise.all([
      this.redis.zrangebyscore('payments', now - STATS_LOOKBACK_MS, '+inf'),
      this.redis.zrevrange('payments', 0, 4),
    ]);
    const [recent, latest] = await Promise.all([this.load(recentIds), this.load(latestIds)]);
    return stats(recent, latest, tz, now);
  }

  private async load(ids: string[]): Promise<Payment[]> {
    if (!ids.length) return [];
    const values = await this.redis.mget(ids.map((id) => `payment:${id}`));
    return values.filter((v): v is string => v !== null).map((v) => JSON.parse(v));
  }
}
