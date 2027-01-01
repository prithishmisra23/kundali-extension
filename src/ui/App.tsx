import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronDown, Compass, MessageCircle, ScanSearch, Trash2 } from "lucide-react";
import type { KundaliData, SavedReading } from "../types";
import { explainChart } from "../interpretation/rules";
import { deleteReading, getSavedReadings, saveReading } from "../storage";
type Tab = "overview" | "ask" | "saved";
export default function App() {
  const [tab, setTab] = useState<Tab>("overview");
  const [chart, setChart] = useState<KundaliData | null>(null);
  const [saved, setSaved] = useState<SavedReading[]>([]);
  const [status, setStatus] = useState("Page scan nahi hua");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("Namaste. Pehle kundali page scan karein.");
  useEffect(() => { getSavedReadings().then(setSaved).catch(() => setStatus("Local storage unavailable")); }, []);
  const explanations = useMemo(() => chart ? explainChart(chart) : [], [chart]);

  async function scanPage() {
    setStatus("Scanning visible page…");
    try {
      const response = await chrome.runtime.sendMessage({ type: "KUNDALI_SCAN_ACTIVE_TAB" });
      if (!response?.ok) { setStatus(response?.error ?? "Is page ko scan nahi kar paaye."); return; }
      setChart(response.chart as KundaliData);
      setStatus("Page scanned · verify extracted fields before relying on them");
      setTab("overview");
    } catch { setStatus("This tab cannot be scanned. Open a supported kundali webpage and try again."); }
  }
  async function onSave() {
    if (!chart) return;
    const reading = await saveReading(chart);
    setSaved((items) => [reading, ...items].slice(0, 50));
    setStatus("Reading is device par save ho gayi.");
  }
  function askQuestion() {
    const prompt = question.trim();
    if (!prompt) return;
    if (!chart) setAnswer("Pehle kundali page scan karein. Bina chart data ke jawab nahi diya ja sakta.");
    else {
      const lines = [
        chart.ascendant && `Lagna: ${chart.ascendant}`,
        chart.moonSign && `Moon sign: ${chart.moonSign}`,
        chart.nakshatra && `Nakshatra: ${chart.nakshatra}`,
        chart.dasha?.mahaDasha && `Mahadasha: ${chart.dasha.mahaDasha}`,
        ...chart.planets.map((p) => `${p.name}: ${p.sign ?? "sign not available"}, house ${p.house ?? "not available"}`)
      ].filter((line): line is string => Boolean(line));
      const tokens = prompt.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
      const matching = lines.filter((line) => tokens.some((token) => line.toLowerCase().includes(token)));
      setAnswer(matching.length ? `Extracted chart data:\\n\\n${matching.join("\\n")}\\n\\nIs build mein AI interpretation enabled nahi hai; yeh sirf available fields dikhata hai.` :
        "Is sawal ka jawab dene ke liye zaroori field extracted chart mein nahi mili. Main data invent nahi karunga.");
    }
    setTab("ask");
  }
  return <main className="app-shell">
    <header className="topbar"><div className="brand-mark"><Compass size={19}/></div><div><div className="brand-name">KUNDALI <span>LENS</span></div><div className="brand-sub">YOUR CHART, EXPLAINED</div></div><span className="privacy-pill">LOCAL FIRST</span></header>
    <section className="intro"><div className="eyebrow">ASTROLOGY, MADE CLEAR</div><h1>Your Kundali.<br/><em>Finally understandable.</em></h1><p>Jo chart aap dekh rahe hain, usi ko simple bhasha mein samjhein.</p><button className="primary-button" onClick={scanPage}><ScanSearch size={16}/> Scan this page</button><div className="status-line"><span className="status-dot"/>{status}</div></section>
    <nav className="tabs">
      <button className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}><Compass size={15}/> Overview</button>
      <button className={tab === "ask" ? "active" : ""} onClick={() => setTab("ask")}><MessageCircle size={15}/> Ask</button>
      <button className={tab === "saved" ? "active" : ""} onClick={() => setTab("saved")}><BookOpen size={15}/> Saved</button>
    </nav>
    {tab === "overview" && <section className="content">{!chart ? <div className="empty-state"><div className="empty-icon"><ScanSearch/></div><h2>Start with your chart</h2><p>AstroSage, Prokerala ya kisi supported kundali page par jaakar Scan this page dabayein.</p></div> : <>
      <div className="section-heading"><div><span className="eyebrow">YOUR READING</span><h2>Chart overview</h2></div><button className="icon-button" title="Save reading" onClick={onSave}><BookOpen size={17}/></button></div>
      <div className="source-card"><span>Source</span><strong>{chart.source}</strong><small>{Math.round(chart.confidence * 100)}% extraction confidence</small></div>
      {explanations.map((item) => <article className={`explanation ${item.kind}`} key={item.title}><div className="explanation-title">{item.title}</div><p>{item.body}</p><small>{item.evidence}</small></article>)}
      {chart.warnings.map((warning) => <p className="warning" key={warning}>{warning}</p>)}
      <details className="raw-details"><summary>Visible page text <ChevronDown size={14}/></summary><pre>{chart.rawText || "No visible text found."}</pre></details>
    </>}</section>}
    {tab === "ask" && <section className="content"><span className="eyebrow">CHART-BOUNDED Q&A</span><h2>Ask your kundali</h2><div className="answer-card">{answer}</div><form onSubmit={(event) => { event.preventDefault(); askQuestion(); }}><label htmlFor="question">Your question</label><textarea id="question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Mera Moon sign kya hai?" rows={3}/><button className="primary-button full" type="submit">Ask question <MessageCircle size={15}/></button></form><p className="helper">AI integration is not included in this initial foundation.</p></section>}
    {tab === "saved" && <section className="content"><span className="eyebrow">ON THIS DEVICE</span><h2>Saved readings</h2>{saved.length === 0 ? <div className="empty-state"><BookOpen/><p>No saved readings yet.</p></div> : saved.map((item) => <article className="saved-card" key={item.id}><div><strong>{item.title}</strong><small>{new Date(item.savedAt).toLocaleString()}</small></div><button className="icon-button danger" title="Delete reading" onClick={async () => { await deleteReading(item.id); setSaved(await getSavedReadings()); }}><Trash2 size={16}/></button></article>)}</section>}
    <footer className="disclaimer">Astrology is for cultural and entertainment purposes only. Not a substitute for medical, financial or professional advice.</footer>
  </main>;
}
