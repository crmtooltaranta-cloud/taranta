/* Admin dashboard charts, client reports and the notification centre.
   Everything is counted from the data saved in this browser; nothing is estimated. */
(function () {
'use strict';
var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var pad = function (n) { return String(n).padStart(2, '0'); };
var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
var inr = function (n) { return '₹' + Math.round(n || 0).toLocaleString('en-IN'); };
var read = function (k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
var SOFT = 'taranta-user-v1', HR = 'taranta-hr', SEEN = 'taranta-seen';
var alertList = [];

// open the software once, out of sight, so its own reminder rules run on the latest data
function refresh(done) {
  var f = document.createElement('iframe'); f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.src = 'app.html?embed=1#crm';
  f.onload = function () { try { alertList = f.contentWindow.alerts(); } catch (e) { alertList = []; } f.remove(); done(); };
  document.body.appendChild(f);
}

/* ---------- numbers ---------- */
function invoices(db) {
  return (db.invoicegen || []).map(function (r) { return { client: r[0], cand: r[1], date: r[2], amount: +r[3] || 0, status: r[5] }; })
    .concat((db.invx || []).map(function (i) { return { client: i.client, cand: i.cand, date: i.joinDate, amount: (+i.fee || 0) * (1 + (+i.gst || 0) / 100), status: i.status }; }));
}
var billed = function (i) { return i.status === 'Sent' || i.status === 'Paid'; };
function lastMonths(n) {
  var out = [], d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - n + 1);
  for (var i = 0; i < n; i++) { out.push({ key: ymd(d).slice(0, 7), label: d.toLocaleDateString('en-IN', { month: 'short' }) }); d.setMonth(d.getMonth() + 1); }
  return out;
}
function clientReport() {
  var db = read(SOFT), rows = {};
  var row = function (name) { return rows[name] || (rows[name] = { name: name, jobs: 0, positions: 0, candidates: 0, joined: 0, billed: 0, paid: 0 }); };
  (db.clients || []).forEach(function (c) { row(c[0]); });
  (db.jobs || []).forEach(function (j) { if (j[8] !== 'Closed') { var r = row(j[1]); r.jobs++; r.positions += +j[2] || 0; } });
  (db.apps || []).forEach(function (a) { var r = row(a.client); r.candidates++; if (a.stage === 'Joined') r.joined++; });
  invoices(db).forEach(function (i) { if (billed(i)) { var r = row(i.client); r.billed += i.amount; if (i.status === 'Paid') r.paid += i.amount; } });
  return Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return b.billed - a.billed || b.candidates - a.candidates; });
}

/* ---------- charts: one series each, in gold, value written on the mark ---------- */
function columns(items, format) {
  var max = Math.max.apply(null, items.map(function (i) { return i.value; }).concat(1));
  return '<div class="cols">' + items.map(function (i) {
    var f = format || String;
    return '<div class="col" title="' + esc(i.label + ': ' + f(i.value)) + '"><div class="plot"><span>' + (i.value ? esc(f(i.value)) : '0') + '</span><i style="height:' + (i.value / max * 100) + '%"></i></div><small>' + esc(i.label) + '</small></div>';
  }).join('') + '</div>';
}
function bars(items, empty) {
  if (!items.length) return '<p class="muted">' + (empty || 'No data yet.') + '</p>';
  var max = Math.max.apply(null, items.map(function (i) { return i.value; }).concat(1));
  return '<div class="hbars">' + items.map(function (i) {
    return '<div class="hbar" title="' + esc(i.label + ': ' + (i.text || i.value)) + '"><span>' + esc(i.label) + '</span><div><i style="width:' + (i.value / max * 100) + '%"></i></div><b>' + esc(i.text || i.value) + '</b></div>';
  }).join('') + '</div>';
}
var card = function (title, sub, body) { return '<div class="card"><h2>' + title + '</h2><p class="muted" style="margin:-6px 0 12px">' + sub + '</p>' + body + '</div>'; };

