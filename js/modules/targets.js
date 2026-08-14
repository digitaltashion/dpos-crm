// =========================================================
// D POS Sales CRM — Daily Targets
// =========================================================

const Targets = (() => {
  async function render() {
    const u = Auth.currentUser();
    const root = GH.$('#screen-root');
    root.innerHTML = `<div class="topbar" id="topbar"><h1>Targets</h1></div><div class="screen" id="targets-body"><div class="skel skel-card"></div></div>`;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    const period = dayjs().format('YYYY-MM-DD');
    const isMgr = Auth.isManagerOrAdmin();
    let salespeople = [u];
    if (isMgr) salespeople = (await Repo.listUsers()).filter(x => x.role === 'salesperson');

    const rows = [];
    for (const sp of salespeople) {
      const t = await Repo.getTargets(sp.id, period);
      rows.push({ sp, t });
    }

    GH.$('#targets-body').innerHTML = rows.map(({ sp, t }) => `
      <div class="card" style="margin-bottom:14px;">
        <div style="font-weight:700; margin-bottom:10px;">${GH.escapeHtml(sp.name)} — Today's Targets</div>
        <form data-uid="${sp.id}" class="target-form">
          ${field('Calls', 'calls', t.calls)}
          ${field('WhatsApp', 'whatsapp', t.whatsapp)}
          ${field('New Leads', 'leads', t.leads)}
          ${field('Follow-Ups', 'followups', t.followups)}
          ${field('Meetings', 'meetings', t.meetings)}
          ${field('Revenue (Rs.)', 'revenue', t.revenue)}
          ${isMgr || sp.id === u.id ? `<button type="submit" class="btn btn-primary btn-block" style="margin-top:8px;">Save Targets</button>` : ''}
        </form>
      </div>`).join('');

    GH.$all('.target-form').forEach(form => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const data = Object.fromEntries(fd.entries());
        Object.keys(data).forEach(k => data[k] = GH.toNum(data[k]));
        data.salespersonId = Number(e.target.dataset.uid);
        data.period = period;
        await Repo.saveTargets(data);
        UI.success('Targets saved');
      });
    });
  }
  function field(label, name, value) {
    return `<div class="field"><label>${label}</label><input type="number" name="${name}" value="${value}" /></div>`;
  }
  return { render };
})();

window.Targets = Targets;
