// ============================================================
// TASKS.JS – daily task list management
// ============================================================

const Tasks = (() => {

  const DAILY_TASKS = [
    { id: 'water',   label: '💧 Water the garden' },
    { id: 'rake',    label: '🍂 Rake the leaves'  },
    { id: 'collect', label: '🧺 Collect items'    },
    { id: 'plant',   label: '🌱 Plant seeds'      },
    { id: 'feed',    label: '🐦 Feed the animals' },
  ];

  let completedTasks = new Set();

  function init() {
    completedTasks = new Set(State.get('tasks') || []);
    render();
  }

  function render() {
    const list = document.getElementById('task-list');
    if (!list) return;
    list.innerHTML = '';
    DAILY_TASKS.forEach(t => {
      const chip = document.createElement('div');
      chip.className = 'task-chip' + (completedTasks.has(t.id) ? ' done' : '');
      chip.textContent = t.label;
      list.appendChild(chip);
    });
  }

  function complete(taskId) {
    if (completedTasks.has(taskId)) return;
    completedTasks.add(taskId);
    State.set('tasks', [...completedTasks]);
    State.save();
    render();
    checkAllDone();
  }

  function checkAllDone() {
    if (completedTasks.size >= DAILY_TASKS.length) {
      setTimeout(() => {
        showToast('🎉 All tasks done! Great job! The yard looks amazing! 🌻', 4000);
        speak('Yay! All done! 🎉', 4000);
      }, 500);
    }
  }

  function resetForNewDay() {
    completedTasks.clear();
    State.set('tasks', []);
    render();
  }

  return { init, complete, resetForNewDay };
})();
