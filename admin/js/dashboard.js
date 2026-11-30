(function () {
  const api = window.AdminAPI;
  const ui = window.AdminApp;

  function statCard(label, value, detail) {
    return '<div class="card stat"><div class="stat-label">' + ui.escapeHtml(label) + '</div><div class="stat-value">' + ui.escapeHtml(value) + '</div>' + (detail ? '<div class="stat-detail">' + ui.escapeHtml(detail) + '</div>' : '') + '</div>';
  }

  function renderRecentUsage(items) {
    const rows = ui.asArray(items);
    if (!rows.length) return '<div class="empty">No recent usage data.</div>';
    return '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Generations</th><th>Users/Devices</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><td>' + ui.escapeHtml(r.date || r.day || '-') + '</td><td>' + ui.fmtNumber(r.count ?? r.generations ?? r.total ?? 0) + '</td><td>' + ui.escapeHtml(r.users ?? r.devices ?? r.uniqueUsers ?? '-') + '</td></tr>').join('') +
      '</tbody></table></div>';
  }

  function renderRecentUsers(items) {
    const rows = ui.asArray(items);
    if (!rows.length) return '<div class="empty">No recent users.</div>';
    return '<div class="table-wrap"><table><thead><tr><th>User</th><th>Provider</th><th>Created</th></tr></thead><tbody>' +
      rows.map((u) => '<tr><td><div>' + ui.escapeHtml(u.displayName || u.email || u.id || 'Unknown') + '</div><div class="small muted">' + ui.escapeHtml(u.email || '') + '</div></td><td>' + ui.escapeHtml(u.provider || '-') + '</td><td>' + ui.fmtDate(u.createdAt) + '</td></tr>').join('') +
      '</tbody></table></div>';
  }

  async function render() {
    const container = document.getElementById('section-dashboard');
    ui.loading(container, 'Loading dashboard...');
    try {
      const data = await api.overview();
      const d = data || {};
      const counts = d.counts || d;
      const recentUsage = d.recentUsage || d.usage || [];
      const recentUsers = d.recentUsers || d.users || [];

      container.innerHTML = '' +
        '<div class="page-header"><div><h2>Overview</h2><div class="muted">Live metrics from <code>/v1/admin/overview</code>.</div></div><button class="btn" id="dashboard-refresh">Refresh</button></div>' +
        '<div class="grid stats">' +
          statCard('Users', ui.fmtNumber(counts.users ?? counts.totalUsers ?? 0), 'Total accounts') +
          statCard('Generations', ui.fmtNumber(counts.generations ?? counts.totalGenerations ?? 0), 'All time') +
          statCard('Premium', ui.fmtNumber(counts.premium ?? counts.activeEntitlements ?? 0), 'Active entitlements') +
          statCard('Today', ui.fmtNumber(counts.today ?? counts.generationsToday ?? 0), 'Generations today') +
        '</div>' +
        '<div class="grid two">' +
          '<div class="card"><h3>Recent usage</h3>' + renderRecentUsage(recentUsage) + '</div>' +
          '<div class="card"><h3>Recent users</h3>' + renderRecentUsers(recentUsers) + '</div>' +
        '</div>';

      document.getElementById('dashboard-refresh').addEventListener('click', render);
    } catch (err) {
      container.innerHTML = '<div class="card"><div class="empty">Failed to load overview: ' + ui.escapeHtml(ui.errorMessage(err)) + '</div></div>';
    }
  }

  window.AdminDashboard = { render };
})();