function growth() {
  var db = read(SOFT), months = lastMonths(6), inv = invoices(db).filter(billed);
  var money = months.map(function (m) { return { label: m.label, value: inv.filter(function (i) { return String(i.date).slice(0, 7) === m.key; }).reduce(function (a, i) { return a + i.amount; }, 0) }; });
  var cands = months.map(function (m) { return { label: m.label, value: (db.apps || []).filter(function (a) { return ymd(new Date(a.created)).slice(0, 7) === m.key; }).length }; });
  return '<div class="grid g2">' + card('📈 Billing growth', 'Invoices sent or paid, by joining month · last 6 months', columns(money, inr)) +
    card('🌱 Candidate growth', 'New candidates added to the pipeline · last 6 months', columns(cands)) + '</div>';
}
function performance() {
  var db = read(SOFT), apps = db.apps || [], stages = {}, people = {};
  apps.forEach(function (a) { stages[a.stage] = (stages[a.stage] || 0) + 1; var p = people[a.recruiter || 'Not assigned'] || (people[a.recruiter || 'Not assigned'] = { n: 0, j: 0 }); p.n++; if (a.stage === 'Joined') p.j++; });
  return '<div class="grid g2">' + card('🎯 Pipeline performance', 'Candidates at each stage today', bars(Object.keys(stages).map(function (s) { return { label: s, value: stages[s] }; }), 'No candidates yet.')) +
    card('🏆 Recruiter performance', 'Candidates handled, with joinings', bars(Object.keys(people).map(function (n) { return { label: n, value: people[n].n, text: people[n].n + ' · ' + people[n].j + ' joined' }; }), 'No candidates yet.')) + '</div>';
}
function clients() {
  var rows = clientReport();
  var table = rows.length ? '<div class="scroll"><table><thead><tr><th>Client</th><th>Open jobs</th><th>Positions</th><th>Candidates</th><th>Joined</th><th class="right">Billed</th><th class="right">Received</th><th class="right">Outstanding</th></tr></thead><tbody>' +
    rows.map(function (r) { return '<tr><td><b>' + esc(r.name) + '</b></td><td>' + r.jobs + '</td><td>' + r.positions + '</td><td>' + r.candidates + '</td><td>' + r.joined + '</td><td class="right">' + inr(r.billed) + '</td><td class="right">' + inr(r.paid) + '</td><td class="right">' + inr(r.billed - r.paid) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">No clients yet.</p>';
  return '<div class="card"><div class="row"><h2>🏢 Client reports</h2><button type="button" class="btn sm" data-act="exportClients">Export CSV</button></div>' +
    bars(rows.filter(function (r) { return r.billed; }).slice(0, 6).map(function (r) { return { label: r.name, value: r.billed, text: inr(r.billed) }; }), 'No billing yet.') + '<div style="height:14px"></div>' + table + '</div>';
}
function employees(accounts) {
  var hr = read(HR), ids = accounts.map(function (u) { return u.id; }), today = ymd(new Date());
  var att = hr.att || {}, punched = function (id, d) { var r = (att[id] || {})[d]; return r && ((r.sessions || []).length || r.mark && r.mark !== 'absent') ? r : null; };
  var onLeave = function (id) { return (hr.leaves || []).some(function (l) { return l.emp === id && l.status === 'approved' && l.from <= today && l.to >= today; }); };
  var now = { 'In office': 0, 'Work from home': 0, 'On leave': 0, 'Not punched in': 0 };
  ids.forEach(function (id) {
    var r = punched(id, today);
    if (r) now[(r.mark === 'wfh' || r.sessions && r.sessions[0] && r.sessions[0].mode === 'wfh') ? 'Work from home' : 'In office']++;
    else now[onLeave(id) ? 'On leave' : 'Not punched in']++;
  });
  var week = [];
  for (var i = 6; i >= 0; i--) {
    var d = new Date(); d.setDate(d.getDate() - i);
    week.push({ label: d.toLocaleDateString('en-IN', { weekday: 'short' }) + ' ' + d.getDate(), value: ids.filter(function (id) { return punched(id, ymd(d)); }).length });
  }
  var dept = {};
  ids.forEach(function (id) { var x = ((hr.emp || {})[id] || {}).dept || 'No department'; dept[x] = (dept[x] || 0) + 1; });
  return '<div class="grid g3">' + card('👥 Employees today', ids.length + ' employee logins', bars(Object.keys(now).map(function (k) { return { label: k, value: now[k] }; }))) +
    card('🕒 Attendance', 'Employees present, last 7 days', columns(week)) +
    card('🗂️ By department', 'Set in Employee records', bars(Object.keys(dept).map(function (k) { return { label: k, value: dept[k] }; }), 'No employees yet.')) + '</div>';
}
function exportClients() {
  var clean = function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  var rows = [['Client', 'Open jobs', 'Positions', 'Candidates', 'Joined', 'Billed', 'Received', 'Outstanding']].concat(clientReport().map(function (r) { return [r.name, r.jobs, r.positions, r.candidates, r.joined, Math.round(r.billed), Math.round(r.paid), Math.round(r.billed - r.paid)]; }));
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(function (r) { return r.map(clean).join(','); }).join('\n')], { type: 'text/csv' })); a.download = 'client-report-' + ymd(new Date()) + '.csv'; a.click();
}

