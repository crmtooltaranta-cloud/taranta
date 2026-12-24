/* HR management pages (administrator): employees, recruitment, on/offboarding, salary method,
   office location and settings. Loaded before hrms.js, which calls this with its helpers. */
window.HRManage = function (H) {
'use strict';
var esc = H.esc, btn = H.btn, table = H.table, head = H.head, stat = H.stat, bar = H.bar, badge = H.badge, req = H.req, form = H.form, fd = H.fd, inr = H.inr, ymd = H.ymd, uid = H.uid;
var db = function () { return H.db(); };
var people = H.people, nameOf = H.nameOf, save = H.save, load = H.load, route = H.route, toast = H.toast, tabs = H.tabs, tab = H.tab;
var STAGES = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];
var ONBOARD = ['Collect documents', 'Create work email', 'Assign laptop', 'HR orientation', 'Meet the team'];
var OFFBOARD = ['Knowledge handover', 'Return company assets', 'Remove system access', 'Full and final settlement', 'Exit interview'];
var emp = function (id) { return db().emp[id] || {}; };
var search = { text: '', dept: '', status: '' };
var options = function (list, blank) { return [['', blank || '— Select —']].concat(list); };
var checklist = function (id, kind, titles) { titles.forEach(function (t) { db().tasks.push({ id: uid(), emp: id, kind: kind, title: t, done: '' }); }); };

