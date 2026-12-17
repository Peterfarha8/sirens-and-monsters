// "Your first click": the Brain page as players saw its links, and what 1,835 of them clicked first.
(() => {
  const root = document.getElementById("fc");
  if (!root) return;
  const base = window.SITE_BASE || "";
  const version = window.SITE_VERSION ? `?v=${window.SITE_VERSION}` : "";
  const lead = root.querySelector(".wp-lead");
  const result = root.querySelector(".fc-result");

  // The opening of the article, with its first three links where they appear in the text.
  const LEAD = ["In ", ["animals", "Animal"], ", the brain, or encephalon (Greek for “in the head”), is the control centre of the central nervous system. In humans, it is an organ of thought. While all ",
    ["vertebrates", "Vertebrate"], " have a brain, ", ["invertebrates", "Invertebrate"], " have either a centralized brain or collections of individual ganglia."];

  const pct = (x) => (x < 0.01 ? "<1%" : `${Math.round(100 * x)}%`);

  function button(text, link) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "wlink";
    b.textContent = text;
    b.dataset.title = link.title;
    b.setAttribute("aria-pressed", "false");
    return b;
  }

  function init(d) {
    const links = d.links;
    const byTitle = new Map(links.map((l) => [l.title, l]));
    const total = links.reduce((s, l) => s + l.games, 0);
    const closer = links.filter((l) => l.kind === "closer");
    const closerShare = closer.reduce((s, l) => s + l.games, 0) / total;
    const buttons = [];

    lead.replaceChildren();
    for (const part of LEAD) {
      if (typeof part === "string") lead.append(part);
      else {
        const b = button(part[0], byTitle.get(part[1]));
        buttons.push(b);
        lead.append(b);
      }
    }
    const inLead = new Set(LEAD.filter((p) => typeof p !== "string").map((p) => p[1]));
    const further = document.createElement("p");
    further.className = "wp-further";
    further.textContent = `Further down the page, in the order they appear (${links.length - inLead.size} more links):`;
    const list = document.createElement("p");
    list.className = "wp-links";
    const rest = links.filter((l) => !inLead.has(l.title));
    rest.forEach((l, i) => {
      const item = document.createElement("span");
      item.className = "item";
      const b = button(l.title, l);
      buttons.push(b);
      item.append(b);
      if (i < rest.length - 1) {
        const s = document.createElement("span");
        s.className = "sep";
        s.setAttribute("aria-hidden", "true");
        s.textContent = "/";
        item.append(s);
      }
      list.append(item, " ");
    });
    lead.after(further, list);

    function verdict(pick) {
      const n = pick.games;
      const here = n ? `${n.toLocaleString("en")} of the ${total.toLocaleString("en")} first clicks went here.` : "No game began here.";
      if (pick.kind === "closer") {
        return `Good instinct. ${pick.title} takes you one click closer to Telephone. Only ${pct(closerShare)} of the games began with one of the ${closer.length} links that do. ${here}`;
      }
      if (pick.title === "Computer science") {
        return `You did what players did in ${pct(n / total)} of the games. Computer science sounds like the way to Telephone, but from there it is still three clicks away.`;
      }
      if (pick.siren) {
        return `${pick.title} is a siren, and it keeps Telephone three clicks away. ${here}`;
      }
      return `${pick.title} keeps Telephone three clicks away. You are in good company: ${pct(1 - closerShare)} of the games began with a link that brought the player no closer. ${here}`;
    }

    function show(title) {
      const pick = byTitle.get(title);
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.title === title)));
      const ranked = links.slice().sort((a, b) => b.games - a.games);
      const top = ranked.slice(0, 10);
      const rows = top.includes(pick) ? top : [...top, null, pick];
      const max = ranked[0].games;

      const p = document.createElement("p");
      p.className = "fc-verdict";
      p.textContent = verdict(pick);
      const ul = document.createElement("ol");
      ul.className = "bars";
      ul.setAttribute("aria-label", "First clicks of the players who started on Brain, most chosen first");
      for (const l of rows) {
        const li = document.createElement("li");
        if (!l) {
          li.className = "gap";
          li.innerHTML = "<span class=\"label\">…</span>";
          ul.append(li);
          continue;
        }
        if (l === pick) li.className = "mine";
        const kind = l.kind === "closer" ? "closer" : l.siren ? "siren" : "";
        li.innerHTML = `<span class="label"></span><span class="track"><span class="bar ${kind}"></span></span><span class="value"></span>`;
        li.querySelector(".label").textContent = l.title;
        li.querySelector(".bar").style.width = `${(100 * l.games) / max}%`;
        li.querySelector(".value").textContent = pct(l.games / total);
        ul.append(li);
      }
      const key = document.createElement("p");
      key.className = "key-row";
      key.innerHTML = "<span class=\"k-closer\">one click closer to Telephone</span><span class=\"k-siren\">a siren</span><span>neither</span>";
      const again = document.createElement("p");
      again.className = "fc-again";
      again.textContent = "Pick another link to compare.";
      result.replaceChildren(p, ul, key, again);
      result.hidden = false;
    }

    root.addEventListener("click", (e) => {
      const b = e.target.closest(".wlink");
      if (b) show(b.dataset.title);
    });
  }

  fetch(base + root.dataset.src + version)
    .then((r) => r.json())
    .then(init)
    .catch(() => { lead.textContent = "The page could not load. Reload to try again."; });
})();
