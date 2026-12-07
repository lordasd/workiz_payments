import { Body, Controller, Get, HttpCode, Inject, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Redis } from 'ioredis';
import { randomBytes } from 'node:crypto';
import { REDIS } from '../redis.js';
import { loginSchema } from '../validation.js';
import { ZodPipe } from '../zod.pipe.js';
import { AuthGuard, type AuthedRequest } from './auth.guard.js';

// The assignment's fake technician account.
const DEMO_USER = { email: 'tech@workiz.com', password: 'Workiz123!' };
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

@Controller('auth')
export class AuthController {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  @Post('login')
  @HttpCode(200)
  async login(@Body(new ZodPipe(loginSchema)) body: { email: string; password: string }) {
    const email = body.email.toLowerCase();
    if (email !== DEMO_USER.email || body.password !== DEMO_USER.password) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const token = randomBytes(32).toString('hex');
    await this.redis.set(`session:${token}`, email, 'EX', SESSION_TTL_SECONDS);
    return { token, user: { email } };
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async logout(@Req() req: AuthedRequest) {
    await this.redis.del(`session:${req.token}`);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() req: AuthedRequest) {
    return { user: req.user };
  }
}
