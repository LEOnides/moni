/* atr-qa.js — helpers mínimos para P-ATR-V, P-ATR-C, P-FICHA-C, P-QA-V, P-QA-C.
   Pestañas, modales, menús desplegables, toasts y estados por hash (#estado=…, #modal=…).
   Sin red ni dependencias. */
(function () {
  'use strict';
  var MM = window.MMATR = window.MMATR || {};

  MM.$ = function (sel, root) { return (root || document).querySelector(sel); };
  MM.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  MM.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  MM.icon = function (id, cls) {
    return '<svg class="mm-icon ' + (cls || '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  };

  /* ---------- Clases alternas (pestañas tipo control segmentado) ---------- */
  MM.setClasses = function (el, on, offCls, onCls) {
    (offCls || '').split(/\s+/).filter(Boolean).forEach(function (c) { el.classList.toggle(c, !on); });
    (onCls || '').split(/\s+/).filter(Boolean).forEach(function (c) { el.classList.toggle(c, on); });
  };
  /* Grupo: <div data-seg="nombre" data-on="…" data-off="…"><button data-val="x">… */
  MM.seg = function (name, onChange) {
    var g = MM.$('[data-seg="' + name + '"]');
    if (!g) return;
    var btns = MM.$$('[data-val]', g);
    function set(val, silent) {
      btns.forEach(function (b) {
        var on = b.getAttribute('data-val') === val;
        MM.setClasses(b, on, g.getAttribute('data-off'), g.getAttribute('data-on'));
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      g.setAttribute('data-current', val);
      if (!silent && onChange) onChange(val);
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { if (!b.disabled) set(b.getAttribute('data-val')); }); });
    return { set: set, get: function () { return g.getAttribute('data-current'); } };
  };

  /* ---------- Modales ---------- */
  var openStack = [];
  MM.openModal = function (id) {
    var m = document.getElementById(id); if (!m) return;
    m.hidden = false; openStack.push(id);
    document.documentElement.style.overflow = 'hidden';
    var f = m.querySelector('[autofocus]'); if (f) setTimeout(function () { f.focus(); }, 30);
    m.dispatchEvent(new CustomEvent('mm:open'));
  };
  MM.closeModal = function (id) {
    var m = document.getElementById(id); if (!m) return;
    m.hidden = true; openStack = openStack.filter(function (x) { return x !== id; });
    if (!openStack.length) document.documentElement.style.overflow = '';
    m.dispatchEvent(new CustomEvent('mm:close'));
  };
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]');
    if (o) { e.preventDefault(); MM.openModal(o.getAttribute('data-open')); return; }
    var c = e.target.closest('[data-close]');
    if (c) { var ov = c.closest('.mm-overlay'); if (ov) MM.closeModal(ov.id); return; }
    if (e.target.classList && e.target.classList.contains('mm-overlay') && e.target.hasAttribute('data-dismissible')) MM.closeModal(e.target.id);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (MM.closeMenus()) return;
      if (openStack.length) MM.closeModal(openStack[openStack.length - 1]);
    }
  });

  /* ---------- Menús desplegables (UDropdownMenu) ---------- */
  MM.closeMenus = function () {
    var any = false;
    MM.$$('.mm-atr-menu:not([hidden])').forEach(function (m) { m.hidden = true; any = true; });
    MM.$$('[data-menu][aria-expanded="true"]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    return any;
  };
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-menu]');
    if (t) {
      var m = document.getElementById(t.getAttribute('data-menu'));
      var wasOpen = m && !m.hidden;
      MM.closeMenus();
      if (m && !wasOpen) {
        var r = t.getBoundingClientRect();
        m.hidden = false;
        m.style.top = (r.bottom + 4 + window.scrollY) + 'px';
        var left = r.left + window.scrollX;
        var w = m.offsetWidth;
        if (left + w > window.innerWidth - 8) left = Math.max(8, r.right - w + window.scrollX);
        m.style.left = left + 'px';
        t.setAttribute('aria-expanded', 'true');
      }
      e.stopPropagation();
      return;
    }
    if (!e.target.closest('.mm-atr-menu')) MM.closeMenus();
  });

  /* ---------- Toasts (UToast) ---------- */
  var ICON = { success: 'i-check-circle-2', error: 'i-alert-circle', warning: 'i-alert-triangle', info: 'i-info', neutral: 'i-info' };
  MM.toast = function (title, desc, color, icon) {
    var host = document.getElementById('mm-atr-toaster');
    if (!host) { host = document.createElement('div'); host.id = 'mm-atr-toaster'; host.className = 'mm-toaster'; host.setAttribute('role', 'region'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    color = color || 'success';
    var el = document.createElement('div');
    el.className = 'mm-toast mm-toast--' + (color === 'neutral' ? 'info' : color) + (desc ? ' mm-toast--has-desc' : '');
    el.innerHTML = MM.icon(icon || ICON[color] || 'i-info', 'mm-toast__icon') +
      '<div class="mm-toast__wrap"><div class="mm-toast__title">' + MM.esc(title) + '</div>' + (desc ? '<div class="mm-toast__desc">' + MM.esc(desc) + '</div>' : '') + '</div>' +
      '<button type="button" class="mm-toast__close" aria-label="Cerrar">' + MM.icon('i-x') + '</button>' +
      '<div class="mm-toast__progress"><span style="--mm-progress:100%"></span></div>';
    host.appendChild(el);
    var bar = el.querySelector('.mm-toast__progress span');
    var t0 = Date.now(), dur = 5000;
    var iv = setInterval(function () { var p = Math.max(0, 100 - (Date.now() - t0) / dur * 100); bar.style.setProperty('--mm-progress', p + '%'); if (p <= 0) done(); }, 100);
    function done() { clearInterval(iv); if (el.parentNode) el.parentNode.removeChild(el); }
    el.querySelector('.mm-toast__close').addEventListener('click', done);
  };

  /* ---------- Estado de "cargando" en botones (UButton :loading) ---------- */
  MM.loading = function (btn, ms, after) {
    if (!btn) { if (after) after(); return; }
    var ic = btn.querySelector('.mm-icon');
    var prev = ic ? ic.innerHTML : null;
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    if (ic) { ic.innerHTML = '<use href="#i-loader-2"/>'; ic.classList.add('animate-spin'); }
    else { btn.insertAdjacentHTML('afterbegin', MM.icon('i-loader-2', 'animate-spin mm-atr-tmp-spin')); }
    setTimeout(function () {
      btn.disabled = false; btn.removeAttribute('aria-busy');
      if (ic) { ic.innerHTML = prev; ic.classList.remove('animate-spin'); }
      var tmp = btn.querySelector('.mm-atr-tmp-spin'); if (tmp) tmp.remove();
      if (after) after();
    }, ms || 600);
  };

  /* ---------- Paginación numérica (UPagination) ---------- */
  MM.pager = function (el, page, total, onGo) {
    if (!el) return;
    var items = [];
    if (total <= 7) { for (var i = 1; i <= total; i++) items.push(i); }
    else if (page <= 4) { items = [1, 2, 3, 4, 5, '…', total]; }
    else if (page >= total - 3) { items = [1, '…', total - 4, total - 3, total - 2, total - 1, total]; }
    else { items = [1, '…', page - 1, page, page + 1, '…', total]; }
    var h = '<button type="button" class="mm-page mm-page--icon" data-go="1" aria-label="Primera"' + (page <= 1 ? ' disabled' : '') + '>' + MM.icon('i-chevrons-left') + '</button>' +
      '<button type="button" class="mm-page mm-page--icon" data-go="' + (page - 1) + '" aria-label="Anterior"' + (page <= 1 ? ' disabled' : '') + '>' + MM.icon('i-chevron-left') + '</button>';
    items.forEach(function (it) {
      if (it === '…') h += '<span class="mm-page mm-page--ellipsis"><span>…</span></span>';
      else h += '<button type="button" class="mm-page' + (it === page ? ' is-active' : '') + '" data-go="' + it + '"' + (it === page ? ' aria-current="page"' : '') + '><span>' + it + '</span></button>';
    });
    h += '<button type="button" class="mm-page mm-page--icon" data-go="' + (page + 1) + '" aria-label="Siguiente"' + (page >= total ? ' disabled' : '') + '>' + MM.icon('i-chevron-right') + '</button>' +
      '<button type="button" class="mm-page mm-page--icon" data-go="' + total + '" aria-label="Última"' + (page >= total ? ' disabled' : '') + '>' + MM.icon('i-chevrons-right') + '</button>';
    el.innerHTML = h;
    MM.$$('[data-go]', el).forEach(function (b) { b.addEventListener('click', function () { onGo(Number(b.getAttribute('data-go'))); }); });
  };

  /* ---------- Debounce ---------- */
  MM.debounce = function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; };

  /* ---------- Estados por hash: #estado=vacio&modal=m-x ---------- */
  MM.hashParams = function () {
    var out = {};
    (location.hash || '').replace(/^#/, '').split('&').forEach(function (kv) {
      if (!kv) return; var p = kv.split('='); out[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '1');
    });
    return out;
  };

  /* ---------- Formatos (Intl es-MX como en prod) ---------- */
  MM.money = function (n) {
    if (!n || isNaN(Number(n))) return '$0.00 MXN';
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n));
  };
  MM.dateShort = function (iso) {
    if (!iso) return 'N/A';
    var d = new Date(iso); return isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  MM.dateTime = function (iso) {
    if (!iso) return 'N/A';
    var d = new Date(iso); return isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };
  MM.initials = function (name, fallback) {
    if (!name || !name.trim()) return fallback || 'C';
    return name.split(' ').filter(Boolean).map(function (n) { return n[0]; }).join('').toUpperCase().slice(0, 2);
  };
})();
