import { z } from "zod";

export const currencySchema = z
  .string()
  .length(3)
  .regex(/^[A-Z]{3}$/, "Currency must be an ISO 4217 code");

export const moneySchema = z.object({
  amountCents: z.int().nonnegative(),
  currency: currencySchema.default("BRL"),
});

export type Money = z.infer<typeof moneySchema>;
