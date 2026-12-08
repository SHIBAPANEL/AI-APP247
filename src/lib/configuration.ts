import { z } from "zod";
import { plans, networks, faqs, alphaBadges, recruitBadges } from "./site-data";

const text = z.string().trim().min(1).max(1000);
export const catalogSchema = z
  .object({
    plans: z
      .array(
        z
          .object({
            slug: z.string().regex(/^[a-z0-9-]+$/),
            name: text,
            description: text,
            min: z.number().finite().nonnegative(),
            max: z.number().finite().positive(),
            lockDays: z.number().int().nonnegative(),
            monthlyFee: z.number().finite().nonnegative(),
            asset: text,
            network: text,
            risk: z.enum(["Moderate", "High", "Very high"]),
            status: z.enum(["Draft", "Under Review", "Active", "Suspended", "Archived"]),
          })
          .refine((p) => p.max >= p.min, "Maximum must be at least the minimum"),
      )
      .min(1)
      .max(20),
    networks: z
      .array(
        z.object({
          name: text,
          id: text,
          asset: text,
          mechanism: text,
          explorer: z
            .string()
            .url()
            .refine((s) => s.startsWith("https://")),
          lockup: text,
          status: text,
        }),
      )
      .max(30),
    faqs: z.array(z.object({ q: text, a: text })).max(60),
    alphaBadges: z.array(z.object({ name: text, criteria: text })).max(30),
    recruitBadges: z.array(z.object({ name: text, count: z.number().int().positive() })).max(30),
  })
  .strict();
export type Catalog = z.infer<typeof catalogSchema>;
export const defaultCatalog: Catalog = { plans, networks, faqs, alphaBadges, recruitBadges };
export const parseCatalog = (value: unknown): Catalog => ({ ...catalogSchema.parse(value), networks });
