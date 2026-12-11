(function () {
  const canvas = document.querySelector(".page-circuit");
  const ctx = canvas?.getContext("2d");
  if (!ctx) return;

  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  function addBoard(path, width, height) {
    const inset = 20;
    const columns = Math.max(1, Math.floor((width - 2 * inset) / 290));
    const rows = Math.max(1, Math.floor((height - 2 * inset) / 220));
    const cellWidth = (width - 2 * inset) / columns;
    const cellHeight = (height - 2 * inset) / rows;
    if (cellWidth < 100 || cellHeight < 100) return;

    const footprints = [
      [53, 59, 62, 66],
      [184, 55, 46, 30],
      [183, 143, 32, 35]
    ];
    const routes = [
      [[46, 72], [26, 72], [26, 28], [75, 28]],
      [[46, 87], [16, 87], [16, 156], [59, 156]],
      [[46, 102], [34, 102], [34, 143], [83, 143], [83, 181]],
      [[46, 117], [43, 117], [43, 170], [66, 170], [66, 197]],
      [[122, 72], [151, 72], [151, 65], [177, 65]],
      [[122, 87], [159, 87], [159, 78], [177, 78]],
      [[122, 102], [144, 102], [144, 118], [237, 118], [237, 100], [265, 100]],
      [[122, 117], [130, 117], [130, 150], [175, 150]],
      [[237, 65], [253, 65], [253, 37], [270, 37]],
      [[237, 78], [269, 78], [269, 59]],
      [[222, 150], [247, 150], [247, 138], [270, 138]],
      [[222, 166], [257, 166], [257, 191], [226, 191]],
      [[175, 166], [154, 166], [154, 187], [121, 187]],
      [[99, 28], [164, 28], [164, 43], [222, 43], [222, 23]]
    ];

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const mirror = (row + column) % 2 === 1;
        const baseX = inset + column * cellWidth;
        const baseY = inset + row * cellHeight;
        const xAt = x => baseX + (mirror ? 290 - x : x) * cellWidth / 290;
        const yAt = y => baseY + y * cellHeight / 220;
        const pad = (x, y, radius) => {
          path.moveTo(xAt(x) + radius, yAt(y));
          path.arc(xAt(x), yAt(y), radius, 0, Math.PI * 2);
        };

        for (const [x, y, w, h] of footprints) {
          const left = xAt(mirror ? x + w : x);
          path.rect(left, yAt(y), w * cellWidth / 290, h * cellHeight / 220);
        }

        for (const route of routes) {
          const [[startX, startY], ...rest] = route;
          path.moveTo(xAt(startX), yAt(startY));
          for (const [x, y] of rest) path.lineTo(xAt(x), yAt(y));

          const [endX, endY] = rest[rest.length - 1];
          pad(startX, startY, 2);
          pad(endX, endY, 2.8);
        }
      }
    }
  }

  let traces;
  let width = 0;
  let height = 0;
  let pointer;
  let frame = 0;

  function draw() {
    frame = 0;
    if (!traces) return;

    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#d8cbd533";
    ctx.stroke(traces);

    if (pointer) {
      const light = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 175);
      light.addColorStop(0, "#f0bbd4bd");
      light.addColorStop(0.42, "#f0bbd470");
      light.addColorStop(1, "#f0bbd400");
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.25;
      ctx.stroke(traces);
    }
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    traces = new Path2D();
    if (width > 0 && height > 0) addBoard(traces, width, height);
    scheduleDraw();
  }

  function clearLight() {
    if (!pointer) return;
    pointer = undefined;
    scheduleDraw();
  }

  const page = canvas.parentElement;
  page.addEventListener("pointermove", event => {
    if (!motion.matches || event.pointerType !== "mouse") return;
    const bounds = canvas.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX >= bounds.right ||
        event.clientY < bounds.top || event.clientY >= bounds.bottom) {
      clearLight();
      return;
    }
    pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    scheduleDraw();
  });
  page.addEventListener("pointerleave", clearLight);
  motion.addEventListener("change", clearLight);
  new ResizeObserver(resize).observe(canvas);
})();

(function () {
  /* ---------- mux nav: mark current input, light up its path through the gates ---------- */
  const here = location.pathname.split("/").pop() || "index.html";
  let code = null;
  let name = "";
  document.querySelectorAll(".mux-inputs a").forEach(a => {
    const href = a.getAttribute("href");
    const target = href === "/" ? "index.html" : href.split("/").pop();
    if (target === here) {
      a.setAttribute("aria-current", "page");
      code = a.dataset.code;
      name = a.dataset.name;
    }
  });
  if (code !== null) {
    // Every wire, gate, and junction in the diagram carries data-on = the select codes
    // (S1 S0) for which it is part of the live path. Turn on the ones matching this page.
    document.querySelectorAll(".mx [data-on]").forEach(el => {
      if (el.dataset.on.split(" ").includes(code)) el.classList.add("on");
    });
  }

  /* ---------- narrow screens: collapse the mux behind a toggle showing the current select ---------- */
  const side = document.querySelector("aside.side");
  const nav = document.querySelector("nav.mux");
  if (!side || !nav) return;

  // Wrap the nav so its height can animate via grid-template-rows.
  const panel = document.createElement("div");
  panel.className = "mux-panel";
  panel.id = "mux-panel";
  nav.parentNode.insertBefore(panel, nav);
  panel.appendChild(nav);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "mux-toggle";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "mux-panel");
  btn.innerHTML =
    '<span class="code">' + (code ?? "--") + "</span>" +
    '<span class="name">' + (name || "menu") + "</span>" +
    '<svg class="glyph" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 6l5 5 5-5"/>' +
    "</svg>";
  side.insertBefore(btn, panel);

  const setOpen = open => {
    side.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
  };
  btn.addEventListener("click", () => setOpen(!side.classList.contains("open")));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && side.classList.contains("open")) {
      setOpen(false);
      btn.focus();
    }
  });
  document.addEventListener("click", e => {
    if (side.classList.contains("open") && !side.contains(e.target)) setOpen(false);
  });
  // Leaving mobile width: make sure the panel is not left in a collapsed state.
  const mq = window.matchMedia("(max-width: 760px)");
  mq.addEventListener("change", () => { if (!mq.matches) setOpen(false); });
})();
