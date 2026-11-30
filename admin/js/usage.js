(function () {
  const api = window.AdminAPI;
  const ui = window.AdminApp;
  let days = 30;

  function renderChart(items) {
    const rows = ui.asArray(items);
    if (!rows.length) return '<div class="empty">No usage data.</div>';
    const max = Math.max(1, ...rows.map(r => Number(r.count ?? r.generations ?? r.total ?? 0)));
    return '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Generations</th><th style="width:50%;">Volume</th></tr></thead><tbody>' +
      rows.map(r => {
        const count = Number(r.count ?? r.generations ?? r.total ?? 0);
        const pct = Math.round((count / max) * 100);
        return '<tr><td>' + ui.escapeHtml(r.date || r.day || '-') + '</td><td>' + ui.fmtNumber(count) + '</td><td><div style="background:var(--bg-muted);border-radius:999px;overflow:hidden;"><div style="width:' + pct + '%;background:var(--primary);height:10px;"></div></div></td></tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  async function render() {
    const container = document.getElementById('section-usage');
    ui.loading(container, 'Loading usage...');
    try {
      const res = await api.usage(days);
      const items = ui.asArray(res);
      const total = items.reduce((s, r) => s + Number(r.count ?? r.generations ?? r.total ?? 0), 0);
      container.innerHTML = '<div class="page-header"><div><h2>Usage</h2><div class="muted">Daily generation counts from <code>/v1/admin/usage</code>.</div></div><div class="btn-row"><select id="usage-days" style="padding:0.55rem 0.75rem;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);"><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select><button class="btn" id="usage-refresh">Refresh</button></div></div>' +
        '<div class="grid stats"><div class="card stat"><div class="stat-label">Window total</div><div class="stat-value">' + ui.fmtNumber(total) + '</div><div class="stat-detail">Last ' + ui.escapeHtml(days) + ' days</div></div><div class="card stat"><div class="stat-label">Days reported</div><div class="stat-value">' + ui.fmtNumber(items.length) + '</div></div></div>' +
        '<div class="card"><h3>Daily generations</h3>' + renderChart(items) + '</div>';
      const sel = document.getElementById('usage-days');
      sel.value = String(days);
      sel.onchange = () => { days = ui.toInt(sel.value, 30); render(); };
      document.getElementById('usage-refresh').onclick = render;
    } catch (err) {
      container.innerHTML = '<div class="card"><div class="empty">Failed to load usage: ' + ui.escapeHtml(ui.errorMessage(err)) + '</div></div>';
    }
  }

  window.AdminUsage = { render };
})();