/* ---------- notifications ---------- */
function notifications(accounts) {
  var db = read(SOFT), hr = read(HR), list = [];
  var name = function (id) { var u = accounts.filter(function (a) { return a.id === id; })[0]; return u ? u.name : id; };
  var add = function (kind, icon, title, text, when, href) { list.push({ kind: kind, icon: icon, title: title, text: text, when: when || '', href: href, id: [kind, title, text, when].join('|') }); };
  (hr.leaves || []).forEach(function (l) { if (l.status === 'pending') add('request', '🌴', name(l.emp) + ' applied for ' + l.type, l.from + ' to ' + l.to + ' · ' + l.reason, '', '#open/hrms/regularisation'); });
  var what = { punch: 'Missed punch correction', visit: 'Site visit approval', resignation: 'Resignation', transfer: 'Transfer request', worktype: 'Work type change' };
  (hr.requests || []).forEach(function (r) { if (r.status === 'pending') add('request', '📝', name(r.emp) + ': ' + (what[r.type] || r.type), (r.date ? r.date + ' · ' : '') + r.reason, '', '#open/hrms/regularisation'); });
  (hr.expenses || []).forEach(function (x) { if (x.status === 'pending') add('request', '🧾', name(x.emp) + ' claimed ' + inr(x.amount), x.category + ' · ' + x.desc, x.date, '#open/hrms/expenses'); });
  (hr.tickets || []).forEach(function (t) { if (t.status === 'open') add('message', '🎧', name(t.emp) + ': ' + t.subject, t.desc, t.date, '#open/hrms/helpdesk'); });
  alertList.forEach(function (a) { add('alert', '⚠️', a[0], a[1], '', '#open/crm/alerts'); });
  (db.notes || []).slice(0, 30).forEach(function (n) { add('alert', '🔔', 'For ' + n.to, n.text, n.at, '#open/crm/alerts'); });
  (db.msgs || []).slice(0, 30).forEach(function (m) { add('message', '✉️', m.channel + ' to ' + m.to, m.text, m.at, '#open/crm/alerts'); });
  return list;
}
var seen = function () { try { return JSON.parse(localStorage.getItem(SEEN)) || []; } catch (e) { return []; } };
// pending requests stay counted until they are decided; the rest until they have been read
function unread(list) { var s = seen(); return list.filter(function (n) { return n.kind === 'request' || s.indexOf(n.id) < 0; }).length; }
function markRead(list) { localStorage.setItem(SEEN, JSON.stringify(list.map(function (n) { return n.id; }))); }

window.AdminInsights = {
  refresh: refresh,
  charts: function (accounts) { return growth() + performance() + employees(accounts) + clients(); },
  exportClients: exportClients,
  notifications: notifications, unread: unread, markRead: markRead, seen: seen
};
})();
