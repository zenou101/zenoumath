/* ZenouMath, resize grip for framed app windows.
 *
 * The play page sizes its own stage; this adds the same affordance to the
 * dialogs that hold apps, so any app frame can be shaped to its content.
 * Drag the corner, or focus the grip and use the arrow keys (Shift is a
 * bigger step). Double-click, Home or Escape returns the default window.
 * The last size is remembered per browser. */
'use strict';

(function () {
  function readSize(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function writeSize(key, value) {
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
    } catch { /* quota or private mode */ }
  }

  window.ZenouFrameResize = function (options) {
    const target = options?.target;
    const host = options?.host || target;
    if (!target || !host || target.dataset.frameResizeReady === '1') return null;
    target.dataset.frameResizeReady = '1';

    const key = options.key || 'zenou_frame_size';
    const MIN_W = Math.max(280, options.minWidth || 420);
    const MIN_H = Math.max(220, options.minHeight || 320);
    const wide = () => matchMedia('(min-width: 721px)').matches;

    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'app-grip';
    grip.setAttribute('aria-label', 'Resize window');
    grip.title = 'Drag to resize · double-click to reset';
    grip.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" '
      + 'stroke="currentColor" stroke-width="1.8" stroke-linecap="round">'
      + '<path d="M20 20h-5M20 20v-5M20 20 9 9M14 20h-3M20 14v-3"/></svg>';
    host.append(grip);

    const bounds = () => ({
      maxW: Math.max(MIN_W, Math.floor(innerWidth - 24)),
      maxH: Math.max(MIN_H, Math.floor(innerHeight - 24)),
    });

    const apply = (width, height) => {
      target.style.maxWidth = 'none';
      target.style.maxHeight = 'none';
      target.style.width = width + 'px';
      target.style.height = height + 'px';
      target.dataset.resized = '1';
    };
    const clear = () => {
      for (const prop of ['width', 'height', 'max-width', 'max-height']) target.style.removeProperty(prop);
      delete target.dataset.resized;
    };
    const restore = () => {
      const saved = readSize(key);
      if (!wide() || !saved || !(saved.w >= MIN_W) || !(saved.h >= MIN_H)) return false;
      const { maxW, maxH } = bounds();
      apply(Math.min(saved.w, maxW), Math.min(saved.h, maxH));
      return true;
    };
    const save = () => {
      if (!wide() || target.dataset.resized !== '1') return;
      const rect = target.getBoundingClientRect();
      writeSize(key, { w: Math.round(rect.width), h: Math.round(rect.height) });
    };
    const reset = () => {
      clear();
      writeSize(key, null);
    };

    restore();

    let drag = null;
    grip.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !wide()) return;
      const rect = target.getBoundingClientRect();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, w: rect.width, h: rect.height };
      target.classList.add('is-resizing');
      try { grip.setPointerCapture(event.pointerId); } catch { /* older browser */ }
      event.preventDefault();
    });
    grip.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const { maxW, maxH } = bounds();
      const width = Math.min(maxW, Math.max(MIN_W, drag.w + (event.clientX - drag.x)));
      const height = Math.min(maxH, Math.max(MIN_H, drag.h + (event.clientY - drag.y)));
      apply(Math.round(width), Math.round(height));
    });
    const end = event => {
      if (!drag) return;
      drag = null;
      target.classList.remove('is-resizing');
      try {
        if (grip.hasPointerCapture?.(event.pointerId)) grip.releasePointerCapture(event.pointerId);
      } catch { /* already released */ }
      save();
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    grip.addEventListener('dblclick', reset);
    grip.addEventListener('keydown', event => {
      if (event.key === 'Home' || event.key === 'Escape') {
        event.preventDefault();
        reset();
        return;
      }
      const step = event.shiftKey ? 80 : 20;
      const rect = target.getBoundingClientRect();
      let width = rect.width;
      let height = rect.height;
      if (event.key === 'ArrowRight') width += step;
      else if (event.key === 'ArrowLeft') width -= step;
      else if (event.key === 'ArrowDown') height += step;
      else if (event.key === 'ArrowUp') height -= step;
      else return;
      event.preventDefault();
      const { maxW, maxH } = bounds();
      apply(Math.round(Math.min(maxW, Math.max(MIN_W, width))),
        Math.round(Math.min(maxH, Math.max(MIN_H, height))));
      save();
    });
    addEventListener('resize', () => {
      if (!wide()) { clear(); return; }
      restore();
    });

    return { grip, reset };
  };
})();
