(() => {
  "use strict";

  const config = window.SITE_CONFIG || {};
  const metrikaId = String(config.yandexMetricaId || "").trim();
  const consentStorageKey = "chensky-analytics-consent-v1";

  const header = document.querySelector(".site-header");
  const navToggle = document.querySelector(".nav-toggle");
  const cookieBanner = document.getElementById("cookie-banner");

  let menuOpen = false;

  function setMenu(open) {
    if (!header || !navToggle) return;
    menuOpen = open;
    header.classList.toggle("is-open", menuOpen);
    navToggle.setAttribute("aria-expanded", String(menuOpen));
    navToggle.setAttribute("aria-label", menuOpen ? "Закрыть меню" : "Открыть меню");
  }

  if (header && navToggle) {
    navToggle.addEventListener("click", () => setMenu(!menuOpen));

    header.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (link) setMenu(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menuOpen) {
        setMenu(false);
        navToggle.focus();
      }
    });

    document.addEventListener("click", (event) => {
      if (menuOpen && !header.contains(event.target)) setMenu(false);
    });

    const desktop = window.matchMedia("(min-width: 901px)");
    desktop.addEventListener("change", (event) => {
      if (event.matches && menuOpen) setMenu(false);
    });
  }

  function updateHeaderShadow() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }

  updateHeaderShadow();
  window.addEventListener("scroll", updateHeaderShadow, { passive: true });

  function initCarousels() {
    document.querySelectorAll("[data-carousel]").forEach((carousel) => {
      const track = carousel.querySelector("[data-carousel-track]");
      const previous = carousel.querySelector("[data-carousel-prev]");
      const next = carousel.querySelector("[data-carousel-next]");

      if (!track || !previous || !next) return;

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      let frame = 0;

      function updateControls() {
        const maxScroll = track.scrollWidth - track.clientWidth;
        previous.disabled = track.scrollLeft <= 1;
        next.disabled = maxScroll <= 1 || track.scrollLeft >= maxScroll - 1;
      }

      function scheduleUpdate() {
        if (frame) return;
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          updateControls();
        });
      }

      function scrollByCard(direction) {
        const firstItem = track.querySelector("li");
        if (!firstItem) return;

        const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
        const step = firstItem.getBoundingClientRect().width + gap;
        const behavior = reducedMotion.matches ? "auto" : "smooth";

        track.scrollBy({ left: step * direction, behavior });
      }

      previous.addEventListener("click", () => scrollByCard(-1));
      next.addEventListener("click", () => scrollByCard(1));
      track.addEventListener("scroll", scheduleUpdate, { passive: true });
      track.addEventListener("keydown", (event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          scrollByCard(1);
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          scrollByCard(-1);
        }
      });

      track.addEventListener(
        "wheel",
        (event) => {
          if (event.ctrlKey) return;
          if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

          const maxScroll = track.scrollWidth - track.clientWidth;
          if (maxScroll <= 1) return;

          const multiplier =
            event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? track.clientWidth : 1;
          const delta = event.deltaY * multiplier;
          if (!delta) return;

          const canMove = delta > 0 ? track.scrollLeft < maxScroll - 1 : track.scrollLeft > 1;
          if (!canMove) return;

          event.preventDefault();
          track.scrollBy({ left: delta, behavior: "auto" });
        },
        { passive: false }
      );

      if ("ResizeObserver" in window) {
        new ResizeObserver(scheduleUpdate).observe(track);
      } else {
        window.addEventListener("resize", scheduleUpdate);
      }

      updateControls();
    });
  }

  let metrikaLoaded = false;
  let bookingTracked = false;

  function reachGoal(name, detail) {
    if (!metrikaId || !metrikaLoaded || typeof window.ym !== "function") return;
    window.ym(metrikaId, "reachGoal", name, detail ? { detail } : undefined);
  }

  function trackBookingView() {
    if (bookingTracked) return;
    const booking = document.getElementById("booking");
    if (!booking) return;

    if (!("IntersectionObserver" in window)) {
      bookingTracked = true;
      reachGoal("booking_view");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          bookingTracked = true;
          reachGoal("booking_view");
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );

    observer.observe(booking);
  }

  function loadMetrika() {
    if (!metrikaId || metrikaLoaded) return;

    window.ym =
      window.ym ||
      function queuedYm() {
        (window.ym.q = window.ym.q || []).push(arguments);
      };

    const existing = document.querySelector('script[data-metrika="1"]');
    if (!existing) {
      const script = document.createElement("script");
      script.async = true;
      script.dataset.metrika = "1";
      script.src = "https://mc.yandex.ru/metrika/tag.js";
      document.head.appendChild(script);
    }

    window.ym(metrikaId, "init", {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false,
    });

    metrikaLoaded = true;
    trackBookingView();
  }

  function readConsent() {
    try {
      return window.localStorage.getItem(consentStorageKey);
    } catch (_error) {
      return null;
    }
  }

  function writeConsent(value) {
    try {
      window.localStorage.setItem(consentStorageKey, value);
    } catch (_error) {
      // Если localStorage недоступен, решение действует только до перезагрузки.
    }
  }

  function hideCookieBanner() {
    if (cookieBanner) cookieBanner.hidden = true;
  }

  function initAnalytics() {
    if (!metrikaId) return;

    const storedConsent = readConsent();

    if (storedConsent === "accepted") {
      loadMetrika();
      return;
    }

    if (storedConsent === "declined") return;

    if (cookieBanner) {
      cookieBanner.hidden = false;

      cookieBanner.addEventListener("click", (event) => {
        const button = event.target.closest("[data-consent]");
        if (!button) return;

        const value = button.dataset.consent;
        if (value !== "accepted" && value !== "declined") return;

        writeConsent(value);
        hideCookieBanner();

        if (value === "accepted") loadMetrika();
      });
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-goal]");
    if (!target) return;

    reachGoal(target.dataset.goal, target.dataset.goalDetail || undefined);
  });

  initCarousels();
  initAnalytics();
})();
