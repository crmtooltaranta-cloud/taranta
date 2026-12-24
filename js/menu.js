/* Side menus: each group heading opens its submenu on click. One group is open at a time.
   Works on the admin panel, the HR portal and the module screens. */
(function () {
  var nav = document.getElementById('nav') || document.getElementById('side');
  if (!nav) return;
  var ALWAYS = /^(overview|logins & access|platform|account|my data)$/i;
  var open = '', lastActive = '';

  var style = document.createElement('style');
  style.textContent = '.fold{cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:9px 10px!important;margin:6px 0 2px!important;border-radius:8px;user-select:none}' +
    '.fold:hover,.fold:focus-visible{background:#ffffff12;color:#fff}.fold::after{content:"▸";font-size:13px}.fold[aria-expanded=true]::after{content:"▾"}.folded{display:none!important}';
  document.head.appendChild(style);

  function groups() {
    return Array.prototype.filter.call(nav.querySelectorAll('.sec, h3'), function (h) { return !ALWAYS.test(h.textContent.trim()); }).map(function (h) {
      var links = [];
      for (var el = h.nextElementSibling; el && el.tagName === 'A'; el = el.nextElementSibling) links.push(el);
      return { head: h, name: h.textContent.trim(), links: links };
    }).filter(function (g) { return g.links.length; });
  }
  function apply() {
    var list = groups();
    // going to a page in another group opens that group
    var active = nav.querySelector('a.active, a.on'), href = active ? active.getAttribute('href') : '';
    if (href !== lastActive) {
      lastActive = href;
      list.forEach(function (g) { if (g.links.indexOf(active) > -1) open = g.name; });
    }
    list.forEach(function (g) {
      var show = g.name === open;
      g.head.classList.add('fold');
      g.head.setAttribute('role', 'button');
      g.head.setAttribute('tabindex', '0');
      g.head.setAttribute('aria-expanded', show);
      g.links.forEach(function (a) { a.classList.toggle('folded', !show); });
    });
  }
  function toggle(head) {
    var name = head.textContent.trim();
    open = open === name ? '' : name;
    apply();
  }
  nav.addEventListener('click', function (e) { var h = e.target.closest('.fold'); if (h) toggle(h); });
  nav.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('fold')) { e.preventDefault(); toggle(e.target); }
  });
  // the pages redraw their menus, so fold them again each time
  new MutationObserver(apply).observe(nav, { childList: true, subtree: true });
  apply();
})();
