/* The U₀–U_eff plane with one face (concepts/clear-field.md): drag the point, or click
   the displacement arrow or the line of constant ζ through it, and the read-out shows
   how ζ, ΔU, H, Q and Ψ follow. Without this script the page keeps its text. */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var VW = 640, VH = 470, ML = 62, MR = 18, MT = 16, MB = 50;
  var PW = VW - ML - MR, PH = VH - MT - MB;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function f(x, d) {
    if (!isFinite(x)) return '–';
    var s = x.toFixed(d);
    if (/^-0\.?0*$/.test(s)) s = s.slice(1);
    return s.replace('-', '−');
  }
  function sg(x, d) { return (x > 0 ? '+' : '') + f(x, d); }
  function tf(t) { return String(parseFloat(t.toFixed(3))); }
  // text with a subscript part: parts = [['U'], ['eff', true], [' from ...']]
  function rich(t, parts) {
    parts.forEach(function (p) {
      var s = el('tspan', p[1] ? {'baseline-shift': 'sub', 'font-size': '75%'} : {}, t);
      s.textContent = p[0];
    });
    return t;
  }

  function init() {
    var fig = document.getElementById('manul-uplane');
    if (!fig || fig.getAttribute('data-ready')) return;
    fig.setAttribute('data-ready', '1');
    var svg = fig.querySelector('svg.manul-uplane-plot');
    var out = fig.querySelector('.manul-uplane-out');
    var note = fig.querySelector('.manul-uplane-note');
    var inp = {};
    fig.querySelectorAll('input[data-k]').forEach(function (i) { inp[i.getAttribute('data-k')] = i; });
    var modeBtns = fig.querySelectorAll('[data-mode]');
    var axisBtns = fig.querySelectorAll('[data-axes]');

    var lastDrag = 0;
    var S = {u0: 0.20, ue: 0.26, A: 10, dT: 20, l: 2.5, mode: 'free', log: false, d1: 0.6};

    function niceMax(v) {
      var c = [0.4, 0.6, 1, 1.5, 2, 3, 4, 6];
      for (var i = 0; i < c.length; i++) if (c[i] >= v) return c[i];
      return c[c.length - 1];
    }
    function domain() {
      return S.log ? [0.05, Math.max(2, niceMax(1.15 * Math.max(S.u0, S.ue)))] : [0, S.d1];
    }
    function sc(u, a, len) {
      var d = domain();
      var t = S.log ? (Math.log(Math.max(u, 1e-6)) - Math.log(d[0])) / (Math.log(d[1]) - Math.log(d[0]))
                    : (u - d[0]) / (d[1] - d[0]);
      return a + t * len;
    }
    function X(u) { return sc(u, ML, PW); }
    function Y(u) { return VH - MB - (sc(u, 0, PH)); }
    function inv(px, a, len) {
      var d = domain(), t = (px - a) / len;
      return S.log ? Math.exp(Math.log(d[0]) + t * (Math.log(d[1]) - Math.log(d[0]))) : d[0] + t * (d[1] - d[0]);
    }
    function ticks() {
      var d = domain(), r = [];
      if (S.log) {
        [0.05, 0.1, 0.2, 0.5, 1, 2, 5].forEach(function (t) { if (t >= d[0] - 1e-9 && t <= d[1] + 1e-9) r.push(t); });
        return r;
      }
      var step = d[1] <= 0.6 ? 0.1 : d[1] <= 1.5 ? 0.25 : d[1] <= 3 ? 0.5 : 1;
      for (var t = 0; t <= d[1] + 1e-9; t += step) r.push(Math.round(t * 1000) / 1000);
      return r;
    }
    // a line of constant ζ, clipped to the plot
    function ray(z) {
      var d = domain(), k = 1 + z;
      var a = Math.max(d[0], d[0] / k), b = Math.min(d[1], d[1] / k);
      if (!(b > a)) return null;
      return [a, a * k, b, b * k];
    }

    var g = {};
    // a label along a line, at fraction t of its length, above it (dy < 0) or below
    function alongLabel(r, text, cls, t, parent, dy) {
      var x1 = X(r[0]), y1 = Y(r[1]), x2 = X(r[2]), y2 = Y(r[3]);
      var x = x1 + t * (x2 - x1), y = y1 + t * (y2 - y1);
      var a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      el('text', {x: 0, y: dy || -6, 'text-anchor': 'middle', 'class': cls,
        transform: 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') rotate(' + a.toFixed(1) + ')'}, parent).textContent = text;
    }
    function build() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var defs = el('defs', {}, svg);
      var m = el('marker', {id: 'manul-uplane-head', viewBox: '0 0 10 10', refX: '9', refY: '5',
        markerWidth: '11', markerHeight: '11', markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse'}, defs);
      el('path', {d: 'M0,0 L10,5 L0,10 z', fill: '#C2410C'}, m);
      g.grid = el('g', {'class': 'grid'}, svg);
      g.guides = el('g', {'class': 'guides'}, svg);
      g.face = el('g', {'class': 'face'}, svg);
      g.axes = el('g', {'class': 'axes'}, svg);
    }

    function render() {
      var d = domain(), tk = ticks();
      [g.grid, g.guides, g.face, g.axes].forEach(function (n) { while (n.firstChild) n.removeChild(n.firstChild); });
      // grid and ticks
      tk.forEach(function (t) {
        el('line', {x1: X(t), y1: MT, x2: X(t), y2: VH - MB}, g.grid);
        el('line', {x1: ML, y1: Y(t), x2: VW - MR, y2: Y(t)}, g.grid);
        el('text', {x: X(t), y: VH - MB + 18, 'text-anchor': 'middle', 'class': 'tick'}, g.axes).textContent = tf(t);
        el('text', {x: ML - 8, y: Y(t) + 4, 'text-anchor': 'end', 'class': 'tick'}, g.axes).textContent = tf(t);
      });
      el('path', {d: 'M' + ML + ',' + MT + 'V' + (VH - MB) + 'H' + (VW - MR), 'class': 'frame'}, g.axes);
      el('text', {x: VW - MR, y: VH - 8, 'text-anchor': 'end', 'class': 'ax'}, g.axes).textContent = 'U₀ CLEAR FIELD, W/(m²K)';
      rich(el('text', {x: 0, y: 0, 'class': 'ax', transform: 'translate(14,' + MT + ') rotate(-90)', 'text-anchor': 'end'}, g.axes),
        [['U'], ['eff', true], [' FROM THE FIELD, W/(m²K)']]);
      el('text', {x: ML + 10, y: MT + 14, 'class': 'region'}, g.axes).textContent = 'ζ > 0 · MORE HEAT THAN THE CLEAR FIELD';
      el('text', {x: VW - MR - 8, y: VH - MB - 10, 'class': 'region', 'text-anchor': 'end'}, g.axes).textContent = 'ζ < 0 · LESS';

      // guides: ζ = 0 solid, −0.5 and +1 dotted
      [[0, 'zero', 'ζ = 0'], [-0.5, 'dot', 'ζ = −0.5'], [1, 'dot', 'ζ = +1']].forEach(function (q) {
        var r = ray(q[0]); if (!r) return;
        el('line', {x1: X(r[0]), y1: Y(r[1]), x2: X(r[2]), y2: Y(r[3]), 'class': q[1]}, g.guides);
        alongLabel(r, q[2], 'glabel', 0.93, g.guides);
      });

      var z = S.ue / S.u0 - 1, px = X(S.u0), py = Y(S.ue), fy = Y(S.u0);
      // projections to the axes
      el('path', {d: 'M' + px + ',' + py + 'V' + (VH - MB) + 'M' + px + ',' + py + 'H' + ML, 'class': 'proj'}, g.face);
      // the line of constant ζ through the point
      var r = ray(z);
      if (r) {
        var line = el('line', {x1: X(r[0]), y1: Y(r[1]), x2: X(r[2]), y2: Y(r[3]),
          'class': 'zray' + (S.mode === 'zeta' ? ' sel' : '')}, g.face);
        var hit = el('line', {x1: X(r[0]), y1: Y(r[1]), x2: X(r[2]), y2: Y(r[3]), 'class': 'hit', tabindex: '0',
          role: 'button', 'aria-label': 'Line of constant ζ through the face: move along it'}, g.face);
        hit.addEventListener('click', function (e) { e.stopPropagation(); setMode(S.mode === 'zeta' ? 'free' : 'zeta'); });
        hit.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMode('zeta'); } });
        alongLabel(r, 'ζ = ' + sg(z, 2), 'zlabel', 0.8, g.face, z < 0.08 && z > -0.08 ? 14 : -6);
      }
      // the foot on the diagonal and the displacement arrow
      el('circle', {cx: px, cy: fy, r: 3.2, 'class': 'foot'}, g.face);
      if (Math.abs(py - fy) > 14) {
        el('line', {x1: px, y1: fy, x2: px, y2: py + (py < fy ? 4 : -4),
          'class': 'arrow' + (S.mode === 'du' ? ' sel' : ''), 'marker-end': 'url(#manul-uplane-head)'}, g.face);
      }
      var ah = el('line', {x1: px, y1: fy, x2: px, y2: py, 'class': 'hit', tabindex: '0', role: 'button',
        'aria-label': 'Displacement from the diagonal, ΔU: move up and down at the same U₀'}, g.face);
      ah.addEventListener('click', function (e) { e.stopPropagation(); setMode(S.mode === 'du' ? 'free' : 'du'); });
      ah.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMode('du'); } });
      var mid = (py + fy) / 2, right = px < VW - MR - 120;
      if (Math.abs(py - fy) > 22) {
        el('text', {x: px + (right ? 9 : -9), y: mid + 4, 'text-anchor': right ? 'start' : 'end', 'class': 'alabel'}, g.face)
          .textContent = (S.log ? 'log(1 + ζ)' : 'ΔU = ζ · U₀');
      }
      // the face
      var pt = el('circle', {cx: px, cy: py, r: 7.5, 'class': 'pt', tabindex: '0', role: 'slider',
        'aria-label': 'The face: U₀ ' + f(S.u0, 3) + ', U_eff ' + f(S.ue, 3) + '. Drag, or use the arrow keys'}, g.face);
      pt.addEventListener('pointerdown', startDrag);
      pt.addEventListener('keydown', keyMove);
      pt.addEventListener('click', function (e) { e.stopPropagation(); });
      el('text', {x: px + 12, y: z < 0 ? py + 20 : py - 10, 'class': 'plabel'}, g.face).textContent = 'FACE';

      readout(z);
    }

    function row(k, v, u, cls) {
      return '<div class="' + (cls || '') + '"><dt>' + k + '</dt><dd>' + v + '</dd><dd class="u">' + u + '</dd></div>';
    }
    function readout(z) {
      var dU = S.ue - S.u0, H0 = S.u0 * S.A, H = S.ue * S.A, dH = H - H0;
      var h = '<dl>';
      h += row('U₀', f(S.u0, 3), 'W/(m²K)');
      h += row('U<sub>eff</sub>', f(S.ue, 3), 'W/(m²K)');
      h += row('ζ = U<sub>eff</sub> / U₀ − 1', sg(z, 3), '–', 'key' + (S.mode === 'zeta' ? ' hl' : ''));
      h += row('1 + ζ', f(1 + z, 3), '–');
      h += row('ΔU = U<sub>eff</sub> − U₀', sg(dU, 3), 'W/(m²K)', S.mode === 'du' ? 'hl' : '');
      h += '</dl><dl>';
      h += row('H₀ = U₀ · A', f(H0, 2), 'W/K');
      h += row('H = U<sub>eff</sub> · A', f(H, 2), 'W/K');
      h += row('ΔH = ΔU · A', sg(dH, 2), 'W/K', S.mode === 'du' ? 'hl' : '');
      h += row('Q = H · ΔT', f(H * S.dT, 1), 'W');
      h += row('ΔQ = ΔH · ΔT', sg(dH * S.dT, 1), 'W');
      h += row('Ψ = ΔH / l', S.l > 0 ? sg(dH / S.l, 3) : '–', 'W/(mK)');
      h += '</dl>';
      out.innerHTML = h;

      var t;
      if (S.mode === 'du') {
        t = '<strong>The displacement, ΔU = ζ · U₀ = ' + sg(dU, 3) + ' W/(m²K).</strong> ' +
          'What the thermal bridges add to each square metre of the face, per kelvin. Over A = ' + f(S.A, 1) + ' m² it is ΔH = ' + sg(dH, 2) + ' W/K, ' +
          (S.l > 0 ? 'and spread over a junction of l = ' + f(S.l, 2) + ' m, Ψ = ' + sg(dH / S.l, 3) + ' W/(mK). ' : '') +
          'Dragging now keeps U₀: the clear field stays, only the junctions get better or worse.' +
          (S.log ? ' On log axes the arrow is log(1 + ζ) long, the same for every U₀ at this ζ.' : '');
      } else if (S.mode === 'zeta') {
        t = '<strong>The line of constant ζ = ' + sg(z, 2) + '.</strong> ' +
          'Every face on it has U<sub>eff</sub> = ' + f(1 + z, 2) + ' · U₀. Dragging now moves the face along it: a better or worse clear field whose bridges scale with it. ' +
          'ζ stays, but ΔU = ζ · U₀ shrinks with U₀, so the same ζ on a better wall is fewer watts.' +
          (S.log ? ' On log axes every line of constant ζ is parallel to the diagonal.' : ' On linear axes ζ is the angle of this line.');
      } else {
        t = 'Drag the face, or use the arrow keys. Click the <strong>arrow</strong> to move it at the same U₀ (a different junction), ' +
          'or the <strong>dashed line</strong> through it to move it at the same ζ (a different clear field).';
      }
      note.innerHTML = t;
      modeBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === S.mode ? 'true' : 'false'); });
      axisBtns.forEach(function (b) { b.setAttribute('aria-pressed', (b.getAttribute('data-axes') === 'log') === S.log ? 'true' : 'false'); });
      if (document.activeElement !== inp.u0) inp.u0.value = f(S.u0, 3);
      if (document.activeElement !== inp.ue) inp.ue.value = f(S.ue, 3);
    }

    function setMode(m) { S.mode = m; render(); }

    function clampSet(u0, ue) {
      var d = domain(), lo = S.log ? d[0] : 0.01, hi = d[1];
      var z = S.ue / S.u0 - 1;
      if (S.mode === 'du') u0 = S.u0;
      if (S.mode === 'zeta') {
        // project onto the ray: keep the ratio, take the mean of the two readings
        var k = 1 + z, u = S.log ? Math.sqrt(u0 * ue / k) : (u0 + ue * k) / (1 + k * k);
        u = Math.min(Math.max(u, lo), hi / Math.max(k, 1));
        u0 = u; ue = u * k;
      }
      S.u0 = Math.min(Math.max(u0, lo), hi);
      S.ue = Math.min(Math.max(ue, S.log ? d[0] : 0.005), hi);
      render();
    }

    function svgPoint(e) {
      var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    }
    function startDrag(e) {
      e.preventDefault();
      var pt = e.target; pt.setPointerCapture(e.pointerId);
      svg.classList.add('dragging');
      function move(ev) {
        var p = svgPoint(ev);
        clampSet(inv(p.x, ML, PW), inv(VH - MB - p.y, 0, PH));
      }
      function up() {
        svg.classList.remove('dragging'); lastDrag = Date.now();
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        var n = svg.querySelector('.pt'); if (n) n.focus({preventScroll: true});
      }
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    }
    function keyMove(e) {
      var st = e.shiftKey ? 0.02 : 0.005, dx = 0, dy = 0;
      if (e.key === 'ArrowLeft') dx = -st; else if (e.key === 'ArrowRight') dx = st;
      else if (e.key === 'ArrowUp') dy = st; else if (e.key === 'ArrowDown') dy = -st;
      else return;
      e.preventDefault();
      if (S.mode === 'zeta') { var k = S.ue / S.u0, d = dx || dy; clampSet(S.u0 + d, (S.u0 + d) * k); }
      else clampSet(S.u0 + dx, S.ue + dy);
      var n = svg.querySelector('.pt'); if (n) n.focus({preventScroll: true});
    }

    svg.addEventListener('click', function () {
      if (Date.now() - lastDrag > 300 && S.mode !== 'free') setMode('free');
    });
    modeBtns.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
    axisBtns.forEach(function (b) {
      b.addEventListener('click', function () { S.log = b.getAttribute('data-axes') === 'log'; render(); });
    });
    Object.keys(inp).forEach(function (k) {
      inp[k].addEventListener('change', function () {
        var v = parseFloat(String(inp[k].value).replace(',', '.').replace('−', '-'));
        if (!isFinite(v) || v < 0) { render(); return; }
        if (k === 'u0' || k === 'ue') {
          if (v <= 0) { render(); return; }
          S[k] = v; S.d1 = niceMax(1.15 * Math.max(S.u0, S.ue, 0.35));
        } else S[k] = v;
        render();
      });
    });

    build();
    render();
  }

  if (window.document$ && typeof window.document$.subscribe === 'function') window.document$.subscribe(init);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
