import { KundaliSchema, type KundaliData, type Planet } from "../types";

type Source = KundaliData["source"];
const DOMAIN_SOURCES: Array<{ match: RegExp; source: Source }> = [
  { match: /(^|\.)astrosage\.com$/i, source: "astrosage" },
  { match: /(^|\.)prokerala\.com$/i, source: "prokerala" },
  { match: /(^|\.)mpanchang\.com$/i, source: "mpanchang" }
];
function identifySource(hostname: string): Source {
  return DOMAIN_SOURCES.find(({ match }) => match.test(hostname))?.source ?? "unknown";
}
function cleanText(value: string): string {
  return value.replace(/[\t\r ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
function directCellText(cell: HTMLTableCellElement): string {
  return Array.from(cell.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? "").join(" ").replace(/\s+/g, " ").trim();
}
function parseHouse(description: string): number | undefined {
  const match = description.match(/situated in (\d{1,2})(?:st|nd|rd|th) House/i);
  if (!match) return undefined;
  const house = Number(match[1]);
  return house >= 1 && house <= 12 ? house : undefined;
}
function rowsByHeader(documentRef: Document, expected: string[]): HTMLTableElement | undefined {
  return Array.from(documentRef.querySelectorAll<HTMLTableElement>("table")).find((table) => {
    const headers = Array.from(table.querySelectorAll("tr:first-child th, tr:first-child td"))
      .map((cell) => cleanText(cell.textContent ?? "").toLowerCase());
    return expected.every((header) => headers.includes(header));
  });
}
function parseAstroSage(documentRef: Document) {
  const table = rowsByHeader(documentRef, ["planets", "rashi", "longitude", "nakshatra", "pada"]);
  const planets: Planet[] = [];
  let ascendant: string | undefined;
  let moonSign: string | undefined;
  if (table) {
    const headers = Array.from(table.querySelectorAll("tr:first-child th, tr:first-child td"))
      .map((cell) => cleanText(cell.textContent ?? "").toLowerCase());
    const ix = (name: string) => headers.indexOf(name);
    const aliases: Record<string, string> = {
      asc: "Ascendant", sun: "Sun", moon: "Moon", mars: "Mars", merc: "Mercury",
      jupt: "Jupiter", venu: "Venus", satn: "Saturn", rahu: "Rahu", ketu: "Ketu",
      uran: "Uranus", nept: "Neptune", plut: "Pluto"
    };
    for (const row of Array.from(table.querySelectorAll("tr")).slice(1)) {
      const cells = Array.from(row.querySelectorAll<HTMLTableCellElement>("td"));
      if (cells.length < headers.length) continue;
      const name = aliases[directCellText(cells[ix("planets")]).toLowerCase()];
      if (!name) continue;
      const sign = cleanText(cells[ix("rashi")].textContent ?? "");
      const description = cleanText(cells[ix("planets")].textContent ?? "");
      const pada = Number(cleanText(cells[ix("pada")].textContent ?? ""));
      const motionFlag = ix("r") >= 0 ? cleanText(cells[ix("r")].textContent ?? "") : "";
      const combustFlag = ix("c") >= 0 ? cleanText(cells[ix("c")].textContent ?? "") : "";
      const house = parseHouse(description);
      planets.push({
        name, sign, longitude: cleanText(cells[ix("longitude")].textContent ?? ""),
        nakshatra: cleanText(cells[ix("nakshatra")].textContent ?? ""),
        ...(Number.isInteger(pada) && pada >= 1 && pada <= 4 ? { pada } : {}),
        motion: motionFlag === "D" ? "direct" : motionFlag === "R" ? "retrograde" : "unknown",
        combust: combustFlag === "C" ? true : combustFlag === "-" || combustFlag === "" ? false : null,
        ...(ix("relation") >= 0 && cleanText(cells[ix("relation")].textContent ?? "")
          ? { relation: cleanText(cells[ix("relation")].textContent ?? "") } : {}),
        ...(house ? { house } : {}), sourceText: description
      });
      if (name === "Ascendant") ascendant = sign;
      if (name === "Moon") moonSign = sign;
    }
  }

  const karakas = Array.from(documentRef.querySelectorAll("table")).flatMap((table) => {
    const headers = Array.from(table.querySelectorAll("tr:first-child th, tr:first-child td"))
      .map((cell) => cleanText(cell.textContent ?? "").toLowerCase());
    if (!["karak", "sthir", "chara"].every((h) => headers.includes(h))) return [];
    return Array.from(table.querySelectorAll("tr")).slice(1).map((row) => {
      const cells = Array.from(row.querySelectorAll("td"));
      return { karaka: cleanText(cells[0]?.textContent ?? ""), sthir: cleanText(cells[1]?.textContent ?? ""), chara: cleanText(cells[2]?.textContent ?? "") };
    }).filter((item) => item.karaka && item.sthir && item.chara);
  });
  const avasthas = Array.from(documentRef.querySelectorAll("table")).flatMap((table) => {
    const headers = Array.from(table.querySelectorAll("tr:first-child th, tr:first-child td"))
      .map((cell) => cleanText(cell.textContent ?? "").toLowerCase());
    if (!["planets", "jagrat", "baladi", "deeptadi"].every((h) => headers.includes(h))) return [];
    return Array.from(table.querySelectorAll("tr")).slice(1).map((row) => {
      const cells = Array.from(row.querySelectorAll("td"));
      return { planet: cleanText(cells[0]?.textContent ?? ""), jagrat: cleanText(cells[1]?.textContent ?? ""), baladi: cleanText(cells[2]?.textContent ?? ""), deeptadi: cleanText(cells[3]?.textContent ?? "") };
    }).filter((item) => item.planet);
  });
  const dashaCard = Array.from(documentRef.querySelectorAll(".vd-panel")).find((el) => /Vimshottari Dasha/i.test(el.textContent ?? ""));
  const balanceText = dashaCard?.querySelector(".vd-sub-hdg")?.textContent?.replace(/Balance Of Dasha\s*:/i, "").trim();
  const timeline = dashaCard ? Array.from(dashaCard.querySelectorAll(".dasa .hover-row")).map((row) => ({
    planet: cleanText(row.querySelector(".planet")?.textContent ?? ""),
    endDate: cleanText(row.querySelector(".date")?.textContent ?? "")
  })).filter((item) => item.planet && item.endDate) : [];
  return { planets, ascendant, moonSign, karakas, avasthas, dasha: balanceText || timeline.length ? { balanceText, timeline } : undefined };
}

/** Extracts only structured sections visible in the current AstroSage document. */
export function extractVisibleKundali(documentRef: Document, url: string): KundaliData {
  const rawText = cleanText(documentRef.body?.innerText ?? "").slice(0, 30_000);
  const warnings: string[] = [];
  const source = identifySource(new URL(url).hostname);
  let data = { planets: [] as Planet[], ascendant: undefined as string | undefined, moonSign: undefined as string | undefined,
    karakas: [] as ReturnType<typeof parseAstroSage>["karakas"], avasthas: [] as ReturnType<typeof parseAstroSage>["avasthas"],
    dasha: undefined as ReturnType<typeof parseAstroSage>["dasha"] };
  if (source === "astrosage") {
    const birthForm = documentRef.querySelector<HTMLFormElement>('form#two[action*="createsession.asp"]');
    data = parseAstroSage(documentRef);
    if (!data.planets.length && birthForm) {
      warnings.push("AstroSage birth-details form detected. This is a chart-generation page, not a generated Kundli. Submit the form on AstroSage or open an existing chart, then scan the resulting chart page.");
    } else if (!data.planets.length) {
      warnings.push("AstroSage chart page detected, but the planetary table was not found or its columns were not recognized.");
    }
  } else {
    warnings.push(source === "unknown" ? "This website does not have a dedicated extraction adapter yet." : "A dedicated adapter for this website has not been implemented yet.");
  }
  const confidence = 0.05; // Not benchmarked against a verified live-page fixture yet.
  if (source === "astrosage" && data.planets.length) warnings.push("Extraction is implemented but not yet benchmarked against a verified chart fixture.");
  return KundaliSchema.parse({
    schemaVersion: 1, source, pageTitle: documentRef.title || "Kundali reading", url,
    extractedAt: new Date().toISOString(), ascendant: data.ascendant, moonSign: data.moonSign,
    planets: data.planets, karakas: data.karakas, avasthas: data.avasthas, dasha: data.dasha,
    doshas: [], rawText, confidence, warnings
  });
}
