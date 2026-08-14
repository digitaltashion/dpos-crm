// =========================================================
// D POS Sales CRM — Leads / Customer Profile
// =========================================================

const Leads = (() => {
  let fuse = null;

  // ---- Quick Add ----------------------------------------------------------
  function openQuickAddSheet() {
    const settings = window.__settings || { leadSources: LEAD_SOURCES_DEFAULT };
    const body = UI.openSheet(`
      <div class="sheet-title">Add Lead<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="lead-quick-form">
        <div class="field"><label>Company / Customer Name *</label><input required name="companyName" placeholder="e.g. Al-Karam Traders" /></div>
        <div class="field"><label>Contact Person</label><input name="contactPerson" placeholder="e.g. Kashif Ahmed" /></div>
        <div class="field-row">
          <div class="field"><label>Phone</label><input name="phone" placeholder="03xx-xxxxxxx" inputmode="tel" /></div>
          <div class="field"><label>WhatsApp</label><input name="whatsapp" placeholder="03xx-xxxxxxx" inputmode="tel" /></div>
        </div>
        <div class="field"><label>City</label><input name="city" placeholder="e.g. Lahore" /></div>
        <div class="field-row">
          <div class="field"><label>Lead Source</label>
            <select name="source">${(settings.leadSources || LEAD_SOURCES_DEFAULT).map(s => `<option>${s}</option>`).join('')}</select>
          </div>
          <div class="field"><label>Temperature</label>
            <select name="temperature"><option>Hot</option><option selected>Warm</option><option>Cold</option></select>
          </div>
        </div>
        <div class="field"><label>Priority</label>
          <select name="priority"><option>High</option><option selected>Medium</option><option>Low</option></select>
        </div>
        <div class="field"><label>Next Follow-Up</label><input name="nextFollowUpDate" type="date" /></div>
        <div class="field"><label>Notes</label><textarea name="notes" placeholder="Optional notes…"></textarea></div>
        <button type="submit" class="btn btn-primary btn-block">Save Lead</button>
      </form>
    `);
    body.querySelector('#lead-quick-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      if (!data.phone && !data.whatsapp) { UI.error('Enter Phone or WhatsApp'); return; }

      const dup = await Repo.findDuplicateLead(data);
      if (dup) {
        UI.closeSheet();
        const openExisting = await UI.confirm({
          title: 'Possible existing customer found', text: `${dup.companyName} already exists with this number.`,
          confirmText: 'Open Existing', danger: false
        });
        if (openExisting) { Router.navigate(`/leads/${dup.id}`); return; }
        // "Create Anyway" — fall through and save as new
      }
      await saveNewLead(data);
    });
  }

  async function saveNewLead(data) {
    const u = Auth.currentUser();
    data.assignedTo = u.id;
    if (data.nextFollowUpDate) data.nextFollowUpDate = new Date(data.nextFollowUpDate).getTime();
    const id = await Repo.saveLead(data, u);
    if (data.nextFollowUpDate) {
      await Repo.addFollowup({ leadId: id, salespersonId: u.id, dueDate: data.nextFollowUpDate, priority: data.priority, purpose: 'Initial follow-up' }, u);
    }
    UI.closeSheet();
    UI.success('Lead saved');
    showPostSaveActions(id);
  }

  function showPostSaveActions(id) {
    UI.openSheet(`
      <div class="sheet-title">Lead Saved ✅<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <div style="display:flex; flex-direction:column; gap:10px; padding:4px 4px 8px;">
        <button class="btn btn-primary btn-block" onclick="UI.closeSheet(); Router.navigate('/leads/${id}')">Open Lead</button>
        <button class="btn btn-block" onclick="Leads.contactWhatsApp(${id})">WhatsApp</button>
        <button class="btn btn-block" onclick="Leads.contactCall(${id})">Call</button>
        <button class="btn btn-block" onclick="UI.closeSheet(); Activities.openLogSheet(${id})">Add Activity</button>
      </div>
    `);
  }

  // ---- List -----------------------------------------------------------------
  async function renderList(params = {}) {
    const u = Auth.currentUser();
    const isCustomers = !!params.customersOnly;
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>${isCustomers ? 'Customers' : (Auth.isManagerOrAdmin() ? 'All Leads' : 'My Leads')}</h1>
        <button class="icon-btn" onclick="Leads.openQuickAddSheet()"><i data-lucide="plus"></i></button>
      </div>
      <div class="screen">
        <div class="search-bar" style="margin-bottom:12px;">
          <i data-lucide="search" style="width:18px;height:18px;"></i>
          <input type="text" id="lead-search" placeholder="Search name, phone, company…" />
        </div>
        <div id="lead-filters" style="display:flex; gap:8px; overflow-x:auto; margin-bottom:14px; padding-bottom:2px;"></div>
        <div id="lead-list" class="stagger"><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div></div>
      </div>`;
    if (window.lucide) lucide.createIcons();
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    let all = await Repo.listLeads();
    all = Auth.scopeToUser(all);
    if (isCustomers) all = all.filter(l => ['Won', 'Qualified', 'Negotiation', 'Proposal Sent'].includes(l.status));

    fuse = new Fuse(all, { keys: ['companyName', 'customerName', 'contactPerson', 'phone', 'whatsapp'], threshold: 0.34 });
    let activeFilter = 'all';

    const filters = ['all', 'Hot', 'Warm', 'Cold', ...( isCustomers ? [] : ['Overdue'])];
    GH.$('#lead-filters').innerHTML = filters.map(f => `<div class="chip" data-f="${f}" onclick="Leads.__setFilter('${f}')">${f === 'all' ? 'All' : f}</div>`).join('');

    function applyFilters(list) {
      if (activeFilter === 'all') return list;
      if (activeFilter === 'Overdue') return list.filter(l => l.nextFollowUpDate && dayjs(l.nextFollowUpDate).isBefore(dayjs(), 'day'));
      return list.filter(l => l.temperature === activeFilter);
    }

    const draw = (list) => {
      const listEl = GH.$('#lead-list');
      const filtered = applyFilters(list);
      if (!filtered.length) {
        listEl.innerHTML = `<div class="empty-state">
          <div class="empty-icon">👥</div><h3>No leads yet</h3><p>Add your first lead to get started.</p>
          <button class="btn btn-primary" onclick="Leads.openQuickAddSheet()">Add Lead</button>
        </div>`;
        return;
      }
      listEl.innerHTML = filtered.map(rowHtml).join('');
      GH.$all('.chip', GH.$('#lead-filters')).forEach(c => c.classList.toggle('active', c.dataset.f === activeFilter));
    };
    draw(all);

    window.__leadsRedraw = () => draw(fuse ? all : all);
    Leads.__setFilter = (f) => { activeFilter = f; draw(GH.$('#lead-search').value.trim() ? fuse.search(GH.$('#lead-search').value.trim()).map(r => r.item) : all); };

    GH.$('#lead-search').addEventListener('input', GH.debounce((e) => {
      const q = e.target.value.trim();
      draw(q ? fuse.search(q).map(r => r.item) : all);
    }, 200));
  }

  function tempIcon(t) { return t === 'Hot' ? '🔴' : t === 'Cold' ? '🔵' : '🟡'; }

  function rowHtml(l) {
    return `<div class="list-item card-tap" style="margin-bottom:12px;" onclick="Router.navigate('/leads/${l.id}')">
      <div class="avatar">${GH.initials(l.companyName || l.customerName || '?')}</div>
      <div class="li-body">
        <div class="li-title">${GH.escapeHtml(l.companyName || l.customerName || 'Untitled')}</div>
        <div class="li-sub">${GH.escapeHtml(l.phone || l.whatsapp || 'No phone')} · ${tempIcon(l.temperature)} ${l.temperature || ''}</div>
      </div>
      <div class="li-trail"><span class="badge badge-neutral">${GH.escapeHtml(l.status || 'New')}</span></div>
    </div>`;
  }

  // ---- Contact actions --------------------------------------------------------
  async function contactWhatsApp(id, logAfter = true) {
    const lead = await Repo.getLead(Number(id));
    if (!lead) return;
    const settings = window.__settings || { countryCode: '92' };
    const msg = `Hi ${lead.contactPerson || lead.companyName}, this is regarding your enquiry with D POS Technologies.`;
    const link = GH.waLink(lead.whatsapp || lead.phone, msg, settings.countryCode || '92');
    window.open(link, '_blank');
    if (logAfter) {
      const log = await UI.confirm({ title: 'Log this activity?', text: 'Record a WhatsApp activity for this lead.', confirmText: 'Yes, log it' });
      if (log) await Repo.addActivity({ leadId: lead.id, type: 'WhatsApp', date: Date.now(), outcome: 'Connected' }, Auth.currentUser());
    }
  }
  async function contactCall(id) {
    const lead = await Repo.getLead(Number(id));
    if (!lead) return;
    window.location.href = `tel:${(lead.phone || lead.whatsapp || '').replace(/\s/g, '')}`;
    const log = await UI.confirm({ title: 'Log this call?', confirmText: 'Yes, log it' });
    if (log) await Repo.addActivity({ leadId: lead.id, type: 'Phone Call', date: Date.now(), outcome: 'Connected' }, Auth.currentUser());
  }
  function contactSms(phone) { window.location.href = `sms:${(phone || '').replace(/\s/g, '')}`; }
  function contactEmail(email, subject = 'Following up — D POS Technologies') {
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}`;
  }

  // ---- Detail / Profile --------------------------------------------------------
  async function renderDetail(params) {
    const id = Number(params.id);
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar">
        <button class="icon-btn" onclick="history.back()"><i data-lucide="arrow-left"></i></button>
        <h1>Lead Profile</h1>
        <button class="icon-btn" id="lead-edit-btn"><i data-lucide="pencil"></i></button>
      </div>
      <div class="screen" id="lead-detail"><div class="skel skel-card" style="height:150px;"></div></div>`;
    if (window.lucide) lucide.createIcons();
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const lead = await Repo.getLead(id);
    if (!lead) { GH.$('#lead-detail').innerHTML = `<div class="empty-state"><h3>Lead not found</h3></div>`; return; }
    GH.$('#lead-edit-btn').onclick = () => openEditSheet(lead);

    GH.$('#lead-detail').innerHTML = `
      <div class="card" style="padding:20px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            <div style="font-weight:800; font-size:17px;">${GH.escapeHtml(lead.companyName || lead.customerName)}</div>
            <div class="text-soft" style="margin-top:2px;">${GH.escapeHtml(lead.contactPerson || '')}</div>
            <div class="text-faint" style="font-size:12.5px; margin-top:2px;">${GH.escapeHtml(lead.phone || lead.whatsapp || '')}</div>
          </div>
          <span class="badge badge-neutral">${GH.escapeHtml(lead.status)}</span>
        </div>
        <div style="display:flex; gap:8px; margin-top:6px;">
          <span class="badge badge-warning">${tempIcon(lead.temperature)} ${lead.temperature || '—'}</span>
          <span class="badge badge-neutral">Priority: ${lead.priority || '—'}</span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-top:16px;">
          <button class="action-btn" onclick="Leads.contactWhatsApp(${id})"><div class="icon-circle" style="background:#25D36622;">💬</div><div class="icon-label">WhatsApp</div></button>
          <button class="action-btn" onclick="Leads.contactCall(${id})"><div class="icon-circle">📞</div><div class="icon-label">Call</div></button>
          <button class="action-btn" onclick="Leads.contactSms('${lead.phone || ''}')"><div class="icon-circle">✉️</div><div class="icon-label">SMS</div></button>
          <button class="action-btn" onclick="Leads.contactEmail('${lead.email || ''}')"><div class="icon-circle">📧</div><div class="icon-label">Email</div></button>
        </div>
      </div>

      <div class="tabs" id="lead-tabs" style="margin-top:16px; display:flex; gap:6px; overflow-x:auto;">
        ${['Overview','Activities','Follow-Ups','Notes','History'].map((t,i) => `<div class="chip${i===0?' active':''}" data-tab="${t}">${t}</div>`).join('')}
      </div>
      <div id="lead-tab-body" style="margin-top:14px;"></div>
    `;
    GH.$all('.chip', GH.$('#lead-tabs')).forEach(chip => {
      chip.onclick = () => {
        GH.$all('.chip', GH.$('#lead-tabs')).forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        loadTab(chip.dataset.tab, lead);
      };
    });
    loadTab('Overview', lead);
  }

  async function loadTab(tab, lead) {
    const body = GH.$('#lead-tab-body');
    body.innerHTML = `<div class="skel skel-card"></div>`;
    if (tab === 'Overview') {
      body.innerHTML = `
        <div class="card">
          ${overviewRow('City', lead.city)} ${overviewRow('Business Type', lead.businessType)}
          ${overviewRow('Source', lead.source)} ${overviewRow('Estimated Value', lead.dealValue ? Fmt.money(lead.dealValue) : '—')}
          ${overviewRow('Probability', lead.probability ? lead.probability + '%' : '—')}
          ${overviewRow('Expected Closing', lead.expectedClosingDate ? Fmt.date(lead.expectedClosingDate) : '—')}
          ${overviewRow('Last Contact', lead.lastContactDate ? Fmt.date(lead.lastContactDate) : '—')}
          ${overviewRow('Next Follow-Up', lead.nextFollowUpDate ? Fmt.date(lead.nextFollowUpDate) : '—')}
        </div>
        <div class="section-title" style="margin-top:14px;"><span>Change Status</span></div>
        <div class="card">
          <select id="status-select" style="width:100%;">${LEAD_STATUSES.map(s => `<option ${s===lead.status?'selected':''}>${s}</option>`).join('')}</select>
        </div>`;
      GH.$('#status-select').onchange = async (e) => {
        await Repo.saveLead({ id: lead.id, status: e.target.value }, Auth.currentUser());
        UI.success('Status updated');
        lead.status = e.target.value;
      };
    } else if (tab === 'Activities') {
      const acts = await Repo.listActivities({ leadId: lead.id });
      body.innerHTML = `<button class="btn btn-primary btn-block" style="margin-bottom:12px;" onclick="Activities.openLogSheet(${lead.id})">+ Log Activity</button>` +
        (acts.length ? acts.map(a => `<div class="list-item"><div class="avatar">${activityIcon(a.type)}</div><div class="li-body"><div class="li-title">${a.type}</div><div class="li-sub">${Fmt.dateTime(a.createdAt)} · ${a.outcome || ''}</div></div></div>`).join('')
          : `<div class="empty-state"><p>No activities yet.</p></div>`);
    } else if (tab === 'Follow-Ups') {
      const fus = await Repo.listFollowups();
      const mine = fus.filter(f => f.leadId === lead.id);
      body.innerHTML = `<button class="btn btn-primary btn-block" style="margin-bottom:12px;" onclick="Followups.openQuickCreateSheet(${lead.id})">+ Create Follow-Up</button>` +
        (mine.length ? mine.map(f => `<div class="list-item"><div class="avatar">📅</div><div class="li-body"><div class="li-title">${Fmt.date(f.dueDate)}</div><div class="li-sub">${f.purpose || ''} · ${f.status}</div></div></div>`).join('')
          : `<div class="empty-state"><p>No follow-ups yet.</p></div>`);
    } else if (tab === 'Notes') {
      body.innerHTML = `<div class="card"><div class="text-soft" style="white-space:pre-wrap;">${GH.escapeHtml(lead.notes || 'No notes yet.')}</div></div>`;
    } else if (tab === 'History') {
      const hist = await Repo.leadHistory(lead.id);
      body.innerHTML = hist.length ? hist.map(h => `<div class="list-item"><div class="li-body"><div class="li-title">${GH.escapeHtml(h.details)}</div><div class="li-sub">${Fmt.dateTime(h.at)} · ${GH.escapeHtml(h.by)}</div></div></div>`).join('')
        : `<div class="empty-state"><p>No history yet.</p></div>`;
    }
  }
  function overviewRow(label, value) {
    return `<div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--c-line);"><span class="text-faint" style="font-size:12.5px;">${label}</span><span style="font-size:13px; font-weight:600;">${GH.escapeHtml(String(value ?? '—'))}</span></div>`;
  }
  function activityIcon(type) {
    return { 'Phone Call':'📞','WhatsApp':'💬','SMS':'✉️','Email':'📧','Meeting':'🤝','Demo':'🖥️','Site Visit':'📍','Proposal':'📄','Follow-Up':'📅','Other':'•' }[type] || '•';
  }

  function openEditSheet(lead) {
    const body = UI.openSheet(`
      <div class="sheet-title">Edit Lead<button class="icon-btn" onclick="UI.closeSheet()">✕</button></div>
      <form id="lead-edit-form">
        <div class="field"><label>Company / Customer Name</label><input required name="companyName" value="${GH.escapeHtml(lead.companyName || '')}" /></div>
        <div class="field"><label>Contact Person</label><input name="contactPerson" value="${GH.escapeHtml(lead.contactPerson || '')}" /></div>
        <div class="field-row">
          <div class="field"><label>Phone</label><input name="phone" value="${GH.escapeHtml(lead.phone || '')}" /></div>
          <div class="field"><label>WhatsApp</label><input name="whatsapp" value="${GH.escapeHtml(lead.whatsapp || '')}" /></div>
        </div>
        <div class="field"><label>Email</label><input name="email" type="email" value="${GH.escapeHtml(lead.email || '')}" /></div>
        <div class="field-row">
          <div class="field"><label>City</label><input name="city" value="${GH.escapeHtml(lead.city || '')}" /></div>
          <div class="field"><label>Business Type</label><input name="businessType" value="${GH.escapeHtml(lead.businessType || '')}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Estimated Deal Value</label><input name="dealValue" type="number" value="${lead.dealValue || ''}" /></div>
          <div class="field"><label>Probability %</label><input name="probability" type="number" min="0" max="100" value="${lead.probability || ''}" /></div>
        </div>
        <div class="field"><label>Expected Closing Date</label><input name="expectedClosingDate" type="date" value="${lead.expectedClosingDate ? dayjs(lead.expectedClosingDate).format('YYYY-MM-DD') : ''}" /></div>
        <div class="field"><label>Notes</label><textarea name="notes">${GH.escapeHtml(lead.notes || '')}</textarea></div>
        <button type="submit" class="btn btn-primary btn-block">Save Changes</button>
      </form>
    `);
    body.querySelector('#lead-edit-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      data.id = lead.id;
      if (data.expectedClosingDate) data.expectedClosingDate = new Date(data.expectedClosingDate).getTime();
      await Repo.saveLead(data, Auth.currentUser());
      UI.closeSheet();
      UI.success('Lead updated');
      renderDetail({ id: lead.id });
    });
  }

  return { openQuickAddSheet, renderList, renderDetail, contactWhatsApp, contactCall, contactSms, contactEmail, __setFilter: () => {} };
})();

window.Leads = Leads;
