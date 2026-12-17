// Hero: a sea of real article titles, and one real route drawn across it.
(() => {
  const hero = document.querySelector(".hero");
  if (!hero) return;
  const base = window.SITE_BASE || "";
  const version = window.SITE_VERSION ? `?v=${window.SITE_VERSION}` : "";
  const NS = "http://www.w3.org/2000/svg";
  const sea = hero.querySelector(".hero-sea");
  const route = hero.querySelector(".hero-route");
  const desc = route.querySelector("desc");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Layouts in viewBox units: [title, x, y, label position].
  // Label positions: "a" above, "b" below, "r" right, "l" left of the node.
  // The one whose shape best matches the space left by the title is drawn.
  const LAYOUTS = {
    band: {
      w: 1600, h: 460, font: 34, note: 20, key: 18,
      taken: [["Brain", 150, 250, "a"], ["Computer science", 520, 128, "a"], ["Information", 885, 200, "b"],
              ["Communication", 1195, 120, "a"], ["Telephone", 1460, 250, "a"]],
      short: [["Algorithm", 575, 345, "b"], ["Computer", 1000, 360, "b"]],
      sirenNote: [520, 36, "a siren: Telephone is still three clicks away", "middle"],
      shortNote: [575, 418, "one click closer, and the way through"],
      key: [1180, 420],
    },
    wide: {
      w: 1600, h: 640, font: 34, note: 20, key: 18,
      taken: [["Brain", 150, 330, "a"], ["Computer science", 520, 170, "a"], ["Information", 885, 270, "b"],
              ["Communication", 1195, 160, "a"], ["Telephone", 1460, 330, "a"]],
      short: [["Algorithm", 575, 470, "b"], ["Computer", 1000, 490, "b"]],
      sirenNote: [520, 76, "a siren: Telephone is still three clicks away", "middle"],
      shortNote: [575, 552, "one click closer, and the way through"],
      key: [1080, 595],
    },
    tall: {
      w: 700, h: 845, font: 36, note: 23, key: 22,
      taken: [["Brain", 150, 120, "a"], ["Computer science", 380, 290, "r"], ["Information", 220, 470, "l"],
              ["Communication", 430, 630, "r"], ["Telephone", 260, 775, "b"]],
      short: null,
      sirenNote: [404, 312, "a siren: still three clicks away", "start"],
      shortNote: null,
      key: null,
    },
  };

  function el(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    if (parent) parent.appendChild(node);
    return node;
  }

  // Smooth curve through points (Catmull-Rom converted to cubic Bezier).
  function curve(points) {
    let d = `M${points[0][0]},${points[0][1]}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
    }
    return d;
  }

  // Deterministic shuffle, so the sea looks the same on every visit.
  function shuffled(list, seed) {
    const a = list.slice();
    let s = seed;
    for (let i = a.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function drawSea(titles) {
    const w = hero.clientWidth, h = hero.clientHeight;
    sea.setAttribute("viewBox", `0 0 ${w} ${h}`);
    sea.replaceChildren();
    const words = shuffled(titles, 7);
    const charW = 9.2, lineH = 34;
    let k = 0;
    for (let row = 0, y = 30; y < h + lineH; row++, y += lineH) {
      const text = el("text", { x: -80 - (row % 3) * 70 + 50 * Math.sin(row * 0.7), y }, sea);
      let width = 0;
      while (width < w + 300) {
        const item = words[k++ % words.length];
        const span = el("tspan", item.kind ? { class: item.kind === "siren" ? "s" : "m" } : {}, text);
        span.textContent = item.title + "  ";
        width += (item.title.length + 2.4) * charW;
      }
    }
  }

  function label(g, x, y, text, cls, size, pos) {
    const at = pos === "r" ? { x: x + 24, y: y + 11, "text-anchor": "start" }
      : pos === "l" ? { x: x - 24, y: y + 11, "text-anchor": "end" }
      : { x, y: pos === "a" ? y - 22 : y + 44, "text-anchor": "middle" };
    const t = el("text", { ...at, class: cls, "font-size": size }, g);
    t.textContent = text;
    return t;
  }

  // Aspect ratios: tall 0.83, wide 2.5, band 3.48. Thresholds sit halfway between them on a log scale.
  function pickLayout() {
    const box = route.getBoundingClientRect();
    const aspect = box.width / Math.max(1, box.height);
    return aspect < 1.44 ? "tall" : aspect < 2.95 ? "wide" : "band";
  }

  let current = null;
  function drawRoute(animate) {
    current = pickLayout();
    const L = LAYOUTS[current];
    route.setAttribute("viewBox", `0 0 ${L.w} ${L.h}`);
    route.replaceChildren(desc);
    const g = el("g", {}, route);
    const pts = L.taken.map(([, x, y]) => [x, y]);
    const shortPath = L.short
      ? el("path", { d: curve([pts[0], ...L.short.map(([, x, y]) => [x, y]), pts[pts.length - 1]]), class: "shortcut reveal" }, g)
      : null;
    const taken = el("path", { d: curve(pts), class: "taken" }, g);
    const steps = [];

    L.taken.forEach(([name, x, y, pos], i) => {
      const isSiren = name === "Computer science";
      const grp = el("g", { class: "reveal" }, g);
      if (isSiren) el("circle", { cx: x, cy: y, r: 30, class: "halo" }, grp);
      el("circle", { cx: x, cy: y, r: i === 0 || i === pts.length - 1 ? 10 : 8, class: isSiren ? "dot-siren" : "dot" }, grp);
      label(grp, x, y, name, "node-label" + (isSiren ? " siren-label" : ""), L.font + (i === 0 || i === pts.length - 1 ? 6 : 0), pos);
      if (isSiren) {
        const [nx, ny, text, anchor] = L.sirenNote;
        const t = el("text", { x: nx, y: ny + 22, class: "note siren-label", "font-size": L.note, "text-anchor": anchor }, grp);
        t.textContent = text;
      }
      steps.push(grp);
    });
    const extras = [];
    if (L.short) {
      const shortGroup = el("g", { class: "reveal" }, g);
      L.short.forEach(([name, x, y, pos]) => {
        el("circle", { cx: x, cy: y, r: 7, class: "dot-short" }, shortGroup);
        label(shortGroup, x, y, name, "node-label short-label", L.font - 4, pos);
      });
      const [sx, sy, sText] = L.shortNote;
      const st = el("text", { x: sx, y: sy + 14, class: "note short-label", "font-size": L.note, "text-anchor": "middle" }, shortGroup);
      st.textContent = sText;
      const [kx, ky] = L.key;
      const key = el("g", { class: "reveal" }, g);
      el("line", { x1: kx, y1: ky - 6, x2: kx + 44, y2: ky - 6, class: "taken" }, key);
      el("text", { x: kx + 58, y: ky, class: "key", "font-size": L.key }, key).textContent = "the route taken in 144 games";
      el("line", { x1: kx, y1: ky + 24, x2: kx + 44, y2: ky + 24, class: "shortcut" }, key);
      el("text", { x: kx + 58, y: ky + 30, class: "key", "font-size": L.key }, key).textContent = "a shortest route";
      extras.push(shortPath, shortGroup, key);
    }

    const show = (node) => node.classList.add("on");
    if (!animate || reduce) {
      [...steps, ...extras].forEach(show);
      return;
    }
    const len = taken.getTotalLength();
    taken.style.strokeDasharray = `${len}`;
    taken.style.strokeDashoffset = `${len}`;
    taken.getBoundingClientRect();
    const dur = 2600;
    taken.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(.45,.05,.3,1)`;
    requestAnimationFrame(() => { taken.style.strokeDashoffset = "0"; });
    steps.forEach((s, i) => setTimeout(() => show(s), 120 + (dur * i) / (steps.length - 1)));
    if (extras.length) {
      setTimeout(() => { show(extras[0]); show(extras[1]); }, dur + 500);
      setTimeout(() => show(extras[2]), dur + 1100);
    }
  }

  let titles = [];
  fetch(`${base}/assets/data/hero.json${version}`)
    .then((r) => r.json())
    .then((data) => {
      titles = data.sea;
      drawSea(titles);
    })
    .catch(() => {});
  const start = () => drawRoute(true);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(start);

  let timer;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (titles.length) drawSea(titles);
      if (current && pickLayout() !== current) drawRoute(false);
    }, 200);
  });
})();
