const filters = document.querySelector(".filters");
const gallery = document.querySelector(".gallery");
const allPhotos = [...gallery.querySelectorAll("figure")];
let photos = allPhotos;
const viewer = document.querySelector("dialog");
const large = viewer.querySelector(".large");
const caption = viewer.querySelector(".caption");
const chapter = viewer.querySelector(".chapter");
const count = viewer.querySelector(".count");
let current = 0;

if (filters) {
  const toggle = filters.querySelector("button");
  const options = [...filters.querySelectorAll("a")];
  const expanded = () => toggle.getAttribute("aria-expanded") === "true";
  const close = () => toggle.setAttribute("aria-expanded", "false");

  function selectEvent() {
    const selected = options.find(link => link.hash === location.hash) || options[0];
    const key = selected.hash.slice(1);
    const active = key !== "all";
    for (const link of options) {
      if (link === selected) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    toggle.textContent = selected.firstElementChild.textContent;
    photos = allPhotos.filter(photo => {
      photo.hidden = active && photo.dataset.event !== key;
      return !photo.hidden;
    });
    gallery.classList.toggle("filtered", active);
    gallery.classList.toggle("two-rows", active && photos.length > 4);
    if (active) {
      const columns = photos.length > 4 ? Math.ceil(photos.length / 2) : photos.length;
      // Sum the natural widths at unit height so mixed orientations line up.
      const rowWidth = row => row.reduce((w, photo) => w + Number(photo.style.getPropertyValue("--ratio")), 0);
      const width = Math.max(rowWidth(photos.slice(0, columns)), rowWidth(photos.slice(columns)));
      gallery.style.setProperty("--row-width", width);
      gallery.style.setProperty("--columns", columns);
    }
    gallery.setAttribute("aria-label", "77 · " + toggle.textContent + " · " + photos.length + " 张");
    if (viewer.open) viewer.close();
    if (expanded()) toggle.focus({ preventScroll: true });
    close();
  }

  toggle.addEventListener("click", () => toggle.setAttribute("aria-expanded", String(!expanded())));
  filters.addEventListener("keydown", event => {
    if (event.key === "Escape" && expanded()) {
      close();
      toggle.focus();
    }
  });
  document.addEventListener("click", event => {
    if (!filters.contains(event.target)) close();
  });
  filters.addEventListener("focusout", event => {
    if (event.relatedTarget && !filters.contains(event.relatedTarget)) close();
  });
  for (const link of options) {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const url = link.hash === "#all" ? location.pathname + location.search : link.hash;
      if (link.hash !== location.hash && (location.hash || link.hash !== "#all")) history.pushState(null, "", url);
      selectEvent();
      window.scrollTo(0, 0);
    });
  }
  window.addEventListener("popstate", selectEvent);
  selectEvent();
}

function show(index) {
  current = (index + photos.length) % photos.length;
  const figure = photos[current];
  viewer.querySelector(".controls").hidden = photos.length === 1;
  large.style.cursor = photos.length === 1 ? "default" : "pointer";
  const image = figure.querySelector("img");
  large.alt = image.alt;
  large.src = figure.querySelector("a").href;
  count.textContent = `${current + 1} / ${photos.length}`;
  const details = figure.querySelector(".details").cloneNode(true);
  caption.replaceChildren(...details.children);
  chapter.textContent = figure.dataset.chapter || "";
}

allPhotos.forEach((figure, index) => {
  const link = figure.querySelector("a");
  link.setAttribute("aria-label", `Open photograph ${index + 1}: ${link.querySelector("img").alt}`);
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(photos.indexOf(figure));
    viewer.showModal();
  });
});

viewer.querySelector("[data-close]").onclick = () => viewer.close();
viewer.querySelector("[data-prev]").onclick = () => show(current - 1);
viewer.querySelector("[data-next]").onclick = () => show(current + 1);
large.onclick = () => show(current + 1);
viewer.addEventListener("keydown", event => {
  if (event.key === "ArrowRight") show(current + 1);
  if (event.key === "ArrowLeft") show(current - 1);
});

let start;
large.addEventListener("touchstart", event => {
  start = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
large.addEventListener("touchend", event => {
  if (!start) return;
  const dx = event.changedTouches[0].clientX - start.clientX;
  const dy = event.changedTouches[0].clientY - start.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    event.preventDefault();
    show(current + (dx < 0 ? 1 : -1));
  }
  start = null;
});
