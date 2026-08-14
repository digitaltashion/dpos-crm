// =========================================================
// D POS Sales CRM — IndexedDB layer (Dexie)
// Single source of truth for all persisted data.
// Frontend-only app: all data lives in this browser's IndexedDB.
// =========================================================

const db = new Dexie('DPOSCrmDB');

db.version(1).stores({
  users: '++id, username, role, active',
  leads: '++id, companyName, customerName, phone, whatsapp, email, status, temperature, priority, assignedTo, source, nextFollowUpDate, createdAt',
  activities: '++id, leadId, salespersonId, type, date, createdAt',
  followups: '++id, leadId, salespersonId, dueDate, status, createdAt',
  pipelineHistory: '++id, leadId, changedAt',
  targets: '++id, salespersonId, period',
  auditLog: '++id, leadId, at',
  settings: 'id'
});

const LEAD_STATUSES = ['New', 'Contacted', 'Interested', 'Qualified', 'Demo Scheduled', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'Nurture'];
const PIPELINE_STAGES = ['New', 'Contacted', 'Interested', 'Qualified', 'Demo Scheduled', 'Proposal Sent', 'Negotiation', 'Won', 'Lost'];
const LEAD_SOURCES_DEFAULT = ['WhatsApp', 'Facebook', 'Instagram', 'Website', 'Referral', 'Phone', 'Walk-in', 'Existing Customer', 'Other'];
const ACTIVITY_TYPES = ['Phone Call', 'WhatsApp', 'SMS', 'Email', 'Meeting', 'Demo', 'Site Visit', 'Proposal', 'Follow-Up', 'Other'];
const ACTIVITY_OUTCOMES = ['Connected', 'No Answer', 'Interested', 'Not Interested', 'Callback Requested', 'Demo Scheduled', 'Proposal Requested', 'Negotiation', 'Won', 'Lost', 'Other'];

