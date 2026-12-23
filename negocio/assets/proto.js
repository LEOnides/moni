/* ==========================================================================
   proto.js — Shell del prototipo PROPUESTA (capa 1: menú por permisos)
   Base: réplica de PRODUCCIÓN (moni-bo-app 10530e8, v1.8.7), idéntica en look
   and feel. Lo que cambia es QUÉ ve cada rol en el menú:
     - Matriz rol × entrada de PR #4 (app/utils/navigation.ts, NAV_ITEMS).
     - normalizeRole único con alias (soporte, postventa → ejecutivo_client;
       seller, saler, vendedor, comercial, agente, ejecutivo → ejecutivo_lead).
     - Paridad menú ↔ middleware (PR #4 app/middleware/auth.global.ts) y arreglo
       del bucle /clients ↔ / de soporte/postventa (guarda de pages/clients/index.vue
       con el rol normalizado).
     - Accesibilidad estructural del menú (sin cambiar el estilo visual).
   NO cambia: acordeones, nombres, iconos, chip "Espacio", pie, tipografía.
   Marcas "Nuevo"/"Cambia" (solo en este prototipo) contra el menú de prod.
   Conmutador "Hoy | Propuesta" en el selector flotante.
   Contrato del shell intacto (data-screen, data-title, data-espacio, ids). Ver
   assets/shell.md y ../notas-menu-propuesta.md.
   ========================================================================== */
/* Registro de errores del prototipo (barrido de integración): window.__mmErrors / __mmWarns.
   Solo observa; no cambia el comportamiento de las pantallas. */
