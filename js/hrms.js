/* Taranta HR portal. Demo version: everything is saved in this browser only. */
(function () {
'use strict';
var me = TarantaAuth.session();
if (!me || me.type === 'client') return;
var admin = me.type === 'admin';
var STORE = 'taranta-hr';

/* ---------- small helpers ---------- */
var $ = function (s) { return document.querySelector(s); };
var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var pad = function (n) { return String(n).padStart(2, '0'); };
var ymd = function (d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
var dt = function (s) { return new Date(s + 'T00:00:00'); };
var fd = function (s) { return s ? dt(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'; };
var monthName = function (m) { return dt(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }); };
var hm = function (ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
var hms = function (s) { s = Math.floor(s); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); };
var inr = function (n) { return '₹' + Math.round(n || 0).toLocaleString('en-IN'); };
var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
var badge = function (s, label) { return '<span class="badge ' + esc(s) + '">' + esc(label || s) + '</span>'; };
var bar = function (p) { return '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, p)) + '%"></i></div>'; };
var stat = function (n, l) { return '<div class="stat"><div class="n">' + n + '</div><div class="l">' + l + '</div></div>'; };
var btn = function (act, label, cls, id, v) { return '<button type="button" class="btn ' + (cls || '') + '" data-act="' + act + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + (v != null ? ' data-v="' + esc(v) + '"' : '') + '>' + label + '</button>'; };
var table = function (cols, rows, empty) {
  if (!rows.length) return '<p class="muted">' + (empty || 'Nothing here yet.') + '</p>';
  return '<div class="scroll"><table><thead><tr>' + cols.map(function (c) { return '<th>' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function (r) { return '<tr>' + cols.map(function (c) { return '<td>' + c[1](r) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
};
var head = function (title, sub, right) { return '<div class="page-head"><div><h1>' + esc(title) + '</h1><div class="muted">' + esc(sub || '') + '</div></div><div class="grow"></div>' + (right || '') + '</div>'; };
function toast(msg) { var t = $('#toast'); t.textContent = msg; t.className = 'show'; clearTimeout(toast.t); toast.t = setTimeout(function () { t.className = ''; }, 3500); }

/* ---------- data ---------- */
function seed() {
  var y = new Date().getFullYear(), hol = [];
  [['01-26', 'Republic Day'], ['08-15', 'Independence Day'], ['10-02', 'Gandhi Jayanti'], ['12-25', 'Christmas']].forEach(function (h) {
    [y, y + 1].forEach(function (yr) { hol.push({ date: yr + '-' + h[0], name: h[1] }); });
  });
  return {
    rules: { start: '10:00', office: 9, full: 8, half: 4, grace: 15, allowance: 3, salaryDay: 7 },
    weekend: [0, 6], geo: null, holidays: hol,
    leaveTypes: [['Casual Leave', 12], ['Privilege Leave', 15], ['Sick Leave', 8], ['Work From Home', 0]],
    announcements: [{ id: 'a1', title: 'Welcome to the Taranta HR portal', body: 'Punch in when you start work and punch out when you finish.', date: ymd(), author: 'Administrator' }],
    courses: [{ id: 'c1', title: 'Information security basics', desc: 'Keep candidate and client data safe.', hours: '1 hour', mandatory: true },
              { id: 'c2', title: 'Recruitment communication', desc: 'Calls, emails and interview follow-ups.', hours: '2 hours', mandatory: false }],
    departments: ['Recruitment', 'Business Development', 'HR', 'Operations'], emp: {}, jobs: [], cands: [], tasks: [], salaryLog: [], assets: [], leaves: [], requests: [], expenses: [], tickets: [], goals: [], reviews: [], slips: [], att: {}, progress: {}, profile: {}, docs: {}, ctc: {}
  };
}
var db;
function load() { try { db = JSON.parse(localStorage.getItem(STORE)); } catch (e) { db = null; } db = db && db.rules ? Object.assign(seed(), db) : seed(); }
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(db)); return true; }
  catch (e) { load(); toast('This browser is out of storage space. Remove a large document and try again.'); return false; }
}
load();
var people = admin ? TarantaAuth.list().filter(function (u) { return u.type === 'employee'; }) : [{ id: me.id, name: me.name }];
var nameOf = function (id) { var p = people.filter(function (x) { return x.id === id; })[0]; return p ? p.name : (db.emp[id] || {}).name || id; };
var mine = function (list) { return list.filter(function (x) { return x.emp === me.id; }); };

/* ---------- attendance rules ---------- */
var isOff = function (ds) { return db.weekend.indexOf(dt(ds).getDay()) > -1; };
var holiday = function (ds) { return db.holidays.filter(function (h) { return h.date === ds; })[0]; };
var leaveOn = function (emp, ds) { return db.leaves.filter(function (l) { return l.emp === emp && l.status === 'approved' && l.type !== 'Work From Home' && l.from <= ds && l.to >= ds; })[0]; };
var workedSecs = function (rec, ds) {
  return (rec && rec.sessions || []).reduce(function (t, s) { var out = s.out || (ds === ymd() ? Date.now() : s.in); return t + Math.max(0, out - s.in) / 1000; }, 0);
};
var minutes = function (t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; };

// every day of a month with its status; allowances are used up in date order
function monthDays(emp, month) {
  var R = db.rules, y = +month.slice(0, 4), m = +month.slice(5), n = new Date(y, m, 0).getDate();
  var records = db.att[emp] || {}, first = Object.keys(records).sort()[0], today = ymd();
  var used = { short: 0, late: 0 }, out = [];
  for (var d = 1; d <= n; d++) {
    var ds = month + '-' + pad(d), rec = records[ds], day = { date: ds, rec: rec, secs: workedSecs(rec, ds), status: null, late: false, reason: '' };
    var ses = rec && rec.sessions || [];
    day.open = ses.some(function (s) { return !s.out; });
    if (rec && rec.mark) { day.status = rec.mark; day.reason = rec.note || 'Set by admin'; }
    else if (ses.length) {
      var hours = day.secs / 3600, lateBy = minutes(hm(ses[0].in)) - minutes(R.start), mode = ses[0].mode === 'wfh' ? 'wfh' : 'present';
      var working = !isOff(ds) && !holiday(ds);
      day.late = working && lateBy > 0;
      if (ds === today && day.open) { day.status = 'working'; }
      else if (day.open) { day.status = 'half'; day.reason = 'Forgot to punch out'; }
      else if (ds === today && hours < R.half) { day.status = 'short'; day.reason = 'Punch in again to add more hours'; }
      else if (hours < R.half) { day.status = 'absent'; day.reason = 'Under ' + R.half + ' hours'; }
      else if (hours < R.full) { day.status = 'half'; }
      else {
        day.status = mode;
        if (hours < R.office && working && ++used.short > R.allowance) { day.status = 'half'; day.reason = 'Short-day allowance used up'; }
      }
      if (day.late) {
        if (lateBy > R.grace) { if (day.status !== 'working' && day.status !== 'absent') day.status = 'half'; day.reason = 'Late by more than ' + R.grace + ' minutes'; }
        else if (++used.late > R.allowance) { if (day.status !== 'working' && day.status !== 'absent') day.status = 'half'; day.reason = 'Late allowance used up'; }
      }
    } else if (first && ds >= first && ds < today && !isOff(ds) && !holiday(ds) && !leaveOn(emp, ds)) { day.status = 'absent'; }
    out.push(day);
  }
  out.used = used;
  return out;
}
var LABEL = { present: 'Present', wfh: 'Work from home', half: 'Half day', absent: 'Absent', working: 'Working now', short: 'Punched out' };
var badgeClass = { working: 'wfh', short: 'pending' };
var dayBadge = function (s) { return badge(badgeClass[s] || s, LABEL[s]); };
function summary(emp, month) {
  var days = monthDays(emp, month), s = { present: 0, wfh: 0, half: 0, absent: 0, hours: 0 };
  days.forEach(function (d) { if (s[d.status] != null) s[d.status]++; s.hours += d.secs / 3600; });
  s.hours = Math.round(s.hours * 10) / 10;
  return s;
}
function balances(emp) {
  var year = String(new Date().getFullYear());
  return db.leaveTypes.filter(function (t) { return t[1]; }).map(function (t) {
    var taken = db.leaves.filter(function (l) { return l.emp === emp && l.type === t[0] && l.status === 'approved' && l.from.slice(0, 4) === year; }).reduce(function (a, l) { return a + l.days; }, 0);
    return { name: t[0], total: t[1], left: t[1] - taken };
  });
}

/* ---------- forms ---------- */
var closeModal = function () { $('#modal').innerHTML = ''; };
function modal(html) { $('#modal').innerHTML = '<div class="overlay"><div class="dialog" role="dialog" aria-modal="true">' + html + '</div></div>'; }
function form(title, fields, onSubmit, intro) {
  modal('<h2>' + esc(title) + '</h2>' + (intro ? '<p class="muted" style="margin-bottom:12px">' + esc(intro) + '</p>' : '') + '<form id="dlg" class="formgrid" novalidate>' + fields.map(function (f) {
    var a = 'name="' + f.name + '"', v = f.value == null ? '' : f.value, input;
    if (f.type === 'select') input = '<select ' + a + '>' + f.options.map(function (o) { o = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    else if (f.type === 'textarea') input = '<textarea rows="3" ' + a + '>' + esc(v) + '</textarea>';
    else input = '<input type="' + (f.type || 'text') + '" ' + a + ' value="' + esc(v) + '">';
    return '<label class="' + (f.full || f.type === 'textarea' ? 'full' : '') + '">' + esc(f.label) + input + '</label>';
  }).join('') + '<div class="err full" id="dlgErr" role="alert"></div><div class="actions full">' + btn('closeModal', 'Cancel') + '<button class="btn primary">Save</button></div></form>');
  $('#dlg').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = {}, missing = fields.filter(function (f) { v[f.name] = e.target.elements[f.name].value.trim(); return f.required && !v[f.name]; })[0];
    var problem = missing ? 'Please fill in: ' + missing.label : onSubmit(v);
    if (problem) { $('#dlgErr').textContent = problem; return; }
    if (!save()) return;
    closeModal(); route();
  });
}

/* ---------- punch ---------- */
function position() {
  return new Promise(function (ok, no) {
    if (!navigator.geolocation) return no(new Error('This browser cannot share your location.'));
    navigator.geolocation.getCurrentPosition(function (p) { ok({ lat: p.coords.latitude, lng: p.coords.longitude }); },
      function () { no(new Error('Allow location access to punch in or out from the office.')); }, { enableHighAccuracy: true, timeout: 12000 });
  });
}
function metres(a, b) {
  var r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371000;
}
var openSession = function () { var r = (db.att[me.id] || {})[ymd()]; return r && (r.sessions || []).filter(function (s) { return !s.out; })[0]; };
var punching = false;
function punch() {
  if (punching || admin) return;
  punching = true;
  load();
  var open = openSession(), mode = open ? open.mode : $('#punchMode').value;
  var mustCheck = db.geo && mode !== 'wfh' && !(db.emp[me.id] || {}).anywhere;
  var b = $('[data-act=punch]'); if (b && mustCheck) { b.disabled = true; b.textContent = '📍 Checking your location…'; }
  (mustCheck ? position() : Promise.resolve(null)).then(function (pos) {
    if (pos && metres(db.geo, pos) > db.geo.radius) throw new Error('You are ' + Math.round(metres(db.geo, pos)) + ' m from the office. Punch within ' + db.geo.radius + ' m, or choose Work from home.');
    load();
    var days = db.att[me.id] || (db.att[me.id] = {}), rec = days[ymd()] || (days[ymd()] = { sessions: [] }), cur = openSession();
    if (cur) { cur.out = Date.now(); cur.outPos = pos; } else rec.sessions.push({ in: Date.now(), out: null, mode: mode, inPos: pos });
    if (save()) toast(cur ? 'Punched out — worked ' + hms(workedSecs(rec, ymd())) : 'Punched in. Have a productive day!');
  }).catch(function (e) { toast(e.message); }).then(function () { punching = false; route(); });
}
function punchCard() {
  var R = db.rules, ds = ymd(), days = monthDays(me.id, ds.slice(0, 7)), d = days[new Date().getDate() - 1], open = openSession();
  var ses = d.rec && d.rec.sessions || [], pct = function (h) { return Math.min(100, h / R.office * 100); };
  var state = !ses.length ? badge('', 'Not punched in yet') : dayBadge(d.status) + (d.late ? ' ' + badge('pending', 'late') : '');
  var note = !ses.length ? (isOff(ds) || holiday(ds) ? 'Today is a weekend or holiday. You can still punch in if you are working.' : 'Punch in to start counting your working hours.') : d.reason;
  return '<div class="card punchcard"><div class="punchrow"><div><div class="muted">Today · ' + new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }) + '</div>' +
    '<div id="punchTimer" class="timer">' + hms(d.secs) + '</div><div>' + state + '</div></div><div class="punchbtn">' +
    (open ? btn('punch', '⏹ Punch out', 'danger') : btn('punch', '▶ Punch in', 'ok') + '<select id="punchMode" aria-label="Where are you working from?"><option value="office">🏢 Office</option><option value="wfh">🏠 Work from home</option></select>') +
    '</div></div><div class="pbar"><i id="punchBar" style="width:' + pct(d.secs / 3600) + '%"></i><b style="left:' + pct(R.half) + '%"></b><b style="left:' + pct(R.full) + '%"></b></div>' +
    '<div class="pticks"><span style="left:' + pct(R.half) + '%">' + R.half + 'h<i> · Half day</i></span><span style="left:' + pct(R.full) + '%">' + R.full + 'h<i> · Full day</i></span><span style="right:0">' + R.office + 'h<i> office day</i></span></div>' +
    '<p style="margin:14px 0 4px">' + esc(note) + '</p>' +
    '<small class="muted">📍 ' + (db.geo ? 'Office punches work only within ' + db.geo.radius + ' m of the office.' : 'No office location is set, so you can punch from anywhere.') + '</small><br>' +
    (ses.length ? '<small class="muted">Sessions: ' + ses.map(function (s) { return hm(s.in) + ' → ' + (s.out ? hm(s.out) : 'now'); }).join(' · ') + '</small><br>' : '') +
    '<small class="muted">This month: short days (' + R.full + '–' + R.office + 'h) used <b>' + Math.min(days.used.short, R.allowance) + '/' + R.allowance + '</b> · late arrivals (within ' + R.grace + ' min) used <b>' + Math.min(days.used.late, R.allowance) + '/' + R.allowance + '</b></small></div>';
}
setInterval(function () {
  var el = $('#punchTimer'); if (!el || !openSession()) return;
  var s = workedSecs(db.att[me.id][ymd()], ymd()); el.textContent = hms(s); $('#punchBar').style.width = Math.min(100, s / 36 / db.rules.office) + '%';
}, 1000);

/* ---------- pages ---------- */
var tab = {}, pick = { month: ymd().slice(0, 7) };
function tabs(page, items) {
  if (!items.some(function (i) { return i[0] === tab[page]; })) tab[page] = items[0][0];
  return '<div class="tabs">' + items.map(function (i) { return '<button type="button" data-act="tab" data-id="' + page + '" data-v="' + i[0] + '" class="' + (tab[page] === i[0] ? 'on' : '') + '">' + i[1] + '</button>'; }).join('') + '</div>';
}
function holidayList(n) {
  return db.holidays.filter(function (h) { return h.date >= ymd(); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(0, n)
    .map(function (h) { return '<div class="row item"><b>' + esc(h.name) + '</b><span class="muted">' + fd(h.date) + '</span></div>'; }).join('') || '<span class="muted">None added.</span>';
}
function annList(n) {
  return db.announcements.slice().reverse().slice(0, n).map(function (a) {
    return '<div class="item"><b>' + esc(a.title) + '</b> <span class="muted">· ' + fd(a.date) + ' · ' + esc(a.author) + '</span><div style="white-space:pre-wrap">' + esc(a.body) + '</div>' + (admin && pageId() === 'announcements' ? btn('delAnn', 'Delete', 'sm', a.id) : '') + '</div>';
  }).join('') || '<span class="muted">No announcements.</span>';
}
function policies() {
  var R = db.rules, li = function (t) { return '<li>' + t + '</li>'; };
  return '<div class="card"><h2>📘 Office policies</h2><div class="grid g3" style="margin:0"><div><h3>🕘 Attendance</h3><ul class="policy">' +
    li('Hours are counted from <b>Punch In</b> to <b>Punch Out</b>. You can punch several times; the time adds up') +
    li('<b>' + R.half + ' hours</b> or more is a half day, <b>' + R.full + ' hours</b> or more is a full day') +
    li('The office day is ' + R.office + ' hours from ' + R.start + '. A shorter full day counts only ' + R.allowance + ' times a month') +
    li('Up to <b>' + R.grace + ' minutes late</b> is allowed ' + R.allowance + ' times a month') +
    li('Forgot to punch out → half day until corrected') + '</ul></div><div><h3>🌴 Leave</h3><ul class="policy">' +
    db.leaveTypes.filter(function (t) { return t[1]; }).map(function (t) { return li('<b>' + t[1] + '</b> days of ' + esc(t[0]) + ' a year'); }).join('') +
    li('Leave needs approval. Overlapping requests are not allowed') + '</ul></div><div><h3>💰 Payroll & expenses</h3><ul class="policy">' +
    li('Monthly salary = annual CTC ÷ 12') + li('Salary is paid on day <b>' + R.salaryDay + '</b> of the next month') +
    li('Absent days and half days are loss of pay') + li('Approved expense claims are paid with the next payroll') + '</ul></div></div></div>';
}
function calendar(emp, month) {
  var days = monthDays(emp, month), lead = (dt(month + '-01').getDay() + 6) % 7;
  return '<div class="cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (x) { return '<div class="dh">' + x + '</div>'; }).join('') + new Array(lead + 1).join('<div></div>') +
    days.map(function (d) {
      var h = holiday(d.date), lv = leaveOn(emp, d.date);
      return '<div class="day' + (isOff(d.date) ? ' off' : '') + (h ? ' hol' : '') + (d.date === ymd() ? ' today' : '') + '" title="' + esc((d.status ? LABEL[d.status] : h ? h.name : lv ? lv.type : '') + (d.reason ? ' — ' + d.reason : '')) + '"><b>' + +d.date.slice(8) + '</b><br>' +
        (d.status ? dayBadge(d.status) : h ? badge('wfh', h.name) : lv ? badge('approved', lv.type) : '') + '</div>';
    }).join('') + '</div>';
}
function attendanceBlock() {
  var s = summary(me.id, pick.month);
  return '<div class="grid g4">' + stat(s.present, 'Present') + stat(s.wfh, 'Work from home') + stat(s.half, 'Half days') + stat(s.absent, 'Absent') + '</div>' +
    '<div class="card"><div class="row" style="margin-bottom:12px"><h2>🗓️ ' + monthName(pick.month) + '</h2><input type="month" data-change="month" value="' + pick.month + '" style="width:auto;margin:0" aria-label="Month"></div>' + calendar(me.id, pick.month) + '</div>';
}
var requestText = function (r) {
  if (r.type === 'punch') return 'Missed punch on ' + fd(r.date) + (r.in ? ' · in ' + r.in : '') + (r.out ? ' · out ' + r.out : '');
  if (r.type === 'visit') return 'Site visit / on duty on ' + fd(r.date);
  return ({ resignation: 'Resignation', transfer: 'Transfer', worktype: 'Work type change' })[r.type] + (r.date ? ' from ' + fd(r.date) : '') + (r.to ? ' → ' + r.to : '');
};
function requestTable(list, decide) {
  var cols = [['Request', function (r) { return esc(requestText(r)); }], ['Reason', function (r) { return esc(r.reason); }], ['Status', function (r) { return badge(r.status); }]];
  if (decide) { cols.unshift(['Employee', function (r) { return esc(nameOf(r.emp)); }]); cols.push(['', function (r) { return r.status === 'pending' ? btn('decide', 'Approve', 'sm ok', 'requests:' + r.id, 'approved') + ' ' + btn('decide', 'Reject', 'sm', 'requests:' + r.id, 'rejected') : ''; }]); }
  return table(cols, list.slice().reverse(), 'No requests.');
}
function leaveTable(list, decide) {
  var cols = [['Type', function (l) { return esc(l.type); }], ['From', function (l) { return fd(l.from); }], ['To', function (l) { return fd(l.to); }], ['Days', function (l) { return l.days; }], ['Reason', function (l) { return esc(l.reason); }], ['Status', function (l) { return badge(l.status); }]];
  if (decide) cols.unshift(['Employee', function (l) { return esc(nameOf(l.emp)); }]);
  cols.push(['', function (l) {
    if (decide) return l.status === 'pending' ? btn('decide', 'Approve', 'sm ok', 'leaves:' + l.id, 'approved') + ' ' + btn('decide', 'Reject', 'sm', 'leaves:' + l.id, 'rejected') : '';
    return l.status === 'pending' || (l.status === 'approved' && l.from > ymd()) ? btn('cancelLeave', 'Cancel', 'sm', l.id) : '';
  }]);
  return table(cols, list.slice().reverse(), 'No leave requests yet.');
}
function expenseTable(list, decide) {
  var cols = [['Date', function (x) { return fd(x.date); }], ['Category', function (x) { return esc(x.category); }], ['Description', function (x) { return esc(x.desc); }], ['Amount', function (x) { return '<b>' + inr(x.amount) + '</b>'; }], ['Status', function (x) { return badge(x.status) + (x.paid ? ' <small class="muted">paid</small>' : ''); }]];
  if (decide) { cols.unshift(['Employee', function (x) { return esc(nameOf(x.emp)); }]); cols.push(['', function (x) { return x.status === 'pending' ? btn('decide', 'Approve', 'sm ok', 'expenses:' + x.id, 'approved') + ' ' + btn('decide', 'Reject', 'sm', 'expenses:' + x.id, 'rejected') : ''; }]); }
  return table(cols, list.slice().reverse(), 'No claims.');
}
function takeHome(ctc) { var m = ctc / 12; return ctc - (Math.min(m * 0.4, 15000) * 0.12 + (m > 15000 ? 200 : 0) + tds(ctc)) * 12; }
function structure(emp) {
  var basis = (db.emp[emp] || {}).basis || 'ctc', amount = db.ctc[emp] == null ? 360000 : db.ctc[emp], ctc = amount;
  if (basis === 'inhand') { var lo = amount, hi = amount * 2 + 100000; for (var i = 0; i < 50; i++) { ctc = (lo + hi) / 2; if (takeHome(ctc) < amount) lo = ctc; else hi = ctc; } ctc = Math.round(ctc); }
  var m = ctc / 12, basic = m * 0.4;
  return { basis: basis, amount: amount, ctc: ctc, month: m, basic: basic, hra: basic * 0.5, special: m - basic * 1.5 };
}
function tds(annual) {
  var t = annual - 75000; if (t <= 1200000) return 0;
  var tax = 0; [[400000, 800000, 0.05], [800000, 1200000, 0.1], [1200000, 1600000, 0.15], [1600000, 2000000, 0.2], [2000000, 2400000, 0.25], [2400000, Infinity, 0.3]].forEach(function (s) { tax += Math.max(0, Math.min(t, s[1]) - s[0]) * s[2]; });
  return tax * 1.04 / 12;
}

var PROFILE = [['Personal', [['phone', 'Mobile number', 'tel'], ['email', 'Personal email', 'email'], ['dob', 'Date of birth', 'date'], ['gender', 'Gender'], ['blood', 'Blood group'], ['address', 'Current address']]],
  ['Emergency contact', [['ename', 'Contact name'], ['ephone', 'Contact number', 'tel']]],
  ['Bank & tax', [['bank', 'Bank name'], ['account', 'Account number'], ['ifsc', 'IFSC code'], ['pan', 'PAN']]]];
var DOCS = [['photo', 'Photograph'], ['idproof', 'ID proof'], ['address', 'Address proof'], ['education', 'Education certificate']];
function completion(id) {
  id = id || me.id;
  var p = db.profile[id] || {}, d = db.docs[id] || {}, total = DOCS.length, done = DOCS.filter(function (x) { return d[x[0]]; }).length;
  PROFILE.forEach(function (s) { s[1].forEach(function (f) { total++; if (p[f[0]]) done++; }); });
  return Math.round(done / total * 100);
}

var PAGES = {};
PAGES.dashboard = function () {
  var hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  var date = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (admin) {
    var pend = function (l) { return l.filter(function (x) { return x.status === 'pending'; }).length; };
    var inNow = people.filter(function (p) { var r = (db.att[p.id] || {})[ymd()]; return r && (r.sessions || []).length; }).length;
    return head(greet + ', ' + me.name.split(' ')[0] + ' 👋', date) + '<div class="grid g4">' + stat(people.length, 'Employees') + stat(inNow, 'Punched in today') + stat(pend(db.leaves), 'Pending leaves') + stat(pend(db.expenses), 'Pending expenses') + '</div>' +
      '<div class="grid g2"><div class="card"><h2>📢 Announcements</h2>' + annList(3) + '</div><div class="card"><h2>🎉 Upcoming holidays</h2>' + holidayList(5) + '</div></div><div class="grid g2"><div class="card"><h2>🎂 Birthdays this month</h2>' + M.birthdays() + '</div><div class="card"><h2>Headcount by department</h2>' + M.byDept() + '</div></div>' + policies();
  }
  var s = summary(me.id, ymd().slice(0, 7)), c = completion();
  var goals = mine(db.goals), prog = db.progress[me.id] || {};
  var has = function (id, html) { return TarantaFeatures.has(me, 'hrms', id) ? html : ''; };
  return head(greet + ', ' + me.name.split(' ')[0] + ' 👋', date, has('regularisation', btn('newRequest', '✏️ Attendance correction', 'primary'))) + has('attendance', punchCard()) +
    (c < 100 && has('myprofile', 1) ? '<div class="card row"><div class="grow"><b>Complete your profile — ' + c + '%</b>' + bar(c) + '</div><a class="btn" href="#/myprofile">Complete now</a></div>' : '') +
    has('attendance', attendanceBlock()) + policies() +
    '<div class="grid g2">' + has('attendance', '<div class="card"><h2>📅 This month</h2><dl class="kv"><dt>Full days</dt><dd><b>' + (s.present + s.wfh) + '</b> <small class="muted">(' + s.wfh + ' from home)</small></dd><dt>Half days</dt><dd><b>' + s.half + '</b></dd><dt>Absent</dt><dd><b>' + s.absent + '</b></dd><dt>Hours worked</dt><dd><b>' + s.hours + 'h</b></dd></dl></div>') +
    has('regularisation', '<div class="card"><h2>Leave balance</h2>' + balances(me.id).map(function (b) { return '<div class="item"><div class="row"><span>' + esc(b.name) + '</span><b>' + b.left + ' / ' + b.total + '</b></div>' + bar(b.left / b.total * 100) + '</div>'; }).join('') + '</div>') + '</div>' +
    '<div class="grid g2">' + has('announcements', '<div class="card"><h2>📢 Announcements</h2>' + annList(3) + '</div>') + '<div class="card"><h2>🎉 Upcoming holidays</h2>' + holidayList(5) + '</div></div>' +
    '<div class="grid g2">' + has('performance', '<div class="card"><h2>🎯 My goals</h2>' + (goals.map(function (g) { return '<div class="item"><div class="row"><span>' + esc(g.title) + '</span><b>' + g.progress + '%</b></div>' + bar(g.progress) + '</div>'; }).join('') || '<span class="muted">No goals yet. <a href="#/performance">Add one</a></span>') + '</div>') +
    has('learning', '<div class="card"><h2>🎓 My learning</h2>' + (db.courses.filter(function (x) { return prog[x.id] != null; }).map(function (x) { return '<div class="item"><div class="row"><span>' + esc(x.title) + '</span><b>' + prog[x.id] + '%</b></div>' + bar(prog[x.id]) + '</div>'; }).join('') || '<span class="muted">No courses yet. <a href="#/learning">Browse</a></span>') + '</div>') + '</div>';
};PAGES.myprofile = function () {
  var p = db.profile[me.id] || {}, d = db.docs[me.id] || {}, c = completion();
  return head('Complete your profile', 'The details and documents the company keeps on file', btn('saveProfile', 'Save details', 'primary')) +
    '<div class="card"><b>' + c + '% complete</b>' + bar(c) + '</div><form id="profileForm">' + PROFILE.map(function (s) {
      return '<div class="card"><h2>' + s[0] + '</h2><div class="formgrid">' + s[1].map(function (f) { return '<label>' + f[1] + '<input name="' + f[0] + '" type="' + (f[2] || 'text') + '" value="' + esc(p[f[0]] || '') + '"></label>'; }).join('') + '</div></div>';
    }).join('') + '</form><div class="card"><h2>Documents</h2><p class="muted">Images or PDF, up to 700 KB each.</p>' + table([['Document', function (x) { return x[1]; }], ['File', function (x) { return d[x[0]] ? esc(d[x[0]].name) : badge('pending', 'missing'); }],
      ['', function (x) { return (d[x[0]] ? '<a class="btn sm" download="' + esc(d[x[0]].name) + '" href="' + esc(d[x[0]].data) + '">Download</a> ' + btn('delDoc', 'Remove', 'sm', x[0]) + ' ' : '') + '<input type="file" data-doc="' + x[0] + '" accept="image/*,application/pdf" aria-label="Upload ' + x[1] + '">'; }]], DOCS) + '</div>';
};
PAGES.attendance = function () {
  var t = tabs('attendance', admin ? [['today', 'Who is in today'], ['report', 'Monthly report']] : [['mine', 'My attendance'], ['history', 'Punch history']]);
  if (tab.attendance === 'mine') return head('Attendance', 'Your daily punches') + t + attendanceBlock();
  if (tab.attendance === 'history') {
    var rows = []; Object.keys(db.att[me.id] || {}).sort().reverse().forEach(function (ds) { (db.att[me.id][ds].sessions || []).forEach(function (s) { rows.push({ ds: ds, s: s }); }); });
    var map = function (p) { return p ? ' <a href="https://www.google.com/maps?q=' + +p.lat + ',' + +p.lng + '" target="_blank" rel="noopener">📍 map</a>' : ''; };
    return head('Punch history & locations', db.geo ? 'Office punches allowed within ' + db.geo.radius + ' m' : 'No office location set') + t + '<div class="card">' + table([['Date', function (r) { return fd(r.ds); }], ['Mode', function (r) { return r.s.mode === 'wfh' ? '🏠 WFH' : '🏢 Office'; }],
      ['Punch in', function (r) { return '<b>' + hm(r.s.in) + '</b>' + map(r.s.inPos); }], ['Punch out', function (r) { return r.s.out ? '<b>' + hm(r.s.out) + '</b>' + map(r.s.outPos) : '—'; }],
      ['Worked', function (r) { return r.s.out ? hms((r.s.out - r.s.in) / 1000) : '—'; }]], rows, 'No punches yet.') + '</div>';
  }
  if (tab.attendance === 'today') {
    return head('Attendance', fd(ymd())) + t + '<div class="card">' + table([['Employee', function (p) { return '<b>' + esc(p.name) + '</b><br><small class="muted">' + esc(p.id) + '</small>'; }],
      ['Status', function (p) { var d = monthDays(p.id, ymd().slice(0, 7))[new Date().getDate() - 1], lv = leaveOn(p.id, ymd()); return d.status ? dayBadge(d.status) : lv ? badge('approved', lv.type) : badge('pending', 'Yet to arrive'); }],
      ['Punches', function (p) { var r = (db.att[p.id] || {})[ymd()]; return r && r.sessions.length ? r.sessions.map(function (s) { return hm(s.in) + ' → ' + (s.out ? hm(s.out) : 'now'); }).join('<br>') : '—'; }],
      ['', function (p) { return btn('mark', 'Mark', 'sm', p.id); }]], people, 'No employees yet. Add them under Manage access.') + '</div>';
  }
  return head('Monthly report', monthName(pick.month), '<input type="month" data-change="month" value="' + pick.month + '" aria-label="Month"> ' + btn('exportRep', 'Export CSV')) + t + '<div class="card">' + table([['Employee', function (p) { return esc(p.name); }]].concat(['present', 'wfh', 'half', 'absent', 'hours'].map(function (k) { return [LABEL[k] || 'Hours', function (p) { return summary(p.id, pick.month)[k]; }]; })), people) + '</div>';
};
PAGES.regularisation = function () {
  if (admin) {
    var ta = tabs('regularisation', [['req', 'Correction requests'], ['leave', 'Leave approvals'], ['holidays', 'Holidays']]);
    if (tab.regularisation === 'req') return head('Employee requests', 'Approving a punch correction changes attendance right away') + ta + '<div class="card">' + requestTable(db.requests, true) + '</div>';
    if (tab.regularisation === 'leave') return head('Leave approvals') + ta + '<div class="card">' + leaveTable(db.leaves, true) + '</div>';
    return holidayPage(ta);
  }
  var t = tabs('regularisation', [['req', 'Attendance correction'], ['mine', 'My leaves'], ['other', 'Resign · Transfer · Work type'], ['holidays', 'Holidays']]);
  var att = mine(db.requests).filter(function (r) { return r.type === 'punch' || r.type === 'visit'; });
  if (tab.regularisation === 'req') return head('Regularisation', 'Fix a missed punch or get a site visit approved', btn('newRequest', '+ New correction request', 'primary')) + t + '<div class="card"><h2>My requests</h2>' + requestTable(att) + '</div>';
  if (tab.regularisation === 'mine') return head('Leave & work from home', 'Apply and track requests', btn('applyLeave', '+ Apply leave / Work from home', 'primary')) + t +
    '<div class="grid g4">' + balances(me.id).map(function (b) { return stat(b.left, esc(b.name) + ' of ' + b.total); }).join('') + stat(mine(db.leaves).filter(function (l) { return l.type === 'Work From Home' && l.status === 'approved'; }).reduce(function (a, l) { return a + l.days; }, 0), 'WFH days approved') + '</div><div class="card">' + leaveTable(mine(db.leaves)) + '</div>';
  if (tab.regularisation === 'other') return head('My requests', 'Resignation, transfer or work type change', btn('otherRequest', '+ New request', 'primary')) + t + '<div class="card">' + requestTable(mine(db.requests).filter(function (r) { return r.type !== 'punch' && r.type !== 'visit'; })) + '</div>';
  return holidayPage(t);
};
function holidayPage(t) {
  return head('Holiday calendar', '', admin ? btn('addHoliday', '+ Add holiday', 'primary') : '') + t + '<div class="card">' + table([['Date', function (h) { return fd(h.date); }], ['Day', function (h) { return dt(h.date).toLocaleDateString('en-IN', { weekday: 'long' }); }], ['Holiday', function (h) { return '<b>' + esc(h.name) + '</b>'; }]].concat(admin ? [['', function (h) { return btn('delHoliday', 'Remove', 'sm', h.date); }]] : []),
    db.holidays.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).filter(function (h) { return h.date.slice(0, 4) >= String(new Date().getFullYear()); })) + '</div>';
}
PAGES.payroll = function () {
  var view = [['', function (p) { return btn('viewSlip', 'View', 'sm', p.id); }]];
  if (admin) return head('Payroll', 'Run a month to publish payslips', btn('runPayroll', 'Run payroll', 'primary')) +
    '<div class="card"><h2>Salaries</h2>' + table([['Employee', function (p) { return esc(p.name); }], ['Annual CTC', function (p) { return inr(structure(p.id).ctc); }], ['', function (p) { return btn('setCtc', 'Change', 'sm', p.id); }]], people) + '</div>' +
    '<div class="card"><h2>Published payslips</h2>' + table([['Month', function (p) { return monthName(p.month); }], ['Employee', function (p) { return esc(p.name); }], ['Net pay', function (p) { return inr(p.net); }]].concat(view), db.slips.slice().reverse(), 'No payslips published yet.') + '</div>';
  var s = structure(me.id);
  return head('Payslips', 'Your salary history') + '<div class="grid g2"><div class="card"><h2>Salary structure</h2><dl class="kv"><dt>Annual CTC</dt><dd><b>' + inr(s.ctc) + '</b></dd><dt>Basic</dt><dd>' + inr(s.basic) + '/mo</dd><dt>HRA</dt><dd>' + inr(s.hra) + '/mo</dd><dt>Special allowance</dt><dd>' + inr(s.special) + '/mo</dd></dl></div>' +
    '<div class="card"><h2>Payslips</h2>' + table([['Month', function (p) { return monthName(p.month); }], ['Net pay', function (p) { return '<b>' + inr(p.net) + '</b>'; }]].concat(view), mine(db.slips).reverse(), 'No payslips published yet.') + '</div></div>';
};
PAGES.performance = function () {
  var t = tabs('performance', [['goals', admin ? 'Team goals' : 'My goals'], ['reviews', admin ? 'Reviews' : 'My reviews']]);
  if (tab.performance === 'reviews') return head('Performance reviews', '', admin ? btn('addReview', '+ Write review', 'primary') : '') + t + '<div class="card">' + table((admin ? [['Employee', function (r) { return esc(nameOf(r.emp)); }]] : []).concat([['Cycle', function (r) { return esc(r.cycle); }], ['Rating', function (r) { return '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating); }], ['Comments', function (r) { return esc(r.text); }], ['Date', function (r) { return fd(r.date); }]]), (admin ? db.reviews : mine(db.reviews)).slice().reverse(), 'No reviews yet.') + '</div>';
  var list = admin ? db.goals : mine(db.goals);
  return head('Goals', '', admin ? '' : btn('addGoal', '+ Add goal', 'primary')) + t + (list.map(function (g) {
    return '<div class="card"><div class="row"><div class="grow"><b>' + esc(g.title) + '</b>' + (admin ? ' <span class="muted">· ' + esc(nameOf(g.emp)) + '</span>' : '') + '<div class="muted">' + (g.due ? 'Due ' + fd(g.due) : '') + '</div></div><b>' + g.progress + '%</b>' + (admin ? '' : btn('goalProgress', 'Update', 'sm', g.id)) + '</div>' + bar(g.progress) + '</div>';
  }).join('') || '<div class="card muted">No goals yet.</div>');
};
PAGES.expenses = function () {
  return head('Expenses & reimbursements', 'Approved claims are paid out with the next payroll', admin ? '' : btn('addExpense', '+ New claim', 'primary')) + '<div class="card">' + expenseTable(admin ? db.expenses : mine(db.expenses), admin) + '</div>';
};
PAGES.learning = function () {
  var prog = db.progress[me.id] || {};
  return head('Learning', 'Courses and mandatory training', admin ? btn('addCourse', '+ Add course', 'primary') : '') + '<div class="grid g3">' + db.courses.map(function (c) {
    var p = prog[c.id];
    return '<div class="card"><h2>' + esc(c.title) + ' ' + (c.mandatory ? badge('pending', 'Mandatory') : '') + '</h2><p class="muted">' + esc(c.desc) + '</p><small>⏱ ' + esc(c.hours) + '</small>' + (admin ? '' : '<div style="margin:10px 0">' + bar(p || 0) + '<small>' + (p || 0) + '% complete</small></div>' + btn('course', p == null ? 'Enroll' : p >= 100 ? 'Completed ✓' : 'Update progress', 'sm primary', c.id)) + '</div>';
  }).join('') + '</div>';
};
PAGES.announcements = function () {
  return head('Announcements', '', admin ? btn('addAnn', '+ Post announcement', 'primary') : '') + '<div class="card">' + annList(50) + '</div>';
};
PAGES.helpdesk = function () {
  return head('Employee helpdesk', 'Raise HR, payroll or IT questions', admin ? '' : btn('addTicket', '+ Raise ticket', 'primary')) + '<div class="card">' + table((admin ? [['Employee', function (x) { return esc(nameOf(x.emp)); }]] : []).concat([['Subject', function (x) { return '<b>' + esc(x.subject) + '</b><br><small class="muted">' + esc(x.desc) + '</small>'; }], ['Category', function (x) { return esc(x.category); }], ['Raised', function (x) { return fd(x.date); }], ['Status', function (x) { return badge(x.status); }], ['Response', function (x) { return esc(x.response || '—'); }]], admin ? [['', function (x) { return btn('respond', 'Respond', 'sm', x.id); }]] : []), (admin ? db.tickets : mine(db.tickets)).slice().reverse(), 'No tickets.') + '</div>';
};
PAGES.assets = function () {
  return head(admin ? 'Asset management' : 'My assets', admin ? 'Company devices and who holds them' : '', admin ? btn('addAsset', '+ Add asset', 'primary') : '') + '<div class="card">' + table([['Tag', function (a) { return esc(a.tag); }], ['Asset', function (a) { return '<b>' + esc(a.name) + '</b>'; }], ['Category', function (a) { return esc(a.category); }]].concat(admin ? [['Assigned to', function (a) { return a.emp ? esc(nameOf(a.emp)) : '—'; }], ['', function (a) { return btn('delAsset', 'Remove', 'sm', a.id); }]] : [['Since', function (a) { return fd(a.date); }]]), admin ? db.assets : mine(db.assets), 'No assets.') + '</div>';
};
PAGES.profile = function () {
  return head('My account') + '<div class="grid g2"><div class="card"><h2>' + esc(me.name) + '</h2><p class="muted">' + esc(me.id) + ' · ' + esc(me.type) + '</p></div><div class="card"><h2>Change password</h2><p class="muted">At least 8 characters.</p>' + btn('password', 'Change password', 'primary') + '</div></div>';
};

/* ---------- actions ---------- */
var req = function (name, label, type, extra) { return Object.assign({ name: name, label: label, type: type, required: true }, extra || {}); };
var add = function (list, obj) { load(); db[list].push(Object.assign({ id: uid() }, obj)); };
var who = function () { return req('emp', 'Employee', 'select', { options: people.map(function (p) { return [p.id, p.name]; }) }); };
var A = {
  closeModal: closeModal,
  menu: function () { document.body.classList.toggle('menu'); },
  logout: function () { TarantaAuth.logout(); location.replace('login.html'); },
  modules: function () { location.href = 'app.html'; },
  tab: function (page, v) { tab[page] = v; route(); },
  punch: punch,
  newRequest: function () {
    form('Attendance correction', [req('type', 'What do you need to fix?', 'select', { options: [['punch', 'Missed punch in / out'], ['visit', 'Site visit / on duty']], full: true }), req('date', 'Date', 'date', { value: ymd(), full: true }),
      { name: 'in', label: 'Punch-in time (missed punch)', type: 'time' }, { name: 'out', label: 'Punch-out time (missed punch)', type: 'time' }, req('reason', 'Reason', 'textarea')], function (v) {
      if (v.date > ymd()) return 'The date cannot be in the future.';
      if (v.type === 'punch' && !v.in && !v.out) return 'Enter the punch-in or punch-out time.';
      if (v.in && v.out && v.out <= v.in) return 'Punch-out must be after punch-in.';
      add('requests', Object.assign(v, { emp: me.id, status: 'pending' }));
    });
  },
  otherRequest: function () {
    form('New request', [req('type', 'Request', 'select', { options: [['resignation', 'Resignation'], ['transfer', 'Transfer'], ['worktype', 'Work type change']], full: true }), req('date', 'Effective from', 'date', { value: ymd() }), { name: 'to', label: 'New location or work type' }, req('reason', 'Reason', 'textarea')], function (v) {
      add('requests', Object.assign(v, { emp: me.id, status: 'pending' }));
    });
  },
  applyLeave: function () {
    form('Apply leave / Work from home', [req('type', 'Type', 'select', { options: db.leaveTypes.map(function (t) { return t[0]; }), full: true }), req('from', 'From', 'date', { value: ymd() }), req('to', 'To', 'date', { value: ymd() }), req('reason', 'Reason', 'textarea')], function (v) {
      if (v.to < v.from) return 'The end date is before the start date.';
      var days = 0; for (var d = dt(v.from); ymd(d) <= v.to; d.setDate(d.getDate() + 1)) if (!isOff(ymd(d)) && !holiday(ymd(d))) days++;
      if (!days) return 'Those dates are all weekends or holidays.';
      load();
      if (mine(db.leaves).some(function (l) { return (l.status === 'pending' || l.status === 'approved') && l.from <= v.to && l.to >= v.from; })) return 'You already have a request for those dates.';
      var bal = balances(me.id).filter(function (b) { return b.name === v.type; })[0];
      if (bal && days > bal.left) return 'Only ' + bal.left + ' days of ' + v.type + ' are left.';
      add('leaves', Object.assign(v, { emp: me.id, days: days, status: 'pending' }));
    });
  },
  cancelLeave: function (id) { load(); db.leaves.forEach(function (l) { if (l.id === id && l.emp === me.id) l.status = 'cancelled'; }); save(); route(); },
  decide: function (key, v) {
    if (!admin) return;
    load();
    var p = key.split(':'), x = db[p[0]].filter(function (i) { return i.id === p[1]; })[0];
    if (!x || x.status !== 'pending') return route();
    x.status = v;
    if (v === 'approved' && p[0] === 'requests') {
      var days = db.att[x.emp] || (db.att[x.emp] = {});
      if (x.type === 'visit') { days[x.date] = Object.assign(days[x.date] || { sessions: [] }, { mark: 'present', note: 'Site visit approved' }); }
      if (x.type === 'punch') {
        var rec = days[x.date] || (days[x.date] = { sessions: [] }), at = function (t) { return new Date(x.date + 'T' + t).getTime(); };
        var first = rec.sessions[0], last = rec.sessions[rec.sessions.length - 1];
        if (!first) rec.sessions.push({ in: at(x.in || db.rules.start), out: x.out ? at(x.out) : null, mode: 'office' });
        else { if (x.in) first.in = at(x.in); if (x.out) last.out = at(x.out); }
        delete rec.mark;
      }
    }
    if (save()) toast('Request ' + v + '.');
    route();
  },
  mark: function (emp) {
    form('Mark ' + nameOf(emp), [req('date', 'Date', 'date', { value: ymd() }), req('mark', 'Status', 'select', { options: [['present', 'Present'], ['wfh', 'Work from home'], ['half', 'Half day'], ['absent', 'Absent']] })], function (v) {
      load(); var days = db.att[emp] || (db.att[emp] = {}); days[v.date] = Object.assign(days[v.date] || { sessions: [] }, { mark: v.mark, note: 'Set by admin' });
    });
  },
  exportRep: function () {
    var clean = function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var rows = [['ID', 'Employee', 'Present', 'WFH', 'Half days', 'Absent', 'Hours']].concat(people.map(function (p) { var s = summary(p.id, pick.month); return [p.id, p.name, s.present, s.wfh, s.half, s.absent, s.hours]; }));
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(function (r) { return r.map(clean).join(','); }).join('\n')], { type: 'text/csv' })); a.download = 'attendance-' + pick.month + '.csv'; a.click();
  },
  addHoliday: function () { form('Add holiday', [req('date', 'Date', 'date'), req('name', 'Name')], function (v) { load(); db.holidays = db.holidays.filter(function (h) { return h.date !== v.date; }).concat(v); }); },
  delHoliday: function (date) { load(); db.holidays = db.holidays.filter(function (h) { return h.date !== date; }); save(); route(); },
  saveProfile: function () {
    var data = {}; Array.prototype.forEach.call($('#profileForm').elements, function (e) { data[e.name] = e.value.trim(); });
    load(); db.profile[me.id] = data; if (save()) toast('Details saved.'); route();
  },
  delDoc: function (k) { load(); delete (db.docs[me.id] || {})[k]; save(); route(); },
  addExpense: function () {
    form('New expense claim', [req('date', 'Date', 'date', { value: ymd() }), req('category', 'Category', 'select', { options: ['Travel', 'Accommodation', 'Meals & entertainment', 'Office supplies', 'Software & subscriptions', 'Internet & phone', 'Training', 'Other'] }), req('amount', 'Amount (₹)', 'number', { full: true }), req('desc', 'Description', 'textarea')], function (v) {
      if (!(+v.amount > 0)) return 'Enter an amount above zero.';
      add('expenses', Object.assign(v, { amount: +v.amount, emp: me.id, status: 'pending' }));
    });
  },
  addGoal: function () { form('New goal', [req('title', 'Goal', 'text', { full: true }), { name: 'due', label: 'Due date', type: 'date' }], function (v) { add('goals', Object.assign(v, { emp: me.id, progress: 0 })); }); },
  goalProgress: function (id) {
    var g = db.goals.filter(function (x) { return x.id === id; })[0];
    form('Update progress', [req('p', 'Progress (0–100)', 'number', { value: g.progress, full: true })], function (v) { load(); db.goals.forEach(function (x) { if (x.id === id) x.progress = Math.max(0, Math.min(100, Math.round(+v.p || 0))); }); });
  },
  addReview: function () {
    if (!people.length) return toast('Add an employee first.');
    form('Write review', [who(), req('cycle', 'Review cycle', 'text', { value: 'H' + (new Date().getMonth() < 6 ? 1 : 2) + ' ' + new Date().getFullYear() }), req('rating', 'Rating', 'select', { options: [5, 4, 3, 2, 1] }), req('text', 'Comments', 'textarea')], function (v) { add('reviews', Object.assign(v, { rating: +v.rating, date: ymd() })); });
  },
  course: function (id) {
    load(); var p = db.progress[me.id] || (db.progress[me.id] = {});
    if (p[id] == null) { p[id] = 0; save(); return route(); }
    form('Update progress', [req('p', 'Progress (0–100)', 'number', { value: p[id], full: true })], function (v) { load(); (db.progress[me.id] || (db.progress[me.id] = {}))[id] = Math.max(0, Math.min(100, Math.round(+v.p || 0))); });
  },
  addCourse: function () { form('Add course', [req('title', 'Title'), req('hours', 'Duration'), req('desc', 'Description', 'textarea'), req('mandatory', 'Mandatory?', 'select', { options: [['', 'No'], ['1', 'Yes']], required: false })], function (v) { add('courses', Object.assign(v, { mandatory: !!v.mandatory })); }); },
  addAnn: function () { form('Post announcement', [req('title', 'Title', 'text', { full: true }), req('body', 'Message', 'textarea')], function (v) { add('announcements', Object.assign(v, { date: ymd(), author: me.name })); }); },
  delAnn: function (id) { load(); db.announcements = db.announcements.filter(function (a) { return a.id !== id; }); save(); route(); },
  addTicket: function () { form('Raise ticket', [req('subject', 'Subject', 'text', { full: true }), req('category', 'Category', 'select', { options: ['HR', 'Payroll', 'IT', 'Other'], full: true }), req('desc', 'Details', 'textarea')], function (v) { add('tickets', Object.assign(v, { emp: me.id, date: ymd(), status: 'open', response: '' })); }); },
  respond: function (id) {
    form('Respond to ticket', [req('response', 'Response', 'textarea'), req('status', 'Status', 'select', { options: ['open', 'resolved'], value: 'resolved', full: true })], function (v) { load(); db.tickets.forEach(function (x) { if (x.id === id) Object.assign(x, v); }); });
  },
  addAsset: function () {
    form('Add asset', [req('tag', 'Asset tag'), req('name', 'Asset'), req('category', 'Category', 'select', { options: ['Laptop', 'Mobile', 'Accessory', 'Other'] }), { name: 'emp', label: 'Assign to', type: 'select', options: [['', 'Not assigned']].concat(people.map(function (p) { return [p.id, p.name]; })) }], function (v) { add('assets', Object.assign(v, { date: ymd() })); });
  },
  delAsset: function (id) { load(); db.assets = db.assets.filter(function (a) { return a.id !== id; }); save(); route(); },
  setCtc: function (emp) {
    var s = structure(emp);
    form('Salary — ' + nameOf(emp), [req('basis', 'Salary basis', 'select', { options: [['ctc', 'Annual CTC'], ['inhand', 'Annual in-hand']], value: s.basis, full: true }), req('amount', 'Annual amount (₹)', 'number', { value: s.amount, full: true })], function (v) {
      if (!(+v.amount >= 0)) return 'Enter a valid amount.';
      load(); db.ctc[emp] = +v.amount; db.emp[emp] = Object.assign(db.emp[emp] || {}, { basis: v.basis });
      db.salaryLog.push({ emp: emp, date: ymd(), text: (s.basis === 'inhand' ? 'In-hand ' : 'CTC ') + inr(s.amount) + ' → ' + (v.basis === 'inhand' ? 'In-hand ' : 'CTC ') + inr(+v.amount) });
    });
  },
  runPayroll: function () {
    var last = new Date(); last.setDate(0);
    form('Run payroll', [req('month', 'Month', 'month', { value: ymd(last).slice(0, 7), full: true })], function (v) {
      if (v.month > ymd().slice(0, 7)) return 'That month has not started yet.';
      load();
      people.forEach(function (p) {
        var s = structure(p.id), days = monthDays(p.id, v.month), working = days.filter(function (d) { return !isOff(d.date) && !holiday(d.date); }).length;
        var calendarDays = days.length, how = db.rules.salaryDays || 'working', base = how === 'working' ? working : how === 'calendar' ? calendarDays : +how;
        var lop = days.reduce(function (a, d) { return a + (isOff(d.date) || holiday(d.date) ? 0 : d.status === 'absent' ? 1 : d.status === 'half' ? 0.5 : 0); }, 0);
        var old = db.slips.filter(function (x) { return x.emp === p.id && x.month === v.month; })[0], id = old ? old.id : uid();
        var claims = db.expenses.filter(function (x) { return x.emp === p.id && x.status === 'approved' && (!x.paid || x.paid === id); });
        claims.forEach(function (x) { x.paid = id; });
        var reimb = claims.reduce(function (a, x) { return a + x.amount; }, 0), factor = base ? Math.max(0, base - lop) / base : 0;
        var gross = s.month * factor, pf = Math.min(s.basic * factor, 15000) * 0.12, pt = gross > 15000 ? 200 : 0, tax = tds(s.ctc);
        var slip = { id: id, emp: p.id, name: p.name, month: v.month, working: base, lop: lop, basic: s.basic * factor, hra: s.hra * factor, special: s.special * factor, gross: gross, pf: pf, pt: pt, tds: tax, reimb: reimb, net: Math.max(0, gross - pf - pt - tax) + reimb };
        db.slips = db.slips.filter(function (x) { return x.id !== id; }).concat(slip);
      });
    });
  },
  viewSlip: function (id) {
    var p = db.slips.filter(function (x) { return x.id === id && (admin || x.emp === me.id); })[0]; if (!p) return;
    var rows = function (list) { return '<table>' + list.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="right">' + inr(r[1]) + '</td></tr>'; }).join('') + '</table>'; };
    modal('<h2>Taranta Consultancy</h2><div class="muted">Payslip for ' + monthName(p.month) + '</div><p style="margin:10px 0"><b>' + esc(p.name) + '</b> · ' + esc(p.emp) + ' · Paid days ' + (p.working - p.lop) + ' of ' + p.working + '</p>' +
      '<h3>Earnings</h3>' + rows([['Basic', p.basic], ['HRA', p.hra], ['Special allowance', p.special], ['Reimbursements', p.reimb]]) + '<h3 style="margin-top:12px">Deductions</h3>' + rows([['Provident Fund', p.pf], ['Professional Tax', p.pt], ['Income tax (TDS)', p.tds]]) +
      '<h2 style="text-align:right;margin-top:14px">Net pay: ' + inr(p.net) + '</h2><small class="muted">System-generated payslip. Tax figures are estimates.</small><div class="actions">' + btn('print', 'Print / Save PDF') + btn('closeModal', 'Close', 'primary') + '</div>');
  },
  print: function () { window.print(); },
  editRules: function () {
    var R = db.rules;
    form('Attendance rules', [req('start', 'Office starts', 'time', { value: R.start }), req('office', 'Office day (hours)', 'number', { value: R.office }), req('full', 'Full day (hours)', 'number', { value: R.full }), req('half', 'Half day (hours)', 'number', { value: R.half }), req('grace', 'Late allowed (minutes)', 'number', { value: R.grace }), req('allowance', 'Allowed times a month', 'number', { value: R.allowance })], function (v) {
      var n = { start: v.start, office: +v.office, full: +v.full, half: +v.half, grace: +v.grace, allowance: +v.allowance };
      if (!(n.half > 0 && n.full >= n.half && n.office >= n.full)) return 'Half day, full day and office day must go from smallest to largest.';
      load(); Object.assign(db.rules, n);
    });
  },
  setGeo: function () {
    position().then(function (p) { form('Office location', [req('radius', 'Allowed distance (metres)', 'number', { value: 200, full: true })], function (v) { if (!(+v.radius > 0)) return 'Enter a distance above zero.'; load(); db.geo = { lat: p.lat, lng: p.lng, radius: +v.radius }; }); }).catch(function (e) { toast(e.message); });
  },
  clearGeo: function () { load(); db.geo = null; save(); route(); },
  password: function () {
    form('Change password', [req('current', 'Current password', 'password', { full: true }), req('next', 'New password', 'password', { full: true })], function (v) {
      var problem = TarantaAuth.changePassword(v.current, v.next); if (problem) return problem; toast('Password changed.');
    });
  }
};

/* ---------- management pages and Taranta tools ---------- */
function csv(name, rows) {
  var clean = function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(function (r) { return r.map(clean).join(','); }).join('\n')], { type: 'text/csv' })); a.download = name; a.click();
}
var on = {};
var M = window.HRManage({
  esc: esc, btn: btn, table: table, head: head, stat: stat, bar: bar, badge: badge, req: req, form: form, fd: fd, inr: inr, ymd: ymd, uid: uid, csv: csv,
  db: function () { return db; }, save: save, load: load, toast: toast, tabs: tabs, tab: tab, nameOf: nameOf, structure: structure, takeHome: takeHome, completion: completion, requestTable: requestTable,
  route: function () { route(); }, people: function () { return people; }, refreshPeople: function () { people = TarantaAuth.list().filter(function (u) { return u.type === 'employee'; }); },
  onFilter: function (f) { on.filter = f; }, onStage: function (f) { on.stage = f; }, onTask: function (f) { on.task = f; }, onExempt: function (f) { on.exempt = f; }
});
if (admin) { Object.assign(PAGES, M.pages); Object.assign(A, M.actions); }

/* ---------- navigation ---------- */
var NAV = [['Me'], ['dashboard', '🏠', 'Dashboard'], ['myprofile', '👤', 'Complete profile'], ['attendance', '🕒', 'Attendance'], ['regularisation', '📝', 'Regularisation'], ['payroll', '💰', 'Payroll'], ['performance', '🎯', 'Performance'], ['expenses', '🧾', 'Expenses'], ['learning', '🎓', 'Learning'],
  ['Company'], ['announcements', '📢', 'Announcements'], ['helpdesk', '🎧', 'Helpdesk'], ['assets', '💻', 'Assets']];
if (admin) NAV = NAV.filter(function (n) { return n[0] !== 'myprofile'; }).concat([['Management'], ['employees', '👥', 'Employees'], ['recruitment', '🧲', 'Recruitment'], ['onboarding', '🚪', 'On/Offboarding'], ['salary', '💵', 'Salary method'], ['location', '📍', 'Office location'], ['settings', '⚙️', 'Settings']]);
// features that only Taranta had; they open in the software screens
var TOOLS = [['Taranta tools'], ['mybonus', '🏆', 'Targets & Bonus'], ['policies', '📚', 'Policy Library'], ['salary', '🧮', 'Salary Calculator']];
var can = function (id) { return TarantaFeatures.has(me, 'hrms', id); };
NAV = NAV.filter(function (n) { return !n[1] || admin || n[0] === 'dashboard' || can(n[0]); });
TOOLS = TOOLS.filter(function (n) { return !n[1] || can('t.' + n[0]); });
if (TOOLS.length === 1) TOOLS = [];
function pageId() { var id = location.hash.replace('#/', ''); return NAV.some(function (n) { return n[0] === id && n[1]; }) || id === 'profile' ? id : 'dashboard'; }
function route() {
  load();
  var id = pageId();
  $('#nav').innerHTML = NAV.map(function (n) { return n[1] ? '<a href="#/' + n[0] + '" class="' + (n[0] === id ? 'active' : '') + '"><span>' + n[1] + '</span>' + n[2] + '</a>' : '<div class="sec">' + n[0] + '</div>'; }).join('');
  $('#nav').innerHTML += TOOLS.map(function (n) { return n[1] ? '<a href="app.html#hrms/' + n[0] + '"><span>' + n[1] + '</span>' + n[2] + '</a>' : '<div class="sec">' + n[0] + '</div>'; }).join('');
  $('#main').innerHTML = PAGES[id]();
}
var others = me.modules.length > 1 ? btn('modules', '⇄ Modules', 'sm') : '';
$('#userbox').innerHTML = others + '<div class="who2"><b>' + esc(me.name) + '</b><br><small>' + esc(me.type.toUpperCase()) + ' · ' + esc(me.id) + '</small></div><a href="#/profile" class="avatar" title="My account">' + esc(me.name.split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase()) + '</a>' + btn('logout', 'Sign out', 'sm');

document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-act]'); if (b && A[b.dataset.act]) A[b.dataset.act](b.dataset.id, b.dataset.v);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
document.addEventListener('change', function (e) {
  if (e.target.dataset.change === 'month' && e.target.value) { pick.month = e.target.value; route(); }
  var set = e.target.dataset;
  if (admin && set.filter) return on.filter(set.filter, e.target.value);
  if (admin && set.stage) return on.stage(set.stage, e.target.value);
  if (admin && set.task) return on.task(set.task, e.target.checked);
  if (admin && set.exempt) return on.exempt(set.exempt, e.target.checked);
  var kind = e.target.dataset.doc, file = kind && e.target.files[0]; if (!file) return;
  if (!/^(image\/(png|jpe?g|webp|gif)|application\/pdf)$/.test(file.type) || file.size > 700 * 1024) return toast('Choose an image or PDF under 700 KB.');
  var r = new FileReader();
  r.onload = function () { load(); (db.docs[me.id] || (db.docs[me.id] = {}))[kind] = { name: file.name, data: r.result }; if (save()) toast('Uploaded.'); route(); };
  r.readAsDataURL(file);
});
window.addEventListener('hashchange', function () { document.body.classList.remove('menu'); closeModal(); route(); window.scrollTo(0, 0); });
window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
route();
})();
