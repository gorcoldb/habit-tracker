// stats.js — вычисления и отрисовка инфографики (без внешних библиотек)

const Stats = {

  weekCompletion() {
    // % выполнения запланированных привычек за последние 7 дней
    let scheduled = 0, done = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = Store.dateKey(d);
      Store.data.habits.forEach(h => {
        if (Store.isHabitScheduledOn(h, d)) {
          scheduled++;
          if (h.marks[key]) done++;
        }
      });
    }
    return scheduled ? Math.round((done / scheduled) * 100) : 0;
  },

  bestStreakOverall() {
    return Store.data.habits.reduce((max, h) => Math.max(max, Habits.bestStreak(h)), 0);
  },

  tasksDoneCount() {
    return Store.data.tasks.filter(t => t.done).length;
  },

  weekBars() {
    // массив за 7 дней: {label, pct}
    const days = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = Store.dateKey(d);
      let sched = 0, done = 0;
      Store.data.habits.forEach(h => {
        if (Store.isHabitScheduledOn(h, d)) { sched++; if (h.marks[key]) done++; }
      });
      arr.push({ label: days[d.getDay()], pct: sched ? Math.round((done / sched) * 100) : 0 });
    }
    return arr;
  },

  renderWeekBars(container) {
    const data = this.weekBars();
    container.innerHTML = data.map(d => `
      <div class="col">
        <div class="bar-track"><div class="bar ${d.pct > 0 ? 'filled' : ''}" style="height:${Math.max(d.pct,4)}%"></div></div>
        <span>${d.label}</span>
      </div>
    `).join('');
  },

  monthGrid() {
    // последние 35 дней, интенсивность 0-3
    const cells = [];
    for (let i = 34; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = Store.dateKey(d);
      let sched = 0, done = 0;
      Store.data.habits.forEach(h => {
        if (Store.isHabitScheduledOn(h, d)) { sched++; if (h.marks[key]) done++; }
      });
      const ratio = sched ? done / sched : 0;
      let level = 0;
      if (ratio > 0 && ratio < 0.5) level = 1;
      else if (ratio >= 0.5 && ratio < 1) level = 2;
      else if (ratio >= 1 && sched > 0) level = 3;
      cells.push(level);
    }
    return cells;
  },

  renderMonthHeat(container) {
    const cells = this.monthGrid();
    container.innerHTML = cells.map(l => `<i class="heat-${l}"></i>`).join('');
  },

  renderPerHabit(container) {
    const habits = Store.data.habits;
    if (!habits.length) {
      container.innerHTML = '<p class="hint">Добавь привычки, чтобы увидеть статистику по каждой.</p>';
      return;
    }
    container.innerHTML = habits.map(h => {
      let sched = 0, done = 0;
      const d0 = new Date();
      for (let i = 0; i < 30; i++) {
        const d = new Date(); d.setDate(d0.getDate() - i);
        if (Store.isHabitScheduledOn(h, d)) { sched++; if (h.marks[Store.dateKey(d)]) done++; }
      }
      const pct = sched ? Math.round((done / sched) * 100) : 0;
      return `
        <div class="habit-pick-row">
          <span>${h.icon} ${escapeHtml(h.name)}</span>
          <div class="mini-bar-bg"><div class="mini-bar-fill" style="width:${pct}%; background:${h.color}"></div></div>
          <b style="font-family:var(--font-mono); font-size:12.5px">${pct}%</b>
        </div>
      `;
    }).join('');
  },

  renderAll() {
    document.getElementById('kpi-week').textContent = this.weekCompletion() + '%';
    document.getElementById('kpi-streak').textContent = this.bestStreakOverall();
    document.getElementById('kpi-tasks').textContent = this.tasksDoneCount();
    this.renderWeekBars(document.getElementById('week-bar-chart'));
    this.renderMonthHeat(document.getElementById('month-heat'));
    this.renderPerHabit(document.getElementById('per-habit-stats'));
  }
};

window.Stats = Stats;
