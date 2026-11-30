(function () {
  const api = window.AdminAPI;
  const ui = window.AdminApp;

  async function loadPlatforms() {
    try { return ui.asArray(await api.listPlatforms()); } catch (_) { return []; }
  }

  async function render() {
    const container = document.getElementById('section-llm-test');
    ui.loading(container, 'Loading LLM test...');
    const platforms = await loadPlatforms();
    const options = platforms.map(p => '<option value="' + ui.escapeHtml(p.id) + '">' + ui.escapeHtml((p.name || p.id) + ' (' + p.id + ')') + '</option>').join('');
    container.innerHTML = '<div class="page-header"><div><h2>LLM test</h2><div class="muted">POST <code>/v1/admin/llm/test</code> with <code>{ platformId, topic }</code>.</div></div></div>' +
      '<div class="grid two">' +
        '<div class="card"><h3>Test input</h3><form id="llm-form">' +
          '<div class="form-group"><label for="llm-platformId">Platform</label><select id="llm-platformId" name="platformId" required><option value="">Select platform</option>' + options + '</select></div>' +
          '<div class="form-group"><label for="llm-topic">Topic</label><input id="llm-topic" name="topic" placeholder="e.g. Beginner Python course" required></div>' +
          '<div class="btn-row"><button class="btn btn-primary" type="submit" id="llm-run">Run test</button></div>' +
        '</form></div>' +
        '<div class="card"><h3>Result</h3><div id="llm-result" class="muted">Run a test to see output.</div></div>' +
      '</div>';

    document.getElementById('llm-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('llm-run');
      const result = document.getElementById('llm-result');
      const platformId = String(ui.formValue(e.target, 'platformId')).trim();
      const topic = String(ui.formValue(e.target, 'topic')).trim();
      if (!platformId || !topic) { ui.toast('Platform and topic are required.', 'error'); return; }
      btn.disabled = true; btn.textContent = 'Running...';
      result.innerHTML = '<div class="muted">Calling admin LLM test endpoint...</div>';
      try {
        const res = await api.llmTest({ platformId, topic });
        const ok = res && res.ok;
        result.innerHTML = '<div style="margin-bottom:0.75rem;">' + (ok ? ui.badge('ok','success') : ui.badge('error','danger')) + '</div>' +
          (res && res.error ? '<div class="toast error" style="position:static;width:auto;margin-bottom:0.75rem;">' + ui.escapeHtml(res.error) + '</div>' : '') +
          '<pre class="code">' + ui.escapeHtml(JSON.stringify(res && res.preview !== undefined ? res.preview : res, null, 2)) + '</pre>';
        if (ok) ui.toast('LLM test completed.', 'success'); else ui.toast('LLM test returned an error.', 'warning');
      } catch (err) {
        result.innerHTML = '<div class="toast error" style="position:static;width:auto;">' + ui.escapeHtml(ui.errorMessage(err)) + '</div>';
        ui.toast(ui.errorMessage(err), 'error');
      } finally {
        btn.disabled = false; btn.textContent = 'Run test';
      }
    });
  }

  window.AdminLLMTest = { render };
})();