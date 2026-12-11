/* TaskUs Hub - front end. Plain JavaScript, no build step. All text is inserted safely (never as raw HTML). */
(function () {
'use strict';

// ------------------------------------------------------------------ tiny helpers
const $ = (s, r) => (r || document).querySelector(s);
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = !!v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids);
  return e;
}
function add(e, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    e.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return e;
}
const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  users: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8',
  check: 'M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
  cal: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z',
  share: 'M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13',
  bell: 'M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  plus: 'M12 5v14M5 12h14', x: 'M18 6L6 18M6 6l12 12', repeat: 'M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 01-4 4H3',
  out: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9', install: 'M12 3v12M7 10l5 5 5-5M5 21h14', chat: 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z', tick: 'M20 6L9 17l-5-5',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z', clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2', alert: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z', shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4', search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3', file: 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6', download: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3', trash: 'M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6', upload: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12', print: 'M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z', bolt: 'M13 2L3 14h9l-1 8 10-12h-9z', play: 'M5 3l14 9-14 9z', mail: 'M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2zM22 6l-10 7L2 6', chart: 'M3 3v18h18M7 14l4-4 3 3 5-6', left: 'M15 18l-6-6 6-6', right: 'M9 18l6-6-6-6', team: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8',
};
function icon(n, cls) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i ' + (cls || ''));
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONS[n] || ''); s.appendChild(p);
  return s;
}
const SVC_COLOR = { 'Freelance Accounting': '#1B8A8F', 'BTW Submission': '#E8A33D', 'HR Support': '#7A5AC8', 'Management Consulting': '#2B7DB5', 'Internal Audit': '#C23B31', 'Project Management': '#1F8A5F', 'Software (ITSOFTLAB360)': '#113D4B' };
const svcTag = s => el('span', { class: 'sv', style: '--c:' + (SVC_COLOR[s] || '#8AA0A8') }, s);
function countUp(node, to, ms) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !to) { node.textContent = to; return; }
  const t0 = performance.now(); ms = ms || 900; node.textContent = 0;
  const step = t => { const k = Math.min(1, (t - t0) / ms); node.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function ring(pct, label) {
  const NS = 'http://www.w3.org/2000/svg', r = 48, c = 2 * Math.PI * r;
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 120 120');
  s.innerHTML = '<defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E8A33D"/><stop offset="1" stop-color="#1B8A8F"/></linearGradient></defs><circle class="bg" cx="60" cy="60" r="48" fill="none" stroke-width="11"/><circle class="fg" cx="60" cy="60" r="48" fill="none" stroke-width="11" stroke-dasharray="' + c + '" stroke-dashoffset="' + c + '"/>';
  const fg = s.querySelector('.fg'); const v = el('div', { class: 'v' }); const n = el('span', {}); v.append(n, el('small', {}, '%'));
  requestAnimationFrame(() => requestAnimationFrame(() => { fg.style.strokeDashoffset = c * (1 - pct / 100); countUp(n, pct, 1100); }));
  return el('div', { class: 'ring', role: 'img', 'aria-label': label }, s, v);
}
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const diffDays = (a, b) => Math.round((parseD(a) - parseD(b)) / 86400000);
const fmtDate = s => s ? parseD(s.slice(0, 10)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
const fmtLong = s => s ? parseD(s.slice(0, 10)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
const fmtTime = s => s.slice(11, 16);
const initials = n => (n || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
function rel(due) {
  const n = diffDays(due, S.today);
  if (n < 0) return { text: `${-n} day${n === -1 ? '' : 's'} overdue`, cls: 'over' };
  if (n === 0) return { text: 'Today', cls: 'today' };
  if (n === 1) return { text: 'Tomorrow', cls: '' };
  if (n <= 7) return { text: `In ${n} days`, cls: '' };
  return { text: fmtDate(due), cls: '' };
}
function toast(msg, bad) {
  const t = el('div', { class: 'toast' + (bad ? ' bad' : '') }, msg);
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), bad ? 6000 : 3800);
}

// ------------------------------------------------------------------ api
const S = { user: null, meta: null, today: new Date().toISOString().slice(0, 10), view: null };
async function api(method, path, body) {
  const opt = { method, headers: { 'X-Hub': '1' }, credentials: 'same-origin' };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let r;
  try { r = await fetch(path, opt); } catch (e) { const er = new Error('Cannot reach the TaskUs Hub server. Is it still running?'); er.fromServer = true; throw er; }
  let data = null;
  try { data = await r.json(); } catch (e) { /* not json */ }
  if (r.status === 401 && path !== '/api/login') { S.user = null; renderLogin(); throw new Error('Please log in again'); }
  if (!r.ok) { const er = new Error((data && data.error) || 'Something went wrong'); er.fromServer = true; throw er; }
  return data;
}
const get = p => api('GET', p);
const post = (p, b) => api('POST', p, b || {});
const put = (p, b) => api('PUT', p, b || {});
const del = p => api('DELETE', p);
function qs(o) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== '' && v !== null && v !== undefined) p.set(k, v);
  const s = p.toString(); return s ? '?' + s : '';
}
async function loadMeta() { S.meta = await get('/api/meta'); S.today = S.meta.today; }
// What this login may do (update 4). Directors can do everything; the server checks every change again.
const can = p => !!S.user && (S.user.role === 'director' || (S.user.perms || []).includes(p));
const firstName = n => (n || '').split(' ')[0];

// ------------------------------------------------------------------ modal + forms
function modal(title, body, opts) {
  opts = opts || {};
  const back = el('div', { class: 'backdrop' });
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); };
  const onKey = e => { if (e.key === 'Escape' && !opts.locked) close(); };
  const box = el('div', { class: 'modal' + (opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true' },
    el('div', { class: 'mh' }, el('h3', {}, title), opts.locked ? null : el('button', { class: 'iconbtn', 'aria-label': 'Close', onclick: close }, icon('x'))),
    el('div', { class: 'mb' }, body));
  back.appendChild(box);
  back.addEventListener('mousedown', e => { if (e.target === back && !opts.locked) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
  const first = box.querySelector('input:not([type=hidden]),select,textarea'); if (first && !opts.noFocus) first.focus();
  return { close, box };
}

function buildField(f, val) {
  let ctl, get_;
  const id = 'f_' + f.name;
  const opts = (f.options || []).map(o => typeof o === 'object' ? o : { value: o, label: o });
  if (f.type === 'textarea') { ctl = el('textarea', { id, rows: f.rows || 4, maxlength: f.max || 4000, placeholder: f.placeholder || '' }); ctl.value = val ?? ''; get_ = () => ctl.value; }
  else if (f.type === 'select') {
    ctl = el('select', { id }, opts.map(o => el('option', { value: o.value }, o.label)));
    ctl.value = String(val ?? (opts[0] ? opts[0].value : '')); get_ = () => ctl.value;
  } else if (f.type === 'checks') {
    const sel = new Set((val || []).map(String));
    ctl = el('div', { class: 'checks' }, opts.map(o => el('label', {}, el('input', { type: 'checkbox', value: o.value, checked: sel.has(String(o.value)) }), o.label)));
    get_ = () => [...ctl.querySelectorAll('input:checked')].map(i => i.value);
  } else if (f.type === 'checkbox') {
    ctl = el('input', { type: 'checkbox', id, checked: !!val }); get_ = () => ctl.checked;
    return { wrap: el('div', { class: 'field' }, el('label', { class: 'switch' }, ctl, el('span', {}, f.label)), f.hint ? el('div', { class: 'hint' }, f.hint) : null), get: get_, ctl };
  } else {
    ctl = el('input', { id, type: f.type || 'text', maxlength: f.max || 200, autocomplete: 'off', placeholder: f.placeholder || '' });
    ctl.value = val ?? ''; get_ = () => ctl.value;
  }
  return { wrap: el('div', { class: 'field' }, f.label ? el('label', { class: 'lb', for: id }, f.label + (f.required ? ' *' : '')) : null, ctl, f.hint ? el('div', { class: 'hint' }, f.hint) : null), get: get_, ctl };
}

function formModal(o) {
  const built = {};
  const form = el('form', { novalidate: true });
  const err = el('div', { class: 'err hidden' });
  form.appendChild(err);
  let rowEl = null;
  const topSlot = el('div', {}); form.appendChild(topSlot);
  for (const f of o.fields) {
    const b = buildField(f, (o.values || {})[f.name]);
    built[f.name] = b;
    if (f.half) {
      if (!rowEl) { rowEl = el('div', { class: 'frow' }); form.appendChild(rowEl); }
      rowEl.appendChild(b.wrap);
      if (rowEl.children.length === 2) rowEl = null;
    } else { rowEl = null; form.appendChild(b.wrap); }
  }
  if (o.top) topSlot.appendChild(o.top(built));
  if (o.extra) form.appendChild(o.extra(built));
  const save = el('button', { class: 'btn primary', type: 'submit' }, o.submitLabel || 'Save');
  const foot = el('div', { class: 'row between mt' }, o.danger ? el('button', { class: 'btn danger', type: 'button', onclick: async () => { if (await o.danger.run(m)) m.close(); } }, o.danger.label) : el('span'),
    el('div', { class: 'row' }, o.locked ? null : el('button', { class: 'btn', type: 'button', onclick: () => m.close() }, 'Cancel'), save));
  form.appendChild(foot);
  const m = modal(o.title, form, { wide: o.wide, locked: o.locked });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const vals = {};
    for (const f of o.fields) vals[f.name] = built[f.name].get();
    for (const f of o.fields) if (f.required && (vals[f.name] === '' || vals[f.name] == null)) {
      err.textContent = `Please fill in: ${f.label}`; err.classList.remove('hidden'); built[f.name].ctl.focus(); return;
    }
    save.disabled = true; err.classList.add('hidden');
    try { const keep = await o.onSubmit(vals, m); if (keep !== false) m.close(); }
    catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
    save.disabled = false;
  });
  m.built = built;
  return m;
}

function confirmBox(title, text, okLabel, onOk) {
  const m = modal(title, el('div', {}, el('p', { style: 'margin-top:0' }, text),
    el('div', { class: 'row mt', style: 'justify-content:flex-end' },
      el('button', { class: 'btn', onclick: () => m.close() }, 'Cancel'),
      el('button', { class: 'btn danger', onclick: async () => { try { await onOk(); m.close(); } catch (e) { toast(e.message, true); } } }, okLabel))), { noFocus: true });
}

function secretBox(title, intro, email, pw) {
  const m = modal(title, el('div', {}, el('p', { style: 'margin-top:0' }, intro),
    el('div', { class: 'small muted' }, 'Login email'), el('div', { class: 'codebox' }, email),
    el('div', { class: 'small muted mt-s' }, 'Temporary password (shown only once)'), el('div', { class: 'codebox' }, pw),
    el('p', { class: 'small muted' }, 'They will be asked to choose a new password the first time they log in.'),
    el('div', { class: 'row mt', style: 'justify-content:flex-end' },
      el('button', { class: 'btn', onclick: () => { copy(`${email}\n${pw}`); } }, 'Copy'),
      el('button', { class: 'btn primary', onclick: () => m.close() }, 'Done'))), { noFocus: true });
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch (e) { const t = el('textarea', {}); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Copied'); } catch (x) { toast('Copy not available - select the text instead', true); } t.remove(); }
}

// ------------------------------------------------------------------ shared option lists
const userOpts = (none) => [...(none ? [{ value: '', label: none }] : []), ...S.meta.users.map(u => ({ value: u.id, label: u.name }))];
const clientOpts = (none) => [{ value: '', label: none || '- No client -' }, ...S.meta.clients.map(c => ({ value: c.id, label: c.name }))];
const svcOpts = (none) => [{ value: '', label: none || '- None -' }, ...S.meta.services.map(s => ({ value: s, label: s }))];
const REC = [{ value: 'none', label: 'One time' }, { value: 'weekly', label: 'Repeats weekly' }, { value: 'monthly', label: 'Repeats monthly' }, { value: 'quarterly', label: 'Repeats every 3 months' }, { value: 'yearly', label: 'Repeats yearly' }];
const TEMPLATES = [
  ['BTW return', 'deadline', 'BTW Submission', 'monthly'], ['Monthly bookkeeping close', 'deadline', 'Freelance Accounting', 'monthly'],
  ['Payroll run', 'deadline', 'HR Support', 'monthly'], ['Quarterly management accounts', 'deadline', 'Freelance Accounting', 'quarterly'],
  ['Annual financial statements', 'deadline', 'Freelance Accounting', 'yearly'], ['Internal audit fieldwork', 'deadline', 'Internal Audit', 'none'],
  ['Project status report', 'deadline', 'Project Management', 'monthly'], ['Client follow-up call', 'task', 'Management Consulting', 'none'],
];
const STATUS_BADGE = { prospect: 'blue', active: 'green', 'on hold': 'amber', archived: '' };

// ------------------------------------------------------------------ item (deadline/task) form + row
function itemForm(it, after) {
  it = it || {};
  const isNew = !it.id;
  const fields = [
    { name: 'title', label: 'What needs doing', required: true, max: 160 },
    { name: 'kind', label: 'Type', type: 'select', options: [{ value: 'deadline', label: 'Deadline' }, { value: 'task', label: 'Task' }], half: true },
    { name: 'due_date', label: 'Due date', type: 'date', required: true, half: true },
    { name: 'client_id', label: 'Client', type: 'select', options: clientOpts(), half: true },
    { name: 'service', label: 'Service line', type: 'select', options: svcOpts(), half: true },
    { name: 'priority', label: 'Priority', type: 'select', options: [{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }], half: true },
    { name: 'recurrence', label: 'Repeat', type: 'select', options: REC, half: true },
    { name: 'assignee_ids', label: 'Assigned to (tick one or more)', type: 'checks', options: S.meta.users.map(u => ({ value: u.id, label: u.name })),
      hint: 'Everyone ticked gets the reminders and finds it under Mine. Tick nobody to give it to the client\'s account manager.' },
    ...(isNew ? [] : [{ name: 'status', label: 'Status', type: 'select', options: [{ value: 'open', label: 'Open' }, { value: 'in_progress', label: 'In progress' }, { value: 'done', label: 'Done' }], half: true }]),
    { name: 'notes', label: 'Notes', type: 'textarea', rows: 3 },
    { name: 'shared', type: 'checkbox', label: 'Show this to the client in their portal', hint: 'Only the title, service and date are shown - never your notes.' },
  ];
  const values = Object.assign({ kind: 'deadline', priority: 'normal', recurrence: 'none', due_date: S.today, status: 'open' }, it);
  if (!values.assignee_ids) values.assignee_ids = it.owner_id ? [it.owner_id] : (isNew && !it.client_id ? [S.user.id] : []);
  if (values.client_id === null) values.client_id = '';
  const m = formModal({
    title: isNew ? 'New deadline or task' : 'Edit', fields, values, submitLabel: isNew ? 'Add' : 'Save',
    top: isNew ? (b) => {
      const sel = el('select', {}, el('option', { value: '' }, '- Start from a template (optional) -'), TEMPLATES.map((t, i) => el('option', { value: i }, t[0])));
      sel.addEventListener('change', () => {
        const t = TEMPLATES[sel.value]; if (!t) return;
        b.title.ctl.value = t[0]; b.kind.ctl.value = t[1]; b.service.ctl.value = t[2]; b.recurrence.ctl.value = t[3];
      });
      return el('div', { class: 'field' }, el('label', { class: 'lb' }, 'Quick start'), sel);
    } : null,
    extra: isNew ? null : () => filesPanel('item', it.id, { shareable: !!it.client_id }),
    onSubmit: async v => {
      const ids = v.assignee_ids.map(Number);
      if (!isNew && it.assignee_ids && it.assignee_ids.length) ids.sort((a, b) => (it.assignee_ids.indexOf(a) + 1 || 99) - (it.assignee_ids.indexOf(b) + 1 || 99));
      const body = Object.assign({}, v, { assignee_ids: ids, owner_id: ids[0] || null, client_id: v.client_id || null });
      if (isNew) { await post('/api/items', body); toast('Added'); }
      else {
        const r = await put('/api/items/' + it.id, body);
        if (r.next_date) toast('Done. Next one created for ' + fmtDate(r.next_date)); else toast('Saved');
      }
      if (after) after();
    },
    danger: isNew ? null : { label: 'Delete', run: async (mm) => { return new Promise(res => confirmBox('Delete this?', 'This removes it permanently. If it is finished, tick it as done instead so the record stays.', 'Delete', async () => { await del('/api/items/' + it.id); toast('Deleted'); if (after) after(); res(true); })); } },
  });
  return m;
}

async function completeItem(it, after) {
  try {
    const r = await post(`/api/items/${it.id}/complete`);
    toast(r.next_date ? `Done. Next one created for ${fmtDate(r.next_date)}` : 'Marked as done');
    if (after) after();
  } catch (e) { toast(e.message, true); }
}
async function reopenItem(it, after) {
  try { await put('/api/items/' + it.id, Object.assign({}, it, { status: 'open', owner_id: it.owner_id || null, client_id: it.client_id || null })); toast('Reopened'); if (after) after(); }
  catch (e) { toast(e.message, true); }
}

function itemRow(it, o) {
  o = o || {};
  const done = it.status === 'done';
  const r = rel(it.due_date);
  return el('div', { class: 'li click' + (done ? ' done' : ''), onclick: ev => { if (!ev.target.closest('.check, .later')) itemForm(it, o.after); } },
    el('button', { class: 'check' + (done ? ' on' : ''), title: done ? 'Reopen' : 'Mark as done', 'aria-label': done ? 'Reopen' : 'Mark as done',
      onclick: () => done ? reopenItem(it, o.after) : completeItem(it, o.after) }, done ? icon('tick', 's') : null),
    el('div', { class: 'grow' },
      el('div', { class: 't' }, it.title),
      el('div', { class: 'meta' },
        !o.hideClient && it.client_name ? el('span', {}, it.client_name) : null,
        it.service ? svcTag(it.service) : null,
        it.kind === 'task' ? el('span', { class: 'badge' }, 'Task') : null,
        it.priority === 'high' ? el('span', { class: 'badge red' }, 'High') : null,
        it.recurrence !== 'none' ? el('span', { class: 'badge', title: 'Repeats ' + it.recurrence }, icon('repeat', 's'), it.recurrence) : null,
        it.shared ? el('span', { class: 'badge gold' }, 'Client can see') : null,
        (it.assignees && it.assignees.length) ? el('span', { class: 'row gap-s', title: it.assignees.map(a => a.name).join(', ') }, it.assignees.slice(0, 3).map(a => el('span', { class: 'avatar sm' }, initials(a.name))), it.assignees.length === 1 ? firstName(it.assignees[0].name) : it.assignees.map(a => firstName(a.name)).slice(0, 3).join(', ') + (it.assignees.length > 3 ? ' +' + (it.assignees.length - 3) : ''))
          : it.owner_name ? el('span', { class: 'row gap-s' }, el('span', { class: 'avatar sm' }, initials(it.owner_name)), it.owner_name.split(' ')[0]) : el('span', { class: 'badge amber' }, 'Unassigned'))),
    el('div', { class: 'due ' + (done ? '' : r.cls) }, done ? 'Done' : r.text, !done && r.cls === '' && diffDays(it.due_date, S.today) > 7 ? null : el('div', { class: 'tiny muted', style: 'font-weight:400' }, fmtDate(it.due_date))));
}

// ------------------------------------------------------------------ month grid
function monthGrid(o) {
  const first = new Date(o.year, o.month, 1);
  const lead = (first.getDay() + 6) % 7;
  const start = new Date(o.year, o.month, 1 - lead);
  const g = el('div', { class: 'cal' });
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach(d => g.appendChild(el('div', { class: 'dow' }, d)));
  const weeks = Math.ceil((lead + new Date(o.year, o.month + 1, 0).getDate()) / 7);
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = ymd(d); const evs = (o.events[key] || []);
    const cell = el('div', { class: 'day' + (d.getMonth() !== o.month ? ' out' : '') + (key === S.today ? ' today' : ''), onclick: e => { if (e.target === cell || e.target.classList.contains('dn')) o.onDay(key); } },
      el('span', { class: 'dn' }, d.getDate()));
    evs.slice(0, 3).forEach(ev => cell.appendChild(el('button', { class: 'ev ' + (ev.cls || ''), title: ev.title || ev.label, onclick: () => o.onEvent(ev) }, ev.label)));
    if (evs.length > 3) cell.appendChild(el('div', { class: 'more' }, `+${evs.length - 3} more`));
    g.appendChild(cell);
  }
  return g;
}
function monthNav(state, rerender) {
  const label = new Date(state.year, state.month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const go = n => { const d = new Date(state.year, state.month + n, 1); state.year = d.getFullYear(); state.month = d.getMonth(); rerender(); };
  return el('div', { class: 'row mb' }, el('button', { class: 'btn sm', onclick: () => go(-1), 'aria-label': 'Previous month' }, icon('left', 's')),
    el('h3', { style: 'min-width:170px;text-align:center' }, label), el('button', { class: 'btn sm', onclick: () => go(1), 'aria-label': 'Next month' }, icon('right', 's')),
    el('button', { class: 'btn sm ghost', onclick: () => { const t = parseD(S.today); state.year = t.getFullYear(); state.month = t.getMonth(); rerender(); } }, 'Today'));
}

// ------------------------------------------------------------------ shell
const NAV = [['today', 'Today', 'bolt'], ['clients', 'Clients', 'users'], ['deadlines', 'Deadlines & tasks', 'check'], ['meetings', 'Meetings', 'cal'], ['social', 'Social media', 'share'], ['reports', 'Reports', 'chart'], ['dashboard', 'Overview', 'home'], ['alerts', 'Alerts', 'bell']];
const BOTTOM = [['today', 'Today', 'bolt'], ['clients', 'Clients', 'users'], ['deadlines', 'Deadlines', 'check'], ['meetings', 'Meetings', 'cal'], ['social', 'Social', 'share']];

function shell(content, route) {
  const root = $('#app'); root.replaceChildren();
  const u = S.user; const unread = S.unread || 0;
  const navLink = (r, label, ic, bottom) => el('a', { href: '#/' + r, class: route === r ? 'on' : '' }, icon(ic), bottom ? label : el('span', {}, label),
    !bottom && r === 'alerts' && unread ? el('span', { class: 'count' }, unread) : null);
  const side = el('aside', { class: 'side' },
    el('div', { class: 'brand' }, el('img', { class: 'logo-img', src: '/img/logo-white.png', alt: 'TaskUs Corporate Services N.V.' }), el('div', { class: 'tag' }, 'Workflow hub')),
    el('nav', { class: 'nav' }, NAV.filter(n => n[0] !== 'reports' || can('reports_view')).map(n => navLink(n[0], n[1], n[2]))),
    el('div', { class: 'spacer' }),
    el('button', { class: 'tour-btn', onclick: () => openPalette() }, icon('search', 's'), 'Search or add  /'),
    el('button', { class: 'tour-btn', onclick: () => startTour() }, icon('spark', 's'), 'Take the tour'),
    el('button', { class: 'tour-btn', onclick: () => feedbackForm() }, icon('chat', 's'), 'Send feedback'),
    installSlot('side'),
    el('nav', { class: 'nav' },
      u.role === 'director' ? el('a', { href: '#/feedback', class: route === 'feedback' ? 'on' : '' }, icon('chat'), el('span', {}, 'Feedback'), S.feedbackNew ? el('span', { class: 'count' }, S.feedbackNew) : null) : null,
      u.role === 'director' ? el('a', { href: '#/team', class: route === 'team' ? 'on' : '' }, icon('team'), el('span', {}, 'Team & logins')) : null,
      el('a', { href: '#/settings', class: route === 'settings' ? 'on' : '' }, icon('gear'), el('span', {}, 'Settings'))),
    el('div', { class: 'me' }, el('div', { class: 'avatar' }, initials(u.name)), el('div', { class: 'grow' }, el('div', { class: 'nm' }, u.name), el('div', { class: 'rl' }, u.role === 'director' ? 'Director' : (u.role_name || 'Team'))),
      el('button', { class: 'iconbtn', style: 'color:#C9D2E0', title: 'Log out', 'aria-label': 'Log out', onclick: logout }, icon('out'))));
  const top = el('header', { class: 'topbar' }, el('img', { class: 'logo-img', src: '/img/logo-white.png', alt: 'TaskUs' }),
    el('div', { class: 'row gap-s' },
      el('button', { class: 'iconbtn', 'aria-label': 'Search or add', onclick: () => openPalette() }, icon('search')),
      el('button', { class: 'iconbtn', 'aria-label': 'Send feedback', onclick: () => feedbackForm() }, icon('chat')),
      el('a', { href: '#/alerts', class: 'iconbtn', 'aria-label': 'Alerts' }, icon('bell'), unread ? el('span', { class: 'dot' }, unread) : null),
      el('a', { href: '#/settings', class: 'iconbtn', 'aria-label': 'Settings' }, icon('gear')),
      u.role === 'director' ? el('a', { href: '#/team', class: 'iconbtn', 'aria-label': 'Team' }, icon('team')) : null,
      el('button', { class: 'iconbtn', onclick: logout, 'aria-label': 'Log out' }, icon('out'))));
  const bottom = el('nav', { class: 'bottom' }, BOTTOM.map(n => navLink(n[0], n[1], n[2], true)));
  root.appendChild(el('div', { class: 'shell' }, side, el('div', {}, top, el('main', { class: 'main' }, content)), bottom));
  root.appendChild(el('button', { class: 'fab no-print', 'aria-label': 'Quick add', title: 'Quick add (/)', onclick: () => openPalette(true) }, icon('plus')));
}
async function logout() { try { await post('/api/logout'); } catch (e) { /* ignore */ } S.user = null; location.hash = ''; renderLogin(); }
async function refreshUnread() { try { const m = await get('/api/me'); S.unread = m.unread; S.feedbackNew = m.feedback_new; } catch (e) { /* ignore */ } }
function head(title, sub, ...actions) {
  return el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, title), sub ? el('div', { class: 'sub' }, sub) : null), el('div', { class: 'row wrap' }, actions));
}

