// =========================================================
// D POS Sales CRM — Follow-Ups
// =========================================================

const Followups = (() => {
  const BUCKET_LABEL = { overdue: '🔴 Overdue', today: '🟡 Today', tomorrow: '🔵 Tomorrow', upcoming: '🟢 Upcoming', completed: '✅ Completed' };

  async function renderList() {
    const u = Auth.currentUser();
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Follow-Ups</h1>
        <button class="icon-btn" onclick="Followups.openQuickCreateSheet()"><i data-lucide="plus"></i></button>
      </div>
      <div class="screen" id="fu-list"><div class="skel skel-card"></div><div class="skel skel-card"></div></div>`;
    if (window.lucide) lucide.createIcons();
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);
    await draw();
  }

  async function draw() {
    const u = Auth.currentUser();
    const fus = await Repo.listFollowups(Auth.isManagerOrAdmin() ? {} : { salespersonId: u.id });
    const leads = await Repo.listLeads();
    const leadMap = Object.fromEntries(leads.map(l => [l.id, l]));
    const buckets = { overdue: [], today: [], tomorrow: [], upcoming: [], completed: [] };
    fus.forEach(f => buckets[Repo.followupBucket(f.dueDate, f.status)].push(f));

    const el = GH.$('#fu-list');
    const order = ['overdue', 'today', 'tomorrow', 'upcoming', 'completed'];
    const sections = order.filter(k => buckets[k].length).map(k => `
      <div class="section-title" style="margin-top:16px;"><span>${BUCKET_LABEL[k]} (${buckets[k].length})</span></div>
      ${buckets[k].map(f => rowHtml(f, leadMap[f.leadId])).join('')}
    `).join('');
    el.innerHTML = sections || `<div class="empty-state"><div class="empty-icon">📅</div><h3>No follow-ups yet</h3><p>Create one from a lead's profile.</p></div>`;
  }

  function rowHtml(f, lead) {
    return `<div class="card" style="margin-bottom:10px; padding:14px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start;">
        <div>
          <div style="font-weight:700; font-size:14px;">${lead ? GH.escapeHtml(lead.companyName || lead.customerName) : 'Unknown lead'}</div>
          <div class="text-faint" style="font-size:12px; margin-top:2px;">${Fmt.date(f.dueDate)} · ${GH.escapeHtml(f.purpose || 'Follow-up')}</div>
        </div>
        <span class="badge badge-neutral">${f.priority || 'Medium'}</span>
      </div>
      ${f.status === 'Pending' || f.status === 'Rescheduled' ? `
      <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
        ${lead ? `<button class="btn" style="flex:1; min-width:70px;" onclick="Leads.contactCall(${lead.id})">Call</button>` : ''}
        ${lead ? `<button class="btn" style="flex:1; min-width:70px;" onclick="Leads.contactWhatsApp(${lead.id})">WhatsApp</button>` : ''}
        <button class="btn btn-primary" style="flex:1; min-width:70px;" onclick="Followups.openCompleteSheet(${f.id})">Complete</button>
        <button class="btn" style="flex:1; min-width:70px;" onclick="Followups.reschedule(${f.id})">Reschedule</button>
      </div>` : ''}
    </div>`;
  }

  async function openQuickCreateSheet(leadId = null) {
    const leads = Auth.scopeToUser(await Repo.listLeads());
    const body = UI.openSheet(`
      <div class="sheet-title">Create Follow-Up<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="fu-form">
        ${!leadId ? `<div class="field"><label>Lead / Customer</label>
          <select name="leadId" required>${leads.map(l => `<option value="${l.id}">${GH.escapeHtml(l.companyName || l.customerName)}</option>`).join('')}</select></div>` : `<input type="hidden" name="leadId" value="${leadId}" />`}
        <div class="field-row">
          <div class="field"><label>Due Date</label><input type="date" name="dueDate" required /></div>
          <div class="field"><label>Due Time</label><input type="time" name="dueTime" /></div>
        </div>
        <div class="field"><label>Priority</label><select name="priority"><option>High</option><option selected>Medium</option><option>Low</option></select></div>
        <div class="field"><label>Purpose</label><input name="purpose" placeholder="e.g. Send proposal follow-up" /></div>
        <div class="field"><label>Notes</label><textarea name="notes"></textarea></div>
        <button type="submit" class="btn btn-primary btn-block">Save Follow-Up</button>
      </form>`);
    body.querySelector('#fu-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.leadId = Number(data.leadId);
      data.dueDate = new Date(data.dueDate).getTime();
      await Repo.addFollowup(data, Auth.currentUser());
      UI.closeSheet();
      UI.success('Follow-up created');
      if (Router.current === '/followups') draw();
      if (Router.current === '/leads/:id') Leads.renderDetail({ id: data.leadId });
    });
  }

  async function openCompleteSheet(id) {
    const body = UI.openSheet(`
      <div class="sheet-title">Complete Follow-Up<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="fu-complete-form">
        <div class="field"><label>Outcome</label><select name="outcome">${ACTIVITY_OUTCOMES.map(o => `<option>${o}</option>`).join('')}</select></div>
        <div class="field"><label>Notes</label><textarea name="notes"></textarea></div>
        <div class="field"><label>Next Follow-Up (optional)</label><input type="date" name="nextFollowUpDate" /></div>
        <button type="submit" class="btn btn-primary btn-block">Mark Completed</button>
      </form>`);
    body.querySelector('#fu-complete-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      if (data.nextFollowUpDate) data.nextFollowUpDate = new Date(data.nextFollowUpDate).getTime();
      await Repo.completeFollowup(id, data, Auth.currentUser());
      UI.closeSheet();
      UI.success('Follow-up completed');
      if (Router.current === '/followups') draw();
    });
  }

  async function reschedule(id) {
    const date = await UI.prompt({ title: 'New date (YYYY-MM-DD)', placeholder: dayjs().add(1,'day').format('YYYY-MM-DD') });
    if (!date) return;
    await Repo.rescheduleFollowup(id, new Date(date).getTime());
    UI.success('Rescheduled');
    if (Router.current === '/followups') draw();
  }

  return { renderList, openQuickCreateSheet, openCompleteSheet, reschedule };
})();

window.Followups = Followups;
