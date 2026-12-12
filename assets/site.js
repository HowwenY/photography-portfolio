const filters = document.querySelector("#events");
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
  const seriesLink = document.querySelector('.series > [aria-current="page"]');
  const seriesName = gallery.getAttribute("aria-label");
  const options = [...filters.querySelectorAll("a")];

  const layout = document.querySelector("#layout");
  if (layout) {
    const buttons = layout.querySelectorAll("[data-layout]");
    for (const button of buttons) {
      button.addEventListener("click", () => {
        for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
        changeEvent("");
      });
    }
    layout.hidden = false;
  }

  function selectEvent() {
    const selected = options.find(link => link.hash === location.hash);
    const key = selected?.hash.slice(1);
    const active = Boolean(selected);
    // An event selection uses the existing filtered grid in either layout.
    if (layout) {
      const chapters = layout.querySelector('[data-layout="chapters"][aria-pressed="true"]');
      gallery.classList.toggle("chapters", !active && Boolean(chapters));
    }
    for (const link of options) {
      if (link === selected) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    const label = selected ? selected.firstElementChild.textContent + " · " : "";
    photos = allPhotos.filter(photo => {
      photo.hidden = active && photo.dataset.event !== key;
      return !photo.hidden;
    });
    // Only compact selections fit in one or two rows. Larger sets keep the full gallery grid.
    const compact = active && photos.length <= 10;
    gallery.classList.toggle("filtered", compact);
    gallery.classList.toggle("two-rows", compact && photos.length > 4);
    gallery.classList.toggle("single", photos.length === 1);
    if (compact) {
      const columns = photos.length > 4 ? Math.ceil(photos.length / 2) : photos.length;
      // Sum the natural widths at unit height so mixed orientations line up.
      const rowWidth = row => row.reduce((w, photo) => w + Number(photo.style.getPropertyValue("--ratio")), 0);
      const width = Math.max(rowWidth(photos.slice(0, columns)), rowWidth(photos.slice(columns)));
      gallery.style.setProperty("--row-width", width);
      gallery.style.setProperty("--columns", columns);
    }
    gallery.setAttribute("aria-label", seriesName + " · " + label + photos.length + " 张");
    if (viewer.open) viewer.close();
    filters.scrollLeft = selected ? Math.max(0, selected.offsetLeft - filters.offsetLeft - 12) : 0;
    filters.scrollTop = selected ? Math.max(0, selected.offsetTop - filters.offsetTop - 50) : 0;
  }

  function changeEvent(hash) {
    if (hash !== location.hash) history.pushState(null, "", hash || location.pathname + location.search);
    selectEvent();
    window.scrollTo(0, 0);
  }

  for (const link of [seriesLink, ...options]) {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      changeEvent(link.hash === location.hash ? "" : link.hash);
    });
  }
  window.addEventListener("popstate", selectEvent);
  selectEvent();
}

const stage = viewer.querySelector(".stage");
const zoomButton = viewer.querySelector("[data-zoom]");
const pointers = new Map();
const nearby = new Map();
let idleTimer, tapTimer, lastTap, gesture;
let scale = 1, x = 0, y = 0;

function reveal(autoHide = false) {
  clearTimeout(idleTimer);
  viewer.classList.remove("quiet");
  if (autoHide) idleTimer = setTimeout(() => viewer.classList.add("quiet"), 2500);
}

function toggleControls() {
  clearTimeout(idleTimer);
  viewer.classList.toggle("quiet");
}

function cancelTap() {
  clearTimeout(tapTimer);
  lastTap = null;
}

// The image is fitted inside the stage. Limit panning to its visible edges,
// including the letterboxing around portraits and panoramas.
function frame() {
  const { width, height, left, top } = stage.getBoundingClientRect();
  const ratio = Number(photos[current].style.getPropertyValue("--ratio"));
  return {
    cx: left + width / 2, cy: top + height / 2, width, height,
    w: Math.min(width, height * ratio), h: Math.min(height, width / ratio)
  };
}

function transform(zoom, left = 0, top = 0) {
  const box = frame();
  const bound = (value, range) => Math.sign(value) * Math.min(Math.abs(value), Math.max(0, range / 2));
  scale = zoom;
  x = bound(left, box.w * scale - box.width);
  y = bound(top, box.h * scale - box.height);
  large.style.transform = scale === 1 ? "" : `translate(${x}px, ${y}px) scale(${scale})`;
  const zoomed = scale > 1;
  if (stage.classList.contains("zoomed") !== zoomed) {
    stage.classList.toggle("zoomed", zoomed);
    zoomButton.textContent = zoomed ? "−" : "＋";
    zoomButton.title = zoomed ? "Fit photograph (0)" : "Zoom in (+)";
    zoomButton.setAttribute("aria-label", zoomed ? "Fit photograph" : "Zoom in");
  }
}

function toggleZoom(point) {
  cancelTap();
  if (scale > 1) return transform(1);
  const { cx, cy } = frame();
  transform(2, point ? cx - point.x : 0, point ? cy - point.y : 0);
}

// Reuse in-flight downloads, retaining only the current selection and its neighbours.
function fullImage(url, priority) {
  let image = nearby.get(url);
  if (!image) {
    image = new Image();
    image.fetchPriority = priority;
    image.src = url;
    nearby.set(url, image);
  }
  return image;
}