// ------------------------------------------------------------------ login + password
function requestDemo() {
  formModal({
    title: 'Request a demo', submitLabel: 'Open email',
    fields: [{ name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'company', label: 'Company', type: 'text' }, { name: 'email', label: 'Your email', type: 'email', required: true },
      { name: 'need', label: 'What would you like to see?', type: 'textarea', placeholder: 'For example: BTW deadlines, client portal, WhatsApp alerts' }],
    extra: () => el('p', { class: 'small muted' }, 'This opens an email to shine@taskuscs.com with your details. Nothing is stored in the software.'),
    onSubmit: async v => {
      const body = `Hello TaskUs,\n\nI would like a demo of TaskUs Hub.\n\nName: ${v.name}\nCompany: ${v.company || '-'}\nEmail: ${v.email}\n\n${v.need || ''}`;
      location.href = 'mailto:shine@taskuscs.com?subject=' + encodeURIComponent('TaskUs Hub demo request') + '&body=' + encodeURIComponent(body);
    },
  });
}
function renderLogin(notice) {
  if (typeof notice !== 'string') notice = '';
  const err = el('div', { class: 'err hidden' });
  const email = el('input', { type: 'email', id: 'em', autocomplete: 'username', placeholder: 'you@taskuscs.com' });
  const pw = el('input', { type: 'password', id: 'pw', autocomplete: 'current-password' });
  const btn = el('button', { class: 'btn primary', type: 'submit', style: 'width:100%;padding:12px' }, 'Log in');
  const form = el('form', { class: 'login', onsubmit: async e => {
    e.preventDefault(); btn.disabled = true; err.classList.add('hidden');
    try {
      const r = await post('/api/login', { email: email.value, password: pw.value });
      if (r.two_step) { renderCodeStep(r.challenge); return; }
      S.user = r.user; await start();
    }
    catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
    btn.disabled = false;
  } },
    el('img', { class: 'logo-img mini', src: '/img/logo-color-tagline.png', alt: 'TaskUs Corporate Services N.V.' }),
    el('h3', {}, 'Welcome back'), el('p', { class: 'lead' }, 'Log in to your TaskUs workspace.'), err,
    el('div', { class: 'field' }, el('label', { class: 'lb', for: 'em' }, 'Email'), email),
    el('div', { class: 'field' }, el('label', { class: 'lb', for: 'pw' }, 'Password'), pw),
    notice ? el('div', { class: 'ok-note' }, notice) : null, btn,
    el('div', { style: 'text-align:center;margin-top:12px' }, el('button', { type: 'button', class: 'linkbtn', onclick: () => renderForgot(email.value) }, 'Forgot password?')),
    el('div', { class: 'demo-cta' }, el('div', { class: 'small muted', style: 'margin-bottom:8px' }, 'Want to see it working for your business?'),
      el('button', { type: 'button', class: 'btn', onclick: requestDemo }, icon('mail', 's'), 'Request a demo')),
    el('div', { style: 'text-align:center;margin-top:10px' }, installSlot('link')),
    el('p', { class: 'tiny muted', style: 'text-align:center;margin:16px 0 0' }, 'TaskUs Corporate Services N.V. - Paramaribo, Suriname'));
  loginShell(form);
  email.focus();
}
function loginShell(form) {
  const root = $('#app'); root.replaceChildren();
  const feat = (ic, t, s) => el('div', {}, el('span', { class: 'fi' }, icon(ic)), el('span', {}, el('b', {}, t), s));
  const hero = el('section', { class: 'l-hero' },
    el('img', { class: 'logo-img', src: '/img/logo-white-tagline.png', alt: 'TaskUs Corporate Services N.V. - On the record. On time.' }),
    el('div', {}, el('h2', {}, 'Every deadline, client and meeting. ', el('em', {}, 'On the record.')),
      el('p', {}, 'One workspace for accounting, BTW, HR, audit and projects, with alerts that reach your team before a date is missed.'),
      el('div', { class: 'feat' },
        feat('clock', 'Deadlines that repeat', 'BTW, payroll and filings come back on their own.'),
        feat('bell', 'Alerts everywhere', 'In-app, email, WhatsApp and phone calendar.'),
        feat('users', 'Client portal', 'Clients see what you share and send requests.'),
        feat('share', 'Social planner', 'Plan and approve posts in English and Dutch.'))),
    el('div', { class: 'l-foot' }, 'Built by TaskUs for TaskUs - Paramaribo, Suriname'));
  root.appendChild(el('div', { class: 'login-wrap' }, hero, el('div', { class: 'l-form' }, form)));
}
// small login-page form: logo, title, text, error box, fields, main button, links underneath
function loginCard(title, lead, fields, btnLabel, onSubmit, links) {
  const err = el('div', { class: 'err hidden' });
  const btn = el('button', { class: 'btn primary', type: 'submit', style: 'width:100%;padding:12px' }, btnLabel);
  const form = el('form', { class: 'login', novalidate: true, onsubmit: async e => {
    e.preventDefault(); btn.disabled = true; err.classList.add('hidden');
    try { await onSubmit(); } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
    btn.disabled = false;
  } },
    el('img', { class: 'logo-img mini', src: '/img/logo-color-tagline.png', alt: 'TaskUs Corporate Services N.V.' }),
    el('h3', {}, title), el('p', { class: 'lead' }, lead), err, fields, btn,
    el('div', { style: 'text-align:center;margin-top:12px' }, links));
  loginShell(form);
  const first = form.querySelector('input'); if (first) first.focus();
  return form;
}
function renderCodeStep(challenge) {
  const code = el('input', { type: 'text', id: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 12, placeholder: '123456', style: 'font-size:22px;letter-spacing:.3em;text-align:center' });
  loginCard('Two-step verification', 'Open your authenticator app and type the 6-digit code for TaskUs Hub.',
    [el('div', { class: 'field' }, el('label', { class: 'lb', for: 'code' }, 'Code'), code),
      el('p', { class: 'small muted', style: 'margin-top:-4px' }, 'Lost your phone? Type one of your backup codes instead (like abcd-2345).')],
    'Verify', async () => {
      const r = await post('/api/login/verify', { challenge, code: code.value });
      S.user = r.user; await start();
    }, el('button', { type: 'button', class: 'linkbtn', onclick: () => renderLogin() }, 'Back to login'));
}
function renderForgot(prefill) {
  const email = el('input', { type: 'email', id: 'fem', autocomplete: 'username', placeholder: 'you@taskuscs.com' }); email.value = prefill || '';
  const form = loginCard('Reset your password', 'Type your login email. We will email you a link to choose a new password.',
    el('div', { class: 'field' }, el('label', { class: 'lb', for: 'fem' }, 'Email'), email),
    'Email me a reset link', async () => {
      if (!email.value.trim()) throw new Error('Please type your email');
      await post('/api/password/forgot', { email: email.value });
      form.replaceChildren(el('img', { class: 'logo-img mini', src: '/img/logo-color-tagline.png', alt: 'TaskUs Corporate Services N.V.' }),
        el('h3', {}, 'Check your email'),
        el('p', { class: 'lead' }, 'If ' + email.value.trim() + ' has a TaskUs Hub login, a reset link is on its way. It works once, for 30 minutes.'),
        el('p', { class: 'small muted' }, 'No email after a few minutes? Check your spam folder, or ask a director to reset your password from Team & logins.'),
        el('button', { type: 'button', class: 'btn', style: 'width:100%', onclick: () => renderLogin() }, 'Back to login'));
    }, el('button', { type: 'button', class: 'linkbtn', onclick: () => renderLogin() }, 'Back to login'));
}
function renderReset(token) {
  const a = el('input', { type: 'password', id: 'np1', autocomplete: 'new-password' }); const b = el('input', { type: 'password', id: 'np2', autocomplete: 'new-password' });
  loginCard('Choose a new password', 'At least 10 characters. Use something you do not use anywhere else.',
    [el('div', { class: 'field' }, el('label', { class: 'lb', for: 'np1' }, 'New password'), a), el('div', { class: 'field' }, el('label', { class: 'lb', for: 'np2' }, 'Repeat new password'), b)],
    'Save new password', async () => {
      if (a.value !== b.value) throw new Error('The two new passwords are not the same');
      await post('/api/password/reset', { token, new: a.value });
      history.replaceState(null, '', location.pathname);
      renderLogin('Password changed. Log in with your new password.');
    }, el('button', { type: 'button', class: 'linkbtn', onclick: () => { history.replaceState(null, '', location.pathname); renderLogin(); } }, 'Back to login'));
}
function renderUnsubscribe(token) {
  const box = el('div', {}, el('p', {}, 'Een moment... / One moment...'));
  loginShell(el('div', { class: 'login' }, el('img', { class: 'logo-img mini', src: '/img/logo-color-tagline.png', alt: 'TaskUs Corporate Services N.V.' }),
    el('h3', {}, 'E-mails stoppen / Stop emails'), box));
  post('/api/unsubscribe', { token }).then(r => {
    box.replaceChildren(el('p', {}, r.language === 'EN'
      ? 'Done. You will no longer receive meeting emails and reminders from TaskUs Hub. Changed your mind? Tell your contact at TaskUs, or switch it back on in the client portal.'
      : 'Gelukt. U ontvangt geen afspraak-e-mails en herinneringen meer van TaskUs Hub. Toch weer ontvangen? Laat het uw contactpersoon bij TaskUs weten, of zet het weer aan in het klantenportaal.'));
    history.replaceState(null, '', location.pathname);
  }).catch(e => box.replaceChildren(el('div', { class: 'err' }, e.message)));
}
function forcePasswordChange() {
  formModal({
    title: 'Choose your own password', locked: true, submitLabel: 'Save password',
    fields: [{ name: 'old', label: 'Temporary password', type: 'password', required: true }, { name: 'new', label: 'New password (at least 10 characters)', type: 'password', required: true }, { name: 'again', label: 'Repeat new password', type: 'password', required: true }],
    extra: () => el('p', { class: 'small muted' }, 'For your security you must replace the temporary password before using TaskUs Hub.'),
    onSubmit: async v => {
      if (v.new !== v.again) throw new Error('The two new passwords are not the same');
      await post('/api/password', { old: v.old, new: v.new }); S.user.must_change = 0; toast('Password changed'); await start();
    },
  });
}

// ------------------------------------------------------------------ router
const VIEWS = {};
async function route() {
  const rm = location.hash.match(/^#\/reset\/([A-Za-z0-9_\-]{20,})$/);
  if (rm) { renderReset(rm[1]); return; }
  const um = location.hash.match(/^#\/unsubscribe\/([A-Za-z0-9_\-]{20,})$/);
  if (um) { renderUnsubscribe(um[1]); return; }
  if (!S.user) return;
  if (S.user.must_change) { $('#app').replaceChildren(el('div', { class: 'login-wrap' })); forcePasswordChange(); return; }
  if (S.user.needs_2fa) { $('#app').replaceChildren(el('div', { class: 'login-wrap' })); twoStepSetup({ forced: true }); return; }
  if (S.user.role === 'client') return renderPortal();
  const parts = (location.hash.replace(/^#\/?/, '') || 'today').split('/');
  const name = VIEWS[parts[0]] ? parts[0] : 'today';
  S.view = name;
  await refreshUnread();
  const holder = el('div', {}, el('div', { class: 'empty' }, 'Loading...'));
  shell(holder, name === 'team' || name === 'settings' ? name : name);
  try {
    const node = await VIEWS[name](parts.slice(1));
    holder.replaceChildren(node);
  } catch (e) { holder.replaceChildren(el('div', { class: 'err' }, e.message)); }
}
function rerender() { return route(); }
window.addEventListener('hashchange', route);

// ------------------------------------------------------------------ dashboard
VIEWS.dashboard = async () => {
  const mine = sessionStorageGet('mine') === '1';
  const d = await get('/api/dashboard' + (mine ? '?mine=1' : ''));
  const hr = parseInt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: S.meta.timezone }), 10);
  const hello = (hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening') + ', ' + S.user.name.split(' ')[0];
  const needs = d.overdue.length + d.soon.length;
  const postsNeed = d.posts.filter(p => p.status === 'idea' || p.status === 'draft').length;
  const toggle = el('div', { class: 'tabs' }, ['Everyone', 'Mine'].map(t => el('button', { class: (t === 'Mine') === mine ? 'on' : '', onclick: () => { sessionStorageSet('mine', t === 'Mine' ? '1' : '0'); rerender(); } }, t)));
  const wrap = el('div', {});
  wrap.appendChild(el('div', { class: 'hero rise' },
    el('div', { class: 'top' }, el('div', {},
      el('div', { class: 'pill' }, el('i'), d.overdue.length ? `${d.overdue.length} overdue - act today` : needs ? `${needs} due in the next 7 days` : 'Everything on track'),
      el('h1', {}, hello), el('div', { class: 'sub' }, fmtLong(d.today) + ' - On the record. On time.')), toggle),
    el('div', { class: 'actions' },
      el('button', { class: 'btn gold', onclick: () => itemForm(null, rerender) }, icon('plus', 's'), 'Deadline / task'),
      el('button', { class: 'btn', onclick: () => meetingForm(null, rerender) }, icon('plus', 's'), 'Meeting'),
      el('button', { class: 'btn', onclick: () => clientForm(null, id => { location.hash = '#/clients/' + id; }) }, icon('plus', 's'), 'Client'),
      el('button', { class: 'btn', onclick: () => postForm(null, rerender) }, icon('plus', 's'), 'Social post'))));
  const stat = (n, l, cls, href, ic, i) => { const num = el('div', { class: 'n' }, '0'); countUp(num, n);
    return el('button', { class: 'stat rise ' + (cls || ''), style: '--d:' + (i + 1), onclick: () => { location.hash = href; } }, el('div', { class: 'chip-i' }, icon(ic)), num, el('div', { class: 'l' }, l)); };
  wrap.appendChild(el('div', { class: 'grid g4 mb' },
    stat(d.overdue.length, 'Overdue', d.overdue.length ? 'bad' : 'good', '#/deadlines', 'alert', 0), stat(d.soon.length, 'Due in the next 7 days', 'amb', '#/deadlines', 'clock', 1),
    stat(d.meetings.length, 'Meetings in the next 7 days', '', '#/meetings', 'cal', 2), stat(postsNeed, 'Social posts needing approval', postsNeed ? 'amb' : 'good', '#/social', 'share', 3)));
  const itemList = (arr, empty) => arr.length ? el('div', { class: 'list' }, arr.map(i => itemRow(i, { after: rerender }))) : el('div', { class: 'empty' }, empty);
  const cardHead = t => el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, t));
  const left = el('div', { class: 'grid', style: 'align-content:start' },
    el('div', { class: 'card flush rise', style: '--d:4' }, cardHead('Overdue'), itemList(d.overdue, 'Nothing overdue.')),
    el('div', { class: 'card flush rise', style: '--d:5' }, cardHead('Coming up this week'), itemList(d.soon, 'Nothing due in the next 7 days.')));
  // timeline: next meetings and open deadlines in date order
  const ev = [...d.overdue.map(i => ({ k: 'r', date: i.due_date, sort: i.due_date + ' 00:00', when: rel(i.due_date).text, t: i.title, s: i.client_name || i.service || '', go: () => itemForm(i, rerender) })),
    ...d.soon.map(i => ({ k: 'd', date: i.due_date, sort: i.due_date + ' 08:00', when: rel(i.due_date).text, t: i.title, s: i.client_name || i.service || '', go: () => itemForm(i, rerender) })),
    ...d.meetings.map(m => ({ k: 'm', date: m.start.slice(0, 10), sort: m.start, when: (m.start.slice(0, 10) === S.today ? 'Today' : fmtDate(m.start)) + ' ' + fmtTime(m.start), t: m.title, s: m.client_name || m.location || 'Meeting', go: () => meetingForm(m, rerender) }))]
    .sort((a, b) => a.sort < b.sort ? -1 : 1).slice(0, 7);
  const tl = ev.length ? el('div', { class: 'tl' }, ev.map(e => el('div', { class: 'it ' + e.k, onclick: e.go }, el('div', { class: 'when' }, e.when), el('div', {}, el('div', { class: 'tt' }, e.t), e.s ? el('div', { class: 'ts' }, e.s) : null)))) : el('div', { class: 'empty' }, 'Nothing scheduled.');
  const done = d.stats.done_30d, openAll = d.stats.open_items, onSched = Math.max(0, openAll - d.overdue.length), pct = openAll ? Math.round(onSched / openAll * 100) : 100;
  const legend = (c, l, n) => el('span', {}, el('i', { style: 'background:' + c }), l, el('b', {}, ' ' + n));
  const health = el('div', { class: 'card rise', style: '--d:5' }, el('h3', {}, 'Work on schedule'),
    el('div', { class: 'ringcard' }, ring(pct, pct + ' percent of open work is on schedule'), el('div', { class: 'legend' },
      legend('#1B8A8F', 'On schedule', onSched), legend('#C23B31', 'Overdue', d.overdue.length), legend('#E8A33D', 'Done in 30 days', done))),
    el('div', { class: 'tiny muted mt-s' }, 'Share of open deadlines and tasks that are not past their due date.'));
  const posts = d.posts.length ? el('div', { class: 'list' }, d.posts.map(p => el('div', { class: 'li click', onclick: () => postForm(p, rerender) },
    el('div', { class: 'grow' }, el('div', { class: 't' }, p.title), el('div', { class: 'meta' }, el('span', {}, p.platform), el('span', { class: 'badge ' + postBadge(p.status) }, p.status), p.owner_name ? el('span', {}, p.owner_name.split(' ')[0]) : null)),
    el('div', { class: 'due ' + (diffDays(p.scheduled_date, S.today) < 0 ? 'over' : '') }, rel(p.scheduled_date).text)))) : el('div', { class: 'empty' }, 'No posts scheduled this week.');
  const maxOpen = Math.max(1, ...d.workload.map(w => w.open_items));
  const wl = d.workload.map(w => { const a = el('i', { class: 'a', style: 'width:0' }), b = el('i', { class: 'b', style: 'width:0' });
    requestAnimationFrame(() => requestAnimationFrame(() => { a.style.width = (w.open_items - w.overdue) / maxOpen * 100 + '%'; b.style.width = w.overdue / maxOpen * 100 + '%'; }));
    return el('div', { class: 'wl' }, el('div', { class: 'who' }, el('span', { class: 'avatar sm' }, initials(w.name)), w.name.split(' ')[0]),
      el('div', { class: 'bar', title: `${w.open_items} open, ${w.overdue} overdue` }, a, b), el('div', { class: 'small muted' }, `${w.open_items}` + (w.overdue ? ` (${w.overdue}!)` : ''))); });
  const right = el('div', { class: 'grid', style: 'align-content:start' },
    el('div', { class: 'card flush rise', style: '--d:4' }, cardHead('Up next'), tl),
    health,
    el('div', { class: 'card flush rise', style: '--d:6' }, cardHead('Social media'), posts),
    el('div', { class: 'card rise', style: '--d:7' }, el('h3', {}, 'Team workload'), wl, el('div', { class: 'tiny muted' }, 'Open items per person. Red = overdue.'),
      el('div', { class: 'small muted mt-s' }, `${d.stats.clients_active} active clients - ${d.stats.prospects} prospects - ${d.stats.done_30d} items completed in 30 days`)));
  wrap.appendChild(el('div', { class: 'grid g21' }, left, right));
  return wrap;
};
function sessionStorageGet(k) { try { return sessionStorage.getItem('hub_' + k); } catch (e) { return null; } }
function sessionStorageSet(k, v) { try { sessionStorage.setItem('hub_' + k, v); } catch (e) { /* ignore */ } }
const postBadge = s => ({ idea: '', draft: 'amber', approved: 'blue', posted: 'green' }[s] || '');

