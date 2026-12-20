/* Jedd Fehr — Resume Brief
   Lightweight vanilla JS: copy email, resume PDF fallback, focus toggle. */

(() => {
  'use strict';

  const EMAIL = 'jedd.fehr@gmail.com';
  const FOCUS_LABELS = { all: 'All', leadership: 'Leadership & Ops', data: 'Data & Tech' };
  const FOCUS_KEYS = Object.keys(FOCUS_LABELS);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ------------------------------------------------------------------ *
   * Focus toggle (ALL | LEADERSHIP & OPS | DATA & TECH)
   * ------------------------------------------------------------------ */

  const pills = Array.from(document.querySelectorAll('.pill[data-focus]'));
  const filterItems = Array.from(document.querySelectorAll('[data-filter-item][data-tags]'));
  const filterSections = Array.from(document.querySelectorAll('[data-filter-section]'));
  const countEl = document.getElementById('focus-count');
  const statusEl = document.getElementById('focus-status');

  let activeFocus = 'all';
  let focusBeforePrint = null;

  function matchesFocus(tags, focus) {
    return focus === 'all' || String(tags || '').split(/\s+/).includes(focus);
  }

  function animateIn(el) {
    if (reduceMotion.matches || typeof el.animate !== 'function') return;
    el.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      { duration: 220, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }
    );
  }

  function applyFocus(focus, options = {}) {
    if (FOCUS_KEYS.indexOf(focus) === -1) focus = 'all';
    const animate = options.animate !== false;
    const announce = options.announce !== false;

    activeFocus = focus;
    document.body.dataset.focus = focus;

    // Decide visibility first so sections collapse before items animate in.
    const visible = new Map();
    filterItems.forEach((item) => visible.set(item, matchesFocus(item.dataset.tags, focus)));

    filterSections.forEach((section) => {
      const ownTags = section.dataset.tags;
      const sectionAllowed = !ownTags || matchesFocus(ownTags, focus);
      const items = Array.from(section.querySelectorAll('[data-filter-item]'));
      const hasVisibleItem = items.some((item) => visible.get(item) === true);
      const hide = !sectionAllowed || (items.length > 0 && !hasVisibleItem);
      section.hidden = hide;
      section.classList.toggle('is-filtered-out', hide);
    });

    const counts = { role: 0, strength: 0, tool: 0 };
    filterItems.forEach((item) => {
      const show = visible.get(item) === true;
      const wasHidden = item.classList.contains('is-filtered-out');
      item.classList.toggle('is-filtered-out', !show);
      if (!show) return;
      const kind = item.dataset.filterItem;
      if (Object.prototype.hasOwnProperty.call(counts, kind)) counts[kind] += 1;
      if (animate && wasHidden) animateIn(item);
    });

    pills.forEach((pill) => {
      const isActive = pill.dataset.focus === focus;
      pill.classList.toggle('is-active', isActive);
      pill.setAttribute('aria-pressed', String(isActive));
      pill.tabIndex = isActive ? 0 : -1;
    });

    const parts = [];
    if (counts.role) parts.push(`${counts.role} ${counts.role === 1 ? 'role' : 'roles'}`);
    if (counts.strength) parts.push(`${counts.strength} ${counts.strength === 1 ? 'strength' : 'strengths'}`);
    if (counts.tool) parts.push(`${counts.tool} skill ${counts.tool === 1 ? 'group' : 'groups'}`);
    const summary = parts.join(' · ');
    if (countEl) countEl.textContent = summary.toUpperCase();

    if (announce && statusEl) {
      statusEl.textContent = focus === 'all'
        ? `Showing the full resume: ${summary}.`
        : `Focus: ${FOCUS_LABELS[focus]}. Showing ${summary}.`;
    }
  }

  pills.forEach((pill) => {
    pill.addEventListener('click', () => applyFocus(pill.dataset.focus));
  });

  const focusGroup = document.querySelector('.focus-group');
  if (focusGroup) {
    focusGroup.addEventListener('keydown', (event) => {
      const currentIndex = pills.findIndex((pill) => pill.dataset.focus === activeFocus);
      let nextIndex = null;

      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        nextIndex = (currentIndex + 1) % pills.length;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        nextIndex = (currentIndex - 1 + pills.length) % pills.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = pills.length - 1;
      }

      if (nextIndex === null) return;
      event.preventDefault();
      const next = pills[nextIndex];
      applyFocus(next.dataset.focus);
      next.focus();
    });
  }

  // Printing should always include every section; restore the visitor's filter afterwards.
  window.addEventListener('beforeprint', () => {
    if (focusBeforePrint === null) focusBeforePrint = activeFocus;
    if (activeFocus !== 'all') applyFocus('all', { animate: false, announce: false });
  });

  window.addEventListener('afterprint', () => {
    const restore = focusBeforePrint;
    focusBeforePrint = null;
    if (restore && restore !== activeFocus) {
      applyFocus(restore, { animate: false, announce: false });
    }
  });

  applyFocus('all', { animate: false, announce: false });

  /* ------------------------------------------------------------------ *
   * Copy email
   * ------------------------------------------------------------------ */

  const copyBtn = document.getElementById('copy-email');
  let copyTimer = null;

  function copyViaExecCommand(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.setAttribute('aria-hidden', 'true');
    area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;';
    document.body.appendChild(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, area.value.length);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  async function writeClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fall through to the legacy path (e.g. clipboard permission denied).
      }
    }
    return copyViaExecCommand(text);
  }

  if (copyBtn) {
    const label = copyBtn.querySelector('.btn__label');
    const defaultLabel = label ? label.textContent : 'Copy Email';

    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.dataset.email || EMAIL;
      const copied = await writeClipboard(email);
      window.clearTimeout(copyTimer);

      if (copied) {
        copyBtn.classList.add('is-copied');
        copyBtn.setAttribute('aria-label', 'Email address copied to clipboard');
        if (label) label.textContent = 'Copied!';
        if (statusEl) statusEl.textContent = 'Email address copied to clipboard.';
      } else {
        copyBtn.classList.remove('is-copied');
        if (label) label.textContent = 'Copy failed';
        if (statusEl) statusEl.textContent = `Copy failed. Email address is ${email}.`;
      }

      copyTimer = window.setTimeout(() => {
        copyBtn.classList.remove('is-copied');
        copyBtn.removeAttribute('aria-label');
        if (label) label.textContent = defaultLabel;
      }, copied ? 2000 : 2600);
    });
  }

  /* ------------------------------------------------------------------ *
   * Download Resume PDF — falls back to window.print() when resume.pdf
   * is not present next to index.html.
   * ------------------------------------------------------------------ */

  const downloadLink = document.getElementById('download-resume');
  let resumeState = 'unknown'; // 'unknown' | 'available' | 'missing'
  let resumeCheck = null;

  function syncDownloadLink() {
    if (!downloadLink) return;
    if (resumeState === 'missing') {
      downloadLink.dataset.state = 'print';
      downloadLink.setAttribute('href', '#');
      downloadLink.removeAttribute('download');
      downloadLink.setAttribute('title', 'No resume.pdf found — opens a print-ready view (choose “Save as PDF”)');
    } else {
      delete downloadLink.dataset.state;
      downloadLink.setAttribute('href', './resume.pdf');
      downloadLink.setAttribute('download', 'Jedd_Fehr_Resume.pdf');
      downloadLink.removeAttribute('title');
    }
  }

  function checkResume() {
    if (resumeCheck) return resumeCheck;
    resumeCheck = (async () => {
      try {
        const response = await fetch('./resume.pdf', { method: 'HEAD', cache: 'no-store' });
        const type = (response.headers.get('content-type') || '').toLowerCase();
        const isPdf = type.includes('pdf') || type.includes('octet-stream');
        resumeState = response.ok && isPdf ? 'available' : 'missing';
      } catch (_) {
        resumeState = 'missing';
      }
      syncDownloadLink();
      return resumeState;
    })();
    return resumeCheck;
  }

  function triggerDownload() {
    const link = document.createElement('a');
    link.href = './resume.pdf';
    link.download = 'Jedd_Fehr_Resume.pdf';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  if (downloadLink) {
    checkResume();

    downloadLink.addEventListener('click', async (event) => {
      if (resumeState === 'available') return; // Let the browser download the PDF natively.
      event.preventDefault();
      const state = resumeState === 'missing' ? 'missing' : await checkResume();
      if (state === 'available') {
        triggerDownload();
      } else {
        window.print();
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * Footer year
   * ------------------------------------------------------------------ */

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
