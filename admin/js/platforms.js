(function () {
  const api = window.AdminAPI;
  const ui = window.AdminApp;

  function normalize(p) {
    const limits = p.limits || {};
    return {
      id: p.id || '',
      name: p.name || '',
      icon: p.icon || '',
      tagStyle: p.tagStyle || 'hash',
      defaultTagCount: p.defaultTagCount ?? 0,
      limits: {
        title: limits.title ?? 0,
        description: limits.description ?? 0,
        tagsCount: limits.tagsCount ?? 0,
        tagsChars: limits.tagsChars ?? 0,
        hashtagsMin: limits.hashtagsMin ?? 0,
        hashtagsMax: limits.hashtagsMax ?? 0,
      },
      promptGuidance: p.promptGuidance || '',
      bestPractices: Array.isArray(p.bestPractices) ? p.bestPractices : [],
      bannedExamples: Array.isArray(p.bannedExamples) ? p.bannedExamples : [],
    };
  }

  function formHtml(p) {
    const x = normalize(p || {});
    return '<form id="platform-form">' +
      '<div class="form-row">' +
        field('id', 'Platform ID', x.id, 'text', 'youtube', !p ? '' : 'readonly') +
        field('name', 'Name', x.name) +
      '</div>' +
      '<div class="form-row">' +
        field('icon', 'Icon key', x.icon, 'text', 'youtube') +
        selectField('tagStyle', 'Tag style', x.tagStyle, [['comma','comma'],['hash','hash'],['inline','inline']]) +
        field('defaultTagCount', 'Default tag count', x.defaultTagCount, 'number') +
      '</div>' +
      '<div class="form-row">' +
        field('limit_title', 'Title limit', x.limits.title, 'number') +
        field('limit_description', 'Description limit', x.limits.description, 'number') +
        field('limit_tagsCount', 'Tags count', x.limits.tagsCount, 'number') +
      '</div>' +
      '<div class="form-row">' +
        field('limit_tagsChars', 'Tags chars', x.limits.tagsChars, 'number') +
        field('limit_hashtagsMin', 'Hashtags min', x.limits.hashtagsMin, 'number') +
        field('limit_hashtagsMax', 'Hashtags max', x.limits.hashtagsMax, 'number') +
      '</div>' +
      textareaField('promptGuidance', 'Prompt guidance', x.promptGuidance) +
      textareaField('bestPractices', 'Best practices (one per line)', x.bestPractices.join('\n')) +
      textareaField('bannedExamples', 'Banned examples (one per line)', x.bannedExamples.join('\n')) +
    '</form>';
  }

  function field(name, label, value, type, placeholder, extra) {
    return '<div class="form-group"><label for="pf-' + name + '">' + ui.escapeHtml(label) + '</label><input id="pf-' + name + '" name="' + name + '" type="' + (type||'text') + '" value="' + ui.escapeHtml(value) + '" placeholder="' + ui.escapeHtml(placeholder||'') + '" ' + (extra||'') + '></div>';
  }
  function selectField(name, label, value, options) {
    return '<div class="form-group"><label for="pf-' + name + '">' + ui.escapeHtml(label) + '</label><select id="pf-' + name + '" name="' + name + '">' + options.map(o => '<option value="' + ui.escapeHtml(o[0]) + '"' + (o[0]===value?' selected':'') + '>' + ui.escapeHtml(o[1]) + '</option>').join('') + '</select></div>';
  }
  function textareaField(name, label, value) {
    return '<div class="form-group"><label for="pf-' + name + '">' + ui.escapeHtml(label) + '</label><textarea id="pf-' + name + '" name="' + name + '">' + ui.escapeHtml(value) + '</textarea></div>';
  }

  function linesToArray(text) {
    return String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  }

  function collect(form, isEdit) {
    const get = (n) => ui.formValue(form, n);
    const id = String(get('id')).trim().toLowerCase();
    const name = String(get('name')).trim();
    if (!id) throw new Error('Platform ID is required.');
    if (!name) throw new Error('Name is required.');
    const hashtagsMin = ui.toInt(get('limit_hashtagsMin'));
    const hashtagsMax = ui.toInt(get('limit_hashtagsMax'));
    if (hashtagsMax < hashtagsMin) throw new Error('Hashtags max must be >= hashtags min.');
    return {
      // The admin API calls the stable slug "platformId"; the UI calls it "id".
      platformId: id,
      name,
      icon: String(get('icon')).trim() || id,
      tagStyle: String(get('tagStyle')).trim() || 'hash',
      defaultTagCount: ui.toInt(get('defaultTagCount')),
      limits: {
        title: ui.toInt(get('limit_title')),
        description: ui.toInt(get('limit_description')),
        tagsCount: ui.toInt(get('limit_tagsCount')),
        tagsChars: ui.toInt(get('limit_tagsChars')),
        hashtagsMin,
        hashtagsMax,
      },
      promptGuidance: String(get('promptGuidance')).trim(),
      bestPractices: linesToArray(get('bestPractices')),
      bannedExamples: linesToArray(get('bannedExamples')),
    };
  }

  function openEditor(platform) {
    const isEdit = !!platform;
    ui.openModal({
      title: isEdit ? 'Edit platform: ' + platform.id : 'Add platform',
      body: formHtml(platform),
      footer: [
        { label: 'Cancel', onClick: ui.closeModal },
        { label: isEdit ? 'Save changes' : 'Create platform', className: 'btn-primary', onClick: async (btn) => {
          const form = document.getElementById('platform-form');
          try {
            const payload = collect(form, isEdit);
            btn.disabled = true;
            if (isEdit) await api.updatePlatform(platform.id, payload);
            else await api.createPlatform(payload);
            ui.toast(isEdit ? 'Platform updated.' : 'Platform created.', 'success');
            ui.closeModal();
            render();
          } catch (err) {
            ui.toast(ui.errorMessage(err), 'error');
            btn.disabled = false;
          }
        } },
      ],
    });
  }

  async function render() {
    const container = document.getElementById('section-platforms');
    ui.loading(container, 'Loading platforms...');
    try {
      const res = await api.listPlatforms();
      const items = ui.asArray(res).map(normalize);
      container.innerHTML = '<div class="page-header"><div><h2>Platform rules</h2><div class="muted">CRUD over <code>/v1/admin/platforms</code>. These shape generation limits and config.</div></div><div class="btn-row"><button class="btn" id="platforms-refresh">Refresh</button><button class="btn btn-primary" id="platforms-add">Add platform</button></div></div>' +
        '<div class="card"><div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Tag style</th><th>Limits</th><th>Hashtags</th><th>Actions</th></tr></thead><tbody>' +
        (items.length ? items.map(p => '<tr><td><code>' + ui.escapeHtml(p.id) + '</code></td><td>' + ui.escapeHtml(p.name) + '</td><td>' + ui.badge(p.tagStyle,'info') + '</td><td class="small muted">title ' + p.limits.title + ', desc ' + p.limits.description + ', tags ' + p.limits.tagsCount + '/' + p.limits.tagsChars + '</td><td>' + p.limits.hashtagsMin + '-' + p.limits.hashtagsMax + '</td><td><div class="btn-row"><button class="btn btn-sm" data-edit="' + ui.escapeHtml(p.id) + '">Edit</button><button class="btn btn-sm btn-danger" data-del="' + ui.escapeHtml(p.id) + '">Delete</button></div></td></tr>').join('') : '<tr><td colspan="6"><div class="empty">No platforms found.</div></td></tr>') +
        '</tbody></table></div></div>';

      document.getElementById('platforms-refresh').onclick = render;
      document.getElementById('platforms-add').onclick = () => openEditor(null);
      container.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => {
        const p = items.find(x => x.id === btn.dataset.edit);
        if (p) openEditor(p);
      }));
      container.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', async () => {
        const id = btn.dataset.del;
        if (!ui.confirmAction('Delete platform "' + id + '"? This may affect generation behavior.')) return;
        try { await api.deletePlatform(id); ui.toast('Platform deleted.', 'success'); render(); }
        catch (err) { ui.toast(ui.errorMessage(err), 'error'); }
      }));
    } catch (err) {
      container.innerHTML = '<div class="card"><div class="empty">Failed to load platforms: ' + ui.escapeHtml(ui.errorMessage(err)) + '</div></div>';
    }
  }

  window.AdminPlatforms = { render };
})();