// ------------------------------------------------------------------ clients
function clientForm(c, after) {
  c = c || {};
  const isNew = !c.id;
  return formModal({
    title: isNew ? 'New client' : 'Edit client', wide: true, submitLabel: isNew ? 'Add client' : 'Save',
    values: Object.assign({ type: 'SME', status: 'active', owner_id: S.user.id, services: [], language: 'NL', email_ok: false }, c, { owner_id: c.owner_id || (isNew ? S.user.id : '') }),
    fields: [
      { name: 'name', label: 'Company name', required: true, max: 120 },
      { name: 'type', label: 'Type', type: 'select', options: S.meta.client_types, half: true },
      { name: 'status', label: 'Status', type: 'select', options: S.meta.client_status.map(s => ({ value: s, label: cap(s) })), half: true },
      { name: 'industry', label: 'Industry', type: 'select', half: true, options: [{ value: '', label: '- Choose an industry -' }, ...S.meta.industries.map(x => ({ value: x, label: x })), ...(can('clients_edit') ? [{ value: '__new', label: '+ Add a new industry...' }] : [])] },
      { name: 'owner_id', label: 'Account manager', type: 'select', options: userOpts('- None -'), half: true },
      { name: 'email', label: 'Main email', type: 'email', half: true }, { name: 'phone', label: 'Main phone', type: 'tel', half: true },
      { name: 'address', label: 'Address' },
      { name: 'language', label: 'Language for emails', type: 'select', options: [{ value: 'NL', label: 'Nederlands' }, { value: 'EN', label: 'English' }], half: true },
      { name: 'email_ok', type: 'checkbox', label: 'Email allowed: the client agreed to receive meeting emails and reminders', half: true },
      { name: 'services', label: 'Services we provide', type: 'checks', options: S.meta.services },
      { name: 'notes', label: 'Notes (internal only)', type: 'textarea' },
    ],
    extra: b => {
      // "+ Add a new industry" opens a small box under the list; the new name is saved to the list for everyone.
      const inp = el('input', { type: 'text', maxlength: 80, placeholder: 'New industry, for example Telecom' });
      const box = el('div', { class: 'field hidden' }, el('label', { class: 'lb' }, 'New industry'), el('div', { class: 'row gap-s' }, inp,
        el('button', { class: 'btn sm', type: 'button', onclick: async () => {
          if (!inp.value.trim()) return toast('Type the industry first', true);
          try { const r = await post('/api/industries', { name: inp.value }); await loadMeta();
            const sel = b.industry.ctl; if (![...sel.options].some(o => o.value === r.name)) sel.insertBefore(el('option', { value: r.name }, r.name), sel.querySelector('option[value="__new"]'));
            sel.value = r.name; box.classList.add('hidden'); inp.value = ''; toast(r.added ? 'Industry added to the list' : 'That industry was already in the list'); } catch (e) { toast(e.message, true); }
        } }, 'Add to list')));
      b.industry.ctl.addEventListener('change', () => { if (b.industry.ctl.value === '__new') { box.classList.remove('hidden'); inp.focus(); } else box.classList.add('hidden'); });
      b.industry.wrap.after(box);
      return el('span');
    },
    onSubmit: async v => {
      if (v.industry === '__new') throw new Error('Type the new industry and press "Add to list", or choose one from the list');
      const body = Object.assign({}, v, { owner_id: v.owner_id || null });
      if (isNew) { const r = await post('/api/clients', body); await loadMeta(); toast('Client added'); if (after) after(r.id); if ((v.services || []).length) setTimeout(() => standardDeadlinesModal(r.id, rerender), 500); }
      else { await put('/api/clients/' + c.id, body); await loadMeta(); toast('Saved'); if (after) after(c.id); }
    },
  });
}

VIEWS.clients = async (p) => {
  if (p[0]) return clientDetail(parseInt(p[0], 10));
  const f = { q: '', status: sessionStorageGet('cstatus') || '', owner: sessionStorageGet('cowner') || '', industry: sessionStorageGet('cind') || '', group: sessionStorageGet('cgroup') === '1' };
  const listBox = el('div', {});
  const countBox = el('div', { class: 'count-line' });
  let all = [];
  const draw = () => {
    const q = f.q.toLowerCase();
    const arr = all.filter(c => (!q || (c.name + ' ' + c.industry + ' ' + c.email).toLowerCase().includes(q)));
    const by = {}; arr.forEach(c => { by[c.status] = (by[c.status] || 0) + 1; });
    countBox.replaceChildren(el('b', {}, arr.length + ' client' + (arr.length === 1 ? '' : 's')), ' ',
      el('span', { class: 'muted' }, Object.entries(by).map(([k, n]) => n + ' ' + k).join(' - ')));
    const cards = list => el('div', { class: 'grid g3' }, list.map(clientCard));
    if (!arr.length) { listBox.replaceChildren(el('div', { class: 'card empty' }, 'No clients match. Add your first client with the button above.')); return; }
    if (!f.group) { listBox.replaceChildren(cards(arr)); return; }
    const groups = {}; arr.forEach(c => { const k = c.owner_name || '- No account manager -'; (groups[k] = groups[k] || []).push(c); });
    listBox.replaceChildren(...Object.keys(groups).sort((a, b) => a.startsWith('-') ? 1 : b.startsWith('-') ? -1 : a.localeCompare(b)).map(k =>
      el('div', { class: 'mb' }, el('h3', { class: 'mb-s' }, k, el('span', { class: 'badge', style: 'margin-left:8px' }, groups[k].length + ' client' + (groups[k].length === 1 ? '' : 's'))), cards(groups[k]))));
  };
  const clientCard = c => el('div', { class: 'card client-card', onclick: () => { location.hash = '#/clients/' + c.id; } },
      el('div', { class: 'row between' }, el('div', { class: 'nm' }, c.name), el('span', { class: 'badge ' + STATUS_BADGE[c.status] }, cap(c.status))),
      el('div', { class: 'small muted' }, [c.type, c.industry].filter(Boolean).join(' - ')),
      el('div', {}, c.services.map(s => el('span', { class: 'chip' }, s.replace(' (ITSOFTLAB360)', '')))),
      el('div', { class: 'row between small', style: 'margin-top:auto' },
        el('span', { class: c.overdue_items ? 'badge red' : 'muted' }, c.overdue_items ? `${c.overdue_items} overdue` : `${c.open_items} open`),
        c.next_due ? el('span', { class: 'muted' }, 'Next: ' + fmtDate(c.next_due)) : el('span', { class: 'muted' }, 'Nothing scheduled')),
      c.owner_name ? el('div', { class: 'tiny muted' }, 'Account manager: ' + c.owner_name) : null);
  const load = async () => { all = await get('/api/clients' + qs({ status: f.status, owner: f.owner, industry: f.industry })); draw(); };
  const search = el('input', { type: 'text', class: 'search', placeholder: 'Search clients...', oninput: e => { f.q = e.target.value; draw(); } });
  const st = el('select', { onchange: e => { f.status = e.target.value; sessionStorageSet('cstatus', f.status); load(); } },
    el('option', { value: '' }, 'All active'), S.meta.client_status.map(s => el('option', { value: s }, cap(s))));
  st.value = f.status;
  const am = el('select', { 'aria-label': 'Account manager', onchange: e => { f.owner = e.target.value; sessionStorageSet('cowner', f.owner); load(); } },
    el('option', { value: '' }, 'All account managers'), S.meta.users.map(u => el('option', { value: u.id }, u.name)), el('option', { value: 'none' }, 'No account manager'));
  am.value = f.owner;
  const ind = el('select', { 'aria-label': 'Industry', onchange: e => { f.industry = e.target.value; sessionStorageSet('cind', f.industry); load(); } },
    el('option', { value: '' }, 'All industries'), S.meta.industries.map(x => el('option', { value: x }, x)));
  ind.value = f.industry;
  const grp = el('div', { class: 'tabs' }, [[false, 'All'], [true, 'By account manager']].map(([v, l]) => el('button', { class: f.group === v ? 'on' : '', onclick: () => { sessionStorageSet('cgroup', v ? '1' : '0'); rerender(); } }, l)));
  await load();
  return el('div', {}, head('Clients', 'Everyone TaskUs works for - and what we do for them.', can('clients_edit') ? el('button', { class: 'btn gold', onclick: () => clientForm(null, id => { location.hash = '#/clients/' + id; }) }, icon('plus', 's'), 'Add client') : null),
    el('div', { class: 'toolbar' }, search, st, am, ind, grp), countBox, listBox);
};

async function clientDetail(id) {
  const c = await get('/api/clients/' + id);
  const after = rerender;
  const open = c.items.filter(i => i.status !== 'done'); const done = c.items.filter(i => i.status === 'done').slice(0, 8);
  const contacts = c.contacts.length ? c.contacts.map(ct => el('div', { class: 'li click', onclick: () => contactForm(id, ct, after) },
    el('div', { class: 'grow' }, el('div', { class: 't' }, ct.name, ct.is_primary ? el('span', { class: 'badge gold', style: 'margin-left:8px' }, 'Main contact') : null),
      el('div', { class: 'meta' }, ct.role ? el('span', {}, ct.role) : null, ct.email ? el('a', { href: 'mailto:' + ct.email, onclick: e => e.stopPropagation() }, ct.email) : null, ct.phone ? el('a', { href: 'tel:' + ct.phone.replace(/[^+\d]/g, ''), onclick: e => e.stopPropagation() }, ct.phone) : null)))) : [el('div', { class: 'empty' }, 'No contacts yet.')];
  const portal = S.user.role === 'director' ? el('div', { class: 'card' },
    el('div', { class: 'card-head' }, el('h3', {}, 'Client portal'), el('button', { class: 'btn sm', onclick: () => portalUserForm(id, after) }, icon('plus', 's'), 'Create login')),
    el('p', { class: 'small muted', style: 'margin-top:0' }, 'Lets this client log in and see only the deadlines and meetings you mark as shared.'),
    c.portal_users.length ? c.portal_users.map(u => el('div', { class: 'row between small', style: 'padding:4px 0;gap:8px' }, el('span', { class: 'grow' }, u.name + ' - ' + u.email),
      u.active && u.must_change ? el('span', { class: 'badge amber', title: 'Has not chosen a password yet' }, 'Not logged in yet') : null,
      u.active ? el('button', { class: 'btn sm', title: 'Email a link (valid 72 hours) to choose a password', onclick: () => confirmBox('Send welcome email?', `${u.name} gets an email with a link to choose their password (valid 72 hours). Any earlier link stops working.`, 'Send email', async () => { const r = await post(`/api/users/${u.id}/welcome`); toast(r.welcome === 'preview' ? 'Gmail is not connected yet - the email is only shown under Alerts' : 'Welcome email sent to ' + u.email); }) }, 'Welcome email') : null,
      el('span', { class: 'badge ' + (u.active ? 'green' : '') }, u.active ? 'Active' : 'Off'))) : el('div', { class: 'small muted' }, 'No client logins yet.')) : null;
  const meets = c.meetings.length ? el('div', { class: 'list' }, c.meetings.slice(0, 8).map(m => meetingRow(m, after, true))) : el('div', { class: 'empty' }, 'No meetings yet.');
  return el('div', {},
    el('div', { class: 'row mb' }, el('a', { href: '#/clients', class: 'btn sm ghost' }, icon('left', 's'), 'All clients')),
    head(c.name, [c.type, c.industry].filter(Boolean).join(' - '), el('span', { class: 'badge ' + STATUS_BADGE[c.status] }, cap(c.status)), can('email_clients') ? el('button', { class: 'btn', onclick: () => emailClientForm(c) }, 'Email client') : null, can('clients_edit') ? el('button', { class: 'btn', onclick: () => clientForm(c, after) }, 'Edit') : null),
    el('div', { class: 'grid g12' },
      el('div', { class: 'grid', style: 'align-content:start' },
        el('div', { class: 'card' }, el('h3', {}, 'Profile'), el('dl', { class: 'kv', style: 'margin:0' },
          el('dt', {}, 'Account manager'), el('dd', {}, c.owner_name || '-'), el('dt', {}, 'Email'), el('dd', {}, c.email ? el('a', { href: 'mailto:' + c.email }, c.email) : '-'),
          el('dt', {}, 'Phone'), el('dd', {}, c.phone || '-'), el('dt', {}, 'Address'), el('dd', {}, c.address || '-'),
          el('dt', {}, 'Emails to client'), el('dd', {}, el('span', { class: 'badge ' + (c.email_ok ? 'green' : '') }, c.email_ok ? 'Allowed' : 'Not allowed'), ' ', c.language === 'EN' ? 'English' : 'Nederlands', c.email_ok_note ? el('div', { class: 'tiny muted' }, c.email_ok_note) : null),
          el('dt', {}, 'Services'), el('dd', {}, c.services.length ? c.services.map(s => el('span', { class: 'chip' }, s)) : '-'),
          el('dt', {}, 'Notes'), el('dd', { style: 'white-space:pre-wrap' }, c.notes || '-'))),
        el('div', { class: 'card flush' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, 'Contacts'), el('button', { class: 'btn sm', onclick: () => contactForm(id, null, after) }, icon('plus', 's'), 'Add')), contacts),
        el('div', {}, filesPanel('client', id, { shareable: true, title: 'Files and images' })),
        portal),
      el('div', { class: 'grid', style: 'align-content:start' },
        el('div', { class: 'card flush' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, 'Deadlines & tasks'),
          el('div', { class: 'row gap-s' }, c.services.length ? el('button', { class: 'btn sm', onclick: () => standardDeadlinesModal(id, after) }, icon('repeat', 's'), 'Standard deadlines') : null,
          el('button', { class: 'btn sm gold', onclick: () => itemForm({ client_id: id, owner_id: c.owner_id || S.user.id }, after) }, icon('plus', 's'), 'Add'))),
          open.length ? el('div', { class: 'list' }, open.map(i => itemRow(i, { hideClient: true, after }))) : el('div', { class: 'empty' }, 'Nothing open for this client.'),
          done.length ? el('div', {}, el('div', { class: 'sect' }, 'Recently done'), el('div', { class: 'list' }, done.map(i => itemRow(i, { hideClient: true, after })))) : null),
        el('div', { class: 'card flush' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, 'Meetings'),
          el('button', { class: 'btn sm', onclick: () => meetingForm({ client_id: id }, after) }, icon('plus', 's'), 'Schedule')), meets))));
}
function emailClientForm(c) {
  const addrs = [];
  if (c.email) addrs.push({ value: c.email.toLowerCase(), label: 'Main email - ' + c.email });
  c.contacts.filter(ct => ct.email).forEach(ct => { if (!addrs.some(a => a.value === ct.email.toLowerCase())) addrs.push({ value: ct.email.toLowerCase(), label: ct.name + (ct.role ? ' (' + ct.role + ')' : '') + ' - ' + ct.email }); });
  if (!addrs.length) { toast('Add an email address to this client or one of its contacts first', true); return; }
  const prim = c.contacts.find(ct => ct.is_primary && ct.email);
  formModal({
    title: 'Email ' + c.name, wide: true, submitLabel: 'Send email',
    values: { to: [prim ? prim.email.toLowerCase() : addrs[0].value] },
    fields: [{ name: 'to', label: 'To', type: 'checks', options: addrs }, { name: 'subject', label: 'Subject', required: true, max: 150 },
      { name: 'body', label: 'Message', type: 'textarea', rows: 9, required: true, max: 6000, placeholder: c.language === 'EN' ? 'Dear ...,' : 'Beste ...,' }],
    extra: () => el('p', { class: 'small muted' }, `Sent from the TaskUs Hub address with your name underneath. Replies go to the shared inbox set under Settings. ${c.email_ok ? '' : 'Note: this client has not allowed reminder emails, but a personal email like this one is fine.'}`),
    onSubmit: async v => {
      if (!v.to.length) throw new Error('Choose who receives the email');
      const r = await post(`/api/clients/${c.id}/email`, { to: v.to, subject: v.subject, body: v.body });
      toast(r.status === 'sent' ? 'Email sent' : r.status === 'queued' ? 'Sending limit reached - the email goes out automatically within the hour' : r.status === 'preview' ? 'Gmail is not connected yet - the email is only shown under Alerts' : 'Not sent: ' + r.detail, r.status === 'failed');
    },
  });
}
function contactForm(clientId, ct, after) {
  ct = ct || {};
  formModal({
    title: ct.id ? 'Edit contact' : 'New contact', values: ct, submitLabel: 'Save',
    fields: [{ name: 'name', label: 'Name', required: true }, { name: 'role', label: 'Role', half: true }, { name: 'is_primary', type: 'checkbox', label: 'Main contact', half: true },
      { name: 'email', label: 'Email', type: 'email', half: true }, { name: 'phone', label: 'Phone', type: 'tel', half: true }],
    onSubmit: async v => { if (ct.id) await put('/api/contacts/' + ct.id, v); else await post(`/api/clients/${clientId}/contacts`, v); toast('Saved'); after(); },
    danger: ct.id ? { label: 'Delete', run: async () => new Promise(res => confirmBox('Delete contact?', ct.name + ' will be removed from this client.', 'Delete', async () => { await del('/api/contacts/' + ct.id); after(); res(true); })) } : null,
  });
}
function portalUserForm(clientId, after) {
  formModal({
    title: 'Create client login', submitLabel: 'Create login',
    values: { send_welcome: true },
    fields: [{ name: 'name', label: "Client person's name", required: true }, { name: 'email', label: 'Their email (this is their login)', type: 'email', required: true },
      { name: 'send_welcome', type: 'checkbox', label: 'Email them a welcome link to choose their own password (valid 72 hours)' }],
    extra: () => el('p', { class: 'small muted' }, 'They will only see deadlines and meetings you tick as "show to client", and can send requests to TaskUs.'),
    onSubmit: async (v, m) => {
      const r = await post(`/api/clients/${clientId}/portal-user`, v); m.close();
      const intro = r.welcome === 'sending' ? `A welcome email with a link to choose a password is on its way to ${r.email}. Only use the temporary password below if the email does not arrive.`
        : r.welcome === 'preview' ? 'Gmail is not connected yet, so no welcome email went out. Give these to your client, separately from the website address.'
        : 'Give these to your client. Send them separately from the website address.';
      secretBox('Client login created', intro, r.email, r.temp_password); after(); return false;
    },
  });
}

// ------------------------------------------------------------------ deadlines & tasks
VIEWS.deadlines = async (p) => {
  if (p[0]) { const it = await get('/api/items/' + parseInt(p[0], 10)).catch(() => null); history.replaceState(null, '', '#/deadlines'); if (it) setTimeout(() => itemForm(it, rerender), 0); }
  const F = Object.assign({ owner: '', client: '', status: 'active', kind: '', view: 'list', am: '' }, JSON.parse(sessionStorageGet('dl_filters') || 'null') || {});
  const cal = { year: parseD(S.today).getFullYear(), month: parseD(S.today).getMonth() };
  const box = el('div', {});
  const save = () => sessionStorageSet('dl_filters', JSON.stringify(F));
  const load = async () => {
    const q = { owner: F.owner === 'me' ? S.user.id : F.owner, client: F.client, status: F.status === 'all' ? '' : F.status, kind: F.kind, am: F.am };
    const items = await get('/api/items' + qs(q));
    box.replaceChildren(F.view === 'month' ? drawMonth(items) : drawList(items));
  };
  const drawList = items => {
    if (!items.length) return el('div', { class: 'card empty' }, 'Nothing here. Add a deadline or task with the button above.');
    const groups = [['Overdue', i => i.status !== 'done' && diffDays(i.due_date, S.today) < 0, 'red'], ['Today', i => i.status !== 'done' && diffDays(i.due_date, S.today) === 0],
      ['Next 7 days', i => i.status !== 'done' && diffDays(i.due_date, S.today) > 0 && diffDays(i.due_date, S.today) <= 7], ['Later', i => i.status !== 'done' && diffDays(i.due_date, S.today) > 7], ['Done', i => i.status === 'done']];
    const card = el('div', { class: 'card flush' });
    groups.forEach(([label, fn, cls]) => { const arr = items.filter(fn); if (!arr.length) return; card.appendChild(el('div', { class: 'sect ' + (cls || '') }, `${label} (${arr.length})`)); arr.forEach(i => card.appendChild(itemRow(i, { after: load }))); });
    return card;
  };
  const drawMonth = items => {
    const evs = {};
    items.forEach(i => (evs[i.due_date] = evs[i.due_date] || []).push({ label: i.title, title: `${i.title}${i.client_name ? ' - ' + i.client_name : ''}`, cls: i.status === 'done' ? 'green done' : diffDays(i.due_date, S.today) < 0 ? 'red' : i.kind === 'task' ? 'blue' : '', item: i }));
    const wrap = el('div', {});
    const redraw = () => { wrap.replaceChildren(monthNav(cal, redraw), monthGrid({ year: cal.year, month: cal.month, events: evs, onEvent: e => itemForm(e.item, load), onDay: d => itemForm({ due_date: d }, load) })); };
    redraw(); return wrap;
  };
  const sel = (key, opts) => { const s = el('select', { onchange: e => { F[key] = e.target.value; save(); load(); } }, opts.map(o => el('option', { value: o[0] }, o[1]))); s.value = F[key]; return s; };
  const bar = el('div', { class: 'toolbar' },
    sel('owner', [['', 'Assigned to anyone'], ['me', 'Assigned to me'], ...S.meta.users.filter(u => u.id !== S.user.id).map(u => [u.id, 'Assigned to ' + u.name])]),
    sel('am', [['', 'All account managers'], ...S.meta.users.map(u => [u.id, 'Clients of ' + u.name]), ['none', 'Clients without account manager']]),
    sel('client', [['', 'All clients'], ...S.meta.clients.map(c => [c.id, c.name])]),
    sel('status', [['active', 'Not done yet'], ['done', 'Done'], ['all', 'Everything']]), sel('kind', [['', 'Deadlines and tasks'], ['deadline', 'Deadlines only'], ['task', 'Tasks only']]),
    el('div', { class: 'tabs', style: 'margin-left:auto' }, [['list', 'List'], ['month', 'Month']].map(([v, l]) => el('button', { class: F.view === v ? 'on' : '', onclick: e => { F.view = v; save(); rerender(); } }, l))));
  await load();
  return el('div', {}, head('Deadlines & tasks', 'Everything with a date - BTW, payroll, audits and follow-ups.', can('items_edit') ? el('button', { class: 'btn gold', onclick: () => itemForm(null, load) }, icon('plus', 's'), 'Add') : null), bar, box);
};

