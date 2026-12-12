# SEO Changelog — wearepicante.com

Rama de trabajo: `seo/plan-dic-2026`
Plan de referencia: `PLAN-SEO-wearepicante.md` (auditoría del 11 dic 2026)

---

## Sección 0 — Exploración del repositorio

- **Stack y framework:** Sitio estático en HTML, CSS y JavaScript vanilla (sin framework de frontend ni bundler). Desplegado en Vercel.
- **Router y redirects:** Configurados en `vercel.json` (`rewrites` para URLs limpias sin `.html` y `redirects` 301).
- **Páginas principales:**
  - `index.html` (Home de Picante Studio; ES/EN en la misma URL mediante `i18n.js` y `localStorage`).
  - `pulse.html` (`/pulse`, ES) y `en/pulse.html` (`/en/pulse`, EN).
  - `reportes.html` (`/reportes`, ES/EN inline).
  - Legales: `pulse-privacidad.html`, `pulse-terminos.html`, `reportes-privacidad.html` (no se tocan).
- **Blog y motor:**
  - Los posts viven como HTML estático generado en `blog/*.html` (41 archivos: 39 artículos + `index.html` + `pulse.html`) y `en/blog/*.html` (40 archivos: 38 artículos + `index.html` + `pulse.html`).
  - El generador vive en `motor/` (TypeScript + `@anthropic-ai/sdk`). Plantillas en `motor/src/render/template.ts` y `motor/src/render/blogIndex.ts`. Estado histórico en `motor/data/state.json`.
- **Sitemap y robots:**
  - `sitemap.xml` se genera desde `motor/src/render/sitemap.ts` (actualmente usa `today` como `lastmod` global y no incluye `xhtml:link` hreflang).
  - `robots.txt` y `llms.txt` en la raíz del repositorio (actualmente apuntan a `https://wearepicante.com` sin `www`).
- **`<head>` y GTM:**
  - Cada HTML incluye su propio `<head>` con `GTM-M9Z9WLK4` ya instalado.
  - En la home, `app.js` maneja tracking y el formulario corto (`contactMiniForm`).

---

## Fase 1 — Medición de leads

- [x] **1.1–1.6 Helper único `tracking.js` y eventos `dataLayer`:**
  - Creado `tracking.js` con `window.trackLead(type, extra)` (empuja `generate_lead` con `lead_type` y `page_path`) y `window.trackSignUpStart(product, extra)` (empuja `sign_up_start` con `product` y `page_path`).
  - Delegación única de clics para `wa.me` / `api.whatsapp.com` (`whatsapp`), `calendar.google.com` y `#calendar-scheduling-button` (`calendar`), y `app.wearepicante.com/registro` / `[data-signup-product]` (`sign_up_start` con `pulse` o `reportes`).
  - `app.js` conectado a `window.trackLead("form")` al envío exitoso del formulario `contactMiniForm`.
  - Cargado `/tracking.js` en `index.html`, `pulse.html`, `en/pulse.html`, `reportes.html`, los 81 HTML existentes del blog (`blog/*.html` y `en/blog/*.html`) y las plantillas del motor (`motor/src/render/template.ts` y `blogIndex.ts`).
  - Listo para los lead magnets de Fase 3 (`geo_audit`, `cac_calculator`, `zone_scan`).
- [x] **1.7 Guía GTM/GA4:** Creado `docs/GTM-SETUP.md` con variables, activadores, etiquetas GA4 y eventos clave para `GTM-M9Z9WLK4`.

---

## Fase 2 — Limpieza técnica

