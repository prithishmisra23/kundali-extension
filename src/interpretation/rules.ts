import type { KundaliData } from "../types";
export interface Explanation { title: string; body: string; evidence: string; kind: "known" | "missing" | "caution"; }

/** Explains only extracted fields. It never calculates or predicts. */
export function explainChart(chart: KundaliData): Explanation[] {
  if (chart.pageType !== "planetary-positions") {
    return [{
      title: "Source-page interpretation boundary",
      body: "This page is classified as " + chart.pageType.replaceAll("-", " ") + ". Kundali Lens explains only the source sections extracted from this page; it does not invent Lagna, Moon sign, planetary placements, or predictions.",
      evidence: "Page type: " + chart.pageType,
      kind: "caution"
    }];
  }
  const items: Explanation[] = [];
  const add = (title: string, value: string | undefined, body: (value: string) => string, missing: string) => {
    items.push(value ? { title, body: body(value), evidence: `Extracted field: ${title} = ${value}`, kind: "known" } :
      { title, body: missing, evidence: "Required field was not extracted.", kind: "missing" });
  };
  add("Lagna (Ascendant)", chart.ascendant,
    (v) => `Source page par Lagna ${v} diya gaya hai. Jyotish parampara mein Lagna ko janm ke samay poorvi horizon par udit rashi maana jata hai.`,
    "Is page ke visible content se Lagna reliably identify nahi hua. Koi value assume nahi ki gayi.");
  add("Chandra Rashi", chart.moonSign,
    (v) => `Source page par Moon sign ${v} hai. Traditional Jyotish mein ise janm ke samay Chandra ki rashi ke roop mein samjha jata hai.`,
    "Chandra Rashi ka data extract nahi hua. Is field ki vyakhya abhi sambhav nahi hai.");
  add("Mahadasha", chart.dasha?.mahaDasha,
    (v) => `Page par Mahadasha ${v} dikh rahi hai. Mahadasha Jyotish ki paramparik planetary-period system ka hissa hai.`,
    "Current Mahadasha ka verified data nahi mila. Koi period assume nahi kiya gaya.");
  items.push({ title: "Interpretation boundary", body: "Yeh explanation sirf source page par mili jaankari ko samjhati hai. Isse future prediction ya factual outcome na samjhein.", evidence: "Kundali Lens does not calculate or predict outcomes.", kind: "caution" });
  return items;
}