// ------------------------------------------------------------------ meetings
function meetingRow(m, after, showDate) {
  const d = m.start.slice(0, 10);
  return el('div', { class: 'li click', onclick: () => meetingForm(m, after) },
    el('div', { style: 'min-width:54px;text-align:center' }, el('div', { class: 't', style: 'font-size:17px' }, fmtTime(m.start)), el('div', { class: 'tiny muted' }, m.duration_min + ' min')),
    el('div', { class: 'grow' }, el('div', { class: 't' }, m.title, m.status !== 'scheduled' ? el('span', { class: 'badge ' + (m.status === 'held' ? 'green' : 'red'), style: 'margin-left:8px' }, m.status) : null),
      el('div', { class: 'meta' }, m.client_name ? el('span', {}, m.client_name) : null, m.location ? el('span', {}, m.location) : null, m.shared ? el('span', { class: 'badge gold' }, 'Client can see') : null)),
    el('div', { class: 'due' }, rel(d).text, showDate ? null : null));
}
function meetingForm(m, after) {
  m = m || {}; const isNew = !m.id;
  const base = new Date(); const defStart = S.today + 'T10:00';
  const values = Object.assign({ start: defStart, duration_min: 60, owner_id: S.user.id, attendee_ids: [S.user.id], status: 'scheduled' }, m);
  if (values.owner_id === null) values.owner_id = ''; if (values.client_id === null) values.client_id = '';
  return formModal({
    title: isNew ? 'Schedule a meeting' : 'Meeting', wide: true, submitLabel: isNew ? 'Schedule' : 'Save', values,
    fields: [
      { name: 'title', label: 'Meeting title', required: true, max: 160 },
      { name: 'start', label: 'Starts', type: 'datetime-local', required: true, half: true }, { name: 'duration_min', label: 'Length (minutes)', type: 'number', half: true },
      { name: 'client_id', label: 'Client', type: 'select', options: clientOpts(), half: true }, { name: 'location', label: 'Where (or video link)', half: true },
      { name: 'owner_id', label: 'Organiser', type: 'select', options: userOpts('- None -'), half: true },
      ...(isNew ? [] : [{ name: 'status', label: 'Status', type: 'select', options: [{ value: 'scheduled', label: 'Scheduled' }, { value: 'held', label: 'Held' }, { value: 'cancelled', label: 'Cancelled' }], half: true }]),
      { name: 'attendee_ids', label: 'TaskUs attendees', type: 'checks', options: S.meta.users.map(u => ({ value: u.id, label: u.name })) },
      { name: 'external_attendees', label: 'Others attending (client side)', placeholder: 'Names and email addresses, for example: Jan Palm jan@palm.sr' },
      { name: 'agenda', label: 'Agenda', type: 'textarea', rows: 3 }, { name: 'notes', label: 'Notes and decisions', type: 'textarea', rows: 5 },
      { name: 'shared', type: 'checkbox', label: 'Show this meeting to the client in their portal' },
      { name: 'notify_client', type: 'checkbox', label: 'Email the client an invitation with a calendar file', hint: 'Goes to the main contact and any email addresses under "Others attending". Changes and cancellations are emailed too, and a reminder 24 hours before. Only works when the client page says "Email allowed".' },
    ],
    extra: isNew ? null : () => el('div', {}, followupPanel(m, after), filesPanel('meeting', m.id, { shareable: !!m.client_id })),
    onSubmit: async v => {
      const body = Object.assign({}, v, { owner_id: v.owner_id || null, client_id: v.client_id || null, attendee_ids: v.attendee_ids.map(Number), duration_min: parseInt(v.duration_min, 10) || 60 });
      const r = isNew ? await post('/api/meetings', body) : await put('/api/meetings/' + m.id, body);
      toast(clientMailNote(r.client_mail) || (isNew ? 'Meeting scheduled' : 'Saved'), r.client_mail && r.client_mail.status === 'skipped');
      after();
    },
    danger: isNew ? null : { label: 'Delete', run: async () => new Promise(res => confirmBox('Delete meeting?', 'This removes the meeting and its notes. Follow-up tasks stay. If the client was emailed an invitation, they get a cancellation.', 'Delete', async () => { const r = await del('/api/meetings/' + m.id); const n = clientMailNote(r.client_mail); if (n) toast(n); after(); res(true); })) },
  });
}
function clientMailNote(cm) {
  if (!cm) return '';
  const what = { invite: 'Invitation', update: 'Changed meeting', cancel: 'Cancellation', reminder: 'Reminder' }[cm.kind] || 'Email';
  if (cm.status === 'sending') return `Saved. ${what} emailed to ${cm.to.join(', ')}`;
  if (cm.status === 'preview') return `Saved. ${cm.reason}`;
  return 'Saved, but no email went out: ' + cm.reason;
}
function followupPanel(m, after) {
  const list = el('div', {});
  const draw = async () => {
    const full = await get('/api/meetings/' + m.id);
    list.replaceChildren(...(full.followups.length ? full.followups.map(f => el('div', { class: 'row between small', style: 'padding:5px 0;border-bottom:1px solid var(--line)' },
      el('span', { style: f.status === 'done' ? 'text-decoration:line-through;color:var(--muted)' : '' }, f.title), el('span', { class: 'muted' }, [f.owner_name && f.owner_name.split(' ')[0], fmtDate(f.due_date)].filter(Boolean).join(' - ')))) : [el('div', { class: 'small muted' }, 'No follow-ups yet.')]));
  };
  draw();
  const t = el('input', { type: 'text', placeholder: 'e.g. Send revised quote' });
  const d = el('input', { type: 'date', value: ymd(new Date(parseD(S.today).getTime() + 3 * 86400000)) });
  const o = el('select', {}, userOpts().map(u => el('option', { value: u.value }, u.label))); o.value = S.user.id;
  const addBtn = el('button', { class: 'btn sm', type: 'button', onclick: async () => {
    if (!t.value.trim()) return toast('Type the follow-up first', true);
    try { await post(`/api/meetings/${m.id}/followups`, { title: t.value, due_date: d.value, owner_id: o.value }); t.value = ''; toast('Follow-up added to Deadlines & tasks'); draw(); } catch (e) { toast(e.message, true); }
  } }, 'Add follow-up');
  return el('div', { class: 'card', style: 'background:var(--cream2);margin-top:6px' }, el('h3', { style: 'font-size:17px' }, 'Follow-ups from this meeting'), list,
    el('div', { class: 'frow mt-s' }, t, el('div', { class: 'row' }, d, o)), el('div', { class: 'mt-s' }, addBtn));
}
VIEWS.meetings = async (p) => {
  if (p[0]) { const m = await get('/api/meetings/' + parseInt(p[0], 10)).catch(() => null); history.replaceState(null, '', '#/meetings'); if (m) setTimeout(() => meetingForm(m, rerender), 0); }
  const F = { when: sessionStorageGet('mt_when') || 'upcoming' };
  const box = el('div', {});
  const load = async () => {
    const arr = await get('/api/meetings?when=' + F.when);
    if (!arr.length) { box.replaceChildren(el('div', { class: 'card empty' }, F.when === 'upcoming' ? 'No upcoming meetings. Schedule one with the button above.' : 'No past meetings yet.')); return; }
    const card = el('div', { class: 'card flush' }); let last = '';
    arr.forEach(m => { const d = m.start.slice(0, 10); if (d !== last) { card.appendChild(el('div', { class: 'sect' }, fmtLong(d))); last = d; } card.appendChild(meetingRow(m, load, true)); });
    box.replaceChildren(card);
  };
  const tabs = el('div', { class: 'tabs' }, [['upcoming', 'Upcoming'], ['past', 'Past']].map(([v, l]) => el('button', { class: F.when === v ? 'on' : '', onclick: () => { sessionStorageSet('mt_when', v); rerender(); } }, l)));
  await load();
  return el('div', {}, head('Meetings', 'Schedule, take notes, and turn decisions into follow-ups.', el('button', { class: 'btn gold', onclick: () => meetingForm(null, load) }, icon('plus', 's'), 'Schedule meeting')), el('div', { class: 'toolbar' }, tabs), box);
};

// ------------------------------------------------------------------ social media
const STAGES = [['idea', 'Ideas', 'Idea'], ['draft', 'Drafts', 'Draft written'], ['approved', 'Approved', 'Approved'], ['posted', 'Posted', 'Posted']];
const IMG_ACCEPT = 'image/*,.png,.jpg,.jpeg,.gif,.webp,.heic';
function postForm(p, after) {
  p = p || {}; const isNew = !p.id;
  const values = Object.assign({ platform: 'Both', language: 'Both', status: 'idea', owner_id: '' }, p); if (values.owner_id === null) values.owner_id = '';
  if (!values.stage_due) values.stage_due = '';
  const flow = S.meta.social_flow || {};
  const counter = (ta, max) => { const c = el('div', { class: 'tiny muted' }); const up = () => { c.textContent = `${ta.value.length} / ${max} characters`; c.style.color = ta.value.length > max ? 'var(--red)' : ''; }; ta.addEventListener('input', up); up(); return c; };
  const stageOpts = STAGES.filter(([k]) => can('social_approve') || ['idea', 'draft'].includes(k) || k === p.status).map(([k, , l]) => ({ value: k, label: l }));
  const picked = el('input', { type: 'file', multiple: true, accept: IMG_ACCEPT, 'aria-label': 'Images for this post' });
  return formModal({
    title: isNew ? 'New social post' : 'Social post', wide: true, submitLabel: isNew ? 'Add' : 'Save', values,
    fields: [
      { name: 'title', label: 'Post idea / title', required: true, max: 160 },
      { name: 'platform', label: 'Where', type: 'select', options: ['Facebook', 'Instagram', 'Both'], half: true }, { name: 'scheduled_date', label: 'Post on', type: 'date', half: true },
      { name: 'status', label: 'Stage', type: 'select', options: stageOpts, half: true },
      { name: 'owner_id', label: 'Responsible', type: 'select', options: userOpts('- Automatic (the person set for this stage) -'), half: true },
      { name: 'stage_due', label: 'Deadline for this stage', type: 'date', half: true, hint: 'Filled in by itself when the post moves on (days per stage are set under Workflow). Pick a date to choose your own.' },
      { name: 'language', label: 'Languages', type: 'select', options: [{ value: 'Both', label: 'English and Dutch' }, { value: 'EN', label: 'English only' }, { value: 'NL', label: 'Dutch only' }], half: true },
      { name: 'caption_en', label: 'Caption - English', type: 'textarea', rows: 4, max: 2200 }, { name: 'caption_nl', label: 'Caption - Nederlands', type: 'textarea', rows: 4, max: 2200 },
      { name: 'notes', label: 'Notes (image idea, hashtags...)', type: 'textarea', rows: 2 },
    ],
    extra: b => {
      setTimeout(() => { b.caption_en.wrap.appendChild(counter(b.caption_en.ctl, 2200)); b.caption_nl.wrap.appendChild(counter(b.caption_nl.ctl, 2200)); }, 0);
      const stageInfo = el('div', { class: 'tiny muted' });
      const showInfo = () => { const f = flow[b.status.ctl.value] || {}; const u = S.meta.users.find(x => x.id === f.user_id);
        stageInfo.textContent = b.status.ctl.value === 'posted' ? 'Posted is the last stage: no deadline.' : `This stage: ${u ? u.name + ' picks it up' : 'nobody set'}${f.days !== null && f.days !== undefined ? ', ' + f.days + ' day' + (f.days === 1 ? '' : 's') + ' to finish' : ''}.`; };
      b.status.ctl.addEventListener('change', showInfo); showInfo(); b.status.wrap.appendChild(stageInfo);
      if (isNew) return el('div', { class: 'card', style: 'background:var(--cream2);margin-top:6px' }, el('h3', { style: 'font-size:17px' }, 'Images'), picked,
        el('div', { class: 'tiny muted mt-s' }, 'JPG, PNG, GIF, WebP or HEIC, up to 10 MB each, at most 10 per post. They upload when you press Add.'));
      return filesPanel('post', p.id, { title: 'Images', accept: IMG_ACCEPT, dropTitle: 'Add images', dropHint: 'Tap to choose, take a photo, or drop images here. JPG, PNG, GIF, WebP, HEIC, up to 10 MB, at most 10 per post.' });
    },
    onSubmit: async v => {
      const body = Object.assign({}, v, { owner_id: v.owner_id || null, scheduled_date: v.scheduled_date || '', stage_due: v.stage_due || '' });
      let r;
      if (isNew) {
        r = await post('/api/social', body);
        for (const f of [...(picked.files || [])]) { try { await uploadFile(`/api/files?entity=post&id=${r.id}`, f); } catch (e) { toast(e.message, true); } }
      } else r = await put('/api/social/' + p.id, body);
      toast(r && r.note ? 'Saved. ' + r.note : 'Saved'); after();
    },
    danger: isNew ? null : { label: 'Delete', run: async () => new Promise(res => confirmBox('Delete post?', 'This removes the post idea, captions and images.', 'Delete', async () => { await del('/api/social/' + p.id); after(); res(true); })) },
  });
}
function socialFlowForm() {
  const flow = S.meta.social_flow || {};
  const rowsEl = STAGES.map(([k, label]) => {
    const who = el('select', { 'aria-label': 'Responsible for ' + label }, el('option', { value: '' }, '- Nobody (keep the current person) -'), S.meta.users.map(u => el('option', { value: u.id }, u.name)));
    who.value = flow[k] && flow[k].user_id ? String(flow[k].user_id) : '';
    const days = el('input', { type: 'number', min: 0, max: 90, style: 'width:90px', 'aria-label': 'Days for ' + label, value: flow[k] && flow[k].days !== null && flow[k].days !== undefined ? flow[k].days : '' });
    return { k, who, days, node: el('tr', {}, el('td', {}, el('b', {}, label)), el('td', {}, who), el('td', {}, k === 'posted' ? el('span', { class: 'muted small' }, 'Last stage') : el('div', { class: 'row gap-s' }, days, el('span', { class: 'small muted' }, 'days')))) };
  });
  const err = el('div', { class: 'err hidden' });
  const m = modal('Social media workflow', el('div', {},
    el('p', { class: 'small', style: 'margin-top:0' }, 'When a post moves to a stage, it is handed to the person you pick here (they get an alert), and it gets a deadline: today plus the days for that stage, but never later than the day the post goes out. Anyone can still pick a different person or date on a post.'),
    err, el('div', { class: 'scroll-x' }, el('table', { class: 't' }, el('thead', {}, el('tr', {}, ['Stage', 'Responsible person', 'Time for this stage'].map(h => el('th', {}, h)))), el('tbody', {}, rowsEl.map(r => r.node)))),
    el('div', { class: 'row mt', style: 'justify-content:flex-end' }, el('button', { class: 'btn', onclick: () => m.close() }, 'Cancel'),
      el('button', { class: 'btn primary', onclick: async () => {
        const body = {}; rowsEl.forEach(r => { body[r.k] = { user_id: r.who.value || null, days: r.k === 'posted' ? null : (r.days.value === '' ? null : parseInt(r.days.value, 10)) }; });
        try { await put('/api/social/workflow', body); await loadMeta(); m.close(); toast('Workflow saved'); rerender(); } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
      } }, 'Save'))), { wide: true, noFocus: true });
}
VIEWS.social = async () => {
  const view = sessionStorageGet('so_view') || 'board';
  const posts = await get('/api/social');
  const stages = STAGES.map(s => [s[0], s[1]]);
  const order = stages.map(s => s[0]);
  const move = async (p, dir) => {
    try {
      const r = await put('/api/social/' + p.id, Object.assign({}, p, { status: order[order.indexOf(p.status) + dir], owner_id: p.owner_id || null, scheduled_date: p.scheduled_date || '', stage_due: p.stage_due || '' }));
      if (r.note) toast(r.note); rerender();
    } catch (e) { toast(e.message, true); }
  };
  const mayMove = (from, to) => can('social_edit') && (!['approved', 'posted'].includes(to) || can('social_approve'));
  let body;
  if (view === 'board') {
    body = el('div', { class: 'board' }, stages.map(([k, label]) => {
      const arr = posts.filter(p => p.status === k);
      const f = (S.meta.social_flow || {})[k] || {}; const resp = S.meta.users.find(u => u.id === f.user_id);
      return el('div', { class: 'col' }, el('h4', {}, el('span', {}, label), el('span', {}, arr.length)),
        resp || (k !== 'posted' && f.days !== null && f.days !== undefined) ? el('div', { class: 'tiny muted', style: 'margin:-4px 0 8px' }, [resp ? firstName(resp.name) : '', k !== 'posted' && f.days !== null && f.days !== undefined ? f.days + ' day' + (f.days === 1 ? '' : 's') : ''].filter(Boolean).join(' - ')) : null,
        arr.map(p => {
          const late = p.status !== 'posted' && p.stage_due && p.stage_due < S.today;
          const i = order.indexOf(k);
          return el('div', { class: 'post' },
            p.image_ids && p.image_ids.length ? el('img', { class: 'post-img', src: '/api/files/' + p.image_ids[0] + '/view', alt: '', loading: 'lazy', onclick: () => postForm(p, rerender) }) : null,
            el('div', { class: 't', onclick: () => postForm(p, rerender) }, p.title),
            el('div', { class: 'meta small muted row wrap gap-s', style: 'margin-top:6px' }, el('span', { class: 'badge navy' }, p.platform), el('span', { class: 'badge' }, p.language === 'Both' ? 'EN + NL' : p.language),
              p.scheduled_date ? el('span', { class: p.status !== 'posted' && diffDays(p.scheduled_date, S.today) < 0 ? 'badge red' : 'badge' }, fmtDate(p.scheduled_date)) : el('span', { class: 'badge amber' }, 'No date'),
              p.image_ids && p.image_ids.length > 1 ? el('span', { class: 'badge' }, p.image_ids.length + ' images') : null,
              p.owner_name ? el('span', {}, firstName(p.owner_name)) : null),
            p.status !== 'posted' && p.stage_due ? el('div', { class: 'tiny ' + (late ? 'late' : 'muted'), style: 'margin-top:4px' }, (late ? 'Stage late: was due ' : 'Stage due ') + fmtDate(p.stage_due)) : null,
            el('div', { class: 'mv' }, i > 0 && mayMove(k, order[i - 1]) ? el('button', { class: 'btn sm', 'aria-label': 'Move back', onclick: () => move(p, -1) }, icon('left', 's')) : el('span'),
              i < 3 && mayMove(k, order[i + 1]) ? el('button', { class: 'btn sm', onclick: () => move(p, 1) }, 'Move on ', icon('right', 's')) : el('span')));
        }),
        arr.length ? null : el('div', { class: 'tiny muted', style: 'padding:8px' }, 'Empty'));
    }));
  } else {
    const cal = { year: parseD(S.today).getFullYear(), month: parseD(S.today).getMonth() }; const wrap = el('div', {});
    const evs = {}; posts.filter(p => p.scheduled_date).forEach(p => (evs[p.scheduled_date] = evs[p.scheduled_date] || []).push({ label: p.title, cls: { idea: '', draft: '', approved: 'blue', posted: 'green done' }[p.status], post: p }));
    const redraw = () => wrap.replaceChildren(monthNav(cal, redraw), monthGrid({ year: cal.year, month: cal.month, events: evs, onEvent: e => postForm(e.post, rerender), onDay: d => postForm({ scheduled_date: d }, rerender) }));
    redraw(); body = wrap;
  }
  const tabs = el('div', { class: 'tabs' }, [['board', 'Board'], ['month', 'Calendar']].map(([v, l]) => el('button', { class: view === v ? 'on' : '', onclick: () => { sessionStorageSet('so_view', v); rerender(); } }, l)));
  return el('div', {}, head('Social media', 'Plan Facebook and Instagram posts in English and Dutch, from idea to posted.',
    S.user.role === 'director' ? el('button', { class: 'btn', onclick: socialFlowForm }, icon('gear', 's'), 'Workflow') : null,
    can('social_edit') ? el('button', { class: 'btn gold', onclick: () => postForm(null, rerender) }, icon('plus', 's'), 'New post') : null), el('div', { class: 'toolbar' }, tabs), body);
};

// ------------------------------------------------------------------ alerts
VIEWS.alerts = async () => {
  const tab = sessionStorageGet('al_tab') || 'notes';
  const wrap = el('div', {});
  const isDir = S.user.role === 'director';
  const tabs = el('div', { class: 'tabs' }, [['notes', 'My alerts'], ['log', 'Emails & WhatsApp'], ...(can('activity_view') ? [['act', 'Activity record']] : [])].map(([v, l]) => el('button', { class: tab === v ? 'on' : '', onclick: () => { sessionStorageSet('al_tab', v); rerender(); } }, l)));
  const actions = [];
  if (tab === 'notes') actions.push(el('button', { class: 'btn', onclick: async () => { await post('/api/notifications/read', { ids: 'all' }); rerender(); } }, 'Mark all as read'));
  if (isDir) actions.push(el('button', { class: 'btn', onclick: async () => { try { const r = await post('/api/alerts/run'); toast(r.created ? `${r.created} new alert${r.created === 1 ? '' : 's'} created` : 'All up to date - no new alerts'); rerender(); } catch (e) { toast(e.message, true); } } }, 'Check now'));
  wrap.appendChild(head('Alerts', 'Reminders for deadlines, meetings and social posts - and a record of what was sent.', actions));
  wrap.appendChild(el('div', { class: 'toolbar' }, tabs));
  if (tab === 'notes') {
    const n = await get('/api/notifications');
    wrap.appendChild(n.items.length ? el('div', { class: 'card flush' }, n.items.map(x => el('div', { class: 'li click', style: x.read ? '' : 'background:#FFF9EA', onclick: async () => { if (!x.read) await post('/api/notifications/read', { ids: [x.id] }); if (x.link) location.hash = x.link; else rerender(); } },
      el('span', { class: 'badge ' + ({ overdue: 'red', due: 'amber', meeting: 'blue', social: 'gold', request: 'red', assigned: 'navy' }[x.kind] || '') }, ({ overdue: 'Overdue', due: 'Due', meeting: 'Meeting', social: 'Social', request: 'Request', assigned: 'Assigned' }[x.kind] || 'Info')),
      el('div', { class: 'grow' }, el('div', { class: x.read ? '' : 't' }, x.message), el('div', { class: 'tiny muted' }, new Date(x.created.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { timeZone: S.meta.timezone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })))))) : el('div', { class: 'card empty' }, 'No alerts yet. They appear here as deadlines and meetings come close.'));
  } else if (tab === 'log') {
    const log = await get('/api/alert-log');
    wrap.appendChild(el('div', { class: 'note mb' }, 'Everything is shown in the app. Urgent items (due today, first day overdue, meeting within an hour, client requests) and the morning summary also go by email and WhatsApp. "Preview" means that channel is not connected yet, so nothing was sent - connect it under Settings.'));
    wrap.appendChild(log.length ? el('div', { class: 'card flush scroll-x' }, el('table', { class: 't' }, el('thead', {}, el('tr', {}, ['When', 'To', 'Channel', 'Status', 'Message'].map(h => el('th', {}, h)))),
      el('tbody', {}, log.map(l => el('tr', {}, el('td', { class: 'small' }, new Date(l.created.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { timeZone: S.meta.timezone, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })),
        el('td', {}, l.client_id ? el('div', {}, el('div', {}, 'Client: ' + (l.client_name || '?')), el('div', { class: 'tiny muted' }, l.to_addr + (l.user_name ? ' - by ' + l.user_name : ''))) : (l.user_name || '')), el('td', {}, cap(l.channel)), el('td', {}, el('span', { class: 'badge ' + ({ sent: 'green', preview: 'amber', failed: 'red', queued: 'blue', skipped: '' }[l.status] || ''), title: l.error }, l.status === 'preview' ? 'Preview' : l.status === 'queued' ? 'Waiting' : l.status === 'skipped' ? 'Not sent' : cap(l.status))),
        el('td', { class: 'small', style: 'white-space:pre-wrap;max-width:420px' }, (l.subject ? l.subject + '\n' : '') + l.body.slice(0, 260) + (l.error && l.status !== 'sent' && l.status !== 'preview' ? '\n' + (l.status === 'failed' ? 'Error: ' : '') + l.error : ''))))))) : el('div', { class: 'card empty' }, 'Nothing has been sent yet. Turn on email or WhatsApp under Settings > My alerts.'));
  } else {
    const a = await get('/api/activity');
    wrap.appendChild(a.length ? el('div', { class: 'card flush' }, a.map(x => el('div', { class: 'li' }, el('div', { class: 'grow' }, el('div', {}, x.text), el('div', { class: 'tiny muted' }, (x.user_name || 'System') + ' - ' + new Date(x.created.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { timeZone: S.meta.timezone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })))))) : el('div', { class: 'card empty' }, 'No activity yet.'));
  }
  return wrap;
};

