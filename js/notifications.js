// notifications.js — напоминания о задачах.
//
// ВАЖНО (честно, без иллюзий): на Android/Chrome веб-приложение может
// показывать уведомления только пока у него есть активный service worker,
// а по-настоящему «разбудить» телефон в фоне без сервера пуш-уведомлений
// нельзя — это ограничение платформы, а не этого кода. Поэтому: пока
// вкладка/установленное приложение хоть изредка открыто (или живёт в
// фоне вкладок Chrome), напоминания будут проверяться и показываться.
// Если нужны 100% надёжные фоновые пуши — понадобится бэкенд с Web Push,
// это можно добавить позже.

const Notifications = {
  supported: 'Notification' in window && 'serviceWorker' in navigator,
  timer: null,

  async requestPermission() {
    if (!this.supported) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    try {
      const res = await Notification.requestPermission();
      return res;
    } catch (e) {
      return 'denied';
    }
  },

  async show(title, body, tag) {
    if (!this.supported || Notification.permission !== 'granted') return;
    try {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification(title, {
        body,
        tag,
        icon: 'icons/icon-192.png',
        badge: 'icons/icon-192.png',
        vibrate: [80, 40, 80],
      });
    } catch (e) {
      // запасной вариант для десктопа
      try { new Notification(title, { body }); } catch (_) {}
    }
  },

  checkDueTasks() {
    if (!Store.data.settings.notificationsEnabled) return;
    const now = Date.now();
    Store.data.tasks.forEach(t => {
      if (t.done || !t.due) return;
      const dueTime = new Date(t.due).getTime();
      if (isNaN(dueTime)) return;
      if (dueTime <= now && dueTime > now - 15 * 60 * 1000 && t.notifiedFor !== t.due) {
        this.show('⏰ ' + t.title, t.notes || 'Задача подошла по времени', 'task-' + t.id);
        Store.updateTask(t.id, { notifiedFor: t.due });
      }
    });
  },

  start() {
    this.checkDueTasks();
    clearInterval(this.timer);
    this.timer = setInterval(() => this.checkDueTasks(), 30000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.checkDueTasks();
    });
  }
};

window.Notifications = Notifications;
