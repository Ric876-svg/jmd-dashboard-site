// Shared appearance across all five pages. Read preference before first paint.
(function () {
  const key = 'jmd-spending-dashboard:theme';
  const allowed = ['system', 'light', 'dark'];
  const device = window.matchMedia('(prefers-color-scheme: dark)');
  let preference = 'system';
  let select;
  function readPreference() {
    try {
      const saved = localStorage.getItem(key);
      if (allowed.includes(saved)) preference = saved;
      else preference = 'system';
    } catch {
      // Keep the in-memory choice if browser storage is unavailable.
    }
  }
  function apply() {
    document.documentElement.dataset.theme = preference === 'system'
      ? (device.matches ? 'dark' : 'light') : preference;
    if (select) select.value = preference;
  }
  function refresh() { readPreference(); apply(); }
  function bind() {
    select = document.getElementById('theme-toggle');
    if (select) select.addEventListener('change', function () {
      if (!allowed.includes(select.value)) return;
      preference = select.value;
      apply();
      try { localStorage.setItem(key, preference); } catch {}
    });
    apply();
  }
  refresh();
  document.addEventListener('DOMContentLoaded', bind, { once: true });
  device.addEventListener('change', apply);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', function (event) {
    if (event.key === key || event.key === null) refresh();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) refresh();
  });
})();
