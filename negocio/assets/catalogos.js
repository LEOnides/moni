/* =====================================================================
   Catálogos de la bandeja (spec 03, ACC-RF-05, 12, 19). Dueño: grupo B.
   - Semillas de app/utils/inboxCatalogs.ts (PR #6) + plantillas ficticias.
   - Cada elemento tiene dueño por grupo: line = 'ventas' | 'sac' | 'ampliaciones';
     line = null son las comunes (solo las edita superadmin, ACC-RF-19).
   - Otras capas LEEN este archivo (p. ej. Administración de catálogos, grupo C)
     y no lo editan. Para simular ediciones guardan en
     localStorage['mmproto.catalogos'] = { dispositions: [...], quick: [...], templates: [...] }
     con la misma forma; MMCatalogos.get() las usa en lugar de la semilla.
   Sin red. Datos ficticios.
   ===================================================================== */
(function () {
  'use strict';
  var OUTCOME = {
    resuelto: { label: 'Resuelto', state: 'cerrado' },
    negativo: { label: 'Cierre negativo', state: 'cerrado' },
    pendiente_cliente: { label: 'Queda esperando al cliente', state: 'pendiente_cliente' },
    pendiente_asesor: { label: 'Queda pendiente para ti', state: 'pendiente_asesor' }
  };
  var LINES = [
    { id: 'ventas', label: 'Ventas' },
    { id: 'sac', label: 'SAC' },
    { id: 'ampliaciones', label: 'Ampliaciones' }
  ];
  // Tipificaciones (ACC-CAT-TIP): 19 = Ventas 5 · SAC 6 · Ampliaciones 6 · comunes 2
  var DISPOSITIONS = [
    ['v-interesado', 'Interesado · continúa su solicitud', 'pendiente_cliente', 'ventas'], ['v-info', 'Pide más información', 'pendiente_cliente', 'ventas'],
    ['v-completa', 'Solicitud completada', 'resuelto', 'ventas'], ['v-no-califica', 'No califica', 'negativo', 'ventas'], ['v-no-interesado', 'No le interesa', 'negativo', 'ventas'],
    ['s-saldo', 'Información de saldo o pago', 'resuelto', 'sac'], ['s-carta', 'Carta de cancelación enviada', 'resuelto', 'sac'], ['s-fiscales', 'Cambio de datos fiscales', 'pendiente_cliente', 'sac'],
    ['s-aclaracion', 'Aclaración de pago', 'pendiente_cliente', 'sac'], ['s-cobranza', 'Derivado a cobranza', 'resuelto', 'sac'], ['s-queja', 'Queja', 'pendiente_asesor', 'sac'],
    ['a-acepta', 'Acepta la ampliación', 'resuelto', 'ampliaciones'], ['a-app', 'Acepta · la toma en la app', 'resuelto', 'ampliaciones'], ['a-pensara', 'Lo va a pensar', 'pendiente_cliente', 'ampliaciones'],
    ['a-monto', 'El monto no le alcanza', 'negativo', 'ampliaciones'], ['a-no-elegible', 'No es elegible', 'negativo', 'ampliaciones'], ['a-no-interesado', 'No le interesa', 'negativo', 'ampliaciones'],
    ['x-equivocado', 'Número equivocado', 'negativo', null], ['x-sin-respuesta', 'Spam o sin respuesta', 'negativo', null]
  ].map(function (d) { return { id: d[0], label: d[1], outcome: d[2], line: d[3] }; });
  // Respuestas rápidas (ACC-CAT-QR)
  var QUICK = [
    ['hola', 'Hola {nombre}, soy {asesor} de MultiMoney. ¿En qué te ayudo?', null], ['gracias', 'Gracias por escribirnos, {nombre}. Aquí seguimos para lo que necesites.', null],
    ['docs', 'Para avanzar necesito tu INE y un comprobante de ingresos. Puedes mandarlos por aquí.', 'ventas'], ['tasa', 'La tasa depende de tu perfil. Antes de aceptar verás la tasa, el CAT y el pago mensual.', 'ventas'],
    ['carta', 'Tu carta de cancelación llega a tu correo registrado en 48 horas hábiles.', 'sac'], ['rfc', 'Mándanos tu constancia de situación fiscal por este medio y actualizamos tus datos.', 'sac'],
    ['pago', 'Los pagos se reflejan en 24 a 48 horas hábiles. Si pasó más tiempo, compárteme tu comprobante.', 'sac'],
    ['oferta', 'Tienes disponible una ampliación de {monto}. ¿La revisamos juntos?', 'ampliaciones'], ['app', 'Puedes tomarla directo desde la app de MultiMoney, en la sección de tu línea.', 'ampliaciones'],
    ['vigencia', 'La oferta está vigente hasta el {vigencia}.', 'ampliaciones']
  ].map(function (q) { return { shortcut: q[0], text: q[1], line: q[2] }; });
  // Plantillas aprobadas por línea (ficticias: en prod no hay semilla, ACC-CAT-TPL / P-ACC-04)
  var TEMPLATES = [
    { name: 'retomar_solicitud', line: 'ventas', status: 'aprobada', body: 'Hola {{1}}, soy {{2}} de MultiMoney. ¿Seguimos con tu solicitud de crédito? Contesta este mensaje y te ayudo.', variables: ['Nombre del cliente', 'Nombre de quien atiende'] },
    { name: 'seguimiento_sac', line: 'sac', status: 'aprobada', body: 'Hola {{1}}, retomo tu solicitud. ¿Sigue pendiente?', variables: ['Nombre'] },
    { name: 'seguimiento_ampliacion', line: 'ampliaciones', status: 'aprobada', body: 'Hola {{1}}, tu ampliación de {{2}} sigue disponible hasta el {{3}}. ¿La revisamos?', variables: ['Nombre', 'Monto', 'Vigencia'] }
  ];
  var SEED = { dispositions: DISPOSITIONS, quick: QUICK, templates: TEMPLATES };

  function overrides() { try { return JSON.parse(localStorage.getItem('mmproto.catalogos') || 'null') || {}; } catch (e) { return {}; } }
  // Devuelve el catálogo vigente: lo editado (localStorage) o la semilla.
  function get(kind) { var o = overrides(); return Array.isArray(o[kind]) ? o[kind] : SEED[kind]; }
  // ¿El catálogo viene editado (no es la semilla)? Sirve para el aviso "Catálogo provisional".
  function edited(kind) { return Array.isArray(overrides()[kind]); }
  // Filtro por línea de la conversación. line desconocida en Clientes (sin business_line):
  // SAC + Ampliaciones + comunes, nunca Ventas (D-ACC-01).
  function forLine(items, src, line) {
    return items.filter(function (i) {
      if (i.line === null) return true;
      if (line) return i.line === line;
      return src === 'c' ? i.line !== 'ventas' : i.line === 'ventas';
    });
  }
  // Quién edita cada catálogo (ACC-RF-19): comunes solo superadmin; el resto, la supervisión de su grupo.
  function owner(line) { return line === null ? 'Superadministrador' : 'Supervisión de ' + (LINES.filter(function (l) { return l.id === line; })[0] || { label: line }).label; }

  window.MMCatalogos = { OUTCOME: OUTCOME, LINES: LINES, SEED: SEED, get: get, edited: edited, forLine: forLine, owner: owner };
})();
