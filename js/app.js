/* ZenouMath, advanced catalogue.
 * The catalogue is fetched once at boot; the grid, filter sheet and search
 * render from memory.
 *
 *   /browse/          -> the full shelf
 *   /browse/?q=run    -> search results
 *   /browse/?c=racing -> one category
 */
'use strict';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

/* category chips inside the filter sheet */
function paintFilters() {
  const wrap = document.getElementById('filterCats');
  if (!wrap) return;
  wrap.innerHTML = '';
  CATEGORY_META.forEach(([id, label]) => {
    const n = GAMES.filter(g => (g.cs || []).includes(id)).length;
    if (n < 20) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filter-chip';
    b.textContent = `${label} · ${n.toLocaleString()}`;
    b.setAttribute('aria-pressed', String(browse.cats.includes(id)));
    b.addEventListener('click', () => {
      const i = browse.cats.indexOf(id);
      if (i >= 0) browse.cats.splice(i, 1); else browse.cats.push(id);
      b.setAttribute('aria-pressed', String(browse.cats.includes(id)));
      renderBrowse();
      paintFilters();
    });
    wrap.append(b);
  });
  $$('#filterPlays .filter-chip').forEach(x => x.setAttribute('aria-pressed', String((+x.dataset.min || 0) === browse.minPlays)));
  $$('#filterSize .filter-chip').forEach(x => x.setAttribute('aria-pressed', String((+x.dataset.size || 0) === browse.maxMb)));
  const btn = document.getElementById('filterBtn');
  if (btn) {
    const n = browse.cats.length + (browse.minPlays ? 1 : 0) + (browse.maxMb ? 1 : 0);
    btn.textContent = n ? `Filters · ${n}` : 'Filters';
  }
}

/* ---------- local storage ---------- */
const store = {
  get(k, fallback) {
    try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
  },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota, ignore */ } },
};

/* ---------- catalog state ---------- */
let GAMES = [];

/* browse controls (persisted) */
const BROWSE_KEY = 'zenou_browse';
const browse = Object.assign(
  { sort: 'featured', src: 'all', adFree: false, cats: [], minPlays: 0, maxMb: 0 },
  store.get(BROWSE_KEY, {}),
);
if (!Array.isArray(browse.cats)) browse.cats = [];

/* ratings + hidden lists come from the shared layer (js/zenou-plus.js) */
function ratingsMap() { return (window.Zenou && window.Zenou.store.ratings) || store.get('zenou_ratings', {}) || {}; }
function hiddenSet() { return (window.Zenou && window.Zenou.store.hidden) || new Set(store.get('zenou_hidden', []) || []); }
const shuffleSeed = Math.random();

function browseList() {
  const hidden = hiddenSet();
  const rated = ratingsMap();
  let list = GAMES.filter(g => !hidden.has(g.id));
  if (browse.src === 'publisher') list = list.filter(g => g.p === 'pf');
  else if (browse.src !== 'all') list = list.filter(g => g.s === browse.src);
  if (browse.adFree) list = list.filter(g => g.p !== 'pg');
  if (browse.cats.length) list = list.filter(g => browse.cats.some(c => (g.cs || []).includes(c)));
  if (browse.minPlays) list = list.filter(g => (g.pc || 0) >= browse.minPlays);
  if (browse.maxMb) list = list.filter(g => g.mb != null && g.mb <= browse.maxMb);

  switch (browse.sort) {
    case 'az': list.sort((a, b) => a.t.localeCompare(b.t)); break;
    case 'za': list.sort((a, b) => b.t.localeCompare(a.t)); break;
    case 'source': list.sort((a, b) => a.s.localeCompare(b.s) || (b.pc || 0) - (a.pc || 0)); break;
    case 'popular': list.sort((a, b) => (b.pc || 0) - (a.pc || 0)); break;
    case 'rated': list.sort((a, b) => (rated[b.id] || 0) - (rated[a.id] || 0)); break;
    case 'smallest': list.sort((a, b) => (a.mb ?? 999) - (b.mb ?? 999)); break;
    case 'largest': list.sort((a, b) => (b.mb ?? -1) - (a.mb ?? -1)); break;
    case 'shuffle': list.sort((a, b) => ((a.id.charCodeAt(0) * 7 + a.id.length) % 97) - ((b.id.charCodeAt(0) * 7 + b.id.length) % 97) || shuffleSeed - 0.5); break;
    default: break;
  }
  return list;
}
function renderBrowse() {
  store.set(BROWSE_KEY, browse);
  setGrid(browseList());
}

