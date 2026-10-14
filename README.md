# brenergy

Residential home-energy-audit tool. Massachusetts-scoped. One HTML file: CSS, static body,
data tables, calc engine, and every renderer live in `index.html`. No build step, no bundler,
no dependencies, no network calls at runtime.

Served static by Caddy from `/var/www/brenergy` at `brenergy.net`. A write to the file is live
on the next request.

## For reviewers: read this before opening the file

`index.html` is 836KB / 14,770 lines. Do not open it whole. Grep for a symbol, then read the
region around the hit. Line numbers below are accurate as of 2026-10-14 and drift on every
edit; re-derive with:

```
grep -n "^function \|^const [A-Z_]* *=" index.html
```

Nothing in this repo is secret. The entire file already ships to every browser that loads
`brenergy.net`, so there are no keys, no server, and no private data to leak. There is also
no backend: all state lives in `localStorage` (`brenergy_autosave_v1`), a URL hash, or a
downloaded JSON file.

### Regions

| region | lines |
| --- | --- |
| `<head>` + all CSS | 8-1543 |
| static body HTML | 1545-1633 |
| main script | 1634-14603 |
| CRT/fx IIFE | 14605-14768 |

Everything a user sees is JS-rendered. Editing the body HTML almost never changes the screen;
find the renderer instead.

## Anchors

**Data tables.** `ENVELOPE_DATA` 1639 (assemblies, fenestration, code minimums, and
`ma_stations` at 6471 which carries the ASHRAE design temps), `MA_TOWNS_FULL` 6631.

**Coefficient block, 6983-7497.** `FILM` 6983, `R_DRYWALL`/`R_SHEATHING`/`R_SUBFLOOR`
6984-6986, `STUD_R_PER_IN` 6987, `STUD_THICK` 6988, `FF` (framing factors) 6989, `SIDING_R`
7019, `INS_R_PER_IN` 7025, `INS_MATERIALS` 7032, `INS_CONDITION` 7062 (good 1.00 / fair 0.72 /
poor 0.28), `SOLAR_*` set 7152-7175, `EPW_DAYS` 7167, `EPW_DH_BASES` 7169, `FUEL_BTU` 7357,
`NEAT_DISCOUNT` 7365, `MEASURE_LIVES` 7380, `NPV_FACTORS` 7497.

**Engine.** `measuredR` 7083, `npv` 7502, `effectiveR` 7957, `fenU` 7988, `netOpaqueArea` 8030,
`computeAudit` 8140, `generateMeasures` 8576, `hpScenario` 9038, `estimateBalancePoint` 9161,
`deriveGeometry` 9210, `validateInputs` 12489, `recalc` 13021.

**State.** `encodeState`/`decodeState` 7789/7795, `saveLocal` 7809, `loadJSON` 7860,
`newAudit` 7870. After any state replacement (loadJSON, URL decode, localStorage restore),
`_recomputeNextIds` must run.

**Lookups.** `getAssembly` 7882, `getStation` 7888, `getCodeMin` 7891, `getMaTowns` 7894.

**Vintage autofill.** `VINTAGE_PROFILES` 9329, `applyVintageProfile` 9399.

**Renderers.** `renderAll` 9764 is the top. `sec()` 10182 wraps a collapsible card.
Section renderers: `renderClimate` 10265, `renderBuilding` 10374, `renderExteriorObservations`
10516, `renderHouseLayout` 10611, `renderStructures` 10655 / `renderStructure` 10664 /
`renderAsmRow` 10782 / `renderMeasPanel` 10837 / `renderWinRow` 10883,
`renderCombustionTestRow` 10994, `renderHVAC` 11054, `renderDuctLeakage` 11375,
`renderDuctCalc` 11412, `renderAtticVentilation` 11493, `renderASHRAE622` 11620,
`renderElectrical` 11796, `renderAirLeak` 11885, `renderHealthSafety` 12008, `renderCAZPanel`
12102, `renderRates` 12161, `renderHPScenario` 12227, `renderResults` 13156.

**Charts.** `donutChart` 13112, `barList` 13146.

**Provenance (wizard-set vs user-edited).** `paintProvenance` 14004. A wizard-set field is
styled `.prov-wizard`, a user-touched one `.prov-user`. User lock wins: autofill must not
overwrite a user-touched field, so any new autofill path wraps its writes in `withUserLock`.

**Wizard.** `WIZ_Q` 14155 drives it; `startWizard` 14333, `wizCommit` 14442.

## House rules a review should hold the code to

**Coefficient discipline.** Every empirical constant in the 6983-7497 block traces to a
published source (SWS, ASHRAE Fundamentals, ACCA Manual J, NFRC). None are invented, tuned, or
rounded to make an output look better. A changed coefficient gets its source recorded in
`POLISH_LOG.md`. `SWS_SECTIONS` 9468 is the validated set of SWS spec IDs the UI may cite; an
ID outside that set does not get referenced.

**Safety over efficiency.** Combustion reads state hazards definitively and are never softened
by a good efficiency number. See `ctSummary`, `ctHints`, `cazWorstCase` near the CAZ panel.

**No prose on a working screen.** On-screen text is a field label, a value, a validation
error, or a required action. Methodology, derivations, source citations, and legends are
print-only: `class="note note-method"` (print-gated in CSS) or inside the `.input-report`
table. A citation in a hover tooltip counts as on-screen and is subject to the same rule. A
new screen-only control needs its own `@media print{...display:none!important}` or it prints.

**Sizing tokens.** Field and button sizing is driven by CSS custom properties in `:root`
(~line 14): `--field-h` 32px, `--field-h-dense` 24px, `--field-font` 12px,
`--field-font-dense` 11px, `--label-font` 11px, `--btn-font-sm/md/lg` 10/12/14px,
`--icon-btn-min` 24px. A new field or button uses a token, never a literal px. Max three
distinct button font sizes app-wide. Icon-only buttons carry a 24x24 minimum hit box
(WCAG 2.2 SC 2.5.8); grow the hit box, not the glyph. Touch breakpoints (`max-width:600px`,
`container col (max-width:760px)`, `pointer:coarse`) are a separate 42-44px tier and do not
route through the desktop tokens.

## Layout

```
index.html        the app
tests/            calc-engine fixtures
POLISH_LOG.md     running change log; the provenance record for coefficient changes
favicon.ico
```

Rollback is git history on `main`. The old dated `index.html.bak-*` copies were folded into
branch `bak-snapshots` on 2026-10-01 and deleted.

## Verification

Changes are verified in a real browser against the live URL, not by reading the diff. Anything
touching layout gets checked in both the screen render and the print view.