- [x] **2.1 Host canónico `https://www.wearepicante.com`:** Añadido redirect 301 de `wearepicante.com/*` → `www.wearepicante.com/*` en `vercel.json`. Actualizados canonical, Open Graph, JSON-LD, `robots.txt`, `llms.txt`, `sitemap.xml`, `motor/src/config/env.ts` y `.github/workflows/blog.yml` (91 archivos).
- [x] **2.2 URLs sin `.html`:** Unificados enlaces internos en `reportes.html`, `pulse.html` y `en/pulse.html` hacia `/`, `/pulse`, `/en/pulse` y `/reportes` (los 301 de `.html` ya están activos en `vercel.json`).
- [x] **2.3 Enlaces rotos:** Escaneados todos los enlaces internos de las 85 páginas HTML. Único enlace roto encontrado: `/en/blog/what-is-geo`. Creada la página `en/blog/what-is-geo.html` con paridad completa respecto a `/blog/que-es-geo`.
- [x] **2.4–2.5 Sitemap y hreflang:** Actualizado `motor/src/render/sitemap.ts` y regenerado `sitemap.xml` (93 URLs) con `lastmod` real por archivo/post (no fecha global) y `xhtml:link` hreflang `es`, `en` y `x-default`. Verificado hreflang en `<head>` de todas las parejas ES/EN.
- [x] **2.6 Schema JSON-LD:** Inyectado `Organization` ("Picante Studio", `url`, `logo`, `sameAs` con `{{TODO_MATEO}}`) en las 86 páginas del sitio. `Article`, `FAQPage` y `BreadcrumbList` verificados en artículos.
- [x] **2.7 Autoría:** Creadas las páginas `/autores/mateo-zuluaga`, `/autores/ignacio-aranciaga`, `/en/authors/mateo-zuluaga` y `/en/authors/ignacio-aranciaga` con rewrites en `vercel.json`. Actualizado el autor en los 77 artículos del blog (ES/EN) a `Person` (Mateo Zuluaga por defecto).
- [x] **2.8 Home:** Añadido subtítulo visible de categoría en ES (*"Agencia de growth y performance para marcas en LATAM, USA y España."*) y EN (*"Growth & performance agency for brands in LATAM, the US and Spain."*) manteniendo el H1 creativo. El enlace "Servicios" se mantiene en `#servicios` hasta crear `/servicios` en Fase 3 para evitar 404.
- [x] **2.9 `robots.txt`:** Verificado `Allow: /` para todos los bots (incluidos GPTBot, PerplexityBot, ClaudeBot, Google-Extended) y `Sitemap: https://www.wearepicante.com/sitemap.xml`.
- [x] **2.10 `llms.txt`:** Actualizado con `https://www.wearepicante.com`, lista de servicios y enlaces a guías pilar ES/EN.

---

## Fase 3 — Páginas comerciales y CTA

- [x] **3.1 Páginas de servicio (ES + EN):** Creados los índices `/servicios` y `/en/services` y las 5 páginas de servicio en ES y EN (`performance-paid-media`, `contenido-con-ia` / `ai-content-production`, `consultoria-geo-aeo` / `geo-aeo-consulting`, `estrategia-branding` / `strategy-branding`, `desarrollo-web` / `web-development`) con schema `Service`, `FAQPage`, `BreadcrumbList`, `Organization`, formulario + WhatsApp + lead magnet y artículos relacionados.
- [x] **3.2 Casos de éxito (ES + EN):** Creados `/casos`, `/en/cases` y 3 plantillas de casos ES/EN con `{{TODO_MATEO}}`. Actualizados los enlaces de la home "Servicios" (`/servicios`) y "Casos" (`/casos`).
- [x] **3.3 Lead magnets y TopicCTA:** Creados `/auditoria-geo` (`/en/geo-audit`) y `/calculadora-cac` (`/en/cac-calculator`) conectados a `trackLead("geo_audit")` y `trackLead("cac_calculator")`. Actualizados los CTA de los 78 artículos del blog según su tema (`geo`, `paid`, `content`, `branding`, `pulse`).

---

## Fase 4 — Blog

- [x] **4.1 Quick wins de CTR:** Reescritos `title` y `meta description` en `como-hacer-que-chatgpt-recomiende-tu-marca` (ES/EN), `estructura-campanas-meta-ads-escalar` (ES/EN), `/reportes`, `como-entrar-pack-3-google-maps` ("pack de 3 de Google") y `google-maps-3-pack-how-to-rank` ("Google 3 pack").
- [x] **4.2 Enlazado interno y pilar GEO:** Convertidos `/blog/que-es-geo` y `/en/blog/what-is-geo` en pilares con enlaces a los 7 artículos del clúster GEO. Añadidos bloques de "Lecturas relacionadas" en los 84 artículos activos priorizando las URLs sin indexar.
- [x] **4.3 Fusiones con 301:** Creados los 3 pilares fusionados ES/EN (`sistema-de-contenido-con-ia` / `ai-content-system`, `como-responder-resenas-google` / `how-to-respond-google-reviews`, `rutina-reputacion-google-business-profile` / `google-business-profile-reputation-routine`) con 16 redirects 301 en `vercel.json`.
- [x] **4.4 Separar Pulse:** Movidos los 16 artículos ES y 16 EN de Pulse a `/pulse/blog/:slug` y `/en/pulse/blog/:slug` con redirects 301 en `vercel.json`, y actualizados los índices y teasers de Pulse.
- [x] **4.5 Top 3 Maps:** Reforzados `google-maps-3-pack-how-to-rank`, `por-que-mi-negocio-no-aparece-google-maps` y `business-not-showing-google-maps` con checklist operativo y `{{TODO_MATEO}}` para capturas y datos de Pulse.

