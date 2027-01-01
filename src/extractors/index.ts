import { KundaliSchema, type KundaliData } from "../types";
type Source = KundaliData["source"];
const DOMAIN_SOURCES: Array<{ match: RegExp; source: Source }> = [
  { match: /(^|\\.)astrosage\\.com$/i, source: "astrosage" },
  { match: /(^|\\.)prokerala\\.com$/i, source: "prokerala" },
  { match: /(^|\\.)mpanchang\\.com$/i, source: "mpanchang" }
];
function identifySource(hostname: string): Source { return DOMAIN_SOURCES.find(({ match }) => match.test(hostname))?.source ?? "unknown"; }
function cleanText(value: string): string { return value.replace(/[\\t\\r ]+/g, " ").replace(/\\n{3,}/g, "\\n\\n").trim(); }

/** Conservative extraction: only reads visible text in the current document. No chart values are guessed. */
export function extractVisibleKundali(documentRef: Document, url: string): KundaliData {
  const rawText = cleanText(documentRef.body?.innerText ?? "").slice(0, 30_000);
  const warnings: string[] = [];
  if (rawText.length < 80) warnings.push("Very little visible text was found on this page.");
  const source = identifySource(new URL(url).hostname);
  if (source === "unknown") warnings.push("This website does not have a dedicated extraction adapter yet.");
  return KundaliSchema.parse({
    schemaVersion: 1, source, pageTitle: documentRef.title || "Kundali reading", url,
    extractedAt: new Date().toISOString(), planets: [], doshas: [], rawText,
    confidence: 0.05,
    warnings: [...warnings, "Verified chart fields are not extracted in this foundation build. A site-specific adapter is required."]
  });
}
