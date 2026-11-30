(function () {
  const api = window.AdminAPI;
  const ui = window.AdminApp;

  function formHtml(a) {
    const x = a || {};
    return '<form id="ads-form">' +
      '<div class="form-group"><label class="checkbox-row"><input type="checkbox" name="enabled"' + (x.enabled ? ' checked' : '') + '> <span>Ads enabled</span></label></div>' +
      '<div class="form-row">' +
        fg('provider','Provider', x.provider || 'admob') +
        fg('interstitialEveryNGenerations','Interstitial every N generations', x.interstitialEveryNGenerations ?? 3, 'number') +
      '</div>' +
      '<div class="form-row">' +
        fg('bannerAndroid','Banner Android', x.bannerAndroid || '') +
        fg('bannerIos','Banner iOS', x.bannerIos || '') +
      '</div>' +
      '<div class="form-row">' +
        fg('interstitialAndroid','Interstitial Android', x.interstitialAndroid || '') +
        fg('interstitialIos','Interstitial iOS', x.interstitialIos || '') +
      '</div>' +
      '<div class="form-row">' +
        fg('guestDaily','Guest generations/day', (x.dailyLimits || {}).guestDaily ?? 8, 'number') +
        fg('freeDaily','Free account generations/day', (x.dailyLimits || {}).freeDaily ?? 25, 'number') +
        fg('premiumDaily','Premium generations/day', (x.dailyLimits || {}).premiumDaily ?? 500, 'number') +
      '</div>' +
      '<div class="form-row">' +
        fg('minAndroid','Minimum Android version code', (x.minAppVersion || {}).android ?? 1, 'number') +
        fg('minIos','Minimum iOS build number', (x.minAppVersion || {}).ios ?? 1, 'number') +
      '</div>' +
      '<div class="form-group"><label for="ads-customBannedTags">Additional banned tags (one per line)</label><textarea id="ads-customBannedTags" name="customBannedTags">' + ui.escapeHtml((x.customBannedTags || []).join('\n')) + '</textarea><div class="help">Added on top of <code>shared/banned-hashtags.json</code>.</div></div>' +
      '<div class="help">Ad unit IDs and limits are served by <code>GET /v1/config</code>. Use AdMob test IDs during development.</div>' +
    '</form>';
  }
  function fg(name, label, value, type) {
    return '<div class="form-group"><label for="ads-' + name + '">' + ui.escapeHtml(label) + '</label><input id="ads-' + name + '" name="' + name + '" type="' + (type||'text') + '" value="' + ui.escapeHtml(value) + '"></div>';
  }

  async function render() {
    const container = document.getElementById('section-ads');
    ui.loading(container, 'Loading ads config...');
    try {
      const ads = await api.getAds();
      container.innerHTML = '<div class="page-header"><div><h2>Ads configuration</h2><div class="muted">GET/PUT <code>/v1/admin/ads</code>.</div></div><div class="btn-row"><button class="btn" id="ads-refresh">Refresh</button></div></div>' +
        '<div class="card">' + formHtml(ads || {}) + '<div class="btn-row" style="margin-top:1rem;"><button class="btn btn-primary" id="ads-save">Save ads config</button></div></div>';
      document.getElementById('ads-refresh').onclick = render;
      document.getElementById('ads-save').onclick = async (e) => {
        const btn = e.target;
        const form = document.getElementById('ads-form');
        const every = ui.toInt(ui.formValue(form, 'interstitialEveryNGenerations'), 3);
        if (every < 1) { ui.toast('Interstitial frequency must be at least 1.', 'error'); return; }
        const payload = {
          enabled: !!ui.formValue(form, 'enabled'),
          provider: String(ui.formValue(form, 'provider')).trim() || 'admob',
          bannerAndroid: String(ui.formValue(form, 'bannerAndroid')).trim(),
          bannerIos: String(ui.formValue(form, 'bannerIos')).trim(),
          interstitialAndroid: String(ui.formValue(form, 'interstitialAndroid')).trim(),
          interstitialIos: String(ui.formValue(form, 'interstitialIos')).trim(),
          interstitialEveryNGenerations: every,
          dailyLimits: {
            guestDaily: ui.toInt(ui.formValue(form, 'guestDaily'), 8),
            freeDaily: ui.toInt(ui.formValue(form, 'freeDaily'), 25),
            premiumDaily: ui.toInt(ui.formValue(form, 'premiumDaily'), 500),
          },
          minAppVersion: {
            android: ui.toInt(ui.formValue(form, 'minAndroid'), 1),
            ios: ui.toInt(ui.formValue(form, 'minIos'), 1),
          },
          customBannedTags: String(ui.formValue(form, 'customBannedTags') || '')
            .split(/\r?\n/).map((tag) => tag.trim()).filter(Boolean),
        };
        btn.disabled = true;
        try { await api.updateAds(payload); ui.toast('Ads config saved.', 'success'); }
        catch (err) { ui.toast(ui.errorMessage(err), 'error'); }
        finally { btn.disabled = false; }
      };
    } catch (err) {
      container.innerHTML = '<div class="card"><div class="empty">Failed to load ads config: ' + ui.escapeHtml(ui.errorMessage(err)) + '</div></div>';
    }
  }

  window.AdminAds = { render };
})();