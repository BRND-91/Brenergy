// Stage 3c fixture — per-structure CFMnat, audit item 10 (findings 2026-08-03).
// Asserts baseline.air_leak.cfm_nat === EXACTLY 250.00. No tolerance band.
// Run against the live app: paste into the console, or Playwright
//   browser_evaluate(() => { <this file's text>; return runStage3Fixture(); })
//
// Triage on failure keys on MAGNITUDE (sign is useless, three wrong variants are negative):
//   264.71 (+5.90%)  half-A: total CFM50 over primary n        (4500/17)
//   230.77 (-7.69%)  averaged n                                 (4500/19.5)
//   219.25 (-12.30%) swapped n's                                (3400/22 + 1100/17)
//   204.55 (-18.18%) structures[last] n for both                (4500/22)
//
// Step order is load-bearing (3c-order, review 2026-08-03): geometry FIRST,
// applyVintageProfile LAST. applyGeometry's embedded applyQualitativeLeak pass
// clears ach50_balloon_applied and writes a qualitative cfm50 on the way past
// (Stage 2b); only the vintage profile writes the 16.8-based cfm50 and re-sets
// the flag. Run vintage first and geometry after, and you get cfm50 1417/458,
// flag false, blocking numerator zero, and a green run that computed nothing.
// The fixture cannot set cfm50 directly: Stage 2's gate makes a typed cfm50 a
// zero blocking numerator, so cond_volume via applyGeometry is the only knob.
function runStage3Fixture() {
  const out = { pass: false, checks: [], cfm_nat: null };
  const ck = (name, got, want) => {
    const ok = got === want;
    out.checks.push({ name, got, want, ok });
    return ok;
  };
  // Two structures, fresh ids so no user-provenance lock blocks the autofill writes.
  const mk = (id, name, fp, nf) => ({
    id, kind: id === 'fix_a' ? 'main' : 'addition', name,
    cond_floor_area: Math.round(fp), cond_volume: 0, n_factor: nf, cfm50: 0,
    leak_estimate: 'estimated', leak_qualitative: 'typical', ach50_balloon_applied: false,
    geometry: { shape: 'measured', _footprint_input_measured: fp, perimeter: 0, wall_height: 8, stories: 1, basement: 'unconditioned' },
    assemblies: [], windows: []
  });
  state.structures = [
    mk('fix_a', 'Fixture A', 12143 / 8, 17),   // cond_volume 12143
    mk('fix_b', 'Fixture B', 3929 / 8, 22)     // cond_volume 3929
  ];
  if (typeof _recomputeNextIds === 'function') _recomputeNextIds();
  state.meta.vintage_bucket = 'pre-1950';
  state.meta.insulation_status = 'partial';    // base ACH50 12
  state.meta.balloon_framed = true;            // 12 * 1.4 = 16.8

  applyGeometry('fix_a');                      // step 1: geometry (clobbers flag, harmless here)
  applyGeometry('fix_b');
  applyVintageProfile();                       // step LAST: writes cfm50 + balloon flag

  const A = state.structures[0], B = state.structures[1];
  ck('A.cond_volume', A.cond_volume, 12143);
  ck('B.cond_volume', B.cond_volume, 3929);
  ck('A.cfm50', A.cfm50, 3400);                // round(16.8 * 12143 / 60)
  ck('B.cfm50', B.cfm50, 1100);                // round(16.8 * 3929 / 60)
  ck('A.balloon_flag', A.ach50_balloon_applied, true);
  ck('B.balloon_flag', B.ach50_balloon_applied, true);

  const b = computeAudit(state);
  out.cfm_nat = b.air_leak.cfm_nat;
  ck('cfm_nat EXACT', b.air_leak.cfm_nat, 250);          // 3400/17 + 1100/22, both terms exact
  ck('cfm_nat 2dp', b.air_leak.cfm_nat.toFixed(2), '250.00');
  ck('ach50 aggregate 2dp', b.air_leak.ach50.toFixed(2), '16.80');
  ck('per-struct cfm_nat A', (b.struct_results[0] || {}).cfm_nat, 200);
  ck('per-struct cfm_nat B', (b.struct_results[1] || {}).cfm_nat, 50);

  const ms = generateMeasures(state, b);   // returns the upgrades array
  ck('air-seal fires (ach50 > 3.5)', ms.some(u => u.measureType === 'air_sealing' && /Air seal/.test(u.name)), true);
  const blk = ms.find(u => /blocking/i.test(u.name));
  ck('blocking fires', !!blk, true);

  out.pass = out.checks.every(c => c.ok);
  if (!out.pass && out.cfm_nat != null) {
    const v = +out.cfm_nat.toFixed(2);
    out.triage = v === 264.71 ? 'half-A: total CFM50 over primary n'
               : v === 230.77 ? 'averaged n'
               : v === 219.25 ? 'swapped n\'s'
               : v === 204.55 ? 'structures[last] n for both'
               : 'no known variant; magnitude ' + v;
  }
  return out;
}