function show(index) {
  cancelTap();
  pointers.clear();
  current = (index + photos.length) % photos.length;
  transform(1);
  const figure = photos[current];
  viewer.querySelector(".controls").hidden = photos.length === 1;
  const image = figure.querySelector("img");
  large.alt = image.alt;
  count.textContent = `${current + 1} / ${photos.length}`;
  const details = figure.querySelector(".details").cloneNode(true);
  caption.replaceChildren(...details.children);
  chapter.textContent = figure.dataset.chapter || "";

  const urlAt = offset => photos[(current + offset + photos.length) % photos.length].querySelector("a").href;
  const url = urlAt(0);
  const urls = navigator.connection?.saveData ? [url] : [url, urlAt(1), urlAt(-1)];
  for (const key of nearby.keys()) if (!urls.includes(key)) nearby.delete(key);
  const full = fullImage(url, "high");
  const preview = image.currentSrc || image.srcset.split(" ")[0] || image.src;
  large.src = full.naturalWidth && full.complete ? url : preview;
  full.decode().then(() => {
    if (!viewer.open || photos[current] !== figure) return;
    large.src = url;
    for (const target of urls.slice(1)) fullImage(target, "low");
  }).catch(() => {
    // Keep the preview available on a slow or interrupted connection.
    if (nearby.get(url) === full) nearby.delete(url);
  });
}

allPhotos.forEach((figure, index) => {
  const link = figure.querySelector("a");
  link.setAttribute("aria-label", `Open photograph ${index + 1}: ${link.querySelector("img").alt}`);
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    viewer.showModal();
    show(photos.indexOf(figure));
    reveal(event.detail > 0 && matchMedia("(hover: hover)").matches);
  });
});

viewer.querySelector("[data-close]").onclick = () => viewer.close();
viewer.querySelector("[data-prev]").onclick = () => show(current - 1);
viewer.querySelector("[data-next]").onclick = () => show(current + 1);
zoomButton.onclick = () => toggleZoom();
viewer.addEventListener("close", () => {
  cancelTap();
  reveal();
  pointers.clear();
  nearby.clear();
  large.removeAttribute("src");
});
viewer.addEventListener("keydown", event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  reveal();
  if (event.key === "ArrowRight") show(current + 1);
  if (event.key === "ArrowLeft") show(current - 1);
  if (event.key === "+" || event.key === "=") {
    const factor = Math.min(5 / scale, 2);
    transform(scale * factor, x * factor, y * factor);
  }
  if (event.key === "-" || event.key === "0") transform(1);
});
viewer.addEventListener("pointermove", event => {
  if (event.pointerType === "mouse") reveal(!event.target.closest("button"));
});
viewer.addEventListener("click", event => {
  if (event.target.matches("dialog, .info, .toolbar, .controls")) toggleControls();
});
window.addEventListener("resize", () => {
  if (viewer.open) transform(scale, x, y);
});

// One pointer swipes or pans. Two zoom around their moving midpoint.
// Re-anchor when a finger lifts so ending a pinch never turns into a swipe.
const point = event => ({ x: event.clientX, y: event.clientY });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function anchor(pinched) {
  const [a, b] = pointers.values();
  gesture = {
    start: b ? middle(a, b) : a, span: b ? Math.max(1, distance(a, b)) : 0,
    x, y, scale, pinched, moved: false
  };
}

stage.addEventListener("pointerdown", event => {
  if (event.button !== 0 || pointers.size >= 2) return;
  stage.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, point(event));
  if (pointers.size === 2) cancelTap();
  else clearTimeout(tapTimer);
  anchor(pointers.size === 2);
});

stage.addEventListener("pointermove", event => {
  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, point(event));
  const [a, b] = pointers.values();
  const start = gesture.start;
  if (b) {
    const mid = middle(a, b);
    const { cx, cy } = frame();
    const zoom = Math.min(5, Math.max(1, gesture.scale * distance(a, b) / gesture.span));
    const factor = zoom / gesture.scale;
    transform(zoom, mid.x - cx - (start.x - cx - gesture.x) * factor,
      mid.y - cy - (start.y - cy - gesture.y) * factor);
  } else {
    if (distance(a, start) > 8) gesture.moved = true;
    if (scale > 1) transform(scale, gesture.x + a.x - start.x, gesture.y + a.y - start.y);
  }
});

function tap(at) {
  const box = frame();
  if (Math.abs(at.x - box.cx - x) > box.w * scale / 2 ||
      Math.abs(at.y - box.cy - y) > box.h * scale / 2) {
    cancelTap();
    toggleControls();
    return;
  }
  if (lastTap && distance(lastTap, at) < 32) return toggleZoom(at);
  cancelTap();
  lastTap = at;
  tapTimer = setTimeout(() => {
    lastTap = null;
    if (scale === 1 && photos.length > 1) show(current + 1);
    else toggleControls();
  }, 300);
}

stage.addEventListener("pointerup", event => {
  if (!pointers.delete(event.pointerId)) return;
  if (pointers.size) return anchor(true);
  if (gesture.pinched) return;
  const at = point(event);
  const dx = at.x - gesture.start.x;
  const dy = at.y - gesture.start.y;
  if (!gesture.moved && distance(at, gesture.start) < 10) return tap(at);
  cancelTap();
  if (scale === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    show(current + (dx < 0 ? 1 : -1));
  }
});
stage.addEventListener("pointercancel", () => {
  pointers.clear();
  cancelTap();
});
