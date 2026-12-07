/* ==========================================================================
   proto.js — Shell del prototipo base de PRODUCCIÓN (moni-bo-app 10530e8, v1.8.7)
   Renderiza sidebar, topbar, selector de rol "Prototipo" y tema claro/oscuro.
   Réplica de app/layouts/default.vue + middleware/auth.global.ts +
   composables/useWorkspaceSection.ts + composables/useAppVersion.ts.
   Sin dependencias. Funciona con file://. Ver assets/shell.md.
   ========================================================================== */
(function () {
  'use strict';

  var LS_ROLE = 'mmproto.role';
  var LS_THEME = 'mmproto.theme';
  var SS_SECTION = 'mmproto.section';
  var SS_COLLAPSED = 'mmproto.sidebarCollapsed';

  /* ---------- Pantallas: id -> archivo y ruta de prod ---------- */
  var SCREENS = {
    'p-met-v':     { file: 'p-met-v.html',     path: '/' },
    'p-met-c':     { file: 'p-met-c.html',     path: '/clients/metrics' },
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
    'index':       { file: 'index.html',       path: null }
  };

  /* Ruta de prod -> archivo del prototipo (para enlaces del menú) */
  var PATH_TO_FILE = {
    '/': 'p-met-v.html',
    '/clients/metrics': 'p-met-c.html',
    '/messages': 'p-bandeja-v.html',
    '/clients/messages': 'p-bandeja-c.html',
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
    '/login': 'p-login.html'
  };

  /* ---------- Roles del selector (valores crudos que normaliza prod) ---------- */
  var ROLES = [
    { value: 'superadmin',       label: 'superadmin',       name: 'Mariana Ortega Ruiz',  email: 'mariana.ortega@ejemplo.mx' },
    { value: 'leads',            label: 'leads',            name: 'Ricardo Salinas Pérez', email: 'ricardo.salinas@ejemplo.mx' },
    { value: 'clients',          label: 'clients',          name: 'Daniela Fuentes Mora', email: 'daniela.fuentes@ejemplo.mx' },
    { value: 'ejecutivo_lead',   label: 'ejecutivo_lead',   name: 'Jorge Navarro Ibarra', email: 'jorge.navarro@ejemplo.mx' },
    { value: 'ejecutivo_client', label: 'ejecutivo_client', name: 'Paola Cervantes Lugo', email: 'paola.cervantes@ejemplo.mx' },
    { value: 'user',             label: 'user (genérico)',  name: 'Andrés Tapia Solís',   email: 'andres.tapia@ejemplo.mx' }
  ];

  function normalizeRole(raw) { /* default.vue:49-57 */
    var r = String(raw || '').toLowerCase().trim();
    if (r === 'superadmin' || r === 'admin') return 'superadmin';
    if (r === 'leads') return 'leads';
    if (r === 'clients') return 'clients';
    if (r === 'ejecutivo_lead' || r === 'seller' || r === 'vendedor') return 'ejecutivo_lead';
    if (r === 'ejecutivo_client') return 'ejecutivo_client';
    return r || 'user';
  }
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

  var rawRole = lsGet(LS_ROLE, 'superadmin');
  var role = normalizeRole(rawRole);
  var roleInfo = ROLES.filter(function (r) { return r.value === rawRole; })[0] || ROLES[0];

  /* useWorkspaceSection.syncSectionFromRoute (useWorkspaceSection.ts:63-100) */
  function computeSection() {
    var prev = ssGet(SS_SECTION, body.getAttribute('data-espacio') || 'leads');
    if (role === 'clients' || role === 'ejecutivo_client') return 'clients';
    if (role === 'leads' || role === 'ejecutivo_lead') return 'leads';
    if (routeQuery.section === 'clients') return 'clients';
    if (routeQuery.section === 'leads') return 'leads';
    if (!routePath) return body.getAttribute('data-espacio') || prev;
    if (routePath.indexOf('/clients') === 0) return 'clients';
    if (routePath === '/' || routePath.indexOf('/attributes') === 0 || routePath.indexOf('/campaigns') === 0) return 'leads';
    return prev;
  }
  var section = computeSection();
  ssSet(SS_SECTION, section);

  /* isActive (default.vue:93-116) */
  function isActive(path) {
    if (!routePath) return false;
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
    var base = path.split('?')[0];
    if (path === '/clients' && routePath !== '/clients') return false;
    return routePath.indexOf(base) === 0;
  }

  /* menuItems (default.vue:118-226) */
  function menuItems() {
    if (role === 'superadmin') {
      return [
        { name: 'Métricas', icon: 'bar-chart-3', children: [
          { name: 'Métricas Prospectos', path: '/', icon: 'users' },
          { name: 'Métricas Clientes', path: '/clients/metrics', icon: 'briefcase' } ] },
        { name: 'Conversaciones', icon: 'message-square', children: [
          { name: 'Conversaciones Prospectos', path: '/messages', icon: 'message-square' },
          { name: 'Conversaciones Clientes', path: '/clients/messages', icon: 'message-circle' } ] },
        { name: 'Campañas', icon: 'megaphone', children: [
          { name: 'Campañas Ventas', path: '/campaigns', icon: 'megaphone' },
          { name: 'Flujos Prospectos', path: '/prospects/flows', icon: 'workflow' },
          { name: 'Campañas Clientes', path: '/clients/campaigns', icon: 'phone-forwarded' },
          { name: 'Flujos Clientes', path: '/clients/flows', icon: 'workflow' } ] },
        { name: 'Atributos', icon: 'database', children: [
          { name: 'Atributos Leads', path: '/attributes', icon: 'file-text' },
          { name: 'Atributos Clientes', path: '/clients', icon: 'shield-check' } ] },
        { name: 'Auditoría QA', icon: 'shield-alert', children: [
          { name: 'QA Leads', path: '/lead-validator', icon: 'shield-alert' },
          { name: 'QA Clientes', path: '/clients/lead-validator', icon: 'shield-check' },
          { name: 'Simulador WABA', path: '/test/waba', icon: 'message-square-code' },
          { name: 'Consola Test', path: '/test/crm', icon: 'terminal' } ] },
        { name: 'Ajustes', icon: 'settings', children: [
          { name: 'Ajustes Prospectos', path: '/settings?section=leads', icon: 'settings' },
          { name: 'Ajustes Clientes', path: '/settings?section=clients', icon: 'sliders-horizontal' } ] }
      ];
    }
    var items = [];
    if (section === 'leads') {
      if (role === 'leads') {
        items.push({ name: 'Métricas Leads', path: '/', icon: 'bar-chart-3' });
        items.push({ name: 'Conversaciones', path: '/messages', icon: 'message-square' });
        items.push({ name: 'Campañas Ventas', path: '/campaigns', icon: 'megaphone' });
        items.push({ name: 'Flujos Prospectos', path: '/prospects/flows', icon: 'workflow' });
        items.push({ name: 'Atributos', path: '/attributes', icon: 'database' });
        items.push({ name: 'Auditoría QA', path: '/lead-validator', icon: 'shield-alert' });
        items.push({ name: 'Simulador WABA', path: '/test/waba', icon: 'message-square-code' });
        items.push({ name: 'Consola Test', path: '/test/crm', icon: 'terminal' });
      } else if (role === 'ejecutivo_lead') {
        items.push({ name: 'Mis Prospectos', path: '/', icon: 'users' });
        items.push({ name: 'Mis Chats', path: '/messages', icon: 'message-square' });
      } else {
        items.push({ name: 'Métricas', path: '/', icon: 'bar-chart-3' });
        items.push({ name: 'Conversaciones', path: '/messages', icon: 'message-square' });
      }
      return items;
    }
    if (section === 'clients') {
      if (role === 'clients' || role === 'superadmin' || role === 'admin') {
        items.push({ name: 'Métricas', path: '/clients/metrics', icon: 'bar-chart-3' });
        items.push({ name: 'Conversaciones', path: '/clients/messages', icon: 'message-circle' });
        items.push({ name: 'Campañas', path: '/clients/campaigns', icon: 'phone-forwarded' });
        items.push({ name: 'Flujos de Campaña', path: '/clients/flows', icon: 'workflow' });
        items.push({ name: 'Atributos', path: '/clients', icon: 'database' });
        items.push({ name: 'Auditoría QA', path: '/clients/lead-validator', icon: 'shield-check' });
      } else if (role === 'ejecutivo_client') {
        items.push({ name: 'Métricas', path: '/clients/metrics', icon: 'bar-chart-3' });
        items.push({ name: 'Conversaciones', path: '/clients/messages', icon: 'message-circle' });
        items.push({ name: 'Campañas', path: '/clients/campaigns', icon: 'phone-forwarded' });
        items.push({ name: 'Atributos', path: '/clients', icon: 'database' });
      } else {
        items.push({ name: 'Métricas', path: '/clients/metrics', icon: 'bar-chart-3' });
        items.push({ name: 'Conversaciones', path: '/clients/messages', icon: 'message-circle' });
        items.push({ name: 'Campañas', path: '/clients/campaigns', icon: 'phone-forwarded' });
        items.push({ name: 'Flujos de Campaña', path: '/clients/flows', icon: 'workflow' });
        items.push({ name: 'Atributos', path: '/clients', icon: 'database' });
        items.push({ name: 'Auditoría QA', path: '/clients/lead-validator', icon: 'shield-check' });
      }
    }
    return items;
  }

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
    if (p.indexOf('/settings') === 0) {
      if (routeQuery.section === 'clients' || section === 'clients') return 'Configuración de Clientes';
      return 'Configuración de Prospectos';
    }
    return 'Moni Executive Portal';
  }

  /* middleware/auth.global.ts:24-61 — a dónde redirigiría prod (null = permitido) */
  function middlewareRedirect(rawR, path) {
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
  /* pages/clients/index.vue:9 expulsa a quien no sea SA/admin/clients/ejecutivo_client */
  function pageRedirect(rawR, path) {
    if (path !== '/clients') return null;
    var r = String(rawR || '').toLowerCase().trim();
    if (['superadmin', 'admin', 'clients', 'ejecutivo_client'].indexOf(r) >= 0) return null;
    return '/';
  }

  /* ---------- Utilidades ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function icon(name, cls) { return '<svg class="mm-icon' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function hrefFor(path) { return PATH_TO_FILE[path] || '#'; }
  function initials(name) { return String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join(''); }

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
    '.mm-proto-usermenu{position:absolute;right:0;top:calc(100% + 8px);width:12rem;z-index:70}' +
    /* Selector flotante (no es parte de prod) */
    '.mm-proto-switch{position:fixed;right:12px;bottom:12px;z-index:9999;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:10px;' +
      'background:#18181b;color:#fafafa;font:600 11px/1.2 ui-sans-serif,system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);border:2px dashed #f59e0b}' +
    '.mm-proto-switch b{color:#f59e0b;text-transform:uppercase;letter-spacing:.06em;font-size:10px}' +
    '.mm-proto-switch select,.mm-proto-switch button{font:inherit;color:#18181b;background:#fafafa;border-radius:6px;padding:3px 6px;border:0;cursor:pointer}' +
    '.mm-proto-switch a{color:#fafafa;text-decoration:underline;font-weight:500}' +
    '.mm-proto-redirect{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:9998;max-width:560px;padding:8px 12px;border-radius:10px;' +
      'background:#fffbeb;color:#78350f;border:2px dashed #f59e0b;font:500 12px/1.4 ui-sans-serif,system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.15)}' +
    '.mm-proto-redirect a{color:#78350f;font-weight:700}' +
    '.mm-proto-loader{position:absolute;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:color-mix(in oklab,#f8f8f8 60%,transparent);backdrop-filter:blur(12px)}' +
    '.dark .mm-proto-loader{background:color-mix(in oklab,#030712 60%,transparent)}' +
    '[hidden]{display:none!important}';

  /* ---------- Tema ---------- */
  function applyTheme(t) {
    document.documentElement.classList.toggle('dark', t === 'dark');
    document.documentElement.style.colorScheme = t === 'dark' ? 'dark' : 'light';
  }
  applyTheme(lsGet(LS_THEME, 'light'));

  /* ---------- Render ---------- */
  var collapsed = ssGet(SS_COLLAPSED, '0') === '1';
  var openSubmenu = null;
  (function syncActiveSubmenuWithRoute() {
    var items = menuItems();
    for (var i = 0; i < items.length; i++) {
      if (items[i].children && items[i].children.some(function (c) { return isActive(c.path); })) { openSubmenu = items[i].name; return; }
    }
  })();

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
      h += '<svg class="mm-sidebar__mark" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">' + MM_MARK + '</svg>';
    }
    h += '</div></div><nav class="mm-nav">';
    menuItems().forEach(function (item) {
      if (item.children && item.children.length) {
        var anyActive = item.children.some(function (c) { return isActive(c.path); });
        var open = openSubmenu === item.name;
        h += '<div class="mm-nav__group' + (open ? ' is-open' : '') + '">' +
          '<button type="button" class="mm-nav__group-trigger' + (anyActive ? ' is-active' : '') + '" data-proto-submenu="' + esc(item.name) + '">' +
          '<span class="mm-nav__group-main">' + icon(item.icon, 'mm-nav__group-icon') +
          (collapsed ? '' : '<span class="mm-nav__group-label">' + esc(item.name) + '</span>') + '</span>' +
          (collapsed ? '' : icon('chevron-down', 'mm-nav__group-chevron')) + '</button>';
        if (open && !collapsed) {
          h += '<div class="mm-nav__sub">';
          item.children.forEach(function (sub) {
            h += '<a class="mm-nav__subitem' + (isActive(sub.path) ? ' is-active' : '') + '" href="' + hrefFor(sub.path) + '">' +
              icon(sub.icon || 'circle') + '<span class="mm-truncate">' + esc(sub.name) + '</span></a>';
          });
          h += '</div>';
        }
        h += '</div>';
      } else if (item.path) {
        h += '<a class="mm-nav__link' + (isActive(item.path) ? ' is-active' : '') + '" href="' + hrefFor(item.path) + '">' +
          icon(item.icon) + (collapsed ? '' : '<span class="mm-truncate">' + esc(item.name) + '</span>') + '</a>';
      }
    });
    h += '</nav></div>';
    /* Pie */
    h += '<div class="mm-sidebar__foot"><div class="mm-sidebar__foot-links">';
    if (role === 'superadmin') {
      h += '<a class="mm-nav__link mm-nav__link--settings' + (isActive('/admin/users') ? ' is-active' : '') + '" href="p-usr.html">' +
        icon('shield-check') + (collapsed ? '' : '<span class="mm-truncate">Usuarios &amp; Roles</span>') + '</a>';
    }
    h += '</div><div class="mm-sidebar__profile"><div class="mm-profile">' +
      '<div class="mm-profile__avatar">' + roleBadge(role) + '</div>' +
      (collapsed ? '' : '<div class="mm-profile__info"><span class="mm-profile__name">' + esc(roleInfo.name || 'Asesor MultiMoney') + '</span>' +
        '<span class="mm-profile__role">' + roleLabel(role) + '</span></div>') +
      '</div><button type="button" class="mm-logout" data-proto-logout>' + icon('log-out') + (collapsed ? '' : '<span>Cerrar Sesión</span>') + '</button>';
    if (!collapsed) {
      h += '<div class="mm-version" title="' + esc(fullTooltip) + '"><div>Moni Portal • ' + esc(displayVersion) + '</div>' +
        '<div class="mm-version__build">Build ' + esc(VERSION.buildDate) + '</div></div>';
    }
    h += '</div></div>';
    el.innerHTML = h;
  }

  function renderTopbar() {
    var el = document.getElementById('mm-shell-topbar');
    if (!el) return;
    el.className = 'mm-topbar';
    var title = body.getAttribute('data-title') || activePageTitle();
    var isDark = document.documentElement.classList.contains('dark');
    var h = '<div class="mm-topbar__left">' +
      '<button type="button" class="mm-topbar__toggle" data-proto-collapse>' + icon(collapsed ? 'panel-left-open' : 'panel-left-close') + '</button>';
    if (role !== 'superadmin') {
      h += '<div class="mm-space-chip' + (section === 'clients' ? ' mm-space-chip--clients' : '') + '">' +
        icon(section === 'clients' ? 'briefcase' : 'users') + '<span>' + (section === 'clients' ? 'Espacio: Clientes' : 'Espacio: Prospectos') + '</span></div>';
    }
    h += '<div class="mm-topbar__sep"></div><h1 class="mm-topbar__title">' + esc(title) + '</h1></div>' +
      '<div class="mm-topbar__right">' +
      '<button type="button" class="mm-btn mm-btn--ghost mm-btn--square" data-proto-theme aria-label="' + (isDark ? 'Switch to light mode' : 'Switch to dark mode') + '">' +
      icon(isDark ? 'moon' : 'sun') + '</button>' +
      '<div class="mm-topbar__sep mm-topbar__sep--tall"></div>' +
      '<div style="position:relative">' +
      '<div class="mm-user" data-proto-usermenu><span class="mm-avatar mm-avatar--sm">' + esc(initials(roleInfo.name)) + '</span>' +
      '<span class="mm-user__name">' + esc((roleInfo.name || '').split(' ')[0] || 'Mi Perfil') + '</span></div>' +
      '<div class="mm-menu mm-proto-usermenu" id="mm-proto-usermenu" hidden>' +
      '<div class="mm-menu__group"><div class="mm-menu__item" style="opacity:.75;cursor:default"><div style="text-align:left;padding:.375rem .5rem">' +
      '<p style="font-size:10px;font-weight:600" class="mm-truncate">' + roleLabel(role) + '</p>' +
      '<p style="font-size:12px;font-weight:700;color:var(--ui-text-highlighted);margin-top:2px" class="mm-truncate">' + esc(roleInfo.email) + '</p></div></div></div>' +
      '<div class="mm-menu__group"><button type="button" class="mm-menu__item" data-proto-logout>' + icon('log-out') + '<span>Cerrar sesión</span></button></div>' +
      '</div></div></div>';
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

  function renderSwitcher() {
    var wrap = document.createElement('div');
    wrap.className = 'mm-proto-switch';
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Controles del prototipo (no existen en prod)');
    var opts = ROLES.map(function (r) { return '<option value="' + r.value + '"' + (r.value === rawRole ? ' selected' : '') + '>' + esc(r.label) + '</option>'; }).join('');
    var isDark = document.documentElement.classList.contains('dark');
    // Conmutador Hoy | Propuesta (solo prototipo): vuelve a la misma pantalla en ../prototipo-propuesta/.
    var file = (location.pathname.split('/').pop() || 'index.html');
    var propHref = '../prototipo-propuesta/' + file + location.search + location.hash;
    wrap.innerHTML = '<b>Prototipo</b>' +
      '<span class="mm-pp-seg" role="group" aria-label="Versión del prototipo" style="display:inline-flex;border-radius:6px;overflow:hidden;border:1px solid #52525b">' +
      '<span aria-current="true" style="background:#f59e0b;color:#18181b;padding:3px 8px">Hoy</span>' +
      '<a href="' + esc(propHref) + '" style="color:#d4d4d8;text-decoration:none;padding:3px 8px">Propuesta</a></span>' +
      '<a href="index.html">Índice</a>' +
      '<label>Rol <select data-proto-role>' + opts + '</select></label>' +
      '<button type="button" data-proto-theme2>' + (isDark ? 'Claro' : 'Oscuro') + '</button>';
    document.body.appendChild(wrap);
  }

  function renderRedirectNotice() {
    if (!routePath || screenId === 'p-login' || screenId === 'index') return;
    var to = middlewareRedirect(rawRole, routePath) || pageRedirect(rawRole, routePath);
    if (!to) return;
    var n = document.createElement('div');
    n.className = 'mm-proto-redirect';
    n.innerHTML = '<b>Prototipo:</b> en prod, el rol <code>' + esc(rawRole) + '</code> no puede ver <code>' + esc(routePath) +
      '</code>; el middleware lo redirige sin aviso a <code>' + esc(to) + '</code> → <a href="' + hrefFor(to) + '">ir</a>.';
    document.body.appendChild(n);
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
  function closeAllDropdowns(except) {
    document.querySelectorAll('[data-proto-dropdown]:not([hidden])').forEach(function (d) { if (d !== except) d.hidden = true; });
    var um = document.getElementById('mm-proto-usermenu'); if (um && um !== except) um.hidden = true;
  }

  function rerender() { renderSidebar(); renderTopbar(); }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var el;
    if ((el = t.closest('[data-proto-submenu]'))) {
      var name = el.getAttribute('data-proto-submenu');
      openSubmenu = openSubmenu === name ? null : name; /* acordeón exclusivo (default.vue:281-285) */
      renderSidebar(); return;
    }
    if (t.closest('[data-proto-collapse]')) { collapsed = !collapsed; ssSet(SS_COLLAPSED, collapsed ? '1' : '0'); rerender(); return; }
    if (t.closest('[data-proto-theme]') || t.closest('[data-proto-theme2]')) {
      var next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
      lsSet(LS_THEME, next); applyTheme(next); renderTopbar();
      var b2 = document.querySelector('[data-proto-theme2]'); if (b2) b2.textContent = next === 'dark' ? 'Claro' : 'Oscuro';
      document.dispatchEvent(new CustomEvent('mmproto:theme', { detail: { theme: next } }));
      return;
    }
    if (t.closest('[data-proto-logout]')) {
      toast({ title: 'Sesión cerrada', description: 'Has cerrado sesión exitosamente', color: 'success', icon: 'check-circle' });
      setTimeout(function () { location.href = 'p-login.html'; }, 900); return;
    }
    if (t.closest('[data-proto-usermenu]')) { var um = document.getElementById('mm-proto-usermenu'); closeAllDropdowns(um); um.hidden = !um.hidden; return; }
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
      closeAllDropdowns(null);
      document.querySelectorAll('[data-proto-modal]:not([hidden])').forEach(function (m) { if (!m.hasAttribute('data-proto-static')) m.hidden = true; });
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-proto-role]')) {
      lsSet(LS_ROLE, e.target.value);
      location.reload();
    }
  });

  /* ---------- Arranque ---------- */
  var st = document.createElement('style'); st.id = 'mm-proto-style'; st.textContent = CSS; document.head.appendChild(st);
  var sp = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sp.setAttribute('style', 'display:none'); sp.setAttribute('aria-hidden', 'true'); sp.innerHTML = EXTRA_ICONS;
  document.body.insertBefore(sp, document.body.firstChild);

  var app = document.querySelector('.mm-proto-app');
  if (app) app.classList.add('mm-shell');
  setupContent();
  renderSidebar();
  renderTopbar();
  if (screenId !== 'p-login') renderSwitcher();
  renderRedirectNotice();

  /* ---------- API pública ---------- */
  window.MMProto = {
    role: role,                 /* rol normalizado: superadmin|leads|clients|ejecutivo_lead|ejecutivo_client|user */
    rawRole: rawRole,           /* valor crudo elegido en el selector */
    user: { full_name: roleInfo.name, email: roleInfo.email, role: rawRole },
    roleLabel: roleLabel(role),
    section: section,           /* 'leads' | 'clients' (useWorkspaceSection) */
    routePath: routePath,
    routeQuery: routeQuery,
    isSuperAdmin: role === 'superadmin',
    /* store.isAdmin de useMessagingStore.ts:444 (admin, superadmin, leads) */
    isLeadsAdmin: ['admin', 'superadmin', 'leads'].indexOf(String(rawRole).toLowerCase()) >= 0,
    /* store.isAdmin de useClientMessagingStore.ts:398 (admin, superadmin, clients) */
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
    version: { display: displayVersion, tooltip: fullTooltip, buildDate: VERSION.buildDate }
  };
  document.dispatchEvent(new CustomEvent('mmproto:ready', { detail: window.MMProto }));
})();