const Repo = {
  // ---- Users / Auth --------------------------------------------------
  async listUsers() { return db.users.toArray(); },
  async getUser(id) { return db.users.get(Number(id)); },
  async findUserByUsername(username) {
    return db.users.where('username').equalsIgnoreCase(username).first();
  },
  async saveUser(data) {
    if (data.id) { await db.users.update(Number(data.id), data); return Number(data.id); }
    data.createdAt = Date.now();
    return db.users.add(data);
  },
  async seedDefaultUsers() {
    const count = await db.users.count();
    if (count > 0) return;
    await db.users.bulkAdd([
      { username: 'admin', password: 'admin123', name: 'Admin User', role: 'admin', phone: '', active: true, createdAt: Date.now() },
      { username: 'manager', password: 'manager123', name: 'Sales Manager', role: 'manager', phone: '', active: true, createdAt: Date.now() },
      { username: 'ali', password: 'sales123', name: 'Ali', role: 'salesperson', phone: '', active: true, createdAt: Date.now() }
    ]);
  },

  // ---- Leads / Customers ----------------------------------------------
  async listLeads({ assignedTo = null } = {}) {
    let all = await db.leads.orderBy('createdAt').reverse().toArray();
    if (assignedTo) all = all.filter(l => l.assignedTo === assignedTo);
    return all;
  },
  async getLead(id) { return db.leads.get(Number(id)); },
  async findDuplicateLead({ phone, whatsapp, email }) {
    const all = await db.leads.toArray();
    return all.find(l =>
      (phone && l.phone && l.phone.replace(/\D/g, '') === String(phone).replace(/\D/g, '')) ||
      (whatsapp && l.whatsapp && l.whatsapp.replace(/\D/g, '') === String(whatsapp).replace(/\D/g, '')) ||
      (email && l.email && l.email.toLowerCase() === String(email).toLowerCase())
    );
  },
  async saveLead(data, actor) {
    const now = Date.now();
    if (data.id) {
      const id = Number(data.id);
      const before = await db.leads.get(id);
      data.updatedBy = actor?.name || 'system';
      data.updatedAt = now;
      await db.leads.update(id, data);
      if (before && before.status !== data.status) {
        await Repo.logStageChange(id, before.status, data.status, actor);
      }
      await Repo.logAudit(id, `Lead updated by ${actor?.name || 'system'}`, actor);
      return id;
    }
    data.createdBy = actor?.name || 'system';
    data.createdAt = now;
    data.status = data.status || 'New';
    const id = await db.leads.add(data);
    await Repo.logAudit(id, `Lead created by ${actor?.name || 'system'}`, actor);
    return id;
  },
  async deleteLead(id) { await db.leads.delete(Number(id)); },

  async logStageChange(leadId, prevStage, newStage, actor) {
    await db.pipelineHistory.add({ leadId: Number(leadId), prevStage, newStage, changedBy: actor?.name || 'system', changedAt: Date.now() });
    await Repo.logAudit(leadId, `Status changed: ${prevStage} → ${newStage}`, actor);
  },
  async logAudit(leadId, details, actor) {
    await db.auditLog.add({ leadId: Number(leadId), details, by: actor?.name || 'system', at: Date.now() });
  },
  async leadHistory(leadId) {
    return db.auditLog.where('leadId').equals(Number(leadId)).reverse().sortBy('at');
  },

  // ---- Activities -------------------------------------------------------
  async listActivities({ leadId = null, salespersonId = null } = {}) {
    let all = await db.activities.orderBy('createdAt').reverse().toArray();
    if (leadId) all = all.filter(a => a.leadId === Number(leadId));
    if (salespersonId) all = all.filter(a => a.salespersonId === salespersonId);
    return all;
  },
  async addActivity(data, actor) {
    data.salespersonId = data.salespersonId || actor?.id;
    data.createdBy = actor?.name || 'system';
    data.createdAt = Date.now();
    const id = await db.activities.add(data);
    if (data.leadId) {
      await db.leads.update(Number(data.leadId), { lastContactDate: Date.now() });
      await Repo.logAudit(data.leadId, `${data.type} activity logged`, actor);
    }
    return id;
  },

  // ---- Follow-ups ---------------------------------------------------------
  async listFollowups({ salespersonId = null, status = null } = {}) {
    let all = await db.followups.orderBy('dueDate').toArray();
    if (salespersonId) all = all.filter(f => f.salespersonId === salespersonId);
    if (status) all = all.filter(f => f.status === status);
    return all;
  },
  async addFollowup(data, actor) {
    data.salespersonId = data.salespersonId || actor?.id;
    data.status = data.status || 'Pending';
    data.createdAt = Date.now();
    const id = await db.followups.add(data);
    if (data.leadId) await db.leads.update(Number(data.leadId), { nextFollowUpDate: data.dueDate });
    return id;
  },
  async completeFollowup(id, { outcome, notes, nextFollowUpDate } = {}, actor) {
    const fu = await db.followups.get(Number(id));
    await db.followups.update(Number(id), { status: 'Completed', completedAt: Date.now(), outcome, notes });
    if (fu?.leadId) {
      await Repo.addActivity({ leadId: fu.leadId, type: 'Follow-Up', date: Date.now(), outcome, notes }, actor);
      if (nextFollowUpDate) {
        await Repo.addFollowup({ leadId: fu.leadId, salespersonId: fu.salespersonId, dueDate: nextFollowUpDate, priority: fu.priority, purpose: fu.purpose }, actor);
      }
    }
  },
  async rescheduleFollowup(id, newDate) {
    await db.followups.update(Number(id), { status: 'Rescheduled', dueDate: newDate });
  },
  followupBucket(dueDate, status) {
    if (status === 'Completed') return 'completed';
    const d = dayjs(dueDate).startOf('day');
    const today = dayjs().startOf('day');
    if (d.isBefore(today)) return 'overdue';
    if (d.isSame(today)) return 'today';
    if (d.isSame(today.add(1, 'day'))) return 'tomorrow';
    return 'upcoming';
  },

  // ---- Targets ------------------------------------------------------------
  async getTargets(salespersonId, period) {
    const all = await db.targets.where({ salespersonId, period }).toArray();
    return all[0] || { salespersonId, period, calls: 50, whatsapp: 30, leads: 10, followups: 25, meetings: 5, revenue: 100000 };
  },
  async saveTargets(data) {
    const existing = await db.targets.where({ salespersonId: data.salespersonId, period: data.period }).first();
    if (existing) { await db.targets.update(existing.id, data); return existing.id; }
    return db.targets.add(data);
  },

  // ---- Settings -------------------------------------------------------------
  async getSettings() {
    let s = await db.settings.get(1);
    if (!s) {
      s = { id: 1, companyName: 'D POS Technologies', countryCode: '92', currency: 'PKR', leadSources: LEAD_SOURCES_DEFAULT };
      await db.settings.put(s);
    }
    return s;
  },
  async saveSettings(data) { data.id = 1; await db.settings.put(data); return data; }
};

window.db = db;
window.Repo = Repo;
window.LEAD_STATUSES = LEAD_STATUSES;
window.PIPELINE_STAGES = PIPELINE_STAGES;
window.ACTIVITY_TYPES = ACTIVITY_TYPES;
window.ACTIVITY_OUTCOMES = ACTIVITY_OUTCOMES;
