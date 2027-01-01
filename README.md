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

## Supported extraction

AstroSage planetary positions are the first structured adapter. Karak, Avastha and Dasha extraction are being developed and require browser verification. Prokerala and mPanchang are not yet implemented. Extraction is limited to content visible in the active webpage; login-only, app-only, hidden, or inaccessible data is not read.
