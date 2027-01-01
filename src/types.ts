import { z } from "zod";

export const PlanetSchema = z.object({
  name: z.string().min(1), sign: z.string().optional(),
  house: z.number().int().min(1).max(12).optional(),
  longitude: z.string().regex(/^\\d{2}-\\d{2}-\\d{2}$/).optional(),
  nakshatra: z.string().optional(), pada: z.number().int().min(1).max(4).optional(),
  motion: z.enum(["direct", "retrograde", "unknown"]).optional(),
  combust: z.boolean().nullable().optional(), relation: z.string().optional(),
  sourceText: z.string().optional()
});
export const DashaSchema = z.object({
  mahaDasha: z.string().optional(), antarDasha: z.string().optional(),
  balanceText: z.string().optional(),
  timeline: z.array(z.object({ planet: z.string(), endDate: z.string() })).default([])
});
export const KarakaSchema = z.object({ karaka: z.string(), sthir: z.string(), chara: z.string() });
export const AvasthaSchema = z.object({ planet: z.string(), jagrat: z.string(), baladi: z.string(), deeptadi: z.string() });
export const SourceSectionSchema = z.object({
  kind: z.enum(["lal-kitab", "prediction", "kp", "other"]),
  title: z.string(),
  headers: z.array(z.string()).default([]),
  rows: z.array(z.array(z.string())).default([]),
  text: z.string().default("")
});
export const KundaliSchema = z.object({
  schemaVersion: z.literal(1),
  source: z.enum(["astrosage", "prokerala", "mpanchang", "unknown"]),
  pageType: z.enum(["planetary-positions", "lal-kitab", "prediction-report", "dasha", "navigation", "unsupported"]).default("unsupported"),
  pageTitle: z.string(), url: z.string(), extractedAt: z.string(),
  ascendant: z.string().optional(), moonSign: z.string().optional(), nakshatra: z.string().optional(),
  planets: z.array(PlanetSchema).default([]), dasha: DashaSchema.optional(),
  karakas: z.array(KarakaSchema).default([]), avasthas: z.array(AvasthaSchema).default([]),
  sourceSections: z.array(SourceSectionSchema).default([]),
  doshas: z.array(z.string()).default([]), rawText: z.string(),
  confidence: z.number().min(0).max(1), warnings: z.array(z.string()).default([])
});
export type KundaliData = z.infer<typeof KundaliSchema>;
export type Planet = z.infer<typeof PlanetSchema>;
export interface SavedReading { id: string; title: string; savedAt: string; chart: KundaliData; }
