import { CallHandler, ExecutionContext, Injectable, NestInterceptor, ServiceUnavailableException } from '@nestjs/common';
import { mergeMap, timer } from 'rxjs';

// Simulated real-world conditions. Set CHAOS=0 to turn them off (tests do).
const enabled = () => process.env.CHAOS !== '0';

/** Adds 300-1200 ms of latency to every request except the health check. */
@Injectable()
export class LatencyInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const path: string = context.switchToHttp().getRequest().path;
    if (!enabled() || path === '/health') return next.handle();
    return timer(300 + Math.random() * 900).pipe(mergeMap(() => next.handle()));
  }
}

/** Fails about 5% of the time with a 503, like a flaky payment processor. */
export function maybeFail(stage: 'before saving' | 'after saving') {
  if (enabled() && Math.random() < 0.05) {
    throw new ServiceUnavailableException(`Payment processor unavailable (${stage}), please retry`);
  }
}
