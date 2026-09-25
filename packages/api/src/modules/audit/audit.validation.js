import { z } from 'zod';

const identifier = z.string().trim().min(1).max(100);
const dateTime = z.string().datetime({ offset: true }).transform(value => new Date(value));

export const listAuditLogsSchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    actorId: z.string().uuid().optional(),
    action: identifier.optional(),
    resourceType: identifier.optional(),
    resourceId: identifier.optional(),
    from: dateTime.optional(),
    to: dateTime.optional(),
  })
  .strict()
  .refine(data => !data.from || !data.to || data.from <= data.to, {
    message: 'from must be earlier than or equal to to',
    path: ['from'],
  });
