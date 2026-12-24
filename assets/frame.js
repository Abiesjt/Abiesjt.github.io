/* ---------------------------------------------------------------------
   projects.html — "The Frame"

   The page ships as a plain, readable list of <article class="project">.
   If this script runs on a wide enough screen it adds .js-frame to <html>
   and presents the same articles one at a time, with the project's own
   form rendered behind it. Nothing here is required to read the page:
   without JavaScript, without WebGL, or on a narrow screen, the list
   underneath is the site.
   --------------------------------------------------------------------- */
(function () {
  'use strict';

  var articles = Array.prototype.slice.call(document.querySelectorAll('.project'));
  if (!articles.length) return;

  var root = document.documentElement;
  var reduce = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };

  /* =================================================== overlay (always on)
     Opens a report, a video or an image set over the page. Works in list
     mode too, so the same control behaves the same way everywhere.        */
  var ov = document.createElement('div');
  ov.className = 'ov';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.hidden = true;
  ov.innerHTML =
    '<div class="ov-in">' +
      '<div class="ov-head">' +
        '<div><h3 id="ovTitle"></h3><div class="sub" id="ovSub"></div></div>' +
        '<button class="ov-close" type="button" aria-label="Close">&times;</button>' +
      '</div>' +
      '<div class="ov-body" id="ovBody"></div>' +
    '</div>';
  document.body.appendChild(ov);

  var ovBody = ov.querySelector('#ovBody');
  var ovTitle = ov.querySelector('#ovTitle');
  var ovSub = ov.querySelector('#ovSub');
  var borrowed = null;     // a .media node moved in from an article
  var borrowedHome = null;
  var lastFocus = null;

  function closeOverlay() {
    if (ov.hidden) return;
    // hand any borrowed media back to its article before emptying
    if (borrowed && borrowedHome) {
      var vid = borrowed.querySelector('video');
      if (vid) { try { vid.pause(); } catch (e) {} }
      borrowedHome.appendChild(borrowed);
    }
    borrowed = borrowedHome = null;
    ovBody.innerHTML = '';
    ov.hidden = true;
    ov.classList.remove('on');
    document.body.classList.remove('locked');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function openOverlay(title, sub, fill) {
    lastFocus = document.activeElement;
    ovTitle.textContent = title;
    ovSub.textContent = sub || '';
    ovBody.innerHTML = '';
    fill(ovBody);
    ov.hidden = false;
    ov.classList.add('on');
    document.body.classList.add('locked');
    ov.querySelector('.ov-close').focus();
  }

  ov.addEventListener('click', function (e) {
    if (e.target === ov || e.target.closest('.ov-close')) closeOverlay();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeOverlay();
  });

  function openReport(href, title) {
    openOverlay(title, 'Report', function (body) {
      var f = document.createElement('iframe');
      f.src = href;
      f.title = title + ' (PDF)';
      body.appendChild(f);
      var note = document.createElement('p');
      note.className = 'ov-note';
      note.innerHTML = 'If the document does not appear, ' +
        '<a href="' + href + '" target="_blank" rel="noopener">open it in a new tab</a>.';
      body.appendChild(note);
    });
  }

  function openMedia(article, title) {
    var media = article.querySelector('.media');
    if (!media) return;
    openOverlay(title, media.getAttribute('data-label') || 'Media', function (body) {
      borrowedHome = media.parentNode;
      borrowed = media;
      body.appendChild(media);
    });
  }

  // Give every article that carries media a control to open it, and make
  // report links open in the overlay rather than navigating away.
  articles.forEach(function (article) {
    var title = (article.querySelector('h2') || {}).textContent || 'Project';
    var media = article.querySelector('.media');
    var assets = article.querySelector('.assets');
    if (media && assets) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'asset';
      b.innerHTML = (media.getAttribute('data-icon') === 'video'
        ? '<svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>'
        : '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/>' +
          '<circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5L5 20"/></svg>') +
        '<span>' + (media.getAttribute('data-label') || 'View media') + '</span>';
      b.addEventListener('click', function () { openMedia(article, title); });
      assets.insertBefore(b, assets.firstChild);
    }
    article.querySelectorAll('a.asset[data-report]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        openReport(a.getAttribute('href'), title);
      });
    });
  });

  /* ============================================ frame mode, wide screens */
  if (window.innerWidth < 760) return;

  var bar = document.querySelector('.bar');
  var TOP = bar ? Math.round(bar.getBoundingClientRect().height) : 57;
  root.style.setProperty('--bar-h', TOP + 'px');
  var n = articles.length;

  var frame = document.createElement('div');
  frame.className = 'frame';
  frame.innerHTML =
    '<div class="frame-track" id="frTrack">' +
      '<div class="frame-stage">' +
        '<canvas class="frame-canvas" id="frCanvas" aria-hidden="true"></canvas>' +
        '<div class="frame-body"><div class="frame-inner">' +
          '<div class="slide" id="frSlide" aria-live="polite"></div>' +
        '</div></div>' +
        '<div class="frame-hint" id="frHint">Scroll</div>' +
        '<div class="frame-foot">' +
          '<span class="frame-count" id="frCount"></span>' +
          '<div class="frame-rail"><i id="frRail"></i></div>' +
          '<div class="frame-ticks" id="frTicks" role="tablist" aria-label="Projects"></div>' +
        '</div>' +
      '</div>' +
    '</div>';
  var list = document.querySelector('.pwrap');
  list.parentNode.insertBefore(frame, list);
  root.classList.add('js-frame');

  var track = frame.querySelector('#frTrack');
  var stage = frame.querySelector('.frame-stage');
  var slide = frame.querySelector('#frSlide');
  var railI = frame.querySelector('#frRail');
  var count = frame.querySelector('#frCount');
  var ticks = frame.querySelector('#frTicks');
  var hint = frame.querySelector('#frHint');
  var canvas = frame.querySelector('#frCanvas');

  articles.forEach(function (a, i) {
    var t = document.createElement('button');
    t.type = 'button';
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-current', i === 0 ? 'true' : 'false');
    t.setAttribute('aria-label', (a.querySelector('h2') || {}).textContent || ('Project ' + (i + 1)));
    t.addEventListener('click', function () { goTo(i); });
    ticks.appendChild(t);
  });
  var tickEls = ticks.querySelectorAll('button');

  var stageH = 0, step = 0, cur = -1, prog = 0;

  function layout() {
    if (bar) {
      TOP = Math.round(bar.getBoundingClientRect().height);
      root.style.setProperty('--bar-h', TOP + 'px');
    }
    stageH = stage.offsetHeight;
    step = Math.max(400, Math.round(stageH * 0.85));
    track.style.height = (stageH + (n - 1) * step) + 'px';
  }

  function pad(i) { return (i + 1) < 10 ? '0' + (i + 1) : String(i + 1); }

  function render(i) {
    if (i === cur) return;
    cur = i;
    var a = articles[i];
    var frag = document.createElement('div');

    var meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = pad(i) + ' / ' + (n < 10 ? '0' + n : n) + '  ·  ' +
      (a.getAttribute('data-year') || '');
    frag.appendChild(meta);

    var h = document.createElement('h2');
    h.textContent = (a.querySelector('h2') || {}).textContent || '';
    frag.appendChild(h);

    var d = a.querySelector('.desc');
    if (d) { var p = document.createElement('p'); p.className = 'desc';
      p.textContent = d.textContent; frag.appendChild(p); }

    var tg = a.querySelector('.tags');
    if (tg) frag.appendChild(tg.cloneNode(true));

    var as = a.querySelector('.assets');
    if (as) {
      var clone = as.cloneNode(true);
      // the clone's listeners do not come with it -- rebind to the original
      Array.prototype.forEach.call(clone.children, function (btn, k) {
        var src = as.children[k];
        btn.addEventListener('click', function (e) {
          if (src.tagName === 'A' && (e.metaKey || e.ctrlKey || e.shiftKey)) return;
          e.preventDefault();
          src.click();
        });
      });
      frag.appendChild(clone);
    }

    slide.innerHTML = '';
    while (frag.firstChild) slide.appendChild(frag.firstChild);

    count.textContent = pad(i);
    Array.prototype.forEach.call(tickEls, function (t, k) {
      t.setAttribute('aria-current', k === i ? 'true' : 'false');
    });
    showShape(a.getAttribute('data-shape'));
  }

  function goTo(i) {
    var top = track.getBoundingClientRect().top + window.scrollY - TOP;
    window.scrollTo({ top: top + i * step, behavior: reduce ? 'auto' : 'smooth' });
  }

  function onScroll() {
    var r = track.getBoundingClientRect();
    var total = Math.max(1, track.offsetHeight - stageH);
    prog = clamp((TOP - r.top) / total, 0, 1);
    railI.style.width = (prog * 100).toFixed(2) + '%';
    render(clamp(Math.round(prog * (n - 1)), 0, n - 1));
    if (window.scrollY > 60) hint.classList.add('gone');
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { layout(); onScroll(); resize3d(); });

  document.addEventListener('keydown', function (e) {
    if (!ov.hidden) return;
    if (document.activeElement && /input|textarea|select/i.test(document.activeElement.tagName)) return;
    var r = stage.getBoundingClientRect();
    if (r.bottom < 100 || r.top > window.innerHeight - 100) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goTo(Math.min(cur + 1, n - 1)); }
    if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(Math.max(cur - 1, 0)); }
  });

  layout();
  render(0);
  onScroll();

  /* =========================================================== the forms */
  var renderer = null, scene = null, camera = null, group = null;
  var objects = {}, active = null;

  function accent() {
    var c = getComputedStyle(root).getPropertyValue('--acc').trim();
    return new THREE.Color(c || '#2b4ae0');
  }

  function resize3d() {
    if (!renderer) return;
    var w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    group.position.x = w > 1000 ? 2.9 : (w > 860 ? 2.3 : 0);
    group.position.z = w > 860 ? 0 : -3.2;
  }

  function buildMesh(data, col) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(data.verts, 3));
    g.setIndex(data.edges);
    var o = new THREE.Group();
    o.add(new THREE.LineSegments(g,
      new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.42 })));
    var pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(data.verts, 3));
    o.add(new THREE.Points(pg,
      new THREE.PointsMaterial({ color: col, size: 0.075, transparent: true, opacity: 0.9 })));
    return o;
  }

  function buildLines(data, col) {
    var pos = [];
    data.lines.forEach(function (flat) {
      for (var i = 0; i + 5 < flat.length; i += 3) {
        pos.push(flat[i], flat[i + 1], flat[i + 2],
                 flat[i + 3], flat[i + 4], flat[i + 5]);
      }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    var o = new THREE.Group();
    o.add(new THREE.LineSegments(g,
      new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.42 })));
    return o;
  }

  function showShape(name) {
    if (!group || !name || !objects[name]) {
      if (active) active.visible = true;
      return;
    }
    Object.keys(objects).forEach(function (k) {
      objects[k].visible = (k === name);
    });
    if (active !== objects[name]) {
      active = objects[name];
      active.scale.setScalar(reduce ? 1 : 0.86);
      active.rotation.y = -0.5;
    }
  }

  function recolour() {
    // The forms are optional: if three.js never arrived there is nothing to
    // recolour, and the theme switch must still work.
    if (!renderer || typeof THREE === 'undefined') return;
    var c = accent();
    Object.keys(objects).forEach(function (k) {
      objects[k].traverse(function (child) {
        if (child.material && child.material.color) child.material.color.copy(c);
      });
    });
  }
  window.addEventListener('themechange', recolour);

  function init3d(shapes) {
    if (typeof THREE === 'undefined') return;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    } catch (e) { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 9.2);
    group = new THREE.Group();
    scene.add(group);

    var col = accent();
    Object.keys(shapes).forEach(function (k) {
      var d = shapes[k];
      var o = d.verts ? buildMesh(d, col) : buildLines(d, col);
      o.visible = false;
      objects[k] = o;
      group.add(o);
    });

    resize3d();
    showShape(articles[cur] && articles[cur].getAttribute('data-shape'));

    var mx = 0, my = 0;
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });

    (function loop() {
      requestAnimationFrame(loop);
      var r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;   // off screen: idle
      if (active) {
        if (!reduce) {
          active.rotation.y += 0.0036;
          active.rotation.x = Math.sin(active.rotation.y * 0.42) * 0.12 - 0.04;
        }
        var s = active.scale.x + (1 - active.scale.x) * 0.07;
        active.scale.setScalar(s);
      }
      group.rotation.y += ((mx * 0.26) - group.rotation.y) * 0.045;
      group.rotation.x += ((-my * 0.18) - group.rotation.x) * 0.045;
      renderer.render(scene, camera);
    })();
  }

  fetch('assets/shapes.json')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (shapes) { if (shapes) init3d(shapes); })
    .catch(function () { /* the page is fine without the forms */ });
})();
