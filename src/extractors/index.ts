import { KundaliSchema, type KundaliData, type Planet } from "../types";

type Source = KundaliData["source"];
const DOMAIN_SOURCES: Array<{ match: RegExp; source: Source }> = [
  { match: /(^|\\.)astrosage\\.com$/i, source: "astrosage" },
  { match: /(^|\\.)prokerala\\.com$/i, source: "prokerala" },
  { match: /(^|\\.)mpanchang\\.com$/i, source: "mpanchang" }
];

function identifySource(hostname: string): Source {
  return DOMAIN_SOURCES.find(({ match }) => match.test(hostname))?.source ?? "unknown";
}
function cleanText(value: string): string {
  return value.replace(/[\\t\\r ]+/g, " ").replace(/\\n{3,}/g, "\\n\\n").trim();
}
function directCellText(cell: HTMLTableCellElement): string {
  return Array.from(cell.childNodes)
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? "")
    .join(" ")
    .replace(/\\s+/g, " ")
    .trim();
}
function parseHouse(description: string): number | undefined {
  const match = description.match(/situated in (\\d{1,2})(?:st|nd|rd|th) House/i);
  if (!match) return undefined;
  const house = Number(match[1]);
  return house >= 1 && house <= 12 ? house : undefined;
}
function parseAstroSagePlanetTable(documentRef: Document): { planets: Planet[]; ascendant?: string; moonSign?: string } {
  const table = documentRef.querySelector<HTMLTableElement>("table#ui-table");
  if (!table) return { planets: [] };
  const headerCells = Array.from(table.querySelectorAll("tr:first-child th, tr:first-child td"));
  const headers = headerCells.map((cell) => cleanText(cell.textContent ?? "").toLowerCase());
  const index = (header: string) => headers.indexOf(header);
  const planetIndex = index("planets");
  const signIndex = index("rashi");
  const longitudeIndex = index("longitude");
  const nakshatraIndex = index("nakshatra");
  const padaIndex = index("pada");
  const relationIndex = index("relation");
  const combustIndex = index("c");
  const retrogradeIndex = index("r");
  if ([planetIndex, signIndex, longitudeIndex, nakshatraIndex, padaIndex].some((value) => value < 0)) {
    return { planets: [] };
  }

  const planets: Planet[] = [];
  let ascendant: string | undefined;
  let moonSign: string | undefined;
  const aliases: Record<string, string> = {
    asc: "Ascendant", sun: "Sun", moon: "Moon", mars: "Mars",
    merc: "Mercury", jupt: "Jupiter", venu: "Venus", satn: "Saturn",
    rahu: "Rahu", ketu: "Ketu", uran: "Uranus", nept: "Neptune", plut: "Pluto"
  };

  for (const row of Array.from(table.querySelectorAll("tr")).slice(1)) {
    const cells = Array.from(row.querySelectorAll<HTMLTableCellElement>("td"));
    if (cells.length < headers.length) continue;
    const rawName = directCellText(cells[planetIndex]).toLowerCase();
    const name = aliases[rawName];
    if (!name) continue;
    const sign = cleanText(cells[signIndex].textContent ?? "");
    const longitude = cleanText(cells[longitudeIndex].textContent ?? "");
    const nakshatra = cleanText(cells[nakshatraIndex].textContent ?? "");
    const pada = Number(cleanText(cells[padaIndex].textContent ?? ""));
    const description = cleanText(cells[planetIndex].querySelector(".ui-tooltip")?.textContent ?? "");
    const combustFlag = combustIndex >= 0 ? cleanText(cells[combustIndex].textContent ?? "") : "";
    const motionFlag = retrogradeIndex >= 0 ? cleanText(cells[retrogradeIndex].textContent ?? "") : "";
    const motion: Planet["motion"] = motionFlag === "D" ? "direct" : motionFlag === "R" ? "retrograde" : "unknown";
    const planet: Planet = {
      name, sign, longitude, nakshatra,
      ...(Number.isInteger(pada) && pada >= 1 && pada <= 4 ? { pada } : {}),
      motion,
      combust: combustFlag ? true : false,
      ...(relationIndex >= 0 && cleanText(cells[relationIndex].textContent ?? "")
        ? { relation: cleanText(cells[relationIndex].textContent ?? "") } : {}),
      ...(description ? { sourceText: description } : {}),
      ...(parseHouse(description) ? { house: parseHouse(description) } : {})
    };
    planets.push(planet);
    if (name === "Ascendant") ascendant = sign;
    if (name === "Moon") moonSign = sign;
  }
  return { planets, ascendant, moonSign };
}

/** Reads structured AstroSage table cells. Other sites remain conservative until dedicated adapters exist. */
export function extractVisibleKundali(documentRef: Document, url: string): KundaliData {
  const rawText = cleanText(documentRef.body?.innerText ?? "").slice(0, 30_000);
  const warnings: string[] = [];
  if (rawText.length < 80) warnings.push("Very little visible text was found on this page.");
  const source = identifySource(new URL(url).hostname);
  let planets: Planet[] = [];
  let ascendant: string | undefined;
  let moonSign: string | undefined;

  if (source === "astrosage") {
    ({ planets, ascendant, moonSign } = parseAstroSagePlanetTable(documentRef));
    if (planets.length === 0) warnings.push("AstroSage planetary table was not found or its columns were not recognized.");
  } else if (source === "unknown") {
    warnings.push("This website does not have a dedicated extraction adapter yet.");
  } else {
    warnings.push("A dedicated adapter for this website has not been implemented yet.");
  }

  const confidence = source === "astrosage" && planets.length >= 10 ? 0.95 : planets.length > 0 ? 0.65 : 0.05;
  return KundaliSchema.parse({
    schemaVersion: 1, source, pageTitle: documentRef.title || "Kundali reading", url,
    extractedAt: new Date().toISOString(), ascendant, moonSign, planets,
    doshas: [], rawText, confidence,
    warnings
  });
}
