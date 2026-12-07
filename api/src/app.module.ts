import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AuthController } from './auth/auth.controller.js';
import { LatencyInterceptor } from './chaos.js';
import { PaymentsController } from './payments/payments.controller.js';
import { PaymentsService } from './payments/payments.service.js';
import { redisProvider } from './redis.js';

@Module({
  controllers: [AppController, AuthController, PaymentsController],
  providers: [redisProvider, PaymentsService, { provide: APP_INTERCEPTOR, useClass: LatencyInterceptor }],
})
export class AppModule {}