const CATEGORY_META = [
  ['wheelie', 'Wheelie bikes'],
  ['motorcycle', 'Moto & motorcycles'],
  ['driving-3d', '3D driving'],
  ['racing', 'Racing'],
  ['drift', 'Drifting'],
  ['stunt', 'Stunts'],
  ['runner', 'Endless runners'],
  ['platformer', 'Platformers'],
  ['parkour', 'Parkour'],
  ['multiplayer', 'Multiplayer'],
  ['io', '.io games'],
  ['sports', 'Sports'],
  ['stickman', 'Stickman'],
  ['fighting', 'Fighting'],
  ['horror', 'Horror'],
  ['adventure', 'Adventure'],
  ['simulator', 'Simulators'],
  ['tycoon', 'Tycoon'],
  ['shooter', 'Shooting'],
  ['physics-fun', 'Physics'],
  ['arcade', 'Arcade'],
  ['scratch', 'Scratch games'],
  ['chess', 'Chess'],
  ['hoodamath', 'HoodaMath'],
  ['selfhosted', 'Self-hosted'],
  ['gn-math', 'GN-Math'],
];
const CAT_NAMES = new Map(CATEGORY_META);
const CAT_ORDER = CATEGORY_META.map(c => c[0]);
const SOURCE_BADGES = { 'gn-math': 'GN-Math', 'crazygames-official': 'CrazyGames', hoodamath: 'HoodaMath', scratch: 'Scratch', selfhosted: 'Hosted here', gamedistribution: 'GameDistribution', publisher: 'Publisher', external: 'External host', brogames: 'Bro Games' };

/* ---------- router ---------- */
function params() {
  return new URLSearchParams(location.search);
}
function currentRoute() {
  const p = params();
  const q = (p.get('q') || '').trim();
  const c = (p.get('c') || '').trim();
  if (q) return { view: 'search', q };
  if (c && CAT_ORDER.includes(c) || (c && byName(c))) return { view: 'collection', c: c || byName(c) };
  if (c) return { view: 'collection', c };
  return { view: 'home' };
}
function byName(nameOrCat) {
  const n = nameOrCat.toLowerCase();
  for (const [id, name] of CAT_NAMES) if (id === n || name.toLowerCase() === n) return id;
  return null;
}
function basePath() {
  const path = location.pathname.replace(/\/index\.html$/, '/');
  return path.endsWith('/') ? path : path + '/';
}
function goToSearch(q, replace = false) {
  const url = `${basePath()}?q=${encodeURIComponent(q)}`;
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  render();
}
function goHome() {
  history.pushState(null, '', basePath());
  const search = document.getElementById('search');
  if (search) search.value = '';
  render();
}

/* ---------- card rendering ---------- */
function hashHue(str) {
  let h = 0;
  for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 5;
  return h;
}
function initials(t) {
  return (t.match(/[A-Za-z0-9]/g) || ['?']).slice(0, 2).join('').toUpperCase();
}

function card(g) {
  const a = document.createElement('a');
  a.className = 'card';
  a.href = g.direct ? g.direct : `/play?id=${encodeURIComponent(g.id)}`;
  a.setAttribute('aria-label', `${g.t}, ${SOURCE_BADGES[g.s] || 'game'}`);
  a.title = g.t;

  const badge = document.createElement('span');
  badge.className = 'card-src';
  badge.dataset.src = g.p === 'hm' ? 'hoodamath' : g.s;
  badge.textContent = SOURCE_BADGES[g.s] || '';

  if (g.img) {
    const img = document.createElement('img');
    img.className = 'card-thumb';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    img.onerror = () => {
      const plaque = document.createElement('span');
      plaque.className = 'card-plaque';
      plaque.dataset.hue = hashHue(g.t);
      plaque.textContent = initials(g.t);
      img.replaceWith(plaque);
    };
    a.append(img);
    img.src = g.img;
  } else {
    const plaque = document.createElement('span');
    plaque.className = 'card-plaque';
    plaque.dataset.hue = hashHue(g.t);
    plaque.textContent = initials(g.t);
    a.append(plaque);
  }

  const playBadge = document.createElement('span');
  playBadge.className = 'card-play-badge';
  playBadge.innerHTML = '<i><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></i>';
  a.append(playBadge);

  const name = document.createElement('span');
  name.className = 'card-name';
  name.textContent = g.t;
  a.append(name);

  const mine = ratingsMap()[g.id];
  if (mine) {
    const stars = document.createElement('span');
    stars.className = 'card-rating';
    stars.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="/assets/ui-icons.svg#star"/></svg>';
    stars.append(document.createTextNode(String(mine)));
    stars.setAttribute('aria-label', `Rated ${mine} of 5`);
    a.append(stars);
  }

  // a creator credit means something; a category repeated on every tile does not
  if (g.s === 'scratch') {
    const sub = document.createElement('span');
    sub.className = 'card-sub';
    sub.textContent = `by ${g.a || 'Scratch creator'}`;
    a.append(sub);
  }

  if (badge.textContent) a.append(badge);

  const hide = document.createElement('button');
  hide.type = 'button';
  hide.className = 'card-x';
  hide.title = 'Not interested, hide this game';
  hide.setAttribute('aria-label', `Hide ${g.t}`);
  hide.innerHTML = '&times;';
  hide.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (window.Zenou) window.Zenou.hideGame(g.id, g.t);
    else {
      store.set('zenou_hidden', [...hiddenSet(), g.id]);
    }
    a.remove();
  });
  a.append(hide);
  return a;
}