// ------------------------------------------------------------------ team (directors)
VIEWS.team = async () => {
  if (S.user.role !== 'director') return el('div', { class: 'err' }, 'Only directors can manage logins.');
  const users = await get('/api/users');
  const roleData = await get('/api/roles');
  const row = u => el('tr', {}, el('td', {}, el('div', { class: 't', style: 'font-weight:500;color:var(--ink)' }, u.name), el('div', { class: 'tiny muted' }, u.title || (u.client_name ? 'Client: ' + u.client_name : ''))),
    el('td', { class: 'small' }, u.email), el('td', {}, el('span', { class: 'badge ' + (u.role === 'director' ? 'navy' : u.role === 'client' ? 'gold' : '') }, u.role === 'staff' ? (u.role_name || 'Staff') : cap(u.role))),
    el('td', {}, el('span', { class: 'badge ' + (u.active ? 'green' : '') }, u.active ? 'Active' : 'Switched off')),
    el('td', {}, el('span', { class: 'badge ' + (u.totp_enabled ? 'green' : (u.role === 'client' ? '' : 'amber')) }, u.totp_enabled ? 'On' : (u.role === 'client' ? 'Off' : 'Not set up'))),
    el('td', {}, el('div', { class: 'row gap-s wrap' }, el('button', { class: 'btn sm', onclick: () => userForm(u, roleData.roles) }, 'Edit'),
      u.active && u.id !== S.user.id ? el('button', { class: 'btn sm', title: 'Email a link (valid 72 hours) to choose a password', onclick: () => confirmBox('Send welcome email?', `${u.name} gets an email with a link to choose their password (valid 72 hours). Any earlier link stops working. Their current password keeps working until they use the link.`, 'Send email', async () => { const r = await post(`/api/users/${u.id}/welcome`); toast(r.welcome === 'preview' ? 'Gmail is not connected yet - the email is only shown under Alerts' : 'Welcome email sent to ' + u.email); }) }, 'Welcome email') : null,
      u.totp_enabled ? el('button', { class: 'btn sm', onclick: () => confirmBox('Reset two-step verification?', `Use this when ${u.name} has lost their phone. Their authenticator code and backup codes stop working, they are logged out, and ${u.role === 'client' ? 'they can turn it on again in their portal' : 'they set it up again at their next login'}.`, 'Reset two-step', async () => { await post(`/api/users/${u.id}/reset-2fa`); toast('Two-step verification reset for ' + u.name); rerender(); }) }, 'Reset two-step') : null,
      el('button', { class: 'btn sm', onclick: () => confirmBox('Reset password?', `A new temporary password will be created for ${u.name}. Their old password stops working immediately.`, 'Reset password', async () => { const r = await post(`/api/users/${u.id}/reset-password`); secretBox('Password reset', 'Give these to ' + u.name + '.', r.email, r.temp_password); }) }, 'Reset password'))));
  const tbl = list => el('div', { class: 'card flush scroll-x' }, el('table', { class: 't' }, el('thead', {}, el('tr', {}, ['Name', 'Login email', 'Role', 'Status', 'Two-step', ''].map(h => el('th', {}, h)))), el('tbody', {}, list.map(row))));
  return el('div', {}, head('Team & logins', 'Directors see and manage everything. Other team members can do what their role allows. Clients only see their own portal.', el('button', { class: 'btn gold', onclick: () => userForm(null, roleData.roles) }, icon('plus', 's'), 'Add team member')),
    el('h3', { class: 'mb' }, 'TaskUs team'), tbl(users.filter(u => u.role !== 'client')),
    el('h3', { class: 'mb mt' }, 'Roles and permissions'), rolesCard(roleData),
    el('h3', { class: 'mb mt' }, 'Client logins'), users.some(u => u.role === 'client') ? tbl(users.filter(u => u.role === 'client')) : el('div', { class: 'card empty' }, 'No client logins yet. Create one from a client\'s page.'),
    el('h3', { class: 'mb mt' }, 'Recent logins'), await loginLogCard());
};
function userForm(u, roles) {
  const isNew = !u;
  const access = [{ value: 'director', label: 'Director / Admin - everything, plus logins, roles and settings' },
    ...(roles || []).filter(r => r.key !== 'director').map(r => ({ value: 'role:' + r.key, label: r.name + ' - ' + (r.perms.length ? r.perms.length + ' of ' + PERM_COUNT() + ' permissions' : 'can only look') }))];
  const vals = Object.assign({}, u || {});
  vals.access = !u ? 'role:staff' : u.role === 'director' ? 'director' : 'role:' + (u.role_key || 'staff');
  if (isNew) vals.send_welcome = true;
  formModal({
    title: isNew ? 'Add team member' : 'Edit ' + u.name, values: vals, submitLabel: isNew ? 'Create login' : 'Save',
    fields: [{ name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email (their login)', type: 'email', required: isNew, half: true }, { name: 'title', label: 'Job title', half: true },
      ...(!isNew && u.role === 'client' ? [] : [{ name: 'access', label: 'Role', type: 'select', options: access, hint: 'What each role may do is set under Roles and permissions on this page.' }]),
      { name: 'phone', label: 'Phone', type: 'tel', half: true }, { name: 'whatsapp', label: 'WhatsApp number (with country code)', type: 'tel', half: true },
      ...(isNew ? [{ name: 'send_welcome', type: 'checkbox', label: 'Email them a welcome link to choose their own password (valid 72 hours)' }] : [{ name: 'active', type: 'checkbox', label: 'This login is active', hint: 'Switch off when someone leaves. Their history stays.' }])],
    onSubmit: async (v, m) => {
      if (v.access) { v.role = v.access === 'director' ? 'director' : 'staff'; v.role_key = v.access.startsWith('role:') ? v.access.slice(5) : ''; delete v.access; }
      if (isNew) {
        const r = await post('/api/users', v); await loadMeta(); m.close();
        const intro = r.welcome === 'sending' ? `A welcome email with a link to choose a password is on its way to ${r.email}. Only use the temporary password below if the email does not arrive.`
          : r.welcome === 'preview' ? `Gmail is not connected yet, so no welcome email went out. Give these to ${v.name}.` : 'Give these to ' + v.name + '.';
        secretBox('Login created', intro, r.email, r.temp_password);
      }
      else { await put('/api/users/' + u.id, Object.assign({}, v, { active: v.active })); await loadMeta(); toast('Saved'); }
      rerender(); return false;
    },
  });
}

let PERM_TOTAL = 11; const PERM_COUNT = () => PERM_TOTAL;
function rolesCard(data) {
  PERM_TOTAL = data.permissions.length;
  const head_ = el('tr', {}, el('th', {}, 'Permission'), data.roles.map(r => el('th', { class: 'center' }, r.name, el('div', { class: 'tiny muted', style: 'font-weight:400' }, r.users + ' login' + (r.users === 1 ? '' : 's')))));
  const boxes = {};
  const body = data.permissions.map(p => el('tr', {}, el('td', { class: 'small' }, p.label), data.roles.map(r => {
    const cb = el('input', { type: 'checkbox', checked: r.perms.includes(p.key), disabled: !!r.locked, 'aria-label': r.name + ': ' + p.label });
    (boxes[r.key] = boxes[r.key] || {})[p.key] = cb;
    return el('td', { class: 'center' }, cb);
  })));
  const actions = el('tr', {}, el('td', {}), data.roles.map(r => el('td', { class: 'center' }, r.locked ? el('span', { class: 'tiny muted' }, 'Always all') : el('div', { class: 'row gap-s', style: 'justify-content:center' },
    el('button', { class: 'btn sm', onclick: async () => { try { await put('/api/roles/' + r.key, { perms: Object.keys(boxes[r.key]).filter(k => boxes[r.key][k].checked) }); toast(r.name + ' saved'); rerender(); } catch (e) { toast(e.message, true); } } }, 'Save'),
    r.builtin ? null : el('button', { class: 'iconbtn', title: 'Remove role', 'aria-label': 'Remove role ' + r.name, onclick: () => confirmBox('Remove role ' + r.name + '?', 'Only possible when nobody has this role any more.', 'Remove', async () => { await del('/api/roles/' + r.key); toast('Role removed'); rerender(); }) }, icon('trash', 's'))))));
  const addRole = () => formModal({ title: 'New role', submitLabel: 'Add role', values: { perms: ['items_edit', 'meetings_edit', 'reports_view'] },
    fields: [{ name: 'name', label: 'Role name', required: true, max: 40, placeholder: 'For example: Intern, Bookkeeper' }, { name: 'perms', label: 'This role may', type: 'checks', options: data.permissions.map(p => ({ value: p.key, label: p.label })) }],
    onSubmit: async v => { await post('/api/roles', v); await loadMeta(); toast('Role added'); rerender(); } });
  return el('div', { class: 'card flush mb' },
    el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('div', { class: 'small muted' }, 'Tick what each role may do, then press Save under that role. Everyone can always see clients, deadlines, meetings and social posts, and keep their own to-do list. Directors can always do everything, and only directors manage logins, roles and settings, so the office can never be locked out.'),
      el('button', { class: 'btn sm gold', onclick: addRole }, icon('plus', 's'), 'Add role')),
    el('div', { class: 'scroll-x' }, el('table', { class: 't roles' }, el('thead', {}, head_), el('tbody', {}, body, actions))));
}

// ------------------------------------------------------------------ settings
VIEWS.settings = async () => {
  const me = await get('/api/me');
  const base = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') && me.lan_urls[1] ? me.lan_urls[1] : location.origin;
  const calUrl = base + me.cal_path;
  const wrap = el('div', {});
  wrap.appendChild(head('Settings', 'Your details, how alerts reach you, and your calendar.'));
  // my settings
  const nm = el('input', { type: 'text', value: S.user.name }); const ph = el('input', { type: 'tel', value: S.user.phone || '' }); const wa = el('input', { type: 'tel', value: S.user.whatsapp || '', placeholder: '+597 ...' });
  const ne = el('input', { type: 'checkbox', checked: !!S.user.notify_email }); const nw = el('input', { type: 'checkbox', checked: !!S.user.notify_whatsapp });
  const saveBtn = el('button', { class: 'btn primary', onclick: async () => {
    try { await put('/api/me/prefs', { name: nm.value, phone: ph.value, whatsapp: wa.value, notify_email: ne.checked, notify_whatsapp: nw.checked }); S.user = Object.assign(S.user, (await get('/api/me'))); await loadMeta(); toast('Saved'); } catch (e) { toast(e.message, true); }
  } }, 'Save my settings');
  wrap.appendChild(el('div', { class: 'grid g2 mb', style: 'align-items:start' },
    el('div', { class: 'card' }, el('h3', {}, 'My details and alerts'),
      el('div', { class: 'field' }, el('label', { class: 'lb' }, 'Name'), nm), el('div', { class: 'frow' }, el('div', { class: 'field' }, el('label', { class: 'lb' }, 'Phone'), ph), el('div', { class: 'field' }, el('label', { class: 'lb' }, 'WhatsApp number'), wa)),
      el('label', { class: 'switch mb' }, ne, el('span', {}, 'Email me urgent alerts and my morning summary (' + S.user.email + ')')),
      el('label', { class: 'switch mb' }, nw, el('span', {}, 'WhatsApp me urgent alerts and my morning summary')),
      el('p', { class: 'small muted' }, 'You always see every alert inside the app. Urgent ones are: due today, first day overdue, a meeting within the hour, and client requests.'), saveBtn),
    el('div', { class: 'grid' },
      el('div', { class: 'card' }, el('h3', {}, 'My phone calendar'),
        el('p', { class: 'small', style: 'margin-top:0' }, 'Your deadlines, tasks, meetings and social posts can appear in your iPhone or Google calendar and update by themselves.'),
        el('div', { class: 'codebox small' }, calUrl),
        el('div', { class: 'row wrap mt-s' }, el('button', { class: 'btn sm', onclick: () => copy(calUrl) }, 'Copy link'), el('a', { class: 'btn sm', href: calUrl.replace(/^https?:/, 'webcal:') }, 'Open in calendar app'),
          el('button', { class: 'btn sm danger', onclick: () => confirmBox('Make a new calendar link?', 'The old link stops working. You will need to subscribe again on your phone.', 'Make new link', async () => { await post('/api/me/calendar-token'); rerender(); }) }, 'New link')),
        el('p', { class: 'tiny muted' }, 'iPhone: Settings > Calendar > Accounts > Add Account > Other > Add Subscribed Calendar, then paste the link. Your phone must be able to reach this address (same Wi-Fi for now). Keep the link private - anyone with it can see your calendar.')),
      installCard(), myFeedbackCard(rerender), securityCard(), S.user.role === 'director' ? backupCard() : null)));
  if (S.user.role === 'director') wrap.appendChild(await companySettings());
  return wrap;
};
// ------------------------------------------------------------------ two-step verification
function securityCard() {
  const u = S.user;
  const status = u.totp_enabled
    ? el('p', { class: 'small', style: 'margin-top:0' }, el('span', { class: 'badge green' }, 'Two-step is on'), ' ', u.backup_codes_left + ' backup code' + (u.backup_codes_left === 1 ? '' : 's') + ' left')
    : el('p', { class: 'small', style: 'margin-top:0' }, el('span', { class: 'badge amber' }, 'Two-step is off'), ' Add a code from your phone to every login.');
  return el('div', { class: 'card' }, el('h3', {}, 'Password and login security'), status,
    el('div', { class: 'row wrap gap-s' },
      el('button', { class: 'btn', onclick: () => changePassword() }, 'Change my password'),
      u.totp_enabled ? [
        el('button', { class: 'btn', onclick: () => twoStepSetup({ replace: true }) }, 'Move to a new phone'),
        el('button', { class: 'btn', onclick: () => newBackupCodes() }, 'New backup codes'),
        u.two_step_required ? null : el('button', { class: 'btn danger', onclick: () => turnOffTwoStep() }, 'Turn off two-step')]
        : el('button', { class: 'btn primary', onclick: () => twoStepSetup({}) }, 'Turn on two-step verification'),
      el('button', { class: 'btn', onclick: () => confirmBox('Sign out other devices?', 'Every other phone and computer logged in as you is signed out. This one stays.', 'Sign them out', async () => { const r = await post('/api/sessions/revoke-others'); toast(r.signed_out ? 'Signed out ' + r.signed_out + ' other device' + (r.signed_out === 1 ? '' : 's') : 'No other devices were logged in'); }) }, 'Sign out other devices')),
    u.two_step_required ? el('p', { class: 'tiny muted' }, 'Two-step verification is required for the TaskUs team.') : null);
}
function securityModal() {
  const card = securityCard();
  const m = modal('Password & security', el('div', {}, card), { noFocus: true });
  card.addEventListener('click', e => { if (e.target.closest('button')) m.close(); }, true);
  return m;
}
async function afterSecurityChange() {
  S.user = Object.assign(S.user, await get('/api/me'));
  if (S.user.role === 'client') renderPortal(); else await start();
}
async function twoStepSetup(o) {
  let setup;
  try { setup = await post('/api/2fa/setup'); } catch (e) { toast(e.message, true); return; }
  const steps = el('ol', { class: 'steps' },
    el('li', {}, 'Install ', el('b', {}, 'Google Authenticator'), ' or ', el('b', {}, 'Microsoft Authenticator'), ' on your phone (free in the App Store or Google Play).'),
    el('li', {}, setup.qr ? 'In the app tap + and scan this QR code.' : 'In the app tap + and choose "Enter a setup key".',
      setup.qr ? el('div', { class: 'qr' }, el('img', { src: setup.qr, alt: 'QR code for your authenticator app', width: 190, height: 190 })) : null,
      el('div', { class: 'small muted mt-s' }, 'On this phone already? ', el('a', { href: setup.uri }, 'Open in authenticator app'), '. Or type this key by hand (account: ' + S.user.email + '):'),
      el('div', { class: 'codebox small' }, setup.secret)),
    el('li', {}, 'Type the 6-digit code the app now shows for TaskUs Hub.'));
  formModal({
    title: o.forced ? 'Set up two-step verification' : (o.replace ? 'Move two-step to a new phone' : 'Turn on two-step verification'),
    locked: !!o.forced, submitLabel: 'Turn on', wide: false,
    top: () => el('div', {}, o.forced ? el('div', { class: 'note mb' }, 'For your security, every TaskUs team login now needs a code from your phone as well as your password. This takes about 2 minutes.') : null,
      o.replace ? el('div', { class: 'note mb' }, 'Your old phone stops working for TaskUs Hub as soon as you finish.') : null, steps),
    fields: [{ name: 'code', label: '6-digit code', type: 'text', required: true, max: 8, placeholder: '123456' },
      ...(S.user.totp_enabled ? [{ name: 'password', label: 'Your password', type: 'password', required: true }] : [])],
    extra: () => o.forced ? el('div', { style: 'text-align:right' }, el('button', { type: 'button', class: 'linkbtn', onclick: logout }, 'Log out')) : el('span'),
    onSubmit: async (v, m) => {
      const r = await post('/api/2fa/enable', { code: v.code, password: v.password || '' });
      m.close(); showBackupCodes(r.backup_codes, true); return false;
    },
  });
}
function showBackupCodes(codes, fresh) {
  const text = 'TaskUs Hub backup codes for ' + S.user.email + '\nEach code works once. Keep them somewhere safe.\n\n' + codes.join('\n') + '\n';
  const m = modal('Save your backup codes', el('div', {},
    el('p', { style: 'margin-top:0' }, fresh ? 'Two-step verification is on. ' : '', 'If you lose your phone, each of these codes lets you log in once. Save them now: they are shown only this time.'),
    el('div', { class: 'codes' }, codes.map(c => el('div', { class: 'codebox small' }, c))),
    el('div', { class: 'row wrap mt', style: 'justify-content:flex-end' },
      el('button', { class: 'btn', onclick: () => copy(text) }, 'Copy'),
      el('button', { class: 'btn', onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: 'taskus-hub-backup-codes.txt' }); document.body.appendChild(a); a.click(); a.remove(); } }, 'Download'),
      el('button', { class: 'btn primary', onclick: async () => { m.close(); await afterSecurityChange(); } }, 'I have saved them'))), { locked: true, noFocus: true });
}
function newBackupCodes() {
  formModal({ title: 'New backup codes', submitLabel: 'Make new codes',
    fields: [{ name: 'password', label: 'Your password', type: 'password', required: true }],
    extra: () => el('p', { class: 'small muted' }, 'Your old backup codes stop working.'),
    onSubmit: async (v, m) => { const r = await post('/api/2fa/backup-codes', { password: v.password }); m.close(); showBackupCodes(r.backup_codes, false); return false; } });
}
function turnOffTwoStep() {
  formModal({ title: 'Turn off two-step verification', submitLabel: 'Turn off',
    fields: [{ name: 'password', label: 'Your password', type: 'password', required: true }],
    onSubmit: async (v, m) => { await post('/api/2fa/disable', { password: v.password }); m.close(); toast('Two-step verification is off'); await afterSecurityChange(); return false; } });
}
function changePassword() {
  formModal({ title: 'Change password', submitLabel: 'Change password',
    fields: [{ name: 'old', label: 'Current password', type: 'password', required: true }, { name: 'new', label: 'New password (at least 10 characters)', type: 'password', required: true }, { name: 'again', label: 'Repeat new password', type: 'password', required: true }],
    onSubmit: async v => { if (v.new !== v.again) throw new Error('The two new passwords are not the same'); await post('/api/password', { old: v.old, new: v.new }); toast('Password changed'); } });
}
async function companySettings() {
  const s = await get('/api/settings');
  const inp = (v, o) => el('input', Object.assign({ type: 'text', value: v == null ? '' : v }, o || {}));
  const days = inp(s.reminder_days.join(', ')); const hh = inp(s.digest_hour, { type: 'number' }); const mm = inp(s.digest_minute, { type: 'number' }); const tz = inp(s.timezone);
  const gOn = el('input', { type: 'checkbox', checked: s.gmail.enabled }); const gAd = inp(s.gmail.address, { type: 'email', placeholder: 'shine@taskuscs.com', disabled: s.gmail.address_on_render }); const gPw = inp(s.gmail.password_on_render ? '' : s.gmail.app_password, { type: 'password', placeholder: s.gmail.password_on_render ? 'Set on Render (HUB_GMAIL_APP_PASSWORD)' : '16-character app password', autocomplete: 'new-password', disabled: s.gmail.password_on_render });
  const gFrom = inp(s.gmail.from_address, { type: 'email', placeholder: 'hub@taskuscs.com' }); const gName = inp(s.gmail.from_name, { placeholder: 'TaskUs Corporate Services' }); const gReply = inp(s.gmail.reply_to, { type: 'email', placeholder: 'shared inbox for client replies' });
  const wOn = el('input', { type: 'checkbox', checked: s.whatsapp.enabled }); const wId = inp(s.whatsapp.phone_number_id); const wTk = inp(s.whatsapp.access_token, { type: 'password', autocomplete: 'new-password' }); const wTp = inp(s.whatsapp.template_name, { placeholder: 'optional' }); const wLg = inp(s.whatsapp.template_language, { placeholder: 'en' });
  const fld = (l, c, hint) => el('div', { class: 'field' }, el('label', { class: 'lb' }, l), c, hint ? el('div', { class: 'hint' }, hint) : null);
  const fbChecks = S.meta.users.map(u => ({ u, box: el('input', { type: 'checkbox', checked: (s.feedback_to || []).includes(u.id) }) }));
  const collect = () => ({ feedback_to: fbChecks.filter(x => x.box.checked).map(x => x.u.id), reminder_days: days.value.split(',').map(x => parseInt(x.trim(), 10)).filter(x => !isNaN(x)), digest_hour: parseInt(hh.value, 10), digest_minute: parseInt(mm.value, 10), timezone: tz.value.trim(),
    gmail: { enabled: gOn.checked, address: gAd.value, app_password: gPw.value, from_address: gFrom.value, from_name: gName.value, reply_to: gReply.value }, whatsapp: { enabled: wOn.checked, phone_number_id: wId.value, access_token: wTk.value, template_name: wTp.value, template_language: wLg.value } });
  const saveAll = async () => { await put('/api/settings', collect()); toast('Settings saved'); };
  const test = async ch => { try { await saveAll(); const r = await post('/api/settings/test', { channel: ch }); toast(r.status === 'sent' ? 'Test message sent - check your ' + (ch === 'email' ? 'inbox' : 'WhatsApp') : r.status === 'failed' ? 'Failed: ' + r.detail : 'Preview only: ' + r.detail, r.status === 'failed'); } catch (e) { toast(e.message, true); } };
  return el('div', { class: 'card mb' }, el('h3', {}, 'Company settings (directors)'),
    el('div', { class: 'grid g2', style: 'align-items:start' },
      el('div', {}, el('h3', { style: 'font-size:17px' }, 'Reminders'), fld('Remind before a deadline (days)', days, 'Example: 7, 3, 1, 0 - where 0 means on the day.'),
        el('div', { class: 'frow' }, fld('Morning summary - hour', hh), fld('Minute', mm)), fld('Time zone', tz, 'Paramaribo is America/Paramaribo'),
        el('div', { class: 'mt' }, el('h3', { style: 'font-size:17px' }, 'Your data'),
          el('div', { class: 'row wrap' }, el('button', { class: 'btn', onclick: async () => { const d = await get('/api/export'); const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })), download: 'taskus-hub-export-' + S.today + '.json' }); document.body.appendChild(a); a.click(); a.remove(); } }, 'Download all data'),
            el('button', { class: 'btn danger', onclick: () => confirmBox('Remove sample data?', 'Removes only the SAMPLE clients, their deadlines, meetings, sample posts and the sample client login. Your own entries stay.', 'Remove sample data', async () => { const r = await del('/api/sample-data'); await loadMeta(); toast(`Removed ${r.removed_clients} sample clients`); rerender(); }) }, 'Remove sample data')),
          el('p', { class: 'tiny muted' }, 'A safety copy of the database is saved every day in the "backups" folder.'))),
      el('div', {}, el('h3', { style: 'font-size:17px' }, 'Gmail (email alerts)'),
        el('label', { class: 'switch mb' }, gOn, el('span', {}, 'Send emails through Gmail')),
        fld('Gmail account that logs in', gAd, s.gmail.address_on_render ? 'Set on Render (HUB_GMAIL_ADDRESS).' : 'The mailbox that holds the app password, for example shine@taskuscs.com.'),
        fld('Gmail app password', gPw, s.gmail.password_on_render ? 'Kept on Render, not on the app disk. Change it in Render > Environment.' : 'Better: put it in Render > Environment as HUB_GMAIL_APP_PASSWORD. Create it in your Google account: Security > 2-Step Verification > App passwords.'),
        el('div', { class: 'frow' }, fld('Send as (alias)', gFrom, 'Must be set up in Gmail under "Send mail as".'), fld('Sender name', gName)),
        fld('Client replies go to', gReply, `Shared inbox. Client emails are limited to ${s.client_caps.hour} an hour and ${s.client_caps.day} a day.`),
        el('button', { class: 'btn sm', onclick: () => test('email') }, 'Save and send me a test email'),
        el('h3', { style: 'font-size:17px;margin-top:22px' }, 'Feedback and error reports go to'),
        el('div', { class: 'hint mb' }, 'These people get an alert in the app, and an email once Gmail is connected. Tick nobody to send them to every director.'),
        el('div', { class: 'grid g2', style: 'gap:4px 14px' }, fbChecks.map(x => el('label', { class: 'switch' }, x.box, el('span', {}, x.u.name + (x.u.role === 'director' ? ' (director)' : ''))))),
        el('h3', { style: 'font-size:17px;margin-top:22px' }, 'WhatsApp alerts'),
        el('label', { class: 'switch mb' }, wOn, el('span', {}, 'Send WhatsApp alerts (WhatsApp Business Cloud API)')), fld('Phone number ID', wId, 'From Meta for Developers > WhatsApp > API setup.'), fld('Access token', wTk),
        el('div', { class: 'frow' }, fld('Approved template name', wTp, 'Needed to message people first'), fld('Template language', wLg)),
        el('div', { class: 'note small mb' }, 'WhatsApp only lets a business message someone first using an approved template with one text variable ({{1}}). Without a template, messages only arrive if that person messaged your number in the last 24 hours.'),
        el('button', { class: 'btn sm', onclick: () => test('whatsapp') }, 'Save and send me a test WhatsApp'))),
    el('div', { class: 'row mt', style: 'justify-content:flex-end' }, el('button', { class: 'btn primary', onclick: async () => { try { await saveAll(); } catch (e) { toast(e.message, true); } } }, 'Save company settings')));
}


