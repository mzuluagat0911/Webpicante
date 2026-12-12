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

  function hrefOf(el) {
    if (!el) return "";
    return (el.getAttribute && (el.getAttribute("href") || el.getAttribute("data-href"))) || el.href || "";
  }

  function isAppSignupUrl(href) {
    var lower = String(href || "").toLowerCase();
    if (lower.indexOf("app.wearepicante.com") === -1) return false;
    return (
      lower.indexOf("/registro") !== -1 ||
      lower.indexOf("/login") !== -1 ||
      lower.indexOf("/signup") !== -1 ||
      lower.indexOf("/sign-up") !== -1
    );
  }

  function isCalendarUrl(href) {
    var lower = String(href || "").toLowerCase();
    return lower.indexOf("calendar.google.com") !== -1;
  }

  function pathHasCalendarHost(nodes) {
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (!node || node.nodeType !== 1) continue;
      if (node.id === "calendar-scheduling-button") return true;
      if (node.id === "agenda-calendario") return true;
      if (node.classList && node.classList.contains("calendar-scheduling-wrap")) return true;
      var href = hrefOf(node);
      if (isCalendarUrl(href)) return true;
    }
    return false;
  }

  function handleInteraction(e) {
    var path = typeof e.composedPath === "function" ? e.composedPath() : [];
    if (!path.length && e.target) path = [e.target];

    // 1) Google Calendar scheduling widget (injected button / shadow path)
    if (pathHasCalendarHost(path)) {
      trackLead("calendar");
      return;
    }

    var el = e.target;
    if (el && el.closest) {
      if (el.closest("#calendar-scheduling-button, #agenda-calendario, .calendar-scheduling-wrap")) {
        trackLead("calendar");
        return;
      }
    }

    var link = el && el.closest ? el.closest("a[href]") : null;
    if (!link) {
      // Google widget sometimes renders a button, not an anchor
      for (var i = 0; i < path.length; i++) {
        var n = path[i];
        if (n && n.tagName === "A" && n.getAttribute) {
          link = n;
          break;
        }
      }
    }
    if (!link) return;

    var href = hrefOf(link);
    var lower = href.toLowerCase();

    if (lower.indexOf("wa.me") !== -1 || lower.indexOf("api.whatsapp.com") !== -1) {
      trackLead("whatsapp");
      return;
    }

    if (isCalendarUrl(href)) {
      trackLead("calendar");
      return;
    }

    var explicitProduct = link.getAttribute("data-signup-product");
    if (explicitProduct === "pulse" || explicitProduct === "reportes") {
      trackSignUpStart(explicitProduct);
      return;
    }

    // Pulse/Reportes: registro y también login (entrada a la app)
    if (isAppSignupUrl(href)) {
      var product = inferProduct();
      if (product) trackSignUpStart(product);
    }
  }

  // Capture phase: el widget de Calendar a veces corta el bubble
  document.addEventListener("click", handleInteraction, true);

  function bindCalendarButton() {
    var host = document.getElementById("calendar-scheduling-button");
    if (!host || host.getAttribute("data-track-bound") === "1") return;
    host.setAttribute("data-track-bound", "1");
    host.addEventListener(
      "click",
      function () {
        trackLead("calendar");
      },
      true
    );
  }

  function observeCalendar() {
    bindCalendarButton();
    var wrap = document.getElementById("agenda-calendario") || document.body;
    if (!wrap || typeof MutationObserver === "undefined") return;
    var obs = new MutationObserver(function () {
      bindCalendarButton();
    });
    obs.observe(wrap, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeCalendar);
  } else {
    observeCalendar();
  }
  window.addEventListener("load", bindCalendarButton);
})();
