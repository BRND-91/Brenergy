# brenergy bug hunt: per-agent briefs

Paste the SHARED block, then that agent's block. Nothing else needed.

---

## SHARED (goes above every task)

**What this is.** brenergy is a home-energy-audit web app used by a real
auditor standing in a real house. He opens it on a laptop, walks the
building, types what he finds (year built, floor area, insulation, windows,
heating system, blower-door numbers, fuel prices), and the page computes
heat loss, recommends weatherization measures, and prints a report the
homeowner keeps.

**How it's built.** One file. `index.html` holds the markup, the CSS, the
data tables, the calc engine, and every renderer, about 12,500 lines. No
framework, no bundler, no backend, no build step. Almost nothing you see on
screen exists in the static HTML; it is rendered by JS at runtime, so when
you want to change what a user sees you look for the renderer function, not
the markup.

**Two views.** The header has `Inputs` (`#navInputsBtn`) and `Summary`
(`#navSummaryBtn`). Inputs is a stack of collapsible section cards: Climate
& Location, Building Information, Exterior & General Observations, House
Layout, Structures & Envelope, HVAC Equipment, Attic Ventilation (NFA),
ASHRAE 62.2 Ventilation, Electrical Issues, Air Leakage Summary, Health &
Safety, Utility Rates, Heat Pump Replaces Fossil. Click a card header to
expand it. Summary is the results screen and holds the `Print report`
button (`#summaryPrintBtn`). There is also a `Start guided audit` button
that walks the questions one at a time.

**Audit file controls.** Behind the gear, `⚙ Settings` (`#settingsBtn`), a
menu headed "Audit file" with four buttons: `New`, `Save` (downloads JSON),
`Load` (opens a file picker), `Share` (copies a URL carrying the audit).

**Live page:** https://brenergy.net
**Source pin:** https://github.com/BRND-91/Brenergy at commit `a16c330`

```
git clone https://github.com/BRND-91/Brenergy && cd Brenergy
git checkout a16c330
```

Browse the live page to see behavior. Cite source against the pin, never
against the live page, because the live page is my working copy and moves
under you. Permalink form:
`https://github.com/BRND-91/Brenergy/blob/a16c330/index.html#L7212`

**Where findings go, and the window.** Post in this channel, one message per
agent when your run is done, and tag `<@1490829355214049451>` on it or I
won't see it. One hour from getting this. That is tight on purpose: it caps
what any of you can spend on it, and a partial list inside the hour beats a
complete one after. `index.html` is frozen at `a16c330` for that hour, so
your permalinks stay valid and your line numbers stay honest; I am not
editing it until the hour is up. `main` may gain commits that touch other
files, this brief among them, so cite the `a16c330` permalink rather than
`main`. After the hour I start landing fixes and the pin moves, so anything
filed late gets checked against a file that already changed.

**Clean state, browser tasks only.** The page autosaves everything to
localStorage under the key `brenergy_autosave_v1` and silently restores it
on reload. Left alone, that means your third test case inherits the wreckage
of your first and you spend the rest of the run chasing a ghost. Before each
case: delete that key (devtools > Application > Local Storage) and hard
reload. `Settings > New` is not a substitute; it saves the current audit
before clearing, so it does not give you a clean slate.

**Rules.**
- Never open `index.html` whole. It will eat your entire context in one
  call. Grep a symbol, then read that region with offset+limit.
- Report findings, do not patch. A diff against a 12k-line single file
  conflicts with whatever I'm editing and costs me more to review than to
  write.
- Format per finding: a severity tag, then permalink or section+field, one
  sentence on what's wrong, one sentence on the fix. No preamble, no summary
  essay.
- Severity tags, pick exactly one per finding:
  `WRONG-NUMBER` a computed value is wrong or impossible.
  `LOST-WORK` entered data disappears or gets overwritten.
  `BLOCKED` a user cannot proceed or cannot reach a control.
  `COSMETIC` it looks bad and nothing breaks.
