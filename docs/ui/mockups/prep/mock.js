// Shared shell for the UI-1 mockups. Theme: ?mode=dark. Page state: ?state=...
// Icons are Lucide paths (the app uses lucide-react).
const P = new URLSearchParams(location.search);
if (P.get('mode') === 'dark') document.documentElement.dataset.theme = 'dark';
const STATE = P.get('state') || '';

const ICONS = {
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  timer: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  review: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  shuffle: '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  list: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  eyeoff: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
  term: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  server: '<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>',
  chip: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const M = window.MOCK;
const PAT = Object.fromEntries(M.patterns.map(p => [p.id, p]));
PAT['building-blocks'] = { id: 'building-blocks', name: 'Building blocks' };
const SHORT = { 'hash-map': 'Hash map', 'two-pointers': 'Two pointers', 'sliding-window': 'Sliding window', 'binary-search': 'Binary search',
  stack: 'Stack', 'linked-list-pointers': 'List pointers', 'heap-top-k': 'Heap / top K', 'tree-dfs': 'Tree DFS', 'tree-bfs': 'Tree BFS',
  backtracking: 'Backtracking', 'graph-traversal': 'Graph BFS / DFS', 'dynamic-programming': 'DP', 'prefix-sum': 'Prefix sums',
  intervals: 'Intervals', 'topological-sort': 'Topological sort', greedy: 'Greedy', design: 'Design', trie: 'Trie',
  'advanced-graphs': 'Advanced graphs', 'bit-manipulation': 'Bits', 'building-blocks': 'Building blocks' };
const sn = id => SHORT[id] || id;
const DIFF = { E: 'Easy', M: 'Medium', H: 'Hard' };
const REFRESHER = {
  'dsa-hash-and-scale': 'Hash map and hash set', 'dsa-arrays-ram': 'Arrays', 'dsa-strings-immutability': 'Strings',
  'py-dsa-sorting': 'Sorting', 'py-dsa-collections': 'Stack, queue and deque', 'py-dsa-recursion': 'Recursion',
  'py-dsa-classes': 'Linked list', 'py-dsa-numbers': 'Numbers and binary search', 'dsa-big-o': 'Big-O', 'py-dsa-loops': 'Loops',
};

function sidebar() {
  const mods = M.modules.map((m, i) => `<a class="sub${i === 3 ? ' on' : ''}" href="#">${esc(m.title)}</a>`).join('');
  const tracks = [['code', 'Python'], ['db', 'Databases & SQL'], ['term', 'OS & Linux'], ['globe', 'Networking'], ['server', 'Backend & APIs'], ['chip', 'AI & retrieval']]
    .map(([i, t]) => `<a href="#">${ic(i)}${t}</a>`).join('');
  return `<aside class="side" aria-label="App">
    <div class="logo"><b>${ic('flag')}</b>ApexCaliber</div>
    <nav class="nav">
      <a href="#">${ic('home')}Home</a><a href="#">${ic('code')}Practice</a><a href="#">${ic('chart')}Progress</a>
      <div class="nav-h">Tracks</div>
      <a class="on" href="#">${ic('route')}Python &amp; DSA<span class="count">12/238</span></a>
      ${mods}${tracks}
    </nav></aside>`;
}

function header(crumb) {
  const dark = document.documentElement.dataset.theme === 'dark';
  const parts = crumb.map((c, i) => i === crumb.length - 1 ? `<b>${esc(c)}</b>` : `<span class="hide-sm">${esc(c)}</span>${ic('right', 'hide-sm')}`).join('');
  return `<header class="top">
    <button class="iconbtn menu-btn" aria-label="Open menu">${ic('menu', 'lg')}</button>
    <button class="iconbtn hide-sm" aria-label="Fold sidebar">${ic('panel')}</button>
    <nav class="crumb" aria-label="Breadcrumb">${parts}</nav>
    <div class="search">${ic('search')}Search<kbd>Ctrl K</kbd></div>
    <button class="iconbtn theme-btn" aria-label="Theme">${ic(dark ? 'sun' : 'moon')}</button>
    <span class="avatar" aria-label="Account">S</span>
  </header>`;
}

// Track header + the three tabs (Roadmap / Interview sets / Patterns).
function trackHead(active) {
  const t = (id, icon, long, short) => `<a class="tab" role="tab" aria-selected="${active === id}" href="#">${ic(icon)}<span class="long">${long}</span><span class="short">${short}</span></a>`;
  return `<h1>Python &amp; DSA</h1>
    <p class="lede">47 short concept lessons and 191 practice problems. Learn each idea, then solve the problems that use it.</p>
    <div class="tabs" role="tablist" aria-label="Ways to study">
      ${t('roadmap', 'route', 'Roadmap', 'Roadmap')}${t('sets', 'list', 'Interview sets', 'Sets')}${t('patterns', 'target', 'Patterns', 'Patterns')}
    </div>`;
}

function shell({ crumb, body, side = true, rail = false }) {
  document.body.innerHTML = side
    ? `<div class="app${rail ? ' rail' : ''}">${sidebar()}<div class="panel">${header(crumb)}<main>${body}</main></div></div>`
    : body;
}
