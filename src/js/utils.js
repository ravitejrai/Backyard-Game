// ============================================================
// UTILS.JS – shared helpers
// ============================================================

function showToast(msg, duration = 2200) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), duration);
}

function spawnParticle(emoji, x, y) {
  const p = document.createElement('div');
  p.className = 'particle';
  p.textContent = emoji;
  p.style.left = x + 'px';
  p.style.top  = y + 'px';
  document.body.appendChild(p);
  p.addEventListener('animationend', () => p.remove());
}

function showActionTooltip(text, x, y) {
  const el = document.getElementById('action-tooltip');
  el.textContent = text;
  el.style.left = x + 'px';
  el.style.top  = y + 'px';
  el.classList.remove('hidden');
}
function hideActionTooltip() {
  document.getElementById('action-tooltip').classList.add('hidden');
}

function speak(text, duration = 2000) {
  const bubble = document.getElementById('speech-bubble');
  if (!bubble) return;
  bubble.textContent = text;
  bubble.classList.remove('hidden');
  clearTimeout(speak._t);
  speak._t = setTimeout(() => bubble.classList.add('hidden'), duration);
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function randomBetween(a, b) { return a + Math.random() * (b - a); }

// Walk to a world-space point via Scene3D (replaces old 2-D walkTo).
function walkTo(x, z, cb) {
  if (typeof Scene3D !== 'undefined') {
    Scene3D.walkToPoint(x, z, cb || null);
  }
}

