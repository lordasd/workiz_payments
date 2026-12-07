import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { Redis } from 'ioredis';
import { REDIS } from '../redis.js';

export type AuthedRequest = Request & { user: { email: string }; token: string };

export const bearerToken = (req: Request) => req.headers.authorization?.replace(/^Bearer /, '') ?? '';

/** Allows the request only if its Bearer token has a live session in Redis. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = bearerToken(req);
    const email = token && (await this.redis.get(`session:${token}`));
    if (!email) throw new UnauthorizedException('Please log in');
    req.user = { email };
    req.token = token;
    return true;
  }
}
