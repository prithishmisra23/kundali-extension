import { useEffect, useMemo, useState } from "react";
import {
  BookOpen, BarChart3, ChevronRight, Compass, FileText, Languages,
  Library, MessageCircle, Printer, ScanSearch, Settings2, ShieldAlert, Trash2
} from "lucide-react";
import type { KundaliData, SavedReading } from "../types";
import { explainChart } from "../interpretation/rules";
import { deleteReading, getSavedReadings, saveReading } from "../storage";

type Module = "chart" | "analysis" | "dasha" | "systems" | "compatibility" | "profile" | "reports" | "library" | "settings";
const modules: Array<{ id: Module; label: string; detail: string; icon: typeof Compass }> = [
  { id: "chart", label: "Chart", detail: "Lagna, planets and chart data", icon: Compass },
  { id: "analysis", label: "Analysis", detail: "Karak, Avastha and source notes", icon: BarChart3 },
  { id: "dasha", label: "Dasha", detail: "Vimshottari periods and timeline", icon: FileText },
  { id: "systems", label: "Systems", detail: "Vedic, KP and Lal Kitab", icon: Settings2 },
  { id: "compatibility", label: "Compatibility", detail: "Compare two supplied charts", icon: MessageCircle },
  { id: "profile", label: "Profile & files", detail: "Chart metadata and local files", icon: FileText },
  { id: "reports", label: "Reports & print", detail: "Print and export chart data", icon: Printer },
  { id: "library", label: "Library", detail: "Saved readings on this device", icon: Library },
  { id: "settings", label: "Preferences", detail: "Language, chart display and privacy", icon: Languages }
];

function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return <div className="table-wrap"><table><thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>
    {rows.length ? rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell || "—"}</td>)}</tr>) : <tr><td colSpan={headers.length}>No verified data extracted for this section.</td></tr>}
  </tbody></table></div>;
}

