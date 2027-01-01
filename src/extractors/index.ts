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
function tableHeaders(table: HTMLTableElement): string[] {
  const first = table.querySelector("tr");
  return first ? Array.from(first.querySelectorAll("th,td")).map((cell) => cleanText(cell.textContent ?? "").toLowerCase()) : [];
}
function tableRows(table: HTMLTableElement): string[][] {
  return Array.from(table.querySelectorAll("tr")).slice(1).map((row) =>
    Array.from(row.querySelectorAll("th,td")).map((cell) => cleanText(cell.textContent ?? ""))
  ).filter((row) => row.some(Boolean));
}
function rowsByHeader(documentRef: Document, expected: string[]): HTMLTableElement | undefined {
  return Array.from(documentRef.querySelectorAll<HTMLTableElement>("table"))
    .find((table) => expected.every((header) => tableHeaders(table).includes(header)));
}
function parseHouse(description: string): number | undefined {
  const match = description.match(/situated in (\d{1,2})(?:st|nd|rd|th) House/i);
  if (!match) return undefined;
  const house = Number(match[1]);
  return house >= 1 && house <= 12 ? house : undefined;
}
function parseAstroSage(documentRef: Document) {
  const table = rowsByHeader(documentRef, ["planets", "rashi", "longitude", "nakshatra", "pada"]);
  const planets: Planet[] = [];
  let ascendant: string | undefined;
  let moonSign: string | undefined;
  if (table) {
    const headers = tableHeaders(table);
    const ix = (name: string) => headers.indexOf(name);
    const aliases: Record<string, string> = {
      asc: "Ascendant", sun: "Sun", moon: "Moon", mars: "Mars", merc: "Mercury",
      jupt: "Jupiter", venu: "Venus", satn: "Saturn", rahu: "Rahu", ketu: "Ketu",
      uran: "Uranus", nept: "Neptune", plut: "Pluto"
    };
    for (const row of tableRows(table)) {
      const rawName = (row[ix("planets")] ?? "").toLowerCase().trim();
      const name = aliases[rawName];
      if (!name || row.length < headers.length) continue;
      const sign = row[ix("rashi")] ?? "";
      const description = row[ix("planets")] ?? "";
      const pada = Number(row[ix("pada")]);
      const motionFlag = ix("r") >= 0 ? row[ix("r")] : "";
      const combustFlag = ix("c") >= 0 ? row[ix("c")] : "";
      const house = parseHouse(description);
      planets.push({
        name, sign, longitude: row[ix("longitude")] ?? "",
        nakshatra: row[ix("nakshatra")] ?? "",
        ...(Number.isInteger(pada) && pada >= 1 && pada <= 4 ? { pada } : {}),
        motion: motionFlag === "D" ? "direct" : motionFlag === "R" ? "retrograde" : "unknown",
        combust: combustFlag === "C" ? true : combustFlag === "-" || combustFlag === "" ? false : null,
        ...(ix("relation") >= 0 && row[ix("relation")] ? { relation: row[ix("relation")] } : {}),
        ...(house ? { house } : {}), sourceText: description
      });
      if (name === "Ascendant") ascendant = sign;
      if (name === "Moon") moonSign = sign;
    }
  }
  const karakas = Array.from(documentRef.querySelectorAll("table")).flatMap((table) => {
    const h = tableHeaders(table);
    if (!["karak", "sthir", "chara"].every((x) => h.includes(x))) return [];
    return tableRows(table).map((r) => ({ karaka: r[h.indexOf("karak")] ?? "", sthir: r[h.indexOf("sthir")] ?? "", chara: r[h.indexOf("chara")] ?? "" }))
      .filter((x) => x.karaka && x.sthir && x.chara);
  });
  const avasthas = Array.from(documentRef.querySelectorAll("table")).flatMap((table) => {
    const h = tableHeaders(table);
    if (!["planets", "jagrat", "baladi", "deeptadi"].every((x) => h.includes(x))) return [];
    return tableRows(table).map((r) => ({ planet: r[h.indexOf("planets")] ?? "", jagrat: r[h.indexOf("jagrat")] ?? "", baladi: r[h.indexOf("baladi")] ?? "", deeptadi: r[h.indexOf("deeptadi")] ?? "" }))
      .filter((x) => x.planet);
  });
  const dashaCard = Array.from(documentRef.querySelectorAll(".vd-panel")).find((el) => /Vimshottari Dasha/i.test(el.textContent ?? ""));
  const balanceText = dashaCard?.querySelector(".vd-sub-hdg")?.textContent?.replace(/Balance Of Dasha\s*:/i, "").trim();
  const timeline = dashaCard ? Array.from(dashaCard.querySelectorAll(".dasa .hover-row")).map((row) => ({
    planet: cleanText(row.querySelector(".planet")?.textContent ?? ""),
    endDate: cleanText(row.querySelector(".date")?.textContent ?? "")
  })).filter((item) => item.planet && item.endDate) : [];
  return { planets, ascendant, moonSign, karakas, avasthas, dasha: balanceText || timeline.length ? { balanceText, timeline } : undefined };
}
function extractLalKitab(documentRef: Document) {
  const planetTable = rowsByHeader(documentRef, ["planets", "rashi", "position", "soya", "kismat jaganewala", "benefic/malefic"]);
  const houseTable = rowsByHeader(documentRef, ["khanano", "maalik", "pakkaghar", "kismat", "soya", "exallt", "deblt"]);
  const sections: KundaliData["sourceSections"] = [];
  if (planetTable) sections.push({
    kind: "lal-kitab", title: "Planetary Degree And Their Positions",
    headers: tableHeaders(planetTable), rows: tableRows(planetTable)
  });
  if (houseTable) sections.push({
    kind: "lal-kitab", title: "House Positions",
    headers: tableHeaders(houseTable), rows: tableRows(houseTable)
  });
  return sections;
}
function extractPredictionSections(documentRef: Document) {
  const allowed = new Set(["CHARACTER", "HAPPINESS AND FULFILLMENT", "LIFE STYLE"]);
  return Array.from(documentRef.querySelectorAll("h1,h2,h3")).flatMap((heading) => {
    const title = cleanText(heading.textContent ?? "").toUpperCase();
    if (!allowed.has(title)) return [];
    const chunks: string[] = [];
    let node = heading.nextElementSibling;
    while (node && !/^H[1-3]$/.test(node.tagName)) {
      const value = cleanText(node.textContent ?? "");
      if (value && !/^(Next|Previous)$/i.test(value)) chunks.push(value);
      node = node.nextElementSibling;
    }
    return [{ kind: "prediction" as const, title, headers: [], rows: [], text: chunks.join("\n\n").slice(0, 8000) }];
  });
}

