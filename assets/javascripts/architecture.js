/* The Architecture page (website/arch.py): the links of a selected file on the map of
   scripts and modules. The page carries the data (#manul-arch-data) and the drawing;
   without this script the two figures still read as they are. */
(function () {
  var NS = 'http://www.w3.org/2000/svg';

  function init() {
    var fig = document.getElementById('manul-arch');
    var src = document.getElementById('manul-arch-data');
    var svg = document.getElementById('manul-arch-map');
    var detail = document.getElementById('manul-arch-detail');
    if (!fig || !src || !svg || !detail || fig.getAttribute('data-ready')) return;
    fig.setAttribute('data-ready', '1');

    var D = JSON.parse(src.textContent), N = D.nodes, E = D.edges;
    var eg = svg.querySelector('.edges'), hint = detail.innerHTML, sel = -1, showAll = '';
    var els = {};
    svg.querySelectorAll('.n').forEach(function (g) { els[+g.getAttribute('data-i')] = g; });
    var chipEls = fig.querySelectorAll('.manul-arch-chip');

    function esc(s) {
      return String(s).replace(/[&<>"]/g, function (c) {
        return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
      });
    }
    function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

    function curve(a, b) {
      var x1, x2, c1, c2, d, y1 = a.y + a.h / 2, y2 = b.y + b.h / 2;
      if (a.x === b.x) { x1 = a.x + a.w; x2 = b.x + b.w; c1 = x1 + 24; c2 = x2 + 24; }
      else if (b.x > a.x) { x1 = a.x + a.w; x2 = b.x; d = Math.max(20, (x2 - x1) * 0.45); c1 = x1 + d; c2 = x2 - d; }
      else { x1 = a.x; x2 = b.x + b.w; d = Math.max(20, (x1 - x2) * 0.45); c1 = x1 - d; c2 = x2 + d; }
      return 'M' + x1 + ' ' + y1 + 'C' + c1 + ' ' + y1 + ' ' + c2 + ' ' + y2 + ' ' + x2 + ' ' + y2;
    }
    function addEdge(a, b, cls) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', curve(N[a], N[b]));
      p.setAttribute('marker-end', 'url(#manul-arch-ah)');
      if (cls) p.setAttribute('class', cls);
      eg.appendChild(p);
    }
    function clear() {
      while (eg.firstChild) eg.removeChild(eg.firstChild);
      for (var k in els) els[k].classList.remove('sel', 'nb');
      svg.classList.remove('has-sel');
    }
    function chips() {
      chipEls.forEach(function (c) {
        var k = c.getAttribute('data-k');
        c.setAttribute('aria-pressed', k && k === showAll ? 'true' : 'false');
      });
    }
    function list(title, items) {
      if (!items.length) return '';
      return '<div class="manul-arch-col"><h3>' + title + ' · ' + items.length + '</h3><ul>' +
        items.map(function (it) {
          return '<li><button type="button" data-j="' + it[0] + '">' + esc(N[it[0]].p) + '</button>' +
            (it[1] ? '<span class="k">' + it[1] + '</span>' : '') + '</li>';
        }).join('') + '</ul></div>';
    }

    function select(i, scroll) {
      showAll = ''; chips(); clear();
      sel = i;
      if (i < 0) { detail.innerHTML = hint; return; }
      var n = N[i], out = {il: [], rsp: [], t: []}, inn = {il: [], rsp: [], t: []};
      svg.classList.add('has-sel');
      els[i].classList.add('sel');
      E.forEach(function (e) {
        var k = e[2], grp = (k === 'i' || k === 'l') ? 'il' : (k === 't' ? 't' : 'rsp');
        var note = k === 'l' ? 'inside a function' : (k === 'r' ? 'subprocess, conda env' :
          (k === 'p' ? 'places or packages' : ''));
        if (e[0] === i) { out[grp].push([e[1], note]); els[e[1]].classList.add('nb'); addEdge(i, e[1], ''); }
        else if (e[1] === i) { inn[grp].push([e[0], note]); els[e[0]].classList.add('nb'); addEdge(e[0], i, 'in'); }
      });
      var tags = [];
      if (n.cmd) tags.push('Plugin command ' + n.cmd);
      if (n.tb) tags.push('Toolbar button');
      if (n.cli) tags.push('Command line');
      if (n.test && n.ci) tags.push('Run in CI');
      if (n.libs.length) tags.push('Imports ' + n.libs.join(', '));
      detail.innerHTML = '<p class="manul-arch-path"><strong>' + esc(n.p) + '</strong><span>' + num(n.n) +
        ' lines · ' + esc(D.lanes[n.lane]) + ' · ' + esc(n.group) + '</span></p>' +
        '<p class="manul-arch-doc">' + (n.doc ? esc(n.doc) : 'No module docstring.') + '</p>' +
        '<p class="manul-arch-tags">' + tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</p>' +
        '<div class="manul-arch-cols">' + list('Imports', out.il) + list('Starts', out.rsp) + list('Tests', out.t) +
        list('Imported by', inn.il) + list('Started by', inn.rsp) + list('Tested by', inn.t) + '</div>';
      if (scroll) {
        var sc = svg.parentNode, f = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        sc.scrollLeft = Math.max(0, (n.x + n.w / 2) * f - sc.clientWidth / 2);
        fig.scrollIntoView({block: 'start'});
      }
    }
    function all(k) {
      clear(); sel = -1; detail.innerHTML = hint;
      showAll = (k && showAll !== k) ? k : ''; chips();
      if (!showAll) return;
      E.forEach(function (e) { if (showAll.indexOf(e[2]) >= 0) addEdge(e[0], e[1], 'all'); });
    }

    svg.addEventListener('click', function (ev) {
      var g = ev.target.closest ? ev.target.closest('.n') : null;
      if (g) { var i = +g.getAttribute('data-i'); select(i === sel ? -1 : i); }
      else if (sel >= 0) select(-1);
    });
    svg.addEventListener('keydown', function (ev) {
      var g = ev.target.closest ? ev.target.closest('.n') : null;
      if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); select(+g.getAttribute('data-i')); }
      if (ev.key === 'Escape') select(-1);
    });
    detail.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button[data-j]') : null;
      if (b) select(+b.getAttribute('data-j'), true);
    });
    chipEls.forEach(function (c) { c.addEventListener('click', function () { all(c.getAttribute('data-k')); }); });
  }

  /* the theme swaps the page content on navigation: run on every page it shows */
  if (window.document$ && typeof window.document$.subscribe === 'function') window.document$.subscribe(init);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
