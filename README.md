# Kundali Lens

**Your Kundali. Finally Understandable.**

Kundali Lens is a privacy-first Chrome extension that explains the kundali information already displayed on supported astrology websites. It is an interpretation layer, not a horoscope generator or prediction engine.

## Status

Early foundation — extraction adapters and deterministic explanations are being built incrementally. Do not treat the current prototype as a validated astrology calculator.

## v1 scope

- Chrome Manifest V3 side panel
- Explicit, user-triggered page scanning
- Site adapters that normalize visible page content into a common chart schema
- Rule-based explanations with source references and missing-data handling
- Local saved readings
- Optional AI provider integration (off by default; data is sent only after explicit opt-in)
- No account or backend required

## Development

```bash
npm install
npm run dev
npm run typecheck
npm run build
```

Load `dist/` as an unpacked extension at `chrome://extensions` after running the build.

## Privacy

The extension does not collect or upload kundali data by default. Saved readings remain in extension-local storage. If optional AI is enabled in a future release, the UI must disclose the provider and the exact data sent before the request.

## Disclaimer

Astrology is a traditional belief system and is provided for cultural and entertainment purposes. Kundali Lens does not predict the future and must not be used for medical, legal, financial, or other consequential decisions.

## Workspace modules

- Chart: planetary table and chart overview
- Analysis: extracted Karak and Avastha tables plus conservative explanations
- Dasha: Vimshottari data when detected
- Systems catalogue: calculations, predictions/reports, numerology, Dasha, Lal Kitab and KP menu coverage
- Compatibility: planned two-chart comparison
- Profile & files: local chart management boundaries
- Reports: print and JSON export
- Library: local saved readings
- Preferences: interface language and preferred chart style

The menu catalogue is broader than the current extraction implementation. A module being listed does not mean its page adapter is complete.

### AstroSage homepage vs. chart result

The AstroSage homepage contains a birth-details form (`form#two`) that submits to the AstroSage Cloud session endpoint. It collects name, sex, date/time, place, coordinates, timezone, DST, Ayanamsa and chart style. Kundali Lens does not submit or modify this form. When it detects the birth form without a planetary table, it reports that the user must generate or open a chart on AstroSage first. The chart adapter then reads visible planetary-position data from the resulting chart page. Matchmaking forms and marketing/report text are not treated as a natal chart.

## Supported extraction

AstroSage page families currently recognized:

- **Planetary positions** — the standard Planets / Rashi / Longitude / Nakshatra / Pada table. This is the existing planetary adapter and is not yet benchmarked against a verified live-page fixture.
- **Lal Kitab Chart & Planet Houses** — preserves the Planetary Degree And Their Positions and House Positions tables in a dedicated Lal Kitab source-section structure. Fields such as Soya, Kismat Jaganewala, Benefic/Malefic, Maalik, PakkaGhar, Exallt and Deblt are not coerced into standard planetary fields.
- **General Prediction** — extracts visible AstroSage text sections such as Character, Happiness and Fulfillment, and Life Style. These are labelled as source-published text, not facts or predictions generated or validated by Kundali Lens.
- **Dasha** — the Vimshottari extraction path is retained; other Dasha types need separate fixtures and adapters.
- **Navigation / unsupported pages** — menu labels, homepage forms and embedded YouTube pages are not interpreted as chart data.

The supplied AstroSage menu also lists Calculations, Predictions & Reports, Numerology, Dasha, Lal Kitab, KP System and Match Horoscope. These are navigation categories, not proof that every report adapter exists. KP System, numerology, compatibility, Lal Kitab debts/Teva/Dasha/worksheets, and other report pages still require their own source fixtures and schemas. Prokerala and mPanchang are not yet implemented.

Extraction is limited to content visible in the active webpage; login-only, app-only, hidden, or inaccessible data is not read.
