(function () {
  "use strict";

  var previewLabel = window.MBDD_BOOK_PREVIEW_LABEL;
  if (previewLabel) {
    document.querySelectorAll("[data-mbdd-book-preview-label]").forEach(function (el) {
      el.textContent = previewLabel;
    });
  }

  var starterLabel = window.MBDD_STARTER_BUNDLE_LABEL;
  if (starterLabel) {
    document.querySelectorAll("[data-mbdd-starter-bundle-label]").forEach(function (el) {
      el.textContent = starterLabel;
    });
  }

  var mbddEmail = window.MBDD_ENQUIRY_EMAIL;
  if (mbddEmail) {
    document.querySelectorAll("[data-mbdd-enquiry-email]").forEach(function (el) {
      if (el.tagName === "A") {
        el.setAttribute("href", "mailto:" + mbddEmail);
      }
      if ((el.textContent || "").indexOf("@") !== -1) {
        el.textContent = mbddEmail;
      }
    });
  }

  var orderUrl = (window.MBDD_ORDER_URL || "").trim();
  document.querySelectorAll("[data-mbdd-order]").forEach(function (el) {
    if (!orderUrl) {
      if (el.tagName === "A") {
        el.removeAttribute("href");
        el.setAttribute("aria-disabled", "true");
        el.setAttribute("tabindex", "-1");
        el.addEventListener("click", function (event) {
          event.preventDefault();
        });
      } else if (el.tagName === "BUTTON") {
        el.disabled = true;
      }
      el.classList.add("is-disabled");
      return;
    }

    el.classList.remove("is-disabled");
    if (el.tagName === "A") {
      el.setAttribute("href", orderUrl);
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer");
      el.removeAttribute("aria-disabled");
      el.removeAttribute("tabindex");
    } else if (el.tagName === "BUTTON") {
      el.disabled = false;
      el.addEventListener("click", function () {
        window.open(orderUrl, "_blank", "noopener,noreferrer");
      });
    }
  });

  var header = document.querySelector(".site-header");
  var toggle = document.querySelector(".nav-toggle");
  var navList = document.querySelector(".nav-list");

  function onScroll() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (toggle && navList) {
    toggle.addEventListener("click", function () {
      var open = navList.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    navList.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        navList.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var reveals = document.querySelectorAll(".reveal");

  if (reduceMotion || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
  );

  reveals.forEach(function (el) {
    observer.observe(el);
  });
})();
