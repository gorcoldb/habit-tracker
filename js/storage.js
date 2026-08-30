// storage.js — единственный слой работы с данными (localStorage).
// Все остальные модули читают/пишут данные только через этот объект.

const DB_KEY = 'arc_app_data_v1';

const DEFAULT_DATA = () => ({
  habits: [],          // {id, name, icon, color, type:'good'|'bad', freq:{type:'daily'|'days'|'weekly', days:[0-6], timesPerWeek}, createdAt, marks:{'YYYY-MM-DD':true}}
  tasks: [],           // {id, title, notes, due:'YYYY-MM-DDTHH:mm'|null, priority:'low'|'med'|'high', category, repeat:'none'|'daily'|'weekly', done:boolean, notifiedFor:null, createdAt}
  settings: {
    theme: 'system',   // 'light' | 'dark' | 'system'
    notificationsEnabled: false,
    dayStartHour: 4,   // "новый день" начинается в 04:00, чтобы вечер не сбрасывал день
  },
  meta: { version: 1 }
});

function load() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return DEFAULT_DATA();
    const parsed = JSON.parse(raw);
    // мягкая миграция / подстраховка от отсутствующих полей
    const base = DEFAULT_DATA();
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings || {}) }
    };
  } catch (e) {
    console.error('Ошибка чтения хранилища, создаю новое', e);
    return DEFAULT_DATA();
  }
}

let _data = load();
let _saveTimer = null;

function flushNow() {
  clearTimeout(_saveTimer);
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(_data));
  } catch (e) {
    console.error('Не удалось сохранить данные', e);
  }
}

function save() {
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(flushNow, 80);
}

// На мобильных Android-браузерах вкладка может быть убита в фоне без
// предупреждения — сохраняем немедленно при любом уходе из фокуса,
// чтобы не терять последнюю отметку/задачу из-за 80мс-дебаунса.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushNow();
});
window.addEventListener('pagehide', flushNow);
window.addEventListener('beforeunload', flushNow);

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function todayKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return dateKey(d);
}

function dateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const Store = {
  get data() { return _data; },

  // ---- Habits ----
  addHabit(habit) {
    const h = {
      id: uid(),
      name: habit.name,
      icon: habit.icon || '✨',
      color: habit.color || '#2F6F5E',
      type: habit.type || 'good',
      freq: habit.freq || { type: 'daily' },
      createdAt: Date.now(),
      marks: {}
    };
    _data.habits.push(h);
    save();
    return h;
  },
  updateHabit(id, patch) {
    const h = _data.habits.find(x => x.id === id);
    if (!h) return;
    Object.assign(h, patch);
    save();
  },
  deleteHabit(id) {
    _data.habits = _data.habits.filter(x => x.id !== id);
    save();
  },
  toggleHabitMark(id, key = todayKey()) {
    const h = _data.habits.find(x => x.id === id);
    if (!h) return;
    if (h.marks[key]) delete h.marks[key];
    else h.marks[key] = true;
    save();
  },
  isHabitScheduledOn(habit, date) {
    const dow = date.getDay(); // 0..6, 0=вс
    const f = habit.freq || { type: 'daily' };
    if (f.type === 'daily') return true;
    if (f.type === 'days') return (f.days || []).includes(dow);
    if (f.type === 'weekly') return true; // считаем весь период, цель — N раз в неделю
    return true;
  },

  // ---- Tasks ----
  addTask(task) {
    const t = {
      id: uid(),
      title: task.title,
      notes: task.notes || '',
      due: task.due || null,
      priority: task.priority || 'med',
      category: task.category || 'Общее',
      repeat: task.repeat || 'none',
      done: false,
      notifiedFor: null,
      createdAt: Date.now()
    };
    _data.tasks.push(t);
    save();
    return t;
  },
  updateTask(id, patch) {
    const t = _data.tasks.find(x => x.id === id);
    if (!t) return;
    Object.assign(t, patch);
    save();
  },
  deleteTask(id) {
    _data.tasks = _data.tasks.filter(x => x.id !== id);
    save();
  },
  toggleTaskDone(id) {
    const t = _data.tasks.find(x => x.id === id);
    if (!t) return;
    t.done = !t.done;
    if (t.done && t.repeat && t.repeat !== 'none' && t.due) {
      // создаём следующий экземпляр повторяющейся задачи
      const next = nextOccurrence(t);
      if (next) {
        this.addTask({ ...t, due: next, done: false });
      }
    }
    save();
  },

  // ---- Settings ----
  setSetting(key, value) {
    _data.settings[key] = value;
    save();
  },

  todayKey,
  dateKey
};

function nextOccurrence(task) {
  if (!task.due) return null;
  const d = new Date(task.due);
  if (task.repeat === 'daily') d.setDate(d.getDate() + 1);
  else if (task.repeat === 'weekly') d.setDate(d.getDate() + 7);
  else return null;
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

window.Store = Store;
