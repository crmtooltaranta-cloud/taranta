(function () {
  var $ = function (id) { return document.getElementById(id); };
  var TYPES = {
    client:   { title: 'Client Sign In',   label: 'Client Login ID',   sub: 'Enter the login details your Taranta account manager gave you.', intro: 'Welcome, <em>partner.</em>', introText: 'Follow your hiring, shortlists and invoices in one place.' },
    admin:    { title: 'Administrator Sign In', label: 'Admin ID',  sub: 'Manage logins and choose who sees each module.',           intro: 'Manage <em>access.</em>',   introText: 'Add logins and decide which modules each person can open.' },
    employee: { title: 'Employee Sign In', label: 'Employee ID',       sub: 'Enter your employee credentials to open your workspace.',        intro: 'Welcome <em>back.</em>',    introText: 'Your people. Your progress. One place to run your workday.' }
  };
  var current = null;

  var home = function () { return TarantaAuth.session().type === 'admin' ? 'admin.html' : 'app.html'; };
  if (TarantaAuth.session()) { location.replace(home()); return; }

  function show(type) {
    current = TYPES[type] ? type : null;
    $('choose').hidden = !!current;
    $('signin').hidden = !current;
    $('error').textContent = '';
    if (!current) {
      $('introTitle').innerHTML = 'Sign in to <em>Taranta.</em>';
      $('introText').textContent = 'Choose how you would like to sign in. Your login ID and password are provided by your Taranta administrator.';
      return;
    }
    var t = TYPES[current];
    $('introTitle').innerHTML = t.intro;
    $('introText').textContent = t.introText;
    $('signinTitle').textContent = t.title;
    $('signinSub').textContent = t.sub;
    $('signinEyebrow').textContent = 'Step 2 of 2 · Secure access';
    $('uidLabel').textContent = t.label;
    $('uid').value = ''; $('pw').value = '';
    var s = TarantaAuth.sample(current);
    $('demo').innerHTML = s
      ? '<b>Demo access</b><span>ID: <code></code></span><span>Password: <code></code></span>'
      : '';
    if (s) { var c = $('demo').querySelectorAll('code'); c[0].textContent = s.id; c[1].textContent = s.password; }
    $('uid').focus();
  }

  function fromHash() { var h = location.hash.slice(1); show(TYPES[h] ? h : null); }

  document.querySelectorAll('.choice, .admin-link').forEach(function (b) {
    b.addEventListener('click', function () { location.hash = b.dataset.type; });
  });
  $('switchType').addEventListener('click', function () { history.pushState(null, '', location.pathname); show(null); });
  window.addEventListener('hashchange', fromHash);

  $('showPw').addEventListener('click', function () {
    var p = $('pw'), showing = p.type === 'text';
    p.type = showing ? 'password' : 'text';
    this.textContent = showing ? 'Show' : 'Hide';
  });

  var fails = 0, lockedUntil = 0;
  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('error');
    var wait = Math.ceil((lockedUntil - Date.now()) / 1000);
    if (wait > 0) { err.textContent = 'Too many tries. Please wait ' + wait + ' seconds.'; return; }
    if (!$('uid').value.trim() || !$('pw').value) { err.textContent = 'Please enter your ID and password.'; return; }
    if (TarantaAuth.login(current, $('uid').value, $('pw').value)) { location.replace(home()); return; }
    fails++;
    if (fails >= 5) { lockedUntil = Date.now() + 30000; fails = 0; err.textContent = 'Too many tries. Please wait 30 seconds.'; }
    else err.textContent = 'Incorrect ID or password. Please try again.';
    $('pw').value = ''; $('pw').focus();
  });

  fromHash();
})();
