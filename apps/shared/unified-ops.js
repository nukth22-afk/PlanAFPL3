/* ==========================================================================
   Unified Operations Dashboard — Shared Runtime Helper
   • Flicker-free Dark Mode sync with Hub iframe & localStorage
   • Compact Standalone Quick-Switcher (only shown outside Hub iframe)
   • Safe Lucide icon hydration
   ========================================================================== */
(function () {
  var APPS = [
    { id: 'area-rom', label: 'Area ROM Search', href: '../area-rom/index.html' },
    { id: 'failed-tracker', label: 'ติดตามใบงาน Failed', href: '../failed-tracker/index.html' },
    { id: 'data-converter', label: 'Data Mapper & Filter', href: '../data-converter/index.html' },
    { id: 'equipment-finder', label: 'เช็กอุปกรณ์ & แพ็กเกจ', href: '../equipment-finder/index.html' },
    { id: 'plan-updater', label: 'อัปเดตแพลน / ติดตามปิดงาน', href: '../plan-updater/index.html' }
  ];

  function applyTheme(isDark) {
    document.documentElement.classList.toggle('dark-mode', !!isDark);
    if (document.body) {
      document.body.classList.toggle('dark-mode', !!isDark);
    }
    var btn = document.getElementById('uStandaloneThemeBtn');
    if (btn) {
      btn.textContent = isDark ? 'โหมดสว่าง' : 'โหมดมืด';
    }
  }

  function readTheme() {
    try {
      if (window.parent && window.parent !== window && window.parent.document && window.parent.document.documentElement) {
        return window.parent.document.documentElement.classList.contains('dark-mode');
      }
    } catch (_) {}
    try {
      var saved = localStorage.getItem('afpl_hub_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      if (localStorage.getItem('rom_dark_mode') === 'enabled') return true;
    } catch (_) {}
    return false;
  }

  applyTheme(readTheme());

  window.addEventListener('message', function (ev) {
    var msg = ev && ev.data;
    if (msg && msg.type === 'hub-theme-change') {
      var isDark = typeof msg.theme === 'string'
        ? msg.theme === 'dark'
        : !!(msg.dark || msg.darkMode);
      applyTheme(isDark);
    }
  });

  window.addEventListener('storage', function (ev) {
    if (ev && ev.key === 'afpl_hub_theme') {
      applyTheme(ev.newValue === 'dark');
    }
  });

  var isStandalone = false;
  try {
    isStandalone = window.self === window.top;
  } catch (_) {
    isStandalone = false;
  }

  if (isStandalone) {
    document.documentElement.classList.add('u-standalone');
  }

  function injectStandaloneBar() {
    if (!isStandalone || !document.body || document.getElementById('uStandaloneBar')) return;
    var path = (window.location && window.location.pathname) || '';
    var bar = document.createElement('nav');
    bar.id = 'uStandaloneBar';
    bar.className = 'u-standalone-bar';
    bar.setAttribute('aria-label', 'สลับโปรแกรมปฏิบัติการ');

    var linksHtml = APPS.map(function (app) {
      var active = path.indexOf('/' + app.id + '/') !== -1 ? ' is-active' : '';
      return '<a class="u-standalone-link' + active + '" href="' + app.href + '">' + app.label + '</a>';
    }).join('');

    var isDark = document.documentElement.classList.contains('dark-mode');
    bar.innerHTML =
      '<div class="u-standalone-inner">' +
        '<div class="u-standalone-links">' +
          '<span class="u-standalone-label">Operations Suite</span>' +
          linksHtml +
        '</div>' +
        '<button type="button" id="uStandaloneThemeBtn" class="u-standalone-theme-btn">' +
          (isDark ? 'โหมดสว่าง' : 'โหมดมืด') +
        '</button>' +
      '</div>';

    document.body.insertBefore(bar, document.body.firstChild);

    var toggleBtn = document.getElementById('uStandaloneThemeBtn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        var next = !document.documentElement.classList.contains('dark-mode');
        try { localStorage.setItem('afpl_hub_theme', next ? 'dark' : 'light'); } catch (_) {}
        applyTheme(next);
      });
    }
  }

  function onReady() {
    applyTheme(readTheme());
    injectStandaloneBar();
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady);
  } else {
    onReady();
  }
})();
