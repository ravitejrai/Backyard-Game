// ============================================================
// STATE.JS – single source of truth for game data
// ============================================================

const State = (() => {
  const defaults = {
    character: 'boy',   // 'boy' | 'girl'
    day: 1,
    timeOfDay: 0,       // 0..1 (0=dawn, .5=noon, 1=dusk)
    inventory: {},      // { item: count }
    tasks: [],
    scene: {
      grassType: 'normal',
      trees: ['tree-1', 'tree-2'],
      bbqVisible: false,
      playVisible: false,
      treeFruits: {},   // treeId -> picked(bool)
      gardenBeds: {},   // bedId -> { seeds: [], watered: bool, grown: bool }
      leavesRaked: {},  // leafId -> bool
      tapOn: false,
      animalsPresent: false,
      collectibles: {}, // id -> collected
    },
  };

  let _data = JSON.parse(JSON.stringify(defaults));

  function get(path) {
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), _data);
  }

  function set(path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    const obj  = keys.reduce((o, k) => o[k], _data);
    obj[last] = value;
  }

  function save() {
    try { localStorage.setItem('backyard_save', JSON.stringify(_data)); } catch(_) {}
  }

  function load() {
    try {
      const raw = localStorage.getItem('backyard_save');
      if (raw) _data = Object.assign(JSON.parse(JSON.stringify(defaults)), JSON.parse(raw));
    } catch(_) {}
  }

  function reset() {
    _data = JSON.parse(JSON.stringify(defaults));
    save();
  }

  return { get, set, save, load, reset, _data };
})();