/** Reads only visible, structured sections from the active page. */
export function extractVisibleKundali(documentRef: Document, url: string): KundaliData {
  const source = identifySource(new URL(url).hostname);
  const rawText = cleanText(documentRef.body?.innerText ?? "").split("\n")
    .filter((line) => !/^(?:.*(?:'s Kundli|\bDate\s*:|\bTime\s*:|\bPlace\s*:|\bEmail\b|\bPhone\b).*)$/i.test(line))
    .join("\n").slice(0, 30_000);
  const warnings: string[] = [];
  const empty = {
    planets: [] as Planet[], ascendant: undefined as string | undefined, moonSign: undefined as string | undefined,
    karakas: [] as ReturnType<typeof parseAstroSage>["karakas"],
    avasthas: [] as ReturnType<typeof parseAstroSage>["avasthas"],
    dasha: undefined as ReturnType<typeof parseAstroSage>["dasha"]
  };
  let data = empty;
  let pageType: KundaliData["pageType"] = "unsupported";
  let sourceSections: KundaliData["sourceSections"] = [];
  if (source === "astrosage") {
    data = parseAstroSage(documentRef);
    const lalSections = extractLalKitab(documentRef);
    const predictionSections = extractPredictionSections(documentRef);
    const title = cleanText(documentRef.title);
    const hasDasha = /dasha/i.test(title) || Boolean(data.dasha);
    if (data.planets.length) pageType = "planetary-positions";
    else if (lalSections.length) { pageType = "lal-kitab"; sourceSections = lalSections; }
    else if (predictionSections.length) { pageType = "prediction-report"; sourceSections = predictionSections; }
    else if (hasDasha) pageType = "dasha";
    else if (documentRef.querySelector('form#two[action*="createsession.asp"]')) {
      warnings.push("AstroSage birth-details form detected. This is a chart-generation page, not a generated Kundli. Generate or open a chart on AstroSage, then scan its result page.");
    } else if (/youtube\.com$/i.test(new URL(url).hostname)) {
      warnings.push("This is an embedded YouTube page, not an AstroSage chart-data page. No chart values were extracted.");
    } else if (documentRef.querySelector("nav a, .menu a, a[href*='lal'], a[href*='prediction']")) {
      pageType = "navigation";
      warnings.push("AstroSage navigation/menu page detected. Menu labels are not chart data; open a specific calculation or report page before scanning.");
    } else {
      warnings.push("AstroSage page detected, but no supported structured chart section was found.");
    }
  } else {
    const host = new URL(url).hostname;
    warnings.push(/(^|\\.)youtube\\.com$/i.test(host) || /(^|\\.)youtu\\.be$/i.test(host)
      ? "This is a YouTube video/embed page, not an astrology chart page. No chart values were extracted."
      : source === "unknown" ? "This website does not have a dedicated extraction adapter yet." : "A dedicated adapter for this website has not been implemented yet.");
  }
  if (pageType === "lal-kitab") warnings.push("Lal Kitab fields are preserved in their own schema section. They are not converted into standard planetary longitude or house fields.");
  if (pageType === "prediction-report") warnings.push("These are text passages published by AstroSage, not independently verified facts or predictions generated by Kundali Lens.");
  if (pageType === "planetary-positions") warnings.push("Planetary extraction has not yet been benchmarked against a verified live-page fixture.");
  return KundaliSchema.parse({
    schemaVersion: 1, source, pageType, pageTitle: documentRef.title || "Kundali reading", url,
    extractedAt: new Date().toISOString(), ascendant: data.ascendant, moonSign: data.moonSign,
    planets: data.planets, karakas: data.karakas, avasthas: data.avasthas, dasha: data.dasha,
    sourceSections, doshas: [], rawText, confidence: 0.05, warnings
  });
}
