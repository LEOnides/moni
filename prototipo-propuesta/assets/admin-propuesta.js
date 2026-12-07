/* =====================================================================
   assets/admin-propuesta.js · Administración, perfiles y acceso (grupo C)
   Prototipo de PROPUESTA del back office Moni. Sin red. Datos ficticios.

   Pantallas que atiende (por data-screen del <body>):
     p-admin, p-admin-catalogos, p-admin-equipos, p-admin-plantillas,
     p-perfiles, p-usuarios, p-mi-cuenta, p-bitacora, p-login-google

   CONTRATO CON EL SHELL (assets/proto.js, dueño: grupo A)
   - Si existe MMProto.can(perm, ctx) se usa; ctx = { accion: 'ver'|'hacer', equipo, asignadoA }.
     Debe devolver 'T' | 'G' | 'P' | null (true/false también se aceptan). Si devuelve undefined
     o no existe, se usa el modelo local de abajo (spec 05 + spec 06 + R00 §9.1).
     Como la API de A no distingue Ver/Hacer, para 'hacer' se exige además el check Hacer del perfil local.
   - Si existe MMProto.persona {id, nombre, perfil, equipos, jefe, rolHoy} se usa como "quién actúa";
     el selector "Actúas como" de esta capa se oculta. Escucha el evento 'mmproto:persona'.
   - Si existe MMProto.log(evento) se usa para la bitácora; si no, se escribe en
     localStorage['mmproto.bitacora'] (arreglo, más nuevo primero).
   - Si existe window.MMPermisos (o MMProto.permisos) con { equipos, perfiles, personas, catalogo }
     en la forma documentada abajo, reemplaza las semillas locales.
   - window.MMCatalogos (assets/catalogos.js) da las semillas de tipificaciones y respuestas rápidas
     (MMCatalogos.get: lo publicado o la semilla). Al publicar o aprobar, esta capa escribe
     localStorage['mmproto.catalogos'] = { dispositions, quick, templates } y la bandeja lo usa.

   CLAVES QUE USA ESTA CAPA
   - Permisos: PERM-01..16, 20..24, 30..44, 50..57 (spec 05 §5, spec 06 §5.1, R00 §9.1) y las
     funcionalidades propias de la spec 06: APR-CAMP (Aprobar campañas), APR-CAT (Aprobar cambios de
     catálogo), SOL-PLT (Plantillas · Solicitar alta). PERM-21/22 van juntos como "Campañas" (PERM-22).
   - Alcance: 'T' Todo · 'G' Sus equipos · 'P' Lo asignado.
   - Equipos: 'ventas' | 'ampliaciones' | 'sac' | 'cobranza' (oculto mientras no tenga personas, P-ROL-12).
   - Perfiles: SA, AP, DIR, SV, EV, SAm, EAm, SS, AS, SC, EC (+ a la medida 'C…').
   - Persona: { id, nombre, correo, perfil, equipos[], jefe, estado, ultimo, rolHoy, abiertas, fix, alta }.
     estado: 'activo' | 'pendiente_aprobacion' | 'pendiente_acceso' | 'suspendido' (con hasta opcional).
   - localStorage: 'mmadmin.v1.<colección>' (estado editable del prototipo), 'mmadmin.actor'
     (persona elegida en "Actúas como"), 'mmadmin.vercomo' ("Ver como"), 'mmproto.bitacora'.
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* 1. Modelo de datos (semillas). Reemplazable por MMPermisos/MMProto   */
  /* ------------------------------------------------------------------ */
  var EQUIPOS_SEMILLA = [
    { id: 'ventas', nombre: 'Ventas', corto: 'Ventas', linea: 'Ventas', activo: true, horario: 'L a V 8:00–20:00 · S 9:00–14:00', cupo: 20, regla: 'Equitativo entre personas disponibles', sinAsignar: 14 },
    { id: 'ampliaciones', nombre: 'Ampliaciones', corto: 'Ampliaciones', linea: 'Clientes', activo: true, horario: 'L a V 9:00–19:00', cupo: 15, regla: 'Equitativo entre personas disponibles', sinAsignar: 6 },
    { id: 'sac', nombre: 'Atención a clientes', corto: 'SAC', linea: 'Clientes', activo: true, horario: 'L a D 8:00–22:00', cupo: 12, regla: 'Al menos cargado', sinAsignar: 9 },
    { id: 'cobranza', nombre: 'Cobranza', corto: 'Cobranza', linea: 'Clientes', activo: false, oculto: true, horario: '—', cupo: 15, regla: '—', sinAsignar: 0 }
  ];

  /* Catálogo de funcionalidades: spec 06 §5.1 (38) + R00 §9.1 Reportes (8) = 46.
     { key, mod, name, perm, acts: ['V','H'], scopes: ['T','G','P'] } */
  var CATALOGO = [{"mod": "Bandeja", "name": "Ver conversaciones", "key": "PERM-01", "perm": "PERM-01", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Bandeja", "name": "Cola sin asignar", "key": "PERM-02", "perm": "PERM-02", "acts": ["V"], "scopes": ["T", "G"]}, {"mod": "Bandeja", "name": "Responder, tomar y devolver a Moni", "key": "PERM-03", "perm": "PERM-03", "acts": ["H"], "scopes": ["T", "G", "P"]}, {"mod": "Bandeja", "name": "Asignar y reasignar", "key": "PERM-04", "perm": "PERM-04", "acts": ["H"], "scopes": ["T", "G"]}, {"mod": "Bandeja", "name": "Tipificar y cerrar", "key": "PERM-05", "perm": "PERM-05", "acts": ["H"], "scopes": ["T", "G", "P"]}, {"mod": "Bandeja", "name": "Usar respuestas rápidas", "key": "PERM-06", "perm": "PERM-06", "acts": ["H"], "scopes": ["T", "G", "P"]}, {"mod": "Bandeja", "name": "Enviar plantilla de más de 24 h", "key": "PERM-07", "perm": "PERM-07", "acts": ["H"], "scopes": ["T", "G", "P"]}, {"mod": "Bandeja", "name": "Iniciar conversación saliente", "key": "PERM-08", "perm": "PERM-08", "acts": ["H"], "scopes": ["T", "G"]}, {"mod": "Bandeja", "name": "Exportar", "key": "PERM-14", "perm": "PERM-14", "acts": ["H"], "scopes": ["T", "G"]}, {"mod": "Datos del cliente", "name": "Panel de prospecto", "key": "PERM-09", "perm": "PERM-09", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Datos del cliente", "name": "Panel de servicio", "key": "PERM-10", "perm": "PERM-10", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Datos del cliente", "name": "Panel de oferta", "key": "PERM-11", "perm": "PERM-11", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Datos del cliente", "name": "Panel de cobranza", "key": "PERM-15", "perm": "PERM-15", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Datos del cliente", "name": "Ficha completa", "key": "PERM-12", "perm": "PERM-12", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Prospectos", "name": "Mis prospectos", "key": "PERM-13", "perm": "PERM-13", "acts": ["V", "H"], "scopes": ["T", "G", "P"]}, {"mod": "Cobranza", "name": "Promesas de pago y convenios", "key": "PERM-16", "perm": "PERM-16", "acts": ["V", "H"], "scopes": ["T", "G", "P"]}, {"mod": "Métricas", "name": "Métricas del equipo", "key": "PERM-20", "perm": "PERM-20", "acts": ["V"], "scopes": ["T", "G"]}, {"mod": "Campañas", "name": "Campañas", "key": "PERM-22", "perm": "PERM-21, 22", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Campañas", "name": "Aprobar campañas", "key": "APR-CAMP", "perm": "PERM-22 (A)", "acts": ["H"], "scopes": ["T", "G"]}, {"mod": "Calidad", "name": "Auditoría QA", "key": "PERM-23", "perm": "PERM-23", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Equipo", "name": "Disponibilidad y cupo", "key": "PERM-24", "perm": "PERM-24", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Catálogos", "name": "Tipificaciones", "key": "PERM-30", "perm": "PERM-30", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Catálogos", "name": "Respuestas rápidas", "key": "PERM-31", "perm": "PERM-31", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Catálogos", "name": "Aprobar cambios de catálogo", "key": "APR-CAT", "perm": "PERM-30, 31 (A)", "acts": ["H"], "scopes": ["T", "G"]}, {"mod": "Plantillas", "name": "Solicitar alta", "key": "SOL-PLT", "perm": "PERM-32 (S)", "acts": ["H"], "scopes": ["T", "G"]}, {"mod": "Plantillas", "name": "Aprobar y dar de alta", "key": "PERM-32", "perm": "PERM-32 (E, A)", "acts": ["H"], "scopes": ["T", "G"]}, {"mod": "Automatización", "name": "Flujos y journeys", "key": "PERM-33", "perm": "PERM-33", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Datos", "name": "Atributos", "key": "PERM-34", "perm": "PERM-34", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Atención", "name": "Reglas de asignación", "key": "PERM-35", "perm": "PERM-35", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Atención", "name": "Mensajes iniciales", "key": "PERM-36", "perm": "PERM-36", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Usuarios y acceso", "name": "Usuarios", "key": "PERM-37", "perm": "PERM-37", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Usuarios y acceso", "name": "Perfiles y permisos", "key": "PERM-44", "perm": "PERM-44", "acts": ["V", "H"], "scopes": ["T"]}, {"mod": "Usuarios y acceso", "name": "Equipos y colas", "key": "PERM-38", "perm": "PERM-38", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Usuarios y acceso", "name": "Bitácora de auditoría", "key": "PERM-42", "perm": "PERM-42", "acts": ["V"], "scopes": ["T", "G"]}, {"mod": "Integraciones", "name": "Integraciones, webhooks y llaves", "key": "PERM-39", "perm": "PERM-39", "acts": ["V", "H"], "scopes": ["T"]}, {"mod": "Integraciones", "name": "Líneas de WhatsApp", "key": "PERM-40", "perm": "PERM-40", "acts": ["V", "H"], "scopes": ["T", "G"]}, {"mod": "Herramientas", "name": "Herramientas de prueba (staging)", "key": "PERM-43", "perm": "PERM-43", "acts": ["H"], "scopes": ["T"]}, {"mod": "Mi cuenta", "name": "Mi cuenta", "key": "PERM-41", "perm": "PERM-41", "acts": ["V", "H"], "scopes": ["P"]}, {"mod": "Reportes", "name": "Ahora (tiempo real)", "key": "PERM-50", "perm": "PERM-50", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Reportes", "name": "Niveles de servicio", "key": "PERM-51", "perm": "PERM-51", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Reportes", "name": "Asesores (estado y pausas)", "key": "PERM-52", "perm": "PERM-52", "acts": ["V"], "scopes": ["T", "G", "P"]}, {"mod": "Reportes", "name": "Bot y autogestión", "key": "PERM-53", "perm": "PERM-53", "acts": ["V"], "scopes": ["T", "G"]}, {"mod": "Reportes", "name": "Campañas y plantillas", "key": "PERM-54", "perm": "PERM-54", "acts": ["V"], "scopes": ["T", "G"]}, {"mod": "Reportes", "name": "Voz del cliente", "key": "PERM-55", "perm": "PERM-55", "acts": ["V"], "scopes": ["T", "G"]}, {"mod": "Reportes", "name": "Descargar detalle", "key": "PERM-56", "perm": "PERM-56", "acts": ["H"], "scopes": ["T", "G"]}, {"mod": "Reportes", "name": "Descargar conversación completa", "key": "PERM-57", "perm": "PERM-57", "acts": ["H"], "scopes": ["T", "G"]}];

  /* Dependencias (PRF-RF-03 + R00 §9.2): marcar la clave activa también las de la lista (Ver). */
  var DEPS = { 'PERM-04': ['PERM-02'], 'PERM-03': ['PERM-01'], 'PERM-05': ['PERM-01'], 'PERM-06': ['PERM-01'], 'PERM-07': ['PERM-01'], 'PERM-08': ['PERM-01'],
    'APR-CAT': ['PERM-30'], 'PERM-56': ['PERM-51'], 'PERM-57': ['PERM-56'] };
  /* Módulos con datos de clientes: solo el Superadministrador otorga alcance "Todo" (PRF-RF-06.2). */
  var DATA_MODS = ['Bandeja', 'Datos del cliente', 'Prospectos', 'Cobranza', 'Reportes'];

  /* 11 perfiles predefinidos con la matriz de la spec 05 como valores de origen (+ Reportes R00 §5.2). */
  var PERFILES_ORIGEN = [{"id": "SA", "name": "Superadministrador", "type": "sistema", "perms": {"PERM-01": {"view": true, "scope": "T"}, "PERM-02": {"view": true, "scope": "T"}, "PERM-03": {"view": false, "do": true, "scope": "T"}, "PERM-04": {"view": false, "do": true, "scope": "T"}, "PERM-05": {"view": false, "do": true, "scope": "T"}, "PERM-06": {"view": false, "do": true, "scope": "T"}, "PERM-07": {"view": false, "do": true, "scope": "T"}, "PERM-08": {"view": false, "do": true, "scope": "T"}, "PERM-14": {"view": false, "do": true, "scope": "T"}, "PERM-09": {"view": true, "scope": "T"}, "PERM-10": {"view": true, "scope": "T"}, "PERM-11": {"view": true, "scope": "T"}, "PERM-15": {"view": true, "scope": "T"}, "PERM-12": {"view": true, "scope": "T"}, "PERM-13": {"view": true, "scope": "T"}, "PERM-16": {"view": true, "do": true, "scope": "T"}, "PERM-20": {"view": true, "scope": "T"}, "PERM-22": {"view": true, "do": true, "scope": "T"}, "APR-CAMP": {"do": true, "scope": "T"}, "PERM-23": {"view": true, "do": true, "scope": "T"}, "PERM-24": {"view": true, "do": true, "scope": "T"}, "PERM-30": {"view": true, "do": true, "scope": "T"}, "PERM-31": {"view": true, "do": true, "scope": "T"}, "APR-CAT": {"do": true, "scope": "T"}, "PERM-32": {"do": true, "scope": "T"}, "PERM-33": {"view": true, "do": true, "scope": "T"}, "PERM-34": {"view": true, "do": true, "scope": "T"}, "PERM-35": {"view": true, "do": true, "scope": "T"}, "PERM-36": {"view": true, "do": true, "scope": "T"}, "PERM-37": {"view": true, "do": true, "scope": "T"}, "PERM-44": {"view": true, "do": true, "scope": "T"}, "PERM-38": {"view": true, "do": true, "scope": "T"}, "PERM-42": {"view": true, "scope": "T"}, "PERM-39": {"view": true, "do": true, "scope": "T"}, "PERM-40": {"view": true, "do": true, "scope": "T"}, "PERM-43": {"view": false, "do": true, "scope": "T"}, "PERM-41": {"view": true, "do": true, "scope": "P"}, "PERM-50": {"view": true, "do": false, "scope": "T"}, "PERM-51": {"view": true, "do": false, "scope": "T"}, "PERM-52": {"view": true, "do": false, "scope": "T"}, "PERM-53": {"view": true, "do": false, "scope": "T"}, "PERM-54": {"view": true, "do": false, "scope": "T"}, "PERM-55": {"view": true, "do": false, "scope": "T"}, "PERM-56": {"view": true, "do": true, "scope": "T"}, "PERM-57": {"view": true, "do": true, "scope": "T"}}}, {"id": "AP", "name": "Administrador de la plataforma", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "T"}, "PERM-02": {"view": true, "scope": "T"}, "PERM-09": {"view": true, "scope": "T"}, "PERM-10": {"view": true, "scope": "T"}, "PERM-11": {"view": true, "scope": "T"}, "PERM-15": {"view": true, "scope": "T"}, "PERM-12": {"view": true, "scope": "T"}, "PERM-20": {"view": true, "scope": "T"}, "PERM-24": {"view": true, "do": true, "scope": "T"}, "PERM-30": {"view": true, "do": true, "scope": "T"}, "PERM-31": {"view": true, "do": true, "scope": "T"}, "APR-CAT": {"do": true, "scope": "T"}, "PERM-32": {"do": true, "scope": "T"}, "PERM-33": {"view": true, "do": true, "scope": "T"}, "PERM-34": {"view": true, "do": true, "scope": "T"}, "PERM-35": {"view": true, "do": true, "scope": "T"}, "PERM-36": {"view": true, "do": true, "scope": "T"}, "PERM-37": {"view": true, "do": true, "scope": "T"}, "PERM-44": {"view": true, "do": true, "scope": "T"}, "PERM-38": {"view": true, "do": true, "scope": "T"}, "PERM-42": {"view": true, "scope": "T"}, "PERM-39": {"view": true, "do": true, "scope": "T"}, "PERM-40": {"view": true, "do": true, "scope": "T"}, "PERM-43": {"view": false, "do": true, "scope": "T"}, "PERM-41": {"view": true, "do": true, "scope": "P"}, "PERM-22": {"view": true, "do": false, "scope": "T"}, "PERM-50": {"view": true, "do": false, "scope": "T"}, "PERM-51": {"view": true, "do": false, "scope": "T"}, "PERM-52": {"view": true, "do": false, "scope": "T"}, "PERM-53": {"view": true, "do": false, "scope": "T"}, "PERM-54": {"view": true, "do": false, "scope": "T"}, "PERM-55": {"view": true, "do": false, "scope": "T"}}}, {"id": "DIR", "name": "Director de área", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "G"}, "PERM-02": {"view": true, "scope": "G"}, "PERM-04": {"view": false, "do": true, "scope": "G"}, "PERM-14": {"view": false, "do": true, "scope": "G"}, "PERM-09": {"view": true, "scope": "G"}, "PERM-10": {"view": true, "scope": "G"}, "PERM-11": {"view": true, "scope": "G"}, "PERM-15": {"view": true, "scope": "G"}, "PERM-12": {"view": true, "scope": "G"}, "PERM-13": {"view": true, "scope": "G"}, "PERM-20": {"view": true, "scope": "G"}, "PERM-22": {"view": true, "scope": "G"}, "APR-CAMP": {"do": true, "scope": "G"}, "PERM-23": {"view": true, "scope": "G"}, "PERM-24": {"view": true, "scope": "G"}, "APR-CAT": {"do": true, "scope": "G"}, "PERM-32": {"do": true, "scope": "G"}, "PERM-33": {"view": true, "scope": "G"}, "PERM-34": {"view": true, "scope": "G"}, "PERM-35": {"view": true, "scope": "G"}, "PERM-36": {"view": true, "scope": "G"}, "PERM-37": {"view": true, "scope": "G"}, "PERM-38": {"view": true, "scope": "G"}, "PERM-42": {"view": true, "scope": "G"}, "PERM-40": {"view": true, "scope": "G"}, "PERM-41": {"view": true, "do": true, "scope": "P"}, "PERM-30": {"view": true, "do": false, "scope": "G"}, "PERM-31": {"view": true, "do": false, "scope": "G"}, "PERM-50": {"view": true, "do": false, "scope": "G"}, "PERM-51": {"view": true, "do": false, "scope": "G"}, "PERM-52": {"view": true, "do": false, "scope": "G"}, "PERM-53": {"view": true, "do": false, "scope": "G"}, "PERM-54": {"view": true, "do": false, "scope": "G"}, "PERM-55": {"view": true, "do": false, "scope": "G"}, "PERM-56": {"view": true, "do": true, "scope": "G"}, "PERM-57": {"view": true, "do": true, "scope": "G"}}}, {"id": "SV", "name": "Supervisor de Ventas", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "G"}, "PERM-02": {"view": true, "scope": "G"}, "PERM-03": {"view": false, "do": true, "scope": "G"}, "PERM-04": {"view": false, "do": true, "scope": "G"}, "PERM-05": {"view": false, "do": true, "scope": "G"}, "PERM-06": {"view": false, "do": true, "scope": "G"}, "PERM-07": {"view": false, "do": true, "scope": "G"}, "PERM-08": {"view": false, "do": true, "scope": "G"}, "PERM-14": {"view": false, "do": true, "scope": "G"}, "PERM-09": {"view": true, "scope": "G"}, "PERM-12": {"view": true, "scope": "G"}, "PERM-13": {"view": true, "scope": "G"}, "PERM-20": {"view": true, "scope": "G"}, "PERM-22": {"view": true, "do": true, "scope": "G"}, "PERM-23": {"view": true, "do": true, "scope": "G"}, "PERM-24": {"view": true, "do": true, "scope": "G"}, "PERM-30": {"view": true, "do": true, "scope": "G"}, "PERM-31": {"view": true, "do": true, "scope": "G"}, "SOL-PLT": {"do": true, "scope": "G"}, "PERM-33": {"view": true, "do": true, "scope": "G"}, "PERM-34": {"view": true, "scope": "G"}, "PERM-35": {"view": true, "scope": "G"}, "PERM-36": {"view": true, "scope": "G"}, "PERM-37": {"view": true, "scope": "G"}, "PERM-38": {"view": true, "scope": "G"}, "PERM-42": {"view": true, "scope": "G"}, "PERM-40": {"view": true, "scope": "G"}, "PERM-41": {"view": true, "do": true, "scope": "P"}}}, {"id": "EV", "name": "Ejecutivo de Ventas", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "P"}, "PERM-03": {"view": false, "do": true, "scope": "P"}, "PERM-05": {"view": false, "do": true, "scope": "P"}, "PERM-06": {"view": false, "do": true, "scope": "P"}, "PERM-07": {"view": false, "do": true, "scope": "P"}, "PERM-09": {"view": true, "scope": "P"}, "PERM-12": {"view": true, "scope": "P"}, "PERM-13": {"view": true, "do": true, "scope": "P"}, "PERM-41": {"view": true, "do": true, "scope": "P"}}}, {"id": "SAm", "name": "Supervisor de Ampliaciones", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "G"}, "PERM-02": {"view": true, "scope": "G"}, "PERM-03": {"view": false, "do": true, "scope": "G"}, "PERM-04": {"view": false, "do": true, "scope": "G"}, "PERM-05": {"view": false, "do": true, "scope": "G"}, "PERM-06": {"view": false, "do": true, "scope": "G"}, "PERM-07": {"view": false, "do": true, "scope": "G"}, "PERM-08": {"view": false, "do": true, "scope": "G"}, "PERM-14": {"view": false, "do": true, "scope": "G"}, "PERM-11": {"view": true, "scope": "G"}, "PERM-12": {"view": true, "scope": "G"}, "PERM-20": {"view": true, "scope": "G"}, "PERM-22": {"view": true, "do": true, "scope": "G"}, "PERM-23": {"view": true, "do": true, "scope": "G"}, "PERM-24": {"view": true, "do": true, "scope": "G"}, "PERM-30": {"view": true, "do": true, "scope": "G"}, "PERM-31": {"view": true, "do": true, "scope": "G"}, "SOL-PLT": {"do": true, "scope": "G"}, "PERM-33": {"view": true, "do": true, "scope": "G"}, "PERM-34": {"view": true, "scope": "G"}, "PERM-35": {"view": true, "scope": "G"}, "PERM-36": {"view": true, "scope": "G"}, "PERM-37": {"view": true, "scope": "G"}, "PERM-38": {"view": true, "scope": "G"}, "PERM-42": {"view": true, "scope": "G"}, "PERM-40": {"view": true, "scope": "G"}, "PERM-41": {"view": true, "do": true, "scope": "P"}, "PERM-50": {"view": true, "do": false, "scope": "G"}, "PERM-51": {"view": true, "do": false, "scope": "G"}, "PERM-52": {"view": true, "do": false, "scope": "G"}, "PERM-53": {"view": true, "do": false, "scope": "G"}, "PERM-54": {"view": true, "do": false, "scope": "G"}, "PERM-55": {"view": true, "do": false, "scope": "G"}, "PERM-56": {"view": true, "do": true, "scope": "G"}}}, {"id": "EAm", "name": "Ejecutivo de Ampliaciones", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "P"}, "PERM-03": {"view": false, "do": true, "scope": "P"}, "PERM-05": {"view": false, "do": true, "scope": "P"}, "PERM-06": {"view": false, "do": true, "scope": "P"}, "PERM-07": {"view": false, "do": true, "scope": "P"}, "PERM-08": {"view": false, "do": true, "scope": "G"}, "PERM-11": {"view": true, "scope": "P"}, "PERM-12": {"view": true, "scope": "P"}, "PERM-41": {"view": true, "do": true, "scope": "P"}, "PERM-50": {"view": true, "do": false, "scope": "P"}, "PERM-51": {"view": true, "do": false, "scope": "P"}, "PERM-52": {"view": true, "do": false, "scope": "P"}}}, {"id": "SS", "name": "Supervisor de Atención a clientes", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "G"}, "PERM-02": {"view": true, "scope": "G"}, "PERM-03": {"view": false, "do": true, "scope": "G"}, "PERM-04": {"view": false, "do": true, "scope": "G"}, "PERM-05": {"view": false, "do": true, "scope": "G"}, "PERM-06": {"view": false, "do": true, "scope": "G"}, "PERM-07": {"view": false, "do": true, "scope": "G"}, "PERM-08": {"view": false, "do": true, "scope": "G"}, "PERM-14": {"view": false, "do": true, "scope": "G"}, "PERM-10": {"view": true, "scope": "G"}, "PERM-12": {"view": true, "scope": "G"}, "PERM-20": {"view": true, "scope": "G"}, "PERM-22": {"view": true, "scope": "G"}, "PERM-23": {"view": true, "do": true, "scope": "G"}, "PERM-24": {"view": true, "do": true, "scope": "G"}, "PERM-30": {"view": true, "do": true, "scope": "G"}, "PERM-31": {"view": true, "do": true, "scope": "G"}, "SOL-PLT": {"do": true, "scope": "G"}, "PERM-33": {"view": true, "do": true, "scope": "G"}, "PERM-34": {"view": true, "scope": "G"}, "PERM-35": {"view": true, "scope": "G"}, "PERM-36": {"view": true, "scope": "G"}, "PERM-37": {"view": true, "scope": "G"}, "PERM-38": {"view": true, "scope": "G"}, "PERM-42": {"view": true, "scope": "G"}, "PERM-40": {"view": true, "scope": "G"}, "PERM-41": {"view": true, "do": true, "scope": "P"}, "PERM-50": {"view": true, "do": false, "scope": "G"}, "PERM-51": {"view": true, "do": false, "scope": "G"}, "PERM-52": {"view": true, "do": false, "scope": "G"}, "PERM-53": {"view": true, "do": false, "scope": "G"}, "PERM-54": {"view": true, "do": false, "scope": "G"}, "PERM-55": {"view": true, "do": false, "scope": "G"}, "PERM-56": {"view": true, "do": true, "scope": "G"}}}, {"id": "AS", "name": "Asesor de Atención a clientes", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "P"}, "PERM-03": {"view": false, "do": true, "scope": "P"}, "PERM-05": {"view": false, "do": true, "scope": "P"}, "PERM-06": {"view": false, "do": true, "scope": "P"}, "PERM-07": {"view": false, "do": true, "scope": "P"}, "PERM-10": {"view": true, "scope": "P"}, "PERM-12": {"view": true, "scope": "P"}, "PERM-41": {"view": true, "do": true, "scope": "P"}, "PERM-50": {"view": true, "do": false, "scope": "P"}, "PERM-51": {"view": true, "do": false, "scope": "P"}, "PERM-52": {"view": true, "do": false, "scope": "P"}}}, {"id": "SC", "name": "Supervisor de Cobranza", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "G"}, "PERM-02": {"view": true, "scope": "G"}, "PERM-03": {"view": false, "do": true, "scope": "G"}, "PERM-04": {"view": false, "do": true, "scope": "G"}, "PERM-05": {"view": false, "do": true, "scope": "G"}, "PERM-06": {"view": false, "do": true, "scope": "G"}, "PERM-07": {"view": false, "do": true, "scope": "G"}, "PERM-08": {"view": false, "do": true, "scope": "G"}, "PERM-14": {"view": false, "do": true, "scope": "G"}, "PERM-10": {"view": true, "scope": "G"}, "PERM-15": {"view": true, "scope": "G"}, "PERM-12": {"view": true, "scope": "G"}, "PERM-16": {"view": true, "do": true, "scope": "G"}, "PERM-20": {"view": true, "scope": "G"}, "PERM-22": {"view": true, "do": true, "scope": "G"}, "PERM-23": {"view": true, "do": true, "scope": "G"}, "PERM-24": {"view": true, "do": true, "scope": "G"}, "PERM-30": {"view": true, "do": true, "scope": "G"}, "PERM-31": {"view": true, "do": true, "scope": "G"}, "SOL-PLT": {"do": true, "scope": "G"}, "PERM-33": {"view": true, "do": true, "scope": "G"}, "PERM-34": {"view": true, "scope": "G"}, "PERM-35": {"view": true, "scope": "G"}, "PERM-36": {"view": true, "scope": "G"}, "PERM-37": {"view": true, "scope": "G"}, "PERM-38": {"view": true, "scope": "G"}, "PERM-42": {"view": true, "scope": "G"}, "PERM-40": {"view": true, "scope": "G"}, "PERM-41": {"view": true, "do": true, "scope": "P"}}}, {"id": "EC", "name": "Ejecutivo de Cobranza", "type": "predefinido", "perms": {"PERM-01": {"view": true, "scope": "P"}, "PERM-03": {"view": false, "do": true, "scope": "P"}, "PERM-05": {"view": false, "do": true, "scope": "P"}, "PERM-06": {"view": false, "do": true, "scope": "P"}, "PERM-07": {"view": false, "do": true, "scope": "P"}, "PERM-08": {"view": false, "do": true, "scope": "G"}, "PERM-10": {"view": true, "scope": "P"}, "PERM-15": {"view": true, "scope": "P"}, "PERM-12": {"view": true, "scope": "P"}, "PERM-16": {"view": true, "do": true, "scope": "P"}, "PERM-41": {"view": true, "do": true, "scope": "P"}}}];
  /* Si el grupo A cargó assets/permisos.js, su modelo (spec 05) es la fuente; lo de arriba queda como respaldo. */
  if (window.MMPermisos && Array.isArray(window.MMPermisos.catalogo) && window.MMPermisos.catalogo.length) CATALOGO = window.MMPermisos.catalogo;
  if (window.MMPermisos && Array.isArray(window.MMPermisos.perfiles) && window.MMPermisos.perfiles.length) PERFILES_ORIGEN = window.MMPermisos.perfiles;

  var NIVEL = { SA: 'Sistema', AP: 'Sistema', DIR: 'Dirección', SV: 'Supervisión', SAm: 'Supervisión', SS: 'Supervisión', SC: 'Supervisión', EV: 'Ejecución', EAm: 'Ejecución', AS: 'Ejecución', EC: 'Ejecución' };
  var PERFIL_EQUIPO = { SV: 'ventas', EV: 'ventas', SAm: 'ampliaciones', EAm: 'ampliaciones', SS: 'sac', AS: 'sac', SC: 'cobranza', EC: 'cobranza' };
  var PERFIL_COBRANZA = ['SC', 'EC'];

  /* Personas ficticias (correo de prueba ejemplo.mx; P-PRF-01: en producción solo multimoney.com). */
  var PERSONAS_SEMILLA = [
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

  /* Tabla 3.4 de la spec 05: rol de hoy → perfil y equipos el día de la migración. */
  var TRANSICION = {
    superadmin: { perfil: 'SA', equipos: 'todos', nota: 'Revisar quién pasa a Administrador de la plataforma' },
    admin: { perfil: 'SA', equipos: 'todos', nota: 'Igual que superadmin' },
    leads: { perfil: 'SV', equipos: 'ventas', nota: '—' },
    ejecutivo_lead: { perfil: 'EV', equipos: 'ventas', nota: 'Incluye alias seller, saler, vendedor, comercial, agente, ejecutivo' },
    vendedor: { perfil: 'EV', equipos: 'ventas', nota: 'Alias de ejecutivo_lead' },
    comercial: { perfil: 'EV', equipos: 'ventas', nota: 'Alias de ejecutivo_lead' },
    clients: { perfil: 'SS o SAm', equipos: 'sac, ampliaciones', nota: 'El administrador deja el perfil y equipo real' },
    ejecutivo_client: { perfil: 'AS o EAm', equipos: 'sac, ampliaciones', nota: 'Confirmar llamadas de bienvenida (P-ROL-04)' },
    soporte: { perfil: 'AS o EAm', equipos: 'sac, ampliaciones', nota: 'Alias de ejecutivo_client' },
    postventa: { perfil: 'AS o EAm', equipos: 'sac, ampliaciones', nota: 'Alias de ejecutivo_client' },
    user: { perfil: 'Sin perfil', equipos: 'ninguno', nota: 'Sin acceso hasta asignar perfil y equipo' }
  };

  /* Catálogos semilla (mismos textos que bandeja-propuesta.js / inboxCatalogs.ts del PR #6). */
  var OUTCOMES = { resuelto: 'Resuelto', negativo: 'Cierre negativo', pendiente_cliente: 'Queda esperando al cliente', pendiente_asesor: 'Queda pendiente para ti' };
  var TIPIF_SEMILLA = [
    ['v-interesado', 'Interesado · continúa su solicitud', 'pendiente_cliente', 'ventas', 132], ['v-info', 'Pide más información', 'pendiente_cliente', 'ventas', 88],
    ['v-completa', 'Solicitud completada', 'resuelto', 'ventas', 61], ['v-no-califica', 'No califica', 'negativo', 'ventas', 40], ['v-no-interesado', 'No le interesa', 'negativo', 'ventas', 57],
    ['s-saldo', 'Información de saldo o pago', 'resuelto', 'sac', 210], ['s-carta', 'Carta de cancelación enviada', 'resuelto', 'sac', 34], ['s-fiscales', 'Cambio de datos fiscales', 'pendiente_cliente', 'sac', 22],
    ['s-aclaracion', 'Aclaración de pago', 'pendiente_cliente', 'sac', 47], ['s-cobranza', 'Derivado a cobranza', 'resuelto', 'sac', 15], ['s-queja', 'Queja', 'pendiente_asesor', 'sac', 9],
    ['a-acepta', 'Acepta la ampliación', 'resuelto', 'ampliaciones', 73], ['a-app', 'Acepta · la toma en la app', 'resuelto', 'ampliaciones', 51], ['a-pensara', 'Lo va a pensar', 'pendiente_cliente', 'ampliaciones', 64],
    ['a-monto', 'El monto no le alcanza', 'negativo', 'ampliaciones', 18], ['a-no-elegible', 'No es elegible', 'negativo', 'ampliaciones', 12], ['a-no-interesado', 'No le interesa', 'negativo', 'ampliaciones', 29],
    ['x-equivocado', 'Número equivocado', 'negativo', null, 26], ['x-sin-respuesta', 'Spam o sin respuesta', 'negativo', null, 44]
  ];
  var RESP_SEMILLA = [
    ['hola', 'Hola {nombre}, soy {asesor} de MultiMoney. ¿En qué te ayudo?', null], ['gracias', 'Gracias por escribirnos, {nombre}. Aquí seguimos para lo que necesites.', null],
    ['docs', 'Para avanzar necesito tu INE y un comprobante de ingresos. Puedes mandarlos por aquí.', 'ventas'], ['tasa', 'La tasa depende de tu perfil. Antes de aceptar verás la tasa, el CAT y el pago mensual.', 'ventas'],
    ['carta', 'Tu carta de cancelación llega a tu correo registrado en 48 horas hábiles.', 'sac'], ['rfc', 'Mándanos tu constancia de situación fiscal por este medio y actualizamos tus datos.', 'sac'],
    ['pago', 'Los pagos se reflejan en 24 a 48 horas hábiles. Si pasó más tiempo, compárteme tu comprobante.', 'sac'],
    ['oferta', 'Tienes disponible una ampliación de {monto}. ¿La revisamos juntos?', 'ampliaciones'], ['app', 'Puedes tomarla directo desde la app de MultiMoney, en la sección de tu línea.', 'ampliaciones'],
    ['vigencia', 'La oferta está vigente hasta el {vigencia}.', 'ampliaciones']
  ];
  var VARIABLES = ['{nombre}', '{asesor}', '{monto}', '{vigencia}'];
  var PLANT_SEMILLA = [
    { id: 'pl-1', nombre: 'retomar_solicitud', equipo: 'ventas', categoria: 'Utilidad', cuerpo: 'Hola {{1}}, soy {{2}} de MultiMoney. ¿Seguimos con tu solicitud de crédito? Contesta este mensaje y te ayudo.', ejemplos: ['Lucía', 'Carla'], estado: 'aprobada', por: 'Beatriz Luna', fecha: '2026-10-14' },
    { id: 'pl-2', nombre: 'documentos_pendientes', equipo: 'ventas', categoria: 'Utilidad', cuerpo: 'Hola {{1}}, para terminar tu solicitud nos falta {{2}}. Puedes mandarlo por este chat.', ejemplos: ['Lucía', 'tu comprobante de ingresos'], estado: 'director', por: 'Beatriz Luna', porId: 'u-beatriz', fecha: '2026-12-02' },
    { id: 'pl-3', nombre: 'promo_fin_de_anio', equipo: 'ventas', categoria: 'Utilidad', cuerpo: 'Hola {{1}}, aprovecha tu línea de crédito este fin de año. Responde SÍ y te llamamos.', ejemplos: ['Lucía'], estado: 'rechazada', motivo: 'Meta la rechazó: el contenido es promocional y se mandó como Utilidad. Reenvíala como Marketing.', por: 'Beatriz Luna', fecha: '2026-11-20' },
    { id: 'pl-4', nombre: 'seguimiento_sac', equipo: 'sac', categoria: 'Utilidad', cuerpo: 'Hola {{1}}, retomo tu solicitud. ¿Sigue pendiente?', ejemplos: ['Jorge'], estado: 'aprobada', por: 'Diana Ríos', fecha: '2026-09-30' },
    { id: 'pl-5', nombre: 'recordatorio_pago', equipo: 'sac', categoria: 'Utilidad', cuerpo: 'Hola {{1}}, tu pago de {{2}} vence el {{3}}. Si ya pagaste, ignora este mensaje.', ejemplos: ['Jorge', '$1,250.00', '10 de diciembre'], estado: 'meta', por: 'Diana Ríos', fecha: '2026-12-01' },
    { id: 'pl-6', nombre: 'seguimiento_ampliacion', equipo: 'ampliaciones', categoria: 'Marketing', cuerpo: 'Hola {{1}}, tu ampliación de {{2}} sigue disponible hasta el {{3}}. ¿La revisamos?', ejemplos: ['Mariana', '$15,000', '31 de diciembre'], estado: 'aprobada', por: 'Sara Mora', fecha: '2026-11-05' },
    { id: 'pl-7', nombre: 'oferta_ampliacion_diciembre', equipo: 'ampliaciones', categoria: 'Marketing', cuerpo: 'Hola {{1}}, por tu buen historial tienes una ampliación de {{2}}. Tómala en la app o responde este mensaje.', ejemplos: ['Mariana', '$20,000'], estado: 'director', por: 'Sara Mora', porId: 'u-sara', fecha: '2026-12-03' }
  ];
  var PLANT_ESTADOS = { borrador: 'Borrador', director: 'Pendiente de aprobación del director', meta: 'En revisión de Meta', aprobada: 'Aprobada por Meta', rechazada: 'Rechazada', inactiva: 'Desactivada' };

  var SESIONES_SEMILLA = [
    { id: 's1', dispositivo: 'MacBook · Chrome', icono: 'laptop', lugar: 'Ciudad de México (aprox.)', inicio: 'Hoy 08:01', ultimo: 'Ahora', actual: true },
    { id: 's2', dispositivo: 'iPhone · Safari', icono: 'smartphone', lugar: 'Ciudad de México (aprox.)', inicio: 'Ayer 21:14', ultimo: 'Ayer 22:03' },
    { id: 's3', dispositivo: 'Windows · Edge', icono: 'monitor', lugar: 'Guadalajara (aprox.)', inicio: '01/12/2026 09:30', ultimo: '01/12/2026 13:12' }
  ];

  /* Bitácora semilla (eventos de auditoría ficticios, más nuevo primero en pantalla). */
  var BITACORA_SEMILLA = [
    { id: 'b-01', fecha: '2026-12-03T09:05:00-06:00', actor: { nombre: 'Óscar Gil', perfil: 'AP' }, tipo: 'usuarios', accion: 'Dio de alta a una persona', objeto: 'Iris Nava · iris.nava@ejemplo.mx', equipo: 'sac', antes: '—', despues: 'Asesor de Atención a clientes · sac · Pendiente de aprobación' },
    { id: 'b-02', fecha: '2026-12-03T08:58:00-06:00', actor: { nombre: 'Óscar Gil', perfil: 'AP' }, tipo: 'lectura', accion: 'Abrió una conversación en solo lectura', objeto: 'Conversación #48213 (SAC)', equipo: 'sac', antes: '—', despues: 'Soporte: revisión de plantilla enviada' },
    { id: 'b-03', fecha: '2026-12-03T08:41:00-06:00', actor: { nombre: 'Sara Mora', perfil: 'SAm' }, tipo: 'plantillas', accion: 'Solicitó una plantilla de WhatsApp', objeto: 'oferta_ampliacion_diciembre', equipo: 'ampliaciones', antes: '—', despues: 'Pendiente de aprobación del director' },
    { id: 'b-04', fecha: '2026-12-02T19:12:00-06:00', actor: { nombre: '—', perfil: '' }, tipo: 'acceso', accion: 'Acceso rechazado', objeto: 'lucia.soto@correo-personal.mx', equipo: null, antes: '—', despues: 'Motivo: otro dominio' },
    { id: 'b-05', fecha: '2026-12-02T17:20:00-06:00', actor: { nombre: 'Rodrigo Campos', perfil: 'DIR' }, tipo: 'usuarios', accion: 'Aprobó un alta', objeto: 'Nadia Ruiz · nadia.ruiz@ejemplo.mx', equipo: 'ventas', antes: 'Pendiente de aprobación', despues: 'Pendiente de primer acceso' },
    { id: 'b-06', fecha: '2026-12-02T12:30:00-06:00', actor: { nombre: 'Diana Ríos', perfil: 'SS' }, tipo: 'catalogos', accion: 'Propuso un cambio de tipificación', objeto: 'Aclaración de pago', equipo: 'sac', antes: 'Queda esperando al cliente', despues: 'Queda pendiente para ti' },
    { id: 'b-07', fecha: '2026-12-02T12:45:00-06:00', actor: { nombre: 'Patricia Lozano', perfil: 'DIR' }, tipo: 'catalogos', accion: 'Rechazó un cambio de catálogo', objeto: 'Aclaración de pago', equipo: 'sac', antes: 'Queda esperando al cliente', despues: 'Sin cambio · Motivo: el cliente debe mandar su comprobante' },
    { id: 'b-08', fecha: '2026-12-01T16:02:00-06:00', actor: { nombre: 'Ana Torres', perfil: 'SA' }, tipo: 'perfiles', accion: 'Cambió permisos de un perfil', objeto: 'Ejecutivo de Ampliaciones', equipo: null, antes: 'Métricas del equipo: Sin acceso', despues: 'Métricas del equipo: Ver · Sus equipos' },
    { id: 'b-09', fecha: '2026-12-01T11:15:00-06:00', actor: { nombre: 'Óscar Gil', perfil: 'AP' }, tipo: 'usuarios', accion: 'Desactivó a una persona', objeto: 'José Lara · jose.lara@ejemplo.mx', equipo: 'sac', antes: 'Activo', despues: 'Suspendido (indefinido) · 3 conversaciones regresaron a la cola de SAC' },
    { id: 'b-10', fecha: '2026-11-30T10:00:00-06:00', actor: { nombre: 'Beatriz Luna', perfil: 'SV' }, tipo: 'equipos', accion: 'Cambió el cupo de una persona', objeto: 'Raúl Ortiz', equipo: 'ventas', antes: 'Cupo 15', despues: 'Cupo 20' },
    { id: 'b-11', fecha: '2026-11-29T22:41:00-06:00', actor: { nombre: 'Ana Torres', perfil: 'SA' }, tipo: 'emergencia', accion: 'Entró con la cuenta de emergencia', objeto: 'emergencia@ejemplo.mx', equipo: null, antes: '—', despues: 'Google no disponible · alerta enviada a seguridad' },
    { id: 'b-12', fecha: '2026-11-28T09:30:00-06:00', actor: { nombre: 'Mónica Vidal', perfil: 'DIR' }, tipo: 'exportacion', accion: 'Exportó conversaciones', objeto: 'Bandeja Ampliaciones · 01/11–27/11', equipo: 'ampliaciones', antes: '—', despues: '1,284 filas · CSV' },
    { id: 'b-13', fecha: '2026-11-27T13:05:00-06:00', actor: { nombre: 'Ana Torres', perfil: 'SA' }, tipo: 'configuracion', accion: 'Cambió una regla de asignación', objeto: 'Asignación de conversaciones (Ventas)', equipo: 'ventas', antes: 'Aleatorio', despues: 'Equitativo entre personas disponibles' }
  ];
  var TIPOS_BITACORA = { usuarios: 'Usuarios', perfiles: 'Perfiles y permisos', catalogos: 'Catálogos', plantillas: 'Plantillas', equipos: 'Equipos y disponibilidad', configuracion: 'Configuración', acceso: 'Accesos', lectura: 'Lectura de conversaciones', exportacion: 'Exportaciones', emergencia: 'Cuenta de emergencia' };

  /* Índice /admin: 18 tarjetas del PR #7 (adminSections.ts) + las nuevas de la propuesta.
     perm = permiso que la filtra (ADM-RF-12); equipos = equipos a los que aplica (ADM-RF-10);
     settings = destino en /settings (solo SA y AP lo abren; el resto ve un resumen en solo lectura). */
  var ADMIN_SECTIONS = [
    { id: 'acceso', title: 'Personas y acceso', icon: 'users', entries: [
      { id: 'usuarios', title: 'Usuarios y roles', description: 'Da de alta, edita o desactiva asesores y supervisores.', icon: 'user-cog', href: 'p-usuarios.html', perm: 'PERM-37', marca: 'Cambia', why: 'Alta con perfil y equipos, sin contraseña (spec 06). La pantalla de hoy sigue en p-usr.html.', gap: 'B18, B17' },
      { id: 'perfiles', title: 'Perfiles y permisos', description: 'Decide con checks qué ve y qué hace cada perfil.', icon: 'list-checks', href: 'p-perfiles.html', perm: 'PERM-44', marca: 'Nuevo', why: 'Tarjeta nueva (ADM-RF-11, PRF-RF-02).', gap: 'B17' },
      { id: 'grupos', title: 'Grupos y colas', description: 'Ventas, SAC y Ampliaciones; un asesor puede estar en varios.', icon: 'users', href: 'p-admin-equipos.html', perm: 'PERM-38', marca: 'Nuevo', why: 'En el PR #7 era "Próximamente" (B03).', gap: 'B03' },
      { id: 'seguridad', title: 'Seguridad', description: 'Sesiones y verificación en dos pasos.', icon: 'shield-check', href: 'p-aj-v.html?tab=security', settings: true, soloSA: true },
      { id: 'bitacora', title: 'Bitácora de auditoría', description: 'Quién cambió qué, cuándo, y el antes y después.', icon: 'scroll-text', href: 'p-bitacora.html', perm: 'PERM-42', marca: 'Nuevo', why: 'Tarjeta nueva (PERM-42, ROL-RNF-02).', gap: 'B24' },
      { id: 'micuenta', title: 'Mi cuenta', description: 'Tus datos, tu perfil y tus sesiones abiertas.', icon: 'user', href: 'p-mi-cuenta.html', perm: 'PERM-41', marca: 'Nuevo', why: 'Tarjeta nueva (PERM-41).' }
    ] },
    { id: 'atencion', title: 'Atención', icon: 'messages-square', entries: [
      { id: 'asignacion', title: 'Asignación de conversaciones', description: 'Reglas de reparto entre asesores y cuándo se asigna.', icon: 'shuffle', href: 'p-aj-v.html?tab=assignments', line: 'Ventas', settings: true, perm: 'PERM-35', gap: 'B02' },
      { id: 'disponibilidad', title: 'Disponibilidad y cupo del equipo', description: 'Quién recibe conversaciones y cuántas puede llevar.', icon: 'clock', href: 'p-admin-equipos.html?tab=disponibilidad', perm: 'PERM-24', marca: 'Nuevo', why: 'Tarjeta nueva (tabla 3.1, PERM-24).', gap: 'B02, B28' },
      { id: 'tipificaciones', title: 'Tipificaciones', description: 'Catálogo por línea para cerrar conversaciones.', icon: 'tag', href: 'p-admin-catalogos.html?tab=tipificaciones', perm: 'PERM-30', aprueba: 'APR-CAT', marca: 'Nuevo', why: 'En el PR #7 era "Próximamente" (B07).', gap: 'B07' },
      { id: 'respuestas', title: 'Respuestas rápidas', description: 'Textos que el asesor inserta con «/».', icon: 'zap', href: 'p-admin-catalogos.html?tab=respuestas', perm: 'PERM-31', aprueba: 'APR-CAT', marca: 'Nuevo', why: 'En el PR #7 era "Próximamente" (B11).', gap: 'B11' },
      { id: 'plantillas', title: 'Plantillas de WhatsApp', description: 'Solicita, aprueba y consulta plantillas de Meta.', icon: 'layout-template', href: 'p-admin-plantillas.html', perm: 'PERM-32', solicita: 'SOL-PLT', marca: 'Nuevo', why: 'Tarjeta nueva (tabla 3.1, PERM-32).', gap: 'C14' },
      { id: 'saludos-ventas', title: 'Mensajes iniciales', description: 'Lo primero que recibe un prospecto.', icon: 'message-square-quote', href: 'p-aj-v.html?tab=greetings', line: 'Ventas', equipos: ['ventas'], settings: true, perm: 'PERM-36' },
      { id: 'saludos-clientes', title: 'Mensajes iniciales', description: 'Lo primero que recibe un cliente.', icon: 'message-square-quote', href: 'p-aj-c.html?tab=greetings_clients', line: 'Clientes', equipos: ['sac', 'ampliaciones', 'cobranza'], settings: true, perm: 'PERM-36' },
      { id: 'segmentos', title: 'Segmentos y recordatorios', description: 'Seguimiento automático por segmento de prospecto.', icon: 'alarm-clock', href: 'p-aj-v.html?tab=segmentos', line: 'Ventas', equipos: ['ventas'], settings: true, perm: 'PERM-36' },
      { id: 'voz', title: 'Cola de voz', description: 'Orden de llamadas a prospectos.', icon: 'list-ordered', href: 'p-aj-v.html?tab=voice_queue', line: 'Ventas', equipos: ['ventas'], settings: true, perm: 'PERM-35' }
    ] },
    { id: 'agentes', title: 'Agentes y flujos', icon: 'workflow', entries: [
      { id: 'flujos-ventas', title: 'Flujos de campaña', description: 'Journeys y mensajes automáticos para prospectos.', icon: 'workflow', href: 'p-flujos.html', line: 'Ventas', equipos: ['ventas'], perm: 'PERM-33' },
      { id: 'flujos-clientes', title: 'Flujos de campaña', description: 'Journeys de bienvenida y seguimiento a clientes.', icon: 'workflow', href: 'p-flujos.html?seccion=clients', line: 'Clientes', equipos: ['sac', 'ampliaciones', 'cobranza'], perm: 'PERM-33' }
    ] },
    { id: 'datos', title: 'Datos', icon: 'database', entries: [
      { id: 'atributos-ventas', title: 'Atributos', description: 'Campos del prospecto y su origen.', icon: 'database', href: 'p-atr-v.html', line: 'Ventas', equipos: ['ventas'], perm: 'PERM-34' },
      { id: 'atributos-clientes', title: 'Atributos', description: 'Campos del cliente y su origen.', icon: 'database', href: 'p-atr-c.html', line: 'Clientes', equipos: ['sac', 'ampliaciones', 'cobranza'], perm: 'PERM-34' }
    ] },
    { id: 'integraciones', title: 'Integraciones', icon: 'network', entries: [
      { id: 'webhooks-ventas', title: 'Webhooks e integraciones', description: 'Meta, Flowise, ElevenLabs, Telnyx, HubSpot y Slack.', icon: 'webhook', href: 'p-aj-v.html?tab=webhook', line: 'Ventas', settings: true, perm: 'PERM-39' },
      { id: 'webhooks-clientes', title: 'Webhooks e integraciones', description: 'Conexiones del flujo de clientes.', icon: 'webhook', href: 'p-aj-c.html?tab=webhook_clients', line: 'Clientes', settings: true, perm: 'PERM-39' },
      { id: 'api-keys', title: 'Llaves de API', description: 'Acceso de sistemas externos al flujo de clientes.', icon: 'key-round', href: 'p-aj-c.html?tab=api_keys_clients', line: 'Clientes', settings: true, perm: 'PERM-39' },
      { id: 'lineas', title: 'Líneas de WhatsApp', description: 'Número principal y líneas de campaña por área.', icon: 'smartphone', perm: 'PERM-40', gap: 'C01', soon: true }
    ] }
  ];


  /* ------------------------------------------------------------------ */
  /* 2. Utilidades                                                        */
  /* ------------------------------------------------------------------ */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function ic(name, cls) { return '<svg class="mm-icon' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"/></svg>'; }
  function initials(n) { return String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('') || 'U'; }
  function uid(p) { return (p || 'x') + '-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fmtFecha(iso) {
    if (!iso) return '—';
    var d = new Date(iso); if (isNaN(d)) return String(iso);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function fmtDia(iso) { if (!iso) return '—'; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }
  var P = function () { return window.MMProto || null; };
  var SCREEN = document.body.getAttribute('data-screen') || '';
  var QS = new URLSearchParams(location.search);

  /* ------------------------------------------------------------------ */
  /* 3. Estado editable (localStorage), con fuente externa si existe      */
  /* ------------------------------------------------------------------ */
  var LS = 'mmadmin.v1.';
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(name, seed) { var v = lsGet(LS + name); if (v) { try { return JSON.parse(v); } catch (e) {} } return clone(seed()); }
  function persist(name) { lsSet(LS + name, JSON.stringify(S[name])); if (name === 'tipif' || name === 'resp' || name === 'plant') publishCatalogos(); }
  /* Publicación a la bandeja (integración 2026-12-03): lo publicado de Administración se escribe en
     localStorage['mmproto.catalogos'] con la forma de assets/catalogos.js (MMCatalogos.get), que es lo que lee la bandeja.
     Solo lo publicado: activo y sin alta pendiente; un cambio pendiente sigue con la versión anterior hasta aprobarse. */
  var LS_PUB = 'mmproto.catalogos';
  function publishCatalogos() {
    var cur = {}; try { cur = JSON.parse(lsGet(LS_PUB) || 'null') || {}; } catch (e) { cur = {}; }
    var pub = function (x) { return x.activo && !(x.pend && x.pend.accion === 'alta'); };
    cur.dispositions = S.tipif.filter(pub).map(function (x) { return { id: x.id, label: x.label, outcome: x.outcome, line: x.line == null ? null : x.line }; });
    cur.quick = S.resp.filter(pub).map(function (x) { return { shortcut: x.shortcut, text: x.text, line: x.line == null ? null : x.line }; });
    var seedT = (CAT_EXT && CAT_EXT.SEED && CAT_EXT.SEED.templates) || [];
    cur.templates = S.plant.filter(function (t) { return t.estado === 'aprobada'; }).map(function (t) {
      var sd = seedT.filter(function (x) { return x.name === t.nombre; })[0];
      var n = ((t.cuerpo || '').match(/\{\{\d+\}\}/g) || []).length;
      var vars = sd && sd.variables && sd.variables.length === n ? sd.variables.slice() : (t.ejemplos || []).slice(0, n).map(function (e, i) { return 'Variable ' + (i + 1) + ' (ej. ' + e + ')'; });
      while (vars.length < n) vars.push('Variable ' + (vars.length + 1));
      return { name: t.nombre, line: t.equipo, status: 'aprobada', body: t.cuerpo, variables: vars };
    });
    lsSet(LS_PUB, JSON.stringify(cur));
  }
  var EXT = window.MMPermisos || (window.MMProto && window.MMProto.permisos) || null;
  var CAT_EXT = window.MMCatalogos || null;

  function seedPerfiles() {
    var src = (EXT && EXT.perfiles) || PERFILES_ORIGEN;
    return src.map(function (p) { return { id: p.id, name: p.name || p.nombre, type: p.type || p.tipo || 'predefinido', descripcion: p.descripcion || '', perms: clone(p.perms || {}), activo: p.activo !== false, actualizado: '2026-12-01', actualizadoPor: 'Ana Torres' }; });
  }
  function seedPersonas() { return clone((EXT && EXT.personas) || PERSONAS_SEMILLA).map(function (u) { u.equipos = u.equipos || []; return u; }); }
  function seedEquipos() { return clone((EXT && EXT.equipos) || EQUIPOS_SEMILLA).map(function (e, i) { return Object.assign({}, EQUIPOS_SEMILLA[i] || {}, e); }); }
  /* Semillas: el catálogo vigente de la bandeja (MMCatalogos.get = publicado o semilla de assets/catalogos.js).
     Los usos de 30 días son ficticios y salen de la copia local por id. */
  function seedTipif() {
    var usos = {}; TIPIF_SEMILLA.forEach(function (d) { usos[d[0]] = d[4]; });
    var src = CAT_EXT && typeof CAT_EXT.get === 'function' ? CAT_EXT.get('dispositions').map(function (d) { return [d.id, d.label, d.outcome, d.line == null ? null : d.line, usos[d.id] || 0]; }) : TIPIF_SEMILLA;
    return src.map(function (d) { return { id: d[0], label: d[1], outcome: d[2], line: d[3], usos: d[4] || 0, activo: true, pend: null }; });
  }
  function seedResp() {
    var src = CAT_EXT && typeof CAT_EXT.get === 'function' ? CAT_EXT.get('quick').map(function (q) { return [q.shortcut, q.text, q.line == null ? null : q.line]; }) : RESP_SEMILLA;
    return src.map(function (q, i) { return { id: 'r-' + q[0] + '-' + (q[2] || 'comun'), shortcut: q[0], text: q[1], line: q[2], usos: 30 + i * 7, activo: true, pend: null }; });
  }
  function seedPlant() { return clone(PLANT_SEMILLA); }
  function seedDispon() {
    var o = {}; PERSONAS_SEMILLA.forEach(function (u, i) { if (NIVEL[u.perfil] === 'Ejecución') o[u.id] = { recibe: u.estado === 'activo', cupo: u.perfil === 'EV' ? 20 : u.perfil === 'EAm' ? 15 : 12, pausa: i % 5 === 3 }; }); return o;
  }
  function seedSesiones() { return clone(SESIONES_SEMILLA); }

  var S = {
    perfiles: load('perfiles', seedPerfiles),
    personas: load('personas', seedPersonas),
    equipos: load('equipos', seedEquipos),
    tipif: load('tipif', seedTipif),
    resp: load('resp', seedResp),
    plant: load('plant', seedPlant),
    dispon: load('dispon', seedDispon),
    sesiones: load('sesiones', seedSesiones)
  };
  function resetData() {
    Object.keys(S).forEach(function (k) { lsSet(LS + k, null); });
    lsSet('mmadmin.vercomo', null);
    lsSet('mmproto.catalogos', null); /* la bandeja vuelve a la semilla de assets/catalogos.js */
    try {
      var arr = JSON.parse(lsGet('mmproto.bitacora') || '[]').filter(function (e) { return e && e.origen !== 'admin-propuesta'; });
      lsSet('mmproto.bitacora', JSON.stringify(arr));
    } catch (e) {}
    location.reload();
  }

  var ORIGEN = {}; PERFILES_ORIGEN.forEach(function (p) { ORIGEN[p.id] = p; });
  function perfil(id) { return S.perfiles.filter(function (p) { return p.id === id; })[0] || null; }
  function perfilNombre(id) { var p = perfil(id); return p ? p.name : (id || 'Sin perfil'); }
  function persona(id) { return S.personas.filter(function (u) { return u.id === id; })[0] || null; }
  function equipo(id) { return S.equipos.filter(function (e) { return e.id === id; })[0] || null; }
  function equipoNombre(id) { var e = equipo(id); return e ? e.nombre : (id || '—'); }
  function equiposVisibles() { return S.equipos.filter(function (e) { return e.activo || S.personas.some(function (u) { return u.equipos.indexOf(e.id) >= 0; }); }); }
  function cat(key) { return CATALOGO.filter(function (f) { return f.key === key; })[0]; }
  function usuariosDe(pid) { return S.personas.filter(function (u) { return u.perfil === pid && u.estado === 'activo'; }).length; }

  /* ------------------------------------------------------------------ */
  /* 4. Quién actúa, can() y bitácora                                     */
  /* ------------------------------------------------------------------ */
  var ROL_A_PERSONA = { superadmin: 'u-ana', leads: 'u-beatriz', clients: 'u-diana', ejecutivo_lead: 'u-carla', ejecutivo_client: 'u-ivan', user: 'u-ana' };
  var PERFIL_ALIAS = { superadministrador: 'SA', superadmin: 'SA', administrador_plataforma: 'AP', admin_plataforma: 'AP', director: 'DIR', director_area: 'DIR',
    supervisor_ventas: 'SV', ejecutivo_ventas: 'EV', supervisor_ampliaciones: 'SAm', ejecutivo_ampliaciones: 'EAm', supervisor_sac: 'SS', asesor_sac: 'AS', supervisor_cobranza: 'SC', ejecutivo_cobranza: 'EC' };
  function mapPerfil(v) {
    if (!v) return null; if (typeof v === 'object') v = v.id || v.codigo || v.name;
    if (perfil(v)) return v;
    var k = norm(v).replace(/[^a-z0-9]+/g, '_');
    if (PERFIL_ALIAS[k]) return PERFIL_ALIAS[k];
    var byName = S.perfiles.filter(function (p) { return norm(p.name) === norm(v); })[0];
    return byName ? byName.id : null;
  }
  function verComo() { try { var v = JSON.parse(lsGet('mmadmin.vercomo') || 'null'); return v && v.perfil ? v : null; } catch (e) { return null; } }
  function externaPersona() { var p = P(); if (!p || !p.persona) return null; var v = typeof p.persona === 'function' ? p.persona() : p.persona; if (typeof v === 'string') v = { id: v }; if (v && p.mode && p.mode === 'roles') return null; return v && v.id ? v : null; }
  var OVERRIDE = null; /* "Ver como" en la vista previa de p-perfiles */
  function actor() {
    if (OVERRIDE) return OVERRIDE;
    var vc = verComo();
    if (vc && SCREEN !== 'p-perfiles') return { id: 'vercomo', nombre: 'Ver como', perfil: vc.perfil, equipos: vc.equipos || [], verComo: true, estado: 'activo' };
    var ep = externaPersona();
    if (ep) {
      var f = persona(ep.id) || S.personas.filter(function (u) { return u.nombre === ep.nombre; })[0];
      var pf = mapPerfil(ep.perfil) || (f && f.perfil) || null;
      return Object.assign({}, f || {}, { id: ep.id || (f && f.id), nombre: ep.nombre || (f && f.nombre), perfil: pf, equipos: ep.equipos || (f && f.equipos) || [], jefe: ep.jefe || (f && f.jefe), rolHoy: ep.rolHoy || (f && f.rolHoy), externa: true, estado: 'activo' });
    }
    var id = lsGet('mmadmin.actor');
    var u = id && persona(id);
    if (!u) { var r = P() && P().role; u = persona(ROL_A_PERSONA[r] || 'u-ana') || S.personas[0]; }
    return u;
  }
  function isSA() { return actor().perfil === 'SA'; }
  function isSys() { var p = actor().perfil; return p === 'SA' || p === 'AP'; }

  function localCan(key, mode, ctx) {
    var a = actor(); var pf = perfil(a.perfil);
    if (!pf || pf.activo === false) return null;
    var p = pf.perms[key]; if (!p) return null;
    if (mode === 'do') { if (!p.do) return null; } else if (!(p.view || p.do)) return null;
    var s = p.scope || 'T';
    if (ctx && ctx.equipo && s !== 'T') {
      var eqs = [].concat(ctx.equipo).filter(Boolean);
      if (eqs.length && !eqs.some(function (e) { return (a.equipos || []).indexOf(e) >= 0; })) return null;
    }
    if (ctx && ctx.asignadoA && s === 'P' && ctx.asignadoA !== a.id) return null;
    if (a.verComo && mode === 'do') return null; /* Ver como: solo lectura (PRF-RF-08) */
    return s;
  }
  /* can(perm, 'view'|'do', {equipo, asignadoA}) → 'T' | 'G' | 'P' | null */
  function can(key, mode, ctx) {
    mode = mode || 'view';
    var mp = P();
    if (mp && typeof mp.can === 'function' && !actor().verComo) {
      var r;
      try { r = mp.can(key, Object.assign({ accion: mode === 'do' ? 'hacer' : 'ver' }, ctx || {})); } catch (e) { r = undefined; }
      if (r !== undefined) {
        if (r === true) r = 'T';
        if (!r) return null;
        if (mode === 'do' && !localCan(key, 'do', ctx)) return null;
        return r;
      }
    }
    return localCan(key, mode, ctx);
  }
  /* ¿Puede actuar sobre un elemento de un equipo (o común = null)? */
  function canOn(key, mode, line) {
    var s = can(key, mode, line ? { equipo: line } : null);
    if (!s) return null;
    if (line == null && s !== 'T' && mode === 'do') return null; /* lo común solo lo edita alcance Todo */
    return s;
  }

  function log(ev) {
    var a = actor();
    var e = Object.assign({ id: uid('b'), fecha: new Date().toISOString(), actor: { id: a.id, nombre: a.nombre, perfil: a.perfil }, origen: 'admin-propuesta' }, ev);
    var mp = P();
    if (mp && typeof mp.log === 'function') { try { mp.log(e); return; } catch (err) {} }
    try {
      var arr = JSON.parse(lsGet('mmproto.bitacora') || '[]'); if (!Array.isArray(arr)) arr = [];
      arr.unshift(e); lsSet('mmproto.bitacora', JSON.stringify(arr.slice(0, 500)));
    } catch (err) {}
  }
  function readLog() {
    var arr = []; try { arr = JSON.parse(lsGet('mmproto.bitacora') || '[]'); } catch (e) {}
    if (!Array.isArray(arr)) arr = [];
    var rep = []; try { rep = JSON.parse(lsGet('mmproto.reportes.bitacora') || '[]'); } catch (e) {} /* exportaciones de Reportes (grupo de reportes) */
    if (Array.isArray(rep)) arr = arr.concat(rep.map(function (e) { return Object.assign({ tipo: 'exportacion' }, e); }));
    return arr.concat(BITACORA_SEMILLA).map(function (e) {
      return { id: e.id || uid('b'), fecha: e.fecha || e.ts || e.when, actor: e.actor || { nombre: e.quien || '—' }, tipo: e.tipo || e.categoria || 'configuracion',
        accion: e.accion || e.evento || e.tipo || '—', objeto: e.objeto || e.detalle || '', equipo: e.equipo || null, antes: e.antes == null ? '—' : e.antes, despues: e.despues == null ? '—' : e.despues };
    }).sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) || 0; });
  }

  /* ------------------------------------------------------------------ */
  /* 5. Piezas de UI                                                      */
  /* ------------------------------------------------------------------ */
  function toast(title, desc, color) {
    var mp = P();
    if (mp && mp.toast) mp.toast({ title: title, description: desc, color: color || 'success', icon: color === 'error' ? 'alert-circle' : color === 'warning' ? 'alert-triangle' : 'check-circle' });
  }
  function marksOn() { return lsGet('mmproto.marcas') !== '0'; }
  function mark(kind, why) { return '<span class="adm-new' + (kind === 'Cambia' ? ' adm-new--chg' : '') + '" title="Propuesta: ' + esc(why || '') + '">' + esc(kind) + '</span>'; }
  function badge(text, kind) { return '<span class="mm-badge mm-badge--sm mm-badge--' + (kind || 'subtle-neutral') + '">' + esc(text) + '</span>'; }
  function teamChips(eqs) {
    if (!eqs || !eqs.length) return '<span class="adm-muted">Sin equipo</span>';
    return '<span class="adm-chips">' + eqs.map(function (e) { return badge(equipoNombre(e), 'subtle-neutral'); }).join('') + '</span>';
  }
  function crumbs(current) {
    return '<nav class="adm-crumbs" aria-label="Ruta"><a href="p-admin.html">Administración</a>' + ic('chevron-right') + '<span aria-current="page">' + esc(current) + '</span></nav>';
  }
  function head(o) {
    return '<header class="adm-head"><div><h2 class="adm-title">' + esc(o.title) + (o.mark || '') + '</h2>' + (o.desc ? '<p class="adm-desc">' + o.desc + '</p>' : '') + '</div>' +
      (o.actions ? '<div class="adm-head__actions">' + o.actions + '</div>' : '') + '</header>';
  }
  function stateBlock(kind, o) {
    o = o || {};
    if (kind === 'cargando') return '<div class="adm-state" role="status" aria-live="polite"><span class="adm-sr">Cargando…</span>' +
      [80, 64, 72, 56].map(function (w) { return '<div class="adm-skel" style="width:' + w + '%;margin:.75rem auto"></div>'; }).join('') + '</div>';
    if (kind === 'error') return '<div class="mm-banner mm-banner--danger adm-banner" role="alert">' + ic('alert-circle') + '<div><p>' + esc(o.title || 'No pudimos cargar la información.') + '</p><p>' + esc(o.desc || 'Revisa tu conexión e inténtalo de nuevo. Si sigue fallando, avisa a soporte.') + '</p>' +
      '<div style="margin-top:.75rem"><button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="reintentar">' + ic('refresh-cw') + '<span>Reintentar</span></button></div></div></div>';
    return '<div class="mm-empty adm-state">' + ic(o.icon || 'inbox') + '<h3 class="mm-empty__title">' + esc(o.title || 'Sin resultados') + '</h3><p class="mm-empty__desc">' + esc(o.desc || '') + '</p>' + (o.action || '') + '</div>';
  }
  function noAccess(what) {
    return '<div class="mm-table-card">' + stateBlock('vacio', { icon: 'lock', title: 'No tienes acceso a ' + what, desc: 'Tu perfil no incluye este permiso. Si lo necesitas, pídeselo a tu supervisor o al administrador de la plataforma.',
      action: '<a class="mm-btn mm-btn--sm mm-btn--secondary" href="p-admin.html">' + ic('chevron-left') + '<span>Volver a Administración</span></a>' }) + '</div>' +
      '<p class="adm-note">Prototipo: en producción el middleware redirige sin mostrar esta pantalla y el servidor responde 403 (ROL-RNF-01).</p>';
  }
  function readOnlyBanner(text) {
    return '<div class="mm-banner mm-banner--info adm-banner" role="note">' + ic('eye') + '<div><p>Solo lectura</p><p>' + esc(text) + '</p></div></div>';
  }

  /* Modal genérico (UModal de prod: mm-overlay > mm-modal) */
  var lastFocus = null;
  function modal(o) {
    lastFocus = document.activeElement;
    var id = uid('m');
    var ov = document.createElement('div');
    ov.className = 'mm-overlay'; ov.setAttribute('data-adm-modal', '');
    ov.innerHTML = '<div class="mm-modal' + (o.size ? ' mm-modal--' + o.size : '') + '" role="' + (o.alert ? 'alertdialog' : 'dialog') + '" aria-modal="true" aria-labelledby="' + id + '-t"' + (o.desc ? ' aria-describedby="' + id + '-d"' : '') + '>' +
      '<div class="mm-modal__header"><div style="flex:1;min-width:0"><h2 class="mm-modal__title" id="' + id + '-t">' + esc(o.title) + '</h2>' + (o.desc ? '<p class="mm-modal__desc" id="' + id + '-d">' + esc(o.desc) + '</p>' : '') + '</div>' +
      '<button type="button" class="mm-btn mm-btn--ghost mm-btn--square mm-modal__close" aria-label="Cerrar" data-x>' + ic('x') + '</button></div>' +
      '<div class="mm-modal__body">' + (o.body || '') + '</div>' +
      (o.actions && o.actions.length ? '<div class="mm-modal__footer">' + o.actions.map(function (a, i) {
        return '<button type="button" class="mm-btn mm-btn--' + (a.kind || 'ghost') + '" data-i="' + i + '"' + (a.disabled ? ' disabled' : '') + '>' + (a.icon ? ic(a.icon) : '') + '<span>' + esc(a.label) + '</span></button>';
      }).join('') + '</div>' : '') + '</div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); document.removeEventListener('keydown', onKey, true); if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus(); }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') {
        var f = $$('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]', ov).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return; var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', onKey, true);
    ov.addEventListener('mousedown', function (e) { if (e.target === ov && !o.static) close(); });
    $('[data-x]', ov).addEventListener('click', close);
    $$('[data-i]', ov).forEach(function (b) {
      b.addEventListener('click', function () { var a = o.actions[+b.getAttribute('data-i')]; if (!a.onClick || a.onClick(close, ov) !== false) close(); });
    });
    if (o.onOpen) o.onOpen(ov, close);
    var ff = $('[autofocus]', ov) || $('.mm-modal__body input:not([disabled]),.mm-modal__body select:not([disabled]),.mm-modal__body textarea:not([disabled])', ov) || $('.mm-modal__footer .mm-btn--primary,.mm-modal__footer .mm-btn--danger', ov) || $('[data-x]', ov);
    if (ff) setTimeout(function () { ff.focus(); }, 0);
    return { root: ov, close: close };
  }
  function confirmar(o) {
    return modal({ title: o.title, desc: o.desc, body: o.body || '', alert: true, actions: [
      { label: 'Cancelar', kind: 'ghost' },
      { label: o.label || 'Confirmar', kind: o.danger ? 'danger' : 'primary', icon: o.icon, onClick: function (close, root) { return o.onConfirm ? o.onConfirm(close, root) : true; } }
    ] });
  }
  function fieldErr(root, name, msg) {
    var p = $('[data-err="' + name + '"]', root); if (!p) return;
    p.textContent = msg || ''; p.hidden = !msg;
    var inp = $('[name="' + name + '"]', root); if (inp) { inp.setAttribute('aria-invalid', msg ? 'true' : 'false'); if (msg) inp.setAttribute('aria-describedby', p.id); }
  }
  function errP(name) { return '<p class="adm-err" id="err-' + name + '-' + Math.floor(Math.random() * 1e6) + '" data-err="' + name + '" hidden role="alert"></p>'; }

  /* Barra del prototipo: "Actúas como" + simulación de estados + restablecer */
  var SIM = { estado: QS.get('estado') || 'normal' };
  function protoBar(opts) {
    opts = opts || {};
    var a = actor(); var ext = externaPersona(); var vc = verComo();
    var who;
    if (vc && SCREEN !== 'p-perfiles') who = '<span>Ves como <strong>' + esc(perfilNombre(vc.perfil)) + '</strong> · ' + esc((vc.equipos || []).map(equipoNombre).join(', ') || 'sin equipo') + ' (solo lectura)</span> <button type="button" data-act="salir-vercomo">Salir de "Ver como"</button>';
    else if (ext) who = '<span>Actúas como <strong>' + esc(a.nombre) + '</strong> · ' + esc(perfilNombre(a.perfil)) + ' (persona del selector "Prototipo")</span>';
    else {
      var groups = [['Sistema', ['SA', 'AP']], ['Dirección', ['DIR']], ['Ventas', ['SV', 'EV']], ['Ampliaciones', ['SAm', 'EAm']], ['Atención a clientes', ['SS', 'AS']]];
      var opt = groups.map(function (g) {
        var ppl = S.personas.filter(function (u) { return g[1].indexOf(u.perfil) >= 0 && u.estado === 'activo' && u.equipos.length < 2 && (u.equipos.length || NIVEL[u.perfil] === 'Sistema' || u.perfil === 'DIR'); });
        return '<optgroup label="' + esc(g[0]) + '">' + ppl.map(function (u) { return '<option value="' + u.id + '"' + (u.id === a.id ? ' selected' : '') + '>' + esc(u.nombre) + ' · ' + esc(perfilNombre(u.perfil)) + (u.equipos.length ? ' · ' + esc(u.equipos.map(equipoNombre).join(', ')) : '') + '</option>'; }).join('') + '</optgroup>';
      }).join('');
      var multi = S.personas.filter(function (u) { return u.equipos.length > 1 && u.estado === 'activo'; });
      var sin = S.personas.filter(function (u) { return !u.equipos.length && NIVEL[u.perfil] !== 'Sistema' && u.estado === 'activo'; });
      opt += '<optgroup label="Multi-equipo">' + multi.map(function (u) { return '<option value="' + u.id + '"' + (u.id === a.id ? ' selected' : '') + '>' + esc(u.nombre) + ' · ' + esc(perfilNombre(u.perfil)) + ' · ' + esc(u.equipos.map(equipoNombre).join(' + ')) + '</option>'; }).join('') + '</optgroup>';
      opt += '<optgroup label="Sin equipo">' + sin.map(function (u) { return '<option value="' + u.id + '"' + (u.id === a.id ? ' selected' : '') + '>' + esc(u.nombre) + ' · ' + esc(perfilNombre(u.perfil)) + ' · sin equipo</option>'; }).join('') + '</optgroup>';
      who = '<label for="adm-actor">Actúas como</label> <select id="adm-actor">' + opt + '</select>';
    }
    var sim = opts.estados === false ? '' : '<span class="adm-proto__sep">·</span><span class="adm-proto__grp" role="group" aria-label="Simular estado de carga">Simular: ' +
      [['normal', 'Con datos'], ['cargando', 'Cargando'], ['error', 'Error'], ['vacio', 'Vacío']].map(function (s) { return '<button type="button" data-sim="' + s[0] + '" aria-pressed="' + (SIM.estado === s[0]) + '">' + s[1] + '</button>'; }).join('') + '</span>';
    return '<div class="adm-proto" role="region" aria-label="Controles del prototipo"><b>Prototipo</b> ' + who + sim +
      (opts.extra || '') + '<span class="adm-proto__sep">·</span><button type="button" data-act="reset-datos" title="Vuelve a las semillas: perfiles, personas, catálogos, plantillas y equipos">Restablecer datos</button></div>';
  }
  function bindProto(root, rerender) {
    var sel = $('#adm-actor', root);
    if (sel) sel.addEventListener('change', function () { lsSet('mmadmin.actor', sel.value); rerender(); toast('Prototipo', 'Ahora actúas como ' + (persona(sel.value) || {}).nombre + '.', 'info'); });
    $$('[data-sim]', root).forEach(function (b) { b.addEventListener('click', function () { SIM.estado = b.getAttribute('data-sim'); rerender(); }); });
    var r = $('[data-act="reset-datos"]', root);
    if (r) r.addEventListener('click', function () { confirmar({ title: 'Restablecer datos del prototipo', desc: 'Se pierden los cambios que hiciste en perfiles, personas, catálogos, plantillas y equipos. La bitácora de esta capa también se limpia.', label: 'Restablecer', danger: true, onConfirm: function () { resetData(); } }); });
    var sv = $('[data-act="salir-vercomo"]', root);
    if (sv) sv.addEventListener('click', function () { lsSet('mmadmin.vercomo', null); rerender(); });
  }


  /* ------------------------------------------------------------------ */
  /* 6. Pantalla: índice /admin (p-admin)                                 */
  /* ------------------------------------------------------------------ */
  function cardMode(c) {
    if (c.soloSA) return isSA() ? 'edit' : null;
    var ctx = c.equipos ? { equipo: c.equipos } : null;
    if (c.id === 'micuenta') return can('PERM-41', 'view') ? 'edit' : null;
    if (c.solicita) {
      if (can(c.perm, 'do', ctx)) return can(c.perm, 'do', ctx) === 'T' ? 'edit' : 'approve';
      if (can(c.solicita, 'do', ctx)) return 'request';
      return null;
    }
    if (can(c.perm, 'do', ctx)) return 'edit';
    if (can(c.perm, 'view', ctx)) return 'view';
    if (c.aprueba && can(c.aprueba, 'do', ctx)) return 'approve';
    return null;
  }
  var MODE_LABEL = { edit: ['Puedes editar', 'subtle-success'], view: ['Solo lectura', 'subtle-neutral'], request: ['Solicitar', 'subtle-warning'], approve: ['Apruebas cambios', 'soft-primary'] };
  function adminCardsFor() {
    var out = ADMIN_SECTIONS.map(function (s) {
      return { id: s.id, title: s.title, icon: s.icon, entries: s.entries.map(function (e) { return Object.assign({ mode: cardMode(e), section: s.title }, e); }).filter(function (e) { return e.mode; }) };
    }).filter(function (s) { return s.entries.length; });
    var total = out.reduce(function (n, s) { return n + s.entries.length; }, 0);
    var onlyAccount = total === 1 && out[0].entries[0].id === 'micuenta';
    return onlyAccount ? [] : out;
  }
  /* ADM-RF-02/03: sin acentos, sin mayúsculas, por título, descripción, sección y línea (D-ADM-01/02 corregidas) */
  function filterSections(sections, q) {
    var n = norm(q); if (!n) return sections;
    var terms = n.split(' ');
    return sections.map(function (s) {
      return Object.assign({}, s, { entries: s.entries.filter(function (e) {
        var hay = norm([e.title, e.description, s.title, e.line || '', e.line === 'Clientes' ? 'clientes' : '', e.line === 'Ventas' ? 'ventas prospectos' : ''].join(' '));
        return terms.every(function (t) { return hay.indexOf(t) >= 0; });
      }) });
    }).filter(function (s) { return s.entries.length; });
  }

  var SETTINGS_RESUMEN = {
    asignacion: function (a) { return '<dl class="adm-kv">' + S.equipos.filter(function (e) { return e.activo && (isSys() || (a.equipos || []).indexOf(e.id) >= 0); }).map(function (e) { return '<dt>' + esc(e.nombre) + '</dt><dd>' + esc(e.regla) + ' · máximo ' + e.cupo + ' conversaciones por persona · ' + esc(e.horario) + '</dd>'; }).join('') + '</dl>'; },
    voz: function () { return '<p class="adm-note">Orden actual: prospectos calientes primero, después por antigüedad. Reintentos: 3 en 48 h.</p>'; },
    'saludos-ventas': function () { return '<div class="adm-wa"><div class="adm-wa__bubble">Hola, te llamo de MultiMoney. Vimos que te interesa una línea de crédito revolvente. ¿Tienes un minuto para platicar?</div></div>'; },
    'saludos-clientes': function () { return '<div class="adm-wa"><div class="adm-wa__bubble">Hola {nombre}, soy Moni, la asistente de MultiMoney. ¿En qué te ayudo hoy?</div></div>'; },
    segmentos: function () { return '<p class="adm-note">3 segmentos activos con recordatorios a las 24 h, 72 h y 7 días.</p>'; }
  };

  function renderAdmin(root) {
    var a = actor(); var vc = verComo();
    var sections = adminCardsFor();
    var pf = perfil(a.perfil);
    var personaTxt = esc(a.nombre) + ' · ' + esc(pf ? pf.name : 'Sin perfil') + (a.equipos && a.equipos.length ? ' · ' + esc(a.equipos.map(equipoNombre).join(', ')) : '');
    root.innerHTML = protoBar({ estados: false }) +
      head({ title: 'Administración', desc: 'Configura quién entra, cómo se reparte el trabajo y con qué se conecta Moni.',
        actions: '<div class="mm-field mm-field--block mm-field--lead adm-search"><span class="mm-field__lead">' + ic('search') + '</span><input class="mm-input" id="adm-q" type="search" placeholder="Busca una configuración" aria-label="Buscar en Administración" autocomplete="off"></div>' }) +
      (vc ? '<div class="mm-banner mm-banner--warning adm-banner" role="status">' + ic('eye') + '<div><p>Ves Administración como «' + esc(perfilNombre(vc.perfil)) + '» con ' + esc((vc.equipos || []).map(equipoNombre).join(', ') || 'ningún equipo') + '.</p><p>Solo lectura y sin datos de clientes (PRF-RF-08). Sal con el botón de la barra del prototipo.</p></div></div>' : '') +
      (!isSys() && sections.length ? '<p class="adm-note">Ves las configuraciones de tu equipo (' + personaTxt + '). Cada tarjeta dice si puedes editar, si es solo lectura o si solicitas el cambio. <span class="adm-new" title="Propuesta: índice reducido por equipo (ADM-RF-10)">Nuevo</span></p>' : '') +
      '<p class="adm-sr" id="adm-count" role="status" aria-live="polite"></p>' +
      '<div id="adm-secs"></div>';
    bindProto(root, function () { renderAdmin(root); });
    var q = $('#adm-q', root);
    function paint() {
      var box = $('#adm-secs', root);
      if (!sections.length) {
        box.innerHTML = '<div class="mm-table-card">' + stateBlock('vacio', { icon: 'settings', title: 'No tienes configuraciones a cargo', desc: 'Tu perfil (' + (pf ? pf.name : 'sin perfil') + ') no administra catálogos, equipos ni integraciones. Desde «Mi cuenta» ves tus datos y tus sesiones.', action: '<a class="mm-btn mm-btn--sm mm-btn--secondary" href="p-mi-cuenta.html">' + ic('user') + '<span>Ir a Mi cuenta</span></a>' }) + '</div>';
        $('#adm-count', root).textContent = '0 configuraciones';
        return;
      }
      var list = filterSections(sections, q.value);
      var n = list.reduce(function (k, s) { return k + s.entries.length; }, 0);
      $('#adm-count', root).textContent = n + (n === 1 ? ' configuración' : ' configuraciones');
      if (!list.length) {
        box.innerHTML = '<div class="mm-empty adm-state">' + ic('search') + '<h3 class="mm-empty__title">No encontramos esa configuración</h3><p class="mm-empty__desc">Prueba con otra palabra, por ejemplo «asignación» o «webhooks».</p><button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="ver-todo"><span>Ver todo</span></button></div>';
        $('[data-act="ver-todo"]', box).addEventListener('click', function () { q.value = ''; paint(); q.focus(); });
        return;
      }
      box.innerHTML = list.map(function (s) {
        return '<section class="adm-sec" aria-labelledby="admin-' + s.id + '" style="margin-bottom:2rem"><div class="adm-sec__h">' + ic(s.icon) + '<h3 class="adm-sec__t" id="admin-' + s.id + '">' + esc(s.title) + '</h3></div><ul class="adm-grid">' +
          s.entries.map(cardHtml).join('') + '</ul></section>';
      }).join('');
    }
    function cardHtml(e) {
      var lineB = e.line ? '<span class="mm-badge mm-badge--sm mm-badge--subtle-neutral">' + esc(e.line) + '</span>' : '';
      var mk = e.marca && marksOn() ? mark(e.marca, e.why) : '';
      if (e.soon) {
        return '<li><div class="adm-card adm-card--soon" aria-label="' + esc(e.title) + ': próximamente">' +
          '<span class="adm-card__ico">' + ic(e.icon) + '</span><span class="adm-card__body"><span class="adm-card__row"><span class="adm-card__title">' + esc(e.title) + '</span><span class="mm-badge mm-badge--sm adm-badge-outline">Próximamente</span></span>' +
          '<span class="adm-card__desc">' + esc(e.description) + '</span></span></div></li>';
      }
      var ml = MODE_LABEL[e.mode];
      var inner = '<span class="adm-card__ico">' + ic(e.icon) + '</span><span class="adm-card__body"><span class="adm-card__row"><span class="adm-card__title">' + esc(e.title) + '</span>' + lineB + mk + '</span>' +
        '<span class="adm-card__desc">' + esc(e.description) + '</span><span class="adm-card__mode">' + badge(ml[0], ml[1]) + '</span></span>' + ic('chevron-right', 'adm-card__chev');
      var readOnlySettings = e.settings && !isSys();
      if (readOnlySettings || (verComo() && e.settings)) return '<li><button type="button" class="adm-card mm-premium-panel" data-ro="' + e.id + '" aria-haspopup="dialog">' + inner + '</button></li>';
      return '<li><a class="adm-card mm-premium-panel" href="' + esc(e.href) + '">' + inner + '</a></li>';
    }
    q.addEventListener('input', paint);
    root.onclick = function (ev) {
      var b = ev.target.closest('[data-ro]'); if (!b) return;
      var e = ADMIN_SECTIONS.reduce(function (acc, s) { return acc.concat(s.entries); }, []).filter(function (x) { return x.id === b.getAttribute('data-ro'); })[0];
      var res = SETTINGS_RESUMEN[e.id];
      modal({ title: e.title + (e.line ? ' · ' + e.line : ''), desc: 'Solo lectura. Ajustes sigue siendo solo de Superadministración y Administración de la plataforma (ADM-RF-10).', size: 'lg',
        body: (res ? res(actor()) : '<p class="adm-note">Resumen de la configuración vigente para tu equipo.</p>') + '<p class="adm-note" style="margin-top:1rem">¿Necesitas un cambio? Pídelo al administrador de la plataforma; queda en la bitácora.</p>',
        actions: [{ label: 'Cerrar', kind: 'secondary' }] });
    };
    paint();
  }


  /* ------------------------------------------------------------------ */
  /* 7. Pantalla: Tipificaciones y respuestas rápidas (p-admin-catalogos) */
  /* ------------------------------------------------------------------ */
  function tabsHtml(id, tabs, active, label) {
    return '<div class="mm-tabs" role="tablist" aria-label="' + esc(label) + '" id="' + id + '">' + tabs.map(function (t) {
      var on = t[0] === active;
      return '<button type="button" role="tab" class="mm-tab' + (on ? ' is-active' : '') + '" aria-selected="' + on + '" tabindex="' + (on ? '0' : '-1') + '" data-tab="' + t[0] + '">' + (t[2] ? ic(t[2]) : '') + '<span>' + esc(t[1]) + '</span></button>';
    }).join('') + '</div>';
  }
  function bindTabs(root, id, onChange) {
    var tl = $('#' + id, root); if (!tl) return;
    tl.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) onChange(b.getAttribute('data-tab')); });
    tl.addEventListener('keydown', function (e) {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) < 0) return;
      var bs = $$('[data-tab]', tl); var i = bs.indexOf(document.activeElement); if (i < 0) return;
      var n = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
      e.preventDefault(); onChange(bs[n].getAttribute('data-tab'), true);
    });
  }
  function setQuery(k, v) { var u = new URL(location.href); if (v == null) u.searchParams.delete(k); else u.searchParams.set(k, v); history.replaceState(null, '', u.pathname.split('/').pop() + u.search); }

  var CATS = {
    tipificaciones: { coll: 'tipif', perm: 'PERM-30', nombre: 'Tipificaciones', uno: 'tipificación', una: true, ico: 'tag' },
    respuestas: { coll: 'resp', perm: 'PERM-31', nombre: 'Respuestas rápidas', uno: 'respuesta rápida', una: true, ico: 'zap' }
  };
  var catState = { tab: QS.get('tab') === 'respuestas' ? 'respuestas' : 'tipificaciones', q: '', eq: 'todos', est: 'todos' };

  function lineName(l) { return l ? equipoNombre(l) : 'Todos los equipos'; }
  function renderCatalogos(root) {
    var C = CATS[catState.tab];
    var a = actor();
    var canView = can(C.perm, 'view') || can('APR-CAT', 'do');
    var direct = function (line) { return canOn('APR-CAT', 'do', line) || canOn(C.perm, 'do', line) === 'T'; };
    var editable = function (line) { return !!canOn(C.perm, 'do', line); };
    var approver = function (line) { return !!canOn('APR-CAT', 'do', line); };
    var visibleLine = function (line) { var s = can(C.perm, 'view') || can('APR-CAT', 'do'); if (s === 'T') return true; return line == null || (a.equipos || []).indexOf(line) >= 0; };

    var eqOpts = equiposVisibles().filter(function (e) { return isSys() || can(C.perm, 'view') === 'T' || (a.equipos || []).indexOf(e.id) >= 0; });
    var canCreate = eqOpts.some(function (e) { return editable(e.id); }) || editable(null);
    var hasPend = S[C.coll].some(function (x) { return x.pend && visibleLine(x.line); });

    root.innerHTML = protoBar() + crumbs(C.nombre) +
      head({ title: 'Tipificaciones y respuestas rápidas', mark: marksOn() ? ' ' + mark('Nuevo', 'B07 y B11: en el PR #7 eran "Próximamente".') : '',
        desc: 'Catálogos por equipo que usan los asesores al cerrar una conversación y al responder con «/». Los cambios que propone la supervisión los aprueba la dirección del área; quedan en la bitácora.',
        actions: canView && canCreate ? '<button type="button" class="mm-btn mm-btn--primary" data-act="nuevo">' + ic('plus') + '<span>' + (catState.tab === 'tipificaciones' ? 'Nueva tipificación' : 'Nueva respuesta') + '</span></button>' : '' }) +
      (!canView ? noAccess('los catálogos') :
        '<div class="adm-tabs-row">' + tabsHtml('cat-tabs', [['tipificaciones', 'Tipificaciones', 'tag'], ['respuestas', 'Respuestas rápidas', 'zap']], catState.tab, 'Catálogo') + '<span class="adm-count" id="cat-count" aria-live="polite"></span></div>' +
        (!canCreate && !approver(a.equipos[0] || null) ? readOnlyBanner('Puedes consultar el catálogo de tu equipo. Para cambiarlo, pídeselo a la supervisión o a la dirección del área.') : '') +
        (approver(a.equipos[0] || null) && !isSys() ? '<div class="mm-banner mm-banner--info adm-banner">' + ic('badge-check') + '<div><p>Apruebas los cambios de catálogo de ' + esc((a.equipos || []).map(equipoNombre).join(', ')) + '.</p><p>Los cambios pendientes aparecen primero, con «Aprobar» y «Rechazar».</p></div></div>' : '') +
        (hasPend && SIM.estado === 'normal' ? '<div class="mm-banner mm-banner--warning adm-banner" role="status">' + ic('clock') + '<div><p>Hay cambios pendientes de aprobación.</p><p>Mientras no se aprueben, la bandeja sigue usando la versión publicada.</p></div></div>' : '') +
        '<div class="adm-toolbar" role="search">' +
          '<div class="adm-grow"><label class="mm-label" for="cat-q">Buscar</label><div class="mm-field mm-field--block mm-field--lead"><span class="mm-field__lead">' + ic('search') + '</span><input class="mm-input" id="cat-q" type="search" placeholder="' + (catState.tab === 'tipificaciones' ? 'Buscar por nombre' : 'Buscar por atajo o texto') + '" value="' + esc(catState.q) + '"></div></div>' +
          '<div><label class="mm-label" for="cat-eq">Equipo</label><select class="mm-select" id="cat-eq"><option value="todos">Todos los que ves</option>' + eqOpts.map(function (e) { return '<option value="' + e.id + '"' + (catState.eq === e.id ? ' selected' : '') + '>' + esc(e.nombre) + '</option>'; }).join('') + '<option value="comun"' + (catState.eq === 'comun' ? ' selected' : '') + '>Comunes a todos</option></select></div>' +
          '<div><label class="mm-label" for="cat-est">Estado</label><select class="mm-select" id="cat-est">' + [['todos', 'Todos'], ['activas', 'Activas'], ['inactivas', 'Inactivas'], ['pendientes', 'Pendientes de aprobación']].map(function (o) { return '<option value="' + o[0] + '"' + (catState.est === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
        '</div>' +
        '<div class="mm-table-card" id="cat-table"></div>');
    bindProto(root, function () { renderCatalogos(root); });
    if (!canView) return;
    bindTabs(root, 'cat-tabs', function (t, kb) { catState.tab = t; catState.q = ''; setQuery('tab', t); renderCatalogos(root); if (kb) $('#cat-tabs [data-tab="' + t + '"]', root).focus(); });
    $('#cat-q', root).addEventListener('input', function (e) { catState.q = e.target.value; paint(); });
    $('#cat-eq', root).addEventListener('change', function (e) { catState.eq = e.target.value; paint(); });
    $('#cat-est', root).addEventListener('change', function (e) { catState.est = e.target.value; paint(); });

    function rows() {
      var n = norm(catState.q);
      return S[C.coll].filter(function (x) {
        if (!visibleLine(x.line)) return false;
        if (catState.eq === 'comun' && x.line != null) return false;
        if (catState.eq !== 'todos' && catState.eq !== 'comun' && x.line !== catState.eq) return false;
        if (catState.est === 'activas' && !x.activo) return false;
        if (catState.est === 'inactivas' && x.activo) return false;
        if (catState.est === 'pendientes' && !x.pend) return false;
        if (n && norm((x.label || '') + ' ' + (x.shortcut || '') + ' ' + (x.text || '')).indexOf(n) < 0) return false;
        return true;
      }).sort(function (x, y) { return (y.pend ? 1 : 0) - (x.pend ? 1 : 0); });
    }
    function estadoBadge(x) {
      if (x.pend) return badge(x.pend.accion === 'alta' ? 'Alta pendiente' : x.pend.accion === 'desactivar' ? 'Baja pendiente' : 'Cambio pendiente', 'subtle-warning');
      return x.activo ? badge('Activa', 'subtle-success') : badge('Inactiva', 'subtle-neutral');
    }
    function paint() {
      var box = $('#cat-table', root);
      if (SIM.estado === 'cargando') { box.innerHTML = stateBlock('cargando'); return; }
      if (SIM.estado === 'error') { box.innerHTML = '<div style="padding:1rem">' + stateBlock('error', { title: 'No pudimos cargar ' + C.nombre.toLowerCase() + '.' }) + '</div>'; return; }
      var list = SIM.estado === 'vacio' ? [] : rows();
      $('#cat-count', root).textContent = list.length + (list.length === 1 ? ' elemento' : ' elementos');
      if (!list.length) {
        var filtered = SIM.estado !== 'vacio' && (catState.q || catState.eq !== 'todos' || catState.est !== 'todos');
        box.innerHTML = stateBlock('vacio', { icon: C.ico, title: filtered ? 'Nada coincide con tu búsqueda' : 'Todavía no hay ' + C.nombre.toLowerCase(),
          desc: filtered ? 'Cambia el texto o los filtros.' : (catState.tab === 'tipificaciones' ? 'Crea la primera para que los asesores puedan cerrar conversaciones con un motivo.' : 'Crea la primera para que los asesores respondan más rápido con «/».'),
          action: filtered ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="limpiar"><span>Limpiar filtros</span></button>' : (canCreate ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--primary" data-act="nuevo">' + ic('plus') + '<span>Crear</span></button>' : '') });
        return;
      }
      var isT = catState.tab === 'tipificaciones';
      box.innerHTML = '<div class="adm-tbl-wrap"><table class="mm-table adm-tbl"><caption class="adm-sr">' + esc(C.nombre) + '</caption><thead><tr>' +
        (isT ? '<th scope="col">Nombre</th><th scope="col">Resultado</th>' : '<th scope="col">Atajo</th><th scope="col">Texto</th>') +
        '<th scope="col">Equipo</th><th scope="col">Estado</th><th scope="col">Usos (30 días)</th><th scope="col" class="mm-td-right"><span class="adm-sr">Acciones</span></th></tr></thead><tbody>' +
        list.map(function (x) {
          var nm = isT ? x.label : '/' + x.shortcut;
          var acts = '';
          if (x.pend && approver(x.line)) {
            acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--primary" data-act="aprobar" data-id="' + x.id + '">' + ic('check') + '<span>Aprobar</span></button>' +
              '<button type="button" class="mm-btn mm-btn--xs mm-btn--secondary" data-act="rechazar" data-id="' + x.id + '"><span>Rechazar</span></button>';
          } else if (x.pend) {
            acts += '<span class="adm-muted">Esperando a la dirección</span>';
          } else if (editable(x.line)) {
            acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="editar" data-id="' + x.id + '" aria-label="Editar ' + esc(nm) + '" title="Editar">' + ic('pencil') + '</button>' +
              '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="toggle" data-id="' + x.id + '" aria-label="' + (x.activo ? 'Desactivar ' : 'Activar ') + esc(nm) + '" title="' + (x.activo ? 'Desactivar' : 'Activar') + '">' + ic(x.activo ? 'power' : 'rotate-ccw') + '</button>' +
              (x.usos === 0 ? '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="eliminar" data-id="' + x.id + '" aria-label="Eliminar ' + esc(nm) + '" title="Eliminar">' + ic('trash-2') + '</button>' : '');
          } else acts = '<span class="adm-muted">Solo lectura</span>';
          var pendTxt = x.pend ? '<div class="adm-muted" style="margin-top:.25rem">Propuesto por ' + esc(x.pend.por) + ' · ' + esc(fmtDia(x.pend.fecha)) + (x.pend.nuevo ? ' · ' + esc(describeCambio(x, x.pend.nuevo)) : '') + '</div>' : '';
          return '<tr class="' + (x.pend ? 'adm-pend' : '') + '">' +
            (isT ? '<td><span class="adm-strong">' + esc(x.label) + '</span>' + pendTxt + '</td><td>' + esc(OUTCOMES[x.outcome] || x.outcome) + '</td>'
                 : '<td><span class="adm-mono adm-strong">/' + esc(x.shortcut) + '</span>' + pendTxt + '</td><td style="max-width:28rem;white-space:normal">' + esc(x.text) + '</td>') +
            '<td>' + (x.line ? badge(equipoNombre(x.line), 'subtle-neutral') : badge('Todos los equipos', 'soft-primary')) + '</td><td>' + estadoBadge(x) + '</td><td class="mm-td-mono">' + (x.usos || 0) + '</td>' +
            '<td><div class="adm-actions">' + acts + '</div></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    function describeCambio(x, nv) {
      var d = [];
      if (nv.label && nv.label !== x.label) d.push('nombre → «' + nv.label + '»');
      if (nv.outcome && nv.outcome !== x.outcome) d.push('resultado → ' + OUTCOMES[nv.outcome]);
      if (nv.shortcut && nv.shortcut !== x.shortcut) d.push('atajo → /' + nv.shortcut);
      if (nv.text && nv.text !== x.text) d.push('texto nuevo');
      if (nv.activo === false && x.activo) d.push('desactivar');
      return d.join(', ') || 'alta nueva';
    }
    function item(id) { return S[C.coll].filter(function (x) { return x.id === id; })[0]; }
    function apply(x, nuevo, accion) {
      var line = nuevo.line !== undefined ? nuevo.line : x && x.line;
      var antes = x ? (catState.tab === 'tipificaciones' ? x.label + ' · ' + OUTCOMES[x.outcome] : '/' + x.shortcut + ' · ' + x.text) + (x.activo ? '' : ' · inactiva') : '—';
      if (direct(line)) {
        if (!x) { x = Object.assign({ id: uid(catState.tab === 'tipificaciones' ? 't' : 'r'), usos: 0, activo: true, pend: null }, nuevo); S[C.coll].push(x); }
        else Object.assign(x, nuevo, { pend: null });
        persist(C.coll);
        log({ tipo: 'catalogos', accion: (accion === 'alta' ? 'Creó ' : accion === 'desactivar' ? 'Desactivó ' : accion === 'activar' ? 'Activó ' : 'Editó ') + (catState.tab === 'tipificaciones' ? 'una tipificación' : 'una respuesta rápida'), objeto: x.label || '/' + x.shortcut, equipo: x.line, antes: antes, despues: catState.tab === 'tipificaciones' ? x.label + ' · ' + OUTCOMES[x.outcome] + (x.activo ? '' : ' · inactiva') : '/' + x.shortcut + ' · ' + x.text + (x.activo ? '' : ' · inactiva') });
        toast('Cambio publicado', 'La bandeja usa la nueva versión desde ahora.', 'success');
      } else {
        if (!x) { x = Object.assign({ id: uid('t'), usos: 0, activo: false }, nuevo); x.pend = { accion: 'alta', por: actor().nombre, porId: actor().id, fecha: hoy(), nuevo: Object.assign({}, nuevo, { activo: true }) }; S[C.coll].push(x); }
        else x.pend = { accion: accion, por: actor().nombre, porId: actor().id, fecha: hoy(), nuevo: nuevo };
        persist(C.coll);
        log({ tipo: 'catalogos', accion: 'Propuso ' + (accion === 'alta' ? 'una alta' : accion === 'desactivar' ? 'una baja' : 'un cambio') + ' de ' + (catState.tab === 'tipificaciones' ? 'tipificación' : 'respuesta rápida'), objeto: nuevo.label || x.label || '/' + (nuevo.shortcut || x.shortcut), equipo: line, antes: antes, despues: 'Pendiente de aprobación de la dirección' });
        toast('Cambio enviado a aprobación', 'La dirección de ' + equipoNombre(line) + ' lo revisa. Mientras tanto sigue la versión publicada.', 'info');
      }
      renderCatalogos(root);
    }
    function form(x) {
      var isT = catState.tab === 'tipificaciones';
      var lines = eqOpts.filter(function (e) { return editable(e.id); });
      var lineOpts = lines.map(function (e) { return '<option value="' + e.id + '"' + (x && x.line === e.id ? ' selected' : '') + '>' + esc(e.nombre) + '</option>'; }).join('') + (editable(null) ? '<option value=""' + (x && x.line == null ? ' selected' : '') + '>Todos los equipos (común)</option>' : '');
      var body = '<form class="adm-form" novalidate>' +
        (isT ? '<div><label class="mm-label" for="f-label">Nombre <span class="adm-req" aria-hidden="true">*</span></label><input class="mm-input" id="f-label" name="label" maxlength="60" required value="' + esc(x ? x.label : '') + '" placeholder="Ej: Aclaración de pago">' + errP('label') + '<p class="mm-help">Así lo ve el asesor en «Tipificar». Máximo 60 caracteres.</p></div>' +
          '<div><label class="mm-label" for="f-out">Qué pasa con la conversación</label><select class="mm-select" id="f-out" name="outcome">' + Object.keys(OUTCOMES).map(function (k) { return '<option value="' + k + '"' + (x && x.outcome === k ? ' selected' : '') + '>' + OUTCOMES[k] + '</option>'; }).join('') + '</select></div>'
          : '<div><label class="mm-label" for="f-sc">Atajo <span class="adm-req" aria-hidden="true">*</span></label><div class="mm-field mm-field--block mm-field--lead"><span class="mm-field__lead" style="font-weight:700">/</span><input class="mm-input" id="f-sc" name="shortcut" maxlength="20" required value="' + esc(x ? x.shortcut : '') + '" placeholder="pago"></div>' + errP('shortcut') + '<p class="mm-help">Una palabra, sin espacios ni acentos. El asesor escribe «/» y el atajo.</p></div>' +
            '<div><label class="mm-label" for="f-text">Texto <span class="adm-req" aria-hidden="true">*</span></label><textarea class="mm-textarea" id="f-text" name="text" rows="4" maxlength="1000" required>' + esc(x ? x.text : '') + '</textarea>' + errP('text') +
            '<div class="adm-vars" aria-label="Insertar variable">' + VARIABLES.map(function (v) { return '<button type="button" class="mm-btn mm-btn--xs mm-btn--soft" data-var="' + v + '">' + v + '</button>'; }).join('') + '</div><p class="mm-help">Las variables se llenan con los datos de la conversación al insertar la respuesta.</p></div>') +
        '<div><label class="mm-label" for="f-line">Equipo</label><select class="mm-select" id="f-line" name="line"' + (x && x.usos ? ' disabled' : '') + '>' + lineOpts + '</select>' + (x && x.usos ? '<p class="mm-help">Ya se usó: no se puede mover de equipo. Crea una nueva.</p>' : '') + '</div>' +
        (!direct(x ? x.line : (lines[0] || {}).id) ? '<div class="mm-banner mm-banner--info adm-banner">' + ic('info') + '<div><p>Este cambio lo aprueba la dirección del área.</p><p>Hasta entonces la bandeja sigue con la versión publicada (RACI, spec 05 §5.4).</p></div></div>' : '') +
        '</form>';
      modal({ title: (x ? 'Editar ' : (isT ? 'Nueva ' : 'Nueva ')) + C.uno, size: 'lg', body: body,
        onOpen: function (r) {
          $$('[data-var]', r).forEach(function (b) { b.addEventListener('click', function () { var t = $('#f-text', r); var s = t.selectionStart || t.value.length; t.value = t.value.slice(0, s) + b.getAttribute('data-var') + t.value.slice(t.selectionEnd || s); t.focus(); }); });
        },
        actions: [{ label: 'Cancelar' }, { label: x ? 'Guardar cambios' : 'Crear', kind: 'primary', onClick: function (close, r) {
          var nv = {}; var ok = true;
          var lineEl = $('#f-line', r); nv.line = lineEl.disabled ? x.line : (lineEl.value || null);
          if (isT) {
            nv.label = $('#f-label', r).value.trim(); nv.outcome = $('#f-out', r).value;
            fieldErr(r, 'label', !nv.label ? 'Escribe un nombre.' : S.tipif.some(function (t) { return t !== x && t.line === nv.line && norm(t.label) === norm(nv.label); }) ? 'Ya existe una tipificación con ese nombre en ' + lineName(nv.line) + '.' : '');
            ok = !$('[data-err="label"]', r).textContent;
          } else {
            nv.shortcut = norm($('#f-sc', r).value).replace(/^\//, ''); nv.text = $('#f-text', r).value.trim();
            fieldErr(r, 'shortcut', !nv.shortcut ? 'Escribe un atajo.' : /[^a-z0-9_-]/.test(nv.shortcut) ? 'Usa solo letras, números, guion o guion bajo, sin espacios.' : S.resp.some(function (t) { return t !== x && (t.line === nv.line || t.line == null || nv.line == null) && t.shortcut === nv.shortcut; }) ? 'El atajo /' + nv.shortcut + ' ya existe para ' + lineName(nv.line) + '.' : '');
            fieldErr(r, 'text', !nv.text ? 'Escribe el texto de la respuesta.' : '');
            ok = !$('[data-err="shortcut"]', r).textContent && !$('[data-err="text"]', r).textContent;
          }
          if (!ok) { var inv = $('[aria-invalid="true"]', r); if (inv) inv.focus(); return false; }
          apply(x, nv, x ? 'cambio' : 'alta');
        } }] });
    }
    root.onclick = function (e) {
      var b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
      var act = b.getAttribute('data-act'); var x = b.hasAttribute('data-id') ? item(b.getAttribute('data-id')) : null;
      if (act === 'nuevo') form(null);
      else if (act === 'limpiar') { catState.q = ''; catState.eq = 'todos'; catState.est = 'todos'; renderCatalogos(root); }
      else if (act === 'reintentar') { SIM.estado = 'normal'; renderCatalogos(root); }
      else if (act === 'editar') form(x);
      else if (act === 'toggle') {
        var nm = x.label || '/' + x.shortcut;
        confirmar({ title: (x.activo ? 'Desactivar ' : 'Activar ') + '«' + nm + '»', desc: x.activo ? 'Deja de aparecer en la bandeja. Las conversaciones que ya la usaron conservan el registro.' : 'Vuelve a aparecer en la bandeja de ' + lineName(x.line) + '.', label: x.activo ? 'Desactivar' : 'Activar', danger: x.activo,
          onConfirm: function () { apply(x, { activo: !x.activo }, x.activo ? 'desactivar' : 'activar'); } });
      } else if (act === 'eliminar') {
        confirmar({ title: 'Eliminar «' + (x.label || '/' + x.shortcut) + '»', desc: 'Nunca se ha usado, así que se puede borrar. Esta acción no se puede deshacer.', label: 'Eliminar', danger: true,
          onConfirm: function () { S[C.coll] = S[C.coll].filter(function (y) { return y !== x; }); persist(C.coll); log({ tipo: 'catalogos', accion: 'Eliminó ' + C.uno, objeto: x.label || '/' + x.shortcut, equipo: x.line, antes: 'Sin usos', despues: '—' }); toast('Eliminado', 'Ya no está en el catálogo.', 'success'); renderCatalogos(root); } });
      } else if (act === 'aprobar') {
        if (x.pend.porId === actor().id) { toast('No puedes aprobar tu propio cambio', 'Lo aprueba otra persona de la dirección o la administración.', 'warning'); return; }
        confirmar({ title: 'Aprobar cambio', desc: (x.pend.por + ' propone: ' + describeCambio(x, x.pend.nuevo)) + '.', label: 'Aprobar y publicar', icon: 'check',
          onConfirm: function () { var nv = x.pend.nuevo; var antes = x.label || '/' + x.shortcut; Object.assign(x, nv, { pend: null }); persist(C.coll); log({ tipo: 'catalogos', accion: 'Aprobó un cambio de catálogo', objeto: x.label || '/' + x.shortcut, equipo: x.line, antes: antes, despues: 'Publicado' }); toast('Cambio aprobado', 'Ya está publicado en la bandeja.', 'success'); renderCatalogos(root); } });
      } else if (act === 'rechazar') {
        modal({ title: 'Rechazar cambio', desc: 'La persona que lo propuso verá el motivo.', body: '<form class="adm-form" novalidate><div><label class="mm-label" for="f-mot">Motivo <span class="adm-req" aria-hidden="true">*</span></label><textarea class="mm-textarea" id="f-mot" name="motivo" rows="3"></textarea>' + errP('motivo') + '</div></form>',
          actions: [{ label: 'Cancelar' }, { label: 'Rechazar', kind: 'danger', onClick: function (c, r) {
            var m = $('#f-mot', r).value.trim(); fieldErr(r, 'motivo', m ? '' : 'Escribe el motivo.'); if (!m) { $('#f-mot', r).focus(); return false; }
            var wasNew = x.pend.accion === 'alta';
            log({ tipo: 'catalogos', accion: 'Rechazó un cambio de catálogo', objeto: x.label || '/' + x.shortcut, equipo: x.line, antes: describeCambio(x, x.pend.nuevo), despues: 'Sin cambio · Motivo: ' + m });
            if (wasNew) S[C.coll] = S[C.coll].filter(function (y) { return y !== x; }); else x.pend = null;
            persist(C.coll); toast('Cambio rechazado', 'Se avisó a quien lo propuso.', 'info'); renderCatalogos(root);
          } }] });
      }
    };
    paint();
  }


  /* ------------------------------------------------------------------ */
  /* 8. Pantalla: Grupos y colas + Disponibilidad y cupo (p-admin-equipos) */
  /* ------------------------------------------------------------------ */
  var eqState = { tab: QS.get('tab') === 'disponibilidad' ? 'disponibilidad' : 'equipos', eq: QS.get('equipo') || 'todos', open: {} };
  function miembros(eid) { return S.personas.filter(function (u) { return u.equipos.indexOf(eid) >= 0 && u.estado !== 'suspendido'; }); }
  function renderEquipos(root) {
    var a = actor();
    var vEq = can('PERM-38', 'view'), vDisp = can('PERM-24', 'view');
    var tabs = [['equipos', 'Equipos y colas', 'users'], ['disponibilidad', 'Disponibilidad y cupo', 'clock']];
    if (eqState.tab === 'equipos' && !vEq && vDisp) eqState.tab = 'disponibilidad';
    var visibles = S.equipos.filter(function (e) { return (e.activo || isSA()) && (can('PERM-38', 'view') === 'T' || can('PERM-24', 'view') === 'T' || (a.equipos || []).indexOf(e.id) >= 0); });
    root.innerHTML = protoBar() + crumbs(eqState.tab === 'equipos' ? 'Grupos y colas' : 'Disponibilidad y cupo') +
      head({ title: 'Grupos y colas', mark: marksOn() ? ' ' + mark('Nuevo', 'B03: en el PR #7 era "Próximamente". Un equipo = un grupo con su cola.') : '',
        desc: 'Cada equipo tiene su cola de conversaciones, su supervisión y su dirección. Una persona puede estar en varios equipos; sin equipo no ve conversaciones (ROL-RF-10).' }) +
      (!vEq && !vDisp ? noAccess('los equipos') :
        '<div class="adm-tabs-row">' + tabsHtml('eq-tabs', tabs.filter(function (t) { return t[0] === 'equipos' ? vEq : vDisp; }), eqState.tab, 'Vista') + '</div><div id="eq-body"></div>');
    bindProto(root, function () { renderEquipos(root); });
    if (!vEq && !vDisp) return;
    bindTabs(root, 'eq-tabs', function (t, kb) { eqState.tab = t; setQuery('tab', t === 'equipos' ? null : t); renderEquipos(root); if (kb) $('#eq-tabs [data-tab="' + t + '"]', root).focus(); });
    var body = $('#eq-body', root);
    if (SIM.estado === 'cargando') { body.innerHTML = '<div class="mm-table-card">' + stateBlock('cargando') + '</div>'; return; }
    if (SIM.estado === 'error') { body.innerHTML = stateBlock('error', { title: 'No pudimos cargar los equipos.' }); return; }
    if (eqState.tab === 'equipos') paintEquipos(); else paintDispon();

    function paintEquipos() {
      var list = SIM.estado === 'vacio' ? [] : visibles;
      if (!list.length) { body.innerHTML = '<div class="mm-table-card">' + stateBlock('vacio', { icon: 'users', title: 'No tienes equipos a la vista', desc: 'Pide a la administración de la plataforma que te agregue a un equipo.' }) + '</div>'; return; }
      body.innerHTML = (can('PERM-38', 'do') ? '' : readOnlyBanner('Ves la configuración de tu equipo. Los cambios los hace la administración de la plataforma.')) +
        '<div class="adm-teams" style="margin-top:1rem">' + list.map(function (e) {
          var ms = miembros(e.id); var sup = ms.filter(function (u) { return NIVEL[u.perfil] === 'Supervisión'; }); var dir = ms.filter(function (u) { return u.perfil === 'DIR'; }); var ej = ms.filter(function (u) { return NIVEL[u.perfil] === 'Ejecución'; });
          var edit = !!canOn('PERM-38', 'do', e.id);
          var off = !e.activo;
          return '<section class="aj-card' + (off ? ' adm-team--off' : '') + '" aria-labelledby="eq-' + e.id + '"><div class="aj-card__header adm-team__head"><div><h3 class="adm-team__name" id="eq-' + e.id + '">' + esc(e.nombre) + '</h3><div class="adm-chips" style="margin-top:.5rem">' + badge('Línea ' + e.linea, 'subtle-neutral') + (off ? badge('Inactivo · sin personas', 'subtle-warning') : badge('Activo', 'subtle-success')) + '</div></div>' +
            (edit && !off ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="editar-eq" data-id="' + e.id + '">' + ic('pencil') + '<span>Editar</span></button>' : '') +
            (off && isSA() ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--primary" data-act="activar-eq" data-id="' + e.id + '">' + ic('power') + '<span>Activar equipo</span></button>' : '') + '</div>' +
            '<div class="aj-card__body" style="display:flex;flex-direction:column;gap:1rem">' +
            (off ? '<p class="adm-note">Cobranza existe en el modelo (ROL-RF-13) pero no aparece en menús, bandeja ni métricas mientras no tenga personas. Sus permisos (PERM-15, 16) siguen en borrador (P-ROL-12).</p>' :
            '<dl class="adm-stats"><div><dt>Personas</dt><dd>' + ms.length + '</dd></div><div><dt>Sin asignar</dt><dd>' + e.sinAsignar + '</dd></div><div><dt>Cupo por persona</dt><dd>' + e.cupo + '</dd></div></dl>' +
            '<dl class="adm-kv"><dt>Dirección</dt><dd>' + (dir.map(function (u) { return esc(u.nombre); }).join(', ') || '<span class="adm-muted">Sin director</span>') + '</dd>' +
            '<dt>Supervisión</dt><dd>' + (sup.map(function (u) { return esc(u.nombre); }).join(', ') || '<span class="adm-muted">Sin supervisión</span>') + '</dd>' +
            '<dt>Horario de la cola</dt><dd>' + esc(e.horario) + '</dd>' +
            '<dt>Reparto</dt><dd>' + esc(e.regla) + (isSys() ? ' · <a class="aj-link" href="p-aj-v.html?tab=assignments">Reglas</a>' : '') + '</dd>' +
            '<dt>Línea de WhatsApp</dt><dd><span class="mm-badge mm-badge--sm adm-badge-outline" title="C01">Próximamente</span></dd></dl>' +
            '<div><button type="button" class="mm-btn mm-btn--sm mm-btn--ghost" data-act="ver-personas" data-id="' + e.id + '" aria-expanded="' + !!eqState.open[e.id] + '" aria-controls="eqm-' + e.id + '">' + ic(eqState.open[e.id] ? 'chevron-up' : 'chevron-down') + '<span>' + (eqState.open[e.id] ? 'Ocultar personas' : 'Ver personas (' + ms.length + ')') + '</span></button>' +
            '<div id="eqm-' + e.id + '"' + (eqState.open[e.id] ? '' : ' hidden') + ' style="margin-top:.5rem"><ul class="adm-list" style="list-style:none;padding:0">' + ms.map(function (u) {
              return '<li style="display:flex;align-items:center;gap:.5rem;justify-content:space-between"><span class="adm-cell-person"><span class="adm-avatar" aria-hidden="true">' + initials(u.nombre) + '</span><span><span class="adm-strong">' + esc(u.nombre) + '</span><br><span class="adm-muted">' + esc(perfilNombre(u.perfil)) + (u.equipos.length > 1 ? ' · también en ' + esc(u.equipos.filter(function (x) { return x !== e.id; }).map(equipoNombre).join(', ')) : '') + '</span></span></span>' +
                (edit && u.perfil !== 'DIR' ? '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="quitar" data-id="' + e.id + '" data-u="' + u.id + '" aria-label="Quitar a ' + esc(u.nombre) + ' de ' + esc(e.nombre) + '" title="Quitar del equipo">' + ic('user-minus') + '</button>' : '') + '</li>';
            }).join('') + '</ul>' + (edit ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--soft" data-act="agregar" data-id="' + e.id + '" style="margin-top:.5rem">' + ic('user-plus') + '<span>Agregar persona</span></button>' : '') + '</div></div>') +
            '</div></section>';
        }).join('') + '</div>';
    }
    function paintDispon() {
      var eqs = visibles.filter(function (e) { return e.activo; });
      var rows = S.personas.filter(function (u) { return NIVEL[u.perfil] === 'Ejecución' && u.equipos.length && u.estado !== 'pendiente_aprobacion' && u.equipos.some(function (x) { return eqs.some(function (e) { return e.id === x; }); }) && (eqState.eq === 'todos' || u.equipos.indexOf(eqState.eq) >= 0); });
      if (SIM.estado === 'vacio') rows = [];
      body.innerHTML = (eqs.some(function (e) { return canOn('PERM-24', 'do', e.id); }) ? '' : readOnlyBanner('Ves la disponibilidad de tu equipo. Los cambios los hace la supervisión.')) +
        '<div class="adm-toolbar" style="margin:1rem 0"><div><label class="mm-label" for="d-eq">Equipo</label><select class="mm-select" id="d-eq"><option value="todos">Todos los que ves</option>' + eqs.map(function (e) { return '<option value="' + e.id + '"' + (eqState.eq === e.id ? ' selected' : '') + '>' + esc(e.nombre) + '</option>'; }).join('') + '</select></div>' +
        '<p class="adm-note" style="margin:0 0 .5rem">Quien no recibe asignaciones no entra al reparto; sus conversaciones abiertas siguen con esa persona. Cupo = máximo de conversaciones abiertas al mismo tiempo.</p></div>' +
        '<div class="mm-table-card">' + (!rows.length ? stateBlock('vacio', { icon: 'clock', title: 'Nadie que mostrar', desc: 'No hay ejecutivos en este equipo.' }) :
          '<div class="adm-tbl-wrap"><table class="mm-table adm-tbl"><caption class="adm-sr">Disponibilidad y cupo</caption><thead><tr><th scope="col">Persona</th><th scope="col">Equipos</th><th scope="col">Recibe asignaciones</th><th scope="col">Abiertas / cupo</th><th scope="col">Cupo máximo</th></tr></thead><tbody>' +
          rows.map(function (u) {
            var d = S.dispon[u.id] || (S.dispon[u.id] = { recibe: true, cupo: 15 });
            var edit = u.equipos.some(function (x) { return canOn('PERM-24', 'do', x); }) && u.estado === 'activo';
            var ab = u.abiertas || 0;
            return '<tr><td><span class="adm-cell-person"><span class="adm-avatar" aria-hidden="true">' + initials(u.nombre) + '</span><span><span class="adm-strong">' + esc(u.nombre) + '</span><br><span class="adm-muted">' + esc(perfilNombre(u.perfil)) + (u.estado !== 'activo' ? ' · ' + esc(estadoLabel(u)) : '') + '</span></span></span></td><td>' + teamChips(u.equipos) + '</td>' +
              '<td><button type="button" class="mm-switch" role="switch" aria-checked="' + (d.recibe && u.estado === 'activo') + '" data-act="recibe" data-u="' + u.id + '" aria-label="' + esc(u.nombre) + ' recibe asignaciones"' + (edit ? '' : ' disabled') + '><span></span></button></td>' +
              '<td class="mm-td-mono">' + ab + ' / ' + d.cupo + (ab >= d.cupo ? ' ' + badge('Lleno', 'subtle-warning') : '') + '</td>' +
              '<td>' + (edit ? '<input class="mm-input mm-input--sm adm-num" type="number" min="1" max="50" value="' + d.cupo + '" data-act="cupo" data-u="' + u.id + '" aria-label="Cupo máximo de ' + esc(u.nombre) + '">' : '<span class="mm-td-mono">' + d.cupo + '</span>') + '</td></tr>';
          }).join('') + '</tbody></table></div>') + '</div>';
      $('#d-eq', body).addEventListener('change', function (ev) { eqState.eq = ev.target.value; paintDispon(); });
      $$('[data-act="cupo"]', body).forEach(function (inp) {
        inp.addEventListener('change', function () {
          var u = persona(inp.getAttribute('data-u')); var d = S.dispon[u.id]; var v = Math.round(+inp.value);
          if (!(v >= 1 && v <= 50)) { inp.value = d.cupo; toast('Cupo inválido', 'Usa un número entre 1 y 50.', 'error'); return; }
          var antes = d.cupo; d.cupo = v; persist('dispon');
          log({ tipo: 'equipos', accion: 'Cambió el cupo de una persona', objeto: u.nombre, equipo: u.equipos[0], antes: 'Cupo ' + antes, despues: 'Cupo ' + v });
          toast('Cupo actualizado', u.nombre + ': máximo ' + v + ' conversaciones abiertas.', 'success'); paintDispon();
        });
      });
    }
    root.onclick = function (ev) {
      var b = ev.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
      var act = b.getAttribute('data-act'); var e = equipo(b.getAttribute('data-id'));
      if (act === 'reintentar') { SIM.estado = 'normal'; renderEquipos(root); }
      else if (act === 'ver-personas') { eqState.open[e.id] = !eqState.open[e.id]; paintEquipos(); var nb = $('[data-act="ver-personas"][data-id="' + e.id + '"]', root); if (nb) nb.focus(); }
      else if (act === 'recibe') {
        if (b.disabled) return;
        var u = persona(b.getAttribute('data-u')); var d = S.dispon[u.id]; var v = !d.recibe;
        var go = function () { d.recibe = v; persist('dispon'); log({ tipo: 'equipos', accion: v ? 'Reanudó asignaciones' : 'Pausó asignaciones', objeto: u.nombre, equipo: u.equipos[0], antes: v ? 'No recibe' : 'Recibe', despues: v ? 'Recibe' : 'No recibe' }); toast(v ? 'Asignaciones reanudadas' : 'Asignaciones en pausa', u.nombre + (v ? ' vuelve a recibir conversaciones.' : ' deja de recibir conversaciones nuevas.'), 'success'); paintDispon(); };
        if (!v) confirmar({ title: 'Pausar asignaciones de ' + u.nombre, desc: 'No recibirá conversaciones nuevas hasta que las reanudes. Sus ' + (u.abiertas || 0) + ' conversaciones abiertas siguen con esa persona.', label: 'Pausar', onConfirm: go }); else go();
      } else if (act === 'editar-eq') {
        modal({ title: 'Editar ' + e.nombre, size: 'lg', body: '<form class="adm-form" novalidate><div class="adm-row2"><div><label class="mm-label" for="f-hor">Horario de la cola</label><input class="mm-input" id="f-hor" value="' + esc(e.horario) + '"></div><div><label class="mm-label" for="f-cupo">Cupo por persona (valor inicial)</label><input class="mm-input" id="f-cupo" name="cupo" type="number" min="1" max="50" value="' + e.cupo + '">' + errP('cupo') + '</div></div>' +
          '<div><label class="mm-label" for="f-reg">Reparto</label><select class="mm-select" id="f-reg">' + ['Equitativo entre personas disponibles', 'Al menos cargado', 'Por orden de llegada'].map(function (r) { return '<option' + (r === e.regla ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select><p class="mm-help">Las reglas finas siguen en Ajustes › Asignación (solo Superadministración).</p></div></form>',
          actions: [{ label: 'Cancelar' }, { label: 'Guardar', kind: 'primary', onClick: function (c, r) {
            var cupo = Math.round(+$('#f-cupo', r).value); fieldErr(r, 'cupo', cupo >= 1 && cupo <= 50 ? '' : 'Usa un número entre 1 y 50.'); if (!(cupo >= 1 && cupo <= 50)) return false;
            var antes = e.horario + ' · ' + e.regla + ' · cupo ' + e.cupo;
            e.horario = $('#f-hor', r).value.trim() || e.horario; e.regla = $('#f-reg', r).value; e.cupo = cupo; persist('equipos');
            log({ tipo: 'equipos', accion: 'Editó un equipo', objeto: e.nombre, equipo: e.id, antes: antes, despues: e.horario + ' · ' + e.regla + ' · cupo ' + e.cupo });
            toast('Equipo actualizado', e.nombre + ' guardado.', 'success'); renderEquipos(root);
          } }] });
      } else if (act === 'activar-eq') {
        confirmar({ title: 'Activar ' + e.nombre, desc: 'Aparece en Usuarios para asignar personas. No se muestra en menús, bandeja ni métricas hasta que tenga al menos una persona. Los permisos de Cobranza siguen en borrador (P-ROL-12).', label: 'Activar',
          onConfirm: function () { e.activo = true; persist('equipos'); log({ tipo: 'equipos', accion: 'Activó un equipo', objeto: e.nombre, equipo: e.id, antes: 'Inactivo', despues: 'Activo sin personas' }); toast('Equipo activado', 'Ya puedes asignar personas a ' + e.nombre + '.', 'success'); renderEquipos(root); } });
      } else if (act === 'quitar') {
        var u2 = persona(b.getAttribute('data-u'));
        var unico = u2.equipos.length === 1 && NIVEL[u2.perfil] !== 'Sistema';
        confirmar({ title: 'Quitar a ' + u2.nombre + ' de ' + e.nombre, danger: true, label: 'Quitar del equipo',
          desc: (u2.abiertas ? 'Sus ' + u2.abiertas + ' conversaciones abiertas de ' + e.nombre + ' regresan a la cola sin asignar. ' : '') + (unico ? 'Es su único equipo: dejará de ver conversaciones hasta que tenga otro (ROL-RF-10).' : 'Sigue en ' + u2.equipos.filter(function (x) { return x !== e.id; }).map(equipoNombre).join(', ') + '.'),
          onConfirm: function () { var antes = u2.equipos.join(', '); u2.equipos = u2.equipos.filter(function (x) { return x !== e.id; }); persist('personas'); log({ tipo: 'usuarios', accion: 'Quitó a una persona de un equipo', objeto: u2.nombre, equipo: e.id, antes: antes, despues: u2.equipos.join(', ') || 'sin equipo' }); toast('Persona quitada', u2.nombre + ' ya no está en ' + e.nombre + '.', 'success'); renderEquipos(root); } });
      } else if (act === 'agregar') {
        var cand = S.personas.filter(function (u) { return u.equipos.indexOf(e.id) < 0 && NIVEL[u.perfil] !== 'Sistema' && u.perfil !== 'DIR' && u.estado === 'activo'; });
        if (!cand.length) { toast('Nadie que agregar', 'Todas las personas activas ya están en ' + e.nombre + '. Da de alta a alguien en Usuarios.', 'info'); return; }
        modal({ title: 'Agregar persona a ' + e.nombre, body: '<form class="adm-form" novalidate><div><label class="mm-label" for="f-p">Persona</label><select class="mm-select" id="f-p">' + cand.map(function (u) { return '<option value="' + u.id + '">' + esc(u.nombre) + ' · ' + esc(perfilNombre(u.perfil)) + (u.equipos.length ? ' · en ' + esc(u.equipos.map(equipoNombre).join(', ')) : ' · sin equipo') + '</option>'; }).join('') + '</select><p class="mm-help">Una persona puede estar en varios equipos (spec 05 §3.3). Ve la cola y las conversaciones de todos sus equipos.</p></div></form>',
          actions: [{ label: 'Cancelar' }, { label: 'Agregar', kind: 'primary', onClick: function (c, r) { var u3 = persona($('#f-p', r).value); var antes = u3.equipos.join(', ') || 'sin equipo'; u3.equipos.push(e.id); persist('personas'); log({ tipo: 'usuarios', accion: 'Agregó a una persona a un equipo', objeto: u3.nombre, equipo: e.id, antes: antes, despues: u3.equipos.join(', ') }); toast('Persona agregada', u3.nombre + ' ya está en ' + e.nombre + '.', 'success'); eqState.open[e.id] = true; renderEquipos(root); } }] });
      }
    };
  }


  /* ------------------------------------------------------------------ */
  /* 9. Pantalla: Plantillas de WhatsApp (p-admin-plantillas)             */
  /* ------------------------------------------------------------------ */
  var plState = { q: '', eq: 'todos', est: 'todos' };
  function plBadge(e) { var k = { aprobada: 'subtle-success', meta: 'soft-primary', director: 'subtle-warning', rechazada: 'subtle-error', inactiva: 'subtle-neutral', borrador: 'subtle-neutral' }[e]; return badge(PLANT_ESTADOS[e] || e, k); }
  function fillVars(body, ej) { return String(body).replace(/\{\{(\d+)\}\}/g, function (m, n) { var v = (ej || [])[+n - 1]; return v ? v : m; }); }
  function renderPlantillas(root) {
    var a = actor();
    var vis = function (p) { var s = can('PERM-32', 'do') || can('SOL-PLT', 'do'); if (s === 'T' || isSys()) return true; return (a.equipos || []).indexOf(p.equipo) >= 0; };
    var canAny = can('PERM-32', 'do') || can('SOL-PLT', 'do');
    var alta = function (eq) { return canOn('PERM-32', 'do', eq) === 'T'; };
    var aprueba = function (eq) { return !!canOn('PERM-32', 'do', eq); };
    var solicita = function (eq) { return !!canOn('SOL-PLT', 'do', eq) || alta(eq); };
    var eqs = equiposVisibles().filter(function (e) { return e.activo && (isSys() || (a.equipos || []).indexOf(e.id) >= 0); });
    var puedeCrear = eqs.some(function (e) { return solicita(e.id); });
    root.innerHTML = protoBar() + crumbs('Plantillas de WhatsApp') +
      head({ title: 'Plantillas de WhatsApp', mark: marksOn() ? ' ' + mark('Nuevo', 'PERM-32 y C14: la supervisión solicita, la dirección aprueba y Meta valida.') : '',
        desc: 'Mensajes aprobados por Meta para escribir fuera de la ventana de 24 horas. La supervisión solicita, la dirección del área aprueba y Meta revisa (spec 05 §5.4).',
        actions: canAny && puedeCrear ? '<button type="button" class="mm-btn mm-btn--primary" data-act="nueva">' + ic('plus') + '<span>' + (eqs.some(function (e) { return alta(e.id); }) ? 'Nueva plantilla' : 'Solicitar plantilla') + '</span></button>' : '' }) +
      (!canAny ? noAccess('las plantillas de WhatsApp') :
        '<ol class="adm-chips" aria-label="Cómo se aprueba una plantilla" style="list-style:none;padding:0;margin:0;align-items:center">' + ['Supervisión solicita', 'Dirección del área aprueba', 'Meta revisa (hasta 24 h)', 'Lista para usar en la bandeja'].map(function (t, i) { return '<li>' + badge((i + 1) + '. ' + t, i === 3 ? 'subtle-success' : 'subtle-neutral') + '</li>' + (i < 3 ? '<li aria-hidden="true">' + ic('chevron-right', 'mm-icon--3') + '</li>' : ''); }).join('') + '</ol>' +
        '<div class="adm-toolbar" role="search"><div class="adm-grow"><label class="mm-label" for="pl-q">Buscar</label><div class="mm-field mm-field--block mm-field--lead"><span class="mm-field__lead">' + ic('search') + '</span><input class="mm-input" id="pl-q" type="search" placeholder="Nombre o texto" value="' + esc(plState.q) + '"></div></div>' +
        '<div><label class="mm-label" for="pl-eq">Equipo</label><select class="mm-select" id="pl-eq"><option value="todos">Todos los que ves</option>' + eqs.map(function (e) { return '<option value="' + e.id + '"' + (plState.eq === e.id ? ' selected' : '') + '>' + esc(e.nombre) + '</option>'; }).join('') + '</select></div>' +
        '<div><label class="mm-label" for="pl-est">Estado</label><select class="mm-select" id="pl-est"><option value="todos">Todos</option>' + Object.keys(PLANT_ESTADOS).filter(function (k) { return k !== 'borrador'; }).map(function (k) { return '<option value="' + k + '"' + (plState.est === k ? ' selected' : '') + '>' + PLANT_ESTADOS[k] + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="mm-table-card" id="pl-table"></div>');
    bindProto(root, function () { renderPlantillas(root); });
    if (!canAny) return;
    $('#pl-q', root).addEventListener('input', function (e) { plState.q = e.target.value; paint(); });
    $('#pl-eq', root).addEventListener('change', function (e) { plState.eq = e.target.value; paint(); });
    $('#pl-est', root).addEventListener('change', function (e) { plState.est = e.target.value; paint(); });
    function list() {
      var n = norm(plState.q);
      return S.plant.filter(function (p) { return vis(p) && (plState.eq === 'todos' || p.equipo === plState.eq) && (plState.est === 'todos' || p.estado === plState.est) && (!n || norm(p.nombre + ' ' + p.cuerpo).indexOf(n) >= 0); })
        .sort(function (x, y) { var o = { director: 0, meta: 1, rechazada: 2, aprobada: 3, inactiva: 4 }; return (o[x.estado] - o[y.estado]) || String(y.fecha).localeCompare(String(x.fecha)); });
    }
    function paint() {
      var box = $('#pl-table', root);
      if (SIM.estado === 'cargando') { box.innerHTML = stateBlock('cargando'); return; }
      if (SIM.estado === 'error') { box.innerHTML = '<div style="padding:1rem">' + stateBlock('error', { title: 'No pudimos consultar las plantillas en Meta.', desc: 'Puede ser un problema de conexión con WhatsApp Business. Inténtalo en unos minutos.' }) + '</div>'; return; }
      var rows = SIM.estado === 'vacio' ? [] : list();
      if (!rows.length) { box.innerHTML = stateBlock('vacio', { icon: 'layout-template', title: SIM.estado === 'vacio' ? 'Todavía no hay plantillas' : 'Nada coincide con tu búsqueda', desc: SIM.estado === 'vacio' ? 'Solicita la primera para poder escribir a clientes fuera de la ventana de 24 horas.' : 'Cambia el texto o los filtros.' }); return; }
      box.innerHTML = '<div class="adm-tbl-wrap"><table class="mm-table adm-tbl"><caption class="adm-sr">Plantillas de WhatsApp</caption><thead><tr><th scope="col">Nombre</th><th scope="col">Equipo</th><th scope="col">Categoría</th><th scope="col">Estado</th><th scope="col">Solicitó</th><th scope="col" class="mm-td-right"><span class="adm-sr">Acciones</span></th></tr></thead><tbody>' +
        rows.map(function (p) {
          var acts = '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="ver" data-id="' + p.id + '" aria-label="Ver ' + esc(p.nombre) + '" title="Ver">' + ic('eye') + '</button>';
          if (p.estado === 'director' && aprueba(p.equipo)) acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--primary" data-act="aprobar" data-id="' + p.id + '">' + ic('check') + '<span>Aprobar</span></button><button type="button" class="mm-btn mm-btn--xs mm-btn--secondary" data-act="rechazar" data-id="' + p.id + '"><span>Rechazar</span></button>';
          if (p.estado === 'meta' && alta(p.equipo)) acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--secondary" data-act="meta" data-id="' + p.id + '" title="Prototipo: simula la respuesta de Meta">' + ic('refresh-cw') + '<span>Respuesta de Meta</span></button>';
          if (p.estado === 'rechazada' && solicita(p.equipo)) acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--secondary" data-act="corregir" data-id="' + p.id + '">' + ic('pencil') + '<span>Corregir y reenviar</span></button>';
          if (p.estado === 'aprobada' && alta(p.equipo)) acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="desactivar" data-id="' + p.id + '" aria-label="Desactivar ' + esc(p.nombre) + '" title="Desactivar">' + ic('power') + '</button>';
          return '<tr class="' + (p.estado === 'director' ? 'adm-pend' : '') + '"><td><span class="adm-mono adm-strong">' + esc(p.nombre) + '</span><div class="adm-muted" style="max-width:26rem;white-space:normal;margin-top:.25rem">' + esc(fillVars(p.cuerpo, p.ejemplos)) + '</div>' + (p.estado === 'rechazada' && p.motivo ? '<div class="adm-muted" style="color:var(--ui-error);margin-top:.25rem">' + esc(p.motivo) + '</div>' : '') + '</td>' +
            '<td>' + badge(equipoNombre(p.equipo), 'subtle-neutral') + '</td><td>' + esc(p.categoria) + '</td><td>' + plBadge(p.estado) + '</td><td><span class="adm-muted">' + esc(p.por) + '<br>' + esc(fmtDia(p.fecha)) + '</span></td><td><div class="adm-actions">' + acts + '</div></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    function item(id) { return S.plant.filter(function (p) { return p.id === id; })[0]; }
    function form(src) {
      var eqOk = eqs.filter(function (e) { return solicita(e.id); });
      modal({ title: src ? 'Corregir y reenviar «' + src.nombre + '»' : (eqOk.some(function (e) { return alta(e.id); }) ? 'Nueva plantilla' : 'Solicitar plantilla'), size: 'lg',
        body: '<form class="adm-form" novalidate><div class="adm-row2"><div><label class="mm-label" for="p-nom">Nombre <span class="adm-req" aria-hidden="true">*</span></label><input class="mm-input" id="p-nom" name="nombre" value="' + esc(src ? src.nombre : '') + '" placeholder="recordatorio_documentos" maxlength="60">' + errP('nombre') + '<p class="mm-help">Minúsculas y guion bajo, como lo pide Meta.</p></div>' +
          '<div><label class="mm-label" for="p-eq">Equipo</label><select class="mm-select" id="p-eq">' + eqOk.map(function (e) { return '<option value="' + e.id + '"' + (src && src.equipo === e.id ? ' selected' : '') + '>' + esc(e.nombre) + '</option>'; }).join('') + '</select></div></div>' +
          '<div class="adm-row2"><div><label class="mm-label" for="p-cat">Categoría</label><select class="mm-select" id="p-cat">' + ['Utilidad', 'Marketing'].map(function (c) { return '<option' + (src && src.categoria === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select><p class="mm-help">Marketing si invita a contratar o promociona. Meta rechaza promociones enviadas como Utilidad.</p></div>' +
          '<div><label class="mm-label">Idioma</label><input class="mm-input" value="Español (México) · es_MX" disabled></div></div>' +
          '<div><label class="mm-label" for="p-body">Texto <span class="adm-req" aria-hidden="true">*</span></label><textarea class="mm-textarea" id="p-body" name="cuerpo" rows="4" maxlength="1024">' + esc(src ? src.cuerpo : '') + '</textarea>' + errP('cuerpo') + '<p class="mm-help">Usa {{1}}, {{2}}… para los datos que cambian. Máximo 1,024 caracteres.</p></div>' +
          '<div><label class="mm-label" for="p-ej">Ejemplos de las variables, separados por «|»</label><input class="mm-input" id="p-ej" name="ejemplos" value="' + esc(src ? (src.ejemplos || []).join(' | ') : '') + '" placeholder="Lucía | $15,000">' + errP('ejemplos') + '</div>' +
          '<div><span class="mm-label">Vista previa</span><div class="adm-wa"><div class="adm-wa__bubble" id="p-prev">…</div><div class="adm-wa__meta">Plantilla · WhatsApp Business</div></div></div></form>',
        onOpen: function (r) {
          function prev() { $('#p-prev', r).textContent = fillVars($('#p-body', r).value || 'Escribe el texto de la plantilla.', $('#p-ej', r).value.split('|').map(function (s) { return s.trim(); })); }
          $('#p-body', r).addEventListener('input', prev); $('#p-ej', r).addEventListener('input', prev); prev();
        },
        actions: [{ label: 'Cancelar' }, { label: 'Enviar', kind: 'primary', icon: 'send', onClick: function (c, r) {
          var nom = $('#p-nom', r).value.trim(), body = $('#p-body', r).value.trim(), ej = $('#p-ej', r).value.split('|').map(function (s) { return s.trim(); }).filter(Boolean);
          var nv = (body.match(/\{\{\d+\}\}/g) || []).length;
          fieldErr(r, 'nombre', !nom ? 'Escribe un nombre.' : !/^[a-z0-9_]+$/.test(nom) ? 'Usa solo minúsculas, números y guion bajo.' : S.plant.some(function (p) { return p !== src && p.nombre === nom; }) ? 'Ya existe una plantilla con ese nombre.' : '');
          fieldErr(r, 'cuerpo', body ? '' : 'Escribe el texto.');
          fieldErr(r, 'ejemplos', nv && ej.length < nv ? 'Faltan ejemplos: el texto tiene ' + nv + ' variables.' : '');
          var bad = $('[aria-invalid="true"]', r); if (bad) { bad.focus(); return false; }
          var eq = $('#p-eq', r).value; var direct = alta(eq);
          var p = src || { id: uid('pl') };
          Object.assign(p, { nombre: nom, equipo: eq, categoria: $('#p-cat', r).value, cuerpo: body, ejemplos: ej, estado: direct ? 'meta' : 'director', motivo: null, por: actor().nombre, porId: actor().id, fecha: hoy() });
          if (!src) S.plant.push(p); persist('plant');
          log({ tipo: 'plantillas', accion: direct ? 'Envió una plantilla a Meta' : (src ? 'Corrigió y reenvió una plantilla' : 'Solicitó una plantilla de WhatsApp'), objeto: nom, equipo: eq, antes: src ? 'Rechazada' : '—', despues: PLANT_ESTADOS[p.estado] });
          toast(direct ? 'Plantilla enviada a Meta' : 'Solicitud enviada', direct ? 'Meta suele responder en menos de 24 horas.' : 'La dirección de ' + equipoNombre(eq) + ' la revisa antes de mandarla a Meta.', 'success');
          renderPlantillas(root);
        } }] });
    }
    root.onclick = function (ev) {
      var b = ev.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
      var act = b.getAttribute('data-act'); var p = b.hasAttribute('data-id') ? item(b.getAttribute('data-id')) : null;
      if (act === 'reintentar') { SIM.estado = 'normal'; renderPlantillas(root); }
      else if (act === 'nueva') form(null);
      else if (act === 'corregir') form(p);
      else if (act === 'ver') modal({ title: p.nombre, desc: equipoNombre(p.equipo) + ' · ' + p.categoria + ' · es_MX', size: 'lg', body: '<div class="adm-wa"><div class="adm-wa__bubble">' + esc(fillVars(p.cuerpo, p.ejemplos)) + '</div><div class="adm-wa__meta">Plantilla · WhatsApp Business</div></div><dl class="adm-kv" style="margin-top:1rem"><dt>Estado</dt><dd>' + plBadge(p.estado) + '</dd><dt>Texto con variables</dt><dd class="adm-mono">' + esc(p.cuerpo) + '</dd><dt>Solicitó</dt><dd>' + esc(p.por) + ' · ' + esc(fmtDia(p.fecha)) + '</dd>' + (p.motivo ? '<dt>Motivo</dt><dd>' + esc(p.motivo) + '</dd>' : '') + '</dl>', actions: [{ label: 'Cerrar', kind: 'secondary' }] });
      else if (act === 'aprobar') {
        if (p.porId === actor().id) { toast('No puedes aprobar tu propia solicitud', 'La aprueba la dirección del área.', 'warning'); return; }
        confirmar({ title: 'Aprobar «' + p.nombre + '»', desc: 'Se envía a Meta para su revisión. Cuando Meta la apruebe estará disponible en la bandeja de ' + equipoNombre(p.equipo) + '.', label: 'Aprobar y enviar a Meta', icon: 'check',
          onConfirm: function () { p.estado = 'meta'; persist('plant'); log({ tipo: 'plantillas', accion: 'Aprobó una plantilla', objeto: p.nombre, equipo: p.equipo, antes: 'Pendiente de aprobación del director', despues: 'En revisión de Meta' }); toast('Plantilla aprobada', 'Se envió a Meta.', 'success'); renderPlantillas(root); } });
      } else if (act === 'rechazar') {
        modal({ title: 'Rechazar «' + p.nombre + '»', desc: 'Quien la solicitó verá el motivo y podrá corregirla.', body: '<form class="adm-form" novalidate><div><label class="mm-label" for="f-mot">Motivo <span class="adm-req" aria-hidden="true">*</span></label><textarea class="mm-textarea" id="f-mot" name="motivo" rows="3"></textarea>' + errP('motivo') + '</div></form>',
          actions: [{ label: 'Cancelar' }, { label: 'Rechazar', kind: 'danger', onClick: function (c, r) { var m = $('#f-mot', r).value.trim(); fieldErr(r, 'motivo', m ? '' : 'Escribe el motivo.'); if (!m) return false; p.estado = 'rechazada'; p.motivo = 'Dirección: ' + m; persist('plant'); log({ tipo: 'plantillas', accion: 'Rechazó una plantilla', objeto: p.nombre, equipo: p.equipo, antes: 'Pendiente de aprobación del director', despues: 'Rechazada · ' + m }); toast('Plantilla rechazada', 'Se avisó a ' + p.por + '.', 'info'); renderPlantillas(root); } }] });
      } else if (act === 'meta') {
        modal({ title: 'Prototipo · Respuesta de Meta', desc: 'En producción llega por webhook. Elige el resultado para «' + p.nombre + '».', body: '<p class="adm-note">Meta revisa categoría, contenido y variables.</p>',
          actions: [{ label: 'Rechazada', kind: 'danger', onClick: function () { p.estado = 'rechazada'; p.motivo = 'Meta: el contenido no corresponde a la categoría elegida.'; persist('plant'); log({ tipo: 'plantillas', accion: 'Meta rechazó una plantilla', objeto: p.nombre, equipo: p.equipo, antes: 'En revisión de Meta', despues: 'Rechazada' }); renderPlantillas(root); } },
            { label: 'Aprobada', kind: 'primary', onClick: function () { p.estado = 'aprobada'; persist('plant'); log({ tipo: 'plantillas', accion: 'Meta aprobó una plantilla', objeto: p.nombre, equipo: p.equipo, antes: 'En revisión de Meta', despues: 'Aprobada por Meta' }); toast('Plantilla aprobada por Meta', 'Ya aparece en la bandeja de ' + equipoNombre(p.equipo) + '.', 'success'); renderPlantillas(root); } }] });
      } else if (act === 'desactivar') {
        confirmar({ title: 'Desactivar «' + p.nombre + '»', desc: 'Deja de aparecer en la bandeja. Las campañas programadas que la usan se detienen.', label: 'Desactivar', danger: true,
          onConfirm: function () { p.estado = 'inactiva'; persist('plant'); log({ tipo: 'plantillas', accion: 'Desactivó una plantilla', objeto: p.nombre, equipo: p.equipo, antes: 'Aprobada por Meta', despues: 'Desactivada' }); toast('Plantilla desactivada', '', 'success'); renderPlantillas(root); } });
      }
    };
    paint();
  }


  /* ------------------------------------------------------------------ */
  /* 10. Pantalla: Perfiles y permisos (p-perfiles)                       */
  /* ------------------------------------------------------------------ */
  var SCOPE = { T: 'Todo', G: 'Sus equipos', P: 'Lo asignado' };
  var SCOPE_NG = { T: 'Todo', G: 'Su equipo', P: 'Lo asignado' };
  var MODS = []; CATALOGO.forEach(function (f) { if (MODS.indexOf(f.mod) < 0) MODS.push(f.mod); });
  var pfState = { view: QS.get('tab') === 'matriz' ? 'matriz' : (QS.get('perfil') ? 'editor' : 'lista'), sel: QS.get('perfil'), draft: null, mmode: 'perfil', func: 'PERM-30', mod: 'todos', soloDif: false, q: '' };
  var MENU_PREVIEW = [
    ['bandeja', 'Conversaciones', ['PERM-01']], ['prospectos', 'Mis prospectos', ['PERM-13']], ['metricas', 'Métricas', ['PERM-20']],
    ['reportes', 'Reportes WhatsApp', ['PERM-50', 'PERM-51', 'PERM-52', 'PERM-53', 'PERM-54', 'PERM-55']], ['campanas', 'Campañas', ['PERM-22']],
    ['qa', 'Auditoría QA', ['PERM-23']], ['flujos', 'Flujos', ['PERM-33']], ['atributos', 'Atributos', ['PERM-34']],
    ['herramientas', 'Herramientas de prueba (staging)', ['PERM-43']], ['cuenta', 'Mi cuenta', ['PERM-41']]
  ];
  function previewFor(perms, equipos) {
    var tmp = { id: '__preview', name: 'Vista previa', type: 'medida', perms: perms, activo: true };
    S.perfiles.push(tmp); OVERRIDE = { id: 'vercomo', nombre: 'Ver como', perfil: '__preview', equipos: equipos, verComo: true, estado: 'activo' };
    try {
      var menu = MENU_PREVIEW.filter(function (m) { return m[2].some(function (k) { return can(k, 'view'); }); }).map(function (m) { return m[0] === 'bandeja' ? (can('PERM-02', 'view') ? 'Bandeja del equipo' : 'Mi bandeja') : m[1]; });
      var cards = adminCardsFor();
      if (cards.length) menu.splice(menu.length - 1, 0, 'Administración');
      return { menu: menu, cards: cards };
    } finally { OVERRIDE = null; S.perfiles.pop(); }
  }
  function verComoModal(pid, perms) {
    var p = perfil(pid) || { id: pid, name: 'Perfil en edición' };
    var defEq = PERFIL_EQUIPO[pid] ? [PERFIL_EQUIPO[pid]] : pid === 'DIR' ? ['ventas'] : [];
    var eqs = S.equipos.filter(function (e) { return e.activo || e.id === PERFIL_EQUIPO[pid]; });
    modal({ title: 'Ver como «' + p.name + '»', desc: 'Lo que vería una persona con este perfil y estos equipos. Solo lectura y sin datos de clientes (PRF-RF-08, PRF-RNF-05).', size: 'lg',
      body: '<fieldset class="adm-fieldset"><legend class="mm-label">Equipos</legend><div class="adm-checks">' + eqs.map(function (e) { return '<label class="aj-checkbox"><input type="checkbox" value="' + e.id + '"' + (defEq.indexOf(e.id) >= 0 ? ' checked' : '') + '><span>' + esc(e.nombre) + '</span></label>'; }).join('') + '</div></fieldset><div id="vc-out" style="margin-top:1rem" aria-live="polite"></div>',
      onOpen: function (r) {
        function paint() {
          var eqSel = $$('input[type=checkbox]:checked', r).map(function (i) { return i.value; });
          var pv = previewFor(perms || p.perms, eqSel);
          $('#vc-out', r).innerHTML = '<div class="adm-row2"><div><span class="mm-label">Menú</span><ul class="adm-list">' + pv.menu.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' +
            (!eqSel.length && NIVEL[pid] !== 'Sistema' ? '<p class="adm-note" style="color:var(--ui-error)">Sin equipo no ve conversaciones aunque el perfil lo permita (ROL-RF-10).</p>' : '') + '</div>' +
            '<div><span class="mm-label">Administración</span>' + (pv.cards.length ? '<ul class="adm-list">' + pv.cards.map(function (s) { return s.entries.map(function (e) { return '<li>' + esc(e.title) + (e.line ? ' (' + e.line + ')' : '') + ' · <span class="adm-muted">' + esc(MODE_LABEL[e.mode][0]) + '</span></li>'; }).join(''); }).join('') + '</ul>' : '<p class="adm-note">Sin acceso a Administración.</p>') + '</div></div>';
          r._eq = eqSel;
        }
        $$('input[type=checkbox]', r).forEach(function (i) { i.addEventListener('change', paint); }); paint();
      },
      actions: [{ label: 'Cerrar' }].concat(perfil(pid) && !perms ? [{ label: 'Abrir Administración como esta persona', kind: 'primary', icon: 'eye', onClick: function (c, r) { lsSet('mmadmin.vercomo', JSON.stringify({ perfil: pid, equipos: r._eq || [] })); location.href = 'p-admin.html'; } }] : []) });
  }

  function renderPerfiles(root) {
    var a = actor();
    var vw = can('PERM-44', 'view');
    root.innerHTML = protoBar({ estados: pfState.view === 'lista' }) + crumbs('Perfiles y permisos') + '<div id="pf-body"></div>';
    bindProto(root, function () { renderPerfiles(root); });
    var body = $('#pf-body', root);
    if (!vw) { body.innerHTML = head({ title: 'Perfiles y permisos' }) + noAccess('Perfiles y permisos'); return; }
    if (pfState.view === 'editor' && perfil(pfState.sel)) return paintEditor(body);
    pfState.view = pfState.view === 'matriz' ? 'matriz' : 'lista';
    body.innerHTML = head({ title: 'Perfiles y permisos', mark: marksOn() ? ' ' + mark('Nuevo', 'PERM-44 y PRF-RF-02: hoy Usuarios solo tiene 5 roles fijos.') : '',
      desc: 'Cada perfil es un conjunto de permisos con check por módulo: Ver o Hacer, y el alcance (Todo, Sus equipos o Lo asignado). El equipo de cada persona se define en Usuarios.',
      actions: can('PERM-44', 'do') ? '<button type="button" class="mm-btn mm-btn--primary" data-act="nuevo">' + ic('plus') + '<span>Nuevo perfil</span></button>' : '' }) +
      '<div class="adm-tabs-row">' + tabsHtml('pf-tabs', [['lista', 'Perfiles', 'list-checks'], ['matriz', 'Matriz de permisos', 'layout-grid']], pfState.view, 'Vista') + '</div><div id="pf-main" style="margin-top:1rem"></div>';
    bindTabs(body, 'pf-tabs', function (t, kb) { pfState.view = t; setQuery('tab', t === 'matriz' ? 'matriz' : null); renderPerfiles(root); if (kb) $('#pf-tabs [data-tab="' + t + '"]', root).focus(); });
    if (pfState.view === 'matriz') paintMatriz($('#pf-main', body)); else paintLista($('#pf-main', body));

    function paintLista(box) {
      if (SIM.estado === 'cargando') { box.innerHTML = '<div class="mm-table-card">' + stateBlock('cargando') + '</div>'; return; }
      if (SIM.estado === 'error') { box.innerHTML = stateBlock('error', { title: 'No pudimos cargar los perfiles.' }); return; }
      var list = SIM.estado === 'vacio' ? [] : S.perfiles.filter(function (p) { return p.id !== '__preview'; });
      if (!list.length) { box.innerHTML = '<div class="mm-table-card">' + stateBlock('vacio', { icon: 'list-checks', title: 'No hay perfiles', desc: 'Restablece los datos del prototipo para volver a los 11 predefinidos.' }) + '</div>'; return; }
      box.innerHTML = '<div class="mm-table-card"><div class="adm-tbl-wrap"><table class="mm-table adm-tbl"><caption class="adm-sr">Perfiles</caption><thead><tr><th scope="col">Perfil</th><th scope="col">Nivel</th><th scope="col">Tipo</th><th scope="col">Personas activas</th><th scope="col">Último cambio</th><th scope="col" class="mm-td-right"><span class="adm-sr">Acciones</span></th></tr></thead><tbody>' +
        list.map(function (p) {
          var n = usuariosDe(p.id); var tipo = p.type === 'sistema' ? badge('Sistema', 'soft-primary') : p.type === 'predefinido' ? badge('Predefinido', 'subtle-neutral') : badge('A la medida', 'subtle-warning');
          var dif = ORIGEN[p.id] && JSON.stringify(normPerms(ORIGEN[p.id].perms)) !== JSON.stringify(normPerms(p.perms));
          return '<tr' + (p.activo === false ? ' style="opacity:.6"' : '') + '><td><a class="adm-strong aj-link" href="p-perfiles.html?perfil=' + encodeURIComponent(p.id) + '" data-open="' + p.id + '">' + esc(p.name) + '</a>' + (PERFIL_COBRANZA.indexOf(p.id) >= 0 ? ' ' + badge('Futuro · oculto', 'subtle-neutral') : '') + (dif ? ' ' + badge('Modificado', 'subtle-warning') : '') + (p.activo === false ? ' ' + badge('Inactivo', 'subtle-error') : '') +
            (p.id === a.perfil ? '<div class="adm-muted">Tu perfil</div>' : '') + '</td><td>' + esc(NIVEL[p.id] || '—') + '</td><td>' + tipo + '</td><td class="mm-td-mono">' + (n ? '<a class="aj-link" href="p-usuarios.html?perfil=' + encodeURIComponent(p.id) + '">' + n + '</a>' : '0') + '</td><td><span class="adm-muted">' + esc(fmtDia(p.actualizado)) + ' · ' + esc(p.actualizadoPor || '—') + '</span></td>' +
            '<td><div class="adm-actions"><button type="button" class="mm-btn mm-btn--xs mm-btn--ghost" data-act="vercomo" data-id="' + p.id + '">' + ic('eye') + '<span>Ver como</span></button>' +
            '<button type="button" class="mm-btn mm-btn--xs mm-btn--secondary" data-open="' + p.id + '">' + ic(locked(p) ? 'eye' : 'pencil') + '<span>' + (locked(p) ? 'Ver' : 'Editar') + '</span></button></div></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="adm-note" style="margin-top:.75rem">Cobranza (SC, EC) existe desde ahora pero no aparece en menús ni bandeja mientras su equipo no tenga personas (ROL-RF-13, P-ROL-12).</p>';
    }
    function paintMatriz(box) {
      var cols = S.perfiles.filter(function (p) { return p.activo !== false && p.id !== '__preview'; });
      var mods = pfState.mod === 'todos' ? MODS : [pfState.mod];
      function cell(p, f) {
        var x = p.perms[f.key]; var o = ORIGEN[p.id] && ORIGEN[p.id].perms[f.key];
        var code = x && (x.view || x.do) ? (x.do ? 'E' : 'V') + '·' + (x.scope || 'T') : '—';
        var ocode = o && (o.view || o.do) ? (o.do ? 'E' : 'V') + '·' + (o.scope || 'T') : '—';
        var dif = ORIGEN[p.id] && code !== ocode;
        return { code: code, dif: dif, html: '<td class="adm-cellm"><span class="adm-sc ' + (code === '—' ? 'adm-sc--none' : 'adm-sc--' + code[0]) + (dif ? ' adm-sc--diff' : '') + '" title="' + esc(p.name + ' · ' + f.name + ': ' + (code === '—' ? 'Sin acceso' : (code[0] === 'E' ? 'Hacer' : 'Ver') + ' · ' + SCOPE[code[2]]) + (dif ? ' (origen: ' + ocode + ')' : '')) + '">' + code + '</span></td>' };
      }
      var html = '<div class="adm-toolbar" style="margin-bottom:1rem">' + tabsHtml('mx-mode', [['perfil', 'Por perfil'], ['nivel', 'Nivel × equipo']], pfState.mmode, 'Forma de la matriz') +
        (pfState.mmode === 'perfil' ? '<div><label class="mm-label" for="mx-mod">Módulo</label><select class="mm-select" id="mx-mod"><option value="todos">Todos</option>' + MODS.map(function (m) { return '<option' + (pfState.mod === m ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select></div>' +
          '<label class="aj-checkbox" style="align-self:center"><input type="checkbox" id="mx-dif"' + (pfState.soloDif ? ' checked' : '') + '><span>Solo lo que cambió contra el origen</span></label>'
          : '<div class="adm-grow"><label class="mm-label" for="mx-func">Funcionalidad</label><select class="mm-select" id="mx-func">' + MODS.map(function (m) { return '<optgroup label="' + esc(m) + '">' + CATALOGO.filter(function (f) { return f.mod === m; }).map(function (f) { return '<option value="' + f.key + '"' + (pfState.func === f.key ? ' selected' : '') + '>' + esc(f.name) + ' (' + f.key + ')</option>'; }).join('') + '</optgroup>'; }).join('') + '</select></div>') +
        '</div><div class="adm-legend" style="margin-bottom:.75rem"><span><span class="adm-sc adm-sc--E">E·G</span> Hacer (incluye Ver)</span><span><span class="adm-sc adm-sc--V">V·G</span> Solo ver</span><span>T Todo · G Sus equipos · P Lo asignado</span><span><span class="adm-sc adm-sc--diff">&nbsp;</span> Distinto del origen (spec 05)</span></div>';
      if (pfState.mmode === 'perfil') {
        html += '<div class="mm-table-card"><div class="adm-tbl-wrap" style="max-height:70vh;overflow:auto"><table class="mm-table adm-tbl adm-matrix"><caption class="adm-sr">Matriz de permisos por perfil</caption><thead><tr><th scope="col" class="adm-sticky">Funcionalidad</th>' + cols.map(function (p) { return '<th scope="col" class="adm-colh" title="' + esc(p.name) + '">' + esc(p.id.length <= 3 ? p.id : p.name.slice(0, 10) + '…') + '</th>'; }).join('') + '</tr></thead><tbody>';
        mods.forEach(function (m) {
          var fs = CATALOGO.filter(function (f) { return f.mod === m; });
          var rows = fs.map(function (f) { var cs = cols.map(function (p) { return cell(p, f); }); return { f: f, cs: cs, dif: cs.some(function (c) { return c.dif; }) }; }).filter(function (r) { return !pfState.soloDif || r.dif; });
          if (!rows.length) return;
          html += '<tr class="adm-modrow"><td class="adm-sticky" colspan="' + (cols.length + 1) + '">' + esc(m) + '</td></tr>' + rows.map(function (r) { return '<tr><th scope="row" class="adm-sticky" style="font-weight:600;text-transform:none">' + esc(r.f.name) + ' <span class="adm-mono adm-muted">' + r.f.key + '</span></th>' + r.cs.map(function (c) { return c.html; }).join('') + '</tr>'; }).join('');
        });
        html += '</tbody></table></div></div><p class="adm-note" style="margin-top:.5rem">Columnas: ' + cols.map(function (p) { return p.id + ' = ' + esc(p.name); }).join(' · ') + '.</p>';
      } else {
        var f = cat(pfState.func) || CATALOGO[0];
        var teams = S.equipos.filter(function (e) { return e.activo || e.id === 'cobranza'; });
        var niveles = [['Dirección', function () { return 'DIR'; }], ['Supervisión', function (t) { return { ventas: 'SV', ampliaciones: 'SAm', sac: 'SS', cobranza: 'SC' }[t]; }], ['Ejecución', function (t) { return { ventas: 'EV', ampliaciones: 'EAm', sac: 'AS', cobranza: 'EC' }[t]; }]];
        function txt(pid) { var p = perfil(pid); var x = p && p.perms[f.key]; if (!x || !(x.view || x.do)) return '<span class="adm-sc adm-sc--none">Sin acceso</span>'; return '<span class="adm-sc adm-sc--' + (x.do ? 'E' : 'V') + '">' + (x.do ? 'Hacer' : 'Ver') + ' · ' + SCOPE_NG[x.scope || 'T'] + '</span>'; }
        html += '<div class="mm-table-card"><div class="adm-tbl-wrap"><table class="mm-table adm-tbl adm-matrix"><caption class="adm-sr">' + esc(f.name) + ': nivel por equipo</caption><thead><tr><th scope="col">Nivel</th>' + teams.map(function (t) { return '<th scope="col" class="adm-colh">' + esc(t.nombre) + (t.id === 'cobranza' ? ' <span class="adm-muted">(futuro)</span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
          '<tr><th scope="row">Sistema</th><td colspan="' + teams.length + '" style="text-align:left">Superadministrador: ' + txt('SA') + ' &nbsp; Administrador de la plataforma: ' + txt('AP') + '</td></tr>' +
          niveles.map(function (n) { return '<tr><th scope="row">' + n[0] + '</th>' + teams.map(function (t) { return '<td class="adm-cellm">' + txt(n[1](t.id)) + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table></div></div><p class="adm-note" style="margin-top:.5rem">' + esc(f.mod) + ' › ' + esc(f.name) + ' (' + f.key + '). Acciones posibles: ' + f.acts.map(function (x) { return x === 'V' ? 'Ver' : 'Hacer'; }).join(', ') + ' · Alcances posibles: ' + f.scopes.map(function (s) { return SCOPE[s]; }).join(', ') + '. «Su equipo» se aplica a los equipos de cada persona (spec 05 §3.3).</p>';
      }
      box.innerHTML = html;
      bindTabs(box, 'mx-mode', function (t) { pfState.mmode = t; paintMatriz(box); $('#mx-mode [data-tab="' + t + '"]', box).focus(); });
      var mm = $('#mx-mod', box); if (mm) mm.addEventListener('change', function () { pfState.mod = mm.value; paintMatriz(box); });
      var md = $('#mx-dif', box); if (md) md.addEventListener('change', function () { pfState.soloDif = md.checked; paintMatriz(box); });
      var mf = $('#mx-func', box); if (mf) mf.addEventListener('change', function () { pfState.func = mf.value; paintMatriz(box); });
    }
    root.onclick = function (ev) {
      var b = ev.target.closest('[data-act],[data-open]'); if (!b || !root.contains(b)) return;
      if (b.hasAttribute('data-open')) { ev.preventDefault(); pfState.view = 'editor'; pfState.sel = b.getAttribute('data-open'); pfState.draft = null; setQuery('perfil', pfState.sel); setQuery('tab', null); renderPerfiles(root); return; }
      var act = b.getAttribute('data-act');
      if (act === 'reintentar') { SIM.estado = 'normal'; renderPerfiles(root); }
      else if (act === 'vercomo') verComoModal(b.getAttribute('data-id'));
      else if (act === 'nuevo') nuevoPerfil(null);
    };
  }
  function normPerms(pp) { var o = {}; Object.keys(pp || {}).sort().forEach(function (k) { var x = pp[k]; if (x && (x.view || x.do)) o[k] = (x.view ? 'V' : '') + (x.do ? 'H' : '') + (x.scope || 'T'); }); return o; }
  function locked(p) {
    var a = actor();
    if (p.type === 'sistema') return 'El perfil Superadministrador es de sistema: tiene todo y no se edita.';
    if (a.verComo) return 'Ver como: solo lectura.';
    if (!can('PERM-44', 'do')) return 'Solo lectura: tu perfil no edita perfiles.';
    if (p.id === a.perfil) return 'No puedes editar el perfil que tienes asignado. Pide a otra persona con permiso que lo haga.';
    return null;
  }
  function guardOpt(f, act, scope) {
    if (isSA()) return null;
    if (scope === 'T' && DATA_MODS.indexOf(f.mod) >= 0) return 'Solo el Superadministrador otorga «Todo» sobre datos de clientes.';
    if (f.key === 'PERM-44' && act === 'do') return 'No puedes otorgar «Perfiles y permisos · Hacer» a otro perfil.';
    if (f.key === 'PERM-43' && act === 'do') return null;
    return null;
  }
  function nuevoPerfil(from) {
    modal({ title: from ? 'Duplicar «' + from.name + '»' : 'Nuevo perfil', desc: from ? 'El nuevo perfil tiene los mismos checks y 0 personas.' : 'Empieza vacío o copia los checks de otro perfil.',
      body: '<form class="adm-form" novalidate><div><label class="mm-label" for="np-n">Nombre <span class="adm-req" aria-hidden="true">*</span></label><input class="mm-input" id="np-n" name="nombre" maxlength="60" value="' + esc(from ? from.name + ' (copia)' : '') + '" placeholder="Ej: Asesor SAC nocturno">' + errP('nombre') + '</div>' +
        '<div><label class="mm-label" for="np-d">Descripción</label><textarea class="mm-textarea" id="np-d" rows="2" maxlength="200" placeholder="Para qué sirve y quién lo usa"></textarea></div>' +
        (from ? '' : '<div><label class="mm-label" for="np-f">Partir de</label><select class="mm-select" id="np-f"><option value="">Perfil vacío (sin permisos, solo Mi cuenta)</option>' + S.perfiles.filter(function (p) { return p.type !== 'sistema'; }).map(function (p) { return '<option value="' + p.id + '">Copiar «' + esc(p.name) + '»</option>'; }).join('') + '</select></div>') + '</form>',
      actions: [{ label: 'Cancelar' }, { label: from ? 'Duplicar' : 'Crear perfil', kind: 'primary', onClick: function (c, r) {
        var n = $('#np-n', r).value.trim();
        fieldErr(r, 'nombre', !n ? 'Escribe un nombre.' : S.perfiles.some(function (p) { return norm(p.name) === norm(n); }) ? 'Ya existe un perfil con ese nombre.' : '');
        if ($('[aria-invalid="true"]', r)) { $('#np-n', r).focus(); return false; }
        var src = from || perfil(($('#np-f', r) || {}).value);
        var perms = src ? clone(src.perms) : { 'PERM-41': { view: true, do: true, scope: 'P' } };
        if (!isSA()) Object.keys(perms).forEach(function (k) { var f = cat(k); if (f && perms[k].scope === 'T' && DATA_MODS.indexOf(f.mod) >= 0) perms[k].scope = 'G'; if (k === 'PERM-44') perms[k].do = false; });
        var id = 'C' + Date.now().toString(36);
        S.perfiles.push({ id: id, name: n, type: 'medida', descripcion: $('#np-d', r).value.trim(), perms: perms, activo: true, actualizado: hoy(), actualizadoPor: actor().nombre });
        persist('perfiles');
        log({ tipo: 'perfiles', accion: from ? 'Duplicó un perfil' : 'Creó un perfil', objeto: n, antes: from ? 'Copia de ' + from.name : '—', despues: Object.keys(normPerms(perms)).length + ' funcionalidades con acceso' });
        toast(from ? 'Perfil duplicado' : 'Perfil creado', 'Tiene 0 personas. Ajusta los checks y guarda.', 'success');
        pfState.view = 'editor'; pfState.sel = id; pfState.draft = null; setQuery('perfil', id);
        renderPerfiles($('#adm-root'));
      } }] });
  }

  function paintEditor(body) {
    var root = $('#adm-root');
    var saved = perfil(pfState.sel);
    if (!pfState.draft || pfState.draft.id !== saved.id) pfState.draft = clone(saved);
    var p = pfState.draft;
    var lk = locked(saved);
    var nUsers = usuariosDe(saved.id);
    var diffs = diffPerfil(saved, p);
    body.innerHTML = '<div style="display:flex;align-items:center;gap:.5rem"><button type="button" class="mm-btn mm-btn--sm mm-btn--ghost" data-act="volver">' + ic('chevron-left') + '<span>Todos los perfiles</span></button></div>' +
      '<header class="adm-head"><div style="flex:1;min-width:0"><h2 class="adm-title">' + esc(saved.name) + ' ' + (saved.type === 'sistema' ? badge('Sistema', 'soft-primary') : saved.type === 'predefinido' ? badge('Predefinido', 'subtle-neutral') : badge('A la medida', 'subtle-warning')) + (saved.activo === false ? ' ' + badge('Inactivo', 'subtle-error') : '') + '</h2>' +
      '<p class="adm-desc">' + esc(NIVEL[saved.id] ? 'Nivel: ' + NIVEL[saved.id] + ' · ' : '') + nUsers + (nUsers === 1 ? ' persona activa' : ' personas activas') + ' · Último cambio ' + esc(fmtDia(saved.actualizado)) + ' por ' + esc(saved.actualizadoPor || '—') + '</p></div>' +
      '<div class="adm-head__actions"><button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="vercomo">' + ic('eye') + '<span>Ver como</span></button>' +
      (can('PERM-44', 'do') && saved.type !== 'sistema' && !actor().verComo ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="duplicar">' + ic('copy') + '<span>Duplicar</span></button>' : '') +
      (!lk && ORIGEN[saved.id] ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="restaurar">' + ic('rotate-ccw') + '<span>Restaurar valores de origen</span></button>' : '') +
      (!lk ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--' + (saved.activo === false ? 'secondary' : 'danger-outline') + '" data-act="activo">' + ic('power') + '<span>' + (saved.activo === false ? 'Reactivar' : 'Desactivar') + '</span></button>' : '') +
      (!lk && saved.type === 'medida' && !nUsers ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--ghost" data-act="eliminar" aria-label="Eliminar perfil">' + ic('trash-2') + '</button>' : '') +
      (!lk ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--primary" data-act="guardar"' + (diffs.length ? '' : ' disabled') + '>' + ic('save') + '<span>Guardar' + (diffs.length ? ' (' + diffs.length + ')' : '') + '</span></button>' : '') + '</div></header>' +
      (lk ? '<div class="mm-banner mm-banner--info adm-banner" role="note">' + ic('lock') + '<div><p>' + esc(lk) + '</p>' + (actor().perfil === 'AP' && saved.id === 'AP' ? '<p>Guarda contra escalamiento de privilegios (PRF-RF-06).</p>' : '') + '</div></div>' : '') +
      (!lk ? '<div class="adm-row2"><div><label class="mm-label" for="pe-n">Nombre</label><input class="mm-input" id="pe-n" maxlength="60" value="' + esc(p.name) + '"' + (saved.type === 'predefinido' ? ' title="Puedes renombrarlo; «Restaurar» no cambia el nombre"' : '') + '><p class="adm-err" id="pe-n-err" data-err="pe-n" hidden></p></div><div><label class="mm-label" for="pe-d">Descripción</label><input class="mm-input" id="pe-d" maxlength="200" value="' + esc(p.descripcion || '') + '" placeholder="Para qué sirve este perfil"></div></div>' : '') +
      (!isSA() && !lk ? '<p class="adm-note">Como Administrador de la plataforma no puedes otorgar «Todo» en Bandeja, Datos del cliente, Prospectos, Cobranza ni Reportes, ni «Perfiles y permisos · Hacer» (PRF-RF-06). Esas opciones aparecen deshabilitadas.</p>' : '') +
      '<div id="dep-note" role="status" aria-live="polite"></div>' +
      MODS.map(function (m) {
        var fs = CATALOGO.filter(function (f) { return f.mod === m; });
        var total = 0, on = 0; fs.forEach(function (f) { f.acts.forEach(function (x) { total++; var v = p.perms[f.key]; if (v && (x === 'V' ? v.view : v.do)) on++; }); });
        var mid = 'mod-' + norm(m).replace(/[^a-z]+/g, '-');
        return '<section class="aj-card adm-mod" aria-labelledby="' + mid + '"><div class="aj-card__header adm-mod__head"><h3 class="adm-mod__name" id="' + mid + '">' + esc(m) + (m === 'Reportes' && marksOn() ? ' ' + mark('Nuevo', 'R00 §9.1: PERM-50 a 57.') : '') + (PERFIL_COBRANZA.length && m === 'Cobranza' ? ' ' + badge('Borrador · P-ROL-12', 'subtle-neutral') : '') + '</h3>' +
          '<label class="aj-checkbox"><input type="checkbox" data-mod="' + esc(m) + '"' + (on === total ? ' checked' : '') + (lk ? ' disabled' : '') + ' aria-label="Marcar todo el módulo ' + esc(m) + '"><span class="adm-muted">Todo el módulo · ' + on + ' de ' + total + '</span></label></div>' +
          '<div class="adm-tbl-wrap"><table class="adm-perm-tbl"><caption class="adm-sr">' + esc(m) + '</caption><thead><tr><th scope="col">Funcionalidad</th><th scope="col" class="adm-c">Ver</th><th scope="col" class="adm-c">Hacer</th><th scope="col">Alcance</th></tr></thead><tbody>' +
          fs.map(function (f) {
            var v = p.perms[f.key] || {}; var sv = saved.perms[f.key] || {};
            var chg = (!!v.view !== !!sv.view) || (!!v.do !== !!sv.do) || ((v.view || v.do) && v.scope !== sv.scope);
            function chk(act, letter) {
              if (f.acts.indexOf(letter) < 0) return '<span class="adm-na" aria-label="No aplica">—</span>';
              var g = !lk && act === 'do' ? guardOpt(f, 'do') : null;
              var checked = act === 'view' ? (v.view || (v.do && f.acts.indexOf('V') >= 0)) : v.do;
              return '<label class="aj-checkbox"' + (g ? ' title="' + esc(g) + '"' : '') + '><input type="checkbox" data-k="' + f.key + '" data-a="' + act + '"' + (checked ? ' checked' : '') + (lk || (g && !checked) ? ' disabled' : '') + ' aria-label="' + (act === 'view' ? 'Ver ' : 'Hacer ') + esc(f.name) + '"></label>';
            }
            var any = v.view || v.do;
            var sel = '<select class="mm-select mm-input--sm" data-scope="' + f.key + '" aria-label="Alcance de ' + esc(f.name) + '"' + (lk || !any || f.scopes.length < 2 ? ' disabled' : '') + '>' + f.scopes.map(function (s) { var g = guardOpt(f, 'scope', s); return '<option value="' + s + '"' + ((v.scope || f.scopes[Math.min(1, f.scopes.length - 1)]) === s ? ' selected' : '') + (g && !lk && v.scope !== s ? ' disabled title="' + esc(g) + '"' : '') + '>' + SCOPE[s] + (g && !lk ? ' (solo Superadmin)' : '') + '</option>'; }).join('') + '</select>';
            return '<tr' + (chg ? ' class="adm-chg"' : '') + '><td><span style="font-weight:600">' + esc(f.name) + '</span> <span class="adm-mono adm-muted">' + f.key + '</span>' + (DEPS[f.key] ? '<div class="adm-muted">Requiere ' + DEPS[f.key].map(function (d) { return esc((cat(d) || {}).name); }).join(', ') + '</div>' : '') + '</td><td class="adm-c">' + chk('view', 'V') + '</td><td class="adm-c">' + chk('do', 'H') + '</td><td class="adm-scope">' + (f.key === 'PERM-41' ? '<span class="adm-muted">Lo propio (fijo)</span>' : sel) + '</td></tr>';
          }).join('') + '</tbody></table></div></section>';
      }).join('') +
      (!lk ? '<div style="display:flex;justify-content:flex-end;gap:.5rem;position:sticky;bottom:0;padding:.75rem 0;background:linear-gradient(transparent,var(--app-bg) 40%)"><button type="button" class="mm-btn mm-btn--ghost" data-act="descartar"' + (diffs.length ? '' : ' disabled') + '>Descartar cambios</button><button type="button" class="mm-btn mm-btn--primary" data-act="guardar"' + (diffs.length ? '' : ' disabled') + '>' + ic('save') + '<span>Guardar' + (diffs.length ? ' (' + diffs.length + ' cambios)' : '') + '</span></button></div>' : '');
    $$('.aj-checkbox input[data-mod]', body).forEach(function (i) {
      var m = i.getAttribute('data-mod'); var fs = CATALOGO.filter(function (f) { return f.mod === m; }); var tot = 0, on = 0;
      fs.forEach(function (f) { f.acts.forEach(function (x) { tot++; var v = p.perms[f.key]; if (v && (x === 'V' ? v.view : v.do)) on++; }); });
      i.indeterminate = on > 0 && on < tot;
    });
    var ni = $('#pe-n', body); if (ni) ni.addEventListener('input', function () { p.name = ni.value; updSave(); });
    var di = $('#pe-d', body); if (di) di.addEventListener('input', function () { p.descripcion = di.value; updSave(); });
    function updSave() { var n = diffPerfil(saved, p).length; $$('[data-act="guardar"]', body).forEach(function (b) { b.disabled = !n; b.querySelector('span').textContent = 'Guardar' + (n ? ' (' + n + ')' : ''); }); var d = $('[data-act="descartar"]', body); if (d) d.disabled = !n; }
    body.onchange = function (ev) {
      var t = ev.target; var msgs = [];
      if (t.hasAttribute('data-k')) { msgs = applyPerm(p, t.getAttribute('data-k'), t.getAttribute('data-a'), t.checked); }
      else if (t.hasAttribute('data-scope')) { var k = t.getAttribute('data-scope'); p.perms[k] = Object.assign({}, p.perms[k], { scope: t.value }); }
      else if (t.hasAttribute('data-mod')) {
        var m = t.getAttribute('data-mod'); var skipped = 0;
        CATALOGO.filter(function (f) { return f.mod === m; }).forEach(function (f) {
          if (t.checked) {
            var cur = p.perms[f.key] || {}; var sc = cur.scope || (f.scopes.indexOf('G') >= 0 ? 'G' : f.scopes[0]);
            if (guardOpt(f, 'scope', sc)) sc = f.scopes.indexOf('G') >= 0 ? 'G' : sc;
            var doOk = f.acts.indexOf('H') >= 0 && !guardOpt(f, 'do');
            if (f.acts.indexOf('H') >= 0 && !doOk) skipped++;
            p.perms[f.key] = { view: f.acts.indexOf('V') >= 0 || doOk, do: doOk, scope: sc };
            (DEPS[f.key] || []).forEach(function (d) { if (!(p.perms[d] && p.perms[d].view)) { p.perms[d] = Object.assign({ scope: sc }, p.perms[d] || {}, { view: true }); msgs.push('También se activó ' + cat(d).name + ' (Ver).'); } });
          } else delete p.perms[f.key];
        });
        if (skipped) msgs.push(skipped + ' opción(es) quedaron sin marcar por las guardas de tu perfil.');
      }
      var focusSel = t.getAttribute('data-k') ? '[data-k="' + t.getAttribute('data-k') + '"][data-a="' + t.getAttribute('data-a') + '"]' : t.getAttribute('data-scope') ? '[data-scope="' + t.getAttribute('data-scope') + '"]' : '[data-mod="' + t.getAttribute('data-mod') + '"]';
      var sy = document.getElementById('mm-shell-content'); var top = sy ? sy.scrollTop : 0;
      paintEditor(body); if (sy) sy.scrollTop = top;
      var nf = $(focusSel, body); if (nf) nf.focus();
      if (msgs.length) $('#dep-note', body).innerHTML = '<div class="mm-banner mm-banner--info adm-banner">' + ic('info') + '<div><p>' + esc(msgs.join(' ')) + '</p></div></div>';
    };
    body.onclick = function (ev) {
      var b = ev.target.closest('[data-act]'); if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'volver') { if (diffPerfil(saved, p).length) { confirmar({ title: 'Salir sin guardar', desc: 'Tienes ' + diffPerfil(saved, p).length + ' cambios sin guardar en «' + saved.name + '».', label: 'Salir sin guardar', danger: true, onConfirm: back }); } else back(); }
      else if (act === 'vercomo') verComoModal(saved.id, diffPerfil(saved, p).length ? p.perms : null);
      else if (act === 'duplicar') nuevoPerfil(saved);
      else if (act === 'descartar') { pfState.draft = null; paintEditor(body); }
      else if (act === 'restaurar') confirmar({ title: 'Restaurar valores de origen', desc: 'Los checks de «' + saved.name + '» vuelven a la matriz de la spec 05. Afecta a ' + nUsers + (nUsers === 1 ? ' persona.' : ' personas.'), label: 'Restaurar',
        onConfirm: function () { var antes = Object.keys(normPerms(saved.perms)).length; saved.perms = clone(ORIGEN[saved.id].perms); saved.actualizado = hoy(); saved.actualizadoPor = actor().nombre; persist('perfiles'); pfState.draft = null; log({ tipo: 'perfiles', accion: 'Restauró valores de origen', objeto: saved.name, antes: antes + ' funcionalidades con acceso', despues: Object.keys(normPerms(saved.perms)).length + ' funcionalidades (matriz spec 05)' }); toast('Perfil restaurado', 'Volvió a los valores de origen. Quedó en la bitácora.', 'success'); paintEditor(body); } });
      else if (act === 'activo') {
        if (saved.activo !== false && nUsers) {
          var ppl = S.personas.filter(function (u) { return u.perfil === saved.id && u.estado === 'activo'; });
          modal({ title: 'No se puede desactivar «' + saved.name + '»', desc: 'Reasigna a las ' + nUsers + ' personas antes de desactivar este perfil.', alert: true, body: '<ul class="adm-list">' + ppl.map(function (u) { return '<li>' + esc(u.nombre) + ' · ' + esc(u.correo) + '</li>'; }).join('') + '</ul>',
            actions: [{ label: 'Cerrar' }, { label: 'Ir a Usuarios', kind: 'primary', onClick: function () { location.href = 'p-usuarios.html?perfil=' + encodeURIComponent(saved.id); } }] });
          return;
        }
        confirmar({ title: (saved.activo === false ? 'Reactivar' : 'Desactivar') + ' «' + saved.name + '»', desc: saved.activo === false ? 'Vuelve a estar disponible al dar de alta personas.' : 'No se podrá asignar a nadie mientras esté inactivo. No tiene personas activas.', label: saved.activo === false ? 'Reactivar' : 'Desactivar', danger: saved.activo !== false,
          onConfirm: function () { saved.activo = saved.activo === false; persist('perfiles'); pfState.draft = null; log({ tipo: 'perfiles', accion: saved.activo ? 'Reactivó un perfil' : 'Desactivó un perfil', objeto: saved.name, antes: saved.activo ? 'Inactivo' : 'Activo', despues: saved.activo ? 'Activo' : 'Inactivo' }); toast(saved.activo ? 'Perfil reactivado' : 'Perfil desactivado', '', 'success'); paintEditor(body); } });
      } else if (act === 'eliminar') {
        confirmar({ title: 'Eliminar «' + saved.name + '»', desc: 'Es un perfil a la medida sin personas. Esta acción no se puede deshacer.', label: 'Eliminar', danger: true,
          onConfirm: function () { S.perfiles = S.perfiles.filter(function (x) { return x !== saved; }); persist('perfiles'); log({ tipo: 'perfiles', accion: 'Eliminó un perfil', objeto: saved.name, antes: 'A la medida, 0 personas', despues: '—' }); toast('Perfil eliminado', '', 'success'); back(); } });
      } else if (act === 'guardar') {
        var nn = (p.name || '').trim();
        if (!nn || S.perfiles.some(function (x) { return x !== saved && norm(x.name) === norm(nn); })) { var er = $('#pe-n-err', body); er.textContent = !nn ? 'Escribe un nombre.' : 'Ya existe un perfil con ese nombre.'; er.hidden = false; $('#pe-n', body).setAttribute('aria-invalid', 'true'); $('#pe-n', body).focus(); return; }
        var d = diffPerfil(saved, p);
        var ppl2 = S.personas.filter(function (u) { return u.perfil === saved.id && u.estado === 'activo'; });
        modal({ title: 'Guardar cambios en «' + saved.name + '»', desc: 'Revisa el resumen antes de confirmar (PRF-RF-07).', size: 'lg',
          body: '<ul class="adm-list adm-mono" style="font-size:12px">' + d.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
            '<p style="margin-top:1rem;font-weight:700">Afecta a ' + ppl2.length + (ppl2.length === 1 ? ' persona' : ' personas') + '.</p>' + (ppl2.length ? '<p class="adm-note">' + ppl2.map(function (u) { return esc(u.nombre); }).join(', ') + '. Verán el cambio en máximo 5 minutos.</p>' : '') +
            '<p class="adm-note">El cambio queda en la bitácora con el antes y el después.</p>',
          actions: [{ label: 'Cancelar' }, { label: 'Confirmar', kind: 'primary', icon: 'check', onClick: function () {
            var antes = d.map(function (x) { return x; }).join('; ');
            saved.name = nn; saved.descripcion = p.descripcion; saved.perms = clone(p.perms); saved.actualizado = hoy(); saved.actualizadoPor = actor().nombre; persist('perfiles'); pfState.draft = null;
            log({ tipo: 'perfiles', accion: 'Cambió permisos de un perfil', objeto: saved.name, antes: 'Ver detalle', despues: antes, detalle: ppl2.length + ' personas afectadas' });
            toast('Perfil guardado', 'Quedó en la bitácora. Afecta a ' + ppl2.length + (ppl2.length === 1 ? ' persona.' : ' personas.'), 'success'); paintEditor(body);
          } }] });
      }
    };
    function back() { pfState.view = 'lista'; pfState.draft = null; setQuery('perfil', null); renderPerfiles(root); }
  }
  function applyPerm(p, k, a, val) {
    var f = cat(k); var msgs = [];
    var cur = p.perms[k] || { scope: f.scopes.indexOf('G') >= 0 ? 'G' : f.scopes[0] };
    if (guardOpt(f, 'scope', cur.scope)) cur.scope = f.scopes.indexOf('G') >= 0 ? 'G' : cur.scope;
    if (a === 'do' && val && f.acts.indexOf('V') >= 0) cur.view = true; /* Hacer implica Ver */
    if (a === 'view' && !val) cur.do = false; /* Quitar Ver quita Hacer */
    cur[a] = val;
    if (a === 'do' && val && f.acts.indexOf('V') < 0) cur.view = false;
    if (!cur.view && !cur.do) delete p.perms[k]; else p.perms[k] = cur;
    if (val) (DEPS[k] || []).forEach(function (d) {
      if (!(p.perms[d] && (p.perms[d].view || p.perms[d].do))) {
        var df = cat(d); p.perms[d] = Object.assign({ scope: df.scopes.indexOf(cur.scope) >= 0 ? cur.scope : df.scopes[df.scopes.length - 1] }, p.perms[d] || {}, df.acts.indexOf('V') >= 0 ? { view: true } : { do: true });
        msgs.push('También se activó ' + df.name + ' (' + (df.acts.indexOf('V') >= 0 ? 'Ver' : 'Hacer') + ').');
      }
    });
    return msgs;
  }
  function diffPerfil(a, b) {
    var out = [];
    if ((a.name || '') !== (b.name || '')) out.push('Nombre: «' + a.name + '» → «' + b.name + '»');
    if ((a.descripcion || '') !== (b.descripcion || '')) out.push('Descripción actualizada');
    CATALOGO.forEach(function (f) {
      var x = a.perms[f.key] || {}, y = b.perms[f.key] || {};
      [['view', 'Ver'], ['do', 'Hacer']].forEach(function (pair) {
        var k = pair[0];
        if (!x[k] && y[k]) out.push('+ ' + f.name + ' · ' + pair[1] + ' · ' + SCOPE[y.scope || 'T']);
        else if (x[k] && !y[k]) out.push('− ' + f.name + ' · ' + pair[1]);
      });
      if ((x.view || x.do) && (y.view || y.do) && x.scope !== y.scope) out.push('± ' + f.name + ' · alcance: ' + SCOPE[x.scope || 'T'] + ' → ' + SCOPE[y.scope || 'T']);
    });
    return out;
  }


  /* ------------------------------------------------------------------ */
  /* 11. Pantalla: Usuarios con perfil y equipos (p-usuarios)             */
  /* ------------------------------------------------------------------ */
  var DOMINIOS = ['ejemplo.mx', 'multimoney.com']; /* P-PRF-01: en producción solo multimoney.com; ejemplo.mx es el dominio de pruebas */
  function dominioOk(c) { var d = String(c || '').split('@')[1]; return !!d && DOMINIOS.indexOf(d.toLowerCase()) >= 0; }
  function estadoLabel(u) {
    if (u.estado === 'activo') return 'Activo';
    if (u.estado === 'pendiente_aprobacion') return 'Pendiente de aprobación';
    if (u.estado === 'pendiente_acceso') return 'Pendiente de primer acceso';
    if (u.estado === 'suspendido') return u.hasta ? 'Suspendido hasta ' + fmtDia(u.hasta) : 'Suspendido';
    return u.estado;
  }
  function estadoBadge(u) { return badge(estadoLabel(u), { activo: 'subtle-success', pendiente_aprobacion: 'subtle-warning', pendiente_acceso: 'soft-primary', suspendido: 'subtle-error' }[u.estado] || 'subtle-neutral'); }
  var usState = { tab: QS.get('tab') === 'correos' ? 'correos' : 'personas', q: '', perfil: QS.get('perfil') || 'todos', eq: 'todos', est: 'todos', rolHoy: false };
  function activosSA() { return S.personas.filter(function (u) { return u.perfil === 'SA' && u.estado === 'activo'; }); }
  function puedeAprobar(u) {
    var a = actor(); if (a.verComo || u.estado !== 'pendiente_aprobacion') return false;
    if (a.perfil === 'SA') return true;
    if (u.perfil === 'SA' || u.perfil === 'AP') return false;
    return a.perfil === 'DIR' && u.equipos.some(function (e) { return (a.equipos || []).indexOf(e) >= 0; });
  }
  function renderUsuarios(root) {
    var a = actor();
    var vs = can('PERM-37', 'view'); var ed = can('PERM-37', 'do') === 'T';
    var visible = function (u) { if (vs === 'T') return true; return u.id === a.id || u.equipos.some(function (e) { return (a.equipos || []).indexOf(e) >= 0; }); };
    var porCorregir = S.personas.filter(function (u) { return (u.fix || !dominioOk(u.correo)) && visible(u); });
    root.innerHTML = protoBar() + crumbs('Usuarios y roles') +
      head({ title: 'Usuarios y roles', mark: marksOn() ? ' ' + mark('Cambia', 'Alta con perfil, equipos y jefe directo, sin contraseña: la persona entra con Google (spec 06). La pantalla de hoy sigue en p-usr.html.') : '',
        desc: 'Da de alta a cada persona con su correo de la empresa, su perfil y sus equipos. Nadie tiene contraseña: se entra con Google. Las altas las aprueba la dirección del área.',
        actions: (ed ? '<button type="button" class="mm-btn mm-btn--primary" data-act="alta">' + ic('user-plus') + '<span>Nueva persona</span></button>' : '') }) +
      (!vs ? noAccess('Usuarios') :
        '<div class="adm-tabs-row">' + tabsHtml('us-tabs', [['personas', 'Personas', 'users']].concat(ed || porCorregir.length ? [['correos', 'Correos por corregir (' + porCorregir.length + ')', 'mail']] : []), usState.tab, 'Vista') +
        '<span class="adm-proto__grp"><a class="aj-link" href="p-perfiles.html" style="font-size:12px;font-weight:700">Perfiles y permisos</a><span class="adm-muted">·</span><a class="aj-link" href="p-admin-equipos.html?tab=disponibilidad" style="font-size:12px;font-weight:700">Disponibilidad y cupo</a></span></div>' +
        (ed ? '' : readOnlyBanner(a.perfil === 'DIR' ? 'Ves a las personas de tu área y apruebas sus altas. Los cambios de perfil y equipo los hace la administración de la plataforma.' : 'Ves a las personas de tu equipo. Para dar de alta o cambiar a alguien, pídelo a la administración de la plataforma.')) +
        '<div id="us-body"></div>');
    bindProto(root, function () { renderUsuarios(root); });
    if (!vs) return;
    bindTabs(root, 'us-tabs', function (t, kb) { usState.tab = t; setQuery('tab', t === 'correos' ? 'correos' : null); renderUsuarios(root); if (kb) $('#us-tabs [data-tab="' + t + '"]', root).focus(); });
    var body = $('#us-body', root);
    if (usState.tab === 'correos') return paintCorreos();
    body.innerHTML = '<div class="adm-toolbar" role="search" style="margin-bottom:1rem"><div class="adm-grow"><label class="mm-label" for="us-q">Buscar</label><div class="mm-field mm-field--block mm-field--lead"><span class="mm-field__lead">' + ic('search') + '</span><input class="mm-input" id="us-q" type="search" placeholder="Nombre o correo" value="' + esc(usState.q) + '"></div></div>' +
      '<div><label class="mm-label" for="us-pf">Perfil</label><select class="mm-select" id="us-pf"><option value="todos">Todos</option>' + S.perfiles.map(function (p) { return '<option value="' + p.id + '"' + (usState.perfil === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>' +
      '<div><label class="mm-label" for="us-eq">Equipo</label><select class="mm-select" id="us-eq"><option value="todos">Todos</option>' + equiposVisibles().map(function (e) { return '<option value="' + e.id + '"' + (usState.eq === e.id ? ' selected' : '') + '>' + esc(e.nombre) + '</option>'; }).join('') + '<option value="sin"' + (usState.eq === 'sin' ? ' selected' : '') + '>Sin equipo</option></select></div>' +
      '<div><label class="mm-label" for="us-est">Estado</label><select class="mm-select" id="us-est">' + [['todos', 'Todos'], ['activo', 'Activo'], ['pendiente_aprobacion', 'Pendiente de aprobación'], ['pendiente_acceso', 'Pendiente de primer acceso'], ['suspendido', 'Suspendido']].map(function (o) { return '<option value="' + o[0] + '"' + (usState.est === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<label class="aj-checkbox" style="align-self:center"><input type="checkbox" id="us-rh"' + (usState.rolHoy ? ' checked' : '') + '><span>Mostrar rol de hoy → perfil</span></label>' +
      '<button type="button" class="mm-btn mm-btn--sm mm-btn--ghost" data-act="transicion" style="align-self:center">' + ic('info') + '<span>Cómo se migra</span></button></div>' +
      '<div class="mm-table-card" id="us-table"></div>';
    $('#us-q', body).addEventListener('input', function (e) { usState.q = e.target.value; paint(); });
    $('#us-pf', body).addEventListener('change', function (e) { usState.perfil = e.target.value; setQuery('perfil', e.target.value === 'todos' ? null : e.target.value); paint(); });
    $('#us-eq', body).addEventListener('change', function (e) { usState.eq = e.target.value; paint(); });
    $('#us-est', body).addEventListener('change', function (e) { usState.est = e.target.value; paint(); });
    $('#us-rh', body).addEventListener('change', function (e) { usState.rolHoy = e.target.checked; paint(); });

    function paint() {
      var box = $('#us-table', body);
      if (SIM.estado === 'cargando') { box.innerHTML = stateBlock('cargando'); return; }
      if (SIM.estado === 'error') { box.innerHTML = '<div style="padding:1rem">' + stateBlock('error', { title: 'No pudimos cargar a las personas.' }) + '</div>'; return; }
      var n = norm(usState.q);
      var list = SIM.estado === 'vacio' ? [] : S.personas.filter(function (u) {
        return visible(u) && (usState.perfil === 'todos' || u.perfil === usState.perfil) && (usState.eq === 'todos' || (usState.eq === 'sin' ? !u.equipos.length : u.equipos.indexOf(usState.eq) >= 0)) && (usState.est === 'todos' || u.estado === usState.est) && (!n || norm(u.nombre + ' ' + u.correo).indexOf(n) >= 0);
      }).sort(function (x, y) { return (x.estado === 'pendiente_aprobacion' ? 0 : 1) - (y.estado === 'pendiente_aprobacion' ? 0 : 1) || x.nombre.localeCompare(y.nombre); });
      var head2 = '<div style="padding:1rem 1.5rem;display:flex;justify-content:space-between;align-items:center;gap:1rem;border-bottom:1px solid var(--ui-border)"><div><h3 class="adm-strong" style="margin:0;font-size:1rem">Personas con acceso</h3><p class="adm-muted" style="margin:.25rem 0 0">Perfil, equipos y estado de acceso con Google.</p></div><span class="mm-badge mm-badge--soft-primary" aria-live="polite">' + list.length + (list.length === 1 ? ' persona' : ' personas') + '</span></div>';
      if (!list.length) { box.innerHTML = head2 + stateBlock('vacio', { icon: 'users', title: SIM.estado === 'vacio' ? 'Todavía no hay personas' : 'Nadie coincide con tu búsqueda', desc: SIM.estado === 'vacio' ? 'Da de alta a la primera persona con su correo de la empresa.' : 'Cambia el texto o los filtros.', action: SIM.estado !== 'vacio' ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="limpiar"><span>Limpiar filtros</span></button>' : '' }); return; }
      box.innerHTML = head2 + '<div class="adm-tbl-wrap"><table class="mm-table adm-tbl"><caption class="adm-sr">Personas</caption><thead><tr><th scope="col">Persona</th><th scope="col">Perfil</th><th scope="col">Equipos</th><th scope="col">Jefe directo</th><th scope="col">Estado</th><th scope="col">Último acceso</th>' + (usState.rolHoy ? '<th scope="col">Rol de hoy → perfil</th>' : '') + '<th scope="col" class="mm-td-right"><span class="adm-sr">Acciones</span></th></tr></thead><tbody>' +
        list.map(function (u) {
          var j = u.jefe && persona(u.jefe);
          var acts = '';
          if (puedeAprobar(u)) acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--primary" data-act="aprobar" data-id="' + u.id + '">' + ic('check') + '<span>Aprobar alta</span></button><button type="button" class="mm-btn mm-btn--xs mm-btn--secondary" data-act="rechazar" data-id="' + u.id + '"><span>Rechazar</span></button>';
          else if (u.estado === 'pendiente_aprobacion' && u.alta && u.alta.porId === a.id) acts += '<span class="adm-muted" title="Esta alta la aprueba la dirección del área.">Espera a la dirección</span>';
          if (ed && !a.verComo) {
            acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="editar" data-id="' + u.id + '" aria-label="Editar a ' + esc(u.nombre) + '" title="Editar perfil y equipos">' + ic('pencil') + '</button>';
            if (u.estado === 'suspendido') acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="reactivar" data-id="' + u.id + '" aria-label="Reactivar a ' + esc(u.nombre) + '" title="Reactivar">' + ic('user-check') + '</button>';
            else if (u.estado === 'pendiente_aprobacion') acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="cancelar" data-id="' + u.id + '" aria-label="Cancelar el alta de ' + esc(u.nombre) + '" title="Cancelar alta">' + ic('trash-2') + '</button>';
            else if (u.id !== a.id) acts += '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--square adm-ibtn" data-act="desactivar" data-id="' + u.id + '" aria-label="Desactivar a ' + esc(u.nombre) + '" title="Desactivar">' + ic('user-x') + '</button>';
          }
          var tr = u.rolHoy ? TRANSICION[u.rolHoy] : null;
          var sinEq = !u.equipos.length && NIVEL[u.perfil] !== 'Sistema';
          return '<tr class="' + (u.estado === 'pendiente_aprobacion' ? 'adm-pend' : '') + '"><td><span class="adm-cell-person"><span class="adm-avatar" aria-hidden="true">' + initials(u.nombre) + '</span><span><span class="adm-strong">' + esc(u.nombre) + '</span>' + (u.id === a.id ? ' <span class="adm-muted">(tú)</span>' : '') + '<br><span class="adm-muted">' + esc(u.correo) + '</span>' + (!dominioOk(u.correo) ? ' ' + badge('Correo por corregir', 'subtle-warning') : '') + '</span></span></td>' +
            '<td>' + esc(perfilNombre(u.perfil)) + '</td><td>' + (sinEq ? '<span title="Sin equipo no ve conversaciones (ROL-RF-10)">' + badge('Sin equipo', 'subtle-error') + '</span>' : teamChips(u.equipos)) + '</td>' +
            '<td>' + (j ? esc(j.nombre) : '<span class="adm-muted">—</span>') + '</td><td>' + estadoBadge(u) + (u.estado === 'pendiente_aprobacion' && u.alta ? '<div class="adm-muted" style="margin-top:.25rem">Alta de ' + esc(u.alta.por) + ' · ' + esc(fmtDia(u.alta.fecha)) + '</div>' : '') + '</td><td><span class="adm-muted">' + esc(u.ultimo || '—') + '</span></td>' +
            (usState.rolHoy ? '<td>' + (u.rolHoy ? '<span class="adm-mono">' + esc(u.rolHoy) + '</span> → ' + esc(tr ? tr.perfil : '?') + '<div class="adm-muted">' + esc(tr ? tr.equipos : '') + '</div>' : '<span class="adm-muted">Alta nueva</span>') + '</td>' : '') +
            '<td><div class="adm-actions">' + (acts || '<span class="adm-muted">—</span>') + '</div></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    function paintCorreos() {
      var list = SIM.estado === 'vacio' ? [] : porCorregir;
      body.innerHTML = '<div class="mm-banner mm-banner--warning adm-banner">' + ic('alert-triangle') + '<div><p>Antes de apagar las contraseñas, corrige estos correos (PRF-RF-17).</p><p>Quien ya tiene correo de la empresa se vincula solo en su primer acceso con Google. Quien no, se queda sin entrar.</p></div></div>' +
        '<div class="mm-table-card" style="margin-top:1rem">' + (!list.length ? stateBlock('vacio', { icon: 'check-circle-2', title: 'Todos los correos son de la empresa', desc: 'Ya se puede encender el acceso solo con Google.' }) :
        '<div class="adm-tbl-wrap"><table class="mm-table adm-tbl"><caption class="adm-sr">Correos por corregir</caption><thead><tr><th scope="col">Persona</th><th scope="col">Correo actual</th><th scope="col">Perfil</th><th scope="col">Último acceso</th><th scope="col" class="mm-td-right"><span class="adm-sr">Acciones</span></th></tr></thead><tbody>' +
        list.map(function (u) { return '<tr><td class="adm-strong">' + esc(u.nombre) + '</td><td class="mm-td-mono">' + esc(u.correo) + '</td><td>' + esc(perfilNombre(u.perfil)) + '</td><td><span class="adm-muted">' + esc(u.ultimo) + '</span></td><td><div class="adm-actions">' + (ed ? '<button type="button" class="mm-btn mm-btn--xs mm-btn--secondary" data-act="corregir" data-id="' + u.id + '">' + ic('pencil') + '<span>Corregir correo</span></button>' : '<span class="adm-muted">Solo lectura</span>') + '</div></td></tr>'; }).join('') + '</tbody></table></div>') + '</div>';
    }
    function userForm(u) {
      var perfs = S.perfiles.filter(function (p) { return p.activo !== false && p.id !== '__preview'; });
      var eqs = S.equipos.filter(function (e) { return e.activo; });
      var jefes = S.personas.filter(function (x) { return x.estado === 'activo' && (NIVEL[x.perfil] === 'Supervisión' || x.perfil === 'DIR') && (!u || x.id !== u.id); });
      var me = actor();
      return '<form class="adm-form" novalidate>' +
        '<div class="adm-row2"><div><label class="mm-label" for="u-mail">Correo de la empresa <span class="adm-req" aria-hidden="true">*</span></label><input class="mm-input" id="u-mail" name="correo" type="email" autocomplete="off" placeholder="nombre.apellido@ejemplo.mx" value="' + esc(u ? u.correo : '') + '"' + (u ? ' disabled' : '') + '>' + errP('correo') + '<p class="mm-help">Dominios permitidos: ' + DOMINIOS.join(', ') + ' (en producción solo multimoney.com).</p></div>' +
        '<div><label class="mm-label" for="u-name">Nombre completo <span class="adm-req" aria-hidden="true">*</span></label><input class="mm-input" id="u-name" name="nombre" placeholder="Ej: Iván Reyes" value="' + esc(u ? u.nombre : '') + '"' + (u ? ' disabled' : '') + '>' + errP('nombre') + (u ? '<p class="mm-help">Viene de Google; se actualiza en su próximo acceso.</p>' : '') + '</div></div>' +
        '<div><label class="mm-label" for="u-perfil">Perfil <span class="adm-req" aria-hidden="true">*</span></label><select class="mm-select" id="u-perfil" name="perfil">' + perfs.map(function (p) { var g = p.id === 'SA' && me.perfil !== 'SA'; return '<option value="' + p.id + '"' + ((u ? u.perfil : 'AS') === p.id ? ' selected' : '') + (g ? ' disabled' : '') + '>' + esc(p.name) + (g ? ' (solo lo asigna otro Superadministrador)' : '') + (PERFIL_COBRANZA.indexOf(p.id) >= 0 ? ' (futuro)' : '') + '</option>'; }).join('') + '</select>' + errP('perfil') + '<p class="mm-help"><a class="aj-link" href="p-perfiles.html" target="_blank" rel="noopener">Ver qué permite cada perfil</a></p></div>' +
        '<fieldset class="adm-fieldset" aria-describedby="u-eq-help"><legend class="mm-label">Equipos <span class="adm-req" aria-hidden="true" id="u-eq-req">*</span></legend><div class="adm-checks">' + eqs.map(function (e) { return '<label class="aj-checkbox"><input type="checkbox" name="equipos" value="' + e.id + '"' + (u && u.equipos.indexOf(e.id) >= 0 ? ' checked' : '') + '><span>' + esc(e.nombre) + '</span></label>'; }).join('') + '</div>' + errP('equipos') + '<p class="mm-help" id="u-eq-help">Una persona puede estar en varios equipos. Superadministración y Administración de la plataforma no necesitan equipo; la dirección tiene uno solo.</p></fieldset>' +
        '<div><label class="mm-label" for="u-jefe">Jefe directo (opcional)</label><select class="mm-select" id="u-jefe"><option value="">Sin jefe directo</option>' + jefes.map(function (x) { return '<option value="' + x.id + '"' + (u && u.jefe === x.id ? ' selected' : '') + '>' + esc(x.nombre) + ' · ' + esc(perfilNombre(x.perfil)) + '</option>'; }).join('') + '</select><p class="mm-help">Para reportes y avisos; no da permisos.</p></div>' +
        (u ? '' : '<div class="mm-banner mm-banner--info adm-banner">' + ic('shield-check') + '<div><p>Sin contraseña.</p><p>La persona entra con «Entrar con Google» usando este correo. El alta queda pendiente hasta que la apruebe la dirección del área (o la Superadministración si es un perfil de sistema).</p></div></div>') +
        '</form>';
    }
    function validate(r, u) {
      var me = actor();
      var correo = (u ? u.correo : $('#u-mail', r).value.trim().toLowerCase());
      var nombre = u ? u.nombre : $('#u-name', r).value.trim();
      var pf = $('#u-perfil', r).value;
      var eqs = $$('input[name=equipos]:checked', r).map(function (i) { return i.value; });
      if (!u) {
        fieldErr(r, 'correo', !correo ? 'Escribe el correo.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ? 'Escribe un correo válido.' : !dominioOk(correo) ? 'Usa el correo de la empresa.' : S.personas.some(function (x) { return x.correo === correo; }) ? 'Ya hay una persona con ese correo.' : '');
        fieldErr(r, 'nombre', nombre.length < 2 ? 'Escribe el nombre completo.' : '');
      }
      var sys = pf === 'SA' || pf === 'AP';
      fieldErr(r, 'perfil', pf === 'SA' && me.perfil !== 'SA' ? 'Solo otro Superadministrador asigna este perfil.' : u && u.perfil === 'SA' && pf !== 'SA' && activosSA().length <= 1 ? 'Debe quedar al menos un Superadministrador activo.' : u && u.id === me.id && pf !== u.perfil ? 'No puedes cambiar tu propio perfil.' : '');
      fieldErr(r, 'equipos', !sys && !eqs.length ? 'Elige al menos un equipo' : pf === 'DIR' && eqs.length !== 1 ? 'La dirección se asigna a un solo equipo (P-ROL-11).' : '');
      var bad = $('[aria-invalid="true"]', r); if (bad) { bad.focus(); return null; }
      return { correo: correo, nombre: nombre, perfil: pf, equipos: sys ? [] : eqs, jefe: $('#u-jefe', r).value || null };
    }
    root.onclick = function (ev) {
      var b = ev.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
      var act = b.getAttribute('data-act'); var u = b.hasAttribute('data-id') ? persona(b.getAttribute('data-id')) : null;
      if (act === 'reintentar') { SIM.estado = 'normal'; renderUsuarios(root); }
      else if (act === 'limpiar') { usState.q = ''; usState.perfil = 'todos'; usState.eq = 'todos'; usState.est = 'todos'; setQuery('perfil', null); renderUsuarios(root); }
      else if (act === 'transicion') {
        modal({ title: 'Cómo se migra desde los 5 roles de hoy', desc: 'Tabla 3.4 de la spec 05. El día 1 nadie pierde acceso; el recorte es persona por persona.', size: 'lg',
          body: '<div class="mm-table-card"><table class="mm-table adm-tbl"><thead><tr><th>Rol de hoy</th><th>Perfil</th><th>Equipos el día 1</th><th>Acción posterior</th></tr></thead><tbody>' + Object.keys(TRANSICION).map(function (r) { var t = TRANSICION[r]; return '<tr><td class="adm-mono">' + r + '</td><td>' + esc(t.perfil) + '</td><td>' + esc(t.equipos) + '</td><td>' + esc(t.nota) + '</td></tr>'; }).join('') + '</tbody></table></div>',
          actions: [{ label: 'Cerrar', kind: 'secondary' }] });
      } else if (act === 'alta') {
        modal({ title: 'Nueva persona', desc: 'Correo de la empresa, perfil y equipos. Sin contraseña.', size: 'lg', body: userForm(null),
          actions: [{ label: 'Cancelar' }, { label: 'Dar de alta', kind: 'primary', icon: 'user-plus', onClick: function (c, r) {
            var v = validate(r, null); if (!v) return false;
            var me = actor();
            var nu = Object.assign({ id: uid('u'), estado: 'pendiente_aprobacion', ultimo: '—', rolHoy: null, alta: { por: me.nombre, porId: me.id, fecha: hoy() } }, v);
            S.personas.push(nu); persist('personas');
            if (nu.perfil !== 'DIR' && NIVEL[nu.perfil] === 'Ejecución') { S.dispon[nu.id] = { recibe: true, cupo: (equipo(nu.equipos[0]) || {}).cupo || 15 }; persist('dispon'); }
            log({ tipo: 'usuarios', accion: 'Dio de alta a una persona', objeto: nu.nombre + ' · ' + nu.correo, equipo: nu.equipos[0] || null, antes: '—', despues: perfilNombre(nu.perfil) + ' · ' + (nu.equipos.join(', ') || 'sin equipo') + ' · Pendiente de aprobación' });
            var quien = nu.perfil === 'SA' || nu.perfil === 'AP' ? 'la Superadministración' : 'la dirección de ' + nu.equipos.map(equipoNombre).join(' y ');
            toast('Alta enviada a aprobación', 'La aprueba ' + quien + '. No se generó contraseña.', 'success'); usState.est = 'todos'; renderUsuarios(root);
          } }] });
      } else if (act === 'editar') {
        modal({ title: 'Editar a ' + u.nombre, desc: u.correo, size: 'lg', body: userForm(u),
          actions: [{ label: 'Cancelar' }, { label: 'Guardar', kind: 'primary', onClick: function (c, r) {
            var v = validate(r, u); if (!v) return false;
            var antes = perfilNombre(u.perfil) + ' · ' + (u.equipos.join(', ') || 'sin equipo') + ' · jefe ' + ((persona(u.jefe) || {}).nombre || '—');
            var quitados = u.equipos.filter(function (e) { return v.equipos.indexOf(e) < 0; });
            u.perfil = v.perfil; u.equipos = v.equipos; u.jefe = v.jefe; persist('personas');
            var despues = perfilNombre(u.perfil) + ' · ' + (u.equipos.join(', ') || 'sin equipo') + ' · jefe ' + ((persona(u.jefe) || {}).nombre || '—');
            if (antes !== despues) log({ tipo: 'usuarios', accion: 'Cambió perfil o equipos', objeto: u.nombre, equipo: u.equipos[0] || quitados[0] || null, antes: antes, despues: despues });
            toast('Cambios guardados', (quitados.length && u.abiertas ? 'Sus conversaciones de ' + quitados.map(equipoNombre).join(', ') + ' regresan a la cola. ' : '') + 'Aplica en su sesión en máximo 5 minutos.', 'success'); renderUsuarios(root);
          } }] });
      } else if (act === 'desactivar') {
        if (u.perfil === 'SA' && activosSA().length <= 1) { modal({ title: 'No se puede desactivar', desc: 'Debe quedar al menos un Superadministrador activo.', alert: true, actions: [{ label: 'Entendido', kind: 'secondary' }] }); return; }
        modal({ title: 'Desactivar a ' + u.nombre, desc: u.correo, alert: true,
          body: '<form class="adm-form" novalidate><fieldset class="adm-fieldset"><legend class="mm-label">¿Por cuánto tiempo?</legend><div class="adm-checks"><label class="aj-checkbox"><input type="radio" name="dur" value="ind" checked style="border-radius:9999px"><span>Indefinidamente</span></label><label class="aj-checkbox"><input type="radio" name="dur" value="fecha" style="border-radius:9999px"><span>Hasta una fecha</span></label></div></fieldset>' +
            '<div id="d-fecha-w" hidden><label class="mm-label" for="d-fecha">Reactivar el</label><input class="mm-input" type="date" id="d-fecha" name="fecha" min="' + hoy() + '">' + errP('fecha') + '</div>' +
            '<div class="mm-banner mm-banner--warning adm-banner">' + ic('alert-triangle') + '<div><p>Se cierran sus sesiones abiertas en menos de 1 minuto.</p><p>' + (u.abiertas ? 'Sus ' + u.abiertas + ' conversaciones abiertas regresan a la cola de ' + (u.equipos.map(equipoNombre).join(' y ') || 'su equipo') + '.' : 'No tiene conversaciones abiertas.') + ' No entra con Google mientras esté suspendida.</p></div></div></form>',
          onOpen: function (r) { $$('input[name=dur]', r).forEach(function (i) { i.addEventListener('change', function () { $('#d-fecha-w', r).hidden = $('input[name=dur]:checked', r).value !== 'fecha'; }); }); },
          actions: [{ label: 'Cancelar' }, { label: 'Desactivar', kind: 'danger', icon: 'user-x', onClick: function (c, r) {
            var hasta = null;
            if ($('input[name=dur]:checked', r).value === 'fecha') { hasta = $('#d-fecha', r).value; fieldErr(r, 'fecha', !hasta || hasta <= hoy() ? 'Elige una fecha posterior a hoy.' : ''); if (!hasta || hasta <= hoy()) { $('#d-fecha', r).focus(); return false; } }
            var ab = u.abiertas || 0; u.estado = 'suspendido'; u.hasta = hasta; u.abiertas = 0; persist('personas');
            S.sesiones = S.sesiones; log({ tipo: 'usuarios', accion: 'Desactivó a una persona', objeto: u.nombre + ' · ' + u.correo, equipo: u.equipos[0] || null, antes: 'Activo', despues: estadoLabel(u) + ' · sesiones cerradas' + (ab ? ' · ' + ab + ' conversaciones regresaron a la cola' : '') });
            toast('Persona desactivada', 'Sus sesiones se cierran en menos de 1 minuto.' + (ab ? ' ' + ab + ' conversaciones regresaron a la cola.' : ''), 'success'); renderUsuarios(root);
          } }] });
      } else if (act === 'reactivar') {
        confirmar({ title: 'Reactivar a ' + u.nombre, desc: 'Podrá volver a entrar con Google y recibir conversaciones de ' + (u.equipos.map(equipoNombre).join(', ') || 'sus equipos') + '.', label: 'Reactivar',
          onConfirm: function () { u.estado = 'activo'; u.hasta = null; persist('personas'); log({ tipo: 'usuarios', accion: 'Reactivó a una persona', objeto: u.nombre, equipo: u.equipos[0] || null, antes: 'Suspendido', despues: 'Activo' }); toast('Persona reactivada', '', 'success'); renderUsuarios(root); } });
      } else if (act === 'aprobar') {
        if (u.alta && u.alta.porId === actor().id) { modal({ title: 'No puedes aprobar esta alta', desc: 'Esta alta la aprueba la dirección del área.', alert: true, actions: [{ label: 'Entendido', kind: 'secondary' }] }); return; }
        confirmar({ title: 'Aprobar el alta de ' + u.nombre, desc: perfilNombre(u.perfil) + ' · ' + (u.equipos.map(equipoNombre).join(', ') || 'sin equipo') + '. Dio de alta: ' + (u.alta ? u.alta.por : '—') + '.', label: 'Aprobar alta', icon: 'check',
          onConfirm: function () { u.estado = 'pendiente_acceso'; u.alta = Object.assign({}, u.alta, { aprobo: actor().nombre }); persist('personas'); log({ tipo: 'usuarios', accion: 'Aprobó un alta', objeto: u.nombre + ' · ' + u.correo, equipo: u.equipos[0] || null, antes: 'Pendiente de aprobación (alta de ' + (u.alta.por || '—') + ')', despues: 'Pendiente de primer acceso (aprobó ' + actor().nombre + ')' }); toast('Alta aprobada', u.nombre + ' ya puede entrar con Google.', 'success'); renderUsuarios(root); } });
      } else if (act === 'rechazar' || act === 'cancelar') {
        modal({ title: (act === 'rechazar' ? 'Rechazar' : 'Cancelar') + ' el alta de ' + u.nombre, body: '<form class="adm-form" novalidate><div><label class="mm-label" for="f-mot">Motivo <span class="adm-req" aria-hidden="true">*</span></label><textarea class="mm-textarea" id="f-mot" name="motivo" rows="3"></textarea>' + errP('motivo') + '</div></form>',
          actions: [{ label: 'Volver' }, { label: act === 'rechazar' ? 'Rechazar alta' : 'Cancelar alta', kind: 'danger', onClick: function (c, r) { var m = $('#f-mot', r).value.trim(); fieldErr(r, 'motivo', m ? '' : 'Escribe el motivo.'); if (!m) return false; S.personas = S.personas.filter(function (x) { return x !== u; }); persist('personas'); log({ tipo: 'usuarios', accion: act === 'rechazar' ? 'Rechazó un alta' : 'Canceló un alta', objeto: u.nombre + ' · ' + u.correo, equipo: u.equipos[0] || null, antes: 'Pendiente de aprobación', despues: 'Sin alta · Motivo: ' + m }); toast(act === 'rechazar' ? 'Alta rechazada' : 'Alta cancelada', 'Se avisó a quien la pidió.', 'info'); renderUsuarios(root); } }] });
      } else if (act === 'corregir') {
        modal({ title: 'Corregir el correo de ' + u.nombre, desc: 'Correo actual: ' + u.correo, body: '<form class="adm-form" novalidate><div><label class="mm-label" for="f-mail">Correo de la empresa</label><input class="mm-input" id="f-mail" name="correo" type="email" placeholder="nombre.apellido@ejemplo.mx">' + errP('correo') + '<p class="mm-help">Si la persona no tiene cuenta en el Workspace, primero se le crea (P-PRF-02).</p></div></form>',
          actions: [{ label: 'Cancelar' }, { label: 'Guardar', kind: 'primary', onClick: function (c, r) { var m = $('#f-mail', r).value.trim().toLowerCase(); fieldErr(r, 'correo', !dominioOk(m) ? 'Usa el correo de la empresa.' : S.personas.some(function (x) { return x !== u && x.correo === m; }) ? 'Ya hay una persona con ese correo.' : ''); if ($('[aria-invalid="true"]', r)) return false; var antes = u.correo; u.correo = m; u.fix = false; persist('personas'); log({ tipo: 'usuarios', accion: 'Corrigió un correo', objeto: u.nombre, equipo: u.equipos[0] || null, antes: antes, despues: m }); toast('Correo corregido', 'Se vinculará con Google en su próximo acceso.', 'success'); renderUsuarios(root); } }] });
      }
    };
    paint();
  }


  /* ------------------------------------------------------------------ */
  /* 12. Pantalla: Mi cuenta (p-mi-cuenta) — PERM-41, alcance P           */
  /* ------------------------------------------------------------------ */
  var POLITICA = { maxHoras: 12, inactividadHoras: 2 };
  function resumenPermisos(pid) {
    var p = perfil(pid); if (!p) return [];
    var por = {};
    CATALOGO.forEach(function (f) { var x = p.perms[f.key]; if (!x || !(x.view || x.do)) return; (por[f.mod] = por[f.mod] || []).push({ f: f, x: x }); });
    return Object.keys(por).map(function (m) { return { mod: m, items: por[m] }; });
  }
  function renderCuenta(root) {
    var a = actor();
    var ok = can('PERM-41', 'view');
    var vc = a.verComo;
    root.innerHTML = protoBar({ estados: false }) + crumbs('Mi cuenta') +
      head({ title: 'Mi cuenta', mark: marksOn() ? ' ' + mark('Nuevo', 'Pantalla nueva (PERM-41, spec 06 §Mi cuenta).') : '', desc: 'Tus datos vienen de tu cuenta de Google de la empresa. Aquí ves tu perfil, tus equipos y dónde tienes la sesión abierta.' }) +
      (!ok ? noAccess('Mi cuenta') : vc ? readOnlyBanner('Estás en "Ver como". Mi cuenta muestra a la persona real, no al perfil simulado.') : '') + '<div id="mc-body"></div>';
    bindProto(root, function () { renderCuenta(root); });
    if (!ok || vc) return;
    var body = $('#mc-body', root);
    var ses = S.sesiones;
    var grupos = resumenPermisos(a.perfil);
    var SC = { T: 'Todo', G: 'Sus equipos', P: 'Lo asignado' };
    body.innerHTML =
      '<div class="adm-two">' +
      '<section class="aj-card" aria-labelledby="mc-id"><div class="aj-card__header"><h3 id="mc-id">Identidad</h3></div><div class="aj-card__body"><div class="adm-id">' +
        '<span class="adm-avatar adm-avatar--lg" aria-hidden="true">' + initials(a.nombre) + '</span><div><div class="adm-strong" style="font-size:1rem">' + esc(a.nombre) + '</div><div class="adm-muted">' + esc(a.correo || '—') + '</div></div></div>' +
        '<dl class="adm-kv"><dt>Cuenta vinculada</dt><dd><span class="adm-chips">' + googleG(14) + '<span>Google Workspace · ' + esc(a.correo || '—') + '</span></span></dd>' +
        '<dt>Perfil</dt><dd>' + esc(perfilNombre(a.perfil)) + '</dd><dt>Equipos</dt><dd>' + teamChips(a.equipos) + '</dd>' +
        '<dt>Jefe directo</dt><dd>' + esc((persona(a.jefe) || {}).nombre || '—') + '</dd><dt>Último acceso</dt><dd>' + esc(a.ultimo || 'Hoy') + '</dd></dl>' +
        '<p class="adm-note">Tu nombre y tu foto se actualizan desde Google en cada acceso. Para cambiar tu perfil o tus equipos, pídelo a la administración de la plataforma.</p></div></section>' +
      '<section class="aj-card" aria-labelledby="mc-pol"><div class="aj-card__header"><h3 id="mc-pol">Cómo funciona tu sesión</h3></div><div class="aj-card__body"><ul class="adm-list">' +
        '<li>Entras solo con «Entrar con Google». No hay contraseña de Moni.</li>' +
        '<li>Tu sesión dura máximo ' + POLITICA.maxHoras + ' horas. Después te pedimos entrar de nuevo.</li>' +
        '<li>Si pasas ' + POLITICA.inactividadHoras + ' horas sin actividad, se cierra sola.</li>' +
        '<li>Si te desactivan, tus sesiones se cierran en menos de 1 minuto.</li>' +
        '<li>Los cambios en tu perfil aplican en máximo 5 minutos, sin volver a entrar.</li></ul>' +
        '<div style="margin-top:1rem"><a class="mm-btn mm-btn--secondary" href="p-login-google.html?motivo=salir" data-act="salir">' + ic('power') + '<span>Salir</span></a></div></div></section></div>' +
      '<section class="aj-card" aria-labelledby="mc-ses" style="margin-top:1rem"><div class="aj-card__header" style="display:flex;justify-content:space-between;align-items:center;gap:1rem"><h3 id="mc-ses">Sesiones abiertas</h3>' +
        (ses.filter(function (s) { return !s.actual; }).length ? '<button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="cerrar-otras">' + ic('power') + '<span>Cerrar las demás</span></button>' : '') + '</div><div class="aj-card__body">' +
        ses.map(function (s) { return '<div class="adm-sess"><span class="adm-sess__ico">' + ic(s.icono || 'monitor') + '</span><div class="adm-sess__body"><div class="adm-strong">' + esc(s.dispositivo) + (s.actual ? ' ' + badge('Esta sesión', 'subtle-success') : '') + '</div><div class="adm-muted">' + esc(s.lugar) + ' · Inició ' + esc(s.inicio) + ' · Última actividad ' + esc(s.ultimo) + '</div></div>' +
          (s.actual ? '' : '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost" data-act="cerrar-ses" data-id="' + s.id + '"><span>Cerrar</span></button>') + '</div>'; }).join('') +
        (ses.length === 1 ? '<p class="adm-note">Solo tienes esta sesión abierta.</p>' : '') + '</div></section>' +
      '<section class="aj-card" aria-labelledby="mc-perm" style="margin-top:1rem"><div class="aj-card__header"><h3 id="mc-perm">Lo que puedes hacer</h3><p class="adm-muted" style="margin:.25rem 0 0">' + esc(perfilNombre(a.perfil)) + ' · ' + grupos.reduce(function (n, g) { return n + g.items.length; }, 0) + ' funciones</p></div><div class="aj-card__body">' +
        (!grupos.length ? stateBlock('vacio', { icon: 'lock', title: 'Tu perfil no tiene permisos activos', desc: 'Pídele a la administración de la plataforma que revise tu perfil.' }) :
        '<div class="adm-tbl-wrap"><table class="mm-table adm-tbl"><caption class="adm-sr">Tus permisos</caption><thead><tr><th scope="col">Módulo</th><th scope="col">Función</th><th scope="col">Acceso</th><th scope="col">Alcance</th></tr></thead><tbody>' +
        grupos.map(function (g) { return g.items.map(function (it, i) { return '<tr>' + (i === 0 ? '<th scope="rowgroup" rowspan="' + g.items.length + '" class="adm-strong" style="vertical-align:top">' + esc(g.mod) + '</th>' : '') + '<td>' + esc(it.f.name) + '</td><td>' + (it.x.do ? 'Ver y hacer' : 'Ver') + '</td><td>' + esc(SC[it.x.scope] || it.x.scope || '—') + '</td></tr>'; }).join(''); }).join('') + '</tbody></table></div>') + '</div></section>' +
      (a.perfil === 'SA' ? '<section class="aj-card" aria-labelledby="mc-em" style="margin-top:1rem"><div class="aj-card__header"><h3 id="mc-em">Cuenta de emergencia ' + (marksOn() ? mark('Nuevo', 'PRF-RF-14: acceso si Google no está disponible.') : '') + '</h3></div><div class="aj-card__body">' +
        '<p style="margin:0 0 .75rem">Si Google Workspace deja de responder, la Superadministración entra con la cuenta de emergencia (correo, contraseña y código de 6 dígitos). Cada uso avisa a toda la Superadministración y queda en la bitácora.</p>' +
        '<dl class="adm-kv"><dt>Cuenta</dt><dd class="adm-mono">emergencia@ejemplo.mx</dd><dt>Segundo factor</dt><dd>Código de 6 dígitos (app de autenticación)</dd><dt>Último uso</dt><dd>Nunca</dd><dt>Custodia</dt><dd>Sobre sellado en Dirección General (P-PRF-03)</dd></dl>' +
        '<div style="margin-top:.75rem;display:flex;gap:.5rem;flex-wrap:wrap"><a class="mm-btn mm-btn--sm mm-btn--secondary" href="p-login-google.html?cuenta=google-caido">' + ic('eye') + '<span>Ver cómo se entra</span></a><a class="mm-btn mm-btn--sm mm-btn--ghost" href="p-bitacora.html?tipo=emergencia"><span>Ver usos en la bitácora</span></a></div></div></section>' : '');
    root.onclick = function (ev) {
      var b = ev.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
      var act = b.getAttribute('data-act');
      if (act === 'cerrar-ses') {
        var s = S.sesiones.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
        confirmar({ title: 'Cerrar la sesión en ' + s.dispositivo, desc: 'Ese dispositivo tendrá que entrar de nuevo con Google.', label: 'Cerrar sesión', onConfirm: function () { S.sesiones = S.sesiones.filter(function (x) { return x !== s; }); persist('sesiones'); log({ tipo: 'acceso', accion: 'Cerró una sesión', objeto: s.dispositivo, antes: 'Abierta', despues: 'Cerrada' }); toast('Sesión cerrada', s.dispositivo, 'success'); renderCuenta(root); } });
      } else if (act === 'cerrar-otras') {
        var n = S.sesiones.filter(function (x) { return !x.actual; }).length;
        confirmar({ title: 'Cerrar las demás sesiones', desc: 'Se cierran ' + n + (n === 1 ? ' sesión' : ' sesiones') + '. Esta sigue abierta.', label: 'Cerrar las demás', onConfirm: function () { S.sesiones = S.sesiones.filter(function (x) { return x.actual; }); persist('sesiones'); log({ tipo: 'acceso', accion: 'Cerró las demás sesiones', objeto: n + ' sesiones', antes: (n + 1) + ' abiertas', despues: '1 abierta' }); toast('Sesiones cerradas', 'Solo queda esta.', 'success'); renderCuenta(root); } });
      } else if (act === 'salir') {
        log({ tipo: 'acceso', accion: 'Salió de Moni', objeto: a.nombre, antes: 'Sesión abierta', despues: 'Sesión cerrada' });
      }
    };
  }
  function googleG(sz) {
    sz = sz || 18;
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  }


  /* ------------------------------------------------------------------ */
  /* 13. Pantalla: Bitácora de auditoría (p-bitacora) — PERM-42           */
  /* ------------------------------------------------------------------ */
  var bxState = { tipo: QS.get('tipo') || 'todos', eq: 'todos', per: '30', q: '', n: 25 };
  function renderBitacora(root) {
    var a = actor();
    var sc = can('PERM-42', 'view');
    root.innerHTML = protoBar() + crumbs('Bitácora de auditoría') +
      head({ title: 'Bitácora de auditoría', mark: marksOn() ? ' ' + mark('Nuevo', 'PERM-42, ROL-RNF-02 y PRF-RNF-02: quién cambió qué, cuándo, con antes y después.') : '',
        desc: 'Quién cambió qué y cuándo: altas y bajas, perfiles, equipos, catálogos, plantillas, accesos rechazados, lecturas de soporte y uso de la cuenta de emergencia. Nadie la edita.' }) +
      (!sc ? noAccess('la Bitácora de auditoría') :
        (sc === 'G' ? '<div class="mm-banner mm-banner--info adm-banner" role="note">' + ic('eye') + '<div><p>Ves los registros de tus equipos</p><p>' + esc((a.equipos || []).map(equipoNombre).join(', ') || 'Sin equipo') + '. Los cambios de sistema y de otros equipos los ve la administración de la plataforma.</p></div></div>' : '') +
        '<div class="adm-toolbar" role="search" style="margin:1rem 0">' +
        '<div class="adm-grow"><label class="mm-label" for="bx-q">Buscar</label><div class="mm-field mm-field--block mm-field--lead"><span class="mm-field__lead">' + ic('search') + '</span><input class="mm-input" id="bx-q" type="search" placeholder="Persona, acción u objeto" value="' + esc(bxState.q) + '"></div></div>' +
        '<div><label class="mm-label" for="bx-tipo">Tipo</label><select class="mm-select" id="bx-tipo"><option value="todos">Todos</option>' + Object.keys(TIPOS_BITACORA).map(function (k) { return '<option value="' + k + '"' + (bxState.tipo === k ? ' selected' : '') + '>' + esc(TIPOS_BITACORA[k]) + '</option>'; }).join('') + '</select></div>' +
        '<div><label class="mm-label" for="bx-eq">Equipo</label><select class="mm-select" id="bx-eq"><option value="todos">Todos</option>' + (sc === 'T' ? '<option value="sistema"' + (bxState.eq === 'sistema' ? ' selected' : '') + '>Sistema (sin equipo)</option>' : '') + equiposVisibles().filter(function (e) { return sc === 'T' || (a.equipos || []).indexOf(e.id) >= 0; }).map(function (e) { return '<option value="' + e.id + '"' + (bxState.eq === e.id ? ' selected' : '') + '>' + esc(e.nombre) + '</option>'; }).join('') + '</select></div>' +
        '<div><label class="mm-label" for="bx-per">Periodo</label><select class="mm-select" id="bx-per">' + [['1', 'Hoy'], ['7', 'Últimos 7 días'], ['30', 'Últimos 30 días'], ['365', 'Últimos 12 meses']].map(function (o) { return '<option value="' + o[0] + '"' + (bxState.per === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="mm-table-card" id="bx-table"></div><p class="adm-note">Retención mínima de 12 meses (propuesta, PRF-RNF-02). Los registros no se pueden editar ni borrar desde Moni.</p>');
    bindProto(root, function () { renderBitacora(root); });
    if (!sc) return;
    function on(id, ev, fn) { $(id, root).addEventListener(ev, function (e) { fn(e.target.value); paint(); }); }
    on('#bx-q', 'input', function (v) { bxState.q = v; bxState.n = 25; });
    on('#bx-tipo', 'change', function (v) { bxState.tipo = v; bxState.n = 25; setQuery('tipo', v === 'todos' ? null : v); });
    on('#bx-eq', 'change', function (v) { bxState.eq = v; bxState.n = 25; });
    on('#bx-per', 'change', function (v) { bxState.per = v; bxState.n = 25; });
    var rows = [];
    function paint() {
      var box = $('#bx-table', root);
      if (SIM.estado === 'cargando') { box.innerHTML = stateBlock('cargando'); return; }
      if (SIM.estado === 'error') { box.innerHTML = '<div style="padding:1rem">' + stateBlock('error', { title: 'No pudimos cargar la bitácora.' }) + '</div>'; return; }
      var n = norm(bxState.q);
      var desde = Date.now() - (+bxState.per) * 864e5;
      if (bxState.per === '1') { var d0 = new Date(); d0.setHours(0, 0, 0, 0); desde = d0.getTime(); }
      rows = SIM.estado === 'vacio' ? [] : readLog().filter(function (e) {
        if (sc !== 'T' && !(e.equipo && (a.equipos || []).indexOf(e.equipo) >= 0)) return false;
        if (bxState.tipo !== 'todos' && e.tipo !== bxState.tipo) return false;
        if (bxState.eq === 'sistema' ? !!e.equipo : bxState.eq !== 'todos' && e.equipo !== bxState.eq) return false;
        var t = new Date(e.fecha).getTime(); if (!isNaN(t) && t < desde) return false;
        return !n || norm([e.actor && e.actor.nombre, e.accion, e.objeto, e.antes, e.despues].join(' ')).indexOf(n) >= 0;
      });
      var cnt = '<div style="padding:1rem 1.5rem;display:flex;justify-content:space-between;align-items:center;gap:1rem;border-bottom:1px solid var(--ui-border)"><h3 class="adm-strong" style="margin:0;font-size:1rem">Registros</h3><span class="mm-badge mm-badge--soft-primary" aria-live="polite">' + rows.length + (rows.length === 1 ? ' registro' : ' registros') + '</span></div>';
      if (!rows.length) { box.innerHTML = cnt + stateBlock('vacio', { icon: 'scroll-text', title: SIM.estado === 'vacio' ? 'Todavía no hay registros' : 'Ningún registro coincide', desc: SIM.estado === 'vacio' ? 'Aquí verás cada cambio de permisos, personas y configuración.' : 'Cambia el periodo, el tipo o el texto de búsqueda.' }); return; }
      box.innerHTML = cnt + '<div class="adm-tbl-wrap"><table class="mm-table adm-tbl"><caption class="adm-sr">Registros de auditoría</caption><thead><tr><th scope="col">Fecha</th><th scope="col">Quién</th><th scope="col">Acción</th><th scope="col">Sobre</th><th scope="col">Equipo</th><th scope="col" class="mm-td-right"><span class="adm-sr">Detalle</span></th></tr></thead><tbody>' +
        rows.slice(0, bxState.n).map(function (e, i) {
          return '<tr><td class="mm-td-mono" style="white-space:nowrap">' + esc(fmtFecha(e.fecha)) + '</td><td><span class="adm-strong">' + esc((e.actor && e.actor.nombre) || '—') + '</span>' + (e.actor && e.actor.perfil ? '<br><span class="adm-muted">' + esc(perfilNombre(e.actor.perfil)) + '</span>' : '') + '</td>' +
            '<td>' + badge(TIPOS_BITACORA[e.tipo] || e.tipo, e.tipo === 'emergencia' || e.tipo === 'acceso' && /rechaz/i.test(e.accion) ? 'subtle-error' : 'subtle-neutral') + '<div style="margin-top:.25rem">' + esc(e.accion) + '</div></td><td>' + esc(e.objeto) + '</td><td>' + (e.equipo ? esc(equipoNombre(e.equipo)) : '<span class="adm-muted">Sistema</span>') + '</td>' +
            '<td><div class="adm-actions"><button type="button" class="mm-btn mm-btn--xs mm-btn--ghost" data-act="det" data-i="' + i + '" aria-label="Ver detalle: ' + esc(e.accion) + '">' + ic('eye') + '<span>Detalle</span></button></div></td></tr>';
        }).join('') + '</tbody></table></div>' +
        (rows.length > bxState.n ? '<div style="padding:1rem;text-align:center"><button type="button" class="mm-btn mm-btn--sm mm-btn--secondary" data-act="mas">Ver ' + Math.min(25, rows.length - bxState.n) + ' más</button></div>' : '');
    }
    root.onclick = function (ev) {
      var b = ev.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
      var act = b.getAttribute('data-act');
      if (act === 'reintentar') { SIM.estado = 'normal'; renderBitacora(root); }
      else if (act === 'mas') { bxState.n += 25; paint(); }
      else if (act === 'det') {
        var e = rows[+b.getAttribute('data-i')];
        modal({ title: e.accion, desc: fmtFecha(e.fecha) + ' · ' + ((e.actor && e.actor.nombre) || '—'), size: 'lg',
          body: '<dl class="adm-kv" style="margin-bottom:1rem"><dt>Tipo</dt><dd>' + esc(TIPOS_BITACORA[e.tipo] || e.tipo) + '</dd><dt>Quién</dt><dd>' + esc((e.actor && e.actor.nombre) || '—') + (e.actor && e.actor.perfil ? ' · ' + esc(perfilNombre(e.actor.perfil)) : '') + '</dd><dt>Sobre</dt><dd>' + esc(e.objeto) + '</dd><dt>Equipo</dt><dd>' + (e.equipo ? esc(equipoNombre(e.equipo)) : 'Sistema') + '</dd><dt>Registro</dt><dd class="adm-mono">' + esc(e.id) + '</dd></dl>' +
            '<div class="adm-diff"><div><p class="mm-label">Antes</p><pre>' + esc(e.antes) + '</pre></div><div><p class="mm-label">Después</p><pre>' + esc(e.despues) + '</pre></div></div>',
          actions: [{ label: 'Cerrar', kind: 'secondary' }] });
      }
    };
    paint();
  }


  /* ------------------------------------------------------------------ */
  /* 14. Pantalla: Entrar con Google (p-login-google) — PRF-RF-11..16     */
  /* ------------------------------------------------------------------ */
  var CUENTAS = [
    { id: 'activa', label: 'Cuenta activa (Ana Torres)', correo: 'ana.torres@ejemplo.mx', persona: 'u-ana' },
    { id: 'primer-acceso', label: 'Primer acceso (Nadia Ruiz)', correo: 'nadia.ruiz@ejemplo.mx', persona: 'u-nadia' },
    { id: 'pendiente', label: 'Alta sin aprobar (Iris Nava)', correo: 'iris.nava@ejemplo.mx', persona: 'u-iris' },
    { id: 'sin-alta', label: 'Sin alta en Moni', correo: 'mario.diaz@ejemplo.mx' },
    { id: 'suspendida', label: 'Suspendida (José Lara)', correo: 'jose.lara@ejemplo.mx', persona: 'u-jose' },
    { id: 'otro-dominio', label: 'Correo personal', correo: 'ana.torres.personal@correo-personal.mx' },
    { id: 'sin-workspace', label: 'Dominio correcto sin Workspace', correo: 'externo@ejemplo.mx', hd: false },
    { id: 'google-caido', label: 'Google no responde' }
  ];
  var MSG = {
    'sin-alta': 'Tu cuenta no tiene acceso a Moni. Pide a tu supervisor que te dé de alta.',
    suspendida: 'Tu acceso a Moni está suspendido. Habla con tu supervisor.',
    'otro-dominio': 'Entra con tu cuenta de correo de la empresa.',
    'sin-workspace': 'Entra con tu cuenta de correo de la empresa.',
    pendiente: 'Tu alta todavía no está aprobada. Te avisamos por correo cuando la apruebe la dirección de tu área.',
    'google-caido': 'No pudimos conectar con Google. Inténtalo en unos minutos.'
  };
  var MOTIVO = {
    salir: ['ok', 'Saliste de Moni. Tu sesión de Google sigue abierta.'],
    inactividad: ['ok', 'Tu sesión se cerró tras 2 horas sin actividad. Entra de nuevo.'],
    vencida: ['ok', 'Tu sesión llegó a 12 horas y se cerró. Entra de nuevo.'],
    suspendida: ['err', MSG.suspendida]
  };
  var SPIN = '<svg fill="none" viewBox="0 0 24 24" aria-hidden="true"><circle style="opacity:.25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/><path style="opacity:.75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>';
  function renderLogin() {
    var card = $('#lg-root'); if (!card) return;
    var mp = P();
    var modeBtn = $('#au-mode');
    function paintMode() { if (!modeBtn || !mp || !mp.theme) return; var dark = mp.theme() === 'dark'; modeBtn.innerHTML = mp.icon ? mp.icon(dark ? 'moon' : 'sun') : ''; modeBtn.setAttribute('aria-label', dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'); }
    paintMode(); document.addEventListener('mmproto:theme', paintMode);
    var cuenta = QS.get('cuenta') || lsGet('mmadmin.cuenta') || 'activa';
    if (!CUENTAS.some(function (c) { return c.id === cuenta; })) cuenta = 'activa';
    var vista = QS.get('vista') === 'emergencia' ? 'emergencia' : 'google';
    var motivo = MOTIVO[QS.get('motivo')];
    var sel = $('#lg-cuenta');
    if (sel) { sel.innerHTML = CUENTAS.map(function (c) { return '<option value="' + c.id + '"' + (c.id === cuenta ? ' selected' : '') + '>' + esc(c.label) + '</option>'; }).join(''); sel.addEventListener('change', function () { cuenta = sel.value; lsSet('mmadmin.cuenta', cuenta); paint(); }); }
    var err = '', ok = motivo && motivo[0] === 'ok' ? motivo[1] : '', showEm = false;
    if (motivo && motivo[0] === 'err') err = motivo[1];
    function alert() { return (err ? '<div class="au-alert au-alert--err" role="alert">' + esc(err) + '</div>' : '') + (ok ? '<div class="au-alert au-alert--ok" role="status">' + esc(ok) + '</div>' : ''); }
    function paint() {
      if (vista === 'emergencia') {
        card.innerHTML = '<form class="au-form au-form--4" id="lg-em" novalidate><div class="au-h"><h2>Acceso de emergencia</h2><p>Solo Superadministración, cuando Google no está disponible. Cada uso avisa a toda la Superadministración y queda en la bitácora.</p></div>' + alert() +
          '<div class="au-field au-field--sm"><label class="au-label" for="em-mail">Correo</label><div class="au-input-wrap">' + ic('user', 'au-ico') + '<input id="em-mail" class="au-input au-input--sm" type="email" autocomplete="off" placeholder="emergencia@ejemplo.mx"></div></div>' +
          '<div class="au-field au-field--sm"><label class="au-label" for="em-pw">Contraseña</label><div class="au-input-wrap">' + ic('lock', 'au-ico') + '<input id="em-pw" class="au-input au-input--sm" type="password" autocomplete="off" placeholder="Mínimo 16 caracteres"></div></div>' +
          '<div class="au-field au-field--sm"><label class="au-label" for="em-otp">Código de 6 dígitos</label><div class="au-input-wrap">' + ic('key-round', 'au-ico') + '<input id="em-otp" class="au-input au-input--sm" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"></div></div>' +
          '<div class="au-submit-wrap--2"><button type="submit" class="au-submit" id="em-btn"><span>Entrar con cuenta de emergencia</span></button></div>' +
          '<div class="au-foot"><p>¿Google ya responde?<a href="p-login-google.html">Entrar con Google</a></p></div></form>';
        $('#lg-em').addEventListener('submit', function (e) {
          e.preventDefault(); ok = '';
          var m = $('#em-mail').value.trim().toLowerCase(), pw = $('#em-pw').value, otp = $('#em-otp').value.trim();
          err = m !== 'emergencia@ejemplo.mx' ? 'Esta pantalla es solo para la cuenta de emergencia.' : pw.length < 16 ? 'La contraseña tiene al menos 16 caracteres.' : !/^\d{6}$/.test(otp) ? 'Escribe el código de 6 dígitos de tu app de autenticación.' : '';
          if (err) { log({ tipo: 'emergencia', accion: 'Intento rechazado con la cuenta de emergencia', objeto: m || '(sin correo)', antes: '—', despues: err }); paint(); return; }
          log({ tipo: 'emergencia', accion: 'Entró con la cuenta de emergencia', objeto: 'emergencia@ejemplo.mx', antes: 'Google no disponible', despues: 'Sesión de Superadministración · alerta enviada a la Superadministración' });
          toast('Entraste con la cuenta de emergencia', 'Se avisó a toda la Superadministración.', 'warning');
          lsSet('mmadmin.actor', 'u-ana'); setTimeout(function () { location.href = 'p-admin.html'; }, 900);
        });
        return;
      }
      card.innerHTML = '<div class="au-form au-form--6"><div class="au-h"><h2>Entra a Moni</h2><p>Usa tu cuenta de Google de la empresa.</p></div>' + alert() +
        '<button type="button" class="au-submit lg-google" id="lg-btn"><span class="lg-google__in">' + googleG(18) + '<span>Entrar con Google</span></span></button>' +
        (showEm ? '<p class="lg-help">¿Eres de la Superadministración y Google sigue sin responder? <a class="au-link" href="p-login-google.html?vista=emergencia">Usa la cuenta de emergencia</a></p>' : '') +
        '<div class="au-foot"><p>No hay registro ni contraseña. Si no tienes acceso, pídelo a tu supervisor.</p></div></div>';
      $('#lg-btn').addEventListener('click', function () {
        var btn = $('#lg-btn'); btn.disabled = true; btn.innerHTML = '<span class="au-spin">' + SPIN + '<span>Conectando con Google...</span></span>';
        setTimeout(function () {
          var c = CUENTAS.filter(function (x) { return x.id === cuenta; })[0];
          err = ''; ok = ''; showEm = false;
          var u = c.persona && persona(c.persona);
          var res = c.id;
          if (c.id === 'activa' || c.id === 'primer-acceso' || c.id === 'pendiente' || c.id === 'suspendida') {
            if (!u) res = 'sin-alta';
            else if (u.estado === 'suspendido') res = 'suspendida';
            else if (u.estado === 'pendiente_aprobacion') res = 'pendiente';
            else res = 'ok';
          }
          if (res === 'ok') {
            var primera = u.estado === 'pendiente_acceso';
            if (primera) { u.estado = 'activo'; u.ultimo = 'Hoy'; persist('personas'); }
            log({ tipo: 'acceso', accion: primera ? 'Primer acceso: vinculó su cuenta de Google' : 'Entró con Google', objeto: u.nombre + ' · ' + u.correo, equipo: u.equipos[0] || null, antes: primera ? 'Pendiente de primer acceso' : '—', despues: 'Sesión abierta (12 h máx., 2 h sin actividad)' });
            lsSet('mmadmin.actor', u.id);
            toast(primera ? 'Bienvenida a Moni' : 'Entraste a Moni', primera ? 'Vinculamos tu cuenta de Google. Ya puedes trabajar.' : u.nombre, 'success');
            setTimeout(function () { location.href = 'p-admin.html'; }, 900);
            return;
          }
          err = MSG[res];
          if (res === 'google-caido') showEm = true;
          else log({ tipo: 'acceso', accion: 'Acceso rechazado', objeto: c.correo || '—', equipo: u && u.equipos[0] || null, antes: '—', despues: err });
          paint();
        }, 900);
      });
    }
    paint();
  }

  /* ------------------------------------------------------------------ */
  /* 15. Arranque                                                         */
  /* ------------------------------------------------------------------ */
  var RENDER = { 'p-admin': renderAdmin, 'p-admin-catalogos': renderCatalogos, 'p-admin-equipos': renderEquipos, 'p-admin-plantillas': renderPlantillas,
    'p-perfiles': renderPerfiles, 'p-usuarios': renderUsuarios, 'p-mi-cuenta': renderCuenta, 'p-bitacora': renderBitacora };
  function marcas() { document.body.classList.toggle('adm-sin-marcas', !marksOn()); }
  function boot() {
    marcas();
    if (SCREEN === 'p-login-google') { renderLogin(); return; }
    var root = $('#adm-root'); var fn = RENDER[SCREEN];
    if (!root || !fn) return;
    var draw = function () { try { fn(root); } catch (e) { root.innerHTML = stateBlock('error', { title: 'Algo falló al dibujar esta pantalla.', desc: String(e && e.message || e) }); if (window.console) console.error(e); } };
    draw();
    window.addEventListener('mmproto:persona', draw); /* proto.js lo emite en window (assets/shell.md) */
    document.addEventListener('mmproto:marcas', function () { marcas(); draw(); });
    window.addEventListener('storage', function (e) { if (e.key === 'mmproto.marcas') marcas(); if (e.key && (e.key.indexOf(LS) === 0 || e.key === 'mmadmin.actor' || e.key === 'mmadmin.vercomo')) { Object.keys(S).forEach(function (k) { var v = lsGet(LS + k); if (v) try { S[k] = JSON.parse(v); } catch (x) {} }); draw(); } });
  }
  window.MMAdmin = { can: can, actor: actor, log: log, readLog: readLog, catalogo: function () { return CATALOGO; }, perfiles: function () { return S.perfiles; }, personas: function () { return S.personas; }, equipos: function () { return S.equipos; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
