/* Jedd Fehr — Resume Brief
   Vanilla JS, no dependencies: focus filter with sliding thumb, clipboard copy,
   resume.pdf download + print fallback, live clock, scroll progress, card
   spotlight, and section rail scroll-spy. */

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
  const focusGroup = document.querySelector('.focus-group');
  const focusThumb = focusGroup ? focusGroup.querySelector('.focus-thumb') : null;

  let activeFocus = 'all';
  let focusBeforePrint = null;

  function matchesFocus(tags, focus) {
    return focus === 'all' || String(tags || '').split(/\s+/).includes(focus);
  }

  function positionThumb() {
    if (!focusGroup || !focusThumb) return;
    const active = pills.find((pill) => pill.dataset.focus === activeFocus);
    if (!active) return;
    const groupRect = focusGroup.getBoundingClientRect();
    const pillRect = active.getBoundingClientRect();
    if (pillRect.width === 0) return;
    const x = pillRect.left - groupRect.left - focusGroup.clientLeft;
    focusThumb.style.width = `${pillRect.width}px`;
    focusThumb.style.transform = `translateX(${x}px)`;
    focusThumb.classList.add('is-ready');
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

    positionThumb();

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

  window.addEventListener('resize', positionThumb);
  window.addEventListener('load', positionThumb);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(positionThumb).catch(() => {});
  }
  if (focusGroup && 'ResizeObserver' in window) {
    new ResizeObserver(positionThumb).observe(focusGroup);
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
   * is not present next to index.html. Supports multiple download links.
   * ------------------------------------------------------------------ */

  const downloadLinks = Array.from(document.querySelectorAll('[data-resume-download]'));
  let resumeState = 'unknown'; // 'unknown' | 'available' | 'missing'
  let resumeCheck = null;

  function syncDownloadLinks() {
    downloadLinks.forEach((link) => {
      if (resumeState === 'missing') {
        link.dataset.state = 'print';
        link.setAttribute('href', '#');
        link.removeAttribute('download');
        link.setAttribute('title', 'No resume.pdf found — opens a print-ready view (choose “Save as PDF”)');
      } else {
        delete link.dataset.state;
        link.setAttribute('href', './resume.pdf');
        link.setAttribute('download', 'Jedd_Fehr_Resume.pdf');
        link.removeAttribute('title');
      }
    });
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
      syncDownloadLinks();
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

  if (downloadLinks.length) {
    checkResume();

    downloadLinks.forEach((link) => {
      link.addEventListener('click', async (event) => {
        if (resumeState === 'available') return; // Let the browser download the PDF natively.
        event.preventDefault();
        const state = resumeState === 'missing' ? 'missing' : await checkResume();
        if (state === 'available') {
          triggerDownload();
        } else {
          window.print();
        }
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * Live clock (St. Paul / Twin Cities time)
   * ------------------------------------------------------------------ */

  const clockEl = document.getElementById('live-clock');
  if (clockEl) {
    try {
      const timeFmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      });
      const tzFmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago',
        timeZoneName: 'short'
      });
      const tick = () => {
        const now = new Date();
        const tzPart = tzFmt.formatToParts(now).find((part) => part.type === 'timeZoneName');
        const tz = tzPart ? tzPart.value : 'CT';
        clockEl.textContent = `STP ${timeFmt.format(now)} ${tz}`;
      };
      tick();
      window.setInterval(tick, 1000);
    } catch (_) {
      // Keep the static placeholder if Intl time zones are unavailable.
    }
  }

  /* ------------------------------------------------------------------ *
   * Scroll progress bar
   * ------------------------------------------------------------------ */

  const progressEl = document.querySelector('.scroll-progress');
  if (progressEl) {
    let progressTicking = false;
    const updateProgress = () => {
      progressTicking = false;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progressEl.style.transform = `scaleX(${ratio})`;
    };
    window.addEventListener('scroll', () => {
      if (!progressTicking) {
        progressTicking = true;
        window.requestAnimationFrame(updateProgress);
      }
    }, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  /* ------------------------------------------------------------------ *
   * Cursor spotlight on cards (pointer devices)
   * ------------------------------------------------------------------ */

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (finePointer) {
    document.addEventListener('pointermove', (event) => {
      const target = event.target instanceof Element ? event.target.closest('.card') : null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      target.style.setProperty('--my', `${event.clientY - rect.top}px`);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------ *
   * Section rail scroll-spy (wide screens)
   * ------------------------------------------------------------------ */

  const railLinks = Array.from(document.querySelectorAll('.rail__item'));
  const railSections = railLinks
    .map((link) => {
      const href = link.getAttribute('href') || '';
      return href.startsWith('#') ? document.getElementById(href.slice(1)) : null;
    })
    .filter(Boolean);

  if (railLinks.length && railSections.length && 'IntersectionObserver' in window) {
    const setActiveRail = (id) => {
      railLinks.forEach((link) => {
        const on = link.getAttribute('href') === `#${id}`;
        link.classList.toggle('is-active', on);
        if (on) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    };

    setActiveRail(railSections[0].id);
    const railObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActiveRail(entry.target.id);
      });
    }, { rootMargin: '-38% 0px -56% 0px', threshold: 0 });

    railSections.forEach((section) => railObserver.observe(section));
  }

  /* ------------------------------------------------------------------ *
   * Footer year
   * ------------------------------------------------------------------ */

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
