# brenergy

Residential home-energy-audit tool. Massachusetts-scoped. One HTML file: CSS, static body,
data tables, calc engine, and every renderer live in `index.html`. No build step, no bundler,
no dependencies, no network calls at runtime.

Served static by Caddy from `/var/www/brenergy` at `brenergy.net`. A write to the file is live
on the next request.

## For reviewers: read this before opening the file

`index.html` is 810KB / 14,203 lines. Do not open it whole. Grep for a symbol, then read the
region around the hit. Line numbers below are accurate as of 2026-08-14 and drift on every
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
| `<head>` + all CSS | 8-1489 |
| static body HTML | 1491-1578 |
| main script | 1579-14036 |
| CRT/fx IIFE | 14038-14201 |

Everything a user sees is JS-rendered. Editing the body HTML almost never changes the screen;
find the renderer instead.

## Anchors

**Data tables.** `ENVELOPE_DATA` 1584 (assemblies, fenestration, code minimums, and
`ma_stations` at 6416 which carries the ASHRAE design temps), `MA_TOWNS_FULL` 6576.

**Coefficient block, 6928-7381.** `FILM` 6928, `R_DRYWALL`/`R_SHEATHING`/`R_SUBFLOOR`
6929-6931, `STUD_R_PER_IN` 6932, `STUD_THICK` 6933, `FF` (framing factors) 6934, `SIDING_R`
6939, `INS_R_PER_IN` 6945, `INS_MATERIALS` 6950, `INS_CONDITION` 6980 (good 1.00 / fair 0.72 /
poor 0.28), `SOLAR_*` set 7051-7061, `EPW_DAYS` 7066, `FUEL_BTU` 7253, `NEAT_DISCOUNT` 7261,
`MEASURE_LIVES` 7268, `NPV_FACTORS` 7376.

**Engine.** `measuredR` 7001, `npv` 7381, `effectiveR` 7796, `fenU` 7827, `netOpaqueArea` 7856,
`computeAudit` 7945, `generateMeasures` 8376, `hpScenario` 8751, `estimateBalancePoint` 8874,
`deriveGeometry` 8923, `validateInputs` 12070, `recalc` 12558.

**State.** `encodeState`/`decodeState` 7628/7634, `saveLocal` 7648, `loadJSON` 7699,
`newAudit` 7709. After any state replacement (loadJSON, URL decode, localStorage restore),
`_recomputeNextIds` must run.

**Lookups.** `getAssembly` 7721, `getStation` 7727, `getCodeMin` 7730, `getMaTowns` 7733.

**Vintage autofill.** `VINTAGE_PROFILES` 9042, `applyVintageProfile` 9112.

**Renderers.** `renderAll` 9468 is the top. `sec()` 9841 wraps a collapsible card.
Section renderers: `renderClimate` 9924, `renderBuilding` 10023, `renderExteriorObservations`
10165, `renderHouseLayout` 10254, `renderStructures` 10298 / `renderStructure` 10307 /
`renderAsmRow` 10417 / `renderMeasPanel` 10458 / `renderWinRow` 10504,
`renderCombustionTestRow` 10615, `renderHVAC` 10675, `renderDuctLeakage` 10976,
`renderDuctCalc` 11013, `renderAtticVentilation` 11094, `renderASHRAE622` 11221,
`renderElectrical` 11397, `renderAirLeak` 11486, `renderHealthSafety` 11609, `renderCAZPanel`
11694, `renderRates` 11753, `renderHPScenario` 11819, `renderResults` 12693.

**Charts.** `donutChart` 12649, `barList` 12683.

**Provenance (wizard-set vs user-edited).** `paintProvenance` 13521. A wizard-set field is
styled `.prov-wizard`, a user-touched one `.prov-user`. User lock wins: autofill must not
overwrite a user-touched field, so any new autofill path wraps its writes in `withUserLock`.

**Wizard.** `WIZ_Q` 13626 drives it; `startWizard` 13804, `wizCommit` 13913.

## House rules a review should hold the code to

**Coefficient discipline.** Every empirical constant in the 6928-7381 block traces to a
published source (SWS, ASHRAE Fundamentals, ACCA Manual J, NFRC). None are invented, tuned, or
rounded to make an output look better. A changed coefficient gets its source recorded in
`POLISH_LOG.md`. `SWS_SECTIONS` 9179 is the validated set of SWS spec IDs the UI may cite; an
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
