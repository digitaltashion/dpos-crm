// =========================================================
// D POS Sales CRM — App bootstrap
// =========================================================

const App = (() => {
  function navItemsFor(role) {
    if (role === 'salesperson') {
      return [
        { route: 'dashboard', icon: 'house', label: 'Home', path: '/dashboard' },
        { route: 'leads', icon: 'users', label: 'Leads', path: '/leads' },
        { route: 'followups', icon: 'calendar-clock', label: 'Follow-Ups', path: '/followups' },
        { route: 'more', icon: 'layout-grid', label: 'More', action: 'App.openMoreSheet()' }
      ];
    }
    return [
      { route: 'dashboard', icon: 'house', label: 'Home', path: '/dashboard' },
      { route: 'leads', icon: 'users', label: 'All Leads', path: '/leads' },
      { route: 'pipeline', icon: 'kanban', label: 'Pipeline', path: '/pipeline' },
      { route: 'more', icon: 'layout-grid', label: 'More', action: 'App.openMoreSheet()' }
    ];
  }

  function renderShell() {
    const u = Auth.currentUser();
    const items = navItemsFor(u.role);
    document.body.innerHTML = `
      <div id="app">
        <div id="screen-root"></div>
        <div class="bottom-nav">
          ${items.map(i => `
            <div class="nav-item" data-route="${i.route}" onclick="${i.action ? i.action : `Router.navigate('${i.path}')`}">
              <i data-lucide="${i.icon}"></i><span>${i.label}</span><div class="nav-dot"></div>
            </div>`).join('')}
        </div>
        <button class="fab" onclick="Leads.openQuickAddSheet()" aria-label="Add Lead"><i data-lucide="plus" style="width:26px;height:26px;"></i></button>
      </div>
    `;
    if (window.lucide) lucide.createIcons();
  }

  function openMoreSheet() {
    const u = Auth.currentUser();
    const isMgr = Auth.isManagerOrAdmin();
    const body = UI.openSheet(`
      <div class="sheet-title">More<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/customers')"><div class="avatar">👤</div><div class="li-body"><div class="li-title">Customers</div><div class="li-sub">Qualified & won accounts</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/activities')"><div class="avatar">📞</div><div class="li-body"><div class="li-title">Activities</div><div class="li-sub">Calls, WhatsApp, meetings log</div></div></div>
      ${!isMgr ? `<div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/pipeline')"><div class="avatar">📊</div><div class="li-body"><div class="li-title">Pipeline</div><div class="li-sub">Your deal stages</div></div></div>` : ''}
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/targets')"><div class="avatar">🎯</div><div class="li-body"><div class="li-title">Targets</div><div class="li-sub">Daily goals & progress</div></div></div>
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/reports')"><div class="avatar">📄</div><div class="li-body"><div class="li-title">${isMgr ? 'Team Reports' : 'Daily Report'}</div><div class="li-sub">Generate, download & share</div></div></div>
      ${isMgr ? `<div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/export')"><div class="avatar">⬇️</div><div class="li-body"><div class="li-title">Export Data</div><div class="li-sub">CRM data export</div></div></div>` : ''}
      ${isMgr ? `<div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/settings')"><div class="avatar">⚙️</div><div class="li-body"><div class="li-title">Settings</div><div class="li-sub">Lead sources, users, company</div></div></div>` : ''}
      <div class="list-item card-tap" onclick="UI.closeSheet(); Router.navigate('/profile')"><div class="avatar">${GH.initials(u.name)}</div><div class="li-body"><div class="li-title">${GH.escapeHtml(u.name)}</div><div class="li-sub">Profile & logout</div></div></div>
    `);
  }

  function registerRoutes() {
    Router.register('/dashboard', { src: 'js/modules/dashboard.js', run: (p) => Dashboard.render(p) });
    Router.register('/leads', { src: 'js/modules/leads.js', run: (p) => Leads.renderList(p) });
    Router.register('/leads/:id', { src: ['js/modules/leads.js', 'js/modules/activities.js', 'js/modules/followups.js'], run: (p) => Leads.renderDetail(p) });
    Router.register('/customers', { src: 'js/modules/leads.js', run: (p) => Leads.renderList({ ...p, customersOnly: true }) });
    Router.register('/activities', { src: 'js/modules/activities.js', run: (p) => Activities.renderList(p) });
    Router.register('/followups', { src: 'js/modules/followups.js', run: (p) => Followups.renderList(p) });
    Router.register('/pipeline', { src: 'js/modules/pipeline.js', run: (p) => Pipeline.render(p) });
    Router.register('/targets', { src: 'js/modules/targets.js', run: (p) => Targets.render(p) });
    Router.register('/reports', { src: 'js/modules/reports.js', run: (p) => Reports.render(p) });
    Router.register('/export', { src: 'js/modules/export.js', run: (p) => ExportPage.render(p) });
    Router.register('/settings', { src: 'js/modules/settings.js', run: (p) => SettingsPage.render(p) });
    Router.register('/profile', { src: 'js/modules/profile.js', run: (p) => ProfilePage.render(p) });
  }

  function renderLogin() {
    document.body.innerHTML = `
      <div style="min-height:100vh; display:flex; align-items:center; justify-content:center; background: radial-gradient(circle at top left, var(--c-primary-dark), #060B1F); padding:24px;">
        <div class="card pop-in" style="max-width:380px; width:100%; padding:36px 28px; border-radius:24px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); backdrop-filter:blur(20px); color:#fff; text-align:center;">
          <div style="font-size:15px; letter-spacing:.14em; text-transform:uppercase; color:var(--c-brass); font-weight:700; margin-bottom:6px;">D POS Technologies</div>
          <h2 style="font-size:22px; font-weight:800; margin-bottom:22px;">Sales Team CRM</h2>
          <form id="login-form" style="text-align:left;">
            <div class="field"><label style="color:rgba(255,255,255,.7);">Username</label>
              <input name="username" required placeholder="e.g. ali" style="width:100%; padding:13px 14px; border-radius:12px; border:1.5px solid rgba(255,255,255,.15); background:rgba(0,0,0,.25); color:#fff;" /></div>
            <div class="field"><label style="color:rgba(255,255,255,.7);">Password</label>
              <input name="password" type="password" required placeholder="••••••••" style="width:100%; padding:13px 14px; border-radius:12px; border:1.5px solid rgba(255,255,255,.15); background:rgba(0,0,0,.25); color:#fff;" /></div>
            <p id="login-err" style="color:#FCA5A5; font-size:13px; min-height:18px; margin:4px 0 12px;"></p>
            <button type="submit" class="btn btn-primary btn-block" style="padding:14px; border-radius:12px; font-weight:700;">Log In</button>
          </form>
          <p style="margin-top:18px; font-size:11.5px; color:rgba(255,255,255,.45); line-height:1.6;">Demo accounts — admin/admin123 · manager/manager123 · ali/sales123</p>
        </div>
      </div>
    `;
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await Auth.login(fd.get('username'), fd.get('password'));
      if (!res.ok) { document.getElementById('login-err').textContent = res.reason; return; }
      await init(true);
    });
  }

  async function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      try { await navigator.serviceWorker.register('./sw.js'); } catch (e) { console.warn('SW registration failed', e); }
    }
  }

  async function init(skipGate = false) {
    await Repo.seedDefaultUsers();
    if (!Auth.isLoggedIn()) { renderLogin(); return; }
    renderShell();
    registerRoutes();
    window.__settings = await Repo.getSettings();
    Router.init();
    registerServiceWorker();
  }

  return { init, openMoreSheet, renderLogin };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
