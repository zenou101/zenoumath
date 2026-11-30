/* ZenouMath landing page: mobile menu, cover carousel and back-to-top.
   The carousel is a native scroll-snap strip, so touch and trackpads work
   without a library; the arrows, dots and autoplay only drive the same
   horizontal scroll. */
'use strict';

(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  /* ------------------------------------------------------------ mobile menu */
  const menu = document.querySelector('.tb-menu');
  const nav = document.querySelector('.tb-nav');
  if (menu && nav) {
    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    menu.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    nav.addEventListener('click', (event) => { if (event.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setOpen(false); });
    const desktop = matchMedia('(min-width: 1081px)');
    desktop.addEventListener?.('change', (event) => { if (event.matches) setOpen(false); });
  }

  /* -------------------------------------------------------------- carousel */
  function initCarousel(root) {
    const viewport = root.querySelector('[data-viewport]');
    const track = viewport?.querySelector('.tb-track');
    const slides = track ? [...track.children] : [];
    const prev = root.querySelector('[data-prev]');
    const next = root.querySelector('[data-next]');
    const dots = root.querySelector('[data-dots]');
    if (!viewport || !track || !slides.length || !prev || !next || !dots) return;

    let index = 0;
    let timer = 0;
    let paused = false;

    const gap = () => parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = () => slides[0].getBoundingClientRect().width + gap();
    const maxScroll = () => viewport.scrollWidth - viewport.clientWidth;
    const perView = () => Math.max(1, Math.round((viewport.clientWidth + gap()) / step()));
    const pages = () => Math.max(1, slides.length - perView() + 1);

    function sync() {
      const atStart = viewport.scrollLeft <= 2;
      const atEnd = viewport.scrollLeft >= maxScroll() - 2;
      prev.disabled = atStart;
      next.disabled = atEnd;
      const current = Math.min(pages() - 1, Math.max(0, Math.round(viewport.scrollLeft / step())));
      index = current;
      [...dots.children].forEach((dot, i) => {
        dot.setAttribute('aria-current', i === current ? 'true' : 'false');
      });
    }

    function go(i) {
      index = Math.max(0, Math.min(i, pages() - 1));
      viewport.scrollTo({ left: index * step(), behavior: reduce.matches ? 'auto' : 'smooth' });
      sync();
    }

    function buildDots() {
      dots.replaceChildren(...Array.from({ length: pages() }, (_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', 'Go to game ' + (i + 1));
        dot.addEventListener('click', () => go(i));
        return dot;
      }));
      sync();
    }

    prev.addEventListener('click', () => (index <= 0 ? go(pages() - 1) : go(index - 1)));
    next.addEventListener('click', () => (viewport.scrollLeft >= maxScroll() - 2 ? go(0) : go(index + 1)));

    let frame = 0;
    viewport.addEventListener('scroll', () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; sync(); });
    }, { passive: true });
    addEventListener('resize', buildDots);

    function start() {
      stop();
      if (reduce.matches || pages() < 2) return;
      timer = setInterval(() => {
        if (paused || document.hidden) return;
        if (viewport.scrollLeft >= maxScroll() - 2) go(0);
        else go(index + 1);
      }, 5000);
    }
    function stop() {
      clearInterval(timer);
      timer = 0;
    }

    root.addEventListener('pointerenter', () => { paused = true; });
    root.addEventListener('pointerleave', () => { paused = false; });
    root.addEventListener('focusin', () => { paused = true; });
    root.addEventListener('focusout', () => { paused = false; });
    document.addEventListener('visibilitychange', () => { paused = document.hidden; });
    reduce.addEventListener?.('change', start);

    buildDots();
    start();
  }

  document.querySelectorAll('[data-carousel]').forEach(initCarousel);

  /* ------------------------------------------------------------ back to top */
  const top = document.querySelector('[data-top]');
  if (top) {
    const paint = () => { top.hidden = scrollY < 500; };
    addEventListener('scroll', paint, { passive: true });
    top.addEventListener('click', () => {
      scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
    });
    paint();
  }
})();
