// ============================================================
// CHARACTER.JS – tool management & character type (3D version)
// ============================================================

const Character = (() => {

  let activeTool = 'hand';

  const toolEmoji = {
    hand:     null,
    watercan: '🪣',
    rake:     '🌾',
    seeds:    '🌱',
    food:     '🍞',
    axe:      '🪚',
  };

  function init() {
    // Apply saved character type to 3D model
    const charType = State.get('character');
    applyCharacter(charType);

    // Tool buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.addEventListener('click', () => setTool(btn.dataset.tool));
    });
  }

  function applyCharacter(type) {
    State.set('character', type);
    if (typeof Scene3D !== 'undefined') {
      Scene3D.setCharacterType(type);
    }
  }

  function setTool(tool) {
    activeTool = tool;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === tool));
    showToast(`Tool: ${getToolName(tool)}`);
  }

  function getToolName(tool) {
    return { hand:'Hand', watercan:'Water Can', rake:'Rake', seeds:'Seeds', food:'Animal Food', axe:'Build/Remove' }[tool] || tool;
  }

  function getActiveTool() { return activeTool; }

  return { init, applyCharacter, setTool, getActiveTool, getToolName };
})();

