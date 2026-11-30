// Admin app shell: auth guard, section routing, modal/toast helpers, and shared UI utilities.
(function () {
  const api = window.AdminAPI;
  const cfg = window.ADMIN_CONFIG;

  const sections = {
    dashboard: { title: 'Dashboard', subtitle: 'Overview and recent activity', render: () => window.AdminDashboard.render() },
    platforms: { title: 'Platforms', subtitle: 'Edit platform rules used by generation and /v1/config', render: () => window.AdminPlatforms.render() },
    prompts: { title: 'Prompts', subtitle: 'Manage platform prompt templates for the LLM', render: () => window.AdminPrompts.render() },
    ads: { title: 'Ads', subtitle: 'Configure AdMob IDs and interstitial frequency', render: () => window.AdminAds.render() },
    announcements: { title: 'Announcements', subtitle: 'Publish in-app announcements', render: () => window.AdminAnnouncements.render() },
    users: { title: 'Users', subtitle: 'Search users and inspect entitlements/usage', render: () => window.AdminUsers.render() },
    usage: { title: 'Usage', subtitle: 'Daily generation counts', render: () => window.AdminUsage.render() },
    'llm-test': { title: 'LLM Test', subtitle: 'Run a test generation through the admin LLM endpoint', render: () => window.AdminLLMTest.render() },
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtDate(value) {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return escapeHtml(value);
    return d.toLocaleString();
  }

  function fmtNumber(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString() : escapeHtml(value == null ? '-' : value);
  }

  function badge(text, kind) {
    return '<span class="badge ' + escapeHtml(kind || '') + '">' + escapeHtml(text) + '</span>';
  }

  function toast(message, type) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => { el.remove(); }, 3500);
  }

  function errorMessage(err, fallback) {
    if (!err) return fallback || 'Unknown error';
    if (err.message) return err.message;
    return fallback || 'Request failed';
  }

  function confirmAction(message) {
    return window.confirm(message);
  }

  // Modal
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');
  let modalOnClose = null;

  function openModal(opts) {
    modalTitle.textContent = opts.title || 'Modal';
    modalBody.innerHTML = opts.body || '';
    modalFooter.innerHTML = '';
    (opts.footer || []).forEach((btn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + (btn.className || '');
      b.textContent = btn.label;
      if (btn.disabled) b.disabled = true;
      b.addEventListener('click', () => btn.onClick && btn.onClick(b));
      modalFooter.appendChild(b);
    });
    modalOnClose = opts.onClose || null;
    modalBackdrop.classList.add('open');
    modalBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modalBackdrop.classList.remove('open');
    modalBackdrop.setAttribute('aria-hidden', 'true');
    if (modalOnClose) modalOnClose();
    modalOnClose = null;
  }

  document.getElementById('modal-close').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => { if (e.target === modalBackdrop) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  function formValue(form, name) {
    const el = form.querySelector('[name="' + name + '"]');
    if (!el) return '';
    if (el.type === 'checkbox') return el.checked;
    return el.value;
  }

  function toInt(value, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }

  function toNum(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }

  function parseJsonField(text, fallback) {
    const t = String(text || '').trim();
    if (!t) return fallback;
    return JSON.parse(t);
  }

  // Router
  let currentSection = 'dashboard';
  async function showSection(name, pushHash) {
    const def = sections[name] ? name : 'dashboard';
    currentSection = def;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.section === def);
    });
    document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
    const el = document.getElementById('section-' + def);
    if (el) el.classList.add('active');
    document.getElementById('page-title').textContent = sections[def].title;
    document.getElementById('page-subtitle').textContent = sections[def].subtitle;
    if (pushHash !== false) window.location.hash = def;
    try {
      await sections[def].render();
    } catch (err) {
      console.error(err);
      toast(errorMessage(err, 'Failed to load section'), 'error');
      if (el) el.innerHTML = '<div class="card"><div class="empty">Failed to load. ' + escapeHtml(errorMessage(err)) + '</div></div>';
    }
  }

  function initTheme() {
    const key = cfg.STORAGE_KEYS.theme;
    const saved = localStorage.getItem(key) || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(key, next);
    });
  }

  function initAuth() {
    if (api.isTokenExpired()) {
      api.clearAuth();
      api.redirectToLogin('session');
      return false;
    }
    const email = localStorage.getItem('smseo_admin_email') || 'Admin';
    document.getElementById('current-user').textContent = email;
    document.getElementById('logout-btn').addEventListener('click', () => {
      api.clearAuth();
      window.location.href = 'login.html';
    });
    return true;
  }

  function initNav() {
    document.querySelectorAll('.nav-item[data-section]').forEach((btn) => {
      btn.addEventListener('click', () => showSection(btn.dataset.section));
    });
    window.addEventListener('hashchange', () => {
      const name = (window.location.hash || '').replace('#', '');
      if (name && sections[name] && name !== currentSection) showSection(name, false);
    });
  }

  function loading(container, message) {
    container.innerHTML = '<div class="card"><div class="empty">' + escapeHtml(message || 'Loading...') + '</div></div>';
  }

  function asArray(value) {
    if (Array.isArray(value)) return value;
    if (value && Array.isArray(value.items)) return value.items;
    if (value && Array.isArray(value.data)) return value.data;
    return [];
  }

  window.AdminApp = {
    showSection,
    refresh: () => showSection(currentSection, false),
    escapeHtml,
    fmtDate,
    fmtNumber,
    badge,
    toast,
    errorMessage,
    confirmAction,
    openModal,
    closeModal,
    formValue,
    toInt,
    toNum,
    parseJsonField,
    loading,
    asArray,
  };

  document.addEventListener('DOMContentLoaded', async () => {
    initTheme();
    if (!initAuth()) return;
    initNav();
    const initial = (window.location.hash || '#dashboard').replace('#', '');
    await showSection(sections[initial] ? initial : 'dashboard', false);
  });
})();