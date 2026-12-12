# Configuración manual de GTM y GA4 — wearepicante.com

Actualizado: 11 dic 2026.

## IDs oficiales

| Pieza | ID |
|---|---|
| GTM (www.wearepicante.com) | `GTM-M9Z9WLK4` |
| GA4 propiedad "Picante", flujo "picanteweb" | `G-M2WQ17S7FQ` |
| Google Tag (referencia) | `GT-M3KF7K6H` |

El sitio empuja eventos al `dataLayer` con `tracking.js` (`window.trackLead` y `window.trackSignUpStart`).

## Eventos que emite el sitio

| Evento | Parámetros | Cuándo se dispara |
|---|---|---|
| `generate_lead` | `lead_type`, `page_path` | Formulario (`form`), WhatsApp (`whatsapp`), Google Calendar (`calendar`), lead magnets (`geo_audit`, `cac_calculator`, `zone_scan`). |
| `sign_up_start` | `product`, `page_path` | Clic a registro en Pulse (`pulse`) o Reportes (`reportes`). |

---

## Estado GTM (`GTM-M9Z9WLK4`) — 11 dic 2026

### Hecho (guardado en el espacio de trabajo por defecto, sin publicar)

Variables (tipo **Variable de capa de datos**, versión 2):

1. `DLV - lead_type` → clave `lead_type`
2. `DLV - page_path` → clave `page_path`
3. `DLV - product` → clave `product`

Activadores (tipo **Evento personalizado**, todos los eventos personalizados):

1. `CE - generate_lead` → evento `generate_lead`
2. `CE - sign_up_start` → evento `sign_up_start`

### Falta (crear, guardar, probar en Vista previa y publicar)

1. **Etiqueta `GA4 Event - generate_lead`**
   - Tipo: Google Analytics: evento de GA4
   - ID de medición: `G-M2WQ17S7FQ`
   - Nombre del evento: `generate_lead`
   - Parámetros:
     - `lead_type` → `{{DLV - lead_type}}`
     - `page_path` → `{{DLV - page_path}}`
   - Activador: `CE - generate_lead`

2. **Etiqueta `GA4 Event - sign_up_start`**
   - Tipo: Google Analytics: evento de GA4
   - ID de medición: `G-M2WQ17S7FQ`
   - Nombre del evento: `sign_up_start`
   - Parámetros:
     - `product` → `{{DLV - product}}`
     - `page_path` → `{{DLV - page_path}}`
   - Activador: `CE - sign_up_start`

3. Probar en **Vista previa (Tag Assistant)** cuando el sitio ya empuje los eventos.
4. **Publicar** el contenedor: decisión de Mateo.

Usar exactamente estos nombres de variables, activadores y etiquetas.

---

## Estado GA4 — 11 dic 2026

### Hecho

- `generate_lead` marcado como **evento clave** (sin valor predeterminado; cuenta 1 vez por evento).
- `sign_up_start` marcado como **evento clave** (misma configuración).
- Eventos clave actuales: `close_convert_lead`, `generate_lead`, `qualify_lead`, `sign_up_start`.

### Falta

Registrar `lead_type` como dimensión personalizada:

1. Admin → Definiciones personalizadas → Crear dimensión personalizada
2. Nombre: `Lead Type`
3. Alcance: Evento
4. Parámetro del evento: `lead_type`
5. (Opcional) Crear también `Product` para el parámetro `product`.

---

## Search Console — 11 dic 2026

### Falta

1. Crear **propiedad de dominio** `wearepicante.com` (cubre www y sin www).
2. Pegar el TXT `google-site-verification=...` en el DNS (todavía no se tocó el DNS).
3. Enviar el sitemap: `https://www.wearepicante.com/sitemap.xml`.
4. Tras el deploy, pedir indexación de `/servicios/*` y de las URLs sin indexar.
5. (Separado) Crear propiedad de dominio `pimenton.io` y revisar la caída de impresiones del 13–17 nov.
