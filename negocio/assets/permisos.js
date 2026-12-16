/* ==========================================================================
   permisos.js — Modelo de perfiles, equipos y permisos (spec 05) · PROPUESTA
   Dueño: grupo A (capa de menú). Lo carga assets/proto.js antes de pintar el
   shell (las páginas solo incluyen proto.js). Sin red. Datos ficticios.

   Fuentes:
     - Spec 05 §3 (perfiles, niveles, equipos), §3.4 (transición rol de hoy),
       §5 (matriz perfil × funcionalidad con acción y alcance).
     - Spec 06 §5.1 (catálogo de funcionalidades, 38 filas) + R00 §5.2/§9.1
       (Reportes, PERM-50..57) = 46 filas.
   Notación de la matriz (spec 05): acción + alcance.
     Acción: V ver · E ver y editar · A aprobar · S solicitar · '-' sin acceso.
     Alcance: T todo · G sus equipos (grupo) · P lo asignado / propio.
   Expone window.MMPermisos (forma compatible con assets/admin-propuesta.js:
   { equipos, perfiles, personas, catalogo }) y helpers. La API pública para
   las pantallas es window.MMProto (ver assets/shell.md).
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Equipos (grupos). Cobranza existe en el modelo pero va oculto (P-ROL-12) ---------- */
  var EQUIPOS = [
    { id: 'ventas', nombre: 'Ventas', corto: 'Ventas', linea: 'Ventas', activo: true, horario: 'L a V 8:00–20:00 · S 9:00–14:00', cupo: 20, regla: 'Equitativo entre personas disponibles', sinAsignar: 14 },
    { id: 'ampliaciones', nombre: 'Ampliaciones', corto: 'Ampliaciones', linea: 'Clientes', activo: true, horario: 'L a V 9:00–19:00', cupo: 15, regla: 'Equitativo entre personas disponibles', sinAsignar: 6 },
    { id: 'sac', nombre: 'Atención a clientes', corto: 'SAC', linea: 'Clientes', activo: true, horario: 'L a D 8:00–22:00', cupo: 12, regla: 'Al menos cargado', sinAsignar: 9 },
    { id: 'cobranza', nombre: 'Cobranza', corto: 'Cobranza', linea: 'Clientes', activo: false, oculto: true, horario: '—', cupo: 15, regla: '—', sinAsignar: 0 }
  ];

  /* ---------- Niveles y perfiles (spec 05 §3) ---------- */
  var NIVELES = [
    { id: 'sistema', nombre: 'Sistema' },
    { id: 'direccion', nombre: 'Dirección' },
    { id: 'supervision', nombre: 'Supervisión' },
    { id: 'ejecucion', nombre: 'Ejecución' }
  ];
  var PERFILES_BASE = [
    { id: 'SA',  nombre: 'Superadministrador',                 nivel: 'Sistema',     equipo: null,           tipo: 'sistema' },
    { id: 'AP',  nombre: 'Administrador de la plataforma',     nivel: 'Sistema',     equipo: null,           tipo: 'predefinido' },
    { id: 'DIR', nombre: 'Director de área',                   nivel: 'Dirección',   equipo: null,           tipo: 'predefinido' },
    { id: 'SV',  nombre: 'Supervisor de Ventas',               nivel: 'Supervisión', equipo: 'ventas',       tipo: 'predefinido' },
    { id: 'EV',  nombre: 'Ejecutivo de Ventas',                nivel: 'Ejecución',   equipo: 'ventas',       tipo: 'predefinido' },
    { id: 'SAm', nombre: 'Supervisor de Ampliaciones',         nivel: 'Supervisión', equipo: 'ampliaciones', tipo: 'predefinido' },
    { id: 'EAm', nombre: 'Ejecutivo de Ampliaciones',          nivel: 'Ejecución',   equipo: 'ampliaciones', tipo: 'predefinido' },
    { id: 'SS',  nombre: 'Supervisor de Atención a clientes',  nivel: 'Supervisión', equipo: 'sac',          tipo: 'predefinido' },
    { id: 'AS',  nombre: 'Asesor de Atención a clientes',      nivel: 'Ejecución',   equipo: 'sac',          tipo: 'predefinido' },
    { id: 'SC',  nombre: 'Supervisor de Cobranza',             nivel: 'Supervisión', equipo: 'cobranza',     tipo: 'predefinido', oculto: true },
    { id: 'EC',  nombre: 'Ejecutivo de Cobranza',              nivel: 'Ejecución',   equipo: 'cobranza',     tipo: 'predefinido', oculto: true }
  ];
  var COLS = ['SA', 'AP', 'DIR', 'SV', 'EV', 'SAm', 'EAm', 'SS', 'AS', 'SC', 'EC'];

  /* ---------- Matriz spec 05 §5 (+ R00 §5.2 para PERM-50..57), al pie de la letra ----------
     Columnas: SA AP DIR SV EV SAm EAm SS AS SC EC. "(prop)" de la spec = valor propuesto, ya incluido. */
  var M = {
    /* Operación */
    'PERM-01': 'VT VT VG VG VP VG VP VG VP VG VP',   /* Ver conversaciones */
    'PERM-02': 'VT VT VG VG -  VG -  VG -  VG - ',   /* Cola sin asignar */
    'PERM-03': 'ET -  -  EG EP EG EP EG EP EG EP',   /* Responder, tomar y devolver a Moni */
    'PERM-04': 'ET -  EG EG -  EG -  EG -  EG - ',   /* Asignar y reasignar */
    'PERM-05': 'ET -  -  EG EP EG EP EG EP EG EP',   /* Tipificar y cerrar */
    'PERM-06': 'ET -  -  EG EP EG EP EG EP EG EP',   /* Respuestas rápidas (usar) */
    'PERM-07': 'ET -  -  EG EP EG EP EG EP EG EP',   /* Plantilla fuera de 24 h */
    'PERM-08': 'ET -  -  EG -  EG EG EG -  EG EG',   /* Iniciar conversación saliente */
    'PERM-09': 'VT VT VG VG VP -  -  -  -  -  - ',   /* Panel de prospecto */
    'PERM-10': 'VT VT VG -  -  -  -  VG VP VG VP',   /* Panel de servicio */
    'PERM-11': 'VT VT VG -  -  VG VP -  -  -  - ',   /* Panel de oferta */
    'PERM-12': 'VT VT VG VG VP VG VP VG VP VG VP',   /* Ficha completa */
    'PERM-13': 'VT -  VG VG EP -  -  -  -  -  - ',   /* Mis prospectos */
    'PERM-14': 'ET -  EG EG -  EG -  EG -  EG - ',   /* Exportar */
    'PERM-15': 'VT VT VG -  -  -  -  -  -  VG VP',   /* Panel de cobranza */
    'PERM-16': 'ET -  -  -  -  -  -  -  -  EG EP',   /* Promesas de pago y convenios */
    /* Supervisión */
    'PERM-20': 'VT VT VG VG -  VG -  VG -  VG - ',   /* Métricas del equipo */
    'PERM-21': 'VT VT VG VG -  VG -  VG -  VG - ',   /* Ver campañas */
    'PERM-22': 'ET -  AG EG -  EG -  -  -  EG - ',   /* Crear y lanzar campañas */
    'PERM-23': 'ET -  VG EG -  EG -  EG -  EG - ',   /* Auditoría QA */
    'PERM-24': 'ET ET VG EG -  EG -  EG -  EG - ',   /* Disponibilidad y cupo */
    /* Administración */
    'PERM-30': 'ET ET AG EG -  EG -  EG -  EG - ',   /* Tipificaciones */
    'PERM-31': 'ET ET AG EG -  EG -  EG -  EG - ',   /* Respuestas rápidas (catálogo) */
    'PERM-32': 'ET ET AG SG -  SG -  SG -  SG - ',   /* Plantillas de WhatsApp */
    'PERM-33': 'ET ET VG EG -  EG -  EG -  EG - ',   /* Flujos y journeys */
    'PERM-34': 'ET ET VG VG -  VG -  VG -  VG - ',   /* Atributos */
    'PERM-35': 'ET ET VG VG -  VG -  VG -  VG - ',   /* Reglas de asignación */
    'PERM-36': 'ET ET VG VG -  VG -  VG -  VG - ',   /* Mensajes iniciales */
    'PERM-37': 'ET ET VG VG -  VG -  VG -  VG - ',   /* Usuarios */
    'PERM-38': 'ET ET VG VG -  VG -  VG -  VG - ',   /* Equipos y colas */
    'PERM-39': 'ET ET -  -  -  -  -  -  -  -  - ',   /* Integraciones, webhooks y llaves */
    'PERM-40': 'ET ET VG VG -  VG -  VG -  VG - ',   /* Líneas de WhatsApp */
    'PERM-41': 'EP EP EP EP EP EP EP EP EP EP EP',   /* Mi cuenta */
    'PERM-42': 'VT VT VG VG -  VG -  VG -  VG - ',   /* Bitácora de auditoría */
    'PERM-43': 'ET ET -  -  -  -  -  -  -  -  - ',   /* Herramientas de prueba (ver nota de menú) */
    'PERM-44': 'ET ET -  -  -  -  -  -  -  -  - ',   /* Perfiles y permisos */
    /* Reportes (R00 §5.2, igual que reportes-propuesta.js) */
    'PERM-50': 'VT VT VG -  -  VG VP VG VP -  - ',   /* Ahora */
    'PERM-51': 'VT VT VG -  -  VG VP VG VP -  - ',   /* Niveles de servicio */
    'PERM-52': 'VT VT VG -  -  VG VP VG VP -  - ',   /* Asesores */
    'PERM-53': 'VT VT VG -  -  VG -  VG -  -  - ',   /* Bot y autogestión */
    'PERM-54': 'VT VT VG -  -  VG -  VG -  -  - ',   /* Campañas y plantillas */
    'PERM-55': 'VT VT VG -  -  VG -  VG -  -  - ',   /* Voz del cliente */
    'PERM-56': 'ET -  EG -  -  EG -  EG -  -  - ',   /* Descargar detalle */
    'PERM-57': 'ET -  EG -  -  EG -  EG -  -  - '    /* Descargar conversación completa */
  };
  var MATRIZ = {};
  COLS.forEach(function (p) { MATRIZ[p] = {}; });
  Object.keys(M).forEach(function (perm) {
    M[perm].trim().split(/\s+/).forEach(function (cell, i) {
      if (cell === '-') return;
      MATRIZ[COLS[i]][perm] = { accion: cell.charAt(0), alcance: cell.charAt(1) };
    });
  });
  /* Funcionalidades derivadas del catálogo de la spec 06 (aprobar / solicitar):
     APR-CAMP = A en PERM-22; APR-CAT = A en PERM-30/31; SOL-PLT = S en PERM-32. */
  COLS.forEach(function (p) {
    var m = MATRIZ[p];
    if (m['PERM-22'] && (m['PERM-22'].accion === 'A' || p === 'SA')) m['APR-CAMP'] = { accion: 'E', alcance: m['PERM-22'].alcance };
    if (m['PERM-30'] && (m['PERM-30'].accion === 'A' || p === 'SA' || p === 'AP')) m['APR-CAT'] = { accion: 'E', alcance: m['PERM-30'].alcance };
    if (m['PERM-32'] && m['PERM-32'].accion === 'S') m['SOL-PLT'] = { accion: 'E', alcance: m['PERM-32'].alcance };
  });

  /* ---------- Catálogo (spec 06 §5.1 + R00 §9.1) = 46 filas.
     { key, mod, name, perm, acts: ['V','H'], scopes } — misma forma que admin-propuesta.js ---------- */
  var CATALOGO = [
    {"mod":"Bandeja","name":"Ver conversaciones","key":"PERM-01","perm":"PERM-01","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Bandeja","name":"Cola sin asignar","key":"PERM-02","perm":"PERM-02","acts":["V"],"scopes":["T","G"]},
    {"mod":"Bandeja","name":"Responder, tomar y devolver a Moni","key":"PERM-03","perm":"PERM-03","acts":["H"],"scopes":["T","G","P"]},
    {"mod":"Bandeja","name":"Asignar y reasignar","key":"PERM-04","perm":"PERM-04","acts":["H"],"scopes":["T","G"]},
    {"mod":"Bandeja","name":"Tipificar y cerrar","key":"PERM-05","perm":"PERM-05","acts":["H"],"scopes":["T","G","P"]},
    {"mod":"Bandeja","name":"Usar respuestas rápidas","key":"PERM-06","perm":"PERM-06","acts":["H"],"scopes":["T","G","P"]},
    {"mod":"Bandeja","name":"Enviar plantilla de más de 24 h","key":"PERM-07","perm":"PERM-07","acts":["H"],"scopes":["T","G","P"]},
    {"mod":"Bandeja","name":"Iniciar conversación saliente","key":"PERM-08","perm":"PERM-08","acts":["H"],"scopes":["T","G"]},
    {"mod":"Bandeja","name":"Exportar","key":"PERM-14","perm":"PERM-14","acts":["H"],"scopes":["T","G"]},
    {"mod":"Datos del cliente","name":"Panel de prospecto","key":"PERM-09","perm":"PERM-09","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Datos del cliente","name":"Panel de servicio","key":"PERM-10","perm":"PERM-10","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Datos del cliente","name":"Panel de oferta","key":"PERM-11","perm":"PERM-11","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Datos del cliente","name":"Panel de cobranza","key":"PERM-15","perm":"PERM-15","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Datos del cliente","name":"Ficha completa","key":"PERM-12","perm":"PERM-12","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Prospectos","name":"Mis prospectos","key":"PERM-13","perm":"PERM-13","acts":["V","H"],"scopes":["T","G","P"]},
    {"mod":"Cobranza","name":"Promesas de pago y convenios","key":"PERM-16","perm":"PERM-16","acts":["V","H"],"scopes":["T","G","P"]},
    {"mod":"Métricas","name":"Métricas del equipo","key":"PERM-20","perm":"PERM-20","acts":["V"],"scopes":["T","G"]},
    {"mod":"Campañas","name":"Campañas","key":"PERM-22","perm":"PERM-21, 22","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Campañas","name":"Aprobar campañas","key":"APR-CAMP","perm":"PERM-22 (A)","acts":["H"],"scopes":["T","G"]},
    {"mod":"Calidad","name":"Auditoría QA","key":"PERM-23","perm":"PERM-23","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Equipo","name":"Disponibilidad y cupo","key":"PERM-24","perm":"PERM-24","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Catálogos","name":"Tipificaciones","key":"PERM-30","perm":"PERM-30","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Catálogos","name":"Respuestas rápidas","key":"PERM-31","perm":"PERM-31","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Catálogos","name":"Aprobar cambios de catálogo","key":"APR-CAT","perm":"PERM-30, 31 (A)","acts":["H"],"scopes":["T","G"]},
    {"mod":"Plantillas","name":"Solicitar alta","key":"SOL-PLT","perm":"PERM-32 (S)","acts":["H"],"scopes":["T","G"]},
    {"mod":"Plantillas","name":"Aprobar y dar de alta","key":"PERM-32","perm":"PERM-32 (E, A)","acts":["H"],"scopes":["T","G"]},
    {"mod":"Automatización","name":"Flujos y journeys","key":"PERM-33","perm":"PERM-33","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Datos","name":"Atributos","key":"PERM-34","perm":"PERM-34","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Atención","name":"Reglas de asignación","key":"PERM-35","perm":"PERM-35","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Atención","name":"Mensajes iniciales","key":"PERM-36","perm":"PERM-36","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Usuarios y acceso","name":"Usuarios","key":"PERM-37","perm":"PERM-37","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Usuarios y acceso","name":"Perfiles y permisos","key":"PERM-44","perm":"PERM-44","acts":["V","H"],"scopes":["T"]},
    {"mod":"Usuarios y acceso","name":"Equipos y colas","key":"PERM-38","perm":"PERM-38","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Usuarios y acceso","name":"Bitácora de auditoría","key":"PERM-42","perm":"PERM-42","acts":["V"],"scopes":["T","G"]},
    {"mod":"Integraciones","name":"Integraciones, webhooks y llaves","key":"PERM-39","perm":"PERM-39","acts":["V","H"],"scopes":["T"]},
    {"mod":"Integraciones","name":"Líneas de WhatsApp","key":"PERM-40","perm":"PERM-40","acts":["V","H"],"scopes":["T","G"]},
    {"mod":"Herramientas","name":"Herramientas de prueba (staging)","key":"PERM-43","perm":"PERM-43","acts":["H"],"scopes":["T"]},
    {"mod":"Mi cuenta","name":"Mi cuenta","key":"PERM-41","perm":"PERM-41","acts":["V","H"],"scopes":["P"]},
    {"mod":"Reportes","name":"Ahora (tiempo real)","key":"PERM-50","perm":"PERM-50","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Reportes","name":"Niveles de servicio","key":"PERM-51","perm":"PERM-51","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Reportes","name":"Asesores (estado y pausas)","key":"PERM-52","perm":"PERM-52","acts":["V"],"scopes":["T","G","P"]},
    {"mod":"Reportes","name":"Bot y autogestión","key":"PERM-53","perm":"PERM-53","acts":["V"],"scopes":["T","G"]},
    {"mod":"Reportes","name":"Campañas y plantillas","key":"PERM-54","perm":"PERM-54","acts":["V"],"scopes":["T","G"]},
    {"mod":"Reportes","name":"Voz del cliente","key":"PERM-55","perm":"PERM-55","acts":["V"],"scopes":["T","G"]},
    {"mod":"Reportes","name":"Descargar detalle","key":"PERM-56","perm":"PERM-56","acts":["H"],"scopes":["T","G"]},
    {"mod":"Reportes","name":"Descargar conversación completa","key":"PERM-57","perm":"PERM-57","acts":["H"],"scopes":["T","G"]}
  ];
  /* PERM-21 (Ver campañas) existe en la spec 05; en el catálogo de la spec 06 va junto con PERM-22 como "Campañas". */
  var NOMBRES = { 'PERM-21': 'Ver campañas', 'PERM-22': 'Crear y lanzar campañas' };
  CATALOGO.forEach(function (c) { if (!NOMBRES[c.key]) NOMBRES[c.key] = c.name; });

  /* ---------- Personas ficticias (mismas ids y nombres que admin-propuesta.js y reportes-propuesta.js).
     rolHoy = rol equivalente de hoy (spec 05 §3.4). AP y DIR no existen hoy: AP → superadmin;
     DIR → rol supervisor de su área (leads en Ventas, clients en SAC y Ampliaciones). ---------- */
  var PERSONAS = [
    { id: 'u-ana', nombre: 'Ana Torres', correo: 'ana.torres@ejemplo.mx', perfil: 'SA', equipos: [], jefe: null, estado: 'activo', ultimo: 'Hoy 09:12', rolHoy: 'superadmin' },
    { id: 'u-oscar', nombre: 'Óscar Gil', correo: 'oscar.gil@ejemplo.mx', perfil: 'AP', equipos: [], jefe: 'u-ana', estado: 'activo', ultimo: 'Hoy 08:40', rolHoy: 'superadmin' },
    { id: 'u-rodrigo', nombre: 'Rodrigo Campos', correo: 'rodrigo.campos@ejemplo.mx', perfil: 'DIR', equipos: ['ventas'], jefe: null, estado: 'activo', ultimo: 'Ayer 18:05', rolHoy: 'leads' },
    { id: 'u-monica', nombre: 'Mónica Vidal', correo: 'monica.vidal@ejemplo.mx', perfil: 'DIR', equipos: ['ampliaciones'], jefe: null, estado: 'activo', ultimo: 'Ayer 17:30', rolHoy: 'clients' },
    { id: 'u-patricia', nombre: 'Patricia Lozano', correo: 'patricia.lozano@ejemplo.mx', perfil: 'DIR', equipos: ['sac'], jefe: null, estado: 'activo', ultimo: 'Hoy 08:55', rolHoy: 'clients' },
    { id: 'u-beatriz', nombre: 'Beatriz Luna', correo: 'beatriz.luna@ejemplo.mx', perfil: 'SV', equipos: ['ventas'], jefe: 'u-rodrigo', estado: 'activo', ultimo: 'Hoy 08:01', rolHoy: 'leads' },
    { id: 'u-carla', nombre: 'Carla Méndez', correo: 'carla.mendez@ejemplo.mx', perfil: 'EV', equipos: ['ventas'], jefe: 'u-beatriz', estado: 'activo', ultimo: 'Hoy 08:05', rolHoy: 'ejecutivo_lead', abiertas: 11 },
    { id: 'u-raul', nombre: 'Raúl Ortiz', correo: 'raul.ortiz@ejemplo.mx', perfil: 'EV', equipos: ['ventas'], jefe: 'u-beatriz', estado: 'activo', ultimo: 'Hoy 07:52', rolHoy: 'vendedor', abiertas: 8 },
    { id: 'u-hugo', nombre: 'Hugo Vela', correo: 'hugo.vela@correo-personal.mx', perfil: 'EV', equipos: ['ventas'], jefe: 'u-beatriz', estado: 'activo', ultimo: 'Hace 3 días', rolHoy: 'comercial', abiertas: 4, fix: true },
    { id: 'u-sara', nombre: 'Sara Mora', correo: 'sara.mora@ejemplo.mx', perfil: 'SAm', equipos: ['ampliaciones'], jefe: 'u-monica', estado: 'activo', ultimo: 'Hoy 08:30', rolHoy: 'clients' },
    { id: 'u-elena', nombre: 'Elena Paz', correo: 'elena.paz@ejemplo.mx', perfil: 'EAm', equipos: ['ampliaciones'], jefe: 'u-sara', estado: 'activo', ultimo: 'Hoy 08:15', rolHoy: 'ejecutivo_client', abiertas: 7 },
    { id: 'u-diana', nombre: 'Diana Ríos', correo: 'diana.rios@ejemplo.mx', perfil: 'SS', equipos: ['sac'], jefe: 'u-patricia', estado: 'activo', ultimo: 'Hoy 07:58', rolHoy: 'clients' },
    { id: 'u-ivan', nombre: 'Iván Reyes', correo: 'ivan.reyes@ejemplo.mx', perfil: 'AS', equipos: ['sac'], jefe: 'u-diana', estado: 'activo', ultimo: 'Hoy 08:10', rolHoy: 'soporte', abiertas: 2 },
    { id: 'u-fer', nombre: 'Fer Soto', correo: 'fer.soto@ejemplo.mx', perfil: 'AS', equipos: ['sac', 'ampliaciones'], jefe: 'u-diana', estado: 'activo', ultimo: 'Ayer 19:40', rolHoy: 'ejecutivo_client', abiertas: 5 },
    { id: 'u-jose', nombre: 'José Lara', correo: 'jose.lara@ejemplo.mx', perfil: 'AS', equipos: ['sac'], jefe: 'u-diana', estado: 'suspendido', ultimo: 'Hace 12 días', rolHoy: 'postventa' },
    { id: 'u-tomas', nombre: 'Tomás Rey', correo: 'tomas.rey@ejemplo.mx', perfil: 'AS', equipos: [], jefe: null, estado: 'activo', ultimo: 'Hace 2 días', rolHoy: 'ejecutivo_client' },
    { id: 'u-nadia', nombre: 'Nadia Ruiz', correo: 'nadia.ruiz@ejemplo.mx', perfil: 'EV', equipos: ['ventas'], jefe: 'u-beatriz', estado: 'pendiente_acceso', ultimo: '—', rolHoy: null, alta: { por: 'Óscar Gil', aprobo: 'Rodrigo Campos', fecha: '2026-12-02' } },
    { id: 'u-iris', nombre: 'Iris Nava', correo: 'iris.nava@ejemplo.mx', perfil: 'AS', equipos: ['sac'], jefe: 'u-diana', estado: 'pendiente_aprobacion', ultimo: '—', rolHoy: null, alta: { por: 'Óscar Gil', porId: 'u-oscar', fecha: '2026-12-03' } }
  ];

  /* Selector "Prototipo › Personas (spec 05)": quiénes aparecen y en qué grupo (trazabilidad 4.3).
     Altas pendientes y suspendidos no inician sesión: quedan fuera del selector. */
  /* NEGOCIO (2026-12-16): Atención a clientes y Ampliaciones primero; Ventas (equipo comercial) como referencia. */
  var SELECTOR = [
    { grupo: 'Atención a clientes', ids: ['u-diana', 'u-ivan'] },
    { grupo: 'Ampliaciones', ids: ['u-sara', 'u-elena'] },
    { grupo: 'Atiende ambos equipos', ids: ['u-fer'] },
    { grupo: 'Ventas (equipo comercial)', ids: ['u-beatriz', 'u-carla'] },
    { grupo: 'Dirección', ids: ['u-patricia', 'u-monica', 'u-rodrigo'] },
    { grupo: 'Administración', ids: ['u-oscar', 'u-ana'] }
  ];
  var PERSONA_DEFAULT = 'u-diana';
  /* Persona sugerida al pasar de "Roles de hoy" a "Personas" (por rol normalizado) */
  var PERSONA_POR_ROL = { superadmin: 'u-ana', leads: 'u-beatriz', clients: 'u-diana', ejecutivo_lead: 'u-carla', ejecutivo_client: 'u-ivan' };

  function perfilDe(id) { for (var i = 0; i < PERFILES_BASE.length; i++) if (PERFILES_BASE[i].id === id) return PERFILES_BASE[i]; return null; }
  function personaDe(id) { for (var i = 0; i < PERSONAS.length; i++) if (PERSONAS[i].id === id) return PERSONAS[i]; return null; }
  function equipoDe(id) { for (var i = 0; i < EQUIPOS.length; i++) if (EQUIPOS[i].id === id) return EQUIPOS[i]; return null; }

  /* Perfiles en la forma de admin-propuesta.js: perms[key] = { view, do, scope } */
  var SOLO_HACER = {};
  CATALOGO.forEach(function (c) { if (c.acts.indexOf('V') < 0) SOLO_HACER[c.key] = true; });
  var PERFILES = PERFILES_BASE.map(function (p) {
    var perms = {};
    Object.keys(MATRIZ[p.id]).forEach(function (k) {
      var c = MATRIZ[p.id][k];
      if (c.accion === 'S') return; /* Solicitar vive en SOL-PLT */
      var key = k === 'PERM-21' ? 'PERM-22' : k;
      var cur = perms[key] || { view: false, scope: c.alcance };
      if (!SOLO_HACER[key]) cur.view = true;
      if (c.accion === 'E' || (k === 'PERM-32' && c.accion === 'A')) cur.do = true; /* A en 22/30/31 = lectura + APR-* */
      perms[key] = cur;
    });
    return { id: p.id, name: p.nombre, nombre: p.nombre, nivel: p.nivel, equipo: p.equipo, type: p.tipo, oculto: !!p.oculto, perms: perms };
  });

  window.MMPermisos = {
    version: '2026-12-03',
    equipos: EQUIPOS,
    niveles: NIVELES,
    perfiles: PERFILES,
    perfilesBase: PERFILES_BASE,
    personas: PERSONAS,
    catalogo: CATALOGO,
    nombres: NOMBRES,
    matriz: MATRIZ,
    columnas: COLS,
    selector: SELECTOR,
    personaDefault: PERSONA_DEFAULT,
    personaPorRol: PERSONA_POR_ROL,
    perfilDe: perfilDe,
    personaDe: personaDe,
    equipoDe: equipoDe
  };
})();
