import { BadRequestException, PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { fieldErrors } from './validation.js';

/** Validates a request body or query with a Zod schema; responds 400 with one message per field. */
export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: z.ZodType) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({ message: 'Validation failed', errors: fieldErrors(result.error) });
    }
    return result.data;
  }
}