// ------------------------------------------------------------------ client portal
async function renderPortal() {
  const d = await get('/api/portal');
  const u = S.user;
  const root = $('#app'); root.replaceChildren();
  const dl = d.deadlines.length ? d.deadlines.map(x => { const r = rel(x.due_date); const done = x.status === 'done';
    return el('div', { class: 'li' + (done ? ' done' : '') }, el('div', { class: 'grow' }, el('div', { class: 't' }, x.title), el('div', { class: 'meta' }, x.service ? el('span', {}, x.service) : null, el('span', {}, fmtLong(x.due_date)))),
      done ? el('span', { class: 'badge green' }, 'Done') : el('div', { class: 'due ' + r.cls }, r.text)); }) : [el('div', { class: 'empty' }, 'Nothing shared with you right now.')];
  const mt = d.meetings.length ? d.meetings.map(m => el('div', { class: 'li' }, el('div', { style: 'min-width:54px;text-align:center' }, el('div', { class: 't' }, fmtTime(m.start)), el('div', { class: 'tiny muted' }, m.duration_min + ' min')),
    el('div', { class: 'grow' }, el('div', { class: 't' }, m.title), el('div', { class: 'meta' }, el('span', {}, fmtLong(m.start)), m.location ? el('span', {}, m.location) : null)))) : [el('div', { class: 'empty' }, 'No meetings scheduled.')];
  const reqs = d.requests.length ? d.requests.map(r => el('div', { class: 'li' }, el('div', { class: 'grow' }, el('div', { class: 't' }, r.title.replace(/^Client request: /, '')), el('div', { class: 'tiny muted' }, 'Sent ' + new Date(r.created.replace(' ', 'T') + 'Z').toLocaleDateString('en-GB'))),
    el('span', { class: 'badge ' + (r.status === 'done' ? 'green' : 'blue') }, r.status === 'done' ? 'Handled' : 'Received'))) : [el('div', { class: 'empty' }, 'No requests yet.')];
  const title = el('input', { type: 'text', maxlength: 120, placeholder: 'What do you need?' }); const det = el('textarea', { placeholder: 'Details (optional)', rows: 3 });
  const err = el('div', { class: 'err hidden' });
  const send = el('button', { class: 'btn primary', onclick: async () => {
    if (!title.value.trim()) { err.textContent = 'Please say what you need'; err.classList.remove('hidden'); return; }
    send.disabled = true; err.classList.add('hidden');
    try { await post('/api/portal/request', { title: title.value, details: det.value }); toast('Sent to TaskUs. We will be in touch.'); renderPortal(); } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); send.disabled = false; }
  } }, 'Send to TaskUs');
  root.appendChild(el('div', { class: 'portal' },
    el('div', { class: 'portal-head' }, el('img', { class: 'logo-img', src: '/img/logo-color-tagline.png', alt: 'TaskUs Corporate Services N.V.', style: 'width:190px' }),
      el('div', { class: 'row wrap' }, installSlot('btn'), el('button', { class: 'btn sm', onclick: () => feedbackForm(renderPortal) }, icon('chat', 's'), 'Feedback'), el('button', { class: 'btn sm', onclick: () => securityModal() }, 'Security'), el('button', { class: 'btn sm', onclick: logout }, 'Log out'))),
    el('h1', { class: 'mb' }, d.client.name), el('p', { class: 'muted', style: 'margin-top:-8px' }, 'Welcome, ' + u.name.split(' ')[0] + '. Here is what TaskUs is handling for you.'),
    el('div', { class: 'card flush mb' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, 'Your deadlines')), el('div', { class: 'list' }, dl)),
    el('div', { class: 'card flush mb' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, 'Upcoming meetings')), el('div', { class: 'list' }, mt)),
    el('div', { class: 'card mb' }, el('h3', {}, 'Send a request'), err, el('div', { class: 'field' }, title), el('div', { class: 'field' }, det), send),
    portalFilesCard(d.files || []),
    el('div', { class: 'card mb' }, el('h3', {}, d.client.language === 'EN' ? 'Emails from TaskUs' : 'E-mails van TaskUs'),
      el('label', { class: 'switch' }, el('input', { type: 'checkbox', checked: !!d.client.email_ok, onchange: async e => { try { await put('/api/portal/prefs', { email_ok: e.target.checked }); toast(d.client.language === 'EN' ? 'Saved' : 'Opgeslagen'); } catch (x) { toast(x.message, true); e.target.checked = !e.target.checked; } } }),
        el('span', {}, d.client.language === 'EN' ? 'Send meeting invitations and reminders to our email' : 'Stuur afspraak-uitnodigingen en herinneringen naar ons e-mailadres'))),
    el('div', { class: 'card flush mb' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, 'Your requests')), el('div', { class: 'list' }, reqs)),
    myFeedbackCard(renderPortal),
    d.contact ? el('div', { class: 'card' }, el('h3', {}, 'Your TaskUs contact'), el('div', { class: 't', style: 'font-weight:600;color:var(--ink)' }, d.contact.name),
      el('div', { class: 'small' }, d.contact.email ? el('a', { href: 'mailto:' + d.contact.email }, d.contact.email) : null), d.contact.phone ? el('div', { class: 'small' }, d.contact.phone) : null) : null));
}


// ------------------------------------------------------------------ feedback (update 5)
const FB_KINDS = [['error', 'Something is wrong'], ['correction', 'Correction'], ['idea', 'New idea'], ['comment', 'Comment']];
const FB_STATUS = { new: ['New', 'blue'], progress: ['In progress', 'amber'], done: ['Done', 'green'] };
function fbDate(t) { return t ? new Date(t.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; }
function feedbackForm(after) {
  let kind = 'error'; const shots = [];
  const kinds = el('div', { class: 'row wrap', style: 'gap:6px' });
  const drawKinds = () => kinds.replaceChildren(...FB_KINDS.map(([k, l]) => el('button', { type: 'button', class: 'btn sm' + (k === kind ? ' primary' : ''), onclick: () => { kind = k; drawKinds(); } }, l)));
  drawKinds();
  const msg = el('textarea', { rows: 5, maxlength: 4000, placeholder: 'What happened, what should change, or what would help you? The more detail, the faster we can fix it.' });
  const list = el('div', { class: 'small' });
  const drawShots = () => list.replaceChildren(...shots.map((f, i) => el('div', { class: 'row', style: 'gap:8px;margin-top:4px' }, el('span', { class: 'grow' }, f.name || 'Pasted screenshot'), el('button', { type: 'button', class: 'linkbtn', onclick: () => { shots.splice(i, 1); drawShots(); } }, 'Remove'))));
  const addShot = f => { if (!f || !/^image\//.test(f.type)) return toast('A screenshot must be an image', true); if (shots.length >= 3) return toast('Up to 3 screenshots', true); if (f.size > MAX_FILE) return toast('That image is bigger than 10 MB', true); shots.push(f); drawShots(); };
  const pick = el('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden', onchange: e => { [...e.target.files].forEach(addShot); e.target.value = ''; } });
  msg.addEventListener('paste', e => { const items = [...((e.clipboardData && e.clipboardData.items) || [])].filter(i => i.type.startsWith('image/')); if (items.length) { e.preventDefault(); items.forEach(i => { const f = i.getAsFile(); if (f) addShot(new File([f], 'screenshot.png', { type: f.type })); }); } });
  const err = el('div', { class: 'err hidden' });
  const send = el('button', { class: 'btn primary', onclick: async () => {
    if (!msg.value.trim()) { err.textContent = 'Please write a short message'; err.classList.remove('hidden'); return; }
    send.disabled = true; err.classList.add('hidden');
    try {
      const r = await post('/api/feedback', { kind, message: msg.value, page: location.hash || '#/' });
      let failed = 0;
      for (const f of shots) { try { await uploadFile('/api/feedback/' + r.id + '/screenshot', f.name ? f : new File([f], 'screenshot.png', { type: f.type })); } catch (e) { failed++; } }
      m.close(); toast(failed ? 'Sent, but ' + failed + ' screenshot(s) could not be added' : 'Thank you. Your message went to the TaskUs admins.', !!failed);
      if (after) after();
    } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); send.disabled = false; }
  } }, 'Send');
  const m = modal('Send feedback', el('div', {},
    el('p', { class: 'small', style: 'margin-top:0' }, 'Tell the TaskUs admins about an error, a correction, a new idea or anything else about TaskUs Hub.'),
    el('div', { class: 'field' }, el('label', { class: 'lb' }, 'What is it about?'), kinds),
    el('div', { class: 'field' }, el('label', { class: 'lb' }, 'Your message'), msg),
    el('div', { class: 'field' }, el('label', { class: 'lb' }, 'Screenshot (optional, up to 3)'),
      el('button', { type: 'button', class: 'btn sm', onclick: () => pick.click() }, 'Add a screenshot'), pick, list,
      el('div', { class: 'hint' }, 'Take one with Windows + Shift + S, or Cmd + Shift + 4 on a Mac, then paste it into the message box (Ctrl + V or Cmd + V). On a phone, take a screenshot and add it here.')),
    err, el('div', { class: 'row mt', style: 'justify-content:flex-end' }, el('button', { class: 'btn', onclick: () => m.close() }, 'Cancel'), send)));
}
function feedbackLine(f, o) {
  const st = FB_STATUS[f.status] || FB_STATUS.new;
  return el('div', { class: 'li', style: 'align-items:flex-start' + (o && o.onclick ? ';cursor:pointer' : ''), onclick: o && o.onclick },
    el('div', { class: 'grow' },
      el('div', { class: 't' }, f.kind_label, f.auto && f.count > 1 ? el('span', { class: 'tiny muted' }, '  ' + f.count + ' times') : null, f.reply_new ? el('span', { class: 'badge gold', style: 'margin-left:8px' }, 'New reply') : null),
      el('div', { class: 'small', style: 'white-space:pre-wrap;margin-top:2px' }, o && o.short ? f.message.slice(0, 220) + (f.message.length > 220 ? '...' : '') : f.message),
      el('div', { class: 'tiny muted', style: 'margin-top:4px' }, (o && o.who ? o.who + ' - ' : '') + fbDate(f.auto ? f.last_seen : f.created) + (f.page ? ' - screen ' + f.page : '')),
      f.screenshots.length ? el('div', { class: 'row wrap', style: 'gap:6px;margin-top:6px' }, f.screenshots.map(id => el('a', { href: '/api/files/' + id + '/view', target: '_blank', rel: 'noopener', onclick: e => e.stopPropagation() }, el('img', { src: '/api/files/' + id + '/view', alt: 'Screenshot', style: 'height:64px;border-radius:8px;border:1px solid var(--line)' })))) : null,
      f.reply && !(o && o.short) ? el('div', { class: 'note small', style: 'margin-top:8px;white-space:pre-wrap' }, el('b', {}, 'Reply from TaskUs: '), f.reply) : null),
    el('span', { class: 'badge ' + st[1] }, st[0]));
}
function myFeedbackCard(after) {
  const box = el('div', { class: 'list' }, el('div', { class: 'empty' }, 'Loading...'));
  get('/api/feedback/mine?seen=1').then(rs => box.replaceChildren(...(rs.length ? rs.map(f => feedbackLine(f)) : [el('div', { class: 'empty' }, 'You have not sent any feedback yet.')]))).catch(e => box.replaceChildren(el('div', { class: 'err' }, e.message)));
  return el('div', { class: 'card flush mb' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0;display:flex;justify-content:space-between;align-items:center;gap:8px' }, el('h3', {}, 'My feedback'),
    el('div', { class: 'row wrap' }, S.user.role === 'director' ? el('a', { class: 'btn sm', href: '#/feedback' }, 'Feedback inbox') : null, el('button', { class: 'btn sm', onclick: () => feedbackForm(after) }, icon('chat', 's'), 'Send feedback'))), box);
}
function feedbackEdit(f) {
  const status = el('select', {}, Object.entries(FB_STATUS).map(([k, v]) => el('option', { value: k, selected: k === f.status }, v[0])));
  const reply = el('textarea', { rows: 4, maxlength: 4000, placeholder: f.auto ? 'Notes for the team (the error has no sender to reply to)' : 'Your reply. The sender sees it in their Settings or client portal.' }, f.reply || '');
  reply.value = f.reply || '';
  const m = modal(f.kind_label + ' #' + f.id, el('div', {},
    el('div', { class: 'small muted' }, f.auto ? 'Automatic report - first ' + fbDate(f.created) + ', last ' + fbDate(f.last_seen) + ', ' + f.count + ' time(s)' : 'From ' + (f.sender || '?') + (f.client_name ? ' (client: ' + f.client_name + ')' : '') + ' - ' + f.sender_email),
    el('div', { class: 'codebox small', style: 'white-space:pre-wrap;margin:10px 0' }, f.message),
    f.page ? el('div', { class: 'small' }, 'Screen: ', f.page.startsWith('#/') && f.sender_role !== 'client' ? el('a', { href: f.page, onclick: () => m.close() }, f.page) : f.page) : null,
    f.device ? el('div', { class: 'tiny muted' }, 'Device: ' + f.device) : null,
    f.screenshots.length ? el('div', { class: 'row wrap mt-s', style: 'gap:6px' }, f.screenshots.map(id => el('a', { href: '/api/files/' + id + '/view', target: '_blank', rel: 'noopener' }, el('img', { src: '/api/files/' + id + '/view', alt: 'Screenshot', style: 'height:120px;border-radius:8px;border:1px solid var(--line)' })))) : null,
    el('div', { class: 'field mt' }, el('label', { class: 'lb' }, 'Status'), status),
    el('div', { class: 'field' }, el('label', { class: 'lb' }, f.auto ? 'Notes' : 'Reply to the sender'), reply),
    el('div', { class: 'row mt', style: 'justify-content:space-between' },
      el('button', { class: 'btn danger', onclick: () => confirmBox('Delete this feedback?', 'It is removed for good, with its screenshots.', 'Delete', async () => { await del('/api/feedback/' + f.id); m.close(); rerender(); }) }, 'Delete'),
      el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => m.close() }, 'Cancel'),
        el('button', { class: 'btn primary', onclick: async () => { try { await put('/api/feedback/' + f.id, { status: status.value, reply: reply.value }); m.close(); toast('Saved'); rerender(); } catch (e) { toast(e.message, true); } } }, 'Save')))), { wide: true, noFocus: true });
}
VIEWS.feedback = async (p) => {
  if (S.user.role !== 'director') return el('div', { class: 'err' }, 'Only directors see the feedback inbox.');
  const F = Object.assign({ status: '', type: '' }, JSON.parse(sessionStorageGet('fb_filters') || 'null') || {});
  const all = await get('/api/feedback' + (F.status ? '?status=' + F.status : ''));
  const shown = all.filter(f => !F.type || (F.type === 'auto' ? f.auto : !f.auto));
  const setF = (k, v) => { F[k] = v; sessionStorageSet('fb_filters', JSON.stringify(F)); rerender(); };
  if (p[0]) { const f = all.find(x => x.id === parseInt(p[0], 10)); history.replaceState(null, '', '#/feedback'); if (f) setTimeout(() => feedbackEdit(f), 0); }
  const sel = (k, opts) => el('select', { onchange: e => setF(k, e.target.value) }, opts.map(([v, l]) => el('option', { value: v, selected: F[k] === v }, l)));
  return el('div', {}, head('Feedback', 'Errors, corrections, ideas and comments from your team and clients, plus automatic error reports.',
      sel('status', [['', 'All statuses'], ['new', 'New'], ['progress', 'In progress'], ['done', 'Done']]), sel('type', [['', 'Everything'], ['people', 'From people'], ['auto', 'Automatic errors']])),
    shown.length ? el('div', { class: 'card flush' }, shown.map(f => feedbackLine(f, { short: true, who: f.auto ? 'Automatic' : (f.sender || '?') + (f.client_name ? ' (client: ' + f.client_name + ')' : ''), onclick: () => feedbackEdit(f) })))
      : el('div', { class: 'card empty' }, 'Nothing here. Feedback that people send with the Send feedback button shows up here.'));
};
// automatic error reports: only real bugs in the screens (not messages like "name is required"), at most 3 per page load
let ERR_SENT = 0;
function reportError(message, source, stack) {
  if (ERR_SENT >= 3) return; ERR_SENT++;
  try {
    fetch('/api/feedback/auto', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'X-Hub': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: String(message || '').slice(0, 1000), source: String(source || '').slice(0, 300), stack: String(stack || '').slice(0, 4000), page: location.hash.slice(0, 300) }) }).catch(() => { /* never report a failed report */ });
  } catch (e) { /* ignore */ }
}
window.addEventListener('error', e => {
  if (!e.filename || !e.filename.startsWith(location.origin)) return; // browser add-ons and other sites are not our errors
  reportError(e.message, e.filename.replace(location.origin, '') + ':' + e.lineno + ':' + e.colno, e.error && e.error.stack);
});
window.addEventListener('unhandledrejection', e => {
  const r = e.reason;
  if (!r || r.fromServer || !(r instanceof Error)) return;
  reportError(r.name + ': ' + r.message, '', r.stack);
});

