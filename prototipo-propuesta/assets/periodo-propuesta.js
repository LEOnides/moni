/* PROPUESTA (Leo 2026-12-06) · Selector de periodo en un dropdown (referencia: Amplitude).
   Sustituye visualmente cada grupo [data-mc-period] de Métricas por un botón que abre un panel:
   atajos (Hoy, Últimos 7 días, Últimos 30 días) + calendario de dos meses para un rango personalizado.
   Los botones originales quedan ocultos y se siguen usando: los atajos les hacen click, así la lógica
   de la página no cambia. El rango personalizado llama a window.MC_APPLY_PERIOD (principal) o al
   "custom" del canal de voz. Prototipo: hoy = 2026-12-06. No es código de prod. */
(function () {
  var TODAY = new Date(2026, 11, 6);
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  var PRESETS = [
    { idx: 0, label: 'Hoy', days: 1 },
    { idx: 1, label: 'Últimos 7 días', days: 7 },
    { idx: 2, label: 'Últimos 30 días', days: 30 }
  ];
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function same(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function fmt(d) { return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear(); }
  function fmtLong(d) { return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }
  function ic(n, c) { return '<svg class="mm-icon ' + (c || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }

  var css = document.createElement('style');
  css.textContent =
    '.pp-per{position:relative;display:inline-block}' +
    '.pp-per__trigger{display:inline-flex;align-items:center;gap:.5rem;height:2.25rem;padding:0 .75rem;border-radius:.75rem;border:1px solid var(--ui-border,#e2e8f0);background:var(--ui-bg,#fff);font-size:.8125rem;font-weight:700;color:var(--ui-text-highlighted,#0f172a);cursor:pointer}' +
    '.pp-per__trigger:hover{background:var(--ui-bg-elevated,#f8fafc)}' +
    '.pp-per__trigger:focus-visible,.pp-per button:focus-visible{outline:2px solid var(--ui-primary,#00a868);outline-offset:2px}' +
    '.pp-per__trigger .mm-icon{width:1rem;height:1rem;color:var(--ui-text-muted,#64748b)}' +
    '.pp-per__panel{position:absolute;right:0;top:calc(100% + .375rem);z-index:70;display:flex;width:min(42rem,calc(100vw - 2rem));background:var(--ui-bg,#fff);border:1px solid var(--ui-border,#e2e8f0);border-radius:1rem;box-shadow:0 12px 32px rgba(15,23,42,.14);overflow:hidden;text-align:left}' +
    '.pp-per__presets{width:11rem;border-right:1px solid var(--ui-border,#e2e8f0);padding:.75rem .5rem;display:flex;flex-direction:column;gap:.125rem}' +
    '.pp-per__ptitle{font-size:.75rem;font-weight:700;color:var(--ui-text-muted,#64748b);padding:.25rem .5rem .5rem}' +
    '.pp-per__preset{text-align:left;padding:.5rem;border-radius:.5rem;font-size:.8125rem;color:var(--ui-text,#334155);background:none;border:0;cursor:pointer}' +
    '.pp-per__preset:hover{background:var(--ui-bg-elevated,#f1f5f9)}' +
    '.pp-per__preset[aria-pressed="true"]{background:color-mix(in oklab,var(--ui-primary,#00a868) 14%,transparent);color:var(--ui-text-highlighted,#0f172a);font-weight:700}' +
    '.pp-per__main{flex:1;display:flex;flex-direction:column;min-width:0}' +
    '.pp-per__sum{padding:.75rem 1rem;border-bottom:1px solid var(--ui-border,#e2e8f0);font-size:.8125rem;color:var(--ui-text-muted,#64748b)}' +
    '.pp-per__sum b{color:var(--ui-text-highlighted,#0f172a)}' +
    '.pp-per__cals{display:grid;grid-template-columns:1fr 1fr;gap:1.25rem;padding:.75rem 1rem}' +
    '.pp-per__mhead{display:flex;align-items:center;justify-content:space-between;font-size:.875rem;font-weight:700;color:var(--ui-text-highlighted,#0f172a);margin-bottom:.5rem;text-transform:capitalize}' +
    '.pp-per__nav{width:1.75rem;height:1.75rem;display:inline-flex;align-items:center;justify-content:center;border-radius:.5rem;background:none;border:0;cursor:pointer;color:var(--ui-text,#334155)}' +
    '.pp-per__nav:hover{background:var(--ui-bg-elevated,#f1f5f9)}.pp-per__nav[disabled]{opacity:.3;cursor:default}' +
    '.pp-per__grid{display:grid;grid-template-columns:repeat(7,1fr);row-gap:.125rem;text-align:center;font-size:.75rem}' +
    '.pp-per__dow{color:var(--ui-text-muted,#64748b);font-weight:600;padding:.25rem 0}' +
    '.pp-per__day{height:2rem;border:0;background:none;cursor:pointer;font-size:.8125rem;color:var(--ui-text,#334155);border-radius:0}' +
    '.pp-per__day:hover{background:var(--ui-bg-elevated,#f1f5f9)}' +
    '.pp-per__day.is-in{background:color-mix(in oklab,var(--ui-primary,#00a868) 16%,transparent)}' +
    '.pp-per__day.is-edge{background:var(--ui-primary,#00a868);color:#fff;font-weight:700;border-radius:.5rem}' +
    '.pp-per__day.is-today{text-decoration:underline;text-underline-offset:3px}' +
    '.pp-per__day[disabled]{color:var(--ui-text-dimmed,#cbd5e1);cursor:default;background:none}' +
    '.pp-per__foot{display:flex;justify-content:flex-end;gap:.5rem;padding:.75rem 1rem;border-top:1px solid var(--ui-border,#e2e8f0);margin-top:auto}' +
    '.pp-per__msg{margin-right:auto;align-self:center;font-size:.75rem;color:var(--ui-error,#dc2626)}' +
    '@media (max-width:640px){.pp-per__panel{flex-direction:column}.pp-per__presets{width:auto;flex-direction:row;flex-wrap:wrap;border-right:0;border-bottom:1px solid var(--ui-border,#e2e8f0)}.pp-per__cals{grid-template-columns:1fr}.pp-per__cals>div+div{display:none}}' +
    /* Masaya (2026-12-06, solo tema claro). HUECO DS: date picker / rango de fechas.
       Disparador = control 32px tipo select (borde --m-border-strong, radio 4px); panel = popover
       (surface, borde --m-border, radio 6px, --m-shadow-lg); atajo activo y días del rango = selección
       Masaya (masaya-dim + masaya); extremos del rango = masaya sólido con texto blanco (6.7:1). */
    'html:not(.dark) .pp-per__trigger{height:32px;padding:0 12px;gap:8px;border-radius:var(--m-radius-sm);border:1px solid var(--m-border-strong);background:var(--m-surface);box-shadow:var(--m-shadow-xs);font-size:12px;font-weight:600;color:var(--m-text)}' +
    'html:not(.dark) .pp-per__trigger:hover{background:var(--m-surface-sunken)}' +
    'html:not(.dark) .pp-per__trigger[aria-expanded="true"]{border-color:var(--m-text);box-shadow:var(--m-focus)}' +
    'html:not(.dark) .pp-per__trigger .mm-icon{width:14px;height:14px;color:var(--m-text2)}' +
    'html:not(.dark) .pp-per__trigger:focus-visible,html:not(.dark) .pp-per button:focus-visible{outline:2px solid var(--m-text);outline-offset:2px}' +
    'html:not(.dark) .pp-per__panel{top:calc(100% + 4px);border:1px solid var(--m-border);border-radius:var(--m-radius);box-shadow:var(--m-shadow-sm);background:var(--m-surface)}' +
    'html:not(.dark) .pp-per__presets{border-right-color:var(--m-border2);padding:12px 8px;gap:1px}' +
    'html:not(.dark) .pp-per__ptitle{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--m-text-dim);padding:4px 12px 8px}' +
    'html:not(.dark) .pp-per__preset{padding:8px 12px;border-radius:var(--m-radius-sm);font-size:14px;color:var(--m-text2);border:1px solid transparent}' +
    'html:not(.dark) .pp-per__preset:hover{background:var(--m-canvas);color:var(--m-text)}' +
    'html:not(.dark) .pp-per__preset[aria-pressed="true"]{background:var(--m-masaya-dim);color:var(--m-masaya);border-color:var(--m-masaya-line);font-weight:600}' +
    'html:not(.dark) .pp-per__sum{border-bottom-color:var(--m-border2);font-size:12px;color:var(--m-text2)}' +
    'html:not(.dark) .pp-per__sum b{color:var(--m-text);font-weight:600}' +
    'html:not(.dark) .pp-per__mhead{font-size:14px;color:var(--m-text)}' +
    'html:not(.dark) .pp-per__nav{border-radius:var(--m-radius-sm);color:var(--m-text2)}' +
    'html:not(.dark) .pp-per__nav:hover{background:var(--m-surface-sunken);color:var(--m-text)}' +
    'html:not(.dark) .pp-per__dow{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--m-text-dim)}' +
    'html:not(.dark) .pp-per__day{height:32px;font-size:14px;color:var(--m-text);font-variant-numeric:tabular-nums}' +
    'html:not(.dark) .pp-per__day:hover{background:var(--m-surface-sunken)}' +
    'html:not(.dark) .pp-per__day.is-in{background:var(--m-masaya-dim);color:var(--m-masaya)}' +
    'html:not(.dark) .pp-per__day.is-edge{background:var(--m-masaya);color:#fff;border-radius:var(--m-radius-sm)}' +
    'html:not(.dark) .pp-per__day.is-today{font-weight:700}' +
    'html:not(.dark) .pp-per__day[disabled]{color:var(--m-text3);background:none}' +
    'html:not(.dark) .pp-per__foot{border-top-color:var(--m-border2)}' +
    'html:not(.dark) .pp-per__msg{font-size:12px;font-weight:600;color:var(--m-danger)}';
  document.head.appendChild(css);

  var uid = 0;
  function mount(group) {
    if (group.hasAttribute('data-pp-per')) return;
    group.setAttribute('data-pp-per', '');
    var btns = Array.prototype.slice.call(group.querySelectorAll('button[data-value]'));
    if (btns.length < 4) return;
    var isMain = group.hasAttribute('data-mc-main-period');
    var voiceRoot = isMain ? null : group.closest('[data-mc-voice]');
    var id = 'pp-per-' + (++uid);
    var state = { preset: 2, from: addDays(TODAY, -29), to: TODAY };   /* aplicado: Últimos 30 días */
    var draft = null, view = null;

    var wrap = document.createElement('div');
    wrap.className = 'pp-per';
    group.parentNode.insertBefore(wrap, group);
    group.hidden = true;
    wrap.appendChild(group);
    var custom = voiceRoot && voiceRoot.querySelector('[data-mc-custom]');
    var oldRange = isMain && document.querySelector('[data-mc-range]');
    if (oldRange) oldRange.parentNode.removeChild(oldRange);

    var trig = document.createElement('button');
    trig.type = 'button'; trig.className = 'pp-per__trigger';
    trig.setAttribute('aria-haspopup', 'dialog'); trig.setAttribute('aria-expanded', 'false'); trig.setAttribute('aria-controls', id);
    wrap.insertBefore(trig, group);
    var panel = document.createElement('div');
    panel.className = 'pp-per__panel'; panel.id = id; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Elegir periodo');
    wrap.appendChild(panel);

    function label(s) { return s.preset != null ? PRESETS[s.preset].label : fmt(s.from) + ' – ' + fmt(s.to); }
    function paintTrigger() { trig.innerHTML = ic('calendar') + '<span>' + label(state) + '</span>' + ic('chevron-down'); trig.setAttribute('aria-label', 'Periodo: ' + label(state) + '. Cambiar periodo'); }
    function monthGrid(y, m) {
      var first = new Date(y, m, 1), pad = (first.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), h = '';
      DIAS.forEach(function (d) { h += '<span class="pp-per__dow" aria-hidden="true">' + d + '</span>'; });
      for (var i = 0; i < pad; i++) h += '<span></span>';
      for (var d = 1; d <= n; d++) {
        var dt = new Date(y, m, d), fut = dt > TODAY, a = draft.from, b = draft.to || draft.from;
        var inR = a && dt >= a && dt <= b, edge = same(dt, a) || same(dt, draft.to);
        h += '<button type="button" class="pp-per__day' + (inR ? ' is-in' : '') + (edge ? ' is-edge' : '') + (same(dt, TODAY) ? ' is-today' : '') + '"' +
          (fut ? ' disabled' : '') + ' data-day="' + y + '-' + m + '-' + d + '" aria-label="' + fmtLong(dt) + (same(dt, TODAY) ? ', hoy' : '') + '"' +
          (inR ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + d + '</button>';
      }
      return h;
    }
    function paintPanel() {
      var y = view.getFullYear(), m = view.getMonth(), n2 = new Date(y, m + 1, 1);
      var nextOff = n2.getFullYear() > TODAY.getFullYear() || (n2.getFullYear() === TODAY.getFullYear() && n2.getMonth() >= TODAY.getMonth());
      var days = draft.from && draft.to ? Math.round((draft.to - draft.from) / 86400000) + 1 : 0;
      panel.innerHTML =
        '<div class="pp-per__presets"><div class="pp-per__ptitle">Atajos</div>' +
        PRESETS.map(function (p, i) { return '<button type="button" class="pp-per__preset" data-preset="' + i + '" aria-pressed="' + (draft.preset === i) + '">' + p.label + '</button>'; }).join('') +
        '<button type="button" class="pp-per__preset" data-preset="custom" aria-pressed="' + (draft.preset == null) + '">Personalizado</button></div>' +
        '<div class="pp-per__main"><div class="pp-per__sum" role="status">' +
        (draft.from && draft.to ? 'Del <b>' + fmt(draft.from) + '</b> al <b>' + fmt(draft.to) + '</b> · ' + days + (days === 1 ? ' día' : ' días') : draft.from ? 'Del <b>' + fmt(draft.from) + '</b> · elige la fecha final' : 'Elige la fecha inicial') + '</div>' +
        '<div class="pp-per__cals">' +
          '<div><div class="pp-per__mhead"><button type="button" class="pp-per__nav" data-nav="-1" aria-label="Mes anterior">' + ic('chevron-left') + '</button><span>' + MESES[m] + ' ' + y + '</span><span style="width:1.75rem"></span></div><div class="pp-per__grid">' + monthGrid(y, m) + '</div></div>' +
          '<div><div class="pp-per__mhead"><span style="width:1.75rem"></span><span>' + MESES[n2.getMonth()] + ' ' + n2.getFullYear() + '</span><button type="button" class="pp-per__nav" data-nav="1" aria-label="Mes siguiente"' + (nextOff ? ' disabled' : '') + '>' + ic('chevron-right') + '</button></div><div class="pp-per__grid">' + monthGrid(n2.getFullYear(), n2.getMonth()) + '</div></div>' +
        '</div><div class="pp-per__foot"><span class="pp-per__msg" data-msg></span>' +
        '<button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-cancel>Cancelar</button>' +
        '<button type="button" class="mm-btn mm-btn--sm mm-btn--primary bg-brand-cta text-slate-950 font-bold" data-apply>Aplicar</button></div></div>';
    }
    function open() {
      draft = { preset: state.preset, from: state.from, to: state.to };
      var endM = draft.to || TODAY; view = new Date(endM.getFullYear(), endM.getMonth() - 1, 1); /* el rango aplicado queda a la vista */
      paintPanel(); panel.hidden = false; trig.setAttribute('aria-expanded', 'true');
      var f = panel.querySelector('[aria-pressed="true"].pp-per__preset') || panel.querySelector('.pp-per__preset'); if (f) f.focus();
    }
    function close(back) { panel.hidden = true; trig.setAttribute('aria-expanded', 'false'); if (back) trig.focus(); }
    function apply() {
      if (!draft.from || !draft.to) { panel.querySelector('[data-msg]').textContent = 'Elige la fecha final del rango.'; return; }
      state = { preset: draft.preset, from: draft.from, to: draft.to };
      if (state.preset != null) btns[PRESETS[state.preset].idx].click();
      else {
        var days = Math.round((state.to - state.from) / 86400000) + 1;
        btns[3].click();                                   /* "custom" de la página */
        if (isMain && window.MC_APPLY_PERIOD) window.MC_APPLY_PERIOD('custom', Math.min(1, days / 90));
        if (custom) { custom.hidden = true; var inp = custom.querySelector('input'); if (inp) inp.dispatchEvent(new Event('change', { bubbles: true })); }
        var rg = document.querySelector('[data-mc-range]'); if (rg) rg.hidden = true;
      }
      paintTrigger(); close(true);
    }
    trig.addEventListener('click', function () { panel.hidden ? open() : close(true); });
    panel.addEventListener('click', function (e) {
      e.stopPropagation(); /* el panel se repinta: el botón pulsado sale del DOM y el "click fuera" lo cerraría */
      var t = e.target.closest('button'); if (!t || t.disabled) return;
      if (t.hasAttribute('data-preset')) {
        var p = t.getAttribute('data-preset');
        if (p === 'custom') { draft.preset = null; draft.from = null; draft.to = null; }
        else { var pr = PRESETS[+p]; draft = { preset: +p, from: addDays(TODAY, -(pr.days - 1)), to: TODAY }; }
        paintPanel(); var again = panel.querySelector('[data-preset="' + p + '"]'); if (again) again.focus(); return;
      }
      if (t.hasAttribute('data-nav')) { view = new Date(view.getFullYear(), view.getMonth() + (+t.getAttribute('data-nav')), 1); paintPanel(); var nv = panel.querySelector('[data-nav="' + t.getAttribute('data-nav') + '"]'); if (nv && !nv.disabled) nv.focus(); return; }
      if (t.hasAttribute('data-day')) {
        var q = t.getAttribute('data-day').split('-'), dt = new Date(+q[0], +q[1], +q[2]);
        draft.preset = null;
        if (!draft.from || draft.to) { draft.from = dt; draft.to = null; }
        else if (dt < draft.from) { draft.to = draft.from; draft.from = dt; }
        else draft.to = dt;
        paintPanel(); var dd = panel.querySelector('[data-day="' + t.getAttribute('data-day') + '"]'); if (dd) dd.focus(); return;
      }
      if (t.hasAttribute('data-cancel')) return close(true);
      if (t.hasAttribute('data-apply')) return apply();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(true); });
    document.addEventListener('click', function (e) { if (!panel.hidden && !wrap.contains(e.target)) close(false); });
    paintTrigger();
    /* Leo 2026-12-06: el periodo principal va en la fila del segmento de equipo, alineado a la derecha.
       data-proto-actions: proto.js lo conserva al repintar el segmento (mismo trato que Crear Campaña). */
    if (isMain) {
      var oldParent = wrap.parentNode, bar = document.querySelector('[data-proto-segment]');
      wrap.setAttribute('data-proto-actions', ''); wrap.classList.add('mm-pp-linebar__actions');
      if (bar) { bar.appendChild(wrap); if (oldParent && !oldParent.children.length) oldParent.hidden = true; }
    }
  }
  function init() { Array.prototype.forEach.call(document.querySelectorAll('[data-mc-period]'), mount); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