/* ---------- employees ---------- */
function fields(id, pre) {
  var e = id ? emp(id) : (pre || {});
  var list = id ? [] : [req('name', 'Full name', 'text', { value: e.name }), req('uid', 'Employee ID', 'text'), req('password', 'Password (8 or more characters)', 'text', { full: true })];
  return list.concat([
    { name: 'email', label: 'Work email', type: 'email', value: e.email }, { name: 'phone', label: 'Phone', value: e.phone },
    { name: 'designation', label: 'Designation', value: e.designation }, { name: 'dept', label: 'Department', type: 'select', options: options(db().departments), value: e.dept },
    { name: 'manager', label: 'Reporting manager', type: 'select', options: options(people().filter(function (p) { return p.id !== id; }).map(function (p) { return [p.id, p.name]; }), '— None —'), value: e.manager },
    { name: 'join', label: 'Joining date', type: 'date', value: e.join || ymd() }, { name: 'dob', label: 'Date of birth', type: 'date', value: e.dob },
    { name: 'kind', label: 'Employment type', type: 'select', options: ['Full-time', 'Part-time', 'Contract', 'Intern'], value: e.kind },
    { name: 'worktype', label: 'Work type', type: 'select', options: ['Office', 'Work from home', 'Hybrid'], value: e.worktype }
  ]);
}
function addEmployee(pre, after) {
  form('Add employee', fields(null, pre), function (v) {
    var problem = TarantaAuth.add({ type: 'employee', name: v.name, id: v.uid, password: v.password });
    if (problem) return problem;
    var id = v.uid; delete v.uid; delete v.password; delete v.name;
    load(); db().emp[id] = v; checklist(id, 'onboarding', ONBOARD); if (after) after();
    H.refreshPeople(); toast('Employee created. Share the login ID and password with them.');
  }, 'They sign in on the Employee Login page with this ID and password.');
}
var P = {}, A = {};
P.employees = function () {
  var t = tabs('employees', [['list', 'Directory'], ['org', 'Org chart']]);
  var all = people(), body;
  if (tab.employees === 'org') {
    var ids = all.map(function (p) { return p.id; }), seen = {};
    var node = function (p) {
      if (seen[p.id]) return ''; seen[p.id] = 1;
      var kids = all.filter(function (k) { return emp(k.id).manager === p.id; });
      return '<li><b>' + esc(p.name) + '</b> <span class="muted">' + esc(emp(p.id).designation || '') + '</span>' + (kids.length ? '<ul>' + kids.map(node).join('') + '</ul>' : '') + '</li>';
    };
    var roots = all.filter(function (p) { return ids.indexOf(emp(p.id).manager) < 0; });
    // anyone left out by a circular reporting line is still listed
    body = '<div class="card tree"><ul>' + roots.map(node).join('') + all.map(node).join('') + '</ul></div>';
  } else {
    var rows = all.filter(function (p) {
      var e = emp(p.id), q = search.text.toLowerCase();
      return (!q || (p.name + ' ' + p.id + ' ' + (e.email || '') + ' ' + (e.designation || '')).toLowerCase().indexOf(q) > -1) && (!search.dept || e.dept === search.dept) && (!search.status || (e.status || 'active') === search.status);
    });
    var sel = function (name, list, blank) { return '<select data-filter="' + name + '" aria-label="' + blank + '">' + options(list, blank).map(function (o) { o = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(o[0]) + '"' + (search[name] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    body = '<div class="card"><div class="toolbar"><input data-filter="text" placeholder="Search name, email, ID…" value="' + esc(search.text) + '" aria-label="Search">' + sel('dept', db().departments, 'All departments') + sel('status', [['active', 'Active'], ['notice', 'On notice'], ['exited', 'Exited']], 'All statuses') + btn('exportEmps', 'Export CSV') + '</div>' +
      table([['ID', function (p) { return esc(p.id); }], ['Employee', function (p) { return '<b>' + esc(p.name) + '</b><br><small class="muted">' + esc(emp(p.id).email || '') + '</small>'; }],
        ['Designation', function (p) { return esc(emp(p.id).designation || '—'); }], ['Department', function (p) { return esc(emp(p.id).dept || '—'); }], ['Manager', function (p) { return emp(p.id).manager ? esc(nameOf(emp(p.id).manager)) : '—'; }],
        ['Joined', function (p) { return fd(emp(p.id).join); }], ['Profile', function (p) { return H.completion(p.id) + '%'; }], ['Status', function (p) { var s = emp(p.id).status || 'active'; return badge(s === 'active' ? 'present' : s === 'notice' ? 'pending' : 'rejected', s); }],
        ['', function (p) { return btn('editEmp', 'Edit', 'sm', p.id) + (emp(p.id).status ? '' : ' ' + btn('offboard', 'Offboard', 'sm', p.id)); }]], rows, 'No employees match.') + '</div>';
  }
  return head('Employees', all.filter(function (p) { return emp(p.id).status !== 'exited'; }).length + ' active people', btn('addEmp', '+ Add employee', 'primary')) + t + body;
};
A.addEmp = function () { addEmployee(); };
A.editEmp = function (id) { form('Edit ' + nameOf(id), fields(id), function (v) { load(); db().emp[id] = Object.assign(emp(id), v); }); };
A.offboard = function (id) {
  form('Start offboarding — ' + nameOf(id), [req('exit', 'Last working day', 'date', { value: ymd(), full: true })], function (v) {
    load(); db().emp[id] = Object.assign(emp(id), { status: 'notice', exit: v.exit }); checklist(id, 'offboarding', OFFBOARD);
  });
};
A.exportEmps = function () {
  H.csv('employees.csv', [['ID', 'Name', 'Email', 'Phone', 'Designation', 'Department', 'Joined', 'Status']].concat(people().map(function (p) { var e = emp(p.id); return [p.id, p.name, e.email || '', e.phone || '', e.designation || '', e.dept || '', e.join || '', e.status || 'active']; })));
};
H.onFilter(function (name, value) { search[name] = value; route(); var el = document.querySelector('[data-filter=text]'); if (name === 'text' && el) { el.focus(); el.setSelectionRange(value.length, value.length); } });

/* ---------- recruitment ---------- */
var job = function (id) { return db().jobs.filter(function (j) { return j.id === id; })[0] || {}; };
P.recruitment = function () {
  var t = tabs('recruitment', [['pipe', 'Candidate pipeline'], ['jobs', 'Job openings']]);
  if (tab.recruitment === 'jobs') return head('Recruitment', 'Open positions', btn('addJob', '+ New job', 'primary')) + t + '<div class="card">' + table([['Title', function (j) { return '<b>' + esc(j.title) + '</b>'; }], ['Department', function (j) { return esc(j.dept || '—'); }], ['Openings', function (j) { return j.openings; }], ['Location', function (j) { return esc(j.location); }],
    ['Candidates', function (j) { return db().cands.filter(function (c) { return c.job === j.id; }).length; }], ['Status', function (j) { return badge(j.status); }], ['', function (j) { return btn('toggleJob', j.status === 'open' ? 'Close' : 'Reopen', 'sm', j.id); }]], db().jobs, 'No job openings.') + '</div>';
  return head('Recruitment', 'Move candidates through the hiring funnel', btn('addCand', '+ Add candidate', 'primary')) + t + '<div class="kanban">' + STAGES.map(function (s) {
    var list = db().cands.filter(function (c) { return c.stage === s; });
    return '<div class="kcol"><h3>' + s + ' <span class="badge">' + list.length + '</span></h3>' + list.map(function (c) {
      return '<div class="kcard"><b>' + esc(c.name) + '</b><br><span class="muted">' + esc(job(c.job).title || '') + '</span><br><small>' + esc(c.email) + (c.ctc ? ' · ' + inr(c.ctc) : '') + '</small>' +
        (s === 'Hired' ? '' : '<select data-stage="' + c.id + '" aria-label="Stage">' + STAGES.filter(function (x) { return x !== 'Hired'; }).map(function (x) { return '<option' + (x === s ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' + (s === 'Offer' ? btn('hire', 'Hire → create employee', 'sm ok', c.id) : '')) + '</div>';
    }).join('') + '</div>';
  }).join('') + '</div>';
};
A.addJob = function () { form('New job', [req('title', 'Title'), { name: 'dept', label: 'Department', type: 'select', options: options(db().departments) }, req('openings', 'Openings', 'number', { value: 1 }), req('location', 'Location')], function (v) { load(); db().jobs.push(Object.assign(v, { id: uid(), openings: Math.max(1, +v.openings || 1), status: 'open' })); }); };
A.toggleJob = function (id) { load(); db().jobs.forEach(function (j) { if (j.id === id) j.status = j.status === 'open' ? 'closed' : 'open'; }); save(); route(); };
A.addCand = function () {
  var open = db().jobs.filter(function (j) { return j.status === 'open'; });
  if (!open.length) return toast('Create an open job first (Job openings tab).');
  form('Add candidate', [req('name', 'Name'), req('email', 'Email', 'email'), { name: 'phone', label: 'Phone' }, req('job', 'Job', 'select', { options: open.map(function (j) { return [j.id, j.title]; }) }), { name: 'ctc', label: 'Expected CTC (₹)', type: 'number' }], function (v) { load(); db().cands.push(Object.assign(v, { id: uid(), ctc: +v.ctc || 0, stage: 'Applied' })); });
};
H.onStage(function (id, stage) { load(); db().cands.forEach(function (c) { if (c.id === id) c.stage = stage; }); save(); route(); });
A.hire = function (id) {
  var c = db().cands.filter(function (x) { return x.id === id; })[0]; if (!c) return;
  addEmployee({ name: c.name, email: c.email, phone: c.phone, designation: job(c.job).title, dept: job(c.job).dept }, function () { db().cands.forEach(function (x) { if (x.id === id) x.stage = 'Hired'; }); });
};

/* ---------- onboarding / offboarding ---------- */
P.onboarding = function () {
  var t = tabs('onboarding', [['requests', 'Requests'], ['onboarding', 'Onboarding'], ['offboarding', 'Offboarding']]), kind = tab.onboarding;
  if (kind === 'requests') return head('Employee requests', 'Resignations, transfers and work type changes') + t + '<div class="card">' + H.requestTable(db().requests.filter(function (r) { return r.type !== 'punch' && r.type !== 'visit'; }), true) + '</div>';
  var cards = people().map(function (p) {
    var list = db().tasks.filter(function (x) { return x.emp === p.id && x.kind === kind; });
    if (!list.length || (kind === 'offboarding' && emp(p.id).status === 'exited')) return '';
    var done = list.filter(function (x) { return x.done; }).length;
    return '<div class="card"><div class="row"><h2>' + esc(p.name) + ' <small class="muted">' + esc(p.id) + '</small></h2><b>' + done + '/' + list.length + '</b></div>' + bar(done / list.length * 100) +
      list.map(function (x) { return '<label class="check"><input type="checkbox" data-task="' + x.id + '"' + (x.done ? ' checked' : '') + '> ' + esc(x.title) + (x.done ? ' <small class="muted">' + fd(x.done) + '</small>' : '') + '</label>'; }).join('') +
      btn('addTask', '+ Add task', 'sm', p.id, kind) + (kind === 'offboarding' && done === list.length ? ' ' + btn('completeExit', 'Complete exit', 'sm danger', p.id) : '') + '</div>';
  }).join('');
  return head(kind === 'onboarding' ? 'Onboarding' : 'Offboarding', kind === 'onboarding' ? 'A checklist is created when you add an employee' : 'Start offboarding from the Employees page') + t + (cards || '<div class="card muted">No active checklists.</div>');
};
H.onTask(function (id, on) { load(); db().tasks.forEach(function (x) { if (x.id === id) x.done = on ? ymd() : ''; }); save(); route(); });
A.addTask = function (id, kind) { form('Add task', [req('title', 'Task', 'text', { full: true })], function (v) { load(); checklist(id, kind, [v.title]); }); };
A.completeExit = function (id) {
  form('Complete exit — ' + nameOf(id), [req('sure', 'This removes their login', 'select', { options: [['', 'Choose…'], ['yes', 'Yes, complete the exit']], full: true })], function () {
    load(); db().emp[id] = Object.assign(emp(id), { status: 'exited', name: nameOf(id) }); TarantaAuth.remove(id);
  });
};

/* ---------- salary method ---------- */
P.salary = function () {
  return head('Salary method', 'Annual CTC or annual in-hand for each employee') +
    '<div class="card"><p class="muted"><b>Annual CTC</b>: take-home is worked out after PF, professional tax and income tax. <b>Annual in-hand</b>: you enter the yearly take-home and the CTC is worked out for you.</p>' +
    table([['Employee', function (p) { return '<b>' + esc(p.name) + '</b>'; }], ['Basis', function (p) { return H.structure(p.id).basis === 'inhand' ? 'Annual in-hand' : 'Annual CTC'; }], ['Annual CTC', function (p) { return inr(H.structure(p.id).ctc); }], ['In-hand / month', function (p) { return '<b>' + inr(H.takeHome(H.structure(p.id).ctc) / 12) + '</b>'; }], ['', function (p) { return btn('setCtc', 'Change', 'sm', p.id); }]], people(), 'No employees yet.') + '</div>' +
    '<div class="card"><h2>Recent salary changes</h2>' + table([['When', function (x) { return fd(x.date); }], ['Employee', function (x) { return esc(nameOf(x.emp)); }], ['Change', function (x) { return esc(x.text); }]], db().salaryLog.slice(-10).reverse(), 'No changes yet.') + '</div>';
};

/* ---------- office location ---------- */
P.location = function () {
  var g = db().geo;
  return head('Office location', g ? 'Employees can punch in and out only within ' + g.radius + ' m of this point' : 'Not set: employees can punch from anywhere') +
    '<div class="card"><h2>📍 Office</h2><p class="muted">' + (g ? g.lat.toFixed(5) + ', ' + g.lng.toFixed(5) + ' · <a href="https://www.google.com/maps?q=' + +g.lat + ',' + +g.lng + '" target="_blank" rel="noopener">open map</a>' : 'Stand at the office entrance, then use your current location.') + '</p><div class="actions" style="justify-content:flex-start">' + btn('setGeo', 'Use my current location', 'primary') + (g ? btn('clearGeo', 'Turn off') : '') + '</div></div>' +
    '<div class="card"><h2>🛰️ Can punch from anywhere</h2>' + (people().map(function (p) { return '<label class="check"><input type="checkbox" data-exempt="' + esc(p.id) + '"' + (emp(p.id).anywhere ? ' checked' : '') + '> ' + esc(p.name) + '</label>'; }).join('') || '<p class="muted">No employees yet.</p>') + '</div>';
};
H.onExempt(function (id, on) { load(); db().emp[id] = Object.assign(emp(id), { anywhere: on }); save(); route(); });

/* ---------- settings ---------- */
var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var BASIS = { working: 'The month\'s working days', '30': 'A fixed 30-day month', '31': 'A fixed 31-day month', calendar: 'The actual days of the month' };
P.settings = function () {
  var R = db().rules;
  return head('Settings', 'Organisation configuration') + '<div class="grid g2"><div class="card"><div class="row"><h2>Departments</h2>' + btn('addDept', '+ Add', 'sm primary') + '</div>' + table([['Name', function (d) { return esc(d); }], ['', function (d) { return btn('delDept', 'Delete', 'sm', d); }]], db().departments) + '</div>' +
    '<div class="card"><div class="row"><h2>Leave policy</h2>' + btn('addType', '+ Add type', 'sm primary') + '</div>' + table([['Type', function (t) { return esc(t[0]); }], ['Days / year', function (t) { return t[1] || 'Unlimited'; }], ['', function (t) { return btn('editType', 'Edit', 'sm', t[0]) + (t[0] === 'Work From Home' ? '' : ' ' + btn('delType', 'Delete', 'sm', t[0])); }]], db().leaveTypes) + '</div></div>' +
    '<div class="card"><div class="row"><h2>Attendance rules</h2>' + btn('editRules', 'Edit', 'sm primary') + '</div><dl class="kv"><dt>Office starts</dt><dd>' + R.start + '</dd><dt>Office day</dt><dd>' + R.office + ' hours</dd><dt>Full day / half day</dt><dd>' + R.full + ' / ' + R.half + ' hours</dd><dt>Late allowed</dt><dd>' + R.grace + ' minutes, ' + R.allowance + ' times a month</dd>' +
    '<dt>Weekly off days</dt><dd>' + (db().weekend.map(function (d) { return DAYS[d]; }).join(', ') || 'None') + ' ' + btn('weekend', 'Change', 'sm') + '</dd><dt>Salary counted over</dt><dd>' + BASIS[R.salaryDays || 'working'] + ' ' + btn('salaryDays', 'Change', 'sm') + '</dd><dt>Salary date</dt><dd>Day ' + R.salaryDay + ' ' + btn('salaryDay', 'Change', 'sm') + '</dd></dl></div>' +
    '<div class="card"><div class="row"><h2>Holidays</h2>' + btn('addHoliday', '+ Add holiday', 'sm primary') + '</div>' + table([['Date', function (h) { return fd(h.date); }], ['Holiday', function (h) { return esc(h.name); }], ['', function (h) { return btn('delHoliday', 'Delete', 'sm', h.date); }]], db().holidays.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })) + '</div>';
};
A.addDept = function () { form('Add department', [req('name', 'Name', 'text', { full: true })], function (v) { load(); if (db().departments.indexOf(v.name) > -1) return 'That department already exists.'; db().departments.push(v.name); }); };
A.delDept = function (name) { load(); db().departments = db().departments.filter(function (d) { return d !== name; }); save(); route(); };
function typeForm(old) {
  var t = db().leaveTypes.filter(function (x) { return x[0] === old; })[0] || ['', 12];
  form(old ? 'Edit leave type' : 'Add leave type', (old ? [] : [req('name', 'Name', 'text', { full: true })]).concat(req('days', 'Days a year (0 = unlimited)', 'number', { value: t[1], full: true })), function (v) {
    load(); var name = old || v.name, days = Math.max(0, Math.round(+v.days || 0));
    if (!old && db().leaveTypes.some(function (x) { return x[0] === name; })) return 'That leave type already exists.';
    if (old) db().leaveTypes.forEach(function (x) { if (x[0] === old) x[1] = days; }); else db().leaveTypes.push([name, days]);
  });
}
A.addType = function () { typeForm(); };
A.editType = function (name) { typeForm(name); };
A.delType = function (name) { load(); db().leaveTypes = db().leaveTypes.filter(function (t) { return t[0] !== name; }); save(); route(); };
A.weekend = function () {
  form('Weekly off days', DAYS.map(function (d, i) { return { name: 'd' + i, label: d, type: 'select', options: [['', 'Working day'], ['1', 'Off']], value: db().weekend.indexOf(i) > -1 ? '1' : '' }; }), function (v) {
    var off = DAYS.map(function (d, i) { return i; }).filter(function (i) { return v['d' + i]; });
    if (off.length > 6) return 'At least one day must be a working day.';
    load(); db().weekend = off;
  });
};
A.salaryDays = function () { form('Salary counted over', [req('v', 'Method', 'select', { options: Object.keys(BASIS).map(function (k) { return [k, BASIS[k]]; }), value: db().rules.salaryDays || 'working', full: true })], function (x) { load(); db().rules.salaryDays = x.v; }); };
A.salaryDay = function () { form('Salary date', [req('v', 'Day of the next month (1–28)', 'number', { value: db().rules.salaryDay, full: true })], function (x) { if (!(x.v >= 1 && x.v <= 28)) return 'Enter a day from 1 to 28.'; load(); db().rules.salaryDay = Math.round(+x.v); }); };

var birthdays = function () {
  var m = ymd().slice(5, 7);
  return people().filter(function (p) { return (emp(p.id).dob || '').slice(5, 7) === m; }).map(function (p) { return '<div class="item">' + esc(p.name) + ' <span class="muted">· ' + fd(emp(p.id).dob).slice(0, 6) + '</span></div>'; }).join('') || '<span class="muted">None</span>';
};
var byDept = function () {
  var all = people().filter(function (p) { return emp(p.id).status !== 'exited'; });
  return db().departments.concat('').map(function (d) {
    var n = all.filter(function (p) { return (emp(p.id).dept || '') === d; }).length;
    return n ? '<div class="item"><div class="row"><span>' + esc(d || 'No department') + '</span><b>' + n + '</b></div>' + bar(n / all.length * 100) + '</div>' : '';
  }).join('') || '<span class="muted">No employees yet.</span>';
};
return { pages: P, actions: A, birthdays: birthdays, byDept: byDept };
};
