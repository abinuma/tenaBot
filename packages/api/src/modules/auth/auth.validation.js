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

export const beginLoginSchema = z.object({
  email,
  sendSetupLink: z.boolean().default(false),
}).strict();

export const completeAccountSetupSchema = z.object({
  token: z.string().trim().min(16).max(256),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
}).strict().refine(data => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match.',
});
