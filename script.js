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

  function initScrollSpy() {
    if (!header) return;

    const items = [
      { id: "about", link: header.querySelector('.site-nav a[href="#about"]') },
      { id: "directions", link: header.querySelector('.site-nav a[href="#directions"]') },
      { id: "education", link: header.querySelector('.site-nav a[href="#education"]') },
      { id: "reviews", link: header.querySelector('.site-nav a[href="#reviews"]') },
      { id: "booking", link: header.querySelector('.site-header__actions a[href="#booking"]') },
    ]
      .map((item) => ({ ...item, target: document.getElementById(item.id) }))
      .filter((item) => item.target && item.link);

    if (!items.length) return;

    let frame = 0;
    let activeId = "";

    function update() {
      const headerHeight = header.getBoundingClientRect().height;
      const readingLine = headerHeight + Math.min(window.innerHeight * 0.25, 220);
      let active = null;

      items.forEach((item) => {
        if (item.target.getBoundingClientRect().top <= readingLine) active = item;
      });

      const nextId = active ? active.id : "";
      if (nextId === activeId) return;
      activeId = nextId;

      items.forEach((item) => {
        if (item === active) item.link.setAttribute("aria-current", "location");
        else item.link.removeAttribute("aria-current");
      });
    }

    function schedule() {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("load", schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    update();
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_error) {
        // Ниже — запасной вариант для браузеров без Clipboard API.
      }
    }

    const activeElement = document.activeElement;
    const holder = document.createElement("textarea");
    holder.value = text;
    holder.setAttribute("readonly", "");
    holder.setAttribute("aria-hidden", "true");
    holder.style.position = "fixed";
    holder.style.opacity = "0";
    holder.style.pointerEvents = "none";
    document.body.appendChild(holder);
    holder.select();

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (_error) {
      copied = false;
    }

    holder.remove();
    if (activeElement instanceof HTMLElement) {
      activeElement.focus({ preventScroll: true });
    }
    return copied;
  }

  function initCopyButtons() {
    const buttons = document.querySelectorAll("[data-copy]");
    if (!buttons.length) return;
    const status = document.querySelector("[data-copy-status]");

    buttons.forEach((button) => {
      let hideTimer = 0;

      button.addEventListener("click", async () => {
        const copied = await copyToClipboard(button.dataset.copy || "");
        button.classList.toggle("is-copied", copied);

        if (status) {
          status.textContent = "";
          window.setTimeout(() => {
            status.textContent = copied
              ? button.dataset.copyLabel || "Скопировано"
              : "Не удалось скопировать";
          }, 30);
        }

        window.clearTimeout(hideTimer);
        if (copied) {
          hideTimer = window.setTimeout(() => button.classList.remove("is-copied"), 1600);
        }
      });
    });
  }

  function initBackToTop() {
    const button = document.querySelector("[data-back-to-top]");
    if (!button) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function update() {
      frame = 0;
      const shouldShow =
        document.activeElement === button ||
        window.scrollY > Math.max(480, window.innerHeight * 0.75);
      button.hidden = !shouldShow;
    }

    function schedule() {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    }

    button.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: reducedMotion.matches ? "auto" : "smooth",
      });
    });
    button.addEventListener("focus", schedule);
    button.addEventListener("blur", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
  }

  function initCarousels() {
    document.querySelectorAll("[data-carousel]").forEach((carousel) => {
      const track = carousel.querySelector("[data-carousel-track]");
      const viewport = carousel.querySelector("[data-carousel-viewport]");
      const previous = carousel.querySelector("[data-carousel-prev]");
      const next = carousel.querySelector("[data-carousel-next]");
      const toggle = carousel.querySelector("[data-carousel-toggle]");
      const currentLabel = carousel.querySelector("[data-carousel-current]");
      const totalLabel = carousel.querySelector("[data-carousel-total]");
      const progress = carousel.querySelector("[data-carousel-progress]");

      if (!track || !viewport || !previous || !next || !toggle) return;

      const originals = Array.from(track.children);
      const count = originals.length;
      if (!count) return;

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const touchOrNarrow = window.matchMedia(
        "(hover: none), (pointer: coarse), (max-width: 900px)"
      );
      const autoplayMode = carousel.dataset.carouselAutoplay || "auto";
      const autoplayDelay =
        Number.parseInt(carousel.dataset.carouselInterval, 10) || 4200;
      let position = count;
      let animating = false;
      let settleTimer = 0;
      let dragging = false;
      let pointerActive = false;
      let suppressClick = false;
      let dragStartX = 0;
      let dragStartY = 0;
      let dragStartTranslate = 0;
      let dragTranslate = 0;
      let dragStep = 0;
      let dragStartIndex = 0;
      let dragLastX = 0;
      let dragLastTime = 0;
      let dragVelocity = 0;
      let hoverPaused = false;
      let focusPaused = false;
      let userPaused =
        reducedMotion.matches ||
        autoplayMode === "manual" ||
        (autoplayMode === "manual-touch" && touchOrNarrow.matches);

      function cloneItem(item) {
        const clone = item.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        clone.querySelectorAll("a.document-card").forEach((link) => {
          link.removeAttribute("href");
          link.removeAttribute("target");
        });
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

        const logicalIndex = ((position - count) % count + count) % count;
        if (currentLabel) currentLabel.textContent = String(logicalIndex + 1).padStart(2, "0");
        if (totalLabel) totalLabel.textContent = String(count).padStart(2, "0");
        if (progress) progress.style.width = `${((logicalIndex + 1) / count) * 100}%`;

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
        if (event.pointerType === "touch" && !event.isPrimary) return;

        if (
          autoplayMode === "manual-touch" &&
          event.pointerType === "touch" &&
          !userPaused
        ) {
          userPaused = true;
          updateAutoplayButton();
        }

        pointerActive = true;
        suppressClick = false;
        dragStartX = event.clientX;
        dragStartY = event.clientY;
        dragStartTranslate = readTranslate();
        dragTranslate = dragStartTranslate;
        dragStep = getStep();
        dragStartIndex = dragStep > 0
          ? Math.max(0, Math.min(getMaxPosition(), Math.round(-dragStartTranslate / dragStep)))
          : position;
        dragLastX = event.clientX;
        dragLastTime = event.timeStamp;
        dragVelocity = 0;
      }

      function onPointerMove(event) {
        if (!pointerActive) return;

        if (!dragging) {
          const deltaX = event.clientX - dragStartX;
          const deltaY = event.clientY - dragStartY;

          if (Math.abs(deltaX) < 8 || Math.abs(deltaX) < Math.abs(deltaY)) return;

          window.clearTimeout(settleTimer);
          animating = false;
          dragging = true;
          suppressClick = true;
          carousel.classList.add("is-dragging");
          viewport.setPointerCapture?.(event.pointerId);
        }

        if (dragging && event.timeStamp > dragLastTime) {
          dragVelocity = (event.clientX - dragLastX) / (event.timeStamp - dragLastTime);
          dragLastX = event.clientX;
          dragLastTime = event.timeStamp;
        }

        const step = dragStep || getStep();
        const min = -getMaxPosition() * step;
        const max = 0;
        dragTranslate = Math.max(
          min,
          Math.min(max, dragStartTranslate + (event.clientX - dragStartX))
        );
        track.style.transform = `translate3d(${dragTranslate}px, 0, 0)`;
      }

      function endDrag(event) {
        if (!pointerActive) return;
        pointerActive = false;

        if (!dragging) return;

        dragging = false;
        carousel.classList.remove("is-dragging");

        const step = dragStep || getStep();
        if (!step) return;

        let target = dragStartIndex;
        if (event.type !== "pointercancel") {
          const moved = (dragStartTranslate - dragTranslate) / step;
          const distance = Math.abs(dragTranslate - dragStartTranslate);
          const flick = Math.abs(dragVelocity) > 0.35 && distance > 16;
          target = dragStartIndex + Math.round(moved);

          if ((Math.abs(moved) >= 0.18 || flick) && target === dragStartIndex) {
            const direction = moved !== 0 ? Math.sign(moved) : -Math.sign(dragVelocity);
            if (direction !== 0) target = dragStartIndex + direction;
          }
        }

        target = Math.max(0, Math.min(getMaxPosition(), target));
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
      window.addEventListener("pointerup", endDrag);
      window.addEventListener("pointercancel", endDrag);
      viewport.addEventListener(
        "click",
        (event) => {
          if (!suppressClick || event.detail === 0) return;
          suppressClick = false;

          if (event.target.closest("a")) {
            event.preventDefault();
            event.stopPropagation();
          }
        },
        true
      );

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
        if (
          userPaused ||
          hoverPaused ||
          focusPaused ||
          dragging ||
          animating ||
          document.hidden ||
          document.documentElement.classList.contains("is-gallery-open")
        ) {
          return;
        }
        moveBy(1);
      }, autoplayDelay);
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
        (window.ym.a = window.ym.a || []).push(arguments);
      };
    window.ym.l = 1 * new Date();

    const existing = document.querySelector('script[data-metrika="1"]');
    if (!existing) {
      const script = document.createElement("script");
      script.async = true;
      script.dataset.metrika = "1";
      script.src = `https://mc.yandex.ru/metrika/tag.js?id=${encodeURIComponent(metrikaId)}`;
      document.head.appendChild(script);
    }

    window.ym(metrikaId, "init", {
      ssr: true,
      clickmap: true,
      ecommerce: "dataLayer",
      trackLinks: true,
      accurateTrackBounce: true,
      referrer: document.referrer,
      url: location.href,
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

  initScrollSpy();
  initBackToTop();
  initCopyButtons();
  initCarousels();
  initAnalytics();
})();
