// app.js — навигация, форма, тема, инициализация

const App = {
  currentTab: 'today',
  tasksFilter: 'active',

  init() {
    this.applyTheme();
    this.wireNav();
    this.wireFab();
    this.wireSheets();
    this.wireHabitForm();
    this.wireTaskForm();
    this.wireSettings();
    this.setGreeting();
    this.refreshAll();
    Notifications.start();
    registerSW();

    // системная тема может смениться, пока приложение открыто
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (Store.data.settings.theme === 'system') this.applyTheme();
    });
  },

  setGreeting() {
    const h = new Date().getHours();
    const g = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
    document.getElementById('greeting').textContent = g;
    document.getElementById('arc-date').textContent = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  },

  // ---------------- Навигация ----------------
  wireNav() {
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => this.showTab(btn.dataset.nav));
    });
    document.querySelectorAll('#tasks-filter button').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#tasks-filter button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.tasksFilter = btn.dataset.filter;
        Tasks.renderList(document.getElementById('tasks-list'), this.tasksFilter);
      });
    });
  },

  showTab(name) {
    this.currentTab = name;
    ['today','habits','tasks','stats','settings'].forEach(t => {
      document.getElementById('screen-' + t).hidden = (t !== name);
    });
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.nav === name));
    document.getElementById('fab-add').style.display = (name === 'settings') ? 'none' : 'flex';
    this.refreshAll();
    window.scrollTo(0, 0);
  },

  refreshAll() {
    this.renderArc();
    Habits.renderToday(document.getElementById('today-habits-list'));
    Tasks.renderToday(document.getElementById('today-tasks-list'));
    document.getElementById('today-habits-count').textContent = Store.data.habits.filter(h => Store.isHabitScheduledOn(h, new Date())).length;
    document.getElementById('today-tasks-count').textContent = Store.data.tasks.filter(t => !t.done && (Tasks.isToday(t) || Tasks.isOverdue(t))).length;

    if (this.currentTab === 'habits') {
      Habits.renderAll(document.getElementById('habits-list'));
      document.getElementById('habits-total-count').textContent = Store.data.habits.length;
    }
    if (this.currentTab === 'tasks') {
      Tasks.renderList(document.getElementById('tasks-list'), this.tasksFilter);
    }
    if (this.currentTab === 'stats') {
      Stats.renderAll();
    }
  },

  renderArc() {
    const today = new Date();
    const habitsToday = Store.data.habits.filter(h => Store.isHabitScheduledOn(h, today));
    const habitsDone = habitsToday.filter(h => h.marks[Store.todayKey()]).length;
    const tasksToday = Store.data.tasks.filter(t => Tasks.isToday(t) || (!t.done && Tasks.isOverdue(t)));
    const tasksDone = tasksToday.filter(t => t.done).length;

    const totalItems = habitsToday.length + tasksToday.length;
    const doneItems = habitsDone + tasksDone;
    const pct = totalItems ? Math.round((doneItems / totalItems) * 100) : 0;

    const circ = 2 * Math.PI * 92;
    const circle = document.getElementById('arc-progress-circle');
    circle.style.strokeDasharray = `${(pct / 100) * circ} ${circ}`;
    circle.classList.toggle('warm', pct >= 100 && totalItems > 0);

    document.getElementById('arc-percent').textContent = pct + '%';
    document.getElementById('arc-sub').textContent = totalItems === 0 ? 'добавь первую привычку' : (pct >= 100 ? 'день закрыт! 🎉' : 'сегодня в работе');
    document.getElementById('arc-habits-done').textContent = `${habitsDone}/${habitsToday.length}`;
    document.getElementById('arc-tasks-done').textContent = `${tasksDone}/${tasksToday.length}`;
    document.getElementById('arc-best-streak').textContent = Stats.bestStreakOverall();
  },

  // ---------------- FAB + выбор типа ----------------
  wireFab() {
    document.getElementById('fab-add').addEventListener('click', () => this.openSheet('sheet-choose'));
    document.getElementById('choose-habit').addEventListener('click', () => { this.closeSheets(); this.openHabitForm(); });
    document.getElementById('choose-task').addEventListener('click', () => { this.closeSheets(); this.openTaskForm(); });
  },

  wireSheets() {
    document.getElementById('backdrop').addEventListener('click', () => this.closeSheets());
  },

  openSheet(id) {
    document.getElementById('backdrop').classList.add('open');
    document.getElementById(id).classList.add('open');
  },
  closeSheets() {
    document.getElementById('backdrop').classList.remove('open');
    document.querySelectorAll('.sheet').forEach(s => s.classList.remove('open'));
  },

  // ---------------- Форма привычки ----------------
  wireHabitForm() {
    const iconPicker = document.getElementById('habit-icon-picker');
    HABIT_ICONS.forEach((ic, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'icon-choice' + (i === 0 ? ' active' : ''); b.textContent = ic;
      b.addEventListener('click', () => {
        iconPicker.querySelectorAll('.icon-choice').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
      });
      iconPicker.appendChild(b);
    });

    const colorPicker = document.getElementById('habit-color-picker');
    HABIT_COLORS.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'swatch' + (i === 0 ? ' active' : '');
      b.style.background = c;
      b.addEventListener('click', () => {
        colorPicker.querySelectorAll('.swatch').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
      });
      colorPicker.appendChild(b);
    });

    segWire('habit-type-seg');
    segWire('habit-freq-seg', (val) => {
      document.getElementById('habit-days-field').hidden = (val !== 'days');
    });

    const dayPicker = document.getElementById('habit-day-picker');
    ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'].forEach((d, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = d; b.dataset.day = i;
      b.addEventListener('click', () => b.classList.toggle('active'));
      dayPicker.appendChild(b);
    });

    document.getElementById('habit-save').addEventListener('click', () => this.saveHabit());
    document.getElementById('habit-delete').addEventListener('click', () => {
      const id = document.getElementById('habit-id').value;
      if (id && confirm('Удалить эту привычку вместе с историей?')) {
        Store.deleteHabit(id);
        this.closeSheets();
        this.refreshAll();
        toast('Привычка удалена');
      }
    });
  },

  openHabitForm(id) {
    const form = document.getElementById('sheet-habit');
    document.getElementById('habit-id').value = id || '';
    document.getElementById('habit-form-title').textContent = id ? 'Изменить привычку' : 'Новая привычка';
    document.getElementById('habit-delete').hidden = !id;

    const habit = id ? Store.data.habits.find(h => h.id === id) : null;

    document.getElementById('habit-name').value = habit ? habit.name : '';
    setSeg('habit-type-seg', habit ? habit.type : 'good');
    setSeg('habit-freq-seg', habit ? habit.freq.type : 'daily');
    document.getElementById('habit-days-field').hidden = !(habit && habit.freq.type === 'days');

    setActiveByText('habit-icon-picker', habit ? habit.icon : HABIT_ICONS[0]);
    setActiveByBg('habit-color-picker', habit ? habit.color : HABIT_COLORS[0]);

    const activeDays = habit && habit.freq.days ? habit.freq.days : [1,2,3,4,5];
    document.querySelectorAll('#habit-day-picker button').forEach(b => {
      b.classList.toggle('active', activeDays.includes(Number(b.dataset.day)));
    });

    this.openSheet('sheet-habit');
  },

  saveHabit() {
    const name = document.getElementById('habit-name').value.trim();
    if (!name) { toast('Введи название привычки'); return; }
    const id = document.getElementById('habit-id').value;
    const type = getSeg('habit-type-seg');
    const freqType = getSeg('habit-freq-seg');
    const icon = document.querySelector('#habit-icon-picker .icon-choice.active')?.textContent || '✨';
    const color = document.querySelector('#habit-color-picker .swatch.active')?.style.background || HABIT_COLORS[0];
    const days = [...document.querySelectorAll('#habit-day-picker button.active')].map(b => Number(b.dataset.day));

    const payload = {
      name, type, icon, color,
      freq: freqType === 'daily' ? { type: 'daily' } : { type: 'days', days: days.length ? days : [1,2,3,4,5] }
    };

    if (id) { Store.updateHabit(id, payload); toast('Сохранено'); }
    else { Store.addHabit(payload); toast('Привычка добавлена'); }

    this.closeSheets();
    this.refreshAll();
  },

  // ---------------- Форма задачи ----------------
  wireTaskForm() {
    segWire('task-priority-seg');
    segWire('task-repeat-seg');
    document.getElementById('task-save').addEventListener('click', () => this.saveTask());
    document.getElementById('task-delete').addEventListener('click', () => {
      const id = document.getElementById('task-id').value;
      if (id && confirm('Удалить эту задачу?')) {
        Store.deleteTask(id);
        this.closeSheets();
        this.refreshAll();
        toast('Задача удалена');
      }
    });
  },

  openTaskForm(id) {
    document.getElementById('task-id').value = id || '';
    document.getElementById('task-form-title').textContent = id ? 'Изменить задачу' : 'Новая задача';
    document.getElementById('task-delete').hidden = !id;

    const task = id ? Store.data.tasks.find(t => t.id === id) : null;
    document.getElementById('task-title').value = task ? task.title : '';
    document.getElementById('task-notes').value = task ? task.notes : '';
    document.getElementById('task-due').value = task ? task.due || '' : defaultDueValue();
    document.getElementById('task-category').value = task ? task.category : '';
    setSeg('task-priority-seg', task ? task.priority : 'med');
    setSeg('task-repeat-seg', task ? task.repeat : 'none');

    this.openSheet('sheet-task');
  },

  saveTask() {
    const title = document.getElementById('task-title').value.trim();
    if (!title) { toast('Введи название задачи'); return; }
    const id = document.getElementById('task-id').value;
    const payload = {
      title,
      notes: document.getElementById('task-notes').value.trim(),
      due: document.getElementById('task-due').value || null,
      priority: getSeg('task-priority-seg'),
      category: document.getElementById('task-category').value.trim() || 'Общее',
      repeat: getSeg('task-repeat-seg'),
    };
    if (id) { Store.updateTask(id, { ...payload, notifiedFor: null }); toast('Сохранено'); }
    else { Store.addTask(payload); toast('Задача добавлена'); }

    this.closeSheets();
    this.refreshAll();
  },

  // ---------------- Настройки ----------------
  wireSettings() {
    const themeSeg = document.getElementById('theme-seg');
    setSeg('theme-seg', Store.data.settings.theme);
    themeSeg.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        setSeg('theme-seg', b.dataset.themeChoice);
        Store.setSetting('theme', b.dataset.themeChoice);
        this.applyTheme();
      });
    });

    const notifToggle = document.getElementById('notif-toggle');
    notifToggle.checked = Store.data.settings.notificationsEnabled;
    notifToggle.addEventListener('change', async () => {
      if (notifToggle.checked) {
        const perm = await Notifications.requestPermission();
        if (perm !== 'granted') {
          notifToggle.checked = false;
          toast(perm === 'unsupported' ? 'Уведомления не поддерживаются этим браузером' : 'Разрешение не получено');
          return;
        }
      }
      Store.setSetting('notificationsEnabled', notifToggle.checked);
      toast(notifToggle.checked ? 'Уведомления включены' : 'Уведомления выключены');
    });

    document.getElementById('btn-export').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(Store.data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `arc-backup-${Store.todayKey()}.json`;
      a.click();
      toast('Файл сохранён');
    });

    document.getElementById('btn-import').addEventListener('click', () => document.getElementById('import-file').click());
    document.getElementById('import-file').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed.habits || !parsed.tasks) throw new Error('bad format');
          localStorage.setItem('arc_app_data_v1', JSON.stringify(parsed));
          toast('Данные восстановлены');
          setTimeout(() => location.reload(), 700);
        } catch (err) {
          toast('Не удалось прочитать файл');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('btn-wipe').addEventListener('click', () => {
      if (confirm('Удалить все привычки, задачи и настройки без возможности восстановления?')) {
        localStorage.removeItem('arc_app_data_v1');
        location.reload();
      }
    });
  },

  applyTheme() {
    const mode = Store.data.settings.theme;
    const effective = mode === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : mode;
    document.documentElement.setAttribute('data-theme', effective);
    document.querySelector('meta[name="theme-color"]').setAttribute('content', effective === 'dark' ? '#0F1E18' : '#173C33');
  }
};

