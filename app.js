(() => {
  'use strict';

  const STORAGE_KEY = 'spend-tracker-v1';
  const THEME_KEY = 'spend-tracker-theme';
  const VIEWS = ['overview', 'transactions', 'envelopes', 'recurring', 'reports', 'settings'];
  const SHORTCUTS = [
    ['N', 'Add expense'], ['/', 'Search records'], ['1–6', 'Switch view'],
    ['[ / ]', 'Previous or next month'], ['T', 'Toggle theme'], ['?', 'Show shortcuts'], ['Esc', 'Close overlay']
  ];
  const BASE_CATEGORIES = [
    { id: 'groceries', name: 'Groceries', budget: 750, color: '#0e7c86' },
    { id: 'dining', name: 'Dining', budget: 420, color: '#b26a3c' },
    { id: 'coffee', name: 'Coffee', budget: 150, color: '#8a6c36' },
    { id: 'shopping', name: 'Shopping', budget: 380, color: '#2e6f9e' },
    { id: 'transport', name: 'Transport', budget: 200, color: '#4f7a4a' },
    { id: 'home', name: 'Home', budget: 1720, color: '#795b62' },
    { id: 'subscriptions', name: 'Subscriptions', budget: 220, color: '#3a6d72' },
    { id: 'health', name: 'Health', budget: 180, color: '#9c553d' },
    { id: 'entertainment', name: 'Entertainment', budget: 170, color: '#466b5d' },
    { id: 'other', name: 'Other', budget: 110, color: '#6b7a31' }
  ];
  const MERCHANTS = {
    groceries: ['Corner Market', 'Rivera Foods', 'Northside Grocer', 'Weekend Market', 'Pantry Shop'],
    dining: ['Juniper Kitchen', 'Noodle House', 'The Tavern', 'Corner Bistro', 'Lunch Counter'],
    coffee: ['Daybreak Coffee', 'Kiosk Roasters', 'Marta Café', 'Station Coffee'],
    shopping: ['Field Supply', ' Paper & Co.', 'City Outfitters', 'Home Goods'],
    transport: ['Metro Card', 'Fuel Stop', 'Ride Share', 'Bike Shop'],
    home: ['Hardware Store', 'Cleaning Supply', 'Garden Centre', 'Linens Shop'],
    subscriptions: ['Stream Service', 'Music Subscription', 'Cloud Storage', 'News Reader'],
    health: ['Community Pharmacy', 'Clinic Copay', 'Vision Shop', 'Pharmacy Plus'],
    entertainment: ['Cinema Two', 'Book Shop', 'Museum Entry', 'Concert Ticket'],
    other: ['Gift Fund', 'Post Office', 'Charity Donation', 'Miscellaneous'],
    income: ['Monthly Pay', 'Freelance Payment', 'Refund Received']
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const h = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name, extra = '') => `<svg class="icon ${extra}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const money = (n, opts = {}) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2, ...opts }).format(Number(n) || 0);
  const money0 = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(n) || 0);
  const pad = (n) => String(n).padStart(2, '0');
  const dateISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayISO = () => dateISO(new Date());
  const monthOf = (iso) => String(iso).slice(0, 7);
  const daysIn = (key) => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0).getDate();
  const addMonths = (key, delta) => {
    const d = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1 + delta, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  };
  const monthLabel = (key) => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1));
  const shortMonth = (key) => new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1));
  const dateLabel = (iso) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(`${iso}T12:00:00`));
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  let state;
  const ui = {
    view: 'overview',
    month: monthOf(todayISO()),
    filters: { q: '', category: '', type: '', sort: 'date-desc', limit: 25 },
    editingExpenseId: null,
    editingRecurringId: null,
    paletteItems: [],
    paletteIndex: 0,
    toastSeq: 0,
    toastTimers: new Map()
  };

  function mulberry32(seed) {
    return function () {
      let t = seed += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function nextDue(day, today = new Date()) {
    const thisMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(day)}`;
    return day < today.getDate() ? `${addMonths(monthOf(thisMonth), 1)}-${pad(day)}` : thisMonth;
  }

  function seedState() {
    const rand = mulberry32(18273645);
    const now = new Date();
    const thisMonth = monthOf(dateISO(now));
    const transactions = [];
    const push = (date, merchant, amount, type, category, note = '') => {
      transactions.push({ id: uid(), date, merchant, amount: Math.round(amount * 100) / 100, type, category, note });
    };
    for (let back = 5; back >= 0; back--) {
      const key = addMonths(thisMonth, -back);
      const dim = daysIn(key);
      const lastDay = back === 0 ? now.getDate() : dim;
      const onDay = (day) => `${key}-${pad(clamp(day, 1, lastDay))}`;
      push(onDay(1), 'Monthly Pay', 4230 + Math.round(rand() * 180), 'income', 'other', 'Salary');
      const fixed = [
        ['Rent', 1450, 'home', 2], ['Internet', 65, 'subscriptions', 12],
        ['Mobile Plan', 45, 'subscriptions', 18], ['Transit Pass', 78, 'transport', 6],
        ['Music Subscription', 11, 'subscriptions', 24]
      ];
      fixed.forEach(([merchant, amount, category, day]) => push(onDay(day), merchant, amount, 'expense', category));
      Object.keys(MERCHANTS).filter((k) => k !== 'income').forEach((category) => {
        const count = category === 'groceries' ? 9 : category === 'coffee' ? 8 : category === 'dining' ? 6 : category === 'shopping' ? 3 : category === 'other' ? 2 : 3;
        const list = MERCHANTS[category];
        for (let i = 0; i < count; i++) {
          const day = 1 + Math.floor(rand() * Math.max(1, lastDay));
          const base = { groceries: 28 + rand() * 95, dining: 14 + rand() * 58, coffee: 4 + rand() * 9, shopping: 32 + rand() * 150, transport: 8 + rand() * 38, home: 18 + rand() * 70, subscriptions: 9 + rand() * 22, health: 18 + rand() * 72, entertainment: 12 + rand() * 50, other: 8 + rand() * 40 }[category];
          const merchant = list[Math.floor(rand() * list.length)].trim();
          push(onDay(day), merchant, base, 'expense', category, rand() > .82 ? 'Weekend' : '');
        }
      });
      if (back === 0) {
        push(onDay(Math.max(1, lastDay)), 'Kiosk Roasters', 46, 'expense', 'coffee', 'Guest coffees');
        push(onDay(Math.max(1, lastDay - 1)), 'Juniper Kitchen', 92, 'expense', 'dining', 'Dinner with friends');
      }
    }
    return {
      version: 1,
      openingBalance: 1200,
      categories: BASE_CATEGORIES.map((c) => ({ ...c })),
      transactions,
      recurring: [
        { id: uid(), merchant: 'Rent', amount: 1450, category: 'home', day: 2, active: true, nextDate: nextDue(2, now) },
        { id: uid(), merchant: 'Transit Pass', amount: 78, category: 'transport', day: 6, active: true, nextDate: nextDue(6, now) },
        { id: uid(), merchant: 'Internet', amount: 65, category: 'subscriptions', day: 12, active: true, nextDate: nextDue(12, now) },
        { id: uid(), merchant: 'Mobile Plan', amount: 45, category: 'subscriptions', day: 18, active: true, nextDate: nextDue(18, now) },
        { id: uid(), merchant: 'Music Subscription', amount: 11, category: 'subscriptions', day: 24, active: true, nextDate: nextDue(24, now) }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions) && Array.isArray(parsed.categories)) return parsed;
      }
    } catch (_) { /* fall through to demo data */ }
    return seedState();
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { toast('This browser blocked local storage. Changes last until the page reloads.', 'error'); }
    render();
  }

  function categoryById(id) { return state.categories.find((c) => c.id === id) || { id: 'other', name: 'Uncategorised', color: '#6b7a31', budget: 0 }; }
  function transactionsFor(key) { return state.transactions.filter((t) => monthOf(t.date) === key); }
  function sum(list, type) { return list.filter((t) => t.type === type).reduce((n, t) => n + Number(t.amount || 0), 0); }

  function metrics(key) {
    const txs = transactionsFor(key);
    const byCategory = new Map();
    txs.filter((t) => t.type === 'expense').forEach((t) => byCategory.set(t.category, (byCategory.get(t.category) || 0) + Number(t.amount || 0)));
    const spent = sum(txs, 'expense');
    const income = sum(txs, 'income');
    const budget = state.categories.reduce((n, c) => n + Number(c.budget || 0), 0);
    const remaining = budget - spent;
    const current = monthOf(todayISO());
    let daysLeft;
    if (key < current) daysLeft = 0;
    else if (key > current) daysLeft = daysIn(key);
    else daysLeft = Math.max(1, daysIn(key) - new Date().getDate() + 1);
    const scheduled = state.recurring.filter((r) => r.active && monthOf(r.nextDate) === key && (key !== current || r.nextDate >= todayISO())).reduce((n, r) => n + Number(r.amount || 0), 0);
    const safe = key < current ? Math.max(0, remaining) : Math.max(0, (remaining - scheduled) / Math.max(1, daysLeft));
    return { txs, byCategory, spent, income, budget, remaining, daysLeft, scheduled, safe };
  }

  function balanceMap() {
    const sorted = [...state.transactions].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    let running = Number(state.openingBalance || 0);
    const map = new Map();
    sorted.forEach((t) => {
      running += t.type === 'income' ? Number(t.amount) : -Number(t.amount);
      map.set(t.id, running);
    });
    return map;
  }

  function envelopeStatus(spent, budget, key) {
    if (spent > budget && budget > 0) return { label: 'Over budget', cls: 'status--over' };
    if (budget <= 0) return { label: 'No budget', cls: 'status--watch' };
    const current = monthOf(todayISO());
    const elapsed = key < current ? daysIn(key) : key === current ? new Date().getDate() : 0;
    const pace = elapsed / daysIn(key);
    return spent / budget > pace + .12 ? { label: 'Watch pace', cls: 'status--watch' } : { label: 'On plan', cls: '' };
  }

  /* Rendering */
  function render() {
    document.documentElement.dataset.view = ui.view;
    $('#month-label').textContent = monthLabel(ui.month);
    $$('[data-view-panel]').forEach((el) => { el.hidden = el.dataset.viewPanel !== ui.view; });
    $$('[data-view-target]').forEach((el) => {
      if (el.classList.contains('side-nav__item')) el.setAttribute('aria-current', el.dataset.viewTarget === ui.view ? 'page' : 'false');
    });
    const isAmoled = document.documentElement.dataset.theme === 'amoled';
    $('#theme-toggle').innerHTML = icon(isAmoled ? 'sun' : 'moon');
    $('#theme-toggle').setAttribute('aria-label', isAmoled ? 'Switch to Light theme' : 'Switch to AMOLED Black theme');
    $$('[data-theme-choice]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeChoice === document.documentElement.dataset.theme)));
    renderOverview();
    renderTransactions();
    renderEnvelopes();
    renderRecurring();
    renderReports();
    renderSettingsStatic();
    if (!$('#palette').hidden) renderPalette();
  }

  function renderOverview() {
    const m = metrics(ui.month);
    $('#overview-subtitle').textContent = `${monthLabel(ui.month)} · ${m.txs.length} records · ${money0(m.spent)} spent`;
    $('#safe-figure').textContent = money(m.safe, { minimumFractionDigits: 2 });
    $('#safe-figure').style.color = m.safe === 0 && m.remaining <= 0 ? 'var(--danger)' : '';
    $('#safe-note').textContent = ui.month < monthOf(todayISO())
      ? `Month closed. ${money(Math.max(0, m.remaining))} of the plan is left.`
      : ui.month > monthOf(todayISO())
        ? `${m.daysLeft} days in the month. ${money(m.scheduled)} is already committed to recurring items.`
        : `${money(Math.max(0, m.remaining))} left across ${m.daysLeft} day${m.daysLeft === 1 ? '' : 's'}, with ${money(m.scheduled)} held for recurring items.`;
    renderPaceChart(m);
    const pct = m.budget ? m.spent / m.budget : 0;
    const vsLast = (() => {
      const prev = sum(transactionsFor(addMonths(ui.month, -1)), 'expense');
      return prev > 0 ? (m.spent - prev) / prev * 100 : 0;
    })();
    $('#month-stats').innerHTML = [
      ['Plan total', money0(m.budget), ''],
      ['Spent', money0(m.spent), pct > 1 ? 'is-negative' : ''],
      ['Left in plan', money0(m.remaining), m.remaining < 0 ? 'is-negative' : 'is-positive'],
      ['Vs previous month', `${vsLast >= 0 ? '+' : ''}${vsLast.toFixed(1)}%`, Math.abs(vsLast) > 30 ? (vsLast > 0 ? 'is-negative' : 'is-positive') : '']
    ].map(([dt, dd, cls]) => `<div class="${cls}"><dt>${h(dt)}</dt><dd>${h(dd)}</dd></div>`).join('');

    const sortedEnvelopes = [...state.categories].sort((a, b) => (m.byCategory.get(b.id) || 0) - (m.byCategory.get(a.id) || 0)).slice(0, 5);
    $('#overview-envelopes').innerHTML = sortedEnvelopes.map((c) => {
      const spent = m.byCategory.get(c.id) || 0;
      const ratio = c.budget ? clamp(spent / c.budget, 0, 1) : 0;
      const status = envelopeStatus(spent, c.budget, ui.month);
      return `<div class="mini-envelope ${status.cls === 'status--over' ? 'is-over' : ''}">
        <div class="mini-envelope__top"><span class="mini-envelope__name"><span class="dot" style="--dot:${h(c.color)}"></span>${h(c.name)}</span><span class="mini-envelope__value">${h(money0(spent))} / ${h(money0(c.budget))}</span></div>
        <div class="mini-envelope__bar"><span style="width:${(ratio * 100).toFixed(1)}%;--bar-color:${h(c.color)}"></span></div>
      </div>`;
    }).join('') || '<p class="panel__intro">No envelopes yet. Add one in Settings.</p>';

    const balances = balanceMap();
    const recent = [...m.txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
    const groups = [];
    recent.forEach((t) => {
      const day = t.date === todayISO() ? 'Today' : dateLabel(t.date);
      if (!groups.length || groups[groups.length - 1].day !== day) groups.push({ day, items: [] });
      groups[groups.length - 1].items.push(t);
    });
    $('#overview-receipt').innerHTML = groups.map((g, gi) => `<div class="receipt__group"><span>${h(g.day)}</span><span>${h(money0(g.items.filter((t) => t.type === 'expense').reduce((n, t) => n + Number(t.amount), 0)))}</span></div>` +
      g.items.map((t) => `<div class="receipt__row ${t.type === 'income' ? 'is-income' : ''} ${gi === 0 && g.day === 'Today' ? 'receipt__tear' : ''}">
        <span class="receipt__name"><span class="dot" style="--dot:${h(categoryById(t.category).color)}"></span><strong>${h(t.merchant)}</strong><small>${h(categoryById(t.category).name)}</small></span>
        <span class="receipt__amount">${t.type === 'income' ? '+' : '−'}${h(money(t.amount))}</span>
        <span class="receipt__balance">${h(money0(balances.get(t.id)))}</span>
      </div>`).join('')).join('') || '<p class="panel__intro">No records for this month yet.</p>';
  }

  function renderPaceChart(m) {
    const dim = daysIn(ui.month);
    const current = monthOf(todayISO());
    const through = ui.month === current ? new Date().getDate() : ui.month < current ? dim : 0;
    const daily = Array.from({ length: through }, (_, i) => m.txs.filter((t) => t.type === 'expense' && Number(t.date.slice(8, 10)) === i + 1).reduce((n, t) => n + Number(t.amount), 0));
    const allowance = m.daysLeft ? (Math.max(0, m.remaining) + sum(m.txs.filter((t) => t.type === 'expense' && Number(t.date.slice(8, 10)) > through), 'expense')) / Math.max(dim, 1) : m.budget / dim;
    const max = Math.max(allowance * 1.6, ...daily, 1);
    const w = 640, hgt = 132, padB = 20, barW = w / dim;
    const lineY = hgt - padB - (allowance / max) * (hgt - padB - 8);
    const bars = daily.map((v, i) => {
      const bh = (v / max) * (hgt - padB - 8);
      return `<rect x="${(i * barW + 1).toFixed(2)}" y="${(hgt - padB - bh).toFixed(2)}" width="${Math.max(1, barW - 2).toFixed(2)}" height="${Math.max(1, bh).toFixed(2)}" rx="1.5" fill="${v > allowance * 1.25 ? 'var(--danger)' : 'var(--series-1)'}"><title>${h(dateLabel(`${ui.month}-${pad(i + 1)}`))}: ${h(money(v))}</title></rect>`;
    }).join('');
    $('#pace-chart').innerHTML = `<svg viewBox="0 0 ${w} ${hgt}" role="img" aria-label="Daily spending bars for ${h(monthLabel(ui.month))} against the daily allowance">` +
      `<line x1="0" y1="${hgt - padB}" x2="${w}" y2="${hgt - padB}" stroke="var(--line)" stroke-width="1"/>` +
      `<line x1="0" y1="${lineY.toFixed(2)}" x2="${w}" y2="${lineY.toFixed(2)}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="4 4" opacity=".7"/>` +
      bars +
      `<text x="0" y="${hgt - 4}" fill="var(--muted)" font-size="10" font-family="var(--font-sans)">1</text>` +
      `<text x="${w}" y="${hgt - 4}" text-anchor="end" fill="var(--muted)" font-size="10" font-family="var(--font-sans)">${dim}</text></svg>`;
    $('#pace-legend').textContent = `Allowance ${money0(allowance)} a day`;
  }

  function filteredTransactions() {
    const f = ui.filters;
    const q = f.q.trim().toLowerCase();
    let list = transactionsFor(ui.month).filter((t) => {
      if (f.category && t.category !== f.category) return false;
      if (f.type && t.type !== f.type) return false;
      if (q && !`${t.merchant} ${t.note} ${categoryById(t.category).name}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const sorters = {
      'date-desc': (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
      'date-asc': (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
      'amount-desc': (a, b) => Number(b.amount) - Number(a.amount),
      'amount-asc': (a, b) => Number(a.amount) - Number(b.amount),
      merchant: (a, b) => a.merchant.localeCompare(b.merchant)
    };
    return list.sort(sorters[f.sort] || sorters['date-desc']);
  }

  function renderTransactions() {
    const selCat = $('#tx-category');
    const options = state.categories.map((c) => `<option value="${h(c.id)}">${h(c.name)}</option>`).join('');
    if (selCat.dataset.signature !== options) { selCat.innerHTML = `<option value="">All envelopes</option>${options}`; selCat.dataset.signature = options; }
    selCat.value = ui.filters.category;
    $('#tx-type').value = ui.filters.type;
    $('#tx-sort').value = ui.filters.sort;
    $('#tx-search').value = ui.filters.q;
    const list = filteredTransactions();
    const shown = list.slice(0, ui.filters.limit);
    const balances = balanceMap();
    const tearIndex = ui.filters.sort === 'date-desc' ? shown.findIndex((t) => t.date !== todayISO()) : -1;
    $('#tx-result').textContent = `${list.length} record${list.length === 1 ? '' : 's'} · ${h(money(sum(list, 'expense')))} spent · ${h(money(sum(list, 'income')))} income`;
    $('#tx-rows').innerHTML = shown.map((t, i) => `<tr data-id="${h(t.id)}" class="${i === tearIndex ? 'tear-after' : ''}">
      <td data-label="Date">${h(dateLabel(t.date))}</td>
      <td data-label="Merchant"><span class="cell-merchant"><span class="dot" style="--dot:${h(categoryById(t.category).color)}"></span><span><strong>${h(t.merchant)}</strong>${t.note ? `<small>${h(t.note)}</small>` : ''}</span></span></td>
      <td data-label="Envelope"><span class="tag">${h(categoryById(t.category).name)}</span></td>
      <td data-label="Amount" class="num ${t.type === 'income' ? 'amount-in' : ''}">${t.type === 'income' ? '+' : '−'}${h(money(t.amount))}</td>
      <td data-label="Balance" class="num">${h(money(balances.get(t.id)))}</td>
      <td data-label="Actions"><span class="row-actions"><button class="btn btn--icon" type="button" data-action="edit-expense" data-id="${h(t.id)}" aria-label="Edit ${h(t.merchant)}">${icon('edit')}</button><button class="btn btn--icon" type="button" data-action="delete-expense" data-id="${h(t.id)}" aria-label="Delete ${h(t.merchant)}">${icon('trash')}</button></span></td>
    </tr>`).join('');
    $('#tx-empty').hidden = list.length > 0;
    $('#tx-more').hidden = shown.length >= list.length;
    $('#transactions-subtitle').textContent = `${monthLabel(ui.month)} · search, filter and edit any record in this month.`;
    $$('.data-table th button').forEach((b) => {
      const key = b.dataset.sort;
      b.closest('th').setAttribute('aria-sort', ui.filters.sort.startsWith(key) ? (ui.filters.sort.endsWith('asc') ? 'ascending' : 'descending') : 'none');
    });
  }

  function renderEnvelopes() {
    const m = metrics(ui.month);
    $('#envelopes-subtitle').textContent = `${monthLabel(ui.month)} · ${money0(m.spent)} of ${money0(m.budget)} planned across ${state.categories.length} envelopes.`;
    $('#envelope-grid').innerHTML = state.categories.map((c) => {
      const spent = m.byCategory.get(c.id) || 0;
      const ratio = c.budget ? clamp(spent / c.budget, 0, 1) : 0;
      const status = envelopeStatus(spent, c.budget, ui.month);
      const left = c.budget - spent;
      return `<article class="envelope-card ${ui.filters.category === c.id ? 'is-selected' : ''}">
        <div class="envelope-card__top"><span class="envelope-card__title"><span class="dot" style="--dot:${h(c.color)}"></span>${h(c.name)}</span><span class="status ${status.cls}">${h(status.label)}</span></div>
        <div><p class="envelope-card__amount">${h(money0(spent))}</p><p class="envelope-card__sub">of ${h(money0(c.budget))} planned</p></div>
        <div class="envelope-card__bar"><span style="width:${(ratio * 100).toFixed(1)}%;background:${h(c.color)}"></span></div>
        <div class="envelope-card__meta"><span>${left >= 0 ? `${h(money0(left))} left` : `${h(money0(-left))} over`}</span><span>${c.budget ? Math.round(spent / c.budget * 100) : 0}% used</span></div>
        <div class="envelope-card__actions"><button class="btn btn--secondary" type="button" data-action="envelope-records" data-id="${h(c.id)}">View records</button><button class="btn btn--secondary" type="button" data-action="expense-in-envelope" data-id="${h(c.id)}">Add expense</button></div>
      </article>`;
    }).join('');
  }

  function renderRecurring() {
    $('#recurring-list').innerHTML = state.recurring.map((r) => `<article class="recurring-item ${r.active ? '' : 'is-paused'}">
      <div><p class="recurring-item__title"><span class="dot" style="--dot:${h(categoryById(r.category).color)}"></span>${h(r.merchant)}</p><p class="recurring-item__meta">${h(categoryById(r.category).name)} · day ${r.day} · next ${h(dateLabel(r.nextDate))}${r.active ? '' : ' · paused'}</p></div>
      <p class="recurring-item__amount">${h(money(r.amount))}</p>
      <div class="recurring-item__actions">
        <button class="btn btn--secondary" type="button" data-action="log-recurring" data-id="${h(r.id)}">Log now</button>
        <button class="btn btn--secondary" type="button" data-action="toggle-recurring" data-id="${h(r.id)}">${r.active ? 'Pause' : 'Resume'}</button>
        <button class="btn btn--icon" type="button" data-action="edit-recurring" data-id="${h(r.id)}" aria-label="Edit ${h(r.merchant)}">${icon('edit')}</button>
      </div>
    </article>`).join('') || '<div class="empty-state"><h2>No recurring items</h2><p>Add a fixed cost to hold it out of your daily allowance.</p><button class="btn btn--primary" type="button" data-action="new-recurring">Add recurring item</button></div>';
  }

  function renderReports() {
    const months = Array.from({ length: 6 }, (_, i) => addMonths(ui.month, i - 5));
    const data = months.map((k) => ({ key: k, value: sum(transactionsFor(k), 'expense') }));
    const max = Math.max(...data.map((d) => d.value), 1);
    const w = 720, hgt = 210, base = 170, bw = 74, gap = (w - data.length * bw) / (data.length + 1);
    $('#trend-chart').innerHTML = `<svg viewBox="0 0 ${w} ${hgt}" role="img" aria-label="Monthly spending for the last six months">` +
      [0, .5, 1].map((p) => `<line x1="0" y1="${base - p * 140}" x2="${w}" y2="${base - p * 140}" stroke="var(--line)"/>`).join('') +
      data.map((d, i) => {
        const bh = (d.value / max) * 140;
        const x = gap + i * (bw + gap);
        return `<rect x="${x}" y="${base - bh}" width="${bw}" height="${bh}" rx="3" fill="${d.key === ui.month ? 'var(--accent)' : 'var(--series-2)'}" opacity="${d.key === ui.month ? '1' : '.62'}"><title>${h(monthLabel(d.key))}: ${h(money(d.value))}</title></rect>` +
          `<text x="${x + bw / 2}" y="${base + 18}" text-anchor="middle" fill="var(--muted)" font-size="12" font-family="var(--font-sans)">${h(shortMonth(d.key))}</text>` +
          `<text x="${x + bw / 2}" y="${base - bh - 7}" text-anchor="middle" fill="var(--ink)" font-size="11" font-family="var(--font-mono)">${h(money0(d.value))}</text>`;
      }).join('') + '</svg>';

    const m = metrics(ui.month);
    const cats = [...state.categories].map((c) => ({ ...c, value: m.byCategory.get(c.id) || 0 })).filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
    const catMax = Math.max(...cats.map((c) => c.value), 1);
    $('#report-categories').innerHTML = cats.map((c) => `<div class="report-row"><span>${h(c.name)}</span><span class="report-row__bar"><span style="width:${(c.value / catMax * 100).toFixed(1)}%;background:${h(c.color)}"></span></span><span class="report-row__value">${h(money0(c.value))}</span></div>`).join('') || '<p class="panel__intro">No spending in this month.</p>';

    const byMerchant = new Map();
    m.txs.filter((t) => t.type === 'expense').forEach((t) => byMerchant.set(t.merchant, (byMerchant.get(t.merchant) || 0) + Number(t.amount)));
    const merchants = [...byMerchant].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const mMax = Math.max(...merchants.map((x) => x[1]), 1);
    $('#report-merchants').innerHTML = merchants.map(([name, value]) => `<div class="report-row"><span>${h(name)}</span><span class="report-row__bar"><span style="width:${(value / mMax * 100).toFixed(1)}%;background:var(--accent)"></span></span><span class="report-row__value">${h(money0(value))}</span></div>`).join('') || '<p class="panel__intro">No spending in this month.</p>';

    const prev = sum(transactionsFor(addMonths(ui.month, -1)), 'expense');
    const delta = prev > 0 ? (m.spent - prev) / prev * 100 : 0;
    const over = cats.filter((c) => c.value > c.budget && c.budget > 0);
    const top = cats[0];
    $('#report-notes').innerHTML = `<p>${prev > 0 ? `Spending is <strong>${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta).toFixed(1)}%</strong> against ${h(shortMonth(addMonths(ui.month, -1)))}.` : 'There is no previous month to compare.'}</p>` +
      `<p>${top ? `<strong>${h(top.name)}</strong> is the largest envelope at ${h(money(top.value))}, ${top.budget ? `${Math.round(top.value / top.budget * 100)}% of its plan.` : 'with no budget set.'}` : 'No envelope has spending yet.'}</p>` +
      `<p>${over.length ? `<strong>${over.length} envelope${over.length === 1 ? '' : 's'}</strong> are over budget: ${over.map((c) => h(c.name)).join(', ')}.` : 'Every envelope with a budget is still within its monthly limit.'}</p>` +
      `<p>Recurring items due later this month hold <strong>${h(money(m.scheduled))}</strong> out of the allowance.</p>`;
    $('#reports-subtitle').textContent = `${monthLabel(ui.month)} compared with the five months before it.`;
  }

  function renderSettingsStatic() {
    if ($('#shortcut-list').dataset.done) return;
    const html = SHORTCUTS.map(([key, label]) => `<div><span>${h(label)}</span><kbd>${h(key)}</kbd></div>`).join('');
    $('#shortcut-list').innerHTML = html;
    $('#dialog-shortcuts').innerHTML = html;
    $('#shortcut-list').dataset.done = '1';
  }

  /* Theme, views, navigation */
  function applyTheme(theme, instant = false) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').setAttribute('content', theme === 'amoled' ? '#000000' : '#f7f9f8');
    try { localStorage.setItem(THEME_KEY, theme); } catch (_) { /* ignore */ }
    if (instant) {
      document.documentElement.dataset.instant = 'true';
      requestAnimationFrame(() => { delete document.documentElement.dataset.instant; });
    }
    render();
  }
  function toggleTheme(instant = false) { applyTheme(document.documentElement.dataset.theme === 'light' ? 'amoled' : 'light', instant); }
  function setView(view) {
    if (!VIEWS.includes(view)) return;
    ui.view = view;
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function setMonth(key) {
    if (key < '2000-01' || key > addMonths(monthOf(todayISO()), 24)) return;
    ui.month = key;
    ui.filters.limit = 25;
    render();
  }
  function syncSidebar() {
    const hidden = window.matchMedia('(max-width: 820px)').matches && !document.body.classList.contains('menu-open');
    const sidebar = $('#sidebar');
    sidebar.toggleAttribute('inert', hidden);
    sidebar.setAttribute('aria-hidden', String(hidden));
  }
  function openMenu(open) {
    document.body.classList.toggle('menu-open', open);
    $('.scrim').hidden = !open;
    $('[data-action="open-menu"]').setAttribute('aria-expanded', String(open));
    syncSidebar();
  }

  /* Dialogs */
  function openDialog(id) { const d = $(id); if (!d.open) d.showModal(); }
  function closeDialog(dialog) { dialog.close(); }
  function clearErrors(form) {
    $$('[aria-invalid="true"]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    $$('.field__error', form).forEach((el) => { el.textContent = ''; });
    const status = $('[data-form-status]', form);
    if (status) status.textContent = '';
  }
  function setError(form, name, message) {
    const input = form.elements[name];
    if (!input) return;
    input.setAttribute('aria-invalid', 'true');
    const error = $(`[data-error="${name}"]`, form);
    if (error) error.textContent = message;
  }
  function fillCategorySelects() {
    const opts = state.categories.map((c) => `<option value="${h(c.id)}">${h(c.name)}</option>`).join('');
    ['#expense-form select[name="category"]', '#recurring-form select[name="category"]'].forEach((sel) => {
      const el = $(sel);
      if (el.dataset.signature !== opts) { el.innerHTML = `<option value="">Choose an envelope</option>${opts}`; el.dataset.signature = opts; }
    });
  }
  function openExpense(id, presetCategory) {
    const form = $('#expense-form');
    form.reset();
    clearErrors(form);
    fillCategorySelects();
    ui.editingExpenseId = id || null;
    const t = id ? state.transactions.find((x) => x.id === id) : null;
    $('#expense-dialog-title').textContent = t ? 'Edit expense' : presetCategory ? `Add expense to ${categoryById(presetCategory).name}` : 'Add expense';
    $('#expense-submit').innerHTML = `${icon(t ? 'check' : 'plus')}<span>${t ? 'Save expense' : 'Add expense'}</span>`;
    $('#delete-expense').hidden = !t;
    form.elements.type.value = t?.type || 'expense';
    form.elements.merchant.value = t?.merchant || '';
    form.elements.amount.value = t?.amount || '';
    form.elements.date.value = t?.date || todayISO();
    form.elements.category.value = t?.category || presetCategory || '';
    form.elements.note.value = t?.note || '';
    openDialog('#expense-dialog');
    setTimeout(() => form.elements.merchant.focus(), 0);
  }
  function submitExpense(event) {
    event.preventDefault();
    const form = event.currentTarget;
    clearErrors(form);
    const data = new FormData(form);
    const merchant = String(data.get('merchant') || '').trim();
    const amount = Number(data.get('amount'));
    const date = String(data.get('date') || '');
    const category = String(data.get('category') || '');
    const type = String(data.get('type') || 'expense');
    let valid = true;
    if (!merchant) { setError(form, 'merchant', 'Write the merchant or source.'); valid = false; }
    if (!Number.isFinite(amount) || amount <= 0) { setError(form, 'amount', 'Write an amount greater than zero.'); valid = false; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(`${date}T12:00:00`).getTime())) { setError(form, 'date', 'Write a valid date.'); valid = false; }
    if (!state.categories.some((c) => c.id === category)) { setError(form, 'category', 'Choose an envelope.'); valid = false; }
    if (!valid) { $('[aria-invalid="true"]', form)?.focus(); return; }
    const record = { id: ui.editingExpenseId || uid(), merchant, amount: Math.round(amount * 100) / 100, date, category, type, note: String(data.get('note') || '').trim() };
    const previous = state.transactions.find((t) => t.id === record.id);
    if (previous) state.transactions[state.transactions.indexOf(previous)] = record;
    else state.transactions.push(record);
    ui.month = monthOf(date);
    closeDialog($('#expense-dialog'));
    save();
    toast(previous ? 'Expense updated.' : 'Expense added.', {
      action: 'Undo',
      onAction: () => {
        if (previous) state.transactions[state.transactions.indexOf(state.transactions.find((t) => t.id === record.id))] = previous;
        else state.transactions = state.transactions.filter((t) => t.id !== record.id);
        save();
        toast('Change undone.');
      }
    });
  }
  function askConfirm(message, onAccept, label = 'Confirm') {
    $('#confirm-message').textContent = message;
    $('#confirm-accept').textContent = label;
    const btn = $('#confirm-accept');
    btn.onclick = () => { closeDialog($('#confirm-dialog')); onAccept(); };
    openDialog('#confirm-dialog');
  }
  function deleteExpense(id) {
    const t = state.transactions.find((x) => x.id === id);
    if (!t) return;
    if ($('#expense-dialog').open) closeDialog($('#expense-dialog'));
    askConfirm(`Delete ${t.merchant} for ${money(t.amount)}?`, () => {
      state.transactions = state.transactions.filter((x) => x.id !== id);
      save();
      toast('Expense deleted.', {
        action: 'Undo',
        onAction: () => { state.transactions.push(t); save(); toast('Expense restored.'); }
      });
    }, 'Delete expense');
  }
  function openBudgets() {
    const form = $('#budget-form');
    clearErrors(form);
    form.elements['new-name'].value = '';
    form.elements['new-budget'].value = '';
    $('#budget-rows').innerHTML = state.categories.map((c) => `<div class="budget-row"><label for="budget-${h(c.id)}"><span class="dot" style="--dot:${h(c.color)}"></span>${h(c.name)}</label><input id="budget-${h(c.id)}" data-budget-id="${h(c.id)}" type="number" min="0" step="1" inputmode="numeric" value="${c.budget}"></div>`).join('');
    openDialog('#budget-dialog');
  }
  function submitBudgets(event) {
    event.preventDefault();
    const form = event.currentTarget;
    $$('[data-budget-id]', form).forEach((input) => {
      const c = state.categories.find((x) => x.id === input.dataset.budgetId);
      if (c) c.budget = Math.max(0, Number(input.value) || 0);
    });
    const name = String(form.elements['new-name'].value || '').trim();
    const amount = Number(form.elements['new-budget'].value);
    if (name && Number.isFinite(amount) && amount > 0) {
      const palette = ['#0e7c86', '#b26a3c', '#2e6f9e', '#4f7a4a', '#9c553d', '#466b5d'];
      state.categories.push({ id: uid(), name: name.slice(0, 28), budget: Math.round(amount), color: palette[state.categories.length % palette.length] });
    }
    closeDialog($('#budget-dialog'));
    save();
    toast('Budgets saved.');
  }
  function openRecurring(id) {
    const form = $('#recurring-form');
    form.reset();
    clearErrors(form);
    fillCategorySelects();
    ui.editingRecurringId = id || null;
    const r = id ? state.recurring.find((x) => x.id === id) : null;
    $('#recurring-dialog-title').textContent = r ? 'Edit recurring item' : 'Add recurring item';
    $('#recurring-submit').innerHTML = `${icon(r ? 'check' : 'plus')}<span>${r ? 'Save item' : 'Add recurring item'}</span>`;
    $('#delete-recurring').hidden = !r;
    form.elements.merchant.value = r?.merchant || '';
    form.elements.amount.value = r?.amount || '';
    form.elements.day.value = r?.day || 1;
    form.elements.category.value = r?.category || '';
    form.elements.status.value = r?.active === false ? 'paused' : 'active';
    openDialog('#recurring-dialog');
    setTimeout(() => form.elements.merchant.focus(), 0);
  }
  function submitRecurring(event) {
    event.preventDefault();
    const form = event.currentTarget;
    clearErrors(form);
    const data = new FormData(form);
    const merchant = String(data.get('merchant') || '').trim();
    const amount = Number(data.get('amount'));
    const day = Number(data.get('day'));
    const category = String(data.get('category') || '');
    let valid = true;
    if (!merchant) { setError(form, 'merchant', 'Write the merchant or source.'); valid = false; }
    if (!Number.isFinite(amount) || amount <= 0) { setError(form, 'amount', 'Write an amount greater than zero.'); valid = false; }
    if (!Number.isInteger(day) || day < 1 || day > 28) { setError(form, 'day', 'Write a day from 1 to 28.'); valid = false; }
    if (!state.categories.some((c) => c.id === category)) { setError(form, 'category', 'Choose an envelope.'); valid = false; }
    if (!valid) { $('[aria-invalid="true"]', form)?.focus(); return; }
    const previous = state.recurring.find((r) => r.id === ui.editingRecurringId);
    const record = { id: previous?.id || uid(), merchant, amount: Math.round(amount * 100) / 100, day, category, active: data.get('status') === 'active', nextDate: nextDue(day) };
    if (previous) state.recurring[state.recurring.indexOf(previous)] = record;
    else state.recurring.push(record);
    closeDialog($('#recurring-dialog'));
    save();
    toast(previous ? 'Recurring item updated.' : 'Recurring item added.');
  }
  function logRecurring(id, silent = false) {
    const r = state.recurring.find((x) => x.id === id);
    if (!r) return;
    const loggedDate = r.nextDate;
    state.transactions.push({ id: uid(), date: loggedDate, merchant: r.merchant, amount: r.amount, type: 'expense', category: r.category, note: 'Recurring item' });
    r.nextDate = addMonths(monthOf(loggedDate), 1) + '-' + pad(r.day);
    ui.month = monthOf(loggedDate) < monthOf(todayISO()) ? monthOf(todayISO()) : monthOf(loggedDate);
    save();
    if (!silent) toast(`${r.merchant} logged.`);
  }
  function postDue() {
    const due = state.recurring.filter((r) => r.active && r.nextDate <= todayISO());
    if (!due.length) { toast('No recurring items are due.'); return; }
    due.forEach((r) => logRecurring(r.id, true));
    toast(`${due.length} recurring item${due.length === 1 ? '' : 's'} posted.`);
  }

  /* Data import/export */
  function download(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportCSV() {
    const rows = [['date', 'merchant', 'amount', 'type', 'category', 'note']];
    state.transactions.forEach((t) => rows.push([t.date, t.merchant, t.amount, t.type, categoryById(t.category).name, t.note || '']));
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    download(csv, `spend-tracker-${todayISO()}.csv`, 'text/csv;charset=utf-8');
    toast('CSV exported.');
  }
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  }
  function importCSV(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const rows = parseCSV(String(reader.result || ''));
        if (rows.length < 2) throw new Error('The file has no records.');
        const head = rows[0].map((s) => String(s).trim().toLowerCase());
        const col = (name) => head.indexOf(name);
        const dateI = col('date'), merchantI = col('merchant'), amountI = col('amount'), typeI = col('type'), catI = col('category'), noteI = col('note');
        if ([dateI, merchantI, amountI].some((i) => i < 0)) throw new Error('The file needs date, merchant and amount columns.');
        let added = 0;
        rows.slice(1).forEach((r) => {
          const date = String(r[dateI] || '').trim();
          const merchant = String(r[merchantI] || '').trim();
          const amount = Number(String(r[amountI] || '').replace(/[^\d.-]/g, ''));
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !merchant || !Number.isFinite(amount) || amount <= 0) return;
          const catName = String(r[catI] || 'Other').trim();
          let category = state.categories.find((c) => c.name.toLowerCase() === catName.toLowerCase());
          if (!category) {
            category = { id: uid(), name: catName.slice(0, 28), budget: 0, color: '#6b7a31' };
            state.categories.push(category);
          }
          state.transactions.push({ id: uid(), date, merchant, amount: Math.round(amount * 100) / 100, type: String(r[typeI] || 'expense').toLowerCase() === 'income' ? 'income' : 'expense', category: category.id, note: String(r[noteI] || '').trim() });
          added++;
        });
        if (!added) throw new Error('No usable rows were found.');
        save();
        toast(`${added} record${added === 1 ? '' : 's'} imported.`);
      } catch (err) {
        toast(err.message || 'Import failed.', 'error');
      }
    };
    reader.onerror = () => toast('The file could not be read.', 'error');
    reader.readAsText(file);
  }

  /* Toasts */
  function toast(message, options = {}) {
    const el = document.createElement('div');
    el.className = `toast ${options.type === 'error' ? 'toast--error' : ''}`;
    el.innerHTML = `<span class="toast__icon">${icon(options.type === 'error' ? 'alert' : 'check')}</span><span class="toast__text">${h(message)}</span>` +
      (options.action ? `<button class="toast__action" type="button">${h(options.action)}</button>` : '') +
      `<button class="toast__close" type="button" aria-label="Dismiss message">${icon('close')}</button>`;
    $('#toasts').appendChild(el);
    requestAnimationFrame(() => el.removeAttribute('data-entering'));
    const id = ++ui.toastSeq;
    const remove = () => {
      clearTimeout(ui.toastTimers.get(id));
      ui.toastTimers.delete(id);
      el.setAttribute('data-leaving', '');
      setTimeout(() => el.remove(), 420);
    };
    ui.toastTimers.set(id, setTimeout(remove, options.action ? 6500 : 4000));
    el.querySelector('.toast__close').onclick = remove;
    const action = el.querySelector('.toast__action');
    if (action) action.onclick = () => { options.onAction?.(); remove(); };
    let startX = 0, startTime = 0, dragging = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true; startX = e.clientX; startTime = Date.now();
      el.setPointerCapture(e.pointerId);
      el.style.transition = 'none';
    });
    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      el.style.transform = `translateX(${dx}px)`;
      el.style.opacity = String(clamp(1 - Math.abs(dx) / 180, .2, 1));
    });
    const end = (e) => {
      if (!dragging) return;
      dragging = false;
      const dx = e.clientX - startX;
      const velocity = Math.abs(dx) / Math.max(1, Date.now() - startTime);
      el.style.transition = '';
      el.style.transform = '';
      el.style.opacity = '';
      if (Math.abs(dx) > 100 || velocity > .11) remove();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ui.toastTimers.forEach((timer) => clearTimeout(timer));
    else ui.toastTimers.forEach((timer, id) => {
      clearTimeout(timer);
      ui.toastTimers.set(id, setTimeout(() => {
        const el = $(`#toasts .toast:nth-child(${id})`);
        if (el) { el.setAttribute('data-leaving', ''); setTimeout(() => el.remove(), 420); }
      }, 2000));
    });
  });

  /* Command palette */
  function commandItems(query) {
    const q = query.trim().toLowerCase();
    const commands = [
      { label: 'Add expense', hint: 'N', icon: 'plus', run: () => openExpense() },
      ...VIEWS.map((v) => ({ label: `Go to ${v[0].toUpperCase() + v.slice(1)}`, hint: v === 'overview' ? '1' : '', icon: 'right', run: () => setView(v) })),
      { label: 'Toggle theme', hint: 'T', icon: 'sun', run: () => toggleTheme() },
      { label: 'Export CSV', hint: '', icon: 'download', run: exportCSV },
      { label: 'Post due recurring items', hint: '', icon: 'check', run: postDue }
    ];
    const records = state.transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 400)
      .filter((t) => !q || `${t.merchant} ${t.note} ${categoryById(t.category).name}`.toLowerCase().includes(q))
      .slice(0, 8)
      .map((t) => ({ label: `${t.merchant} — ${money(t.amount)}`, hint: dateLabel(t.date), icon: 'receipt', run: () => { ui.month = monthOf(t.date); ui.filters.q = t.merchant; setView('transactions'); } }));
    const filteredCommands = commands.filter((c) => !q || c.label.toLowerCase().includes(q));
    return [...filteredCommands, ...records];
  }
  function openPalette() {
    const p = $('#palette');
    p.hidden = false;
    $('#palette-input').value = '';
    renderPalette();
    requestAnimationFrame(() => $('#palette-input').focus());
  }
  function closePalette() { $('#palette').hidden = true; }
  function renderPalette() {
    const items = commandItems($('#palette-input').value);
    ui.paletteItems = items;
    ui.paletteIndex = clamp(ui.paletteIndex, 0, Math.max(0, items.length - 1));
    if (!items.length) { $('#palette-results').innerHTML = '<p class="palette__empty">No matching records or commands.</p>'; return; }
    $('#palette-results').innerHTML = items.map((item, i) => `<button class="palette__item" type="button" role="option" aria-selected="${i === ui.paletteIndex}" data-index="${i}">${icon(item.icon)}<span>${h(item.label)}</span><span class="palette__hint">${h(item.hint)}</span></button>`).join('');
  }
  function paletteMove(delta) {
    if (!ui.paletteItems.length) return;
    ui.paletteIndex = (ui.paletteIndex + delta + ui.paletteItems.length) % ui.paletteItems.length;
    renderPalette();
    $(`.palette__item[data-index="${ui.paletteIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  function paletteSelect() {
    const item = ui.paletteItems[ui.paletteIndex];
    if (!item) return;
    closePalette();
    item.run();
  }

  /* Events */
  document.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-view-target]');
    if (viewBtn) { setView(viewBtn.dataset.viewTarget); openMenu(false); return; }
    const themeBtn = e.target.closest('[data-theme-choice]');
    if (themeBtn) { applyTheme(themeBtn.dataset.themeChoice); return; }
    const sortBtn = e.target.closest('[data-sort]');
    if (sortBtn) {
      const key = sortBtn.dataset.sort;
      const current = ui.filters.sort;
      ui.filters.sort = current.startsWith(key) && current.endsWith('asc') ? `${key}-desc` : `${key}-asc`;
      renderTransactions();
      return;
    }
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      const id = actionBtn.dataset.id;
      switch (actionBtn.dataset.action) {
        case 'open-menu': openMenu(true); break;
        case 'close-menu': openMenu(false); break;
        case 'prev-month': setMonth(addMonths(ui.month, -1)); break;
        case 'next-month': setMonth(addMonths(ui.month, 1)); break;
        case 'palette': openPalette(); break;
        case 'toggle-theme': toggleTheme(); break;
        case 'new-expense': openExpense(); break;
        case 'clear-filters': ui.filters = { q: '', category: '', type: '', sort: 'date-desc', limit: 25 }; render(); break;
        case 'edit-expense': openExpense(id); break;
        case 'delete-expense': deleteExpense(id); break;
        case 'envelope-records': ui.filters.category = id; ui.filters.limit = 25; setView('transactions'); break;
        case 'expense-in-envelope': openExpense(null, id); break;
        case 'edit-budgets': openBudgets(); break;
        case 'new-recurring': openRecurring(); break;
        case 'edit-recurring': openRecurring(id); break;
        case 'toggle-recurring': {
          const r = state.recurring.find((x) => x.id === id);
          if (r) { r.active = !r.active; save(); toast(r.active ? `${r.merchant} resumed.` : `${r.merchant} paused.`); }
          break;
        }
        case 'log-recurring': logRecurring(id); break;
        case 'post-due': postDue(); break;
        case 'export': exportCSV(); break;
        case 'import': $('#import-file').click(); break;
        case 'backup': download(JSON.stringify(state, null, 2), `spend-tracker-backup-${todayISO()}.json`, 'application/json'); toast('JSON backup downloaded.'); break;
        case 'reset': askConfirm('Replace every record with the synthetic demo data?', () => { state = seedState(); ui.month = monthOf(todayISO()); save(); toast('Demo data restored.'); }, 'Reset demo data'); break;
        case 'clear': askConfirm('Delete every transaction and recurring item? This cannot be undone.', () => { state.transactions = []; state.recurring = []; state.categories = state.categories.map((c) => ({ ...c, budget: 0 })); save(); toast('All records cleared.'); }, 'Clear all records'); break;
        case 'shortcuts': openDialog('#shortcuts-dialog'); break;
        case 'close-dialog': closeDialog(actionBtn.closest('dialog')); break;
        default: break;
      }
    }
    const paletteItem = e.target.closest('.palette__item');
    if (paletteItem) { ui.paletteIndex = Number(paletteItem.dataset.index); paletteSelect(); return; }
    if (e.target.id === 'palette') closePalette();
    $$('dialog').forEach((d) => { if (e.target === d) d.close(); });
  });

  $('#palette').addEventListener('pointerdown', (e) => { if (e.target.id === 'palette') closePalette(); });
  $('#palette-input').addEventListener('input', () => { ui.paletteIndex = 0; renderPalette(); });
  $('#palette-input').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); paletteMove(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); paletteMove(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); paletteSelect(); }
  });
  $('#tx-search').addEventListener('input', (e) => { ui.filters.q = e.target.value; ui.filters.limit = 25; renderTransactions(); });
  $('#tx-category').addEventListener('change', (e) => { ui.filters.category = e.target.value; ui.filters.limit = 25; render(); });
  $('#tx-type').addEventListener('change', (e) => { ui.filters.type = e.target.value; ui.filters.limit = 25; renderTransactions(); });
  $('#tx-sort').addEventListener('change', (e) => { ui.filters.sort = e.target.value; renderTransactions(); });
  $('#tx-more').addEventListener('click', () => { ui.filters.limit += 25; renderTransactions(); });
  $('#import-file').addEventListener('change', (e) => { const file = e.target.files?.[0]; if (file) importCSV(file); e.target.value = ''; });
  $('#expense-form').addEventListener('submit', submitExpense);
  $('#budget-form').addEventListener('submit', submitBudgets);
  $('#recurring-form').addEventListener('submit', submitRecurring);
  $('#delete-expense').addEventListener('click', () => deleteExpense(ui.editingExpenseId));
  $('#delete-recurring').addEventListener('click', () => {
    const r = state.recurring.find((x) => x.id === ui.editingRecurringId);
    if (!r) return;
    closeDialog($('#recurring-dialog'));
    askConfirm(`Delete ${r.merchant}?`, () => { state.recurring = state.recurring.filter((x) => x.id !== r.id); save(); toast('Recurring item deleted.'); }, 'Delete item');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('#palette').hidden) { closePalette(); return; }
      if (document.body.classList.contains('menu-open')) openMenu(false);
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if (!$('#palette').hidden) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
    if (typing || $$('dialog[open]').length) return;
    const key = e.key.toLowerCase();
    if (key === 'n') { e.preventDefault(); openExpense(); }
    else if (key === '/') { e.preventDefault(); setView('transactions'); $('#tx-search').focus(); }
    else if (key === 't') { e.preventDefault(); toggleTheme(true); }
    else if (key === '?') { e.preventDefault(); openDialog('#shortcuts-dialog'); }
    else if (/^[1-6]$/.test(key)) { e.preventDefault(); setView(VIEWS[Number(key) - 1]); }
    else if (key === '[') { e.preventDefault(); setMonth(addMonths(ui.month, -1)); }
    else if (key === ']') { e.preventDefault(); setMonth(addMonths(ui.month, 1)); }
  });

  /* Boot */
  state = loadState();
  let savedTheme = 'light';
  try { savedTheme = localStorage.getItem(THEME_KEY) || 'light'; } catch (_) { /* ignore */ }
  document.documentElement.dataset.theme = savedTheme === 'amoled' ? 'amoled' : 'light';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', savedTheme === 'amoled' ? '#000000' : '#f7f9f8');
  if (!localStorage.getItem(STORAGE_KEY)) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* ignore */ } }
  fillCategorySelects();
  syncSidebar();
  window.addEventListener('resize', syncSidebar);
  render();
})();