if (!window.__mmErrHook) {
  window.__mmErrHook = true; window.__mmErrors = []; window.__mmWarns = [];
  window.addEventListener('error', function (e) { window.__mmErrors.push(String((e && e.message) || e) + ' @' + String((e && e.filename) || '').split('/').pop() + ':' + ((e && e.lineno) || '')); });
  window.addEventListener('unhandledrejection', function (e) { window.__mmErrors.push('promesa: ' + String(e && e.reason)); });
  (function () {
    var ce = console.error, cw = console.warn;
    console.error = function () { window.__mmErrors.push('console.error: ' + [].map.call(arguments, String).join(' ')); return ce.apply(console, arguments); };
    console.warn = function () { window.__mmWarns.push([].map.call(arguments, String).join(' ')); return cw.apply(console, arguments); };
  })();
}
(function () {
  'use strict';
  /* Versión para negocio (SAC y Ampliaciones, 2026-12-16): solo la propuesta. Sin conmutador Hoy/Propuesta,
     sin réplica de prod ni marcas Nuevo/Cambia; siempre en vista por persona (spec 05). */
  var NEGOCIO = true;
  (function () { /* Oculta notas y controles técnicos del prototipo (rutas, componentes, banderas, simulación de errores) */
    var st = document.createElement('style'); st.id = 'mm-negocio';
    st.textContent = '.mm-proto-note,.mc-proto-note,.aj-proto-note,.aj-proto-states,.au-proto-note,.rp-proto,details[data-ng-dev],.prop-ctl,.prop-new,.rp-new,.adm-new,.mm-pp-mark{display:none!important}'
      + '.ng-fuera{display:inline-flex;align-items:center;gap:.25rem;vertical-align:middle;margin-left:.4rem;padding:1px .45rem;border-radius:999px;font-size:11px;font-weight:600;line-height:1.5;white-space:nowrap;color:var(--ent-lago-text);background:var(--ent-lago-dim);border:1px solid var(--ent-lago-line)}'
      + '.ng-fuera .mm-icon{width:12px;height:12px}'
      + '#mm-shell-sidebar .ng-fuera,.prop-qr__head .ng-fuera{padding:2px;margin-left:auto;flex:none}.prop-qr__head .ng-fuera{margin-left:.35rem}#mm-shell-sidebar .ng-fuera__t,.prop-qr__head .ng-fuera__t{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
      + '.ng-fuera-banner{display:flex;gap:.6rem;align-items:flex-start;margin:0 0 1rem;padding:.75rem 1rem;border-radius:8px;color:var(--ent-lago-text);background:var(--ent-lago-dim);border:1px solid var(--ent-lago-line);font-size:14px;line-height:1.45}'
      + '.ng-fuera-banner .mm-icon{flex:none;width:18px;height:18px;margin-top:1px}'
      + '.ng-fuera-banner b{display:block}'
      + '.ng-pronto{display:inline-flex;align-items:center;gap:.25rem;vertical-align:middle;margin-left:.4rem;padding:1px .45rem;border-radius:999px;font-size:11px;font-weight:600;line-height:1.5;white-space:nowrap;color:var(--ent-primavera-text);background:var(--ent-primavera-dim);border:1px solid var(--ent-primavera-line)}'
      + '.ng-pronto .mm-icon{width:12px;height:12px}'
      + '.ng-pronto--dot{padding:2px;margin-left:.3rem}.ng-pronto__t{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}'
      + '#mm-shell-sidebar .ng-pronto{margin-left:auto;flex:none}'
      + '.ng-pronto-banner{display:flex;gap:.6rem;align-items:flex-start;margin:0 0 1rem;padding:.75rem 1rem;border-radius:8px;color:var(--ent-primavera-text);background:var(--ent-primavera-dim);border:1px solid var(--ent-primavera-line);font-size:14px;line-height:1.45}'
      + '.ng-pronto-banner .mm-icon{flex:none;width:18px;height:18px;margin-top:1px}'
      + '.ng-pronto-banner b{display:block}';
    (document.head || document.documentElement).appendChild(st);
  })();

  /* ---------- Carga del modelo de permisos (assets/permisos.js, spec 05) ----------
     Las páginas solo incluyen proto.js. Si el modelo no está cargado, se inserta
     permisos.js y una segunda copia de proto.js justo después de esta etiqueta
     (document.write durante el parseo: se ejecutan antes que los scripts que siguen
     en la página, p. ej. admin-propuesta.js o reportes-propuesta.js). */
  if (!window.MMPermisos) {
    var me = document.currentScript;
    var src = (me && me.src) || 'assets/proto.js';
    var dir = src.replace(/proto\.js(\?.*)?$/, '');
    if (document.readyState === 'loading') {
      document.write('<script src="' + dir + 'permisos.js"><\/script><script src="' + src + '"><\/script>');
      return;
    }
    try { /* respaldo si proto.js se inyectó tarde: carga síncrona (solo http, no file://) */
      var xhr = new XMLHttpRequest(); xhr.open('GET', dir + 'permisos.js', false); xhr.send(null);
      if (xhr.status === 200 || xhr.status === 0) (0, eval)(xhr.responseText);
    } catch (e) { /* sin modelo: la vista Personas queda deshabilitada */ }
  }
  var PERM = window.MMPermisos || null;

  var LS_ROLE = 'mmproto.role';
  var LS_MODE = 'mmproto.mode';         /* 'roles' | 'personas' */
  var LS_PERSONA = 'mmproto.persona';   /* id de persona (permisos.js) */
  var LS_BITACORA = 'mmproto.bitacora'; /* arreglo de eventos, más nuevo primero */
  var LS_THEME = 'mmproto.theme';
  var LS_MARKS = 'mmproto.marcas';
  /* "Hoy" en vista Personas: la base solo lee mmproto.role. Para no pisar la selección de "Roles de hoy",
     se guarda aparte (LS_ROLE_BK) y se restaura al volver a la propuesta si la base no la cambió. */
  var LS_ROLE_BK = 'mmproto.role.roles';
  var LS_ROLE_HOY = 'mmproto.role.hoyPersona';
  var SS_SECTION = 'mmproto.section';
  var SS_COLLAPSED = 'mmproto.sidebarCollapsed';

  /* ---------- Pantallas: id -> archivo y ruta de prod ---------- */
  var SCREENS = {
    'p-met-v':     { file: 'p-met-v.html',     path: '/' },
    'p-met-c':     { file: 'p-met-c.html',     path: '/clients/metrics' },
    'p-met-todos': { file: 'p-met-todos.html', path: '/metrics/todos', propuesta: true }, /* Leo 2026-12-06: solo superadmin */
    'p-bandeja-v': { file: 'p-bandeja-v.html', path: '/messages' },
    'p-bandeja-c': { file: 'p-bandeja-c.html', path: '/clients/messages' },
    'p-camp-v':    { file: 'p-camp-v.html',    path: '/campaigns' },
    'p-camp-c':    { file: 'p-camp-c.html',    path: '/clients/campaigns' },
    'p-flujos':    { file: 'p-flujos.html',    path: '/prospects/flows' },      /* ?seccion=clients => /clients/flows */
    'p-atr-v':     { file: 'p-atr-v.html',     path: '/attributes' },
    'p-atr-c':     { file: 'p-atr-c.html',     path: '/clients' },
    'p-ficha-c':   { file: 'p-ficha-c.html',   path: '/clients/1042' },
    'p-qa-v':      { file: 'p-qa-v.html',      path: '/lead-validator' },
    'p-qa-c':      { file: 'p-qa-c.html',      path: '/clients/lead-validator' },
    'p-aj-v':      { file: 'p-aj-v.html',      path: '/settings', query: { section: 'leads' } },
    'p-aj-c':      { file: 'p-aj-c.html',      path: '/settings', query: { section: 'clients' } },
    'p-usr':       { file: 'p-usr.html',       path: '/admin/users' },
    'p-sim':       { file: 'p-sim.html',       path: '/test/waba' },
    'p-consola':   { file: 'p-consola.html',   path: '/test/crm' },
    'p-log':       { file: 'p-log.html',       path: '/log' },
    'p-call':      { file: 'p-call.html',      path: '/call/a1b2c3d4' },
    'p-login':     { file: 'p-login.html',     path: '/login' },
    'p-automatizaciones': { file: 'p-automatizaciones.html', path: '/automations', propuesta: true }, /* no existe en prod 10530e8; viene de develop */
    /* Propuesta · nuevo (grupo C: Administración, perfiles y acceso; grupo D: Reportes) */
    'p-admin':            { file: 'p-admin.html',            path: '/admin',            propuesta: true, persona: true },
    'p-admin-catalogos':  { file: 'p-admin-catalogos.html',  path: '/admin/catalogos',  propuesta: true, persona: true },
    'p-admin-equipos':    { file: 'p-admin-equipos.html',    path: '/admin/equipos',    propuesta: true, persona: true },
    'p-admin-plantillas': { file: 'p-admin-plantillas.html', path: '/admin/plantillas', propuesta: true, persona: true },
    'p-perfiles':         { file: 'p-perfiles.html',         path: '/admin/perfiles',   propuesta: true, persona: true },
    'p-usuarios':         { file: 'p-usuarios.html',         path: '/admin/usuarios',   propuesta: true, persona: true },
    'p-bitacora':         { file: 'p-bitacora.html',         path: '/admin/bitacora',   propuesta: true, persona: true },
    'p-mi-cuenta':        { file: 'p-mi-cuenta.html',        path: '/mi-cuenta',        propuesta: true, persona: true },
    'p-login-google':     { file: 'p-login-google.html',     path: '/login',            propuesta: true, persona: true, publica: true },
    'p-reportes':         { file: 'p-reportes.html',         path: '/reports',          propuesta: true, persona: true },
    'p-supervision':      { file: 'p-supervision.html',      path: '/supervision',      propuesta: true, persona: true }, /* develop 18cd0f9: pages/supervision.vue */
    'index':       { file: 'index.html',       path: null, persona: true }
  };

  /* Ruta de prod -> archivo del prototipo (para enlaces del menú) */
  var PATH_TO_FILE = {
    '/': 'p-met-v.html',
    '/clients/metrics': 'p-met-c.html',
    '/metrics/todos': 'p-met-todos.html',
    '/messages': 'p-bandeja-v.html',
    '/clients/messages': 'p-bandeja-c.html',
    '/clients/messages?linea=sac': 'p-bandeja-c.html?linea=sac',
    '/clients/messages?linea=ampliaciones': 'p-bandeja-c.html?linea=ampliaciones',
    '/campaigns': 'p-camp-v.html',
    '/prospects/flows': 'p-flujos.html',
    '/clients/campaigns': 'p-camp-c.html',
    '/clients/flows': 'p-flujos.html?seccion=clients',
    '/attributes': 'p-atr-v.html',
    '/clients': 'p-atr-c.html',
    '/lead-validator': 'p-qa-v.html',
    '/clients/lead-validator': 'p-qa-c.html',
    '/test/waba': 'p-sim.html',
    '/test/crm': 'p-consola.html',
    '/settings?section=leads': 'p-aj-v.html',
    '/settings?section=clients': 'p-aj-c.html',
    '/admin/users': 'p-usr.html',
    '/login': 'p-login.html',
    '/bandeja': 'p-bandeja.html',           /* propuesta: Conversaciones (todas) */
    '/automations': 'p-automatizaciones.html', /* propuesta: viene de develop */
    '/admin': 'p-admin.html',
    '/admin/catalogos': 'p-admin-catalogos.html',
    '/admin/equipos': 'p-admin-equipos.html',
    '/admin/plantillas': 'p-admin-plantillas.html',
    '/admin/perfiles': 'p-perfiles.html',
    '/admin/usuarios': 'p-usuarios.html',
    '/admin/bitacora': 'p-bitacora.html',
    '/mi-cuenta': 'p-mi-cuenta.html',
    '/login/google': 'p-login-google.html',
    '/reports': 'p-reportes.html',
    '/supervision': 'p-supervision.html'
  };

  /* ---------- Roles del selector (valores crudos) ----------
     Los seis de prod + alias reales que el servidor ya reconoce (server/utils/auth.ts). */
  var ROLES = [
    { value: 'superadmin',       label: 'superadmin',       name: 'Mariana Ortega Ruiz',  email: 'mariana.ortega@ejemplo.mx' },
    { value: 'leads',            label: 'leads',            name: 'Ricardo Salinas Pérez', email: 'ricardo.salinas@ejemplo.mx' },
    { value: 'clients',          label: 'clients',          name: 'Daniela Fuentes Mora', email: 'daniela.fuentes@ejemplo.mx' },
    { value: 'ejecutivo_lead',   label: 'ejecutivo_lead',   name: 'Jorge Navarro Ibarra', email: 'jorge.navarro@ejemplo.mx' },
    { value: 'ejecutivo_client', label: 'ejecutivo_client', name: 'Paola Cervantes Lugo', email: 'paola.cervantes@ejemplo.mx' },
    { value: 'soporte',          label: 'soporte',          name: 'Lucía Herrera Campos', email: 'lucia.herrera@ejemplo.mx',  alias: true },
    { value: 'postventa',        label: 'postventa',        name: 'Héctor Medina Ríos',   email: 'hector.medina@ejemplo.mx',  alias: true },
    { value: 'comercial',        label: 'comercial',        name: 'Sofía Rangel Ochoa',   email: 'sofia.rangel@ejemplo.mx',   alias: true },
    { value: 'saler',            label: 'saler',            name: 'Iván Castañeda Gil',   email: 'ivan.castaneda@ejemplo.mx', alias: true },
    { value: 'agente',           label: 'agente',           name: 'Fernanda Lozano Paz',  email: 'fernanda.lozano@ejemplo.mx', alias: true }
  ];

  /* PROPUESTA: normalizeRole único (PR #4 app/utils/navigation.ts = server/utils/auth.ts) */
  function normalizeRole(raw) {
    var r = String(raw || '').toLowerCase().trim();
    if (r === 'superadmin' || r === 'admin') return 'superadmin';
    if (r === 'leads') return 'leads';
    if (r === 'clients') return 'clients';
    if (['ejecutivo_lead', 'seller', 'saler', 'vendedor', 'comercial', 'agente', 'ejecutivo'].indexOf(r) >= 0) return 'ejecutivo_lead';
    if (['ejecutivo_client', 'soporte', 'postventa'].indexOf(r) >= 0) return 'ejecutivo_client';
    return 'user';
  }
  /* HOY: normalizeRole del layout de prod (default.vue:49-57), solo para comparar */
  function normalizeRoleHoy(raw) {
    var r = String(raw || '').toLowerCase().trim();
    if (r === 'superadmin' || r === 'admin') return 'superadmin';
    if (r === 'leads') return 'leads';
    if (r === 'clients') return 'clients';
    if (r === 'ejecutivo_lead' || r === 'seller' || r === 'vendedor') return 'ejecutivo_lead';
    if (r === 'ejecutivo_client') return 'ejecutivo_client';
    return r || 'user';
  }
  /* Etiquetas e iniciales: se conservan las de prod (decisión de Leo 2026-12-03: mismos nombres) */
  function roleLabel(n) { /* default.vue:59-67 */
    if (n === 'superadmin') return 'Superadministrador';
    if (n === 'leads') return 'Supervisor Leads';
    if (n === 'clients') return 'Supervisor Clientes';
    if (n === 'ejecutivo_lead') return 'Ejecutivo Leads';
    if (n === 'ejecutivo_client') return 'Ejecutivo Clientes';
    return 'Usuario';
  }
  function roleBadge(n) { /* default.vue:69-77 */
    if (n === 'superadmin') return 'SA';
    if (n === 'leads') return 'SL';
    if (n === 'clients') return 'SC';
    if (n === 'ejecutivo_lead') return 'EL';
    if (n === 'ejecutivo_client') return 'EC';
    return 'U';
  }

  /* ---------- Matriz rol × entrada (PR #4 NAV_ITEMS, ids iguales) ----------
     "automatizaciones-ia" (/automations) no existe en prod 10530e8: solo en la propuesta. */
  var MATRIX = {
    'prospectos-propios':      ['ejecutivo_lead'],
    'conversaciones-ventas':   ['superadmin', 'leads', 'ejecutivo_lead', 'user'],
    'conversaciones-clientes': ['superadmin', 'clients', 'ejecutivo_client'],
    /* Propuesta (Leo, 2026-12-03): vista unificada de conversaciones, solo superadmin */
    'conversaciones-todas':    [], /* retirada (Leo 2026-12-06) */
    /* Leo 2026-12-06: Conversaciones Clientes se divide en dos vistas por equipo (Javier Villar: SAC y Ampliaciones) */
    'conversaciones-sac':          ['superadmin', 'clients', 'ejecutivo_client'],
    'conversaciones-ampliaciones': ['superadmin', 'clients', 'ejecutivo_client'],
    /* Propuesta: Automatizaciones de develop (2026-12-04): superadmin y supervisión de Ventas y de Clientes; el middleware bloquea al resto */
    'automatizaciones-ia':     ['superadmin', 'leads', 'clients'],
    'metricas-ventas':         ['superadmin', 'leads', 'user'],
    'metricas-clientes':       ['superadmin', 'clients', 'ejecutivo_client'],
    'campanas-ventas':         ['superadmin', 'leads'],
    'campanas-clientes':       ['superadmin', 'clients', 'ejecutivo_client'],
    'qa-ventas':               ['superadmin', 'leads'],
    'qa-clientes':             ['superadmin', 'clients'],
    'usuarios':                ['superadmin'],
    'flujos-ventas':           ['superadmin', 'leads'],
    'flujos-clientes':         ['superadmin', 'clients'],
    'atributos-ventas':        ['superadmin', 'leads'],
    'atributos-clientes':      ['superadmin', 'clients', 'ejecutivo_client'],
    'ajustes-ventas':          ['superadmin'],
    'ajustes-clientes':        ['superadmin'],
    /* Herramientas de prueba: visibles en producción para SA y supervisión de Ventas (Leo, 2026-12-03) */
    'simulador-waba':          ['superadmin', 'leads'],
    'consola-crm':             ['superadmin', 'leads']
  };
  function allowed(id, r) { return !!MATRIX[id] && MATRIX[id].indexOf(r) >= 0; }

  /* ---------- Estado ---------- */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k, d) { try { var v = sessionStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

  var body = document.body;
  var screenId = body.getAttribute('data-screen') || '';
  var screen = SCREENS[screenId] || { path: null };
  var qs = new URLSearchParams(location.search);

  /* Ruta "virtual" de prod de esta página */
  var routePath = screen.path;
  var routeQuery = {};
  if (screen.query) for (var qk in screen.query) routeQuery[qk] = screen.query[qk];
  if (screenId === 'p-flujos' && qs.get('seccion') === 'clients') routePath = '/clients/flows';

  /* ---------- Vista "Roles de hoy" | "Personas (spec 05)" (Leo, 2026-12-03) ---------- */
  var mode = PERM ? 'personas' : 'roles'; /* NEGOCIO: siempre por persona */
  var persona = null;
  function buildPersona(id) {
    var p = PERM.personaDe(id) || PERM.personaDe(PERM.personaDefault);
    var pf = PERM.perfilDe(p.perfil) || {};
    var eq = (p.equipos || []).slice();
    return {
      id: p.id, nombre: p.nombre, correo: p.correo, perfil: p.perfil, perfilNombre: pf.nombre || p.perfil,
      nivel: pf.nivel || '', equipos: eq, grupos: eq, grupo: eq[0] || null, jefe: p.jefe || null,
      estado: p.estado || 'activo', rolHoy: p.rolHoy || 'user', rolHoyNormalizado: normalizeRole(p.rolHoy || 'user')
    };
  }
  function equipoNombre(id) { var e = PERM && PERM.equipoDe(id); return e ? e.nombre : id; }

  var rawRoleStored, rawRole, role, roleHoy, roleInfo;
  function restoreRolesRole() {
    var bk = lsGet(LS_ROLE_BK, null); if (bk == null) return;
    if (lsGet(LS_ROLE, null) === lsGet(LS_ROLE_HOY, null)) { if (bk === '__none__') { try { localStorage.removeItem(LS_ROLE); } catch (e) {} } else lsSet(LS_ROLE, bk); }
    try { localStorage.removeItem(LS_ROLE_BK); localStorage.removeItem(LS_ROLE_HOY); } catch (e) {}
  }
  restoreRolesRole();
  function computeRole() {
    rawRole = lsGet(LS_ROLE, 'superadmin');
    /* El rol genérico `user` no aplica en la propuesta (Leo, 2026-12-03): un valor fuera del selector
       (p. ej. `user` elegido en la base) se trata como superadmin, sin tocar localStorage. */
    rawRoleStored = rawRole;
    if (!ROLES.some(function (r) { return r.value === rawRole; })) rawRole = 'superadmin';
    roleInfo = ROLES.filter(function (r) { return r.value === rawRole; })[0] || ROLES[0];
    persona = null;
    if (mode === 'personas') {
      var pid = lsGet(LS_PERSONA, PERM.personaDefault);
      if (!PERM.selector.some(function (g) { return g.ids.indexOf(pid) >= 0; })) pid = PERM.personaDefault; /* NEGOCIO: solo personas del selector */
      persona = buildPersona(pid);
      /* El rol equivalente de hoy (spec 05 §3.4) alimenta lo que las pantallas de prod leen
         (MMProto.role, isLeadsAdmin, espacio) y la comparación de las marcas. */
      rawRole = persona.rolHoy;
      roleInfo = { value: persona.rolHoy, label: persona.rolHoy, name: persona.nombre, email: persona.correo };
    }
    role = normalizeRole(rawRole);
    roleHoy = normalizeRoleHoy(rawRole);
  }
  computeRole();
  var marksOn = false; /* NEGOCIO: sin marcas contra prod */

  /* useWorkspaceSection.syncSectionFromRoute (PR #4: mismo algoritmo, rol normalizado con alias) */
  var prevSection = ssGet(SS_SECTION, body.getAttribute('data-espacio') || 'leads');
  function computeSection(r) {
    if (r === 'clients' || r === 'ejecutivo_client') return 'clients';
    if (r === 'leads' || r === 'ejecutivo_lead') return 'leads';
    if (routeQuery.section === 'clients') return 'clients';
    if (routeQuery.section === 'leads') return 'leads';
    if (!routePath) return body.getAttribute('data-espacio') || prevSection;
    if (routePath.indexOf('/clients') === 0) return 'clients';
    if (routePath === '/' || routePath.indexOf('/attributes') === 0 || routePath.indexOf('/campaigns') === 0) return 'leads';
    return prevSection;
  }
  var section, sectionHoy;
  function computeSections() {
    section = computeSection(role);
    sectionHoy = computeSection(roleHoy);
    ssSet(SS_SECTION, section);
  }
  computeSections();

  /* isActive (default.vue:93-116; igual en PR #4 isNavPathActive) */
  var isUnificada = body.getAttribute('data-propuesta') === 'todas'; /* p-bandeja.html */
  function clientView() { /* vista de Clientes activa: ?linea=, o la del único equipo de la persona */
    var l = qs.get('linea'); if (l === 'sac' || l === 'ampliaciones') return l;
    if (mode === 'personas' && persona && can('PERM-01') !== 'T' && persona.equipos.indexOf('sac') < 0 && persona.equipos.indexOf('ampliaciones') >= 0) return 'ampliaciones';
    return 'sac';
  }
  function isActive(path) {
    if (!routePath) return false;
    if (path === '/bandeja') return isUnificada;
    if (isUnificada && seesTodas() && (path === '/messages' || path === '/clients/messages')) return false;
    if (path === '/') return routePath === '/';
    if (path.indexOf('?section=') >= 0) {
      var parts = path.split('?');
      if (routePath === parts[0]) {
        var target = new URLSearchParams(parts[1]).get('section');
        if (routeQuery.section) return routeQuery.section === target;
        return section === target;
      }
      return false;
    }
    if (path.indexOf('?linea=') >= 0) { /* vistas por equipo de Clientes (Leo 2026-12-06) */
      var pl = path.split('?');
      return routePath === pl[0] && !isUnificada && clientView() === new URLSearchParams(pl[1]).get('linea');
    }
    var base = path.split('?')[0];
    if (path === '/clients' && routePath !== '/clients') return false;
    return routePath.indexOf(base) === 0;
  }

  /* ---------- Menú de HOY (default.vue:118-226), solo para comparar ---------- */
  function hoyOnly(list) { return list.filter(function (it) { return !it.propuestaOnly; }); }
  function propOnly(list) { return list.filter(function (it) { return !it.hoyOnly; }); }
  function menuItemsHoy(r, sec) {
    if (r === 'superadmin') return saMenu(false);
    var items = [];
    if (sec === 'leads') {
      if (r === 'leads') return hoyOnly(leadsList());
      if (r === 'ejecutivo_lead') return elList();
      return userList();
    }
    if (sec === 'clients') {
      if (r === 'clients' || r === 'admin') return hoyOnly(clientsList());
      if (r === 'ejecutivo_client') return hoyOnly(ecList());
      return hoyOnly(clientsList()); /* rama "else" de prod: rol genérico/alias en espacio Clientes */
    }
    return items;
  }

  /* Bloques de prod con su id de la matriz. Mismos nombres, rutas e iconos que prod. */
  function saMenu(propuesta) {
    var m = [
      { name: 'Métricas', icon: 'bar-chart-3', children: [
        { id: 'metricas-ventas', name: 'Métricas Prospectos', path: '/', icon: 'users' },
        { id: 'metricas-clientes', name: 'Métricas Clientes', path: '/clients/metrics', icon: 'briefcase' } ] },
      { name: 'Conversaciones', icon: 'message-square', children: [
        { id: 'conversaciones-ventas', name: propuesta ? 'Prospectos' : 'Conversaciones Prospectos', path: '/messages', icon: 'message-square' } ].concat(propuesta ?
        [{ id: 'conversaciones-sac', name: 'Atención a clientes', path: '/clients/messages?linea=sac', icon: 'headset' }, { id: 'conversaciones-ampliaciones', name: 'Ampliaciones', path: '/clients/messages?linea=ampliaciones', icon: 'trending-up' }] :
        [{ id: 'conversaciones-clientes', name: 'Conversaciones Clientes', path: '/clients/messages', icon: 'message-circle' }]).concat(propuesta ?
        [{ id: 'conversaciones-todas', name: 'Conversaciones (todas)', path: '/bandeja', icon: 'inbox' }] : []) },
      { name: 'Campañas', icon: 'megaphone', children: [
        { id: 'campanas-ventas', name: 'Campañas Ventas', path: '/campaigns', icon: 'megaphone' },
        { id: 'flujos-ventas', name: 'Flujos Prospectos', path: '/prospects/flows', icon: 'workflow' },
        { id: 'campanas-clientes', name: 'Campañas Clientes', path: '/clients/campaigns', icon: 'phone-forwarded' },
        { id: 'flujos-clientes', name: 'Flujos Clientes', path: '/clients/flows', icon: 'workflow' } ] },
      /* Propuesta: entrada directa como en develop (default.vue de develop, después de Campañas) */
      { id: 'automatizaciones-ia', name: 'Automatizaciones', path: '/automations', icon: 'bot', propuestaOnly: true },
      { name: 'Atributos', icon: 'database', children: [
        { id: 'atributos-ventas', name: 'Atributos Leads', path: '/attributes', icon: 'file-text' },
        { id: 'atributos-clientes', name: 'Atributos Clientes', path: '/clients', icon: 'shield-check' } ] },
      { name: 'Auditoría QA', icon: 'shield-alert', children: [
        { id: 'qa-ventas', name: 'QA Leads', path: '/lead-validator', icon: 'shield-alert' },
        { id: 'qa-clientes', name: 'QA Clientes', path: '/clients/lead-validator', icon: 'shield-check' },
        { id: 'simulador-waba', name: 'Simulador WABA', path: '/test/waba', icon: 'message-square-code' },
        { id: 'consola-crm', name: 'Consola Test', path: '/test/crm', icon: 'terminal' } ] },
      { name: 'Ajustes', icon: 'settings', children: [
        { id: 'ajustes-ventas', name: 'Ajustes Prospectos', path: '/settings?section=leads', icon: 'settings' },
        { id: 'ajustes-clientes', name: 'Ajustes Clientes', path: '/settings?section=clients', icon: 'sliders-horizontal' } ] }
    ];
    return propuesta ? m : m.filter(function (it) { return !it.propuestaOnly; });
  }
  function leadsList() {
    return [
      { id: 'metricas-ventas', name: 'Métricas Leads', path: '/', icon: 'bar-chart-3' },
      { id: 'conversaciones-ventas', name: 'Conversaciones', path: '/messages', icon: 'message-square' },
      { id: 'campanas-ventas', name: 'Campañas Ventas', path: '/campaigns', icon: 'megaphone' },
      { id: 'flujos-ventas', name: 'Flujos Prospectos', path: '/prospects/flows', icon: 'workflow' },
      { id: 'automatizaciones-ia', name: 'Automatizaciones', path: '/automations', icon: 'bot', propuestaOnly: true }, /* develop: después de Flujos */
      { id: 'atributos-ventas', name: 'Atributos', path: '/attributes', icon: 'database' },
      { id: 'qa-ventas', name: 'Auditoría QA', path: '/lead-validator', icon: 'shield-alert' },
      { id: 'simulador-waba', name: 'Simulador WABA', path: '/test/waba', icon: 'message-square-code' },
      { id: 'consola-crm', name: 'Consola Test', path: '/test/crm', icon: 'terminal' }
    ];
  }
  function elList() {
    return [
      { id: 'prospectos-propios', name: 'Mis Prospectos', path: '/', icon: 'users' },
      { id: 'conversaciones-ventas', name: 'Mis Chats', path: '/messages', icon: 'message-square' }
    ];
  }
  function userList() {
    return [
      { id: 'metricas-ventas', name: 'Métricas', path: '/', icon: 'bar-chart-3' },
      { id: 'conversaciones-ventas', name: 'Conversaciones', path: '/messages', icon: 'message-square' }
    ];
  }
  function clientsList() {
    return [
      { id: 'metricas-clientes', name: 'Métricas', path: '/clients/metrics', icon: 'bar-chart-3' },
      { id: 'conversaciones-clientes', name: 'Conversaciones', path: '/clients/messages', icon: 'message-circle', hoyOnly: true },
      { id: 'conversaciones-sac', name: 'Atención a clientes', path: '/clients/messages?linea=sac', icon: 'headset', propuestaOnly: true },
      { id: 'conversaciones-ampliaciones', name: 'Ampliaciones', path: '/clients/messages?linea=ampliaciones', icon: 'trending-up', propuestaOnly: true },
      { id: 'campanas-clientes', name: 'Campañas', path: '/clients/campaigns', icon: 'phone-forwarded' },
      { id: 'flujos-clientes', name: 'Flujos de Campaña', path: '/clients/flows', icon: 'workflow' },
      { id: 'automatizaciones-ia', name: 'Automatizaciones', path: '/automations', icon: 'bot', propuestaOnly: true }, /* develop: después de Flujos */
      { id: 'atributos-clientes', name: 'Atributos', path: '/clients', icon: 'database' },
      { id: 'qa-clientes', name: 'Auditoría QA', path: '/clients/lead-validator', icon: 'shield-check' }
    ];
  }
  function ecList() {
    return [
      { id: 'metricas-clientes', name: 'Métricas', path: '/clients/metrics', icon: 'bar-chart-3' },
      { id: 'conversaciones-clientes', name: 'Conversaciones', path: '/clients/messages', icon: 'message-circle', hoyOnly: true },
      { id: 'conversaciones-sac', name: 'Atención a clientes', path: '/clients/messages?linea=sac', icon: 'headset', propuestaOnly: true },
      { id: 'conversaciones-ampliaciones', name: 'Ampliaciones', path: '/clients/messages?linea=ampliaciones', icon: 'trending-up', propuestaOnly: true },
      { id: 'campanas-clientes', name: 'Campañas', path: '/clients/campaigns', icon: 'phone-forwarded' },
      { id: 'atributos-clientes', name: 'Atributos', path: '/clients', icon: 'database' }
    ];
  }

  /* ---------- Menú PROPUESTO ----------
     Misma forma que prod (SA: acordeones; resto: lista plana del espacio), pero:
     1) la lista sale del rol normalizado con alias, no del espacio de la URL;
     2) cada entrada se filtra por la matriz (paridad con middleware). */
  function filterByMatrix(items, r) {
    var out = [];
    items.forEach(function (it) {
      if (it.children) {
        var ch = it.children.filter(function (c) { return allowed(c.id, r); });
        if (ch.length) out.push({ name: it.name, icon: it.icon, children: ch });
      } else if (allowed(it.id, r)) out.push(it);
    });
    return out;
  }
  function menuItemsBase() {
    if (mode === 'personas') return personaMenu();
    var list;
    if (role === 'superadmin') list = saMenu(true);
    else if (role === 'leads') list = leadsList();
    else if (role === 'ejecutivo_lead') list = elList();
    else if (role === 'clients') list = propOnly(clientsList());
    else if (role === 'ejecutivo_client') list = propOnly(ecList());
    else list = userList();
    return filterByMatrix(list, role);
  }

  /* ======================================================================
     VISTA PERSONAS (spec 05 matriz · spec 01 §5.2 menú objetivo · Leo 2026-12-03)
     El menú se deriva de los permisos de la persona (NAV-RF-13) con los
     acordeones de prod. Reglas de Leo:
       - Recortes de la tabla 5.2 aplicados y marcados "deja de ver".
       - Simulador WABA y Consola Test: los conserva quien los ve hoy (rol equivalente).
       - Administración: hijo de Ajustes para SA y AP; entrada directa para supervisión y DIR.
       - Reportes WhatsApp: hijo de Métricas para SA y AP; entrada directa para el resto.
       - "Mi bandeja / Bandeja del equipo" es título dentro de la bandeja; el menú no se renombra.
       - "Mi cuenta" en el pie para todas las personas (PERM-41).
     ====================================================================== */
  var LINE_TEAMS = { ventas: ['ventas'], clientes: ['sac', 'ampliaciones', 'cobranza'] };
  var REPORT_TEAMS = ['sac', 'ampliaciones'];
  var REPORT_PERMS = ['PERM-50', 'PERM-51', 'PERM-52', 'PERM-53', 'PERM-54', 'PERM-55'];
  var ADMIN_PERMS = ['PERM-30', 'PERM-31', 'PERM-32', 'PERM-33', 'PERM-34', 'PERM-35', 'PERM-36', 'PERM-37', 'PERM-38', 'PERM-39', 'PERM-40', 'PERM-42', 'PERM-44'];
  /* Recortes de la tabla 5.2 que la matriz sola no produce */
  /* Spec 05 gana sobre la tabla 5.2 de la spec 01 (integración 2026-12-03): AP tiene PERM-21 V·T (ver campañas),
     así que conserva Campañas en solo lectura. No quedan recortes fuera de la matriz. */
  var CUT_52 = {};

  function teamKey(t) {
    var k = String((t && (t.id || t.nombre || t.name)) || t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (k.indexOf('ampli') >= 0) return 'ampliaciones';
    if (k === 'sac' || k.indexOf('atencion') >= 0 || k.indexOf('servicio') >= 0) return 'sac';
    if (k.indexOf('venta') >= 0) return 'ventas';
    if (k.indexOf('cobran') >= 0) return 'cobranza';
    return k;
  }
  function cell(perm, p) { p = p || persona; if (!PERM || !p) return null; return (PERM.matriz[p.perfil] || {})[perm] || null; }
  /* MMProto.can(perm, ctx) → 'T' | 'G' | 'P' | false. En la vista "Roles de hoy" devuelve undefined
     (no hay persona: cada pantalla usa su respaldo). ctx: { grupo|equipo (id, nombre o arreglo),
     asignadoA (id o nombre de persona), accion: 'ver' | 'hacer' | 'aprobar' | 'solicitar' }. */
  function can(perm, ctx) {
    if (mode !== 'personas' || !persona) return undefined;
    ctx = ctx || {};
    var c = cell(perm);
    if (!c) return false;
    var acc = ctx.accion;
    if ((acc === 'hacer' || acc === 'editar') && c.accion !== 'E') return false; /* A (aprobar) y S (solicitar) no editan */
    if (acc === 'aprobar' && c.accion !== 'A' && c.accion !== 'E') return false;
    if (acc === 'solicitar' && c.accion !== 'S' && c.accion !== 'E') return false;
    if (c.alcance === 'T') return 'T';
    if (perm === 'PERM-41') return 'P';
    var eq = persona.equipos;
    if (!eq.length) return false; /* sin equipo: solo Mi cuenta (NAV-RF-13) */
    var g = ctx.grupo != null ? ctx.grupo : ctx.equipo;
    if (g != null && g !== '' && !(Array.isArray(g) && !g.length)) {
      var gs = [].concat(g).map(teamKey);
      if (!gs.some(function (x) { return eq.indexOf(x) >= 0; })) return false;
    }
    if (c.alcance === 'P' && ctx.asignadoA != null && ctx.asignadoA !== '' && ctx.asignadoA !== persona.id && ctx.asignadoA !== persona.nombre) return false;
    return c.alcance;
  }
  function accionDe(perm) { var c = cell(perm); return c ? c.accion : null; }
  function inLine(perm, line) {
    var c = cell(perm); if (!c) return false;
    if (c.alcance === 'T') return true;
    return persona.equipos.some(function (e) { return LINE_TEAMS[line].indexOf(e) >= 0; });
  }
  function seesTodas() { return false; } /* Leo 2026-12-06: se retira la lista combinada; la vista global vive en Reportes */
  function hasReportes() {
    return REPORT_PERMS.some(function (k) {
      var c = cell(k); if (!c) return false;
      return c.alcance === 'T' || persona.equipos.some(function (e) { return REPORT_TEAMS.indexOf(e) >= 0; });
    });
  }
  function hasAdmin() { return ADMIN_PERMS.some(function (k) { return !!can(k); }); }
  function seesToolsToday() { return allowed('simulador-waba', normalizeRole(persona.rolHoy)); }

  function personaMenu() {
    if (!persona) return [];
    var cut = CUT_52[persona.perfil] || [];
    var ok = function (it) { return it && cut.indexOf(it.id) < 0; };
    var lines = ['ventas', 'clientes'].filter(function (l) { return inLine('PERM-01', l) || inLine('PERM-20', l); });
    var acordeon = persona.nivel === 'Sistema' || lines.length > 1;
    var E = {
      metV: inLine('PERM-20', 'ventas') && { id: 'metricas-ventas', path: '/', icon: 'users' },
      metC: inLine('PERM-20', 'clientes') && { id: 'metricas-clientes', path: '/clients/metrics', icon: 'briefcase' },
      rep: hasReportes() && { id: 'reportes-whatsapp', name: 'Reportes WhatsApp', path: '/reports', icon: 'pie-chart' },
      /* develop 18cd0f9 (navigation.ts): Supervisión = inbox:read con alcance de equipo o total; aquí, quien ve la cola sin asignar (PERM-02) */
      sup: !!can('PERM-02') && { id: 'supervision', name: 'Supervisión', path: '/supervision', icon: 'eye' },
      conV: inLine('PERM-01', 'ventas') && { id: 'conversaciones-ventas', path: '/messages', icon: 'message-square' },
      /* Leo 2026-12-06: una vista por equipo (SAC y Ampliaciones); alcance total ve las dos */
      conS: inLine('PERM-01', 'clientes') && (can('PERM-01') === 'T' || persona.equipos.indexOf('sac') >= 0) && { id: 'conversaciones-sac', name: 'Atención a clientes', path: '/clients/messages?linea=sac', icon: 'headset' },
      conA: inLine('PERM-01', 'clientes') && (can('PERM-01') === 'T' || persona.equipos.indexOf('ampliaciones') >= 0) && { id: 'conversaciones-ampliaciones', name: 'Ampliaciones', path: '/clients/messages?linea=ampliaciones', icon: 'trending-up' },
      todas: seesTodas() && { id: 'conversaciones-todas', name: 'Conversaciones (todas)', path: '/bandeja', icon: 'inbox' },
      prosp: accionDe('PERM-13') === 'E' && { id: 'prospectos-propios', name: 'Mis Prospectos', path: '/', icon: 'users' },
      camV: inLine('PERM-21', 'ventas') && { id: 'campanas-ventas', path: '/campaigns', icon: 'megaphone' },
      camC: inLine('PERM-21', 'clientes') && { id: 'campanas-clientes', path: '/clients/campaigns', icon: 'phone-forwarded' },
      /* develop 2026-12-04: superadmin + supervisión Ventas/Clientes (sin PERM en spec 05; se usa el rol de hoy) */
      auto: allowed('automatizaciones-ia', normalizeRole(persona.rolHoy)) && { id: 'automatizaciones-ia', name: 'Automatizaciones', path: '/automations', icon: 'bot' },
      qaV: inLine('PERM-23', 'ventas') && { id: 'qa-ventas', path: '/lead-validator', icon: 'shield-alert' },
      qaC: inLine('PERM-23', 'clientes') && { id: 'qa-clientes', path: '/clients/lead-validator', icon: 'shield-check' },
      sim: seesToolsToday() && { id: 'simulador-waba', name: 'Simulador WABA', path: '/test/waba', icon: 'message-square-code' },
      con: seesToolsToday() && { id: 'consola-crm', name: 'Consola Test', path: '/test/crm', icon: 'terminal' },
      ajV: can('PERM-35') === 'T' && accionDe('PERM-35') === 'E' && { id: 'ajustes-ventas', name: 'Ajustes Prospectos', path: '/settings?section=leads', icon: 'settings' },
      ajC: can('PERM-35') === 'T' && accionDe('PERM-35') === 'E' && { id: 'ajustes-clientes', name: 'Ajustes Clientes', path: '/settings?section=clients', icon: 'sliders-horizontal' },
      adm: hasAdmin() && { id: 'administracion', name: 'Administración', path: '/admin', icon: 'user-cog' }
    };
    var keep = function (arr) { return arr.filter(ok); };
    if (acordeon) {
      /* Mismos acordeones, nombres e iconos que el superadmin de prod */
      var nm = function (it, n) { if (it && !it.name) it.name = n; return it; };
      nm(E.metV, 'Métricas Prospectos'); nm(E.metC, 'Métricas Clientes');
      nm(E.conV, 'Prospectos');
      nm(E.camV, 'Campañas Ventas'); nm(E.camC, 'Campañas Clientes');
      nm(E.qaV, 'QA Leads'); nm(E.qaC, 'QA Clientes');
      var acc = function (name, ic, ch) { ch = keep(ch); return ch.length ? { name: name, icon: ic, children: ch } : null; };
      var out = [
        acc('Métricas', 'bar-chart-3', [E.metV, E.metC, E.rep]),
        acc('Conversaciones', 'message-square', [E.conV, E.conS, E.conA, E.todas]),
        ok(E.sup) ? E.sup : null,
        acc('Campañas', 'megaphone', [E.camV, E.camC]),
        ok(E.auto) ? E.auto : null,
        acc('Auditoría QA', 'shield-alert', [E.qaV, E.qaC, E.sim, E.con]),
        acc('Ajustes', 'settings', [E.ajV, E.ajC, E.adm])
      ];
      if (!E.ajV && !E.ajC && E.adm && out[5] && out[5].children.length === 1) out[5] = E.adm; /* sin Ajustes: Administración directa */
      return out.filter(Boolean);
    }
    /* Lista plana, con los nombres de prod de la línea de la persona */
    var ventas = lines[0] === 'ventas';
    var ej = persona.nivel === 'Ejecución';
    if (E.metV) E.metV.name = 'Métricas Leads', E.metV.icon = 'bar-chart-3';
    if (E.metC) E.metC.name = 'Métricas', E.metC.icon = 'bar-chart-3';
    if (E.conV) E.conV.name = ej ? 'Mis Chats' : 'Conversaciones';
    if (E.camV) E.camV.name = 'Campañas Ventas';
    if (E.camC) E.camC.name = 'Campañas';
    if (E.qaV) E.qaV.name = 'Auditoría QA';
    if (E.qaC) E.qaC.name = 'Auditoría QA';
    var list = ventas
      ? [E.prosp, E.metV, E.conV, E.sup, E.camV, E.auto, E.qaV, E.sim, E.con, E.adm]
      : (ej ? [E.metC, E.conS, E.conA, E.rep, E.camC, E.auto, E.qaC, E.sim, E.con, E.adm] : [E.metC, E.rep, E.conS, E.conA, E.sup, E.camC, E.auto, E.qaC, E.sim, E.con, E.adm]);
    if (ventas && E.rep) list.splice(2, 0, E.rep); /* hoy ninguna persona de Ventas tiene reportería (R00 §5.2) */
    return keep(list.filter(Boolean));
  }
  /* ======================================================================
     DECISIÓN LEO 2026-12-04 · Métricas y Campañas con segmento por línea
     El menú se organiza por tarea: una sola entrada "Métricas" y una sola "Campañas"
     (directas, sin acordeón). La línea de negocio es un control segmentado dentro de la
     pantalla (renderSegment), visible solo con permiso en más de una línea. Flujos deja
     de ser entrada de menú: es la pestaña "Flujos" dentro de Campañas.
     Solo navegación: misma matriz (MATRIX / spec 05), mismas rutas, mismas pantallas.
     ====================================================================== */
  var GROUPS = {
    metricas: { id: 'metricas', name: 'Métricas', icon: 'bar-chart-3', ids: ['metricas-ventas', 'metricas-clientes'],
      paths: ['/', '/clients/metrics', '/metrics/todos'] },
    campanas: { id: 'campanas', name: 'Campañas', icon: 'megaphone', ids: ['campanas-ventas', 'campanas-clientes', 'flujos-ventas', 'flujos-clientes'],
      paths: ['/campaigns', '/clients/campaigns', '/prospects/flows', '/clients/flows'] }
  };
  var LINE_PATHS = {
    metricas: { ventas: '/', clientes: '/clients/metrics' },
    campanas: { ventas: '/campaigns', clientes: '/clients/campaigns' },
    flujos:   { ventas: '/prospects/flows', clientes: '/clients/flows' }
  };
  /* MMProto.lineas('metricas'|'campanas') → líneas permitidas, en orden ['ventas', 'clientes'].
     Roles: MATRIX con el rol normalizado. Personas: PERM-20 (métricas) / PERM-21 (ver campañas) por línea. */
  function lineas(g) {
    var ids = g === 'metricas' ? ['metricas-ventas', 'metricas-clientes'] : g === 'campanas' ? ['campanas-ventas', 'campanas-clientes'] : null;
    if (!ids) return [];
    var perm = g === 'metricas' ? 'PERM-20' : 'PERM-21';
    return ['ventas', 'clientes'].filter(function (l, i) {
      return mode === 'personas' ? (!!persona && inLine(perm, l)) : allowed(ids[i], role);
    });
  }
  /* ¿Ve la pestaña Flujos en esta línea? Roles: flujos-ventas/-clientes. Personas: PERM-33 (Flujos y journeys). */
  function flujosEn(l) {
    if (mode === 'personas') return !!persona && inLine('PERM-33', l);
    return allowed(l === 'ventas' ? 'flujos-ventas' : 'flujos-clientes', role);
  }
  function groupOf(id) { for (var g in GROUPS) if (GROUPS[g].ids.indexOf(id) >= 0) return g; return null; }
  /* Reemplaza las entradas por línea (sueltas o hijas de acordeón) por la entrada de tarea.
     La entrada conserva en `covers` las que reemplaza (para marcas, "deja de ver", paridad y guardas). */
  function consolidate(list) {
    var covers = { metricas: [], campanas: [] };
    flat(list).forEach(function (it) { var g = groupOf(it.id); if (g) covers[g].push(it); });
    /* Vista Personas: Flujos no estaba en el menú (spec 01 §5.2); ahora es pestaña de Campañas con PERM-33 */
    if (covers.campanas.length) lineas('campanas').forEach(function (l) {
      var fid = l === 'ventas' ? 'flujos-ventas' : 'flujos-clientes';
      if (flujosEn(l) && !covers.campanas.some(function (c) { return c.id === fid; }))
        covers.campanas.push({ id: fid, name: l === 'ventas' ? 'Flujos Prospectos' : 'Flujos Clientes', path: LINE_PATHS.flujos[l], icon: 'workflow' });
    });
    var out = [], done = {};
    function emit(g) {
      if (done[g] || !covers[g].length) return;
      done[g] = true;
      var G = GROUPS[g], ls = lineas(g);
      out.push({ id: G.id, name: G.name, icon: G.icon, path: ls.length ? LINE_PATHS[g][ls[0]] : covers[g][0].path,
        group: g, groupPaths: G.paths, covers: covers[g] });
    }
    list.forEach(function (it) {
      if (it.children) {
        var gs = [], rest = [];
        it.children.forEach(function (c) { var g = groupOf(c.id); if (g) { if (gs.indexOf(g) < 0) gs.push(g); } else rest.push(c); });
        if (!gs.length) { out.push(it); return; }
        gs.forEach(emit);
        /* Lo que queda del acordeón (p. ej. Reportes WhatsApp en Métricas de SA/AP) pasa a entrada directa */
        if (rest.length === 1) out.push(rest[0]);
        else if (rest.length > 1) out.push({ name: it.name, icon: it.icon, children: rest });
      } else {
        var g = groupOf(it.id);
        if (g) emit(g); else out.push(it);
      }
    });
    return out;
  }
  /* Leo 2026-12-06: orden del menú por uso. 1 Conversaciones (siempre abierto), 2 Campañas, 3 Automatizaciones, 4 Métricas (con Reportes). */
  function menuRank(it) {
    var id = it.id || '', n = it.name || '';
    if (n === 'Conversaciones' || /^conversaciones-/.test(id)) return 0;
    if (id === 'prospectos-propios') return 0.5;
    if (id === 'supervision') return 0.8;
    if (it.group === 'campanas' || n === 'Campañas') return 1;
    if (id === 'automatizaciones-ia') return 2;
    if (it.group === 'metricas' || n === 'Métricas') return 3;
    if (id === 'reportes-whatsapp') return 3.5;
    return 4;
  }
  function menuItems() {
    var list = consolidate(menuItemsBase());
    return list.map(function (it, i) { return { it: it, i: i }; })
      .sort(function (a, b) { return (menuRank(a.it) - menuRank(b.it)) || (a.i - b.i); })
      .map(function (x) { return x.it; });
  }
  function alwaysOpen(name) { return name === 'Conversaciones'; }

  /* Pie del menú: "Mi cuenta" (todas las personas) o "Usuarios & Roles" (vista Roles, como prod) */
  function footItems() {
    if (mode === 'personas') return can('PERM-41') ? [{ id: 'mi-cuenta', name: 'Mi cuenta', path: '/mi-cuenta', icon: 'user' }] : [];
    /* Desde 2026-12-04 viven en el menú de usuario del topbar (no en el pie del menú lateral) */
    return [{ id: 'mi-cuenta', name: 'Mi cuenta', path: '/mi-cuenta', icon: 'user' }].concat(allowed('usuarios', role) ? [{ id: 'usuarios', name: 'Usuarios & Roles', path: '/admin/users', icon: 'shield-check' }] : []);
  }
  function footItemsHoy() { return allowed('usuarios', normalizeRoleHoy(rawRole)) ? [{ id: 'usuarios', name: 'Usuarios & Roles', path: '/admin/users', icon: 'shield-check' }] : []; }

  /* Menú esperado por persona según la tabla 5.2 (categorías), para la prueba de paridad */
  var T52 = {
    SA:  ['bandeja', 'metricas', 'campanas', 'qa', 'admin'],
    AP:  ['bandeja', 'metricas', 'campanas', 'admin'], /* spec 05: PERM-21 V·T (la tabla 5.2 de la spec 01 no la listaba) */
    DIR: ['bandeja', 'metricas', 'campanas', 'qa', 'admin'],
    SV:  ['bandeja', 'metricas', 'campanas', 'qa', 'admin'],
    EV:  ['bandeja', 'prospectos'],
    SAm: ['bandeja', 'metricas', 'campanas', 'qa', 'admin'],
    EAm: ['bandeja'],
    SS:  ['bandeja', 'metricas', 'campanas', 'qa', 'admin'],
    AS:  ['bandeja'],
    SC:  ['bandeja', 'metricas', 'campanas', 'qa', 'admin'],
    EC:  ['bandeja']
  };
  var CAT_OF = {
    'conversaciones-ventas': 'bandeja', 'conversaciones-clientes': 'bandeja', 'conversaciones-sac': 'bandeja', 'conversaciones-ampliaciones': 'bandeja', 'conversaciones-todas': 'bandeja', 'prospectos-propios': 'prospectos',
    'metricas-ventas': 'metricas', 'metricas-clientes': 'metricas', 'campanas-ventas': 'campanas', 'campanas-clientes': 'campanas',
    'qa-ventas': 'qa', 'qa-clientes': 'qa', 'administracion': 'admin'
  };
  /* Extras permitidos que la tabla 5.2 no lista: Reportes (spec 07), herramientas de prueba (Leo), Ajustes y
     Automatizaciones (develop: SA y supervisión Ventas/Clientes). */
  function check52() {
    if (mode !== 'personas' || !persona) return [];
    var got = {};
    expandFlat(menuItems()).forEach(function (it) { if (CAT_OF[it.id]) got[CAT_OF[it.id]] = true; }); /* menú consolidado (2026-12-04), con lo que cubre */
    var exp = persona.equipos.length || persona.nivel === 'Sistema' ? (T52[persona.perfil] || []) : [];
    var errs = [];
    exp.forEach(function (c) { if (!got[c]) errs.push('falta ' + c); });
    Object.keys(got).forEach(function (c) { if (exp.indexOf(c) < 0) errs.push('sobra ' + c); });
    if (!footItems().length) errs.push('falta Mi cuenta');
    return errs;
  }

  /* Bitácora del prototipo: MMProto.log(evento) */
  function readLog() { try { var a = JSON.parse(localStorage.getItem(LS_BITACORA) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function log(ev) {
    ev = ev || {};
    var e = {};
    for (var k in ev) if (Object.prototype.hasOwnProperty.call(ev, k)) e[k] = ev[k];
    if (!e.id) e.id = 'ev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    if (!e.fecha) e.fecha = new Date().toISOString();
    if (!e.actor) e.actor = persona ? { id: persona.id, nombre: persona.nombre, perfil: persona.perfil } : { id: rawRole, nombre: roleInfo.name, perfil: roleLabel(role) };
    if (!e.pantalla) e.pantalla = screenId;
    if (!e.vista) e.vista = mode;
    var a = readLog(); a.unshift(e); if (a.length > 500) a.length = 500;
    try { localStorage.setItem(LS_BITACORA, JSON.stringify(a)); } catch (x) {}
    try { window.dispatchEvent(new CustomEvent('mmproto:log', { detail: e })); } catch (x) {}
    return e;
  }

  /* ---------- Middleware PROPUESTO (PR #4 auth.global.ts con rol normalizado) ---------- */
  function middlewareRedirect(rawR, path) {
    if (!path || path === '/login') return null;
    var r = normalizeRole(rawR);
    var isSC = r === 'clients', isEC = r === 'ejecutivo_client', isSL = r === 'leads', isEL = r === 'ejecutivo_lead';
    if (r === 'superadmin') return null;
    if (path === '/metrics/todos') return (isSC || isEC) ? '/clients/metrics' : '/'; /* propuesta: Todos solo superadmin */
    if (path.indexOf('/admin') === 0 || path.indexOf('/settings') === 0) return (isSC || isEC) ? '/clients' : '/';
    if (isSC || isEC) {
      if (path === '/' || path.indexOf('/attributes') === 0 || path.indexOf('/prospects') === 0 || path.indexOf('/test') === 0 ||
          (path.indexOf('/campaigns') === 0 && path.indexOf('/clients/campaigns') !== 0)) return '/clients';
    }
    if (isSL || isEL) {
      if (path.indexOf('/clients') === 0) return '/';
      if (isEL && (path.indexOf('/campaigns') === 0 || path.indexOf('/attributes') === 0 || path.indexOf('/prospects') === 0 || path.indexOf('/test') === 0)) return '/';
    }
    return null;
  }
  /* pages/clients/index.vue:9 — PROPUESTA: usar el rol normalizado (corrige el bucle de soporte/postventa) */
  function pageRedirect(rawR, path) {
    if (path !== '/clients') return null;
    var r = normalizeRole(rawR);
    if (['superadmin', 'clients', 'ejecutivo_client'].indexOf(r) >= 0) return null;
    return '/';
  }
  /* HOY (prod 10530e8), para explicar qué entradas de hoy redirigen */
  function middlewareRedirectHoy(rawR, path) {
    if (!path || path === '/login') return null;
    var r = String(rawR || '').toLowerCase().trim();
    var isSA = r === 'admin' || r === 'superadmin';
    var isSL = r === 'leads';
    var isEL = r === 'ejecutivo_lead' || r === 'seller' || r === 'vendedor';
    var isSC = r === 'clients';
    var isEC = r === 'ejecutivo_client' || r === 'soporte' || r === 'postventa';
    if (isSA) return null;
    if (path.indexOf('/admin') === 0 || path.indexOf('/settings') === 0) return (isSC || isEC) ? '/clients' : '/';
    if (isSC || isEC) {
      if (path === '/' || path.indexOf('/attributes') === 0 || path.indexOf('/prospects') === 0 || path.indexOf('/test') === 0 ||
          (path.indexOf('/campaigns') === 0 && path.indexOf('/clients/campaigns') !== 0)) return '/clients';
    }
    if (isSL || isEL) {
      if (path.indexOf('/clients') === 0) return '/';
      if (isEL && (path.indexOf('/campaigns') === 0 || path.indexOf('/attributes') === 0 || path.indexOf('/prospects') === 0 || path.indexOf('/test') === 0)) return '/';
    }
    return null;
  }
  function pageRedirectHoy(rawR, path) {
    if (path !== '/clients') return null;
    var r = String(rawR || '').toLowerCase().trim();
    if (['superadmin', 'admin', 'clients', 'ejecutivo_client'].indexOf(r) >= 0) return null;
    return '/';
  }
  function redirectHoy(path) {
    var p = path.split('?')[0];
    var first = middlewareRedirectHoy(rawRole, p) || pageRedirectHoy(rawRole, p);
    if (!first) return null;
    var second = middlewareRedirectHoy(rawRole, first) || pageRedirectHoy(rawRole, first);
    if (second === p) return 'bucle ' + p + ' → ' + first + ' → ' + p;
    return 'redirige a ' + first;
  }

  /* ---------- Comparación Hoy vs Propuesta (para las marcas) ---------- */
  function flat(items) {
    var out = [];
    items.forEach(function (it) { if (it.children) it.children.forEach(function (c) { out.push(c); }); else if (it.path) out.push(it); });
    return out;
  }
  /* Como flat, pero las entradas de tarea (Métricas, Campañas) se expanden a las rutas por línea que cubren */
  function expandFlat(items) {
    var out = [];
    flat(items).forEach(function (it) { if (it.covers) out = out.concat(it.covers); else out.push(it); });
    return out;
  }
  /* Entrada de tarea: activa en cualquiera de las rutas por línea que cubre (incluye flujos y el detalle de campaña) */
  function isActiveItem(it) { return it.covers ? (it.covers.some(function (c) { return isActive(c.path); }) || (it.group === 'metricas' && routePath === '/metrics/todos')) : isActive(it.path); }
  /* Decisión Leo 2026-12-04: Atributos, Auditoría QA (con Simulador WABA y Consola Test) y Ajustes
     (con Administración) no son de uso constante: salen del menú lateral y viven en el menú de perfil del topbar. */
  var PROFILE_SECTIONS = [
    { name: 'Atributos', icon: 'database', ids: ['atributos-ventas', 'atributos-clientes'] },
    { name: 'Auditoría QA', icon: 'shield-alert', ids: ['qa-ventas', 'qa-clientes', 'simulador-waba', 'consola-crm'] },
    { name: 'Ajustes', icon: 'settings', ids: ['ajustes-ventas', 'ajustes-clientes', 'administracion'] }
  ];
  var PROFILE_IDS = PROFILE_SECTIONS.reduce(function (a, g) { return a.concat(g.ids); }, []);
  function isProfileItem(it) { return !!it && PROFILE_IDS.indexOf(it.id) >= 0; }
  function sidebarItems() {
    var out = [];
    menuItems().forEach(function (it) {
      if (it.children) {
        var ch = it.children.filter(function (c) { return !isProfileItem(c); });
        if (ch.length) out.push({ name: it.name, icon: it.icon, children: ch });
      } else if (!isProfileItem(it)) out.push(it);
    });
    return out;
  }
  function profileSections() {
    var all = flat(menuItems());
    return PROFILE_SECTIONS.map(function (g) {
      var items = g.ids.map(function (id) { return all.filter(function (it) { return it.id === id; })[0]; }).filter(Boolean);
      return { name: g.name, icon: g.icon, items: items };
    }).filter(function (g) { return g.items.length; });
  }
  var proposedFlat, hoyFlat, removed, roleChanged, chipChanged;
  function recompute() {
    proposedFlat = expandFlat(menuItems()).concat(footItems());
    hoyFlat = flat(menuItemsHoy(roleHoy, sectionHoy)).concat(footItemsHoy());
    var basePath = function (x) { return x.indexOf('?linea=') >= 0 ? x.split('?')[0] : x; };
    removed = hoyFlat.filter(function (h) { return !proposedFlat.some(function (p) { return p.path === h.path || basePath(p.path) === h.path; }); })
      .map(function (h) { return { name: h.name, path: h.path, hoy: redirectHoy(h.path) }; });
    roleChanged = mode === 'personas' ? true : roleLabel(role) !== roleLabel(roleHoy);
    chipChanged = role !== 'superadmin' && section !== sectionHoy;
  }
  function markFor(item) {
    if (item.covers) { /* entrada de tarea (2026-12-04) */
      var prevs = hoyFlat.filter(function (h) { return item.groupPaths.indexOf(h.path) >= 0; });
      if (!prevs.length) return { kind: 'Nuevo', why: 'Hoy este rol no tiene esta entrada en el menú.' };
      if (prevs.length === 1 && prevs[0].name === item.name && prevs[0].path === item.path) return null;
      return { kind: 'Cambia', why: 'Hoy: ' + prevs.map(function (h) { return '"' + h.name + '"'; }).join(', ') + '. Propuesta (Leo 2026-12-04): una sola entrada; ' +
        (item.group === 'campanas' ? 'la línea de negocio y Flujos se eligen' : 'la línea de negocio se elige') + ' dentro de la pantalla.' };
    }
    var prev = hoyFlat.filter(function (h) { return h.path === item.path; })[0];
    if (!prev && item.path.indexOf('?linea=') >= 0) { /* Leo 2026-12-06 */
      var pb = hoyFlat.filter(function (h) { return h.path === item.path.split('?')[0]; })[0];
      if (pb) return { kind: 'Cambia', why: 'Hoy es una sola entrada, "' + pb.name + '", para SAC y Ampliaciones. Propuesta: una vista por equipo.' };
    }
    if (!prev) return { kind: 'Nuevo', why: mode === 'personas' ? 'Hoy su rol equivalente (' + rawRole + ') no tiene esta entrada en el menú.' : 'Hoy este rol no tiene esta entrada en el menú.' };
    if (prev.name !== item.name) return { kind: 'Cambia', why: 'Hoy se llama "' + prev.name + '".' };
    return null;
  }
  function markForProfile(item) {
    var m = markFor(item);
    if (m && m.kind === 'Nuevo') return m;
    return { kind: 'Cambia', why: 'Hoy está en el menú lateral' + (m ? ' y se llama "' + hoyFlat.filter(function (h) { return h.path === item.path; })[0].name + '"' : '') + '; pasa al menú de perfil (uso ocasional).' };
  }
  recompute();

  /* activePageTitle (default.vue:245-271), por si la página no trae data-title */
  function activePageTitle() {
    var p = routePath || '';
    if (p === '/') return 'Métricas y Prospectos';
    if (p === '/clients/metrics') return 'Métricas de Clientes';
    if (p === '/clients/lead-validator') return 'Auditoría QA (Clientes)';
    if (p === '/clients') return 'Atributos de Clientes';
    if (p.indexOf('/clients/campaigns') === 0) return 'Campañas de Clientes';
    if (p.indexOf('/clients/flows') === 0) return 'Flujos de Campaña (Journeys)';
    if (p.indexOf('/clients/messages') === 0) return 'Conversaciones de Clientes';
    if (p.indexOf('/clients/') === 0) return 'Ficha de Cliente Formalizado';
    if (p.indexOf('/prospects/flows') === 0) return 'Flujos de Campaña de Prospectos';
    if (p.indexOf('/messages') === 0) return 'Conversaciones de Prospectos';
    if (p.indexOf('/campaigns') === 0) return 'Campañas Comerciales';
    if (p.indexOf('/voice') === 0) return 'Llamadas de Voz';
    if (p.indexOf('/lead-validator') === 0) return 'Auditoría QA (Leads)';
    if (p.indexOf('/test/waba') === 0) return 'Simulador WhatsApp (WABA)';
    if (p.indexOf('/test/crm') === 0) return 'Consola Test';
    if (p.indexOf('/attributes') === 0) return 'Atributos de Leads';
    if (p.indexOf('/admin/users') === 0) return 'Gestión de Usuarios y Roles';
    if (p.indexOf('/automations') === 0) return 'Automatizaciones'; /* default.vue de develop:261 */
    if (p.indexOf('/settings') === 0) {
      if (routeQuery.section === 'clients' || section === 'clients') return 'Configuración de Clientes';
      return 'Configuración de Prospectos';
    }
    return 'Moni Executive Portal';
  }

  /* ---------- Utilidades ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function icon(name, cls) { return '<svg class="mm-icon' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"/></svg>'; }
  function hrefFor(path) { return PATH_TO_FILE[path] || '#'; }
  function initials(name) { return String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join(''); }
  function slug(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-'); }

  /* Marca de la propuesta: pastilla en el menú expandido, punto en el contraído */
  function markHtml(m, compact) {
    if (!marksOn || !m) return '';
    var cls = 'mm-pp-mark mm-pp-mark--' + (m.kind === 'Nuevo' ? 'new' : 'chg') + (compact ? ' mm-pp-mark--dot' : '');
    return '<span class="' + cls + '" title="Propuesta: ' + esc(m.why) + '">' +
      (compact ? '<span class="mm-pp-sr">' + m.kind + '</span>' : m.kind) + '</span>';
  }

  /* Iconos del shell que no están en iconos.svg */
  var EXTRA_ICONS =
    '<symbol id="i-message-square-code" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="m10 8l-3 3l3 3m4 0l3-3l-3-3"/></g></symbol>' +
    '<symbol id="i-terminal" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19h8M4 17l6-6l-6-6"/></symbol>' +
    '<symbol id="i-check-circle" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11l3 3L22 4"/></g></symbol>';
  var MM_MARK =
    '<path fill="currentColor" d="M19.3635 18.1825C19.3638 17.5345 19.1942 16.8979 18.8717 16.3367C18.5493 15.7755 18.0853 15.3094 17.5265 14.9854L5.51091 8.01938C4.83642 7.62941 4.03544 7.52402 3.28367 7.72634C2.53191 7.92866 1.89074 8.42216 1.50081 9.0986C1.11218 9.77554 1.00668 10.5796 1.20744 11.3345C1.40819 12.0894 1.89882 12.7336 2.57176 13.1258L10.5552 17.7527L0.0312285 23.8553L0 23.9826L2.84914 28.936L2.96855 28.9692L13.4907 22.8683V32.122C13.4907 32.9048 13.8004 33.6556 14.3516 34.2091C14.9028 34.7627 15.6504 35.0737 16.4299 35.0737C17.2094 35.0737 17.957 34.7627 18.5082 34.2091C19.0594 33.6556 19.369 32.9048 19.369 32.122L19.3635 18.1825Z"/>' +
    '<path fill="currentColor" d="M21.2004 14.9855C21.5903 15.6625 22.2318 16.1563 22.984 16.3587C23.7362 16.561 24.5377 16.4553 25.2123 16.0647L32.8211 11.6519C32.8468 11.6372 32.8707 11.6187 32.8945 11.604L29.9646 6.50488L29.8856 6.54547L22.275 10.9564C21.601 11.348 21.1092 11.9923 20.9077 12.7477C20.7062 13.5031 20.8115 14.308 21.2004 14.9855Z"/>' +
    '<path fill="currentColor" d="M16.4261 11.2533C17.2056 11.2533 17.9532 10.9423 18.5044 10.3888C19.0556 9.83522 19.3652 9.08444 19.3652 8.3016V0.442664C19.3652 0.413147 19.3652 0.385474 19.3652 0.355957H13.4961C13.4961 0.385474 13.4961 0.413147 13.4961 0.442664V8.3016C13.4961 9.08285 13.8045 9.83223 14.3537 10.3855C14.9029 10.9388 15.6481 11.2509 16.4261 11.2533Z"/>' +
    '<path fill="currentColor" d="M29.965 29.0006L32.895 23.9015L32.8215 23.8554L26.0247 19.9148C25.6902 19.7012 25.3161 19.5578 24.925 19.4932C24.5338 19.4286 24.1337 19.4441 23.7487 19.5389C23.3637 19.6336 23.0017 19.8055 22.6846 20.0444C22.3674 20.2832 22.1017 20.584 21.9033 20.9286C21.7049 21.2733 21.578 21.6547 21.5302 22.0499C21.4824 22.4451 21.5147 22.8459 21.6252 23.2282C21.7356 23.6106 21.9219 23.9665 22.1729 24.2746C22.4239 24.5828 22.7343 24.8368 23.0856 25.0213L29.8824 28.9618C29.9118 28.9766 29.943 28.9858 29.965 29.0006Z"/>';

  /* useAppVersion.ts (sha != 'local') */
  var VERSION = { version: '1.8.7', sha: '10530e8', buildDate: '03/12/2026 10:00', branch: 'main', env: 'production' };
  var displayVersion = 'v' + VERSION.version + ' · ' + VERSION.sha;
  var fullTooltip = ['Moni Portal v' + VERSION.version, 'Build ' + VERSION.sha, VERSION.buildDate + ' CST', VERSION.branch, '(' + VERSION.env + ')'].join(' • ');

  /* ---------- CSS propio del prototipo ---------- */
  var CSS =
    '.mm-proto-app{display:flex;height:100vh;width:100%;overflow:hidden;background:var(--app-bg);font-family:var(--font-sans)}' +
    '.dark .mm-proto-app{background:var(--app-bg-dark-gradient)}' +
    '#mm-shell-main{flex:1;display:flex;flex-direction:column;min-width:0;overflow:hidden}' +
    '.mm-sidebar--collapsed .mm-nav__group-trigger{justify-content:center}' +
    '.mm-sidebar--collapsed .mm-nav__link{justify-content:flex-start}' +
    '.mm-sidebar--collapsed .mm-profile{justify-content:center}' +
    '.mm-proto-usermenu{position:absolute;right:0;top:calc(100% + 8px);width:16rem;z-index:70}' +
    '#mm-shell-topbar{position:relative;z-index:60}' + /* el menú del avatar queda sobre el contenido (tarjetas con z-10) */
    /* Menú de usuario (Leo 2026-12-04): disparador botón sin estilo nativo + encabezado y versión */
    'button.mm-user{background:none;border:0;padding:0;font:inherit;color:inherit;border-radius:var(--radius-md,.375rem)}' +
    '.mm-pp-um-chev{width:.875rem;height:.875rem;color:var(--ui-text-dimmed)}' +
    '.mm-user[aria-expanded="true"] .mm-pp-um-chev{transform:rotate(180deg)}' +
    '.mm-pp-um-head{display:flex;align-items:center;gap:.625rem;padding:.375rem .5rem}' +
    '.mm-pp-um-head .mm-profile__avatar{flex-shrink:0}' +
    '.mm-pp-um-name{font-size:12px;font-weight:700;color:var(--ui-text-highlighted)}' +
    '.mm-pp-um-mail{font-size:11px;color:var(--ui-text-muted)}' +
    '.mm-pp-um-role{font-size:10px;font-weight:600;color:var(--ui-text-dimmed);margin-top:2px;display:flex;align-items:center;gap:4px}' +
    '.mm-pp-um-version{padding:.25rem 0}' +
    '.mm-pp-um-sec{font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--ui-text-dimmed);padding:.375rem .5rem .125rem}' +
    '.mm-proto-usermenu{max-height:calc(100vh - 5rem);overflow-y:auto}' +
    '.mm-proto-usermenu .mm-menu__item[aria-current="page"]{background:var(--ui-bg-elevated);font-weight:600}' +
    'a.mm-menu__item,button.mm-menu__item{text-decoration:none;cursor:pointer;background:none;border:0;font:inherit}' +
    '.mm-menu__item[aria-current="page"]{color:var(--ui-primary)}' +
    '.mm-menu__item:focus-visible{outline:2px solid var(--ui-primary);outline-offset:-2px}' +
    '.mm-menu__item .mm-pp-mark{margin-left:auto}' +
    /* PROPUESTA · accesibilidad estructural: foco visible solo con teclado (no cambia el estilo en reposo ni en hover) */
    '.mm-nav__link:focus-visible,.mm-nav__subitem:focus-visible,.mm-nav__group-trigger:focus-visible,.mm-logout:focus-visible,' +
      '.mm-topbar__toggle:focus-visible,.mm-user:focus-visible,[data-proto-theme]:focus-visible{outline:2px solid var(--ui-primary);outline-offset:2px}' +
    '.mm-pp-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}' +
    /* PROPUESTA · marcas "Nuevo"/"Cambia" (anotación del prototipo, ámbar punteado como el selector; no existen en prod) */
    '.mm-nav__link,.mm-nav__subitem,.mm-nav__group-trigger{position:relative}' +
    '.mm-pp-mark{margin-left:auto;flex-shrink:0;padding:0 6px;border-radius:999px;border:1px dashed var(--ent-primavera);background:var(--ent-primavera-dim);color:var(--ent-primavera-text);' +
      'font:700 9px/14px var(--font-sans);letter-spacing:.04em;text-transform:uppercase}' +
    '.mm-pp-mark--new{border-style:solid}' +
    '.dark .mm-pp-mark{background:var(--ent-primavera-dim);color:var(--ent-primavera-text)}' +
    '.mm-pp-mark--dot{position:absolute;top:6px;right:6px;width:8px;height:8px;padding:0;margin:0;border-radius:50%;background:var(--ent-primavera);border:0}' +
    '.mm-space-chip .mm-pp-mark,.mm-profile__role .mm-pp-mark{margin-left:6px}' +
    '.mm-pp-removed{margin-top:.5rem;padding:.5rem .625rem;border-radius:.625rem;border:1px dashed var(--ent-primavera);background:var(--ent-primavera-dim);color:var(--ent-primavera-text);' +
      'font:500 11px/1.45 var(--font-sans)}' +
    '.dark .mm-pp-removed{background:var(--ent-primavera-dim);color:var(--ent-primavera-line)}' +
    '.mm-pp-removed b{display:block;font-weight:700;margin-bottom:2px}' +
    '.mm-pp-removed ul{margin:0;padding-left:1rem;list-style:disc}' +
    /* Selector flotante (no es parte de prod) */
    '.mm-proto-switch{position:fixed;right:12px;bottom:12px;z-index:9999;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:10px;' +
      'background:var(--mm-carbon-1);color:var(--mm-fog);font:600 11px/1.2 var(--font-sans);box-shadow:var(--shadow-md-dark);border:2px dashed var(--mm-amber-lift)}' +
    '.mm-proto-switch b{color:var(--mm-amber-lift);text-transform:uppercase;letter-spacing:.06em;font-size:10px}' +
    '.mm-proto-switch select,.mm-proto-switch button{font:inherit;color:var(--mm-ink);background:var(--mm-fog);border-radius:var(--r-xs);padding:3px 6px;border:0;cursor:pointer}' +
    '.mm-proto-switch a{color:var(--mm-fog);text-decoration:underline;font-weight:500}' +
    '.mm-proto-switch :focus-visible{outline:2px solid var(--mm-amber-lift);outline-offset:2px}' +
    '.mm-pp-seg{display:inline-flex;border-radius:var(--r-xs);overflow:hidden;background:var(--mm-carbon-line-strong)}' +
    '.mm-proto-switch .mm-pp-seg button{border-radius:0;background:transparent;color:var(--mm-fog);padding:3px 8px}' +
    '.mm-proto-switch .mm-pp-seg button[aria-pressed="true"]{background:var(--mm-amber-lift);color:var(--mm-ink)}' +
    '.mm-proto-redirect{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:9998;max-width:560px;padding:8px 12px;border-radius:10px;' +
      'background:var(--ent-primavera-dim);color:var(--ent-primavera-text);border:2px dashed var(--ent-primavera);font:500 12px/1.4 var(--font-sans);box-shadow:var(--ent-shadow-md)}' +
    '.mm-proto-redirect a{color:var(--ent-primavera-text);font-weight:700}' +
    '.mm-proto-loader{position:absolute;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:color-mix(in oklab,var(--ent-canvas) 60%,transparent);backdrop-filter:blur(12px)}' +
    '.dark .mm-proto-loader{background:color-mix(in oklab,#030712 60%,transparent)}' +
    /* Decisión Leo 2026-12-04: segmento de línea y pestañas Campañas | Flujos (mm-tabs de prod) */
    '.mm-pp-linebar{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;width:100%;max-width:var(--ui-container,80rem);margin:0 auto 1rem;padding:0 1rem}' +
    '@media (min-width:640px){.mm-pp-linebar{padding:0 1.5rem}}' +
    '@media (min-width:1024px){.mm-pp-linebar{padding:0 2rem}}' +
    '.mm-pp-linebar a.mm-tab{text-decoration:none}' +
    '.mm-pp-linebar .mm-tab .mm-icon{width:.875rem;height:.875rem}' +
    '.mm-pp-linebar .mm-tab:focus-visible{outline:2px solid var(--ui-primary);outline-offset:2px}' +
    '.mm-pp-linebar .mm-pp-mark{margin-left:0}' +
    '.mm-pp-linebar__actions{margin-left:auto}' +
    /* Leo 2026-12-06: Métricas, Campañas (y Flujos) y Automatizaciones arrancan a la altura del botón de colapsar y usan todo el ancho */
    'body.mm-pp-full .mm-pp-linebar{max-width:none;margin-left:0;margin-right:0;padding-left:0;padding-right:0}' +
    'body.mm-pp-full #mm-shell-content > .mx-auto,body.mm-pp-full #mm-shell-content > [data-variante] > .mx-auto,body.mm-pp-full #mm-shell-content > .aj-container,body.mm-pp-full #mm-shell-content > .rp,body.mm-pp-full #mm-shell-content > .adm-page{max-width:none!important;margin-left:0!important;margin-right:0!important;padding-left:0!important;padding-right:0!important}' +
    '.mm-pp-off{display:none!important}' +
    '[data-proto-flowtab] .mm-pp-mark,[data-proto-flowstrip] .mm-pp-mark{margin-left:.25rem}' +
    '.dark .mm-nav__link.is-active .mm-pp-mark,.dark .mm-nav__subitem.is-active .mm-pp-mark{background:var(--ent-primavera-dim);color:var(--ent-primavera-text)}' + /* legible sobre el activo verde claro */
    '[hidden]{display:none!important}';

  /* ---------- Tema ---------- */
  function applyTheme(t) {
    document.documentElement.classList.toggle('dark', t === 'dark');
    document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light'); /* tokens ent-* de mm-design-tokens */
    document.documentElement.style.colorScheme = t === 'dark' ? 'dark' : 'light';
  }
  /* Sin elección guardada: sigue al sistema (macOS cambia claro/oscuro por horario) o al visor que ya puso data-theme.
     El script del <head> ya aplicó el tema antes de pintar; aquí solo se confirma. */
  function defaultTheme() {
    var a = document.documentElement.getAttribute('data-theme');
    if (a === 'dark' || a === 'light') return a;
    return (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  var savedTheme = lsGet(LS_THEME, null);
  applyTheme(savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : defaultTheme());
  /* Un solo tema: si alguien externo (el visor del artifact) cambia data-theme, html.dark lo sigue; nunca mezcla tokens claros y oscuros */
  try {
    new MutationObserver(function () {
      var a = document.documentElement.getAttribute('data-theme');
      if ((a === 'dark') !== document.documentElement.classList.contains('dark') && (a === 'dark' || a === 'light')) {
        applyTheme(a);
        document.dispatchEvent(new CustomEvent('mmproto:theme', { detail: { theme: a } }));
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch (e) {}

  /* ---------- Render ---------- */
  var collapsed = ssGet(SS_COLLAPSED, '0') === '1';
  var openSubmenu = null;
  function syncOpenSubmenu() {
    var items = sidebarItems();
    for (var i = 0; i < items.length; i++) {
      if (items[i].children && items[i].children.some(function (c) { return isActive(c.path); })) { openSubmenu = items[i].name; return; }
    }
  }
  syncOpenSubmenu();

  function renderSidebar() {
    var el = document.getElementById('mm-shell-sidebar');
    if (!el) return;
    el.className = 'mm-sidebar' + (collapsed ? ' mm-sidebar--collapsed' : '');
    var h = '<div><div class="mm-sidebar__brand"><div class="mm-sidebar__brand-row">';
    if (!collapsed) {
      h += '<img class="mm-sidebar__logo mm-sidebar__logo--light" src="assets/img/logo-dark.svg" alt="MultiMoney Logo">' +
           '<img class="mm-sidebar__logo mm-sidebar__logo--dark" src="assets/img/logo.svg" alt="MultiMoney Logo">' +
           '<div class="mm-sidebar__brand-sep"></div><span class="mm-sidebar__country">México</span>';
    } else {
      h += '<svg class="mm-sidebar__mark" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="MultiMoney">' + MM_MARK + '</svg>';
    }
    h += '</div></div><nav class="mm-nav" aria-label="Menú principal">';
    sidebarItems().forEach(function (item) {
      if (item.children && item.children.length) {
        var anyActive = item.children.some(function (c) { return isActive(c.path); });
        var open = openSubmenu === item.name || alwaysOpen(item.name);
        var expanded = open && !collapsed;
        var gid = 'mm-nav-grp-' + slug(item.name);
        var groupMarked = item.children.some(function (c) { return markFor(c); });
        h += '<div class="mm-nav__group' + (open ? ' is-open' : '') + '">' +
          '<button type="button" id="' + gid + '-btn" class="mm-nav__group-trigger' + (anyActive ? ' is-active' : '') + '" data-proto-submenu="' + esc(item.name) + '"' +
          ' aria-expanded="' + (expanded ? 'true' : 'false') + '"' + (collapsed ? '' : ' aria-controls="' + gid + '"') +
          (collapsed ? ' aria-label="' + esc(item.name) + '" title="' + esc(item.name) + '"' : '') + '>' +
          '<span class="mm-nav__group-main">' + icon(item.icon, 'mm-nav__group-icon') +
          (collapsed ? '' : '<span class="mm-nav__group-label">' + esc(item.name) + '</span>') + '</span>' +
          (collapsed && groupMarked ? markHtml({ kind: 'Cambia', why: 'Este grupo cambia para este rol.' }, true) : '') +
          (collapsed ? '' : icon('chevron-down', 'mm-nav__group-chevron')) + '</button>';
        if (open && !collapsed) {
          h += '<div class="mm-nav__sub" id="' + gid + '" role="group" aria-labelledby="' + gid + '-btn">';
          item.children.forEach(function (sub) {
            var act = isActive(sub.path);
            h += '<a class="mm-nav__subitem' + (act ? ' is-active' : '') + '" href="' + hrefFor(sub.path) + '"' + (act ? ' aria-current="page"' : '') + '>' +
              icon(sub.icon || 'circle') + '<span class="mm-truncate">' + esc(sub.name) + '</span>' + markHtml(markFor(sub), false) + '</a>';
          });
          h += '</div>';
        }
        h += '</div>';
      } else if (item.path) {
        var a = isActiveItem(item);
        h += '<a class="mm-nav__link' + (a ? ' is-active' : '') + '" href="' + hrefFor(item.path) + '"' + (a ? ' aria-current="page"' : '') +
          (collapsed ? ' aria-label="' + esc(item.name) + '" title="' + esc(item.name) + '"' : '') + '>' +
          icon(item.icon) + (collapsed ? '' : '<span class="mm-truncate">' + esc(item.name) + '</span>') + markHtml(markFor(item), collapsed) + '</a>';
      }
    });
    if (marksOn && removed.length && !collapsed) {
      h += '<div class="mm-pp-removed" role="note"><b>Propuesta: deja de ver</b><ul>' +
        removed.map(function (r) { return '<li>' + esc(r.name) + ' <code>' + esc(r.path) + '</code>' + (r.hoy ? ' (hoy ' + esc(r.hoy) + ')' : '') + '</li>'; }).join('') +
        '</ul></div>';
    }
    h += '</nav></div>';
    /* Decisión Leo 2026-12-04: el pie (Mi cuenta, Usuarios & Roles, perfil, Cerrar sesión, versión) vive en el menú de usuario del topbar */
    el.innerHTML = h;
  }

  /* ---------- Menú de usuario del topbar (decisión Leo 2026-12-04) ----------
     Reúne lo que en prod está en el pie del menú lateral y el botón de tema:
     encabezado (avatar, nombre, correo, rol o perfil y equipos) · Mi cuenta · accesos de
     administración · Tema · Cerrar sesión · versión de Moni Portal. Estilo mm-menu de prod. */
  function userAdminItems() {
    if (mode === 'personas') return []; /* Administración llega por la sección Ajustes del menú de perfil */
    return allowed('usuarios', role) ? [{ name: 'Usuarios & Roles', href: 'p-usr.html', icon: 'shield-check', path: '/admin/users' }] : [];
  }
  function userMenuHtml() {
    var isDark = document.documentElement.classList.contains('dark');
    var name = roleInfo.name || 'Asesor MultiMoney';
    var pLabel = persona ? persona.perfilNombre : roleLabel(role);
    var pTeams = persona ? (persona.equipos.length ? persona.equipos.map(equipoNombre).join(', ') : 'Sin equipo') : '';
    var pBadge = persona ? persona.perfil : roleBadge(role);
    var why = 'Hoy estas opciones están en el pie del menú lateral (Mi cuenta no existe, Usuarios & Roles, perfil, Cerrar Sesión y versión) y el tema es un botón aparte en el topbar. Atributos, Auditoría QA y Ajustes hoy están en el menú lateral.';
    var item = function (inner, attrs, tag) { tag = tag || 'button'; return '<' + tag + ' class="mm-menu__item" role="menuitem" tabindex="-1" ' + (tag === 'button' ? 'type="button" ' : '') + attrs + '>' + inner + '</' + tag + '>'; };
    var h = '<div style="position:relative">' +
      '<button type="button" class="mm-user" data-proto-usermenu aria-haspopup="menu" aria-expanded="false" aria-controls="mm-proto-usermenu"' +
      ' aria-label="Menú de usuario: ' + esc(name) + '"><span class="mm-avatar mm-avatar--sm" aria-hidden="true">' + esc(initials(name)) + '</span>' +
      '<span class="mm-user__name">' + esc(name.split(' ')[0] || 'Mi Perfil') + '</span>' + icon('chevron-down', 'mm-pp-um-chev') +
      markHtml({ kind: 'Cambia', why: why }, false) + '</button>' +
      '<div class="mm-menu mm-proto-usermenu" id="mm-proto-usermenu" role="menu" aria-label="Menú de usuario" hidden>' +
      '<div class="mm-menu__group" role="none"><div class="mm-pp-um-head" role="none">' +
        '<span class="mm-profile__avatar" aria-hidden="true">' + esc(pBadge) + '</span><div style="min-width:0">' +
        '<p class="mm-pp-um-name mm-truncate">' + esc(name) + '</p>' +
        '<p class="mm-pp-um-mail mm-truncate">' + esc(roleInfo.email || '') + '</p>' +
        '<p class="mm-pp-um-role mm-truncate">' + esc(pLabel) + (pTeams ? ' · ' + esc(pTeams) : '') +
        (roleChanged ? markHtml({ kind: 'Cambia', why: 'Hoy ' + (persona ? 'su rol equivalente (' + rawRole + ')' : 'este rol') + ' se muestra como "' + roleLabel(roleHoy) + '" (' + roleBadge(roleHoy) + ').' }, false) : '') + '</p>' +
      '</div></div></div>' +
      '<div class="mm-menu__group" role="none">' +
        item(icon('user') + '<span>Mi cuenta</span>' + (mode === 'roles' ? markHtml({ kind: 'Nuevo', why: 'Hoy no existe "Mi cuenta".' }, false) : ''), 'href="p-mi-cuenta.html"' + (isActive('/mi-cuenta') ? ' aria-current="page"' : ''), 'a') +
        userAdminItems().map(function (a) { return item(icon(a.icon) + '<span>' + esc(a.name) + '</span>', 'href="' + a.href + '"' + (isActive(a.path) ? ' aria-current="page"' : ''), 'a'); }).join('') +
      '</div>' +
      profileSections().map(function (g) {
        return '<div class="mm-menu__group" role="group" aria-label="' + esc(g.name) + '"><p class="mm-pp-um-sec" aria-hidden="true">' + esc(g.name) + '</p>' +
          g.items.map(function (it) {
            return item(icon(it.icon || 'circle') + '<span class="mm-truncate">' + esc(it.name) + '</span>' + markHtml(markForProfile(it), false),
              'href="' + hrefFor(it.path) + '"' + (isActive(it.path) ? ' aria-current="page"' : ''), 'a');
          }).join('') + '</div>';
      }).join('') +
      '<div class="mm-menu__group" role="none">' +
        item(icon(isDark ? 'moon' : 'sun') + '<span>' + (isDark ? 'Tema claro' : 'Tema oscuro') + '</span>', 'data-proto-theme aria-label="' + (isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro') + '"') +
      '</div>' +
      '<div class="mm-menu__group" role="none">' + item(icon('log-out') + '<span>Cerrar sesión</span>', 'data-proto-logout') + '</div>' +
      '<div class="mm-menu__group" role="none"><div class="mm-version mm-pp-um-version" title="' + esc(fullTooltip) + '"><div>Moni Portal • ' + esc(displayVersion) + '</div>' +
        '<div class="mm-version__build">Build ' + esc(VERSION.buildDate) + '</div></div></div>' +
      '</div></div>';
    return h;
  }

  function renderTopbar() {
    var el = document.getElementById('mm-shell-topbar');
    if (!el) return;
    el.className = 'mm-topbar';
    var title = body.getAttribute('data-title') || activePageTitle();
    if (screenId === 'p-bandeja-c') title = clientView() === 'ampliaciones' ? 'Ampliaciones' : 'Atención a clientes'; /* Leo 2026-12-06 */
    if (screenId === 'p-camp-v' || screenId === 'p-camp-c' || screenId === 'p-flujos') title = 'Campañas';
    if (screenId === 'p-met-v' || screenId === 'p-met-c' || screenId === 'p-met-todos') title = 'Métricas'; /* Leo 2026-12-06: el equipo lo dice el segmento */
    var isDark = document.documentElement.classList.contains('dark');
    var h = '<div class="mm-topbar__left">' +
      '<button type="button" class="mm-topbar__toggle" data-proto-collapse aria-controls="mm-shell-sidebar" aria-expanded="' + (collapsed ? 'false' : 'true') + '"' +
      ' aria-label="' + (collapsed ? 'Expandir menú lateral' : 'Contraer menú lateral') + '">' + icon(collapsed ? 'panel-left-open' : 'panel-left-close') + '</button>';
    if (role !== 'superadmin') {
      h += '<div class="mm-space-chip' + (section === 'clients' ? ' mm-space-chip--clients' : '') + '">' +
        icon(section === 'clients' ? 'briefcase' : 'users') + '<span>' + (section === 'clients' ? 'Espacio: Clientes' : 'Espacio: Prospectos') + '</span>' +
        (chipChanged ? markHtml({ kind: 'Cambia', why: 'Hoy en esta pantalla este rol ve "' + (sectionHoy === 'clients' ? 'Espacio: Clientes' : 'Espacio: Prospectos') + '".' }, false) : '') +
        '</div>';
    }
    h += '<div class="mm-topbar__sep"></div><h1 class="mm-topbar__title">' + esc(title) + '</h1></div>' +
      '<div class="mm-topbar__right">' + userMenuHtml() + '</div>';
    el.innerHTML = h;
  }

  function setupContent() {
    var main = document.getElementById('mm-shell-main');
    if (main) main.classList.add('mm-main');
    var c = document.getElementById('mm-shell-content');
    if (!c) return;
    /* isChatRoute (default.vue:273) */
    var isChat = !!routePath && (routePath.indexOf('/messages') === 0 || routePath.indexOf('/clients/messages') === 0);
    c.classList.add('mm-content');
    if (isChat) c.classList.add('mm-content--chat');
  }

  /* ---------- Segmento de línea y pestañas Campañas | Flujos (decisión Leo 2026-12-04) ----------
     Se pinta al inicio de #mm-shell-content según data-screen. Navega entre las páginas
     existentes (no mezcla tableros). El segmento solo aparece con permiso en más de una línea;
     la pestaña Flujos, solo si la línea actual permite flujos. */
  function pageGroup() {
    if (screenId === 'p-met-v' || screenId === 'p-met-c' || screenId === 'p-met-todos') return 'metricas';
    if (screenId === 'p-automatizaciones') return 'auto';
    if (screenId === 'p-camp-v' || screenId === 'p-camp-c' || screenId === 'p-flujos') return 'campanas';
    return null;
  }
  function pageLine() {
    var p = routePath || '';
    if (p === '/metrics/todos') return 'todos';
    if (p === '/automations') return 'auto';
    if (p === '/' || p.indexOf('/campaigns') === 0 || p.indexOf('/prospects/flows') === 0) return 'ventas';
    if (p === '/clients/metrics' || p.indexOf('/clients/campaigns') === 0 || p.indexOf('/clients/flows') === 0) return 'clientes';
    return null;
  }
  function segTab(href, ic, label, on) {
    return '<a class="mm-tab mm-tab--neutral' + (on ? ' is-active' : '') + '" href="' + href + '"' + (on ? ' aria-current="page"' : '') + '>' +
      icon(ic) + '<span>' + esc(label) + '</span></a>';
  }
  /* DECISIÓN LEO 2026-12-06 · Campañas por equipo: Prospectos | Atención a clientes | Ampliaciones.
     Las campañas de clientes se separan por línea con ?linea=sac|ampliaciones (misma pantalla).
     Hoy client_campaigns / client flows no tienen línea de negocio: en el prototipo se clasifica por
     nombre (Renovación/Ampliación → Ampliaciones). En prod hace falta business_line (aditivo, ver notas). */
  var CAMP_LBL = { todos: 'Todos', ventas: 'Prospectos', sac: 'Atención a clientes', ampliaciones: 'Ampliaciones' };
  var CAMP_IC = { todos: 'layers', ventas: 'users', sac: 'headset', ampliaciones: 'trending-up' };
  var CAMP_TABS = {
    ventas: [['campaigns_live', 'radio', 'Listado (Activas & Historial)'], ['manual', 'file-spreadsheet', 'Cola por importación (CSV)'], ['history', 'history', 'Historial de Llamadas']],
    clientes: [['campaigns_live', 'radio', 'Listado'], ['hubspot_queue', 'database', 'Cola HubSpot'], ['csv_queue', 'file-spreadsheet', 'Historial de Archivos (CSV)'], ['call_history', 'history', 'Historial de Llamadas']]
  };
  function withQ(href, q) {
    var parts = []; for (var k in q) if (q[k]) parts.push(k + '=' + encodeURIComponent(q[k]));
    return parts.length ? href + (href.indexOf('?') >= 0 ? '&' : '?') + parts.join('&') : href;
  }
  function campOpts(g) {
    g = g || 'campanas';
    var ls = lineas(g), out = [], perm = g === 'metricas' ? 'PERM-20' : 'PERM-21';
    if (ls.indexOf('ventas') >= 0) out.push('ventas');
    if (ls.indexOf('clientes') >= 0) {
      var s = true, a = true;
      if (mode === 'personas' && persona && can(perm) !== 'T') {
        var eq = persona.equipos || [];
        s = eq.indexOf('sac') >= 0; a = eq.indexOf('ampliaciones') >= 0;
        if (!s && !a) { s = true; a = true; }
      }
      if (s) out.push('sac');
      if (a) out.push('ampliaciones');
    }
    return out;
  }
  /* "Todos" solo para superadministrador (Leo 2026-12-06): roles = superadmin; personas = perfil SA */
  function isSA() { return mode === 'personas' ? !!persona && persona.perfil === 'SA' : role === 'superadmin'; }
  /* Automatizaciones: equipos visibles. Roles: leads → Prospectos; clients → SAC y Ampliaciones; superadmin → Todos + los tres.
     Personas: rol de hoy normalizado + equipos (como la bandeja). */
  function autoOpts() {
    if (isSA()) return ['todos', 'ventas', 'sac', 'ampliaciones'];
    var r = mode === 'personas' && persona ? normalizeRole(persona.rolHoy) : role, out = [];
    if (!allowed('automatizaciones-ia', r)) return out;
    if (r === 'leads') out.push('ventas');
    if (r === 'clients') {
      var eq = mode === 'personas' && persona ? (persona.equipos || []) : [], s = !eq.length || eq.indexOf('sac') >= 0, a = !eq.length || eq.indexOf('ampliaciones') >= 0;
      if (s) out.push('sac'); if (a) out.push('ampliaciones');
    }
    return out;
  }
  /* Si la URL pide un equipo que la persona no tiene, se usa su primer equipo de clientes */
  function coerceKey(key, opts) {
    if (!opts.length || opts.indexOf(key) >= 0 || key === 'ventas' || key === 'todos') return key;
    var cl = opts.filter(function (k) { return k === 'sac' || k === 'ampliaciones'; });
    return cl[0] || key;
  }
  function campLineOf(text) { return /renovaci|ampliaci|cartera/i.test(text || '') ? 'ampliaciones' : 'sac'; }
  function campHref(key, flows, tab) {
    var line = key === 'ventas' ? 'ventas' : 'clientes';
    var base = flows ? LINE_PATHS.flujos[line] : LINE_PATHS.campanas[line];
    return withQ(hrefFor(base), { linea: key === 'ventas' ? '' : key, tab: tab || '' });
  }
  /* Filtra tarjetas de campañas/flujos de clientes por línea (prototipo: clasificación por nombre) */
  function filterClientCards(cur) {
    var cards = [];
    if (screenId === 'p-camp-c') {
      cards = Array.prototype.slice.call(document.querySelectorAll('[data-camp]'));
      Array.prototype.forEach.call(document.querySelectorAll('[data-detail]'), function (b) {
        var card = b.closest('.rounded-2xl'); if (card && cards.indexOf(card) < 0) cards.push(card);
      });
    } else if (screenId === 'p-flujos') {
      cards = Array.prototype.slice.call(document.querySelectorAll('[data-variante="clients"] [data-flow-card]'));
    }
    cards.forEach(function (el) {
      var h = el.querySelector('h3, h4'); var l = campLineOf(h ? h.textContent : el.textContent);
      el.setAttribute('data-pp-linea', l);
      el.classList.toggle('mm-pp-off', l !== cur);
    });
  }
  /* Flujos como pestaña interna de Campañas (junto a Listado / Colas / Historial) */
  var TAB_BASE = 'pb-3 text-sm font-semibold relative transition-colors focus:outline-none flex items-center gap-2 cursor-pointer no-underline';
  var TAB_OFF = ' text-slate-400 hover:text-slate-600 dark:hover:text-slate-200';
  var TAB_ON = ' text-brand-cta font-bold';
  var TAB_LINE = '<span class="absolute bottom-0 left-0 right-0 h-0.5 bg-[#005a2b] dark:bg-brand-cta rounded-full"></span>';
  var FLOW_WHY = 'Propuesta (Leo 2026-12-06): Flujos deja de ser entrada de menú y pestaña superior; es una pestaña más de Campañas. Un flujo es la secuencia reutilizable (plantilla); una campaña es su ejecución sobre una lista.';
  function renderFlowTab(key, flows) {
    var line = key === 'ventas' ? 'ventas' : 'clientes';
    Array.prototype.forEach.call(document.querySelectorAll('[data-proto-flowtab],[data-proto-flowstrip]'), function (n) { n.parentNode.removeChild(n); });
    if (!flujosEn(line)) return;
    if (!flows) {
      var tl = document.querySelector('#mm-shell-content [role="tablist"]');
      if (tl) tl.insertAdjacentHTML('beforeend', '<a data-proto-flowtab class="' + TAB_BASE + TAB_OFF + '" href="' + campHref(key, true) + '">' +
        icon('workflow', 'w-4 h-4') + 'Flujos' + markHtml({ kind: 'Nuevo', why: FLOW_WHY }, false) + '</a>');
      return;
    }
    var host = document.querySelector('[data-variante="' + (line === 'ventas' ? 'leads' : 'clients') + '"] .space-y-6.animate-fadeIn');
    if (!host) return;
    var h = '<div data-proto-flowstrip class="border-b border-slate-200/60 dark:border-zinc-800/80 flex gap-8" role="navigation" aria-label="Pestañas de Campañas">' +
      CAMP_TABS[line].map(function (t) {
        return '<a class="' + TAB_BASE + TAB_OFF + '" href="' + campHref(key, false, t[0] === 'campaigns_live' ? '' : t[0]) + '">' + icon(t[1], 'w-4 h-4') + esc(t[2]) + '</a>';
      }).join('') +
      '<a class="' + TAB_BASE + TAB_ON + '" aria-current="page" href="' + campHref(key, true) + '">' + icon('workflow', 'w-4 h-4') + 'Flujos' + TAB_LINE + markHtml({ kind: 'Nuevo', why: FLOW_WHY }, false) + '</a></div>';
    host.insertAdjacentHTML('afterbegin', h);
  }
  /* Indicadores exclusivos del equipo elegido (Leo 2026-12-06). Datos ficticios por línea en la página:
     [data-pl-amp] = texto para Ampliaciones (el de SAC se guarda en data-pl-sac); MC_STATS_LINEAS y
     data-mc-voice-amp en Métricas. En prod: mismos endpoints filtrados por business_line. */
  var lineApplied = null;
  function applyLineData(key) {
    if (lineApplied === key) return; lineApplied = key;
    var amp = key === 'ampliaciones';
    Array.prototype.forEach.call(document.querySelectorAll('[data-pl-amp]'), function (el) {
      if (!el.hasAttribute('data-pl-sac')) el.setAttribute('data-pl-sac', el.textContent);
      var v = el.getAttribute(amp ? 'data-pl-amp' : 'data-pl-sac');
      el.textContent = v; if (el.hasAttribute('data-v')) el.setAttribute('data-v', v);
    });
    if (window.MC_STATS_LINEAS) {
      window.MC_STATS = window.MC_STATS_LINEAS[amp ? 'ampliaciones' : 'sac'];
      var mb = document.querySelector('[data-mc-main-period] button.shadow-xs') || document.querySelector('[data-mc-main-period] button[data-value="all"]');
      if (mb) mb.click();
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-mc-voice-amp]'), function (root) {
      if (!root.hasAttribute('data-mc-voice-sac')) root.setAttribute('data-mc-voice-sac', root.getAttribute('data-mc-voice'));
      root.setAttribute('data-mc-voice', root.getAttribute(amp ? 'data-mc-voice-amp' : 'data-mc-voice-sac'));
      var vb = root.querySelector('[data-mc-period] button.shadow-xs');
      if (vb) vb.click();
    });
  }
  var FULL_SCREENS = ['p-met-v', 'p-met-c', 'p-met-todos', 'p-camp-v', 'p-camp-c', 'p-flujos', 'p-automatizaciones'];
  /* Leo 2026-12-06: la misma alineación en todo el back office (salvo login, llamada del cliente e índice) */
  if (FULL_SCREENS.indexOf(screenId) >= 0 || ['p-login', 'p-login-google', 'p-call', 'index'].indexOf(screenId) < 0) body.classList.add('mm-pp-full');
  function renderSegment() {
    var c = document.getElementById('mm-shell-content');
    var old = document.querySelector('[data-proto-segment]');
    var g = pageGroup(), cur = pageLine(), html = '', parts = [], why = '';
    var flows = (routePath || '').indexOf('/flows') >= 0;
    /* Acciones de la página (Crear Campaña, Sincronizar): suben a la fila del segmento */
    var acts = document.querySelector('[data-proto-actions]');
    if (!acts && (screenId === 'p-camp-v' || screenId === 'p-camp-c')) {
      var btn = c && c.querySelector('[data-open="m-launch"], [data-open="cc-launch"][data-launch="default"]');
      acts = btn && btn.parentNode;
      if (acts) { acts.setAttribute('data-proto-actions', ''); acts.classList.add('mm-pp-linebar__actions'); }
    }
    if (acts && acts.parentNode) acts.parentNode.removeChild(acts);
    if (c && g === 'metricas' && cur) {
      var mkey = cur === 'todos' ? 'todos' : cur === 'ventas' ? 'ventas' : clientView(), mopts = (isSA() ? ['todos'] : []).concat(campOpts('metricas'));
      if (mopts.length > 1 && mopts.indexOf(mkey) >= 0) {
        parts.push('<nav class="mm-pp-linebar__nav" aria-label="Equipo"><div class="mm-tabs">' + mopts.map(function (k) {
          var to = k === 'todos' ? hrefFor('/metrics/todos') : withQ(hrefFor(LINE_PATHS.metricas[k === 'ventas' ? 'ventas' : 'clientes']), { linea: k === 'ventas' ? '' : k });
          return segTab(to, CAMP_IC[k], CAMP_LBL[k], k === mkey);
        }).join('') + '</div></nav>');
        why = 'Propuesta (Leo 2026-12-06): hoy Métricas Prospectos y Métricas Clientes son entradas de menú separadas. Aquí se elige el equipo (Prospectos, Atención a clientes, Ampliaciones), solo con permiso en más de uno. Cada equipo ve solo sus indicadores; Todos (resumen de los tres) solo lo ve el superadministrador.';
      }
      if (cur === 'clientes') applyLineData(coerceKey(mkey, mopts));
    }
    if (c && g === 'auto') {
      var aopts = autoOpts(), aq = qs.get('linea'), akey = aopts.indexOf(aq) >= 0 ? aq : aopts[0];
      if (aopts.length > 1) {
        parts.push('<nav class="mm-pp-linebar__nav" aria-label="Equipo"><div class="mm-tabs">' + aopts.map(function (k) {
          return segTab(withQ(hrefFor('/automations'), { linea: k }), CAMP_IC[k], CAMP_LBL[k], k === akey);
        }).join('') + '</div></nav>');
        why = 'Propuesta (Leo 2026-12-06): Automatizaciones por equipo (Prospectos, Atención a clientes, Ampliaciones), igual que Campañas y Métricas. El equipo sale del canal de WhatsApp de cada automatización. Todos (incluye las de Sistema) solo para superadministrador.';
      }
      akey = akey || 'ninguno'; /* sin equipo: no ve automatizaciones (la entrada tampoco está en su menú) */
      if (window.AU_EQUIPO !== akey) { window.AU_EQUIPO = akey; if (window.AU_RERENDER) window.AU_RERENDER(); }
    }
    if (c && g === 'campanas' && cur) {
      var opts = campOpts();
      var key = coerceKey(cur === 'ventas' ? 'ventas' : clientView(), opts);
      if (opts.length > 1 && opts.indexOf(key) >= 0) {
        parts.push('<nav class="mm-pp-linebar__nav" aria-label="Equipo"><div class="mm-tabs">' + opts.map(function (k) {
          var line = k === 'ventas' ? 'ventas' : 'clientes';
          return segTab(campHref(k, flows && flujosEn(line)), CAMP_IC[k], CAMP_LBL[k], k === key);
        }).join('') + '</div></nav>');
        why = 'Propuesta (Leo 2026-12-06): hoy Campañas Ventas, Campañas Clientes y Flujos son entradas de menú separadas. Aquí se elige el equipo (Prospectos, Atención a clientes, Ampliaciones), solo con permiso en más de uno. Flujos es una pestaña interna.';
      }
      if (cur === 'clientes') { filterClientCards(key); applyLineData(key); }
      renderFlowTab(key, flows);
    }
    if (parts.length || acts) {
      html = '<div class="mm-pp-linebar" data-proto-segment>' + parts.join('') + (why ? markHtml({ kind: 'Nuevo', why: why }, false) : '') + '</div>';
    }
    if (old && html) old.outerHTML = html;
    else if (old) old.parentNode.removeChild(old);
    else if (html) c.insertAdjacentHTML('afterbegin', html);
    if (acts) {
      var bar = document.querySelector('[data-proto-segment]');
      if (bar) bar.appendChild(acts);
    }
  }

  /* Archivo actual + query + hash, para abrir la misma pantalla en la base */
  function currentFile() {
    var f = location.pathname.split('/').pop() || 'index.html';
    return f + location.search + location.hash;
  }

  function renderSwitcher() {
    var wrap = document.getElementById('mm-proto-switch');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'mm-proto-switch';
      wrap.className = 'mm-proto-switch';
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', 'Controles del prototipo');
      document.body.appendChild(wrap);
    }
    var main = ROLES.filter(function (r) { return !r.alias; });
    var al = ROLES.filter(function (r) { return r.alias; });
    var opt = function (r) { return '<option value="' + r.value + '"' + (r.value === rawRole ? ' selected' : '') + '>' + esc(r.label) + '</option>'; };
    var roleOpts = main.map(opt).join('') + '<optgroup label="Alias (normaliza a)">' +
      al.map(function (r) { return '<option value="' + r.value + '"' + (r.value === rawRole ? ' selected' : '') + '>' + esc(r.label) + ' → ' + normalizeRole(r.value) + '</option>'; }).join('') +
      '</optgroup>';
    var who;
    if (mode === 'personas') {
      var popts = PERM.selector.map(function (g) {
        return '<optgroup label="' + esc(g.grupo) + '">' + g.ids.map(function (id) {
          var p = PERM.personaDe(id); if (!p) return '';
          var pfn = (PERM.perfilDe(p.perfil) || {}).nombre || p.perfil;
          return '<option value="' + id + '"' + (persona && persona.id === id ? ' selected' : '') + '>' + esc(p.nombre + ' · ' + pfn + (p.equipos && p.equipos.length > 1 ? ' (' + p.equipos.map(equipoNombre).join(' + ') + ')' : '')) + '</option>';
        }).join('') + '</optgroup>';
      }).join('');
      who = '<label title="El menú y lo que puedes hacer cambian según la persona">Ver como <select data-proto-persona-global aria-label="Ver como (persona)">' + popts + '</select></label>';
    } else {
      who = '<label>Rol <select data-proto-role>' + roleOpts + '</select></label>';
    }
    var isDark = document.documentElement.classList.contains('dark');
    wrap.innerHTML = '<b>Prototipo</b>' +
      '<a href="index.html" title="Volver a la pantalla de inicio">Inicio</a>' + who +
      '<button type="button" data-proto-theme2>' + (isDark ? 'Claro' : 'Oscuro') + '</button>';
  }

  /* Vista Personas: ¿la persona puede abrir la ruta de esta página? (paridad menú ↔ guardas) */
  var ADMIN_SUB = { '/admin/perfiles': ['PERM-44'], '/admin/usuarios': ['PERM-37'], '/admin/catalogos': ['PERM-30', 'PERM-31'],
    '/admin/equipos': ['PERM-38'], '/admin/plantillas': ['PERM-32', 'SOL-PLT'], '/admin/bitacora': ['PERM-42'] };
  var PATH_PERM = { '/attributes': ['PERM-34', 'ventas'], '/clients': ['PERM-34', 'clientes'], '/prospects/flows': ['PERM-33', 'ventas'],
    '/clients/flows': ['PERM-33', 'clientes'], '/campaigns': ['PERM-21', 'ventas'], '/clients/campaigns': ['PERM-21', 'clientes'], '/admin/users': ['PERM-37', null] };
  /* ruta → [permiso de hacer, línea, permiso de ver (si es otro), texto] */
  var PATH_DO = { '/campaigns': ['PERM-22', 'ventas', 'PERM-21', 'PERM-21 ver campañas; PERM-22 crear y lanzar'], '/clients/campaigns': ['PERM-22', 'clientes', 'PERM-21', 'PERM-21 ver campañas; PERM-22 crear y lanzar'],
    '/lead-validator': ['PERM-23', 'ventas', null, 'PERM-23 Auditoría QA'], '/clients/lead-validator': ['PERM-23', 'clientes', null, 'PERM-23 Auditoría QA'],
    '/attributes': ['PERM-34', 'ventas', null, 'PERM-34 Atributos'], '/clients': ['PERM-34', 'clientes', null, 'PERM-34 Atributos'],
    '/prospects/flows': ['PERM-33', 'ventas', null, 'PERM-33 Flujos'], '/clients/flows': ['PERM-33', 'clientes', null, 'PERM-33 Flujos'] };
  function personaReaches(path) {
    if (!path || screen.publica || path === '/login' || path === '/log' || path.indexOf('/call/') === 0) return true;
    if (ADMIN_SUB[path]) return ADMIN_SUB[path].some(function (k) { return !!can(k); });
    if (path === '/mi-cuenta') return !!can('PERM-41');
    if (path === '/metrics/todos') return isSA();
    if (isUnificada) return !!can('PERM-01');
    if (/^\/clients\/\d/.test(path)) return inLine('PERM-12', 'clientes');
    if (proposedFlat.some(function (it) { return isActive(it.path); })) return true;
    /* Fuera del menú por la tabla 5.2 pero con permiso (se llega desde Administración): no se bloquea */
    var pp = PATH_PERM[path];
    return !!pp && (pp[1] ? inLine(pp[0], pp[1]) : !!can(pp[0]));
  }
  /* NEGOCIO: guarda de enlaces. Un enlace a una pantalla que la persona no puede abrir se desactiva con aviso,
     en vez de llevar a una pantalla bloqueada (en Moni la guarda la regresaría a su inicio). */
  var FILE_TO_SCREEN = {}; for (var sid in SCREENS) FILE_TO_SCREEN[SCREENS[sid].file] = SCREENS[sid];
  function targetReaches(file, search) {
    var sc = FILE_TO_SCREEN[file]; if (!sc || !persona) return true;
    if (sc.publica || file === 'index.html' || file === 'p-login.html' || file === 'p-call.html') return true;
    var q = new URLSearchParams(search || '');
    var path = sc.path, sect = sc.query && sc.query.section;
    if (file === 'p-flujos.html' && q.get('seccion') === 'clients') path = '/clients/flows';
    if (file === 'p-bandeja.html') return !!can('PERM-01');
    if (ADMIN_SUB[path]) return ADMIN_SUB[path].some(function (k) { return !!can(k); });
    if (path === '/mi-cuenta') return !!can('PERM-41');
    if (path === '/metrics/todos') return isSA();
    if (/^\/clients\/\d/.test(path)) return inLine('PERM-12', 'clientes');
    var hit = proposedFlat.some(function (it) {
      var ip = it.path.split('?'); if (ip[0] !== path) return false;
      if (!ip[1]) return true;
      var iq = new URLSearchParams(ip[1]);
      return !iq.get('section') || iq.get('section') === sect;
    });
    if (hit) return true;
    var pp = PATH_PERM[path];
    return !!pp && (pp[1] ? inLine(pp[0], pp[1]) : !!can(pp[0]));
  }
  function guardLinks(root) {
    if (mode !== 'personas' || !persona) return;
    var as = (root || document).querySelectorAll('a[href]');
    for (var i = 0; i < as.length; i++) {
      var a = as[i]; if (a.closest('#mm-proto-switch')) continue;
      var h = a.getAttribute('href'); if (!h || /^(#|javascript:|mailto:|tel:|https?:)/.test(h)) continue;
      var m = h.match(/^([\w.-]+\.html)(\?[^#]*)?/); if (!m) continue;
      if (targetReaches(m[1], m[2])) continue;
      if (m[1] === 'p-atr-c.html' && /Volver a Clientes/.test(a.textContent) && targetReaches('p-bandeja-c.html', '')) { /* ficha: quien no ve la lista de clientes vuelve a su bandeja */
        a.setAttribute('href', 'p-bandeja-c.html'); var sp = a.querySelector('span'); if (sp) sp.textContent = 'Volver a la bandeja'; continue;
      }
      a.setAttribute('data-ng-href', h); a.removeAttribute('href');
      a.setAttribute('aria-disabled', 'true'); a.setAttribute('title', 'No disponible para ' + persona.perfilNombre);
      a.style.opacity = '.45'; a.style.cursor = 'not-allowed';
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-ng-href]'); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    toast({ title: 'No disponible para este perfil', description: persona.nombre + ' (' + persona.perfilNombre + ') no tiene acceso a esa pantalla.', color: 'neutral', icon: 'info' });
  }, true);
  /* Alcance del 28 de febrero de 2027 (MVP del corte de Atom, análisis de brechas Moni vs Atom).
     Lo que sale después sigue visible, con la marca «Después del 28 feb», para que negocio valide solo lo del lanzamiento.
     Fuera del MVP: reportería y tablero de supervisión (B16, B19-B21; Data los arma desde sus herramientas),
     respuestas rápidas (B11), bitácora de auditoría (B24, B25). */
  var FUERA_TIP = 'No entra en el lanzamiento del 28 de febrero de 2027. Puedes verlo, pero no hace falta validarlo ahora.';
  var FUERA_PANTALLA = {
    'p-reportes.html': ['Los reportes de Atención a clientes y Ampliaciones llegan después del 28 de febrero.', 'Al arranque, el equipo de Data entrega los tableros con lo que Moni registra de cada conversación. Revisa esta pantalla como adelanto; no hace falta validarla para el lanzamiento.'],
    'resp': ['Las respuestas rápidas llegan después del 28 de febrero.', 'Al arranque, el asesor escribe sus respuestas. Revisa esta pestaña como adelanto; no hace falta validarla para el lanzamiento.'],
    'p-bitacora.html': ['La bitácora de auditoría llega después del 28 de febrero.', 'Revisa esta pantalla como adelanto; no hace falta validarla para el lanzamiento.']
  };
  function esFuera(file, search) {
    if (file !== 'resp' && FUERA_PANTALLA[file]) return true;
    return file === 'p-admin-catalogos.html' && /(^|[?&])tab=respuestas(&|$)/.test(search || '');
  }
  function fueraBadge() {
    return '<span class="ng-fuera" title="' + FUERA_TIP + '"><svg class="mm-icon" aria-hidden="true"><use href="#i-clock"/></svg><span class="ng-fuera__t">Después del 28 feb</span></span>';
  }
  function addFuera(el) {
    if (!el || el.querySelector('.ng-fuera') || el.closest('#mm-proto-switch')) return;
    var tgt = el.matches('#mm-shell-sidebar a') ? el : (el.querySelector('.adm-card__title, h3, h4, b, strong') || el);
    if (el.matches('.mm-tab, button')) tgt = el;
    tgt.insertAdjacentHTML('beforeend', fueraBadge());
  }
  function markFuera(root) {
    root = root || document;
    var as = root.querySelectorAll('a[href], a[data-ng-href]');
    for (var i = 0; i < as.length; i++) {
      var h = as[i].getAttribute('href') || as[i].getAttribute('data-ng-href') || '';
      var m = h.match(/^([\w.-]+\.html)(\?[^#]*)?/); if (m && esFuera(m[1], m[2])) addFuera(as[i]);
    }
    if (screenId === 'p-admin-catalogos') { var t = root.querySelector('.mm-tab[data-tab="respuestas"]'); if (t) addFuera(t); }
    var qr = root.querySelectorAll('[data-prop-qr], .prop-qr__head > span:first-child');
    for (var j = 0; j < qr.length; j++) addFuera(qr[j]);
    var f = (location.pathname.split('/').pop() || 'index.html');
    var key = f;
    if (screenId === 'p-admin-catalogos') {
      var on = document.querySelector('.mm-tab.is-active[data-tab="respuestas"]');
      key = on ? 'resp' : null;
      var old = document.getElementById('ng-fuera-banner'); if (old && !on) old.parentNode.removeChild(old);
    }
    if (key && FUERA_PANTALLA[key] && !document.getElementById('ng-fuera-banner')) {
      f = key;
      var c = document.getElementById('mm-shell-content');
      if (c) {
        var b = document.createElement('div'); b.id = 'ng-fuera-banner'; b.className = 'ng-fuera-banner'; b.setAttribute('role', 'note');
        b.innerHTML = '<svg class="mm-icon" aria-hidden="true"><use href="#i-clock"/></svg><span><b>' + FUERA_PANTALLA[f][0] + '</b>' + FUERA_PANTALLA[f][1] + '</span>';
        c.insertBefore(b, c.firstChild);
      }
    }
  }

  /* ======================================================================
     ESTADO EN DEVELOP (moni-bo-app develop @ 18cd0f9, 2026-12-22)
     Lo que este prototipo muestra y develop todavía no tiene lleva la marca «Próximamente».
     No se borra: sigue visible para validar hacia dónde va Moni.
     Fuente: inventario de app/ y server/ en develop 18cd0f9 (ver README de negocio/).
     ====================================================================== */
  var PRONTO_TIP = 'Todavía no está en la versión en desarrollo de Moni (develop, 22 dic 2026). Se muestra como adelanto.';
  var PRONTO_PANTALLA = {
    'p-mi-cuenta.html': ['«Mi cuenta» es próximamente.', 'Hoy el menú de usuario muestra tu correo, tu disponibilidad y «Cerrar sesión».'],
    'p-login-google.html': ['Entrar con Google es próximamente.', 'Hoy se entra con correo y contraseña.'],
    'p-admin-catalogos.html': ['Proponer y aprobar cambios de catálogo es próximamente.', 'Hoy quien tiene permiso crea, edita y desactiva tipificaciones y respuestas rápidas directamente, sin aprobación de la dirección.'],
    'p-admin-equipos.html': ['Horario de la cola y cupo por persona son próximamente.', 'Hoy se crean los grupos, se elige la regla de reparto (carga mínima, rotación o manual) y cada asesor marca su disponibilidad.'],
    'p-usuarios.html': ['El alta con aprobación de la dirección es próximamente.', 'Hoy el alta es directa (una por una o con carga masiva) y la cuenta se puede suspender o reactivar.'],
    'p-admin-plantillas.html': ['Solicitar y aprobar plantillas dentro de Moni es próximamente.', 'Hoy Moni muestra el catálogo de plantillas ya aprobadas por Meta y permite enviarlas desde la conversación.']
  };
  function prontoBadge(compact) {
    return '<span class="ng-pronto' + (compact ? ' ng-pronto--dot' : '') + '" title="' + PRONTO_TIP + '"><svg class="mm-icon" aria-hidden="true"><use href="#i-clock"/></svg>' +
      (compact ? '<span class="ng-pronto__t">Próximamente</span>' : '<span>Próximamente</span>') + '</span>';
  }
  function addPronto(el, compact) {
    if (!el || el.querySelector('.ng-pronto') || el.closest('#mm-proto-switch')) return;
    el.insertAdjacentHTML('beforeend', prontoBadge(compact));
  }
  function markPronto(root) {
    root = root || document;
    var as = root.querySelectorAll('#mm-shell-sidebar a[href], #mm-shell-topbar a[href], #mm-shell-sidebar a[data-ng-href]');
    for (var i = 0; i < as.length; i++) {
      var h = as[i].getAttribute('href') || as[i].getAttribute('data-ng-href') || '';
      var m = h.match(/^([\w.-]+\.html)/); if (m && (m[1] === 'p-mi-cuenta.html')) addPronto(as[i], true);
    }
    /* Bandejas: orden por prioridad con grupos (Atiende ya, Siguiente, Cierra o recupera). Hoy: más reciente primero. */
    var pr = root.querySelectorAll('[data-prop-sort="prioridad"]');
    for (var j = 0; j < pr.length; j++) addPronto(pr[j], true);
    var f = (location.pathname.split('/').pop() || 'index.html');
    if (PRONTO_PANTALLA[f] && !document.getElementById('ng-pronto-banner')) {
      var c = document.getElementById('mm-shell-content');
      if (c) {
        var b = document.createElement('div'); b.id = 'ng-pronto-banner'; b.className = 'ng-pronto-banner'; b.setAttribute('role', 'note');
        b.innerHTML = '<svg class="mm-icon" aria-hidden="true"><use href="#i-clock"/></svg><span><b>' + PRONTO_PANTALLA[f][0] + '</b>' + PRONTO_PANTALLA[f][1] + '</span>';
        c.insertBefore(b, c.firstChild);
      }
    }
  }
  var guardT = null;
  new MutationObserver(function () { if (guardT) return; guardT = setTimeout(function () { guardT = null; guardLinks(); markFuera(); markPronto(); }, 120); })
    .observe(document.documentElement, { childList: true, subtree: true });
  function renderRedirectNotice() {
    var old = document.getElementById('mm-proto-redirect'); if (old) old.parentNode.removeChild(old);
    if (!routePath || screenId === 'p-login' || screenId === 'index' || screen.publica) return;
    var html;
    if (mode === 'personas') {
      if (personaReaches(routePath)) {
        /* Pantallas de prod que la persona solo puede ver (acción V o A en la spec 05): se avisa; la pantalla de prod no cambia */
        var pd = PATH_DO[routePath];
        if (!pd) return;
        var linea = pd[1];
        var vis = linea ? inLine(pd[2] || pd[0], linea) : !!can(pd[0]);
        var hace = linea ? (inLine(pd[0], linea) && accionDe(pd[0]) === 'E') : !!can(pd[0], { accion: 'hacer' });
        if (!vis || hace) return;
        var ac = accionDe(pd[0]);
        html = '<b>Solo consulta:</b> ' + esc(persona.nombre) + ' (' + esc(persona.perfilNombre) + ') puede ver esta pantalla, pero no crear, editar ni lanzar' +
          (ac === 'A' ? '; aprueba lo que propone la supervisión' : '') + '.';
      } else {
        var home = proposedFlat[0] ? proposedFlat[0].path : '/mi-cuenta';
        html = '<b>Sin acceso:</b> ' + esc(persona.nombre) + ' (' + esc(persona.perfilNombre) + ') no puede abrir esta pantalla. En Moni la llevaría a su inicio → <a href="' + hrefFor(home) + '">ir a su inicio</a>.';
      }
    } else {
      var to = middlewareRedirect(rawRole, routePath) || pageRedirect(rawRole, routePath);
      if (!to) return;
      html = '<b>Prototipo (propuesta):</b> el rol <code>' + esc(rawRole) + '</code>' +
        (rawRole !== role ? ' (se normaliza a <code>' + esc(role) + '</code>)' : '') + ' no puede ver <code>' + esc(routePath) +
        '</code>; el middleware lo redirige a <code>' + esc(to) + '</code> → <a href="' + hrefFor(to) + '">ir</a>.';
    }
    var n = document.createElement('div');
    n.id = 'mm-proto-redirect';
    n.className = 'mm-proto-redirect';
    n.setAttribute('role', 'status');
    n.innerHTML = html;
    document.body.appendChild(n);
  }

  /* Prueba de paridad (spec NAV-RNF-06): ninguna entrada visible puede redirigir para su rol.
     Vista Personas: el menú de la persona debe coincidir con la tabla 5.2 de la spec 01. */
  function parityCheck() {
    if (mode === 'personas') {
      var errs = check52();
      if (errs.length) console.warn('[proto propuesta] Tabla 5.2 rota para ' + persona.nombre + ' (' + persona.perfil + '): ' + errs.join(', '));
      return;
    }
    proposedFlat.forEach(function (it) {
      var p = it.path.split('?')[0];
      var to = middlewareRedirect(rawRole, p) || pageRedirect(rawRole, p);
      if (to) console.warn('[proto propuesta] Paridad rota: "' + it.name + '" (' + it.path + ') redirige a ' + to + ' para ' + rawRole);
    });
  }

  /* ---------- Toast (UToast; layout de @nuxt/ui) ---------- */
  var toaster;
  function toast(o) {
    o = o || {};
    if (!toaster) { toaster = document.createElement('div'); toaster.className = 'mm-toaster'; document.body.appendChild(toaster); }
    var color = o.color || 'primary';
    var ic = o.icon || (color === 'error' ? 'alert-circle' : color === 'warning' ? 'alert-triangle' : color === 'success' ? 'check-circle' : 'info');
    var t = document.createElement('div');
    t.className = 'mm-toast mm-toast--' + color + (o.description ? ' mm-toast--has-desc' : '');
    t.setAttribute('role', 'status');
    t.innerHTML = icon(ic, 'mm-toast__icon') + '<div class="mm-toast__wrap">' +
      (o.title ? '<div class="mm-toast__title">' + esc(o.title) + '</div>' : '') +
      (o.description ? '<div class="mm-toast__desc">' + esc(o.description) + '</div>' : '') + '</div>' +
      '<button type="button" class="mm-toast__close" aria-label="Close">' + icon('x') + '</button>' +
      '<div class="mm-toast__progress"><span style="--mm-progress:100%;transition:width ' + ((o.duration || 5000) / 1000) + 's linear"></span></div>';
    toaster.appendChild(t);
    var bar = t.querySelector('.mm-toast__progress > span');
    requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.setProperty('--mm-progress', '0%'); }); });
    var kill = function () { if (t.parentNode) t.parentNode.removeChild(t); };
    t.querySelector('.mm-toast__close').addEventListener('click', kill);
    setTimeout(kill, o.duration || 5000);
    return t;
  }

  /* ---------- Modales / menús genéricos ---------- */
  function openModal(id) { var m = document.getElementById(id); if (m) { m.hidden = false; var f = m.querySelector('[autofocus],input,textarea,button'); if (f) try { f.focus(); } catch (e) {} } }
  function closeModal(idOrEl) { var m = typeof idOrEl === 'string' ? document.getElementById(idOrEl) : idOrEl; if (m) m.hidden = true; }
  function setUserMenuExpanded(v) { var tr = document.querySelector('[data-proto-usermenu]'); if (tr) tr.setAttribute('aria-expanded', v ? 'true' : 'false'); }
  function closeAllDropdowns(except) {
    document.querySelectorAll('[data-proto-dropdown]:not([hidden])').forEach(function (d) { if (d !== except) d.hidden = true; });
    var um = document.getElementById('mm-proto-usermenu'); if (um && um !== except) { um.hidden = true; setUserMenuExpanded(false); }
  }
  function toggleUserMenu() {
    var um = document.getElementById('mm-proto-usermenu'); if (!um) return;
    closeAllDropdowns(um); um.hidden = !um.hidden; setUserMenuExpanded(!um.hidden);
    if (!um.hidden) { var f = um.querySelector('[role="menuitem"]'); if (f) f.focus(); }
  }
  function userMenuItems() { var um = document.getElementById('mm-proto-usermenu'); return um ? Array.prototype.slice.call(um.querySelectorAll('[role="menuitem"]')) : []; }

  /* Re-render conservando el foco (accesibilidad: el teclado no pierde su lugar) */
  function keepFocus(fn) {
    var a = document.activeElement, sel = null;
    if (a) {
      if (a.hasAttribute('data-proto-submenu')) sel = '[data-proto-submenu="' + a.getAttribute('data-proto-submenu').replace(/"/g, '\\"') + '"]';
      else if (a.hasAttribute('data-proto-collapse')) sel = '[data-proto-collapse]';
      else if (a.hasAttribute('data-proto-theme')) sel = '[data-proto-theme]';
    }
    fn();
    if (sel) { var n = document.querySelector(sel); if (n) n.focus(); }
  }
  function rerender() { renderSidebar(); renderTopbar(); renderSegment(); }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var el;
    if ((el = t.closest('[data-proto-submenu]'))) {
      var name = el.getAttribute('data-proto-submenu');
      if (alwaysOpen(name)) return; /* Conversaciones siempre abierto (Leo 2026-12-06) */
      openSubmenu = openSubmenu === name ? null : name; /* acordeón exclusivo (default.vue:281-285) */
      keepFocus(renderSidebar); return;
    }
    if (t.closest('[data-proto-collapse]')) { collapsed = !collapsed; ssSet(SS_COLLAPSED, collapsed ? '1' : '0'); keepFocus(rerender); return; }
    if (t.closest('[data-proto-theme]') || t.closest('[data-proto-theme2]')) {
      var next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
      var fromMenu = !!t.closest('#mm-proto-usermenu');
      lsSet(LS_THEME, next); applyTheme(next); keepFocus(renderTopbar);
      if (fromMenu) { var um2 = document.getElementById('mm-proto-usermenu'); if (um2) { um2.hidden = false; setUserMenuExpanded(true); var th = um2.querySelector('[data-proto-theme]'); if (th) th.focus(); } }
      var b2 = document.querySelector('[data-proto-theme2]'); if (b2) b2.textContent = next === 'dark' ? 'Claro' : 'Oscuro';
      document.dispatchEvent(new CustomEvent('mmproto:theme', { detail: { theme: next } }));
      return;
    }
    if ((el = t.closest('[data-proto-marks]'))) {
      marksOn = !marksOn; lsSet(LS_MARKS, marksOn ? '1' : '0');
      el.setAttribute('aria-pressed', marksOn ? 'true' : 'false'); el.textContent = 'Marcas: ' + (marksOn ? 'sí' : 'no');
      rerender(); applyMarks(true); return;
    }
    if (t.closest('[data-proto-logout]')) {
      toast({ title: 'Sesión cerrada', description: 'Has cerrado sesión exitosamente', color: 'success', icon: 'check-circle' });
      setTimeout(function () { location.href = 'p-login.html'; }, 900); return;
    }
    if (t.closest('[data-proto-usermenu]')) { toggleUserMenu(); return; }
    if ((el = t.closest('[data-proto-open]'))) { e.preventDefault(); openModal(el.getAttribute('data-proto-open')); return; }
    if ((el = t.closest('[data-proto-close]'))) { e.preventDefault(); closeModal(el.closest('[data-proto-modal]') || el.closest('.mm-overlay')); return; }
    if ((el = t.closest('[data-proto-toggle]'))) {
      var target = document.getElementById(el.getAttribute('data-proto-toggle'));
      if (target) { var willOpen = target.hidden; closeAllDropdowns(target); target.hidden = !willOpen; }
      e.preventDefault(); return;
    }
    /* clic en el fondo del overlay cierra el modal (UModal dismissible) */
    if (t.classList && t.classList.contains('mm-overlay') && t.hasAttribute('data-proto-modal') && !t.hasAttribute('data-proto-static')) { t.hidden = true; return; }
    if (!t.closest('[data-proto-dropdown]') && !t.closest('#mm-proto-usermenu')) closeAllDropdowns(null);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var um = document.getElementById('mm-proto-usermenu');
      var wasOpen = um && !um.hidden;
      closeAllDropdowns(null);
      if (wasOpen) { var tr = document.querySelector('[data-proto-usermenu]'); if (tr) tr.focus(); }
      document.querySelectorAll('[data-proto-modal]:not([hidden])').forEach(function (m) { if (!m.hasAttribute('data-proto-static')) m.hidden = true; });
      return;
    }
    /* Menú de usuario: flechas, Inicio/Fin y Tab (el disparador es <button>: Enter/Espacio nativos) */
    var inMenu = e.target.closest && e.target.closest('#mm-proto-usermenu');
    var onTrigger = e.target.closest && e.target.closest('[data-proto-usermenu]');
    if (onTrigger && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault(); var umx = document.getElementById('mm-proto-usermenu');
      if (umx && umx.hidden) toggleUserMenu();
      var its0 = userMenuItems(); if (its0.length) its0[e.key === 'ArrowUp' ? its0.length - 1 : 0].focus();
      return;
    }
    if (inMenu) {
      var its = userMenuItems(), ix = its.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); its[(ix + 1) % its.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); its[(ix - 1 + its.length) % its.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); its[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); its[its.length - 1].focus(); }
      else if (e.key === 'Tab') { closeAllDropdowns(null); }
      else if (e.key === ' ' && document.activeElement && document.activeElement.tagName === 'A') { e.preventDefault(); document.activeElement.click(); }
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-proto-role]')) {
      lsSet(LS_ROLE, e.target.value);
      location.reload();
    }
    if (e.target.matches('[data-proto-mode]')) {
      var m = e.target.value === 'personas' ? 'personas' : 'roles';
      if (m === 'personas' && !lsGet(LS_PERSONA, '')) lsSet(LS_PERSONA, PERM.personaPorRol[role] || PERM.personaDefault);
      lsSet(LS_MODE, m);
      location.reload();
    }
    if (e.target.matches('[data-proto-persona-global]')) setPersona(e.target.value);
  });

  /* Cambio de persona ("Ver como"). Las pantallas nuevas (persona: true en SCREENS) escuchan
     'mmproto:persona' y se repintan sin recargar; las pantallas de prod leen el rol al cargar,
     así que en ellas se recarga después de emitir el evento. */
  function setPersona(id) {
    if (!PERM || !PERM.personaDe(id)) return null;
    lsSet(LS_PERSONA, id);
    if (mode !== 'personas') { lsSet(LS_MODE, 'personas'); location.reload(); return null; }
    computeRole(); computeSections(); recompute();
    openSubmenu = null; syncOpenSubmenu();
    publishApi();
    rerender(); renderSwitcher(); renderRedirectNotice(); parityCheck();
    window.dispatchEvent(new CustomEvent('mmproto:persona', { detail: persona }));
    if (!screen.persona) location.reload();
    return persona;
  }
  function setMode(m) { lsSet(LS_MODE, m === 'personas' ? 'personas' : 'roles'); location.reload(); }

  /* Marcas en el contenido de las capas (admin, bandeja, reportes, ganchos): misma preferencia que el menú */
  function applyMarks(emit) {
    var off = !marksOn;
    body.setAttribute('data-proto-marcas', off ? '0' : '1');
    ['adm-sin-marcas', 'prop-sin-marcas', 'rp-sin-marcas'].forEach(function (c) { body.classList.toggle(c, off); });
    document.querySelectorAll('[data-rp-gancho-mark]').forEach(function (m) { m.hidden = off; });
    if (emit) document.dispatchEvent(new CustomEvent('mmproto:marcas', { detail: { on: marksOn } }));
  }
  window.addEventListener('storage', function (e) { if (e.key === LS_MARKS) { marksOn = lsGet(LS_MARKS, '1') !== '0'; rerender(); renderSwitcher(); applyMarks(true); } });

  /* ---------- Arranque ---------- */
  var st = document.createElement('style'); st.id = 'mm-proto-style'; st.textContent = CSS; document.head.appendChild(st);
  /* DS Internal Products (mm-design-tokens @ a116417, migrado 2026-12-14): tokens core/data/enterprise + capa de piel al final del <body> para ganar la cascada */
  if (!document.getElementById('mm-masaya')) { ['core', 'data', 'enterprise'].forEach(function (e) { var ev = document.createElement('link'); ev.id = 'mm-' + e + '-vars'; ev.rel = 'stylesheet'; ev.href = 'assets/mm-tokens/' + e + '-vars.css'; document.body.appendChild(ev); }); ['', '-espacio', '-conversaciones', '-campanas', '-admin', '-reportes', '-tipo'].forEach(function (k) { var mz = document.createElement('link'); mz.id = 'mm-masaya' + k; mz.rel = 'stylesheet'; mz.href = 'assets/masaya' + k + '.css'; document.body.appendChild(mz); }); }
  var sp = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sp.setAttribute('style', 'display:none'); sp.setAttribute('aria-hidden', 'true'); sp.innerHTML = EXTRA_ICONS;
  document.body.insertBefore(sp, document.body.firstChild);
  body.setAttribute('data-proto-variant', 'propuesta');

  var app = document.querySelector('.mm-proto-app');
  if (app) app.classList.add('mm-shell');
  setupContent();
  renderSegment();
  renderSidebar();
  renderTopbar();
  if (screenId !== 'p-login') renderSwitcher();
  renderRedirectNotice(); guardLinks(); markFuera(); markPronto();
  parityCheck();
  applyMarks(false);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { applyMarks(false); });

  /* ---------- API pública (misma que la base; se agregan campos de la propuesta) ---------- */
  function publishApi() {
  var api = window.MMProto || {};
  var fields = {
    role: role,                 /* rol normalizado (con alias): superadmin|leads|clients|ejecutivo_lead|ejecutivo_client|user */
    rawRole: rawRole,           /* valor crudo elegido en el selector */
    user: { full_name: roleInfo.name, email: roleInfo.email, role: rawRole },
    roleLabel: roleLabel(role),
    section: section,           /* 'leads' | 'clients' (useWorkspaceSection) */
    routePath: routePath,
    routeQuery: routeQuery,
    isSuperAdmin: role === 'superadmin',
    /* store.isAdmin de useMessagingStore.ts:444 (admin, superadmin, leads) — sin cambio en esta capa */
    isLeadsAdmin: ['admin', 'superadmin', 'leads'].indexOf(String(rawRole).toLowerCase()) >= 0,
    /* store.isAdmin de useClientMessagingStore.ts:398 (admin, superadmin, clients) — sin cambio en esta capa */
    isClientsAdmin: ['admin', 'superadmin', 'clients'].indexOf(String(rawRole).toLowerCase()) >= 0,
    theme: function () { return document.documentElement.classList.contains('dark') ? 'dark' : 'light'; },
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    closeDropdowns: function () { closeAllDropdowns(null); },
    icon: icon,
    hrefFor: hrefFor,
    middlewareRedirect: middlewareRedirect,
    normalizeRole: normalizeRole,
    ROLES: ROLES,
    SCREENS: SCREENS,
    version: { display: displayVersion, tooltip: fullTooltip, buildDate: VERSION.buildDate },
    /* Propuesta */
    variant: 'propuesta',
    MATRIX: MATRIX,
    menuDiff: { roleHoy: roleHoy, sectionHoy: sectionHoy, removed: removed, proposed: proposedFlat.map(function (p) { return p.name + ' ' + p.path; }), hoy: hoyFlat.map(function (p) { return p.name + ' ' + p.path; }) },
    /* Personas (spec 05) · ver assets/shell.md */
    mode: mode,                 /* 'roles' | 'personas' */
    persona: persona,           /* null en 'roles'; { id, nombre, correo, nivel, perfil, perfilNombre, equipos, grupos, grupo, jefe, estado, rolHoy, rolHoyNormalizado } */
    personas: PERM ? PERM.selector.map(function (g) { return { grupo: g.grupo, personas: g.ids.map(function (id) { return buildPersona(id); }) }; }) : [],
    permisos: PERM,             /* = window.MMPermisos (modelo completo) */
    can: can,                   /* (perm, { grupo|equipo, asignadoA, accion }) → 'T' | 'G' | 'P' | false; undefined en 'roles' */
    accion: accionDe,           /* (perm) → 'V' | 'E' | 'A' | 'S' | null */
    log: log,                   /* (evento) → evento guardado en localStorage['mmproto.bitacora'] */
    readLog: readLog,
    setPersona: setPersona,     /* (id) → cambia "Ver como" y emite 'mmproto:persona' */
    setMode: setMode,           /* ('roles' | 'personas') → recarga */
    check52: check52,
    /* Decisión Leo 2026-12-04: líneas permitidas para el segmento ('metricas' | 'campanas') y pestaña Flujos por línea */
    lineas: lineas,
    flujosEn: flujosEn
  };
  for (var k in fields) api[k] = fields[k];
  window.MMProto = api;
  }
  publishApi();
  document.dispatchEvent(new CustomEvent('mmproto:ready', { detail: window.MMProto }));
})();
