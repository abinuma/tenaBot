import { z } from 'zod';

const email = z.string().trim().toLowerCase().email().max(254);

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1).max(128),
  })
  .strict();

export const refreshSchema = z.object({ refreshToken: z.string().min(1).optional() }).strict();

export const logoutSchema = refreshSchema;

export const verifyMagicLinkSchema = z.object({ token: z.string().trim().min(10).max(256) }).strict();

export const requestMagicLinkSchema = z.object({ email }).strict();
