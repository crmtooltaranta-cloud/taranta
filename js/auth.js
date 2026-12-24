/* Taranta sign-in (demo version).
   The accounts below are SAMPLES for the demo. Changes made on the admin screen are saved only
   in this browser. The finished product needs a server to hold accounts and check passwords. */
(function () {
  var MODULES = ['hrms', 'crm', 'ats'];
  var DEFAULTS = [
    { type: 'client',   id: 'client', password: 'Client@123',   name: 'Sample Client',   modules: ['crm'] },
    { type: 'employee', id: 'EMP001', password: 'Employee@123', name: 'Sample Employee', modules: ['hrms', 'ats'] },
    // the administrator's password is kept only as a salted hash, never as text
    { type: 'admin', id: 'Tarantaadmin', salt: '1c6ae72c38d36b2de101c7d62ae9c8cb', hash: '2a649c67307a887f657f92a816a0ef87cb47c02695ad0995a4135c14e99ead1a', name: 'Administrator', modules: MODULES }
  ];
  var KEY = 'taranta-session', STORE = 'taranta-users';

  function users() {
    var fresh = JSON.parse(JSON.stringify(DEFAULTS));
    try {
      var list = JSON.parse(localStorage.getItem(STORE));
      if (Array.isArray(list) && list.length) {
        // there is one administrator: an older saved admin account is replaced by the current one
        var admin = fresh.filter(function (u) { return u.type === 'admin'; })[0];
        var saved = list.filter(function (u) { return u.type === 'admin' && u.id === admin.id && u.hash; })[0];
        return list.filter(function (u) { return u.type !== 'admin' && u.id.toLowerCase() !== admin.id.toLowerCase(); }).concat(saved || admin);
      }
    } catch (e) {}
    return fresh;
  }

  /* SHA-256, so that a password can be checked without being stored */
  function sha256(text) {
    var bytes = unescape(encodeURIComponent(text)), words = [], i, j, k = [], h = [], primes = 0, n = 2;
    var frac = function (x) { return ((x - Math.floor(x)) * 4294967296) | 0; };
    for (; primes < 64; n++) {
      for (j = 2; j * j <= n && n % j; j++);
      if (j * j > n) { if (primes < 8) h[primes] = frac(Math.sqrt(n)); k[primes++] = frac(Math.cbrt(n)); }
    }
    for (i = 0; i < bytes.length; i++) words[i >> 2] |= bytes.charCodeAt(i) << (24 - i % 4 * 8);
    words[bytes.length >> 2] |= 128 << (24 - bytes.length % 4 * 8);
    var total = ((bytes.length + 8) >> 6) * 16 + 16;
    words[total - 1] = bytes.length * 8;
    var r = function (x, s) { return (x >>> s) | (x << (32 - s)); };
    for (var o = 0; o < total; o += 16) {
      var w = [], v = h.slice();
      for (i = 0; i < 64; i++) {
        w[i] = i < 16 ? words[o + i] | 0 : (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
        var t1 = (v[7] + (r(v[4], 6) ^ r(v[4], 11) ^ r(v[4], 25)) + ((v[4] & v[5]) ^ (~v[4] & v[6])) + k[i] + w[i]) | 0;
        var t2 = ((r(v[0], 2) ^ r(v[0], 13) ^ r(v[0], 22)) + ((v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]))) | 0;
        v.pop(); v.unshift((t1 + t2) | 0); v[4] = (v[4] + t1) | 0;
      }
      for (i = 0; i < 8; i++) h[i] = (h[i] + v[i]) | 0;
    }
    return h.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  function scramble(password, salt) {
    var v = sha256(salt + password);
    for (var i = 0; i < 20000; i++) v = sha256(v + salt);
    return v;
  }
  function matches(u, password) { return u.hash ? scramble(password, u.salt) === u.hash : u.password === password; }
  function save(list) { localStorage.setItem(STORE, JSON.stringify(list)); }
  function find(list, id) {
    id = String(id || '').trim().toLowerCase();
    return list.filter(function (u) { return u.id.toLowerCase() === id; })[0];
  }

  // the session only remembers who signed in; access is read fresh so admin changes apply
  function session() {
    try {
      var u = find(users(), JSON.parse(sessionStorage.getItem(KEY)).id);
      return u && !u.blocked ? { type: u.type, id: u.id, name: u.name, modules: u.type === 'admin' ? MODULES : u.modules, features: u.features } : null;
    } catch (e) { return null; }
  }

  // modules follow from the ticked features
  function give(u, features) {
    if (!features.length) return 'Tick at least one feature.';
    u.features = features.slice();
    u.modules = MODULES.filter(function (m) { return features.some(function (f) { return f.indexOf(m + ':') === 0; }); });
    return '';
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
      if (!u || u.blocked || u.type !== type || !matches(u, password)) return false;
      sessionStorage.setItem(KEY, JSON.stringify({ id: u.id }));
      return true;
    },
    logout: function () { sessionStorage.removeItem(KEY); },
    changePassword: function (current, next) {
      var s = session(), list = users(), u = s && find(list, s.id);
      if (!u || !matches(u, current)) return 'The current password is not correct.';
      if (String(next).length < 8) return 'The new password needs at least 8 characters.';
      if (u.hash) u.hash = scramble(next, u.salt); else u.password = next;
      save(list); return '';
    },

    /* administrator only */
    list: function () { return isAdmin() ? users() : []; },
    add: function (user) {
      if (!isAdmin()) return 'Only the administrator can do this.';
      var list = users(), id = String(user.id || '').trim(), name = String(user.name || '').trim();
      if (!name || !id || !user.password) return 'Enter a name, login ID and password.';
      if (user.password.length < 8) return 'The password needs at least 8 characters.';
      if (user.type !== 'client' && user.type !== 'employee') return 'Choose company or employee.';
      if (find(list, id)) return 'That login ID is already used.';
      var u = { type: user.type, id: id, password: user.password, name: name, contact: user.contact || '', email: user.email || '', phone: user.phone || '',
        created: new Date().toISOString().slice(0, 10), modules: user.type === 'client' ? ['crm'] : ['hrms', 'ats'] };
      if (user.features) { var problem = give(u, user.features); if (problem) return problem; }
      list.push(u); save(list); return '';
    },
    setAccess: function (id, features) {
      var list = users(), u = find(list, id);
      if (!isAdmin() || !u || u.type === 'admin') return 'Not allowed.';
      var problem = give(u, features); if (problem) return problem;
      save(list); return '';
    },
    update: function (id, changes) {
      var list = users(), u = find(list, id);
      if (!isAdmin() || !u || u.type === 'admin') return 'Not allowed.';
      if (changes.password && changes.password.length < 8) return 'The password needs at least 8 characters.';
      if ('name' in changes && !String(changes.name).trim()) return 'Enter a name.';
      ['name', 'contact', 'email', 'phone'].forEach(function (k) { if (k in changes) u[k] = changes[k]; });
      if (changes.password) u.password = changes.password;
      if ('blocked' in changes) u.blocked = !!changes.blocked;
      save(list); return '';
    },    remove: function (id) {
      var list = users(), u = find(list, id);
      if (!isAdmin() || !u || u.type === 'admin') return;
      save(list.filter(function (x) { return x !== u; }));
    }
  };
})();
