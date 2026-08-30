// tasks.js — логика экрана «Задачи»

const Tasks = {

  isToday(task) {
    if (!task.due) return false;
    return task.due.slice(0, 10) === Store.todayKey();
  },

  isOverdue(task) {
    if (!task.due || task.done) return false;
    return new Date(task.due).getTime() < Date.now();
  },

  formatDue(due) {
    if (!due) return null;
    const d = new Date(due);
    const today = Store.todayKey();
    const key = Store.dateKey(d);
    const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    if (key === today) return `сегодня, ${time}`;
    if (key === Store.todayKey(1)) return `завтра, ${time}`;
    if (key === Store.todayKey(-1)) return `вчера, ${time}`;
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + `, ${time}`;
  },

  sortTasks(list) {
    return [...list].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (!a.due && !b.due) return b.createdAt - a.createdAt;
      if (!a.due) return 1;
      if (!b.due) return -1;
      return new Date(a.due) - new Date(b.due);
    });
  },

  renderTaskRow(task) {
    const el = document.createElement('div');
    el.className = 'task-row' + (task.done ? ' done' : '');
    const overdue = this.isOverdue(task);
    const dueLabel = this.formatDue(task.due);

    el.innerHTML = `
      <button class="task-check ${task.done ? 'done' : ''}" aria-label="Выполнено">
        <svg><use href="#ic-check"/></svg>
      </button>
      <div class="task-body">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">
          <span class="prio-dot prio-${task.priority}"></span>
          ${dueLabel ? `<span class="chip ${overdue ? 'overdue' : ''}"><svg><use href="#ic-clock"/></svg>${dueLabel}</span>` : ''}
          <span class="chip">${escapeHtml(task.category)}</span>
          ${task.repeat !== 'none' ? `<span class="chip">${task.repeat === 'daily' ? '↻ ежедневно' : '↻ еженедельно'}</span>` : ''}
        </div>
      </div>
      <button class="habit-more" aria-label="Изменить"><svg><use href="#ic-more"/></svg></button>
    `;

    el.querySelector('.task-check').addEventListener('click', () => {
      const wasDone = task.done;
      Store.toggleTaskDone(task.id);
      App.refreshAll();
      if (!wasDone) toast('Задача выполнена ✓');
    });
    el.querySelector('.habit-more').addEventListener('click', () => App.openTaskForm(task.id));
    return el;
  },

  renderToday(container) {
    container.innerHTML = '';
    const list = Store.data.tasks.filter(t => !t.done && (this.isToday(t) || this.isOverdue(t)));
    const sorted = this.sortTasks(list);
    if (!sorted.length) {
      container.innerHTML = emptyState('На сегодня всё чисто', 'Добавь задачу через «+», и она появится здесь.');
      return;
    }
    sorted.forEach(t => container.appendChild(this.renderTaskRow(t)));
  },

  renderList(container, filter) {
    container.innerHTML = '';
    let list = Store.data.tasks;
    if (filter === 'active') list = list.filter(t => !t.done);
    if (filter === 'done') list = list.filter(t => t.done);
    const sorted = this.sortTasks(list);
    if (!sorted.length) {
      container.innerHTML = emptyState('Пусто', filter === 'done' ? 'Выполненных задач пока нет.' : 'Нет задач в этой категории.');
      return;
    }
    sorted.forEach(t => container.appendChild(this.renderTaskRow(t)));
  }
};

window.Tasks = Tasks;
