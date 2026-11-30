(function () {
  const api = window.AdminAPI;
  const ui = window.AdminApp;

  function normalize(p) {
    return {
      id: p.id || '',
      platformId: p.platformId || '',
      systemPrompt: p.systemPrompt || '',
      userTemplate: p.userTemplate || '',
      model: p.model || '',
      temperature: p.temperature ?? 0.7,
      maxTokens: p.maxTokens ?? 1024,
      active: !!p.active,
    };
  }

  function formHtml(p, platforms) {
    const x = normalize(p || {});
    const platformOptions = (platforms || []).map(pl => {
      const id = pl.id || pl;
      const name = pl.name || id;
      return '<option value="' + ui.escapeHtml(id) + '"' + (id === x.platformId ? ' selected' : '') + '>' + ui.escapeHtml(name + ' (' + id + ')') + '</option>';
    }).join('');
    return '<form id="prompt-form">' +
      '<div class="form-row">' +
        '<div class="form-group"><label for="pr-platformId">Platform</label><select id="pr-platformId" name="platformId"><option value="">Select platform</option>' + platformOptions + '</select></div>' +
        '<div class="form-group"><label for="pr-model">Model</label><input id="pr-model" name="model" value="' + ui.escapeHtml(x.model) + '" placeholder="claude-..."></div>' +
      '</div>' +
      '<div class="form-row">' +
        '<div class="form-group"><label for="pr-temperature">Temperature</label><input id="pr-temperature" name="temperature" type="number" step="0.1" min="0" max="2" value="' + ui.escapeHtml(x.temperature) + '"></div>' +
        '<div class="form-group"><label for="pr-maxTokens">Max tokens</label><input id="pr-maxTokens" name="maxTokens" type="number" min="1" value="' + ui.escapeHtml(x.maxTokens) + '"></div>' +
      '</div>' +
      '<div class="form-group"><label class="checkbox-row"><input type="checkbox" name="active"' + (x.active ? ' checked' : '') + '> <span>Active</span></label></div>' +
      '<div class="form-group"><label for="pr-systemPrompt">System prompt</label><textarea id="pr-systemPrompt" name="systemPrompt" style="min-height:140px;">' + ui.escapeHtml(x.systemPrompt) + '</textarea></div>' +
      '<div class="form-group"><label for="pr-userTemplate">User template</label><textarea id="pr-userTemplate" name="userTemplate" style="min-height:140px;">' + ui.escapeHtml(x.userTemplate) + '</textarea><div class="help">Use placeholders expected by the backend template engine (e.g. topic, platform, tone). Keep consistent with server implementation.</div></div>' +
    '</form>';
  }

  function collect(form) {
    const platformId = String(ui.formValue(form, 'platformId')).trim();
    const systemPrompt = String(ui.formValue(form, 'systemPrompt')).trim();
    const userTemplate = String(ui.formValue(form, 'userTemplate')).trim();
    if (!platformId) throw new Error('Platform is required.');
    if (!systemPrompt) throw new Error('System prompt is required.');
    if (!userTemplate) throw new Error('User template is required.');
    const temperature = ui.toNum(ui.formValue(form, 'temperature'), 0.7);
    if (temperature < 0 || temperature > 2) throw new Error('Temperature must be between 0 and 2.');
    const maxTokens = ui.toInt(ui.formValue(form, 'maxTokens'), 1024);
    if (maxTokens < 64) throw new Error('Max tokens must be at least 64.');
    return {
      platformId,
      systemPrompt,
      userTemplate,
      // An empty model field means "use the server default".
      model: String(ui.formValue(form, 'model')).trim() || null,
      temperature,
      maxTokens,
      active: !!ui.formValue(form, 'active'),
    };
  }

  async function openEditor(prompt) {
    let platforms = [];
    try { platforms = ui.asArray(await api.listPlatforms()); } catch (_) {}
    const isEdit = !!prompt;
    ui.openModal({
      title: isEdit ? 'Edit prompt' : 'Add prompt',
      body: formHtml(prompt, platforms),
      footer: [
        { label: 'Cancel', onClick: ui.closeModal },
        { label: isEdit ? 'Save changes' : 'Create prompt', className: 'btn-primary', onClick: async (btn) => {
          try {
            const payload = collect(document.getElementById('prompt-form'));
            btn.disabled = true;
            if (isEdit) await api.updatePrompt(prompt.id, payload);
            else await api.createPrompt(payload);
            ui.toast(isEdit ? 'Prompt updated.' : 'Prompt created.', 'success');
            ui.closeModal();
            render();
          } catch (err) { ui.toast(ui.errorMessage(err), 'error'); btn.disabled = false; }
        } },
      ],
    });
  }

  async function render() {
    const container = document.getElementById('section-prompts');
    ui.loading(container, 'Loading prompts...');
    try {
      const res = await api.listPrompts();
      const items = ui.asArray(res).map(normalize);
      container.innerHTML = '<div class="page-header"><div><h2>Prompt templates</h2><div class="muted">CRUD over <code>/v1/admin/prompts</code>.</div></div><div class="btn-row"><button class="btn" id="prompts-refresh">Refresh</button><button class="btn btn-primary" id="prompts-add">Add prompt</button></div></div>' +
        '<div class="card"><div class="table-wrap"><table><thead><tr><th>Platform</th><th>Model</th><th>Temp</th><th>Max tokens</th><th>Active</th><th>Actions</th></tr></thead><tbody>' +
        (items.length ? items.map(p => '<tr><td><code>' + ui.escapeHtml(p.platformId) + '</code><div class="small muted">' + ui.escapeHtml((p.id || '').slice(0,8)) + '</div></td><td>' + ui.escapeHtml(p.model || '-') + '</td><td>' + ui.escapeHtml(p.temperature) + '</td><td>' + ui.escapeHtml(p.maxTokens) + '</td><td>' + (p.active ? ui.badge('active','success') : ui.badge('inactive','warning')) + '</td><td><div class="btn-row"><button class="btn btn-sm" data-edit="' + ui.escapeHtml(p.id) + '">Edit</button><button class="btn btn-sm btn-danger" data-del="' + ui.escapeHtml(p.id) + '">Delete</button></div></td></tr>').join('') : '<tr><td colspan="6"><div class="empty">No prompts found.</div></td></tr>') +
        '</tbody></table></div></div>';
      document.getElementById('prompts-refresh').onclick = render;
      document.getElementById('prompts-add').onclick = () => openEditor(null);
      container.querySelectorAll('[data-edit]').forEach(btn => btn.onclick = () => { const p = items.find(x => x.id === btn.dataset.edit); if (p) openEditor(p); });
      container.querySelectorAll('[data-del]').forEach(btn => btn.onclick = async () => {
        if (!ui.confirmAction('Delete this prompt template?')) return;
        try { await api.deletePrompt(btn.dataset.del); ui.toast('Prompt deleted.', 'success'); render(); }
        catch (err) { ui.toast(ui.errorMessage(err), 'error'); }
      });
    } catch (err) {
      container.innerHTML = '<div class="card"><div class="empty">Failed to load prompts: ' + ui.escapeHtml(ui.errorMessage(err)) + '</div></div>';
    }
  }

  window.AdminPrompts = { render };
})();