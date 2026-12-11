const menu = document.querySelector(".chapter-index");
const photos = [...document.querySelectorAll(".gallery figure")];
const viewer = document.querySelector("dialog");
const large = viewer.querySelector(".large");
const caption = viewer.querySelector(".caption");
const chapter = viewer.querySelector(".chapter");
const count = viewer.querySelector(".count");
let current = 0;

if (menu) {
  document.addEventListener("click", event => {
    if (!menu.contains(event.target) || event.target.closest("a")) menu.open = false;
  });
  menu.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
}

function show(index) {
  current = (index + photos.length) % photos.length;
  const figure = photos[current];
  const image = figure.querySelector("img");
  large.alt = image.alt;
  large.src = figure.querySelector("a").href;
  count.textContent = `${current + 1} / ${photos.length}`;
  const details = figure.querySelector(".details").cloneNode(true);
  caption.replaceChildren(...details.children);
  chapter.textContent = figure.dataset.chapter || "";
}

photos.forEach((figure, index) => {
  const link = figure.querySelector("a");
  link.setAttribute("aria-label", `Open photograph ${index + 1}: ${link.querySelector("img").alt}`);
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(index);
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
