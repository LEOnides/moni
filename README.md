# Prototipo · Back office Moni

Prototipo HTML estático del back office de Moni (MultiMoney MX). Datos ficticios.

- `prototipo-propuesta/`: la propuesta, con el design system oficial de MultiMoney (`mm-design-tokens`, edición Internal Products; gráficas con la edición data), tipografía Figtree y modo oscuro.
- `negocio/`: versión para los equipos de Atención a clientes y Ampliaciones. Solo la propuesta, con portada y selector de persona; sin comparador con producción.
- `prototipo-base-prod/`: réplica de cómo se ve hoy. El conmutador **Hoy | Propuesta** de cada pantalla salta entre ambas.

## Publicar con GitHub Pages
Settings → Pages → Source: *Deploy from a branch* → Branch `main` / `(root)`.
La URL queda en `https://<usuario>.github.io/<repo>/`.

El sitio pide no ser indexado (`robots.txt` y `noindex`), pero cualquiera con la URL puede verlo.
