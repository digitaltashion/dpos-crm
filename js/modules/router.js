// =========================================================
// D POS Sales CRM — Router
// Lightweight hash router: #/route/param
// =========================================================

const Router = (() => {
  const routes = [];
  let current = null;

  function register(pattern, handler) {
    const paramNames = [];
    const regexStr = pattern.replace(/:[^/]+/g, (m) => {
      paramNames.push(m.slice(1));
      return '([^/]+)';
    });
    routes.push({ regex: new RegExp('^' + regexStr + '$'), paramNames, handler, pattern });
  }

  function parse(hash) {
    let path = hash.replace(/^#/, '');
    if (!path.startsWith('/')) path = '/' + path;
    const [pathname, query] = path.split('?');
    const params = {};
    if (query) new URLSearchParams(query).forEach((v, k) => params[k] = v);
    return { pathname, params };
  }

  function showChunkLoading(main) {
    main.innerHTML = `
      <div class="screen" style="padding-top:40vh; text-align:center;">
        <div class="spin" style="width:28px; height:28px; margin:0 auto; border:3px solid var(--c-line); border-top-color:var(--c-primary); border-radius:50%;"></div>
      </div>`;
  }

  async function resolve() {
    const { pathname, params } = parse(location.hash || '#/dashboard');

    if (!Auth.isLoggedIn() && pathname !== '/login') {
      if (typeof App !== 'undefined' && App.renderLogin) App.renderLogin();
      return;
    }
    if (Auth.isLoggedIn() && pathname === '/login') {
      navigate('/dashboard');
      return;
    }
    if (pathname === '/login') { App.renderLogin(); return; }

    for (const r of routes) {
      const m = pathname.match(r.regex);
      if (m) {
        r.paramNames.forEach((name, i) => params[name] = m[i + 1]);
        current = r.pattern;
        const main = GH.$('#screen-root');
        if (!main) { await App.init(true); return; }
        try {
          const isLazy = typeof r.handler === 'object' && r.handler.src;
          if (isLazy) {
            const srcList = Array.isArray(r.handler.src) ? r.handler.src : [r.handler.src];
            showChunkLoading(main);
            await GH.loadScripts(srcList);
          }
          main.classList.remove('page-enter');
          void main.offsetWidth;
          main.classList.add('page-enter');
          const run = isLazy ? r.handler.run : r.handler;
          await run(params);
        } catch (err) {
          console.error('Route error', err);
          main.innerHTML = `<div class="empty-state"><h3>Something went wrong</h3><p>${GH.escapeHtml(err.message || '')}</p></div>`;
        }
        setActiveNav(pathname);
        window.scrollTo(0, 0);
        return;
      }
    }
    navigate('/dashboard');
  }

  function setActiveNav(pathname) {
    const root = pathname.split('/')[1] || 'dashboard';
    GH.$all('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.route === root));
  }

  function navigate(path) {
    if (location.hash === '#' + path) resolve();
    else location.hash = path;
  }

  function init() {
    window.addEventListener('hashchange', resolve);
    resolve();
  }

  return { register, navigate, init, get current() { return current; } };
})();

window.Router = Router;
