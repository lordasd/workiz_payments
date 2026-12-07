import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Redis } from 'ioredis';
import { createHash } from 'node:crypto';
import { maybeFail } from '../chaos.js';
import { REDIS } from '../redis.js';
import type { CreatePayment, ListQuery } from '../validation.js';
import { type Payment, stats, toPayment, totals } from './payment.js';

const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60;
// The chart covers 7 local calendar days; 8 days of payments always include them, even on a daylight-saving day.
const STATS_LOOKBACK_MS = 8 * 24 * 60 * 60 * 1000;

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
    const payment = toPayment(input);
    // Fingerprint of the request built only from what we store anyway: never the full card number or CVV.
    const { id, createdAt, ...storedFields } = payment;
    const fingerprint = createHash('sha256').update(JSON.stringify(storedFields)).digest('hex');

    // Atomically claim the key; only the first request gets through. The claim expires on its own
    // after a minute, so a crash mid-request can't block retries for long.
    const claimed = await this.redis.set(idemKey, JSON.stringify({ fingerprint }), 'EX', 60, 'NX');
    if (!claimed) return this.replay(idemKey, fingerprint);

    try {
      maybeFail(); // before saving: nothing was charged
      const results = await this.redis
        .multi()
        .set(`payment:${id}`, JSON.stringify(payment))
        .zadd('payments', Date.parse(createdAt), id)
        .set(idemKey, JSON.stringify({ fingerprint, paymentId: id }), 'EX', IDEMPOTENCY_TTL_SECONDS)
        .exec();
      if (!results || results.some(([error]) => error)) throw new Error('Could not save the payment');
    } catch (error) {
      // Release the claim only if nothing was saved. If the save went through but its reply was lost,
      // the key already points to the payment, and a retry must get that payment back.
      const current = await this.redis.get(idemKey);
      if (!current || !JSON.parse(current).paymentId) await this.redis.del(idemKey);
      throw error;
    }
    maybeFail(); // after saving: the client retries and gets this same payment back
    return { payment, replayed: false };
  }

  /** Another request already claimed this key: return its payment, or explain why we can't yet. */
  private async replay(idemKey: string, fingerprint: string) {
    const previous = await this.redis.get(idemKey);
    // The first attempt failed and released the key a moment ago: a fresh retry will go through.
    if (!previous) throw new ConflictException('Please retry the payment');
    const { fingerprint: previousFingerprint, paymentId } = JSON.parse(previous);
    if (previousFingerprint !== fingerprint) {
      throw new UnprocessableEntityException('This Idempotency-Key was already used for a different payment');
    }
    if (!paymentId) throw new ConflictException('This payment is still processing, please retry');
    const stored = await this.redis.get(`payment:${paymentId}`);
    if (!stored) throw new InternalServerErrorException('The original payment record is missing');
    return { payment: JSON.parse(stored) as Payment, replayed: true };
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
