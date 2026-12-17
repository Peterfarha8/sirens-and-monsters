/* The story's figures: plain SVG drawn from the JSON files in assets/data.
   Each figure is a <figure data-fig="..."> in index.html. Every figure has
   hover and keyboard tooltips and a "Show the numbers" table. */
(() => {
  const base = window.SITE_BASE || "";
  const version = window.SITE_VERSION ? `?v=${window.SITE_VERSION}` : "";
  const NS = "http://www.w3.org/2000/svg";
  const C = {
    siren: "#C2255C", monster: "#20A4A0", optimal: "#3366CC", costly: "#8A9096",
    context: "#C8CCD1", ink: "#202122", ink2: "#54595D", grid: "#EAECF0", axis: "#A2A9B1",
    paper: "#FFFFFF", band: "#F8F9FA",
  };
  const FONT = '"Libertinus Sans", "Linux Biolinum", "Helvetica Neue", Arial, sans-serif';
  const num = (v, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = v => `${Math.round(v * 100)}%`;
  const ratio = v => (v >= 1 ? num(v, 1) : num(v, 2));
  const clicks = n => `${num(n)} click${n === 1 ? "" : "s"}`;
  const and = a => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a.join(""));
  const counted = a => and(a.map(p => `${p[0]} (${p[1]})`));

  // ---------- small DOM helpers (labels always go in as text, never as HTML)
  function svg(tag, attrs = {}, parent) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  }
  function html(tag, attrs = {}, parent, text) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function label(parent, x, y, text, opts = {}) {
    const t = svg("text", {
      x, y, "text-anchor": opts.anchor || "start", fill: opts.fill || C.ink,
      "font-size": opts.size || 13, "font-weight": opts.weight, "dominant-baseline": opts.baseline,
      transform: opts.transform,
    }, parent);
    t.textContent = text;
    return t;
  }
  const canvas = document.createElement("canvas").getContext("2d");
  function textWidth(text, size = 13, weight = 400) {
    canvas.font = `${weight} ${size}px ${FONT}`;
    return canvas.measureText(text).width;
  }
  function fitText(text, maxWidth, size = 13) {
    let s = size;
    while (s > 10.5 && textWidth(text, s) > maxWidth) s -= 0.5;
    if (textWidth(text, s) <= maxWidth) return { text, size: s };
    let t = text;
    while (t.length > 4 && textWidth(`${t}…`, s) > maxWidth) t = t.slice(0, -1);
    return { text: `${t.trimEnd()}…`, size: s };
  }

  // a label that does not fit on one line at a readable size goes on two (each line fitted on its own)
  function fitLines(text, maxWidth, size = 13) {
    const one = fitText(text, maxWidth, size);
    if (!one.text.endsWith("…") && one.size >= 12) return { lines: [one.text], size: one.size };
    const words = text.split(" ");
    let best = null;
    for (let k = 1; k < words.length; k++) {
      const a = words.slice(0, k).join(" "), b = words.slice(k).join(" ");
      const w = Math.max(textWidth(a, 12), textWidth(b, 12));
      if (!best || w < best.w) best = { a, b, w };
    }
    if (best && best.w <= maxWidth) return { lines: [best.a, best.b], size: 12 };
    return { lines: [one.text], size: one.size };
  }
  function multiLabel(parent, x, y, fit, opts = {}) {
    if (fit.lines.length === 1) return label(parent, x, y, fit.lines[0], { ...opts, size: fit.size });
    const t = label(parent, x, y - 6.5, "", { ...opts, size: fit.size });
    fit.lines.forEach((line, i) => {
      const span = svg("tspan", { x, dy: i === 0 ? 0 : 13 }, t);
      span.textContent = line;
    });
    return t;
  }

  // ---------- scales and ticks
  const linear = (d0, d1, r0, r1) => v => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  const logScale = (d0, d1, r0, r1) => v => r0 + ((Math.log(v) - Math.log(d0)) / (Math.log(d1) - Math.log(d0))) * (r1 - r0);
  const fraction = v => (v >= 1 ? num(v, v % 1 ? 1 : 0) : `1/${Math.round(1 / v)}`);
  function powersOfTwo(lo, hi) {
    const out = [];
    for (let k = Math.floor(Math.log2(lo)); k <= Math.ceil(Math.log2(hi)); k++) out.push(2 ** k);
    return out;
  }

  // ---------- one tooltip for the page
  const tip = html("div", { class: "fig-tip", role: "status", "aria-live": "polite" });
  tip.hidden = true;
  function showTip(lines, x, y) {
    tip.replaceChildren();
    for (const line of lines) {
      const p = html("p", { class: line.lead ? "lead" : (line.head ? "head" : null) }, tip);
      if (line.key) {
        const k = svg("svg", { width: 14, height: 10, "aria-hidden": "true" }, p);
        svg("line", { x1: 1, y1: 5, x2: 13, y2: 5, stroke: line.key, "stroke-width": 2.5, "stroke-linecap": "round" }, k);
      }
      if (line.strong) html("strong", {}, p, line.strong);
      if (line.text) p.appendChild(document.createTextNode(line.text));
    }
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y + 14;
    if (left + r.width > window.innerWidth - 8) left = Math.max(8, x - r.width - 14);
    if (top + r.height > window.innerHeight - 8) top = Math.max(8, y - r.height - 14);
    tip.style.left = `${left + window.scrollX}px`;
    tip.style.top = `${top + window.scrollY}px`;
  }
  const hideTip = () => { tip.hidden = true; };
  function hoverable(node, lines, onEnter, onLeave) {
    node.setAttribute("tabindex", "0");
    node.addEventListener("pointermove", e => { onEnter && onEnter(); showTip(lines(), e.clientX, e.clientY); });
    node.addEventListener("pointerleave", () => { onLeave && onLeave(); hideTip(); });
    node.addEventListener("focus", () => {
      onEnter && onEnter();
      const b = node.getBoundingClientRect();
      showTip(lines(), b.left + b.width / 2, b.top + b.height / 2);
    });
    node.addEventListener("blur", () => { onLeave && onLeave(); hideTip(); });
    // a tap on a phone: show the same tooltip where the finger landed
    node.addEventListener("click", e => { e.stopPropagation(); onEnter && onEnter(); showTip(lines(), e.clientX, e.clientY); });
  }
  document.addEventListener("click", hideTip);

  // ---------- figure furniture
  function legend(fig, items) {
    const head = fig.querySelector(".fig-head");
    const box = html("div", { class: "fig-legend" }, head);
    for (const it of items) {
      const span = html("span", { class: "key" }, box);
      if (it.line) {
        const s = svg("svg", { width: 18, height: 12, "aria-hidden": "true" }, span);
        svg("line", { x1: 1, y1: 6, x2: 17, y2: 6, stroke: it.color, "stroke-width": 1.5 }, s);
      } else {
        const s = svg("svg", { width: 12, height: 12, "aria-hidden": "true" }, span);
        svg("circle", { cx: 6, cy: 6, r: it.r || 5, fill: it.color }, s);
      }
      span.appendChild(document.createTextNode(it.label));
    }
  }
  function tableView(fig, columns, rows, caption) {
    const d = html("details", { class: "fig-table" }, fig);
    html("summary", {}, d, "Show the numbers");
    const wrap = html("div", { class: "tw" }, d);
    const t = html("table", {}, wrap);
    if (caption) html("caption", {}, t, caption);
    const hr = html("tr", {}, html("thead", {}, t));
    for (const c of columns) html("th", { scope: "col", class: c.num ? "num" : null }, hr, c.label);
    const tb = html("tbody", {}, t);
    for (const r of rows) {
      if (r.group) { html("th", { colspan: columns.length, scope: "colgroup", class: "grp" }, html("tr", {}, tb), r.group); continue; }
      const tr = html("tr", {}, tb);
      columns.forEach((c, i) => html(i === 0 ? "th" : "td", { scope: i === 0 ? "row" : null, class: c.num ? "num" : null }, tr, r[i]));
    }
  }
  function responsive(body, draw) {
    let last = 0;
    const run = () => {
      const w = Math.floor(body.clientWidth);
      if (w && Math.abs(w - last) > 1) { last = w; hideTip(); draw(w); }
    };
    new ResizeObserver(run).observe(body);
    run();
  }
  function newSvg(body, width, height, labelText) {
    body.replaceChildren();
    return svg("svg", { width, height, viewBox: `0 0 ${width} ${height}`, role: "group", "aria-label": labelText,
                        "font-family": FONT }, body);
  }

  // ======================================================== 1-2. ranked lists
  const articleLines = (r, kind) => (kind === "sirens" ? [
    { lead: true, strong: `${ratio(r.score)} times`, text: " the clicks expected" },
    { head: true, text: r.title },
    { text: `${clicks(r.observed)} made, ${num(r.expected, 1)} expected, when the click led nowhere` },
    { text: `90% interval: ${ratio(r.low)} to ${ratio(r.high)}` },
    r.pages.length && { text: `Clicked most from ${counted(r.pages)}, on the way to ${and(r.targets.map(p => p[0]))}` },
  ] : [
    { lead: true, strong: `${ratio(r.score)} times`, text: " the clicks expected" },
    { head: true, text: r.title },
    { text: `${clicks(r.observed)} made, ${num(r.expected, 1)} expected, in ${num(r.offered)} chances where it was the best move` },
    { text: `90% interval: ${ratio(r.low)} to ${ratio(r.high)}` },
    r.pages.length && { text: `Passed by most on ${counted(r.pages)}` },
    r.instead.length && { text: `Players most often went to ${and(r.instead.map(p => p[0])).replace(/ and ([^,]*)$/, " or $1")} instead` },
  ]).filter(Boolean);

  function ranked(fig, data) {
    const kind = fig.dataset.kind;
    const rows = data[kind];
    const color = kind === "sirens" ? C.siren : C.monster;
    const body = fig.querySelector(".fig-body");
    let shown = Math.min(20, rows.length);
    const lo = Math.min(1, ...rows.map(r => r.low)), hi = Math.max(1, ...rows.map(r => r.high));
    const ticks = powersOfTwo(lo, hi);
    const d0 = ticks[0], d1 = ticks[ticks.length - 1];

    const lines = r => articleLines(r, kind);

    function draw(width) {
      const narrow = width < 560;
      const rowH = narrow ? 22 : 20;
      const labelMax = Math.min(narrow ? width * 0.46 : 270, Math.max(...rows.map(r => textWidth(r.title))) + 4);
      const x0 = labelMax + 12, x1 = width - 18, top = 30;
      const h = top + shown * rowH + 6;
      const s = newSvg(body, width, h, fig.querySelector(".fig-title").textContent);
      const x = logScale(d0, d1, x0, x1);
      for (const t of ticks) {
        svg("line", { x1: x(t), x2: x(t), y1: top - 6, y2: h - 4, stroke: t === 1 ? C.axis : C.grid, "stroke-width": 1 }, s);
        label(s, x(t), top - 12, `×${fraction(t)}`, { anchor: "middle", fill: C.ink2, size: 12 });
      }
      const g = svg("g", { role: "list" }, s);
      rows.slice(0, shown).forEach((r, i) => {
        const y = top + i * rowH + rowH / 2;
        const row = svg("g", { role: "listitem", "aria-label":
          `${r.title}: ${ratio(r.score)} times the clicks expected, 90% interval ${ratio(r.low)} to ${ratio(r.high)}` }, g);
        const band = svg("rect", { x: 0, y: y - rowH / 2, width, height: rowH, fill: "transparent" }, row);
        const fit = fitText(r.title, labelMax);
        label(row, labelMax, y, fit.text, { anchor: "end", size: fit.size, baseline: "central" });
        svg("line", { x1: x(r.low), x2: x(r.high), y1: y, y2: y, stroke: color, "stroke-width": 2,
                      "stroke-linecap": "round", "stroke-opacity": 0.45 }, row);
        svg("circle", { cx: x(r.score), cy: y, r: 4.5, fill: color, stroke: C.paper, "stroke-width": 2 }, row);
        if (i === 0) {
          const end = label(row, x(r.high) + 8, y, `×${ratio(r.score)}`, { fill: C.ink2, size: 12, baseline: "central" });
          end.setAttribute("stroke", C.paper); end.setAttribute("stroke-width", 3);
          end.setAttribute("paint-order", "stroke"); end.setAttribute("stroke-linejoin", "round");
        }
        hoverable(row, () => lines(r), () => band.setAttribute("fill", C.band), () => band.setAttribute("fill", "transparent"));
      });
    }

    responsive(body, draw);
    if (rows.length > shown) {
      const more = html("button", { type: "button", class: "fig-more", "aria-expanded": "false" }, fig, `Show all ${rows.length}`);
      fig.insertBefore(more, body.nextSibling);
      more.addEventListener("click", () => {
        const open = shown < rows.length;
        shown = open ? rows.length : 20;
        more.textContent = open ? "Show the top 20" : `Show all ${rows.length}`;
        more.setAttribute("aria-expanded", String(open));
        draw(Math.floor(body.clientWidth));
      });
    }
    tableView(fig, [
      { label: "Article" }, { label: "Clicks made", num: true }, { label: "Expected", num: true },
      { label: "Score", num: true }, { label: "90% interval", num: true },
    ], rows.map(r => [r.title, num(r.observed), num(r.expected, 1), ratio(r.score), `${ratio(r.low)} to ${ratio(r.high)}`]));
  }

  // ======================================================== 3. made vs expected
  function scatter(fig, data) {
    const body = fig.querySelector(".fig-body");
    const titles = data.title;
    const panels = [
      { key: "costly", title: "When the click led nowhere", hl: new Set(data.sirens), color: C.siren, word: "siren",
        names: ["Gardening", "Cinema of the United States", "Computer science", "United States"] },
      { key: "optimal", title: "When the click was the best move", hl: new Set(data.monsters), color: C.monster, word: "monster",
        names: ["Redshift", "Bulgaria", "Armenia", "United States"] },
    ];
    legend(fig, [
      { label: `The ${data.sirens.length} strongest sirens`, color: C.siren },
      { label: `The ${data.monsters.length} strongest monsters`, color: C.monster },
      { label: "Other articles", color: C.context, r: 3.5 },
      { label: "As many clicks as expected", color: C.axis, line: true },
    ]);
    const t = v => Math.log10(1 + v);
    const maxV = Math.max(...["costly", "optimal"].flatMap(k => [...data[k].observed, ...data[k].expected]));
    const top = 10 ** Math.ceil(Math.log10(maxV));
    const ticks = [0, 1, 10, 100, 1000, 10000].filter(v => v <= top);

    function panel(s, p, ox, oy, side) {
      const m = { l: 46, r: 10, t: 26, b: 40 };
      const w = side - m.l - m.r, h = side - m.t - m.b;
      const X = v => ox + m.l + (t(v) / t(top)) * w, Y = v => oy + m.t + h - (t(v) / t(top)) * h;
      const g = svg("g", {}, s);
      label(g, ox + m.l, oy + 14, p.title, { weight: 700, size: 13.5 });
      for (const v of ticks) {
        svg("line", { x1: X(v), x2: X(v), y1: Y(0), y2: Y(top), stroke: C.grid }, g);
        svg("line", { x1: X(0), x2: X(top), y1: Y(v), y2: Y(v), stroke: C.grid }, g);
        label(g, X(v) + (v === top ? 4 : 0), Y(0) + 16, num(v), { anchor: v === top ? "end" : "middle", fill: C.ink2, size: 11.5 });
        label(g, X(0) - 6, Y(v), num(v), { anchor: "end", fill: C.ink2, size: 11.5, baseline: "central" });
      }
      label(g, ox + m.l + w / 2, oy + side - 6, "Clicks expected", { anchor: "middle", fill: C.ink2, size: 12 });
      label(g, ox + 12, oy + m.t + h / 2, "Clicks made", { anchor: "middle", fill: C.ink2, size: 12,
            transform: `rotate(-90 ${ox + 12} ${oy + m.t + h / 2})` });
      svg("line", { x1: X(0), y1: Y(0), x2: X(top), y2: Y(top), stroke: C.axis, "stroke-width": 1.5 }, g);

      const pts = [];
      const d = data[p.key];
      const ctx = svg("g", { fill: C.context, "fill-opacity": 0.75 }, g);
      const hl = svg("g", { fill: p.color, stroke: C.paper, "stroke-width": 1 }, g);
      for (let i = 0; i < titles.length; i++) {
        if (!(d.expected[i] > 0)) continue;
        const isHl = p.hl.has(i);
        const cx = X(d.expected[i]), cy = Y(d.observed[i]);
        svg("circle", { cx: cx.toFixed(1), cy: cy.toFixed(1), r: isHl ? 3.2 : 1.9 }, isHl ? hl : ctx);
        pts.push({ i, cx, cy });
      }
      // a few names, placed where they do not collide
      const boxes = [];
      const strong = pts.filter(q => p.hl.has(q.i));
      const covers = box => strong.some(q => q.cx > box.x - 4 && q.cx < box.x + box.w + 4 && q.cy > box.y - 4 && q.cy < box.y + box.h + 4);
      for (const name of p.names) {
        const i = titles.indexOf(name);
        if (i < 0 || !(d.expected[i] > 0)) continue;
        const cx = X(d.expected[i]), cy = Y(d.observed[i]);
        const tw = textWidth(name, 12);
        if (side < 400 && tw > side * 0.33) continue;  // on a phone, a long name would hide the dots it is meant to point at
        // sirens sit above the diagonal, so their names go up and left; monsters sit below it, so theirs go down and right
        // the fourth value asks for a thin leader line from the dot to a name set further away
        const tries = p.key === "costly"
          ? [[cx - 8, cy - 6, "end"], [cx, cy - 10, "middle"], [cx - 16, cy - 18, "end", 1], [cx - 24, cy - 34, "end", 1],
             [cx - 8, cy + 4, "end"], [cx + 8, cy + 4, "start"]]
          : [[cx + 8, cy + 12, "start"], [cx, cy + 18, "middle"], [cx + 16, cy + 26, "start", 1], [cx + 24, cy + 40, "start", 1],
             [cx + 8, cy + 4, "start"], [cx - 8, cy + 4, "end"]];
        let placed = false;
        for (const strict of [true, false]) {
          for (const [lx, ly, anchor, lead] of tries) {
            const bx = anchor === "start" ? lx : anchor === "end" ? lx - tw : lx - tw / 2;
            const box = { x: bx - 2, y: ly - 11, w: tw + 4, h: 14 };
            const inside = box.x > ox + m.l && box.x + box.w < ox + side - 2 && box.y > oy + m.t - 4 && box.y + box.h < oy + m.t + h;
            if (inside && !boxes.some(b => box.x < b.x + b.w && b.x < box.x + box.w && box.y < b.y + b.h && b.y < box.y + box.h)
                && (!strict || !covers(box))) {
              boxes.push(box);
              if (lead) svg("line", { x1: cx, y1: cy, x2: anchor === "end" ? lx + 2 : lx - 2, y2: ly - 4, stroke: C.ink, "stroke-width": 0.8 }, g);
              const halo = label(g, lx, ly, name, { anchor, size: 12, fill: C.ink });
              halo.setAttribute("stroke", C.paper); halo.setAttribute("stroke-width", 3.5);
              halo.setAttribute("paint-order", "stroke"); halo.setAttribute("stroke-linejoin", "round");
              svg("circle", { cx, cy, r: 3.6, fill: "none", stroke: C.ink, "stroke-width": 1 }, g);
              placed = true;
              break;
            }
          }
          if (placed) break;
        }
      }
      // nearest-point hover over the whole plot area
      const ring = svg("circle", { r: 6, fill: "none", stroke: C.ink, "stroke-width": 1.5, visibility: "hidden" }, g);
      const hit = svg("rect", { x: X(0), y: Y(top), width: w, height: h, fill: "transparent" }, g);
      const cell = 18, grid = new Map();
      for (const q of pts) {
        const k = `${Math.floor(q.cx / cell)},${Math.floor(q.cy / cell)}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(q);
      }
      const near = e => {
        const b = s.getBoundingClientRect();
        const mx = e.clientX - b.left, my = e.clientY - b.top;
        let best = null, bd = 18 * 18;
        for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
          for (const q of grid.get(`${Math.floor(mx / cell) + a},${Math.floor(my / cell) + c}`) || []) {
            const dd = (q.cx - mx) ** 2 + (q.cy - my) ** 2;
            if (dd < bd) { bd = dd; best = q; }
          }
        }
        if (!best) { ring.setAttribute("visibility", "hidden"); hideTip(); return; }
        ring.setAttribute("cx", best.cx); ring.setAttribute("cy", best.cy); ring.setAttribute("visibility", "visible");
        const i = best.i;
        showTip([
          { lead: true, strong: `${ratio(d.score[i])} times`, text: " the clicks expected" },
          { head: true, text: titles[i] },
          { text: `${clicks(d.observed[i])} made, ${num(d.expected[i], 1)} expected` },
          ...(p.hl.has(i) ? [{ key: p.color, text: `Among the strongest ${p.word}s` }] : []),
        ], e.clientX, e.clientY);
      };
      hit.addEventListener("pointermove", near);
      hit.addEventListener("click", e => { e.stopPropagation(); near(e); });
      hit.addEventListener("pointerleave", () => { ring.setAttribute("visibility", "hidden"); hideTip(); });
    }

    responsive(body, width => {
      const two = width >= 600;
      const side = two ? Math.floor((width - 24) / 2) : Math.min(width, 420);
      const s = newSvg(body, width, two ? side : side * 2 + 16, fig.querySelector(".fig-title").textContent);
      panels.forEach((p, k) => panel(s, p, two ? k * (side + 24) : 0, two ? 0 : k * (side + 16), side));
    });
    const strongest = (p, n, low) => [...p.hl].map(i => ({ i, s: data[p.key].score[i] }))
      .sort((a, b) => (low ? a.s - b.s : b.s - a.s)).slice(0, n);
    const rowsFor = p => strongest(p, 10, p.key === "optimal").map(({ i }) =>
      [titles[i], num(data[p.key].observed[i]), num(data[p.key].expected[i], 1), ratio(data[p.key].score[i])]);
    tableView(fig, [{ label: "Article" }, { label: "Clicks made", num: true }, { label: "Expected", num: true }, { label: "Score", num: true }],
      [{ group: "When the click led nowhere: the 10 strongest sirens" }, ...rowsFor(panels[0]),
       { group: "When the click was the best move: the 10 strongest monsters" }, ...rowsFor(panels[1])]);
  }

  // ======================================================== 4-5. dot rows
  // spec: rows [{label, values: {series: {v, lo?, hi?}}, tip}] or {group}; series [{key, label, color}]
  function dotRows(fig, spec) {
    const body = fig.querySelector(".fig-body");
    if (!spec.noLegend) legend(fig, spec.series);
    const [d0, d1] = spec.domain;
    function draw(width) {
      const narrow = width < 560;
      const rowH = spec.series.length > 1 ? 34 : 26, groupH = 30, top = 26;
      const labelMax = Math.min(narrow ? width * 0.42 : 300, Math.max(...spec.rows.map(r => textWidth(r.label || "", 13))) + 4);
      const x0 = labelMax + 14, x1 = width - 22;
      // a row whose label takes two lines is 12 px taller, so the lines of neighbouring rows never mingle
      const fits = spec.rows.map(r => (r.group ? null : fitLines(r.label, labelMax)));
      const heightOf = (r, k) => (r.group ? groupH : rowH + (fits[k].lines.length > 1 ? 12 : 0));
      let h = top;
      spec.rows.forEach((r, k) => { h += heightOf(r, k); });
      const s = newSvg(body, width, h + 8, fig.querySelector(".fig-title").textContent);
      const x = (spec.log ? logScale : linear)(d0, d1, x0, x1);
      for (const t of spec.ticks) {
        svg("line", { x1: x(t), x2: x(t), y1: top - 6, y2: h, stroke: t === spec.ref ? C.axis : C.grid }, s);
        label(s, x(t), top - 12, spec.tickFormat(t), { anchor: "middle", fill: C.ink2, size: 12 });
      }
      let y = top;
      spec.rows.forEach((r, k) => {
        if (r.group) {
          svg("rect", { x: 0, y: y + 6, width: textWidth(r.group, 13, 700) + 6, height: groupH - 10, fill: C.paper }, s);
          label(s, 0, y + groupH - 10, r.group, { weight: 700, size: 13 });
          y += groupH;
          return;
        }
        const rh = heightOf(r, k), cy = y + rh / 2;
        const row = svg("g", { role: "group", "aria-label": r.aria }, s);
        const band = svg("rect", { x: 0, y, width, height: rh, fill: "transparent" }, row);
        multiLabel(row, labelMax, cy, fits[k], { anchor: "end", baseline: "central" });
        spec.series.forEach((se, k) => {
          const v = r.values[se.key];
          if (!v) return;
          const dy = spec.series.length > 1 ? (k - (spec.series.length - 1) / 2) * 9 : 0;
          if (v.lo !== undefined) svg("line", { x1: x(v.lo), x2: x(v.hi), y1: cy + dy, y2: cy + dy, stroke: se.color,
                                                "stroke-width": 2, "stroke-linecap": "round", "stroke-opacity": 0.5 }, row);
          svg("circle", { cx: x(v.v), cy: cy + dy, r: 4.5, fill: se.color, stroke: C.paper, "stroke-width": 2 }, row);
        });
        hoverable(row, () => r.tip, () => band.setAttribute("fill", C.band), () => band.setAttribute("fill", "transparent"));
        y += rh;
      });
    }
    responsive(body, draw);
    tableView(fig, spec.table.columns, spec.table.rows);
  }

  function checks(fig, d) {
    const names = [
      ["meaning", "A deeper measure of meaning"],
      ["shortest routes", "Counting shortest routes"],
      ["ways forward", "Counting ways forward"],
      ["famous puzzles", "The famous puzzles added back"],
    ];
    const series = [{ key: "siren", label: "Sirens", color: C.siren }, { key: "monster", label: "Monsters", color: C.monster }];
    const rows = [{ group: "Refitting the model with one change" }];
    for (const [k, lab] of names) {
      const c = d[k];
      rows.push({
        label: lab, aria: `${lab}: rank correlation ${c.siren.Spearman} for sirens, ${c.monster.Spearman} for monsters`,
        values: { siren: { v: c.siren.Spearman }, monster: { v: c.monster.Spearman } },
        tip: [
          { head: true, text: lab },
          { key: C.siren, strong: num(c.siren.Spearman, 3), text: ` for sirens; ${pct(c.siren["top 10% kept"])} of the top 10% stay there` },
          { key: C.monster, strong: num(c.monster.Spearman, 3), text: ` for monsters; ${pct(c.monster["top 10% kept"])} stay` },
        ],
      });
    }
    rows.push({ group: "For comparison: two halves of the data" });
    rows.push({
      label: "No target in common", aria: `Two halves with no target in common: reliability ${d.reliability.siren} for sirens, ${d.reliability.monster} for monsters`,
      values: { siren: { v: d.reliability.siren }, monster: { v: d.reliability.monster } },
      tip: [
        { head: true, text: "Two halves of the data with no target in common" },
        { key: C.siren, strong: num(d.reliability.siren, 2), text: " reliability for sirens" },
        { key: C.monster, strong: num(d.reliability.monster, 2), text: " for monsters" },
      ],
    });
    dotRows(fig, {
      series, rows, domain: [0.75, 1], ticks: [0.75, 0.8, 0.85, 0.9, 0.95, 1], ref: 1, tickFormat: v => num(v, 2),
      table: {
        columns: [{ label: "Check" }, { label: "Sirens", num: true }, { label: "Monsters", num: true },
                  { label: "Top 10% kept (sirens)", num: true }, { label: "(monsters)", num: true }],
        rows: [...names.map(([k, lab]) => [lab, num(d[k].siren.Spearman, 3), num(d[k].monster.Spearman, 3),
                                             pct(d[k].siren["top 10% kept"]), pct(d[k].monster["top 10% kept"])]),
               ["Two halves, no target in common (reliability)", num(d.reliability.siren, 2), num(d.reliability.monster, 2), "", ""]],
      },
    });
  }

  function pull(fig, d) {
    const groups = [
      ["films_tv_games", "Films, TV and games"], ["diseases", "Diseases"], ["war_military", "War and the military"],
      ["animals", "Animals"], ["celebrities", "Famous people"], ["countries", "Countries"],
      ["chemical_elements", "Chemical elements"],
    ];
    const series = [{ key: "sirens", label: "When the click led nowhere", color: C.siren },
                    { key: "monsters", label: "When it was the best move", color: C.monster }];
    const tipFor = (lab, k, n) => [
      { head: true, text: n ? `${lab} (${n} articles)` : lab },
      ...series.map(se => ({ key: se.color, strong: `×${num(d[se.key][k].multiplier, 2)}`,
                             text: ` ${se.label.toLowerCase()} (95%: ${num(d[se.key][k].low, 2)} to ${num(d[se.key][k].high, 2)})` })),
    ];
    const row = (k, lab, n) => ({
      label: lab, aria: `${lab}: multiplier ${d.sirens[k].multiplier} when the click led nowhere, ${d.monsters[k].multiplier} when it was the best move`,
      values: Object.fromEntries(series.map(se => [se.key, { v: d[se.key][k].multiplier, lo: d[se.key][k].low, hi: d[se.key][k].high }])),
      tip: tipFor(lab, k, n),
    });
    const rows = [{ group: "Kind of article, against similar ones" },
                  ...groups.map(([k, lab]) => row(k, lab, d.articles[k])),
                  { group: "Length" }, row("log2_words", "Twice as long")];
    dotRows(fig, {
      series, rows, log: true, domain: [0.2, 2.5], ticks: [0.25, 0.5, 1, 2], ref: 1, tickFormat: v => `×${fraction(v)}`,
      table: {
        columns: [{ label: "" }, { label: "Led nowhere", num: true }, { label: "95% interval", num: true },
                  { label: "Best move", num: true }, { label: "95% interval", num: true }],
        rows: [...groups, ["log2_words", "Twice as long"]].map(([k, lab]) => [lab,
          `×${num(d.sirens[k].multiplier, 2)}`, `${num(d.sirens[k].low, 2)} to ${num(d.sirens[k].high, 2)}`,
          `×${num(d.monsters[k].multiplier, 2)}`, `${num(d.monsters[k].low, 2)} to ${num(d.monsters[k].high, 2)}`]),
      },
    });
  }

  // ======================================================== 6. give-up dumbbells
  function giveUp(fig, data) {
    const body = fig.querySelector(".fig-body");
    const ITEMS = { optimal: ["An optimal click", C.optimal], costly: ["A costly click", C.costly], siren: ["A costly click on a siren", C.siren] };
    legend(fig, Object.values(ITEMS).map(([lab, color]) => ({ label: lab, color })));
    const order = [["all games", "All games", "All games"], ["featured puzzles", "The four famous puzzles", "Famous puzzles"],
                   ["other games", "Every other game", "Other games"]];
    const blocks = [
      { comparison: "costly vs optimal", title: "A costly click instead of an optimal one", from: "optimal", to: "costly" },
      { comparison: "siren vs other costly", title: "A siren instead of another costly click", from: "costly", to: "siren" },
    ];
    const get = (c, g) => data.find(r => r.comparison === c && r.games === g);
    const signed = v => `${v > 0 ? "+" : "−"}${num(Math.abs(v) * 100, 1)}`;
    function draw(width) {
      const narrow = width < 560;
      const names = order.map(o => (narrow ? o[2] : o[1]));
      const labelMax = Math.max(...names.map(n => textWidth(n))) + 4;
      const x0 = labelMax + 14, x1 = width - (narrow ? 74 : 104), rowH = 30, groupH = 32, top = 26;
      const h = top + blocks.length * (groupH + order.length * rowH) + 6;
      const s = newSvg(body, width, h, fig.querySelector(".fig-title").textContent);
      const x = linear(0, 0.6, x0, x1);
      [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].forEach((t, k) => {
        svg("line", { x1: x(t), x2: x(t), y1: top - 6, y2: h, stroke: t === 0 ? C.axis : C.grid }, s);
        if (!narrow || k % 2 === 0) label(s, x(t), top - 12, pct(t), { anchor: "middle", fill: C.ink2, size: 12 });
      });
      label(s, width, top - 12, "Change", { anchor: "end", fill: C.ink2, size: 12 });
      let y = top;
      for (const b of blocks) {
        svg("rect", { x: 0, y: y + 6, width: textWidth(b.title, 13, 700) + 6, height: groupH - 10, fill: C.paper }, s);
        label(s, 0, y + groupH - 10, b.title, { weight: 700, size: 13 });
        y += groupH;
        for (const [key, lab, short] of order) {
          const r = get(b.comparison, key);
          const cy = y + rowH / 2;
          const shown = narrow ? short : lab;
          const row = svg("g", { role: "group", "aria-label":
            `${b.title}, ${lab}: ${pct(r.control_mean)} gave up after ${ITEMS[b.from][0].toLowerCase()}, ${pct(r.treated_mean)} after ${ITEMS[b.to][0].toLowerCase()}` }, s);
          const band = svg("rect", { x: 0, y, width, height: rowH, fill: "transparent" }, row);
          label(row, labelMax, cy, shown, { anchor: "end", baseline: "central" });
          svg("line", { x1: x(r.control_mean), x2: x(r.treated_mean), y1: cy, y2: cy, stroke: C.context, "stroke-width": 2 }, row);
          svg("circle", { cx: x(r.control_mean), cy, r: 5, fill: ITEMS[b.from][1], stroke: C.paper, "stroke-width": 2 }, row);
          svg("circle", { cx: x(r.treated_mean), cy, r: 5, fill: ITEMS[b.to][1], stroke: C.paper, "stroke-width": 2 }, row);
          label(row, width, cy, `${signed(r.estimate)} pts`, { anchor: "end", fill: C.ink, size: 12.5, baseline: "central" });
          hoverable(row, () => [
            { lead: true, strong: `${signed(r.estimate)} points`, text: ` (95%: ${signed(r.ci_low)} to ${signed(r.ci_high)})` },
            { head: true, text: `${b.title}, ${lab.toLowerCase()}` },
            { key: ITEMS[b.from][1], text: `${pct(r.control_mean)} gave up after ${ITEMS[b.from][0].toLowerCase()}` },
            { key: ITEMS[b.to][1], text: `${pct(r.treated_mean)} after ${ITEMS[b.to][0].toLowerCase()}` },
            { text: `${num(r.n_treated)} clicks compared in ${num(r.n_contexts)} page and target pairs` },
          ], () => band.setAttribute("fill", C.band), () => band.setAttribute("fill", "transparent"));
          y += rowH;
        }
      }
    }
    responsive(body, draw);
    tableView(fig, [{ label: "" }, { label: "Gave up before", num: true }, { label: "after", num: true },
                    { label: "Change (points)", num: true }, { label: "95% interval", num: true }],
      blocks.flatMap(b => [{ group: b.title }, ...order.map(([key, lab]) => {
        const r = get(b.comparison, key);
        return [lab, pct(r.control_mean), pct(r.treated_mean), signed(r.estimate), `${signed(r.ci_low)} to ${signed(r.ci_high)}`];
      })]));
  }

  // ======================================================== where the next click goes
  function quality(fig, d) {
    const body = fig.querySelector(".fig-body");
    const parts = [["closer", "One step closer", C.optimal], ["same", "As far as before", C.costly],
                   ["farther", "Further away", C.ink2]];
    legend(fig, parts.map(([, lab, color]) => ({ label: lab, color })));
    const away = n => `${n} click${n === 1 ? "" : "s"} away`;
    const rows = [{ label: "All clicks", ...d.overall }, ...d.by_distance.map(r => ({ label: away(r.du), ...r }))];
    const tipFor = r => [
      { lead: true, strong: pct(r.closer), text: " of the clicks got closer" },
      { head: true, text: r.label === "All clicks" ? `All ${num(r.clicks)} clicks` : `${num(r.clicks)} clicks with the target ${away(r.du)}` },
      ...parts.map(([k, lab, color]) => ({ key: color, text: `${pct(r[k])} ${lab.toLowerCase()}` })),
    ];
    function draw(width) {
      const labelMax = Math.max(...rows.map(r => textWidth(r.label))) + 4;
      const x0 = labelMax + 14, x1 = width - 4, rowH = 34, barH = 22, top = 6;
      const h = top + rows.length * rowH + (rows.length > 1 ? 10 : 0);
      const s = newSvg(body, width, h, fig.querySelector(".fig-title").textContent);
      const x = linear(0, 1, x0, x1);
      rows.forEach((r, i) => {
        const y = top + i * rowH + (i > 0 ? 10 : 0);
        const cy = y + rowH / 2;
        const row = svg("g", { role: "group", "aria-label":
          `${r.label}: ${pct(r.closer)} closer, ${pct(r.same)} as far, ${pct(r.farther)} further` }, s);
        const band = svg("rect", { x: 0, y, width, height: rowH, fill: "transparent" }, row);
        label(row, labelMax, cy, r.label, { anchor: "end", baseline: "central", weight: i === 0 ? 700 : null });
        let acc = 0;
        for (const [k, , color] of parts) {
          const a = x(acc), b = x(acc + r[k]);
          const w = Math.max(0, b - a - (k === "farther" ? 0 : 2));
          svg("rect", { x: a, y: cy - barH / 2, width: w, height: barH, fill: color }, row);
          // white on blue and dark grey, ink on the light grey: every label keeps a contrast of 4.5 or more
          if (w > 38) label(row, a + 7, cy, pct(r[k]), { fill: k === "same" ? C.ink : C.paper, size: 12.5,
                                                         baseline: "central", weight: 700 });
          acc += r[k];
        }
        hoverable(row, () => tipFor(r), () => band.setAttribute("fill", C.band), () => band.setAttribute("fill", "transparent"));
      });
    }
    responsive(body, draw);
    tableView(fig, [{ label: "" }, { label: "Clicks", num: true }, ...parts.map(([, lab]) => ({ label: lab, num: true }))],
      rows.map(r => [r.label, num(r.clicks), ...parts.map(([k]) => `${num(100 * r[k], 1)}%`)]));
  }

  // ======================================================== what a sensible click looks like
  function odds(fig, d) {
    const LN2 = Math.log(2);
    const ROWS = [
      { group: "Where it leads" },
      ["closer", "One step closer"], ["farther", "One step further"],
      { group: "What it says" },
      ["similarity", "Text more like the target's", 1, "for one standard deviation more similarity"],
      { group: "Where it sits" },
      ["position", "At the bottom of the page, not the top"],
      ["block_list", "In a list"], ["block_infobox", "In the infobox"], ["block_table", "In a table"],
      ["block_caption", "In an image caption"], ["block_navbox", "In a navigation box"],
      ["log_crowd", "Among twice as many similar links", LN2, "per doubling of the similar links around it"],
      { group: "How often it appears" },
      ["log_links", "Linked twice as often on the page", LN2, "per doubling of the links to it on the page"],
      ["log_mentions", "Named twice as often in the text", LN2, "per doubling of its mentions in the text"],
      { group: "The article itself" },
      ["log_indegree", "More popular", 1, "for one standard deviation more incoming links (log)"],
      ["visited", "Already visited in this game"],
    ];
    const where = { block_list: "a list", block_infobox: "the infobox", block_table: "a table", block_caption: "an image caption",
                    block_navbox: "a navigation box" };
    const value = (f, scale = 1) => {
      const c = d.coef[f];
      return { v: Math.exp(scale * c.coef), lo: Math.exp(scale * (c.coef - 1.96 * c.se)), hi: Math.exp(scale * (c.coef + 1.96 * c.se)) };
    };
    const times = v => `×${v >= 1 ? num(v, 2) : num(v, 2)}`;
    const rows = ROWS.map(r => {
      if (!Array.isArray(r)) return r;
      const [f, lab, scale, unit] = r;
      const v = value(f, scale);
      const against = where[f] ? "than in the running text" : f === "closer" || f === "farther" ? "than a link that leaves the player as far away"
        : f === "position" ? "than at the very top" : unit ? unit : f === "visited" ? "than an article not seen yet" : "";
      return {
        label: lab, aria: `${lab}: odds ${times(v.v)}`, values: { odds: v },
        tip: [
          { lead: true, strong: `${times(v.v)} the odds`, text: "" },
          { head: true, text: lab },
          { text: against ? `${against[0].toUpperCase()}${against.slice(1)}` : "" },
          { text: `95% interval: ${times(v.lo)} to ${times(v.hi)}` },
        ].filter(l => l.text !== "" || l.lead),
      };
    });
    dotRows(fig, {
      series: [{ key: "odds", label: "Odds ratio", color: C.optimal }], noLegend: true, rows, log: true,
      domain: [0.2, 4], ticks: [0.25, 0.5, 1, 2, 4], ref: 1, tickFormat: v => `×${fraction(v)}`,
      table: {
        columns: [{ label: "" }, { label: "Odds ratio", num: true }, { label: "95% interval", num: true }],
        rows: rows.map(r => (r.group ? r : [r.label, times(r.values.odds.v), `${times(r.values.odds.lo)} to ${times(r.values.odds.hi)}`])),
      },
    });
  }

  // ======================================================== every category that stands out
  function scan(fig, d) {
    const NAMES = {
      European_Geography: "European geography", African_Geography: "African geography", Geography_of_Asia: "Asian geography",
      Geography_of_the_Middle_East: "Middle Eastern geography", Geography_of_Great_Britain: "British geography",
      Central_and_South_American_Geography: "Central and South American geography",
      North_American_Geography: "North American geography", General_Geography: "General geography",
      Musical_genres_styles_eras_and_events: "Musical genres and styles", Political_People: "Political figures",
      USA_Presidents: "US presidents", Monarchs_of_Great_Britain: "British monarchs", General_history: "General history",
      British_History: "British history",
    };
    const pretty = c => {
      const last = c.split(".").pop();
      return NAMES[last] || last.replace(/_/g, " ").replace(/^./, m => m.toUpperCase());
    };
    const path = c => c.replace(/^subject\./, "").split(".").map(p => p.replace(/_/g, " ")).join(", ");
    const monsters = new Map(d.monster_all.map(r => [r.category, r]));
    const row = r => {
      const m = monsters.get(r.category);
      return {
        label: pretty(r.category), aria: `${pretty(r.category)}: multiplier ${num(r.multiplier, 2)}`,
        values: { siren: { v: r.multiplier, lo: r.low, hi: r.high } },
        tip: [
          { lead: true, strong: `×${num(r.multiplier, 2)}`, text: " the clicks expected when the click led nowhere" },
          { head: true, text: `${path(r.category)} (${num(r.articles)} articles)` },
          { text: `95% interval: ×${num(r.low, 2)} to ×${num(r.high, 2)}` },
          ...(m ? [{ text: `When it was the best move: ×${num(m.multiplier, 2)}${m.p_holm < 0.05 ? "" : ", not distinguishable from 1"}` }] : []),
        ],
      };
    };
    const up = d.siren.filter(r => r.multiplier > 1).sort((a, b) => b.multiplier - a.multiplier);
    const down = d.siren.filter(r => r.multiplier < 1).sort((a, b) => a.multiplier - b.multiplier);
    const rows = [{ group: `More clicks than expected (${up.length})` }, ...up.map(row),
                  { group: `Fewer clicks than expected (${down.length})` }, ...down.map(row)];
    const lo = Math.min(...d.siren.map(r => r.low)), hi = Math.max(...d.siren.map(r => r.high));
    const ticks = powersOfTwo(Math.min(lo, 0.5), Math.max(hi, 2));
    dotRows(fig, {
      series: [{ key: "siren", label: "Multiplier", color: C.siren }], noLegend: true, rows, log: true,
      domain: [ticks[0], ticks[ticks.length - 1]], ticks, ref: 1, tickFormat: v => `×${fraction(v)}`,
      table: {
        columns: [{ label: "Category" }, { label: "Articles", num: true }, { label: "Multiplier", num: true },
                  { label: "95% interval", num: true }],
        rows: rows.map(r => (r.group ? r : (() => {
          const x = d.siren.find(q => pretty(q.category) === r.label);
          return [path(x.category), num(x.articles), `×${num(x.multiplier, 2)}`, `×${num(x.low, 2)} to ×${num(x.high, 2)}`];
        })())),
      },
    });
  }

  // ======================================================== four puzzles
  function puzzles(fig, data) {
    const body = fig.querySelector(".fig-body");
    const KIND = { closer: ["One step closer", C.optimal], siren: ["A siren", C.siren], other: ["Another link", C.costly] };
    legend(fig, Object.values(KIND).map(([lab, color]) => ({ label: lab, color })));
    const kindOf = l => (l.kind === "closer" ? "closer" : l.siren ? "siren" : "other");
    const signed = v => `${v > 0 ? "+" : "−"}${num(Math.abs(v) * 100, 1)}`;
    function panel(s, p, ox, oy, w) {
      const g = svg("g", {}, s);
      label(g, ox, oy + 16, `${p.source} to ${p.target}`, { weight: 700, size: 14 });
      label(g, ox, oy + 36, `${num(p.games)} games, ${pct(p.finished)} finished, shortest route ${p.shortest} clicks`,
            { fill: C.ink2, size: 12.5 });
      const labelMax = Math.min(w * 0.42, Math.max(...p.first.map(l => textWidth(l.title, 13))) + 4);
      const valueW = 92, x0 = ox + labelMax + 10, x1 = ox + w - valueW;
      const maxShare = Math.max(...p.first.map(l => l.share));
      const x = linear(0, maxShare, x0, x1);
      const rowH = 26, top = oy + 50;
      label(g, ox + w, top - 4, "gave up", { anchor: "end", fill: C.ink2, size: 11.5 });
      p.first.forEach((l, i) => {
        const cy = top + i * rowH + rowH / 2;
        const [kindLabel, color] = KIND[kindOf(l)];
        const row = svg("g", { role: "group", "aria-label": `${l.title}: ${pct(l.share)} of first clicks, ${pct(l.gave_up)} gave up` }, g);
        const band = svg("rect", { x: ox, y: cy - rowH / 2, width: w, height: rowH, fill: "transparent" }, row);
        const fit = fitText(l.title, labelMax, 13);
        label(row, ox + labelMax, cy, fit.text, { anchor: "end", size: fit.size, baseline: "central" });
        svg("rect", { x: x0, y: cy - 8, width: Math.max(2, x(l.share) - x0), height: 16, fill: color }, row);
        label(row, x(l.share) + 6, cy, pct(l.share), { fill: C.ink, size: 12.5, baseline: "central" });
        label(row, ox + w, cy, pct(l.gave_up), { anchor: "end", fill: C.ink, size: 12.5, baseline: "central" });
        hoverable(row, () => [
          { lead: true, strong: pct(l.share), text: ` of the first clicks (${num(l.games)} games)` },
          { head: true, text: l.title },
          { key: color, text: l.kind === "closer" ? "One step closer to the target" : `${kindLabel}: ${l.kind === "same" ? "leaves the player as far away" : "takes the player further"}` },
          { text: `${pct(l.gave_up)} of these games were given up` },
        ], () => band.setAttribute("fill", C.band), () => band.setAttribute("fill", "transparent"));
      });
      const e = p.effect;
      const fy = top + p.first.length * rowH + 20;
      const foot = label(g, ox, fy, "", { size: 12.5, fill: C.ink2 });
      foot.textContent = e
        ? `After a siren: ${signed(e.estimate)} points of giving up (95%: ${signed(e.ci_low)} to ${signed(e.ci_high)})`
        : "Too few siren clicks to compare";
      return fy + 8 - oy;
    }
    function draw(width) {
      const two = width >= 700;
      const gap = 36, w = two ? Math.floor((width - gap) / 2) : width;
      const heights = data.map(p => 50 + p.first.length * 26 + 28);
      const rowsOf = two ? [[0, 1], [2, 3]] : data.map((_, i) => [i]);
      let total = 0;
      const tops = [];
      for (const r of rowsOf) { tops.push(total); total += Math.max(...r.map(i => heights[i])) + 26; }
      const s = newSvg(body, width, total, fig.querySelector(".fig-title").textContent);
      rowsOf.forEach((r, k) => r.forEach((i, j) => panel(s, data[i], j * (w + gap), tops[k], w)));
    }
    responsive(body, draw);
    tableView(fig, [{ label: "First click" }, { label: "Share", num: true }, { label: "Games", num: true },
                    { label: "Gave up", num: true }],
      data.flatMap(p => [{ group: `${p.source} to ${p.target}` },
                         ...p.first.map(l => [`${l.title}${l.siren ? " (siren)" : ""}`, pct(l.share), num(l.games), pct(l.gave_up)])]));
  }

  // ======================================================== sirens are rarely hubs
  function hubs(fig, d) {
    const body = fig.querySelector(".fig-body");
    legend(fig, [{ label: "The 40 strongest sirens", color: C.siren }, { label: "The 40 strongest monsters", color: C.monster },
                 { label: "Every article", color: C.context, r: 3.5 }]);
    const rows = [
      { key: "all", label: `All ${num(d.all.length)} articles`, pts: d.all.map(v => ["", v]), color: C.context },
      { key: "sirens", label: "Sirens", pts: d.sirens, color: C.siren },
      { key: "monsters", label: "Monsters", pts: d.monsters, color: C.monster },
    ];
    const median = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    const jitter = i => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const top = Math.max(...d.all);
    const ticks = [0, 1, 10, 100, 1000].filter(v => v <= top);
    const medians = rows.map(r => median(r.pts.map(p => p[1])));
    const medianText = m => `median ${num(m, m % 1 ? 1 : 0)}`;
    function draw(width) {
      const labelMax = Math.max(...rows.map((r, k) => Math.max(textWidth(r.label), textWidth(medianText(medians[k]), 12)))) + 4;
      const x0 = labelMax + 14, x1 = width - 10, rowH = 54, axisTop = 22;
      const h = axisTop + rows.length * rowH + 24;
      const s = newSvg(body, width, h, fig.querySelector(".fig-title").textContent);
      const t = v => Math.log10(1 + v);
      const x = v => x0 + (t(v) / t(top)) * (x1 - x0);
      svg("rect", { x: x(d.top_tenth), y: axisTop - 6, width: x1 - x(d.top_tenth), height: rows.length * rowH + 6, fill: C.band }, s);
      label(s, x1, h - 6, "Best-linked tenth", { anchor: "end", fill: C.ink2, size: 12 });
      for (const v of ticks) {
        svg("line", { x1: x(v), x2: x(v), y1: axisTop - 6, y2: axisTop + rows.length * rowH, stroke: C.grid }, s);
        label(s, x(v), axisTop - 12, num(v), { anchor: "middle", fill: C.ink2, size: 12 });
      }
      label(s, x0, h - 6, "Articles linking to it", { fill: C.ink2, size: 12 });
      rows.forEach((r, k) => {
        const y = axisTop + k * rowH, cy = y + rowH / 2;
        // the median goes under the row's name, so it never sits on a dot
        label(s, labelMax, cy - 8, r.label, { anchor: "end", baseline: "central" });
        label(s, labelMax, cy + 10, medianText(medians[k]), { anchor: "end", baseline: "central", fill: C.ink2, size: 12 });
        const g = svg("g", {}, s);
        r.pts.forEach(([title, v], i) => {
          const dy = (jitter(i + 7 * k) - 0.5) * (rowH - 18);
          const c = svg("circle", { cx: x(v).toFixed(1), cy: (cy + dy).toFixed(1), r: r.key === "all" ? 1.6 : 4.2,
                                    fill: r.color, "fill-opacity": r.key === "all" ? 0.6 : 1,
                                    stroke: r.key === "all" ? null : C.paper, "stroke-width": r.key === "all" ? null : 1.2 }, g);
          if (r.key !== "all") hoverable(c, () => [
            { lead: true, strong: num(v), text: ` article${v === 1 ? "" : "s"} link to it` },
            { head: true, text: title },
            { key: r.color, text: r.key === "sirens" ? "Among the 40 strongest sirens" : "Among the 40 strongest monsters" },
          ]);
        });
        svg("line", { x1: x(medians[k]), x2: x(medians[k]), y1: y + 6, y2: y + rowH - 6, stroke: C.ink, "stroke-width": 2 }, s);
      });
    }
    responsive(body, draw);
    const share = a => a.filter(p => p[1] > d.top_tenth).length;
    tableView(fig, [{ label: "" }, { label: "Median incoming links", num: true }, { label: "In the best-linked tenth", num: true }],
      [["Sirens (40 strongest)", num(median(d.sirens.map(p => p[1])), 1), `${share(d.sirens)} of 40`],
       ["Monsters (40 strongest)", num(median(d.monsters.map(p => p[1])), 1), `${share(d.monsters)} of 40`],
       ["All articles", num(median(d.all), 1), "10%"]]);
  }

  // ======================================================== the closing chart
  function navbox(fig, data) {
    for (const list of fig.querySelectorAll(".nb-list")) {
      const kind = list.dataset.kind;
      const rows = data[kind].slice(0, 10);
      rows.forEach((r, i) => {
        const cell = html("span", { class: "nb-cell" }, list);
        const item = html("span", { class: "nb-item", role: "button", "aria-label": `${r.title}: ${ratio(r.score)} times the clicks expected` }, cell, r.title);
        hoverable(item, () => articleLines(r, kind));
        if (i < rows.length - 1) {
          html("span", { class: "nb-sep", "aria-hidden": "true" }, cell, " /");
          list.appendChild(document.createTextNode(" "));
        }
      });
    }
  }

  // ======================================================== boot
  const DRAW = { ranked, scatter, checks, pull, giveUp, navbox, quality, odds, scan, puzzles, hubs };
  const cache = {};
  const load = src => (cache[src] = cache[src] || fetch(base + src + version).then(r => r.json()));
  async function boot() {
    document.body.appendChild(tip);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    for (const fig of document.querySelectorAll("figure[data-fig]")) {
      const fn = DRAW[fig.dataset.fig];
      if (!fn) continue;
      load(fig.dataset.src).then(d => fn(fig, d)).catch(err => {
        (fig.querySelector(".fig-body") || fig).textContent = "This figure could not be loaded.";
        console.error(err);
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
