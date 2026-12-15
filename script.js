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
      const viewport = carousel.querySelector("[data-carousel-viewport]");
      const previous = carousel.querySelector("[data-carousel-prev]");
      const next = carousel.querySelector("[data-carousel-next]");
      const toggle = carousel.querySelector("[data-carousel-toggle]");

      if (!track || !viewport || !previous || !next || !toggle) return;

      const originals = Array.from(track.children);
      const count = originals.length;
      if (!count) return;

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      let position = count;
      let animating = false;
      let settleTimer = 0;
      let dragging = false;
      let dragStartX = 0;
      let dragStartTranslate = 0;
      let dragTranslate = 0;
      let hoverPaused = false;
      let focusPaused = false;
      let userPaused = reducedMotion.matches;

      function cloneItem(item) {
        const clone = item.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        clone.inert = true;
        return clone;
      }

      const before = document.createDocumentFragment();
      originals.forEach((item) => before.appendChild(cloneItem(item)));
      const after = document.createDocumentFragment();
      originals.forEach((item) => after.appendChild(cloneItem(item)));
      track.insertBefore(before, track.firstChild);
      track.appendChild(after);

      function getGap() {
        return Number.parseFloat(getComputedStyle(track).columnGap) || 0;
      }

      function getStep() {
        const firstItem = track.querySelector("li");
        return firstItem ? firstItem.getBoundingClientRect().width + getGap() : 0;
      }

      function getVisibleCount() {
        const firstItem = track.querySelector("li");
        if (!firstItem) return 1;

        const step = getStep();
        if (step <= 0) return 1;

        return Math.max(1, Math.round((viewport.clientWidth + getGap()) / step));
      }

      function getMaxPosition() {
        return track.children.length - getVisibleCount();
      }

      function renderPosition(animate) {
        if (!animate) carousel.classList.add("is-repositioning");
        track.style.transform = `translate3d(${-position * getStep()}px, 0, 0)`;

        if (!animate) {
          void track.offsetWidth;
          carousel.classList.remove("is-repositioning");
        }
      }

      function readTranslate() {
        const value = getComputedStyle(track).transform;
        if (!value || value === "none") return 0;
        return new DOMMatrixReadOnly(value).m41;
      }

      function normalizePosition() {
        let normalized = position;
        while (normalized < count) normalized += count;
        while (normalized >= count * 2) normalized -= count;

        if (normalized !== position) {
          position = normalized;
          renderPosition(false);
        }
      }

      function finishMove() {
        if (!animating) return;
        window.clearTimeout(settleTimer);
        animating = false;
        normalizePosition();
      }

      function animateToPosition(target) {
        position = target;

        if (reducedMotion.matches) {
          animating = false;
          renderPosition(false);
          normalizePosition();
          return;
        }

        animating = true;
        renderPosition(true);
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(finishMove, 800);
      }

      function moveBy(direction) {
        if (dragging || animating) return;

        const target = position + direction;
        if (target < 0 || target > getMaxPosition()) return;
        animateToPosition(target);
      }

      function updateAutoplayButton() {
        carousel.classList.toggle("is-autoplay-paused", userPaused);
        toggle.setAttribute(
          "aria-label",
          userPaused ? "Запустить автопрокрутку" : "Остановить автопрокрутку"
        );
      }

      function onPointerDown(event) {
        if (event.pointerType === "mouse" && event.button !== 0) return;

        window.clearTimeout(settleTimer);
        animating = false;
        dragging = true;
        dragStartX = event.clientX;
        dragStartTranslate = readTranslate();
        dragTranslate = dragStartTranslate;
        carousel.classList.add("is-dragging");
        track.style.transform = `translate3d(${dragTranslate}px, 0, 0)`;
        viewport.setPointerCapture?.(event.pointerId);
      }

      function onPointerMove(event) {
        if (!dragging) return;

        const step = getStep();
        const min = -getMaxPosition() * step;
        const max = 0;
        dragTranslate = Math.max(
          min,
          Math.min(max, dragStartTranslate + (event.clientX - dragStartX))
        );
        track.style.transform = `translate3d(${dragTranslate}px, 0, 0)`;
      }

      function endDrag() {
        if (!dragging) return;

        dragging = false;
        carousel.classList.remove("is-dragging");

        const step = getStep();
        if (!step) return;

        const target = Math.max(
          0,
          Math.min(getMaxPosition(), Math.round(-dragTranslate / step))
        );
        const targetTranslate = -target * step;

        if (Math.abs(targetTranslate - dragTranslate) < 1) {
          animating = false;
          position = target;
          renderPosition(false);
          normalizePosition();
          return;
        }

        animateToPosition(target);
      }

      previous.addEventListener("click", () => moveBy(-1));
      next.addEventListener("click", () => moveBy(1));
      toggle.addEventListener("click", () => {
        userPaused = !userPaused;
        if (!userPaused) focusPaused = false;
        updateAutoplayButton();
      });

      track.addEventListener("transitionend", (event) => {
        if (event.target !== track || event.propertyName !== "transform") return;
        finishMove();
      });

      viewport.addEventListener("pointerdown", onPointerDown);
      viewport.addEventListener("pointermove", onPointerMove);
      viewport.addEventListener("pointerup", endDrag);
      viewport.addEventListener("pointercancel", endDrag);

      carousel.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") hoverPaused = true;
      });
      carousel.addEventListener("pointerleave", (event) => {
        if (event.pointerType === "mouse") hoverPaused = false;
      });
      carousel.addEventListener("focusin", (event) => {
        focusPaused = event.target.matches(":focus-visible");
      });
      carousel.addEventListener("focusout", (event) => {
        if (!carousel.contains(event.relatedTarget)) focusPaused = false;
      });
      carousel.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          moveBy(-1);
        }
        if (event.key === "ArrowRight") {
          event.preventDefault();
          moveBy(1);
        }
      });

      reducedMotion.addEventListener("change", (event) => {
        if (event.matches) {
          userPaused = true;
          updateAutoplayButton();
        }
      });

      if ("ResizeObserver" in window) {
        new ResizeObserver(() => {
          if (dragging) return;
          window.clearTimeout(settleTimer);
          animating = false;
          normalizePosition();
          renderPosition(false);
        }).observe(viewport);
      }

      updateAutoplayButton();
      renderPosition(false);

      window.setInterval(() => {
        if (userPaused || hoverPaused || focusPaused || dragging || animating || document.hidden) {
          return;
        }
        moveBy(1);
      }, 4200);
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
