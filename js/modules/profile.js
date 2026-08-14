// =========================================================
// D POS Sales CRM — Profile
// =========================================================

const ProfilePage = (() => {
  async function render() {
    const u = Auth.currentUser();
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="history.back()"><i data-lucide="arrow-left"></i></button>
        <h1>Profile</h1><span></span>
      </div>
      <div class="screen">
        <div class="card" style="text-align:center; padding:28px 16px;">
          <div class="avatar" style="width:64px; height:64px; font-size:22px; margin:0 auto 10px;">${GH.initials(u.name)}</div>
          <h2 style="font-size:18px;">${GH.escapeHtml(u.name)}</h2>
          <div class="text-soft" style="margin-top:2px;">${GH.escapeHtml(u.username)} · ${u.role}</div>
        </div>
        <button class="btn btn-block" style="margin-top:16px; color:var(--c-danger); border-color:var(--c-danger);" onclick="ProfilePage.logout()">Log Out</button>
      </div>`;
    if (window.lucide) lucide.createIcons();
  }
  async function logout() {
    const ok = await UI.confirm({ title: 'Log out?', confirmText: 'Log Out' });
    if (ok) Auth.logout();
  }
  return { render, logout };
})();

window.ProfilePage = ProfilePage;
