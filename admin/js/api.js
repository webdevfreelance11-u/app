// Small fetch wrapper for the Social Media SEO admin API.
// Handles Bearer token auth, JSON parsing, and CONTRACT.md error envelopes.
(function () {
  const { STORAGE_KEYS, getApiBaseUrl } = window.ADMIN_CONFIG;

  function getToken() {
    return window.localStorage.getItem(STORAGE_KEYS.token) || '';
  }

  function getTokenExpiry() {
    const raw = window.localStorage.getItem(STORAGE_KEYS.tokenExpiresAt);
    const ts = raw ? Number(raw) : 0;
    return Number.isFinite(ts) ? ts : 0;
  }

  function setAuth(token, expiresInSeconds) {
    window.localStorage.setItem(STORAGE_KEYS.token, token || '');
    if (expiresInSeconds) {
      const expiresAt = Date.now() + Number(expiresInSeconds) * 1000;
      window.localStorage.setItem(STORAGE_KEYS.tokenExpiresAt, String(expiresAt));
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.tokenExpiresAt);
    }
  }

  function clearAuth() {
    window.localStorage.removeItem(STORAGE_KEYS.token);
    window.localStorage.removeItem(STORAGE_KEYS.tokenExpiresAt);
  }

  function isTokenExpired() {
    const token = getToken();
    if (!token) return true;
    const expiresAt = getTokenExpiry();
    return expiresAt > 0 && Date.now() >= expiresAt;
  }

  function redirectToLogin(reason) {
    const path = window.location.pathname;
    if (path.endsWith('login.html')) return;
    const url = new URL('login.html', window.location.href);
    if (reason) url.searchParams.set('reason', reason);
    window.location.href = url.toString();
  }

  async function parseResponse(response) {
    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const body = isJson ? await response.json().catch(() => null) : await response.text().catch(() => '');
    return { body, isJson };
  }

  function normalizeError(response, parsed) {
    const body = parsed.body;
    if (body && typeof body === 'object' && body.error) {
      return {
        status: response.status,
        code: body.error.code || 'SERVER_ERROR',
        message: body.error.message || 'Request failed',
        details: body.error.details || {},
        raw: body,
      };
    }
    const message = typeof body === 'string' && body ? body : `Request failed (${response.status})`;
    return {
      status: response.status,
      code: response.status === 401 ? 'UNAUTHORIZED' : response.status === 403 ? 'FORBIDDEN' : 'SERVER_ERROR',
      message,
      details: {},
      raw: body,
    };
  }

  async function request(path, options) {
    const opts = options || {};
    const base = getApiBaseUrl();
    const url = path.startsWith('http') ? path : base + (path.startsWith('/') ? path : '/' + path);
    const headers = new Headers(opts.headers || {});

    if (opts.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (!opts.skipAuth) {
      const token = getToken();
      if (token) headers.set('Authorization', 'Bearer ' + token);
    }

    let response;
    try {
      response = await fetch(url, {
        ...opts,
        headers,
      });
    } catch (err) {
      throw {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Network error. Check that the backend is running and CORS allows this origin.',
        details: { cause: String(err) },
      };
    }

    if (response.status === 204) return null;
    const parsed = await parseResponse(response);

    if (!response.ok) {
      const error = normalizeError(response, parsed);
      if (!opts.skipAuthRedirect && (error.code === 'UNAUTHORIZED' || error.code === 'FORBIDDEN' || response.status === 401)) {
        clearAuth();
        redirectToLogin('session');
      }
      throw error;
    }

    return parsed.body;
  }

  const api = {
    request,
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    post: (path, body, options) => request(path, { ...options, method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
    put: (path, body, options) => request(path, { ...options, method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
    del: (path, options) => request(path, { ...options, method: 'DELETE' }),

    login: (email, password) => request('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
      skipAuthRedirect: true,
    }),

    overview: () => request('/admin/overview'),
    listPlatforms: () => request('/admin/platforms'),
    createPlatform: (data) => api.post('/admin/platforms', data),
    updatePlatform: (id, data) => api.put('/admin/platforms/' + encodeURIComponent(id), data),
    deletePlatform: (id) => api.del('/admin/platforms/' + encodeURIComponent(id)),

    listPrompts: () => request('/admin/prompts'),
    createPrompt: (data) => api.post('/admin/prompts', data),
    updatePrompt: (id, data) => api.put('/admin/prompts/' + encodeURIComponent(id), data),
    deletePrompt: (id) => api.del('/admin/prompts/' + encodeURIComponent(id)),

    getAds: () => request('/admin/ads'),
    updateAds: (data) => api.put('/admin/ads', data),

    listAnnouncements: () => request('/admin/announcements'),
    createAnnouncement: (data) => api.post('/admin/announcements', data),
    updateAnnouncement: (id, data) => api.put('/admin/announcements/' + encodeURIComponent(id), data),
    deleteAnnouncement: (id) => api.del('/admin/announcements/' + encodeURIComponent(id)),

    listUsers: (search) => request('/admin/users' + (search ? '?search=' + encodeURIComponent(search) : '')),
    usage: (days) => request('/admin/usage?days=' + encodeURIComponent(days || 30)),
    llmTest: (data) => api.post('/admin/llm/test', data),

    getToken,
    getTokenExpiry,
    setAuth,
    clearAuth,
    isTokenExpired,
    redirectToLogin,
  };

  window.AdminAPI = api;
})();
