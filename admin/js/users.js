(function () {
  const api = window.AdminAPI;
  const ui = window.AdminApp;
  let lastSearch = '';

  async function render() {
    const container = document.getElementById('section-users');
    ui.loading(container, 'Loading users...');
    try {
      const res = await api.listUsers(lastSearch);
      const items = ui.asArray(res);
      container.innerHTML = '<div class="page-header"><div><h2>Users</h2><div class="muted">Read-only user list from <code>/v1/admin/users</code>.</div></div><div class="btn-row"><input id="users-search" type="search" placeholder="Search email/name" value="' + ui.escapeHtml(lastSearch) + '" style="padding:0.55rem 0.75rem;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);"><button class="btn" id="users-search-btn">Search</button><button class="btn" id="users-refresh">Refresh</button></div></div>' +
        '<div class="card"><div class="table-wrap"><table><thead><tr><th>User</th><th>Provider</th><th>Entitlement</th><th>Usage</th><th>Created</th></tr></thead><tbody>' +
        (items.length ? items.map(u => {
          const ent = u.entitlement || {};
          const usage = u.usageCount ?? u.generations ?? u.usage ?? '-';
          return '<tr><td><div>' + ui.escapeHtml(u.displayName || '-') + '</div><div class="small muted">' + ui.escapeHtml(u.email || u.id || '') + '</div></td><td>' + ui.escapeHtml(u.provider || '-') + '</td><td>' + (ent.active ? ui.badge(ent.plan || 'active','success') : ui.badge('none','warning')) + '<div class="small muted">' + ui.escapeHtml(ent.source || '') + '</div></td><td>' + ui.escapeHtml(String(usage)) + '</td><td>' + ui.fmtDate(u.createdAt) + '</td></tr>';
        }).join('') : '<tr><td colspan="5"><div class="empty">No users found.</div></td></tr>') +
        '</tbody></table></div></div>';

      const runSearch = () => { lastSearch = document.getElementById('users-search').value.trim(); render(); };
      document.getElementById('users-search-btn').onclick = runSearch;
      document.getElementById('users-refresh').onclick = render;
      document.getElementById('users-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });
    } catch (err) {
      container.innerHTML = '<div class="card"><div class="empty">Failed to load users: ' + ui.escapeHtml(ui.errorMessage(err)) + '</div></div>';
    }
  }

  window.AdminUsers = { render };
})();