// ------------------------------------------------------------------ install as an app (update 5)
// Browsers never install an app by themselves: the person always confirms once. Chrome and Edge (Windows, Mac, Android)
// give us their own Install window; on iPhone, iPad and Safari on a Mac we show the two steps instead.
const INSTALL = { prompt: null, offered: false };
const UA = navigator.userAgent;
const IS_IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const IS_MAC_SAFARI = !IS_IOS && /Macintosh/.test(UA) && /Safari\//.test(UA) && !/Chrome|Chromium|Edg\/|OPR|Firefox/.test(UA);
const MAC_SAFARI_DOCK = IS_MAC_SAFARI && parseInt((UA.match(/Version\/(\d+)/) || [])[1] || '0', 10) >= 17;
const IS_FIREFOX_DESKTOP = /Firefox\//.test(UA) && !/Android|Mobile/.test(UA);
function localGet(k) { try { return localStorage.getItem('hub_' + k); } catch (e) { return null; } }
function localSet(k, v) { try { localStorage.setItem('hub_' + k, v); } catch (e) { /* ignore */ } }
function runsAsApp() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
function installMode() {
  if (runsAsApp()) return null;
  if (INSTALL.prompt) return 'prompt';
  if (localGet('installed') === '1') return null;
  if (IS_IOS) return 'ios';
  if (MAC_SAFARI_DOCK) return 'safari';
  return null;
}
async function doInstall() {
  if (INSTALL.prompt) {
    const p = INSTALL.prompt; INSTALL.prompt = null;
    try {
      await p.prompt();
      const c = await p.userChoice;
      if (c && c.outcome === 'accepted') { localSet('installed', '1'); toast('TaskUs Hub is installed. Open it from your desktop, Start menu, Dock or home screen.'); }
      else localSet('install_dismissed', '1');
    } catch (e) { installHowTo(); }
    refreshInstallSlots();
    return;
  }
  installHowTo();
}
function installHowTo() {
  const step = (n, t) => el('div', { class: 'row', style: 'align-items:flex-start;gap:10px;margin:8px 0' }, el('span', { class: 'badge navy' }, String(n)), el('div', {}, t));
  let steps;
  if (IS_IOS) steps = [step(1, 'Tap the Share button (the square with an arrow). In Safari it is at the bottom of the screen, on iPad at the top.'),
    step(2, 'Scroll down and tap "Add to Home Screen".'), step(3, 'Tap "Add". The TaskUs icon is now on your home screen.')];
  else if (IS_MAC_SAFARI) steps = MAC_SAFARI_DOCK ? [step(1, 'In the menu bar at the top, choose File > Add to Dock.'), step(2, 'Click "Add". TaskUs Hub now opens from your Dock and Launchpad, in its own window.')]
    : [step(1, 'This Safari is too old to install apps (Safari 17 or newer is needed). Use Chrome or Edge instead, or update macOS.')];
  else if (IS_FIREFOX_DESKTOP) steps = [step(1, 'Firefox cannot install apps on a computer.'), step(2, 'Open ' + location.host + ' in Chrome or Microsoft Edge, then use Install app there.')];
  else steps = [step(1, 'Chrome: click the install icon at the right end of the address bar, or open the menu (three dots) > Cast, save and share > Install page as app.'),
    step(2, 'Edge: open the menu (three dots) > Apps > Install this site as an app.'),
    step(3, 'Phone: open the browser menu and tap "Install app" or "Add to Home screen".')];
  const m = modal('Install TaskUs Hub', el('div', {},
    el('div', { class: 'row', style: 'gap:14px;margin-bottom:6px' }, el('img', { src: '/icon-192.png', alt: '', style: 'width:56px;height:56px;border-radius:14px' }),
      el('p', { class: 'small', style: 'margin:0' }, 'Put the TaskUs icon on this device, so TaskUs Hub opens with one click in its own window.')),
    steps, el('div', { class: 'row mt', style: 'justify-content:flex-end' }, el('button', { class: 'btn primary', onclick: () => m.close() }, 'Done'))), { noFocus: true });
}
// a place in the screen that shows an Install button only while this device can install the app
function installSlot(kind) { const s = el('span', { class: 'install-slot', 'data-kind': kind }); fillInstallSlot(s); return s; }
function fillInstallSlot(s) {
  const mode = installMode(); s.replaceChildren();
  if (!mode) return;
  const kind = s.getAttribute('data-kind');
  if (kind === 'side') s.appendChild(el('button', { class: 'tour-btn', onclick: doInstall }, icon('install', 's'), 'Install app'));
  else if (kind === 'link') s.appendChild(el('button', { type: 'button', class: 'linkbtn', onclick: doInstall }, 'Install TaskUs Hub on this device'));
  else s.appendChild(el('button', { class: 'btn sm', onclick: doInstall }, icon('install', 's'), 'Install app'));
}
function refreshInstallSlots() { document.querySelectorAll('.install-slot').forEach(fillInstallSlot); const c = document.querySelector('.install-card'); if (c) c.replaceWith(installCard()); }
function installCard() {
  const mode = installMode();
  const status = runsAsApp() ? el('p', { class: 'small', style: 'margin-top:0' }, 'You are using the installed TaskUs Hub app on this device.')
    : localGet('installed') === '1' && !mode ? el('p', { class: 'small', style: 'margin-top:0' }, 'TaskUs Hub is installed on this device. Open it from your desktop, Start menu, Dock or home screen.')
    : el('p', { class: 'small', style: 'margin-top:0' }, 'Put the TaskUs icon on your desktop, Dock or home screen, so TaskUs Hub opens with one click in its own window.');
  return el('div', { class: 'card install-card' }, el('h3', {}, 'App on this device'), status,
    runsAsApp() ? null : el('div', { class: 'row wrap' }, mode ? el('button', { class: 'btn sm primary', onclick: doInstall }, icon('install', 's'), 'Install app') : null,
      el('button', { class: 'btn sm', onclick: installHowTo }, 'How to install')));
}
// friendly one-time offer after logging in; "Not now" is remembered on this device
function maybeOfferInstall() {
  const mode = installMode();
  if (!mode || INSTALL.offered || !S.user || S.user.must_change || S.user.needs_2fa || localGet('install_dismissed') === '1') return;
  if (document.querySelector('.backdrop') || document.querySelector('.tour')) { setTimeout(maybeOfferInstall, 15000); return; }
  INSTALL.offered = true;
  const close = () => box.remove();
  const box = el('div', { class: 'install-offer no-print', role: 'dialog', 'aria-label': 'Install TaskUs Hub' },
    el('img', { src: '/icon-192.png', alt: '' }),
    el('div', { class: 'grow' }, el('b', {}, 'Install TaskUs Hub'),
      el('div', { class: 'small' }, mode === 'prompt' ? 'Open it with one click from your desktop or home screen, in its own window.' : mode === 'ios' ? 'Add the TaskUs icon to your home screen. It takes two taps.' : 'Add the TaskUs icon to your Dock. It takes two clicks.'),
      el('div', { class: 'row', style: 'margin-top:10px;gap:8px' },
        el('button', { class: 'btn sm primary', onclick: () => { close(); doInstall(); } }, mode === 'prompt' ? 'Install' : 'Show me how'),
        el('button', { class: 'btn sm', onclick: () => { localSet('install_dismissed', '1'); close(); toast('No problem. You can install it any time under Settings.'); } }, 'Not now'))));
  document.body.appendChild(box);
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); INSTALL.prompt = e; localSet('installed', '0');
  refreshInstallSlots(); setTimeout(maybeOfferInstall, 1500);
});
window.addEventListener('appinstalled', () => { INSTALL.prompt = null; localSet('installed', '1'); document.querySelectorAll('.install-offer').forEach(n => n.remove()); refreshInstallSlots(); });
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* the app works without it */ }); });
}

// ------------------------------------------------------------------ guided tour (for showing TaskUs Hub to clients)
const TOUR = [
  ['dashboard', 'home', 'Your day at a glance', 'Overdue work, what is due this week, upcoming meetings and team workload, all on one screen.'],
  ['clients', 'users', 'Every client in one place', 'Contacts, services, account manager and a login for the client portal.'],
  ['deadlines', 'check', 'Deadlines that repeat themselves', 'BTW, payroll and filings come back automatically when one is completed.'],
  ['meetings', 'cal', 'Meetings with follow-ups', 'Agenda, notes and action points that turn into tasks with an owner.'],
  ['social', 'share', 'Social media planner', 'Idea, draft, approved, posted. Captions in English and Dutch.'],
  ['alerts', 'bell', 'Alerts that reach people', 'In the app, by email, WhatsApp and the phone calendar, plus a morning summary.'],
];
function startTour(i) {
  i = i || 0; document.querySelectorAll('.tour').forEach(n => n.remove()); document.querySelectorAll('.spot').forEach(n => n.classList.remove('spot'));
  if (i >= TOUR.length) { toast('That is the tour. Ask us for a demo any time.'); return; }
  const [r, ic, t, s] = TOUR[i]; location.hash = '#/' + r;
  setTimeout(() => document.querySelectorAll('.nav a[href="#/' + r + '"],.bottom a[href="#/' + r + '"]').forEach(n => n.classList.add('spot')), 300);
  const box = el('div', { class: 'tour', role: 'dialog', 'aria-label': 'Guided tour' },
    el('div', { class: 'th' }, el('span', {}, `Tour ${i + 1} of ${TOUR.length}`), el('button', { class: 'iconbtn', style: 'color:#fff', 'aria-label': 'Close tour', onclick: () => { box.remove(); document.querySelectorAll('.spot').forEach(n => n.classList.remove('spot')); } }, icon('x'))),
    el('div', { class: 'tb' }, el('h3', {}, t), el('p', { class: 'small', style: 'margin:6px 0 0' }, s), el('div', { class: 'dots' }, TOUR.map((_, k) => el('i', { class: k === i ? 'on' : '' })))),
    el('div', { class: 'tf' }, el('button', { class: 'btn sm', disabled: i === 0, onclick: () => startTour(i - 1) }, 'Back'), el('button', { class: 'btn sm primary', onclick: () => startTour(i + 1) }, i === TOUR.length - 1 ? 'Finish' : 'Next')));
  document.body.appendChild(box);
}
function hideSplash() { const s = document.getElementById('splash'); if (s) { s.classList.add('out'); setTimeout(() => s.remove(), 700); } }


// ------------------------------------------------------------------ small helpers for the new screens
function toastAction(msg, label, fn) {
  const t = el('div', { class: 'toast' }, msg, ' ', el('button', { class: 'linkbtn on-dark', onclick: async () => { t.remove(); try { await fn(); } catch (e) { toast(e.message, true); } } }, label));
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), 9000);
}
function popover(anchor, content) {
  document.querySelectorAll('.pop').forEach(n => n.remove());
  const r = anchor.getBoundingClientRect();
  const pop = el('div', { class: 'pop' }, content);
  document.body.appendChild(pop);
  const w = pop.offsetWidth; pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + 'px';
  const below = r.bottom + 6 + pop.offsetHeight < window.innerHeight; pop.style.top = (below ? r.bottom + 6 : Math.max(8, r.top - pop.offsetHeight - 6)) + 'px';
  const off = e => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('mousedown', off, true); } };
  setTimeout(() => document.addEventListener('mousedown', off, true), 0);
  return pop;
}
function csvCell(v) { let t = v === null || v === undefined ? '' : String(v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }
function downloadCsv(name, header, rows) {
  const text = '﻿' + [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })), download: name }); document.body.appendChild(a); a.click(); a.remove();
}
const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';

