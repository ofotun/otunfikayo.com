/**
 * Google Analytics 4 for otunfikayo.com.
 *
 * Consent first: no script load, no cookies and no requests to Google happen
 * before the visitor accepts analytics. Rejected or withdrawn consent stops
 * collection immediately and deletes Google Analytics cookies. Nothing is
 * queued while consent is absent.
 */
(function () {
  "use strict";

  var MEASUREMENT_ID = "G-NNHKTNMZMV";
  var PRODUCTION_HOSTS = ["otunfikayo.com", "www.otunfikayo.com"];
  var CONSENT_KEY = "of_analytics_consent";
  // About six months.
  var CONSENT_MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000;
  var ERROR_TYPES = [
    "validation",
    "network",
    "server",
    "authentication",
    "download",
    "script",
  ];

  var isProduction =
    PRODUCTION_HOSTS.indexOf(window.location.hostname) !== -1 ||
    window.OF_ANALYTICS_FORCE_PRODUCTION === true;

  var state = {
    consented: false,
    scriptLoaded: false,
    pageViewSent: false,
    scrollMarks: {},
    activeSeconds: 0,
    milestones: {},
  };

  // --- URL hygiene: never send query strings or fragments to Google. ---

  function cleanUrl(url) {
    if (!url) return undefined;
    try {
      var parsed = new URL(url, window.location.origin);
      return parsed.origin + parsed.pathname;
    } catch (err) {
      return undefined;
    }
  }

  function cleanPath(url) {
    var cleaned = cleanUrl(url);
    if (!cleaned) return undefined;
    try {
      return new URL(cleaned).pathname;
    } catch (err) {
      return undefined;
    }
  }

  // --- Consent storage. ---

  function readConsent() {
    try {
      var raw = window.localStorage.getItem(CONSENT_KEY);
      if (!raw) return null;
      var stored = JSON.parse(raw);
      if (stored && (stored.status === "granted" || stored.status === "denied")) {
        if (Date.now() - stored.ts > CONSENT_MAX_AGE_MS) return null;
        return stored.status;
      }
    } catch (err) {
      /* fall through */
    }
    return null;
  }

  function writeConsent(status) {
    try {
      window.localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({ status: status, ts: Date.now() })
      );
    } catch (err) {
      /* storage unavailable; consent simply is not remembered */
    }
  }

  function deleteAnalyticsCookies() {
    var cookies = document.cookie ? document.cookie.split(";") : [];
    cookies.forEach(function (part) {
      var name = part.split("=")[0].trim();
      if (!name) return;
      // Google Analytics cookies all carry the _ga prefix.
      if (name.indexOf("_ga") === 0) {
        var host = window.location.hostname;
        document.cookie = name + "=; Max-Age=0; path=/";
        document.cookie = name + "=; Max-Age=0; path=/; domain=" + host;
        if (host.indexOf("www.") === 0) {
          document.cookie =
            name + "=; Max-Age=0; path=/; domain=" + host.slice(4);
        }
      }
    });
  }

  // --- Google Analytics loading and event dispatch. ---

  function loadAnalytics() {
    if (state.scriptLoaded || !state.consented || !isProduction) return;
    state.scriptLoaded = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
      window.dataLayer.push(arguments);
    };

    var script = document.createElement("script");
    script.async = true;
    script.src =
      "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
    document.head.appendChild(script);

    gtag("js", new Date());
    gtag("config", MEASUREMENT_ID, {
      // Page views are sent manually, once, with sanitised locations.
      send_page_view: false,
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  }

  function track(name, params) {
    if (!state.consented || !isProduction || typeof window.gtag !== "function") {
      return;
    }
    var payload = params || {};
    if ("page_location" in payload) payload.page_location = cleanUrl(payload.page_location);
    if ("page_referrer" in payload) payload.page_referrer = cleanUrl(payload.page_referrer);
    if ("destination_path" in payload) {
      var cleaned = cleanUrl(payload.destination_path);
      if (cleaned) {
        try {
          var dest = new URL(cleaned);
          payload.destination_path =
            dest.hostname === window.location.hostname ? dest.pathname : cleaned;
        } catch (err) {
          payload.destination_path = cleaned;
        }
      }
    }
    gtag("event", name, payload);
  }

  function sendPageView() {
    if (state.pageViewSent) return;
    state.pageViewSent = true;
    track("page_view", {
      page_location: window.location.href,
      page_referrer: document.referrer || undefined,
    });
  }

  function exception(errorType, errorContext) {
    if (ERROR_TYPES.indexOf(errorType) === -1) return;
    track("exception", {
      error_type: errorType,
      error_context: errorContext || "page",
    });
  }

  // --- Consent banner. ---

  function buildBanner() {
    var banner = document.createElement("div");
    banner.className = "consent-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Analytics cookies");
    banner.hidden = true;

    var inner = document.createElement("div");
    inner.className = "consent-inner";

    var text = document.createElement("p");
    text.textContent =
      "We would like to use Google Analytics cookies to understand how this site is used, so we can improve it. Nothing is collected unless you accept.";

    var actions = document.createElement("div");
    actions.className = "consent-actions";

    var accept = document.createElement("button");
    accept.type = "button";
    accept.className = "btn btn-primary";
    accept.textContent = "Accept analytics";

    var reject = document.createElement("button");
    reject.type = "button";
    reject.className = "btn btn-primary";
    reject.textContent = "Reject analytics";

    actions.appendChild(accept);
    actions.appendChild(reject);
    inner.appendChild(text);
    inner.appendChild(actions);
    banner.appendChild(inner);

    accept.addEventListener("click", function () {
      writeConsent("granted");
      hideBanner();
      state.consented = true;
      loadAnalytics();
      sendPageView();
    });

    reject.addEventListener("click", function () {
      writeConsent("denied");
      hideBanner();
      stopCollection();
    });

    return banner;
  }

  function hideBanner() {
    var banner = document.querySelector(".consent-banner");
    if (banner) banner.hidden = true;
  }

  function showBanner() {
    var banner = document.querySelector(".consent-banner");
    if (!banner) return;
    banner.hidden = false;
    var accept = banner.querySelector("button");
    if (accept) accept.focus();
  }

  function stopCollection() {
    state.consented = false;
    state.pageViewSent = false;
    deleteAnalyticsCookies();
  }

  function addFooterControl() {
    var footerNav = document.querySelector(".footer-nav");
    if (!footerNav) return;
    var li = document.createElement("li");
    var button = document.createElement("button");
    button.type = "button";
    button.className = "consent-reopen";
    button.textContent = "Cookie settings";
    button.addEventListener("click", showBanner);
    li.appendChild(button);
    footerNav.appendChild(li);
  }

  // --- Automatic behaviour. ---

  function setupScrollTracking() {
    window.addEventListener(
      "scroll",
      function () {
        var doc = document.documentElement;
        var height = doc.scrollHeight - window.innerHeight;
        if (height <= 0) return;
        var percent = Math.min(100, Math.round(((window.scrollY / height) * 100) / 25) * 25);
        [25, 50, 75, 100].forEach(function (mark) {
          if (percent >= mark && !state.scrollMarks[mark]) {
            state.scrollMarks[mark] = true;
            track("scroll_depth", { percent_scrolled: mark });
          }
        });
      },
      { passive: true }
    );
  }

  function setupEngagementTracking() {
    window.setInterval(function () {
      if (document.visibilityState !== "visible") return;
      state.activeSeconds += 1;
      [15, 30, 60, 120].forEach(function (mark) {
        if (state.activeSeconds >= mark && !state.milestones[mark]) {
          state.milestones[mark] = true;
          track("engagement_milestone", { active_seconds: mark });
        }
      });
    }, 1000);
  }

  function placementFor(el) {
    if (el.closest(".site-header")) return "header";
    if (el.closest(".site-footer")) return "footer";
    if (el.closest(".modal")) return "modal";
    return "main";
  }

  function isInternal(href) {
    try {
      var url = new URL(href, window.location.origin);
      return url.hostname === window.location.hostname;
    } catch (err) {
      return false;
    }
  }

  function crossSiteHost(href) {
    try {
      var host = new URL(href, window.location.origin).hostname;
      if (host === "mbddbook.com" || host === "www.mbddbook.com") return "mbddbook.com";
      if (host === "bisonel.com" || host === "www.bisonel.com") return "bisonel.com";
    } catch (err) {
      /* not a parseable url */
    }
    return null;
  }

  function classifyClick(el) {
    var forced = el.closest("[data-ga-event]");
    if (forced) {
      var params = {
        placement: placementFor(forced),
      };
      var enquiryType = forced.getAttribute("data-ga-enquiry-type");
      if (enquiryType) params.enquiry_type = enquiryType;
      var resourceType = forced.getAttribute("data-ga-resource-type");
      if (resourceType) params.resource_type = resourceType;
      var href = forced.getAttribute("href");
      if (href) params.destination_path = href;
      return { name: forced.getAttribute("data-ga-event"), params: params };
    }

    var anchor = el.closest("a[href]");
    if (!anchor) return null;
    var link = anchor.getAttribute("href") || "";

    if (link.indexOf("mailto:") === 0) {
      return {
        name: "contact_click",
        params: {
          placement: placementFor(anchor),
          contact_method: "email",
          destination_path: link,
        },
      };
    }
    if (link.indexOf("tel:") === 0) {
      return {
        name: "contact_click",
        params: {
          placement: placementFor(anchor),
          contact_method: "telephone",
          destination_path: link,
        },
      };
    }

    try {
      var url = new URL(link, window.location.origin);
      var host = url.hostname.replace(/^www\./, "");

      if (host === "linkedin.com") {
        return {
          name: "contact_click",
          params: {
            placement: placementFor(anchor),
            contact_method: "linkedin",
            destination_path: link,
          },
        };
      }
      if (host === "linktr.ee") {
        return {
          name: "contact_click",
          params: {
            placement: placementFor(anchor),
            contact_method: "linktree",
            destination_path: link,
          },
        };
      }
      if (host === "mbddbook.com" && url.pathname.indexOf("/tool/") === 0) {
        return {
          name: "book_resource_click",
          params: {
            placement: placementFor(anchor),
            resource_type: "mbdd_tool",
            destination_path: link,
          },
        };
      }
      if (host === "mbddbook.com" || host === "bisonel.com") {
        return {
          name: "cross_site_click",
          params: {
            placement: placementFor(anchor),
            destination_path: link,
          },
        };
      }
      if (url.hostname === window.location.hostname) {
        return {
          name: "navigation_click",
          params: {
            placement: placementFor(anchor),
            destination_path: link,
          },
        };
      }
      return {
        name: "outbound_click",
        params: {
          placement: placementFor(anchor),
          destination_path: link,
        },
      };
    } catch (err) {
      return null;
    }
  }

  function setupClickTracking() {
    document.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var hit = classifyClick(target);
      if (hit && hit.name) track(hit.name, hit.params);
    });
  }

  function setupFaqTracking() {
    document.querySelectorAll("details.faq-item").forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (item.open) {
          track("content_expand", { resource_type: "coaching_faq" });
        }
      });
    });
  }

  // Fixed-category script errors only. Never send messages, stacks or URLs.
  window.addEventListener("error", function () {
    exception("script", "page");
  });

  // --- Boot. ---

  function init() {
    document.body.appendChild(buildBanner());
    addFooterControl();

    var stored = readConsent();
    if (stored === "granted") {
      state.consented = true;
      loadAnalytics();
      sendPageView();
    } else if (stored === null) {
      showBanner();
    }

    setupScrollTracking();
    setupEngagementTracking();
    setupClickTracking();
    setupFaqTracking();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Public surface for page scripts (coaching booking flow) and tests.
  window.OFAnalytics = {
    track: track,
    exception: exception,
    reopenConsent: showBanner,
    sanitise: cleanUrl,
  };
})();
