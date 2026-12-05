import { z } from 'zod';

export const idParamsSchema = z.object({ id: z.string().uuid() });

export function parseWith<T>(schema: z.ZodType<T>, value: unknown): T {
  return schema.parse(value);
}