/* ---------- browse grid (lazy batches) ---------- */
const gridState = { list: [], shown: 0, batch: 120 };

function setGrid(list) {
  gridState.list = list;
  gridState.shown = 0;
  $('#grid').innerHTML = '';
  $('#emptyState').hidden = list.length > 0;
  $('#catalogMeta').innerHTML = list.length
    ? `Showing <b>${list.length.toLocaleString()}</b> games`
    : '';
  showMore();
}
function showMore() {
  const { list, batch } = gridState;
  if (gridState.shown >= list.length) { $('#sentinel').hidden = true; return; }
  $('#sentinel').hidden = false;
  const frag = document.createDocumentFragment();
  const end = Math.min(gridState.shown + batch, list.length);
  for (let i = gridState.shown; i < end; i++) frag.append(card(list[i]));
  gridState.shown = end;
  $('#grid').append(frag);
}

/* ---------- filtered view ---------- */
function setFilteredView(list, title, extraMeta) {
  $('#homeView').hidden = true;
  $('#filteredView').hidden = false;
  $('#filteredTitle').textContent = title;
  const fg = $('#filteredGrid');
  fg.innerHTML = '';
  let shown = 0;
  const batch = 150;
  const sentinel = $('#filteredSentinel');
  const empty = $('#filteredEmpty');
  sentinel.hidden = false;
  empty.hidden = list.length > 0;
  const oldMeta = $('#filteredView').querySelector('.catalog-meta');
  if (oldMeta) oldMeta.remove();
  const meta = document.createElement('p');
  meta.className = 'catalog-meta';
  meta.innerHTML = list.length
    ? (extraMeta || `Showing <b>${list.length.toLocaleString()}</b> games`)
    : '';
  $('#backBtn').insertAdjacentElement('afterend', meta);

  const fill = () => {
    const frag = document.createDocumentFragment();
    const end = Math.min(shown + batch, list.length);
    for (let i = shown; i < end; i++) frag.append(card(list[i]));
    shown = end;
    fg.append(frag);
    sentinel.hidden = shown >= list.length;
  };
  $('#filteredMoreBtn').onclick = fill;
  sentinel.hidden = true;
  fill();
}

