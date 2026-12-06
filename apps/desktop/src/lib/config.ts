import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.url().default('http://localhost:3001')
});

const parsed = envSchema.safeParse({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL
});

if (!parsed.success) {
  const details = parsed.error.issues
    .map(issue => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');

  throw new Error(`Invalid desktop environment configuration:\n${details}`);
}

export const apiBaseUrl = parsed.data.VITE_API_BASE_URL.replace(/\/+$/, '');
