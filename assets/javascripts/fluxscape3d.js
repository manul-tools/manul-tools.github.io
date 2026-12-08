/* Fluxscapes drawn from a solved run (#303): the timber-frame panel of website/figures.py,
   solved with Manul's solver, and the lifted node mesh of its room face (the solver's surface
   nodes with their normal heat flux q and surface temperature T).

   <figure class="manul-fx" data-fx="hero">         the home page: the panel assembled, its room
                                                     face tagged, solved, the fluxscape rising
   <figure class="manul-fx" data-fx="flux|temperature">  one still: the fluxscape (h = s q) or the
                                                     surface-temperature object (h = s (T − T_min))

   Axonometric view, painter's order, flat colours of the docs palette. With reduced motion the
   hero shows its last frame. Without this script the figure keeps its fallback image. */
(function () {
  var SCRIPT = document.currentScript && document.currentScript.src;
  var DATA_URL = SCRIPT ? new URL('../images/panel-hero.json', SCRIPT).href : null;
  // the view: towards the camera along CAM (all components > 0, so +x, +y and +z faces show)
  var CAM = norm([1.0, 0.75, 0.6]);
  var RIGHT = norm([CAM[1], -CAM[0], 0]);
  var UP = [RIGHT[1] * CAM[2] - RIGHT[2] * CAM[1], RIGHT[2] * CAM[0] - RIGHT[0] * CAM[2], RIGHT[0] * CAM[1] - RIGHT[1] * CAM[0]];
  function norm(a) { var n = Math.hypot(a[0], a[1], a[2]); return [a[0] / n, a[1] / n, a[2] / n]; }
  var GAP = 1.0;           // the fluxscape stands this far in front of the room face, m
  var SCALE = 0.02;        // height scale s, m per W/m² ("1 m = 50 W/m²")
  var T_SCALE = 0.4;       // m per K for the surface-temperature object
  var LINES = 0.1;         // section lines on the top surface, every 0.1 m along the wall
  var LOOP = 11.0;         // s
  var data = null, loading = null;

  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch(DATA_URL).then(function (r) { return r.json(); }).then(function (d) {
      data = prepare(d);
      return data;
    });
    return loading;
  }

  function prepare(d) {
    var nodes = d.face.nodes, tris = d.face.tris;
    var tmin = Infinity;
    nodes.forEach(function (n) { if (n[2] < tmin) tmin = n[2]; });
    // boundary edges of the triangulation, for the skirt of the closed solid
    var count = {};
    tris.forEach(function (t) {
      for (var i = 0; i < 3; i++) {
        var a = t[i], b = t[(i + 1) % 3], k = a < b ? a + ',' + b : b + ',' + a;
        count[k] = (count[k] || 0) + 1;
      }
    });
    var edges = [];
    Object.keys(count).forEach(function (k) {
      if (count[k] === 1) { var p = k.split(','); edges.push([+p[0], +p[1]]); }
    });
    // sort triangles once by their position along the view in the face plane: a heightfield
    // over the face is only hidden by what lies further along the view's x and z
    var order = tris.map(function (t, i) {
      var c = CAM[0] * (nodes[t[0]][0] + nodes[t[1]][0] + nodes[t[2]][0]) + CAM[2] * (nodes[t[0]][1] + nodes[t[1]][1] + nodes[t[2]][1]);
      return [c, i];
    }).sort(function (a, b) { return a[0] - b[0]; }).map(function (p) { return tris[p[1]]; });
    // which skirt edges face the viewer: on the face's +x or +z edge
    var W = d.panel.W, H = d.panel.H;
    var skirt = edges.filter(function (e) {
      var a = nodes[e[0]], b = nodes[e[1]];
      return (Math.abs(a[0] - W) < 1e-6 && Math.abs(b[0] - W) < 1e-6) || (Math.abs(a[1] - H) < 1e-6 && Math.abs(b[1] - H) < 1e-6);
    }).sort(function (e, f) {
      return (CAM[0] * nodes[e[0]][0] + CAM[2] * nodes[e[0]][1]) - (CAM[0] * nodes[f[0]][0] + CAM[2] * nodes[f[0]][1]);
    });
    d._tris = order; d._skirt = skirt; d._tmin = tmin;
    return d;
  }

  // ---------------------------------------------------------------- colours, by scheme
  function palette() {
    var dark = document.body && document.body.getAttribute('data-md-color-scheme') === 'slate';
    return dark ? {
      ink: '#E9E3DA', soft: '#A89C90', face: '#3A2C24', top: '#4A3C33', end: '#2E221B',
      timber: '#7A5A3C', timberTop: '#8E6C4B', timberEnd: '#5E4430', ins: '#6E5E36', insTop: '#80703F', insEnd: '#54472A',
      board: '#4A3C33', boardTop: '#5A4A3F', boardEnd: '#3A2C24',
      orange: '#F08A4B', deep: '#C2410C', line: '#2B1D16', accent: '#F08A4B',
      tTop: '#7F9CC0', tDeep: '#4D6B8F', mesh: 'rgba(233,227,218,0.22)'
    } : {
      ink: '#2B1D16', soft: '#8A7F75', face: '#E9E3DA', top: '#F4F1EC', end: '#D6CEC3',
      timber: '#D9B98E', timberTop: '#E6CCA6', timberEnd: '#C29E70', ins: '#F2E3A6', insTop: '#F7EDC4', insEnd: '#E0CD84',
      board: '#E9E3DA', boardTop: '#F4F1EC', boardEnd: '#D6CEC3',
      orange: '#F08A4B', deep: '#B83A0A', line: '#FFFFFF', accent: '#C2410C',
      tTop: '#8FA9C9', tDeep: '#4D6B8F', mesh: 'rgba(43,29,22,0.16)'
    };
  }

  // ---------------------------------------------------------------- projection
  function P(x, y, z) {
    return [x * RIGHT[0] + y * RIGHT[1] + z * RIGHT[2], -(x * UP[0] + y * UP[1] + z * UP[2])];
  }

  function view(canvas, d, mode) {
    // fit the scene's projected bounding box into the canvas
    var W = d.panel.W, H = d.panel.H, y0 = d.panel.y[0];
    var ymax = GAP + 0.3;
    var pts = [];
    [0, W].forEach(function (x) { [y0 - (mode === 'hero' ? 0.5 : 0), ymax].forEach(function (y) { [0, H].forEach(function (z) { pts.push(P(x, y, z)); }); }); });
    var u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    pts.forEach(function (p) { u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); });
    var pad = 0.06 * (u1 - u0);
    u0 -= pad; u1 += pad; v0 -= pad; v1 += pad;
    var cssW = canvas.clientWidth || 640;
    var cssH = cssW * (v1 - v0) / (u1 - u0);
    var dpr = window.devicePixelRatio || 1;
    var bw = Math.round(cssW * dpr), bh = Math.round(cssH * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {       // only on a new size: resizing clears
      canvas.style.height = cssH + 'px';
      canvas.width = bw; canvas.height = bh;
    }
    var k = cssW / (u1 - u0);
    return {
      k: k, dpr: dpr, cssW: cssW, cssH: cssH,
      p: function (x, y, z) { var q = P(x, y, z); return [(q[0] - u0) * k, (q[1] - v0) * k]; }
    };
  }

  // ---------------------------------------------------------------- drawing
  function poly(ctx, v, pts, fill, stroke, lw) {
    ctx.beginPath();
    pts.forEach(function (p, i) { var q = v.p(p[0], p[1], p[2]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }

  // a box: its three visible faces (+y front, +z top, +x end)
  function box(ctx, v, x, y, z, col, alpha) {
    var x0 = x[0], x1 = x[1], y0 = y[0], y1 = y[1], z0 = z[0], z1 = z[1];
    var prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * (alpha == null ? 1 : alpha);
    poly(ctx, v, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], col[0], col[3], 0.8);
    poly(ctx, v, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col[1], col[3], 0.8);
    poly(ctx, v, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], col[2], col[3], 0.8);
    ctx.globalAlpha = prev;
  }

  function colours(c, mat) {
    if (mat === 'timber') return [c.timber, c.timberTop, c.timberEnd, c.ink];
    if (mat === 'insulation') return [c.ins, c.insTop, c.insEnd, c.ink];
    return [c.board, c.boardTop, c.boardEnd, c.ink];
  }

  // the panel; explode >= 0 pulls the room board forward and the outside board back
  function panel(ctx, v, d, c, explode) {
    var layers = { gypsum: 1, osb: -1 };
    var solids = d.panel.solids.slice();
    var off = function (s) { return (layers[s.material] || 0) * explode; };
    // back to front: a box goes before every box it lies behind along x, y or z (seen from
    // the camera, a box is only hidden by boxes further along +x, +y or +z)
    var e = 1e-9, pos = function (s) { return { x: s.x, y: [s.y[0] + off(s), s.y[1] + off(s)], z: s.z }; };
    var behind = function (a, b) {
      a = pos(a); b = pos(b);
      return a.x[1] <= b.x[0] + e || a.y[1] <= b.y[0] + e || a.z[1] <= b.z[0] + e;
    };
    var left = solids.slice(), sorted = [];
    while (left.length) {
      var i = 0;
      for (; i < left.length; i++) {
        var ok = true;
        for (var j = 0; j < left.length; j++) if (j !== i && behind(left[j], left[i]) && !behind(left[i], left[j])) { ok = false; break; }
        if (ok) break;
      }
      if (i === left.length) i = 0;
      sorted.push(left.splice(i, 1)[0]);
    }
    solids = sorted;
    solids.forEach(function (s) {
      var o = off(s);
      box(ctx, v, s.x, [s.y[0] + o, s.y[1] + o], s.z, colours(c, s.material));
    });
  }

  // the frame members, as thin lines on the room face (when assembled)
  function memberLines(ctx, v, d, c, alpha) {
    var prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    d.panel.solids.forEach(function (s) {
      if (s.material !== 'timber') return;
      poly(ctx, v, [[s.x[0], 0, s.z[0]], [s.x[1], 0, s.z[0]], [s.x[1], 0, s.z[1]], [s.x[0], 0, s.z[1]]], null, c.ink, 0.6);
    });
    ctx.globalAlpha = prev;
  }

  function height(d, mode, n) { return mode === 'temperature' ? T_SCALE * (n[2] - d._tmin) : SCALE * n[3]; }

  // a colour between two hex colours, f clamped to 0..1
  function mix(a, b, f) {
    f = f < 0 ? 0 : f > 1 ? 1 : f;
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = Math.round(((pa >> 16) & 255) * (1 - f) + ((pb >> 16) & 255) * f);
    var g = Math.round(((pa >> 8) & 255) * (1 - f) + ((pb >> 8) & 255) * f);
    var bl = Math.round((pa & 255) * (1 - f) + (pb & 255) * f);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  // the fluxscape (or the T object) standing at y = base, heights scaled by grow (0..1)
  function fluxscape(ctx, v, d, c, mode, base, grow, alpha) {
    var nodes = d.face.nodes;
    var top = mode === 'temperature' ? c.tTop : c.orange, side = mode === 'temperature' ? c.tDeep : c.deep;
    var L = [-0.45, 0.62, 0.64], Ln = Math.hypot(L[0], L[1], L[2]);
    L = [L[0] / Ln, L[1] / Ln, L[2] / Ln];
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.lineJoin = 'round';
    var Y = function (n) { return base + grow * height(d, mode, n); };
    var LEVELS = 6, shades = [];
    for (var i = 0; i <= LEVELS; i++) shades.push(mix(side, top, i / LEVELS));
    // one small path per triangle: canvases fill many small paths far faster than one large one
    d._tris.forEach(function (t) {
      var a = nodes[t[0]], b = nodes[t[1]], e = nodes[t[2]];
      var A = [a[0], Y(a), a[1]], B = [b[0], Y(b), b[1]], E = [e[0], Y(e), e[1]];
      // normal of the lifted triangle, towards +y
      var ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = E[0] - A[0], wy = E[1] - A[1], wz = E[2] - A[2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      var nn = Math.hypot(nx, ny, nz) || 1;
      var lit = (nx * L[0] + ny * L[1] + nz * L[2]) / nn;
      var f = (lit - 0.30) / 0.22, k = Math.round((f < 0 ? 0 : f > 1 ? 1 : f) * LEVELS);
      var pa = v.p(A[0], A[1], A[2]), pb = v.p(B[0], B[1], B[2]), pe = v.p(E[0], E[1], E[2]);
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.lineTo(pe[0], pe[1]); ctx.closePath();
      ctx.fillStyle = shades[k]; ctx.strokeStyle = shades[k]; ctx.lineWidth = 0.6;
      ctx.fill(); ctx.stroke();
      // section lines x = k · LINES, white on the top surface
      if (grow > 0.02) {
        var x0 = Math.min(A[0], B[0], E[0]), x1 = Math.max(A[0], B[0], E[0]);
        for (var m = Math.ceil(x0 / LINES - 1e-9); m * LINES <= x1 + 1e-9; m++) {
          var X = m * LINES + 1e-6, seg = [];   // off the mesh lines, which hold nodes at whole centimetres
          [[A, B], [B, E], [E, A]].forEach(function (pr) {
            var p = pr[0], q = pr[1];
            if ((p[0] - X) * (q[0] - X) < 0) {
              var g = (X - p[0]) / (q[0] - p[0]);
              seg.push([X, p[1] + g * (q[1] - p[1]), p[2] + g * (q[2] - p[2])]);
            }
          });
          if (seg.length === 2) {
            var s0 = v.p(seg[0][0], seg[0][1], seg[0][2]), s1 = v.p(seg[1][0], seg[1][1], seg[1][2]);
            ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]);
            ctx.strokeStyle = c.line; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.stroke();
          }
        }
      }
    });
    // the skirt on the +x and +z edges, from the base to the top
    d._skirt.forEach(function (e) {
      var a = nodes[e[0]], b = nodes[e[1]];
      var col = Math.abs(a[1] - b[1]) < 1e-9 ? top : side;      // the +z skirt is lit, the +x one in shade
      poly(ctx, v, [[a[0], base, a[1]], [b[0], base, b[1]], [b[0], Y(b), b[1]], [a[0], Y(a), a[1]]], col, col, 0.7);
    });
    ctx.globalAlpha = 1;
  }

  // the solver's triangles of the face, drawn in up to x = upto
  function meshLines(ctx, v, d, c, upto, y) {
    var nodes = d.face.nodes;
    ctx.strokeStyle = c.mesh; ctx.lineWidth = 0.5;
    var n = 0;
    ctx.beginPath();
    d.face.tris.forEach(function (t) {
      var a = nodes[t[0]], b = nodes[t[1]], e = nodes[t[2]];
      if (Math.max(a[0], b[0], e[0]) > upto) return;
      var A = v.p(a[0], y, a[1]), B = v.p(b[0], y, b[1]), E = v.p(e[0], y, e[1]);
      ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(E[0], E[1]); ctx.closePath();
      if (++n % 64 === 0) { ctx.stroke(); ctx.beginPath(); }      // small paths: far faster than one large one
    });
    ctx.stroke();
  }

  function dashed(ctx, v, c, from, to, frac, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.setLineDash([7, 6]); ctx.strokeStyle = c.accent; ctx.lineWidth = 1.6;
    for (var i = 0; i < from.length; i++) {
      var a = v.p(from[i][0], from[i][1], from[i][2]);
      var b = v.p(from[i][0] + (to[i][0] - from[i][0]) * frac, from[i][1] + (to[i][1] - from[i][1]) * frac, from[i][2] + (to[i][2] - from[i][2]) * frac);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();
  }

  function label(ctx, v, c, text, x, y, z, align, colour) {
    var p = v.p(x, y, z);
    ctx.font = '500 ' + Math.max(11, Math.round(v.cssW / 52)) + 'px "odv Grotesk", "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx.fillStyle = colour || c.ink; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, p[0], p[1]);
  }

  // ---------------------------------------------------------------- the hero timeline
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp(x); return x * x * (3 - 2 * x); }
  function span(t, a, b) { return ease((t - a) / (b - a)); }

  var STEPS = [[0, 2.4, 'Model'], [2.4, 3.6, 'Tag'], [3.6, 5.0, 'Solve'], [5.0, LOOP, 'Fluxscape']];

  function drawHero(canvas, d, t, steps) {
    var v = view(canvas, d, 'hero'), c = palette(), ctx = canvas.getContext('2d');
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.clearRect(0, 0, v.cssW, v.cssH);
    var W = d.panel.W, H = d.panel.H;
    var fade = 1 - span(t, LOOP - 0.6, LOOP);
    var appear = span(t, 0, 0.5);
    ctx.globalAlpha = 1;
    // 1. the panel assembles: the boards slide onto the frame
    var explode = 0.45 * (1 - span(t, 0.6, 2.2));
    ctx.save(); ctx.globalAlpha = appear * fade;
    panel(ctx, v, d, c, explode);
    ctx.restore();
    ctx.globalAlpha = 1;
    if (explode < 1e-3) memberLines(ctx, v, d, c, 0.35 * fade);
    // 2. the room face is tagged
    var tag = span(t, 2.4, 2.9) * fade;
    if (tag > 0) {
      ctx.save(); ctx.globalAlpha = tag;
      poly(ctx, v, [[0, 0, 0], [W, 0, 0], [W, 0, H], [0, 0, H]], null, c.accent, 2.4);
      ctx.restore();
      ctx.save(); ctx.globalAlpha = tag * (1 - span(t, 5.0, 5.6));
      label(ctx, v, c, 'room 20 °C', 0.1, 0, H + 0.12, 'left', c.accent);
      label(ctx, v, c, 'outside 0 °C', W + 0.1, d.panel.y[0], H * 0.5, 'left', c.soft);
      ctx.restore();
    }
    // 3. solve: the face's mesh sweeps across
    var solve = span(t, 3.6, 4.8);
    if (solve > 0) {
      ctx.save(); ctx.globalAlpha = fade * (1 - span(t, 5.4, 6.4));
      meshLines(ctx, v, d, c, solve * (W + 0.01), 0);
      ctx.restore();
    }
    // 4. the fluxscape: the face moves out along its normal and rises
    var out = span(t, 5.0, 6.0), grow = span(t, 6.0, 8.2);
    if (out > 0) {
      var base = GAP * out;
      var corners = [[0, 0, H], [W, 0, H], [W, 0, 0], [0, 0, 0]];
      dashed(ctx, v, c, corners, corners.map(function (p) { return [p[0], GAP, p[2]]; }), out, 0.9 * fade);
      fluxscape(ctx, v, d, c, 'flux', base, grow, fade);
      if (grow > 0.98) {
        ctx.save(); ctx.globalAlpha = span(t, 8.2, 8.8) * fade;
        ctx.font = '500 ' + Math.max(11, Math.round(v.cssW / 52)) + 'px "odv Grotesk", "Helvetica Neue", Helvetica, Arial, sans-serif';
        ctx.fillStyle = c.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText('V / s = Q = ' + d.Q_W.toFixed(1) + ' W through the room face', 4, v.cssH - 6);
        ctx.restore();
      }
    }
    if (steps) {
      var cur = 0;
      STEPS.forEach(function (s, i) { if (t >= s[0]) cur = i; });
      steps.forEach(function (el, i) { el.classList.toggle('on', i === cur); });
    }
  }

  function drawStill(canvas, d, mode) {
    var v = view(canvas, d, mode), c = palette(), ctx = canvas.getContext('2d');
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.clearRect(0, 0, v.cssW, v.cssH);
    var W = d.panel.W, H = d.panel.H;
    panel(ctx, v, d, c, 0);
    memberLines(ctx, v, d, c, 0.35);
    var corners = [[0, 0, H], [W, 0, H], [W, 0, 0], [0, 0, 0]];
    dashed(ctx, v, c, corners, corners.map(function (p) { return [p[0], GAP, p[2]]; }), 1, 0.9);
    fluxscape(ctx, v, d, c, mode, GAP, 1, 1);
  }

  // ---------------------------------------------------------------- set-up
  function init() {
    var figs = document.querySelectorAll('figure.manul-fx:not([data-ready])');
    if (!figs.length || !DATA_URL) return;
    load().then(function (d) {
      figs.forEach(function (fig) {
        fig.setAttribute('data-ready', '1');
        var canvas = fig.querySelector('canvas');
        if (!canvas) return;
        fig.classList.add('manul-fx-live');
        var mode = fig.getAttribute('data-fx') || 'flux';
        if (mode !== 'hero') {
          var redraw = function () { drawStill(canvas, d, mode); };
          redraw();
          watch(fig, redraw);
          return;
        }
        var steps = Array.prototype.slice.call(fig.querySelectorAll('.manul-fx-steps span'));
        if (fig.hasAttribute('data-t')) {                        // a fixed moment (stills, checks)
          var at = function () { drawHero(canvas, d, parseFloat(fig.getAttribute('data-t')), steps); };
          at(); watch(fig, at);
          return;
        }
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce) {
          var still = function () { drawHero(canvas, d, 9.5, steps); };
          still(); watch(fig, still);
          return;
        }
        var start = null, paused = false, raf = null, last = 0;
        var tick = function (now) {
          if (!document.body.contains(canvas)) return;          // navigated away (instant navigation)
          if (start === null) start = now;
          if (!paused) { last = ((now - start) / 1000) % LOOP; drawHero(canvas, d, last, steps); }
          raf = requestAnimationFrame(tick);
        };
        // only animate while visible
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (es) {
            es.forEach(function (e) {
              if (e.isIntersecting) { if (paused) { start = performance.now() - last * 1000; } paused = false; }
              else paused = true;
            });
          }).observe(fig);
        }
        canvas.addEventListener('click', function () {
          paused = !paused;
          if (!paused) start = performance.now() - last * 1000;
          fig.classList.toggle('manul-fx-paused', paused);
        });
        raf = requestAnimationFrame(tick);
        watch(fig, function () { drawHero(canvas, d, last, steps); });
      });
    }).catch(function () { /* keep the fallback image */ });
  }

  // redraw on resize and on a colour-scheme switch
  function watch(fig, redraw) {
    if ('ResizeObserver' in window) new ResizeObserver(function () { redraw(); }).observe(fig);
    new MutationObserver(function () { redraw(); }).observe(document.body, { attributes: true, attributeFilter: ['data-md-color-scheme'] });
  }

  if (window.document$ && typeof window.document$.subscribe === 'function') window.document$.subscribe(init);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
