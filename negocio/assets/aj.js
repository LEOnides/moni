/* aj.js — interacciones mínimas de las pantallas de Ajustes y herramientas (prototipo estático, sin red).
   Convenciones (atributos data-*):
   - Pestañas: contenedor [data-tabs="grupo"] con botones [data-tab="id"]; paneles [data-panel="grupo:id"].
     Clases activas/inactivas en data-on / data-off del botón (copiadas de prod). ?tab=id selecciona la pestaña al cargar.
   - Vistas: [data-go="grupo:id"] muestra [data-view="grupo:id"] y oculta las demás del grupo.
   - Modales: [data-open="idModal"] abre .mm-overlay#idModal; [data-close] (dentro) o clic en el fondo lo cierra. Esc cierra.
   - Switch: .mm-switch alterna aria-checked (y data-state, que usa main.css). data-target-show="id" muestra/oculta un bloque.
   - Toast: [data-toast="color|Título|Descripción"] muestra un toast como el de prod (UToast).
   - Revelar: [data-reveal="idInput"] alterna type=password/text.
   - Copiar: [data-copy] muestra toast "Copiado".
   - Menú: [data-menu="idMenu"] alterna un .mm-menu posicionado.
   - Estados de prototipo: [data-state-group="g"] botones [data-pstate="x"] muestran [data-state-view="g:x"]. */
(function () {
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  function setTab(group, id) {
    const btns = $$(`[data-tabs="${group}"] [data-tab]`);
    if (!btns.some(b => b.dataset.tab === id)) return false;
    btns.forEach(b => {
      const on = b.dataset.tab === id;
      const onC = (b.dataset.on || '').split(/\s+/).filter(Boolean);
      const offC = (b.dataset.off || '').split(/\s+/).filter(Boolean);
      b.classList.remove(...(on ? offC : onC));
      b.classList.add(...(on ? onC : offC));
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$(`[data-panel^="${group}:"]`).forEach(p => { p.hidden = p.dataset.panel !== `${group}:${id}`; });
    document.dispatchEvent(new CustomEvent('aj:tab', { detail: { group, id } }));
    return true;
  }
  function go(target) {
    const [group] = target.split(':');
    $$(`[data-view^="${group}:"]`).forEach(v => { v.hidden = v.dataset.view !== target; });
    window.scrollTo({ top: 0 });
  }
  function openModal(id) { const m = document.getElementById(id); if (m) { m.hidden = false; } }
  function closeModal(m) { if (m) m.hidden = true; }

  let toaster;
  function toast(spec) {
    const [color = 'success', title = '', desc = ''] = spec.split('|');
    if (!toaster) { toaster = document.createElement('div'); toaster.className = 'mm-toaster'; document.body.appendChild(toaster); }
    const icon = { success: 'i-check-circle-2', error: 'i-alert-circle', warning: 'i-alert-triangle', info: 'i-info', primary: 'i-check-circle-2' }[color] || 'i-info';
    const el = document.createElement('div');
    el.className = `mm-toast mm-toast--${color}${desc ? ' mm-toast--has-desc' : ''}`;
    el.innerHTML = `<svg class="mm-icon mm-toast__icon"><use href="#${icon}"/></svg><div class="mm-toast__wrap"><div class="mm-toast__title"></div>${desc ? '<div class="mm-toast__desc"></div>' : ''}</div><button type="button" class="mm-toast__close" aria-label="Cerrar"><svg class="mm-icon"><use href="#i-x"/></svg></button><div class="mm-toast__progress"><span style="--mm-progress:100%"></span></div>`;
    el.querySelector('.mm-toast__title').textContent = title;
    if (desc) el.querySelector('.mm-toast__desc').textContent = desc;
    el.querySelector('.mm-toast__close').onclick = () => el.remove();
    toaster.appendChild(el);
    const bar = el.querySelector('.mm-toast__progress > span');
    bar.style.transition = 'width 5s linear';
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.setProperty('--mm-progress', '0%'); }));
    setTimeout(() => el.remove(), 5000);
  }
  window.ajToast = toast;
  window.ajGo = go;
  window.ajOpen = openModal;

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tab],[data-go],[data-open],[data-close],.mm-switch,[data-toast],[data-reveal],[data-copy],[data-menu],[data-pstate]');
    // cerrar menús abiertos al hacer clic fuera
    $$('.aj-menu-pop:not([hidden])').forEach(m => { if (!m.contains(e.target) && !(t && t.dataset.menu === m.id)) m.hidden = true; });
    if (!t) {
      if (e.target.classList && e.target.classList.contains('mm-overlay') && !e.target.hasAttribute('data-static')) closeModal(e.target);
      return;
    }
    if (t.dataset.tab !== undefined && t.closest('[data-tabs]')) setTab(t.closest('[data-tabs]').dataset.tabs, t.dataset.tab);
    if (t.dataset.go) go(t.dataset.go);
    if (t.dataset.open) openModal(t.dataset.open);
    if (t.hasAttribute('data-close')) closeModal(t.closest('.mm-overlay'));
    if (t.classList.contains('mm-switch') && !t.disabled) {
      const v = t.getAttribute('aria-checked') !== 'true';
      t.setAttribute('aria-checked', String(v));
      t.dataset.state = v ? 'checked' : 'unchecked';
      if (t.dataset.targetShow) { const b = document.getElementById(t.dataset.targetShow); if (b) b.hidden = !v; }
      if (t.dataset.targetHide) { const b = document.getElementById(t.dataset.targetHide); if (b) b.hidden = v; }
    }
    if (t.dataset.toast) toast(t.dataset.toast);
    if (t.dataset.reveal) { const i = document.getElementById(t.dataset.reveal); if (i) i.type = i.type === 'password' ? 'text' : 'password'; }
    if (t.hasAttribute('data-copy')) toast('success|Copiado|' + (t.dataset.copy || 'Se copió al portapapeles.'));
    if (t.dataset.menu) { const m = document.getElementById(t.dataset.menu); if (m) m.hidden = !m.hidden; }
    if (t.dataset.pstate && t.closest('[data-state-group]')) {
      const g = t.closest('[data-state-group]').dataset.stateGroup;
      $$(`[data-state-group="${g}"] [data-pstate]`).forEach(b => b.setAttribute('aria-pressed', String(b === t)));
      $$(`[data-state-view^="${g}:"]`).forEach(v => { v.hidden = v.dataset.stateView !== `${g}:${t.dataset.pstate}`; });
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.mm-overlay:not([hidden])').forEach(m => { if (!m.hasAttribute('data-static')) closeModal(m); }); });

  function init() {
    $$('.mm-switch').forEach(s => { s.dataset.state = s.getAttribute('aria-checked') === 'true' ? 'checked' : 'unchecked'; });
    const q = new URLSearchParams(location.search);
    $$('[data-tabs]').forEach(g => {
      const name = g.dataset.tabs;
      const first = g.querySelector('[data-tab].is-active') || g.querySelector('[data-tab]');
      const want = q.get(name === 'main' ? 'tab' : name);
      if (!(want && setTab(name, want)) && first) setTab(name, first.dataset.tab);
    });
    $$('[data-state-group]').forEach(g => { const b = g.querySelector('[data-pstate][aria-pressed="true"]') || g.querySelector('[data-pstate]'); if (b) b.click(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
