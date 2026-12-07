import { Redis } from 'ioredis';

export const REDIS = Symbol('REDIS');

export const redisProvider = {
  provide: REDIS,
  useFactory: () => {
    // family 0: resolve both IPv4 and IPv6 (Railway's private network uses IPv6).
    const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', { family: 0 });
    // ioredis reconnects by itself; log failures instead of "Unhandled error event" warnings.
    redis.on('error', (error) => console.error(`Redis: ${error.message}`));
    return redis;
  },
};
