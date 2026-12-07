/* =====================================================================
   Propuesta · Reportes de WhatsApp (Ampliaciones y Atención a clientes)
   Spec 07 (ux-05-specs) + specs docs/specs/reportes/00-06 y código de la
   rama claude/ux-06-reportes-ae1e0f (pages/reports, components/reports,
   shared/reports/permissions.ts, server/utils/reports/directory.ts).

   Todo es ficticio y determinista (REP-GEN-RNF-07): un generador con semilla
   arma 180 días de conversaciones, sesiones de asesores, campañas y envíos
   de plantillas; cada pestaña calcula KPI, gráficas, tablas y auditoría del
   MISMO conjunto filtrado (REP-NS-RNF-01). Sin red.

   Permisos: si existe window.MMProto.can/persona (grupo A) se usan; si no,
   la matriz R00 §5.2 (REPORT_MATRIX) con el selector "Prototipo" propio.
   Bitácora: MMProto.log si existe; siempre se guarda copia local.
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* 1. Tiempo (hora de la Ciudad de México modelada como UTC "naive")   */
  /* ------------------------------------------------------------------ */
  var MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  function D(y, m, d, h, mi) { return Date.UTC(y, m - 1, d, h || 0, mi || 0); }
  var TODAY = D(2026, 12, 3);
  var NOW0 = D(2026, 12, 3, 15, 20);          /* instante simulado de "Ahora" */
  var CUT = D(2026, 12, 3, 14, 0);            /* último corte histórico (07:00 y 14:00) */
  var HIST_DAYS = 180;
  var HIST_START = TODAY - (HIST_DAYS - 1) * DAY;
  var liveAt = NOW0;

  function dayOf(t) { return t - (t % DAY); }
  function dow(t) { return new Date(t).getUTCDay(); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function fDate(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  function fHM(t) { var d = new Date(t); return p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); }
  function fDT(t) { return t == null ? '' : fDate(t) + ' ' + fHM(t); }
  function fDM(t) { var d = new Date(t); return p2(d.getUTCDate()) + '/' + p2(d.getUTCMonth() + 1); }
  function parseDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? D(+m[1], +m[2], +m[3]) : null; }
  var DOW_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

  /* Horario laboral (propuesta P-REP-GEN-01): L-V 9:00-19:00, S 9:00-14:00, D cerrado */
  function bhWindow(day) { var w = dow(day); if (w === 0) return null; return w === 6 ? [day + 9 * HOUR, day + 14 * HOUR] : [day + 9 * HOUR, day + 19 * HOUR]; }
  function inBH(t) { var w = bhWindow(dayOf(t)); return !!w && t >= w[0] && t < w[1]; }
  function nextOpen(t) {
    for (var i = 0; i < 8; i++) {
      var day = dayOf(t) + i * DAY, w = bhWindow(day);
      if (!w) continue;
      if (i === 0) { if (t < w[0]) return w[0]; if (t < w[1]) return t; continue; }
      return w[0];
    }
    return t;
  }
  function addBM(t, mins) { /* suma minutos hábiles (REP-NS-RF-03) */
    var s = nextOpen(t), left = mins * MIN;
    for (var i = 0; i < 20; i++) {
      var w = bhWindow(dayOf(s)), avail = w[1] - s;
      if (left <= avail) return s + left;
      left -= avail; s = nextOpen(w[1]);
    }
    return s;
  }
  function bmBetween(a, b) {
    if (b <= a) return 0;
    var tot = 0;
    for (var day = dayOf(a); day <= b; day += DAY) {
      var w = bhWindow(day); if (!w) continue;
      var s = Math.max(a, w[0]), e = Math.min(b, w[1]);
      if (e > s) tot += e - s;
    }
    return tot / MIN;
  }

  /* ------------------------------------------------------------------ */
  /* 2. Catálogos: equipos, permisos (R00 §5), personas y asesores        */
  /* ------------------------------------------------------------------ */
  var TEAM_NAMES = { ampliaciones: 'Ampliaciones', sac: 'Atención a clientes', ventas: 'Ventas', cobranza: 'Cobranza' };
  var REPORT_TEAMS = ['ampliaciones', 'sac'];
  function teamKey(t) {
    var k = plain(String((t && (t.id || t.nombre || t.name)) || t));
    if (k.indexOf('ampli') >= 0) return 'ampliaciones';
    if (k === 'sac' || k.indexOf('atencion') >= 0 || k.indexOf('servicio') >= 0) return 'sac';
    if (k.indexOf('venta') >= 0) return 'ventas';
    if (k.indexOf('cobran') >= 0) return 'cobranza';
    return k;
  }
  var SLA = { sac: 5, ampliaciones: 10 };     /* propuesta P-REP-GEN-01 */
  var ABANDON_MIN = 30;                        /* propuesta P-REP-NS-02 */

  var TABS = [
    { id: 'ahora', label: 'Ahora', perm: 'PERM-50', icon: 'i-clock' },
    { id: 'niveles', label: 'Niveles de servicio', perm: 'PERM-51', icon: 'i-target' },
    { id: 'asesores', label: 'Asesores', perm: 'PERM-52', icon: 'i-headset' },
    { id: 'bot', label: 'Bot y autogestión', perm: 'PERM-53', icon: 'i-bot' },
    { id: 'campanas', label: 'Campañas y plantillas', perm: 'PERM-54', icon: 'i-megaphone' },
    { id: 'voz', label: 'Voz del cliente', perm: 'PERM-55', icon: 'i-message-square-quote' }
  ];
  function tabById(id) { for (var i = 0; i < TABS.length; i++) if (TABS[i].id === id) return TABS[i]; return null; }

  var PROFILE_NAMES = {
    SA: 'Superadministrador', AP: 'Administrador de la plataforma', DIR: 'Director de área',
    SV: 'Supervisor de Ventas', EV: 'Ejecutivo de Ventas', SAm: 'Supervisor de Ampliaciones',
    EAm: 'Ejecutivo de Ampliaciones', SS: 'Supervisor de Atención a clientes', AS: 'Asesor de Atención a clientes',
    SC: 'Supervisor de Cobranza (futuro)', EC: 'Ejecutivo de Cobranza (futuro)'
  };
  /* REPORT_MATRIX (shared/reports/permissions.ts = R00 tabla 5.2) */
  function V(s) { return s; }
  var MATRIX = {
    SA: { 'PERM-50': V('T'), 'PERM-51': 'T', 'PERM-52': 'T', 'PERM-53': 'T', 'PERM-54': 'T', 'PERM-55': 'T', 'PERM-56': 'T', 'PERM-57': 'T' },
    AP: { 'PERM-50': 'T', 'PERM-51': 'T', 'PERM-52': 'T', 'PERM-53': 'T', 'PERM-54': 'T', 'PERM-55': 'T' },
    DIR: { 'PERM-50': 'G', 'PERM-51': 'G', 'PERM-52': 'G', 'PERM-53': 'G', 'PERM-54': 'G', 'PERM-55': 'G', 'PERM-56': 'G', 'PERM-57': 'G' },
    SV: {}, EV: {}, SC: {}, EC: {},
    SAm: { 'PERM-50': 'G', 'PERM-51': 'G', 'PERM-52': 'G', 'PERM-53': 'G', 'PERM-54': 'G', 'PERM-55': 'G', 'PERM-56': 'G' },
    SS: { 'PERM-50': 'G', 'PERM-51': 'G', 'PERM-52': 'G', 'PERM-53': 'G', 'PERM-54': 'G', 'PERM-55': 'G', 'PERM-56': 'G' },
    EAm: { 'PERM-50': 'P', 'PERM-51': 'P', 'PERM-52': 'P' },
    AS: { 'PERM-50': 'P', 'PERM-51': 'P', 'PERM-52': 'P' }
  };

  /* Directorio ficticio (server/utils/reports/directory.ts) */
  var AGENTS = [
    { id: 'u-elena', name: 'Elena Paz', teams: ['ampliaciones'], w: 1.1 }, { id: 'u-tomas', name: 'Tomás Rivas', teams: ['ampliaciones'], w: 1 },
    { id: 'u-paola', name: 'Paola Núñez', teams: ['ampliaciones'], w: 0.9 }, { id: 'u-ricardo', name: 'Ricardo Salas', teams: ['ampliaciones'], w: 1 },
    { id: 'u-andrea', name: 'Andrea Fuentes', teams: ['ampliaciones'], w: 0.8 }, { id: 'u-hugo', name: 'Hugo Medina', teams: ['ampliaciones'], w: 1 },
    { id: 'u-lorena', name: 'Lorena Castillo', teams: ['ampliaciones'], w: 0.7 },
    { id: 'u-ivan', name: 'Iván Reyes', teams: ['sac'], w: 1.1 }, { id: 'u-marta', name: 'Marta Ochoa', teams: ['sac'], w: 1 },
    { id: 'u-julio', name: 'Julio Pineda', teams: ['sac'], w: 1 }, { id: 'u-sofia', name: 'Sofía Cárdenas', teams: ['sac'], w: 0.9 },
    { id: 'u-daniel', name: 'Daniel Vega', teams: ['sac'], w: 1 }, { id: 'u-rosa', name: 'Rosa Íñiguez', teams: ['sac'], w: 0.9 },
    { id: 'u-emilio', name: 'Emilio Treviño', teams: ['sac'], w: 0.8 },
    { id: 'u-fer', name: 'Fer Soto', teams: ['sac', 'ampliaciones'], w: 0.6 }
  ];
  var AGENT = {}; AGENTS.forEach(function (a) { AGENT[a.id] = a; });
  function agentName(id) { return id && AGENT[id] ? AGENT[id].name : ''; }

  var PERSONAS = [
    { id: 'u-ana', name: 'Ana Torres', profile: 'SA', teams: [], group: 'Sistema' },
    { id: 'u-oscar', name: 'Óscar Gil', profile: 'AP', teams: [], group: 'Sistema' },
    { id: 'u-monica', name: 'Mónica Vidal', profile: 'DIR', teams: ['ampliaciones'], group: 'Dirección' },
    { id: 'u-jorge', name: 'Jorge Ibarra', profile: 'DIR', teams: ['sac'], group: 'Dirección' },
    { id: 'u-sara', name: 'Sara Mora', profile: 'SAm', teams: ['ampliaciones'], group: 'Supervisión' },
    { id: 'u-diana', name: 'Diana Ríos', profile: 'SS', teams: ['sac'], group: 'Supervisión' },
    { id: 'u-elena', name: 'Elena Paz', profile: 'EAm', teams: ['ampliaciones'], group: 'Ejecutivos (Mis números)', agent: 'u-elena' },
    { id: 'u-ivan', name: 'Iván Reyes', profile: 'AS', teams: ['sac'], group: 'Ejecutivos (Mis números)', agent: 'u-ivan' },
    { id: 'u-fer', name: 'Fer Soto', profile: 'AS', teams: ['sac', 'ampliaciones'], group: 'Ejecutivos (Mis números)', agent: 'u-fer' },
    { id: 'u-beatriz', name: 'Beatriz Luna', profile: 'SV', teams: ['ventas'], group: 'Ventas (sin reportes)' },
    { id: 'u-carla', name: 'Carla Méndez', profile: 'EV', teams: ['ventas'], group: 'Ventas (sin reportes)' },
    { id: 'u-sin-equipo', name: 'Persona sin equipo', profile: 'AS', teams: [], group: 'Casos borde' }
  ];
  var PERSONA = {}; PERSONAS.forEach(function (p) { PERSONA[p.id] = p; });
  var ROLE_DEFAULT = { superadmin: 'u-ana', clients: 'u-diana', ejecutivo_client: 'u-ivan', leads: 'u-beatriz', ejecutivo_lead: 'u-carla' };

  /* Motivos (tipificación final) por equipo: [etiqueta, tipo, peso, % que resuelve el bot] */
  var MOTIVES = {
    sac: [
      ['Información de saldo o pago', 'Pagos', 30, 0.45], ['Fecha límite de pago', 'Pagos', 12, 0.6], ['Aclaración de pago', 'Pagos', 14, 0.05],
      ['Carta de cancelación enviada', 'Trámites', 10, 0.35], ['Cambio de datos fiscales', 'Trámites', 9, 0.08], ['Derivado a cobranza', 'Cobranza', 6, 0],
      ['Queja', 'Queja', 5, 0], ['Número equivocado', 'Sin gestión', 3, 0.2], ['Spam o sin respuesta', 'Sin gestión', 2, 0.2]
    ],
    bienvenida: [
      ['Bienvenida y activación de la app', 'Bienvenida', 55, 0.55], ['Dudas sobre la línea de crédito', 'Bienvenida', 30, 0.2], ['Información de saldo o pago', 'Pagos', 15, 0.45]
    ],
    ampliaciones: [
      ['Acepta la ampliación', 'Venta', 16, 0], ['Acepta · la toma en la app', 'Venta', 8, 0.3], ['Lo va a pensar', 'Interés', 14, 0],
      ['Pide información', 'Interés', 20, 0.22], ['Condiciones de la oferta', 'Interés', 10, 0.15], ['El monto no le alcanza', 'No venta', 9, 0],
      ['No es elegible', 'No venta', 7, 0.1], ['No le interesa', 'No venta', 11, 0.05], ['Número equivocado', 'Sin gestión', 5, 0.2]
    ]
  };
  var FIRST_OPTION = {
    'Información de saldo o pago': 'Consultar saldo', 'Fecha límite de pago': 'Consultar saldo', 'Aclaración de pago': 'Aclaración',
    'Carta de cancelación enviada': 'Carta de cancelación', 'Cambio de datos fiscales': 'Hablar con un asesor', 'Derivado a cobranza': 'Hacer un pago',
    'Queja': 'Hablar con un asesor', 'Número equivocado': 'Otro', 'Spam o sin respuesta': 'Otro',
    'Bienvenida y activación de la app': 'Activar la app', 'Dudas sobre la línea de crédito': 'Conocer mi línea',
    'Acepta la ampliación': 'Ver mi oferta', 'Acepta · la toma en la app': 'Tomar la ampliación', 'Lo va a pensar': 'Ver mi oferta',
    'Pide información': 'Tengo dudas', 'Condiciones de la oferta': 'Tengo dudas', 'El monto no le alcanza': 'Ver mi oferta',
    'No es elegible': 'Ver mi oferta', 'No le interesa': 'Ver mi oferta'
  };
  var BOT_STEP = {
    'Consultar saldo': 'Consulta de saldo', 'Aclaración': 'Registra aclaración', 'Carta de cancelación': 'Solicitud de carta',
    'Hacer un pago': 'Liga de pago enviada', 'Hablar con un asesor': 'Pide asesor', 'Otro': 'Intención no reconocida',
    'Activar la app': 'Envía liga de la app', 'Conocer mi línea': 'Explica la línea', 'Ver mi oferta': 'Muestra la oferta',
    'Tomar la ampliación': 'Envía liga para aceptar', 'Tengo dudas': 'Preguntas frecuentes'
  };
  var FIRST_MSG = {
    sac: ['Hola, quiero saber cuánto debo', '¿Cuándo es mi fecha de pago?', 'Ya pagué y no se refleja', 'Necesito mi carta de cancelación', 'Quiero actualizar mi RFC', 'Buenas tardes, tengo una duda con mi cargo'],
    ampliaciones: ['Me llegó un mensaje de una ampliación', '¿De cuánto es la ampliación?', 'Sí me interesa', '¿Qué tasa tiene?', 'Quiero más información', 'No me interesa, gracias']
  };
  var BOTS = {
    'Bot Atención SAC': 'sac', 'Bot Bienvenida SAC': 'sac', 'Bot Avisos SAC': 'sac', 'Bot Ampliaciones': 'ampliaciones', 'Bot Campañas Ampliaciones': 'ampliaciones'
  };
  var CATS = ['Atendido con cierre', 'Atendido sin cierre', 'Abandono de cliente', 'No atendido con cierre'];
  var BOT_CAT = 'Resuelta o cerrada en el bot';
  var STATES = ['En línea', 'Almuerzo', 'Baño', 'Capacitación', 'Break', 'Fuera de línea'];
  var TURN_STATES = ['En línea', 'Almuerzo', 'Baño', 'Capacitación', 'Break'];
  var ASSIGNABLE = { 'En línea': true };
  var STATE_CLS = { 'En línea': 'green', 'Almuerzo': 'amber', 'Baño': 'sky', 'Capacitación': 'indigo', 'Break': 'slate' };

  /* ------------------------------------------------------------------ */
  /* 3. Generador determinista                                           */
  /* ------------------------------------------------------------------ */
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pickW(r, items, wf) { var tot = 0, i; for (i = 0; i < items.length; i++) tot += wf(items[i]); var x = r() * tot; for (i = 0; i < items.length; i++) { x -= wf(items[i]); if (x <= 0) return items[i]; } return items[items.length - 1]; }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  var FIRST = ['Alma', 'Bruno', 'Celia', 'Darío', 'Eva', 'Fabián', 'Gala', 'Héctor', 'Inés', 'Joel', 'Karen', 'León', 'Mía', 'Nico', 'Olga', 'Pablo', 'Rita', 'Saúl', 'Tere', 'Uriel', 'Vera', 'Wendy', 'Ximena', 'Yago', 'Zoe'];
  var LAST = ['Ábrego', 'Barrera', 'Cano', 'Duarte', 'Esquivel', 'Farías', 'Gálvez', 'Herrera', 'Ibáñez', 'Juárez', 'Lara', 'Montes', 'Navarro', 'Orozco', 'Peña', 'Quiroga', 'Robles', 'Serrano', 'Tapia', 'Urías', 'Valdez', 'Zamora'];
  function plain(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function fakeCustomer(r) {
    var f = pick(r, FIRST), l = pick(r, LAST), n = Math.floor(r() * 9000) + 1000;
    return { name: f + ' ' + l, phone: '+52 55 5000 ' + n, email: plain(f) + '.' + plain(l) + (n % 100) + '@ejemplo.mx', idNumber: 'FICT' + (Math.floor(r() * 900000) + 100000) + 'MX' };
  }
  var HOUR_W = [1, .5, .3, .3, .3, .5, 1, 2, 4, 7, 9, 9, 8, 7, 6, 7, 8, 7, 6, 4, 3, 2, 1.5, 1];

  /* Campañas (las de WhatsApp guardan su grupo al crearse: REP-CAM-RF-13) */
  var CAMPAIGNS = [], TEMPLATE_SENDS = [], CONVS = [];
  var TEMPLATES = [
    { name: 'oferta_ampliacion', team: 'ampliaciones' }, { name: 'seguimiento_ampliacion', team: 'ampliaciones' }, { name: 'recordatorio_oferta', team: 'ampliaciones' },
    { name: 'seguimiento_sac', team: 'sac' }, { name: 'recordatorio_pago', team: 'sac' }, { name: 'bienvenida_cliente', team: 'sac' }, { name: 'carta_cancelacion_lista', team: 'sac' }
  ];
  var SENDERS = ['HubSpot', 'Asesor', 'Tareas automatizadas'];
  var META_ERR = ['131026 · No se pudo entregar', '131049 · Meta limitó el envío', '131047 · Fuera de la ventana de 24 h', '131053 · Archivo multimedia no válido'];

  function generate() {
    var r = rng(20261203);
    /* --- Campañas: una cada 3-5 días, el área en el nombre --- */
    var names = {
      ampliaciones: ['Ampliación preaprobada · Lote ', 'Oferta de ampliación · Quincena ', 'Reactivación de línea · Semana '],
      sac: ['Recordatorio de pago · Quincena ', 'Bienvenida clientes nuevos · Semana ', 'Actualiza tus datos fiscales · Lote ']
    };
    var cid = 1, seq = { ampliaciones: 1, sac: 1 };
    for (var t = HIST_START + 2 * DAY; t < TODAY; t += Math.floor(3 + r() * 3) * DAY) {
      if (dow(t) === 0) t += DAY;
      var team = r() < 0.62 ? 'ampliaciones' : 'sac';
      CAMPAIGNS.push(mkCampaign(r, 'cmp-' + (cid++), pick(r, names[team]) + (seq[team]++), team, t));
    }
    CAMPAIGNS.push(mkCampaign(r, 'cmp-renovacion-dic', 'Renovación Diciembre', 'ampliaciones', TODAY));   /* = tarjeta de p-camp-c.html */
    CAMPAIGNS.sort(function (a, b) { return b.sentAt - a.sentAt; });

    /* --- Conversaciones --- */
    var count = {};
    for (var day = HIST_START; day <= TODAY; day += DAY) {
      var w = dow(day);
      var vol = { sac: w === 0 ? 7 : w === 6 ? 14 : 30, ampliaciones: w === 0 ? 3 : w === 6 ? 10 : 24 };
      ['sac', 'ampliaciones'].forEach(function (tm) {
        var n = Math.round(vol[tm] * (0.85 + r() * 0.3));
        for (var i = 0; i < n; i++) CONVS.push(mkConv(r, tm, day, count));
      });
    }
    CONVS.sort(function (a, b) { return b.createdAt - a.createdAt; });

    /* --- Envíos de plantillas --- */
    for (var d2 = HIST_START; d2 <= TODAY; d2 += DAY) {
      var w2 = dow(d2);
      var perSender = { 'HubSpot': w2 === 0 ? 0 : w2 === 6 ? 12 : 26, 'Asesor': w2 === 0 ? 0 : w2 === 6 ? 6 : 13, 'Tareas automatizadas': w2 === 0 ? 5 : 18 };
      SENDERS.forEach(function (snd) {
        var n2 = Math.round(perSender[snd] * (0.8 + r() * 0.4));
        for (var k = 0; k < n2; k++) {
          var at = d2 + (8 + Math.floor(r() * 11)) * HOUR + Math.floor(r() * 60) * MIN;
          if (d2 === TODAY && at > CUT) continue;
          var tpl = snd === 'Tareas automatizadas' ? pick(r, [TEMPLATES[2], TEMPLATES[4], TEMPLATES[4], TEMPLATES[5]]) : pick(r, TEMPLATES);
          var ag = null;
          if (snd === 'Asesor') ag = pickW(r, AGENTS.filter(function (a) { return a.teams.indexOf(tpl.team) >= 0; }), function (a) { return a.w; }).id;
          var accepted = r() > 0.025, error = accepted && r() < 0.035, ok = accepted && !error;
          var read = ok && r() < 0.78, resp = read && r() < (snd === 'Asesor' ? 0.45 : 0.24), asg = resp && r() < 0.62;
          var sale = asg && tpl.team === 'ampliaciones' && r() < 0.22;
          TEMPLATE_SENDS.push({
            at: at, template: tpl.name, team: tpl.team, sender: snd, agent: ag, phone: '+52 55 5000 ' + (1000 + Math.floor(r() * 9000)),
            state: !accepted ? 'Fallido' : error ? 'Error' : read ? 'Leído' : 'Entregado', err: (!accepted || error) ? pick(r, META_ERR) : '',
            ok: ok, read: read, resp: resp, asg: asg, sale: sale
          });
        }
      });
    }
    TEMPLATE_SENDS.sort(function (a, b) { return b.at - a.at; });
  }

  function mkCampaign(r, id, name, team, sentAt) {
    var intentos = Math.round(300 + r() * 1900);
    if (id === 'cmp-renovacion-dic') intentos = 240;
    var fallidos = Math.round(intentos * (0.01 + r() * 0.03)), iniciados = intentos - fallidos;
    var errores = Math.round(iniciados * (0.02 + r() * 0.04)), exitosos = iniciados - errores;
    var leidos = Math.round(exitosos * (0.68 + r() * 0.17)), resp = Math.round(exitosos * (0.16 + r() * 0.18));
    resp = Math.min(resp, leidos);
    var asig = Math.round(resp * (0.5 + r() * 0.2)), ventas = team === 'ampliaciones' ? Math.round(asig * (0.1 + r() * 0.12)) : 0;
    var span = sentAt === TODAY ? 1 : 1 + Math.floor(r() * 3), perDay = [], left = exitosos;
    for (var i = 0; i < span; i++) { var v = i === span - 1 ? left : Math.round(exitosos / span); perDay.push(v); left -= v; }
    var creator = team === 'ampliaciones' ? pick(r, ['Sara Mora', 'Sara Mora', 'Ana Torres']) : pick(r, ['Diana Ríos', 'Diana Ríos', 'Ana Torres']);
    return { id: id, name: name, team: team, creator: creator, sentAt: sentAt, intentos: intentos, fallidos: fallidos, iniciados: iniciados, errores: errores, exitosos: exitosos, leidos: leidos, respondidos: resp, asignados: asig, ventas: ventas, perDay: perDay };
  }

  var PAUSE_TODAY = { 'u-hugo': ['Almuerzo', 15 * 60 + 5, 16 * 60], 'u-rosa': ['Capacitación', 15 * 60, 16 * 60], 'u-tomas': ['Baño', 15 * 60 + 16, 15 * 60 + 24] };
  var OFF_TODAY = { 'u-julio': 13 * 60 + 40 };

  function mkConv(r, team, day, count) {
    var hr = pickW(r, HOUR_W.map(function (x, i) { return i; }), function (i) { return HOUR_W[i]; });
    var createdAt = day + hr * HOUR + Math.floor(r() * 60) * MIN;
    var queue = team === 'ampliaciones' ? 'Ampliaciones' : (r() < 0.3 ? 'Bienvenidas SAC' : 'Atención');
    var outbound = team === 'ampliaciones' ? r() < 0.55 : r() < 0.15;
    var originName;
    if (outbound) {
      var camps = CAMPAIGNS.filter(function (c) { return c.team === team && c.sentAt <= createdAt && c.sentAt > createdAt - 4 * DAY; });
      originName = camps.length && r() < 0.75 ? camps[0].name : pick(r, TEMPLATES.filter(function (t) { return t.team === team; })).name;
    } else originName = pickW(r, ['Entrada directa', 'Click to WhatsApp', 'Sitio web'], function (x) { return x === 'Entrada directa' ? 6 : x === 'Click to WhatsApp' ? 2.5 : 1.5; });
    var bot = team === 'ampliaciones' ? (outbound ? 'Bot Campañas Ampliaciones' : 'Bot Ampliaciones') : (queue === 'Bienvenidas SAC' ? 'Bot Bienvenida SAC' : outbound ? 'Bot Avisos SAC' : 'Bot Atención SAC');
    var mlist = team === 'ampliaciones' ? MOTIVES.ampliaciones : queue === 'Bienvenidas SAC' ? MOTIVES.bienvenida : MOTIVES.sac;
    var mot = pickW(r, mlist, function (m) { return m[2]; });
    var firstOpt = FIRST_OPTION[mot[0]] || 'Otro';
    var steps = ['Saludo', 'Menú principal', firstOpt];
    if (r() < 0.18) steps.push('Menú principal', firstOpt);
    if (team === 'sac' && firstOpt !== 'Otro') steps.push('Valida identidad');
    steps.push(BOT_STEP[firstOpt] || 'Intención no reconocida');
    var outBH = !inBH(createdAt);
    var botRes = r() < Math.min(0.95, mot[3] * (outBH ? 1.6 : 1));
    var botAband = !botRes && r() < 0.07;
    var c = {
      id: '', team: team, queue: queue, origin: outbound ? 'Outbound' : 'Inbound', originName: originName, bot: bot, firstOption: firstOpt,
      customer: fakeCustomer(r), firstMessage: pick(r, FIRST_MSG[team]), createdAt: createdAt, steps: steps,
      motive: mot[0], motiveType: mot[1], endType: '', botEndAt: createdAt + (2 + Math.floor(r() * 6)) * MIN,
      assignedAt: null, agent: null, chain: [], firstResponseAt: null, frt: null, closedAt: null, lastClientAt: null,
      typification: null, typType: null, isSale: false, survey: null
    };
    var dkey = (team === 'sac' ? 'SAC-' : 'AMP-') + fDate(day).replace(/-/g, '');
    count[dkey] = (count[dkey] || 0) + 1;
    c.id = dkey + '-' + ('000' + count[dkey]).slice(-4);
    if (botRes) {
      c.endType = 'Fin de flujo'; c.steps.push('Fin de flujo'); c.typification = mot[0]; c.typType = mot[1]; c.closedAt = c.botEndAt;
      return c;
    }
    if (botAband) { c.endType = 'Abandono'; c.steps.push('Abandono'); c.closedAt = c.botEndAt + 30 * MIN; return c; }
    c.endType = 'Asignación a asesor'; c.steps.push('Asignación a asesor');
    c.assignedAt = c.botEndAt;
    if (day === TODAY && createdAt >= D(2026, 12, 3, 15, 5)) c.assignedAt = createdAt + (10 + Math.floor(r() * 30)) * MIN; /* cola al momento de "Ahora" */
    var pool = AGENTS.filter(function (a) { return a.teams.indexOf(team) >= 0; });
    var first = pickW(r, pool, function (a) { return a.w; }).id;
    c.chain = [first];
    var nre = r() < 0.12 ? 1 : r() < 0.03 ? 2 : 0;
    for (var i = 0; i < nre; i++) { var nx; do { nx = pick(r, pool).id; } while (nx === c.chain[c.chain.length - 1]); c.chain.push(nx); }
    c.agent = c.chain[c.chain.length - 1];
    var sla = SLA[team], x = r();
    var responded = r() > 0.06;
    c.lastClientAt = c.assignedAt + Math.floor(r() * 8) * MIN;
    if (responded) {
      c.frt = Math.round((x < 0.78 ? 0.2 + r() * sla * 0.9 : x < 0.95 ? sla + 0.1 + r() * 20 : 25 + r() * 90) * 10) / 10;
      c.firstResponseAt = addBM(c.assignedAt, c.frt);
      var handle = (4 + r() * 40 + (r() < 0.15 ? 60 + r() * 120 : 0)) * MIN;
      c.closedAt = r() < 0.03 && day < TODAY - 2 * DAY ? null : c.firstResponseAt + handle;
      if (r() > 0.06) {
        var human = mot[3] >= 0.95 ? mlist[0] : mot;
        c.typification = human[0]; c.typType = human[1];
      }
      c.isSale = team === 'ampliaciones' && c.typType === 'Venta';
      if (c.closedAt && r() < 0.8) {
        var resp = r() < 0.45, score = null;
        if (resp) { var s = r(); score = s < 0.45 ? 5 : s < 0.7 ? 4 : s < 0.82 ? 3 : s < 0.9 ? 2 : 1; }
        c.survey = { sentAt: c.closedAt + MIN, responded: resp, score: score };
      }
    } else {
      c.closedAt = r() < 0.75 ? c.lastClientAt + (ABANDON_MIN + Math.floor(r() * 200)) * MIN : c.lastClientAt + (3 + Math.floor(r() * 22)) * MIN;
      if (c.closedAt && r() < 0.5) { c.typification = 'Spam o sin respuesta'; c.typType = 'Sin gestión'; }
    }
    /* Hoy: conversaciones de asesores en pausa o fuera de línea quedan abiertas */
    if (day === TODAY && (PAUSE_TODAY[c.agent] || OFF_TODAY[c.agent]) && c.assignedAt > D(2026, 12, 3, 12, 40) && c.closedAt) c.closedAt += 200 * MIN;
    if (day === TODAY && (PAUSE_TODAY[c.agent] || OFF_TODAY[c.agent]) && c.assignedAt > D(2026, 12, 3, 12, 50) && c.frt != null) {
      c.firstResponseAt = D(2026, 12, 3, 16, 10) + Math.floor(r() * 20) * MIN; c.frt = Math.round(bmBetween(c.assignedAt, c.firstResponseAt) * 10) / 10;
      c.closedAt = c.firstResponseAt + 25 * MIN; c.survey = null;
    }
    return c;
  }

  /* Sesiones del asesor por día (memo); tramos sin traslape (REP-ASE-RNF-02) */
  var SESS = {};
  function sessionsFor(agentId, day) {
    var key = agentId + '|' + day; if (SESS[key]) return SESS[key];
    var w = dow(day), out = [];
    var seed = 0; for (var i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) | 0;
    var r = rng(seed);
    if (w === 0 || r() < 0.05) return (SESS[key] = out);
    var start = day + (8 * 60 + 50 + Math.floor(r() * 35)) * MIN;
    var end = w === 6 ? day + (14 * 60 + Math.floor(r() * 15)) * MIN : day + (18 * 60 + 30 + Math.floor(r() * 40)) * MIN;
    var pauses = [];
    pauses.push(['Break', day + (10 * 60 + 45 + Math.floor(r() * 40)) * MIN, 12 + Math.floor(r() * 8)]);
    pauses.push(['Baño', day + (12 * 60 + Math.floor(r() * 50)) * MIN, 5 + Math.floor(r() * 5)]);
    if (w !== 6) {
      pauses.push(['Almuerzo', day + (12 * 60 + 30 + Math.floor(r() * 100)) * MIN, 45 + Math.floor(r() * 16)]);
      pauses.push(['Baño', day + (16 * 60 + 20 + Math.floor(r() * 50)) * MIN, 4 + Math.floor(r() * 6)]);
      if (r() < 0.2) pauses.push(['Capacitación', day + (r() < 0.5 ? 9 * 60 + 30 : 17 * 60 + 15) * MIN, 60]);
    }
    if (day === TODAY && PAUSE_TODAY[agentId]) {
      var pt = PAUSE_TODAY[agentId];
      pauses = pauses.filter(function (p) { return p[1] + p[2] * MIN < day + pt[1] * MIN - 20 * MIN || p[1] > day + pt[2] * MIN + 10 * MIN; });
      pauses.push([pt[0], day + pt[1] * MIN, pt[2] - pt[1]]);
    }
    if (day === TODAY && OFF_TODAY[agentId]) end = day + OFF_TODAY[agentId] * MIN;
    pauses.sort(function (a, b) { return a[1] - b[1]; });
    var cur = start;
    pauses.forEach(function (p) {
      var ps = Math.max(p[1], cur), pe = Math.min(p[1] + p[2] * MIN, end);
      if (pe <= ps) return;
      if (ps > cur) out.push({ state: 'En línea', start: cur, end: ps });
      out.push({ state: p[0], start: ps, end: pe }); cur = pe;
    });
    if (end > cur) out.push({ state: 'En línea', start: cur, end: end });
    return (SESS[key] = out);
  }
  function stateAt(agentId, at) {
    var ss = sessionsFor(agentId, dayOf(at));
    for (var i = 0; i < ss.length; i++) if (at >= ss[i].start && at < ss[i].end) return { state: ss[i].state, since: ss[i].start };
    var lastEnd = null; ss.forEach(function (s) { if (s.end <= at) lastEnd = s.end; });
    return { state: 'Fuera de línea', since: lastEnd || dayOf(at) };
  }

  /* ------------------------------------------------------------------ */
  /* 4. Persona, permisos y alcance                                      */
  /* ------------------------------------------------------------------ */
  var LS = { persona: 'mmproto.reportes.persona', flag: 'mmproto.reportes.flag', env: 'mmproto.reportes.env', log: 'mmproto.reportes.bitacora', verComo: 'mmproto.reportes.vercomo' };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* file:// sin storage */ } }
  function MM() { return window.MMProto || null; }
  /* Decisión 2026-12-03: con assets/permisos.js (grupo A) en modo 'personas', manda la persona global; si no, selector propio de respaldo. */
  function globalMode() { var m = MM(); return !!(m && m.mode === 'personas'); }
  function globalPersona() {
    var m = MM(); if (!globalMode()) return null;
    var gp = typeof m.persona === 'function' ? m.persona() : m.persona;
    return gp && (gp.id || gp.nombre || gp.name) ? gp : null;
  }
  var PROFILE_ALIASES = {};
  Object.keys(PROFILE_NAMES).forEach(function (k) { PROFILE_ALIASES[k.toLowerCase()] = k; PROFILE_ALIASES[plain(PROFILE_NAMES[k])] = k; });
  PROFILE_ALIASES['director'] = 'DIR'; PROFILE_ALIASES['supervisor de atencion a clientes (sac)'] = 'SS'; PROFILE_ALIASES['ejecutivo de atencion a clientes'] = 'AS';

  function realActor() {
    var gp = globalPersona();
    if (gp) {
      var rawProf = String(gp.perfil || gp.profile || gp.rol || gp.role || ''); var prof = PROFILE_ALIASES[plain(rawProf)] || rawProf;
      var teams = (gp.equipos || gp.teams || gp.grupos || (gp.grupo ? [gp.grupo] : [])).map(function (t) { return teamKey(t); });
      var nm = gp.nombre || gp.name || 'Persona';
      var ag = null; AGENTS.forEach(function (a) { if (a.name === nm) ag = a.id; });
      return { id: gp.id || nm, name: nm, profile: prof, teams: teams, agent: ag, global: true };
    }
    var id = lsGet(LS.persona, '');
    if (!PERSONA[id]) { var m = MM(); id = (m && ROLE_DEFAULT[m.role]) || 'u-ana'; }
    var p = PERSONA[id];
    return { id: p.id, name: p.name, profile: p.profile, teams: p.teams.slice(), agent: p.agent || null, global: false };
  }
  var state = { simId: lsGet(LS.verComo, '') };
  function actor() {
    var real = realActor();
    if (real.profile === 'SA' && envTest() && state.simId && PERSONA[state.simId] && state.simId !== real.id) {
      var p = PERSONA[state.simId];
      return { id: p.id, name: p.name, profile: p.profile, teams: p.teams.slice(), agent: p.agent || null, simulated: true, by: real };
    }
    return real;
  }
  function envTest() { return lsGet(LS.env, 'pruebas') === 'pruebas'; }
  function flagOn() { return lsGet(LS.flag, 'on') === 'on'; }

  function grant(perm, a) {
    a = a || actor();
    var m = MM();
    if (!a.simulated && a.global && m && typeof m.can === 'function') {
      var v = m.can(perm, {});
      if (v === true) return 'T';
      if (v === 'T' || v === 'G' || v === 'P') return v;
      if (v === false) return null;
      /* null/undefined: el modelo global no conoce PERM-50..57 → matriz local R00 §5.2 */
    }
    return (MATRIX[a.profile] || {})[perm] || null;
  }
  function teamsFor(perm, a) {
    a = a || actor();
    var g = grant(perm, a); if (!g) return [];
    if (g === 'T') return REPORT_TEAMS.slice();
    return a.teams.filter(function (t) { return REPORT_TEAMS.indexOf(t) >= 0; });
  }
  function allowedTabs(a) { return TABS.filter(function (t) { return teamsFor(t.perm, a).length > 0; }); }
  function scopeOf(tabId) { var t = tabById(tabId); return grant(t.perm); }
  function canDownload() { var a = actor(); return !!grant('PERM-56', a) && TABS.slice(1).some(function (t) { return grant(t.perm, a); }); }
  function canConversation() { return canDownload() && !!grant('PERM-57'); }
  function canSeeLog() { return ['SA', 'AP', 'DIR', 'SAm', 'SS'].indexOf(actor().profile) >= 0; }

  /* ------------------------------------------------------------------ */
  /* 5. Bitácora (REP-GEN-RF-08)                                         */
  /* ------------------------------------------------------------------ */
  var ACTION_LABELS = { descarga_detalle: 'Descargó detalle', descarga_conversacion: 'Descargó conversación', apertura_conversacion: 'Abrió conversación', reporte_denegado: 'Acceso denegado' };
  function readLog() { try { var v = JSON.parse(lsGet(LS.log, '[]')); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function logEvent(action, detail) {
    var a = actor();
    var entry = {
      modulo: 'Reportes', accion: action, fecha: new Date().toISOString(), actor: a.simulated ? a.by.name : a.name, perfil: a.simulated ? a.by.profile : a.profile,
      personaSimulada: a.simulated ? a.name + ' (' + a.profile + ')' : '', equipos: (detail && detail.teams) || teamsFor(tabById(state.tab).perm),
      pestana: tabById(state.tab).label, filtros: filterSummary(), filas: detail && detail.rows, conversacion: detail && detail.conversationId, permiso: detail && detail.permission
    };
    var m = MM(); if (m && typeof m.log === 'function') { try { m.log(entry); } catch (e) { /* noop */ } }
    var list = readLog(); list.unshift(entry); lsSet(LS.log, JSON.stringify(list.slice(0, 200)));
  }

  /* ------------------------------------------------------------------ */
  /* 6. Utilidades de formato y enmascarado (R00 §5.3)                    */
  /* ------------------------------------------------------------------ */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(x) { return Math.round(x).toLocaleString('es-MX'); }
  function pct(a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; }
  function fP(x) { return x.toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %'; }
  function f1(x) { return x.toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function fMin(x) { return x == null || isNaN(x) ? '—' : f1(x) + ' min'; }
  function fH(x) { return f1(x) + ' h'; }
  function avg(arr) { return arr.length ? arr.reduce(function (s, x) { return s + x; }, 0) / arr.length : null; }
  function maskId(v) { return v.slice(0, 2) + '••••••••' + v.slice(-2); }
  function maskEmail(v) { var i = v.indexOf('@'); return v.charAt(0) + '•••' + v.slice(i); }
  function maskPhone(v) { return '•••• ' + v.replace(/\D/g, '').slice(-4); }
  var HIDDEN_MSG = '(oculto: requiere "Descargar detalle")';
  function icon(id, cls) { return '<svg class="mm-icon' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function sn(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function countBy(arr, fn) { var m = {}; arr.forEach(function (x) { var k = fn(x); if (k == null) return; m[k] = (m[k] || 0) + 1; }); return m; }
  function topEntries(m, k) { return Object.keys(m).map(function (x) { return [x, m[x]]; }).sort(function (a, b) { return b[1] - a[1] || sn(a[0], b[0]); }).slice(0, k || 999); }

  /* ------------------------------------------------------------------ */
  /* 7. Estado de UI y URL                                               */
  /* ------------------------------------------------------------------ */
  var DEFAULT_DAYS = { ahora: 1, niveles: 14, asesores: 14, bot: 14, campanas: 30, voz: 30 };
  var FILTER_KEYS = {
    ahora: ['team', 'agent'],
    niveles: ['team', 'agent', 'businessHours', 'origin', 'originName', 'category', 'typType', 'typ', 'reassigned'],
    asesores: ['team', 'agent', 'state', 'assignable'],
    bot: ['team', 'bot', 'origin', 'endType', 'flowTyp', 'firstOption'],
    campanas: ['team', 'campaign', 'template', 'sender', 'agent'],
    voz: ['team', 'agent', 'typType']
  };
  state.tab = null; state.sub = 'resumen'; state.f = {}; state.page = 1; state.pageSize = 50; state.err = '';
  function F() { return state.f[state.tab] || (state.f[state.tab] = defaultFilters(state.tab)); }
  function defaultFilters(tab) {
    var f = {};
    if (tab !== 'ahora') { f.to = fDate(TODAY); f.from = fDate(TODAY - (DEFAULT_DAYS[tab] - 1) * DAY); }
    if (tab === 'campanas') f.view = 'campanas';
    if (tab === 'voz') f.view = 'consultas';
    return f;
  }
  function readUrl() {
    var q = new URLSearchParams(location.search);
    state.tab = q.get('tab'); state.sub = q.get('sub') === 'auditoria' ? 'auditoria' : 'resumen';
    if (state.tab && tabById(state.tab)) {
      var f = defaultFilters(state.tab);
      ['from', 'to', 'view'].concat(FILTER_KEYS[state.tab]).forEach(function (k) { if (q.get(k)) f[k] = q.get(k); });
      state.f[state.tab] = f;
    }
  }
  function writeUrl() {
    var q = new URLSearchParams(); q.set('tab', state.tab);
    if (state.sub === 'auditoria') q.set('sub', 'auditoria');
    var f = F(); Object.keys(f).forEach(function (k) { if (f[k]) q.set(k, f[k]); });
    try { history.replaceState(null, '', location.pathname + '?' + q.toString()); } catch (e) { /* file:// */ }
  }
  function range() {
    var f = F();
    if (state.tab === 'ahora') return { from: TODAY, to: TODAY };
    return { from: parseDate(f.from), to: parseDate(f.to) };
  }
  function validateRange(from, to) { /* REP-GEN-RF-13 */
    if (from == null || to == null) return 'Escribe las dos fechas en formato AAAA-MM-DD.';
    if (from > to) return 'La fecha inicial debe ser anterior o igual a la final.';
    if (to > TODAY) return 'No hay datos de fechas futuras.';
    if (from < HIST_START) return 'La historia disponible es de 180 días (desde ' + fDate(HIST_START) + ').';
    if ((to - from) / DAY + 1 > 92) return 'El rango máximo es de 92 días. Acota las fechas.';
    return '';
  }
  function filterSummary() {
    var f = F(), parts = [];
    if (state.tab !== 'ahora') parts.push(f.from + ' a ' + f.to);
    Object.keys(f).forEach(function (k) { if (k !== 'from' && k !== 'to' && f[k]) parts.push(k + '=' + (k === 'agent' ? agentName(f[k]) : f[k])); });
    return parts.join(' · ');
  }

  /* ------------------------------------------------------------------ */
  /* 8. Consultas (mismo conjunto para KPI, gráficas, tablas, auditoría)  */
  /* ------------------------------------------------------------------ */
  function cat(c, at) {
    if (!c.assignedAt) return BOT_CAT;
    if (c.assignedAt > at) return null;
    var resp = c.firstResponseAt && c.firstResponseAt <= at, closed = c.closedAt && c.closedAt <= at;
    if (resp && closed) return 'Atendido con cierre';
    if (resp) return 'Atendido sin cierre';
    if (closed) return (c.closedAt - Math.max(c.lastClientAt || 0, c.assignedAt)) >= ABANDON_MIN * MIN ? 'Abandono de cliente' : 'No atendido con cierre';
    return 'Atendido sin cierre'; /* provisional P-REP-NS-03 */
  }
  function convView(c, at) {
    var assigned = !!c.assignedAt && c.assignedAt <= at, resp = !!c.firstResponseAt && c.firstResponseAt <= at, closed = !!c.closedAt && c.closedAt <= at;
    return {
      c: c, assigned: assigned, resp: resp, closed: closed, cat: cat(c, at),
      met: assigned && resp && c.frt <= SLA[c.team], typ: closed ? c.typification : null,
      endType: c.endType === 'Asignación a asesor' ? (c.assignedAt > at ? 'En curso' : c.endType) : (c.botEndAt > at ? 'En curso' : c.endType)
    };
  }
  function scopeTeamsForTab() { return teamsFor(tabById(state.tab).perm); }
  function isP() { return scopeOf(state.tab) === 'P'; }
  function myAgent() { return actor().agent; }

  function convsInPeriod(opts) {
    opts = opts || {};
    var rg = opts.range || range(), at = opts.at || CUT, teams = scopeTeamsForTab(), f = F();
    var from = rg.from, toEnd = rg.to + DAY;
    var out = [];
    for (var i = 0; i < CONVS.length; i++) {
      var c = CONVS[i], t = c.assignedAt || c.createdAt;
      if (c.createdAt > at) continue;
      if (t < from || t >= toEnd) continue;
      if (teams.indexOf(c.team) < 0) continue;
      if (f.team && c.team !== f.team) continue;
      if (isP()) { if (c.agent !== myAgent()) continue; }
      else if (f.agent && c.agent !== f.agent && !opts.ignoreAgent) continue;
      out.push(convView(c, at));
    }
    return out;
  }
  function applyNsFilters(list) {
    var f = F();
    return list.filter(function (v) {
      var c = v.c;
      if (f.businessHours) { var bh = inBH(c.assignedAt || c.createdAt); if ((f.businessHours === 'dentro') !== bh) return false; }
      if (f.origin && c.origin !== f.origin) return false;
      if (f.originName && c.originName !== f.originName) return false;
      if (f.category && v.cat !== f.category) return false;
      if (f.typType && c.typType !== f.typType) return false;
      if (f.typ && c.typification !== f.typ) return false;
      if ((f.typType || f.typ) && !v.typ) return false;
      if (f.reassigned && ((c.chain.length > 1) !== (f.reassigned === 'si'))) return false;
      return true;
    });
  }
  function prevRange() {
    var rg = range(), len = rg.to - rg.from + DAY, from = rg.from - len, to = rg.from - DAY;
    return from < HIST_START ? null : { from: from, to: to };
  }
  function nsStats(list) {
    var asg = list.filter(function (v) { return v.assigned; });
    var resp = asg.filter(function (v) { return v.resp; });
    return {
      all: list, asg: asg, resp: resp, n: asg.length, att: pct(resp.length, asg.length), sl: pct(asg.filter(function (v) { return v.met; }).length, asg.length),
      frt: avg(resp.map(function (v) { return v.c.frt; })), reas: pct(asg.filter(function (v) { return v.c.chain.length > 1; }).length, asg.length),
      aband: pct(asg.filter(function (v) { return v.cat === 'Abandono de cliente'; }).length, asg.length),
      sales: asg.filter(function (v) { return v.c.isSale && v.typ; }).length
    };
  }
  function daysOf(rg) { var out = []; for (var d = rg.from; d <= rg.to; d += DAY) out.push(d); return out; }
  function agentsInScope() {
    var teams = scopeTeamsForTab(), f = F();
    return AGENTS.filter(function (a) { return a.teams.some(function (t) { return teams.indexOf(t) >= 0 && (!f.team || t === f.team); }); });
  }

  /* ------------------------------------------------------------------ */
  /* 9. Gráficas SVG estáticas con la paleta de prod                      */
  /* ------------------------------------------------------------------ */
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  function legend(items) { return '<div class="rp-muted" style="display:flex;flex-wrap:wrap;gap:.25rem 1rem;margin-top:.5rem">' + items.map(function (i) { return '<span><i class="rp-sw rp-c-' + i.cls + '"></i>' + esc(i.label) + '</span>'; }).join('') + '</div>'; }
  function dataTable(head, rows) {
    return '<details class="rp-data"><summary>Ver datos de la gráfica</summary><div class="mm-table-scroll"><table class="mm-table mm-table--plain-head"><thead><tr>' +
      head.map(function (h, i) { return '<th' + (i ? ' class="rp-num"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (i ? ' class="rp-num"' : '') + '>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details>';
  }
  /* Barras (agrupadas o apiladas) con línea opcional en eje derecho */
  function barChart(o) {
    var W = 640, H = 230, L = 40, R = o.line ? 40 : 10, T = 12, B = 34, iw = W - L - R, ih = H - T - B;
    var nL = o.labels.length, stacked = !!o.stacked, sers = o.series;
    var maxV = 0;
    for (var i = 0; i < nL; i++) {
      if (stacked) { var s = 0; sers.forEach(function (se) { s += se.values[i] || 0; }); maxV = Math.max(maxV, s); }
      else sers.forEach(function (se) { maxV = Math.max(maxV, se.values[i] || 0); });
    }
    var top = niceMax(maxV * 1.05), svg = '<svg class="rp-chart__svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title) + '">';
    for (var g = 0; g <= 4; g++) {
      var y = T + ih - ih * g / 4;
      svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="rp-c-grid"/>';
      svg += '<text x="' + (L - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" font-size="10" class="rp-c-text">' + n(top * g / 4) + '</text>';
      if (o.line) svg += '<text x="' + (W - R + 6) + '" y="' + (y + 3).toFixed(1) + '" font-size="10" class="rp-c-text">' + Math.round((o.line.max || 100) * g / 4) + (o.line.unit || '') + '</text>';
    }
    var slot = iw / nL, bw = Math.max(2, Math.min(28, slot * 0.7)), every = Math.ceil(nL / 14);
    for (i = 0; i < nL; i++) {
      var x0 = L + slot * i + (slot - bw) / 2;
      if (stacked) {
        var acc = 0;
        sers.forEach(function (se) {
          var v = se.values[i] || 0; if (!v) return;
          var h = ih * v / top, y1 = T + ih - ih * (acc + v) / top;
          svg += '<rect data-v x="' + x0.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" class="rp-c-' + se.cls + '"><title>' + esc(o.labels[i] + ' · ' + se.label + ': ' + n(v)) + '</title></rect>';
          acc += v;
        });
      } else {
        var sw = bw / sers.length;
        sers.forEach(function (se, k) {
          var v = se.values[i] || 0, h = ih * v / top;
          svg += '<rect data-v x="' + (x0 + sw * k).toFixed(1) + '" y="' + (T + ih - h).toFixed(1) + '" width="' + Math.max(1, sw - 1).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" class="rp-c-' + se.cls + '"><title>' + esc(o.labels[i] + ' · ' + se.label + ': ' + n(v)) + '</title></rect>';
        });
      }
      if (i % every === 0) svg += '<text x="' + (L + slot * i + slot / 2).toFixed(1) + '" y="' + (H - B + 14) + '" text-anchor="middle" font-size="10" class="rp-c-text">' + esc(o.short ? o.short[i] : o.labels[i]) + '</text>';
    }
    if (o.line) {
      var pts = [], mx = o.line.max || 100;
      o.line.values.forEach(function (v, j) { if (v == null) return; pts.push((L + slot * j + slot / 2).toFixed(1) + ',' + (T + ih - ih * Math.min(v, mx) / mx).toFixed(1)); });
      svg += '<polyline fill="none" stroke-width="2" stroke-linejoin="round" class="rp-s-' + o.line.cls + '" points="' + pts.join(' ') + '"/>';
      o.line.values.forEach(function (v, j) { if (v == null) return; svg += '<circle data-v cx="' + (L + slot * j + slot / 2).toFixed(1) + '" cy="' + (T + ih - ih * Math.min(v, mx) / mx).toFixed(1) + '" r="2.5" class="rp-c-' + o.line.cls + '"><title>' + esc(o.labels[j] + ' · ' + o.line.label + ': ' + f1(v) + (o.line.unit || '')) + '</title></circle>'; });
    }
    svg += '</svg>';
    var leg = sers.map(function (s) { return { label: s.label, cls: s.cls }; }); if (o.line) leg.push({ label: o.line.label + ' (eje derecho)', cls: o.line.cls });
    var head = ['Fecha'].concat(sers.map(function (s) { return s.label; })); if (o.line) head.push(o.line.label);
    var rows = o.labels.map(function (lb, j) { var r = [lb].concat(sers.map(function (s) { return n(s.values[j] || 0); })); if (o.line) r.push(o.line.values[j] == null ? '—' : f1(o.line.values[j]) + (o.line.unit || '')); return r; });
    return svg + legend(leg) + dataTable(head, rows);
  }
  function lineChart(o) {
    var W = 640, H = 230, L = 40, R = 10, T = 12, B = 34, iw = W - L - R, ih = H - T - B, nL = o.labels.length, maxV = 0;
    o.series.forEach(function (s) { s.values.forEach(function (v) { maxV = Math.max(maxV, v || 0); }); });
    var top = o.max || niceMax(maxV * 1.05), svg = '<svg class="rp-chart__svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title) + '">';
    for (var g = 0; g <= 4; g++) { var y = T + ih - ih * g / 4; svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="rp-c-grid"/><text x="' + (L - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" font-size="10" class="rp-c-text">' + n(top * g / 4) + (o.unit || '') + '</text>'; }
    var step = nL > 1 ? iw / (nL - 1) : 0, every = Math.ceil(nL / 12);
    o.series.forEach(function (s) {
      var pts = s.values.map(function (v, j) { return (L + step * j).toFixed(1) + ',' + (T + ih - ih * (v || 0) / top).toFixed(1); });
      svg += '<polyline fill="none" stroke-width="2" stroke-linejoin="round" class="rp-s-' + s.cls + '" points="' + pts.join(' ') + '"/>';
      s.values.forEach(function (v, j) { svg += '<circle data-v cx="' + (L + step * j).toFixed(1) + '" cy="' + (T + ih - ih * (v || 0) / top).toFixed(1) + '" r="2.5" class="rp-c-' + s.cls + '"><title>' + esc(o.labels[j] + ' · ' + s.label + ': ' + (o.fmt ? o.fmt(v) : n(v))) + '</title></circle>'; });
    });
    o.labels.forEach(function (lb, j) { if (j % every === 0 || j === nL - 1) svg += '<text x="' + (L + step * j).toFixed(1) + '" y="' + (H - B + 14) + '" text-anchor="middle" font-size="10" class="rp-c-text">' + esc(lb) + '</text>'; });
    svg += '</svg>';
    return svg + legend(o.series) + dataTable(['Periodo'].concat(o.series.map(function (s) { return s.label; })), o.labels.map(function (lb, j) { return [lb].concat(o.series.map(function (s) { return o.fmt ? o.fmt(s.values[j]) : n(s.values[j] || 0); })); }));
  }
  function donut(o) {
    var W = 310, H = 210, cx = 155, cy = 105, R1 = 93.6, R0 = 50.4, tot = o.items.reduce(function (s, i) { return s + i.value; }, 0);
    var svg = '<svg class="rp-chart__svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title) + '" style="max-height:15rem">';
    if (!tot) svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((R1 + R0) / 2) + '" fill="none" stroke-width="' + (R1 - R0) + '" class="rp-s-slate" opacity=".25"/>';
    var a0 = -Math.PI / 2;
    o.items.forEach(function (it) {
      if (!it.value) return;
      var a1 = a0 + 2 * Math.PI * it.value / tot; if (a1 - a0 >= 2 * Math.PI - 1e-6) a1 = a0 + 2 * Math.PI - 1e-4;
      var lg = a1 - a0 > Math.PI ? 1 : 0;
      var p = 'M' + (cx + R1 * Math.cos(a0)).toFixed(2) + ',' + (cy + R1 * Math.sin(a0)).toFixed(2) + ' A' + R1 + ',' + R1 + ' 0 ' + lg + ' 1 ' + (cx + R1 * Math.cos(a1)).toFixed(2) + ',' + (cy + R1 * Math.sin(a1)).toFixed(2) +
        ' L' + (cx + R0 * Math.cos(a1)).toFixed(2) + ',' + (cy + R0 * Math.sin(a1)).toFixed(2) + ' A' + R0 + ',' + R0 + ' 0 ' + lg + ' 0 ' + (cx + R0 * Math.cos(a0)).toFixed(2) + ',' + (cy + R0 * Math.sin(a0)).toFixed(2) + ' Z';
      svg += '<path data-v d="' + p + '" class="rp-c-' + it.cls + ' rp-c-border" stroke-width="2" stroke-linejoin="round"><title>' + esc(it.label + ': ' + (o.fmt ? o.fmt(it.value) : n(it.value)) + ' (' + fP(pct(it.value, tot)) + ')') + '</title></path>';
      a0 = a1;
    });
    svg += '<text x="' + cx + '" y="' + (cy + 2) + '" text-anchor="middle" font-size="20" font-weight="bold" class="rp-c-title">' + esc(o.center != null ? o.center : n(tot)) + '</text>';
    svg += '<text x="' + cx + '" y="' + (cy + 17) + '" text-anchor="middle" font-size="10" class="rp-c-text">' + esc(o.centerSub || 'Total') + '</text></svg>';
    return svg + legend(o.items) + dataTable(['Categoría', 'Valor', '%'], o.items.map(function (i) { return [i.label, o.fmt ? o.fmt(i.value) : n(i.value), fP(pct(i.value, tot))]; }));
  }
  function funnel(o) {
    var W = 640, row = 34, H = o.steps.length * row + 8, L = 150, iw = W - L - 120, first = o.steps[0] ? o.steps[0].value : 0;
    var svg = '<svg class="rp-chart__svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title) + '">';
    o.steps.forEach(function (s, i) {
      var w = first ? iw * s.value / first : 0, y = 4 + i * row, x = L + (iw - w) / 2;
      svg += '<text x="' + (L - 10) + '" y="' + (y + 19) + '" text-anchor="end" font-size="11" class="rp-c-text">' + esc(s.label) + '</text>';
      svg += '<rect data-v x="' + x.toFixed(1) + '" y="' + y + '" width="' + Math.max(2, w).toFixed(1) + '" height="' + (row - 8) + '" rx="4" class="rp-c-' + (i === 0 ? 'cta' : 'green') + '"><title>' + esc(s.label + ': ' + n(s.value)) + '</title></rect>';
      var prev = i ? o.steps[i - 1].value : null;
      svg += '<text x="' + (L + iw + 10) + '" y="' + (y + 19) + '" font-size="11" class="rp-c-title" font-weight="bold">' + n(s.value) + '</text>';
      if (prev != null) svg += '<text x="' + (L + iw + 64) + '" y="' + (y + 19) + '" font-size="10" class="rp-c-text">' + fP(pct(s.value, prev)) + '</text>';
    });
    svg += '</svg>';
    return svg + dataTable(['Paso', 'Valor', '% del paso anterior'], o.steps.map(function (s, i) { return [s.label, n(s.value), i ? fP(pct(s.value, o.steps[i - 1].value)) : '—']; }));
  }
  function hbars(o) {
    var W = 640, row = 26, H = o.items.length * row + 8, L = 210, iw = W - L - 70, max = 0;
    o.items.forEach(function (i) { max = Math.max(max, i.value); }); var top = niceMax(max);
    var svg = '<svg class="rp-chart__svg" viewBox="0 0 ' + W + ' ' + Math.max(H, 40) + '" role="img" aria-label="' + esc(o.title) + '">';
    o.items.forEach(function (it, i) {
      var y = 4 + i * row, w = iw * it.value / top;
      svg += '<text x="' + (L - 8) + '" y="' + (y + 14) + '" text-anchor="end" font-size="10.5" class="rp-c-text">' + esc(it.label) + '</text>';
      svg += '<path data-v class="rp-c-green" d="M' + L + ',' + y + ' H' + (L + Math.max(w - 4, 0)).toFixed(1) + ' Q' + (L + w).toFixed(1) + ',' + y + ' ' + (L + w).toFixed(1) + ',' + (y + 4) + ' V' + (y + 14) + ' Q' + (L + w).toFixed(1) + ',' + (y + 18) + ' ' + (L + Math.max(w - 4, 0)).toFixed(1) + ',' + (y + 18) + ' H' + L + ' Z"><title>' + esc(it.label + ': ' + n(it.value)) + '</title></path>';
      svg += '<text x="' + (L + w + 6).toFixed(1) + '" y="' + (y + 14) + '" font-size="10.5" class="rp-c-title" font-weight="bold">' + n(it.value) + '</text>';
    });
    svg += '</svg>';
    return svg + dataTable(['Motivo', 'Conversaciones'], o.items.map(function (i) { return [i.label, n(i.value)]; }));
  }
  function chartCell(title, iconId, body, opts) {
    opts = opts || {};
    return '<div class="rp-chart' + (opts.wide ? ' rp-chart--wide' : '') + '"><div class="rp-chart__head"><div><h3 class="mm-chart-card__title">' + esc(title) + '</h3>' +
      (opts.sub ? '<p class="rp-chart__sub">' + esc(opts.sub) + '</p>' : '') + '</div>' + icon(iconId) + '</div>' + body + '</div>';
  }
  function charts(cells, cols) { return '<div class="rp-charts mm-premium-panel" style="--rp-cols:' + (cols || 2) + '">' + cells.join('') + '</div>'; }

  /* ------------------------------------------------------------------ */
  /* 10. Piezas de UI (componentes de prod)                               */
  /* ------------------------------------------------------------------ */
  function kpis(items) {
    return '<div class="mm-stats mm-premium-panel" style="--rp-cols:' + items.length + '">' + items.map(function (k) {
      var tone = k.tone || '';
      return '<div class="mm-stat"><div class="mm-stat__head"><h3 class="mm-stat__label" title="' + esc(k.help || '') + '">' + esc(k.label) + '</h3>' +
        '<div class="mm-stat__icon' + (tone === 'success' ? ' mm-stat__icon--success' : tone === 'danger' ? ' mm-stat__icon--danger' : tone === 'warning' ? ' rp-stat__icon--warning' : '') + '">' + icon(k.icon || 'i-bar-chart-3') + '</div></div>' +
        '<div class="mm-stat__value-row"><span class="mm-stat__value' + (tone === 'success' ? ' mm-stat__value--success' : tone === 'danger' ? ' rp-stat__value--danger' : '') + '">' + esc(k.value) + '</span>' +
        (k.unit ? '<span class="rp-stat__unit">' + esc(k.unit) + '</span>' : '') +
        (k.pill ? '<span class="mm-stat__pct ' + (k.pillCls || 'mm-stat__pct--brand') + '">' + esc(k.pill) + '</span>' : '') + '</div>' +
        (k.foot ? '<p class="rp-stat__foot">' + k.foot + '</p>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function delta(cur, prev, unit, lowerIsBetter) {
    if (prev == null || cur == null) return '<span title="Sin datos en el periodo anterior o fuera de la historia">Sin comparación</span>';
    var d = Math.round((cur - prev) * 10) / 10, good = lowerIsBetter ? d < 0 : d > 0;
    var cls = d === 0 ? 'rp-stat__pct--neutral' : good ? 'mm-stat__pct--success' : 'mm-stat__pct--danger';
    return '<span class="mm-stat__pct ' + cls + '">' + (d > 0 ? '+' : '') + f1(d) + ' ' + unit + '</span> <span>vs. periodo anterior</span>';
  }
  function banner(kind, iconId, html) { return '<div class="mm-banner mm-banner--' + kind + '" role="note">' + icon(iconId) + '<span>' + html + '</span></div>'; }
  function table(cols, rows, opts) {
    opts = opts || {};
    var body = rows.length ? rows.map(function (r) {
      return '<tr' + (r._cls ? ' class="' + r._cls + '"' : '') + '>' + cols.map(function (c) { var v = r[c.key]; return '<td class="' + (c.num ? 'rp-num' : c.cls || '') + '">' + (c.html ? (v == null ? '' : v) : esc(v == null ? '' : v)) + '</td>'; }).join('') + '</tr>';
    }).join('') : '<tr class="rp-empty-row"><td colspan="' + cols.length + '">' + esc(opts.empty || 'Sin datos para estos filtros.') + '</td></tr>';
    return '<div class="mm-table-card"><div class="mm-table-scroll"><table class="mm-table"><thead><tr>' +
      cols.map(function (c) { return '<th scope="col"' + (c.num ? ' class="rp-num"' : '') + (c.title ? ' title="' + esc(c.title) + '"' : '') + '>' + esc(c.label) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + body + '</tbody></table></div>' + (opts.foot || '') + '</div>';
  }
  function block(title, sub, inner, right) {
    return '<section class="rp-block"><div class="rp-block__head"><div><h3 class="rp-h3">' + esc(title) + '</h3>' + (sub ? '<p class="rp-muted">' + sub + '</p>' : '') + '</div>' + (right || '') + '</div>' + inner + '</section>';
  }
  function pager(total) {
    var pages = Math.max(1, Math.ceil(total / state.pageSize)), p = Math.min(state.page, pages);
    var btn = function (lbl, to, dis, ic) { return '<button type="button" class="mm-page' + (ic ? ' mm-page--icon' : '') + (to === p && !ic ? ' is-active' : '') + '" data-page="' + to + '"' + (dis ? ' disabled' : '') + (ic ? ' aria-label="' + lbl + '"' : '') + (to === p && !ic ? ' aria-current="page"' : '') + '>' + (ic ? icon(ic) : '<span>' + lbl + '</span>') + '</button>'; };
    var nums = '', s = Math.max(1, p - 2), e = Math.min(pages, s + 4); s = Math.max(1, e - 4);
    for (var i = s; i <= e; i++) nums += btn(String(i), i, false);
    return '<div class="mm-table-foot"><p class="mm-table-foot__info">Mostrando página <strong>' + p + '</strong> de <strong>' + pages + '</strong> (' + n(total) + ' registros)</p>' +
      '<nav class="mm-pagination" aria-label="Paginación">' + btn('Primera', 1, p === 1, 'i-chevrons-left') + btn('Anterior', p - 1, p === 1, 'i-chevron-left') + nums + btn('Siguiente', p + 1, p === pages, 'i-chevron-right') + btn('Última', pages, p === pages, 'i-chevrons-right') + '</nav></div>';
  }
  function stateCell(st, mins) {
    var cls = st === 'En línea' ? 'on' : st === 'Fuera de línea' ? 'off' : 'pause';
    return '<span class="rp-state"><span class="rp-state__dot rp-state__dot--' + cls + '"></span>' + esc(st) + '</span>';
  }

  /* ---------- Barra de filtros ---------- */
  function sel(key, label, options, opts) {
    opts = opts || {};
    var f = F(), cur = f[key] || '';
    return '<select class="mm-select mm-input--xs" data-f="' + key + '" aria-label="' + esc(label) + '"' + (opts.disabled ? ' disabled' : '') + '>' +
      (opts.noAll ? '' : '<option value="">' + esc(label) + ': ' + esc(opts.all || 'Todos') + '</option>') +
      options.map(function (o) { var v = typeof o === 'string' ? o : o[0], l = typeof o === 'string' ? o : o[1]; return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(label) + ': ' + esc(l) + '</option>'; }).join('') + '</select>';
  }
  function periodChips() {
    var f = F(), rg = range(), len = Math.round((rg.to - rg.from) / DAY) + 1, isToday = rg.to === TODAY;
    var b = function (d) { var on = isToday && len === d; return '<button type="button" class="mm-period__item' + (on ? ' is-active' : '') + '" data-days="' + d + '" aria-pressed="' + on + '">' + d + ' días</button>'; };
    return '<div class="mm-period" role="group" aria-label="Periodo">' + [7, 14, 30, 90].map(b).join('') + '</div>' +
      '<span class="rp-dates" title="Fecha AAAA-MM-DD">' + icon('i-calendar', 'mm-icon--3-5') + '<input type="date" data-date="from" value="' + esc(f.from) + '" min="' + fDate(HIST_START) + '" max="' + fDate(TODAY) + '" aria-label="Desde"><span>–</span><input type="date" data-date="to" value="' + esc(f.to) + '" min="' + fDate(HIST_START) + '" max="' + fDate(TODAY) + '" aria-label="Hasta"></span>';
  }
  function teamSelect() {
    var teams = scopeTeamsForTab();
    return sel('team', 'Grupo', teams.map(function (t) { return [t, TEAM_NAMES[t]]; }), { all: teams.length > 1 ? 'Todos' : 'Todos' });
  }
  function agentSelect() {
    if (isP()) { var me = myAgent(); return '<select class="mm-select mm-input--xs" disabled aria-label="Asesor (fijo en ti)"><option>Asesor: ' + esc(agentName(me) || actor().name) + '</option></select>'; }
    return sel('agent', 'Asesor', agentsInScope().map(function (a) { return [a.id, a.name]; }));
  }
  function freshness() {
    if (state.tab === 'ahora') return '<span class="rp-fresh"><span class="rp-live" aria-hidden="true"></span>Actualizado ' + fDM(liveAt) + ' ' + fHM(liveAt) + ':' + p2(Math.floor((liveAt % MIN) / 1000)) + ' · cada 30 s</span>';
    return '<span class="rp-fresh" title="Los históricos se calculan dos veces al día: 07:00 y 14:00 (hora de la Ciudad de México)">' + icon('i-history') + 'Datos al corte de ' + fDM(CUT) + ' ' + fHM(CUT) + ' (dos cortes al día)</span>';
  }
  function filterBar(extra) {
    var t = state.tab, html = '<div class="rp-filters" role="search" aria-label="Filtros">';
    if (t !== 'ahora') html += periodChips();
    html += teamSelect();
    html += extra || '';
    html += '<span style="margin-left:auto">' + freshness() + '</span></div>';
    if (state.err) html += banner('danger', 'i-alert-circle', '<b>400 · Rango no válido.</b> ' + esc(state.err));
    return html;
  }
  function subTabs(withAudit) {
    var views = '';
    if (state.tab === 'campanas' || state.tab === 'voz') {
      var vv = state.tab === 'campanas' ? [['campanas', 'Campañas'], ['plantillas', 'Plantillas individuales']] : [['consultas', 'Consultas'], ['encuestas', 'Encuestas']];
      views = '<div class="mm-tabs" role="tablist" aria-label="Vista">' + vv.map(function (v) { var on = F().view === v[0]; return '<button type="button" role="tab" class="mm-tab mm-tab--neutral' + (on ? ' is-active' : '') + '" aria-selected="' + on + '" data-view="' + v[0] + '" style="padding:.375rem .75rem">' + v[1] + '</button>'; }).join('') + '</div>';
    }
    var subs = !withAudit ? '' : '<div class="mm-tabs" role="tablist" aria-label="Detalle">' + [['resumen', 'Resumen', 'i-pie-chart'], ['auditoria', 'Auditoría', 'i-table']].map(function (s) { var on = state.sub === s[0]; return '<button type="button" role="tab" class="mm-tab mm-tab--neutral' + (on ? ' is-active' : '') + '" aria-selected="' + on + '" data-sub="' + s[0] + '" style="padding:.375rem .75rem">' + icon(s[2]) + '<span>' + s[1] + '</span></button>'; }).join('') + '</div>';
    return (views || subs) ? '<div class="rp-tabsbar">' + views + subs + '</div>' : '';
  }
  function misNumeros() { return isP() ? banner('info', 'i-user', '<b>Mis números:</b> solo ves tus propias conversaciones, sesiones y métricas.') : ''; }

  /* ---------- Auditoría genérica ---------- */
  function auditBlock(cols, rows, opts) {
    opts = opts || {};
    var dl = canDownload() && !isP(), total = rows.length, p = Math.min(state.page, Math.max(1, Math.ceil(total / state.pageSize)));
    var pageRows = rows.slice((p - 1) * state.pageSize, p * state.pageSize);
    var why = dl ? '' : isP() ? 'Mis números: tu auditoría es solo de consulta y sale enmascarada.' : 'Requiere "Descargar detalle" (PERM-56). Tu perfil puede consultar, pero los datos sensibles salen enmascarados y no puedes descargar.';
    var bar = '<div class="rp-audit-bar"><div class="rp-filters"><span class="rp-muted"><b>' + n(total) + '</b> filas · mismos filtros del resumen · más recientes primero</span>' +
      '<select class="mm-select mm-input--xs" data-pagesize aria-label="Filas por página">' + [25, 50, 100].map(function (s) { return '<option value="' + s + '"' + (s === state.pageSize ? ' selected' : '') + '>' + s + ' por página</option>'; }).join('') + '</select></div>' +
      '<div class="rp-filters">' + (why ? '<span class="rp-why">' + esc(why) + '</span>' : '') +
      '<button type="button" class="mm-btn mm-btn--sm mm-btn--outline-primary" data-csv' + (dl ? '' : ' disabled aria-disabled="true" title="' + esc(why) + '"') + '>' + icon('i-download') + '<span>Descargar CSV</span></button></div></div>';
    state._audit = { cols: cols, rows: rows, name: opts.name || state.tab };
    return '<section class="rp-block">' + (opts.note || '') + bar + table(cols, pageRows.map(function (r) { return opts.render ? opts.render(r) : r; }), { foot: pager(total), empty: 'Sin datos para estos filtros.' }) + '</section>';
  }
  function sensitive(v, kind) {
    if (canDownload() && !isP()) return esc(v);
    var m = kind === 'id' ? maskId(v) : kind === 'email' ? maskEmail(v) : kind === 'phone' ? maskPhone(v) : HIDDEN_MSG;
    return '<span class="rp-masked" title="Enmascarado: requiere Descargar detalle (PERM-56)">' + esc(m) + '</span>';
  }
  function convLink(c) { return '<a class="rp-link" href="p-bandeja.html#' + esc(c.id) + '" title="Abrir la conversación en Moni">' + esc('/clients/messages?conversation=' + c.id) + '</a>'; }
  function verConv(c) { return canConversation() ? '<button type="button" class="mm-btn mm-btn--xs mm-btn--ghost mm-btn--rounded-lg" data-conv="' + esc(c.id) + '">' + icon('i-eye') + '<span>Ver conversación</span></button>' : ''; }
  function hasAmp() { var f = F(); return scopeTeamsForTab().indexOf('ampliaciones') >= 0 && (!f.team || f.team === 'ampliaciones'); }

  /* 27 columnas (R02 §7.1) */
  function auditCols27(extra) {
    var cols = [
      { key: 'conversation_id', label: 'ID de conversación', cls: 'mm-td-mono' }, { key: 'url', label: 'URL de la conversación', html: true },
      { key: 'channel', label: 'Canal' }, { key: 'team', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'queue', label: 'Cola', cls: 'mm-td-muted' },
      { key: 'origin', label: 'Tipo de origen' }, { key: 'origin_name', label: 'Nombre de origen', cls: 'mm-td-muted' }, { key: 'customer_name', label: 'Nombre del cliente', cls: 'mm-td-strong' },
      { key: 'customer_id_number', label: 'Número de identificación', html: true }, { key: 'customer_email', label: 'Correo', html: true }, { key: 'customer_phone', label: 'Teléfono', html: true },
      { key: 'first_message', label: 'Primer mensaje', html: true, cls: 'rp-cell-wrap' }, { key: 'created_at', label: 'Fecha de creación', cls: 'mm-td-mono' },
      { key: 'assigned_at', label: 'Fecha de asignación', cls: 'mm-td-mono' }, { key: 'business_hours', label: 'Dentro de horario laboral' }, { key: 'agent', label: 'Agente', cls: 'mm-td-muted' },
      { key: 'reassigned', label: '¿Reasignado?' }, { key: 'reassignments', label: 'Reasignaciones', num: true }, { key: 'first_response_at', label: 'Fecha de primera respuesta', cls: 'mm-td-mono' },
      { key: 'first_response_min', label: 'Tiempo de primera respuesta (min)', num: true }, { key: 'sla_met', label: 'Cumple nivel de servicio' }, { key: 'closed_at', label: 'Fecha de cierre', cls: 'mm-td-mono' },
      { key: 'handle_min', label: 'Duración de la atención (min)', num: true }, { key: 'attention_category', label: 'Categoría de atención', cls: 'mm-td-muted' },
      { key: 'typification_type', label: 'Tipo de tipificación' }, { key: 'typification', label: 'Tipificación', cls: 'mm-td-muted' }
    ];
    if (hasAmp()) cols.push({ key: 'is_sale', label: 'Es venta' });
    (extra || []).forEach(function (c) { cols.push(c); });
    if (canConversation()) cols.push({ key: '_act', label: 'Conversación', html: true });
    return cols;
  }
  function row27(v) {
    var c = v.c;
    return {
      conversation_id: c.id, url: convLink(c), channel: 'WhatsApp', team: TEAM_NAMES[c.team], queue: c.queue, origin: c.origin, origin_name: c.originName,
      customer_name: c.customer.name, customer_id_number: sensitive(c.customer.idNumber, 'id'), customer_email: sensitive(c.customer.email, 'email'),
      customer_phone: sensitive(c.customer.phone, 'phone'), first_message: sensitive(c.firstMessage, 'msg'), created_at: fDT(c.createdAt),
      assigned_at: v.assigned ? fDT(c.assignedAt) : '', business_hours: inBH(c.assignedAt || c.createdAt) ? 'Sí' : 'No', agent: v.assigned ? agentName(c.agent) : '',
      reassigned: c.chain.length > 1 ? 'Sí' : 'No', reassignments: Math.max(0, c.chain.length - 1), first_response_at: v.resp ? fDT(c.firstResponseAt) : '',
      first_response_min: v.resp ? f1(c.frt) : '', sla_met: v.assigned ? (v.met ? 'Sí' : 'No') : '', closed_at: v.closed ? fDT(c.closedAt) : '',
      handle_min: v.resp && v.closed ? n((c.closedAt - c.firstResponseAt) / MIN) : '', attention_category: v.cat || '', typification_type: v.typ ? c.typType : '',
      typification: v.typ || '', is_sale: c.team === 'ampliaciones' ? (v.c.isSale && v.typ ? 'Sí' : 'No') : '',
      survey: c.survey && c.survey.responded ? String(c.survey.score) : c.survey ? 'Sin respuesta' : '', _act: verConv(c), _conv: c
    };
  }

  /* ------------------------------------------------------------------ */
  /* 11. Pestañas                                                        */
  /* ------------------------------------------------------------------ */
  /* ---------- Ahora (R01) ---------- */
  function renderAhora() {
    var at = liveAt, teams = scopeTeamsForTab(), f = F(), P = isP(), me = myAgent();
    var today = CONVS.filter(function (c) {
      return c.createdAt >= TODAY && c.createdAt <= at && teams.indexOf(c.team) >= 0 && (!f.team || c.team === f.team) &&
        (P ? c.agent === me && c.assignedAt && c.assignedAt <= at : (!f.agent || c.agent === f.agent));
    }).map(function (c) { return convView(c, at); });
    function overdue(v) { return v.assigned && !v.closed && !v.resp && bmBetween(v.c.assignedAt, at) > SLA[v.c.team]; }
    var activas = today.filter(function (v) { return v.assigned && !v.closed; });
    var cola = today.filter(function (v) { return !v.assigned && !v.closed; });
    var cerradas = today.filter(function (v) { return v.closed; });
    var sinTip = cerradas.filter(function (v) { return v.resp && !v.c.typification; });
    var sinResp = activas.filter(overdue);
    var frts = today.filter(function (v) { return v.resp; }).map(function (v) { return v.c.frt; });
    var ags = P ? AGENTS.filter(function (a) { return a.id === me; }) : agentsInScope().filter(function (a) { return !f.agent || a.id === f.agent; });
    var online = ags.filter(function (a) { return stateAt(a.id, at).state === 'En línea'; }).length;

    var html = filterBar(agentSelect()) + misNumeros() +
      '<div class="rp-notes">' + banner('info', 'i-clock', '<b>Tiempo real:</b> se actualiza cada 30 segundos. Siempre muestra el día de hoy (' + fDate(TODAY) + ', hora de la Ciudad de México). Meta de primera respuesta: SAC 5 min, Ampliaciones 10 min (propuesta P-REP-GEN-01); fuera de horario laboral el reloj no corre.') + '</div>';
    if (P) {
      html += kpis([
        { label: 'Mis conversaciones activas', value: n(activas.length), icon: 'i-message-circle' },
        { label: 'Sin respuesta (fuera de meta)', value: n(sinResp.length), icon: 'i-alert-triangle', tone: sinResp.length ? 'danger' : '', help: 'Activas, asignadas, sin tu primera respuesta y con el reloj hábil por encima de la meta' },
        { label: 'Cerradas hoy', value: n(cerradas.length), icon: 'i-check-circle-2', tone: 'success' },
        { label: 'Mi primera respuesta promedio', value: frts.length ? f1(avg(frts)) : '—', unit: 'min hábiles', icon: 'i-timer' },
        { label: 'Cerradas sin tipificar', value: n(sinTip.length), icon: 'i-tag', tone: sinTip.length ? 'warning' : '' }
      ]);
    } else {
      html += kpis([
        { label: 'Asesores en línea', value: n(online), unit: n(ags.length) + ' en el equipo', icon: 'i-headset', tone: 'success' },
        { label: 'Nuevas hoy', value: n(today.length), icon: 'i-inbox', help: 'Creadas hoy en tu alcance. Nuevas = Activas + En cola + Cerradas' },
        { label: 'Activas', value: n(activas.length), icon: 'i-message-circle', help: 'Asignadas y no cerradas' },
        { label: 'Sin respuesta (fuera de meta)', value: n(sinResp.length), icon: 'i-alert-triangle', tone: sinResp.length ? 'danger' : '', help: 'Activas sin primera respuesta del asesor y con reloj hábil > meta del equipo' }
      ]) + kpis([
        { label: 'En cola sin asignar', value: n(cola.length), icon: 'i-hourglass', tone: cola.length ? 'warning' : '' },
        { label: 'Cerradas sin tipificar', value: n(sinTip.length), icon: 'i-tag', tone: sinTip.length ? 'warning' : '', help: 'Cerradas hoy con respuesta de asesor y sin tipificación. No cuentan las del bot' },
        { label: 'Cerradas hoy', value: n(cerradas.length), icon: 'i-check-circle-2', tone: 'success' },
        { label: 'Primera respuesta promedio hoy', value: frts.length ? f1(avg(frts)) : '—', unit: 'min hábiles', icon: 'i-timer' }
      ]);
    }
    /* Serie cada 30 min + dona de tipificaciones */
    var slots = [{ label: 'Antes de 07:00', s: TODAY, e: TODAY + 7 * HOUR }];
    for (var t = TODAY + 7 * HOUR; t <= at; t += 30 * MIN) slots.push({ label: fHM(t), s: t, e: t + 30 * MIN });
    var nNew = slots.map(function (s) { return today.filter(function (v) { return v.c.createdAt >= s.s && v.c.createdAt < s.e; }).length; });
    var nClosed = slots.map(function (s) { return today.filter(function (v) { return v.closed && v.c.closedAt >= s.s && v.c.closedAt < s.e; }).length; });
    var nTip = slots.map(function (s) { return today.filter(function (v) { return v.closed && v.c.typification && v.c.closedAt >= s.s && v.c.closedAt < s.e; }).length; });
    var tipCount = countBy(cerradas, function (v) { return v.c.typification || (v.resp ? 'Sin tipificar' : null); });
    var palette = ['green', 'sky', 'indigo', 'amber', 'cta', 'slate', 'red', 'sky'];
    var donItems = topEntries(tipCount, 8).map(function (e, i) { return { label: e[0], value: e[1], cls: e[0] === 'Sin tipificar' ? 'red' : palette[i] }; });
    html += charts([
      chartCell('Hoy cada 30 minutos', 'i-activity', barChart({ title: 'Hoy cada 30 minutos', labels: slots.map(function (s) { return s.label; }), series: [{ label: 'Nuevas', cls: 'sky', values: nNew }, { label: 'Cerradas', cls: 'green', values: nClosed }, { label: 'Tipificadas', cls: 'indigo', values: nTip }] }), { sub: 'Desde las 07:00 hasta el intervalo en curso' }),
      chartCell('Tipificaciones de hoy', 'i-pie-chart', donut({ title: 'Tipificaciones de hoy', items: donItems, centerSub: 'tipificaciones' }), { sub: 'Las 8 más frecuentes de las cerradas hoy' })
    ], 2);
    /* Bandeja por asesor */
    var rowsAg = ags.map(function (a) {
      var st = stateAt(a.id, at), mine = today.filter(function (v) { return v.c.agent === a.id && v.assigned; });
      var fr = mine.filter(function (v) { return v.resp; }).map(function (v) { return v.c.frt; });
      return {
        name: a.name, st: stateCell(st.state), mins: n((at - st.since) / MIN), teams: a.teams.filter(function (t) { return teams.indexOf(t) >= 0; }).map(function (t) { return TEAM_NAMES[t]; }).join(', '),
        asg: n(mine.length), act: n(mine.filter(function (v) { return !v.closed; }).length), sr: n(mine.filter(overdue).length),
        st2: n(mine.filter(function (v) { return v.closed && v.resp && !v.c.typification; }).length), cl: n(mine.filter(function (v) { return v.closed; }).length), fr: fr.length ? f1(avg(fr)) : '—'
      };
    });
    var colsAg = [{ key: 'name', label: 'Asesor', cls: 'mm-td-strong' }, { key: 'st', label: 'Estado actual', html: true }, { key: 'mins', label: 'Min en el estado', num: true }, { key: 'teams', label: 'Equipos', cls: 'mm-td-muted' },
      { key: 'asg', label: 'Asignadas hoy', num: true }, { key: 'act', label: 'Activas', num: true }, { key: 'sr', label: 'Sin respuesta', num: true }, { key: 'st2', label: 'Sin tipificar', num: true }, { key: 'cl', label: 'Cerradas', num: true }, { key: 'fr', label: '1.ª respuesta prom. (min)', num: true }];
    html += block(P ? 'Mi bandeja' : 'Bandeja por asesor', P ? '' : 'Todos los asesores de tu alcance, aunque no tengan conversaciones. Estados con motivo (catálogo de Atom por confirmar).', table(colsAg, rowsAg));
    if (!P) {
      var queues = []; if (teams.indexOf('ampliaciones') >= 0 && (!f.team || f.team === 'ampliaciones')) queues.push('Ampliaciones');
      if (teams.indexOf('sac') >= 0 && (!f.team || f.team === 'sac')) queues.push('Bienvenidas SAC', 'Atención');
      var rowsQ = queues.map(function (q) {
        var qv = today.filter(function (v) { return v.c.queue === q; }), asgToday = qv.filter(function (v) { return v.assigned; });
        return { q: q, cola: n(qv.filter(function (v) { return !v.assigned && !v.closed; }).length), act: n(qv.filter(function (v) { return v.assigned && !v.closed; }).length), sr: n(qv.filter(overdue).length), cl: n(qv.filter(function (v) { return v.closed; }).length), ns: asgToday.length ? fP(pct(asgToday.filter(function (v) { return v.met; }).length, asgToday.length)) : '—' };
      });
      var paused = activas.filter(function (v) { return stateAt(v.c.agent, at).state !== 'En línea'; }).map(function (v) {
        var st = stateAt(v.c.agent, at), since = Math.max(v.c.lastClientAt || 0, v.c.assignedAt);
        return { id: v.c.id, q: v.c.queue, ag: agentName(v.c.agent), st: stateCell(st.state), min: (at - since) / MIN };
      }).sort(function (a, b) { return b.min - a.min; }).map(function (r) { r.minT = n(r.min); return r; });
      html += '<div class="rp-grid2">' +
        block('Bandeja por cola', 'Nivel de servicio de hoy = asignadas hoy que cumplen la meta / asignadas hoy.', table([{ key: 'q', label: 'Cola', cls: 'mm-td-strong' }, { key: 'cola', label: 'En cola', num: true }, { key: 'act', label: 'Activas', num: true }, { key: 'sr', label: 'Sin respuesta', num: true }, { key: 'cl', label: 'Cerradas hoy', num: true }, { key: 'ns', label: 'Nivel de servicio', num: true }], rowsQ)) +
        block('Conversaciones con asesor en pausa o fuera de línea', paused.length ? 'Reasígnalas desde la bandeja del equipo si la pausa se alarga.' : '',
          table([{ key: 'id', label: 'Conversación', cls: 'mm-td-mono' }, { key: 'q', label: 'Cola', cls: 'mm-td-muted' }, { key: 'ag', label: 'Asesor', cls: 'mm-td-strong' }, { key: 'st', label: 'Estado del asesor', html: true }, { key: 'minT', label: 'Min sin atención', num: true }], paused, { empty: 'Ninguna conversación activa está con un asesor fuera de línea.' }),
          paused.length ? '<a class="mm-btn mm-btn--xs mm-btn--soft-primary" href="p-bandeja-c.html">' + '<span>Ir a la bandeja</span>' + icon('i-arrow-right') + '</a>' : '') + '</div>';
    }
    return html;
  }

  /* ---------- Niveles de servicio (R02) ---------- */
  function renderNiveles() {
    var P = isP(), all = applyNsFilters(convsInPeriod()), st = nsStats(all), pr = prevRange();
    var prev = pr ? nsStats(applyNsFilters(convsInPeriod({ range: pr }))) : null; if (prev && !prev.n) prev = null;
    var teamsVis = scopeTeamsForTab(), allP = convsInPeriod();
    var typTypes = Object.keys(countBy(allP, function (v) { return v.typ ? v.c.typType : null; })).sort();
    var typs = Object.keys(countBy(allP, function (v) { return v.typ && (!F().typType || v.c.typType === F().typType) ? v.c.typification : null; })).sort();
    var origins = Object.keys(countBy(allP, function (v) { return v.c.originName; })).sort();
    var extra = agentSelect() + sel('businessHours', 'Horario laboral', [['dentro', 'Dentro'], ['fuera', 'Fuera']]) + sel('origin', 'Tipo de origen', [['Inbound', 'Inbound (escribe el cliente)'], ['Outbound', 'Outbound (campaña o plantilla)']]) +
      sel('originName', 'Nombre de origen', origins) + sel('category', 'Categoría de atención', CATS) + sel('typType', 'Tipo de tipificación', typTypes) + sel('typ', 'Tipificación', typs) + sel('reassigned', '¿Reasignado?', [['si', 'Sí'], ['no', 'No']]);
    var html = filterBar(extra) + subTabs(true) + misNumeros() +
      '<div class="rp-notes">' + banner('warning', 'i-info', '<b>Reglas en propuesta:</b> meta de primera respuesta SAC 5 min y Ampliaciones 10 min (P-REP-GEN-01); horario laboral L-V 9:00-19:00 y S 9:00-14:00 (hora de la Ciudad de México); abandono de cliente = 30 min sin actividad antes del cierre (P-REP-NS-02). Configurables, no en código.') +
      ((F().typType || F().typ) ? banner('info', 'i-filter', '<b>Nivel de servicio por tipificación:</b> con este filtro se excluyen las conversaciones sin tipificar.') : '') + '</div>';
    if (state.sub === 'auditoria') {
      var rows = all.map(row27);
      return html + auditBlock(auditCols27(), rows, { note: banner('info', 'i-shield-check', 'Una fila por conversación del periodo y filtros (incluye las resueltas en el bot). ' + (hasAmp() ? '27 columnas.' : '26 columnas: "Es venta" solo existe con Ampliaciones en el alcance.') + ' Identificación, correo, teléfono y primer mensaje salen enmascarados desde el servidor sin PERM-56.') });
    }
    html += kpis([
      { label: P ? 'Mis conversaciones asignadas' : 'Conversaciones asignadas', value: n(st.n), icon: 'i-messages-square', foot: delta(st.n, prev && prev.n, 'conv.') },
      { label: '% atendidas por asesor', value: fP(st.att), icon: 'i-user-check', foot: delta(st.att, prev && prev.att, 'pts') },
      { label: 'Nivel de servicio', value: fP(st.sl), icon: 'i-target', tone: st.sl >= 80 ? 'success' : 'danger', help: 'Asignadas con primera respuesta ≤ meta del equipo / todas las asignadas', foot: delta(st.sl, prev && prev.sl, 'pts') },
      { label: 'Tiempo de primera respuesta', value: st.frt == null ? '—' : f1(st.frt), unit: 'min hábiles', icon: 'i-timer', help: 'Promedio en minutos hábiles; reasignar no reinicia el reloj', foot: delta(st.frt, prev && prev.frt, 'min', true) }
    ]);
    html += '<div class="mm-strip"><span><span class="rp-state__dot" style="display:inline-block;margin-right:.375rem"></span>Reasignadas: <strong class="mm-mono">' + fP(st.reas) + '</strong></span>' +
      '<span><span class="rp-state__dot rp-state__dot--off" style="display:inline-block;margin-right:.375rem"></span>Abandono de cliente: <strong class="mm-mono">' + fP(st.aband) + '</strong></span>' +
      (hasAmp() ? '<span><span class="rp-state__dot rp-state__dot--on" style="display:inline-block;margin-right:.375rem"></span>Ventas (Ampliaciones): <strong class="mm-mono">' + n(st.sales) + '</strong></span>' : '') +
      '<span class="rp-muted">Comparación: periodo de igual duración inmediatamente anterior, mismos filtros.</span></div>';
    var rg = range(), days = daysOf(rg);
    var perDay = days.map(function (d) { return st.asg.filter(function (v) { return dayOf(v.c.assignedAt) === d; }); });
    var series = [{ label: 'Asignadas', cls: 'sky', values: perDay.map(function (l) { return l.length; }) }];
    if (hasAmp()) series.push({ label: 'Ventas', cls: 'green', values: perDay.map(function (l) { return l.filter(function (v) { return v.c.isSale && v.typ; }).length; }) });
    var catItems = CATS.map(function (c, i) { return { label: c, value: st.asg.filter(function (v) { return v.cat === c; }).length, cls: ['green', 'sky', 'red', 'slate'][i] }; });
    var hours = []; for (var h = 0; h < 24; h++) hours.push(h);
    var perHour = hours.map(function (hh) { return st.asg.filter(function (v) { return new Date(v.c.assignedAt).getUTCHours() === hh; }); });
    html += charts([
      chartCell('Conversaciones y nivel de servicio por día', 'i-bar-chart-3', barChart({ title: 'Conversaciones y nivel de servicio por día', labels: days.map(fDate), short: days.map(fDM), series: series, line: { label: 'Nivel de servicio', cls: 'amber', unit: '%', max: 100, values: perDay.map(function (l) { return l.length ? pct(l.filter(function (v) { return v.met; }).length, l.length) : null; }) } }), { wide: true }),
      chartCell('Categorías de atención', 'i-pie-chart', donut({ title: 'Categorías de atención', items: catItems, centerSub: 'asignadas' }), { sub: 'Suma = conversaciones asignadas' }),
      chartCell('Conversaciones y nivel de servicio por hora', 'i-clock', barChart({ title: 'Por hora', labels: hours.map(function (x) { return p2(x) + ':00'; }), series: [{ label: 'Asignadas', cls: 'sky', values: perHour.map(function (l) { return l.length; }) }], line: { label: 'Nivel de servicio', cls: 'amber', unit: '%', max: 100, values: perHour.map(function (l) { return l.length ? pct(l.filter(function (v) { return v.met; }).length, l.length) : null; }) } }), { wide: true, sub: 'Por hora de asignación, 00:00 a 23:00' })
    ], 3);
    /* Grupos y asesores */
    function rowFor(name, list, isGroup) {
      var s = nsStats(list);
      var r = { name: name, n: n(s.n), att: fP(s.att), sl: fP(s.sl), frt: s.frt == null ? '—' : f1(s.frt), reas: fP(s.reas), ab: fP(s.aband), sales: hasAmp() ? n(s.sales) : '' };
      if (isGroup) r._cls = 'rp-row-group';
      return r;
    }
    var rowsGA = [];
    if (P) rowsGA.push(rowFor(actor().name, all));
    else teamsVis.filter(function (t) { return !F().team || t === F().team; }).forEach(function (t) {
      var tl = all.filter(function (v) { return v.c.team === t; }); rowsGA.push(rowFor('Grupo · ' + TEAM_NAMES[t], tl, true));
      AGENTS.forEach(function (a) { var al = tl.filter(function (v) { return v.c.agent === a.id && v.assigned; }); if (al.length) rowsGA.push(rowFor(a.name, al)); });
    });
    var colsGA = [{ key: 'name', label: P ? 'Mis números' : 'Grupo / asesor', cls: 'mm-td-strong' }, { key: 'n', label: 'Asignadas', num: true }, { key: 'att', label: '% atendidas', num: true }, { key: 'sl', label: 'Nivel de servicio', num: true }, { key: 'frt', label: '1.ª respuesta prom. (min)', num: true }, { key: 'reas', label: '% reasignadas', num: true }, { key: 'ab', label: '% abandono', num: true }];
    if (hasAmp()) colsGA.push({ key: 'sales', label: 'Ventas', num: true });
    html += block(P ? 'Mis números' : 'Grupos y asesores', P ? '' : 'Asesores sin asignadas en el periodo se omiten.', table(colsGA, rowsGA));
    var bands = [['Menos de 1 min', 0, 1], ['1 a 5 min', 1, 5], ['5 a 10 min', 5, 10], ['10 a 30 min', 10, 30], ['30 a 60 min', 30, 60], ['Más de 60 min', 60, 1e9]];
    var rowsB = bands.map(function (b) { var k = st.resp.filter(function (v) { return v.c.frt >= b[1] && v.c.frt < b[2]; }).length; return { b: b[0], k: n(k), p: fP(pct(k, st.resp.length)) }; });
    var tramos = block('Tiempos de primera respuesta', 'Suma de tramos = atendidas (' + n(st.resp.length) + ').', table([{ key: 'b', label: 'Tramo', cls: 'mm-td-strong' }, { key: 'k', label: 'Conversaciones', num: true }, { key: 'p', label: '%', num: true }], rowsB));
    if (P) html += tramos;
    else {
      var pairs = {}; st.asg.forEach(function (v) { for (var i = 1; i < v.c.chain.length; i++) { var k = agentName(v.c.chain[i - 1]) + ' → ' + agentName(v.c.chain[i]); pairs[k] = (pairs[k] || 0) + 1; } });
      var rowsR = topEntries(pairs, 10).map(function (e) { return { p: e[0], k: n(e[1]) }; });
      html += '<div class="rp-grid2">' + tramos + block('Reasignaciones más frecuentes', 'De → a, las 10 más frecuentes.', table([{ key: 'p', label: 'De → a', cls: 'mm-td-strong' }, { key: 'k', label: 'Veces', num: true }], rowsR)) + '</div>';
    }
    return html;
  }

  /* ---------- Asesores (R03) ---------- */
  function renderAsesores() {
    var P = isP(), rg = range(), f = F(), teams = scopeTeamsForTab();
    var ags = P ? AGENTS.filter(function (a) { return a.id === myAgent(); }) : agentsInScope().filter(function (a) { return !f.agent || a.id === f.agent; });
    var tramos = [];
    ags.forEach(function (a) {
      for (var d = rg.from; d <= rg.to; d += DAY) sessionsFor(a.id, d).forEach(function (s) {
        var end = Math.min(s.end, d === TODAY ? CUT : s.end); if (end <= s.start) return;
        tramos.push({ agent: a, day: d, state: s.state, start: s.start, end: end, min: (end - s.start) / MIN });
      });
    });
    var full = tramos;
    var shown = tramos.filter(function (t) { return (!f.state || t.state === f.state) && (!f.assignable || (!!ASSIGNABLE[t.state]) === (f.assignable === 'si')); });
    var extra = agentSelect() + sel('state', 'Estado', STATES) + sel('assignable', '¿Asignable?', [['si', 'Sí'], ['no', 'No']]);
    var html = filterBar(extra) + subTabs(true) + misNumeros() + '<div class="rp-notes">' +
      banner('warning', 'i-info', 'Catálogo de pausas tomado de Atom (Almuerzo, Baño, Capacitación, Break), por confirmar (P-REP-ASE-01). Solo "En línea" es asignable. Fuera de línea no cuenta como turno.') + '</div>';
    if (state.sub === 'auditoria') {
      var rows = shown.slice().sort(function (a, b) { return b.start - a.start; }).map(function (t) { return { d: fDate(t.day), a: t.agent.name, s: stateCell(t.state), i: fHM(t.start), e: fHM(t.end), m: n(t.min), as: ASSIGNABLE[t.state] ? 'Sí' : 'No' }; });
      return html + auditBlock([{ key: 'd', label: 'Fecha', cls: 'mm-td-mono' }, { key: 'a', label: 'Asesor', cls: 'mm-td-strong' }, { key: 's', label: 'Estado', html: true }, { key: 'i', label: 'Inicio', cls: 'mm-td-mono' }, { key: 'e', label: 'Fin', cls: 'mm-td-mono' }, { key: 'm', label: 'Minutos', num: true }, { key: 'as', label: '¿Asignable?' }], rows,
        { name: 'asesores', note: banner('info', 'i-shield-check', 'Auditoría de sesiones: una fila por tramo de estado. No contiene datos de clientes, por eso no se enmascara. Las sesiones son datos personales del colaborador: un asesor nunca ve los tramos de otro.') });
    }
    var agentDays = {}; full.forEach(function (t) { agentDays[t.agent.id + '|' + t.day] = 1; });
    var nAD = Object.keys(agentDays).length;
    var hOn = full.filter(function (t) { return t.state === 'En línea'; }).reduce(function (s, t) { return s + t.min; }, 0) / 60;
    var hPause = full.filter(function (t) { return t.state !== 'En línea'; }).reduce(function (s, t) { return s + t.min; }, 0) / 60;
    var withAct = {}; full.forEach(function (t) { withAct[t.agent.id] = 1; });
    html += kpis([
      P ? { label: 'Días con actividad', value: n(nAD), icon: 'i-calendar-check' } : { label: 'Asesores con actividad', value: n(Object.keys(withAct).length), icon: 'i-users' },
      { label: 'En línea por día (prom.)', value: nAD ? f1(hOn / nAD) : '—', unit: 'horas', icon: 'i-activity', tone: 'success' },
      { label: 'En pausa por día (prom.)', value: nAD ? f1(hPause / nAD) : '—', unit: 'horas', icon: 'i-pause', tone: 'warning' },
      { label: '% del turno asignable', value: fP(pct(hOn, hOn + hPause)), icon: 'i-user-check', help: 'Horas en estados asignables / (en línea + pausa). Sobre el turno completo aunque filtres por estado' }
    ]);
    var byState = TURN_STATES.map(function (s) { return { label: s, cls: STATE_CLS[s], value: Math.round(shown.filter(function (t) { return t.state === s; }).reduce(function (a, t) { return a + t.min; }, 0) / 6) / 10 }; });
    var days = daysOf(rg);
    var stacked = TURN_STATES.map(function (s) { return { label: s, cls: STATE_CLS[s], values: days.map(function (d) { return Math.round(shown.filter(function (t) { return t.day === d && t.state === s; }).reduce(function (a, t) { return a + t.min; }, 0) / 60); }) }; });
    html += charts([
      chartCell('Horas por estado', 'i-pie-chart', donut({ title: 'Horas por estado', items: byState, center: f1(byState.reduce(function (a, b) { return a + b.value; }, 0)), centerSub: 'horas de turno', fmt: fH })),
      chartCell('Distribución diaria por estado (horas)', 'i-bar-chart-3', barChart({ title: 'Distribución diaria por estado', labels: days.map(fDate), short: days.map(fDM), series: stacked, stacked: true }), { wide: true })
    ], 3);
    var rowsA = ags.map(function (a) {
      var mine = shown.filter(function (t) { return t.agent.id === a.id; }), mineFull = full.filter(function (t) { return t.agent.id === a.id; });
      var ds = {}; mineFull.forEach(function (t) { ds[t.day] = Math.min(ds[t.day] || Infinity, t.start - t.day); });
      var nd = Object.keys(ds).length; if (!nd) return null;
      var firstAvg = Object.keys(ds).reduce(function (s, k) { return s + ds[k]; }, 0) / nd;
      var sum = function (st) { return mine.filter(function (t) { return t.state === st; }).reduce(function (s, t) { return s + t.min; }, 0) / 60; };
      var on = mineFull.filter(function (t) { return t.state === 'En línea'; }).reduce(function (s, t) { return s + t.min; }, 0) / 60, pa = mineFull.filter(function (t) { return t.state !== 'En línea'; }).reduce(function (s, t) { return s + t.min; }, 0) / 60;
      return { a: a.name, t: a.teams.filter(function (x) { return teams.indexOf(x) >= 0; }).map(function (x) { return TEAM_NAMES[x]; }).join(', '), d: n(nd), fc: fHM(TODAY + firstAvg), on: f1(sum('En línea') / nd), pa: f1((sum('Almuerzo') + sum('Baño') + sum('Capacitación') + sum('Break')) / nd), al: f1(sum('Almuerzo')), ba: f1(sum('Baño')), ca: f1(sum('Capacitación')), br: f1(sum('Break')), as: fP(pct(on, on + pa)) };
    }).filter(Boolean);
    html += block(P ? 'Mis conexiones y pausas' : 'Actividad por asesor', 'Primera conexión: promedio de la hora del primer tramo de cada día (hora de la Ciudad de México). Solo asesores con al menos un día de actividad.',
      table([{ key: 'a', label: 'Asesor', cls: 'mm-td-strong' }, { key: 't', label: 'Equipos', cls: 'mm-td-muted' }, { key: 'd', label: 'Días', num: true }, { key: 'fc', label: 'Primera conexión prom.', num: true }, { key: 'on', label: 'En línea/día (h)', num: true }, { key: 'pa', label: 'Pausa/día (h)', num: true }, { key: 'al', label: 'Almuerzo (h)', num: true }, { key: 'ba', label: 'Baño (h)', num: true }, { key: 'ca', label: 'Capacitación (h)', num: true }, { key: 'br', label: 'Break (h)', num: true }, { key: 'as', label: '% asignable', num: true }], rowsA));
    return html;
  }

  /* ---------- Bot y autogestión (R04) ---------- */
  function renderBot() {
    var f = F(), all = convsInPeriod({ ignoreAgent: true }).filter(function (v) {
      var c = v.c;
      if (f.bot && c.bot !== f.bot) return false;
      if (f.origin && c.origin !== f.origin) return false;
      if (f.endType && v.endType !== f.endType) return false;
      if (f.flowTyp && c.steps.indexOf(f.flowTyp) < 0) return false;
      if (f.firstOption && c.firstOption !== f.firstOption) return false;
      return true;
    });
    var teams = scopeTeamsForTab(), base = convsInPeriod({ ignoreAgent: true });
    var bots = Object.keys(BOTS).filter(function (b) { return teams.indexOf(BOTS[b]) >= 0 && (!f.team || BOTS[b] === f.team); });
    var stepsAll = Object.keys(countBy([].concat.apply([], base.map(function (v) { return v.c.steps; })), function (s) { return s; })).sort();
    var opts1 = Object.keys(countBy(base, function (v) { return v.c.firstOption; })).sort();
    var extra = sel('bot', 'Bot', bots) + sel('origin', 'Tipo de origen', ['Inbound', 'Outbound']) + sel('endType', 'Tipo de fin de flujo', ['Fin de flujo', 'Asignación a asesor', 'Abandono', 'En curso']) + sel('flowTyp', 'Tipificación de flujo', stepsAll) + sel('firstOption', 'Primera opción', opts1);
    var html = filterBar(extra) + subTabs(true) + '<div class="rp-notes">' + banner('info', 'i-bot', 'El bot atiende 24/7: se cuentan también las conversaciones fuera de horario y en domingo. <b>Autogestión</b> = el flujo termina en "Fin de flujo" sin asignación a asesor. "Tipificación de flujo" coincide con cualquier paso del recorrido, no solo el final.') + '</div>';
    if (state.sub === 'auditoria') {
      var rows = all.map(function (v) { var c = v.c; return { id: c.id, d: fDT(c.createdAt), b: c.bot, g: TEAM_NAMES[c.team], o: c.origin, ph: sensitive(c.customer.phone, 'phone'), st: c.steps.join(' › '), e: v.endType, a: v.assigned ? agentName(c.agent) : '', t: v.typ || '' }; });
      return html + auditBlock([{ key: 'id', label: 'ID', cls: 'mm-td-mono' }, { key: 'd', label: 'Fecha', cls: 'mm-td-mono' }, { key: 'b', label: 'Bot', cls: 'mm-td-strong' }, { key: 'g', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'o', label: 'Tipo de origen' }, { key: 'ph', label: 'Teléfono', html: true }, { key: 'st', label: 'Pasos y tipificaciones del bot', cls: 'rp-cell-wrap' }, { key: 'e', label: 'Tipo de fin de flujo' }, { key: 'a', label: 'Asesor asignado', cls: 'mm-td-muted' }, { key: 't', label: 'Tipificación final', cls: 'mm-td-muted' }], rows,
        { name: 'bot', note: banner('info', 'i-shield-check', 'El teléfono es el único dato del cliente y se enmascara sin PERM-56. Los pasos son etiquetas del flujo, nunca texto libre del cliente.') });
    }
    var N = all.length, toAg = all.filter(function (v) { return v.c.endType === 'Asignación a asesor'; }), self = all.filter(function (v) { return v.endType === 'Fin de flujo'; }), ab = all.filter(function (v) { return v.endType === 'Abandono'; });
    var sales = toAg.filter(function (v) { return v.c.isSale && v.typ; }).length;
    var activeBots = Object.keys(countBy(all, function (v) { return v.c.bot; })).length;
    var ks = [
      { label: 'Bots activos', value: n(activeBots), icon: 'i-bot' },
      { label: 'Conversaciones iniciadas', value: n(N), icon: 'i-messages-square' },
      { label: '% pasaron a asesor', value: fP(pct(toAg.length, N)), icon: 'i-user-plus', help: n(toAg.length) + ' conversaciones' , foot: n(toAg.length) + ' conversaciones' },
      { label: '% resueltas sin asesor', value: fP(pct(self.length, N)), icon: 'i-sparkles', tone: 'success', help: 'Autogestión', foot: n(self.length) + ' en autogestión' },
      { label: '% abandono en el bot', value: fP(pct(ab.length, N)), icon: 'i-user-x', tone: 'danger', foot: n(ab.length) + ' conversaciones' }
    ];
    if (hasAmp()) ks.push({ label: 'Ventas después del bot', value: n(sales), icon: 'i-badge-check', tone: 'success', help: 'Solo Ampliaciones' });
    html += kpis(ks);
    var rg = range(), days = daysOf(rg), bcls = ['sky', 'green', 'indigo', 'amber', 'slate'];
    var usedBots = bots.filter(function (b) { return all.some(function (v) { return v.c.bot === b; }); });
    var endItems = [['Fin de flujo', 'green'], ['Asignación a asesor', 'sky'], ['Abandono', 'red'], ['En curso', 'slate']].map(function (e) { return { label: e[0] + (e[0] === 'Fin de flujo' ? ' (autogestión)' : ''), cls: e[1], value: all.filter(function (v) { return v.endType === e[0]; }).length }; }).filter(function (i) { return i.value || i.label.indexOf('En curso') < 0; });
    html += charts([
      chartCell('Conversaciones iniciadas por día y bot', 'i-bar-chart-3', barChart({ title: 'Iniciadas por día y bot', labels: days.map(fDate), short: days.map(fDM), stacked: true, series: usedBots.map(function (b, i) { return { label: b, cls: bcls[i % 5], values: days.map(function (d) { return all.filter(function (v) { return v.c.bot === b && dayOf(v.c.createdAt) === d; }).length; }) }; }) }), { wide: true }),
      chartCell('Tipos de fin de flujo', 'i-pie-chart', donut({ title: 'Tipos de fin de flujo', items: endItems, centerSub: 'iniciadas' }), { sub: 'Suma = conversaciones iniciadas' }),
      chartCell('% de autogestión por día', 'i-trending-up', lineChart({ title: '% de autogestión por día', labels: days.map(fDM), max: 100, unit: '%', fmt: function (v) { return fP(v || 0); }, series: [{ label: '% autogestión', cls: 'green', values: days.map(function (d) { var l = all.filter(function (v) { return dayOf(v.c.createdAt) === d; }); return pct(l.filter(function (v) { return v.endType === 'Fin de flujo'; }).length, l.length); }) }] }), { wide: true })
    ], 3);
    var rowsB = usedBots.map(function (b) {
      var l = all.filter(function (v) { return v.c.bot === b; }), k = l.length, amp = BOTS[b] === 'ampliaciones', s = l.filter(function (v) { return v.c.isSale && v.typ; }).length;
      return { b: b, g: TEAM_NAMES[BOTS[b]], i: n(k), a: fP(pct(l.filter(function (v) { return v.c.endType === 'Asignación a asesor'; }).length, k)), ab: fP(pct(l.filter(function (v) { return v.endType === 'Abandono'; }).length, k)), ff: fP(pct(l.filter(function (v) { return v.endType === 'Fin de flujo'; }).length, k)), s: amp ? n(s) : '', tv: amp ? fP(pct(s, k)) : '' };
    });
    var colsB = [{ key: 'b', label: 'Bot', cls: 'mm-td-strong' }, { key: 'g', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'i', label: 'Iniciadas', num: true }, { key: 'a', label: '% asignación', num: true }, { key: 'ab', label: '% abandono', num: true }, { key: 'ff', label: '% fin de flujo', num: true }];
    if (hasAmp()) colsB.push({ key: 's', label: 'Ventas', num: true }, { key: 'tv', label: 'Tasa de venta', num: true });
    html += block('Rendimiento por bot', 'La suma de Iniciadas por bot es igual al KPI.', table(colsB, rowsB));
    var stepCount = {}, stepConv = {}, botTot = countBy(all, function (v) { return v.c.bot; });
    all.forEach(function (v) { var seen = {}; v.c.steps.forEach(function (s) { var k = v.c.bot + '|' + s; stepCount[k] = (stepCount[k] || 0) + 1; if (!seen[k]) { stepConv[k] = (stepConv[k] || 0) + 1; seen[k] = 1; } }); });
    var rowsS = topEntries(stepCount, 25).map(function (e) { var p = e[0].split('|'); return { b: p[0], s: p[1], v: n(e[1]), c: n(stepConv[e[0]]), p: fP(pct(stepConv[e[0]], botTot[p[0]])) }; });
    var selfM = countBy(self, function (v) { return v.c.typification || 'Sin motivo'; });
    var rowsSelf = topEntries(selfM).map(function (e) { return { m: e[0], c: n(e[1]), p: fP(pct(e[1], self.length)) }; });
    html += '<div class="rp-grid2">' +
      block('Todas las tipificaciones del bot', 'Cuenta cada paso de cada conversación, no solo el último. Primeras 25 por veces.', table([{ key: 'b', label: 'Bot', cls: 'mm-td-muted' }, { key: 's', label: 'Paso o tipificación', cls: 'mm-td-strong' }, { key: 'v', label: 'Veces', num: true }, { key: 'c', label: 'Conversaciones', num: true }, { key: 'p', label: '% de conv. del bot', num: true }], rowsS)) +
      block('Qué resuelve el bot sin asesor', 'Motivo = tipificación final de las autogestionadas. Entrada para "candidato a autogestión" en Voz del cliente.', table([{ key: 'm', label: 'Motivo', cls: 'mm-td-strong' }, { key: 'c', label: 'Conversaciones', num: true }, { key: 'p', label: '% de la autogestión', num: true }], rowsSelf)) + '</div>';
    return html;
  }

  /* ---------- Campañas y plantillas (R05) ---------- */
  function glossary() {
    return '<div class="mm-strip" style="display:block"><p class="rp-h3" style="margin-bottom:.5rem">Glosario de Meta</p><dl class="rp-gloss">' +
      [['Intentos', 'Envíos solicitados'], ['Fallidos', 'Meta no los acepta · no genera cobro'], ['Iniciados', 'Aceptados por Meta = intentos − fallidos'], ['Errores', 'Meta anula la entrega · no genera cobro'], ['Exitosos', 'Entregados al cliente = iniciados − errores']]
        .map(function (g) { return '<div><dt>' + g[0] + '</dt><dd>' + g[1] + '</dd></div>'; }).join('') + '</dl></div>';
  }
  function renderCampanas() {
    var f = F(), rg = range(), teams = scopeTeamsForTab().filter(function (t) { return !f.team || t === f.team; });
    var onlySac = teams.length === 1 && teams[0] === 'sac', days = daysOf(rg);
    var html;
    if (f.view !== 'plantillas') {
      var campsAll = CAMPAIGNS.filter(function (c) { return c.sentAt >= rg.from && c.sentAt <= rg.to && teams.indexOf(c.team) >= 0; });
      var camps = campsAll.filter(function (c) { return !f.campaign || c.id === f.campaign; });
      html = filterBar(sel('campaign', 'Campaña', campsAll.map(function (c) { return [c.id, c.name]; }))) + subTabs(true) + glossary();
      var colsAud = [{ key: 'id', label: 'ID', cls: 'mm-td-mono' }, { key: 'd', label: 'Fecha de envío', cls: 'mm-td-mono' }, { key: 'n', label: 'Campaña', cls: 'mm-td-strong' }, { key: 'g', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'cr', label: 'Creador', cls: 'mm-td-muted' }, { key: 'i', label: 'Intentos', num: true }, { key: 'fa', label: 'Fallidos (no genera cobro)', num: true }, { key: 'in', label: 'Iniciados', num: true }, { key: 'er', label: 'Errores (no genera cobro)', num: true }, { key: 'ex', label: 'Exitosos', num: true }, { key: 'le', label: 'Leídos', num: true }, { key: 're', label: 'Respondidos', num: true }, { key: 'as', label: 'Asignados', num: true }, { key: 've', label: 'Ventas', num: true }];
      var rowsAud = camps.map(function (c) { return { id: c.id, d: fDate(c.sentAt), n: c.name, g: TEAM_NAMES[c.team], cr: c.creator, i: n(c.intentos), fa: n(c.fallidos), in: n(c.iniciados), er: n(c.errores), ex: n(c.exitosos), le: n(c.leidos), re: n(c.respondidos), as: n(c.asignados), ve: c.team === 'ampliaciones' ? n(c.ventas) : '' }; });
      if (state.sub === 'auditoria') return html + auditBlock(colsAud, rowsAud, { name: 'campanas' });
      var sum = function (k) { return camps.reduce(function (s, c) { return s + c[k]; }, 0); };
      var I = sum('intentos'), EX = sum('exitosos');
      html += kpis([
        { label: 'Total contactos', value: n(I), unit: 'intentos', icon: 'i-users' },
        { label: 'Envíos exitosos', value: n(EX), pill: fP(pct(EX, I)) + ' de los intentos', pillCls: 'mm-stat__pct--success', icon: 'i-send', tone: 'success' },
        { label: 'Asignadas a asesor', value: n(sum('asignados')), icon: 'i-user-plus' },
        { label: 'Ventas', value: onlySac ? 'No aplica' : n(sum('ventas')), icon: 'i-badge-check', help: 'Solo Ampliaciones' }
      ]);
      var series = teams.map(function (t) { return { label: TEAM_NAMES[t], cls: t === 'ampliaciones' ? 'green' : 'sky', values: days.map(function (d) { return camps.filter(function (c) { return c.team === t; }).reduce(function (s, c) { var i = Math.round((d - c.sentAt) / DAY); return s + (i >= 0 && i < c.perDay.length ? c.perDay[i] : 0); }, 0); }) }; });
      var steps = [{ label: 'Envíos exitosos', value: EX }, { label: 'Leídos', value: sum('leidos') }, { label: 'Respondidos', value: sum('respondidos') }, { label: 'Asignados', value: sum('asignados') }];
      if (!onlySac) steps.push({ label: 'Ventas', value: sum('ventas') });
      html += charts([
        chartCell('Envíos exitosos por día', 'i-bar-chart-3', barChart({ title: 'Envíos exitosos por día', labels: days.map(fDate), short: days.map(fDM), stacked: true, series: series }), { sub: 'Apilado por grupo; días sin envíos en 0' }),
        chartCell('Embudo de campañas', 'i-filter', funnel({ title: 'Embudo de campañas', steps: steps }), { sub: 'Ningún paso es mayor que el anterior' })
      ], 2);
      var rowsC = camps.map(function (c) { return { d: fDate(c.sentAt), n: c.name, g: TEAM_NAMES[c.team], cr: c.creator, i: n(c.intentos), fa: n(c.fallidos), in: n(c.iniciados), er: n(c.errores), ex: n(c.exitosos), le: fP(pct(c.leidos, c.exitosos)), re: fP(pct(c.respondidos, c.exitosos)), as: fP(pct(c.asignados, c.exitosos)), ve: c.team === 'ampliaciones' ? n(c.ventas) : '' }; });
      html += block('Rendimiento por campaña', 'Más reciente primero. % leídos, respondidos y asignados sobre exitosos. La operación (crear, lanzar, pausar, monitorear en vivo) se queda en <a class="rp-link" href="p-camp-c.html">Campañas de Clientes</a>; los totales salen del mismo registro.',
        table([{ key: 'd', label: 'Fecha', cls: 'mm-td-mono' }, { key: 'n', label: 'Campaña', cls: 'mm-td-strong' }, { key: 'g', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'cr', label: 'Creador', cls: 'mm-td-muted' }, { key: 'i', label: 'Intentos', num: true }, { key: 'fa', label: 'Fallidos', num: true, title: 'No genera cobro' }, { key: 'in', label: 'Iniciados', num: true }, { key: 'er', label: 'Errores', num: true, title: 'No genera cobro' }, { key: 'ex', label: 'Exitosos', num: true }, { key: 'le', label: '% leídos', num: true }, { key: 're', label: '% respondidos', num: true }, { key: 'as', label: '% asignados', num: true }, { key: 've', label: 'Ventas', num: true }], rowsC));
      return html;
    }
    /* Vista Plantillas individuales */
    var sendsBase = TEMPLATE_SENDS.filter(function (s) { return s.at >= rg.from && s.at < rg.to + DAY && teams.indexOf(s.team) >= 0; });
    var sends = sendsBase.filter(function (s) { return (!f.template || s.template === f.template) && (!f.sender || s.sender === f.sender) && (!f.agent || s.agent === f.agent); });
    var tpls = TEMPLATES.filter(function (t) { return teams.indexOf(t.team) >= 0; }).map(function (t) { return t.name; });
    var extra = sel('template', 'Plantilla', tpls) + sel('sender', 'Remitente', SENDERS) + sel('agent', 'Asesor', agentsInScope().map(function (a) { return [a.id, a.name]; }));
    html = filterBar(extra) + subTabs(true) + glossary();
    if (state.sub === 'auditoria') {
      var rowsT = sends.map(function (s) { return { d: fDT(s.at), t: s.template, s: s.sender, a: agentName(s.agent), g: TEAM_NAMES[s.team], ph: sensitive(s.phone, 'phone'), st: s.state, e: s.err, l: s.read ? 'Sí' : 'No', r: s.resp ? 'Sí' : 'No', as: s.asg ? 'Sí' : 'No', v: s.team === 'ampliaciones' ? (s.sale ? 'Sí' : 'No') : '' }; });
      return html + auditBlock([{ key: 'd', label: 'Fecha y hora', cls: 'mm-td-mono' }, { key: 't', label: 'Plantilla', cls: 'mm-td-strong' }, { key: 's', label: 'Remitente' }, { key: 'a', label: 'Asesor', cls: 'mm-td-muted' }, { key: 'g', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'ph', label: 'Teléfono', html: true }, { key: 'st', label: 'Último estado de Meta' }, { key: 'e', label: 'Código de error', cls: 'mm-td-muted' }, { key: 'l', label: 'Leído' }, { key: 'r', label: 'Respondido' }, { key: 'as', label: 'Asignado' }, { key: 'v', label: 'Venta' }], rowsT, { name: 'plantillas' });
    }
    var ok = sends.filter(function (s) { return s.ok; });
    html += kpis([
      { label: 'Total envíos', value: n(sends.length), icon: 'i-send' },
      { label: 'Envíos exitosos', value: n(ok.length), pill: fP(pct(ok.length, sends.length)), pillCls: 'mm-stat__pct--success', icon: 'i-check-check', tone: 'success' },
      { label: 'Asignadas a asesor', value: n(sends.filter(function (s) { return s.asg; }).length), icon: 'i-user-plus' },
      { label: 'Ventas', value: onlySac ? 'No aplica' : n(sends.filter(function (s) { return s.sale; }).length), icon: 'i-badge-check' }
    ]);
    if (!sends.length) return html + '<div class="mm-premium-panel rp-locked mm-empty">' + icon('i-search') + '<p class="mm-empty__title">Sin datos para estos filtros.</p><p class="mm-empty__desc">Por ejemplo, el remitente HubSpot no tiene asesor. Quita un filtro para ver resultados.</p></div>';
    var sc = { 'HubSpot': 'amber', 'Asesor': 'green', 'Tareas automatizadas': 'indigo' };
    var stepsT = [{ label: 'Enviados', value: sends.length }, { label: 'Exitosos', value: ok.length }, { label: 'Leídos', value: sends.filter(function (s) { return s.read; }).length }, { label: 'Asignados', value: sends.filter(function (s) { return s.asg; }).length }];
    if (!onlySac) stepsT.push({ label: 'Ventas', value: sends.filter(function (s) { return s.sale; }).length });
    html += charts([
      chartCell('Envíos por día y remitente', 'i-bar-chart-3', barChart({ title: 'Envíos por día y remitente', labels: days.map(fDate), short: days.map(fDM), stacked: true, series: SENDERS.map(function (s) { return { label: s, cls: sc[s], values: days.map(function (d) { return sends.filter(function (x) { return x.sender === s && dayOf(x.at) === d; }).length; }) }; }) })),
      chartCell('Embudo de plantillas', 'i-filter', funnel({ title: 'Embudo de plantillas', steps: stepsT }))
    ], 2);
    var byT = {}; sends.forEach(function (s) { (byT[s.template] = byT[s.template] || []).push(s); });
    var rowsTop = Object.keys(byT).map(function (k) { var l = byT[k], o = l.filter(function (s) { return s.ok; }); return { t: k, e: l.length, eT: n(l.length), x: fP(pct(o.length, l.length)), l: fP(pct(l.filter(function (s) { return s.read; }).length, o.length)), a: n(l.filter(function (s) { return s.asg; }).length), v: TEMPLATES.filter(function (t) { return t.name === k; })[0].team === 'ampliaciones' ? n(l.filter(function (s) { return s.sale; }).length) : '' }; }).sort(function (a, b) { return b.e - a.e; });
    var byA = {}; sends.filter(function (s) { return s.sender === 'Asesor'; }).forEach(function (s) { (byA[s.agent] = byA[s.agent] || []).push(s); });
    var rowsAg = Object.keys(byA).map(function (k) { var l = byA[k]; return { a: agentName(k), g: AGENT[k].teams.filter(function (t) { return teams.indexOf(t) >= 0; }).map(function (t) { return TEAM_NAMES[t]; }).join(', '), e: l.length, eT: n(l.length), l: fP(pct(l.filter(function (s) { return s.read; }).length, l.filter(function (s) { return s.ok; }).length)), as: n(l.filter(function (s) { return s.asg; }).length) }; }).sort(function (a, b) { return b.e - a.e; });
    html += '<div class="rp-grid2">' +
      block('Plantillas más usadas', 'Ordenadas por enviados. % exitosos sobre enviados; % leídos sobre exitosos.', table([{ key: 't', label: 'Plantilla', cls: 'mm-td-strong' }, { key: 'eT', label: 'Enviados', num: true }, { key: 'x', label: '% exitosos', num: true }, { key: 'l', label: '% leídos', num: true }, { key: 'a', label: 'Asignados', num: true }, { key: 'v', label: 'Ventas', num: true }], rowsTop)) +
      block('Envíos de plantillas por asesor y grupo', 'Solo remitente Asesor (envío desde la bandeja, spec 03). Una persona en dos equipos aparece una vez con los dos grupos.', table([{ key: 'a', label: 'Asesor', cls: 'mm-td-strong' }, { key: 'g', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'eT', label: 'Enviados', num: true }, { key: 'l', label: '% leídos', num: true }, { key: 'as', label: 'Asignados', num: true }], rowsAg)) + '</div>';
    return html;
  }

  /* ---------- Voz del cliente (R06) ---------- */
  function renderVoz() {
    var f = F(), rg = range(), view = f.view === 'encuestas' ? 'encuestas' : 'consultas';
    var base = convsInPeriod();
    var extra = agentSelect() + (view === 'consultas' ? sel('typType', 'Tipo de tipificación', Object.keys(countBy(base, function (v) { return v.typ ? v.c.typType : null; })).sort()) : '');
    var html = filterBar(extra) + subTabs(true);
    if (view === 'consultas') {
      var withM = base.filter(function (v) { return v.typ && (!f.typType || v.c.typType === f.typType); });
      var pr = prevRange(), prevM = pr ? countBy(convsInPeriod({ range: pr }).filter(function (v) { return v.typ && (!f.typType || v.c.typType === f.typType); }), function (v) { return v.typ; }) : null;
      html += '<div class="rp-notes">' + banner('warning', 'i-info', '<b>Candidato a autogestión (en propuesta, P-REP-VOZ-01):</b> el motivo pesa al menos 5 % de las consultas, el bot resuelve menos de 30 % y el tipo no es Queja ni Venta. Motivo = tipificación final (del asesor o del bot).') + '</div>';
      if (state.sub === 'auditoria') return html + auditBlock(auditCols27([{ key: 'survey', label: 'Calificación de encuesta' }]), withM.map(row27), { name: 'voz-consultas' });
      var mc = countBy(withM, function (v) { return v.typ; }), top = topEntries(mc), bot = withM.filter(function (v) { return !v.c.assignedAt; }).length;
      html += kpis([
        { label: 'Conversaciones con motivo', value: n(withM.length), pill: fP(pct(withM.length, base.length)) + ' del total', pillCls: 'mm-stat__pct--brand', icon: 'i-messages-square' },
        { label: 'Motivos distintos', value: n(top.length), icon: 'i-tag' },
        { label: 'Motivo principal', value: top.length ? fP(pct(top[0][1], withM.length)) : '—', icon: 'i-flame', foot: top.length ? esc(top[0][0]) : '' },
        { label: 'Resueltas por el bot', value: fP(pct(bot, withM.length)), icon: 'i-bot', tone: 'success', foot: n(bot) + ' conversaciones' }
      ]);
      var weeks = []; for (var w = rg.from; w <= rg.to; w += 7 * DAY) weeks.push({ s: w, e: Math.min(w + 7 * DAY, rg.to + DAY), partial: w + 7 * DAY > rg.to + DAY });
      var top5 = top.slice(0, 5), lc = ['green', 'sky', 'indigo', 'amber', 'red'];
      html += charts([
        chartCell('Principales motivos', 'i-bar-chart-3', hbars({ title: 'Principales motivos', items: top.slice(0, 10).map(function (e) { return { label: e[0], value: e[1] }; }) }), { sub: 'Los 10 con más conversaciones' }),
        chartCell('Tendencia semanal de los 5 motivos principales', 'i-trending-up', lineChart({ title: 'Tendencia semanal', labels: weeks.map(function (x) { return 'Sem ' + fDM(x.s) + (x.partial ? ' (parcial)' : ''); }), series: top5.map(function (e, i) { return { label: e[0], cls: lc[i], values: weeks.map(function (x) { return withM.filter(function (v) { var t = v.c.assignedAt || v.c.createdAt; return v.typ === e[0] && t >= x.s && t < x.e; }).length; }) }; }) }), { sub: 'Semanas desde la fecha inicial del periodo' })
      ], 2);
      var rowsM = top.map(function (e) {
        var l = withM.filter(function (v) { return v.typ === e[0]; }), b = l.filter(function (v) { return !v.c.assignedAt; }).length, type = l[0].c.typType;
        var teamsM = Object.keys(countBy(l, function (v) { return TEAM_NAMES[v.c.team]; })).join(', ');
        var share = pct(e[1], withM.length), botR = pct(b, e[1]), cand = share >= 5 && botR < 30 && type !== 'Queja' && type !== 'Venta';
        var pv = prevM && prevM[e[0]] ? Math.round((e[1] - prevM[e[0]]) / prevM[e[0]] * 1000) / 10 : null;
        return { m: e[0], t: type, g: teamsM, c: n(e[1]), p: fP(share), b: fP(botR), d: pv == null ? '' : (pv > 0 ? '+' : '') + fP(pv), cand: cand ? '<span class="mm-badge mm-badge--sm mm-badge--subtle-success">Sí</span>' : '<span class="mm-badge mm-badge--sm mm-badge--subtle-neutral">No</span>' };
      });
      html += block('Motivos y oportunidad de automatizar', 'Ordenada por conversaciones. Variación contra el periodo anterior de igual duración (vacía si el motivo no existía).',
        table([{ key: 'm', label: 'Motivo', cls: 'mm-td-strong' }, { key: 't', label: 'Tipo', cls: 'mm-td-muted' }, { key: 'g', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'c', label: 'Conversaciones', num: true }, { key: 'p', label: '% del total', num: true }, { key: 'b', label: '% resuelto por el bot', num: true }, { key: 'd', label: 'Variación', num: true }, { key: 'cand', label: 'Candidato a autogestión', html: true }], rowsM));
      return html;
    }
    /* Encuestas */
    var sv = convsInPeriod({ range: rg }).filter(function (v) { return v.c.survey && v.c.survey.sentAt <= CUT && v.c.survey.sentAt >= rg.from && v.c.survey.sentAt < rg.to + DAY; });
    html += '<div class="rp-notes">' + banner('info', 'i-smile', 'Encuesta al cierre con una sola calificación de 1 a 5. <b>Sin comentarios libres en esta fase:</b> ningún KPI, tabla, auditoría ni CSV contiene texto del cliente sobre la encuesta.') + '</div>';
    if (state.sub === 'auditoria') return html + auditBlock(auditCols27([{ key: 'survey', label: 'Calificación de encuesta' }]), sv.map(row27), { name: 'voz-encuestas' });
    var resp = sv.filter(function (v) { return v.c.survey.responded; }), sat = resp.filter(function (v) { return v.c.survey.score >= 4; }).length;
    html += kpis([
      { label: 'Encuestas enviadas', value: n(sv.length), icon: 'i-send' },
      { label: 'Tasa de respuesta', value: fP(pct(resp.length, sv.length)), icon: 'i-message-square-reply', foot: n(resp.length) + ' respondidas' },
      { label: 'Satisfacción (4 y 5)', value: fP(pct(sat, resp.length)), icon: 'i-smile', tone: 'success' },
      { label: 'Calificación promedio', value: resp.length ? f1(avg(resp.map(function (v) { return v.c.survey.score; }))) : '—', unit: 'de 5', icon: 'i-badge-check' }
    ]);
    var days = daysOf(rg), sc = { 5: 'green', 4: 'cta', 3: 'slate', 2: 'amber', 1: 'red' };
    html += charts([
      chartCell('Distribución de calificaciones', 'i-pie-chart', donut({ title: 'Distribución de calificaciones', items: [5, 4, 3, 2, 1].map(function (k) { return { label: k + (k === 1 ? ' estrella' : ' estrellas'), cls: sc[k], value: resp.filter(function (v) { return v.c.survey.score === k; }).length }; }), centerSub: 'respondidas' }), { sub: 'Suma = respondidas' }),
      chartCell('Satisfacción por día', 'i-bar-chart-3', barChart({ title: 'Satisfacción por día', labels: days.map(fDate), short: days.map(fDM), series: [{ label: 'Respondidas', cls: 'sky', values: days.map(function (d) { return resp.filter(function (v) { return dayOf(v.c.survey.sentAt) === d; }).length; }) }], line: { label: 'Satisfacción (4 y 5)', cls: 'green', unit: '%', max: 100, values: days.map(function (d) { var l = resp.filter(function (v) { return dayOf(v.c.survey.sentAt) === d; }); return l.length ? pct(l.filter(function (v) { return v.c.survey.score >= 4; }).length, l.length) : null; }) } }), { wide: true })
    ], 3);
    var teams = scopeTeamsForTab().filter(function (t) { return !f.team || t === f.team; });
    function sRow(name, l, g) { var r = l.filter(function (v) { return v.c.survey.responded; }); return { _cls: g ? 'rp-row-group' : '', lvl: g ? 'Grupo' : 'Asesor', name: name, e: n(l.length), r: n(r.length), pr: fP(pct(r.length, l.length)), s: fP(pct(r.filter(function (v) { return v.c.survey.score >= 4; }).length, r.length)), a: r.length ? f1(avg(r.map(function (v) { return v.c.survey.score; }))) : '—' }; }
    var rowsS = [];
    teams.forEach(function (t) {
      var tl = sv.filter(function (v) { return v.c.team === t; });
      if (!f.agent && !isP()) rowsS.push(sRow(TEAM_NAMES[t], tl, true));
      AGENTS.forEach(function (a) { var al = tl.filter(function (v) { return v.c.agent === a.id; }); if (al.length) rowsS.push(sRow(a.name, al)); });
    });
    var low = sv.filter(function (v) { return v.c.survey.responded && v.c.survey.score <= 2; }).sort(function (a, b) { return b.c.closedAt - a.c.closedAt; }).slice(0, 30)
      .map(function (v) { return { id: v.c.id, d: fDT(v.c.closedAt), g: TEAM_NAMES[v.c.team], a: agentName(v.c.agent), t: v.typ || 'Sin tipificar', s: v.c.survey.score, act: verConv(v.c) }; });
    var lowCols = [{ key: 'id', label: 'Conversación', cls: 'mm-td-mono' }, { key: 'd', label: 'Fecha de cierre', cls: 'mm-td-mono' }, { key: 'g', label: 'Grupo', cls: 'mm-td-muted' }, { key: 'a', label: 'Asesor', cls: 'mm-td-strong' }, { key: 't', label: 'Tipificación', cls: 'mm-td-muted' }, { key: 's', label: 'Calificación', num: true }];
    if (canConversation()) lowCols.push({ key: 'act', label: 'Conversación', html: true });
    html += block('Encuestas por grupo y asesor', 'Con filtro de asesor no se muestran filas de grupo.', table([{ key: 'lvl', label: 'Nivel', cls: 'mm-td-muted' }, { key: 'name', label: 'Nombre', cls: 'mm-td-strong' }, { key: 'e', label: 'Enviadas', num: true }, { key: 'r', label: 'Respondidas', num: true }, { key: 'pr', label: '% respuesta', num: true }, { key: 's', label: 'Satisfacción', num: true }, { key: 'a', label: 'Promedio', num: true }], rowsS));
    html += block('Calificaciones bajas (1 y 2) para revisar', 'Las 30 más recientes, sin datos del cliente.' + (canConversation() ? ' Abrir la conversación queda en la bitácora.' : ''), table(lowCols, low, { empty: 'Sin calificaciones bajas en el periodo.' }));
    return html;
  }

  /* ------------------------------------------------------------------ */
  /* 12. Página                                                          */
  /* ------------------------------------------------------------------ */
  var RENDER = { ahora: renderAhora, niveles: renderNiveles, asesores: renderAsesores, bot: renderBot, campanas: renderCampanas, voz: renderVoz };
  function teamsLabel(a) { var t = a.teams.filter(function (x) { return REPORT_TEAMS.indexOf(x) >= 0; }); var g = grant('PERM-50', a) || grant('PERM-51', a); return g === 'T' ? 'todas las áreas' : t.length ? t.map(function (x) { return TEAM_NAMES[x]; }).join(' y ') : (a.teams.length ? a.teams.map(function (x) { return TEAM_NAMES[x] || x; }).join(', ') : 'sin equipo'); }

  function protoBar() {
    var real = realActor(), gp = globalPersona();
    var personaCtl = gp ? '<span>Persona: <b>' + esc(real.name) + '</b> (' + esc(PROFILE_NAMES[real.profile] || real.profile) + ') · viene del selector global</span>' :
      '<label>Ver la página como <select data-proto-persona aria-label="Persona del prototipo">' +
      ['Sistema', 'Dirección', 'Supervisión', 'Ejecutivos (Mis números)', 'Ventas (sin reportes)', 'Casos borde'].map(function (g) {
        return '<optgroup label="' + esc(g) + '">' + PERSONAS.filter(function (p) { return p.group === g; }).map(function (p) {
          return '<option value="' + p.id + '"' + (p.id === real.id ? ' selected' : '') + '>' + esc(p.name + ' · ' + PROFILE_NAMES[p.profile] + (p.teams.length ? ' · ' + p.teams.map(function (t) { return TEAM_NAMES[t]; }).join(' y ') : '')) + '</option>';
        }).join('') + '</optgroup>';
      }).join('') + '</select></label>';
    var permSrc = (MM() && typeof MM().can === 'function' && gp) ? 'MMProto.can (permisos.js) con respaldo en matriz R00 §5.2' : 'matriz local R00 §5.2 (MMProto.mode ≠ personas)';
    return '<div class="rp-proto" role="region" aria-label="Controles del prototipo"><b class="rp-proto__tag">Prototipo</b>' + personaCtl +
      '<span class="rp-proto__sep" aria-hidden="true"></span><span>Permisos: ' + esc(permSrc) + '</span>' +
      '<span class="rp-proto__sep" aria-hidden="true"></span><button type="button" data-proto-flag aria-pressed="' + flagOn() + '">NUXT_PUBLIC_UX_REPORTS: ' + (flagOn() ? 'encendida' : 'apagada') + '</button>' +
      '<button type="button" data-proto-env aria-pressed="' + !envTest() + '">Entorno: ' + (envTest() ? 'pruebas' : 'producción') + '</button>' +
      '<span class="rp-proto__sep" aria-hidden="true"></span><label>Simular petición <select data-proto-req aria-label="Petición a simular"><option value="csv">CSV sin PERM-56</option><option value="conv">Conversación sin PERM-57</option><option value="team">Equipo fuera de alcance</option><option value="agent">Asesor fuera de alcance</option><option value="rango">Rango de 120 días</option></select></label><button type="button" data-proto-send>Enviar</button></div>';
  }

  function render() {
    var root = document.getElementById('rp-root'); if (!root) return;
    var marksOff = /[?&]marcas=0/.test(location.search) || lsGet('mmproto.marcas', '1') === '0';
    document.body.classList.toggle('rp-sin-marcas', marksOff);
    var a = actor(), real = realActor(), tabs = allowedTabs(a);
    var html = protoBar();
    var head = '<div class="rp-head"><div><h2 class="rp-h2">Reportes de WhatsApp <span class="rp-new" title="Pantalla nueva de la propuesta (spec 07)">Nuevo</span></h2>' +
      '<p class="rp-sub"><span>' + esc(a.name) + '</span><span class="rp-sub__dot">•</span><span>' + esc(PROFILE_NAMES[a.profile] || a.profile) + '</span><span class="rp-sub__dot">•</span><span>' + esc(teamsLabel(a)) + '</span>' +
      '<span class="rp-sub__dot">•</span><span>Ampliaciones y Atención a clientes</span></p></div><div class="rp-actions">';
    if (real.profile === 'SA' && envTest()) {
      head += '<select class="mm-select mm-input--xs" data-vercomo aria-label="Ver como (simulación de perfiles, solo pruebas)" style="min-width:16rem"><option value="">Ver como: yo (sin simular)</option>' +
        PERSONAS.filter(function (p) { return p.id !== real.id; }).map(function (p) { return '<option value="' + p.id + '"' + (state.simId === p.id ? ' selected' : '') + '>Ver como: ' + esc(p.name + ' · ' + p.profile) + '</option>'; }).join('') + '</select>';
    }
    if (canSeeLog()) head += '<button type="button" class="mm-btn mm-btn--sm mm-btn--secondary mm-btn--rounded-xl" data-open-log>' + icon('i-scroll-text') + '<span>Bitácora de descargas</span></button>';
    head += '</div></div>';
    if (!flagOn()) {
      html += head.replace('rp-actions">', 'rp-actions" hidden>') + '<div class="mm-premium-panel rp-locked mm-empty">' + icon('i-flag-off') + '<p class="mm-empty__title">Bandera apagada (NUXT_PUBLIC_UX_REPORTS)</p><p class="mm-empty__desc">Con la bandera apagada no hay entrada de menú, /reports redirige al inicio y los endpoints responden 404. En prod la persona llegaría a <a class="rp-link" href="p-met-v.html">Métricas y Prospectos</a>.</p></div>';
      root.innerHTML = html; stopLive(); return;
    }
    html += head;
    if (a.simulated) html += banner('warning', 'i-user-cog', '<b>Simulando a ' + esc(a.name) + ' (' + esc(PROFILE_NAMES[a.profile]) + '). Datos ficticios.</b> La simulación solo existe en entornos de prueba y la usa el superadministrador para validar permisos. Lo que descargues queda en la bitácora con la persona simulada.');
    html += banner('info', 'i-flask-conical', '<b>Datos ficticios de prueba.</b> Estos reportes usan datos simulados mientras moni-ai-api empieza a guardar los datos (Fase 0). Las cifras no son reales.');
    if (!tabs.length) {
      html += '<div class="mm-premium-panel rp-locked mm-empty" data-testid="sin-reportes">' + icon('i-lock') + '<p class="mm-empty__title">Tu perfil no tiene reportes de WhatsApp.</p><p class="mm-empty__desc">Si los necesitas para tu trabajo, pídelo a tu supervisor o a Administración.</p></div>' +
        '<div class="rp-proto"><b class="rp-proto__tag">Prototipo</b><span>' + (a.teams.indexOf('ventas') >= 0 ? 'Ventas y Cobranza no tienen reportes de WhatsApp en esta fase (REP-GEN-RF-15): sin entrada de menú, este estado vacío si entran por URL y 403 en la API.' : (TABS.some(function (t) { return grant(t.perm, a); }) ? 'Perfil con permiso pero sin equipos con datos (Ampliaciones o SAC): sin acceso (alcance G/P sin equipo).' : 'El perfil no tiene ninguno de PERM-50 a PERM-55: sin entrada de menú, este estado vacío si entra por URL y 403 en la API.')) + '</span></div>';
      root.innerHTML = html; stopLive(); return;
    }
    if (!state.tab || !tabs.some(function (t) { return t.id === state.tab; })) { state.tab = tabs[0].id; state.sub = 'resumen'; }
    if (!F().view && (state.tab === 'campanas' || state.tab === 'voz')) F().view = state.tab === 'campanas' ? 'campanas' : 'consultas';
    if (state.tab === 'ahora') state.sub = 'resumen';
    html += '<div class="rp-tabsbar"><div class="mm-tabs" role="tablist" aria-label="Pestañas de reportes">' + tabs.map(function (t) {
      var on = t.id === state.tab, p = grant(t.perm, a) === 'P';
      return '<button type="button" role="tab" class="mm-tab' + (on ? ' is-active' : '') + '" aria-selected="' + on + '" data-tab="' + t.id + '">' + icon(t.icon) + '<span>' + esc(t.label) + '</span>' + (p ? '<span class="mm-badge mm-badge--xs mm-badge--soft-primary">Mis números</span>' : '') + '</button>';
    }).join('') + '</div></div>';
    html += '<div id="rp-tab" class="rp-tabpanel" role="tabpanel" aria-label="' + esc(tabById(state.tab).label) + '">' + RENDER[state.tab]() + '</div>';
    root.innerHTML = html;
    writeUrl();
    if (state.tab === 'ahora') startLive(); else stopLive();
  }
  function renderTabOnly() {
    var el = document.getElementById('rp-tab'); if (!el) return render();
    el.innerHTML = RENDER[state.tab]();
  }

  /* Ahora: autoactualización cada 30 s (REP-AHO-RF-12); se detiene al cambiar de pestaña */
  var liveTimer = null;
  function startLive() { if (liveTimer) return; liveTimer = setInterval(function () { if (document.hidden || state.tab !== 'ahora') return; liveAt += 30000; renderTabOnly(); }, 30000); }
  function stopLive() { if (liveTimer) { clearInterval(liveTimer); liveTimer = null; } }

  /* ------------------------------------------------------------------ */
  /* 13. Modales: conversación, CSV, bitácora                             */
  /* ------------------------------------------------------------------ */
  function openModal(id) { var m = MM(); var el = document.getElementById(id); if (!el) return; if (m && m.openModal) m.openModal(id); else el.hidden = false; var f = el.querySelector('button, select, a'); if (f) f.focus(); }
  function closeModal(el) { var m = MM(); if (m && m.closeModal) m.closeModal(el); else el.hidden = true; }
  function toast(o) { var m = MM(); if (m && m.toast) m.toast(o); }
  function convById(id) { for (var i = 0; i < CONVS.length; i++) if (CONVS[i].id === id) return CONVS[i]; return null; }

  function bubble(text, who, time, tag) {
    var client = who === 'client';
    return '<div class="mm-msg' + (client ? ' mm-msg--client' : '') + '"><div class="mm-bubble' + (client ? ' mm-bubble--client' : '') + '">' + (tag ? '<div class="mm-bubble__tags">' + tag + '</div>' : '') +
      '<p class="mm-bubble__text">' + esc(text) + '</p><span class="mm-bubble__time">' + fHM(time) + '</span></div></div>';
  }
  function openConversation(id) {
    var c = convById(id);
    if (!c) return;
    if (!canConversation()) { logEvent('reporte_denegado', { conversationId: id, permission: 'PERM-57' }); toast({ title: '403 · Sin permiso', description: 'Falta "Descargar conversación completa" (PERM-57). Quedó en la bitácora.', color: 'error', icon: 'alert-circle' }); return; }
    var teams = teamsFor('PERM-57');
    if (teams.indexOf(c.team) < 0) { toast({ title: '404', description: 'Conversación no encontrada.', color: 'error', icon: 'alert-circle' }); return; }
    logEvent('apertura_conversacion', { conversationId: c.id, permission: 'PERM-57', teams: [c.team] });
    var v = convView(c, CUT), t = c.createdAt, ia = '<span class="mm-tag mm-tag--ia">IA</span>', ag = '<span class="mm-tag mm-tag--agent">AGENTE</span>';
    var h = bubble(c.firstMessage, 'client', t);
    var replies = { 'Consultar saldo': 'Tu saldo al corte es de $8,420.00 MXN y tu fecha límite de pago es el 15 de diciembre.', 'Ver mi oferta': 'Tienes disponible una ampliación de $25,000.00 MXN. ¿Quieres revisarla?', 'Tengo dudas': 'Te comparto las preguntas frecuentes de tu ampliación.' };
    c.steps.forEach(function (s, i) {
      if (s === 'Saludo') h += bubble('Hola, soy Moni de MultiMoney. ¿En qué te ayudo?', 'bot', t + MIN, ia);
      else if (s === 'Menú principal') h += bubble('Elige una opción del menú.', 'bot', t + (i + 1) * MIN, ia);
      else if (s === c.firstOption) h += bubble(s, 'client', t + (i + 1) * MIN);
      else if (s === 'Asignación a asesor') h += '<div class="rp-event">Asignada a ' + esc(agentName(c.chain[0])) + ' · ' + fHM(c.assignedAt) + '</div>';
      else if (s === 'Fin de flujo') h += '<div class="rp-event">Fin de flujo · resuelta por el bot · ' + esc(c.typification || '') + '</div>';
      else if (s === 'Abandono') h += '<div class="rp-event">El cliente dejó de responder en el bot</div>';
      else h += bubble(replies[c.firstOption] && s === BOT_STEP[c.firstOption] ? replies[c.firstOption] : s, 'bot', t + (i + 1) * MIN, ia);
    });
    for (var k = 1; k < c.chain.length; k++) h += '<div class="rp-event">Reasignada de ' + esc(agentName(c.chain[k - 1])) + ' a ' + esc(agentName(c.chain[k])) + '</div>';
    if (v.resp) { h += bubble('Hola ' + c.customer.name.split(' ')[0] + ', soy ' + agentName(c.agent).split(' ')[0] + ' de MultiMoney. Ya reviso tu caso.', 'agent', c.firstResponseAt, ag); h += bubble('Gracias, quedo atento.', 'client', c.firstResponseAt + 2 * MIN); }
    if (v.closed) h += '<div class="rp-event">Cerrada ' + fDT(c.closedAt) + (v.typ ? ' · Tipificación: ' + esc(v.typ) : ' · Sin tipificar') + '</div>';
    if (c.survey && c.survey.responded) h += '<div class="rp-event">Encuesta al cierre: ' + c.survey.score + ' de 5</div>';
    document.getElementById('rp-conv-title').textContent = 'Conversación ' + c.id;
    document.getElementById('rp-conv-desc').textContent = c.customer.name + ' · ' + TEAM_NAMES[c.team] + ' · ' + c.queue;
    document.getElementById('rp-conv-kv').innerHTML = [['Teléfono', c.customer.phone], ['Correo', c.customer.email], ['Identificación', c.customer.idNumber], ['Origen', c.origin + ' · ' + c.originName], ['Agente', agentName(c.agent) || '—'], ['Categoría', v.cat], ['1.ª respuesta', v.resp ? fMin(c.frt) : '—'], ['Cumple nivel de servicio', v.assigned ? (v.met ? 'Sí' : 'No') : '—']]
      .map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('');
    document.getElementById('rp-conv-thread').innerHTML = h;
    document.getElementById('rp-conv-open').setAttribute('href', 'p-bandeja.html#' + c.id);
    document.getElementById('rp-conv-dl').setAttribute('data-id', c.id);
    openModal('rp-conv');
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v).replace(/<[^>]*>/g, '');
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvValue(col, row) {
    var c = row._conv;
    if (c) { if (col.key === 'customer_id_number') return c.customer.idNumber; if (col.key === 'customer_email') return c.customer.email; if (col.key === 'customer_phone') return c.customer.phone; if (col.key === 'first_message') return c.firstMessage; if (col.key === 'url') return '/clients/messages?conversation=' + c.id; }
    var v = row[col.key]; return v == null ? '' : String(v).replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  }
  function openCsv() {
    var au = state._audit; if (!au) return;
    if (!canDownload() || isP()) { logEvent('reporte_denegado', { permission: 'PERM-56', rows: 0 }); toast({ title: '403 · Sin permiso', description: 'Falta "Descargar detalle" (PERM-56). Quedó en la bitácora.', color: 'error', icon: 'alert-circle' }); return; }
    var cols = au.cols.filter(function (c) { return c.key.charAt(0) !== '_'; });
    if (au.rows.length > 50000) { toast({ title: '413 · Demasiadas filas', description: 'Acota el rango de fechas (máximo 50 000 filas).', color: 'warning', icon: 'alert-triangle' }); return; }
    var f = F(), name = 'moni-' + au.name + '-' + (f.from || fDate(TODAY)) + '_' + (f.to || fDate(TODAY)) + '.csv';
    var lines = [cols.map(function (c) { return csvCell(c.label); }).join(',')].concat(au.rows.slice(0, 6).map(function (r) { return cols.map(function (c) { return csvCell(csvValue(c, r)); }).join(','); }));
    document.getElementById('rp-csv-name').textContent = name;
    document.getElementById('rp-csv-meta').textContent = n(au.rows.length) + ' filas · ' + cols.length + ' columnas · UTF-8 con BOM · encabezados en español · valores que empiezan con =, +, - o @ llevan apóstrofo';
    document.getElementById('rp-csv-pre').textContent = '⁣[BOM]' + lines.join('\n') + (au.rows.length > 6 ? '\n…' : '');
    document.getElementById('rp-csv-ok').setAttribute('data-rows', au.rows.length);
    openModal('rp-csv');
  }
  function openLog() {
    var a = actor(), all = readLog().filter(function (e) { return e.modulo === 'Reportes'; });
    if (['SA', 'AP'].indexOf(a.profile) < 0) all = all.filter(function (e) { return (e.equipos || []).some(function (t) { return a.teams.indexOf(t) >= 0; }); });
    document.getElementById('rp-log-scope').textContent = ['SA', 'AP'].indexOf(a.profile) >= 0 ? 'Ves todos los registros.' : 'Ves los registros de tus equipos: ' + a.teams.map(function (t) { return TEAM_NAMES[t]; }).join(', ') + '.';
    document.getElementById('rp-log-list').innerHTML = all.length ? all.map(function (e) {
      return '<li class="' + (/denegad/.test(e.accion) ? 'rp-log--deny' : 'rp-log--ok') + '"><b>' + esc(ACTION_LABELS[e.accion] || e.accion) + '</b> · ' + esc(e.actor) + ' (' + esc(e.perfil) + ')' + (e.personaSimulada ? ' · simulando a ' + esc(e.personaSimulada) : '') +
        '<p>' + esc(new Date(e.fecha).toLocaleString('es-MX')) + ' · ' + esc(e.pestana) + (e.filas != null ? ' · ' + n(e.filas) + ' filas' : '') + (e.conversacion ? ' · ' + esc(e.conversacion) : '') + (e.permiso ? ' · ' + esc(e.permiso) : '') + '</p>' +
        (e.filtros ? '<p>Filtros: ' + esc(e.filtros) + '</p>' : '') + '</li>';
    }).join('') : '<li class="rp-log--empty"><p>Sin registros todavía. Descarga un CSV o abre una conversación para ver cómo se registra.</p></li>';
    openModal('rp-log');
  }

  /* ------------------------------------------------------------------ */
  /* 14. Eventos (delegación)                                            */
  /* ------------------------------------------------------------------ */
  function setFilter(k, v) { var f = F(); if (v) f[k] = v; else delete f[k]; if (k === 'typType') delete f.typ; state.page = 1; render(); }
  function simulateRequest(kind) {
    var a = actor();
    if (kind === 'rango') { state.err = 'El rango máximo es de 92 días. Acota las fechas.'; render(); return; }
    if (kind === 'csv') { if (canDownload()) { toast({ title: 'Tu perfil sí tiene PERM-56', description: 'Prueba con Óscar Gil (AP) o con un ejecutivo.', color: 'info', icon: 'info' }); return; } logEvent('reporte_denegado', { permission: 'PERM-56', rows: 0 }); toast({ title: '403 · Falta PERM-56', description: 'GET /api/reports/audit?download=csv. Registrado en la bitácora.', color: 'error', icon: 'alert-circle' }); return; }
    if (kind === 'conv') { if (canConversation()) { toast({ title: 'Tu perfil sí tiene PERM-57', description: 'Prueba con una supervisora (Sara Mora o Diana Ríos).', color: 'info', icon: 'info' }); return; } logEvent('reporte_denegado', { permission: 'PERM-57' }); toast({ title: '403 · Falta PERM-57', description: 'POST /api/reports/conversations/:id/transcript. Registrado en la bitácora.', color: 'error', icon: 'alert-circle' }); return; }
    var teams = scopeTeamsForTab();
    if (kind === 'team') { var out = REPORT_TEAMS.concat(['ventas']).filter(function (t) { return teams.indexOf(t) < 0; })[0]; logEvent('reporte_denegado', { permission: tabById(state.tab).perm }); toast({ title: '403 · Fuera de alcance', description: 'team=' + out + ': el servidor no filtra en silencio, responde 403. Registrado.', color: 'error', icon: 'alert-circle' }); return; }
    if (kind === 'agent') { var other = AGENTS.filter(function (x) { return isP() ? x.id !== a.agent : !x.teams.some(function (t) { return teams.indexOf(t) >= 0; }); })[0]; if (!other) { toast({ title: 'Sin asesores fuera de tu alcance', description: 'Tu alcance es Todo.', color: 'info', icon: 'info' }); return; } logEvent('reporte_denegado', { permission: tabById(state.tab).perm }); toast({ title: '403 · Fuera de alcance', description: 'agent=' + other.name + ' no está en tu alcance. Registrado.', color: 'error', icon: 'alert-circle' }); }
  }
  document.addEventListener('click', function (e) {
    var t = e.target, el;
    if (!t.closest) return;
    if ((el = t.closest('[data-tab]')) && el.closest('#rp-root')) { state.tab = el.getAttribute('data-tab'); state.sub = 'resumen'; state.page = 1; state.err = ''; render(); return; }
    if ((el = t.closest('[data-sub]'))) { state.sub = el.getAttribute('data-sub'); state.page = 1; render(); return; }
    if ((el = t.closest('[data-view]'))) { var f = F(); f.view = el.getAttribute('data-view'); ['campaign', 'template', 'sender', 'agent', 'typType'].forEach(function (k) { delete f[k]; }); state.page = 1; render(); return; }
    if ((el = t.closest('[data-days]'))) { var d = +el.getAttribute('data-days'), ff = F(); ff.to = fDate(TODAY); ff.from = fDate(TODAY - (d - 1) * DAY); state.err = ''; state.page = 1; render(); return; }
    if ((el = t.closest('[data-page]')) && !el.disabled) { state.page = +el.getAttribute('data-page'); renderTabOnly(); return; }
    if (t.closest('[data-csv]')) { openCsv(); return; }
    if ((el = t.closest('[data-conv]'))) { openConversation(el.getAttribute('data-conv')); return; }
    if (t.closest('[data-open-log]')) { openLog(); return; }
    if (t.closest('[data-proto-flag]')) { lsSet(LS.flag, flagOn() ? 'off' : 'on'); render(); return; }
    if (t.closest('[data-proto-env]')) { lsSet(LS.env, envTest() ? 'produccion' : 'pruebas'); render(); return; }
    if (t.closest('[data-proto-send]')) { var s = document.querySelector('[data-proto-req]'); simulateRequest(s ? s.value : 'csv'); return; }
    if ((el = t.closest('#rp-csv-ok'))) {
      var rows = +el.getAttribute('data-rows');
      logEvent('descarga_detalle', { rows: rows, permission: 'PERM-56' });
      closeModal(document.getElementById('rp-csv'));
      toast({ title: 'Descarga simulada', description: document.getElementById('rp-csv-name').textContent + ' · ' + n(rows) + ' filas. Registrada en la bitácora.', color: 'success', icon: 'check-circle-2' });
      return;
    }
    if ((el = t.closest('#rp-conv-dl'))) {
      logEvent('descarga_conversacion', { conversationId: el.getAttribute('data-id'), permission: 'PERM-57' });
      toast({ title: 'Descarga simulada', description: 'moni-conversacion-' + el.getAttribute('data-id') + '.txt. Registrada en la bitácora.', color: 'success', icon: 'check-circle-2' });
      return;
    }
    if (t.closest('#rp-log-clear')) { lsSet(LS.log, '[]'); openLog(); return; }
    if (t.closest('[data-rp-close]')) { closeModal(t.closest('.mm-overlay')); return; }
    if (t.classList && t.classList.contains('mm-overlay') && t.id && t.id.indexOf('rp-') === 0 && !(MM() && MM().closeModal)) { closeModal(t); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !(MM() && MM().closeModal)) document.querySelectorAll('.mm-overlay[id^="rp-"]').forEach(function (o) { o.hidden = true; });
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.closest && e.target.closest('[role="tablist"]') && e.target.getAttribute('role') === 'tab') {
      var list = Array.prototype.slice.call(e.target.closest('[role="tablist"]').querySelectorAll('[role="tab"]')), i = list.indexOf(e.target);
      var nx = list[(i + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
      if (nx) {
        var attr = ['data-tab', 'data-sub', 'data-view'].filter(function (x) { return nx.hasAttribute(x); })[0];
        var sel2 = '[' + attr + '="' + nx.getAttribute(attr) + '"]';
        nx.click(); var again = document.querySelector(sel2); if (again) again.focus();
      }
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('[data-f]')) { setFilter(t.getAttribute('data-f'), t.value); return; }
    if (t.matches('[data-date]')) {
      var f = F(), from = t.getAttribute('data-date') === 'from' ? t.value : f.from, to = t.getAttribute('data-date') === 'to' ? t.value : f.to;
      var err = validateRange(parseDate(from), parseDate(to));
      state.err = err; if (!err) { f.from = from; f.to = to; state.page = 1; }
      render(); return;
    }
    if (t.matches('[data-pagesize]')) { state.pageSize = +t.value; state.page = 1; renderTabOnly(); return; }
    if (t.matches('[data-proto-persona]')) { lsSet(LS.persona, t.value); state.simId = ''; lsSet(LS.verComo, ''); state.tab = null; state.f = {}; render(); return; }
    if (t.matches('[data-vercomo]')) { state.simId = t.value; lsSet(LS.verComo, t.value); state.tab = null; state.f = {}; render(); return; }
  });
  function onPersona() { state.tab = null; state.f = {}; render(); }
  window.addEventListener('mmproto:persona', onPersona);
  document.addEventListener('mmproto:persona', function (e) { if (e.bubbles) return; onPersona(); });
  window.addEventListener('mmproto:theme', function () { /* colores por CSS: nada que recalcular */ });

  /* ------------------------------------------------------------------ */
  generate();
  readUrl();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
  window.MMReportes = { CONVS: CONVS, CAMPAIGNS: CAMPAIGNS, TEMPLATE_SENDS: TEMPLATE_SENDS, actor: actor, grant: grant, render: render };
})();
