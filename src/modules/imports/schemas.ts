import { z } from 'zod';
export const ImportJsonSchema = z.object({ payoutCsv: z.string().min(1), bankCsv: z.string().min(1), referenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).strict();
export const ResolveSchema = z.object({ note: z.string().max(500).optional() }).strict();
export const PaginationSchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20), cursor: z.string().optional() });
