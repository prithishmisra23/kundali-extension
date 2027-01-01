import type { SavedReading, KundaliData } from "./types";
const STORAGE_KEY = "kundaliLens.savedReadings";
export async function getSavedReadings(): Promise<SavedReading[]> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return (result[STORAGE_KEY] as SavedReading[] | undefined) ?? [];
}
export async function saveReading(chart: KundaliData): Promise<SavedReading> {
  const current = await getSavedReadings();
  const reading = { id: crypto.randomUUID(), title: chart.pageTitle || "Saved kundali", savedAt: new Date().toISOString(), chart };
  await chrome.storage.local.set({ [STORAGE_KEY]: [reading, ...current].slice(0, 50) });
  return reading;
}
export async function deleteReading(id: string): Promise<void> {
  const current = await getSavedReadings();
  await chrome.storage.local.set({ [STORAGE_KEY]: current.filter((reading) => reading.id !== id) });
}
