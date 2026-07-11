// ============================================================
// DAYNIGHT.JS – time of day cycle (drives 3D lighting)
// ============================================================

const DayNight = (() => {

  const CYCLE_DURATION = 180000; // 3 minutes = one full day
  let startTime = Date.now();

  const timeLabels = [
    { at: 0,    label: '🌅 Dawn'    },
    { at: 0.15, label: '🌤 Morning' },
    { at: 0.45, label: '☀️ Midday'  },
    { at: 0.70, label: '🌇 Evening' },
    { at: 0.85, label: '🌙 Night'   },
  ];

  function tick() {
    const elapsed = (Date.now() - startTime) % CYCLE_DURATION;
    const t = elapsed / CYCLE_DURATION; // 0..1

    // Drive 3D scene lighting
    if (typeof Scene3D !== 'undefined') {
      Scene3D.updateLighting(t);
    }

    // Update HUD time label
    let current = timeLabels[0];
    for (const s of timeLabels) { if (t >= s.at) current = s; }
    const timeEl = document.getElementById('time-display');
    if (timeEl) timeEl.textContent = current.label;

    // Day progress bar
    const prog = document.getElementById('day-progress');
    if (prog) prog.style.width = (t * 100) + '%';

    // New day rollover
    if (t < 0.01 && elapsed < 1000) {
      const day = (State.get('day') || 1) + 1;
      State.set('day', day);
      const dl = document.getElementById('day-label');
      if (dl) dl.textContent = 'Day ' + day;
      Tasks.resetForNewDay();
      State.save();
    }

    State.set('timeOfDay', t);
  }

  function init() {
    setInterval(tick, 1000);
    tick();
  }

  return { init };
})();
