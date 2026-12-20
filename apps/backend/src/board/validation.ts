import { z } from 'zod';
const text = (max: number) =>
  z
    .string()
    .regex(/\S/u)
    .refine((v) => [...v].length <= max && !v.includes('\0'));
export const login = z.strictObject({
  login: text(80),
  password: z
    .string()
    .min(1)
    .refine((v) => [...v].length <= 256),
});
export const create = z.strictObject({ build: text(100), title: text(160) });
export const report = z.strictObject({
  title: text(160),
  blocking: z.boolean(),
  severity: text(32),
});
export const change = z.union([
  z.strictObject({ kind: z.enum(['claim', 'verify', 'reject', 'reopen']) }),
  z.strictObject({ kind: z.literal('submit'), reference: text(200) }),
]);
export const check = z.strictObject({ result: z.enum(['pending', 'passed', 'failed']) });
export const decide = z.union([
  z.strictObject({ kind: z.literal('approve') }),
  z.strictObject({ kind: z.literal('revoke'), reason: text(500) }),
]);
export const filters = z.strictObject({
  q: text(160).optional(),
  status: z.enum(['blocked', 'readyForReview', 'approved']).optional(),
});
