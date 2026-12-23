/* ==========================================================================
   supervision.js — Pantalla /supervision · PROPUESTA (negocio)
   Refleja lo que ya existe en moni-bo-app develop @ 18cd0f9 (2026-12-22):
     app/pages/supervision.vue + /api/supervision/overview (refresco automático),
     KPIs Activas · Sin asignar · Pend. asesor · Con asesor · Con bot IA,
     carga por asesor, filtros por asesor y "Atención humana", pestañas por área,
     "Reasignar" (SupervisionReassignModal) y "Abrir bandeja del área".
   En develop no existe "intervenir": la supervisión abre la bandeja del área.
   Datos ficticios. Nada sale de esta página.
   ========================================================================== */
(function () {
  'use strict';
  var P = window.MMProto || {};
  var root = document.getElementById('sv-root');
  if (!root) return;

  var css = document.createElement('style');
  css.textContent =
    '.sv{display:flex;flex-direction:column;gap:1rem;padding:1.25rem 1.5rem 3rem;max-width:1200px}' +
    '.sv-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:.75rem}' +
    '.sv-head h1{margin:0;font-size:var(--fs-h4,22px);font-weight:700;color:var(--ent-text)}' +
    '.sv-muted{margin:0;color:var(--ent-text-2);font-size:var(--fs-sm,14px)}' +
    '.sv-tabs{display:flex;gap:.25rem;border-bottom:1px solid var(--ent-border);flex-wrap:wrap}' +
    '.sv-tab{appearance:none;background:none;border:0;border-bottom:2px solid transparent;padding:.6rem .9rem;font:inherit;font-size:var(--fs-sm,14px);font-weight:600;color:var(--ent-text-2);cursor:pointer}' +
    '.sv-tab[aria-selected="true"]{color:var(--ent-text);border-bottom-color:var(--ent-text)}' +
    '.sv-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:.75rem}' +
    '.sv-kpi{background:var(--ent-surface);border:1px solid var(--ent-border);border-radius:12px;padding:.85rem 1rem}' +
    '.sv-kpi dt{font-size:var(--fs-xs,12px);color:var(--ent-text-2);font-weight:600}' +
    '.sv-kpi dd{margin:.15rem 0 0;font-size:28px;font-weight:700;color:var(--ent-text);font-variant-numeric:tabular-nums}' +
    '.sv-kpi--warn dd{color:var(--ent-primavera-text)}' +
    '.sv-bar{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center}' +
    '.sv-bar select{max-width:16rem}' +
    '.sv-chk{display:inline-flex;gap:.4rem;align-items:center;font-size:var(--fs-sm,14px);color:var(--ent-text)}' +
    '.sv-card{background:var(--ent-surface);border:1px solid var(--ent-border);border-radius:12px;overflow:hidden}' +
    '.sv-card h2{margin:0;padding:.85rem 1rem;font-size:var(--fs-body,16px);font-weight:700;color:var(--ent-text);border-bottom:1px solid var(--ent-border)}' +
    '.sv-tbl{width:100%;border-collapse:collapse;font-size:var(--fs-sm,14px)}' +
    '.sv-tbl th{text-align:left;font-size:var(--fs-xs,12px);font-weight:600;color:var(--ent-text-2);padding:.55rem 1rem;background:var(--ent-surface-raised)}' +
    '.sv-tbl td{padding:.6rem 1rem;border-top:1px solid var(--ent-border-2);color:var(--ent-text);vertical-align:middle}' +
    '.sv-tbl .num{text-align:right;font-variant-numeric:tabular-nums}' +
    '.sv-wrap{overflow-x:auto}' +
    '.sv-pill{display:inline-flex;align-items:center;gap:.3rem;padding:1px .5rem;border-radius:999px;font-size:var(--fs-xs,12px);font-weight:600;border:1px solid var(--ent-border);background:var(--ent-surface-sunken);color:var(--ent-text-2);white-space:nowrap}' +
    '.sv-pill--ok{color:var(--ent-success);background:var(--ent-success-dim);border-color:var(--ent-success-line)}' +
    '.sv-pill--warn{color:var(--ent-primavera-text);background:var(--ent-primavera-dim);border-color:var(--ent-primavera-line)}' +
    '.sv-pill--info{color:var(--ent-lago-text);background:var(--ent-lago-dim);border-color:var(--ent-lago-line)}' +
    '.sv-pill--bad{color:var(--ent-danger);background:var(--ent-danger-dim);border-color:var(--ent-danger-line)}' +
    '.sv-acts{display:flex;gap:.4rem;justify-content:flex-end;flex-wrap:wrap}' +
    '.sv-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '.sv-lbl{display:block;font-size:var(--fs-sm,14px);font-weight:600;margin-bottom:.35rem;color:var(--ent-text)}' +
    '.sv-empty{padding:1rem;color:var(--ent-text-2);font-size:var(--fs-sm,14px)}' +
    '@media(max-width:700px){.sv{padding:1rem}.sv-tbl th,.sv-tbl td{padding:.5rem .6rem}}';
  document.head.appendChild(css);

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function I(n) { return '<svg class="mm-icon" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }

  /* ---------- Áreas y personas (de permisos.js; datos ficticios) ---------- */
  var AREAS = [
    { id: 'sac', nombre: 'Atención a clientes', bandeja: 'p-bandeja-c.html?linea=sac' },
    { id: 'ampliaciones', nombre: 'Ampliaciones', bandeja: 'p-bandeja-c.html?linea=ampliaciones' },
    { id: 'ventas', nombre: 'Ventas', bandeja: 'p-bandeja-v.html' }
  ];
  var PERM = P.permisos || window.MMPermisos || {};
  var persona = P.persona || null;
  var EJEC = ['EV', 'EAm', 'AS'];
  var DISP = [
    { k: 'disponible', t: 'Disponible', c: 'ok' }, { k: 'comida', t: 'Comida', c: 'warn' },
    { k: 'capacitacion', t: 'Capacitación', c: 'info' }, { k: 'desconectado', t: 'Desconectado', c: '' }
  ];
  function areasVisibles() {
    if (!persona) return AREAS;
    var alc = P.can ? P.can('PERM-02') : 'T';
    if (alc === 'T') return AREAS;
    return AREAS.filter(function (a) { return (persona.equipos || []).indexOf(a.id) >= 0; });
  }
  function asesoresDe(area) {
    return (PERM.personas || []).filter(function (u) {
      return u.estado === 'activo' && EJEC.indexOf(u.perfil) >= 0 && (u.equipos || []).indexOf(area) >= 0;
    }).map(function (u, i) {
      var d = u.id === 'u-fer' ? DISP[1] : (i === 3 ? DISP[3] : DISP[0]);
      return { id: u.id, nombre: u.nombre, disp: d };
    });
  }

  /* Conversaciones ficticias por área. estado: bot | sin_asignar | pend_asesor | pend_cliente */
  var CLIENTES = {
    sac: ['Jaime Correa Lozano', 'Alejandra Morales Ochoa', 'Luis Ángel Pineda', 'Marisol Vega Ruiz', 'Gerardo Salas Ibarra', 'Teresa Gómez Lugo', 'Ramiro Fuentes Arce', 'Daniela Cruz Olvera'],
    ampliaciones: ['Patricia Nieto Ríos', 'Héctor Robles Cano', 'Claudia Márquez Soto', 'Fernando Ávila Paz', 'Norma Estrada Leal', 'Óscar Medina Toledo', 'Lucía Herrera Gil'],
    ventas: ['Mario Durán Cid', 'Karen Torres Vela', 'Iván Castillo Mora', 'Sofía Ramos Lara', 'Arturo Lima Peña', 'Brenda Solís Rey']
  };
  var ESTADOS = ['bot', 'sin_asignar', 'pend_asesor', 'pend_cliente', 'pend_asesor', 'bot', 'pend_cliente', 'sin_asignar'];
  var EST_TXT = { bot: ['Con Moni', 'info'], sin_asignar: ['Sin asignar', 'bad'], pend_asesor: ['Pendiente asesor', 'warn'], pend_cliente: ['Pendiente cliente', 'ok'] };
  var DATA = {};
  AREAS.forEach(function (a) {
    var as = asesoresDe(a.id);
    DATA[a.id] = (CLIENTES[a.id] || []).map(function (n, i) {
      var st = ESTADOS[i % ESTADOS.length];
      var who = (st === 'bot' || st === 'sin_asignar' || !as.length) ? null : as[i % as.length];
      return { id: a.id + '-' + (i + 1), cliente: n, estado: st, asesor: who ? who.id : null, espera: [3, 41, 12, 95, 7, 2, 26, 64][i % 8], humana: st === 'sin_asignar' || (st === 'bot' && i % 3 === 0) };
    });
  });

  var S = { area: null, asesor: '', humana: false, ts: new Date() };
  var vis = areasVisibles();
  S.area = vis.length ? vis[0].id : null;
  try { var q = new URLSearchParams(location.search).get('area'); if (q && vis.some(function (a) { return a.id === q; })) S.area = q; } catch (e) {}

  function hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function mins(m) { return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
  function nombreDe(id) { var u = (PERM.personas || []).filter(function (p) { return p.id === id; })[0]; return u ? u.nombre : '—'; }

  function render() {
    if (!vis.length) {
      root.innerHTML = '<div class="sv-head"><div><h1>Supervisión</h1></div></div><p class="sv-empty">Tu perfil no supervisa ningún equipo.</p>';
      return;
    }
    var area = vis.filter(function (a) { return a.id === S.area; })[0];
    var as = asesoresDe(area.id);
    var all = DATA[area.id];
    var rows = all.filter(function (c) { return (!S.asesor || c.asesor === S.asesor) && (!S.humana || c.humana); });
    var k = {
      activas: all.length,
      sin: all.filter(function (c) { return c.estado === 'sin_asignar'; }).length,
      pend: all.filter(function (c) { return c.estado === 'pend_asesor'; }).length,
      con: all.filter(function (c) { return c.asesor; }).length,
      bot: all.filter(function (c) { return c.estado === 'bot'; }).length
    };
    var puedeReasignar = !P.can || !!P.can('PERM-04');
    var h = '';
    h += '<div class="sv-head"><div><h1>Supervisión</h1><p class="sv-muted">Tu equipo en vivo. Se actualiza solo cada 30 segundos · última actualización ' + hhmm(S.ts) + '</p></div>' +
      '<div class="sv-acts"><button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-sv="refresh">' + I('refresh-cw') + '<span>Actualizar</span></button>' +
      '<a class="mm-btn mm-btn--sm mm-btn--primary" href="' + area.bandeja + '">' + I('inbox') + '<span>Abrir bandeja del área</span></a></div></div>';
    if (vis.length > 1) {
      h += '<div class="sv-tabs" role="tablist" aria-label="Área">' + vis.map(function (a) {
        return '<button type="button" role="tab" class="sv-tab" data-sv-area="' + a.id + '" aria-selected="' + (a.id === S.area) + '">' + esc(a.nombre) + '</button>';
      }).join('') + '</div>';
    }
    h += '<dl class="sv-kpis">' +
      '<div class="sv-kpi"><dt>Activas</dt><dd>' + k.activas + '</dd></div>' +
      '<div class="sv-kpi' + (k.sin ? ' sv-kpi--warn' : '') + '"><dt>Sin asignar</dt><dd>' + k.sin + '</dd></div>' +
      '<div class="sv-kpi' + (k.pend ? ' sv-kpi--warn' : '') + '"><dt>Pend. asesor</dt><dd>' + k.pend + '</dd></div>' +
      '<div class="sv-kpi"><dt>Con asesor</dt><dd>' + k.con + '</dd></div>' +
      '<div class="sv-kpi"><dt>Con bot IA</dt><dd>' + k.bot + '</dd></div></dl>';
    h += '<div class="sv-bar"><label class="sv-sr" for="sv-f-asesor">Asesor</label><select class="mm-input mm-input--sm" id="sv-f-asesor" data-sv="asesor"><option value="">Todos los asesores</option>' +
      as.map(function (a) { return '<option value="' + a.id + '"' + (S.asesor === a.id ? ' selected' : '') + '>' + esc(a.nombre) + '</option>'; }).join('') + '</select>' +
      '<label class="sv-chk"><input type="checkbox" id="sv-f-humana" data-sv="humana"' + (S.humana ? ' checked' : '') + '> Solo atención humana</label></div>';
    /* Carga por asesor */
    h += '<section class="sv-card" aria-labelledby="sv-carga"><h2 id="sv-carga">Carga por asesor</h2><div class="sv-wrap"><table class="sv-tbl"><thead><tr><th scope="col">Asesor</th><th scope="col">Disponibilidad</th><th scope="col" class="num">Activas</th><th scope="col" class="num">Pend. asesor</th><th scope="col" class="num">Espera más larga</th></tr></thead><tbody>' +
      (as.length ? as.map(function (a) {
        var mine = all.filter(function (c) { return c.asesor === a.id; });
        var pend = mine.filter(function (c) { return c.estado === 'pend_asesor'; });
        var max = pend.reduce(function (m, c) { return Math.max(m, c.espera); }, 0);
        return '<tr><td>' + esc(a.nombre) + '</td><td><span class="sv-pill' + (a.disp.c ? ' sv-pill--' + a.disp.c : '') + '">' + a.disp.t + '</span></td><td class="num">' + mine.length + '</td><td class="num">' + pend.length + '</td><td class="num">' + (max ? mins(max) : '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="5" class="sv-empty">Este equipo no tiene asesores activos.</td></tr>') +
      '</tbody></table></div></section>';
    /* Conversaciones */
    h += '<section class="sv-card" aria-labelledby="sv-convs"><h2 id="sv-convs">Conversaciones activas (' + rows.length + ')</h2><div class="sv-wrap"><table class="sv-tbl"><thead><tr><th scope="col">Cliente</th><th scope="col">Estado</th><th scope="col">Asesor</th><th scope="col" class="num">Esperando</th><th scope="col"><span class="sv-sr">Acciones</span></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (c) {
        var e = EST_TXT[c.estado];
        return '<tr><td>' + esc(c.cliente) + (c.humana ? ' <span class="sv-pill sv-pill--warn" title="El cliente pidió hablar con una persona">Atención humana</span>' : '') + '</td>' +
          '<td><span class="sv-pill sv-pill--' + e[1] + '">' + e[0] + '</span></td>' +
          '<td>' + (c.asesor ? esc(nombreDe(c.asesor)) : '—') + '</td><td class="num">' + mins(c.espera) + '</td>' +
          '<td><div class="sv-acts">' + (puedeReasignar ? '<button type="button" class="mm-btn mm-btn--xs mm-btn--secondary" data-sv-re="' + c.id + '">' + I('shuffle') + '<span>' + (c.asesor ? 'Reasignar' : 'Asignar') + '</span></button>' : '') +
          '<a class="mm-btn mm-btn--xs mm-btn--ghost" href="' + area.bandeja + '">' + I('external-link') + '<span>Abrir</span></a></div></td></tr>';
      }).join('') : '<tr><td colspan="5" class="sv-empty">No hay conversaciones con estos filtros.</td></tr>') +
      '</tbody></table></div></section>';
    root.innerHTML = h;
  }

  var reId = null;
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-sv-area],[data-sv="refresh"],[data-sv-re]'); if (!t) return;
    if (t.hasAttribute('data-sv-area')) { S.area = t.getAttribute('data-sv-area'); S.asesor = ''; render(); return; }
    if (t.getAttribute('data-sv') === 'refresh') { S.ts = new Date(); render(); if (P.toast) P.toast({ title: 'Supervisión actualizada', color: 'neutral', icon: 'refresh-cw' }); return; }
    reId = t.getAttribute('data-sv-re');
    var c = DATA[S.area].filter(function (x) { return x.id === reId; })[0]; if (!c) return;
    document.getElementById('sv-re-desc').textContent = c.cliente + (c.asesor ? ' · hoy con ' + nombreDe(c.asesor) : ' · sin asignar');
    document.getElementById('sv-re-to').innerHTML = asesoresDe(S.area).filter(function (a) { return a.disp.k === 'disponible' && a.id !== c.asesor; })
      .map(function (a) { return '<option value="' + a.id + '">' + esc(a.nombre) + '</option>'; }).join('') || '<option value="">Nadie disponible</option>';
    if (P.openModal) P.openModal('sv-reasignar'); else document.getElementById('sv-reasignar').hidden = false;
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.getAttribute('data-sv') === 'asesor') { S.asesor = t.value; render(); }
    if (t.getAttribute('data-sv') === 'humana') { S.humana = t.checked; render(); }
  });
  document.getElementById('sv-re-ok').addEventListener('click', function () {
    var to = document.getElementById('sv-re-to').value;
    var c = DATA[S.area].filter(function (x) { return x.id === reId; })[0];
    if (!c || !to) return;
    c.asesor = to; if (c.estado === 'sin_asignar' || c.estado === 'bot') c.estado = 'pend_asesor';
    if (P.closeModal) P.closeModal('sv-reasignar'); else document.getElementById('sv-reasignar').hidden = true;
    render();
    if (P.toast) P.toast({ title: 'Conversación reasignada', description: c.cliente + ' ahora está con ' + nombreDe(to) + '. (Simulado)', color: 'success' });
    if (P.log) P.log({ tipo: 'equipos', accion: 'Reasignó una conversación', objeto: c.cliente, equipo: S.area, antes: '—', despues: nombreDe(to) });
  });
  document.querySelectorAll('#sv-reasignar [data-proto-close]').forEach(function (b) {
    b.addEventListener('click', function () { document.getElementById('sv-reasignar').hidden = true; });
  });
  setInterval(function () { S.ts = new Date(); var x = root.querySelector('.sv-head .sv-muted'); if (x) x.textContent = 'Tu equipo en vivo. Se actualiza solo cada 30 segundos · última actualización ' + hhmm(S.ts); }, 30000);
  document.addEventListener('mmproto:persona', function () { location.reload(); });
  render();
})();
