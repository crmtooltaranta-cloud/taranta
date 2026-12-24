/* One admin panel for every module: logins, feature access and all module screens. */
(function () {
'use strict';
var me = TarantaAuth.session();
if (!me || me.type !== 'admin') return;
var F = TarantaFeatures;
var $ = function (s) { return document.querySelector(s); };
var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var btn = function (act, label, cls, id) { return '<button type="button" class="btn ' + (cls || '') + '" data-act="' + act + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + '>' + label + '</button>'; };
var head = function (title, sub, right) { return '<div class="page-head"><div><h1>' + esc(title) + '</h1><div class="muted">' + esc(sub || '') + '</div></div><div class="grow"></div>' + (right || '') + '</div>'; };
function toast(msg) { var t = $('#toast'); t.textContent = msg; t.className = 'show'; clearTimeout(toast.t); toast.t = setTimeout(function () { t.className = ''; }, 3500); }
var accounts = function (type) { return TarantaAuth.list().filter(function (u) { return u.type === type; }); };
var find = function (id) { return TarantaAuth.list().filter(function (u) { return u.id === id; })[0]; };
var label = { client: 'Company', employee: 'Employee' };

/* ---------- menu: accounts first, then every screen of every module ---------- */
var page = function (module, path, name, icon) { return { href: '#open/' + module + '/' + path, name: name, icon: icon || '•' }; };
var tool = function (module) { return function (f) { return page(module, f[0], f[1]); }; };
var MENU = [
  { title: 'Overview', items: [{ href: '#dashboard', name: 'Dashboard', icon: '🏠' }] },
  { title: 'Logins & access', items: [{ href: '#companies', name: 'Companies', icon: '🏢' }, { href: '#employees', name: 'Employees', icon: '👥' }] },
  { title: 'HRMS', items: [['dashboard', 'HR overview', '📊'], ['employees', 'Employee records', '📇'], ['attendance', 'Attendance', '🕒'], ['regularisation', 'Leave & requests', '📝'], ['payroll', 'Payroll', '💰'], ['salary', 'Salary method', '💵'], ['performance', 'Performance', '🎯'], ['expenses', 'Expenses', '🧾'], ['recruitment', 'Recruitment', '🧲'], ['onboarding', 'On/Offboarding', '🚪'], ['learning', 'Learning', '🎓'], ['announcements', 'Announcements', '📢'], ['helpdesk', 'Helpdesk', '🎧'], ['assets', 'Assets', '💻'], ['location', 'Office location', '📍'], ['settings', 'HR settings', '⚙️']]
    .map(function (p) { return page('hrms', p[0], p[1], p[2]); }).concat([page('hrtool', 'mybonus', 'Targets & Bonus', '🏆'), page('hrtool', 'policies', 'Policy Library', '📚'), page('hrtool', 'salary', 'Salary Calculator', '🧮')]) },
  { title: 'CRM', items: F.catalog('employee').crm.map(tool('crm')) },
  { title: 'ATS + AI', items: F.catalog('employee').ats.map(tool('ats')) }
];

/* ---------- pages ---------- */
function accessSummary(u) {
  return ['hrms', 'crm', 'ats'].filter(function (m) { return u.modules.indexOf(m) > -1; }).map(function (m) {
    var all = F.catalog(u.type)[m], n = all.filter(function (f) { return F.has(u, m, f[0]); }).length;
    return '<span class="badge wfh">' + F.names[m] + ' ' + n + '/' + all.length + '</span>';
  }).join(' ');
}
var search = '';
function accountPage(type) {
  var company = type === 'client', q = search.toLowerCase();
  var rows = accounts(type).filter(function (u) { return !q || (u.name + ' ' + u.id + ' ' + (u.contact || '') + ' ' + (u.email || '')).toLowerCase().indexOf(q) > -1; });
  return head(company ? 'Companies' : 'Employees', company ? 'Client companies and their login IDs' : 'Your team and their login IDs', btn('add', company ? '+ New company login' : '+ New employee login', 'primary', type)) +
    '<div class="card"><div class="toolbar"><input id="search" placeholder="Search name or login ID…" value="' + esc(search) + '" aria-label="Search"></div>' +
    (rows.length ? '<div class="scroll"><table><thead><tr><th>' + (company ? 'Company' : 'Employee') + '</th><th>Login ID</th><th>Access</th><th>Status</th><th></th></tr></thead><tbody>' + rows.map(function (u) {
      return '<tr><td><b>' + esc(u.name) + '</b><br><small class="muted">' + esc([u.contact, u.email, u.phone].filter(Boolean).join(' · ')) + '</small></td><td>' + esc(u.id) + '</td><td>' + accessSummary(u) + '</td><td>' + (u.blocked ? '<span class="badge rejected">Blocked</span>' : '<span class="badge present">Active</span>') + '</td><td>' +
        btn('access', 'Features', 'sm ok', u.id) + ' ' + btn('edit', 'Edit', 'sm', u.id) + ' ' + btn('block', u.blocked ? 'Unblock' : 'Block', 'sm', u.id) + ' ' + btn('remove', 'Remove', 'sm', u.id) + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="muted">No logins found.</p>') + '</div>';
}
function dashboard() {
  var co = accounts('client'), em = accounts('employee'), blocked = co.concat(em).filter(function (u) { return u.blocked; }).length;
  var stat = function (n, l, href) { return '<a class="stat" href="' + href + '"><div class="n">' + n + '</div><div class="l">' + l + '</div></a>'; };
  var hr = {}; try { hr = JSON.parse(localStorage.getItem('taranta-hr')) || {}; } catch (e) {}
  var pending = ['leaves', 'requests', 'expenses'].reduce(function (a, k) { return a + (hr[k] || []).filter(function (x) { return x.status === 'pending'; }).length; }, 0);
  var I = window.AdminInsights;
  return head('Dashboard', 'Performance, clients and team at a glance') + '<div class="grid g4">' + stat(co.length, 'Company logins', '#companies') + stat(em.length, 'Employee logins', '#employees') + stat(pending, 'Requests waiting', '#open/hrms/regularisation') + stat(blocked, 'Blocked logins', '#companies') + '</div>' + I.charts(em) +
    '<div class="grid g3">' + [['HRMS', 'Attendance, leave, payroll and employee records', '#open/hrms/dashboard'], ['CRM', 'Clients, pipeline, invoices and finance', '#open/crm/bddash'], ['ATS + AI', 'Jobs, CVs, matching and candidate pipeline', '#open/ats/jobs']].map(function (m) {
      return '<div class="card"><h2>' + m[0] + '</h2><p class="muted" style="margin-bottom:12px">' + m[1] + '</p><a class="btn primary" href="' + m[2] + '">Open</a></div>';
    }).join('') + '</div>';
}
function frameSrc(module, path) {
  if (module === 'hrms') return 'hrms.html?embed=1#/' + path;
  if (module === 'hrtool') return 'app.html?embed=1#hrms/' + path;
  return 'app.html?embed=1#' + module + '/' + path;
}
function route() {
  var hash = location.hash || '#dashboard', parts = hash.slice(1).split('/');
  var framed = parts[0] === 'open' && /^(hrms|hrtool|crm|ats)$/.test(parts[1]) && /^[a-z]+$/.test(parts[2] || '');
  var current = null;
  $('#nav').innerHTML = MENU.map(function (g) {
    return '<div class="sec">' + g.title + '</div>' + g.items.map(function (i) {
      if (i.href === hash) current = i;
      return '<a href="' + i.href + '" class="' + (i.href === hash ? 'active' : '') + '"><span>' + i.icon + '</span>' + esc(i.name) + '</a>';
    }).join('');
  }).join('');
  var side = $('#sidebar'), active = side.querySelector('a.active');
  if (active) side.scrollTop = Math.max(0, active.offsetTop - side.clientHeight / 2);
  $('#title').textContent = current ? current.name : 'Admin Panel';
  document.body.classList.toggle('framed', framed);
  if (framed) {
    // a fresh frame each time, so the screen always shows the latest saved data
    $('#main').innerHTML = '<iframe title="' + esc(current ? current.name : 'Module') + '" src="' + frameSrc(parts[1], parts[2]) + '"></iframe>';
  } else $('#main').innerHTML = parts[0] === 'companies' ? accountPage('client') : parts[0] === 'employees' ? accountPage('employee') : dashboard();
}

/* ---------- notification bell ---------- */
var noteTab = 'all';
var allNotes = function () { return window.AdminInsights.notifications(TarantaAuth.list()); };
function badgeCount() {
  var n = window.AdminInsights.unread(allNotes()), el = $('#count');
  el.textContent = n > 99 ? '99+' : n; el.hidden = !n;
}
function drawNotes(before) {
  var list = allNotes(), shown = list.filter(function (n) { return noteTab === 'all' || n.kind === noteTab; });
  var tabs = [['all', 'All'], ['request', 'Requests'], ['message', 'Messages'], ['alert', 'Alerts']].map(function (t) {
    var n = t[0] === 'all' ? list.length : list.filter(function (x) { return x.kind === t[0]; }).length;
    return '<button type="button" data-act="noteTab" data-id="' + t[0] + '" class="' + (noteTab === t[0] ? 'on' : '') + '">' + t[1] + ' ' + n + '</button>';
  }).join('');
  $('#notes').innerHTML = '<div class="row"><h2>Notifications</h2>' + btn('bell', 'Close', 'sm') + '</div><div class="tabs">' + tabs + '</div>' + (shown.map(function (n) {
    return '<a class="note' + (before.indexOf(n.id) < 0 ? ' new' : '') + '" href="' + n.href + '"><span>' + n.icon + '</span><div><b>' + esc(n.title) + '</b><small>' + esc(n.text) + (n.when ? ' · ' + esc(n.when) : '') + '</small></div></a>';
  }).join('') || '<p class="muted">Nothing here.</p>');
}
var readBefore = [];
function showNotes(open) {
  $('#notes').hidden = !open;
  document.querySelector('.bell').setAttribute('aria-expanded', open);
  if (!open) return;
  readBefore = window.AdminInsights.seen();
  window.AdminInsights.refresh(function () {
    if ($('#notes').hidden) return;
    drawNotes(readBefore); window.AdminInsights.markRead(allNotes()); badgeCount();
  });
}
// recount, and redraw the dashboard charts, from the latest saved data
function update() {
  window.AdminInsights.refresh(function () {
    badgeCount();
    if ((location.hash || '#dashboard') === '#dashboard') route(true);
  });
}

/* ---------- dialogs ---------- */
var close = function () { $('#modal').innerHTML = ''; };
function dialog(title, body, onSave, wide, saveText) {
  $('#modal').innerHTML = '<div class="overlay"><div class="dialog' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true"><h2>' + esc(title) + '</h2><form id="dlg" novalidate>' + body +
    '<div class="err" id="dlgErr" role="alert"></div><div class="actions">' + btn('close', 'Cancel') + '<button class="btn primary">' + (saveText || 'Save') + '</button></div></form></div></div>';
  $('#dlg').addEventListener('submit', function (e) {
    e.preventDefault();
    var problem = onSave(e.target);
    if (problem) { $('#dlgErr').textContent = problem; return; }
    close(); route();
  });
}
var input = function (name, text, value, type, full) { return '<label class="' + (full ? 'full' : '') + '">' + text + '<input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value || '') + '" autocomplete="' + (type === 'password' ? 'new-password' : 'off') + '"></label>'; };
function detailFields(type, u) {
  var company = type === 'client';
  return input('name', company ? 'Company name' : 'Employee name', u.name) + (company ? input('contact', 'Contact person', u.contact) : '') + input('email', 'Email', u.email, 'email') + input('phone', 'Phone', u.phone, 'tel');
}
function featureBoxes(user) {
  var catalog = F.catalog(user.type);
  return ['hrms', 'crm', 'ats'].map(function (m) {
    return '<fieldset class="access" data-module="' + m + '"><legend>' + F.names[m] + '</legend><label class="check all"><input type="checkbox" data-all="' + m + '"> All ' + F.names[m] + ' features</label><div class="ticks">' +
      catalog[m].map(function (f) { return '<label class="check"><input type="checkbox" data-feature="' + m + ':' + f[0] + '"' + (F.has(user, m, f[0]) ? ' checked' : '') + '> ' + esc(f[1]) + '</label>'; }).join('') + '</div></fieldset>';
  }).join('');
}
function syncAll() {
  document.querySelectorAll('.access').forEach(function (set) {
    var boxes = set.querySelectorAll('[data-feature]'), on = set.querySelectorAll('[data-feature]:checked').length, all = set.querySelector('[data-all]');
    all.checked = on === boxes.length; all.indeterminate = on > 0 && on < boxes.length;
  });
}
var ticked = function (form) { return Array.prototype.map.call(form.querySelectorAll('[data-feature]:checked'), function (b) { return b.dataset.feature; }); };
var values = function (form, names) { var v = {}; names.forEach(function (n) { if (form.elements[n]) v[n] = form.elements[n].value.trim(); }); return v; };
var DETAILS = ['name', 'contact', 'email', 'phone', 'id', 'password'];

var A = {
  bell: function () { showNotes($('#notes').hidden); },
  noteTab: function (id) { noteTab = id; drawNotes(readBefore); },
  exportClients: function () { window.AdminInsights.exportClients(); },
  menu: function () { document.body.classList.toggle('menu'); },
  close: close,
  logout: function () { TarantaAuth.logout(); location.replace('login.html'); },
  add: function (type) {
    var blank = { type: type, modules: type === 'client' ? ['crm'] : ['hrms', 'ats'] };
    dialog('New ' + label[type].toLowerCase() + ' login', '<div class="formgrid">' + detailFields(type, {}) + input('id', 'Login ID', '') + input('password', 'Password (8 or more characters)', '') + '</div><h3 style="margin:8px 0">What can this login open?</h3>' + featureBoxes(blank), function (form) {
      var v = values(form, DETAILS); v.type = type; v.features = ticked(form);
      if (!v.features.length) return 'Tick at least one feature.';
      var problem = TarantaAuth.add(v); if (problem) return problem;
      toast('Login created. Share the login ID and password with them.');
    }, true, 'Create login');
    syncAll();
  },
  access: function (id) {
    var u = find(id);
    dialog('Features for ' + u.name, featureBoxes(u), function (form) { return TarantaAuth.setAccess(id, ticked(form)) || void toast('Access saved.'); }, true);
    syncAll();
  },
  edit: function (id) {
    var u = find(id);
    dialog('Edit ' + u.name, '<div class="formgrid">' + detailFields(u.type, u) + input('password', 'New password (leave empty to keep)', '') + '</div>', function (form) {
      var v = values(form, DETAILS); if (!v.password) delete v.password;
      return TarantaAuth.update(id, v) || void toast('Saved.');
    });
  },
  block: function (id) { var u = find(id); TarantaAuth.update(id, { blocked: !u.blocked }); route(); toast(u.blocked ? 'Login unblocked.' : 'Login blocked.'); },
  remove: function (id) {
    var u = find(id);
    dialog('Remove ' + u.name + '?', '<p class="muted">The login "' + esc(u.id) + '" will stop working. This cannot be undone. To stop access for a while, use Block.</p>', function () { TarantaAuth.remove(id); toast('Login removed.'); }, false, 'Remove login');
  },
  password: function () {
    dialog('Change admin password', input('current', 'Current password', '', 'password') + input('next', 'New password (8 or more characters)', '', 'password'), function (form) {
      return TarantaAuth.changePassword(form.elements.current.value, form.elements.next.value) || void toast('Password changed.');
    });
  }
};
document.addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b && A[b.dataset.act]) A[b.dataset.act](b.dataset.id); });
document.addEventListener('change', function (e) {
  var all = e.target.dataset.all;
  if (all) e.target.closest('.access').querySelectorAll('[data-feature]').forEach(function (b) { b.checked = e.target.checked; });
  if (all || e.target.dataset.feature) syncAll();
});
document.addEventListener('input', function (e) {
  if (e.target.id !== 'search') return;
  search = e.target.value; route();
  var s = $('#search'); s.focus(); s.setSelectionRange(search.length, search.length);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); showNotes(false); } });
window.addEventListener('hashchange', function () { search = ''; document.body.classList.remove('menu'); close(); showNotes(false); route(); if ((location.hash || '#dashboard') === '#dashboard') update(); else badgeCount(); });
// another tab (an employee or a company) saved something
window.addEventListener('storage', function () { badgeCount(); });
setInterval(function () { if (!document.hidden) badgeCount(); }, 15000);
window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
route();
update();
})();
