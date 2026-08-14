// =========================================================
// D POS Sales CRM — Daily Report
// =========================================================

const Reports = (() => {
  let currentData = null;

  async function render() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>${Auth.isManagerOrAdmin() ? 'Team Report' : 'Daily Report'}</h1></div>
      <div class="screen">
        <div class="field"><label>Date</label><input type="date" id="report-date" value="${dayjs().format('YYYY-MM-DD')}" /></div>
        <div id="report-body"><div class="skel skel-card" style="height:220px;"></div></div>
        <div style="display:flex; gap:8px; margin-top:14px; flex-wrap:wrap;">
          <button class="btn" style="flex:1; min-width:120px;" onclick="Reports.downloadPdf()">📄 Download PDF</button>
          <button class="btn" style="flex:1; min-width:120px;" onclick="Reports.shareWhatsApp()">💬 Share on WhatsApp</button>
        </div>
      </div>`;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);
    GH.$('#report-date').addEventListener('change', (e) => buildReport(e.target.value));
    await buildReport(dayjs().format('YYYY-MM-DD'));
  }

  async function buildReport(dateStr) {
    const u = Auth.currentUser();
    const dayStart = dayjs(dateStr).startOf('day').valueOf();
    const dayEnd = dayjs(dateStr).endOf('day').valueOf();
    const scope = Auth.isManagerOrAdmin() ? {} : { salespersonId: u.id };

    const [allLeads, allActs, allFus] = await Promise.all([Repo.listLeads(), Repo.listActivities(), Repo.listFollowups()]);
    const leads = Auth.isManagerOrAdmin() ? allLeads : allLeads.filter(l => l.assignedTo === u.id);
    const acts = (Auth.isManagerOrAdmin() ? allActs : allActs.filter(a => a.salespersonId === u.id)).filter(a => a.createdAt >= dayStart && a.createdAt <= dayEnd);
    const fus = Auth.isManagerOrAdmin() ? allFus : allFus.filter(f => f.salespersonId === u.id);

    const newLeadsToday = leads.filter(l => l.createdAt >= dayStart && l.createdAt <= dayEnd);
    const byType = t => acts.filter(a => a.type === t).length;
    const dueToday = fus.filter(f => f.dueDate >= dayStart && f.dueDate <= dayEnd);
    const completedToday = fus.filter(f => f.status === 'Completed' && f.completedAt >= dayStart && f.completedAt <= dayEnd);
    const pendingNow = fus.filter(f => f.status === 'Pending');
    const overdueNow = fus.filter(f => Repo.followupBucket(f.dueDate, f.status) === 'overdue');
    const rescheduled = fus.filter(f => f.status === 'Rescheduled');

    const wonToday = leads.filter(l => l.status === 'Won' && l.updatedAt >= dayStart && l.updatedAt <= dayEnd);
    const expectedRevenue = leads.filter(l => !['Won','Lost'].includes(l.status)).reduce((s,l)=>s+GH.toNum(l.dealValue)*(GH.toNum(l.probability)/100||1),0);
    const wonRevenue = wonToday.reduce((s,l)=>s+GH.toNum(l.dealValue),0);

    const target = await Repo.getTargets(u.id, dateStr);

    currentData = {
      dateStr, salesperson: u.name,
      newLeads: newLeadsToday.length, calls: byType('Phone Call'), whatsapp: byType('WhatsApp'), sms: byType('SMS'),
      emails: byType('Email'), meetings: byType('Meeting'), demos: byType('Demo'), siteVisits: byType('Site Visit'),
      fuDue: dueToday.length, fuCompleted: completedToday.length, fuPending: pendingNow.length, fuOverdue: overdueNow.length, fuRescheduled: rescheduled.length,
      newOpps: newLeadsToday.length, qualified: leads.filter(l=>l.status==='Qualified').length, proposals: leads.filter(l=>l.status==='Proposal Sent').length,
      negotiations: leads.filter(l=>l.status==='Negotiation').length, won: wonToday.length, lost: leads.filter(l=>l.status==='Lost' && l.updatedAt>=dayStart && l.updatedAt<=dayEnd).length,
      expectedRevenue, wonRevenue, target
    };

    GH.$('#report-body').innerHTML = `
      <div class="section-title"><span>Sales Activity</span></div>
      <div class="card">${row('New Leads', currentData.newLeads)}${row('Calls', currentData.calls)}${row('WhatsApp', currentData.whatsapp)}${row('SMS', currentData.sms)}${row('Emails', currentData.emails)}${row('Meetings', currentData.meetings)}${row('Demos', currentData.demos)}${row('Site Visits', currentData.siteVisits)}</div>
      <div class="section-title" style="margin-top:14px;"><span>Follow-Ups</span></div>
      <div class="card">${row('Due', currentData.fuDue)}${row('Completed', currentData.fuCompleted)}${row('Pending', currentData.fuPending)}${row('Overdue', currentData.fuOverdue)}${row('Rescheduled', currentData.fuRescheduled)}</div>
      <div class="section-title" style="margin-top:14px;"><span>Pipeline</span></div>
      <div class="card">${row('New Opportunities', currentData.newOpps)}${row('Qualified', currentData.qualified)}${row('Proposals', currentData.proposals)}${row('Negotiations', currentData.negotiations)}${row('Won', currentData.won)}${row('Lost', currentData.lost)}</div>
      <div class="section-title" style="margin-top:14px;"><span>Revenue</span></div>
      <div class="card">${row('Expected Revenue', Fmt.money(currentData.expectedRevenue))}${row('Won Revenue', Fmt.money(currentData.wonRevenue))}</div>
      <div class="section-title" style="margin-top:14px;"><span>Targets</span></div>
      <div class="card">${row('Calls', `${currentData.calls} / ${target.calls}`)}${row('WhatsApp', `${currentData.whatsapp} / ${target.whatsapp}`)}${row('Leads', `${currentData.newLeads} / ${target.leads}`)}${row('Follow-Ups', `${currentData.fuCompleted} / ${target.followups}`)}${row('Meetings', `${currentData.meetings} / ${target.meetings}`)}${row('Revenue', `${Fmt.money(currentData.wonRevenue)} / ${Fmt.money(target.revenue)}`)}</div>
    `;
  }
  function row(label, value) {
    return `<div style="display:flex; justify-content:space-between; padding:7px 0; border-bottom:1px solid var(--c-line); font-size:13px;"><span class="text-faint">${label}</span><span style="font-weight:700;">${value}</span></div>`;
  }

  function downloadPdf() {
    if (!currentData || !window.jspdf) { UI.error('Report not ready'); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const d = currentData;
    let y = 18;
    doc.setFontSize(14); doc.text('D POS TECHNOLOGIES', 14, y); y += 7;
    doc.setFontSize(11); doc.text('Daily Sales Activity Report', 14, y); y += 8;
    doc.setFontSize(10);
    doc.text(`Salesperson: ${d.salesperson}`, 14, y); y += 6;
    doc.text(`Date: ${dayjs(d.dateStr).format('DD MMM YYYY')}`, 14, y); y += 10;

    const section = (title, rows) => {
      doc.setFontSize(11); doc.setFont(undefined, 'bold'); doc.text(title, 14, y); y += 6;
      doc.setFontSize(10); doc.setFont(undefined, 'normal');
      rows.forEach(([k, v]) => { doc.text(`${k}: ${v}`, 16, y); y += 5.5; });
      y += 4;
    };
    section('Sales Activity', [['New Leads', d.newLeads], ['Calls', d.calls], ['WhatsApp', d.whatsapp], ['SMS', d.sms], ['Emails', d.emails], ['Meetings', d.meetings], ['Demos', d.demos], ['Site Visits', d.siteVisits]]);
    section('Follow-Ups', [['Due', d.fuDue], ['Completed', d.fuCompleted], ['Pending', d.fuPending], ['Overdue', d.fuOverdue], ['Rescheduled', d.fuRescheduled]]);
    section('Pipeline', [['New Opportunities', d.newOpps], ['Qualified', d.qualified], ['Proposals', d.proposals], ['Negotiations', d.negotiations], ['Won', d.won], ['Lost', d.lost]]);
    section('Revenue', [['Expected Revenue', Fmt.money(d.expectedRevenue)], ['Won Revenue', Fmt.money(d.wonRevenue)]]);
    section('Target Achievement', [['Calls', `${d.calls}/${d.target.calls}`], ['WhatsApp', `${d.whatsapp}/${d.target.whatsapp}`], ['Leads', `${d.newLeads}/${d.target.leads}`], ['Follow-Ups', `${d.fuCompleted}/${d.target.followups}`], ['Meetings', `${d.meetings}/${d.target.meetings}`]]);

    doc.save(`DPOS-Daily-Report-${d.salesperson.replace(/\s/g,'')}-${d.dateStr}.pdf`);
  }

  function shareWhatsApp() {
    if (!currentData) return;
    const d = currentData;
    const msg = `Assalam-o-Alaikum,\n\nD POS Technologies\nDaily Sales Report\n\nSalesperson: ${d.salesperson}\nDate: ${dayjs(d.dateStr).format('DD-MMM-YYYY')}\n\nNew Leads: ${d.newLeads}\nCalls: ${d.calls}\nWhatsApp: ${d.whatsapp}\nMeetings: ${d.meetings}\nFollow-Ups Completed: ${d.fuCompleted}\nWon Deals: ${d.won}\nRevenue: ${Fmt.money(d.wonRevenue)}\n\nDetailed report is available in the downloaded PDF file.`;
    const link = GH.waLink('', msg, (window.__settings||{}).countryCode || '92');
    window.open(link, '_blank');
  }

  return { render, downloadPdf, shareWhatsApp };
})();

window.Reports = Reports;
