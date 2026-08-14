// =========================================================
// D POS Sales CRM — Data Export (Manager/Admin)
// =========================================================

const ExportPage = (() => {
  async function render() {
    const root = GH.$('#screen-root');
    const users = (await Repo.listUsers()).filter(u => u.role === 'salesperson');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Export Data</h1></div>
      <div class="screen">
        <div class="field"><label>Dataset</label>
          <select id="exp-dataset"><option value="leads">Leads</option><option value="activities">Activities</option><option value="followups">Follow-Ups</option></select>
        </div>
        <div class="field"><label>Salesperson</label>
          <select id="exp-sp"><option value="">All</option>${users.map(u=>`<option value="${u.id}">${GH.escapeHtml(u.name)}</option>`).join('')}</select>
        </div>
        <div class="field-row">
          <div class="field"><label>From</label><input type="date" id="exp-from" /></div>
          <div class="field"><label>To</label><input type="date" id="exp-to" /></div>
        </div>
        <button class="btn btn-primary btn-block" onclick="ExportPage.exportCsv()">Download CSV</button>
      </div>`;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);
  }

  function toCsv(rows) {
    if (!rows.length) return '';
    const headers = Object.keys(rows[0]);
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    return [headers.join(','), ...rows.map(r => headers.map(h => esc(r[h])).join(','))].join('\n');
  }

  async function exportCsv() {
    const dataset = GH.$('#exp-dataset').value;
    const sp = GH.$('#exp-sp').value;
    const from = GH.$('#exp-from').value ? dayjs(GH.$('#exp-from').value).startOf('day').valueOf() : null;
    const to = GH.$('#exp-to').value ? dayjs(GH.$('#exp-to').value).endOf('day').valueOf() : null;

    let rows = [];
    if (dataset === 'leads') rows = await Repo.listLeads();
    if (dataset === 'activities') rows = await Repo.listActivities();
    if (dataset === 'followups') rows = await Repo.listFollowups();

    const spField = dataset === 'leads' ? 'assignedTo' : 'salespersonId';
    const dateField = dataset === 'leads' ? 'createdAt' : dataset === 'activities' ? 'createdAt' : 'dueDate';
    if (sp) rows = rows.filter(r => String(r[spField]) === sp);
    if (from) rows = rows.filter(r => r[dateField] >= from);
    if (to) rows = rows.filter(r => r[dateField] <= to);

    if (!rows.length) { UI.info('No data for these filters'); return; }
    const csv = toCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `DPOS-${dataset}-${dayjs().format('YYYY-MM-DD')}.csv`;
    a.click();
    UI.success('Export downloaded');
  }

  return { render, exportCsv };
})();

window.ExportPage = ExportPage;
