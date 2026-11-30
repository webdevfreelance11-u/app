(function () {
  const api = window.AdminAPI;
  const ui = window.AdminApp;

  function normalize(a) {
    return {
      id: a.id || '',
      title: a.title || '',
      body: a.body || '',
      url: a.url || '',
      priority: a.priority ?? 0,
      active: !!a.active,
      createdAt: a.createdAt || '',
    };
  }

  function formHtml(a) {
    const x = normalize(a || {});
    return '<form id="announcement-form">' +
      '<div class="form-group"><label for="an-title">Title</label><input id="an-title" name="title" value="' + ui.escapeHtml(x.title) + '" required></div>' +
      '<div class="form-group"><label for="an-body">Body</label><textarea id="an-body" name="body">' + ui.escapeHtml(x.body) + '</textarea></div>' +
      '<div class="form-row">' +
        '<div class="form-group"><label for="an-url">URL (optional)</label><input id="an-url" name="url" type="url" value="' + ui.escapeHtml(x.url) + '" placeholder="https://..."></div>' +
        '<div class="form-group"><label for="an-priority">Priority</label><input id="an-priority" name="priority" type="number" value="' + ui.escapeHtml(x.priority) + '"></div>' +
      '</div>' +
      '<div class="form-group"><label class="checkbox-row"><input type="checkbox" name="active"' + (x.active ? ' checked' : '') + '> <span>Active</span></label></div>' +
    '</form>';
  }

  function collect(form) {
    const title = String(ui.formValue(form, 'title')).trim();
    const body = String(ui.formValue(form, 'body')).trim();
    if (!title) throw new Error('Title is required.');
    if (!body) throw new Error('Body is required.');
    const url = String(ui.formValue(form, 'url')).trim();
    if (url) {
      try { new URL(url); } catch (_) { throw new Error('URL must be a valid absolute URL.'); }
    }
    return { title, body, url, priority: ui.toInt(ui.formValue(form, 'priority'), 0), active: !!ui.formValue(form, 'active') };
  }

  function openEditor(item) {
    const isEdit = !!item;
    ui.openModal({
      title: isEdit ? 'Edit announcement' : 'Add announcement',
      body: formHtml(item),
      footer: [
        { label: 'Cancel', onClick: ui.closeModal },
        { label: isEdit ? 'Save changes' : 'Create announcement', className: 'btn-primary', onClick: async (btn) => {
          try {
            const payload = collect(document.getElementById('announcement-form'));
            btn.disabled = true;
            if (isEdit) await api.updateAnnouncement(item.id, payload);
            else await api.createAnnouncement(payload);
            ui.toast(isEdit ? 'Announcement updated.' : 'Announcement created.', 'success');
            ui.closeModal(); render();
          } catch (err) { ui.toast(ui.errorMessage(err), 'error'); btn.disabled = false; }
        } },
      ],
    });
  }

  async function render() {
    const container = document.getElementById('section-announcements');
    ui.loading(container, 'Loading announcements...');
    try {
      const items = ui.asArray(await api.listAnnouncements()).map(normalize);
      container.innerHTML = '<div class="page-header"><div><h2>Announcements</h2><div class="muted">CRUD over <code>/v1/admin/announcements</code>. Active high-priority announcements may appear in <code>/v1/config</code>.</div></div><div class="btn-row"><button class="btn" id="ann-refresh">Refresh</button><button class="btn btn-primary" id="ann-add">Add announcement</button></div></div>' +
        '<div class="card"><div class="table-wrap"><table><thead><tr><th>Title</th><th>Priority</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>' +
        (items.length ? items.map(a => '<tr><td><div>' + ui.escapeHtml(a.title) + '</div><div class="small muted">' + ui.escapeHtml(a.body).slice(0,100) + '</div></td><td>' + ui.escapeHtml(a.priority) + '</td><td>' + (a.active ? ui.badge('active','success') : ui.badge('inactive','warning')) + '</td><td>' + ui.fmtDate(a.createdAt) + '</td><td><div class="btn-row"><button class="btn btn-sm" data-edit="' + ui.escapeHtml(a.id) + '">Edit</button><button class="btn btn-sm btn-danger" data-del="' + ui.escapeHtml(a.id) + '">Delete</button></div></td></tr>').join('') : '<tr><td colspan="5"><div class="empty">No announcements found.</div></td></tr>') +
        '</tbody></table></div></div>';
      document.getElementById('ann-refresh').onclick = render;
      document.getElementById('ann-add').onclick = () => openEditor(null);
      container.querySelectorAll('[data-edit]').forEach(btn => btn.onclick = () => { const a = items.find(x => x.id === btn.dataset.edit); if (a) openEditor(a); });
      container.querySelectorAll('[data-del]').forEach(btn => btn.onclick = async () => {
        if (!ui.confirmAction('Delete this announcement?')) return;
        try { await api.deleteAnnouncement(btn.dataset.del); ui.toast('Announcement deleted.', 'success'); render(); }
        catch (err) { ui.toast(ui.errorMessage(err), 'error'); }
      });
    } catch (err) {
      container.innerHTML = '<div class="card"><div class="empty">Failed to load announcements: ' + ui.escapeHtml(ui.errorMessage(err)) + '</div></div>';
    }
  }

  window.AdminAnnouncements = { render };
})();