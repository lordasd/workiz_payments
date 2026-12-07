import { ConflictException, InternalServerErrorException } from '@nestjs/common';
import { Redis } from 'ioredis';
import RedisMock from 'ioredis-mock';
import type { CreatePayment } from '../validation.js';
import { PaymentsService } from './payments.service.js';

const input: CreatePayment = {
  amountCents: 1250,
  customerName: 'Jane Smith',
  method: 'card',
  card: { number: '4242424242424242', expiry: '12/30', cvv: '123', holderName: 'Jane Smith' },
};

describe('PaymentsService idempotency', () => {
  const redis = new RedisMock() as unknown as Redis;
  const service = new PaymentsService(redis);

  beforeEach(async () => {
    vi.restoreAllMocks();
    await redis.flushall();
  });

  it('never puts the card number or CVV in the idempotency record', async () => {
    await service.create('key-fingerprint', input);
    const record = (await redis.get('idem:key-fingerprint'))!;
    expect(record).not.toContain('4242424242424242');
    expect(record).not.toContain('123"');
  });

  it('does not charge twice when the save succeeds but its reply is lost', async () => {
    const realMulti = redis.multi.bind(redis);
    vi.spyOn(redis, 'multi').mockImplementationOnce(() => {
      const transaction = realMulti();
      const realExec = transaction.exec.bind(transaction);
      transaction.exec = async () => {
        await realExec(); // Redis saved everything...
        throw new Error('Connection lost'); // ...but the reply never arrived
      };
      return transaction;
    });

    await expect(service.create('key-lost-reply', input)).rejects.toThrow('Connection lost');
    const retry = await service.create('key-lost-reply', input);
    expect(retry.replayed).toBe(true);
    expect(await redis.zcard('payments')).toBe(1);
  });

  it('asks to retry (409) when the key disappears between the claim and the read', async () => {
    await redis.set('idem:key-race', JSON.stringify({ fingerprint: 'x' }));
    vi.spyOn(redis, 'get').mockResolvedValueOnce(null);
    await expect(service.create('key-race', input)).rejects.toThrow(ConflictException);
  });

  it('fails clearly instead of returning an empty body when the original payment is missing', async () => {
    const { payment } = await service.create('key-missing', input);
    await redis.del(`payment:${payment.id}`);
    await expect(service.create('key-missing', input)).rejects.toThrow(InternalServerErrorException);
  });
});