// ---------------- Утилиты для сегментированных переключателей ----------------
function segWire(id, onChange) {
  document.querySelectorAll(`#${id} button`).forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll(`#${id} button`).forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (onChange) onChange(btn.dataset.value);
    });
  });
}
function setSeg(id, value) {
  document.querySelectorAll(`#${id} button`).forEach(b => {
    b.classList.toggle('active', b.dataset.value === value || b.dataset.themeChoice === value);
  });
}
function getSeg(id) {
  return document.querySelector(`#${id} button.active`)?.dataset.value;
}
function setActiveByText(containerId, text) {
  const c = document.getElementById(containerId);
  c.querySelectorAll('.icon-choice').forEach(b => b.classList.toggle('active', b.textContent === text));
}
function setActiveByBg(containerId, color) {
  const c = document.getElementById(containerId);
  c.querySelectorAll('.swatch').forEach(b => {
    const bg = rgbToHex(b.style.background);
    b.classList.toggle('active', bg.toLowerCase() === color.toLowerCase());
  });
}
function rgbToHex(rgb) {
  if (rgb.startsWith('#')) return rgb;
  const m = rgb.match(/\d+/g);
  if (!m) return rgb;
  return '#' + m.slice(0,3).map(x => (+x).toString(16).padStart(2,'0')).join('');
}
function defaultDueValue() {
  const d = new Date(Date.now() + 60 * 60000);
  d.setMinutes(0);
  const pad = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', () => App.init());