export default function App() {
  const [active, setActive] = useState<Module>("chart");
  const [chart, setChart] = useState<KundaliData | null>(null);
  const [saved, setSaved] = useState<SavedReading[]>([]);
  const [status, setStatus] = useState("Open an astrology chart and scan the current page.");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("Ask about a field present in your extracted chart.");
  const [language, setLanguage] = useState<"English" | "Hindi">("English");
  const [chartStyle, setChartStyle] = useState<"Source layout" | "North Indian" | "South Indian">("Source layout");

  useEffect(() => { getSavedReadings().then(setSaved).catch(() => setStatus("Local storage unavailable.")); }, []);
  const explanations = useMemo(() => chart ? explainChart(chart) : [], [chart]);

  async function scanPage() {
    setStatus("Scanning visible page…");
    try {
      const response = await chrome.runtime.sendMessage({ type: "KUNDALI_SCAN_ACTIVE_TAB" });
      if (!response?.ok) { setStatus(response?.error ?? "Could not scan this page."); return; }
      setChart(response.chart as KundaliData);
      setStatus("Scan complete. Verify extracted values against the source.");
      setActive("chart");
    } catch { setStatus("This tab cannot be scanned. Open a supported astrology page and retry."); }
  }
  async function onSave() {
    if (!chart) return;
    const reading = await saveReading(chart);
    setSaved((items) => [reading, ...items].slice(0, 50));
    setStatus("Reading saved locally on this device.");
  }
  function askQuestion() {
    const prompt = question.trim();
    if (!prompt) return;
    if (!chart) { setAnswer("Scan a chart first. No chart data is available."); return; }
    const fields = [
      chart.ascendant && \`Ascendant: \${chart.ascendant}\`,
      chart.moonSign && \`Moon sign: \${chart.moonSign}\`,
      chart.nakshatra && \`Nakshatra: \${chart.nakshatra}\`,
      chart.dasha?.mahaDasha && \`Mahadasha: \${chart.dasha.mahaDasha}\`,
      ...chart.planets.map((p) => \`\${p.name}: \${p.sign ?? "sign unavailable"}, \${p.longitude ?? "degree unavailable"}\`)
    ].filter((line): line is string => Boolean(line));
    const tokens = prompt.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
    const matches = fields.filter((line) => tokens.some((token) => line.toLowerCase().includes(token)));
    setAnswer(matches.length
      ? \`Extracted source data:\\n\\n\${matches.join("\\n")}\\n\\nThis version retrieves matching fields; it does not provide AI interpretation.\`
      : "The requested field was not found in the extracted chart. No value has been inferred.");
  }
  async function removeSaved(id: string) {
    await deleteReading(id);
    setSaved(await getSavedReadings());
  }

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand-mark"><Compass size={19}/></div>
      <div><div className="brand-name">KUNDALI <span>LENS</span></div><div className="brand-sub">YOUR CHART, EXPLAINED</div></div>
      <span className="privacy-pill">LOCAL FIRST</span>
    </header>
    <section className="intro">
      <div className="eyebrow">ASTROLOGY, MADE CLEAR</div>
      <h1>Your Kundali.<br/><em>Finally understandable.</em></h1>
      <p>Explain the chart already shown on your astrology website. No new horoscope is generated.</p>
      <button className="primary-button" onClick={scanPage}><ScanSearch size={16}/> Scan current page</button>
      <div className="status-line"><span className="status-dot"/>{status}</div>
    </section>

    <section className="module-grid" aria-label="Kundali Lens modules">
      {modules.map(({ id, label, detail, icon: Icon }) => <button key={id} className={active === id ? "module-card selected" : "module-card"} onClick={() => setActive(id)}>
        <Icon size={17}/><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={15}/>
      </button>)}
    </section>

    <section className="content">
      {active === "chart" && <>
        <div className="section-heading"><div><span className="eyebrow">YOUR SOURCE DATA</span><h2>Chart overview</h2></div>{chart && <button className="icon-button" title="Save reading" onClick={onSave}><BookOpen size={17}/></button>}</div>
        {!chart ? <div className="empty-state"><ScanSearch/><h2>Start with your chart</h2><p>Open AstroSage or another supported kundali page, then scan the current tab.</p></div> : <>
          <div className="source-card"><span>Source</span><strong>{chart.source} · {chart.pageType}</strong><small>{chart.planets.length} planetary records · source sections: {chart.sourceSections.length} · accuracy not yet benchmarked</small></div>
          {chart.pageType !== "planetary-positions" && <p className="empty-note">This scan contains {chart.pageType.replaceAll("-", " ")} content. It is not a planetary-position page, so planetary fields are intentionally left empty.</p>}
          {chart.pageType === "planetary-positions" && <>
            <div className="metric-grid"><div><small>Lagna</small><strong>{chart.ascendant ?? "Not extracted"}</strong></div><div><small>Moon sign</small><strong>{chart.moonSign ?? "Not extracted"}</strong></div></div>
            <DataTable headers={["Planet", "Sign", "Longitude", "Nakshatra", "Pada", "Motion"]} rows={chart.planets.map((p) => [p.name, p.sign ?? "", p.longitude ?? "", p.nakshatra ?? "", String(p.pada ?? ""), p.motion ?? ""])} />
          </>}
          {chart.warnings.map((warning) => <p className="warning" key={warning}>{warning}</p>)}
          <details className="raw-details"><summary>Raw visible page text</summary><pre>{chart.rawText || "No visible text found."}</pre></details>
        </>}
      </>}

      {active === "analysis" && <>
        <span className="eyebrow">STRUCTURED INTERPRETATION</span><h2>Chart analysis</h2>
        {!chart ? <p className="empty-note">Scan a chart to populate analysis.</p> : <>
          {explanations.map((item) => <article className={\`explanation \${item.kind}\`} key={item.title}><div className="explanation-title">{item.title}</div><p>{item.body}</p><small>{item.evidence}</small></article>)}
          {chart.sourceSections.map((section, index) => <article className="catalog-group" key={section.title + index}><h3>{section.title}</h3>{section.rows.length > 0 ? <DataTable headers={section.headers} rows={section.rows}/> : <p>{section.text || "No visible section text extracted."}</p>}<small>Source section · {section.kind}</small></article>)}
          <h3>Karak</h3><DataTable headers={["Karak", "Sthir", "Chara"]} rows={chart.karakas.map((k) => [k.karaka, k.sthir, k.chara])}/>
          <h3>Avastha</h3><DataTable headers={["Planet", "Jagrat", "Baladi", "Deeptadi"]} rows={chart.avasthas.map((a) => [a.planet, a.jagrat, a.baladi, a.deeptadi])}/>
        </>}
      </>}

      {active === "dasha" && <>
        <span className="eyebrow">PLANETARY PERIODS</span><h2>Vimshottari Dasha</h2>
        {!chart?.dasha ? <p className="empty-note">No Dasha details have been extracted yet. Open the relevant Dasha page and scan it when its adapter is supported.</p> : <>
          <article className="explanation"><div className="explanation-title">Balance of Dasha</div><p>{chart.dasha.balanceText ?? "Not displayed in the extracted data."}</p></article>
          <DataTable headers={["Planet", "End date"]} rows={chart.dasha.timeline.map((d) => [d.planet, d.endDate])}/>
        </>}
      </>}

      {active === "systems" && <>
        <span className="eyebrow">ASTROLOGY SYSTEMS</span><h2>Systems & reports</h2>
        <div className="catalog-group"><h3>Calculations</h3><p>Basic Details · Planetary Position · Lagna & Chandra Charts · Chalit · Ashtakvarga · Planetary Aspects · Shodashvarga · Friendship · ShadBala & BhavBala · Char Dasha · Yogini Dasha · Western System · Transit · Jaimini · Arudha · Upgraha · Worksheet</p><small>Planetary Position is the first adapter. Other pages require their own verified selectors and schemas.</small></div>
        <div className="catalog-group"><h3>Predictions & reports</h3><p>Life · Love · Career · Nature · Health Index · Varshaphal · Mangal Dosha · Sade Sati · Kalsarp · Gemstones · Rudraksha · Yantra · Transit Predictions</p><small>Source-provided predictions will be clearly labelled as source content, not validated outcomes. No future-prediction engine is planned.</small></div>
        <div className="catalog-group"><h3>Numerology</h3><p>Key Details · Radical Number · Destiny Number · Name Number · Auspicious Place & Time · Health & Career · Fasts & Remedies</p><small>Separate numerology data model and adapter not implemented yet.</small></div>
        <div className="catalog-group"><h3>Dasha</h3><p>Vimshottari · Char · Yogini · Lal Kitab Dasha</p><small>Vimshottari extraction is in progress; other Dasha types need separate adapters.</small></div>
        <div className="catalog-group"><h3>Lal Kitab</h3><p>Chart & Planet Houses · Debts · Teva · Dasha · Worksheet · Varshaphal · Month Charts · Predictions</p><small>Lal Kitab Chart & Planet Houses has a first table adapter; Debts, Teva, Dasha, Worksheet and Varshaphal pages still need separate adapters.</small></div>
        <div className="catalog-group"><h3>KP System</h3><p>Planets & Cusps · Significators & RPs · 4-Step Significator · Cuspal Interlink · Planet Signification · KP Aspects</p><small>Dedicated KP extraction is not implemented yet.</small></div>
      </>}

      {active === "compatibility" && <>
        <span className="eyebrow">TWO-CHART WORKSPACE</span><h2>Compatibility</h2>
        <div className="empty-state"><MessageCircle/><p>Compatibility is not enabled yet. This module will require two separately supplied chart datasets; it will not infer a second person's details.</p></div>
      </>}

      {active === "profile" && <>
        <span className="eyebrow">CHART MANAGEMENT</span><h2>Profile & files</h2>
        <div className="feature-list">
          <div><strong>Chart profile</strong><small>{chart ? `Source: ${chart.source}. Extracted ${chart.planets.length} planetary records.` : "Scan a chart to view extracted profile metadata."}</small></div>
          <div><strong>New / open / edit chart</strong><small>These actions remain on AstroSage. Kundali Lens will not create, edit or overwrite source charts.</small></div>
          <div><strong>Local saved charts</strong><small>Use Library to save and remove readings stored by this extension.</small></div>
          <div><strong>Cloud sync and sharing</strong><small>Not connected. Kundali Lens does not access AstroSage account credentials or cloud chart management.</small></div>
        </div>
      </>}

      {active === "reports" && <>
        <span className="eyebrow">EXPORT & PRINT</span><h2>Reports</h2>
        <div className="feature-list">
          <div><strong>Print current view</strong><small>Use the browser print dialog for the currently displayed module.</small><button className="secondary-button" onClick={() => window.print()}><Printer size={14}/> Print</button></div>
          <div><strong>Export extracted chart data</strong><small>Download the structured data currently held in this panel as JSON.</small><button className="secondary-button" disabled={!chart} onClick={() => { if (!chart) return; const blob = new Blob([JSON.stringify(chart, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "kundali-lens-reading.json"; link.click(); URL.revokeObjectURL(url); }}><FileText size={14}/> Export JSON</button></div>
        </div>
      </>}

      {active === "library" && <>
        <span className="eyebrow">ON THIS DEVICE</span><h2>Saved readings</h2>
        {saved.length === 0 ? <div className="empty-state"><BookOpen/><p>No saved readings yet.</p></div> : saved.map((item) => <article className="saved-card" key={item.id}><div><strong>{item.title}</strong><small>{new Date(item.savedAt).toLocaleString()}</small><small>{item.chart.planets.length} planetary records</small></div><button className="icon-button danger" title="Delete reading" onClick={() => removeSaved(item.id)}><Trash2 size={16}/></button></article>)}
      </>}

      {active === "settings" && <>
        <span className="eyebrow">DISPLAY & PRIVACY</span><h2>Preferences</h2>
        <div className="settings-row"><div><strong>Interface language</strong><small>Display preference for the extension.</small></div><select value={language} onChange={(e) => setLanguage(e.target.value as "English" | "Hindi")}><option>English</option><option>Hindi</option></select></div>
        <div className="settings-row"><div><strong>Chart style</strong><small>Preferred layout for future chart rendering.</small></div><select value={chartStyle} onChange={(e) => setChartStyle(e.target.value as typeof chartStyle)}><option>Source layout</option><option>North Indian</option><option>South Indian</option></select></div>
        <div className="privacy-note"><ShieldAlert size={17}/><p>Scans are user-triggered. Saved readings stay in extension storage. No AI provider or remote account is connected in this build.</p></div>
        <button className="secondary-button" onClick={() => window.print()}><Printer size={15}/> Print current view</button>
      </>}
    </section>
    <footer className="disclaimer">Astrology is for cultural and entertainment purposes only. It is not a substitute for medical, legal, financial or professional advice.</footer>
  </main>;
}
