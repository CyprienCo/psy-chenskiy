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

  function initDocumentViewer() {
    const viewer = document.getElementById("document-viewer");
    if (!viewer || typeof viewer.showModal !== "function") return;

    const viewerTitle = document.getElementById("document-viewer-title");
    const stage = viewer.querySelector("[data-viewer-stage]");
    const image = viewer.querySelector("[data-viewer-image]");
    const zoomOut = viewer.querySelector("[data-viewer-zoom-out]");
    const zoomReset = viewer.querySelector("[data-viewer-zoom-reset]");
    const zoomIn = viewer.querySelector("[data-viewer-zoom-in]");
    const closeButton = viewer.querySelector("[data-viewer-close]");

    if (!viewerTitle || !stage || !image || !zoomOut || !zoomReset || !zoomIn || !closeButton) {
      return;
    }

    const MIN_SCALE = 1;
    const MAX_SCALE = 4;
    let scale = MIN_SCALE;
    let translateX = 0;
    let translateY = 0;
    let baseWidth = 0;
    let baseHeight = 0;
    let loaded = false;
    let panning = false;
    let panStartX = 0;
    let panStartY = 0;
    let panStartTranslateX = 0;
    let panStartTranslateY = 0;
    let lastTrigger = null;

    function fitImage() {
      if (!image.naturalWidth || !image.naturalHeight || !stage.clientWidth || !stage.clientHeight) {
        return;
      }

      const ratio = Math.min(
        stage.clientWidth / image.naturalWidth,
        stage.clientHeight / image.naturalHeight
      );
      baseWidth = image.naturalWidth * ratio;
      baseHeight = image.naturalHeight * ratio;
      image.style.width = `${baseWidth}px`;
      image.style.height = `${baseHeight}px`;
    }

    function clampPan() {
      if (!baseWidth || !baseHeight) return;

      const maxX = Math.max(0, (baseWidth * scale - stage.clientWidth) / 2);
      const maxY = Math.max(0, (baseHeight * scale - stage.clientHeight) / 2);
      translateX = Math.max(-maxX, Math.min(maxX, translateX));
      translateY = Math.max(-maxY, Math.min(maxY, translateY));
    }

    function applyTransform() {
      image.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
      zoomReset.textContent = `${Math.round(scale * 100)}%`;
      viewer.classList.toggle("is-zoomed", scale > MIN_SCALE + 0.001);
    }

    function resetZoom() {
      scale = MIN_SCALE;
      translateX = 0;
      translateY = 0;
      panning = false;
      viewer.classList.remove("is-panning");
      applyTransform();
    }

    function zoomAt(clientX, clientY, factor) {
      if (!loaded) return;

      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * factor));
      if (Math.abs(nextScale - scale) < 0.001) return;

      const rect = stage.getBoundingClientRect();
      const centerX = clientX - (rect.left + rect.width / 2);
      const centerY = clientY - (rect.top + rect.height / 2);
      const ratio = nextScale / scale;

      translateX = centerX - (centerX - translateX) * ratio;
      translateY = centerY - (centerY - translateY) * ratio;
      scale = nextScale;
      clampPan();
      applyTransform();
    }

    function zoomFromCenter(factor) {
      const rect = stage.getBoundingClientRect();
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
    }

    function openViewer(card, source) {
      const caption = card.querySelector("figcaption");
      const cardImage = card.querySelector("img");
      const title = caption ? caption.textContent.trim() : "Документ";

      lastTrigger = card;
      loaded = false;
      scale = MIN_SCALE;
      translateX = 0;
      translateY = 0;
      baseWidth = 0;
      baseHeight = 0;
      panning = false;
      viewer.classList.remove("is-zoomed", "is-panning");
      image.style.width = "";
      image.style.height = "";
      image.style.transform = "";
      zoomReset.textContent = "100%";
      viewerTitle.textContent = title;
      image.alt = (cardImage && cardImage.alt) || title;

      if (!viewer.open) viewer.showModal();
      document.documentElement.classList.add("is-viewer-open");
      image.removeAttribute("src");
      image.src = source;
    }

    image.addEventListener("load", () => {
      if (!viewer.open) return;
      loaded = true;
      fitImage();
      resetZoom();
    });

    image.addEventListener("error", () => {
      loaded = false;
    });

    zoomIn.addEventListener("click", () => zoomFromCenter(1.25));
    zoomOut.addEventListener("click", () => zoomFromCenter(1 / 1.25));
    zoomReset.addEventListener("click", resetZoom);
    closeButton.addEventListener("click", () => viewer.close());

    stage.addEventListener(
      "wheel",
      (event) => {
        if (!viewer.open || !loaded || !event.deltaY) return;
        event.preventDefault();
        zoomAt(event.clientX, event.clientY, Math.exp(-event.deltaY * 0.0015));
      },
      { passive: false }
    );

    stage.addEventListener("pointerdown", (event) => {
      if (!loaded || scale <= MIN_SCALE + 0.001 || event.button !== 0) return;

      panning = true;
      panStartX = event.clientX;
      panStartY = event.clientY;
      panStartTranslateX = translateX;
      panStartTranslateY = translateY;
      stage.setPointerCapture?.(event.pointerId);
      viewer.classList.add("is-panning");
      event.preventDefault();
    });

    stage.addEventListener("pointermove", (event) => {
      if (!panning) return;

      translateX = panStartTranslateX + (event.clientX - panStartX);
      translateY = panStartTranslateY + (event.clientY - panStartY);
      clampPan();
      applyTransform();
    });

    function endPan(event) {
      if (!panning) return;
      panning = false;
      viewer.classList.remove("is-panning");
      stage.releasePointerCapture?.(event.pointerId);
    }

    stage.addEventListener("pointerup", endPan);
    stage.addEventListener("pointercancel", endPan);

    viewer.addEventListener("click", (event) => {
      if (event.target === viewer) viewer.close();
    });

    viewer.addEventListener("close", () => {
      document.documentElement.classList.remove("is-viewer-open");
      loaded = false;
      panning = false;
      viewer.classList.remove("is-zoomed", "is-panning");
      image.removeAttribute("src");

      if (lastTrigger && lastTrigger.isConnected) {
        lastTrigger.focus({ preventScroll: true });
      }
    });

    if ("ResizeObserver" in window) {
      new ResizeObserver(() => {
        if (!viewer.open || !loaded) return;
        fitImage();
        clampPan();
        applyTransform();
      }).observe(stage);
    }

    document.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const card = event.target.closest?.(".document-card");
      if (!card) return;

      const source = card.dataset.documentPreview;
      if (!source) return;

      event.preventDefault();
      openViewer(card, source);
    });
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
      let hoverPaused = false;
      let focusPaused = false;
      let userPaused = reducedMotion.matches;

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

        pointerActive = true;
        suppressClick = false;
        dragStartX = event.clientX;
        dragStartY = event.clientY;
        dragStartTranslate = readTranslate();
        dragTranslate = dragStartTranslate;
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
        if (!pointerActive) return;
        pointerActive = false;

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
          document.documentElement.classList.contains("is-viewer-open")
        ) {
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

  initScrollSpy();
  initBackToTop();
  initCopyButtons();
  initDocumentViewer();
  initCarousels();
  initAnalytics();
})();
