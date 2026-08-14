// =========================================================
// D POS Sales CRM — Auth (frontend-only session)
// No backend: credentials + session live in this browser's
// IndexedDB/localStorage only. Good enough for a single-device
// / demo deployment; NOT a substitute for real server-side auth
// if this app is ever pointed at a shared/multi-device backend.
// =========================================================

const Auth = (() => {
  const SESSION_KEY = 'dpos_crm_session';

  function currentUser() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
    catch { return null; }
  }

  async function login(username, password) {
    const user = await Repo.findUserByUsername(username.trim());
    if (!user || !user.active) return { ok: false, reason: 'Invalid username or password' };
    if (user.password !== password) return { ok: false, reason: 'Invalid username or password' };
    const session = { id: user.id, username: user.username, name: user.name, role: user.role };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, user: session };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    location.hash = '#/login';
    location.reload();
  }

  function isLoggedIn() { return !!currentUser(); }
  function hasRole(...roles) {
    const u = currentUser();
    return !!u && roles.includes(u.role);
  }
  function isManagerOrAdmin() { return hasRole('manager', 'admin'); }

  // Scope a list of records to the current user's own data unless they're
  // manager/admin (who see the whole team). UI-level convenience only —
  // there is no backend here to enforce this server-side (see note above).
  function scopeToUser(records, field = 'assignedTo') {
    const u = currentUser();
    if (!u) return [];
    if (isManagerOrAdmin()) return records;
    return records.filter(r => r[field] === u.id);
  }

  return { currentUser, login, logout, isLoggedIn, hasRole, isManagerOrAdmin, scopeToUser };
})();

window.Auth = Auth;
