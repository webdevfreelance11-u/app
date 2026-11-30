// Runtime-configurable admin settings.
// Served as a static file, so keep this plain JS with no build step.
(function () {
  const STORAGE_KEYS = {
    apiBaseUrl: 'smseo_admin_api_base_url',
    token: 'smseo_admin_token',
    tokenExpiresAt: 'smseo_admin_token_expires_at',
    theme: 'smseo_admin_theme',
  };

  const DEFAULT_API_BASE_URL = 'http://localhost:4000/v1';

  function getApiBaseUrl() {
    const stored = window.localStorage.getItem(STORAGE_KEYS.apiBaseUrl);
    return (stored || DEFAULT_API_BASE_URL).replace(/\/$/, '');
  }

  function setApiBaseUrl(value) {
    const normalized = String(value || '').trim().replace(/\/$/, '');
    window.localStorage.setItem(STORAGE_KEYS.apiBaseUrl, normalized || DEFAULT_API_BASE_URL);
  }

  window.ADMIN_CONFIG = {
    DEFAULT_API_BASE_URL,
    STORAGE_KEYS,
    getApiBaseUrl,
    setApiBaseUrl,
  };
})();
