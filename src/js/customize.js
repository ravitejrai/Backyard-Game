// ============================================================
// CUSTOMIZE.JS – backyard customization panel (3D version)
// ============================================================

const Customize = (() => {

  function init() {
    document.getElementById('btn-customize').addEventListener('click', openPanel);
    document.getElementById('btn-close-customize').addEventListener('click', closePanel);
    document.getElementById('overlay').addEventListener('click', closePanel);

    // Grass
    document.querySelectorAll('[data-grass]').forEach(btn => {
      btn.addEventListener('click', () => setGrass(btn.dataset.grass));
    });

    // BBQ
    document.getElementById('btn-add-bbq').addEventListener('click', () => {
      Scene3D.setBBQVisible(true);
      State.set('scene.bbqVisible', true);
      State.save();
      showToast('🏠 BBQ Hut added!');
    });
    document.getElementById('btn-remove-bbq').addEventListener('click', () => {
      Scene3D.setBBQVisible(false);
      State.set('scene.bbqVisible', false);
      State.save();
      showToast('BBQ Hut removed.');
    });

    // Trees
    document.getElementById('btn-add-tree').addEventListener('click', () => {
      Scene3D.addTree();
      const trees = State.get('scene.trees');
      trees.push(`tree-dyn-${trees.length + 1}`);
      State.set('scene.trees', trees);
      State.save();
    });
    document.getElementById('btn-remove-tree').addEventListener('click', () => {
      Scene3D.removeLastTree();
      const trees = State.get('scene.trees');
      const dynamic = trees.filter(t => t.startsWith('tree-dyn'));
      if (dynamic.length) {
        trees.splice(trees.indexOf(dynamic[dynamic.length - 1]), 1);
        State.set('scene.trees', trees);
        State.save();
      }
    });

    // Play area
    document.getElementById('btn-add-play').addEventListener('click', () => {
      Scene3D.setPlayVisible(true);
      State.set('scene.playVisible', true);
      State.save();
      showToast('🛝 Play Zone added!');
    });
    document.getElementById('btn-remove-play').addEventListener('click', () => {
      Scene3D.setPlayVisible(false);
      State.set('scene.playVisible', false);
      State.save();
      showToast('Play Zone removed.');
    });

    restoreFromState();
  }

  function openPanel() {
    document.getElementById('panel-customize').classList.remove('hidden');
    document.getElementById('overlay').classList.remove('hidden');
  }
  function closePanel() {
    document.getElementById('panel-customize').classList.add('hidden');
    document.getElementById('overlay').classList.add('hidden');
  }

  function setGrass(type) {
    Scene3D.setGrassType(type);
    State.set('scene.grassType', type);
    State.save();
    document.querySelectorAll('[data-grass]').forEach(b => b.classList.toggle('active', b.dataset.grass === type));
    showToast(`🌿 Grass changed to "${type}"!`);
  }

  function restoreFromState() {
    const g = State.get('scene.grassType') || 'normal';
    Scene3D.setGrassType(g);
    document.querySelectorAll('[data-grass]').forEach(b => b.classList.toggle('active', b.dataset.grass === g));
    // BBQ / play / trees / bed state are restored by Scene3D.restoreFromState() called in main.js
  }

  return { init };
})();

