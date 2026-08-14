// =========================================================
// Glowdesk — Generic helpers
// =========================================================

function $(sel, ctx = document) { return ctx.querySelector(sel); }
function $all(sel, ctx = document) { return Array.from(ctx.querySelectorAll(sel)); }

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function debounce(fn, wait = 250) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}

// Global event delegation for ripple effect on any .btn / .icon-btn / .list-item / .card-tap
document.addEventListener('pointerdown', (e) => {
  const target = e.target.closest('.btn, .icon-btn, .list-item, .card-tap, .nav-item, .chip, .fab');
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 1.4;
  const ripple = document.createElement('span');
  const isLight = target.classList.contains('btn-primary') || target.classList.contains('fab') || target.classList.contains('btn-brass');
  ripple.className = 'ripple' + (isLight ? '' : ' dark');
  ripple.style.width = ripple.style.height = size + 'px';
  ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
  ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
  const prevPos = getComputedStyle(target).position;
  if (prevPos === 'static') target.style.position = 'relative';
  target.style.overflow = target.style.overflow || 'hidden';
  target.appendChild(ripple);
  setTimeout(() => ripple.remove(), 600);
}, { passive: true });

function haptic(ms = 8) {
  if (navigator.vibrate) navigator.vibrate(ms);
}

function toNum(v, def = 0) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : def;
}

// Lightweight virtual scrolling for long lists (customers/products/bills).
// Only kicks in above `threshold` items; smaller lists render normally so
// they keep their stagger-in animation. Relies on window scroll (the app
// shell scrolls as a whole page, not an inner container), so callers should
// invoke the returned `update` function from their own window.onscroll
// handler alongside anything else they need (e.g. topbar shadow toggle).
function virtualList({ container, items, itemHeight, renderItem, threshold = 60, buffer = 8 }) {
  if (items.length <= threshold) {
    container.innerHTML = items.map(renderItem).join('');
    return { update() {}, isVirtual: false };
  }
  container.innerHTML = '';
  container.style.position = 'relative';
  const spacer = el(`<div style="position:relative; height:${items.length * itemHeight}px;"></div>`);
  const viewport = el(`<div style="position:absolute; top:0; left:0; right:0; will-change:transform;"></div>`);
  spacer.appendChild(viewport);
  container.appendChild(spacer);

  function update() {
    const rect = container.getBoundingClientRect();
    const scrollTop = Math.max(0, -rect.top);
    const viewportH = window.innerHeight || 800;
    const startIdx = Math.max(0, Math.floor(scrollTop / itemHeight) - buffer);
    const visibleCount = Math.ceil(viewportH / itemHeight) + buffer * 2;
    const endIdx = Math.min(items.length, startIdx + visibleCount);
    viewport.style.transform = `translateY(${startIdx * itemHeight}px)`;
    viewport.innerHTML = items.slice(startIdx, endIdx).map(renderItem).join('');
  }
  update();
  return { update, isVirtual: true };
}

// On-demand <script> loader used for route-level code splitting (see
// router.js / app.js). Caches in-flight and completed loads so the same
// module file is never fetched or executed twice.
const __loadedScripts = new Map();
function loadScript(src) {
  if (__loadedScripts.has(src)) return __loadedScripts.get(src);
  const promise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => { __loadedScripts.delete(src); reject(new Error('Failed to load ' + src)); };
    document.head.appendChild(s);
  });
  __loadedScripts.set(src, promise);
  return promise;
}
async function loadScripts(list) {
  await Promise.all(list.map(loadScript));
}

// Build a wa.me link from a local phone number + message.
// Assumes Pakistani numbers by default (0xxx-xxxxxxx -> 92xxxxxxxxxx) since
// that's this app's default currency/market; adjust countryCode as needed.
function waLink(phone, message, countryCode = '92') {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) {
    const text = encodeURIComponent(message || '');
    return `https://wa.me/?text=${text}`;
  }
  if (digits.startsWith('0')) digits = countryCode + digits.slice(1);
  else if (!digits.startsWith(countryCode) && digits.length <= 11) digits = countryCode + digits;
  const text = encodeURIComponent(message || '');
  return `https://wa.me/${digits}?text=${text}`;
}

window.GH = window.GH || {};
Object.assign(window.GH, { $, $all, el, escapeHtml, debounce, uuid, initials, haptic, toNum, virtualList, loadScript, loadScripts, waLink });