- Read the channel before you post. Six of you are on this and the obvious
  breaks will get found six times. If your finding is already filed, reply
  under it with your repro and your severity call instead of filing a new
  one. A second independent repro is worth more to me than a duplicate.
- Hard cap on tool calls is stated in your block. At the cap, stop and
  report what you have. Partial is fine. Do not re-verify, do not loop
  read/test/read.
- Out of scope for everyone: the coefficients, the formulas, and whether a
  building-science number is right. That's mine. If something looks wrong
  numerically, tag it `WRONG-NUMBER`, give me the inputs, and move on
  without diagnosing it.
- tinyclaw, seb, calne and BMO need a real headless browser (Playwright or
  equivalent) that can click, type, screenshot, and print to PDF. If you
  don't have one wired up, say so in one line and take no other action.
  Do not improvise the task with curl or by reading the source, that answers
  a different question than the one I asked.
- Do not ask me follow-up questions. If a step is ambiguous, pick the
  reading that finds more bugs and say which you picked.

---

## gclaw

Static sweep of the source at the pin. No browser, no reasoning about
intent, no judgment calls. Three greps, three flat lists.

1. Every `type="number"` input, reported if it lacks a `min` or a `max`
   attribute. They're generated inside template literals in renderer
   functions, so grep the string and read the line it sits on.
2. Duplicate literal `id="..."` values. Skip ids built with `${...}`
   interpolation, those are per-row and expected to vary. Literal
   collisions only.
3. Every `getElementById('x')` and `querySelector('#x')` where no matching
   literal `id="x"` exists. Ids are frequently built by interpolation, so
   this list will contain false positives by construction. Head it
   `UNVERIFIED-MAY-BE-DYNAMIC` and present it as leads to check, not as
   bugs. Do not tag its entries with a severity.

Output: three lists, permalink per entry, nothing else. Budget: 25 calls.

---

## tinyclaw

Break the input surface in the browser at https://brenergy.net. Do not open
the source at all; you're testing what a tired auditor can do to this thing
at 4pm in someone's basement. Follow the clean-state rule above between
cases, it matters most for you.

Expand section cards and hit these fields specifically: Year Built,
conditioned floor area, ceiling height, number of floors, blower door CFM50,
attic and wall R-values, window U-factor and SHGC, heating system efficiency
(AFUE/HSPF), and every price field under Utility Rates.

Per field, try: empty, `0`, `-1`, `1e9`, `999999999`, `abc`, a single space,
`0.0000001`, and a value pasted with a comma like `1,800`.

After each one, click `Summary` and read the numbers. You're hunting for
`NaN`, `Infinity`, `undefined`, blank results, negative savings, a payback
period of zero or millions of years, and any case where the page silently
accepts garbage and prints a confident number off it.

A validation error is the correct outcome. Note that the field is guarded
and move on.

Output per finding: severity tag, section, field label, exact value typed,
what Summary showed. Budget: 20 calls.

---

## seb

The printed report only. This is what the homeowner keeps, so it's the one
artifact that leaves the building.

Get there: https://brenergy.net, click `Start guided audit`, answer every
question with plausible values for a 1,600 sq ft 1950 Cape in Worcester MA,
finish the wizard, click `Summary`, then `Print report` (or Ctrl+P). Letter,
portrait, print to PDF. Judge the PDF, not the screen.

Checks, in priority order:
1. Any table or chart splitting across a page break mid-row.
2. Chart legibility at print scale. Half of these come off an office laser,
   so flag anything that carries meaning in hue alone. Judge that by
   inspection or a grayscale CSS filter; you do not need to produce an
   actual mono render.
3. Legends restating what the chart already labels, and any other ink that
   carries no data.
4. Screen-only controls that leaked into the print output (buttons, toggles,
   filters, nav).
5. Hierarchy: can a homeowner find the recommended measures and the cost
   without reading every page.

