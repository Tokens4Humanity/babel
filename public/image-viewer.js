"use strict";
// Delegate so previews still work after an in-page navigation or language change.
document.addEventListener("click", (event) => {
  const link = event.target.closest('a[aria-haspopup="dialog"]');
  if (
    !link ||
    event.defaultPrevented ||
    event.button ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    !/\.(?:jpe?g|png|webp|avif|gif|svg)$/i.test(link.pathname) ||
    !window.HTMLDialogElement
  )
    return;
  event.preventDefault();
  const pt = document.documentElement.lang.startsWith("pt");
  const dialog = document.createElement("dialog");
  dialog.className = "image-viewer";
  dialog.innerHTML = `
    <div>
      <button type="button" aria-pressed="false" aria-label="${pt ? "Ampliar" : "Zoom"}">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M6 10h8"/><path d="M10 6v8"/>
        </svg>
      </button>
      <button type="button" autofocus aria-label="${pt ? "Fechar" : "Close"}">×</button>
    </div>
    <section tabindex="0"><img draggable="false"></section>`;
  const [zoom, close] = dialog.querySelectorAll("button");
  const pane = dialog.querySelector("section");
  const image = pane.querySelector("img");
  image.alt =
    link.querySelector("img")?.alt ||
    link.getAttribute("aria-label") ||
    link.textContent.trim();
  dialog.setAttribute("aria-label", image.alt);
  image.src = link.href;
  function toggle(x, y) {
    if (!image.naturalWidth) return;
    const width = Math.max(image.naturalWidth, image.clientWidth * 2);
    const enlarged = dialog.classList.toggle("enlarged");
    zoom.setAttribute("aria-pressed", String(enlarged));
    image.style.width = enlarged ? width + "px" : "";
    if (enlarged) {
      pane.scrollLeft = image.clientWidth * x - pane.clientWidth / 2;
      pane.scrollTop = image.clientHeight * y - pane.clientHeight / 2;
      pane.focus({ preventScroll: true });
    }
  }
  zoom.onclick = () => toggle(0.5, 0.5);
  image.onclick = (e) =>
    toggle(e.offsetX / image.clientWidth, e.offsetY / image.clientHeight);
  close.onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  dialog.onclose = () => {
    dialog.remove();
    link.focus({ preventScroll: true });
  };
  document.body.append(dialog);
  dialog.showModal();
});
