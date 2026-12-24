/* Shared behaviour: colour theme, scroll reveals, footer year.
   Kept deliberately small -- the page is readable and usable without it. */
(function () {
  'use strict';

  /* ---------------------------------------------------------- theme */
  var KEY = 'abie-theme';
  var root = document.documentElement;

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function remember(v) {
    try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ }
  }
  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var btn = document.querySelector('.theme');
    if (btn) {
      btn.setAttribute('aria-label',
        theme === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme');
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } }));
  }

  // The inline script in <head> has already set the attribute to avoid a flash;
  // this only wires up the control and keeps it in step with the system setting.
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.theme');
    if (!btn) return;
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    remember(next);
    apply(next);
  });

  var mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  if (mq && mq.addEventListener) {
    mq.addEventListener('change', function (e) {
      if (!stored()) apply(e.matches ? 'dark' : 'light');
    });
  }
  apply(root.getAttribute('data-theme') || 'light');

  /* -------------------------------------------------- scroll reveals */
  var reveals = document.querySelectorAll('.rv');
  if (reveals.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      Array.prototype.forEach.call(reveals, function (el, i) {
        el.style.transitionDelay = Math.min(i, 5) * 42 + 'ms';
        io.observe(el);
      });
      // Safety net: whatever happens with the observer, nothing stays invisible.
      setTimeout(function () {
        Array.prototype.forEach.call(reveals, function (el) { el.classList.add('in'); });
      }, 1400);
    } else {
      Array.prototype.forEach.call(reveals, function (el) { el.classList.add('in'); });
    }
  }

  /* ------------------------------------------------------ footer year */
  var y = document.querySelector('[data-year-now]');
  if (y) y.textContent = new Date().getFullYear();
})();
