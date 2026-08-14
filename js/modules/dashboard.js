// =========================================================
// D POS Sales CRM — Dashboard
// =========================================================

const Dashboard = (() => {
  function greeting(name) {
    const h = new Date().getHours();
    const g = h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
    return `${g}, ${name.split(' ')[0]} 👋`;
  }

  async function render() {
    const u = Auth.currentUser();
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Dashboard</h1>
        <button class="icon-btn" onclick="Router.navigate('/profile')"><i data-lucide="user-circle"></i></button>
      </div>
      <div class="screen" id="dash-body">
        <div class="skel skel-card" style="height:90px;"></div>
        <div class="skel skel-card" style="height:160px; margin-top:14px;"></div>
      </div>`;
    if (window.lucide) lucide.createIcons();
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    if (Auth.isManagerOrAdmin()) return renderManager(u);
    return renderSalesperson(u);
  }

  async function renderSalesperson(u) {
    const [allLeads, allFollowups, allActivities] = await Promise.all([
      Repo.listLeads(), Repo.listFollowups({ salespersonId: u.id }), Repo.listActivities({ salespersonId: u.id })
    ]);
    const myLeads = allLeads.filter(l => l.assignedTo === u.id);
    const todayStart = dayjs().startOf('day').valueOf();
    const todayLeads = myLeads.filter(l => l.createdAt >= todayStart);
    const todayActivities = allActivities.filter(a => a.createdAt >= todayStart);
    const calls = todayActivities.filter(a => a.type === 'Phone Call').length;
    const whatsapp = todayActivities.filter(a => a.type === 'WhatsApp').length;
    const meetings = todayActivities.filter(a => a.type === 'Meeting').length;

    const buckets = { overdue: [], today: [], tomorrow: [], upcoming: [] };
    allFollowups.filter(f => f.status === 'Pending').forEach(f => {
      const b = Repo.followupBucket(f.dueDate, f.status);
      if (buckets[b]) buckets[b].push(f);
    });
    const completedToday = allFollowups.filter(f => f.status === 'Completed' && f.completedAt >= todayStart).length;
    const wonToday = myLeads.filter(l => l.status === 'Won' && l.updatedAt >= todayStart);
    const wonRevenue = wonToday.reduce((s, l) => s + GH.toNum(l.dealValue), 0);

    const period = dayjs().format('YYYY-MM-DD');
    const target = await Repo.getTargets(u.id, period);
    const progress = (actual, goal) => Math.min(100, Math.round((actual / (goal || 1)) * 100));

    GH.$('#dash-body').innerHTML = `
      <div class="card" style="padding:20px;">
        <div style="font-size:18px; font-weight:800;">${greeting(u.name)}</div>
        <div class="text-faint" style="margin-top:2px;">${dayjs().format('dddd, DD MMMM YYYY')}</div>
      </div>

      <div class="action-grid" style="margin-top:14px;">
        <button class="action-btn" onclick="Leads.openQuickAddSheet()"><div class="icon-circle">➕</div><div class="icon-label">Add Lead</div></button>
        <button class="action-btn" onclick="Activities.openLogSheet()"><div class="icon-circle">📞</div><div class="icon-label">Log Call</div></button>
        <button class="action-btn" onclick="Followups.openQuickCreateSheet()"><div class="icon-circle">📅</div><div class="icon-label">Follow-Up</div></button>
        <button class="action-btn" onclick="Router.navigate('/reports')"><div class="icon-circle">📊</div><div class="icon-label">Daily Report</div></button>
      </div>

      <div class="section-title" style="margin-top:18px;"><span>Today's Tasks</span></div>
      <div class="card" style="padding:6px 4px;">
        ${taskRow('🔴', 'Overdue Follow-Ups', buckets.overdue.length, '/followups')}
        ${taskRow('🟡', "Today's Follow-Ups", buckets.today.length, '/followups')}
        ${taskRow('📞', 'Calls Today', calls, '/activities')}
        ${taskRow('💬', 'WhatsApp Today', whatsapp, '/activities')}
        ${taskRow('👥', 'New Leads Today', todayLeads.length, '/leads')}
        ${taskRow('🤝', 'Meetings Today', meetings, '/activities')}
      </div>

      <div class="section-title" style="margin-top:18px;"><span>KPIs</span></div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        ${kpiCard("Today's Leads", todayLeads.length)}
        ${kpiCard("Today's Calls", calls)}
        ${kpiCard('Completed Follow-Ups', completedToday)}
        ${kpiCard('Pending Follow-Ups', buckets.today.length + buckets.overdue.length + buckets.tomorrow.length + buckets.upcoming.length)}
        ${kpiCard('Won Deals', wonToday.length)}
        ${kpiCard('Won Revenue', Fmt.money(wonRevenue))}
      </div>

      <div class="section-title" style="margin-top:18px;"><span>Target Progress</span></div>
      <div class="card">
        ${targetBar('Calls', calls, target.calls)}
        ${targetBar('WhatsApp', whatsapp, target.whatsapp)}
        ${targetBar('New Leads', todayLeads.length, target.leads)}
        ${targetBar('Follow-Ups', completedToday, target.followups)}
        ${targetBar('Meetings', meetings, target.meetings)}
      </div>
    `;
  }

  function taskRow(icon, label, count, route) {
    return `<div class="list-item card-tap" onclick="Router.navigate('${route}')">
      <div class="avatar" style="background:transparent; font-size:20px;">${icon}</div>
      <div class="li-body"><div class="li-title">${label}</div></div>
      <div class="li-trail"><span class="badge ${count > 0 ? 'badge-warning' : 'badge-neutral'}">${count}</span></div>
    </div>`;
  }
  function kpiCard(label, value) {
    return `<div class="card" style="padding:14px;"><div class="text-faint" style="font-size:11.5px;">${label}</div><div style="font-weight:800; font-size:20px; margin-top:4px;">${value}</div></div>`;
  }
  function targetBar(label, actual, goal) {
    const pct = Math.min(100, Math.round((actual / (goal || 1)) * 100));
    return `<div style="margin-bottom:14px;">
      <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;"><span>${label}</span><span class="text-faint">${actual} / ${goal} · ${pct}%</span></div>
      <div style="height:8px; border-radius:99px; background:var(--c-surface-2); overflow:hidden;"><div style="height:100%; width:${pct}%; background:var(--c-emerald); border-radius:99px;"></div></div>
    </div>`;
  }

  async function renderManager() {
    const [leads, activities, followups, users] = await Promise.all([
      Repo.listLeads(), Repo.listActivities(), Repo.listFollowups(), Repo.listUsers()
    ]);
    const salespeople = users.filter(u => u.role === 'salesperson');
    const todayStart = dayjs().startOf('day').valueOf();
    const todayLeads = leads.filter(l => l.createdAt >= todayStart);
    const todayActivities = activities.filter(a => a.createdAt >= todayStart);
    const pendingFU = followups.filter(f => f.status === 'Pending' && Repo.followupBucket(f.dueDate, f.status) !== 'overdue');
    const overdueFU = followups.filter(f => Repo.followupBucket(f.dueDate, f.status) === 'overdue');
    const openPipeline = leads.filter(l => !['Won', 'Lost'].includes(l.status));
    const won = leads.filter(l => l.status === 'Won');
    const wonRevenue = won.reduce((s, l) => s + GH.toNum(l.dealValue), 0);
    const conversion = leads.length ? Math.round((won.length / leads.length) * 100) : 0;

    const teamRows = salespeople.map(sp => {
      const spLeads = leads.filter(l => l.assignedTo === sp.id);
      const spActs = activities.filter(a => a.salespersonId === sp.id);
      const spCalls = spActs.filter(a => a.type === 'Phone Call').length;
      const spWa = spActs.filter(a => a.type === 'WhatsApp').length;
      const spMeetings = spActs.filter(a => a.type === 'Meeting').length;
      const spFU = followups.filter(f => f.salespersonId === sp.id && f.status === 'Completed').length;
      const spWon = spLeads.filter(l => l.status === 'Won');
      const spRevenue = spWon.reduce((s, l) => s + GH.toNum(l.dealValue), 0);
      return `<tr>
        <td>${GH.escapeHtml(sp.name)}</td><td>${spLeads.length}</td><td>${spCalls}</td><td>${spWa}</td>
        <td>${spMeetings}</td><td>${spFU}</td><td>${spWon.length}</td><td>${Fmt.money(spRevenue)}</td>
      </tr>`;
    }).join('');

    GH.$('#dash-body').innerHTML = `
      <div class="card" style="padding:20px;">
        <div style="font-size:18px; font-weight:800;">${greeting(Auth.currentUser().name)}</div>
        <div class="text-faint" style="margin-top:2px;">${dayjs().format('dddd, DD MMMM YYYY')} · Team overview</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:14px;">
        ${kpiCard('Total Leads', leads.length)}
        ${kpiCard("Today's Leads", todayLeads.length)}
        ${kpiCard("Today's Activities", todayActivities.length)}
        ${kpiCard('Pending Follow-Ups', pendingFU.length)}
        ${kpiCard('Overdue Follow-Ups', overdueFU.length)}
        ${kpiCard('Open Pipeline', openPipeline.length)}
        ${kpiCard('Won Revenue', Fmt.money(wonRevenue))}
        ${kpiCard('Conversion Rate', conversion + '%')}
      </div>
      <div class="section-title" style="margin-top:18px;"><span>Team Performance</span></div>
      <div class="card" style="overflow-x:auto; padding:8px;">
        <table style="width:100%; border-collapse:collapse; font-size:12.5px; white-space:nowrap;">
          <thead><tr style="text-align:left; color:var(--c-ink-faint);"><th style="padding:8px;">Salesperson</th><th>Leads</th><th>Calls</th><th>WA</th><th>Meetings</th><th>Follow-Ups</th><th>Won</th><th>Revenue</th></tr></thead>
          <tbody>${teamRows || `<tr><td colspan="8" style="padding:14px; text-align:center;">No salespeople yet — add one in Settings.</td></tr>`}</tbody>
        </table>
      </div>
    `;
  }

  return { render };
})();

window.Dashboard = Dashboard;
