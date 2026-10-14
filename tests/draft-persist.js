// Draft-persistence fixture. Asserts that the localStorage draft slot survives a
// page load that does not click Restore, and that Restore and Dismiss behave.
// Run against the live app: paste into the console, or Playwright
//   browser_evaluate(() => { <this file's text>; return runDraftPersist(); })
//
// What turns it red: before _holdAutosave, the init-time recalc() ran saveLocal()
// with the default house while the "Unsaved audit draft found" banner was up, so
// the slot read R13FG_VNYL after a load that never clicked Restore.
//
// It edits the live state and slot (Front wall a2 -> R0_VNYL) and leaves them
// that way; run it on a scratch tab or clear the slot afterwards.
function runDraftPersist() {
  const R0 = 'ENV.WALL.2x4_16OC_R0_VNYL';
  const out = { pass: false, checks: [] };
  const ck = (name, got, want) => {
    const ok = got === want;
    out.checks.push({ name, got, want, ok });
    return ok;
  };
  const wallOf = st => {
    for (const s of (st && st.structures) || []) {
      const a = (s.assemblies || []).find(x => x.id === 'a2');
      if (a) return a;
    }
    return null;
  };
  const stateWall = () => (wallOf(state) || {}).preset;
  const slotWall = () => { const d = loadLocal(); return d && d.state ? (wallOf(d.state) || {}).preset : null; };
  // A load, as init() does it: the draft is offered through the banner, then the
  // unconditional renderAll() + recalc() runs on the fresh default state.
  const simulateLoad = () => {
    const draft = loadLocal();
    state = defaultState();
    if (!state._prov) state._prov = {};
    _recomputeNextIds();
    _offerDraftRestore(draft);
    renderAll();
    recalc();
  };

  // Start clean: no banner from a real load, no hold.
  document.querySelectorAll('.restore-banner').forEach(b => b.remove());
  _holdAutosave = false;

  // 1. Edit, commit, Recalculate: the slot holds the edit.
  const wall = wallOf(state);
  if (!wall) { out.checks.push({ name: 'Front wall a2 exists', got: null, want: 'present', ok: false }); return out; }
  wall.preset = R0;
  document.getElementById('inputPanel').dispatchEvent(new Event('change', { bubbles: true }));
  recalc();
  ck('slot-after-recalc R0', slotWall(), R0);

  // 2. Load without clicking Restore, twice: the slot still holds the draft.
  simulateLoad();
  ck('hold set while banner is up', _holdAutosave, true);
  ck('slot-after-load-no-click R0', slotWall(), R0);
  document.getElementById('inputPanel').dispatchEvent(new Event('change', { bubbles: true }));
  ck('change event with banner up leaves slot R0', slotWall(), R0);
  document.querySelectorAll('.restore-banner').forEach(b => b.remove());
  _holdAutosave = false;
  simulateLoad();
  ck('second load, no click, slot R0', slotWall(), R0);

  // 3. Click Restore: state, rendered select and slot all hold the draft.
  document.querySelector('.rb-restore').click();
  ck('after-restore state R0', stateWall(), R0);
  const sel = document.querySelector('select[onchange*="\'a2\',\'preset\'"]');
  ck('after-restore select R0', sel ? sel.value : null, R0);
  ck('after-restore slot R0', slotWall(), R0);
  ck('hold released after Restore', _holdAutosave, false);
  ck('banner removed after Restore', document.querySelectorAll('.restore-banner').length, 0);

  // 4. Dismiss: slot untouched, hold released, next committed edit writes again.
  simulateLoad();
  const dismiss = Array.from(document.querySelectorAll('.restore-banner button')).find(b => b.textContent === 'Dismiss');
  dismiss.click();
  ck('after-dismiss slot R0 (draft kept)', slotWall(), R0);
  ck('hold released after Dismiss', _holdAutosave, false);
  document.getElementById('inputPanel').dispatchEvent(new Event('change', { bubbles: true }));
  ck('edit after Dismiss writes current state', slotWall(), '' + stateWall());

  out.pass = out.checks.every(c => c.ok);
  return out;
}
