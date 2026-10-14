// Framing-factor fixture for measuredR. Asserts the FF key a measured bay
// resolves to, by lumber depth and spacing. No tolerance band.
// Run against the live app: paste into the console, or Playwright
//   browser_evaluate(() => { <this file's text>; return runFfFixture(); })
//
// What turns it red: before the nearest-match key, 9.25" @ 24 built the key
// `2x9_24` (absent from FF) and fell to the 0.20 default; 11.25" @ 16 built
// `2x11_16` and did the same. 3.5" @ 16 resolved correctly before and after,
// so it is the control, and 14" @ 16 is the no-lumber case that must still
// take the default.
function runFfFixture() {
  const out = { pass: false, checks: [] };
  const ck = (name, got, want) => {
    const ok = got === want;
    out.checks.push({ name, got, want, ok });
    return ok;
  };
  const meas = (kind, framing_depth, spacing) => measuredR({
    kind,
    meas: { on: true, material: 'fg_batt', depth: Math.min(framing_depth, 3.5), r_per_in: '',
            framing_depth, spacing, condition: 'good' }
  });

  ck('wall 2x4 @16 (control)', meas('wall', 3.5, 16).ff, 0.25);
  ck('wall 2x10 @24', meas('wall', 9.25, 24).ff, 0.17);
  ck('wall 2x12 @16', meas('wall', 11.25, 16).ff, 0.18);
  ck('wall nominal 10 @24 (within tolerance)', meas('wall', 10, 24).ff, 0.17);
  ck('wall 14" @16 (no lumber, default)', meas('wall', 14, 16).ff, 0.20);
  // Ceilings take FF_CEIL, floors keep the wall table. Before the kind branch a
  // 2x10 @16 ceiling read the wall 0.20.
  ck('roof 2x10 @16 (FF_CEIL)', meas('roof', 9.25, 16).ff, 0.15);
  ck('roof 2x6 @24 (FF_CEIL scaled)', meas('roof', 5.5, 24).ff, 0.15 * 16 / 24);
  ck('floor 2x10 @16 (wall table)', meas('floor', 9.25, 16).ff, 0.20);
  // Library row regenerated from roofs.csv at ff 0.15; was 24.2 at 0.20.
  ck('preset FLAT_2x10_R30CCSPF r_eff', getAssembly('ENV.ROOF.FLAT_2x10_R30CCSPF').r_eff, 25.7);
  ck('INS_R_PER_IN.polyiso aged LTTR', INS_R_PER_IN.polyiso, 5.7);
  // Attic node: NEAT's 1.054 at the 4:12 default, per-structure pitch above it,
  // and a rafter-bay (cathedral) ceiling bypasses the node (f = 1, no aperture).
  ck('roofPhi default 4:12', roofPhi({ geometry: {} }).toFixed(3), '1.054');
  ck('roofPhi 6:12', roofPhi({ geometry: { roof_pitch: 6 } }).toFixed(3), '1.118');
  const cath = ceilingNode({ geometry: {} }, { kind: 'roof', preset: 'ENV.ROOF.CATHEDRAL_2x10_R30FG_ASPH' }, 100, 1000);
  ck('cathedral preset skips attic node', cath.f === 1 && cath.sa === 0, true);
  ck('open attic buffers', ceilingNode({ geometry: {} }, { kind: 'roof', preset: 'ENV.ROOF.VENTED_R38_LF' }, 100, 1000).f < 1, true);
  // Fixed-base fallback solar utilization matches the 0.55 heating basis the
  // internal-gain comment names; degree-hour table reaches down to base 30 so a
  // low balance point is no longer clamped at 40.
  ck('SOLAR_UTIL heating basis', SOLAR_UTIL, 0.55);
  ck('EPW_DH_BASES floor 30', EPW_DH_BASES[0], 30);
  ck('EPW_DH row width matches bases', EPW_DH.BOS.h[0].length, EPW_DH_BASES.length);

  out.pass = out.checks.every(c => c.ok);
  return out;
}
