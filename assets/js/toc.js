/* Contents: shown once the reader is past the hero, it marks the section in view.
   On narrower screens a button in the corner opens and closes it. */
(function () {
  "use strict";
  const toc = document.getElementById("toc");
  if (!toc) return;
  const hero = document.querySelector(".hero");
  const toggle = toc.querySelector(".toc-toggle");
  const links = Array.from(toc.querySelectorAll(".toc-list a"));
  const targets = links.map((a) => document.getElementById(a.getAttribute("href").slice(1)));
  toc.classList.add("js");

  function setOpen(open) {
    toc.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.addEventListener("click", () => setOpen(!toc.classList.contains("open")));
  links.forEach((a) => a.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && toc.classList.contains("open")) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (toc.classList.contains("open") && !toc.contains(event.target)) setOpen(false);
  });

  let pending = false;
  function update() {
    pending = false;
    const vh = window.innerHeight;
    const pastHero = !hero || hero.getBoundingClientRect().bottom < vh * 0.4;
    toc.classList.toggle("is-hidden", !pastHero);
    if (!pastHero) setOpen(false);
    let current = 0;
    targets.forEach((el, i) => {
      if (el && el.getBoundingClientRect().top <= vh * 0.3) current = i;
    });
    links.forEach((a, i) => {
      if (i === current) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    });
  }
  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
})();
