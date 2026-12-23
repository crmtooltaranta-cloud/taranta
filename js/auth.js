/* Taranta sign-in (demo version).
   The accounts below are SAMPLES for the demo. In the finished product the administrator
   creates real accounts and they are checked on a server, never stored in this file. */
(function () {
  var USERS = [
    { type: 'client',   id: 'client', password: 'Client@123',   name: 'Sample Client' },
    { type: 'employee', id: 'EMP001', password: 'Employee@123', name: 'Sample Employee' }
  ];
  var KEY = 'taranta-session';

  function session() {
    try {
      var s = JSON.parse(sessionStorage.getItem(KEY));
      return s && (s.type === 'client' || s.type === 'employee') ? s : null;
    } catch (e) { return null; }
  }

  window.TarantaAuth = {
    session: session,
    samples: function (type) { return USERS.filter(function (u) { return u.type === type; }); },
    login: function (type, id, password) {
      id = String(id || '').trim().toLowerCase();
      for (var i = 0; i < USERS.length; i++) {
        var u = USERS[i];
        if (u.type === type && u.id.toLowerCase() === id && u.password === password) {
          sessionStorage.setItem(KEY, JSON.stringify({ type: u.type, id: u.id, name: u.name }));
          return true;
        }
      }
      return false;
    },
    logout: function () { sessionStorage.removeItem(KEY); }
  };
})();
