// ============================================================
// INTERACTIONS.JS – game object interactions (3D raycasting version)
// ============================================================

const Interactions = (() => {

  // ---- Watering ----
  function waterBed(id) {
    if (Character.getActiveTool() !== 'watercan') { showToast('💡 Equip the Water Can first!'); return; }
    const beds = State.get('scene.gardenBeds');
    if (!beds[id]) beds[id] = { seeds: [], watered: false, grown: false };
    if (!beds[id].seeds.length)  { showToast('🌱 Plant seeds here first!'); return; }
    if (beds[id].watered)        { showToast('✅ Already watered!'); return; }

    beds[id].watered = true;
    State.set('scene.gardenBeds', beds);
    Scene3D.updateBedPlants(id);

    const pos = Scene3D.getPlayerScreenPos();
    spawnParticle('💧', pos.x, pos.y);
    speak('Watering! 💧');
    showToast('💧 Garden watered! Plants will love this!');
    Tasks.complete('water');

    if (!beds[id].grown) {
      setTimeout(() => {
        beds[id].grown = true;
        State.set('scene.gardenBeds', beds);
        Scene3D.updateBedPlants(id);
        spawnParticle('🌻', pos.x, pos.y - 20);
        showToast('🌻 Your plants are growing!');
        State.save();
      }, 5000);
    }
    State.save();
  }

  // ---- Planting ----
  function plantSeed(id) {
    if (Character.getActiveTool() !== 'seeds') { showToast('💡 Equip Seeds first!'); return; }
    const beds = State.get('scene.gardenBeds');
    if (!beds[id]) beds[id] = { seeds: [], watered: false, grown: false };
    if (beds[id].seeds.length >= 3) { showToast('🌱 Bed is full!'); return; }

    const crops = ['sunflower', 'carrot', 'tomato', 'generic'];
    const seed  = crops[Math.floor(Math.random() * crops.length)];
    beds[id].seeds.push(seed);
    State.set('scene.gardenBeds', beds);
    Scene3D.updateBedPlants(id);

    const pos = Scene3D.getPlayerScreenPos();
    spawnParticle('🌱', pos.x, pos.y);
    speak('Seeds planted! 🌱');
    showToast(`🌱 Planted ${seed}! Water it to help it grow.`);
    Tasks.complete('plant');
    State.save();
  }

  // ---- Raking ----
  function rakeLeaf(id) {
    if (Character.getActiveTool() !== 'rake') { showToast('💡 Equip the Rake first!'); return; }
    const leavesRaked = State.get('scene.leavesRaked');
    leavesRaked[id] = true;
    State.set('scene.leavesRaked', leavesRaked);
    Scene3D.rakeLeaf3D(id);

    const pos = Scene3D.getPlayerScreenPos();
    spawnParticle('💨', pos.x, pos.y);
    speak('Raking leaves! 🍂');

    const allRaked = Object.values(State.get('scene.leavesRaked')).filter(Boolean).length >= 4;
    if (allRaked) {
      Tasks.complete('rake');
      showToast('✨ All leaves raked! The yard looks clean!');
    } else {
      showToast('🍂 Leaf raked!');
    }
    State.save();
  }

  // ---- Collecting ----
  function collectItem(item, id) {
    if (Character.getActiveTool() !== 'hand') { showToast('💡 Use your Hand to collect items!'); return; }
    Scene3D.collectibleRemove3D(id);

    const inv = State.get('inventory');
    inv[item] = (inv[item] || 0) + 1;
    State.set('inventory', inv);
    Inventory.render();

    const pos = Scene3D.getPlayerScreenPos();
    spawnParticle('✨', pos.x, pos.y);
    speak(`Got a ${item}! ✨`);
    showToast(`🎒 Picked up: ${item}`);
    Tasks.complete('collect');

    const coll = State.get('scene.collectibles');
    coll[id] = true;
    State.set('scene.collectibles', coll);
    State.save();
  }

  // ---- Fruit picking ----
  function pickFruit(treeId) {
    if (Character.getActiveTool() !== 'hand') { showToast('💡 Use your Hand to pick fruit!'); return; }
    Scene3D.pickFruit3D(treeId);

    const inv = State.get('inventory');
    inv['apple'] = (inv['apple'] || 0) + 1;
    State.set('inventory', inv);
    Inventory.render();

    const fruits = State.get('scene.treeFruits');
    fruits[treeId] = true;
    State.set('scene.treeFruits', fruits);

    const pos = Scene3D.getPlayerScreenPos();
    spawnParticle('🍎', pos.x, pos.y);
    speak('Apple picked! 🍎');
    showToast('🍎 You picked an apple!');
    Tasks.complete('collect');
    State.save();
  }

  // ---- Feeding animals ----
  function feedAnimals() {
    if (Character.getActiveTool() !== 'food') { showToast('💡 Equip Animal Food first!'); return; }
    const pos = Scene3D.getPlayerScreenPos();
    spawnParticle('🍞', pos.x, pos.y);
    speak('Feeding friends! 🐦');
    showToast('🐦 Animals came to eat! So cute!');
    Tasks.complete('feed');
    State.set('scene.animalsPresent', true);
    State.save();
  }

  // ---- Tap / hose ----
  function toggleTap() {
    const tapOn = !State.get('scene.tapOn');
    State.set('scene.tapOn', tapOn);
    speak(tapOn ? 'Water on! 🚰' : 'Water off.');
    showToast(tapOn ? '🚰 Water is flowing!' : '🚰 Tap turned off.');
    State.save();
  }

  // ---- Mower ----
  function useMower() {
    if (Character.getActiveTool() !== 'rake') { showToast('💡 Equip the Rake/Mower tool to mow!'); return; }
    const pos = Scene3D.getPlayerScreenPos();
    spawnParticle('🌿', pos.x, pos.y);
    showToast('🚜 Mowing the lawn! Looks great!');
    speak('Mowing! 🚜');
    State.save();
  }

  // ---- Register 3D click callback ----
  function init() {
    Scene3D.onObjectClick((ud) => {
      switch (ud.type) {
        case 'garden':
          if (Character.getActiveTool() === 'seeds')    plantSeed(ud.id);
          else if (Character.getActiveTool() === 'watercan') waterBed(ud.id);
          else showToast('💡 Select Seeds to plant, or Water Can to water.');
          break;
        case 'tree-fruit':
          pickFruit(ud.treeId);
          break;
        case 'leaf':
          rakeLeaf(ud.id);
          break;
        case 'tap':
          toggleTap();
          break;
        case 'animal':
          feedAnimals();
          break;
        case 'collectible':
          collectItem(ud.item, ud.id);
          break;
        case 'mower':
          useMower();
          break;
        case 'bbq':
          if (Character.getActiveTool() === 'hand') {
            speak('Smells amazing! 🍖');
            showToast('🍖 BBQ Hut – perfect for a backyard cookout!');
          }
          break;
        case 'play':
          if (Character.getActiveTool() === 'hand') {
            speak('Weeee! 🛝');
            showToast('🛝 Playtime!');
          }
          break;
      }
    });
  }

  return { init };
})();

// ---- Inventory renderer ----
const Inventory = (() => {
  function render() {
    const inv   = State.get('inventory');
    const slots = document.getElementById('inv-slots');
    if (!slots) return;
    slots.innerHTML = '';
    Object.entries(inv).forEach(([item, count]) => {
      if (count <= 0) return;
      const el = document.createElement('div');
      el.className = 'inv-item';
      el.textContent = itemEmoji(item);
      const cnt = document.createElement('span');
      cnt.className = 'inv-count';
      cnt.textContent = count;
      el.appendChild(cnt);
      slots.appendChild(el);
    });
    if (!slots.children.length) {
      const empty = document.createElement('span');
      empty.style.opacity = '.5';
      empty.textContent = 'empty';
      slots.appendChild(empty);
    }
  }

  function itemEmoji(item) {
    return { stick:'🪵', toy:'⚽', apple:'🍎', carrot:'🥕', tomato:'🍅', generic:'🌿' }[item] || '📦';
  }

  return { render };
})();
