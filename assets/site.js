/* Howwen — Photographs. Small, dependency-free behaviour for every page. */
(() => {
  const root = document.documentElement;
  const body = document.body;
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- display type that fills its line ---------- */
  const fits = $$(".fit");
  function fitAll() {
    fits.forEach((el) => {
      el.style.fontSize = "100px";
      const w = el.getBoundingClientRect().width;
      const target = el.parentElement.clientWidth * parseFloat(el.dataset.fit || 1);
      if (w) el.style.fontSize = (100 * target) / w + "px";
    });
  }
  let ready = false;
  const go = () => {
    if (ready) return;
    ready = true;
    fitAll();
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("ready")));
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(go);
  setTimeout(go, 1800); // never wait forever for web fonts
  // web fonts can arrive after fonts.ready resolves: re-measure whenever one lands
  if (document.fonts) document.fonts.addEventListener("loadingdone", fitAll);
  addEventListener("load", fitAll);
  let rt;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(fitAll, 60);
  });

  /* ---------- plates: numbers, labels, lightbox targets ---------- */
  const roman = (n) =>
    [[50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]].reduce((s, [v, r]) => {
      while (n >= v) { s += r; n -= v; }
      return s;
    }, "");
  const useRoman = body.hasAttribute("data-roman");
  const fmt = (n) => (useRoman ? roman(n) : String(n).padStart(2, "0"));
  const prefix = body.dataset.prefix || "";

  const plates = $$("[data-plate]");
  plates.forEach((p, i) => {
    const n = p.querySelector(".n");
    if (n && !n.textContent.trim()) n.textContent = fmt(i + 1);
    const f = p.querySelector(".frame");
    if (f && !f.dataset.label) {
      const cs = getComputedStyle(f);
      const w = cs.getPropertyValue("--w").trim();
      const h = cs.getPropertyValue("--h").trim();
      const o = +w > +h ? "horizontal" : +w < +h ? "vertical" : "square";
      f.dataset.label = `${prefix} ${fmt(i + 1)} — ${o} ${w}:${h}`;
    }
  });
  $$("[data-folio-total]").forEach((el) => (el.textContent = fmt(plates.length)));

  /* ---------- folio: the last plate whose top has passed mid-screen ---------- */
  const folio = document.querySelector("[data-folio]");
  if (folio && plates.length) {
    let ticking = false;
    const update = () => {
      ticking = false;
      const mid = innerHeight * 0.55;
      let k = 0;
      plates.forEach((p, i) => { if (p.getBoundingClientRect().top < mid) k = i; });
      folio.textContent = fmt(k + 1);
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ---------- reveal on scroll ---------- */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.04 }
    );
    $$(".rv").forEach((el) => io.observe(el));
  } else {
    $$(".rv").forEach((el) => el.classList.add("in"));
  }

  /* ---------- contents: rhythm ticks stagger ---------- */
  $$(".rhythm").forEach((r) => [...r.children].forEach((c, i) => c.style.setProperty("--i", i)));

  /* ---------- barcode (deterministic, decorative) ---------- */
  $$(".barcode").forEach((el) => {
    let s = 0x5eed1e, x = 0, bars = "";
    for (let i = 0; i < 44; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const w = 1 + (s >>> 30);
      if (i % 2 === 0) bars += `<rect x="${x}" width="${w}" height="40"/>`;
      x += w;
    }
    el.innerHTML = `<svg viewBox="0 0 ${x} 40" preserveAspectRatio="none">${bars}</svg>`;
  });

  /* ---------- home: the cover re-prints itself for each story ---------- */
  if (body.classList.contains("home")) {
    const cap = document.querySelector("[data-cover-cap]");
    const caps = {};
    $$("[data-ed-frame]").forEach((f) => (caps[f.dataset.edFrame] = f.dataset.cap));
    const set = (ed) => {
      body.dataset.edition = ed;
      if (cap) cap.textContent = caps[ed] || "";
    };
    $$("[data-ed]").forEach((l) => {
      l.addEventListener("mouseenter", () => set(l.dataset.ed));
      l.addEventListener("focus", () => set(l.dataset.ed));
      l.addEventListener("mouseleave", () => set("issue"));
      l.addEventListener("blur", () => set("issue"));
    });
    // coming back with the browser's back button shouldn't leave a story's cover on
    addEventListener("pageshow", () => set("issue"));
  }

  const chapterIndex = document.querySelector(".chapter-index");
  if (chapterIndex) {
    document.addEventListener("click", (event) => {
      if (event.target.closest(".chapter-index a") || !chapterIndex.contains(event.target)) {
        chapterIndex.open = false;
      }
    });
    chapterIndex.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        chapterIndex.open = false;
        chapterIndex.querySelector("summary").focus();
      }
    });
  }

  /* ---------- lightbox: full frame, never cropped ---------- */
  const imgs = $$("[data-plate] .frame img");
  $$(".cover-stack img").forEach((im) => im.addEventListener("load", () => im.classList.add("loaded")));
  $$(".cover-stack img").forEach((im) => im.complete && im.naturalWidth && im.classList.add("loaded"));
  imgs.forEach((im) => {
    const done = () => im.classList.add("loaded");
    if (im.complete && im.naturalWidth) done();
    else { im.addEventListener("load", done); im.addEventListener("error", done); }
  });
  // the lightbox always shows the largest file in the srcset
  const largest = (im) => {
    if (!im.srcset) return im.src;
    const c = im.srcset.split(",").map((s) => s.trim().split(/\s+/));
    c.sort((x, y) => parseInt(y[1]) - parseInt(x[1]));
    return new URL(c[0][0], location.href).href;
  };
  if (imgs.length) {
    // detail view: the photo whole, with its number, caption, chapter, camera, lens and settings
    const lb = document.createElement("dialog");
    lb.className = "lb";
    lb.setAttribute("aria-label", "Photograph viewer");
    lb.setAttribute("aria-modal", "true");
    lb.innerHTML =
      '<button class="lb-x mono" data-close>Close ×</button>' +
      '<img alt="">' +
      '<div class="lb-info">' +
      '<div class="lb-what"><span class="mono lb-n" data-lbn></span><span class="lb-cap" data-lbcap></span><span class="mono lb-ch" data-lbch></span></div>' +
      '<div class="lb-gear mono"><span data-lbgear></span><span data-lbset></span></div>' +
      '<div class="lb-nav mono"><button data-prev>← Prev</button><button data-next>Next →</button></div>' +
      "</div>";
    body.appendChild(lb);
    const big = lb.querySelector("img");
    const q = (s) => lb.querySelector(s);
    const chapters = $$(".chapter");
    const textOf = (el) => (el ? el.textContent.trim() : "");
    const detail = (im) => {
      const p = im.closest("[data-plate]");
      const fc = p && p.querySelector("figcaption");
      const cap = fc ? [...fc.children].filter((c) => !c.matches(".n, .exif, .swipe")).map(textOf).filter(Boolean).join(" ") : "";
      // the chapter this plate sits under (the last chapter mark before it in the page)
      let ch = null;
      chapters.forEach((c) => { if (c.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING) ch = c; });
      return {
        cap,
        ch: ch ? [...ch.children].map(textOf).filter(Boolean).join(" — ") : "",
        gear: textOf(p && p.querySelector(".gear")),
        set: textOf(p && p.querySelector(".set")),
      };
    };
    let k = 0;
    const show = (i) => {
      k = (i + imgs.length) % imgs.length;
      const d = detail(imgs[k]);
      big.src = largest(imgs[k]);
      big.alt = imgs[k].alt;
      q("[data-lbn]").textContent = `${fmt(k + 1)} / ${fmt(imgs.length)}`;
      q("[data-lbcap]").textContent = d.cap;
      q("[data-lbch]").textContent = d.ch;
      q("[data-lbgear]").textContent = d.gear;
      q("[data-lbset]").textContent = d.set;
    };
    let opener;
    const open = (i, button) => {
      opener = button;
      show(i);
      lb.showModal();
      body.style.overflow = "hidden";
      q("[data-close]").focus();
    };
    imgs.forEach((im, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "view-plate";
      button.setAttribute("aria-label", `Open photograph ${i + 1}: ${im.alt}`);
      im.after(button);
      button.addEventListener("click", () => open(i, button));
    });
    lb.addEventListener("close", () => {
      body.style.overflow = "";
      opener?.focus({ preventScroll: true });
    });
    q("[data-close]").onclick = () => lb.close();
    q("[data-prev]").onclick = () => show(k - 1);
    q("[data-next]").onclick = () => show(k + 1);
    big.onclick = () => show(k + 1);
    addEventListener("keydown", (e) => {
      if (!lb.open) return;
      if (e.key === "ArrowRight") show(k + 1);
      if (e.key === "ArrowLeft") show(k - 1);
    });
    // swipe between photos on phones
    let x0 = null;
    lb.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) show(k + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  }
})();
