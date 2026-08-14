// =========================================================
// Glowdesk — Formatting utilities
// =========================================================

const Fmt = {
  currencySymbol() {
    const map = { PKR: 'Rs', USD: '$', EUR: '€', GBP: '£', INR: '₹', AED: 'AED', SAR: 'SAR' };
    return map[window.__settings?.currency] || 'Rs';
  },
  money(n) {
    n = Number(n) || 0;
    const sym = Fmt.currencySymbol();
    return `${sym} ${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  },
  date(ts, fmt = 'DD MMM YYYY') {
    if (!ts) return '—';
    return dayjs(ts).format(fmt);
  },
  dateTime(ts) {
    if (!ts) return '—';
    return dayjs(ts).format('DD MMM YYYY, hh:mm A');
  },
  relative(ts) {
    if (!ts) return '—';
    const d = dayjs(ts);
    const now = dayjs();
    const diff = d.diff(now, 'day');
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    if (diff > 0) return `In ${diff} days`;
    return `${Math.abs(diff)} days ago`;
  }
};

window.Fmt = Fmt;