---

## Fase 5 — Contenido nuevo de intención comercial (borradores)

- [x] Creados 14 borradores `noindex` en `drafts/es/` y `drafts/en/` (costos de agencia en LATAM, agencia vs. equipo interno, checklist para elegir agencia, y páginas de mercado para Colombia, México, España y marcas latinas en USA).
- [x] Creado `docs/CONTENIDO.md` con la regla de pausar temas genéricos y enfocar la cadencia en casos, decisión y Pulse.

---

## Verificación final

- [x] `sitemap.xml` regenerado con 107 URLs válidas, 0 errores, sin URLs que redirigen, con `lastmod` real por página y `xhtml:link` hreflang.
- [x] 60 redirects 301 verificados con destino 200 OK y documentados en `docs/REDIRECTS.md`.
- [x] JSON-LD validado (0 errores) en `index.html`, `servicios/performance-paid-media.html` y `blog/que-es-geo.html`.

---

## Aplicación de datos TODO (11 dic 2026)

### Aplicado en código

- `Organization.sameAs`: dejado vacío (`[]`) en ~120 páginas. No se inventaron URLs.
- Autor Mateo: cargo y bio ES/EN aplicados. Foto y LinkedIn siguen en `{{TODO_MATEO}}`.
- Caso Pulse multi-sucursal (`/casos/caso-reputacion-multi-sucursal` y EN): cifras verificables publicadas con descripción genérica ("cadena gastronómica de 29 sucursales"). Nombre "Don Antonio" pendiente de autorización.
- Artículos top Maps: insertado el dato agregado genérico de Pulse; capturas siguen en `{{TODO_MATEO}}`.
- `docs/GTM-SETUP.md`: IDs oficiales `G-M2WQ17S7FQ` / `GTM-M9Z9WLK4`, nombres exactos de variables/activadores/etiquetas y estado real (variables y activadores hechos; faltan las 2 etiquetas GA4 + publicar).

### Lista consolidada de `{{TODO_MATEO}}` pendiente

1. **`Organization.sameAs`:** LinkedIn empresa, Instagram, Clutch, DesignRush, GBP (crear perfiles si no existen; no usar Picante Creative de DesignRush).
2. **Mateo:** foto de perfil + URL LinkedIn. (Cargo/bio ya aplicados; confirmar OK o editar).
3. **Ignacio Aranciaga:** cargo, bio ES/EN, foto, LinkedIn.
4. **Asignación de autoría:** qué artículos firma Ignacio (hoy todos Mateo).
5. **Caso 1:** autorización para nombrar "Don Antonio" (hoy genérico).
6. **Caso 2 Neko Sushi (Meta):** confirmar autorización, desde qué mes lo gestiona Picante y validar el cambio de evento/medición antes de publicar ROAS. Mientras tanto `{{TODO_MATEO}}`.
7. **Caso 3:** falta proponer un tercer caso con resultados verificables.
8. **Capturas Pulse** para los 3 artículos top de Maps.
9. **Rangos de precio** borrador LATAM + presupuesto mínimo FAQ Performance.
10. **Manual:** crear etiquetas GA4 en GTM y publicar; dimensión `lead_type` en GA4; propiedad de dominio Search Console `wearepicante.com`.

## Higiene + sameAs (11 dic 2026)

- `Organization.sameAs` en ~116 páginas: LinkedIn `picanteagency` + Instagram `@somos_picante` + GBP Maps (`cid=10090516917051176946`).
- Sitemap: quitados stubs de casos (noindex) y páginas de Ignacio (vacías).
- `robots.txt` + header Vercel: bloqueo/noindex de `/drafts/`.
- Typo FAQ Performance (`datos reales..` → `datos reales.`).
- GTM en stubs de casos; `tracking.js` en legales Pulse/Reportes.
