import { Redis } from 'ioredis';

export const REDIS = Symbol('REDIS');

export const redisProvider = {
  provide: REDIS,
  // family 0: resolve both IPv4 and IPv6 (Railway's private network uses IPv6).
  useFactory: () => new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', { family: 0 }),
};