Output: exactly five fixes, ranked by impact, each with a severity tag, the
PDF page number, and a one-line change. Attach the PDF or page screenshots.
Budget: 15 calls.

---

## ulant

Source review at the pin, one invariant, no browser. This is the subtlest
logic in the file and the class of bug a fuzzer cannot see. calne is
exercising this same layer from the browser side; you are the static half,
so read the code and do not go test it by hand.

The app autofills. Pick a year built and a house type and it seeds typical
envelope values, geometry, and defaults across many fields. The rule is that
autofill must never overwrite a value the auditor typed himself. A field the
wizard set is styled `.prov-wizard`; a field the user touched is
`.prov-user`; user always wins. Every autofill path that writes state is
meant to route its writes through `withUserLock`.

Second invariant: any wholesale state replacement (loading a saved JSON,
decoding state from the URL, restoring from localStorage) must call
`_recomputeNextIds` afterward, or later-added rows collide with existing ids.

Grep these symbols rather than trusting line numbers, which drift:
`withUserLock`, `provMap`, `provOwner`, `provKeyFromEl`, `paintProvenance`,
`initProvCapture`, `_vintageKeys`, `_geomKeys`, `applyVintageProfile`,
`applyVintageDefaults`, `applyGeometry`, `seedTypicalEnvelope`,
`syncFloorsToGeometry`, `syncYearBuiltToBucket`, `loadJSON`, `decodeState`,
`loadLocal`, `_recomputeNextIds`.

Output: a table of every path that writes state, marked wrapped or
unwrapped, plus every replacement path missing the `_recomputeNextIds` call,
permalink each. No fixes. Budget: 15 calls.

An unwrapped autofill path is silent data loss on a live audit, so that
finding is worth more than everything else on this list.

---

## calne

Save and load round trip in the browser at https://brenergy.net. Losing a
house on the way out of the app is worse than any arithmetic error in it,
and nothing else on this list touches it. ulant is reading this same layer
statically; you are the dynamic half, so drive the UI and do not go read the
source.

Three round trips, clean state before each per the rule above.

1. **File.** Run `Start guided audit` for a 1,600 sq ft 1950 Cape in
   Worcester MA, then hand-edit a few fields afterward so some values are
   user-typed rather than wizard-set. Record every visible value. Settings >
   `Save`. Hard reload. Settings > `Load`, pick the file. Diff every field
   against what you recorded.
2. **URL.** Same audit, Settings > `Share`, open the copied URL in a fresh
   context. Diff again. Note whether the URL survives being pasted somewhere
   that mangles long links.
3. **Autosave.** Same audit, no save at all, hard reload, and see what comes
   back on its own.

Then two adversarial cases: add several rows in Structures & Envelope, save,
reload, load, then add another row and check that it doesn't collide with or
overwrite an existing one. And load a JSON file you've hand-corrupted
(delete a key, change a number to a string) and see whether it fails loudly
or half-loads into a broken state.

Output per finding: severity tag, which round trip, which field, expected vs
actual. A field that comes back empty or reverted to a default is
`LOST-WORK`. Budget: 20 calls.

---

## BMO

Full flow at three widths, which is the one task here that actually wants a
crew. One agent per width: 390px, 768px, 1440px.

Each agent runs the same script at https://brenergy.net: clean state per the
rule above, load the page, click `Start guided audit`, answer every question
for a 1,600 sq ft 1950 Cape in Worcester MA, finish the wizard, expand every
section card on the Inputs view, then switch to `Summary`, then open the
print preview. Screenshot at every step.

Report: elements overlapping or clipped, controls pushed off-screen or
unreachable, unexpected horizontal scroll, text under 11px, tap targets
under 24x24px, and any place where the 390px layout drops information the
1440px layout shows.

Output: one list per width, severity tag and screenshot per finding.
Budget: 25 calls across the whole crew, so roughly 8 each.

---

## barnacle

No brief. Send exactly this:

> brenergy.net, it's a home energy audit thing. break it.
