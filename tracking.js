/* =========================================================
   Picante Studio — Unified Lead & Sign-up Tracking (dataLayer)
   ========================================================= */
(function () {
  "use strict";

  function pushDataLayer(payload) {
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(payload);
    } catch (_) {}
  }

  /**
   * Helper único para eventos de lead.
   * @param {'form'|'whatsapp'|'calendar'|'geo_audit'|'cac_calculator'|'zone_scan'|string} type
   * @param {Record<string, unknown>} [extra]
   */
  function trackLead(type, extra) {
    if (!type) return;
    pushDataLayer(
      Object.assign(
        {
          event: "generate_lead",
          lead_type: type,
          page_path: window.location.pathname,
        },
        extra || {}
      )
    );
  }

  /**
   * Helper para inicio de registro en productos (Pulse / Reportes).
   * @param {'pulse'|'reportes'} product
   * @param {Record<string, unknown>} [extra]
   */
  function trackSignUpStart(product, extra) {
    if (!product) return;
    pushDataLayer(
      Object.assign(
        {
          event: "sign_up_start",
          product: product,
          page_path: window.location.pathname,
        },
        extra || {}
      )
    );
  }

  window.trackLead = trackLead;
  window.trackSignUpStart = trackSignUpStart;

  function inferProduct() {
    var path = window.location.pathname.toLowerCase();
    if (path.indexOf("/pulse") !== -1) return "pulse";
    if (path.indexOf("/reportes") !== -1) return "reportes";
    return null;
  }

  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest("#calendar-scheduling-button")) {
      trackLead("calendar");
      return;
    }

    var link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!link) return;

    var href = link.getAttribute("href") || "";
    var lower = href.toLowerCase();

    if (lower.indexOf("wa.me") !== -1 || lower.indexOf("api.whatsapp.com") !== -1) {
      trackLead("whatsapp");
      return;
    }

    if (lower.indexOf("calendar.google.com") !== -1) {
      trackLead("calendar");
      return;
    }

    var explicitProduct = link.getAttribute("data-signup-product");
    if (explicitProduct === "pulse" || explicitProduct === "reportes") {
      trackSignUpStart(explicitProduct);
      return;
    }

    if (lower.indexOf("app.wearepicante.com/registro") !== -1) {
      var product = inferProduct();
      if (product) trackSignUpStart(product);
    }
  });
})();
