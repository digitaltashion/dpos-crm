// =========================================================
// D POS Sales CRM — Pipeline (Kanban)
// =========================================================

const Pipeline = (() => {
  async function render() {
    const root = GH.$('#screen-root');
    root.innerHTML = `
      <div class="topbar" id="topbar"><h1>Pipeline</h1></div>
      <div class="screen" id="pipeline-body" style="padding-left:8px; padding-right:8px;">
        <div class="skel skel-card" style="height:300px;"></div>
      </div>`;
    window.onscroll = () => GH.$('#topbar').classList.toggle('raised', window.scrollY > 4);

    let leads = await Repo.listLeads();
    leads = Auth.scopeToUser(leads);
    const stages = PIPELINE_STAGES;

    GH.$('#pipeline-body').innerHTML = `
      <div style="display:flex; gap:12px; overflow-x:auto; padding-bottom:12px;">
        ${stages.map(stage => `
          <div style="min-width:220px; flex:0 0 220px;">
            <div style="font-weight:700; font-size:12.5px; text-transform:uppercase; letter-spacing:.03em; color:var(--c-ink-soft); margin-bottom:8px; display:flex; justify-content:space-between;">
              <span>${stage}</span><span class="text-faint">${leads.filter(l=>l.status===stage).length}</span>
            </div>
            <div class="kanban-col" data-stage="${stage}" style="min-height:60px; display:flex; flex-direction:column; gap:8px;">
              ${leads.filter(l => l.status === stage).map(cardHtml).join('')}
            </div>
          </div>`).join('')}
      </div>`;

    if (window.Sortable) {
      GH.$all('.kanban-col').forEach(col => {
        Sortable.create(col, {
          group: 'pipeline', animation: 150,
          onEnd: async (evt) => {
            const leadId = Number(evt.item.dataset.leadId);
            const newStage = evt.to.dataset.stage;
            const lead = leads.find(l => l.id === leadId);
            if (lead && lead.status !== newStage) {
              await Repo.saveLead({ id: leadId, status: newStage }, Auth.currentUser());
              UI.success(`Moved to ${newStage}`);
              lead.status = newStage;
            }
          }
        });
      });
    }
  }

  function cardHtml(l) {
    return `<div class="card card-tap" data-lead-id="${l.id}" style="padding:12px; cursor:grab;" onclick="Router.navigate('/leads/${l.id}')">
      <div style="font-weight:700; font-size:13px;">${GH.escapeHtml(l.companyName || l.customerName || 'Untitled')}</div>
      <div class="text-faint" style="font-size:11.5px; margin-top:2px;">${l.dealValue ? Fmt.money(l.dealValue) : '—'} · ${l.probability ? l.probability + '%' : '—'}</div>
      <div style="display:flex; justify-content:space-between; margin-top:8px; font-size:11px;">
        <span class="badge badge-neutral">${l.priority || 'Medium'}</span>
        <span class="text-faint">${l.nextFollowUpDate ? Fmt.date(l.nextFollowUpDate) : ''}</span>
      </div>
    </div>`;
  }

  return { render };
})();

window.Pipeline = Pipeline;
