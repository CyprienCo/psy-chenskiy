/* PhotoSwipe 5.4.4 (MIT, photoswipe.com) — просмотр первых страниц документов. */
import PhotoSwipe from "../vendor/photoswipe/photoswipe.esm.min.js";

function initDocumentGallery() {
  const cards = [...document.querySelectorAll(".document-card")];
  if (!cards.length) return;

  const items = [];
  const indexBySource = new Map();

  for (const card of cards) {
    const src = card.dataset.documentPreview;
    const width = Number(card.dataset.documentWidth);
    const height = Number(card.dataset.documentHeight);
    if (!src || !width || !height || indexBySource.has(src)) continue;

    const image = card.querySelector("img");
    const caption = card.querySelector("figcaption");

    indexBySource.set(src, items.length);
    items.push({
      src,
      width,
      height,
      alt: (image && image.alt) || (caption && caption.textContent.trim()) || "Документ",
    });
  }

  if (!items.length) return;

  let pswp = null;
  let lastTrigger = null;

  function openGallery(index, trigger) {
    if (pswp) return;

    lastTrigger = trigger;
    pswp = new PhotoSwipe({
      dataSource: items,
      index,
      wheelToZoom: true,
      bgOpacity: 0.9,
      showHideAnimationType: "fade",
      paddingFn: () =>
        window.innerWidth < 700
          ? { top: 56, bottom: 16, left: 10, right: 10 }
          : { top: 68, bottom: 28, left: 56, right: 56 },
    });

    document.documentElement.classList.add("is-gallery-open");

    pswp.on("close", () => {
      document.documentElement.classList.remove("is-gallery-open");
      pswp = null;

      if (lastTrigger && lastTrigger.isConnected) {
        lastTrigger.focus({ preventScroll: true });
      }
      lastTrigger = null;
    });

    pswp.init();
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    const card = event.target.closest?.(".document-card");
    if (!card) return;

    const index = indexBySource.get(card.dataset.documentPreview);
    if (index === undefined) return;

    event.preventDefault();
    openGallery(index, card);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initDocumentGallery);
} else {
  initDocumentGallery();
}