function renderSearch(qRaw) {
  const q = qRaw.toLowerCase();
  const needle = q.replace(/[^a-z0-9 +]/gi, '');
  const score = (g) => {
    const t = g.t.toLowerCase();
    if (!needle) return 0;
    if (t === needle) return 100;
    if (t.startsWith(needle)) return 80;
    if (t.split(/[\s-]+/).some(w => w.startsWith(needle))) return 60;
    if (t.includes(needle)) return 40;
    if ((g.cs || []).some(c => c.includes(needle))) return 20;
    if ((g.a || '').toLowerCase().includes(needle)) return 15;
    return -1;
  };
  const hits = [];
  for (const g of GAMES) {
    const s = score(g);
    if (s > 0) hits.push([s, g]);
  }
  hits.sort((a, b) => b[0] - a[0] || (b[1].pc || 0) - (a[1].pc || 0));
  setFilteredView(hits.map(h => h[1]).slice(0, 900), `Search: ${qRaw}`, `Matches for “<b>${escapeHTML(qRaw)}</b>”`);
}
function escapeHTML(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- master render ---------- */
function render() {
  const route = currentRoute();
  const searching = route.view === 'search';
  const collecting = route.view === 'collection';
  $('#homeView').hidden = searching || collecting;
  $('#filteredView').hidden = !(searching || collecting);
  if (searching) renderSearch(route.q);
  else if (collecting) {
    if (route.c === 'noads') {
      return setFilteredView(GAMES.filter(g => g.p !== 'pg'), 'No pre-roll ads');
    }
    const name = CAT_NAMES.get(route.c) || route.c;
    return setFilteredView(GAMES.filter(g => g.cs?.includes(route.c)), name);
  } else {
    setGrid(browseList());
  }
  if (route.view === 'home') window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ---------- boot ---------- */
async function boot() {
  $('#moreBtn').addEventListener('click', showMore);
  $('#backBtn').addEventListener('click', goHome);
  $('#randomBtn').addEventListener('click', () => {
    const playable = browseList();
    if (!playable.length) return;
    const g = playable[Math.floor(Math.random() * playable.length)];
    location.href = `/play?id=${encodeURIComponent(g.id)}`;
  });

  /* browse controls */
  const sortSel = $('#sortSel'), srcSel = $('#srcSel'), adFreeBtn = $('#adFreeToggle');
  if (sortSel && srcSel && adFreeBtn) {
    sortSel.value = browse.sort;
    srcSel.value = browse.src;
    adFreeBtn.setAttribute('aria-pressed', String(!!browse.adFree));
    sortSel.addEventListener('change', () => { browse.sort = sortSel.value; renderBrowse(); });
    srcSel.addEventListener('change', () => { browse.src = srcSel.value; renderBrowse(); });
    adFreeBtn.addEventListener('click', () => {
      browse.adFree = !browse.adFree;
      adFreeBtn.setAttribute('aria-pressed', String(browse.adFree));
      renderBrowse();
    });
  }

  /* filter sheet */
  const filterBtn = $('#filterBtn'), filterPanel = $('#filterPanel');
  if (filterBtn && filterPanel) {
    filterBtn.addEventListener('click', () => {
      const open = filterPanel.hidden;
      filterPanel.hidden = !open;
      filterBtn.setAttribute('aria-expanded', String(open));
      filterBtn.setAttribute('aria-pressed', String(open));
    });
    $('#filterDone')?.addEventListener('click', () => {
      filterPanel.hidden = true;
      filterBtn.setAttribute('aria-expanded', 'false');
      filterBtn.setAttribute('aria-pressed', 'false');
    });
    $('#filterReset')?.addEventListener('click', () => {
      browse.cats = []; browse.minPlays = 0; browse.maxMb = 0;
      paintFilters();
      renderBrowse();
    });
    $$('#filterPlays .filter-chip').forEach(b => b.addEventListener('click', () => {
      browse.minPlays = +b.dataset.min || 0;
      $$('#filterPlays .filter-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderBrowse();
    }));
    $$('#filterSize .filter-chip').forEach(b => b.addEventListener('click', () => {
      browse.maxMb = +b.dataset.size || 0;
      $$('#filterSize .filter-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderBrowse();
    }));
  }

  /* list / grid view */
  const viewBtn = $('#viewBtn');
  const paintView = () => {
    const v = document.documentElement.dataset.view === 'list' ? 'list' : 'grid';
    if (viewBtn) viewBtn.textContent = v === 'list' ? 'Grid view' : 'List view';
  };
  viewBtn?.addEventListener('click', () => {
    const next = document.documentElement.dataset.view === 'list' ? 'grid' : 'list';
    document.documentElement.dataset.view = next;
    try { localStorage.setItem('zenou_view', JSON.stringify(next)); } catch { /* ignore */ }
    paintView();
  });
  paintView();

  /* search and random keys live in zenou-plus, where they can be rebound */
  const searchInput = $('#search');
  searchInput.addEventListener('input', () => {
    const v = searchInput.value.trim();
    clearTimeout(boot._t);
    boot._t = setTimeout(() => {
      const prevWasSearch = currentRoute().view === 'search';
      if (v) goToSearch(v, prevWasSearch);
      else if (prevWasSearch) goHome();
    }, 130);
  });
  window.addEventListener('popstate', render);

  try {
    const res = await fetch('/catalog/games.json?v=2026-11-28');
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    GAMES = data.games;
  } catch (e) {
    $('#main').innerHTML = '<p class="empty">The catalog failed to load, refresh in a moment.</p>';
    return;
  }

  paintFilters();
  render();
  // restore search text if arriving on a search route
  const r = currentRoute();
  if (r.view === 'search') $('#search').value = r.q;
}
boot();
