// =========================================================
// Glowdesk — Toast & dialog helpers (built on SweetAlert2)
// =========================================================

const UI = (() => {
  const toastMixin = Swal.mixin({
    toast: true,
    position: 'top',
    showConfirmButton: false,
    timer: 2200,
    timerProgressBar: true,
    didOpen: (t) => {
      t.addEventListener('mouseenter', Swal.stopTimer);
      t.addEventListener('mouseleave', Swal.resumeTimer);
    },
    customClass: { popup: 'gh-toast' }
  });

  function toast(message, icon = 'success') {
    toastMixin.fire({ icon, title: message });
  }

  function success(message) { toast(message, 'success'); }
  function error(message) { toast(message, 'error'); }
  function info(message) { toast(message, 'info'); }

  async function confirm({ title = 'Are you sure?', text = '', confirmText = 'Yes, continue', danger = false } = {}) {
    const res = await Swal.fire({
      title, text,
      icon: danger ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: 'Cancel',
      confirmButtonColor: danger ? '#D64545' : '#12615A',
      cancelButtonColor: '#8A928F',
      reverseButtons: true
    });
    return res.isConfirmed;
  }

  async function prompt({ title, inputLabel = '', placeholder = '', inputValue = '', confirmText = 'Save' } = {}) {
    const res = await Swal.fire({
      title, input: 'text', inputLabel, inputPlaceholder: placeholder, inputValue,
      showCancelButton: true, confirmButtonText: confirmText, confirmButtonColor: '#12615A',
      cancelButtonColor: '#8A928F'
    });
    return res.isConfirmed ? res.value : null;
  }

  function loading(title = 'Please wait…') {
    Swal.fire({ title, allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  }
  function closeLoading() { Swal.close(); }

  // Bottom sheet ----------------------------------------------------------
  let sheetEl, overlayEl;
  function ensureSheetHost() {
    if (sheetEl) return;
    overlayEl = GH.el(`<div class="overlay"></div>`);
    sheetEl = GH.el(`<div class="sheet"><div class="sheet-handle"></div><div class="sheet-body"></div></div>`);
    document.body.append(overlayEl, sheetEl);
    overlayEl.addEventListener('click', closeSheet);
  }
  function openSheet(innerHtml) {
    ensureSheetHost();
    sheetEl.querySelector('.sheet-body').innerHTML = innerHtml;
    requestAnimationFrame(() => {
      overlayEl.classList.add('open');
      sheetEl.classList.add('open');
    });
    return sheetEl.querySelector('.sheet-body');
  }
  function closeSheet() {
    if (!sheetEl) return;
    overlayEl.classList.remove('open');
    sheetEl.classList.remove('open');
  }

  return { toast, success, error, info, confirm, prompt, loading, closeLoading, openSheet, closeSheet };
})();

window.UI = UI;
