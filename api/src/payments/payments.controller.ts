import { BadRequestException, Body, Controller, Get, Headers, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { type CreatePayment, createPaymentSchema, type ListQuery, listQuerySchema, statsQuerySchema } from '../validation.js';
import { ZodPipe } from '../zod.pipe.js';
import { PaymentsService } from './payments.service.js';

@Controller('payments')
@UseGuards(AuthGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  async create(
    @Headers('idempotency-key') key: string | undefined,
    @Body(new ZodPipe(createPaymentSchema)) body: CreatePayment,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!key || !/^[\w-]{8,100}$/.test(key)) {
      throw new BadRequestException('An Idempotency-Key header (8-100 letters, digits, - or _) is required');
    }
    const { payment, replayed } = await this.payments.create(key, body);
    if (replayed) res.setHeader('Idempotent-Replayed', 'true');
    return payment;
  }

  @Get()
  list(@Query(new ZodPipe(listQuerySchema)) query: ListQuery) {
    return this.payments.list(query);
  }

  @Get('stats')
  stats(@Query(new ZodPipe(statsQuerySchema)) query: { tz: string }) {
    return this.payments.stats(query.tz);
  }
}
