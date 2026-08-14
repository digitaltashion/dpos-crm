// =========================================================
// D POS Sales CRM — Settings (Admin/Manager)
// =========================================================

const SettingsPage = (() => {
  async function render() {
    const root = GH.$('#screen-root');
    root.innerHTML = `<div class="topbar" id="topbar"><h1>Settings</h1></div><div class="screen" id="settings-body"><div class="skel skel-card"></div></div>`;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const settings = await Repo.getSettings();
    const users = await Repo.listUsers();

    GH.$('#settings-body').innerHTML = `
      <div class="section-title"><span>Company</span></div>
      <div class="card">
        <form id="company-form">
          <div class="field"><label>Company Name</label><input name="companyName" value="${GH.escapeHtml(settings.companyName)}" /></div>
          <div class="field"><label>Country Code (for WhatsApp)</label><input name="countryCode" value="${settings.countryCode}" /></div>
          <button class="btn btn-primary btn-block" type="submit">Save</button>
        </form>
      </div>

      <div class="section-title" style="margin-top:16px;"><span>Lead Sources</span></div>
      <div class="card">
        <div id="sources-list">${(settings.leadSources || []).map((s,i) => `<div class="list-item"><div class="li-body"><div class="li-title">${GH.escapeHtml(s)}</div></div><button class="icon-btn" onclick="SettingsPage.removeSource(${i})">✕</button></div>`).join('')}</div>
        <div style="display:flex; gap:8px; margin-top:10px;">
          <input id="new-source" placeholder="New source…" style="flex:1;" />
          <button class="btn btn-primary" onclick="SettingsPage.addSource()">Add</button>
        </div>
      </div>

      <div class="section-title" style="margin-top:16px;"><span>Team / Users</span></div>
      <div class="card" id="users-card">
        ${users.map(u => `<div class="list-item"><div class="avatar">${GH.initials(u.name)}</div><div class="li-body"><div class="li-title">${GH.escapeHtml(u.name)}</div><div class="li-sub">${u.username} · ${u.role}</div></div><span class="badge ${u.active!==false?'badge-success':'badge-danger'}">${u.active!==false?'Active':'Inactive'}</span></div>`).join('')}
        <button class="btn btn-primary btn-block" style="margin-top:10px;" onclick="SettingsPage.addUserSheet()">+ Add Team Member</button>
      </div>
    `;

    GH.$('#company-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      const updated = { ...settings, ...data };
      await Repo.saveSettings(updated);
      window.__settings = updated;
      UI.success('Settings saved');
    });
  }

  async function addSource() {
    const input = GH.$('#new-source');
    const val = input.value.trim();
    if (!val) return;
    const settings = await Repo.getSettings();
    settings.leadSources = [...(settings.leadSources || []), val];
    await Repo.saveSettings(settings);
    window.__settings = settings;
    render();
  }
  async function removeSource(idx) {
    const settings = await Repo.getSettings();
    settings.leadSources.splice(idx, 1);
    await Repo.saveSettings(settings);
    window.__settings = settings;
    render();
  }

  function addUserSheet() {
    const body = UI.openSheet(`
      <div class="sheet-title">Add Team Member<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="user-form">
        <div class="field"><label>Full Name</label><input required name="name" /></div>
        <div class="field"><label>Username</label><input required name="username" /></div>
        <div class="field"><label>Password</label><input required name="password" type="text" placeholder="Set a temporary password" /></div>
        <div class="field"><label>Role</label><select name="role"><option value="salesperson">Salesperson</option><option value="manager">Manager</option><option value="admin">Admin</option></select></div>
        <button type="submit" class="btn btn-primary btn-block">Add</button>
      </form>`);
    body.querySelector('#user-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.active = true;
      const existing = await Repo.findUserByUsername(data.username);
      if (existing) { UI.error('Username already exists'); return; }
      await Repo.saveUser(data);
      UI.closeSheet();
      UI.success('Team member added');
      render();
    });
  }

  return { render, addSource, removeSource, addUserSheet };
})();

window.SettingsPage = SettingsPage;