// ------------------------------------------------------------------ files and images
const FILE_ACCEPT = 'image/*,.png,.jpg,.jpeg,.gif,.webp,.heic,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv';
const MAX_FILE = 10 * 1048576;
async function uploadFile(url, file) {
  if (file.size > MAX_FILE) throw new Error(file.name + ' is bigger than 10 MB');
  const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'name=' + encodeURIComponent(file.name), { method: 'POST', credentials: 'same-origin', headers: { 'X-Hub': '1', 'Content-Type': 'application/octet-stream' }, body: file });
  let d = null; try { d = await r.json(); } catch (e) { /* ignore */ }
  if (!r.ok) throw new Error((d && d.error) || 'Upload failed');
  return d;
}
function fileThumb(f) {
  const img = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(f.mime);
  return img ? el('img', { class: 'fthumb', src: '/api/files/' + f.id + '/view', alt: '', loading: 'lazy', width: 44, height: 44 }) : el('div', { class: 'fthumb ico' }, icon('file'), el('span', {}, (f.name.split('.').pop() || '').slice(0, 4).toUpperCase()));
}
function fileLine(f, extra) {
  const isImg = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(f.mime);
  return el('div', { class: 'fline' }, fileThumb(f),
    el('div', { class: 'grow', style: 'min-width:0' },
      el('a', { class: 'fname', href: '/api/files/' + f.id + (isImg ? '/view' : '/download'), target: isImg ? '_blank' : null, rel: 'noopener' }, f.name),
      el('div', { class: 'tiny muted' }, [fmtSize(f.size), new Date(f.created.replace(' ', 'T') + 'Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: (S.meta && S.meta.timezone) || 'America/Paramaribo' }), f.uploaded_by_client ? 'sent by client' : f.uploaded_by_name && f.uploaded_by_name.split(' ')[0]].filter(Boolean).join(' - '))),
    extra);
}
function filesPanel(entity, id, o) {
  o = o || {};
  const list = el('div', { class: 'flist' });
  const share = el('input', { type: 'checkbox' });
  const draw = async () => {
    let fs = [];
    try { fs = await get(`/api/files?entity=${entity}&id=${id}`); } catch (e) { list.replaceChildren(el('div', { class: 'err' }, e.message)); return; }
    list.replaceChildren(...(fs.length ? fs.map(f => fileLine(f, el('div', { class: 'row gap-s' },
      o.shareable ? el('label', { class: 'switch tiny', title: 'Show this file to the client in their portal' }, el('input', { type: 'checkbox', checked: !!f.shared, onchange: async e => { try { await put('/api/files/' + f.id, { shared: e.target.checked }); toast(e.target.checked ? 'Client can see this file' : 'Hidden from client'); } catch (x) { toast(x.message, true); e.target.checked = !e.target.checked; } } }), el('span', {}, 'Client')) : null,
      el('button', { class: 'iconbtn', title: 'Delete file', 'aria-label': 'Delete ' + f.name, onclick: () => confirmBox('Delete this file?', f.name + ' is removed for good.', 'Delete', async () => { await del('/api/files/' + f.id); toast('File deleted'); draw(); }) }, icon('trash', 's'))))) : [el('div', { class: 'small muted', style: 'padding:6px 0' }, 'No files yet.')]));
  };
  const input = el('input', { type: 'file', multiple: true, accept: o.accept || FILE_ACCEPT, style: 'display:none' });
  const send = async files => {
    for (const f of files) {
      try { await uploadFile(`/api/files?entity=${entity}&id=${id}&shared=${share.checked ? 1 : 0}`, f); toast('Uploaded ' + f.name); } catch (e) { toast(e.message, true); }
    }
    draw();
  };
  input.addEventListener('change', () => { send([...input.files]); input.value = ''; });
  const drop = el('div', { class: 'drop', tabindex: 0, role: 'button', onclick: () => input.click(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } } },
    icon('upload'), el('div', {}, el('b', {}, o.dropTitle || 'Add files or photos'), el('div', { class: 'tiny muted' }, o.dropHint || 'Tap to choose, take a photo, or drop files here. Images, PDF, Word, Excel, up to 10 MB.')));
  ['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => send([...(e.dataTransfer.files || [])]));
  draw();
  return el('div', { class: 'card', style: o.compact ? 'background:var(--cream2);margin-top:6px' : '' }, el('h3', { style: 'font-size:17px' }, o.title || 'Files and images'), list, drop, input,
    o.shareable ? el('label', { class: 'switch mt-s small' }, share, el('span', {}, 'Show new files to the client in their portal')) : null);
}
function portalFilesCard(files) {
  const input = el('input', { type: 'file', multiple: true, accept: FILE_ACCEPT, style: 'display:none' });
  input.addEventListener('change', async () => {
    for (const f of [...input.files]) { try { await uploadFile('/api/portal/files', f); toast('Sent to TaskUs: ' + f.name); } catch (e) { toast(e.message, true); } }
    renderPortal();
  });
  return el('div', { class: 'card mb' }, el('div', { class: 'card-head' }, el('h3', {}, 'Documents'), el('button', { class: 'btn sm primary', onclick: () => input.click() }, icon('upload', 's'), 'Send a file or photo')), input,
    files.length ? el('div', { class: 'flist' }, files.map(f => fileLine(f, f.mine ? el('button', { class: 'iconbtn', 'aria-label': 'Remove ' + f.name, onclick: () => confirmBox('Remove this file?', f.name, 'Remove', async () => { await del('/api/portal/files/' + f.id); renderPortal(); }) }, icon('trash', 's')) : null))) : el('div', { class: 'small muted' }, 'Documents TaskUs shares with you, and files you send us, appear here.'));
}

// ------------------------------------------------------------------ search and quick add (press / anywhere)
function openPalette(addMode) {
  if (document.querySelector('.palette') || !S.user || S.user.role === 'client') return;
  let seq = 0, rowsData = [], sel = 0, preview = null, timer = null;
  const input = el('input', { type: 'text', class: 'pal-in', maxlength: 300, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search or add',
    placeholder: addMode ? 'Type what to add: BTW Palm Trading every month on the 15th' : 'Search clients, deadlines, files... or type to add: call Kasimex tomorrow 10:00' });
  const listEl = el('div', { class: 'pal-list', role: 'listbox' });
  const back = el('div', { class: 'backdrop palette' }, el('div', { class: 'pal' }, input, listEl,
    el('div', { class: 'pal-foot' }, el('span', {}, 'Enter = go'), el('span', {}, 'Up and Down = choose'), el('span', {}, 'Esc = close'))));
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey, true); };
  const looksLikeAdd = (q, pv) => !!pv && (/^\+/.test(q) || addMode || (!pv.date_guessed) || pv.recurrence !== 'none');
  const go = h => { close(); location.hash = h; };
  const run = async row => {
    if (!row) return;
    if (row.add) {
      try {
        const r = await post('/api/quick-add', { text: input.value.replace(/^\s*\+\s*/, '') });
        close(); rerender();
        toastAction('Added: ' + r.summary, 'Undo', async () => { await del((r.kind === 'meeting' ? '/api/meetings/' : '/api/items/') + r.id); toast('Removed'); rerender(); });
      } catch (e) { toast(e.message, true); }
    } else if (row.go) { go(row.go); }
  };
  const draw = () => {
    listEl.replaceChildren(...rowsData.map((r, i) => el('div', { class: 'pal-row' + (i === sel ? ' on' : ''), role: 'option', 'aria-selected': i === sel ? 'true' : 'false', onmouseenter: () => { sel = i; draw(); }, onclick: () => run(r) },
      el('span', { class: 'pal-k ' + (r.add ? 'add' : '') }, r.kind), el('span', { class: 'pal-t' }, r.title, r.sub ? el('small', {}, r.sub) : null))));
    const on = listEl.querySelector('.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  };
  const nav = [['Today', '#/today'], ['Clients', '#/clients'], ['Deadlines & tasks', '#/deadlines'], ['Meetings', '#/meetings'], ['Social media', '#/social'], ['Reports', '#/reports'], ['Alerts', '#/alerts'], ['Settings', '#/settings']];
  const idle = () => { rowsData = nav.map(n => ({ kind: 'Go to', title: n[0], go: n[1] })); sel = 0; draw(); };
  const find = async () => {
    const q = input.value.trim(); const my = ++seq;
    if (q.length < 2) { idle(); return; }
    const [res, pv] = await Promise.all([get('/api/search?q=' + encodeURIComponent(q.replace(/^\+\s*/, ''))).catch(() => null), post('/api/quick-add', { text: q.replace(/^\s*\+\s*/, ''), preview: true }).catch(() => null)]);
    if (my !== seq) return;
    preview = pv; const out = [];
    const clientHash = id => '#/clients/' + id;
    if (res) {
      res.clients.forEach(c => out.push({ kind: 'Client', title: c.name.replace(/^SAMPLE - /, ''), sub: cap(c.status), go: clientHash(c.id) }));
      res.items.forEach(i => out.push({ kind: i.kind === 'task' ? 'Task' : 'Deadline', title: i.title, sub: [i.client_name, fmtDate(i.due_date), i.status === 'done' ? 'done' : ''].filter(Boolean).join(' - '), go: '#/deadlines/' + i.id }));
      res.meetings.forEach(m => out.push({ kind: 'Meeting', title: m.title, sub: fmtDate(m.start) + ' ' + fmtTime(m.start), go: '#/meetings/' + m.id }));
      res.posts.forEach(x => out.push({ kind: 'Post', title: x.title, sub: fmtDate(x.scheduled_date), go: '#/social' }));
      res.files.forEach(f => out.push({ kind: 'File', title: f.name, go: f.entity === 'client' ? clientHash(f.entity_id) : f.entity === 'item' ? '#/deadlines/' + f.entity_id : f.entity === 'post' ? '#/social' : '#/meetings/' + f.entity_id }));
    }
    const addRow = pv ? { add: true, kind: 'Add', title: pv.summary } : null;
    const addFirst = addRow && looksLikeAdd(q, pv);
    rowsData = addFirst ? [addRow, ...out] : addRow ? [...out, addRow] : out;
    if (!rowsData.length) rowsData = [{ kind: '', title: 'Nothing found for "' + q + '"' }];
    sel = 0; draw();
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(rowsData.length - 1, sel + 1); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(rowsData[sel]); }
  };
  document.addEventListener('keydown', onKey, true);
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(find, 180); });
  back.addEventListener('mousedown', e => { if (e.target === back) close(); });
  document.body.appendChild(back); idle(); input.focus();
}
function shortcutsHelp() {
  const m = modal('Keyboard shortcuts', el('div', {}, [['/', 'Search anything, or type a line to add it'], ['Ctrl or Cmd + K', 'Same as /'], ['?', 'Show this list'], ['Esc', 'Close a window']].map(r => el('div', { class: 'row between', style: 'padding:6px 0;border-bottom:1px solid var(--line)' }, el('kbd', {}, r[0]), el('span', { class: 'small' }, r[1]))),
    el('p', { class: 'small muted' }, 'Examples to type after pressing /: "BTW Palm Trading every month on the 15th", "call Kasimex tomorrow 10:30", "payroll end of month for Ben urgent", "send invoice friday".'),
    el('div', { class: 'row mt', style: 'justify-content:flex-end' }, el('button', { class: 'btn primary', onclick: () => m.close() }, 'Close'))));
}
document.addEventListener('keydown', e => {
  if (!S.user || S.user.role === 'client' || S.user.must_change || S.user.needs_2fa) return;
  const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.backdrop')) return;
  if (e.key === '/') { e.preventDefault(); openPalette(); }
  else if (e.key === '?') { e.preventDefault(); shortcutsHelp(); }
});

// ------------------------------------------------------------------ standard deadlines for a client
async function standardDeadlinesModal(clientId, after) {
  let list = [];
  try { list = await get(`/api/clients/${clientId}/standard-deadlines`); } catch (e) { toast(e.message, true); return; }
  list = list.filter(x => !x.exists);
  if (!list.length) { toast('This client already has all the standard deadlines'); return; }
  const rowsEl = list.map(x => { const cb = el('input', { type: 'checkbox', checked: true }); const d = el('input', { type: 'date', value: x.suggested_date, 'aria-label': 'First due date for ' + x.title });
    return { x, cb, d, node: el('div', { class: 'row between', style: 'padding:8px 0;border-bottom:1px solid var(--line);gap:10px' }, el('label', { class: 'switch grow' }, cb, el('span', {}, el('b', {}, x.title), el('div', { class: 'tiny muted' }, x.service + ' - repeats ' + ({ monthly: 'every month', quarterly: 'every 3 months', yearly: 'every year' }[x.recurrence] || x.recurrence)))), d) }; });
  const err = el('div', { class: 'err hidden' });
  const m = modal('Standard deadlines for this client', el('div', {},
    el('div', { class: 'note mb' }, 'The first due date is a suggestion (the 15th). Please check each date against the legal due date before you save. After one is ticked off, the next one is created automatically.'),
    err, ...rowsEl.map(r => r.node),
    el('div', { class: 'row mt', style: 'justify-content:flex-end' }, el('button', { class: 'btn', onclick: () => m.close() }, 'Skip'),
      el('button', { class: 'btn primary', onclick: async () => {
        const items = rowsEl.filter(r => r.cb.checked).map(r => ({ title: r.x.title, due_date: r.d.value }));
        if (!items.length) { m.close(); return; }
        try { const r = await post(`/api/clients/${clientId}/standard-deadlines`, { items }); m.close(); toast(r.created + ' deadline' + (r.created === 1 ? '' : 's') + ' added'); if (after) after(); } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
      } }, 'Add selected'))), { noFocus: true });
}

// ------------------------------------------------------------------ Today: what needs doing now
function laterButton(it, after) {
  const btn = el('button', { class: 'btn sm later', 'aria-label': 'Move to later: ' + it.title, onclick: e => {
    e.stopPropagation();
    const mv = async body => { try { await post(`/api/items/${it.id}/snooze`, body); toast('Moved to a later date'); after(); } catch (x) { toast(x.message, true); } };
    const t = parseD(S.today); const toMon = ((8 - t.getDay()) % 7) || 7;
    const date = el('input', { type: 'date', min: S.today, 'aria-label': 'Pick a date' });
    date.addEventListener('change', () => { if (date.value) mv({ date: date.value }); });
    popover(btn, el('div', { class: 'menu' }, el('button', { onclick: () => mv({ days: 1 }) }, 'Tomorrow'), el('button', { onclick: () => mv({ days: 3 }) }, 'In 3 days'), el('button', { onclick: () => mv({ days: toMon }) }, 'Next Monday'), el('button', { onclick: () => mv({ days: 14 }) }, 'In 2 weeks'), el('div', { class: 'menu-date' }, date)));
  } }, 'Later');
  return btn;
}
// ------------------------------------------------------------------ homepage: to-do lists and clients at a glance (update 4)
async function todoCard() {
  let tab = sessionStorageGet('todo_tab') || 'mine';
  const card = el('div', { class: 'card flush rise todo' });
  let data = null;
  const load = async () => { try { data = await get('/api/todos'); } catch (e) { card.replaceChildren(el('div', { class: 'err' }, e.message)); return; } draw(); };
  const todoRow = t => {
    const cb = el('button', { class: 'check' + (t.done ? ' on' : ''), 'aria-label': t.done ? 'Not done yet' : 'Done', title: t.done ? 'Not done yet' : 'Done',
      onclick: async () => { try { await put('/api/todos/' + t.id, { done: !t.done }); load(); } catch (e) { toast(e.message, true); } } }, t.done ? icon('tick', 's') : null);
    const late = !t.done && t.due_date && t.due_date < S.today;
    return el('div', { class: 'li' + (t.done ? ' done' : '') }, cb,
      el('div', { class: 'grow' }, el('div', { class: 't' }, t.title),
        el('div', { class: 'meta' }, t.due_date ? el('span', { class: 'badge ' + (late ? 'red' : t.due_date === S.today ? 'amber' : '') }, rel(t.due_date).text) : null,
          t.shared ? el('span', {}, 'Added by ' + firstName(t.by_name)) : null, t.done && t.shared && t.done_by_name ? el('span', {}, 'Done by ' + firstName(t.done_by_name)) : null)),
      (!t.shared || t.user_id === S.user.id || S.user.role === 'director') ? el('button', { class: 'iconbtn', title: 'Remove', 'aria-label': 'Remove ' + t.title,
        onclick: async () => { try { await del('/api/todos/' + t.id); load(); } catch (e) { toast(e.message, true); } } }, icon('trash', 's')) : null);
  };
  const draw = () => {
    const open = a => a.filter(t => !t.done).length;
    const tabs = el('div', { class: 'tabs' }, [['mine', 'My list', open(data.mine)], ['shared', 'Shared', open(data.shared)], ['assigned', 'Assigned to me', data.assigned.length]]
      .map(([k, l, n]) => el('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; sessionStorageSet('todo_tab', k); draw(); } }, l + (n ? ' (' + n + ')' : ''))));
    let body, adder = null;
    if (tab === 'assigned') {
      body = data.assigned.length ? el('div', { class: 'list' }, data.assigned.map(i => itemRow(i, { after: load }))) : el('div', { class: 'empty' }, 'No open deadlines or tasks are assigned to you.');
    } else {
      const arr = tab === 'mine' ? data.mine : data.shared;
      body = arr.length ? el('div', { class: 'list' }, arr.map(todoRow)) : el('div', { class: 'empty' }, tab === 'mine' ? 'Your own list is empty. Only you can see it.' : 'The shared list is empty. Everyone in the team sees it.');
      if (tab === 'mine' || data.can_shared) {
        const inp = el('input', { type: 'text', maxlength: 200, placeholder: tab === 'mine' ? 'Add to my list...' : 'Add to the team list...', 'aria-label': 'New to-do' });
        const d = el('input', { type: 'date', 'aria-label': 'Date (optional)', title: 'Date (optional)' });
        const addIt = async () => { if (!inp.value.trim()) return; try { await post('/api/todos', { title: inp.value, due_date: d.value, shared: tab === 'shared' }); inp.value = ''; d.value = ''; await load(); } catch (e) { toast(e.message, true); } };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addIt(); } });
        adder = el('div', { class: 'todo-add' }, inp, d, el('button', { class: 'btn sm primary', onclick: addIt }, 'Add'));
      }
    }
    card.replaceChildren(...[el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, 'To-do'), tabs), adder, body,
      tab !== 'assigned' ? el('div', { class: 'tiny muted', style: 'padding:6px 18px 12px' }, tab === 'mine' ? 'Private: only you see your list. Ticked items stay visible for 7 days.' : 'Everyone in the team can add and tick. Ticked items stay visible for 7 days.') : null].filter(Boolean));
  };
  await load();
  return card;
}
function clientsGlance() {
  const list = S.meta.clients || [];
  const by = st => list.filter(c => c.status === st).length;
  const shown = list.slice(0, 40);
  return el('div', { class: 'card rise clients-glance' },
    el('div', { class: 'card-head' }, el('h3', {}, 'Clients'), el('a', { class: 'btn sm ghost', href: '#/clients' }, 'All clients')),
    el('div', { class: 'big-n' }, String(list.length), el('span', {}, list.length === 1 ? 'client' : 'clients')),
    el('div', { class: 'small muted mb-s' }, [[by('active'), 'active'], [by('prospect'), 'prospects'], [by('on hold'), 'on hold']].filter(x => x[0]).map(x => x[0] + ' ' + x[1]).join(' - ') || 'No clients yet'),
    el('div', {}, shown.map(c => el('a', { class: 'chip', href: '#/clients/' + c.id }, c.name.replace(/^SAMPLE - /, '')))),
    list.length > shown.length ? el('div', { class: 'tiny muted mt-s' }, '+ ' + (list.length - shown.length) + ' more on the Clients page') : null);
}
VIEWS.today = async () => {
  const mine = sessionStorageGet('mine') !== '0';
  const d = await get('/api/dashboard' + (mine ? '?mine=1' : ''));
  const hr = parseInt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: S.meta.timezone }), 10);
  const hello = (hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening') + ', ' + S.user.name.split(' ')[0];
  const all = [...d.overdue, ...d.soon];
  const requests = all.filter(i => i.source === 'portal');
  const rest = i => i.source !== 'portal';
  const overdue = d.overdue.filter(rest), today = d.soon.filter(i => rest(i) && i.due_date === S.today), week = d.soon.filter(i => rest(i) && i.due_date !== S.today);
  const meetToday = d.meetings.filter(m => m.start.slice(0, 10) === S.today), meetSoon = d.meetings.filter(m => m.start.slice(0, 10) !== S.today).slice(0, 4);
  const postsDue = d.posts.filter(p => p.scheduled_date <= S.today);
  const toggle = el('div', { class: 'tabs' }, ['Mine', 'Everyone'].map(t => el('button', { class: (t === 'Mine') === mine ? 'on' : '', onclick: () => { sessionStorageSet('mine', t === 'Mine' ? '1' : '0'); rerender(); } }, t)));
  const todoCount = overdue.length + today.length + requests.length + meetToday.length + postsDue.length;
  const wrap = el('div', {});
  wrap.appendChild(el('div', { class: 'hero rise' }, el('div', { class: 'top' }, el('div', {},
    el('div', { class: 'pill' }, el('i'), todoCount ? `${todoCount} thing${todoCount === 1 ? '' : 's'} for today` : 'All clear for today'), el('h1', {}, hello), el('div', { class: 'sub' }, fmtLong(S.today))), toggle),
    el('button', { class: 'bigadd', onclick: () => openPalette(true) }, icon('plus'), el('span', {}, 'Add anything: "BTW Palm Trading every month on the 15th"'), el('kbd', {}, '/'))));
  wrap.appendChild(el('div', { class: 'grid g21 mb' }, await todoCard(), clientsGlance()));
  const sect = (title, nodes, cls) => nodes.length ? el('div', { class: 'card flush rise' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', { class: cls || '' }, title, el('span', { class: 'badge', style: 'margin-left:8px' }, nodes.length))), el('div', { class: 'list' }, nodes)) : null;
  const rowFor = i => { const r = itemRow(i, { after: rerender }); r.appendChild(laterButton(i, rerender)); return r; };
  const meetRow = m => el('div', { class: 'li click', onclick: () => meetingForm(m, rerender) }, el('div', { style: 'min-width:54px;text-align:center' }, el('div', { class: 't' }, fmtTime(m.start)), el('div', { class: 'tiny muted' }, m.duration_min + ' min')),
    el('div', { class: 'grow' }, el('div', { class: 't' }, m.title), el('div', { class: 'meta' }, m.client_name ? el('span', {}, m.client_name) : null, m.location ? el('span', {}, m.location) : null)),
    m.start.slice(0, 10) !== S.today ? el('div', { class: 'due' }, fmtDate(m.start)) : null);
  const postRow = p => el('div', { class: 'li' }, el('div', { class: 'grow' }, el('div', { class: 't' }, p.title), el('div', { class: 'meta' }, el('span', {}, p.platform), el('span', { class: 'badge ' + postBadge(p.status) }, p.status))),
    p.status === 'approved' ? el('button', { class: 'btn sm primary', onclick: async () => { try { await put('/api/social/' + p.id, Object.assign({}, p, { status: 'posted', owner_id: p.owner_id || null })); toast('Marked as posted'); rerender(); } catch (e) { toast(e.message, true); } } }, 'Posted') : el('button', { class: 'btn sm', onclick: () => postForm(p, rerender) }, 'Open'));
  const blocks = [
    sect('Client requests', requests.map(rowFor), 'red'), sect('Overdue', overdue.map(rowFor), 'red'), sect('Today', [...meetToday.map(meetRow), ...today.map(rowFor)]),
    sect('Social posts to publish', postsDue.map(postRow)), sect('This week', [...week.slice(0, 8).map(rowFor), ...meetSoon.map(meetRow)])].filter(Boolean);
  if (!blocks.length) wrap.appendChild(el('div', { class: 'card empty rise' }, el('div', { style: 'font-size:34px' }, 'All clear'), el('div', {}, 'Nothing is due this week. Press / to add something.')));
  else blocks.forEach(b => wrap.appendChild(b));
  wrap.appendChild(el('div', { class: 'small muted', style: 'margin-top:14px' }, 'Tick the circle when it is done. Press Later to move it. The Overview page in the menu has the team picture.'));
  return wrap;
};

// ------------------------------------------------------------------ reports
VIEWS.reports = async () => {
  if (S.user.role === 'client') return el('div', { class: 'err' }, 'Not available');
  const months = parseInt(sessionStorageGet('rep_months') || '6', 10);
  const RF = Object.assign({ client: '', am: '', industry: '', service: '', client_status: '', status: 'all', from: '', to: '' }, JSON.parse(sessionStorageGet('rep_f') || 'null') || {});
  const r = await get('/api/reports' + qs(Object.assign({ months }, RF)));
  const mName = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
  const setF = (k, v) => { RF[k] = v; sessionStorageSet('rep_f', JSON.stringify(RF)); rerender(); };
  const sel = el('select', { 'aria-label': 'Period', disabled: !!(RF.from || RF.to), title: RF.from || RF.to ? 'A date range below is in use' : '', onchange: e => { sessionStorageSet('rep_months', e.target.value); rerender(); } }, [3, 6, 12, 24].map(n => el('option', { value: n }, 'Last ' + n + ' months')));
  sel.value = String(months);
  const fsel = (k, label, opts) => { const x = el('select', { 'aria-label': label, onchange: e => setF(k, e.target.value) }, opts.map(o => el('option', { value: o[0] }, o[1]))); x.value = RF[k]; return x; };
  const fdate = (k, label) => el('label', { class: 'row gap-s small' }, label, el('input', { type: 'date', value: RF[k], 'aria-label': label, onchange: e => setF(k, e.target.value) }));
  const filterBar = el('div', { class: 'toolbar no-print rep-filters' },
    fsel('client', 'Client', [['', 'All clients'], ...S.meta.clients.map(c => [String(c.id), c.name])]),
    fsel('am', 'Account manager', [['', 'All account managers'], ...S.meta.users.map(u => [String(u.id), u.name]), ['none', 'No account manager']]),
    fsel('industry', 'Industry', [['', 'All industries'], ...S.meta.industries.map(x => [x, x])]),
    fsel('service', 'Service', [['', 'All services'], ...S.meta.services.map(x => [x, x])]),
    fsel('client_status', 'Client status', [['', 'Clients: active, prospect, on hold'], ...S.meta.client_status.map(x => [x, 'Clients: ' + x])]),
    fsel('status', 'Status', [['all', 'Any status'], ['open', 'Not done yet'], ['overdue', 'Overdue'], ['done', 'Done']]),
    fdate('from', 'From'), fdate('to', 'To'),
    r.filtered ? el('button', { class: 'btn sm ghost', onclick: () => { sessionStorageSet('rep_f', 'null'); rerender(); } }, 'Clear filters') : null);
  const wrap = el('div', { class: 'report' });
  const chosen = [RF.client && (S.meta.clients.find(c => String(c.id) === RF.client) || {}).name, RF.am && (RF.am === 'none' ? 'no account manager' : 'account manager ' + ((S.meta.users.find(u => String(u.id) === RF.am) || {}).name || '')),
    RF.industry, RF.service, RF.client_status && 'clients ' + RF.client_status, RF.status !== 'all' && ({ open: 'not done yet', overdue: 'overdue', done: 'done' }[RF.status])].filter(Boolean);
  wrap.appendChild(head('Reports', 'Made ' + r.generated + ' - period ' + fmtLong(r.from) + (r.to ? ' to ' + fmtLong(r.to) : ' onwards') + (chosen.length ? ' - filtered: ' + chosen.join(', ') : ''), el('div', { class: 'row no-print' }, sel, el('button', { class: 'btn', onclick: () => window.print() }, icon('print', 's'), 'Print or save as PDF'))));
  wrap.appendChild(filterBar);
  const tile = (n, l, cls) => el('div', { class: 'stat ' + (cls || '') }, el('div', { class: 'n' }, n), el('div', { class: 'l' }, l));
  const sm = r.summary;
  wrap.appendChild(el('div', { class: 'grid g4 mb' }, tile(sm.open, 'Open items'), tile(sm.overdue, 'Overdue now', sm.overdue ? 'bad' : 'good'), tile(sm.on_time_pct === null ? '-' : sm.on_time_pct + '%', 'Finished on time', 'good'), tile(sm.done, 'Finished in period')));
  wrap.appendChild(el('div', { class: 'grid g4 mb' }, tile(sm.clients_active, 'Active clients'), tile(sm.prospects, 'Prospects'), tile(sm.meetings, 'Meetings in period'), tile(sm.posts_done, 'Social posts published')));
  const table = (title, cols, data, csvName, mapper, onRow) => {
    const rowsOut = data.map(mapper);
    return el('div', { class: 'card flush mb' }, el('div', { class: 'card-head', style: 'padding:16px 18px 0' }, el('h3', {}, title),
      el('button', { class: 'btn sm no-print', onclick: () => downloadCsv(csvName, cols, rowsOut) }, icon('download', 's'), 'CSV')),
      el('div', { class: 'scroll-x' }, el('table', { class: 't' }, el('thead', {}, el('tr', {}, cols.map(c => el('th', {}, c)))), el('tbody', {}, rowsOut.length ? rowsOut.map((row, i) => el('tr', { class: onRow ? 'click' : '', onclick: onRow ? () => onRow(data[i]) : null }, row.map(c => el('td', {}, c === null || c === undefined ? '-' : String(c))))) : [el('tr', {}, el('td', { colspan: cols.length, class: 'muted' }, 'No data yet'))]))));
  };
  const max = Math.max(1, ...r.by_month.map(m => m.on_time + m.late + m.open_overdue));
  wrap.appendChild(el('div', { class: 'card mb' }, el('h3', {}, 'Deadlines and tasks by due month'), el('div', { class: 'bars' }, r.by_month.map(m => el('div', { class: 'barcol', title: `${mName(m.month)}: ${m.on_time} on time, ${m.late} late, ${m.open_overdue} still overdue` },
    el('div', { class: 'stack' }, el('i', { class: 'ot', style: `height:${m.on_time / max * 100}%` }), el('i', { class: 'lt', style: `height:${m.late / max * 100}%` }), el('i', { class: 'od', style: `height:${m.open_overdue / max * 100}%` })), el('div', { class: 'tiny muted' }, mName(m.month))))),
    el('div', { class: 'legend2' }, el('span', {}, el('i', { class: 'ot' }), 'On time'), el('span', {}, el('i', { class: 'lt' }), 'Late'), el('span', {}, el('i', { class: 'od' }), 'Still overdue'))));
  wrap.appendChild(table('Team workload', ['Person', 'Clients (account manager)', 'Open', 'Overdue', 'Due next 7 days', 'Finished', 'On time %', 'Meetings'], r.people, 'team-workload.csv', p => [p.name, p.clients, p.open, p.overdue, p.next7, p.done, p.on_time_pct === null ? '-' : p.on_time_pct + '%', p.meetings]));
  wrap.appendChild(table('Clients (' + r.clients.length + ')', ['Client', 'Status', 'Industry', 'Account manager', 'Services', 'Open', 'Overdue', 'Next deadline', 'Finished', 'On time %', 'Meetings', 'Files'], r.clients, 'clients-report.csv',
    c => [c.name.replace(/^SAMPLE - /, ''), cap(c.status), c.industry || '-', c.owner_name || '-', c.services.join('; '), c.open, c.overdue, c.next_due ? fmtDate(c.next_due) + ' ' + c.next_title : '-', c.done, c.on_time_pct === null ? '-' : c.on_time_pct + '%', c.meetings, c.files], c => { location.hash = '#/clients/' + c.id; }));
  wrap.appendChild(table('Deadlines and tasks in this report (' + r.items.length + ')', ['Due', 'What', 'Client', 'Service', 'Assigned to', 'Status'], r.items, 'deadlines-report.csv',
    i => [i.due_date, i.title, i.client_name || '-', i.service || '-', (i.assignees || []).map(a => a.name).join(', ') || '-', i.state], i => { location.hash = '#/deadlines/' + i.id; }));
  wrap.appendChild(table('Service lines', ['Service', 'Open', 'Overdue', 'Finished', 'Finished on time'], r.services, 'service-lines.csv', x => [x.service, x.open, x.overdue, x.done, x.on_time]));
  wrap.appendChild(table('Social media', ['Month', 'Published', 'Planned', 'Facebook', 'Instagram'], r.posts, 'social-media.csv', x => [mName(x.month), x.posted, x.planned, x.Facebook, x.Instagram]));
  return wrap;
};

// ------------------------------------------------------------------ security log and backup (directors)
function deviceName(ua) {
  ua = ua || ''; const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return [br, os].filter(Boolean).join(' on ') || '-';
}
async function loginLogCard() {
  const log = await get('/api/login-log');
  const bad = log.filter(l => !l.result.startsWith('ok')).length;
  return el('div', { class: 'card flush scroll-x' }, el('div', { class: 'note', style: 'margin:12px' }, bad ? `${bad} failed attempt${bad === 1 ? '' : 's'} in the last ${log.length} entries. Look for many failures on one person or from one address.` : 'No failed attempts recorded.'),
    el('table', { class: 't' }, el('thead', {}, el('tr', {}, ['When', 'Person', 'Result', 'Address', 'Device'].map(h => el('th', {}, h)))),
      el('tbody', {}, log.slice(0, 40).map(l => el('tr', {}, el('td', { class: 'small' }, new Date(l.created.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { timeZone: S.meta.timezone, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })),
        el('td', {}, l.name || l.email), el('td', {}, el('span', { class: 'badge ' + (l.result.startsWith('ok') ? 'green' : 'red') }, l.result)), el('td', { class: 'small' }, l.ip), el('td', { class: 'small' }, deviceName(l.agent)))))));
}
function backupCard() {
  return el('div', { class: 'card' }, el('h3', {}, 'Backup'),
    el('p', { class: 'small', style: 'margin-top:0' }, 'One file with all your data and every uploaded document. Render also keeps a daily copy of the disk, but keep your own copy once a month.'),
    el('button', { class: 'btn', onclick: () => formModal({ title: 'Download full backup', submitLabel: 'Download', fields: [{ name: 'password', label: 'Your password', type: 'password', required: true }],
      extra: () => el('p', { class: 'small muted' }, 'The backup contains client data. Save it somewhere private.'),
      onSubmit: async v => { const r = await post('/api/backup/prepare', { password: v.password }); const a = el('a', { href: r.url }); document.body.appendChild(a); a.click(); a.remove(); toast('Your backup is downloading'); } }) }, icon('download', 's'), 'Download full backup'));
}

// ------------------------------------------------------------------ start
async function start() {
  if (/^#\/(reset|unsubscribe)\//.test(location.hash)) { await route(); setTimeout(hideSplash, 600); return; }
  try {
    const me = await get('/api/me');
    S.user = me;
    if (!me.must_change && !me.needs_2fa && me.role !== 'client') await loadMeta();
    else if (me.role === 'client') { const t = await get('/api/portal'); S.today = t.today; S.meta = { timezone: 'America/Paramaribo' }; }
    await route();
    setTimeout(maybeOfferInstall, 2500);
  } catch (e) { renderLogin(); }
  setTimeout(hideSplash, 900);
}
start();
// refresh alerts count and the visible page every few minutes while the tab is open
setInterval(() => { if (S.user && !S.user.must_change && !S.user.needs_2fa && S.user.role !== 'client' && !document.querySelector('.backdrop') && !document.hidden) refreshUnread(); }, 120000);
})();
