/* Taranta sign-in (demo version).
   The accounts below are SAMPLES for the demo. Changes made on the admin screen are saved only
   in this browser. The finished product needs a server to hold accounts and check passwords. */
(function () {
  var MODULES = ['hrms', 'crm', 'ats'];
  var DEFAULTS = [
    { type: 'client',   id: 'client', password: 'Client@123',   name: 'Sample Client',   modules: ['crm'] },
    { type: 'employee', id: 'EMP001', password: 'Employee@123', name: 'Sample Employee', modules: ['hrms', 'ats'] },
    { type: 'admin',    id: 'admin',  password: 'Admin@123',    name: 'Administrator',   modules: MODULES }
  ];
  var KEY = 'taranta-session', STORE = 'taranta-users';

  function users() {
    try {
      var list = JSON.parse(localStorage.getItem(STORE));
      if (Array.isArray(list) && list.length) return list;
    } catch (e) {}
    return JSON.parse(JSON.stringify(DEFAULTS));
  }
  function save(list) { localStorage.setItem(STORE, JSON.stringify(list)); }
  function find(list, id) {
    id = String(id || '').trim().toLowerCase();
    return list.filter(function (u) { return u.id.toLowerCase() === id; })[0];
  }

  // the session only remembers who signed in; access is read fresh so admin changes apply
  function session() {
    try {
      var u = find(users(), JSON.parse(sessionStorage.getItem(KEY)).id);
      return u ? { type: u.type, id: u.id, name: u.name, modules: u.type === 'admin' ? MODULES : u.modules } : null;
    } catch (e) { return null; }
  }

  function isAdmin() { var s = session(); return !!s && s.type === 'admin'; }

  window.TarantaAuth = {
    session: session,
    // only the built-in sample accounts are ever shown on the login page
    sample: function (type) {
      return DEFAULTS.filter(function (d) {
        var u = find(users(), d.id);
        return d.type === type && u && u.type === type && u.password === d.password;
      })[0];
    },
    login: function (type, id, password) {
      var u = find(users(), id);
      if (!u || u.type !== type || u.password !== password) return false;
      sessionStorage.setItem(KEY, JSON.stringify({ id: u.id }));
      return true;
    },
    logout: function () { sessionStorage.removeItem(KEY); },

    /* administrator only */
    list: function () { return isAdmin() ? users() : []; },
    add: function (user) {
      if (!isAdmin()) return 'Only the administrator can do this.';
      var list = users(), id = String(user.id || '').trim(), name = String(user.name || '').trim();
      if (!name || !id || !user.password) return 'Enter a name, login ID and password.';
      if (user.password.length < 8) return 'The password needs at least 8 characters.';
      if (user.type !== 'client' && user.type !== 'employee') return 'Choose client or employee.';
      if (find(list, id)) return 'That login ID is already used.';
      list.push({ type: user.type, id: id, password: user.password, name: name, modules: user.type === 'client' ? ['crm'] : ['hrms', 'ats'] });
      save(list); return '';
    },
    setModules: function (id, modules) {
      var list = users(), u = find(list, id);
      if (!isAdmin() || !u || u.type === 'admin') return 'Not allowed.';
      var picked = MODULES.filter(function (m) { return modules.indexOf(m) > -1; });
      if (!picked.length) return 'Each user needs at least one module.';
      u.modules = picked; save(list); return '';
    },
    remove: function (id) {
      var list = users(), u = find(list, id);
      if (!isAdmin() || !u || u.type === 'admin') return;
      save(list.filter(function (x) { return x !== u; }));
    }
  };
})();
