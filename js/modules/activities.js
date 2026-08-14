// =========================================================
// D POS Sales CRM — Activities
// =========================================================

const Activities = (() => {
  function iconFor(type) {
    return { 'Phone Call':'📞','WhatsApp':'💬','SMS':'✉️','Email':'📧','Meeting':'🤝','Demo':'🖥️','Site Visit':'📍','Proposal':'📄','Follow-Up':'📅','Other':'•' }[type] || '•';
  }

  async function renderList() {
    const u = Auth.currentUser();
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Activities</h1>
        <button class="icon-btn" onclick="Activities.openLogSheet()"><i data-lucide="plus"></i></button>
      </div>
      <div class="screen" id="act-list"><div class="skel skel-card"></div><div class="skel skel-card"></div></div>`;
    if (window.lucide) lucide.createIcons();
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    let acts = await Repo.listActivities(Auth.isManagerOrAdmin() ? {} : { salespersonId: u.id });
    const leads = await Repo.listLeads();
    const leadMap = Object.fromEntries(leads.map(l => [l.id, l]));

    GH.$('#act-list').innerHTML = acts.length ? acts.map(a => `
      <div class="list-item card-tap" style="margin-bottom:10px;" onclick="${a.leadId ? `Router.navigate('/leads/${a.leadId}')` : ''}">
        <div class="avatar" style="background:transparent; font-size:20px;">${iconFor(a.type)}</div>
        <div class="li-body">
          <div class="li-title">${a.type}${leadMap[a.leadId] ? ' · ' + GH.escapeHtml(leadMap[a.leadId].companyName || '') : ''}</div>
          <div class="li-sub">${Fmt.dateTime(a.createdAt)} ${a.outcome ? '· ' + a.outcome : ''}</div>
        </div>
      </div>`).join('') : `<div class="empty-state"><div class="empty-icon">📞</div><h3>No activities yet</h3><p>Log calls, WhatsApp, meetings and more.</p><button class="btn btn-primary" onclick="Activities.openLogSheet()">Log Activity</button></div>`;
  }

  async function openLogSheet(leadId = null) {
    const leads = Auth.scopeToUser(await Repo.listLeads());
    const body = UI.openSheet(`
      <div class="sheet-title">Log Activity<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="act-form">
        ${!leadId ? `<div class="field"><label>Lead / Customer</label>
          <select name="leadId" required>${leads.map(l => `<option value="${l.id}">${GH.escapeHtml(l.companyName || l.customerName)}</option>`).join('')}</select></div>` : `<input type="hidden" name="leadId" value="${leadId}" />`}
        <div class="field"><label>Activity Type</label><select name="type">${ACTIVITY_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
        <div class="field"><label>Outcome</label><select name="outcome">${ACTIVITY_OUTCOMES.map(o => `<option>${o}</option>`).join('')}</select></div>
        <div class="field"><label>Notes</label><textarea name="notes" placeholder="Optional…"></textarea></div>
        <button type="submit" class="btn btn-primary btn-block">Save Activity</button>
      </form>`);
    body.querySelector('#act-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.leadId = Number(data.leadId);
      data.date = Date.now();
      await Repo.addActivity(data, Auth.currentUser());
      UI.closeSheet();
      UI.success('Activity logged');
      if (Router.current === '/leads/:id') Leads.renderDetail({ id: data.leadId });
    });
  }

  return { renderList, openLogSheet, iconFor };
})();

window.Activities = Activities;
