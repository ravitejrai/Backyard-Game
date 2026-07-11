// ============================================================
// MAIN.JS – orchestrates screens, initialisation, save/load
// ============================================================

(function () {
  'use strict';

  // ---- Screen management ----
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  // ---- Title screen ----
  document.getElementById('btn-start').addEventListener('click', () => {
    showScreen('screen-character');
  });

  // ---- Character select ----
  document.querySelectorAll('.char-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.char-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      State.set('character', card.dataset.char);

      // Brief pause then enter game
      setTimeout(() => startGame(card.dataset.char), 500);
    });
  });

  // ---- Start game ----
  function startGame(charType) {
    State.load(); // load any existing save
    State.set('character', charType); // override with fresh pick

    showScreen('screen-game');

    // Init 3D scene first, then subsystems
    Scene3D.init();

    Character.init();
    Character.applyCharacter(charType);
    Tasks.init();
    Interactions.init();
    Customize.init();
    DayNight.init();
    Inventory.render();

    // Restore 3D scene state from save
    Scene3D.restoreFromState();

    // Restore day label
    const day = State.get('day') || 1;
    document.getElementById('day-label').textContent = 'Day ' + day;

    // Welcome message
    setTimeout(() => {
      speak(`Hi! I'm ${charType === 'boy' ? 'Alex' : 'Lily'}! 🌻`, 3000);
      showToast(`Welcome to your backyard, ${charType === 'boy' ? 'Alex' : 'Lily'}! Click objects to interact.`, 4000);
    }, 600);
  }

  // ---- Auto-save every 30s ----
  setInterval(() => State.save(), 30000);

})();
