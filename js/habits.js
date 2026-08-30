// habits.js — логика экрана «Привычки» и карточек привычек

const HABIT_ICONS = ['✨', '💧', '📚', '🏃', '🧘', '🥗', '😴', '🚭', '📵', '💊', '🎯', '✍️', '🎸', '☕', '🧹', '💰'];
const HABIT_COLORS = ['#2F6F5E', '#C9822B', '#3B6EA8', '#7A5AA8', '#B34B36', '#4B7A3B'];

const Habits = {

  weekday(date) { return date.getDay(); },

  currentStreak(habit) {
    let streak = 0;
    let d = new Date();
    // если сегодня ещё не отмечено и привычка запланирована на сегодня — начинаем проверку со вчера
    if (!habit.marks[Store.dateKey(d)] && Store.isHabitScheduledOn(habit, d)) {
      d.setDate(d.getDate() - 1);
    }
    for (let i = 0; i < 3650; i++) {
      const key = Store.dateKey(d);
      const scheduled = Store.isHabitScheduledOn(habit, d);
      if (scheduled) {
        if (habit.marks[key]) streak++;
        else break;
      }
      d.setDate(d.getDate() - 1);
    }
    return streak;
  },

  bestStreak(habit) {
    const dates = Object.keys(habit.marks).sort();
    if (!dates.length) return 0;
    let best = 1, cur = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(dates[i - 1]);
      const now = new Date(dates[i]);
      const diff = Math.round((now - prev) / 86400000);
      if (diff <= 1) { cur++; } else { cur = 1; }
      if (cur > best) best = cur;
    }
    return best;
  },

  scheduledToday(habit) {
    return Store.isHabitScheduledOn(habit, new Date());
  },

  last14(habit) {
    const cells = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      cells.push(!!habit.marks[Store.dateKey(d)]);
    }
    return cells;
  },

  renderHabitRow(habit, { compact = false } = {}) {
    const done = !!habit.marks[Store.todayKey()];
    const streak = this.currentStreak(habit);
    const el = document.createElement('div');
    el.className = 'habit-row' + (habit.type === 'bad' ? ' bad' : '');
    const freqLabel = habit.freq.type === 'daily' ? 'Каждый день'
      : (habit.freq.days || []).map(d => ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][d]).join(' ') || 'По дням';

    el.innerHTML = `
      <button class="habit-check ${done ? 'done' : ''}" aria-label="Отметить">
        ${done ? '<svg style="width:20px;height:20px"><use href="#ic-check"/></svg>' : (habit.icon || '✨')}
      </button>
      <div class="habit-info">
        <div class="habit-name">${escapeHtml(habit.name)}</div>
        <div class="habit-meta">
          <span class="tag-pill ${habit.type === 'bad' ? 'bad' : 'good'}">${habit.type === 'bad' ? 'Отказ' : 'Привычка'}</span>
          <span>${freqLabel}</span>
          ${streak > 0 ? `<span class="streak-flame"><svg><use href="#ic-flame"/></svg>${streak}</span>` : ''}
        </div>
        ${!compact ? `<div class="heatmap">${this.last14(habit).map(on => `<i class="${on ? 'on' : ''}"></i>`).join('')}</div>` : ''}
      </div>
      <button class="habit-more" aria-label="Изменить"><svg><use href="#ic-more"/></svg></button>
    `;

    el.querySelector('.habit-check').addEventListener('click', () => {
      Store.toggleHabitMark(habit.id);
      App.refreshAll();
      if (!done) toast(habit.type === 'bad' ? 'Держишься! 💪' : 'Отмечено ✓');
    });
    el.querySelector('.habit-more').addEventListener('click', () => App.openHabitForm(habit.id));
    return el;
  },

  renderToday(container) {
    container.innerHTML = '';
    const today = new Date();
    const list = Store.data.habits.filter(h => Store.isHabitScheduledOn(h, today));
    if (!list.length) {
      container.innerHTML = emptyState('Пока нет привычек', 'Нажми «+» внизу, чтобы добавить первую привычку — хорошую или ту, от которой хочешь отказаться.');
      return;
    }
    list.forEach(h => container.appendChild(this.renderHabitRow(h)));
  },

  renderAll(container) {
    container.innerHTML = '';
    const list = [...Store.data.habits].sort((a, b) => b.createdAt - a.createdAt);
    if (!list.length) {
      container.innerHTML = emptyState('Список пуст', 'Добавь привычки, за которыми хочешь следить каждый день.');
      return;
    }
    list.forEach(h => container.appendChild(this.renderHabitRow(h)));
  }
};

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function emptyState(title, text) {
  return `<div class="empty-state"><b>${title}</b>${text}</div>`;
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => t.classList.remove('show'), 1800);
}

window.Habits = Habits;
window.toast = toast;
window.escapeHtml = escapeHtml;
window.emptyState = emptyState;
