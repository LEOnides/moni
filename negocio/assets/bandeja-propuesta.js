/* =====================================================================
   Capa "Propuesta" de la bandeja (specs 02, 03 y lo de 05 que toca a la bandeja)
   sobre la réplica de prod.
   - No modifica nada de prod: se engancha a p-bandeja-v / p-bandeja-c con
     MMPropuesta.items / row / after / ready / scope / details / dayHeads.
   - Dos vistas del selector "Prototipo":
       Roles de hoy  -> las 5 roles de prod (comportamiento de prod + capa).
       Personas      -> nivel x equipo de la spec 05 (MMProto.mode === 'personas',
                        MMProto.persona, MMProto.can). Sin MMProto.can se usa la
                        matriz local de spec 05 §5.1 (respaldo).
   - Lo nuevo lleva .prop-mark (contorno punteado ámbar) o la etiqueta "Nuevo".
     ?marcas=0 las oculta. Controles de prueba en el botón "Prototipo · Bandeja".
   - Sin red. Datos ficticios. Catálogos en assets/catalogos.js (MMCatalogos).
   ===================================================================== */
(function () {
  'use strict';
  var P = window.MMProto, K = window.MMCatalogos;
  var MODE = document.body.getAttribute('data-propuesta') || 'v'; // v | c | todas
  var D = 24 * 3600 * 1000;
  function syncMarks() {
    var off = /[?&]marcas=0/.test(location.search); try { off = off || localStorage.getItem('mmproto.marcas') === '0'; } catch (e) {}
    document.body.classList.toggle('prop-sin-marcas', off);
  }
  syncMarks();
  document.addEventListener('click', function (e) { if (e.target.closest('[data-proto-marks]')) setTimeout(syncMarks, 0); });
  // Cambiar de persona o de vista: proto.js recarga las pantallas de prod (contrato de assets/shell.md)

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function I(n, c) { return P.icon(n, c); }
  function $(id) { return document.getElementById(id); }
  function api(src) { return src === 'c' ? window.MMBandejaC : window.MMBandejaV; }
  function money(n) { return '$' + Math.round(n).toLocaleString('es-MX'); }
  var TZ = 'America/Mexico_City';
  function longDate(isoDay) { return new Date(isoDay + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function firstName(s) { return String(s || '').trim().split(/\s+/)[0] || ''; }
  function sortEs(a, b) { return a.localeCompare(b, 'es', { sensitivity: 'base' }); }
  var NEW_TAG = '<span class="prop-new" aria-hidden="true">Nuevo</span>';
  var PROTO_TAG = '<span class="prop-proto" aria-hidden="true">Prototipo</span>';

  // Íconos que no están en el sprite de prod (lucide)
  (function () {
    var sp = document.querySelector('svg[style*="display:none"]');
    if (!sp) return;
    sp.insertAdjacentHTML('beforeend',
      '<symbol id="i-zap" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></symbol>' +
      '<symbol id="i-clipboard-check" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></g></symbol>' +
      '<symbol id="i-hand" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></g></symbol>');
  })();

  /* ---------------- Controles de prueba (panel "Prototipo · Bandeja") ---------------- */
  /* develop 18cd0f9: tipificaciones y respuestas rápidas ya vienen del backend (CRUD en Configuración) → catBackend encendido */
  var CTRL_DEF = { fail: false, line: true, state: true, ctx: true, catBackend: true, threadClose: true, quickReplies: true, templates24h: true, serverToday: false };
  var CTRL = (function () { var o = {}; try { o = JSON.parse(localStorage.getItem('mmproto.bandeja') || '{}') || {}; } catch (e) {} var r = {}; Object.keys(CTRL_DEF).forEach(function (k) { r[k] = k in o ? !!o[k] : CTRL_DEF[k]; }); return r; })();
  function saveCtrl() { try { localStorage.setItem('mmproto.bandeja', JSON.stringify(CTRL)); } catch (e) {} }

  /* ---------------- Datos ficticios de la capa ---------------- */
  // Línea de negocio de cada cliente (business_line; hoy no existe: D-BAN-07 / B03).
  var CLIENT_LINE = { 1042: 'sac', 1043: 'sac', 1044: 'ampliaciones', 1045: 'ampliaciones', 1046: 'ampliaciones' };
  function clientLine(id) { if (id in CLIENT_LINE) return CLIENT_LINE[id]; return ['sac', 'ampliaciones'][(id - 1050) % 2]; }
  // Oferta de Ampliación (offer; fuente por confirmar con Riesgo/Data, P-BAN-02). 1055 sin oferta a propósito.
  var OFFER = {
    1044: { current_limit: 100000, eligible: 50000, new_limit: 150000, valid_until: '2026-12-15', campaign: 'Ampliación diciembre', usage_pct: 85, on_time: '10 de 12' },
    1045: { current_limit: 60000, eligible: 20000, new_limit: 80000, valid_until: '2026-12-31', campaign: 'Ampliación diciembre', usage_pct: 72, on_time: '12 de 12' },
    1046: { current_limit: 80000, eligible: 30000, new_limit: 110000, valid_until: '2026-12-20', campaign: 'Ampliación diciembre', usage_pct: 91, on_time: '9 de 12' },
    1051: { current_limit: 45000, eligible: 15000, new_limit: 60000, valid_until: '2027-01-10', campaign: 'Base activa enero', usage_pct: 64, on_time: '6 de 6' },
    1053: { current_limit: 30000, eligible: 10000, new_limit: 40000, valid_until: '2027-01-10', campaign: 'Base activa enero', usage_pct: 58, on_time: '8 de 9' }
  };
  // Contexto de servicio SAC (service_context; C04, C05). 1054 y 1058 sin contexto a propósito.
  var SERVICE = {
    1042: { handoff_reason: 'Fecha de corte', account_status: 'Al día', balance: 18900, minimum_payment: 1800, due_date: '2026-12-15', last_payment: '25 nov 2026 · $1,800', bot_summary: 'Preguntó su fecha de corte. Moni no encontró el calendario de pagos y la pasó a un asesor.' },
    1043: { handoff_reason: 'Aclaración de pago', account_status: 'Al día', balance: 42300, minimum_payment: 3200, due_date: '2026-12-02', last_payment: '25 nov 2026 · $3,200', bot_summary: 'Validó CURP. El pago del 25 no se refleja.' },
    1050: { handoff_reason: 'Carta de cancelación', account_status: 'Liquidada', balance: 0.01, minimum_payment: 0.01, due_date: '2026-12-10', last_payment: '20 nov 2026 · $5,400', bot_summary: 'Liquidó su línea y pide carta de cancelación.' },
    1052: { handoff_reason: 'Datos fiscales', account_status: 'Al día', balance: 12500, minimum_payment: 1100, due_date: '2026-12-18', last_payment: '18 nov 2026 · $1,100', bot_summary: 'Quiere actualizar su RFC para facturar intereses.' },
    1056: { handoff_reason: 'Queja', account_status: 'Atraso 5 días', balance: 26800, minimum_payment: 2400, due_date: '2026-11-28', last_payment: '28 oct 2026 · $2,400', bot_summary: 'Molesto por llamadas de cobranza. Pide hablar con una persona.' }
  };
  // Estado de conversación que mandaría el backend (conversation_status). Sin dato se deduce (BAN-RF-06).
  var CONV = { 'v:104': 'cerrado', 'v:108': 'pendiente_cliente', 'c:1046': 'cerrado', 'c:1051': 'pendiente_cliente' };
  var ACT = {}; // estado que dejaron las acciones de esta sesión (tipificar, plantilla)

  // Equipos y asesores (spec 05 §3.3). Solo en la vista Personas; en Roles de hoy manda prod.
  var EXTRA_EXECS = [
    { id: 'u-ec-04', name: 'Rubén Salas Ortiz' },     // SAC, baja indefinida (inactivo)
    { id: 'u-ec-05', name: 'Daniela Fuentes Mora' },  // Ampliaciones
    { id: 'u-ec-06', name: 'Óscar Peña Ruiz' }        // dejó SAC: sus conversaciones vuelven a la cola
  ];
  var TEAM = { ventas: ['u-el-01', 'u-el-02', 'u-el-03', 'u-el-04'], sac: ['u-ec-01', 'u-ec-02', 'u-ec-04'], ampliaciones: ['u-ec-01', 'u-ec-03', 'u-ec-05'] };
  var INACTIVE = { 'u-ec-04': 'Baja indefinida', 'u-el-04': 'Vacaciones hasta el 8 dic' };
  var CLIENT_ASSIGN = { // asignación coherente con los equipos (vista Personas)
    1042: 'u-ec-01', 1043: null, 1044: 'u-ec-03', 1045: 'u-ec-01', 1046: 'u-ec-05',
    1050: 'u-ec-02', 1052: 'u-ec-01', 1054: 'u-ec-06', 1056: 'u-ec-02', 1058: null,
    1051: 'u-ec-03', 1053: null, 1055: 'u-ec-03', 1057: 'u-ec-05', 1059: 'u-ec-01'
  };
  var LEFT = {}; // conversaciones que volvieron a la cola porque su asesor dejó el equipo
  var LINE_LABEL = { ventas: 'Ventas', sac: 'SAC', ampliaciones: 'Ampliaciones' };

  var STATE = {
    con_bot: { label: 'Con Moni', color: 'info', icon: 'bot' },
    pendiente_asesor: { label: 'Te toca', color: 'warning', icon: 'hand' },
    abierto: { label: 'Abierta', color: 'success', icon: 'message-square' },
    pendiente_cliente: { label: 'Esperando cliente', color: 'neutral', icon: 'clock' },
    cerrado: { label: 'Cerrada', color: 'neutral', icon: 'check-circle-2' }
  };
  function stateOpts() { // BAN-RF-07: Esperando cliente y Cerrada solo si el backend manda estado
    var o = [['all', 'Todas'], ['con_bot', 'Con Moni'], ['pendiente_asesor', 'Te toca'], ['abierto', 'Abierta']];
    if (CTRL.state) o.push(['pendiente_cliente', 'Esperando cliente'], ['cerrado', 'Cerrada']);
    return o;
  }
  function stateOf(src, c) {
    var k = src + ':' + c.id;
    if (ACT[k]) return ACT[k];
    if (CTRL.state && CONV[k]) return CONV[k];
    if (c.is_bot_active !== false) return 'con_bot';
    return c.unread > 0 ? 'pendiente_asesor' : 'abierto';
  }
  function lineOf(src, c) { return src === 'v' ? 'ventas' : (CTRL.line ? clientLine(c.id) : null); }

  /* ---------------- Quién mira: roles de hoy o persona (spec 05) ---------------- */
  var CODES = ['SA', 'AP', 'DIR', 'SV', 'EV', 'SAm', 'EAm', 'SS', 'AS', 'SC', 'EC'];
  var LEVEL = { SA: 'sa', AP: 'ap', DIR: 'dir', SV: 'sup', SAm: 'sup', SS: 'sup', SC: 'sup', EV: 'eje', EAm: 'eje', AS: 'eje', EC: 'eje' };
  function personaOn() { return P.mode === 'personas' && !!P.persona; }
  function profileCode(p) {
    var raw = p.perfil && typeof p.perfil === 'object' ? (p.perfil.codigo || p.perfil.code || p.perfil.id || p.perfil.nombre) : (p.perfil || p.codigo || '');
    raw = String(raw || '');
    for (var i = 0; i < CODES.length; i++) if (CODES[i].toLowerCase() === raw.toLowerCase()) return CODES[i];
    var s = raw.toLowerCase();
    if (/superadmin/.test(s)) return 'SA';
    if (/plataforma/.test(s)) return 'AP';
    if (/director/.test(s)) return 'DIR';
    var sup = /supervis/.test(s);
    if (/ventas/.test(s)) return sup ? 'SV' : 'EV';
    if (/ampliaci/.test(s)) return sup ? 'SAm' : 'EAm';
    if (/cobranza/.test(s)) return sup ? 'SC' : 'EC';
    if (/atenci|sac|asesor/.test(s)) return sup ? 'SS' : 'AS';
    return null;
  }
  function teamId(t) {
    var s = String(t && typeof t === 'object' ? (t.id || t.nombre) : t || '').toLowerCase();
    if (/venta/.test(s)) return 'ventas'; if (/ampliaci/.test(s)) return 'ampliaciones'; if (/cobranza/.test(s)) return 'cobranza';
    if (/sac|atenci/.test(s)) return 'sac'; return s;
  }
  var ALL_TEAMS = ['ventas', 'sac', 'ampliaciones'];
  function meFor(code, teams) {
    if (LEVEL[code] !== 'eje') return null;
    if (code === 'EV' || (teams.length === 1 && teams[0] === 'ventas')) return 'u-el-01';
    var s = teams.indexOf('sac') >= 0, a = teams.indexOf('ampliaciones') >= 0;
    return s && a ? 'u-ec-01' : s ? 'u-ec-02' : a ? 'u-ec-03' : null;
  }
  var WHO = null;
  function who() {
    if (WHO) return WHO;
    if (personaOn()) {
      var p = P.persona, code = profileCode(p), lv = LEVEL[code] || 'none';
      var teams = (p.equipos || p.teams || []).map(teamId).filter(function (t) { return ALL_TEAMS.indexOf(t) >= 0; });
      if (lv === 'sa' || lv === 'ap') teams = ALL_TEAMS.slice();
      if (!teams.length && lv !== 'sa' && lv !== 'ap') lv = 'none';
      WHO = { persona: true, code: code, level: lv, teams: teams, name: p.nombre || p.name || '', me: meFor(code, teams) };
    } else {
      var r = P.role;
      var m = { superadmin: ['sa', ALL_TEAMS, null], admin: ['sa', ALL_TEAMS, null], leads: ['sup', ['ventas'], null], clients: ['sup', ['sac', 'ampliaciones'], null],
        ejecutivo_lead: ['eje', ['ventas'], 'u-el-01'], ejecutivo_client: ['eje', ['sac', 'ampliaciones'], 'u-ec-01'] }[r] || ['none', [], null];
      WHO = { persona: false, code: null, level: m[0], teams: m[1].slice(), name: P.user && P.user.full_name, me: m[2] };
    }
    return WHO;
  }
  // Matriz de spec 05 §5.1 (respaldo si MMProto.can todavía no existe)
  var G = 'G', T = 'T', Pp = 'P';
  var LOCAL = {
    'PERM-01': { SA: T, AP: T, DIR: G, SV: G, EV: Pp, SAm: G, EAm: Pp, SS: G, AS: Pp },
    'PERM-02': { SA: T, AP: T, DIR: G, SV: G, SAm: G, SS: G },
    'PERM-03': { SA: T, SV: G, EV: Pp, SAm: G, EAm: Pp, SS: G, AS: Pp },
    'PERM-04': { SA: T, DIR: G, SV: G, SAm: G, SS: G },
    'PERM-05': { SA: T, SV: G, EV: Pp, SAm: G, EAm: Pp, SS: G, AS: Pp },
    'PERM-06': { SA: T, SV: G, EV: Pp, SAm: G, EAm: Pp, SS: G, AS: Pp },
    'PERM-07': { SA: T, SV: G, EV: Pp, SAm: G, EAm: Pp, SS: G, AS: Pp },
    'PERM-08': { SA: T, SV: G, SAm: G, EAm: G, SS: G },
    'PERM-09': { SA: T, AP: T, DIR: G, SV: G, EV: Pp },
    'PERM-10': { SA: T, AP: T, DIR: G, SS: G, AS: Pp },
    'PERM-11': { SA: T, AP: T, DIR: G, SAm: G, EAm: Pp },
    'PERM-12': { SA: T, AP: T, DIR: G, SV: G, EV: Pp, SAm: G, EAm: Pp, SS: G, AS: Pp },
    'PERM-14': { SA: T, DIR: G, SV: G, SAm: G, SS: G }
  };
  function scopeOf(perm, ctx) {
    var w = who();
    if (!w.persona) return perm === 'PERM-08' ? null : 'T'; // Roles de hoy: manda prod (PERM-08 no existe hoy)
    var r;
    if (typeof P.can === 'function') { try { r = P.can(perm, ctx || {}); } catch (e) { r = null; } }
    else r = (LOCAL[perm] || {})[w.code] || null;
    if (r === true) return 'T';
    if (r && typeof r === 'object') r = r.alcance || r.scope || null; // por si can() regresa { accion, alcance }
    return r || null;
  }
  function inTeams(line, src) {
    var t = who().teams;
    if (line) return t.indexOf(line) >= 0;
    return src === 'v' ? t.indexOf('ventas') >= 0 : (t.indexOf('sac') >= 0 || t.indexOf('ampliaciones') >= 0); // cliente sin línea
  }
  function assigneeOf(src, c) {
    var id = c.assigned_to || null; if (!id || !personaOn()) return id;
    var line = lineOf(src, c); if (!line) return (TEAM.sac.indexOf(id) >= 0 || TEAM.ampliaciones.indexOf(id) >= 0) ? id : null;
    return TEAM[line] && TEAM[line].indexOf(id) >= 0 ? id : null; // salió del equipo: vuelve a la cola (BAN-RF-22)
  }
  var DO = { 'PERM-03': 1, 'PERM-04': 1, 'PERM-05': 1, 'PERM-06': 1, 'PERM-07': 1, 'PERM-08': 1, 'PERM-14': 1 };
  function ctxFor(perm, line, src, asg) {
    var g = line || (src === 'v' ? 'ventas' : ['sac', 'ampliaciones']);
    var ctx = { grupo: g, equipo: g, accion: DO[perm] ? 'hacer' : 'ver' };
    if (asg !== undefined) ctx.asignadoA = asg && asg === who().me && P.persona ? P.persona.id : asg; // MMProto.can compara con el id de la persona
    return ctx;
  }
  function allowed(perm, src, c) {
    var line = c ? lineOf(src, c) : null, asg = c ? assigneeOf(src, c) : null;
    var s = scopeOf(perm, c ? ctxFor(perm, line, src, asg) : { accion: DO[perm] ? 'hacer' : 'ver' });
    if (!s) return false;
    if (s === 'T') return true;
    if (!c) return true;
    if (s === 'G') return inTeams(line, src);
    if (s === 'P') return inTeams(line, src) && !!asg && asg === who().me;
    return false;
  }
  // ¿Tiene el permiso en alguna conversación de esta línea? (botones de la lista)
  function allowedLine(perm, line) {
    var s = scopeOf(perm, ctxFor(perm, line === 'clientes' ? null : line, line === 'ventas' ? 'v' : 'c')); if (!s) return false;
    if (s === 'T') return true;
    return line === 'clientes' ? inTeams(null, 'c') : inTeams(line, line === 'ventas' ? 'v' : 'c');
  }
  function supervises() { var l = who().level; return l === 'sa' || l === 'sup' || l === 'dir' || l === 'ap'; }
  function readOnlyLevel() { var l = who().level; return personaOn() && (l === 'dir' || l === 'ap'); }

  // Nombres de asesores (prod: SELLERS / EXECS) + extras de la vista Personas
  function execName(id) {
    if (!id) return null;
    var lists = [(window.MMBandejaV && window.MMBandejaV.execs) || [], (window.MMBandejaC && window.MMBandejaC.execs) || [], personaOn() ? EXTRA_EXECS : []];
    for (var i = 0; i < lists.length; i++) for (var j = 0; j < lists[i].length; j++) if (lists[i][j].id === id) return lists[i][j].full_name || lists[i][j].name;
    return null;
  }
  var dataReady = false;
  function setupPersonaData() {
    if (dataReady || !personaOn()) return;
    var C = window.MMBandejaC, V = window.MMBandejaV;
    if (C && C.execs) {
      EXTRA_EXECS.forEach(function (x) { if (!C.execs.some(function (e) { return e.id === x.id; })) C.execs.push({ id: x.id, name: x.name }); });
      C.list.forEach(function (c) {
        if (c.id in CLIENT_ASSIGN) c.assigned_to = CLIENT_ASSIGN[c.id];
        var t = TEAM[clientLine(c.id)] || [];
        if (c.assigned_to && t.indexOf(c.assigned_to) < 0) { LEFT[c.id] = c.assigned_to; c.assigned_to = null; } // dejó el equipo: vuelve a la cola (BAN-RF-22)
      });
    }
    // El ejecutivo de la persona lleva su nombre (prod lo muestra en "Asignado a")
    var w = who();
    if (w.me && w.name) [V && V.execs, C && C.execs].forEach(function (arr) { (arr || []).forEach(function (e) { if (e.id === w.me) { if (e.full_name) e.full_name = w.name; else e.name = w.name; } }); });
    dataReady = !!(C || MODE === 'v') && !!(V || MODE === 'c');
  }

  /* ---------------- Estado de la capa ---------------- */
  var UI = { conv: 'all', line: 'ventas', sub: 'clientes', active: MODE === 'c' ? 'c' : 'v', qr: null, close: null, tpl: null, nc: null, total: { v: 0, c: 0 }, loading: false, drawer: false, logged: {} };
  function clientSubs() { return ['sac', 'ampliaciones'].filter(function (l) { return who().teams.indexOf(l) >= 0; }); }
  function effSub() { var s = clientSubs(); return s.length === 1 ? s[0] : UI.sub; }
  function lineChoices() { // líneas = equipos de la persona (BAN-RF-21); en Roles de hoy solo superadmin ve las dos
    var w = who();
    var hasV = w.teams.indexOf('ventas') >= 0, hasC = clientSubs().length > 0;
    if (!w.persona) { hasV = w.level === 'sa' || P.role === 'leads' || P.role === 'ejecutivo_lead'; hasC = w.level === 'sa' || P.role === 'clients' || P.role === 'ejecutivo_client'; }
    if (hasV && hasC) return ['todas', 'ventas', 'clientes'];
    return hasC ? ['clientes'] : ['ventas'];
  }
  function canSeeBoth() { return lineChoices().length > 1; }
  var urlLine = (location.search.match(/[?&]linea=(ventas|clientes|todas|sac|ampliaciones)/) || [])[1];
  if (urlLine === 'sac' || urlLine === 'ampliaciones') { UI.sub = urlLine; urlLine = 'clientes'; } // BAN-RF-02: linea=sac|ampliaciones
  function initLine() {
    if (MODE === 'todas') { var allowedL = lineChoices(); UI.line = allowedL.indexOf(urlLine) >= 0 ? urlLine : allowedL[0]; } // BAN-RF-02: línea no permitida → la primera permitida
    else UI.line = MODE === 'c' ? 'clientes' : 'ventas';
    var subs = clientSubs();
    if (subs.length < 2 || (UI.sub !== 'clientes' && subs.indexOf(UI.sub) < 0)) UI.sub = subs.length === 1 ? subs[0] : 'clientes';
    /* Leo 2026-12-06: en Clientes cada equipo tiene su vista (SAC o Ampliaciones); no hay vista combinada */
    if (MODE === 'c' && UI.sub === 'clientes') UI.sub = subs[0] || 'sac';
  }

  function current() {
    var src = MODE === 'todas' ? UI.active : MODE;
    var a = api(src); var c = a && a.selected();
    return c ? { src: src, c: c, a: a } : null;
  }

  /* ---------------- Alcance por persona (gancho en scoped() de prod) ---------------- */
  function scope(src, list) {
    if (!personaOn()) return null; // Roles de hoy: alcance de prod
    setupPersonaData();
    if (who().level === 'none') return []; // ROL-RNF-03: sin equipo no ve conversaciones
    return list.filter(function (c) { return allowed('PERM-01', src, c) && (supervises() || who().level === 'eje'); });
  }

  /* ---------------- Lista: items y filas ---------------- */
  function clientMatchesVentasFilters(c) {
    var V = api('v'), S = V.S;
    if (S.status !== 'all' || S.temp !== 'all') return false; // filtros exclusivos de prospectos
    if (S.search) {
      var q = S.search.toLowerCase(), name = (c.firstname + ' ' + c.lastname).toLowerCase();
      if (name.indexOf(q) < 0 && String(c.account_number || '').indexOf(q) < 0 && c.phone.replace(/\s/g, '').indexOf(q.replace(/\s/g, '')) < 0) return false;
    }
    if (S.date !== 'all') { var age = Date.now() - new Date(c.last_message_at).getTime(); if (age > (S.date === 'today' ? D : S.date === 'week' ? 7 * D : 30 * D)) return false; }
    if (S.channel !== 'all' && c.channel !== S.channel) return false;
    return true;
  }
  function items(src, arr) {
    var out = arr.map(function (c) { return c; });
    if (MODE === 'todas' && src === 'v' && UI.line === 'todas' && window.MMBandejaC) {
      var C = window.MMBandejaC;
      out = out.concat(C.scoped().filter(clientMatchesVentasFilters));
      out.sort(function (a, b) { return new Date(b.last_message_at) - new Date(a.last_message_at); });
    }
    var sub = effSub();
    if (src === 'c' && sub !== 'clientes' && CTRL.line) out = out.filter(function (c) { return clientLine(c.id) === sub; }); // BAN-RF-08
    if (UI.conv !== 'all') out = out.filter(function (c) { return stateOf(isClient(c) ? 'c' : 'v', c) === UI.conv; });
    if (UI.sort === 'prioridad') prioSort(out); else out.forEach(function (c) { c.__p = prio(isClient(c) ? 'c' : 'v', c); }); /* el semáforo de SAC se calcula en ambos órdenes */
    UI.lastTier = null;
    UI.total[src] = out.length;
    return out;
  }
  function isClient(c) { return window.MMBandejaC ? window.MMBandejaC.list.indexOf(c) >= 0 : MODE === 'c'; }
  function chip(color, icon, label, extra) { return '<span class="mm-chip mm-chip--' + color + ' prop-mark' + (extra ? ' ' + extra : '') + '">' + I(icon) + '<span>' + esc(label) + '</span></span>'; }
  function stateChip(src, c) { var s = STATE[stateOf(src, c)]; return chip(s.color, s.icon, s.label, 'prop-state'); }
  /* develop 18cd0f9 · ConversationStatusControl: el asesor cambia el estado a mano (abierto, pendiente asesor, pendiente cliente).
     Aquí, en la cabecera del hilo, solo si puede responder y la conversación ya no está con Moni ni cerrada. */
  var STATE_MANUAL = ['abierto', 'pendiente_asesor', 'pendiente_cliente'];
  function stateControl(src, c, ro) {
    var st = stateOf(src, c);
    if (!personaOn() || ro || !allowed('PERM-03', src, c) || STATE_MANUAL.indexOf(st) < 0) return stateChip(src, c);
    return '<label class="prop-state prop-state-ctl mm-chip mm-chip--' + STATE[st].color + '" title="Cambiar estado de la conversación">' + I(STATE[st].icon) +
      '<span class="prop-sr">Estado de la conversación</span><select data-prop-state-sel="' + src + '" aria-label="Estado de la conversación">' +
      STATE_MANUAL.map(function (k) { return '<option value="' + k + '"' + (k === st ? ' selected' : '') + '>' + esc(STATE[k].label) + '</option>'; }).join('') +
      '</select></label>';
  }
  document.addEventListener('change', function (e) {
    var sel = e.target.closest && e.target.closest('[data-prop-state-sel]'); if (!sel) return;
    var src = sel.getAttribute('data-prop-state-sel'), c = api(src).selected(); if (!c) return;
    ACT[src + ':' + c.id] = sel.value;
    refreshAll(src);
    P.toast({ title: 'Estado actualizado', description: STATE[sel.value].label, color: 'success', icon: 'check-circle-2' });
  });
  function lineChip(src, c) { var l = src === 'c' ? lineOf('c', c) : null; return src === 'c' ? chip('neutral', 'briefcase', 'Clientes' + (l ? ' · ' + LINE_LABEL[l] : ''), 'prop-line') : chip('neutral', 'users', 'Ventas', 'prop-line'); }
  function subChip(c) { var l = lineOf('c', c); return l ? chip('neutral', 'briefcase', LINE_LABEL[l], 'prop-line') : ''; }
  function showsLine() { return MODE === 'todas' && UI.line === 'todas'; }
  function lineOrSubChip(src, c) { return showsLine() ? lineChip(src, c) : (src === 'c' && effSub() === 'clientes' ? subChip(c) : ''); }
  function assigneeChip(src, c) { // BAN-RF-09: asesor asignado (solo supervisión)
    if (!supervises()) return '';
    var n = execName(assigneeOf(src, c));
    if (n) return chip('neutral', 'user', n, 'prop-asg');
    var h = chip('warning', 'user-minus', 'Sin asignar', 'prop-asg');
    return src === 'c' && LEFT[c.id] ? h.replace('<span class="mm-chip', '<span title="' + esc(execName(LEFT[c.id]) + ' dejó el equipo: la conversación volvió a la cola') + '" class="mm-chip') : h;
  }

  /* ---------------- Orden por prioridad y "siguiente acción" (Leo, 2026-12-04) ----------------
     Un mismo componente, tres operativas:
       - Ventas y Ampliaciones (intención): primero los abiertos con más calidez/intención que esperan a un humano.
         Ventas usa la calidez de prod. Ampliaciones usará la intención del cliente (dato por definir: c.intencion 0-100);
         mientras no exista, ordena solo por espera.
       - SAC (tiempo de respuesta): primero quien lleva más tiempo esperando respuesta contra el SLA (por definir).
     Niveles: 1 Atiende ya · 2 Siguiente · 3 Recupera · 4 Por responder · 5 Sin acción pendiente · 9 Cerradas.
     Dentro de cada nivel: ventana de 24 h de WhatsApp por vencer primero; luego mayor espera (o mayor calidez en Recupera).
     Datos: calidez, no leídos, último mensaje y estado ya existen. Nuevos y aditivos: business_line (SAC/Ampliaciones,
     ya en PM-12), intención de Ampliaciones (PM-14) y SLA de SAC (configuración). No cambia el modelo existente. */
  /* SLA de SAC (metas del tablero de SAC compartido por Leo, 2026-12-06): chat atendido en menos de 3 min (meta 90 %)
     y en menos de 1 min (meta 80 %); respuestas siguientes en 0 a 5 min. Rojo: pasó 3 min (fuera de SLA).
     Ámbar: pasó 1 min (fuera del objetivo de 1 min). Gris: menos de 1 min. Llamadas (nivel de servicio < 20 s) no aplican a la bandeja. */
  /* BAN-RF-37 (Leo 2026-12-08): semáforo por meta de la cola (meta = línea base −10 %). Rojo al llegar a la meta;
     ámbar desde el 33 % de la meta (warn_ratio). Meta ficticia de la cola de SAC: 3 min. Sin meta, no hay semáforo. */
  var META_SAC_SEG = 180, WARN_RATIO = 0.33;
  var SLA_SAC_MIN = META_SAC_SEG / 60, OBJ_SAC_MIN = SLA_SAC_MIN * WARN_RATIO;
  var ORDER_KEY = 'mmproto.bandeja.orden';
  UI.sort = (function () { try { return localStorage.getItem(ORDER_KEY) || 'prioridad'; } catch (e) { return 'prioridad'; } })();
  var TIER = {
    1: { label: 'Atiende ya', color: 'error' }, 2: { label: 'Siguiente', color: 'warning' }, 3: { label: 'Cierra o recupera', color: 'info' },
    4: { label: 'Por responder', color: 'neutral' }, 5: { label: 'Sin acción pendiente', color: 'neutral' }, 9: { label: 'Cerradas', color: 'neutral' }
  };
  function minsSince(iso) { return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); }
  function fmtWait(m) { return m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; }
  function opLine(src, c) { if (src === 'v') return 'ventas'; var l = lineOf('c', c); return l || 'sac'; } /* sin business_line: regla de SAC (tiempo) */
  function intentOf(src, c) {
    if (src === 'v') return c.temperature != null ? (Number(c.temperature) || 0) : null;
    return c.intencion != null ? (Number(c.intencion) || 0) : null; /* Ampliaciones: por definir (PM-14) */
  }
  function isClosed(src, c) {
    if (stateOf(src, c) === 'cerrado') return true;
    if (src === 'v') { var n = String(c.status || '').toLowerCase(); return n === 'not_interested' || n.indexOf('reject') >= 0 || n.indexOf('rechaz') >= 0 || String(c.credit_offer_decision || '') === 'REJECTED'; }
    return false;
  }
  function preapproved(src, c) { var n = String(c.status || '').toLowerCase(); return src === 'v' && (n === 'pre_approved' || n === 'preapproved'); }
  function botAsks(src, c) { return String(c.status || '').toLowerCase() === 'needs_attention' && c.is_bot_active !== false; }
  /* Leo 2026-12-06: abrir una conversación no la saca de su grupo. Sigue "por responder" hasta que alguien del
     equipo responde (mensaje del asesor después de cargar la bandeja); en prod: último mensaje del cliente sin respuesta humana. */
  var LOAD_TS = Date.now();
  function answeredNow(src, c) {
    var A = api(src), m = A && A.S && A.S.msgs && A.S.msgs[c.id]; if (!m) return false;
    for (var i = m.length - 1; i >= 0; i--) { if (m[i].role === 'user') return false; if (m[i].role === 'assistant' && m[i].at && Date.parse(m[i].at) >= LOAD_TS) return true; }
    return false;
  }
  function clientWrote(src, c) {
    if (c.__w0 === undefined) c.__w0 = c.unread > 0;
    return ((c.unread > 0 || c.__w0) && !answeredNow(src, c)) || stateOf(src, c) === 'pendiente_asesor';
  }
  function prio(src, c) {
    var line = opLine(src, c), wait = minsSince(c.last_message_at), act = null, tier = 5, lvl = 0;
    var win = c.channel !== 'voice' && clientWrote(src, c) && wait >= 20 * 60 && wait < 24 * 60; /* ventana de 24 h por vencer */
    if (isClosed(src, c)) return { tier: 9, wait: wait, win: false, line: line, act: null };
    if (line === 'sac') {
      if (clientWrote(src, c) || botAsks(src, c)) {
        tier = wait >= SLA_SAC_MIN ? 1 : wait >= OBJ_SAC_MIN ? 2 : 4;
        act = { k: 1, icon: 'corner-down-left', label: tier === 1 ? 'Responder · fuera de tiempo (' + fmtWait(wait) + ')' : tier === 2 ? 'Responder · vence en ' + fmtWait(SLA_SAC_MIN - wait) : 'Responder · espera ' + fmtWait(wait) };
        c.urgencia = tier === 1 ? { nivel: 'alta', motivo: 'fuera de tiempo' } : tier === 2 ? { nivel: 'media', motivo: 'se acerca a la meta' } : null;
      } else c.urgencia = null;
    } else {
      var t = intentOf(src, c); lvl = t == null ? 0 : t >= 70 ? 2 : t >= 40 ? 1 : 0;
      /* Leo 2026-12-06: "Cerrar crédito" no pesa igual que "Responder". Esperar al equipo (escribió o Moni pidió humano)
         define los niveles 1, 2 y 4; un preaprobado sin mensaje pendiente baja a "Cierra o recupera" (nivel 3). */
      var pending = clientWrote(src, c) || botAsks(src, c);
      if (pending) tier = lvl === 2 ? 1 : lvl === 1 ? 2 : 4;
      else if (preapproved(src, c)) tier = 3;
      else if (lvl > 0 && c.is_bot_active === false) tier = 3; /* abierta con un humano, sin respuesta del cliente: se enfría */
      else if (lvl > 0 && wait >= 24 * 60) tier = 3;
      if (clientWrote(src, c)) act = { k: 1, icon: 'corner-down-left', label: 'Responder · espera ' + fmtWait(wait) };
      else if (botAsks(src, c)) act = { k: 2, icon: 'user-check', label: 'Tomar conversación' };
      else if (preapproved(src, c)) act = { k: 3, icon: 'badge-check', label: 'Cerrar crédito' };
      else if (tier === 3) act = { k: 4, icon: 'refresh-cw', label: 'Recuperar · sin respuesta ' + fmtWait(wait) };
    }
    if (win && act) act.label += ' · ventana 24 h';
    return { tier: tier, wait: wait, win: win, line: line, act: act, intent: intentOf(src, c) };
  }
  function prioSort(arr) {
    var src = function (c) { return isClient(c) ? 'c' : 'v'; };
    arr.forEach(function (c) { c.__p = prio(src(c), c); });
    return arr.sort(function (a, b) {
      var A = a.__p, B = b.__p;
      if (A.tier !== B.tier) return A.tier - B.tier;
      if (A.win !== B.win) return A.win ? -1 : 1;
      var ka = A.act ? A.act.k : 9, kb = B.act ? B.act.k : 9; /* Responder > Tomar conversación > Cerrar crédito (por confirmar con Leo) */
      if (A.tier <= 4 && ka !== kb) return ka - kb;
      if (A.tier === 3 && (A.intent || 0) !== (B.intent || 0)) return (B.intent || 0) - (A.intent || 0);
      if (A.tier <= 4) return B.wait - A.wait; /* el que más espera, primero */
      return new Date(b.last_message_at) - new Date(a.last_message_at);
    });
  }
  function actionChip(p) {
    if (!p || !p.act) return '';
    var color = p.tier === 1 ? 'error' : p.tier === 2 ? 'warning' : p.tier === 3 ? 'info' : 'neutral';
    return '<span class="mm-chip mm-chip--' + color + ' prop-mark prop-act" title="Siguiente acción">' + I(p.act.icon) + '<span>' + esc(p.act.label) + '</span></span>';
  }
  /* Quita de la fila de prod las señales que la acción reemplaza: Bot desactivado, Requiere Atención, Atención Humana,
     punto rojo y sobre de no leídos (pasa a "espera"). La etapa del crédito y el canal se quedan (canal en gris). */
  function simplifyRow(html, p) {
    html = html.replace(/<span class="mm-chip mm-chip--error">(?:(?!<\/span><\/span>)[\s\S])*?Bot desactivado<\/span><\/span>/, '');
    html = html.replace(/<span class="mm-chip mm-chip--warning">(?:(?!<\/span><\/span>)[\s\S])*?Requiere Atención<\/span><\/span>/, '');
    html = html.replace(/<span class="mm-chip mm-chip--warning">(?:(?!<\/span><\/span>)[\s\S])*?Atención Humana<\/span><\/span>/, '');
    html = html.replace(/<span class="mm-conv__alert"[^>]*><\/span>/, '');
    html = html.replace(/<span class="mm-conv__unread"[\s\S]*?<\/span><\/span>/, p && p.tier <= 4 && p.act && /espera|fuera|vence/.test(p.act.label) ? '' : '');
    return html.replace('class="mm-conv__tags"', 'class="mm-conv__tags prop-tags-simple"');
  }
  /* Leo 2026-12-06: el canal (WhatsApp o llamada) es un dato de origen, no una acción. Sale de la fila de etiquetas
     y queda como icono gris, sin caja, debajo del avatar. */
  function channelUnderAvatar(html) {
    /* Tarjeta en grid de 2 columnas (Leo 2026-12-06): columna 1 = avatar y, 10 px abajo, el canal;
       columna 2 = nombre y hora en una fila, mensaje y etiquetas alineados al mismo borde izquierdo. */
    var ch = '', m = html.match(/<span class="mm-channel[^"]*" title="([^"]*)">([\s\S]*?)<\/span>/);
    if (m) {
      html = html.replace(m[0], '');
      var lbl = /mm-channel--voice/.test(m[0]) ? 'Llegó por llamada de voz' : 'Llegó por WhatsApp';
      ch = '<span class="prop-channel" role="img" aria-label="' + lbl + '" title="' + lbl + '">' + m[2] + '</span>';
    }
    var av = html.match(/<span class="mm-avatar[^>]*>[^<]*(?:<span class="mm-av-flama"[\s\S]*?<\/svg><\/span>)?<\/span>/);
    var avHtml = av ? av[0] : '';
    if (av) html = html.replace(av[0], '');
    var open = html.indexOf('>') + 1, close = html.lastIndexOf('</button>');
    var head = html.slice(0, open).replace('class="mm-conv', 'class="mm-conv prop-conv');
    return head + '<div class="prop-conv__aside">' + avHtml + ch + '</div><div class="prop-conv__body">' + html.slice(open, close) + '</div></button>';
  }
  function tierHead(t) { var d = TIER[t]; return '<div class="prop-tier prop-mark prop-tier--' + d.color + '" role="heading" aria-level="3"><span>' + esc(d.label) + '</span></div>'; }
  function row(src, c, fn) {
    var realSrc = isClient(c) ? 'c' : 'v';
    var html = realSrc === src ? fn(c) : api(realSrc).rowHtml(c);
    var pr = UI.sort === 'prioridad' ? (c.__p || prio(realSrc, c)) : null;
    var add = pr ? actionChip(pr) + lineOrSubChip(realSrc, c) + assigneeChip(realSrc, c) : lineOrSubChip(realSrc, c) + stateChip(realSrc, c) + assigneeChip(realSrc, c);
    if (pr) html = simplifyRow(html, pr);
    html = channelUnderAvatar(html);
    html = html.replace('<div class="mm-conv__tags">', '<div class="mm-conv__tags">' + add).replace('<div class="mm-conv__tags prop-tags-simple">', '<div class="mm-conv__tags prop-tags-simple">' + add);
    html = html.replace('<button type="button" class="mm-conv', '<button type="button" data-src="' + realSrc + '" data-tier="' + (pr ? pr.tier : '') + '" class="mm-conv');
    if (pr && pr.tier !== UI.lastTier) { UI.lastTier = pr.tier; html = tierHead(pr.tier) + html; }
    return html;
  }

  /* ---------------- Cabecera de la lista ---------------- */
  /* Leo 2026-12-06: en cada bandeja de equipo siempre hay una conversación abierta. Al entrar (y si la abierta deja de
     estar en la lista por un filtro o búsqueda) se abre la primera de la lista, que en orden "Prioridad" es la más importante. */
  var autoBusy = false;
  function autoOpen(src) {
    var A = api(src), list = $(headIds(src).list); if (!A || !list) return;
    var sel = list.querySelector('.mm-conv.is-selected');
    Array.prototype.forEach.call(list.querySelectorAll('.mm-conv[aria-current]'), function (b) { if (b !== sel) b.removeAttribute('aria-current'); });
    if (sel) { sel.setAttribute('aria-current', 'true'); return; }
    if (MODE === 'todas' || autoBusy) return;
    var first = list.querySelector('.mm-conv[data-id]'); if (!first) return;
    autoBusy = true;
    setTimeout(function () { try { A.select(Number(first.getAttribute('data-id'))); } finally { autoBusy = false; } }, 0);
  }
  function headIds(src) { return src === 'c' ? { inbox: 'cx-inbox', filters: 'cx-filters', tags: 'cx-tags', btnFilter: 'cx-btn-filter', list: 'cx-list', search: 'cx-search' } : { inbox: 'pb-inbox', filters: 'pb-filters', tags: 'pb-tags', btnFilter: 'pb-btn-filter', list: 'pb-list', search: 'pb-search' }; }
  function titleFor() { // BAN-RF-04 / tabla 3.1: título dentro de la bandeja (el menú conserva sus nombres)
    var l = who().level;
    return l === 'eje' || l === 'none' ? 'Mi bandeja' : l === 'dir' ? 'Bandeja de mi área' : l === 'ap' ? 'Bandeja de soporte' : 'Bandeja del equipo';
  }
  function lineTabs(src) {
    var cur = MODE === 'todas' ? UI.line : (src === 'c' ? 'clientes' : 'ventas');
    var opts = [['ventas', 'Ventas', 'users'], ['clientes', 'Clientes', 'briefcase'], ['todas', 'Todas', 'layout-grid']];
    return '<div class="prop-lines prop-mark" role="group" aria-label="Línea de negocio">' +
      '<div class="mm-tabs prop-lines__tabs">' + opts.map(function (o) {
        return '<button type="button" class="mm-tab mm-tab--neutral' + (cur === o[0] ? ' is-active' : '') + '" data-prop-line="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '" aria-label="Ver conversaciones de ' + (o[0] === 'todas' ? 'todas las líneas' : o[1]) + '">' + I(o[2]) + '<span>' + o[1] + '</span></button>';
      }).join('') + '</div></div>';
  }
  function upsert(head, sel, html, afterEl) {
    var el = head.querySelector(sel);
    if (!html) { if (el) el.remove(); return; }
    if (el) el.outerHTML = html; else afterEl.insertAdjacentHTML('afterend', html);
  }
  function decorateHead(src) {
    var ids = headIds(src), inbox = $(ids.inbox); if (!inbox) return;
    var head = inbox.querySelector('.mm-inbox__head'), titleRow = head.querySelector('.mm-inbox__title-row');
    inbox.querySelector('#' + ids.list).setAttribute('aria-label', 'Conversaciones'); // BAN-RNF-04
    // Título "Mi bandeja / Bandeja del equipo…" con total (BAN-RF-04)
    /* Leo 2026-12-06: sin título visible ("Bandeja del equipo" ya lo dice el menú). El título queda solo para lector de pantalla
       y en su lugar va el control de orden "Prioridad | Recientes" (sin la etiqueta "Orden"), en la misma fila que buscar y filtrar. */
    var t = titleRow.querySelector('.mm-inbox__title');
    var sopt = [['prioridad', 'Prioridad', 'list-checks'], ['reciente', 'Recientes', 'clock']];
    t.classList.add('prop-sr'); /* el <h2> sigue siendo el encabezado de la región, solo oculto a la vista */
    t.textContent = titleFor() + ', ' + UI.total[src] + ' conversaciones';
    var seg = titleRow.querySelector('.prop-seg');
    if (!seg) { seg = document.createElement('div'); seg.className = 'prop-seg prop-mark'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Ordenar conversaciones por'); t.insertAdjacentElement('afterend', seg); }
    seg.innerHTML = sopt.map(function (o) {
      return '<button type="button" class="prop-seg__btn' + (UI.sort === o[0] ? ' is-active' : '') + '" data-prop-sort="' + o[0] + '" aria-pressed="' + (UI.sort === o[0]) + '">' + I(o[2]) + '<span>' + o[1] + '</span></button>';
    }).join('');
    // Nueva conversación con plantilla (PERM-08, solo vista Personas)
    var acts = titleRow.querySelector('.mm-inbox__actions'), nb = acts.querySelector('[data-prop-new-conv]');
    var canNew = personaOn() && newConvLines().length > 0;
    if (canNew && !nb) acts.insertAdjacentHTML('afterbegin', '<button type="button" class="mm-btn mm-btn--sm mm-btn--square mm-btn--ghost-primary prop-mark" data-prop-new-conv title="Nueva conversación con plantilla" aria-label="Nueva conversación con plantilla">' + I('message-square-plus') + '</button>');
    if (!canNew && nb) nb.remove();
    var anchor = titleRow;
    /* Leo 2026-12-06: Ventas · Clientes · Todas solo en la vista unificada (superadmin); cada equipo ve únicamente su lista */
    if (MODE === 'todas' && canSeeBoth()) { upsert(head, '.prop-lines:not(.prop-subs)', lineTabs(src), anchor); anchor = head.querySelector('.prop-lines:not(.prop-subs)'); }
    else upsert(head, '.prop-lines:not(.prop-subs)', '', anchor);
    // Subfiltro SAC · Ampliaciones (BAN-RF-02, 08, 21): solo si la persona tiene los dos equipos
    if (src === 'c') {
      var subs = clientSubs(), shtml = '';
      if (subs.length > 1 && MODE === 'todas') { /* en p-bandeja-c la vista viene del menú (Atención a clientes / Ampliaciones) */
        var sopts = [['clientes', 'SAC y Ampliaciones'], ['sac', 'SAC'], ['ampliaciones', 'Ampliaciones']];
        shtml = '<div class="prop-lines prop-subs prop-mark" role="group" aria-label="Sublínea de Clientes"><div class="mm-tabs prop-lines__tabs">' + sopts.map(function (o) {
          return '<button type="button" class="mm-tab mm-tab--neutral' + (UI.sub === o[0] ? ' is-active' : '') + '" data-prop-sub="' + o[0] + '" aria-pressed="' + (UI.sub === o[0]) + '" aria-label="Ver ' + o[1] + '"><span>' + o[1] + '</span></button>';
        }).join('') + '</div></div>';
      }
      upsert(head, '.prop-subs', shtml, anchor);
      if (shtml) anchor = head.querySelector('.prop-subs');
      // BAN-RF-08 / BAN-RNF-02: sin business_line no se distingue SAC de Ampliaciones
      var warn = !CTRL.line && effSub() !== 'clientes' ? '<p class="prop-note prop-note--warn prop-mark prop-noline" role="status">' + I('alert-triangle') + '<span>Todavía no se distingue SAC de Ampliaciones: ves todas las conversaciones de clientes.</span></p>' : '';
      upsert(head, '.prop-noline', warn, anchor);
      if (warn) anchor = head.querySelector('.prop-noline');
    }
    upsert(head, '.prop-sort', '', anchor); /* el orden vive ahora en la fila del título */
    // Vista Todas: aclarar qué controles de prod solo aplican a prospectos
    if (src === 'v') {
      var nh = showsLine() ? '<p class="prop-note prop-mark prop-todas" role="note">' + I('info') + '<span>En Todas, Estado, Calidez, Asignación Aleatoria y Exportar aplican solo a prospectos.</span></p>' : '';
      upsert(head, '.prop-todas', nh, anchor);
      var sh = $('pb-btn-shuffle'), ex = $('pb-btn-export');
      if (sh) sh.title = showsLine() ? 'Asignación Aleatoria (solo prospectos)' : 'Asignación Aleatoria';
      if (ex) ex.title = showsLine() ? 'Exportar Reporte (solo prospectos)' : 'Exportar Reporte';
      if (personaOn()) { // PERM-14 exportar, PERM-04 asignar (vista Personas)
        if (ex) ex.hidden = !allowedLine('PERM-14', 'ventas');
        if (sh && !sh.hidden) sh.hidden = !allowedLine('PERM-04', 'ventas');
      }
    }
    // Filtro "Conversación" (BAN-RF-07) en la fila de filtros de prod
    if (UI.conv !== 'all' && !stateOpts().some(function (o) { return o[0] === UI.conv; })) UI.conv = 'all';
    var f = $(ids.filters), b = f.querySelector('[data-prop-filter]');
    if (!b) { f.insertAdjacentHTML('beforeend', '<button type="button" class="mm-inbox__filter prop-mark" data-prop-filter aria-label="Filtrar por estado de la conversación"><span class="mm-truncate"></span>' + I('chevron-down') + '</button>'); b = f.querySelector('[data-prop-filter]'); }
    b.querySelector('span').textContent = UI.conv === 'all' ? 'Conversación' : STATE[UI.conv].label;
    var tags = $(ids.tags);
    if (UI.conv !== 'all') {
      tags.insertAdjacentHTML('beforeend', '<span class="mm-badge mm-badge--xs mm-badge--soft-primary pb-ftag prop-mark" data-prop-clear role="button" aria-label="Quitar filtro de conversación">Conversación: ' + esc(STATE[UI.conv].label) + ' ' + I('x', 'mm-icon--3') + '</span>');
      tags.hidden = false;
    }
    decorateListBody(src);
  }
  // BAN-RF-11: esqueleto y vacíos
  function hasFilters(src) {
    var S = api(src === 'c' ? 'c' : 'v').S;
    if (UI.conv !== 'all') return true;
    if (src === 'c') return !!(S.search || S.status || S.channel);
    return !!(S.search || S.status !== 'all' || S.temp !== 'all' || S.date !== 'all' || S.channel !== 'all');
  }
  function clearFilters(src) {
    var S = api(src).S; UI.conv = 'all'; S.search = ''; var si = $(headIds(src).search); if (si) si.value = '';
    if (src === 'c') { S.status = ''; S.channel = ''; } else { S.status = S.temp = S.date = S.channel = 'all'; }
    S.page = 1; api(src).renderList();
  }
  function decorateListBody(src) {
    var list = $(headIds(src).list); if (!list) return;
    list.setAttribute('aria-busy', UI.loading ? 'true' : 'false');
    if (UI.loading) {
      list.innerHTML = '<div class="prop-skel prop-mark" aria-label="Cargando conversaciones">' + [0, 1, 2, 3, 4].map(function () { return '<div class="prop-skel__row"><span class="prop-skel__av"></span><span class="prop-skel__lines"><span></span><span></span></span></div>'; }).join('') + '</div>';
      return;
    }
    var empty = list.querySelector('.pb-list-empty'); if (!empty) return;
    var h;
    if (personaOn() && who().level === 'none') h = I('users') + '<h3>Todavía no tienes un equipo asignado</h3><p>Pide a Administración que te agregue a uno.</p>'; // BAN-RF-21
    else if (hasFilters(src)) h = I('filter') + '<h3>Nada con estos filtros</h3><p>Prueba con otro estado o búsqueda.</p><button type="button" class="mm-btn mm-btn--xs mm-btn--soft-primary" data-prop-clear-all="' + src + '">' + I('x') + '<span>Quitar filtros</span></button>';
    else if (personaOn() && !lineVisible(src)) h = I('lock') + '<h3>Esta bandeja no es de tus equipos</h3><p>Tus equipos: ' + esc(who().teams.map(function (x) { return LINE_LABEL[x]; }).join(', ')) + '.</p>';
    else h = I('check-circle-2') + '<h3>Tu bandeja está al día</h3><p>No hay conversaciones por atender.</p>';
    empty.outerHTML = '<div class="pb-list-empty prop-mark" role="status">' + h + '</div>';
  }
  function lineVisible(src) { return src === 'c' ? clientSubs().length > 0 : who().teams.indexOf('ventas') >= 0; }

  /* ---------------- Encabezado del hilo ---------------- */
  function decorateChat(src) {
    var chat = $(src === 'c' ? 'cx-chat' : 'pb-chat'); if (!chat) return;
    var a = api(src), c = a.selected();
    chat.classList.add('prop-drawer');
    chat.classList.toggle('prop-drawer--open', UI.drawer && !!c);
    chat.classList.toggle('prop-readonly', !!c && !allowed('PERM-03', src, c) && personaOn());
    if (!c) { // BAN-RF-13: vacío del hilo
      var et = chat.querySelector('.mm-empty__title'), ed = chat.querySelector('.mm-empty__desc');
      if (et) { et.textContent = 'Elige una conversación'; et.classList.add('prop-mark'); }
      if (ed) ed.textContent = 'Selecciona una conversación de la lista para ver sus mensajes.';
      return;
    }
    var thread = chat.querySelector('.mm-thread');
    if (thread) { thread.setAttribute('role', 'region'); thread.setAttribute('aria-label', 'Conversación'); } // BAN-RNF-04
    var scl = chat.querySelector('.mm-messages-scroll'); if (scl) { scl.setAttribute('role', 'log'); scl.setAttribute('aria-label', 'Historial de mensajes'); }
    var det = chat.querySelector('.mm-details'); if (det) { det.setAttribute('role', 'region'); det.setAttribute('aria-label', 'Información del contacto'); }
    var headRow = chat.querySelector('.mm-thread__head-row'); if (!headRow) return;
    var ro = personaOn() && !allowed('PERM-03', src, c);
    // Vista Personas: Asignar según PERM-04 y equipo de la conversación (BAN-RF-22); prod en Roles de hoy
    if (personaOn()) {
      var pa = chat.querySelector('#pb-assign, #cx-assign'); if (pa) pa.remove();
      if (allowed('PERM-04', src, c)) {
        var asg = assigneeOf(src, c);
        var btn = '<button type="button" class="mm-btn mm-btn--sm mm-btn--soft mm-btn--rounded-xl prop-mark" style="font-weight:600" id="prop-assign" aria-haspopup="menu">' + I(asg ? 'user-cog' : 'user-plus') + '<span>' + (asg ? 'Reasignar' : 'Asignar') + '</span></button>';
        var acts = headRow.querySelector('.mm-thread__actions');
        var call = acts && acts.querySelector('#pb-call, #cx-call');
        if (call) call.insertAdjacentHTML('afterend', btn); else if (acts) acts.insertAdjacentHTML('afterbegin', btn);
      }
      if (ro) chat.querySelectorAll('#pb-call, #cx-call, #pb-status').forEach(function (x) { x.hidden = true; });
    }
    var tip = CTRL.threadClose && allowed('PERM-05', src, c) && stateOf(src, c) !== 'cerrado';
    headRow.insertAdjacentHTML('afterend', '<div class="prop-head-row prop-mark">' + NEW_TAG +
      lineOrSubChip(src, c) + stateControl(src, c, ro) + (ro ? chip('neutral', 'eye', 'Solo lectura', 'prop-ro') : '') + '<span class="prop-head-row__sp"></span>' +
      '<button type="button" class="mm-btn mm-btn--sm mm-btn--ghost mm-btn--rounded-xl prop-md-only" data-prop-drawer aria-expanded="' + UI.drawer + '" aria-controls="' + chat.id + '">' + I('panel-right-open') + '<span>Ver datos del contacto</span></button>' +
      (tip ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--soft mm-btn--rounded-xl" style="font-weight:600" data-prop-close aria-label="Tipificar la conversación">' + I('clipboard-check') + '<span>Tipificar</span></button>' : '') + '</div>');
    // AP: cada apertura queda en la bitácora (ROL-RF-15, P-ROL-10)
    if (personaOn() && who().level === 'ap' && !UI.logged[src + ':' + c.id]) {
      UI.logged[src + ':' + c.id] = true;
      logEvent({ accion: 'conversacion.abrir', modulo: 'Bandeja', detalle: who().name + ' abrió la conversación de ' + a.displayName(c) + ' (' + (lineOf(src, c) ? LINE_LABEL[lineOf(src, c)] : 'Clientes') + ')', conversacion: src + ':' + c.id, linea: lineOf(src, c) });
      P.toast({ title: 'Apertura registrada en la bitácora', description: 'Solo lectura para soporte.', color: 'info', icon: 'eye' });
    }
  }
  function logEvent(ev) {
    ev.fecha = new Date().toISOString();
    if (typeof P.log === 'function') { try { P.log(ev); } catch (e) {} }
  }

  /* ---------------- Paneles laterales (BAN-RF-19, 23; PERM-09 a 12) ---------------- */
  function check(label, value, icon, moneyCls) { return '<div class="mm-check is-filled">' + I(icon) + '<div class="mm-check__main"><div class="mm-check__label-row"><span class="mm-check__label">' + esc(label) + '</span></div><span class="mm-check__value' + (moneyCls ? ' mm-check__value--money' : '') + '">' + esc(value) + '</span></div></div>'; }
  function panel(title, icon, body) {
    return '<div class="mm-section prop-panel prop-mark"><div class="mm-section__head"><div class="mm-section__title">' + I(icon) + '<h4 class="mm-section__label">' + esc(title) + '</h4></div>' + NEW_TAG + '</div>' + body + '</div><div class="mm-details__divider"></div>';
  }
  function missing(text) { return '<p class="prop-panel__missing" role="status">' + I('info', 'mm-icon--3') + '<span>' + esc(text) + '</span></p>'; }
  function clientPanels(c) {
    var line = lineOf('c', c), h = '';
    if (!line) h += panel('Cliente sin línea', 'briefcase', missing('Todavía no se distingue si es SAC o Ampliación. Abajo ves la cuenta, la línea y la llamada de bienvenida.'));
    if (line === 'sac' && allowed('PERM-10', 'c', c)) {
      var s = CTRL.ctx && SERVICE[c.id];
      h += panel('Servicio', 'headset', s ? '<div class="mm-checklist">' + check('Motivo de la transferencia', s.handoff_reason, 'phone-forwarded') + check('Estatus de la cuenta', s.account_status, 'shield-check') +
        check('Saldo', money(s.balance), 'wallet', true) + check('Pago mínimo', money(s.minimum_payment), 'dollar-sign', true) + check('Fecha límite de pago', longDate(s.due_date), 'calendar') +
        check('Último pago', s.last_payment, 'calendar-check') + check('Número de cuenta', c.account_number || 'Sin dato', 'credit-card') + '</div>' +
        '<div class="mm-why"><p class="pb-why-label">Resumen de Moni</p><p class="mm-why__text">' + esc(s.bot_summary) + '</p></div>'
        : missing('Todavía no llegan saldo, pagos ni el motivo del bot.'));
    }
    if (line === 'ampliaciones' && allowed('PERM-11', 'c', c)) {
      var o = CTRL.ctx && OFFER[c.id];
      h += panel('Oferta de ampliación', 'trending-up', o ? '<div class="mm-checklist">' + check('Línea actual', money(o.current_limit), 'credit-card', true) + check('Monto elegible', money(o.eligible), 'dollar-sign', true) +
        check('Nueva línea', money(o.new_limit), 'trending-up', true) + check('Vigencia', longDate(o.valid_until), 'calendar') + check('Campaña', o.campaign, 'megaphone') +
        check('Uso de la línea', o.usage_pct + ' %', 'pie-chart') + check('Pagos a tiempo', o.on_time, 'check-circle-2') + '</div>'
        : missing('Sin datos de la oferta. Mientras se define la fuente, valida la elegibilidad a mano.'));
    }
    if (h && allowed('PERM-12', 'c', c)) h = h.replace(/<div class="mm-details__divider"><\/div>$/, '<a class="cx-ficha prop-ficha" href="p-ficha-c.html">' + I('external-link') + '<span>Ver ficha completa</span></a><div class="mm-details__divider"></div>');
    return h;
  }
  function details(src, c, html) {
    var add = src === 'c' ? clientPanels(c) : '';
    return add ? html.replace('<div class="mm-details__body">', '<div class="mm-details__body">' + add) : html;
  }

  /* ---------------- Separadores por día (BAN-RF-16) ---------------- */
  var dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
  function dayHeads() {
    var last = null, today = dayKey.format(new Date()), yest = dayKey.format(new Date(Date.now() - D));
    return function (at) {
      if (!at) return ''; var d = new Date(at); if (isNaN(d)) return '';
      var k = dayKey.format(d); if (k === last) return ''; last = k;
      var lab = k === today ? 'Hoy' : k === yest ? 'Ayer' : d.toLocaleDateString('es-MX', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/^./, function (x) { return x.toUpperCase(); });
      return '<div class="prop-day prop-mark" role="separator" aria-label="' + esc(lab) + '"><span>' + esc(lab) + '</span></div>';
    };
  }

  /* ---------------- Compositor ---------------- */
  function windowClosed(src, c) {
    var a = api(src), lu = a.lastUserAt(c);
    if (lu) return Date.now() - lu > D;
    return a.msgs(c).some(function (m) { return m.role === 'assistant'; }); // nunca escribió el cliente
  }
  function decorateComposer(src) {
    var wrap = $(src === 'c' ? 'cx-composer' : 'pb-composer'); if (!wrap) return;
    var a = api(src), c = a.selected(); if (!c) return;
    var hc = wrap.closest('.mm-thread') && wrap.closest('.mm-thread').querySelector('.prop-head-row .prop-state');
    if (hc) hc.outerHTML = stateControl(src, c, !allowed('PERM-03', src, c)); // el robot de prod solo repinta el compositor
    var body = wrap.closest('.mm-thread__body');
    // Sin PERM-03 (director, administrador de la plataforma): solo lectura, sin compositor (tabla 3.1)
    if (!allowed('PERM-03', src, c)) {
      var l = who().level;
      var txt = l === 'ap' ? 'Solo lectura para soporte: no respondes ni tomas la conversación. Esta apertura quedó en la bitácora.'
        : l === 'dir' ? 'Solo lectura: como dirección ves las conversaciones de tu área; no respondes ni tomas la conversación.'
          : 'Solo lectura: no tienes permiso para responder en esta conversación.';
      wrap.innerHTML = '<div class="prop-composer" data-src="' + src + '"><div class="prop-window prop-window--ro prop-mark" role="status">' + I('eye') + '<span>' + esc(txt) + '</span></div></div>';
      if (body) { body.classList.add('prop-pad'); body.classList.remove('prop-pad--2'); }
      UI.qr = null;
      return;
    }
    var bot = c.is_bot_active !== false, closed = windowClosed(src, c);
    var canTpl = CTRL.templates24h && allowed('PERM-07', src, c), canQR = CTRL.quickReplies && allowed('PERM-06', src, c);
    var h = '<div class="prop-composer" data-src="' + src + '">';
    if (closed) h += '<div class="prop-window prop-mark" role="status">' + I('alert-triangle') + '<span>Pasaron más de 24 h desde el último mensaje del cliente. WhatsApp solo deja escribirle con una plantilla aprobada.</span>' +
      (canTpl ? '<button type="button" class="mm-btn mm-btn--xs mm-btn--primary" data-prop-tpl aria-label="Enviar plantilla aprobada de WhatsApp">' + I('file-text') + '<span>Enviar plantilla</span></button>' : '') + '</div>';
    h += '<div class="prop-bar prop-mark">' + NEW_TAG +
      '<span class="prop-bar__who" role="status">' + I(bot ? 'bot' : 'user') + '<span>' + (bot ? 'Moni está atendiendo. Toma la conversación para escribir tú.' : 'Estás atendiendo tú.') + '</span></span>' +
      '<button type="button" class="mm-btn mm-btn--xs ' + (bot ? 'mm-btn--soft-primary' : 'mm-btn--outline-warning') + '" data-prop-bot aria-label="' + (bot ? 'Tomar conversación: apaga a Moni (mismo control que el robot)' : 'Devolver a Moni: reactiva el robot') + '">' + I(bot ? 'hand' : 'bot') + '<span>' + (bot ? 'Tomar conversación' : 'Devolver a Moni') + '</span></button>';
    if (!bot && !closed && canQR) h += '<span class="prop-bar__sep"></span><button type="button" class="mm-btn mm-btn--xs mm-btn--ghost" data-prop-qr aria-label="Abrir respuestas rápidas" aria-haspopup="dialog">' + I('zap') + '<span>Respuestas rápidas</span></button><span class="prop-bar__hint">o escribe <kbd>/</kbd></span>';
    h += '</div><div class="prop-qr" hidden></div></div>';
    wrap.insertAdjacentHTML('afterbegin', h);
    var ta = $(src === 'c' ? 'cx-input' : 'pb-input');
    if (ta) ta.setAttribute('aria-label', 'Mensaje para ' + a.displayName(c)); // BAN-RNF-04
    if (bot && !closed) { // BAN-RF-15: con Moni activa no se escribe; primero «Tomar conversación»
      var sbB = $(src === 'c' ? 'cx-send' : 'pb-send');
      if (ta) { ta.disabled = true; ta.placeholder = 'Toma la conversación para escribir'; }
      if (sbB) sbB.disabled = true;
    }
    if (closed) { // BAN-RF-18: fuera de la ventana solo se ofrece Enviar plantilla
      var sb = $(src === 'c' ? 'cx-send' : 'pb-send');
      if (ta) { ta.disabled = true; ta.placeholder = canTpl ? 'Fuera de la ventana de 24 h: usa Enviar plantilla' : 'Fuera de la ventana de 24 h'; }
      if (sb) sb.disabled = true;
    }
    if (body) { body.classList.add('prop-pad'); body.classList.toggle('prop-pad--2', closed); }
    if (UI.qr && UI.qr.src === src && UI.qr.id === c.id) renderQR(); else UI.qr = null;
  }

  /* Respuestas rápidas (ACC-RF-07 a 12) */
  function catNote(kind, txt) { return CTRL.catBackend || K.edited(kind) ? '' : txt; }
  function qrItems(src, c, query) {
    var list = K.forLine(K.get('quick'), src, lineOf(src, c)), qq = (query || '').toLowerCase();
    if (!qq) return list;
    var byShort = list.filter(function (i) { return i.shortcut.toLowerCase().indexOf(qq) === 0; });
    return byShort.length ? byShort : list.filter(function (i) { return i.text.toLowerCase().indexOf(qq) >= 0; });
  }
  function openQR(src, mode, query) {
    var c = api(src).selected(); if (!c) return;
    UI.qr = { src: src, id: c.id, mode: mode, query: query || '', idx: 0 };
    renderQR();
  }
  function closeQR() { UI.qr = null; document.querySelectorAll('.prop-qr').forEach(function (p) { p.hidden = true; p.innerHTML = ''; }); }
  function renderQR() {
    var q = UI.qr; if (!q) return;
    var box = document.querySelector('.prop-composer[data-src="' + q.src + '"] .prop-qr'); if (!box) return;
    var c = api(q.src).selected(), list = qrItems(q.src, c, q.query);
    if (q.idx >= list.length) q.idx = Math.max(0, list.length - 1);
    box.hidden = false;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Respuestas rápidas');
    var note = catNote('quick', 'Textos provisionales. Administración los podrá editar cuando esté conectado.');
    box.innerHTML = '<div class="mm-menu prop-qr__menu"><div class="prop-qr__head"><span>' + I('zap') + 'Respuestas rápidas</span><span class="prop-qr__keys">↑ ↓ elegir · Enter usar · Esc cerrar</span></div>' +
      (note ? '<p class="prop-qr__note">' + note + '</p>' : '') +
      (list.length ? '<div class="mm-menu__group" role="listbox" aria-label="Respuestas disponibles">' + list.map(function (i, n) {
        return '<button type="button" class="mm-menu__item prop-qr__item' + (n === q.idx ? ' is-active' : '') + '" role="option" aria-selected="' + (n === q.idx) + '" data-qr="' + esc(i.shortcut) + '"><span class="prop-qr__short">/' + esc(i.shortcut) + '</span><span class="prop-qr__text">' + esc(i.text) + '</span></button>';
      }).join('') + '</div>' : '<p class="prop-qr__empty">No hay respuestas con «/' + esc(q.query) + '»</p>') + '</div>';
  }
  function offerFor(src, c) { return src === 'c' && CTRL.ctx && allowed('PERM-11', src, c) ? OFFER[c.id] : null; } // SAC no ve la oferta (BAN-RF-23)
  function useQR(shortcut) {
    var q = UI.qr; if (!q) return;
    var c = api(q.src).selected(), item = K.get('quick').filter(function (i) { return i.shortcut === shortcut; })[0]; if (!c || !item) return;
    var off = offerFor(q.src, c);
    var vals = { nombre: firstName(c.firstname), asesor: firstName(who().persona ? who().name : (P.user && P.user.full_name)), monto: off ? money(off.eligible) : null, vigencia: off ? longDate(off.valid_until) : null };
    var text = item.text.replace(/\{([a-z_]+)\}/gi, function (m, k) { return vals[k.toLowerCase()] || m; });
    var ta = $(q.src === 'c' ? 'cx-input' : 'pb-input'); if (!ta) return;
    ta.value = q.mode === 'slash' ? text : (ta.value.trim() ? ta.value.replace(/\s*$/, ' ') + text : text);
    closeQR();
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  function pending(text) { var m = text.match(/\{[a-z_]+\}/gi) || []; return m.filter(function (x, i) { return m.indexOf(x) === i; }); }

  /* ---------------- Modales ---------------- */
  function modal(id, title, desc, okHtml) {
    return '<div class="mm-overlay" id="' + id + '" data-proto-modal hidden><div class="mm-modal" role="dialog" aria-modal="true" aria-labelledby="' + id + '-t" aria-describedby="' + id + '-d">' +
      '<div class="mm-modal__header"><div><h2 class="mm-modal__title" id="' + id + '-t">' + title + ' ' + NEW_TAG + '</h2><p class="mm-modal__desc" id="' + id + '-d">' + desc + '</p></div>' +
      '<button type="button" class="mm-btn mm-btn--ghost mm-btn--square mm-modal__close" data-proto-close aria-label="Cerrar">' + I('x') + '</button></div>' +
      '<div class="mm-modal__body pb-mbody" id="' + id + '-body"></div>' +
      '<div class="mm-modal__footer"><button type="button" class="mm-btn mm-btn--ghost" data-proto-close><span>Cancelar</span></button><button type="button" class="mm-btn mm-btn--primary" id="' + id + '-ok" disabled>' + okHtml + '</button></div></div></div>';
  }
  function buildModals() {
    document.body.insertAdjacentHTML('beforeend',
      modal('prop-m-close', 'Tipificar', '', '<span>Guardar</span>') +
      modal('prop-m-tpl', 'Enviar plantilla', 'Fuera de la ventana de 24 h solo se puede escribir con una plantilla aprobada por WhatsApp.', I('send-horizontal') + '<span>Enviar plantilla</span>') +
      modal('prop-m-nc', 'Nueva conversación', 'Escribe primero con una plantilla aprobada por WhatsApp. Cuando el cliente conteste, la conversación aparece en tu bandeja.', I('send-horizontal') + '<span>Enviar plantilla</span>'));
  }
  // Foco atrapado en los modales nuevos y regreso al disparador (ACC-RNF-03)
  var lastTrigger = null;
  function openM(id) { lastTrigger = document.activeElement; P.openModal(id); setTimeout(function () { var f = $(id).querySelector('input:not([disabled]), textarea, button:not([disabled]):not(.mm-modal__close)'); if (f) f.focus(); }, 30); }
  function closeM(id) { P.closeModal(id); if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus(); }

  // Tipificar (ACC-RF-01 a 06, 18)
  function openClose() {
    var cur = current(); if (!cur) return;
    var line = lineOf(cur.src, cur.c);
    UI.close = { src: cur.src, c: cur.c, choice: null, saving: false, failOnce: CTRL.fail };
    $('prop-m-close-d').textContent = 'Elige cómo terminó la conversación con ' + firstName(cur.c.firstname) + '.';
    var list = K.forLine(K.get('dispositions'), cur.src, line);
    var own = list.filter(function (d) { return d.line; }), common = list.filter(function (d) { return !d.line; });
    function group(title, arr) {
      return '<fieldset class="prop-fs"><legend class="prop-fs__legend">' + esc(title) + '</legend>' + arr.map(function (d) {
        return '<label class="prop-opt"><input type="radio" name="prop-disp" value="' + d.id + '"><span class="prop-opt__label">' + esc(d.label) + '</span><span class="mm-badge mm-badge--xs mm-badge--subtle-' + (d.outcome === 'negativo' ? 'error' : d.outcome === 'resuelto' ? 'success' : 'warning') + '">' + K.OUTCOME[d.outcome].label + '</span></label>';
      }).join('') + '</fieldset>';
    }
    var lineTxt = cur.src === 'v' ? 'Ventas' : 'Clientes' + (line ? ' · ' + LINE_LABEL[line] : ' · sin distinguir SAC o Ampliaciones');
    var note = catNote('dispositions', 'Catálogo provisional. Administración lo podrá editar cuando esté conectado.');
    // ACC-RF-18 / tabla 3.1: la supervisión tipifica en nombre de su equipo
    var asg = assigneeOf(cur.src, cur.c), me = who().me, onBehalf = supervises() && asg && asg !== me;
    $('prop-m-close-body').innerHTML =
      (note ? '<p class="pb-mtext pb-mtext--muted">' + I('info', 'mm-icon--3') + ' ' + note + '</p>' : '') +
      '<p class="pb-mtext"><b>Línea:</b> ' + esc(lineTxt) + ' <span class="pb-mtext--muted prop-owner">· Catálogo de ' + esc(cur.src === 'v' ? 'Ventas' : line ? LINE_LABEL[line] : 'SAC y Ampliaciones') + ', lo edita su supervisión; las comunes, superadmin.</span></p>' +
      (onBehalf ? '<p class="pb-mtext prop-behalf">' + I('users', 'mm-icon--3') + ' Tipificas en nombre del equipo: se guarda que lo hiciste tú y que la conversación es de ' + esc(execName(asg) || 'otro asesor') + '.</p>' : '') +
      '<div class="prop-fsets" role="radiogroup" aria-label="Tipificación (obligatoria)">' + group(cur.src === 'v' ? 'Ventas' : (line ? LINE_LABEL[line] : 'SAC y Ampliaciones'), own) + group('Comunes', common) + '</div>' +
      '<p class="prop-result" id="prop-close-result" role="status">Elige una tipificación.</p>' +
      '<div><label class="mm-label" for="prop-close-note">Nota (opcional)</label><textarea class="mm-input mm-textarea" id="prop-close-note" rows="3" maxlength="500" style="width:100%" placeholder="Ej. Manda comprobante mañana"></textarea>' +
      '<p class="prop-count" id="prop-close-count">0/500</p></div>' +
      '<p class="prop-error" id="prop-close-error" role="alert" hidden></p>';
    var ok = $('prop-m-close-ok'); ok.disabled = true; ok.innerHTML = '<span>Guardar</span>';
    openM('prop-m-close');
  }
  function closeLabel() { var st = UI.close, d = st && K.get('dispositions').filter(function (x) { return x.id === st.choice; })[0]; return d && K.OUTCOME[d.outcome].state === 'cerrado' ? 'Guardar y cerrar' : 'Guardar, sigue abierta'; }
  function confirmClose() {
    var st = UI.close; if (!st || !st.choice || st.saving) return; // no se envía dos veces
    st.saving = true; $('prop-close-error').hidden = true;
    var ok = $('prop-m-close-ok'); ok.disabled = true; ok.innerHTML = I('loader-2', 'pb-spin') + '<span>Guardando…</span>';
    setTimeout(function () { // POST /api/inbox/conversations/:id/close (simulado)
      if (st.failOnce) { // ACC-RF-04: error, el modal sigue abierto y la conversación no cambia
        st.failOnce = false; st.saving = false;
        var er = $('prop-close-error'); er.textContent = 'No se guardó la tipificación. Revisa tu conexión e inténtalo otra vez; la conversación sigue abierta.'; er.hidden = false;
        ok.disabled = false; ok.innerHTML = '<span>' + closeLabel() + '</span>';
        return;
      }
      var d = K.get('dispositions').filter(function (x) { return x.id === st.choice; })[0];
      ACT[st.src + ':' + st.c.id] = K.OUTCOME[d.outcome].state;
      logEvent({ accion: 'conversacion.tipificar', modulo: 'Bandeja', detalle: d.label + ' · ' + api(st.src).displayName(st.c), conversacion: st.src + ':' + st.c.id, asignadoA: execName(assigneeOf(st.src, st.c)) });
      closeM('prop-m-close');
      P.toast({ title: 'Conversación tipificada', description: d.label + ' · ' + STATE[K.OUTCOME[d.outcome].state].label, color: 'success', icon: 'check-circle-2' });
      UI.close = null;
      refreshAll(st.src);
    }, 600);
  }

  // Enviar plantilla (ACC-RF-13 a 16)
  function approved(line, src) { return K.forLine(K.get('templates'), src, line).filter(function (t) { return !t.status || t.status === 'aprobada'; }); }
  function openTpl() {
    var cur = current(); if (!cur) return;
    UI.tpl = { src: cur.src, c: cur.c, name: null, vars: [], failLoad: CTRL.fail, failSend: CTRL.fail };
    $('prop-m-tpl-ok').disabled = true;
    openM('prop-m-tpl');
    loadTpl();
  }
  function loadTpl() {
    $('prop-m-tpl-ok').disabled = true;
    $('prop-m-tpl-body').innerHTML = '<div class="pb-older-loading">' + I('loader-2', 'pb-spin') + '<span>Cargando plantillas…</span></div><div class="pb-skel"><div></div><div></div></div>';
    setTimeout(function () { // GET /api/inbox/templates?line= (simulado)
      var st = UI.tpl; if (!st) return;
      if (st.failLoad) { // ACC-RF-14: error con Reintentar (el reintento sí carga)
        st.failLoad = false;
        $('prop-m-tpl-body').innerHTML = '<div class="prop-error-box" role="alert">' + I('alert-circle') + '<span>No se pudieron cargar las plantillas</span><button type="button" class="mm-btn mm-btn--xs mm-btn--soft-primary" data-prop-tpl-retry>' + I('refresh-cw') + '<span>Reintentar</span></button></div>';
        return;
      }
      renderTpl();
    }, 450);
  }
  function tplFill(t, vars) { return t.body.replace(/\{\{(\d+)\}\}/g, function (m, n) { var v = vars[Number(n) - 1]; return v ? v : m; }); }
  function tplForm(list, st, radioName, prevId) {
    var h = '<div class="prop-fsets" role="radiogroup" aria-label="Plantillas aprobadas para esta área">' + (list.length ? list.map(function (t) {
      return '<label class="prop-opt prop-opt--tpl"><input type="radio" name="' + radioName + '" value="' + t.name + '"' + (st.name === t.name ? ' checked' : '') + '><span class="prop-opt__main"><span class="prop-opt__name">' + esc(t.name) + '</span><span class="prop-opt__body">' + esc(t.body) + '</span></span><span class="mm-badge mm-badge--xs mm-badge--subtle-success">Aprobada</span></label>';
    }).join('') : '<p class="pb-mtext">No hay plantillas para esta área · Pide a Administración que dé de alta una plantilla aprobada por WhatsApp.</p>') + '</div>';
    var t = list.filter(function (x) { return x.name === st.name; })[0];
    if (t) {
      h += '<div class="prop-vars">' + t.variables.map(function (lab, i) {
        return '<div><label class="mm-label" for="' + radioName + '-v' + i + '">' + esc(lab || ('Variable {{' + (i + 1) + '}}')) + ' <span class="prop-mono">{{' + (i + 1) + '}}</span></label><input class="mm-input mm-input--sm" style="width:100%" id="' + radioName + '-v' + i + '" data-tv="' + i + '" data-tv-of="' + radioName + '" value="' + esc(st.vars[i] || '') + '"></div>';
      }).join('') + '</div>' +
        '<div><span class="mm-label">Vista previa</span><div class="prop-preview"><span class="mm-tag mm-tag--template">TEMPLATE WABA</span><p id="' + prevId + '">' + esc(tplFill(t, st.vars)) + '</p></div></div>';
    }
    return h;
  }
  function renderTpl() {
    var st = UI.tpl; if (!st) return;
    var list = approved(lineOf(st.src, st.c), st.src);
    $('prop-m-tpl-body').innerHTML = tplForm(list, st, 'prop-tpl', 'prop-tpl-prev') + '<p class="prop-error" id="prop-tpl-error" role="alert" hidden></p>';
    syncTplOk();
  }
  function syncTplOk() {
    var st = UI.tpl, t = st && K.get('templates').filter(function (x) { return x.name === st.name; })[0];
    var ok = !!t && t.variables.every(function (x, i) { return (st.vars[i] || '').trim(); });
    $('prop-m-tpl-ok').disabled = !ok;
    var pv = $('prop-tpl-prev'); if (pv && t) pv.textContent = tplFill(t, st.vars);
  }
  function sendTpl() {
    var st = UI.tpl; if (!st || st.sending) return;
    var t = K.get('templates').filter(function (x) { return x.name === st.name; })[0]; if (!t) return;
    st.sending = true; $('prop-tpl-error').hidden = true;
    var ok = $('prop-m-tpl-ok'); ok.disabled = true; ok.innerHTML = I('loader-2', 'pb-spin') + '<span>Enviando…</span>';
    setTimeout(function () { // POST /api/inbox/conversations/:id/template (simulado)
      st.sending = false; ok.innerHTML = I('send-horizontal') + '<span>Enviar plantilla</span>';
      if (st.failSend) { st.failSend = false; var er = $('prop-tpl-error'); er.textContent = 'WhatsApp no aceptó la plantilla. Inténtalo otra vez o elige otra.'; er.hidden = false; ok.disabled = false; return; } // ACC-RF-16
      ACT[st.src + ':' + st.c.id] = 'pendiente_cliente'; // D-ACC-03 corregido: se actualiza sin esperar al polling
      closeM('prop-m-tpl');
      api(st.src).pushTemplate(st.c, tplFill(t, st.vars));
      P.toast({ title: 'Plantilla enviada', description: 'Cuando el cliente conteste, podrás escribirle libremente otra vez.', color: 'success' });
      UI.tpl = null;
      refreshAll(st.src);
    }, 700);
  }

  // Nueva conversación saliente con plantilla (PERM-08; vista Personas; P-ROL-03 abierta)
  function newConvLines() { return ['ventas', 'sac', 'ampliaciones'].filter(function (l) { return allowedLine('PERM-08', l); }); }
  function openNewConv() {
    var lines = newConvLines(); if (!lines.length) return;
    UI.nc = { line: lines[0], phone: '', name: null, vars: [], failSend: CTRL.fail, sending: false };
    renderNewConv(); openM('prop-m-nc');
  }
  function renderNewConv() {
    var st = UI.nc, lines = newConvLines();
    var list = approved(st.line, st.line === 'ventas' ? 'v' : 'c');
    $('prop-m-nc-body').innerHTML =
      '<div class="prop-vars"><div><label class="mm-label" for="prop-nc-line">Línea</label><select class="mm-input mm-input--sm" id="prop-nc-line" style="width:100%">' + lines.map(function (l) { return '<option value="' + l + '"' + (l === st.line ? ' selected' : '') + '>' + LINE_LABEL[l] + '</option>'; }).join('') + '</select></div>' +
      '<div><label class="mm-label" for="prop-nc-phone">Teléfono del cliente</label><input class="mm-input mm-input--sm" id="prop-nc-phone" inputmode="tel" style="width:100%" placeholder="+52 55 0000 5678" value="' + esc(st.phone) + '"></div></div>' +
      tplForm(list, st, 'prop-nc-tpl', 'prop-nc-prev') + '<p class="prop-error" id="prop-nc-error" role="alert" hidden></p>';
    syncNcOk();
  }
  function syncNcOk() {
    var st = UI.nc, t = st && K.get('templates').filter(function (x) { return x.name === st.name; })[0];
    var phoneOk = (st.phone.replace(/\D/g, '').length >= 10);
    $('prop-m-nc-ok').disabled = !(t && phoneOk && t.variables.every(function (x, i) { return (st.vars[i] || '').trim(); }));
    var pv = $('prop-nc-prev'); if (pv && t) pv.textContent = tplFill(t, st.vars);
  }
  function sendNewConv() {
    var st = UI.nc; if (!st || st.sending) return;
    st.sending = true; var ok = $('prop-m-nc-ok'); ok.disabled = true; ok.innerHTML = I('loader-2', 'pb-spin') + '<span>Enviando…</span>';
    setTimeout(function () {
      st.sending = false; ok.innerHTML = I('send-horizontal') + '<span>Enviar plantilla</span>';
      if (st.failSend) { st.failSend = false; var er = $('prop-nc-error'); er.textContent = 'WhatsApp no aceptó la plantilla. Inténtalo otra vez o elige otra.'; er.hidden = false; ok.disabled = false; return; }
      logEvent({ accion: 'conversacion.iniciar', modulo: 'Bandeja', detalle: 'Plantilla ' + st.name + ' a ' + st.phone + ' (' + LINE_LABEL[st.line] + ')', linea: st.line });
      closeM('prop-m-nc'); UI.nc = null;
      P.toast({ title: 'Plantilla enviada', description: 'La conversación aparece en tu bandeja cuando el cliente conteste.', color: 'success' });
    }, 700);
  }

  // Asignar dentro del equipo (BAN-RF-14, 22; vista Personas)
  function rosterFor(src, c) {
    var line = lineOf(src, c);
    var teams = line ? [line] : clientSubs().filter(function (t) { return who().level === 'sa' || allowedLine('PERM-04', t); });
    var ids = []; teams.forEach(function (t) { (TEAM[t] || []).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); }); });
    return ids.filter(function (id) { return !INACTIVE[id]; }).map(function (id) { return { id: id, name: execName(id) || id }; }).sort(function (a, b) { return sortEs(a.name, b.name); });
  }

  function refreshAll(src) {
    var a = api(src);
    if (src === 'v') a.renderChat(false); else a.renderChat();
    a.renderList();
    if (MODE === 'todas' && src === 'c') api('v').renderList();
  }
  function rerenderAll() {
    WHO = null;
    rerenderLists();
    ['v', 'c'].forEach(function (s) { var a = api(s); if (a && a.selected() && (MODE !== 'todas' || UI.active === s)) { if (s === 'v') a.renderChat(false); else a.renderChat(); } });
  }

  /* ---------------- Vista unificada: líneas y variante activa ---------------- */
  function setActive(src) {
    UI.active = src;
    if (MODE !== 'todas') return;
    $('pb-chat').hidden = src !== 'v';
    $('cx-chat').hidden = src !== 'c';
  }
  function applyLine(line, push) {
    UI.line = line;
    var V = api('v'), C = api('c');
    $('pb-inbox').hidden = line === 'clientes';
    $('cx-inbox').hidden = line !== 'clientes';
    if (line === 'ventas') setActive('v');
    else if (line === 'clientes') setActive('c');
    else setActive(V.S.selectedId ? 'v' : C.S.selectedId ? 'c' : 'v');
    if (push !== false) { var u = new URL(location.href); u.searchParams.set('linea', line === 'clientes' && UI.sub !== 'clientes' ? UI.sub : line); history.replaceState(null, '', u.toString()); }
    V.renderList(); C.renderList();
    if (api(UI.active).selected()) api(UI.active).renderComposer(); // chip de línea solo en Todas
  }

  /* ---------------- API pública (ganchos) ---------------- */
  var readyV = false, readyC = false;
  window.MMPropuesta = {
    items: items,
    row: row,
    scope: scope,
    details: details,
    dayHeads: dayHeads,
    after: function (src, what) {
      if (what === 'list') {
        decorateHead(src);
        autoOpen(src);
        if (MODE === 'todas' && src === 'c' && readyV && UI.line === 'todas') api('v').renderList();
      } else if (what === 'composer') decorateComposer(src);
      else if (what === 'chat') decorateChat(src);
    },
    ready: function (src) {
      if (src === 'v') readyV = true; else readyC = true;
      if (MODE !== 'todas') { initLine(); setupPersonaData(); bindOnce(); return; }
      if (readyV && readyC) {
        initLine(); setupPersonaData();
        bindOnce();
        // #id en la URL (atajo del prototipo): si es de la otra línea, mostrar Todas
        setTimeout(function () {
          var V = api('v'), C = api('c');
          var line = UI.line;
          if (C.S.selectedId && line === 'ventas' && canSeeBoth()) line = 'todas';
          if (V.S.selectedId && line === 'clientes' && canSeeBoth()) line = 'todas';
          applyLine(line, /[?&]linea=/.test(location.search)); // BAN-RF-02: si la URL pidió otra línea, se corrige
          if (C.S.selectedId && !V.S.selectedId) setActive('c');
        }, 0);
      }
    }
  };

  /* ---------------- Panel de controles de prueba ---------------- */
  var CTRL_ROWS = [
    ['fail', 'Simular falla', 'Tipificar, plantillas, asignar y tomar fallan una vez (el reintento funciona).'],
    ['line', 'Backend manda línea', 'business_line (SAC o Ampliaciones) en cada cliente.'],
    ['state', 'Backend manda estado', 'conversation_status. Apagado: se deduce y no se ofrecen Esperando cliente ni Cerrada.'],
    ['ctx', 'Backend manda servicio y oferta', 'service_context y offer para los paneles y {monto}.'],
    ['catBackend', 'Catálogos desde backend', 'Quita los avisos de catálogo y textos provisionales.'],
    ['threadClose', 'Bandera threadClose', 'Tipificar.'],
    ['quickReplies', 'Bandera quickReplies', 'Respuestas rápidas.'],
    ['templates24h', 'Bandera templates24h', 'Enviar plantilla.'],
    ['serverToday', 'Servidor como hoy', 'Roles de hoy: clients ve Asignar y el servidor responde 403 (D-BAN-01).']
  ];
  function buildCtrl() {
    var w = who();
    var h = '<div class="prop-ctl" id="prop-ctl"><button type="button" class="prop-ctl__btn" data-prop-ctl-toggle aria-expanded="false" aria-controls="prop-ctl-panel">' + PROTO_TAG + '<span>Bandeja</span>' + I('sliders-horizontal') + '</button>' +
      '<div class="prop-ctl__panel" id="prop-ctl-panel" role="group" aria-label="Controles de prueba de la bandeja" hidden>' +
      '<p class="prop-ctl__who">' + (w.persona ? 'Persona: <b>' + esc(w.name || '—') + '</b> · ' + esc(w.code || 'sin perfil') + ' · ' + esc(w.teams.map(function (x) { return LINE_LABEL[x]; }).join(', ') || 'sin equipo') : 'Roles de hoy: <b>' + esc(P.role) + '</b>') + '</p>' +
      CTRL_ROWS.map(function (r) { return '<label class="prop-ctl__row"><input type="checkbox" data-ctl="' + r[0] + '"' + (CTRL[r[0]] ? ' checked' : '') + '><span><b>' + esc(r[1]) + '</b><small>' + esc(r[2]) + '</small></span></label>'; }).join('') +
      '<div class="prop-ctl__foot"><button type="button" class="mm-btn mm-btn--xs mm-btn--ghost" data-prop-slow>' + I('loader-2') + '<span>Simular carga</span></button><button type="button" class="mm-btn mm-btn--xs mm-btn--ghost" data-prop-ctl-reset>' + I('refresh-cw') + '<span>Restablecer</span></button></div></div></div>';
    document.body.insertAdjacentHTML('beforeend', h);
  }

  /* ---------------- Eventos (una sola vez) ---------------- */
  var bound = false, floatEl = null;
  function closeFloat() { if (floatEl) { floatEl.remove(); floatEl = null; } }
  function openMenu(anchor, html) {
    closeFloat();
    floatEl = document.createElement('div'); floatEl.className = 'pb-float'; floatEl.innerHTML = html;
    document.body.appendChild(floatEl);
    var r = anchor.getBoundingClientRect();
    floatEl.style.left = Math.max(8, Math.min(r.left, innerWidth - floatEl.offsetWidth - 8)) + 'px'; floatEl.style.top = (r.bottom + 8) + 'px';
  }
  function bindOnce() {
    if (bound) return; bound = true;
    buildModals();
    buildCtrl();

    // Clic en filas de la vista Todas: decide la variante (prospecto o cliente)
    if (MODE === 'todas') {
      $('pb-list').addEventListener('click', function (e) {
        var b = e.target.closest('.mm-conv'); if (!b) return;
        var V = api('v'), C = api('c');
        if (b.getAttribute('data-src') === 'c') {
          e.stopPropagation(); closeQR();
          V.S.selectedId = null; setActive('c'); C.select(Number(b.getAttribute('data-id')));
        } else { C.S.selectedId = null; setActive('v'); closeQR(); }
      }, true);
      $('cx-list').addEventListener('click', function (e) { if (e.target.closest('.mm-conv')) { api('v').S.selectedId = null; setActive('c'); closeQR(); } }, true);
    } else {
      var lst = $(MODE === 'c' ? 'cx-list' : 'pb-list');
      lst.addEventListener('click', function (e) { if (e.target.closest('.mm-conv')) closeQR(); }, true);
    }

    // BAN-RF-10: flechas en la lista cambian de conversación
    ['pb-list', 'cx-list'].forEach(function (id) {
      var l = $(id); if (!l) return;
      l.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        var rows = Array.prototype.slice.call(l.querySelectorAll('.mm-conv')), i = rows.indexOf(document.activeElement);
        if (i < 0) return;
        var n = rows[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (!n) return;
        e.preventDefault(); var sid = n.getAttribute('data-id'), ssrc = n.getAttribute('data-src'); n.click();
        var again = l.querySelector('.mm-conv[data-id="' + sid + '"][data-src="' + ssrc + '"]'); if (again) again.focus();
      });
    });

    // Antes que prod (captura): D-BAN-01 "Servidor como hoy" y "Simular falla" al tomar / devolver
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (CTRL.serverToday && !personaOn() && P.role === 'clients' && t.closest('#cx-assign')) {
        e.preventDefault(); e.stopPropagation();
        P.toast({ title: 'No se pudo reasignar', description: 'El servidor respondió 403: hoy solo superadmin y leads pueden asignar (D-BAN-01).', color: 'error' });
      }
    }, true);

    document.addEventListener('click', function (e) {
      var t = e.target, el;
      if ((el = t.closest('[data-prop-line]'))) {
        var line = el.getAttribute('data-prop-line');
        if (MODE === 'todas') { applyLine(line); return; }
        location.href = line === 'ventas' ? 'p-bandeja-v.html' : line === 'clientes' ? 'p-bandeja-c.html' : 'p-bandeja.html?linea=todas';
        return;
      }
      if ((el = t.closest('[data-prop-sort]'))) {
        UI.sort = el.getAttribute('data-prop-sort'); try { localStorage.setItem(ORDER_KEY, UI.sort); } catch (e2) {}
        ['v', 'c'].forEach(function (k) { if (api(k) && $(headIds(k).list)) { api(k).S.page = 1; api(k).renderList(); } });
        return;
      }
      if ((el = t.closest('[data-prop-sub]'))) {
        UI.sub = el.getAttribute('data-prop-sub');
        var u2 = new URL(location.href); u2.searchParams.set('linea', UI.sub); history.replaceState(null, '', u2.toString());
        api('c').S.page = 1; api('c').renderList(); if (api('c').selected()) api('c').renderChat();
        return;
      }
      if ((el = t.closest('[data-prop-filter]'))) {
        if (floatEl) { closeFloat(); return; }
        openMenu(el, '<div class="mm-menu mm-menu--sm"><div class="mm-menu__group">' + stateOpts().map(function (o) {
          return '<button type="button" class="mm-menu__item' + (UI.conv === o[0] ? ' is-active' : '') + '" data-prop-conv="' + o[0] + '"><span>' + esc(o[0] === 'all' ? 'Todas las conversaciones' : o[1]) + '</span></button>';
        }).join('') + '</div></div>');
        return;
      }
      if ((el = t.closest('[data-prop-conv]'))) { UI.conv = el.getAttribute('data-prop-conv'); closeFloat(); rerenderLists(); return; }
      if (t.closest('[data-prop-clear]')) { UI.conv = 'all'; rerenderLists(); return; }
      if ((el = t.closest('[data-prop-clear-all]'))) { clearFilters(el.getAttribute('data-prop-clear-all')); return; }
      if ((el = t.closest('#prop-assign'))) {
        var cur = current(); if (!cur) return;
        if (floatEl) { closeFloat(); return; }
        var asg = assigneeOf(cur.src, cur.c), roster = rosterFor(cur.src, cur.c);
        openMenu(el, '<div class="mm-menu" role="menu" aria-label="Asignar a"><div class="mm-menu__group">' + (roster.length ? roster.map(function (x) {
          return '<button type="button" class="mm-menu__item' + (asg === x.id ? ' is-active' : '') + '" role="menuitem" data-prop-asg="' + x.id + '">' + I('user') + '<span>' + esc(x.name) + '</span></button>';
        }).join('') : '<div class="mm-menu__item is-disabled"><span>Sin asesores activos en el equipo</span></div>') + '</div><div class="mm-menu__group"><button type="button" class="mm-menu__item" role="menuitem" data-prop-asg="__none">' + I('user-minus') + '<span>Quitar asignación</span></button></div>' +
          '<p class="prop-menu-note">Solo asesores activos de ' + esc(lineOf(cur.src, cur.c) ? LINE_LABEL[lineOf(cur.src, cur.c)] : 'tus equipos de Clientes') + '.</p></div>');
        return;
      }
      if ((el = t.closest('[data-prop-asg]'))) {
        var cu = current(); closeFloat(); if (!cu) return;
        if (CTRL.fail && !UI.asgFailed) { UI.asgFailed = true; P.toast({ title: 'No se pudo reasignar', description: 'Inténtalo otra vez.', color: 'error' }); return; }
        UI.asgFailed = false;
        var v = el.getAttribute('data-prop-asg');
        cu.c.assigned_to = v === '__none' ? null : v;
        logEvent({ accion: 'conversacion.asignar', modulo: 'Bandeja', detalle: (v === '__none' ? 'Quitó la asignación de la conversación de ' : 'Asignó a ' + execName(v) + ' la conversación de ') + api(cu.src).displayName(cu.c), conversacion: cu.src + ':' + cu.c.id });
        P.toast(v === '__none' ? { title: 'Sin asignar', description: 'La conversación vuelve a la cola del equipo.', color: 'success' } : { title: 'Asignada a ' + execName(v), color: 'success' });
        refreshAll(cu.src);
        return;
      }
      if (floatEl && !floatEl.contains(t)) closeFloat();
      if ((el = t.closest('[data-prop-drawer]'))) { UI.drawer = !UI.drawer; var ch = el.closest('.mm-chat'); ch.classList.toggle('prop-drawer--open', UI.drawer); el.setAttribute('aria-expanded', UI.drawer); return; }
      if (UI.drawer && !t.closest('.mm-details') && !t.closest('[data-prop-drawer]') && t.closest('.mm-chat')) { UI.drawer = false; document.querySelectorAll('.prop-drawer--open').forEach(function (x) { x.classList.remove('prop-drawer--open'); }); }
      if (t.closest('[data-prop-close]')) { openClose(); return; }
      if (t.closest('[data-prop-tpl]')) { openTpl(); return; }
      if (t.closest('[data-prop-tpl-retry]')) { loadTpl(); return; }
      if (t.closest('[data-prop-new-conv]')) { openNewConv(); return; }
      if ((el = t.closest('[data-prop-bot]'))) {
        var s = el.closest('.prop-composer').getAttribute('data-src'); closeQR();
        if (CTRL.fail && !UI.botFailed) { UI.botFailed = true; P.toast({ title: 'No se pudo cambiar quién atiende', description: 'Inténtalo otra vez.', color: 'error' }); return; }
        UI.botFailed = false;
        var rb = $(s === 'c' ? 'cx-bot' : 'pb-bot'); if (rb) rb.click(); // mismo estado y toasts que el robot de prod (decisión 3)
        return;
      }
      if ((el = t.closest('[data-prop-qr]'))) { var s2 = el.closest('.prop-composer').getAttribute('data-src'); if (UI.qr) closeQR(); else openQR(s2, 'button', ''); return; }
      if ((el = t.closest('[data-qr]'))) { useQR(el.getAttribute('data-qr')); return; }
      if (UI.qr && !t.closest('.prop-qr') && !t.closest('.mm-composer')) closeQR();
      if (t.closest('#prop-m-close-ok')) { confirmClose(); return; }
      if (t.closest('#prop-m-tpl-ok')) { sendTpl(); return; }
      if (t.closest('#prop-m-nc-ok')) { sendNewConv(); return; }
      if ((el = t.closest('[data-prop-ctl-toggle]'))) { var pn = $('prop-ctl-panel'); pn.hidden = !pn.hidden; el.setAttribute('aria-expanded', !pn.hidden); return; }
      if (t.closest('[data-prop-slow]')) { UI.loading = true; rerenderLists(); setTimeout(function () { UI.loading = false; rerenderLists(); }, 1500); return; }
      if (t.closest('[data-prop-ctl-reset]')) { Object.keys(CTRL_DEF).forEach(function (k) { CTRL[k] = CTRL_DEF[k]; }); saveCtrl(); document.querySelectorAll('[data-ctl]').forEach(function (x) { x.checked = CTRL[x.getAttribute('data-ctl')]; }); rerenderAll(); return; }
      if (t.closest('[data-proto-close]')) { var ov = t.closest('.mm-overlay'); if (ov && /^prop-m-/.test(ov.id) && lastTrigger && document.contains(lastTrigger)) setTimeout(function () { lastTrigger.focus(); }, 0); }
    });
    // Reset del filtro nuevo cuando prod oculta la fila de filtros
    ['pb-btn-filter', 'cx-btn-filter'].forEach(function (id) {
      var b = $(id); if (!b) return;
      b.addEventListener('click', function () { var a = api(id.indexOf('cx') === 0 ? 'c' : 'v'); if (a && !a.S.showFilters && UI.conv !== 'all') { UI.conv = 'all'; rerenderLists(); } });
    });
    // Exportar (vista Personas): queda en la bitácora (ROL-RNF-05)
    var exb = $('pb-btn-export'); if (exb) exb.addEventListener('click', function () { if (personaOn()) logEvent({ accion: 'exportar', modulo: 'Bandeja', detalle: 'Exportó el reporte de prospectos' }); });
    window.addEventListener('resize', closeFloat);

    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.hasAttribute && t.hasAttribute('data-ctl')) { CTRL[t.getAttribute('data-ctl')] = t.checked; saveCtrl(); rerenderAll(); return; }
      if (t.name === 'prop-disp' && UI.close) {
        UI.close.choice = t.value;
        var d = K.get('dispositions').filter(function (x) { return x.id === t.value; })[0], ns = K.OUTCOME[d.outcome].state, closes = ns === 'cerrado';
        // P-ACC-03 resuelta: el botón dice si la conversación se cierra o sigue abierta
        $('prop-close-result').innerHTML = closes
          ? 'La conversación se cierra: queda <b>Cerrada</b>.'
          : 'La conversación no se cierra: queda <b>' + esc(STATE[ns].label) + '</b>' + (ns === 'pendiente_asesor' ? ' y sigue pendiente para ti.' : ' hasta que el cliente conteste.');
        $('prop-m-close-ok').innerHTML = '<span>' + (closes ? 'Guardar y cerrar' : 'Guardar, sigue abierta') + '</span>';
        $('prop-m-close-ok').disabled = false;
      }
      if (t.name === 'prop-tpl' && UI.tpl) {
        UI.tpl.name = t.value;
        var tt = K.get('templates').filter(function (x) { return x.name === t.value; })[0], c = UI.tpl.c, off = offerFor(UI.tpl.src, c);
        UI.tpl.vars = tt.variables.map(function (x, i) { return i === 0 ? firstName(c.firstname) : /monto/i.test(x) && off ? money(off.eligible) : /vigencia/i.test(x) && off ? longDate(off.valid_until) : ''; }); // ACC-RF-15: la primera es el nombre
        renderTpl();
        var f = document.querySelector('[data-tv-of="prop-tpl"][data-tv="1"]'); if (f) f.focus();
      }
      if (t.id === 'prop-nc-line' && UI.nc) { UI.nc.line = t.value; UI.nc.name = null; UI.nc.vars = []; renderNewConv(); }
      if (t.name === 'prop-nc-tpl' && UI.nc) {
        UI.nc.name = t.value; var tn = K.get('templates').filter(function (x) { return x.name === t.value; })[0];
        UI.nc.vars = tn.variables.map(function () { return ''; }); renderNewConv();
      }
    });
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'prop-close-note') { $('prop-close-count').textContent = t.value.length + '/500'; return; }
      if (t.id === 'prop-nc-phone' && UI.nc) { UI.nc.phone = t.value; syncNcOk(); return; }
      if (t.hasAttribute && t.hasAttribute('data-tv')) {
        var of = t.getAttribute('data-tv-of'), i = Number(t.getAttribute('data-tv'));
        if (of === 'prop-tpl' && UI.tpl) { UI.tpl.vars[i] = t.value; syncTplOk(); }
        if (of === 'prop-nc-tpl' && UI.nc) { UI.nc.vars[i] = t.value; syncNcOk(); }
        return;
      }
      if (t.id === 'pb-input' || t.id === 'cx-input') {
        var src = t.id === 'cx-input' ? 'c' : 'v', v = t.value;
        var c = api(src).selected(); if (!c || c.is_bot_active !== false) return; // solo cuando la persona puede escribir
        if (!CTRL.quickReplies || !allowed('PERM-06', src, c)) return;
        var m = v.match(/^\/(\S*)$/);
        if (m) { if (!UI.qr || UI.qr.mode !== 'slash') openQR(src, 'slash', m[1]); else { UI.qr.query = m[1]; UI.qr.idx = 0; renderQR(); } }
        else if (UI.qr && UI.qr.mode === 'slash') closeQR();
      }
    });
    // Teclado del panel y bloqueo de envío con llaves pendientes (fase de captura: antes que prod)
    document.addEventListener('keydown', function (e) {
      var t = e.target;
      if (e.key === 'Escape' && UI.drawer) { UI.drawer = false; document.querySelectorAll('.prop-drawer--open').forEach(function (x) { x.classList.remove('prop-drawer--open'); }); }
      if (e.key === 'Tab') { // foco atrapado en los modales nuevos (ACC-RNF-03)
        var ov = document.querySelector('.mm-overlay[id^="prop-m-"]:not([hidden])');
        if (ov) {
          var fs = Array.prototype.filter.call(ov.querySelectorAll('button, input, textarea, select'), function (x) { return !x.disabled && x.offsetParent !== null; });
          if (fs.length) { var first = fs[0], last = fs[fs.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); return; }
            if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); return; } }
        }
      }
      if (t.id !== 'pb-input' && t.id !== 'cx-input') return;
      if (UI.qr) {
        var c = api(UI.qr.src).selected(), list = qrItems(UI.qr.src, c, UI.qr.query);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); UI.qr.idx = (UI.qr.idx + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % Math.max(1, list.length); renderQR(); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); if (list[UI.qr.idx]) useQR(list[UI.qr.idx].shortcut); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeQR(); return; }
      }
      if (e.key === 'Enter' && !e.shiftKey && (t.disabled || blockPending(t))) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    document.addEventListener('click', function (e) {
      var b = e.target.closest('#pb-send, #cx-send'); if (!b) return;
      var ta = $(b.id === 'cx-send' ? 'cx-input' : 'pb-input');
      if (ta && blockPending(ta)) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }
  function blockPending(ta) {
    var p = pending(ta.value); if (!p.length) return false;
    P.toast({ title: 'No se envió el mensaje', description: 'Completa ' + p.join(', ') + ' antes de enviar.', color: 'error' });
    return true;
  }
  function rerenderLists() {
    if (window.MMBandejaV && document.getElementById('pb-list')) { window.MMBandejaV.S.page = 1; window.MMBandejaV.renderList(); }
    if (window.MMBandejaC) { window.MMBandejaC.S.page = 1; window.MMBandejaC.renderList(); }
  }
})();
